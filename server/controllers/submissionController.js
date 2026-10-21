const Exam = require('../models/Exam');
const Question = require('../models/Question');
const Submission = require('../models/Submission');
const Violation = require('../models/Violation');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { SUBMISSION_STATUS, QUESTION_TYPES, ROLES, getGradeLetter } = require('../utils/constants');
const { uploadViolationSnapshot } = require('../utils/cloudinary');
const { evaluateDescriptiveAnswer } = require('../utils/gradingEngine');
const { sendResultsPublishedEmail } = require('../utils/emailService');

// ── Helper: Fisher-Yates shuffle (returns new array) ─────────────────────────
const shuffleArray = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

// ── Helper: auto-grade MCQ questions ──────────────────────────────────────────
// NOTE: options may be shuffled per-student, but correctAnswer / correctAnswers
// are stored as original text values, so comparison always works regardless of
// display order. For multi-correct MCQ, the student response is an array that
// must match the correctAnswers set exactly (all selected, none extra).
const isMCQCorrect = (q, ans) => {
    if (!ans || !ans.response) return false;
    const isMultiCorrect = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0;
    if (isMultiCorrect) {
        const studentArr = Array.isArray(ans.response) ? ans.response : [];
        const correct = q.correctAnswers;
        // Must select all correct options and no extras
        return studentArr.length === correct.length &&
            correct.every(c => studentArr.includes(c)) &&
            studentArr.every(s => correct.includes(s));
    }
    // Single-correct MCQ
    return typeof ans.response === 'string' && ans.response === q.correctAnswer;
};

const autoGrade = (questions, answers) => {
    let score = 0;
    for (const q of questions) {
        if (q.type !== QUESTION_TYPES.MCQ) continue;
        const ans = answers.find(a => a.questionId.toString() === q._id.toString());
        if (isMCQCorrect(q, ans)) score += q.marks;
    }
    return score;
};

// ── Helper: perform final submission logic (shared by submitExam & auto-submit) ──
const finaliseSubmission = async (submission, submissionId) => {
    const exam = await Exam.findById(submission.examId).populate('questions');
    if (!exam) return null;

    // 1. Auto-grade MCQs instantly (no I/O)
    const mcqScore = autoGrade(exam.questions, submission.answers);

    // 2. Check if exam contains descriptive questions requiring evaluation
    const descriptiveQuestions = exam.questions.filter(q => q.type === QUESTION_TYPES.DESCRIPTIVE);
    const hasDescriptive = descriptiveQuestions.length > 0;

    const totalScore = Math.round(mcqScore * 10) / 10;
    const maxScore = exam.totalMarks;
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    const now = new Date();

    submission.totalScore = totalScore;
    submission.maxScore = maxScore;
    submission.percentage = percentage;
    submission.gradeLetter = getGradeLetter(percentage);
    submission.status = SUBMISSION_STATUS.SUBMITTED;
    submission.evaluationStatus = hasDescriptive ? 'pending' : 'evaluated';
    submission.submittedAt = now;
    submission.timeSpent = Math.round((now - submission.startedAt) / 1000);
    submission.markModified('answers');
    await submission.save();
    return submission;
};


/**
 * @desc    Start an exam — create a new Submission document
 * @route   POST /api/v1/submissions/start/:examId
 * @access  Student
 */
