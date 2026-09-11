const Exam = require('../models/Exam');
const Question = require('../models/Question');
const Submission = require('../models/Submission');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { SUBMISSION_STATUS, QUESTION_TYPES, ROLES, getGradeLetter } = require('../utils/constants');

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
// NOTE: options may be shuffled per-student, but correctAnswer is stored as the
// original text value, so comparison always works regardless of display order.
const autoGrade = (questions, answers) => {
    let score = 0;
    for (const q of questions) {
        if (q.type !== QUESTION_TYPES.MCQ) continue;
        const ans = answers.find(a => a.questionId.toString() === q._id.toString());
        if (ans && ans.response && ans.response === q.correctAnswer) {
            score += q.marks;
        }
    }
    return score;
};

// ── Helper: perform final submission logic (shared by submitExam & auto-submit) ──
const finaliseSubmission = async (submission, submissionId) => {
    const exam = await Exam.findById(submission.examId).populate('questions');
    if (!exam) return null;
    const mcqScore = autoGrade(exam.questions, submission.answers);
    const maxScore = exam.totalMarks;
    const percentage = maxScore > 0 ? Math.round((mcqScore / maxScore) * 100) : 0;
    const now = new Date();
    submission.totalScore = mcqScore;
    submission.maxScore = maxScore;
    submission.percentage = percentage;
    submission.gradeLetter = getGradeLetter(percentage);
    submission.status = SUBMISSION_STATUS.SUBMITTED;
    submission.submittedAt = now;
    submission.timeSpent = Math.round((now - submission.startedAt) / 1000);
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

    // Check for existing in-progress submission to resume, or create new attempt if submitted
    const existing = await Submission.findOne({ studentId: req.user._id, examId }).sort({ createdAt: -1 });
    if (existing && existing.status === SUBMISSION_STATUS.IN_PROGRESS) {
        await existing.populate('examId');
        // Restore shuffled question order for display
        const orderedQuestions = existing.questionOrder.length > 0
            ? existing.questionOrder.map(id => exam.questions.find(q => q._id.toString() === id.toString())).filter(Boolean)
            : exam.questions;
        return sendSuccess(res, 200, 'Resuming existing submission', {
            submission: existing,
            exam,
            questions: orderedQuestions,
            optionOrders: existing.optionOrders ? Object.fromEntries(existing.optionOrders) : {},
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

    const submission = await Submission.create({
        studentId: req.user._id,
        examId,
        answers: [],
        questionStates,
        questionOrder: shuffledQuestions.map(q => q._id),
        optionOrders,
        maxScore: exam.totalMarks,
        startedAt: now,
    });

    sendSuccess(res, 201, 'Exam started', {
        submission,
        exam,
        questions: shuffledQuestions,
        optionOrders,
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
    const { event } = req.body;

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
        });
    }

    if (event === 'tab_switch') submission.tabSwitchCount += 1;
    if (event === 'fullscreen_exit') submission.fullscreenExitCount += 1;
    if (event === 'copy_paste') submission.copyPasteCount += 1;

    await submission.save();

    // ── Auto-submit if tab-switch limit is exceeded ───────────────────────────
    const exam = await Exam.findById(submission.examId);
    const tabSwitchLimit = exam?.proctoringRules?.tabSwitchLimit ?? 3;

    if (event === 'tab_switch' && submission.tabSwitchCount >= tabSwitchLimit) {
        await finaliseSubmission(submission, submissionId);
        return sendSuccess(res, 200, 'Violation logged — exam auto-submitted due to tab switch limit', {
            autoSubmitted: true,
            tabSwitchCount: submission.tabSwitchCount,
            fullscreenExitCount: submission.fullscreenExitCount,
            totalScore: submission.totalScore,
            maxScore: submission.maxScore,
            percentage: submission.percentage,
            gradeLetter: submission.gradeLetter,
            timeSpent: submission.timeSpent,
        });
    }

    sendSuccess(res, 200, 'Violation logged', {
        autoSubmitted: false,
        tabSwitchCount: submission.tabSwitchCount,
        fullscreenExitCount: submission.fullscreenExitCount,
        remainingTabSwitches: Math.max(0, tabSwitchLimit - submission.tabSwitchCount),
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

    await finaliseSubmission(submission, submissionId);

    sendSuccess(res, 200, 'Exam submitted successfully', {
        submissionId: submission._id,
        totalScore: submission.totalScore,
        maxScore: submission.maxScore,
        percentage: submission.percentage,
        gradeLetter: submission.gradeLetter,
        timeSpent: submission.timeSpent,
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
    // For each question: use override if present, else use auto-graded MCQ score
    let newTotal = 0;
    for (const q of exam.questions) {
        const qId = q._id.toString();
        const override = submission.gradeOverrides.find(g => g.questionId.toString() === qId);
        if (override) {
            newTotal += override.awardedMarks;
        } else if (q.type === QUESTION_TYPES.MCQ) {
            // Re-run auto-grade for this question
            const ans = submission.answers.find(a => a.questionId.toString() === qId);
            if (ans && ans.response && ans.response === q.correctAnswer) {
                newTotal += q.marks;
            }
        }
        // Descriptive without override = 0 marks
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

    sendSuccess(res, 200, `Results published for ${result.modifiedCount} submission(s).`, {
        publishedCount: result.modifiedCount,
        publishedAt: now,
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
};
