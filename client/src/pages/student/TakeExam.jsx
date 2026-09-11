import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import '../../styles/TakeExam.css';
import '../../styles/AvailableExams.css';
import useAuth from '../../hooks/useAuth';
import submissionService from '../../services/submissionService';
import { useExamTimer } from '../../hooks/useExamTimer';
import { useAntiCheat } from '../../hooks/useAntiCheat';
import ExamHeader from '../../components/exam/ExamHeader';
import QuestionPanel from '../../components/exam/QuestionPanel';
import NavigationPanel from '../../components/exam/NavigationPanel';
import ExamControls from '../../components/exam/ExamControls';
import SubmitModal from '../../components/exam/SubmitModal';
import AntiCheatOverlay from '../../components/exam/AntiCheatOverlay';

export default function TakeExam() {
    const { examId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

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

    // ── UI state ──
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [isSubmitting, setIsSubmitting]       = useState(false);
    const [isSaving, setIsSaving]               = useState(false);
    const [submitted, setSubmitted]             = useState(false);
    const [submitResult, setSubmitResult]       = useState(null);
    const [warnings, setWarnings]               = useState([]);
    const [autoSubmitReason, setAutoSubmitReason] = useState(null);

    const submissionRef = useRef(null);
    const examRef       = useRef(null);          // needed for proctor rules in handleViolation

    // ── Load exam data ──
    useEffect(() => {
        const load = async () => {
            try {
                const data = await submissionService.startExam(examId);
                const sub  = data.data.submission;
                const ex   = data.data.exam;
                const qs   = data.data.questions;       // already shuffled by server
                const opts = data.data.optionOrders || {};

                setExam(ex);
                examRef.current = ex;
                setSubmission(sub);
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
                toast.error(err.response?.data?.message || 'Failed to load exam.');
                navigate('/student/exams');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [examId, navigate]);

    // ── Final submit ──
    const doSubmit = useCallback(async (auto = false, reason = null) => {
        if (!submissionRef.current) return;
        setIsSubmitting(true);
        try {
            const res = await submissionService.submitExam(submissionRef.current._id);
            setSubmitResult(res.data);
            setSubmitted(true);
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

    // ── Anti-cheat violation handler ──────────────────────────────────────────
    const handleViolation = useCallback(async (type) => {
        setWarnings(prev => [...prev, { type, time: new Date() }]);

        if (!submissionRef.current || submitted) return;

        try {
            const res = await submissionService.logViolation(submissionRef.current._id, type);
            const responseData = res?.data;

            // Server triggered auto-submit (tab switch limit reached)
            if (responseData?.autoSubmitted) {
                toast.error('Exam auto-submitted: tab switch limit exceeded!', { duration: 6000 });
                setSubmitResult(responseData);
                setSubmitted(true);
                setAutoSubmitReason('tab_switch_limit');
                if (document.fullscreenElement) document.exitFullscreen?.();
                return;
            }

            // Warn about remaining tab switches
            if (type === 'tab_switch' && responseData?.remainingTabSwitches !== undefined) {
                const remaining = responseData.remainingTabSwitches;
                if (remaining > 0) {
                    toast.error(`Warning: ${remaining} tab switch${remaining !== 1 ? 'es' : ''} remaining before auto-submit!`, { duration: 5000 });
                }
            }
        } catch (_) { /* non-blocking */ }
    }, [submitted]);

    const tabSwitchLimit = examRef.current?.proctoringRules?.tabSwitchLimit ?? 3;

    const { tabSwitchCount, fullscreenExitCount, isFullscreen, enterFullscreen } =
        useAntiCheat(!submitted && !loading && !!submission, handleViolation, tabSwitchLimit);

    // ── Timer ──
    const handleExpire = useCallback(async () => {
        if (submitted || !submissionRef.current) return;
        toast('Time is up! Submitting your exam...', { duration: 4000 });
        await doSubmit(true, 'time_expired');
    }, [submitted, doSubmit]);

    const { timeRemaining, isWarning, isCritical, formatted } = useExamTimer(
        exam?.duration || 60,
        submission?._id || examId,
        handleExpire
    );

    // ── Update question state helper ──
    const setQState = useCallback((questionId, status) => {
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
    const goTo = useCallback((index) => {
        const prev = questions[currentIndex];
        if (prev) {
            const prevId = prev._id;
            const currentQState = questionStates.find(qs => qs.questionId === prevId || qs.questionId?._id === prevId);
            if (currentQState?.status === 'unvisited') {
                setQState(prevId, 'unanswered');
            }
        }
        setCurrentIndex(index);
    }, [currentIndex, questions, questionStates, setQState]);

    // ── Save answer for current question ──
    const saveCurrentAnswer = useCallback(async () => {
        const q = questions[currentIndex];
        if (!q || !submissionRef.current) return;
        const response = answers[q._id] ?? null;

        setIsSaving(true);
        try {
            await submissionService.saveAnswer(submissionRef.current._id, {
                questionId: q._id,
                type: q.type,
                response,
            });

            const currentQState = questionStates.find(qs => qs.questionId === q._id || qs.questionId?._id === q._id);
            const cs = currentQState?.status;
            if (response !== null && response !== '' && !(Array.isArray(response) && response.length === 0)) {
                if (cs !== 'answered-marked') setQState(q._id, 'answered');
            } else {
                if (cs !== 'marked' && cs !== 'answered-marked') setQState(q._id, 'unanswered');
            }
        } catch {
            toast.error('Failed to save answer.');
        } finally {
            setIsSaving(false);
        }
    }, [currentIndex, questions, answers, questionStates, setQState]);

    // ── Controls ──
    const handleSaveAndNext = async () => {
        await saveCurrentAnswer();
        if (currentIndex < questions.length - 1) goTo(currentIndex + 1);
        else setShowSubmitModal(true);
    };

    const handleMarkAndNext = async () => {
        const q = questions[currentIndex];
        if (q) {
            const hasAnswer = answers[q._id] !== null && answers[q._id] !== undefined && answers[q._id] !== '';
            setQState(q._id, hasAnswer ? 'answered-marked' : 'marked');
        }
        if (currentIndex < questions.length - 1) goTo(currentIndex + 1);
    };

    const handleClearResponse = () => {
        const q = questions[currentIndex];
        if (!q) return;
        setAnswers(prev => ({ ...prev, [q._id]: null }));
        setQState(q._id, 'unanswered');
    };

    const handleAnswerChange = (response) => {
        const q = questions[currentIndex];
        if (!q) return;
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
            : autoSubmitReason === 'time_expired'
            ? 'Your exam was auto-submitted because the time expired.'
            : null;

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
                onSubmit={() => setShowSubmitModal(true)}
            />

            {/* Fullscreen warning banner */}
            {!isFullscreen && !submitted && (
                <div className="fullscreen-warning-banner">
                    <span>Fullscreen mode is required. Exiting fullscreen is a violation.</span>
                    <button onClick={enterFullscreen}>Return to Fullscreen</button>
                </div>
            )}

            {/* Main layout */}
            <div className="take-exam__body">
                {/* Question area */}
                <div className="take-exam__main">
                    <QuestionPanel
                        question={currentQuestion}
                        index={currentIndex}
                        total={questions.length}
                        answer={answers[currentQuestion?._id] ?? null}
                        onAnswer={handleAnswerChange}
                        onClear={handleClearResponse}
                        optionOrder={optionOrders[currentQuestion?._id] || null}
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
            />

            {/* Anti-cheat warnings */}
            <AntiCheatOverlay
                warnings={warnings}
                tabSwitchCount={tabSwitchCount}
                tabSwitchLimit={exam?.proctoringRules?.tabSwitchLimit ?? 3}
                fullscreenExitCount={fullscreenExitCount}
            />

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
        </div>
    );
}