const startExam = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    // Load exam with questions
    const exam = await Exam.findById(examId).populate('questions');
    if (!exam) return sendError(res, 404, 'Exam not found.');

    // Only published/active exams can be started
    if (!['published', 'active'].includes(exam.status)) {
        return sendError(res, 400, 'This exam is not currently available.');
    }

    // Time window check
    const now = new Date();
    if (exam.startTime && now < exam.startTime) {
        return sendError(res, 400, 'This exam has not started yet.');
    }
    if (exam.endTime && now > exam.endTime) {
        return sendError(res, 400, 'This exam has already ended.');
    }

    // Strict access control: Check if student is in assigned emails (if any are assigned)
    if (exam.assignedEmails && exam.assignedEmails.length > 0) {
        if (!exam.assignedEmails.includes(req.user.email)) {
            return sendError(res, 403, 'You are not assigned to this exam. Please contact your proctor.');
        }
    }

    // Check for existing in-progress submission to resume, or create new attempt if submitted
    const existing = await Submission.findOne({ studentId: req.user._id, examId }).sort({ createdAt: -1 });
    if (existing && existing.status === SUBMISSION_STATUS.IN_PROGRESS) {
        await existing.populate('examId');
        // Restore shuffled question order for display
        const orderedQuestions = existing.questionOrder.length > 0
            ? existing.questionOrder.map(id => exam.questions.find(q => q._id.toString() === id.toString())).filter(Boolean)
            : exam.questions;

        // Compute authoritative time remaining from server-stored deadline
        // Falls back to full duration if deadline was never set (legacy submissions)
        const serverTimeRemaining = existing.examDeadline
            ? Math.max(0, Math.round((new Date(existing.examDeadline) - Date.now()) / 1000))
            : exam.duration * 60;

        // If deadline already passed, auto-submit immediately
        if (existing.examDeadline && Date.now() > new Date(existing.examDeadline)) {
            await finaliseSubmission(existing, existing._id.toString());
            return sendSuccess(res, 200, 'Time expired — exam auto-submitted on resume', {
                submission: existing,
                exam,
                questions: orderedQuestions,
                optionOrders: existing.optionOrders ? Object.fromEntries(existing.optionOrders) : {},
                timeRemaining: 0,
                autoSubmittedOnResume: true,
            });
        }

        return sendSuccess(res, 200, 'Resuming existing submission', {
            submission: existing,
            exam,
            questions: orderedQuestions,
            optionOrders: existing.optionOrders ? Object.fromEntries(existing.optionOrders) : {},
            timeRemaining: serverTimeRemaining,
        });
    }

    // ── Shuffle questions for this student ───────────────────────────────────
    const shuffledQuestions = shuffleArray(exam.questions);

    // ── Shuffle MCQ options per question ─────────────────────────────────────
    // Store only the index permutation so the original correctAnswer text still matches.
    const optionOrders = {};
    shuffledQuestions.forEach(q => {
        if (q.type === QUESTION_TYPES.MCQ && Array.isArray(q.options)) {
            const indices = q.options.map((_, i) => i);
            optionOrders[q._id.toString()] = shuffleArray(indices);
        }
    });

    // Build initial question states in shuffled order
    const questionStates = shuffledQuestions.map(q => ({
        questionId: q._id,
        status: 'unvisited',
    }));

    // Compute a fixed server-side deadline for this student's attempt
    const examDeadline = new Date(now.getTime() + exam.duration * 60 * 1000 + 30 * 1000); // +30s grace

    const submission = await Submission.create({
        studentId: req.user._id,
        examId,
        answers: [],
        questionStates,
        questionOrder: shuffledQuestions.map(q => q._id),
        optionOrders,
        maxScore: exam.totalMarks,
        startedAt: now,
        examDeadline,
    });

    sendSuccess(res, 201, 'Exam started', {
        submission,
        exam,
        questions: shuffledQuestions,
        optionOrders,
        timeRemaining: exam.duration * 60, // full duration for fresh start (seconds)
    });
});

/**
 * @desc    Save / update a single answer
 * @route   PUT /api/v1/submissions/:submissionId/answer
 * @access  Student (owner)
 * @body    { questionId, type, response }
 */
const saveAnswer = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const { questionId, type, response } = req.body;

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.studentId.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }
    if (submission.status === SUBMISSION_STATUS.SUBMITTED) {
        return sendError(res, 400, 'Exam already submitted.');
    }

    // ── Server-side deadline enforcement ─────────────────────────────────────
    if (submission.examDeadline && Date.now() > new Date(submission.examDeadline)) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Time expired — exam auto-submitted', {
            autoSubmitted: true,
            autoSubmitReason: 'time_expired',
            totalScore: submission.totalScore,
            maxScore: submission.maxScore,
            percentage: submission.percentage,
            gradeLetter: submission.gradeLetter,
            timeSpent: submission.timeSpent,
        });
    }

    // Upsert answer
    const existingIdx = submission.answers.findIndex(
        a => a.questionId.toString() === questionId
    );
    const answerData = { questionId, type, response, savedAt: new Date() };

    if (existingIdx >= 0) {
        submission.answers[existingIdx] = answerData;
    } else {
        submission.answers.push(answerData);
    }

    // Update question state to 'answered' (unless currently 'answered-marked')
    const stateIdx = submission.questionStates.findIndex(
        s => s.questionId.toString() === questionId
    );
    if (stateIdx >= 0) {
        const current = submission.questionStates[stateIdx].status;
        if (current !== 'answered-marked') {
            submission.questionStates[stateIdx].status = 'answered';
        }
    }

    submission.markModified('answers');
    submission.markModified('questionStates');
    await submission.save();

    sendSuccess(res, 200, 'Answer saved', { answers: submission.answers, questionStates: submission.questionStates });
});

/**
 * @desc    Update question navigation state
 * @route   PUT /api/v1/submissions/:submissionId/state
 * @access  Student (owner)
 * @body    { questionId, status }
 */
const updateQuestionState = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const { questionId, status } = req.body;

    const validStates = ['unvisited', 'unanswered', 'answered', 'marked', 'answered-marked'];
    if (!validStates.includes(status)) {
        return sendError(res, 400, `Invalid status. Must be one of: ${validStates.join(', ')}`);
    }

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.studentId.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }
    if (submission.status === SUBMISSION_STATUS.SUBMITTED) {
        return sendError(res, 400, 'Exam already submitted.');
    }

    const idx = submission.questionStates.findIndex(
        s => s.questionId.toString() === questionId
    );
    if (idx >= 0) {
        submission.questionStates[idx].status = status;
    }

    // Log anti-cheat event if provided
    if (req.body.event === 'tab_switch') submission.tabSwitchCount += 1;
    if (req.body.event === 'fullscreen_exit') submission.fullscreenExitCount += 1;
    if (req.body.event === 'copy_paste') submission.copyPasteCount += 1;

    submission.markModified('questionStates');
    await submission.save();

    sendSuccess(res, 200, 'State updated', { questionStates: submission.questionStates });
});

