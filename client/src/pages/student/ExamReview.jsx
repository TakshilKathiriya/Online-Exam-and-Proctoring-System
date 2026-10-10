import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import submissionService from '../../services/submissionService';
import examService from '../../services/examService';
import { downloadStudentResultPDF } from '../../services/pdfService';
import './ExamReview.css';

const gradeColor = (g) => {
    if (!g) return '#94a3b8';
    if (g === 'A+' || g === 'A') return '#22c55e';
    if (g === 'B+' || g === 'B') return '#3b82f6';
    if (g === 'C+' || g === 'C') return '#f59e0b';
    if (g === 'D') return '#f97316';
    return '#ef4444';
};

const formatDate = (d) =>
    d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const formatTime = (s) => s ? `${Math.floor(s / 60)}m ${s % 60}s` : '—';

// ── Answer display helpers ─────────────────────────────────────────────────────
function MCQAnswer({ options, studentAnswer, correctAnswer, correctAnswers }) {
    // Normalize: multi-correct uses correctAnswers array; single-correct uses correctAnswer string
    const multiCorrect = Array.isArray(correctAnswers) && correctAnswers.length > 0;
    const studentArr = Array.isArray(studentAnswer) ? studentAnswer : (studentAnswer ? [studentAnswer] : []);
    return (
        <div className="er-options">
            {options.map((opt, i) => {
                const isCorrectOpt = multiCorrect ? correctAnswers.includes(opt) : opt === correctAnswer;
                const isStudentOpt = studentArr.includes(opt);
                return (
                    <div key={i} className={`er-option${isCorrectOpt ? ' er-option--correct' : ''}${isStudentOpt && !isCorrectOpt ? ' er-option--wrong' : ''}${isStudentOpt && isCorrectOpt ? ' er-option--right' : ''}`}>
                        <span className="er-option__key">{String.fromCharCode(65 + i)}</span>
                        <span className="er-option__text">{opt}</span>
                        <span className="er-option__tags">
                            {isCorrectOpt && <span className="er-tag er-tag--correct">Correct Answer</span>}
                            {isStudentOpt && !isCorrectOpt && <span className="er-tag er-tag--wrong">Your Answer</span>}
                            {isStudentOpt && isCorrectOpt && <span className="er-tag er-tag--right">Your Answer</span>}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function TrueFalseAnswer({ studentAnswer, correctAnswer }) {
    return (
        <div className="er-options">
            {['True', 'False'].map(val => {
                const isStudent = val === studentAnswer;
                const isCorrect = val === correctAnswer;
                return (
                    <div key={val} className={`er-option${isCorrect ? ' er-option--correct' : ''}${isStudent && !isCorrect ? ' er-option--wrong' : ''}${isStudent && isCorrect ? ' er-option--right' : ''}`}>
                        <span className="er-option__text">{val}</span>
                        {isCorrect && <span className="er-tag er-tag--correct">Correct</span>}
                        {isStudent && !isCorrect && <span className="er-tag er-tag--wrong">Your Answer</span>}
                    </div>
                );
            })}
        </div>
    );
}

function DescriptiveAnswer({ studentAnswer, referenceAnswer }) {
    return (
        <div className="er-descriptive">
            <div className="er-ans-block">
                <div className="er-ans-label">Your Answer</div>
                <div className="er-ans-text">
                    {studentAnswer
                        ? String(studentAnswer)
                        : <em className="er-no-ans">No answer provided</em>}
                </div>
            </div>
            {referenceAnswer && (
                <div className="er-ans-block er-ans-block--ref">
                    <div className="er-ans-label er-ans-label--ref">Reference Answer</div>
                    <div className="er-ans-text er-ans-text--ref">{referenceAnswer}</div>
                </div>
            )}
        </div>
    );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function ExamReview() {
    const { submissionId } = useParams();
    const navigate = useNavigate();

    const [submission, setSubmission] = useState(null);
    const [questions, setQuestions]   = useState([]);
    const [loading, setLoading]       = useState(true);
    const [error, setError]           = useState(null);

    useEffect(() => {
        const load = async () => {
            try {
                const subRes = await submissionService.getSubmissionById(submissionId);
                const sub = subRes.data;

                // Guard: only show if results published
                if (!sub.resultsPublished) {
                    setError('pending');
                    return;
                }

                setSubmission(sub);

                // Load questions for this exam
                const examId = sub.examId?._id || sub.examId;
                const qRes = await examService.getQuestions(examId);
                setQuestions(qRes.data || []);
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load review.');
                navigate('/student/results');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [submissionId, navigate]);

    if (loading) {
        return (
            <div className="er-loading">
                <div className="er-spinner" />
                <span>Loading your review…</span>
            </div>
        );
    }

    if (error === 'pending') {
        return (
            <div className="er-gated">
                <div className="er-gated__icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="12 6 12 12 16 14"/>
                    </svg>
                </div>
                <h2>Results Not Yet Published</h2>
                <p>The proctor has not published results for this exam yet. Please check back later.</p>
                <Link to="/student/results" className="er-gated__btn">← Back to My Results</Link>
            </div>
        );
    }

    if (!submission) return null;

    const exam = submission.examId;
    const effectiveScore = submission.overriddenTotalScore ?? submission.totalScore;
    const effectivePct   = submission.overriddenPercentage ?? submission.percentage;
    const effectiveGrade = submission.overriddenGradeLetter || submission.gradeLetter;
    const isOverridden   = submission.overriddenTotalScore !== null && submission.overriddenTotalScore !== undefined;

    const getStudentAnswerObj = (qId) => {
        return (submission.answers || []).find(a => a.questionId?.toString() === qId?.toString());
    };

    const getStudentAnswer = (qId) => {
        const a = getStudentAnswerObj(qId);
        return a?.response ?? null;
    };

    const getOverride = (qId) => {
        return (submission.gradeOverrides || []).find(g => g.questionId?.toString() === qId?.toString());
    };

    // Compute per-question auto score (MCQ, True/False, and OpenAI Descriptive)
    const autoScore = (q) => {
        const ansObj = getStudentAnswerObj(q._id);
        const ans = ansObj?.response;
        if (q.type === 'mcq') {
            const isMulti = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0;
            if (isMulti) {
                const studentArr = Array.isArray(ans) ? ans : [];
                const correct = q.correctAnswers;
                const perfect = studentArr.length === correct.length &&
                    correct.every(c => studentArr.includes(c)) &&
                    studentArr.every(s => correct.includes(s));
                return perfect ? q.marks : 0;
            }
            return ans === q.correctAnswer ? q.marks : 0;
        }
        if (q.type === 'truefalse' && ans === q.correctAnswer) return q.marks;
        if (q.type === 'descriptive' && ansObj?.aiScore !== undefined && ansObj?.aiScore !== null) {
            return ansObj.aiScore;
        }
        return 0;
    };

    const effectiveQScore = (q) => {
        const ov = getOverride(q._id);
        if (ov) return ov.awardedMarks;
        return autoScore(q);
    };

    return (
        <div className="er-page">
            {/* ── Header ── */}
            <div className="er-header">
                <div className="er-header__left">
                    <button className="er-back-btn" onClick={() => navigate('/student/results')}>
                        ← My Results
                    </button>
                    <div>
                        <h1 className="er-header__title">{exam?.title}</h1>
                        <p className="er-header__sub">{exam?.subject} · Submitted {formatDate(submission.submittedAt)}</p>
                    </div>
                </div>
                <button
                    className="er-pdf-btn"
                    style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: 'var(--primary-light)',
                        background: 'rgba(99,102,241,0.1)',
                        border: '1px solid rgba(99,102,241,0.2)',
                        borderRadius: '0.5rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                    }}
                    onClick={() => {
                        try {
                            downloadStudentResultPDF(submission, questions, exam);
                            toast.success('PDF report generated successfully');
                        } catch (err) {
                            toast.error('Failed to generate PDF');
                        }
                    }}
                >
                    Download PDF Report
                </button>
            </div>

            {/* ── Score Summary Banner ── */}
            <div className="er-score-banner">
                <div className="er-score-main">
                    <span className="er-score-main__pct" style={{ color: gradeColor(effectiveGrade) }}>
                        {effectivePct}%
                    </span>
                    <span className="er-score-main__grade" style={{ color: gradeColor(effectiveGrade) }}>
                        Grade {effectiveGrade}
                    </span>
                    {isOverridden && <span className="er-overridden-badge">Proctor Reviewed</span>}
                </div>
                <div className="er-score-details">
                    <div className="er-score-detail">
                        <span>Score</span>
                        <strong>{effectiveScore} / {submission.maxScore}</strong>
                    </div>
                    {isOverridden && (
                        <div className="er-score-detail er-score-detail--auto">
                            <span>Auto Score</span>
                            <strong>{submission.totalScore} / {submission.maxScore}</strong>
                        </div>
                    )}
                    <div className="er-score-detail">
                        <span>Time</span>
                        <strong>{formatTime(submission.timeSpent)}</strong>
                    </div>
                    <div className="er-score-detail">
                        <span>Violations</span>
                        <strong>{(submission.tabSwitchCount || 0) + (submission.fullscreenExitCount || 0) + (submission.noFaceCount || 0)}</strong>
                    </div>
                    <div className="er-score-detail">
                        <span>Published</span>
                        <strong>{formatDate(submission.publishedAt)}</strong>
                    </div>
                </div>
            </div>

            {/* ── Questions ── */}
            <div className="er-questions">
                {questions.map((q, qi) => {
                    const studentAnsObj = getStudentAnswerObj(q._id);
                    const studentAns    = studentAnsObj?.response ?? null;
                    const override      = getOverride(q._id);
                    const qScore        = effectiveQScore(q);
                    const isCorrectMCQ = q.type === 'mcq' && (() => {
                        const isMulti = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0;
                        if (isMulti) {
                            const studentArr = Array.isArray(studentAns) ? studentAns : [];
                            const correct = q.correctAnswers;
                            return studentArr.length === correct.length &&
                                correct.every(c => studentArr.includes(c)) &&
                                studentArr.every(s => correct.includes(s));
                        }
                        return studentAns === q.correctAnswer;
                    })();
                    const isWrongMCQ = q.type === 'mcq' && !isCorrectMCQ;

                    return (
                        <div
                            key={q._id}
                            className={`er-qblock${isCorrectMCQ ? ' er-qblock--correct' : isWrongMCQ ? ' er-qblock--wrong' : ''}`}
                        >
                            {/* Question header */}
                            <div className="er-qblock__header">
                                <div className="er-qblock__meta">
                                    <span className="er-qblock__num">Q{qi + 1}</span>
                                    <span className="er-qblock__type">{q.type.toUpperCase()}</span>
                                    {isCorrectMCQ && <span className="er-correct-indicator">Correct</span>}
                                    {isWrongMCQ   && <span className="er-wrong-indicator">Incorrect</span>}
                                    {q.type !== 'mcq' && q.type !== 'truefalse' && (
                                        <span className="er-reviewed-indicator">
                                            {override ? 'Proctor Reviewed' : studentAnsObj?.aiScore !== undefined && studentAnsObj?.aiScore !== null ? 'AI Evaluated' : 'Pending'}
                                        </span>
                                    )}
                                </div>
                                <div className="er-qblock__score">
                                    <span className="er-qblock__score-val" style={{ color: qScore === q.marks ? '#22c55e' : qScore > 0 ? '#f59e0b' : '#ef4444' }}>
                                        {qScore}
                                    </span>
                                    <span className="er-qblock__score-max">/ {q.marks}</span>
                                    {override ? (
                                        <span className="er-qblock__score-tag">Overridden</span>
                                    ) : q.type === 'descriptive' && studentAnsObj?.aiScore !== undefined && studentAnsObj?.aiScore !== null ? (
                                        <span className="er-qblock__score-tag er-qblock__score-tag--ai">AI Graded</span>
                                    ) : null}
                                </div>
                            </div>

                            {/* Question text */}
                            <p className="er-qblock__text">{q.questionText}</p>

                            {/* Question image (if uploaded by proctor) */}
                            {q.imageUrl && (
                                <div style={{
                                    margin: '0.75rem 0 1rem',
                                    borderRadius: '0.5rem',
                                    overflow: 'hidden',
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    display: 'inline-block',
                                }}>
                                    <img
                                        src={q.imageUrl}
                                        alt="Question figure"
                                        style={{
                                            display: 'block',
                                            maxWidth: '100%',
                                            maxHeight: '300px',
                                            objectFit: 'contain',
                                        }}
                                    />
                                </div>
                            )}

                            {/* Answers */}
                            {q.type === 'mcq' && q.options && (
                                <MCQAnswer
                                    options={q.options}
                                    studentAnswer={studentAns}
                                    correctAnswer={q.correctAnswer}
                                    correctAnswers={q.correctAnswers}
                                />
                            )}
                            {q.type === 'truefalse' && (
                                <TrueFalseAnswer studentAnswer={studentAns} correctAnswer={q.correctAnswer} />
                            )}
                            {(q.type === 'descriptive' || q.type === 'numerical') && (
                                <DescriptiveAnswer studentAnswer={studentAns} referenceAnswer={q.referenceAnswer} />
                            )}

                            {/* OpenAI Evaluation feedback for descriptive answers */}
                            {q.type === 'descriptive' && studentAnsObj?.aiFeedback && (
                                <div className="er-ai-feedback">
                                    <div className="er-ai-feedback__header">
                                        <span className="er-ai-feedback__badge">AI Evaluator Feedback</span>
                                        <span className="er-ai-feedback__score">
                                            AI Score: <strong>{studentAnsObj.aiScore ?? 0}</strong> / {q.marks}
                                        </span>
                                    </div>
                                    <p className="er-ai-feedback__text">{studentAnsObj.aiFeedback}</p>
                                </div>
                            )}

                            {/* Proctor feedback */}
                            {override?.feedback && (
                                <div className="er-feedback">
                                    <div className="er-feedback__label">Proctor Feedback</div>
                                    <p className="er-feedback__text">{override.feedback}</p>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
