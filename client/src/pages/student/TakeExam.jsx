import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import '../../styles/TakeExam.css';
import '../../styles/AvailableExams.css';
import useAuth from '../../hooks/useAuth';
import submissionService from '../../services/submissionService';
import { useExamTimer } from '../../hooks/useExamTimer';
import { useAntiCheat } from '../../hooks/useAntiCheat';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import ExamHeader from '../../components/exam/ExamHeader';
import QuestionPanel from '../../components/exam/QuestionPanel';
import NavigationPanel from '../../components/exam/NavigationPanel';
import ExamControls from '../../components/exam/ExamControls';
import SubmitModal from '../../components/exam/SubmitModal';
import AntiCheatOverlay from '../../components/exam/AntiCheatOverlay';
import InstructionsPanel from '../../components/exam/InstructionsPanel';
import WebcamMonitor from '../../components/proctor/WebcamMonitor';
import ExamFaceVerificationModal from '../../components/exam/ExamFaceVerificationModal';
import useSocket from '../../hooks/useSocket';

export default function TakeExam() {
    const { examId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { socket } = useSocket();

    // ── Core state ──
    const [loading, setLoading]       = useState(true);
    const [exam, setExam]             = useState(null);
    const [questions, setQuestions]   = useState([]);
    const [submission, setSubmission] = useState(null);

    // ── Per-student option shuffle order: { [questionId]: [shuffledIndices] } ──
    const [optionOrders, setOptionOrders] = useState({});

    // ── Answer & nav state (local — synced to server) ──
    const [answers, setAnswers]               = useState({});
    const [questionStates, setQuestionStates] = useState([]);
    const [currentIndex, setCurrentIndex]     = useState(0);

    // Keep refs in sync with state so useCallback closures always have fresh values
    useEffect(() => { answersRef.current = answers; }, [answers]);
    useEffect(() => { qStatesRef.current = questionStates; }, [questionStates]);
    useEffect(() => { questionsRef.current = questions; }, [questions]);
    useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

    // ── UI state ──
    const [isVerified, setIsVerified]           = useState(false);  // Mandatory pre-exam face verification gate
    const [entrySnapshot, setEntrySnapshot]     = useState(null);
    const [sessionDescriptor, setSessionDescriptor] = useState(null);
    const [liveFaceStatus, setLiveFaceStatus]   = useState({ faceCount: 1, hasDetected: false });
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [showInstructions, setShowInstructions] = useState(false);
    const [isSubmitting, setIsSubmitting]       = useState(false);
    const [isSaving, setIsSaving]               = useState(false);
    const [submitted, setSubmitted]             = useState(false);
    const [submitResult, setSubmitResult]       = useState(null);
    const [warnings, setWarnings]               = useState([]);
    const [autoSubmitReason, setAutoSubmitReason] = useState(null);
    const [noFaceCount, setNoFaceCount]         = useState(0);
    // Server-authoritative initial timer value (seconds). null = not yet loaded.
    const [initialTimeSeconds, setInitialTimeSeconds] = useState(null);
    // true when resuming an existing in-progress submission (page refresh scenario)
    const [isResume, setIsResume] = useState(false);
    // Countdown seconds remaining before auto-submit due to no-face (null = not counting down)
    const [noFaceCountdown, setNoFaceCountdown] = useState(null);
    const noFaceCountdownRef = useRef(null); // interval handle

    // Countdown seconds remaining before auto-submit due to external screen access / duplicate display
    const [screenAccessCountdown, setScreenAccessCountdown] = useState(null);
    const screenAccessCountdownRef = useRef(null); // interval handle

    const submissionRef = useRef(null);
    const examRef       = useRef(null);          // needed for proctor rules in handleViolation
    const webcamRef     = useRef(null);          // access webcam snapshot capture
    // Refs that always hold the latest answers/states — avoids stale-closure bugs in useCallback
    const answersRef      = useRef({});
    const qStatesRef      = useRef([]);
    const questionsRef    = useRef([]);
    const currentIndexRef = useRef(0);

    // ── Load exam data ──
    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const data = await submissionService.startExam(examId);
                if (!isMounted) return;
                const sub  = data.data.submission;
                const ex   = data.data.exam;
                const qs   = data.data.questions;       // already shuffled by server
                const opts = data.data.optionOrders || {};

                // ── Server-authoritative timer ──
                const serverTime = data.data.timeRemaining ?? (ex.duration * 60);
                setInitialTimeSeconds(serverTime);

                // ── Detect resume vs fresh start ──
                // If timeRemaining < full duration, the submission already existed (resume after refresh/disconnect)
                const fullDuration = ex.duration * 60;
                const isResuming = serverTime < fullDuration - 10; // 10s tolerance for network delay
                setIsResume(isResuming);

                // ── Auto-submitted on resume (deadline already passed) ──
                if (data.data.autoSubmittedOnResume) {
                    setExam(ex);
                    setSubmission(sub);
                    setSubmitted(true);
                    setSubmitResult({ timeSpent: sub.timeSpent });
                    setAutoSubmitReason('time_expired');
                    setLoading(false);
                    return;
                }

                setExam(ex);
                examRef.current = ex;
                setSubmission(sub);
                setNoFaceCount(sub.noFaceCount || 0);
                setQuestions(qs);
                setOptionOrders(opts);
                submissionRef.current = sub;

                // Restore answers from existing submission
                const savedAnswers = {};
                (sub.answers || []).forEach(a => {
                    savedAnswers[a.questionId] = a.response;
                });
                setAnswers(savedAnswers);

                // Restore question states
                if (sub.questionStates?.length > 0) {
                    setQuestionStates(sub.questionStates.map(qs => ({
                        questionId: qs.questionId,
                        status: qs.status,
                    })));
                } else {
                    setQuestionStates(qs.map(q => ({ questionId: q._id, status: 'unvisited' })));
                }
            } catch (err) {
                if (isMounted) {
                    toast.error(err.response?.data?.message || 'Failed to load exam.');
                    navigate('/student/exams');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };
        load();

        return () => {
            isMounted = false;
        };
    }, [examId, navigate]);

    // ── Final submit ──
    const doSubmit = useCallback(async (auto = false, reason = null) => {
        if (!submissionRef.current) return;
        setIsSubmitting(true);
        try {
            const res = await submissionService.submitExam(submissionRef.current._id);
            setSubmitResult(res.data);
            setSubmitted(true);
            webcamRef.current?.stopCamera?.();
            setShowSubmitModal(false);
            if (reason) setAutoSubmitReason(reason);
            // Exit fullscreen
            if (document.fullscreenElement) document.exitFullscreen?.();
        } catch (err) {
            if (!auto) toast.error(err.response?.data?.message || 'Submission failed.');
        } finally {
            setIsSubmitting(false);
        }
    }, []);

    // Always-current ref to doSubmit — avoids stale closure inside setInterval
    const doSubmitRef = useRef(doSubmit);
    useEffect(() => { doSubmitRef.current = doSubmit; }, [doSubmit]);

    // Cleanup countdown timer and stop camera tracks on unmount
    useEffect(() => () => {
        webcamRef.current?.stopCamera?.();
        if (noFaceCountdownRef.current) {
            clearInterval(noFaceCountdownRef.current);
            noFaceCountdownRef.current = null;
        }
        if (screenAccessCountdownRef.current) {
            clearInterval(screenAccessCountdownRef.current);
            screenAccessCountdownRef.current = null;
        }
    }, []);

    // ── Socket room management & proctor listener ──
    useEffect(() => {
        if (!socket || !examId) return;

        socket.emit('join_exam_room', { examId, role: 'student' });

        const sendHeartbeat = () => {
            if (submissionRef.current && !submitted) {
                socket.emit('student_heartbeat', {
                    examId,
                    studentId: user?._id,
                    studentName: user?.name,
                    studentEmail: user?.email,
                    submissionId: submissionRef.current._id,
                    currentQuestion: currentIndex + 1,
                    totalQuestions: questions.length,
                    status: 'active',
                    faceStatus: 'detected',
                    noFaceCount,
                    warningsCount: warnings.length,
                });
            }
        };

        // Initial heartbeat and interval
        sendHeartbeat();
        const heartbeatTimer = setInterval(sendHeartbeat, 10000);

        // Listen for warnings sent by proctor
        const handleProctorWarning = (data) => {
            if (!data) return;
            if (!data.studentId || data.studentId === user?._id) {
                toast.error(`PROCTOR WARNING: ${data.message || 'Suspicious behavior noticed. Please keep eyes on the screen.'}`, {
                    duration: 10000,
                    style: {
                        background: '#3b0d0c',
                        border: '1px solid #ef4444',
                        color: '#fef2f2',
                        fontWeight: 'bold',
                    },
                });
            }
        };

        // Listen for force submit by proctor
        const handleForceSubmit = (data) => {
            if (!data) return;
            if (data.studentId === user?._id || data.submissionId === submissionRef.current?._id) {
                toast.error('The proctor has terminated and submitted your exam.', { duration: 8000 });
                doSubmit(true, 'force_submitted_by_proctor');
            }
        };

        socket.on('proctor_warning', handleProctorWarning);
        socket.on('force_submit_command', handleForceSubmit);

        return () => {
            clearInterval(heartbeatTimer);
            socket.off('proctor_warning', handleProctorWarning);
            socket.off('force_submit_command', handleForceSubmit);
            socket.emit('leave_exam_room', { examId });
        };
    }, [socket, examId, user?._id, currentIndex, questions.length, noFaceCount, warnings.length, submitted, doSubmit]);

    // ── Anti-cheat violation handler ──────────────────────────────────────────
    // ── Offline queue (answers + violations) — must be before handleViolation ──
    const examActive = !submitted && !loading && !!submission && isVerified;
    const {
        isOnline,
        answerQueueSize,
        violationQueueSize,
        queueAnswer,
        queueViolation,
        triggerSync,
    } = useOfflineQueue(submission?._id, examActive);

    const handleViolation = useCallback(async (type, explicitSnapshot = null) => {
        setWarnings(prev => [...prev, { type, time: new Date() }]);

        if (!submissionRef.current || submitted) return;

        // Try to capture snapshot from webcam if not explicitly provided
        const snapshot = explicitSnapshot || webcamRef.current?.captureSnapshot?.() || null;

        let returnedScreenshotUrl = '';
        try {
            // Use offline queue — violation is buffered if offline and flushed on reconnect
            const res = await queueViolation(type, snapshot);
            const responseData = res?.data;
            returnedScreenshotUrl = responseData?.screenshotUrl || '';

            if (type === 'no_face') {
                setNoFaceCount(prev => prev + 1);
            }
            if (responseData?.noFaceCount !== undefined) {
                setNoFaceCount(responseData.noFaceCount);
            }

            // Server triggered auto-submit (tab switch, no-face, multiple faces, fullscreen exit, or total violation limit)
            if (responseData?.autoSubmitted) {
                const reasonMessages = {
                    tab_switch_limit:    'Exam auto-submitted: Tab switch limit exceeded!',
                    no_face_limit:       'Exam auto-submitted: Face not detected — exam auto-submitted!',
                    multiple_faces_limit:'Exam auto-submitted: Multiple people detected in your camera!',
                    face_mismatch_limit: 'Exam auto-submitted: Face mismatch limit exceeded! Unregistered examinee detected.',
                    fullscreen_exit_limit:'Exam auto-submitted: Fullscreen exit limit exceeded!',
                    multi_screen_limit:  'Exam auto-submitted: Multiple monitors or screen mirroring detected!',
                    screen_access_timeout:'Exam auto-submitted: External screen access / duplicate display was not disconnected within 10 seconds!',
                    violation_limit:     'Exam auto-submitted: Maximum violation limit exceeded!',
                    time_expired:        'Exam auto-submitted: Time expired!',
                    no_face_timeout:     'Exam auto-submitted: Face not detected for 10 seconds!',
                };
                const msg = reasonMessages[responseData.autoSubmitReason] || 'Exam auto-submitted due to proctoring violation!';
                toast.error(msg, { duration: 8000 });
                setSubmitResult(responseData);
                setSubmitted(true);
                setAutoSubmitReason(responseData.autoSubmitReason || 'violation_limit');
                if (document.fullscreenElement) document.exitFullscreen?.();
                return;
            }

            // ── Only show generic warnings — NEVER reveal how many violations remain ──
            if (type === 'tab_switch') {
                toast.error('Warning: You switched away from the exam!', { duration: 4000, id: 'tab-switch-warn' });
            }
            if (type === 'fullscreen_exit') {
                toast.error('Warning: Please return to fullscreen mode!', { duration: 4000, id: 'fs-warn' });
            }
            if (type === 'copy_paste') {
                toast.error('Warning: Copy/Paste is not allowed!', { duration: 3000, id: 'cp-warn' });
            }
            if (type === 'multiple_faces') {
                toast.error('Warning: Multiple people detected in your camera!', { duration: 5000, id: 'mf-warn' });
            }
            if (type === 'face_mismatch') {
                toast.error('Warning: Face mismatch detected! Only the registered student is permitted.', { duration: 5000, id: 'mismatch-warn' });
            }
            if (type === 'multi_screen') {
                toast.error('Warning: Multiple screens or screen mirroring detected! Disconnect secondary displays.', { duration: 6000, id: 'multi-screen-warn' });
            }
            // no_face is handled by the countdown overlay — no toast needed
        } catch (_) { /* non-blocking */ }

        // Emit over socket with snapshot / uploaded URL
        if (socket && submissionRef.current) {
            socket.emit('new_violation', {
                examId: submissionRef.current.examId,
                submissionId: submissionRef.current._id,
                studentId: user?._id,
                studentName: user?.name,
                type,
                screenshotUrl: returnedScreenshotUrl || snapshot,
                timestamp: new Date()
            });
        }
    }, [submitted, socket, user, queueViolation]);

    const registeredFaceDescriptor = useMemo(() => {
        // sessionDescriptor is set from the current session's ExamFaceVerificationModal
        if (sessionDescriptor) return sessionDescriptor;
        // user.faceReference is now stored as [Number] array in DB — no JSON.parse needed
        if (Array.isArray(user?.faceReference) && user.faceReference.length > 0) {
            return user.faceReference;
        }
        return null;
    }, [user?.faceReference, sessionDescriptor]);

    const tabSwitchLimit = examRef.current?.proctoringRules?.tabSwitchLimit ?? 3;

    const { tabSwitchCount, fullscreenExitCount, isFullscreen, isMultiScreen, enterFullscreen } =
        useAntiCheat(
            !submitted && !loading && !!submission && isVerified,
            handleViolation,
            tabSwitchLimit,
            { blockMultiScreen: exam?.proctoringRules?.blockMultiScreen !== false }
        );

    // Global F11 key listener to restore fullscreen when out of fullscreen
    useEffect(() => {
        const handleF11Key = (e) => {
            if (e.key === 'F11') {
                e.preventDefault();
                if (!document.fullscreenElement) {
                    enterFullscreen();
                }
            }
        };
        window.addEventListener('keydown', handleF11Key);
        return () => window.removeEventListener('keydown', handleF11Key);
    }, [enterFullscreen]);

    // Active violation detection (disables exam controls ONLY during an actual violation)
    const isFullscreenViolation = fullscreenExitCount > 0 && !isFullscreen;
    const isFaceViolation = examRef.current?.proctoringRules?.faceDetection !== false && !!liveFaceStatus?.activeFaceViolation;
    const isViolationActive = isVerified && !submitted && (isFullscreenViolation || isFaceViolation || noFaceCountdown !== null || isMultiScreen || screenAccessCountdown !== null);

    // ── No-face 10-second countdown → auto-submit ─────────────────────────────
    // Runs whenever liveFaceStatus.activeFaceViolation changes.
    // Uses doSubmitRef so the interval never captures a stale closure.
    useEffect(() => {
        const faceDetectionEnabled = exam?.proctoringRules?.faceDetection !== false;
        if (!isVerified || submitted || !faceDetectionEnabled || !submission) return;

        const faceAbsent = liveFaceStatus?.activeFaceViolation === 'no_face';

        if (faceAbsent && noFaceCountdownRef.current === null) {
            // Face just disappeared — start 10-second countdown
            let count = 10;
            setNoFaceCountdown(count);
            noFaceCountdownRef.current = setInterval(() => {
                count -= 1;
                if (count <= 0) {
                    clearInterval(noFaceCountdownRef.current);
                    noFaceCountdownRef.current = null;
                    setNoFaceCountdown(null);
                    toast.error('Face not detected for 10 seconds — exam auto-submitted!', { duration: 8000 });
                    doSubmitRef.current(true, 'no_face_timeout');
                } else {
                    setNoFaceCountdown(count);
                }
            }, 1000);
        } else if (!faceAbsent && noFaceCountdownRef.current !== null) {
            // Face reappeared — cancel countdown
            clearInterval(noFaceCountdownRef.current);
            noFaceCountdownRef.current = null;
            setNoFaceCountdown(null);
        }
    }, [liveFaceStatus?.activeFaceViolation, isVerified, submitted, exam, submission]);

    // ── Screen Access / Duplicate Display 10-second countdown → auto-submit ──
    useEffect(() => {
        const screenAccessDetectionEnabled = exam?.proctoringRules?.detectScreenAccess !== false && exam?.proctoringRules?.blockMultiScreen !== false;
        if (!isVerified || submitted || !screenAccessDetectionEnabled || !submission) return;

        const isScreenViolation = !!isMultiScreen;

        if (isScreenViolation && screenAccessCountdownRef.current === null) {
            let count = 10;
            setScreenAccessCountdown(count);
            screenAccessCountdownRef.current = setInterval(() => {
                count -= 1;
                if (count <= 0) {
                    clearInterval(screenAccessCountdownRef.current);
                    screenAccessCountdownRef.current = null;
                    setScreenAccessCountdown(null);
                    toast.error('External screen access / duplicate display not resolved within 10 seconds — exam auto-submitted!', { duration: 8000 });
                    doSubmitRef.current(true, 'screen_access_timeout');
                } else {
                    setScreenAccessCountdown(count);
                }
            }, 1000);
        } else if (!isScreenViolation && screenAccessCountdownRef.current !== null) {
            clearInterval(screenAccessCountdownRef.current);
            screenAccessCountdownRef.current = null;
            setScreenAccessCountdown(null);
        }
    }, [isMultiScreen, isVerified, submitted, exam, submission]);

    // ── Timer ──
    const handleExpire = useCallback(async () => {
        if (submitted || !submissionRef.current) return;
        toast('Time is up! Submitting your exam...', { duration: 4000 });
        await doSubmit(true, 'time_expired');
    }, [submitted, doSubmit]);

    const { timeRemaining, isWarning, isCritical, formatted } = useExamTimer(
        initialTimeSeconds,
        submission?._id || examId,
        handleExpire,
        isVerified && !submitted
    );


    // ── Update question state helper ──
    const setQState = useCallback((questionId, status) => {
        // Eagerly update ref so any subsequent ref-reads (e.g. goTo, saveCurrentAnswer)
        // immediately see the new status — avoids the answered → unanswered clobber.
        qStatesRef.current = qStatesRef.current.map(qs =>
            qs.questionId === questionId || qs.questionId?._id === questionId
                ? { ...qs, status }
                : qs
        );
        setQuestionStates(prev =>
            prev.map(qs => qs.questionId === questionId || qs.questionId?._id === questionId
                ? { ...qs, status }
                : qs
            )
        );
        if (submissionRef.current) {
            submissionService.updateQuestionState(submissionRef.current._id, questionId, status)
                .catch(() => {});
        }
    }, []);

    // ── Navigate to a question ──
    // Reads from refs so it always has the latest question/state values,
    // even when called immediately after setQState (which updates the ref synchronously).
    const goTo = useCallback((index) => {
        const prevQ = questionsRef.current[currentIndexRef.current];
        if (prevQ) {
            const prevId = prevQ._id;
            const prevState = qStatesRef.current.find(
                qs => qs.questionId === prevId || qs.questionId?._id === prevId
            );
            // Only mark as 'unanswered' if it was still 'unvisited' — never downgrade answered/marked
            if (prevState?.status === 'unvisited') {
                setQState(prevId, 'unanswered');
            }
        }
        setCurrentIndex(index);
    }, [setQState]);

    // ── Save answer for current question ──
    // Uses offline queue: if offline, answer is buffered to localStorage and
    // synced automatically when connectivity is restored.
    const saveCurrentAnswer = useCallback(async () => {
        const idx = currentIndexRef.current;
        const qs  = questionsRef.current;
        const ans = answersRef.current;
        const qst = qStatesRef.current;

        const q = qs[idx];
        if (!q || !submissionRef.current) return;
        const response = ans[q._id] ?? null;

        setIsSaving(true);
        try {
            const result = await queueAnswer(q._id, q.type, response);

            // result is null when answer was queued offline — still update local state
            const currentQState = qst.find(s => s.questionId === q._id || s.questionId?._id === q._id);
            const cs = currentQState?.status;
            if (response !== null && response !== '' && !(Array.isArray(response) && response.length === 0)) {
                if (cs !== 'answered-marked') setQState(q._id, 'answered');
            } else {
                if (cs !== 'marked' && cs !== 'answered-marked') setQState(q._id, 'unanswered');
            }

            // If server auto-submitted due to expired deadline, handle it
            if (result?.data?.autoSubmitted && result?.data?.autoSubmitReason === 'time_expired') {
                toast.error('Time expired — exam has been auto-submitted.', { duration: 6000 });
                setSubmitResult(result.data);
                setSubmitted(true);
                setAutoSubmitReason('time_expired');
                if (document.fullscreenElement) document.exitFullscreen?.();
            }
        } catch {
            toast.error('Failed to save answer. Please check your connection.');
        } finally {
            setIsSaving(false);
        }
    }, [setQState, queueAnswer]);   // stable: depends on setQState and queueAnswer

    // Clear draft from localStorage after answer is saved to server
    const clearDraft = useCallback((questionId) => {
        if (!submissionRef.current) return;
        try {
            localStorage.removeItem(`exam_draft_${submissionRef.current._id}_${questionId}`);
        } catch { /* ignore */ }
    }, []);

    // ── Controls ──
    const handleSaveAndNext = async () => {
        const q = questionsRef.current[currentIndexRef.current];
        await saveCurrentAnswer();
        // Clear localStorage draft after saving to server
        if (q) clearDraft(q._id);
        const idx = currentIndexRef.current;
        const total = questionsRef.current.length;
        if (idx < total - 1) goTo(idx + 1);
        else setShowSubmitModal(true);
    };

    const handleMarkAndNext = () => {
        const idx = currentIndexRef.current;
        const q   = questionsRef.current[idx];
        if (q) {
            const ans = answersRef.current[q._id];
            const hasAnswer = ans !== null && ans !== undefined && ans !== '' && !(Array.isArray(ans) && ans.length === 0);
            setQState(q._id, hasAnswer ? 'answered-marked' : 'marked');
        }
        const total = questionsRef.current.length;
        if (idx < total - 1) goTo(idx + 1);
    };

    const handleClearResponse = () => {
        const q = questionsRef.current[currentIndexRef.current];
        if (!q) return;
        setAnswers(prev => ({ ...prev, [q._id]: null }));
        setQState(q._id, 'unanswered');
    };

    const handleAnswerChange = (response) => {
        const q = questionsRef.current[currentIndexRef.current];
        if (!q) return;
        // Eagerly update ref so saveCurrentAnswer always reads the freshest value
        answersRef.current = { ...answersRef.current, [q._id]: response };
        setAnswers(prev => ({ ...prev, [q._id]: response }));
    };

    // ── Loading ──
    if (loading) {
        return (
            <div className="take-exam-loading">
                <div className="take-exam-spinner" />
                <p>Loading your exam...</p>
            </div>
        );
    }

    // ── Submitted confirmation screen ──
    if (submitted && (submitResult || autoSubmitReason)) {
        const isAutoSubmit = !!autoSubmitReason;
        const reasonLabel = autoSubmitReason === 'tab_switch_limit'
            ? 'Your exam was auto-submitted because you exceeded the tab switch limit.'
            : autoSubmitReason === 'no_face_limit'
            ? 'Your exam was auto-submitted because your face was repeatedly missing from the camera.'
            : autoSubmitReason === 'multiple_faces_limit'
            ? 'Your exam was auto-submitted because multiple people were repeatedly detected in your webcam frame.'
            : autoSubmitReason === 'fullscreen_exit_limit'
            ? 'Your exam was auto-submitted because you repeatedly exited required fullscreen mode.'
            : autoSubmitReason === 'violation_limit'
            ? 'Your exam was auto-submitted because maximum proctoring violation limits were exceeded.'
            : autoSubmitReason === 'time_expired'
            ? 'Your exam was auto-submitted because the time expired.'
            : 'Your exam was auto-submitted due to proctoring violations.';

        return (
            <div className="take-exam-submitted">
                <div className={`submitted-card submitted-card--pending${isAutoSubmit ? ' submitted-card--auto' : ''}`}>
                    {/* Success check icon */}
                    <div className="submitted-card__icon-wrap">
                        <svg className="submitted-card__check" viewBox="0 0 52 52" fill="none">
                            <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2"/>
                            <path d="M14 26l8 8 16-16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                    </div>

                    <h1>Quiz Submitted!</h1>
                    <p className="submitted-card__exam">{exam?.title}</p>

                    {/* Auto-submit reason */}
                    {isAutoSubmit && reasonLabel && (
                        <div className="submitted-card__auto-banner">
                            {reasonLabel}
                        </div>
                    )}

                    {/* Pending result message */}
                    <div className="submitted-card__pending">
                        <div className="submitted-card__pending-icon">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12 6 12 12 16 14"/>
                            </svg>
                        </div>
                        <div>
                            <p className="submitted-card__pending-title">Result will be published soon</p>
                            <p className="submitted-card__pending-sub">
                                Your responses have been recorded. The proctor will review and publish your results. You will be able to see your score and detailed feedback on the <strong>My Results</strong> page.
                            </p>
                        </div>
                    </div>

                    {/* Time spent only — not score */}
                    {submitResult?.timeSpent && (
                        <div className="submitted-card__time">
                            Time taken: {Math.floor(submitResult.timeSpent / 60)}m {submitResult.timeSpent % 60}s
                        </div>
                    )}

                    <button className="submitted-card__btn" onClick={() => navigate('/student/results')}>
                        Go to My Results
                    </button>
                </div>
            </div>
        );
    }

    const currentQuestion = questions[currentIndex];

    return (
        <div className="take-exam">
            {/* Offline status banner */}
            {!isOnline && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0,
                    background: '#92400e', color: '#fef3c7',
                    padding: '0.45rem 1rem', zIndex: 9998,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    gap: '0.65rem', fontSize: '0.82rem', fontWeight: 700,
                }}>
                    <span>No internet connection</span>
                    {answerQueueSize > 0 && (
                        <span style={{ background: 'rgba(0,0,0,.25)', borderRadius: 6, padding: '2px 8px' }}>
                            {answerQueueSize} answer{answerQueueSize !== 1 ? 's' : ''} queued — will sync when reconnected
                        </span>
                    )}
                    {violationQueueSize > 0 && (
                        <span style={{ background: 'rgba(0,0,0,.25)', borderRadius: 6, padding: '2px 8px' }}>
                            {violationQueueSize} event{violationQueueSize !== 1 ? 's' : ''} queued
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={triggerSync}
                        style={{
                            background: 'rgba(255, 255, 255, 0.2)',
                            border: '1px solid rgba(255, 255, 255, 0.45)',
                            color: '#fff',
                            borderRadius: '4px',
                            padding: '2px 10px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            marginLeft: '0.4rem',
                            outline: 'none',
                        }}
                    >
                        Sync Now
                    </button>
                </div>
            )}
            {isOnline && (answerQueueSize > 0 || violationQueueSize > 0) && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0,
                    background: '#065f46', color: '#d1fae5',
                    padding: '0.45rem 1rem', zIndex: 9998,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    gap: '0.65rem', fontSize: '0.82rem', fontWeight: 700,
                }}>
                    Back online — syncing {answerQueueSize + violationQueueSize} queued item{answerQueueSize + violationQueueSize !== 1 ? 's' : ''}...
                </div>
            )}

            {/* ── No-face countdown warning overlay ───────────────────────────── */}
            {noFaceCountdown !== null && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 9997,
                    background: 'rgba(0,0,0,0.82)',
                    backdropFilter: 'blur(6px)',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: '1.5rem',
                    animation: 'fadeIn 0.2s ease',
                }}>
                    {/* Pulsing warning icon */}
                    <div style={{
                        width: 90, height: 90, borderRadius: '50%',
                        background: 'rgba(239,68,68,0.15)',
                        border: '3px solid #ef4444',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        animation: 'efvPulse 1s ease-in-out infinite',
                        boxShadow: '0 0 40px rgba(239,68,68,0.4)',
                    }}>
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                            <circle cx="12" cy="13" r="4"/>
                        </svg>
                    </div>

                    {/* Countdown circle */}
                    <div style={{
                        width: 96, height: 96, borderRadius: '50%',
                        background: noFaceCountdown <= 3 ? '#dc2626' : '#b45309',
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        boxShadow: `0 0 48px ${noFaceCountdown <= 3 ? 'rgba(220,38,38,0.7)' : 'rgba(180,83,9,0.6)'}`,
                        transition: 'background 0.3s',
                    }}>
                        <span style={{ fontSize: '2.6rem', fontWeight: 900, color: '#fff', lineHeight: 1 }}>
                            {noFaceCountdown}
                        </span>
                        <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                            SECONDS
                        </span>
                    </div>

                    <div style={{ textAlign: 'center', maxWidth: 420, padding: '0 1.5rem' }}>
                        <p style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fca5a5', margin: '0 0 0.6rem' }}>
                            Face Not Detected
                        </p>
                        <p style={{ fontSize: '0.95rem', color: '#fcd34d', fontWeight: 600, margin: '0 0 0.4rem' }}>
                            Please look directly at your webcam immediately.
                        </p>
                        <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: 0 }}>
                            All exam controls are disabled. Your exam will be auto-submitted
                            if your face is not detected within {noFaceCountdown} second{noFaceCountdown !== 1 ? 's' : ''}.
                        </p>
                    </div>
                </div>
            )}

            {/* ── Screen Access / Duplicate Display Countdown Warning Overlay ── */}
            {screenAccessCountdown !== null && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 9998,
                    background: 'rgba(0,0,0,0.85)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: '1.5rem',
                    animation: 'fadeIn 0.2s ease',
                }}>
                    {/* Pulsing monitor warning icon */}
                    <div style={{
                        width: 90, height: 90, borderRadius: '50%',
                        background: 'rgba(239,68,68,0.15)',
                        border: '3px solid #ef4444',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        animation: 'efvPulse 1s ease-in-out infinite',
                        boxShadow: '0 0 40px rgba(239,68,68,0.4)',
                    }}>
                        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
                            <line x1="8" y1="21" x2="16" y2="21"/>
                            <line x1="12" y1="17" x2="12" y2="21"/>
                        </svg>
                    </div>

                    {/* Countdown circle */}
                    <div style={{
                        width: 96, height: 96, borderRadius: '50%',
                        background: screenAccessCountdown <= 3 ? '#dc2626' : '#b45309',
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        boxShadow: `0 0 48px ${screenAccessCountdown <= 3 ? 'rgba(220,38,38,0.7)' : 'rgba(180,83,9,0.6)'}`,
                        transition: 'background 0.3s',
                    }}>
                        <span style={{ fontSize: '2.6rem', fontWeight: 900, color: '#fff', lineHeight: 1 }}>
                            {screenAccessCountdown}
                        </span>
                        <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                            SECONDS
                        </span>
                    </div>

                    <div style={{ textAlign: 'center', maxWidth: 460, padding: '0 1.5rem' }}>
                        <p style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fca5a5', margin: '0 0 0.6rem' }}>
                            External Screen Access / Duplicate Display Detected
                        </p>
                        <p style={{ fontSize: '0.95rem', color: '#fcd34d', fontWeight: 600, margin: '0 0 0.4rem' }}>
                            Please disconnect external monitors or stop screen projection immediately.
                        </p>
                        <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: 0 }}>
                            All exam controls are disabled. Your exam will be auto-submitted if unauthorized screen access or duplicate display is not removed within {screenAccessCountdown} second{screenAccessCountdown !== 1 ? 's' : ''}.
                        </p>
                    </div>
                </div>
            )}

            {/* Fixed top header */}
            <ExamHeader
                examTitle={exam?.title}
                subject={exam?.subject}
                studentName={user?.name}
                formatted={formatted}
                isWarning={isWarning}
                isCritical={isCritical}
                isFullscreen={isFullscreen}
                onEnterFullscreen={enterFullscreen}
                tabSwitchCount={tabSwitchCount}
                fullscreenExitCount={fullscreenExitCount}
                tabSwitchLimit={exam?.proctoringRules?.tabSwitchLimit ?? 3}
                noFaceCount={noFaceCount}
                noFaceLimit={exam?.proctoringRules?.noFaceLimit ?? 3}
                enableNoFaceLimit={exam?.proctoringRules?.enableNoFaceLimit !== false}
                onSubmit={() => setShowSubmitModal(true)}
                onShowInstructions={() => setShowInstructions(true)}
            />

            {/* Violation Lockdown Banner */}
            {isViolationActive && !submitted && (
                <div className="exam-lockdown-banner">
                    <span>
                        <strong>Exam Controls Disabled:</strong>{' '}
                        {isMultiScreen
                            ? 'Multiple monitors or screen mirroring detected. Please disconnect external screens or disable display duplication to unlock exam controls.'
                            : isFullscreenViolation && isFaceViolation
                            ? 'You must return to Fullscreen mode and ensure your face is clearly visible to unlock exam controls.'
                            : isFullscreenViolation
                            ? 'Fullscreen mode is required. Press F11 or click below to return to fullscreen and unlock controls.'
                            : liveFaceStatus?.activeFaceViolation === 'multiple_faces'
                            ? `Multiple faces detected (${liveFaceStatus?.faceCount || 2}). Only the examinee may be visible to unlock controls.`
                            : 'No face detected in camera frame. Face the webcam directly to unlock exam controls.'}
                    </span>
                    {isFullscreenViolation && (
                        <button type="button" onClick={enterFullscreen}>
                            Return to Fullscreen (F11)
                        </button>
                    )}
                </div>
            )}

            {/* Main layout */}
            <div className={`take-exam__body${isViolationActive ? ' take-exam__body--locked' : ''}`}>
                {/* Question area */}
                <div className="take-exam__main">
                    <QuestionPanel
                        question={currentQuestion}
                        index={currentIndex}
                        total={questions.length}
                        answer={answers[currentQuestion?._id] ?? null}
                        onAnswer={handleAnswerChange}
                        onClear={() => {
                            handleClearResponse();
                            if (currentQuestion?._id && submission?._id) {
                                try { localStorage.removeItem(`exam_draft_${submission._id}_${currentQuestion._id}`); } catch {}
                            }
                        }}
                        optionOrder={optionOrders[currentQuestion?._id] || null}
                        disabled={isViolationActive}
                        submissionId={submission?._id}
                    />
                </div>

                {/* Right sidebar */}
                <div className="take-exam__sidebar">
                    <NavigationPanel
                        questions={questions}
                        questionStates={questionStates}
                        currentIndex={currentIndex}
                        onNavigate={goTo}
                        studentName={user?.name}
                        disabled={isViolationActive}
                    />
                </div>
            </div>

            {/* Fixed bottom controls */}
            <ExamControls
                currentIndex={currentIndex}
                total={questions.length}
                onPrevious={() => goTo(currentIndex - 1)}
                onSaveAndNext={handleSaveAndNext}
                onNext={() => goTo(currentIndex + 1)}
                onMarkAndNext={handleMarkAndNext}
                onClearResponse={handleClearResponse}
                isSaving={isSaving}
                disabled={isViolationActive}
            />

            {/* Anti-cheat warnings — generic toasts only, no counts shown to student */}
            <AntiCheatOverlay warnings={warnings} />

            {/* Submit confirmation modal */}
            {showSubmitModal && (
                <SubmitModal
                    exam={exam}
                    questions={questions}
                    questionStates={questionStates}
                    timeRemaining={timeRemaining}
                    onCancel={() => setShowSubmitModal(false)}
                    onConfirm={() => doSubmit(false)}
                    isSubmitting={isSubmitting}
                />
            )}

            {/* Instructions panel */}
            {showInstructions && (
                <InstructionsPanel
                    exam={exam}
                    onClose={() => setShowInstructions(false)}
                />
            )}

            {/* Webcam Monitor — student's face shown during exam */}
            {exam?.proctoringRules?.faceDetection !== false && (
                <WebcamMonitor 
                    ref={webcamRef}
                    active={!submitted && !loading && isVerified} 
                    onViolation={handleViolation} 
                    registeredFaceDescriptor={registeredFaceDescriptor}
                    onStatusChange={setLiveFaceStatus}
                />
            )}

            {/* Mandatory Identity & Face Verification Gate */}
            {!isVerified && !loading && !submitted && (
                <ExamFaceVerificationModal
                    examTitle={exam?.title}
                    isResume={isResume}
                    registeredDescriptor={registeredFaceDescriptor}
                    registrationPhoto={user?.registrationPhoto}
                    onVerified={({ snapshot, descriptor }) => {
                        setEntrySnapshot(snapshot);
                        // descriptor is already a plain number array — no parsing needed
                        if (Array.isArray(descriptor) && descriptor.length > 0) {
                            setSessionDescriptor(descriptor);
                        }
                        setIsVerified(true);
                        // Request fullscreen HERE — this callback is triggered by a user
                        // click inside the modal, which satisfies the browser's user-gesture
                        // requirement for requestFullscreen().
                        if (exam?.proctoringRules?.fullScreenRequired !== false) {
                            enterFullscreen();
                        }
                    }}
                    onCancel={() => navigate('/student/exams')}
                />
            )}
        </div>
    );
}