/**
 * @desc    Log an anti-cheat event (tab switch, fullscreen exit, copy-paste)
 * @route   PUT /api/v1/submissions/:submissionId/violation
 * @access  Student (owner)
 * @body    { event: 'tab_switch' | 'fullscreen_exit' | 'copy_paste' }
 */
const logViolation = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const { event, screenshot } = req.body;

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.studentId.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }
    if (submission.status === SUBMISSION_STATUS.SUBMITTED) {
        return sendSuccess(res, 200, 'Already submitted', {
            autoSubmitted: false,
            tabSwitchCount: submission.tabSwitchCount,
            fullscreenExitCount: submission.fullscreenExitCount,
            noFaceCount: submission.noFaceCount || 0,
        });
    }

    // ── Server-side deadline enforcement ─────────────────────────────────────
    if (submission.examDeadline && Date.now() > new Date(submission.examDeadline)) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Time expired — exam auto-submitted', {
            autoSubmitted: true,
            autoSubmitReason: 'time_expired',
            totalScore: submission.totalScore,
            maxScore: submission.maxScore,
            percentage: submission.percentage,
            gradeLetter: submission.gradeLetter,
            timeSpent: submission.timeSpent,
        });
    }

    if (event === 'tab_switch') submission.tabSwitchCount += 1;
    if (event === 'fullscreen_exit') submission.fullscreenExitCount += 1;
    if (event === 'copy_paste') submission.copyPasteCount += 1;
    if (event === 'no_face') submission.noFaceCount = (submission.noFaceCount || 0) + 1;
    if (event === 'multiple_faces') submission.multipleFaceCount = (submission.multipleFaceCount || 0) + 1;
    if (event === 'face_mismatch') submission.faceMismatchCount = (submission.faceMismatchCount || 0) + 1;
    if (event === 'multi_screen') submission.multiScreenCount = (submission.multiScreenCount || 0) + 1;

    await submission.save();

    // ── Check auto-submit thresholds BEFORE expensive I/O ────────────────────
    const exam = await Exam.findById(submission.examId);
    const tabSwitchLimit = exam?.proctoringRules?.tabSwitchLimit ?? 3;
    const enableNoFaceLimit = exam?.proctoringRules?.enableNoFaceLimit !== false;
    const noFaceLimit = exam?.proctoringRules?.noFaceLimit ?? 1;
    const multipleFaceLimit = exam?.proctoringRules?.multipleFaceLimit ?? 1;
    const faceMismatchLimit = exam?.proctoringRules?.faceMismatchLimit ?? 2;
    const fullscreenExitLimit = exam?.proctoringRules?.fullscreenExitLimit ?? 3;
    const multiScreenLimit = exam?.proctoringRules?.multiScreenLimit ?? 1;
    const totalViolationLimit = exam?.proctoringRules?.totalViolationLimit ?? 6;

    const totalViolations = (submission.tabSwitchCount || 0) +
                            (submission.fullscreenExitCount || 0) +
                            (submission.noFaceCount || 0) +
                            (submission.multipleFaceCount || 0) +
                            (submission.faceMismatchCount || 0) +
                            (submission.multiScreenCount || 0) +
                            (submission.copyPasteCount || 0);

    // ── Upload snapshot + persist Violation record in background ─────────────
    // These are fire-and-forget — they don't affect the response or auto-submit logic.
    const severityMap = { devtools_open: 'critical', face_mismatch: 'critical', multi_screen: 'critical', no_face: 'high', tab_switch: 'high', multiple_faces: 'high', fullscreen_exit: 'medium', copy_paste: 'low', right_click: 'low' };
    const descriptionMap = { tab_switch: 'Student switched away from exam tab/window', no_face: 'No face detected in webcam proctoring feed', multiple_faces: 'Multiple faces detected in webcam proctoring feed', face_mismatch: 'Unregistered or mismatched face detected on webcam during exam', fullscreen_exit: 'Student exited required fullscreen mode', copy_paste: 'Clipboard copy or paste attempt intercepted', devtools_open: 'Browser developer tools opened', right_click: 'Context menu right-click attempt blocked', multi_screen: 'Multiple monitors or screen mirroring detected' };

    (async () => {
        let screenshotUrl = '';
        if (screenshot) {
            try {
                screenshotUrl = await uploadViolationSnapshot(screenshot, {
                    examId: submission.examId,
                    studentId: submission.studentId,
                    violationType: event,
                });
            } catch (uploadErr) {
                console.error('Failed to upload violation snapshot:', uploadErr.message);
            }
        }
        try {
            await Violation.create({
                studentId: submission.studentId,
                examId: submission.examId,
                submissionId: submission._id,
                type: event,
                severity: severityMap[event] || 'medium',
                description: descriptionMap[event] || `Anti-cheat violation: ${event}`,
                screenshotUrl: screenshotUrl || '',
            });
        } catch (vErr) {
            console.error('Failed to persist Violation record:', vErr.message);
        }
    })();

    // ── Helper to formulate auto-submit payload ───────────────────────────────
    const autoSubmitPayload = (reason) => ({
        autoSubmitted: true,
        autoSubmitReason: reason,
        tabSwitchCount: submission.tabSwitchCount,
        fullscreenExitCount: submission.fullscreenExitCount,
        noFaceCount: submission.noFaceCount || 0,
        multipleFaceCount: submission.multipleFaceCount || 0,
        faceMismatchCount: submission.faceMismatchCount || 0,
        multiScreenCount: submission.multiScreenCount || 0,
        totalScore: submission.totalScore,
        maxScore: submission.maxScore,
        percentage: submission.percentage,
        gradeLetter: submission.gradeLetter,
        timeSpent: submission.timeSpent,
    });

    if (event === 'tab_switch' && submission.tabSwitchCount >= tabSwitchLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to tab switch limit', autoSubmitPayload('tab_switch_limit'));
    }

    if (event === 'no_face' && enableNoFaceLimit && (submission.noFaceCount || 0) >= noFaceLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to no-face limit', autoSubmitPayload('no_face_limit'));
    }

    if (event === 'multiple_faces' && (submission.multipleFaceCount || 0) >= multipleFaceLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to multiple faces limit', autoSubmitPayload('multiple_faces_limit'));
    }

    if (event === 'face_mismatch' && (submission.faceMismatchCount || 0) >= faceMismatchLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to face mismatch limit', autoSubmitPayload('face_mismatch_limit'));
    }

    if (event === 'fullscreen_exit' && submission.fullscreenExitCount >= fullscreenExitLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to fullscreen exit limit', autoSubmitPayload('fullscreen_exit_limit'));
    }

    if (event === 'multi_screen' && (submission.multiScreenCount || 0) >= multiScreenLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to multiple screens/mirroring', autoSubmitPayload('multi_screen_limit'));
    }

    if (totalViolations >= totalViolationLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to excessive violations', autoSubmitPayload('violation_limit'));
    }

    sendSuccess(res, 200, 'Violation logged', {
        autoSubmitted: false,
        tabSwitchCount: submission.tabSwitchCount,
        fullscreenExitCount: submission.fullscreenExitCount,
        noFaceCount: submission.noFaceCount || 0,
        multipleFaceCount: submission.multipleFaceCount || 0,
        faceMismatchCount: submission.faceMismatchCount || 0,
        multiScreenCount: submission.multiScreenCount || 0,
        remainingTabSwitches: Math.max(0, tabSwitchLimit - submission.tabSwitchCount),
        remainingNoFace: enableNoFaceLimit ? Math.max(0, noFaceLimit - (submission.noFaceCount || 0)) : null,
        remainingMultipleFaces: Math.max(0, multipleFaceLimit - (submission.multipleFaceCount || 0)),
        remainingFaceMismatches: Math.max(0, faceMismatchLimit - (submission.faceMismatchCount || 0)),
        remainingFullscreenExits: Math.max(0, fullscreenExitLimit - submission.fullscreenExitCount),
        remainingMultiScreen: Math.max(0, multiScreenLimit - (submission.multiScreenCount || 0)),
        remainingTotalViolations: Math.max(0, totalViolationLimit - totalViolations),
    });
});

