import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import submissionService from '../../services/submissionService';
import examService from '../../services/examService';
import { downloadStudentResultPDF } from '../../services/pdfService';
import './MyResults.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

const gradeColor = (g) => {
    if (!g) return '#94a3b8';
    if (g === 'A+' || g === 'A') return '#22c55e';
    if (g === 'B+' || g === 'B') return '#3b82f6';
    if (g === 'C+' || g === 'C') return '#f59e0b';
    if (g === 'D') return '#f97316';
    return '#ef4444'; // F
};

const formatDate = (d) =>
    d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const formatTime = (secs) => {
    if (!secs) return '—';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
};

// ── Donut progress circle ─────────────────────────────────────────────────────
function ScoreDonut({ pct, grade }) {
    const r = 36;
    const circ = 2 * Math.PI * r;
    const filled = (pct / 100) * circ;
    const color = gradeColor(grade);

    return (
        <div className="mr-donut">
            <svg width="90" height="90" viewBox="0 0 90 90">
                <circle cx="45" cy="45" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="8"/>
                <circle
                    cx="45" cy="45" r={r} fill="none"
                    stroke={color} strokeWidth="8"
                    strokeDasharray={`${filled} ${circ}`}
                    strokeLinecap="round"
                    transform="rotate(-90 45 45)"
                    style={{ transition: 'stroke-dasharray 1s ease' }}
                />
            </svg>
            <div className="mr-donut__inner">
                <span className="mr-donut__pct" style={{ color }}>{pct}%</span>
                <span className="mr-donut__grade" style={{ color }}>{grade || '—'}</span>
            </div>
        </div>
    );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function MyResults() {
    const navigate = useNavigate();
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            try {
                const res = await submissionService.getMySubmissions();
                setSubmissions(res.data || []);
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load results.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const handleDownloadPDF = async (sub) => {
        try {
            const examId = sub.examId?._id || sub.examId;
            const qRes = await examService.getQuestions(examId);
            const questions = qRes.data || [];
            downloadStudentResultPDF(sub, questions);
        } catch (err) {
            toast.error('Failed to generate PDF. Please try again.');
        }
    };

    // Only show submitted submissions
    const submitted = submissions.filter(s => s.status === 'submitted');
    const published = submitted.filter(s => s.resultsPublished);
    const pending   = submitted.filter(s => !s.resultsPublished);

    // Summary stats (published only)
    const avgPct = published.length > 0
        ? Math.round(published.reduce((acc, s) => acc + (s.overriddenPercentage ?? s.percentage), 0) / published.length)
        : null;
    const best = published.length > 0
        ? published.reduce((best, s) =>
            (s.overriddenPercentage ?? s.percentage) > (best.overriddenPercentage ?? best.percentage) ? s : best
        )
        : null;

    const effectiveScore = (s) => ({
        score:   s.overriddenTotalScore ?? s.totalScore,
        max:     s.maxScore,
        pct:     s.overriddenPercentage ?? s.percentage,
        grade:   s.overriddenGradeLetter || s.gradeLetter,
        overridden: s.overriddenTotalScore !== null && s.overriddenTotalScore !== undefined,
    });

    if (loading) {
        return (
            <div className="mr-loading">
                <div className="mr-spinner" />
                <span>Loading your results…</span>
            </div>
        );
    }

    return (
        <div className="mr-page">
            {/* ── Page Header ── */}
            <div className="mr-header">
                <div>
                    <h1 className="mr-header__title">My Results</h1>
                    <p className="mr-header__sub">Your published exam scores and grade reports.</p>
                </div>
                <button className="mr-back-btn" onClick={() => navigate('/student/dashboard')}>
                    ← Dashboard
                </button>
            </div>

            {/* ── Summary Stats ── */}
            {published.length > 0 && (
                <div className="mr-summary">
                    <div className="mr-stat-card">
                        <span className="mr-stat-card__val">{published.length}</span>
                        <span className="mr-stat-card__lbl">Results Published</span>
                    </div>
                    <div className="mr-stat-card">
                        <span className="mr-stat-card__val" style={{ color: gradeColor(null) }}>{avgPct}%</span>
                        <span className="mr-stat-card__lbl">Average Score</span>
                    </div>
                    {best && (
                        <div className="mr-stat-card mr-stat-card--best">
                            <span className="mr-stat-card__val" style={{ color: gradeColor(effectiveScore(best).grade) }}>
                                {effectiveScore(best).pct}%
                            </span>
                            <span className="mr-stat-card__lbl">Best Score</span>
                            <span className="mr-stat-card__exam">{best.examId?.title}</span>
                        </div>
                    )}
                    {pending.length > 0 && (
                        <div className="mr-stat-card mr-stat-card--pending">
                            <span className="mr-stat-card__val">{pending.length}</span>
                            <span className="mr-stat-card__lbl">Awaiting Results</span>
                        </div>
                    )}
                </div>
            )}

            {submitted.length === 0 ? (
                /* ── Empty state ── */
                <div className="mr-empty">
                    <div className="mr-empty__icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                        </svg>
                    </div>
                    <h3>No Results Yet</h3>
                    <p>You haven't submitted any exams yet. Go attempt an exam to see your results here.</p>
                    <button className="mr-empty__btn" onClick={() => navigate('/student/exams')}>
                        Browse Exams
                    </button>
                </div>
            ) : (
                <div className="mr-results-list">
                    {/* ── Published results ── */}
                    {published.length > 0 && (
                        <section>
                            <h2 className="mr-section-title">
                                <span className="mr-section-title__dot mr-section-title__dot--green" />
                                Published Results
                            </h2>
                            <div className="mr-cards">
                                {published.map(sub => {
                                    const es = effectiveScore(sub);
                                    const passed = es.pct >= (sub.examId?.passingMarks
                                        ? Math.round((sub.examId.passingMarks / sub.maxScore) * 100)
                                        : 40);
                                    return (
                                        <div key={sub._id} className="mr-card mr-card--published">
                                            {/* Left: donut + score */}
                                            <div className="mr-card__score-side">
                                                <ScoreDonut pct={es.pct} grade={es.grade} />
                                                <div className={`mr-pass-badge${passed ? ' mr-pass-badge--pass' : ' mr-pass-badge--fail'}`}>
                                                    {passed ? 'PASS' : 'FAIL'}
                                                </div>
                                            </div>

                                            {/* Right: details */}
                                            <div className="mr-card__info">
                                                <div className="mr-card__title-row">
                                                    <h3 className="mr-card__exam-title">{sub.examId?.title || 'Exam'}</h3>
                                                    {es.overridden && (
                                                        <span className="mr-card__override-tag">Proctor Reviewed</span>
                                                    )}
                                                </div>
                                                <p className="mr-card__subject">{sub.examId?.subject}</p>

                                                <div className="mr-card__stats-grid">
                                                    <div className="mr-mini-stat">
                                                        <span>Score</span>
                                                        <strong>{es.score} / {es.max}</strong>
                                                    </div>
                                                    <div className="mr-mini-stat">
                                                        <span>Grade</span>
                                                        <strong style={{ color: gradeColor(es.grade) }}>{es.grade}</strong>
                                                    </div>
                                                    <div className="mr-mini-stat">
                                                        <span>Time Taken</span>
                                                        <strong>{formatTime(sub.timeSpent)}</strong>
                                                    </div>
                                                    <div className="mr-mini-stat">
                                                        <span>Submitted</span>
                                                        <strong>{formatDate(sub.submittedAt)}</strong>
                                                    </div>
                                                </div>

                                                <div className="mr-card__footer">
                                                    <span className="mr-pub-date">
                                                        Published {formatDate(sub.publishedAt)}
                                                    </span>
                                                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                        <button
                                                            className="mr-pdf-btn"
                                                            onClick={() => handleDownloadPDF(sub)}
                                                            title="Download result as PDF"
                                                        >
                                                            Download PDF
                                                        </button>
                                                        <Link
                                                            to={`/student/submissions/${sub._id}/review`}
                                                            className="mr-review-btn"
                                                        >
                                                            View Detailed Review
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* ── Pending results ── */}
                    {pending.length > 0 && (
                        <section>
                            <h2 className="mr-section-title">
                                <span className="mr-section-title__dot mr-section-title__dot--amber" />
                                Awaiting Results
                            </h2>
                            <div className="mr-cards">
                                {pending.map(sub => (
                                    <div key={sub._id} className="mr-card mr-card--pending">
                                        <div className="mr-card__pending-icon">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                                <circle cx="12" cy="12" r="10"/>
                                                <polyline points="12 6 12 12 16 14"/>
                                            </svg>
                                        </div>
                                        <div className="mr-card__info">
                                            <h3 className="mr-card__exam-title">{sub.examId?.title || 'Exam'}</h3>
                                            <p className="mr-card__subject">{sub.examId?.subject}</p>
                                            <div className="mr-card__stats-grid">
                                                <div className="mr-mini-stat">
                                                    <span>Time Taken</span>
                                                    <strong>{formatTime(sub.timeSpent)}</strong>
                                                </div>
                                                <div className="mr-mini-stat">
                                                    <span>Submitted</span>
                                                    <strong>{formatDate(sub.submittedAt)}</strong>
                                                </div>
                                            </div>
                                            <div className="mr-pending-notice">
                                                Your quiz has been submitted. The proctor is reviewing responses — results will appear here once published.
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}
