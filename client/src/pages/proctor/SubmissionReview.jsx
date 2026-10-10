import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import submissionService from '../../services/submissionService';
import examService from '../../services/examService';
import './SubmissionReview.css';

/* ── Helpers ─────────────────────────────────────────────────── */

const GRADE_THRESHOLDS = [
    [90, 'A+'], [80, 'A'], [70, 'B+'], [60, 'B'],
    [50, 'C+'], [40, 'C'], [33, 'D'],
];

const getGradeLetter = (pct) => {
    for (const [threshold, grade] of GRADE_THRESHOLDS) {
        if (pct >= threshold) return grade;
    }
    return 'F';
};

const fmtTime = (sec) => {
    if (!sec && sec !== 0) return '—';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${s}s`;
};

const fmtDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleString(undefined, {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/* ── Sub-components ──────────────────────────────────────────── */

function StatusDot({ status }) {
    const titles = {
        correct: 'Correct', wrong: 'Incorrect', 'ai-graded': 'AI Evaluated',
        overridden: 'Manually Overridden', answered: 'Answered', unanswered: 'Unanswered',
    };
    return <span className={`sr-dot sr-dot--${status}`} title={titles[status] || status} />;
}

function ScoreChip({ label, score, max, pct, variant }) {
    return (
        <div className={`sr-score-chip sr-score-chip--${variant}`}>
            <span className="sr-score-chip__label">{label}</span>
            <span className="sr-score-chip__value">
                {score !== null && score !== undefined ? `${score}/${max}` : '—'}
            </span>
            {pct !== null && pct !== undefined && (
                <span className="sr-score-chip__detail">
                    {pct}% · {getGradeLetter(pct)}
                </span>
            )}
        </div>
    );
}

function AIScorePill({ score, max }) {
    if (score === null || score === undefined) {
        return <span className="sr-ai-pill sr-ai-pill--empty">Pending</span>;
    }
    const pct = max > 0 ? score / max : 0;
    const tier = pct >= 0.7 ? 'good' : pct >= 0.4 ? 'mid' : 'low';
    return <span className={`sr-ai-pill sr-ai-pill--${tier}`}>{score}/{max}</span>;
}

/* ── Main Component ──────────────────────────────────────────── */

export default function SubmissionReview() {
    const { examId, submissionId } = useParams();
    const navigate = useNavigate();

    /* State */
    const [exam, setExam] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [submission, setSubmission] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeIdx, setActiveIdx] = useState(0);
    const [overrides, setOverrides] = useState({});
    const [aiLoading, setAiLoading] = useState({});
    const [bulkAiLoading, setBulkAiLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const mainRef = useRef(null);

    /* ── Data fetching ── */
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [examRes, qRes, subRes] = await Promise.all([
                examService.getExamById(examId),
                examService.getQuestions(examId),
                submissionService.getSubmissionById(submissionId),
            ]);
            setExam(examRes.data);
            setQuestions(qRes.data || []);
            const sub = subRes.data;
            setSubmission(sub);

            // Pre-fill overrides from saved data
            const init = {};
            (sub.gradeOverrides || []).forEach(g => {
                init[g.questionId] = { marks: g.awardedMarks, feedback: g.feedback || '' };
            });
            setOverrides(init);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load submission.');
            navigate(`/proctor/exams/${examId}/submissions`);
        } finally {
            setLoading(false);
        }
    }, [examId, submissionId, navigate]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Scroll main panel to top on question change
    useEffect(() => {
        if (mainRef.current) mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }, [activeIdx]);

    /* ── Lookup helpers ── */
    const getAnswer = (qId) =>
        (submission?.answers || []).find(a => a.questionId?.toString() === qId?.toString());

    const getSavedOverride = (qId) =>
        (submission?.gradeOverrides || []).find(g => g.questionId?.toString() === qId?.toString());

    const getEffectiveScore = () => {
        if (!submission) return {};
        const hasOverride = submission.overriddenTotalScore != null;
        return {
            score: hasOverride ? submission.overriddenTotalScore : submission.totalScore,
            max: submission.maxScore,
            pct: hasOverride ? submission.overriddenPercentage : submission.percentage,
            hasOverride,
        };
    };

    /* ── Question status for navigator ── */
    const getQuestionStatus = (q) => {
        const ans = getAnswer(q._id);
        if (getSavedOverride(q._id)) return 'overridden';

        if (q.type === 'mcq' || q.type === 'truefalse') {
            if (!ans || ans.response == null) return 'unanswered';
            return ans.response === q.correctAnswer ? 'correct' : 'wrong';
        }
        if (q.type === 'descriptive') {
            if (ans?.aiScore != null) return 'ai-graded';
            if (ans?.response) return 'answered';
            return 'unanswered';
        }
        return ans?.response != null ? 'answered' : 'unanswered';
    };

    /* ── Handlers ── */
    const updateOverride = (qId, field, value) => {
        let finalVal = value;
        if (field === 'marks') {
            if (value === '') {
                finalVal = '';
            } else {
                const targetQ = questions.find(item => item._id?.toString() === qId?.toString());
                const maxMarks = targetQ?.marks ?? 100;
                const num = parseFloat(value);
                if (isNaN(num)) {
                    finalVal = '';
                } else {
                    finalVal = Math.max(0, Math.min(maxMarks, num));
                }
            }
        }
        setOverrides(prev => ({
            ...prev,
            [qId]: { ...prev[qId], [field]: finalVal },
        }));
    };


    const saveAllOverrides = async () => {
        const payload = Object.entries(overrides)
            .filter(([, v]) => v.marks !== '' && v.marks != null)
            .map(([qId, { marks, feedback }]) => ({
                questionId: qId,
                awardedMarks: Number(marks),
                feedback: feedback || '',
            }));

        if (payload.length === 0) {
            toast('Enter at least one mark value to save.');
            return;
        }

        setSaving(true);
        try {
            const res = await submissionService.overrideScore(submissionId, payload);
            const updated = res.data;
            setSubmission(prev => ({
                ...prev,
                gradeOverrides: updated.gradeOverrides,
                overriddenTotalScore: updated.overriddenTotalScore,
                overriddenPercentage: updated.overriddenPercentage,
                overriddenGradeLetter: updated.overriddenGradeLetter,
            }));
            toast.success('Marks saved & score recalculated!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save overrides.');
        } finally {
            setSaving(false);
        }
    };

    const evaluateSingle = async (qId) => {
        setAiLoading(prev => ({ ...prev, [qId]: true }));
        try {
            const res = await submissionService.evaluateSingleAnswer(submissionId, qId);
            const { aiScore, aiFeedback, totalScore, percentage, overriddenTotalScore, overriddenPercentage } = res.data;
            setSubmission(prev => {
                const answers = [...(prev.answers || [])];
                const idx = answers.findIndex(a => a.questionId?.toString() === qId);
                if (idx >= 0) {
                    answers[idx] = { ...answers[idx], aiScore, aiFeedback, evaluatedAt: new Date() };
                } else {
                    answers.push({ questionId: qId, type: 'descriptive', response: null, aiScore, aiFeedback, evaluatedAt: new Date() });
                }
                return { ...prev, answers, totalScore, percentage, overriddenTotalScore, overriddenPercentage };
            });
            toast.success(`AI score: ${aiScore}`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'AI evaluation failed.');
        } finally {
            setAiLoading(prev => ({ ...prev, [qId]: false }));
        }
    };

    const evaluateAll = async () => {
        setBulkAiLoading(true);
        try {
            const res = await submissionService.reEvaluateSubmission(submissionId);
            setSubmission(res.data);
            toast.success('All descriptive answers re-evaluated!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Re-evaluation failed.');
        } finally {
            setBulkAiLoading(false);
        }
    };

    const goToQuestion = (idx) => {
        setActiveIdx(clamp(idx, 0, questions.length - 1));
    };

    /* ── Loading state ── */
    if (loading) {
        return (
            <div className="sr-loading">
                <div className="sr-loading__spinner" />
                <p className="sr-loading__text">Loading submission...</p>
            </div>
        );
    }


    if (!submission || !exam) return null;

    /* ── Derived data ── */
    const eff = getEffectiveScore();
    const q = questions[activeIdx];
    const answer = q ? getAnswer(q._id) : null;
    const savedOverride = q ? getSavedOverride(q._id) : null;
    const localOvr = q ? overrides[q._id] : null;
    const descriptiveCount = questions.filter(q => q.type === 'descriptive').length;

    const hasUnsavedChanges = Object.values(overrides).some(
        v => v.marks !== '' && v.marks != null
    );

    return (
        <div className="sr-root">

            {/* ═══════════════════ TOP BAR ═══════════════════ */}
            <header className="sr-topbar">
                <div className="sr-topbar__left">
                    <button
                        className="sr-topbar__back"
                        onClick={() => navigate(`/proctor/exams/${examId}/submissions`)}
                        title="Back to submissions list"
                    >
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span>Back</span>
                    </button>

                    <div className="sr-topbar__title-group">
                        <h1 className="sr-topbar__exam-title">{exam.title}</h1>
                        <p className="sr-topbar__student-info">
                            {submission.studentId?.name || 'Unknown Student'}
                            <span className="sr-topbar__separator">·</span>
                            {submission.studentId?.email || '—'}
                        </p>
                    </div>
                </div>

                <div className="sr-topbar__center">
                    <ScoreChip
                        label="Auto Score"
                        score={submission.totalScore}
                        max={submission.maxScore}
                        pct={submission.percentage}
                        variant="auto"
                    />
                    {eff.hasOverride && (
                        <ScoreChip
                            label="Overridden"
                            score={eff.score}
                            max={eff.max}
                            pct={eff.pct}
                            variant="override"
                        />
                    )}
                    <div className="sr-topbar__stats">
                        <span className="sr-topbar__stat">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                            {fmtTime(submission.timeSpent)}
                        </span>
                        <span className="sr-topbar__stat">{questions.length} Questions</span>
                        {descriptiveCount > 0 && (
                            <span className="sr-topbar__stat sr-topbar__stat--ai">{descriptiveCount} Descriptive</span>
                        )}
                    </div>
                </div>

                <div className="sr-topbar__right">
                    {descriptiveCount > 0 && (
                        <button
                            className="btn btn--secondary btn--sm"
                            onClick={evaluateAll}
                            disabled={bulkAiLoading}
                        >
                            {bulkAiLoading
                                ? <><span className="btn__spinner" /> Evaluating…</>
                                : 'Re-evaluate All AI'
                            }
                        </button>
                    )}
                    <button
                        className="btn btn--primary btn--sm"
                        onClick={saveAllOverrides}
                        disabled={saving}
                    >
                        {saving
                            ? <><span className="btn__spinner" /> Saving…</>
                            : 'Save Overrides'
                        }
                    </button>
                </div>
            </header>

            {/* ═══════════════════ BODY ═══════════════════ */}
            <div className="sr-body">

                {/* ── Sidebar: Question Navigator ── */}
                <aside className="sr-sidebar">
                    <div className="sr-sidebar__head">
                        <span className="sr-sidebar__title">Questions</span>
                        <span className="sr-sidebar__count">{questions.length}</span>
                    </div>

                    <nav className="sr-sidebar__list" role="tablist">
                        {questions.map((item, i) => {
                            const status = getQuestionStatus(item);
                            const isActive = activeIdx === i;
                            return (
                                <button
                                    key={item._id}
                                    role="tab"
                                    aria-selected={isActive}
                                    className={`sr-sidebar__item${isActive ? ' sr-sidebar__item--active' : ''}`}
                                    onClick={() => goToQuestion(i)}
                                >
                                    <span className="sr-sidebar__q-num">Q{i + 1}</span>
                                    <div className="sr-sidebar__q-info">
                                        <span className="sr-sidebar__q-type">{item.type}</span>
                                        <span className="sr-sidebar__q-marks">{item.marks}m</span>
                                    </div>
                                    <StatusDot status={status} />
                                </button>
                            );
                        })}
                    </nav>

                    <div className="sr-sidebar__legend">
                        {[
                            ['correct', 'Correct'],
                            ['wrong', 'Wrong'],
                            ['ai-graded', 'AI Graded'],
                            ['overridden', 'Overridden'],
                            ['answered', 'Answered'],
                            ['unanswered', 'Unanswered'],
                        ].map(([key, label]) => (
                            <div key={key} className="sr-sidebar__legend-item">
                                <StatusDot status={key} />
                                <span>{label}</span>
                            </div>
                        ))}
                    </div>
                </aside>

                {/* ── Main Content ── */}
                <main className="sr-main" ref={mainRef} role="tabpanel">
                    {!q ? (
                        <div className="sr-main__empty">Select a question to review.</div>
                    ) : (
                        <div className="sr-content">

                            {/* ── Section 1: Question Header ── */}
                            <section className="sr-section sr-question-header">
                                <div className="sr-question-header__left">
                                    <span className="sr-question-header__number">Question {activeIdx + 1}</span>
                                    <span className={`sr-question-header__badge sr-question-header__badge--${q.type}`}>
                                        {q.type}
                                    </span>
                                    <span className="sr-question-header__marks">
                                        {q.marks} mark{q.marks !== 1 ? 's' : ''}
                                    </span>
                                </div>
                                <div className="sr-question-header__nav">
                                    <button
                                        className="sr-nav-btn"
                                        disabled={activeIdx === 0}
                                        onClick={() => goToQuestion(activeIdx - 1)}
                                    >
                                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                        Prev
                                    </button>
                                    <span className="sr-nav-btn__counter">{activeIdx + 1} / {questions.length}</span>
                                    <button
                                        className="sr-nav-btn"
                                        disabled={activeIdx === questions.length - 1}
                                        onClick={() => goToQuestion(activeIdx + 1)}
                                    >
                                        Next
                                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                    </button>
                                </div>
                            </section>

                            {/* ── Section 2: Question Text ── */}
                            <section className="sr-section sr-question-text">
                                <p>{q.questionText}</p>
                                {q.imageUrl && (
                                    <div style={{
                                        margin: '0.75rem 0 0',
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
                            </section>

                            {/* ── Section 3: Answer Display ── */}
                            <section className="sr-section">

                                {/* MCQ Options */}
                                {q.type === 'mcq' && q.options && (
                                    <div className="sr-options-grid">
                                        {q.options.map((opt, oi) => {
                                            const picked = opt === answer?.response;
                                            const correct = opt === q.correctAnswer;
                                            let variant = '';
                                            if (correct && picked) variant = 'correct-picked';
                                            else if (correct) variant = 'correct';
                                            else if (picked) variant = 'wrong-picked';

                                            return (
                                                <div key={oi} className={`sr-option${variant ? ` sr-option--${variant}` : ''}`}>
                                                    <span className="sr-option__letter">{String.fromCharCode(65 + oi)}</span>
                                                    <span className="sr-option__text">{opt}</span>
                                                    <div className="sr-option__badges">
                                                        {correct && <span className="sr-badge sr-badge--correct">Correct Answer</span>}
                                                        {picked && correct && <span className="sr-badge sr-badge--match">Student Picked</span>}
                                                        {picked && !correct && <span className="sr-badge sr-badge--wrong">Student Picked</span>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {!answer?.response && (
                                            <p className="sr-unanswered-notice">Student did not answer this question.</p>
                                        )}
                                    </div>
                                )}

                                {/* True/False */}
                                {q.type === 'truefalse' && (
                                    <div className="sr-options-grid sr-options-grid--tf">
                                        {['True', 'False'].map(val => {
                                            const picked = val === answer?.response;
                                            const correct = val === q.correctAnswer;
                                            let variant = '';
                                            if (correct && picked) variant = 'correct-picked';
                                            else if (correct) variant = 'correct';
                                            else if (picked) variant = 'wrong-picked';

                                            return (
                                                <div key={val} className={`sr-option${variant ? ` sr-option--${variant}` : ''}`}>
                                                    <span className="sr-option__letter">{val[0]}</span>
                                                    <span className="sr-option__text">{val}</span>
                                                    <div className="sr-option__badges">
                                                        {correct && <span className="sr-badge sr-badge--correct">Correct</span>}
                                                        {picked && correct && <span className="sr-badge sr-badge--match">Student Picked</span>}
                                                        {picked && !correct && <span className="sr-badge sr-badge--wrong">Student Picked</span>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Descriptive / Numerical */}
                                {(q.type === 'descriptive' || q.type === 'numerical') && (
                                    <div className="sr-descriptive-layout">

                                        {/* Student's Answer */}
                                        <div className="sr-card sr-card--student">
                                            <div className="sr-card__header">
                                                <span className="sr-card__title">Student's Answer</span>
                                            </div>
                                            <div className="sr-card__body">
                                                {answer?.response
                                                    ? <p className="sr-card__text">{String(answer.response)}</p>
                                                    : <p className="sr-card__empty">No answer was provided.</p>
                                                }
                                            </div>
                                        </div>

                                        {/* Reference Answer */}
                                        {q.referenceAnswer && (
                                            <details className="sr-card sr-card--reference">
                                                <summary className="sr-card__header sr-card__header--toggle">
                                                    <div className="sr-card__header-left">
                                                        <span className="sr-card__title">Reference Answer</span>
                                                    </div>
                                                    <svg className="sr-card__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none">
                                                        <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                                    </svg>
                                                </summary>
                                                <div className="sr-card__body">
                                                    <p className="sr-card__text">{q.referenceAnswer}</p>
                                                </div>
                                            </details>
                                        )}

                                        {/* AI Evaluation Card */}
                                        {q.type === 'descriptive' && (
                                            <div className="sr-card sr-card--ai">
                                                <div className="sr-card__header">
                                                    <div className="sr-card__header-left">
                                                        <span className="sr-card__title">AI Evaluation</span>
                                                        <span className="sr-card__model-tag">Gemini Flash</span>
                                                    </div>
                                                    <div className="sr-ai-actions">
                                                        <AIScorePill score={answer?.aiScore} max={q.marks} />
                                                        <button
                                                            className="sr-ai-eval-btn"
                                                            onClick={() => evaluateSingle(q._id)}
                                                            disabled={aiLoading[q._id]}
                                                        >
                                                            {aiLoading[q._id] ? (
                                                                <><span className="btn__spinner" /> Evaluating…</>
                                                            ) : answer?.aiScore != null ? (
                                                                'Re-evaluate'
                                                            ) : (
                                                                'Evaluate with AI'
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Progress bar */}
                                                {answer?.aiScore != null && (
                                                    <div className="sr-ai-progress">
                                                        <div className="sr-ai-progress__track">
                                                            <div
                                                                className="sr-ai-progress__fill"
                                                                style={{ width: `${clamp(Math.round((answer.aiScore / q.marks) * 100), 0, 100)}%` }}
                                                            />
                                                        </div>
                                                        <span className="sr-ai-progress__pct">
                                                            {Math.round((answer.aiScore / q.marks) * 100)}%
                                                        </span>
                                                    </div>
                                                )}

                                                <div className="sr-card__body">
                                                    {answer?.aiFeedback ? (
                                                        <p className="sr-card__text">
                                                            <strong>Feedback:</strong> {answer.aiFeedback}
                                                        </p>
                                                    ) : (
                                                        <p className="sr-card__empty">
                                                            No AI evaluation yet — click "Evaluate with AI" to grade this answer.
                                                        </p>
                                                    )}
                                                </div>

                                                {answer?.evaluatedAt && (
                                                    <div className="sr-card__footer">
                                                        Last evaluated: {fmtDate(answer.evaluatedAt)}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </section>

                            {/* ── Section 4: Manual Override ── */}
                            <section className="sr-section sr-override-section">
                                <div className="sr-override__head">
                                    <h3 className="sr-override__title">Manual Mark Override</h3>
                                    <div className="sr-override__chips">
                                        {(q.type === 'mcq' || q.type === 'truefalse') && (
                                            <span className="sr-chip sr-chip--auto">
                                                Auto: {answer?.response === q.correctAnswer ? q.marks : 0}/{q.marks}
                                            </span>
                                        )}
                                        {q.type === 'descriptive' && answer?.aiScore != null && (
                                            <span className="sr-chip sr-chip--ai">
                                                AI: {answer.aiScore}/{q.marks}
                                            </span>
                                        )}
                                        {savedOverride && (
                                            <span className="sr-chip sr-chip--saved">
                                                Saved: {savedOverride.awardedMarks}/{q.marks}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="sr-override__form">
                                    <div className="sr-override__field">
                                        <p className="sr-override__label" style={{ margin: '0 0 0.4rem', fontWeight: 600 }}>
                                            Marks <span className="sr-override__range">(0 – {q.marks})</span>
                                        </p>
                                        <input
                                            id={`marks-${q._id}`}
                                            type="number"
                                            className="sr-override__input"
                                            min="0"
                                            max={q.marks}
                                            step="0.5"
                                            placeholder={`0 – ${q.marks}`}
                                            value={localOvr?.marks ?? (savedOverride?.awardedMarks ?? '')}
                                            onChange={e => updateOverride(q._id, 'marks', e.target.value)}
                                            onKeyDown={e => {
                                                if (['e', 'E', '+', '-'].includes(e.key)) {
                                                    e.preventDefault();
                                                }
                                            }}
                                        />
                                    </div>
                                    <div className="sr-override__field sr-override__field--wide">
                                        <p className="sr-override__label" style={{ margin: '0 0 0.4rem', fontWeight: 600 }}>
                                            Feedback <span className="sr-override__optional">(optional)</span>
                                        </p>
                                        <textarea
                                            id={`fb-${q._id}`}
                                            className="sr-override__textarea"
                                            rows={3}
                                            placeholder="Constructive feedback for the student..."
                                            value={localOvr?.feedback ?? (savedOverride?.feedback ?? '')}
                                            onChange={e => updateOverride(q._id, 'feedback', e.target.value)}
                                        />
                                    </div>
                                </div>

                                {localOvr?.marks !== '' && localOvr?.marks != null && (
                                    <div className="sr-override__preview">
                                        Q{activeIdx + 1}: <strong>{localOvr.marks}/{q.marks}</strong>
                                        <span className="sr-override__unsaved">Unsaved</span>
                                    </div>
                                )}
                            </section>

                            {/* ── Section 5: Bottom Navigation ── */}
                            <div className="sr-bottom-bar">
                                <button
                                    className="btn btn--secondary btn--sm"
                                    disabled={activeIdx === 0}
                                    onClick={() => goToQuestion(activeIdx - 1)}
                                >
                                    ← Previous
                                </button>
                                <button
                                    className="btn btn--primary btn--sm"
                                    onClick={saveAllOverrides}
                                    disabled={saving}
                                >
                                    {saving ? <><span className="btn__spinner" /> Saving…</> : 'Save All Overrides'}
                                </button>
                                <button
                                    className="btn btn--secondary btn--sm"
                                    disabled={activeIdx === questions.length - 1}
                                    onClick={() => goToQuestion(activeIdx + 1)}
                                >
                                    Next →
                                </button>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