/**
 * @desc    Submit exam — auto-grade MCQs, compute score
 * @route   PUT /api/v1/submissions/:submissionId/submit
 * @access  Student (owner)
 */
const submitExam = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.studentId.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }
    if (submission.status === SUBMISSION_STATUS.SUBMITTED) {
        return sendSuccess(res, 200, 'Exam already submitted', {
            submissionId: submission._id,
            totalScore: submission.totalScore,
            maxScore: submission.maxScore,
            percentage: submission.percentage,
            gradeLetter: submission.gradeLetter,
            timeSpent: submission.timeSpent,
        });
    }

    // ── Fast submit: mark SUBMITTED immediately, grade in background ─────────
    // This makes the student response instant (< 200ms) instead of waiting
    // for OpenAI API calls (which can take 5-15 seconds per descriptive question).
    const now = new Date();
    submission.status = SUBMISSION_STATUS.SUBMITTED;
    submission.submittedAt = now;
    submission.timeSpent = Math.round((now - submission.startedAt) / 1000);
    await submission.save();

    // Respond immediately — the student is done
    sendSuccess(res, 200, 'Exam submitted successfully', {
        submissionId: submission._id,
        totalScore: null,     // grading is in progress
        maxScore: submission.maxScore,
        percentage: null,
        gradeLetter: null,
        timeSpent: submission.timeSpent,
        gradingStatus: 'pending', // client can poll or show "Grading in progress"
    });

    // Run full grading in the background — does not block the response
    finaliseSubmission(submission, submissionId).catch(err => {
        console.error(`[Submit] Background grading failed for ${submissionId}:`, err.message);
    });
});

