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
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading]         = useState(true);
    const [evaluating, setEvaluating]   = useState(false);
    const [publishing, setPublishing]   = useState(false);
    const [search, setSearch]           = useState('');

    // ── Fetch exam + questions + submissions ──
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [examRes, subsRes] = await Promise.all([
                examService.getExamById(examId),
                submissionService.getExamSubmissions(examId),
            ]);
            setExam(examRes.data);
            setSubmissions(subsRes.data || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load submissions.');
            navigate('/proctor/exams');
        } finally {
            setLoading(false);
        }
    }, [examId, navigate]);

    const handleEvaluateAll = async () => {
        const submittedList = submissions.filter(s => s.status === 'submitted');
        if (submittedList.length === 0) {
            toast('No submitted exams to evaluate.');
            return;
        }
        if (!window.confirm(`Run AI evaluation for all ${submittedList.length} submitted attempt(s)? This will grade all descriptive answers.`)) {
            return;
        }
        setEvaluating(true);
        try {
            const res = await submissionService.evaluateExamSubmissions(examId);
            toast.success(res.message || 'All submissions evaluated successfully.');
            await fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to evaluate submissions.');
        } finally {
            setEvaluating(false);
        }
    };

    const handlePublishResults = async () => {
        const submittedList = submissions.filter(s => s.status === 'submitted');
        const unpublished = submittedList.filter(s => !s.resultsPublished);
        if (unpublished.length === 0) {
            toast('All results are already published.');
            return;
        }
        const pending = submittedList.filter(s => s.evaluationStatus === 'pending');
        if (pending.length > 0) {
            toast.error(`Cannot publish results: ${pending.length} submission(s) are still pending evaluation. Click 'Evaluate Submissions' first.`);
            return;
        }
        if (!window.confirm(`Publish results for all ${unpublished.length} student(s)? Students will be able to view their finalized scores.`)) {
            return;
        }
        setPublishing(true);
        try {
            const res = await submissionService.publishResults(examId);
            toast.success(res.message || 'Results published successfully.');
            setSubmissions(prev => prev.map(s =>
                s.status === 'submitted' ? { ...s, resultsPublished: true } : s
            ));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish results.');
        } finally {
            setPublishing(false);
        }
    };

    useEffect(() => { fetchData(); }, [fetchData]);

    // ── Computed ──
    const filteredSubmissions = submissions.filter(s => {
        const name  = s.studentId?.name?.toLowerCase() || '';
        const email = s.studentId?.email?.toLowerCase() || '';
        const q     = search.toLowerCase();
        return name.includes(q) || email.includes(q);
    });

    const submittedSubmissions = submissions.filter(s => s.status === 'submitted');
    const submittedCount = submittedSubmissions.length;
    const evaluatedCount = submittedSubmissions.filter(s => s.evaluationStatus === 'evaluated').length;
    const pendingCount = submittedSubmissions.filter(s => s.evaluationStatus === 'pending').length;
    const unpublishedCount = submittedSubmissions.filter(s => !s.resultsPublished).length;
    const allEvaluated = submittedCount > 0 && evaluatedCount === submittedCount;
    const allPublished = submittedCount > 0 && unpublishedCount === 0;
    const avgScore     = submittedCount > 0
        ? Math.round(submittedSubmissions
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

    if (loading) {
        return (
            <div className="es-loading">
                <div className="es-spinner" />
                <span>Loading submissions...</span>
            </div>
        );
    }

    return (
        <div className="es-root">
            {/* ── Page Header ── */}
            <div className="es-header">
                <div className="es-header__left">
                    <button className="es-back-btn" onClick={() => navigate('/proctor/exams')}>
                        Back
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
                        <span className="es-stat-chip__val">{evaluatedCount} / {submittedCount}</span>
                        <span className="es-stat-chip__lbl">Evaluated</span>
                    </div>
                    <div className="es-stat-chip">
                        <span className="es-stat-chip__val">{avgScore}%</span>
                        <span className="es-stat-chip__lbl">Avg Score</span>
                    </div>
                    <button
                        className={`btn es-eval-btn${allEvaluated ? ' es-eval-btn--done' : ''}`}
                        onClick={handleEvaluateAll}
                        disabled={evaluating || submittedCount === 0}
                        title={allEvaluated ? 'Re-evaluate all submissions' : 'Run AI evaluation on all submissions'}
                    >
                        {evaluating ? (
                            <><span className="btn__spinner" /> Evaluating...</>
                        ) : allEvaluated ? (
                            'Re-evaluate All'
                        ) : (
                            `Evaluate Submissions${pendingCount > 0 ? ` (${pendingCount})` : ''}`
                        )}
                    </button>
                    <button
                        className={`btn es-publish-btn${
                            allPublished
                                ? ' es-publish-btn--done'
                                : pendingCount > 0
                                ? ' es-publish-btn--blocked'
                                : ''
                        }`}
                        onClick={handlePublishResults}
                        disabled={publishing || submittedCount === 0 || allPublished || pendingCount > 0}
                        title={
                            submittedCount === 0
                                ? 'No submitted exams to publish'
                                : pendingCount > 0
                                ? `Cannot publish: ${pendingCount} submission(s) pending evaluation`
                                : allPublished
                                ? 'All submitted results have been published'
                                : `Publish results for ${unpublishedCount} student(s)`
                        }
                    >
                        {publishing ? (
                            <><span className="btn__spinner" /> Publishing...</>
                        ) : allPublished ? (
                            'Results Published'
                        ) : pendingCount > 0 ? (
                            `Publish Results (${pendingCount} Pending)`
                        ) : (
                            `Publish Results${unpublishedCount > 0 ? ` (${unpublishedCount})` : ''}`
                        )}
                    </button>
                </div>
            </div>


            {/* ── Submission Table ── */}
            <div className="es-table-section">
                <div className="es-table-toolbar">
                    <input
                        className="es-search"
                        placeholder="Search by student name or email..."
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
                                    <th>Evaluation</th>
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
                                        <tr key={sub._id} className="es-row">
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
                                                {sub.status === 'submitted' ? (
                                                    <span className={`es-eval-badge es-eval-badge--${sub.evaluationStatus || 'pending'}`}>
                                                        {sub.evaluationStatus === 'evaluated' ? 'Evaluated' : 'Pending'}
                                                    </span>
                                                ) : (
                                                    <span className="es-cell--muted">—</span>
                                                )}
                                            </td>
                                            <td>
                                                {sub.timeSpent
                                                    ? `${Math.floor(sub.timeSpent / 60)}m ${sub.timeSpent % 60}s`
                                                    : '—'}
                                            </td>
                                            <td>
                                                <div className="es-violations">
                                                    <ViolationPill count={sub.tabSwitchCount} label="Tab" color="#ef4444" />
                                                    <ViolationPill count={sub.noFaceCount} label="Face" color="#8b5cf6" />
                                                    <ViolationPill count={sub.fullscreenExitCount} label="FS" color="#f59e0b" />
                                                    <ViolationPill count={sub.copyPasteCount} label="C/P" color="#3b82f6" />
                                                    {!sub.tabSwitchCount && !sub.noFaceCount && !sub.fullscreenExitCount && !sub.copyPasteCount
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
                                                        onClick={() => navigate(`/proctor/exams/${examId}/submissions/${sub._id}/review`)}
                                                    >
                                                        Review &amp; Grade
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
        </div>
    );
}
