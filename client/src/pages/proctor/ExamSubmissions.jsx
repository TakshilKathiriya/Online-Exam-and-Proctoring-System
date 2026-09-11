import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import submissionService from '../../services/submissionService';
import examService from '../../services/examService';
import './ExamSubmissions.css';

// ── Helper components ────────────────────────────────────────────────────────

const ScoreBadge = ({ score, max, pct, grade, overridden }) => (
    <div className={`es-score-badge${overridden ? ' es-score-badge--overridden' : ''}`}>
        <span className="es-score-badge__score">{score}/{max}</span>
        <span className="es-score-badge__pct">{pct}%</span>
        <span className="es-score-badge__grade">{grade}</span>
        {overridden && <span className="es-score-badge__tag">Overridden</span>}
    </div>
);

const ViolationPill = ({ count, label, color }) =>
    count > 0 ? (
        <span className="es-violation-pill" style={{ '--pill-color': color }}>
            {label}: {count}
        </span>
    ) : null;

// ── Main Component ───────────────────────────────────────────────────────────

export default function ExamSubmissions() {
    const { examId } = useParams();
    const navigate   = useNavigate();

    const [exam, setExam]               = useState(null);
    const [questions, setQuestions]     = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading]         = useState(true);
    const [publishing, setPublishing]   = useState(false);
    const [selected, setSelected]       = useState(null);   // submission being reviewed
    const [overrides, setOverrides]     = useState({});     // { [questionId]: { marks, feedback } }
    const [saving, setSaving]           = useState(false);
    const [search, setSearch]           = useState('');

    // ── Fetch exam + questions + submissions ──
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [examRes, qRes, subsRes] = await Promise.all([
                examService.getExamById(examId),
                examService.getQuestions(examId),
                submissionService.getExamSubmissions(examId),
            ]);
            setExam(examRes.data);
            setQuestions(qRes.data || []);
            setSubmissions(subsRes.data || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load submissions.');
            navigate('/proctor/exams');
        } finally {
            setLoading(false);
        }
    }, [examId, navigate]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // ── Open submission detail ──
    const openReview = (sub) => {
        setSelected(sub);
        // Pre-populate override fields from existing overrides
        const init = {};
        (sub.gradeOverrides || []).forEach(g => {
            init[g.questionId] = { marks: g.awardedMarks, feedback: g.feedback || '' };
        });
        setOverrides(init);
    };

    const closeReview = () => { setSelected(null); setOverrides({}); };

    // ── Override handler ──
    const handleOverrideChange = (questionId, field, value) => {
        setOverrides(prev => ({
            ...prev,
            [questionId]: { ...prev[questionId], [field]: value },
        }));
    };

    const handleSaveOverrides = async () => {
        if (!selected) return;
        const entries = Object.entries(overrides);
        if (entries.length === 0) {
            toast('No marks changed.', { icon: 'ℹ' });
            return;
        }
        const payload = entries.map(([questionId, { marks, feedback }]) => ({
            questionId,
            awardedMarks: Number(marks),
            feedback: feedback || '',
        }));
        setSaving(true);
        try {
            const res = await submissionService.overrideScore(selected._id, payload);
            const updated = res.data;
            // Patch local state
            setSubmissions(prev => prev.map(s =>
                s._id === selected._id
                    ? {
                        ...s,
                        gradeOverrides: updated.gradeOverrides,
                        overriddenTotalScore: updated.overriddenTotalScore,
                        overriddenPercentage: updated.overriddenPercentage,
                        overriddenGradeLetter: updated.overriddenGradeLetter,
                    }
                    : s
            ));
            setSelected(prev => ({
                ...prev,
                gradeOverrides: updated.gradeOverrides,
                overriddenTotalScore: updated.overriddenTotalScore,
                overriddenPercentage: updated.overriddenPercentage,
                overriddenGradeLetter: updated.overriddenGradeLetter,
            }));
            toast.success('Marks overridden and score recalculated.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save overrides.');
        } finally {
            setSaving(false);
        }
    };

    // ── Publish results ──
    const handlePublishResults = async () => {
        const unpublishedCount = submissions.filter(s => !s.resultsPublished && s.status === 'submitted').length;
        if (unpublishedCount === 0) {
            toast('All results are already published.', { icon: 'ℹ' });
            return;
        }
        if (!window.confirm(`Publish results for all ${submissions.length} student(s)? Students will be able to see their scores.`)) return;
        setPublishing(true);
        try {
            const res = await submissionService.publishResults(examId);
            toast.success(res.message || 'Results published successfully!');
            // Mark all as published locally
            setSubmissions(prev => prev.map(s =>
                s.status === 'submitted' ? { ...s, resultsPublished: true } : s
            ));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish results.');
        } finally {
            setPublishing(false);
        }
    };

    // ── Computed ──
    const filteredSubmissions = submissions.filter(s => {
        const name  = s.studentId?.name?.toLowerCase() || '';
        const email = s.studentId?.email?.toLowerCase() || '';
        const q     = search.toLowerCase();
        return name.includes(q) || email.includes(q);
    });

    const allPublished   = submissions.length > 0 && submissions.every(s => s.resultsPublished);
    const submittedCount = submissions.filter(s => s.status === 'submitted').length;
    const avgScore       = submittedCount > 0
        ? Math.round(submissions.filter(s => s.status === 'submitted')
            .reduce((acc, s) => acc + (s.overriddenPercentage ?? s.percentage), 0) / submittedCount)
        : 0;

    // ── Display score helper ──
    const effectiveScore = (s) => ({
        score: s.overriddenTotalScore ?? s.totalScore,
        max: s.maxScore,
        pct: s.overriddenPercentage ?? s.percentage,
        grade: s.overriddenGradeLetter || s.gradeLetter,
        overridden: s.overriddenTotalScore !== null && s.overriddenTotalScore !== undefined,
    });

    // ── Get answer for a question ──
    const getAnswer = (sub, questionId) => {
        const a = (sub.answers || []).find(a => a.questionId?.toString() === questionId?.toString());
        return a?.response ?? null;
    };

    const getOverrideForQ = (sub, questionId) => {
        return (sub.gradeOverrides || []).find(g => g.questionId?.toString() === questionId?.toString());
    };

    if (loading) {
        return (
            <div className="es-loading">
                <div className="es-spinner" />
                <span>Loading submissions…</span>
            </div>
        );
    }

    return (
        <div className="es-root">
            {/* ── Page Header ── */}
            <div className="es-header">
                <div className="es-header__left">
                    <button className="es-back-btn" onClick={() => navigate('/proctor/exams')}>
                        ← Back
                    </button>
                    <div>
                        <h1 className="es-header__title">{exam?.title}</h1>
                        <p className="es-header__sub">
                            {exam?.subject} &nbsp;·&nbsp; {exam?.code} &nbsp;·&nbsp; {exam?.duration} min
                        </p>
                    </div>
                </div>
                <div className="es-header__actions">
                    <div className="es-stat-chip">
                        <span className="es-stat-chip__val">{submittedCount}</span>
                        <span className="es-stat-chip__lbl">Submitted</span>
                    </div>
                    <div className="es-stat-chip">
                        <span className="es-stat-chip__val">{avgScore}%</span>
                        <span className="es-stat-chip__lbl">Avg Score</span>
                    </div>
                    <button
                        className={`btn btn--primary es-publish-btn${allPublished ? ' es-publish-btn--done' : ''}`}
                        onClick={handlePublishResults}
                        disabled={publishing || submittedCount === 0}
                    >
                        {publishing ? (
                            <><span className="btn__spinner" /> Publishing…</>
                        ) : allPublished ? (
                            'Results Published'
                        ) : (
                            'Publish Results'
                        )}
                    </button>
                </div>
            </div>

            {/* ── Submission Table ── */}
            <div className="es-table-section">
                <div className="es-table-toolbar">
                    <input
                        className="es-search"
                        placeholder="Search by student name or email…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <span className="es-count">{filteredSubmissions.length} student{filteredSubmissions.length !== 1 ? 's' : ''}</span>
                </div>

                {filteredSubmissions.length === 0 ? (
                    <div className="es-empty">
                        <p>No submissions found{search ? ' matching your search' : ''}.</p>
                    </div>
                ) : (
                    <div className="es-table-wrap">
                        <table className="es-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Student</th>
                                    <th>Score</th>
                                    <th>Time Spent</th>
                                    <th>Violations</th>
                                    <th>Status</th>
                                    <th>Published</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSubmissions.map((sub, i) => {
                                    const es = effectiveScore(sub);
                                    return (
                                        <tr key={sub._id} className={`es-row${selected?._id === sub._id ? ' es-row--active' : ''}`}>
                                            <td className="es-cell--num">{i + 1}</td>
                                            <td>
                                                <div className="es-student-name">{sub.studentId?.name || '—'}</div>
                                                <div className="es-student-email">{sub.studentId?.email || '—'}</div>
                                            </td>
                                            <td>
                                                {sub.status === 'submitted' ? (
                                                    <ScoreBadge
                                                        score={es.score}
                                                        max={es.max}
                                                        pct={es.pct}
                                                        grade={es.grade}
                                                        overridden={es.overridden}
                                                    />
                                                ) : <span className="es-in-progress">In Progress</span>}
                                            </td>
                                            <td>
                                                {sub.timeSpent
                                                    ? `${Math.floor(sub.timeSpent / 60)}m ${sub.timeSpent % 60}s`
                                                    : '—'}
                                            </td>
                                            <td>
                                                <div className="es-violations">
                                                    <ViolationPill count={sub.tabSwitchCount} label="Tab" color="#ef4444" />
                                                    <ViolationPill count={sub.fullscreenExitCount} label="FS" color="#f59e0b" />
                                                    <ViolationPill count={sub.copyPasteCount} label="C/P" color="#3b82f6" />
                                                    {!sub.tabSwitchCount && !sub.fullscreenExitCount && !sub.copyPasteCount
                                                        && <span className="es-clean">Clean</span>}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`es-status-badge es-status-badge--${sub.status}`}>
                                                    {sub.status === 'submitted' ? 'Submitted' : 'In Progress'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`es-pub-badge${sub.resultsPublished ? ' es-pub-badge--yes' : ''}`}>
                                                    {sub.resultsPublished ? 'Published' : 'Pending'}
                                                </span>
                                            </td>
                                            <td>
                                                {sub.status === 'submitted' && (
                                                    <button
                                                        className="btn btn--sm btn--outline"
                                                        onClick={() => openReview(sub)}
                                                    >
                                                        Review
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ── Review Drawer / Modal ── */}
            {selected && (
                <div className="es-drawer-overlay" onClick={closeReview}>
                    <div className="es-drawer" onClick={e => e.stopPropagation()}>
                        {/* Drawer header */}
                        <div className="es-drawer__header">
                            <div>
                                <h2 className="es-drawer__title">Submission Review</h2>
                                <p className="es-drawer__sub">
                                    {selected.studentId?.name} &nbsp;·&nbsp; {selected.studentId?.email}
                                </p>
                            </div>
                            <button className="es-drawer__close" onClick={closeReview}>✕</button>
                        </div>

                        {/* Score summary */}
                        <div className="es-drawer__score-row">
                            {(() => {
                                const es = effectiveScore(selected);
                                return (
                                    <>
                                        <div className="es-drawer__score-card es-drawer__score-card--auto">
                                            <span className="es-drawer__score-lbl">Auto Score</span>
                                            <strong>{selected.totalScore}/{selected.maxScore}</strong>
                                            <span>{selected.percentage}% · {selected.gradeLetter}</span>
                                        </div>
                                        {es.overridden && (
                                            <div className="es-drawer__score-card es-drawer__score-card--override">
                                                <span className="es-drawer__score-lbl">Overridden Score</span>
                                                <strong>{es.score}/{es.max}</strong>
                                                <span>{es.pct}% · {es.grade}</span>
                                            </div>
                                        )}
                                        <div className="es-drawer__score-card es-drawer__score-card--violations">
                                            <span className="es-drawer__score-lbl">Violations</span>
                                            <strong>
                                                {selected.tabSwitchCount + selected.fullscreenExitCount + selected.copyPasteCount || 0}
                                            </strong>
                                            <span>
                                                {selected.tabSwitchCount}T · {selected.fullscreenExitCount}F · {selected.copyPasteCount}C
                                            </span>
                                        </div>
                                        <div className="es-drawer__score-card">
                                            <span className="es-drawer__score-lbl">Time Spent</span>
                                            <strong>
                                                {selected.timeSpent
                                                    ? `${Math.floor(selected.timeSpent / 60)}m ${selected.timeSpent % 60}s`
                                                    : '—'}
                                            </strong>
                                            <span>
                                                {selected.submittedAt
                                                    ? new Date(selected.submittedAt).toLocaleString()
                                                    : '—'}
                                            </span>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        {/* Questions + answers + override inputs */}
                        <div className="es-drawer__questions">
                            {questions.map((q, qi) => {
                                const studentAnswer = getAnswer(selected, q._id);
                                const isCorrect = q.type === 'mcq' && studentAnswer === q.correctAnswer;
                                const isWrong   = q.type === 'mcq' && studentAnswer !== null && studentAnswer !== q.correctAnswer;
                                const existingOverride = getOverrideForQ(selected, q._id);
                                const localOverride = overrides[q._id];

                                return (
                                    <div key={q._id} className={`es-qblock${isCorrect ? ' es-qblock--correct' : isWrong ? ' es-qblock--wrong' : ''}`}>
                                        {/* Question */}
                                        <div className="es-qblock__header">
                                            <span className="es-qblock__num">Q{qi + 1}</span>
                                            <span className="es-qblock__type">{q.type.toUpperCase()}</span>
                                            <span className="es-qblock__marks">{q.marks} mark{q.marks !== 1 ? 's' : ''}</span>
                                        </div>
                                        <p className="es-qblock__text">{q.questionText}</p>

                                        {/* MCQ options */}
                                        {q.type === 'mcq' && q.options && (
                                            <div className="es-qblock__options">
                                                {q.options.map((opt, oi) => {
                                                    const isStudentChoice = opt === studentAnswer;
                                                    const isRightAnswer   = opt === q.correctAnswer;
                                                    return (
                                                        <div
                                                            key={oi}
                                                            className={`es-option${isRightAnswer ? ' es-option--correct' : ''}${isStudentChoice && !isRightAnswer ? ' es-option--wrong-choice' : ''}${isStudentChoice && isRightAnswer ? ' es-option--right-choice' : ''}`}
                                                        >
                                                            <span className="es-option__key">{String.fromCharCode(65 + oi)}</span>
                                                            <span className="es-option__text">{opt}</span>
                                                            {isRightAnswer && <span className="es-option__tag es-option__tag--correct">Correct Answer</span>}
                                                            {isStudentChoice && !isRightAnswer && <span className="es-option__tag es-option__tag--wrong">Student's Choice</span>}
                                                            {isStudentChoice && isRightAnswer && <span className="es-option__tag es-option__tag--both">Student's Choice</span>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Descriptive / Numerical answer */}
                                        {(q.type === 'descriptive' || q.type === 'numerical') && (
                                            <div className="es-qblock__answer-box">
                                                <div className="es-qblock__answer-label">Student's Answer</div>
                                                <div className="es-qblock__answer-text">
                                                    {studentAnswer !== null && studentAnswer !== undefined && studentAnswer !== ''
                                                        ? String(studentAnswer)
                                                        : <em className="es-no-answer">No answer provided</em>}
                                                </div>
                                                {q.referenceAnswer && (
                                                    <>
                                                        <div className="es-qblock__answer-label es-qblock__answer-label--ref">Reference Answer</div>
                                                        <div className="es-qblock__answer-text es-qblock__answer-text--ref">{q.referenceAnswer}</div>
                                                    </>
                                                )}
                                            </div>
                                        )}

                                        {/* True/False */}
                                        {q.type === 'truefalse' && (
                                            <div className="es-qblock__options">
                                                {['True', 'False'].map(val => {
                                                    const isStudentChoice = val === studentAnswer;
                                                    const isRightAnswer   = val === q.correctAnswer;
                                                    return (
                                                        <div
                                                            key={val}
                                                            className={`es-option${isRightAnswer ? ' es-option--correct' : ''}${isStudentChoice && !isRightAnswer ? ' es-option--wrong-choice' : ''}${isStudentChoice && isRightAnswer ? ' es-option--right-choice' : ''}`}
                                                        >
                                                            <span className="es-option__text">{val}</span>
                                                            {isRightAnswer && <span className="es-option__tag es-option__tag--correct">Correct</span>}
                                                            {isStudentChoice && !isRightAnswer && <span className="es-option__tag es-option__tag--wrong">Student's Choice</span>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Override marks input */}
                                        <div className="es-override">
                                            <div className="es-override__label">
                                                Override Marks
                                                {existingOverride && (
                                                    <span className="es-override__existing">
                                                        (Current: {existingOverride.awardedMarks}/{q.marks})
                                                    </span>
                                                )}
                                            </div>
                                            <div className="es-override__row">
                                                <input
                                                    type="number"
                                                    className="es-override__input"
                                                    min="0"
                                                    max={q.marks}
                                                    step="0.5"
                                                    placeholder={`0 – ${q.marks}`}
                                                    value={localOverride?.marks ?? (existingOverride?.awardedMarks ?? '')}
                                                    onChange={e => handleOverrideChange(q._id, 'marks', e.target.value)}
                                                />
                                                <input
                                                    type="text"
                                                    className="es-override__feedback"
                                                    placeholder="Feedback for student (optional)"
                                                    value={localOverride?.feedback ?? (existingOverride?.feedback ?? '')}
                                                    onChange={e => handleOverrideChange(q._id, 'feedback', e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Save overrides footer */}
                        <div className="es-drawer__footer">
                            <button className="btn btn--secondary" onClick={closeReview}>
                                Close
                            </button>
                            <button
                                className="btn btn--primary"
                                onClick={handleSaveOverrides}
                                disabled={saving}
                            >
                                {saving ? <><span className="btn__spinner" /> Saving…</> : 'Save Mark Overrides'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