/**
 * @desc    Get student's own submission list
 * @route   GET /api/v1/submissions/my
 * @access  Student
 */
const getMySubmissions = asyncHandler(async (req, res) => {
    const submissions = await Submission.find({ studentId: req.user._id })
        .populate('examId', 'title subject code duration totalMarks')
        .sort({ createdAt: -1 });

    sendSuccess(res, 200, 'Submissions fetched', submissions);
});

/**
 * @desc    Get single submission detail
 * @route   GET /api/v1/submissions/:submissionId
 * @access  Student (owner) | Proctor | Admin
 */
const getSubmissionById = asyncHandler(async (req, res) => {
    const submission = await Submission.findById(req.params.submissionId)
        .populate('studentId', 'name email')
        .populate('examId');

    if (!submission) return sendError(res, 404, 'Submission not found.');

    // Students can only view their own
    if (req.user.role === ROLES.STUDENT &&
        submission.studentId._id.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    sendSuccess(res, 200, 'Submission fetched', submission);
});

/**
 * @desc    Get all submissions for an exam (proctor/admin)
 * @route   GET /api/v1/submissions/exam/:examId
 * @access  Proctor (exam owner) | Admin
 */
const getExamSubmissions = asyncHandler(async (req, res) => {
    const exam = await Exam.findById(req.params.examId);
    if (!exam) return sendError(res, 404, 'Exam not found.');

    // Proctor ownership check
    if (req.user.role === ROLES.PROCTOR &&
        exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    const submissions = await Submission.find({ examId: req.params.examId })
        .populate('studentId', 'name email')
        .sort({ submittedAt: -1 });

    sendSuccess(res, 200, 'Exam submissions fetched', submissions);
});

/**
 * @desc    Proctor overrides marks for a specific submission
 * @route   PUT /api/v1/submissions/:submissionId/override
 * @access  Proctor (exam owner) | Admin
 * @body    { overrides: [{ questionId, awardedMarks, feedback? }] }
 */
const overrideScore = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const { overrides } = req.body; // Array of { questionId, awardedMarks, feedback }

    if (!Array.isArray(overrides) || overrides.length === 0) {
        return sendError(res, 400, 'overrides must be a non-empty array.');
    }

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.status !== SUBMISSION_STATUS.SUBMITTED) {
        return sendError(res, 400, 'Can only override scores for submitted exams.');
    }

    // Proctor ownership check via exam
    const exam = await Exam.findById(submission.examId).populate('questions');
    if (!exam) return sendError(res, 404, 'Exam not found.');
    if (req.user.role === ROLES.PROCTOR &&
        exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    // Build a map of question max marks for validation
    const qMarksMap = {};
    exam.questions.forEach(q => { qMarksMap[q._id.toString()] = q.marks; });

    // Validate and upsert each override
    for (const ov of overrides) {
        const maxMarks = qMarksMap[ov.questionId];
        if (maxMarks === undefined) {
            return sendError(res, 400, `Question ${ov.questionId} not found in this exam.`);
        }
        if (ov.awardedMarks < 0 || ov.awardedMarks > maxMarks) {
            return sendError(res, 400, `awardedMarks for question ${ov.questionId} must be between 0 and ${maxMarks}.`);
        }
        const idx = submission.gradeOverrides.findIndex(
            g => g.questionId.toString() === ov.questionId
        );
        const entry = {
            questionId: ov.questionId,
            awardedMarks: ov.awardedMarks,
            feedback: ov.feedback || '',
            overriddenAt: new Date(),
        };
        if (idx >= 0) {
            submission.gradeOverrides[idx] = entry;
        } else {
            submission.gradeOverrides.push(entry);
        }
    }

    // Recalculate total score using overrides
    // For each question: use override if present, else use auto-graded MCQ / AI descriptive score
    let newTotal = 0;
    for (const q of exam.questions) {
        const qId = q._id.toString();
        const override = submission.gradeOverrides.find(g => g.questionId.toString() === qId);
        if (override) {
            newTotal += override.awardedMarks;
        } else if (q.type === QUESTION_TYPES.MCQ) {
            // Re-run auto-grade for this question
            const ans = submission.answers.find(a => a.questionId.toString() === qId);
            if (isMCQCorrect(q, ans)) newTotal += q.marks;
        } else if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
            // Use AI evaluated score if not manually overridden
            const ans = submission.answers.find(a => a.questionId.toString() === qId);
            if (ans && ans.aiScore !== null && ans.aiScore !== undefined) {
                newTotal += ans.aiScore;
            }
        }
    }

    const maxScore = exam.totalMarks;
    const newPct = maxScore > 0 ? Math.round((newTotal / maxScore) * 100) : 0;

    submission.overriddenTotalScore = newTotal;
    submission.overriddenPercentage = newPct;
    submission.overriddenGradeLetter = getGradeLetter(newPct);
    submission.markModified('gradeOverrides');
    await submission.save();

    sendSuccess(res, 200, 'Score overridden successfully', {
        overriddenTotalScore: submission.overriddenTotalScore,
        overriddenPercentage: submission.overriddenPercentage,
        overriddenGradeLetter: submission.overriddenGradeLetter,
        gradeOverrides: submission.gradeOverrides,
    });
});

/**
 * @desc    Proctor publishes results for all submissions of an exam
 * @route   PUT /api/v1/submissions/exam/:examId/publish-results
 * @access  Proctor (exam owner) | Admin
 */
const publishResults = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    const exam = await Exam.findById(examId);
    if (!exam) return sendError(res, 404, 'Exam not found.');
    if (req.user.role === ROLES.PROCTOR &&
        exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    const now = new Date();
    const result = await Submission.updateMany(
        { examId, status: SUBMISSION_STATUS.SUBMITTED },
        { $set: { resultsPublished: true, publishedAt: now } }
    );

    // ── Dispatch background email notifications to submitted students ────────
    (async () => {
        try {
            const publishedSubmissions = await Submission.find({
                examId,
                status: SUBMISSION_STATUS.SUBMITTED,
            }).populate('studentId', 'name email');

            for (const sub of publishedSubmissions) {
                if (sub.studentId?.email) {
                    const finalTotal = sub.overriddenTotalScore != null ? sub.overriddenTotalScore : sub.totalScore;
                    const finalPercentage = sub.overriddenPercentage != null ? sub.overriddenPercentage : sub.percentage;
                    const finalGrade = sub.overriddenGradeLetter || sub.gradeLetter;

                    await sendResultsPublishedEmail({
                        toEmail: sub.studentId.email,
                        name: sub.studentId.name || 'Student',
                        examTitle: exam.title,
                        totalScore: finalTotal,
                        maxScore: sub.maxScore,
                        percentage: finalPercentage,
                        gradeLetter: finalGrade,
                        submissionId: sub._id,
                    }).catch(err => console.error(`[EmailService] Failed to send results notice to ${sub.studentId.email}:`, err.message));
                }
            }
        } catch (emailErr) {
            console.error('[EmailService] Error dispatching results published notifications:', emailErr.message);
        }
    })();

    sendSuccess(res, 200, `Results published for ${result.modifiedCount} submission(s).`, {
        publishedCount: result.modifiedCount,
        publishedAt: now,
    });
});

/**
 * @desc    Proctor or Admin batch evaluates all submitted attempts of an exam
 * @route   POST /api/v1/submissions/exam/:examId/evaluate-all
 * @access  Proctor (exam owner) | Admin
 */
const evaluateExamSubmissions = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    const exam = await Exam.findById(examId).populate('questions');
    if (!exam) return sendError(res, 404, 'Exam not found.');
    if (req.user.role === ROLES.PROCTOR &&
        exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    const submissions = await Submission.find({
        examId,
        status: SUBMISSION_STATUS.SUBMITTED,
    });

    if (!submissions || submissions.length === 0) {
        return sendSuccess(res, 200, 'No submissions found to evaluate.', { evaluatedCount: 0 });
    }

    const descriptiveQuestions = exam.questions.filter(q => q.type === QUESTION_TYPES.DESCRIPTIVE);
    const maxScore = exam.totalMarks;

    for (const submission of submissions) {
        let descriptiveScore = 0;

        if (descriptiveQuestions.length > 0) {
            const evalResults = await Promise.all(
                descriptiveQuestions.map(async (q) => {
                    const ansIdx = submission.answers.findIndex(
                        a => a.questionId.toString() === q._id.toString()
                    );
                    const studentResponse = ansIdx >= 0 ? submission.answers[ansIdx].response : null;

                    const aiEval = await evaluateDescriptiveAnswer({
                        questionText: q.questionText,
                        referenceAnswer: q.referenceAnswer,
                        studentAnswer: studentResponse,
                        maxMarks: q.marks,
                    });

                    return { q, ansIdx, aiEval };
                })
            );

            for (const { q, ansIdx, aiEval } of evalResults) {
                if (ansIdx >= 0) {
                    submission.answers[ansIdx].aiScore = aiEval.score;
                    submission.answers[ansIdx].aiFeedback = aiEval.feedback;
                    submission.answers[ansIdx].evaluatedAt = new Date();
                } else {
                    submission.answers.push({
                        questionId: q._id,
                        type: QUESTION_TYPES.DESCRIPTIVE,
                        response: null,
                        aiScore: 0,
                        aiFeedback: 'No answer was provided by the student.',
                        evaluatedAt: new Date(),
                    });
                }
                descriptiveScore += (aiEval.score || 0);
            }
        }

        const mcqScore = autoGrade(exam.questions, submission.answers);
        const totalScore = Math.round((mcqScore + descriptiveScore) * 10) / 10;
        const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

        submission.totalScore = totalScore;
        submission.maxScore = maxScore;
        submission.percentage = percentage;
        submission.gradeLetter = getGradeLetter(percentage);
        submission.evaluationStatus = 'evaluated';

        if (submission.gradeOverrides && submission.gradeOverrides.length > 0) {
            let overriddenTotal = 0;
            for (const q of exam.questions) {
                const qId = q._id.toString();
                const override = submission.gradeOverrides.find(g => g.questionId.toString() === qId);
                if (override) {
                    overriddenTotal += override.awardedMarks;
                } else if (q.type === QUESTION_TYPES.MCQ) {
                    const ans = submission.answers.find(a => a.questionId.toString() === qId);
                    if (isMCQCorrect(q, ans)) overriddenTotal += q.marks;
                } else if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
                    const ans = submission.answers.find(a => a.questionId.toString() === qId);
                    if (ans && ans.aiScore !== null && ans.aiScore !== undefined) {
                        overriddenTotal += ans.aiScore;
                    }
                }
            }
            submission.overriddenTotalScore = Math.round(overriddenTotal * 10) / 10;
            submission.overriddenPercentage = maxScore > 0 ? Math.round((overriddenTotal / maxScore) * 100) : 0;
            submission.overriddenGradeLetter = getGradeLetter(submission.overriddenPercentage);
        }

        submission.markModified('answers');
        await submission.save();
    }

    sendSuccess(res, 200, `Successfully evaluated ${submissions.length} submission(s).`, {
        evaluatedCount: submissions.length,
    });
});

/**
 * @desc    Proctor or Admin re-runs AI evaluation on all descriptive questions of a submission
 * @route   POST /api/v1/submissions/:submissionId/re-evaluate
 * @access  Proctor / Admin
 */
const reEvaluateSubmission = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');

    const exam = await Exam.findById(submission.examId).populate('questions');
    if (!exam) return sendError(res, 404, 'Exam not found.');

    if (req.user.role === ROLES.PROCTOR && exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    let descriptiveScore = 0;
    for (const q of exam.questions) {
        if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
            const ansIdx = submission.answers.findIndex(
                a => a.questionId.toString() === q._id.toString()
            );
            const studentResponse = ansIdx >= 0 ? submission.answers[ansIdx].response : null;

            const aiEval = await evaluateDescriptiveAnswer({
                questionText: q.questionText,
                referenceAnswer: q.referenceAnswer,
                studentAnswer: studentResponse,
                maxMarks: q.marks,
            });

            if (ansIdx >= 0) {
                submission.answers[ansIdx].aiScore = aiEval.score;
                submission.answers[ansIdx].aiFeedback = aiEval.feedback;
                submission.answers[ansIdx].evaluatedAt = new Date();
            } else {
                submission.answers.push({
                    questionId: q._id,
                    type: QUESTION_TYPES.DESCRIPTIVE,
                    response: null,
                    aiScore: 0,
                    aiFeedback: 'No answer was provided by the student.',
                    evaluatedAt: new Date(),
                });
            }
            descriptiveScore += (aiEval.score || 0);
        }
    }

    const mcqScore = autoGrade(exam.questions, submission.answers);
    const totalScore = Math.round((mcqScore + descriptiveScore) * 10) / 10;
    const maxScore = exam.totalMarks;
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

    submission.totalScore = totalScore;
    submission.maxScore = maxScore;
    submission.percentage = percentage;
    submission.gradeLetter = getGradeLetter(percentage);
    submission.evaluationStatus = 'evaluated';

    // If grade overrides were already applied, recalculate total with overrides taking priority
    if (submission.gradeOverrides && submission.gradeOverrides.length > 0) {
        let overriddenTotal = 0;
        for (const q of exam.questions) {
            const qId = q._id.toString();
            const override = submission.gradeOverrides.find(g => g.questionId.toString() === qId);
            if (override) {
                overriddenTotal += override.awardedMarks;
            } else if (q.type === QUESTION_TYPES.MCQ) {
                const ans = submission.answers.find(a => a.questionId.toString() === qId);
                if (isMCQCorrect(q, ans)) overriddenTotal += q.marks;
            } else if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
                const ans = submission.answers.find(a => a.questionId.toString() === qId);
                if (ans && ans.aiScore !== null && ans.aiScore !== undefined) {
                    overriddenTotal += ans.aiScore;
                }
            }
        }
        submission.overriddenTotalScore = Math.round(overriddenTotal * 10) / 10;
        submission.overriddenPercentage = maxScore > 0 ? Math.round((overriddenTotal / maxScore) * 100) : 0;
        submission.overriddenGradeLetter = getGradeLetter(submission.overriddenPercentage);
    }

    submission.markModified('answers');
    await submission.save();

    sendSuccess(res, 200, 'Submission re-evaluated by AI successfully', submission);
});

/**
 * @desc    Evaluate a single descriptive answer using OpenAI on demand
 * @route   POST /api/v1/submissions/:submissionId/evaluate-answer
 * @access  Proctor (exam owner) | Admin
 * @body    { questionId }
 */
const evaluateSingleAnswer = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const { questionId } = req.body;

    if (!questionId) return sendError(res, 400, 'questionId is required.');

    const submission = await Submission.findById(submissionId);
    if (!submission) return sendError(res, 404, 'Submission not found.');
    if (submission.status !== SUBMISSION_STATUS.SUBMITTED) {
        return sendError(res, 400, 'Can only evaluate submitted submissions.');
    }

    const exam = await Exam.findById(submission.examId).populate('questions');
    if (!exam) return sendError(res, 404, 'Exam not found.');
    if (req.user.role === ROLES.PROCTOR && exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied.');
    }

    const question = exam.questions.find(q => q._id.toString() === questionId);
    if (!question) return sendError(res, 404, 'Question not found in this exam.');
    if (question.type !== QUESTION_TYPES.DESCRIPTIVE) {
        return sendError(res, 400, 'Only descriptive questions can be AI-evaluated.');
    }

    const ansIdx = submission.answers.findIndex(a => a.questionId.toString() === questionId);
    const studentResponse = ansIdx >= 0 ? submission.answers[ansIdx].response : null;

    const aiEval = await evaluateDescriptiveAnswer({
        questionText: question.questionText,
        referenceAnswer: question.referenceAnswer,
        studentAnswer: studentResponse,
        maxMarks: question.marks,
    });

    if (ansIdx >= 0) {
        submission.answers[ansIdx].aiScore = aiEval.score;
        submission.answers[ansIdx].aiFeedback = aiEval.feedback;
        submission.answers[ansIdx].evaluatedAt = new Date();
    } else {
        submission.answers.push({
            questionId: question._id,
            type: QUESTION_TYPES.DESCRIPTIVE,
            response: null,
            aiScore: aiEval.score,
            aiFeedback: aiEval.feedback,
            evaluatedAt: new Date(),
        });
    }

    // Recalculate total score
    const mcqScore = autoGrade(exam.questions, submission.answers);
    let descriptiveScore = 0;
    for (const q of exam.questions) {
        if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
            const ans = submission.answers.find(a => a.questionId.toString() === q._id.toString());
            if (ans && ans.aiScore !== null && ans.aiScore !== undefined) {
                descriptiveScore += ans.aiScore;
            }
        }
    }
    const totalScore = Math.round((mcqScore + descriptiveScore) * 10) / 10;
    const maxScore = exam.totalMarks;
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    submission.totalScore = totalScore;
    submission.maxScore = maxScore;
    submission.percentage = percentage;
    submission.gradeLetter = getGradeLetter(percentage);

    // Recalculate overridden total if overrides present
    if (submission.gradeOverrides && submission.gradeOverrides.length > 0) {
        let overriddenTotal = 0;
        for (const q of exam.questions) {
            const qId = q._id.toString();
            const override = submission.gradeOverrides.find(g => g.questionId.toString() === qId);
            if (override) {
                overriddenTotal += override.awardedMarks;
            } else if (q.type === QUESTION_TYPES.MCQ) {
                const ans = submission.answers.find(a => a.questionId.toString() === qId);
                if (isMCQCorrect(q, ans)) overriddenTotal += q.marks;
            } else if (q.type === QUESTION_TYPES.DESCRIPTIVE) {
                const ans = submission.answers.find(a => a.questionId.toString() === qId);
                if (ans && ans.aiScore !== null && ans.aiScore !== undefined) overriddenTotal += ans.aiScore;
            }
        }
        submission.overriddenTotalScore = Math.round(overriddenTotal * 10) / 10;
        submission.overriddenPercentage = maxScore > 0 ? Math.round((overriddenTotal / maxScore) * 100) : 0;
        submission.overriddenGradeLetter = getGradeLetter(submission.overriddenPercentage);
    }

    // Check if all descriptive questions have been evaluated
    const allDescriptiveEvaluated = exam.questions
        .filter(q => q.type === QUESTION_TYPES.DESCRIPTIVE)
        .every(q => {
            const ans = submission.answers.find(a => a.questionId.toString() === q._id.toString());
            return ans && ans.aiScore !== null && ans.aiScore !== undefined;
        });
    if (allDescriptiveEvaluated) {
        submission.evaluationStatus = 'evaluated';
    }

    submission.markModified('answers');
    await submission.save();

    sendSuccess(res, 200, 'Answer evaluated successfully', {
        questionId,
        aiScore: aiEval.score,
        aiFeedback: aiEval.feedback,
        evaluatedBy: aiEval.evaluatedBy,
        evaluatedAt: submission.answers.find(a => a.questionId.toString() === questionId)?.evaluatedAt,
        totalScore: submission.totalScore,
        percentage: submission.percentage,
        gradeLetter: submission.gradeLetter,
        overriddenTotalScore: submission.overriddenTotalScore,
        overriddenPercentage: submission.overriddenPercentage,
        evaluationStatus: submission.evaluationStatus,
    });
});

module.exports = {
    startExam,
    saveAnswer,
    updateQuestionState,
    logViolation,
    submitExam,
    getMySubmissions,
    getSubmissionById,
    getExamSubmissions,
    overrideScore,
    publishResults,
    evaluateExamSubmissions,
    reEvaluateSubmission,
    evaluateSingleAnswer,
};

