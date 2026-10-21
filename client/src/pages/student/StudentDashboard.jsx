import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import StatsCard from '../../components/dashboard/StatsCard';
import FaceRegistration from '../../components/proctor/FaceRegistration';
import { useNavigate } from 'react-router-dom';
import analyticsService from '../../services/analyticsService';
import '../../components/dashboard/Dashboard.css';

// ── Score Trajectory Line Chart (SVG) ──────────────────────────────────────
function ScoreTrajectory({ data = [] }) {
    if (!data || data.length === 0) {
        return <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>No published results yet to chart.</p>;
    }

    const W = 480;
    const H = 100;
    const padL = 28;
    const padR = 12;
    const padT = 12;
    const padB = 24;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const points = data.map((d, i) => {
        const x = padL + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW);
        const y = padT + chartH - (Math.min(d.percentage, 100) / 100) * chartH;
        return { x, y, ...d };
    });

    const polyline = points.map(p => `${p.x},${p.y}`).join(' ');
    const area = [
        `${points[0].x},${padT + chartH}`,
        ...points.map(p => `${p.x},${p.y}`),
        `${points[points.length - 1].x},${padT + chartH}`,
    ].join(' ');

    const yTicks = [0, 25, 50, 75, 100];

    return (
        <div className="line-chart-wrap" role="img" aria-label="Score trajectory chart">
            <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
                {/* Y grid lines */}
                {yTicks.map(tick => {
                    const y = padT + chartH - (tick / 100) * chartH;
                    return (
                        <g key={tick}>
                            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
                            <text x={padL - 4} y={y + 4} textAnchor="end" fontSize="9" fill="var(--text-muted)">{tick}</text>
                        </g>
                    );
                })}

                {/* Area fill */}
                <polygon points={area} fill="rgba(124,106,247,0.1)" />

                {/* Line */}
                <polyline points={polyline} fill="none" stroke="#7c6af7" strokeWidth="2" strokeLinejoin="round" />

                {/* Data points */}
                {points.map((p, i) => (
                    <g key={i}>
                        <circle cx={p.x} cy={p.y} r="4" fill="#7c6af7" stroke="var(--surface)" strokeWidth="2" />
                        <text x={p.x} y={padT + chartH + 14} textAnchor="middle" fontSize="8" fill="var(--text-muted)">
                            {p.examTitle?.substring(0, 6)}
                        </text>
                    </g>
                ))}
            </svg>
        </div>
    );
}

// ── Grade color helper ──────────────────────────────────────────────────────
const gradeColor = (g) => {
    if (!g) return 'var(--text-muted)';
    if (g === 'A+' || g === 'A') return 'var(--success)';
    if (g === 'B+' || g === 'B') return 'var(--info)';
    if (g === 'C+' || g === 'C') return 'var(--warning)';
    if (g === 'D') return '#f97316';
    return 'var(--danger)';
};

// ── Exam time status helper ─────────────────────────────────────────────────
const getExamTimeStatus = (exam) => {
    const now = new Date();
    const start = new Date(exam.startTime);
    const diffMs = start - now;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (exam.status === 'active') return { label: 'Open Now', color: 'var(--success)' };
    if (diffMs > 0) {
        if (diffMins < 120) return { label: `Starts in ${diffMins} min`, color: 'var(--warning)' };
        if (diffHours < 24) return { label: `Starts in ${diffHours}h`, color: 'var(--warning)' };
        return {
            label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
            color: 'var(--text-muted)',
        };
    }
    return { label: 'Closing soon', color: 'var(--text-muted)' };
};

// ── Integrity label helper ─────────────────────────────────────────────────
const integrityLabel = (count) => {
    if (count === 0) return { label: 'Good', color: 'var(--success)' };
    if (count <= 3) return { label: 'Fair', color: 'var(--warning)' };
    return { label: 'Flagged', color: 'var(--danger)' };
};

// ── Main Component ──────────────────────────────────────────────────────────
const StudentDashboard = () => {
    const { user, setUser } = useAuth();
    const navigate = useNavigate();

    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showFaceRegistration, setShowFaceRegistration] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await analyticsService.getStudentAnalytics();
            setAnalytics(res?.data || null);
        } catch (err) {
            console.error('[StudentDashboard] Failed to load analytics:', err);
            setError('Failed to load dashboard data. Please refresh the page.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const summary = analytics?.summary || {};
    const integrity = integrityLabel(summary.totalViolations ?? 0);

    return (
        <div className="student-dashboard-container" id="student-dashboard">
            {/* Header */}
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Student Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Access your exams, review grades, and monitor your progress.
                </p>
            </div>

            {/* Mandatory Face ID Registration Banner if not registered */}
            {(!user?.faceReference?.length || !user?.registrationPhoto) && (
                <div style={{
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(168, 85, 247, 0.12))',
                    border: '1px solid rgba(99, 102, 241, 0.35)',
                    borderRadius: '0.75rem',
                    padding: '1rem 1.25rem',
                    marginBottom: '1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1rem',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontSize: '1.5rem' }}>📷</span>
                        <div>
                            <strong style={{ color: 'var(--text-primary)', display: 'block' }}>Face Registration Required for Exams</strong>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                You must register your face and photo before starting proctored exams.
                            </span>
                        </div>
                    </div>
                    <button
                        className="btn btn--primary"
                        onClick={() => setShowFaceRegistration(true)}
                        style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
                    >
                        Register Face ID
                    </button>
                </div>
            )}

            {showFaceRegistration && (
                <FaceRegistration
                    onComplete={(updatedUser) => {
                        if (updatedUser) setUser(prev => ({ ...prev, ...updatedUser }));
                        setShowFaceRegistration(false);
                    }}
                    onCancel={() => setShowFaceRegistration(false)}
                />
            )}

            {error && (
                <div style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid var(--danger)',
                    borderRadius: '0.5rem',
                    padding: '0.75rem 1rem',
                    color: 'var(--danger)',
                    marginBottom: '1.5rem',
                    fontSize: '0.875rem',
                }}>
                    {error}
                </div>
            )}

            {/* Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <StatsCard
                    loading={loading}
                    title="Upcoming Exams"
                    value={summary.upcomingCount ?? '—'}
                    subtitle="Open or scheduled"
                    accent="var(--primary-light)"
                />
                <StatsCard
                    loading={loading}
                    title="Exams Completed"
                    value={summary.completedExams ?? '—'}
                    subtitle={summary.publishedResults != null ? `${summary.publishedResults} results published` : undefined}
                    accent="var(--info)"
                />
                <StatsCard
                    loading={loading}
                    title="Average Score"
                    value={summary.avgScore != null ? `${summary.avgScore}%` : 'N/A'}
                    subtitle="Across published results"
                    accent="var(--success)"
                />
                <StatsCard
                    loading={loading}
                    title="Best Score"
                    value={summary.bestScore != null ? `${summary.bestScore}%` : 'N/A'}
                    subtitle="Highest result achieved"
                    accent="var(--warning)"
                />
                <StatsCard
                    loading={loading}
                    title="Integrity Status"
                    value={loading ? '—' : integrity.label}
                    subtitle={summary.totalViolations != null ? `${summary.totalViolations} flag${summary.totalViolations === 1 ? '' : 's'} on record` : undefined}
                    accent={integrity.color}
                />
            </div>

            {/* Middle Row — Score Trajectory Chart + Grade Distribution */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                {/* Score Trajectory */}
                <Card title="Score Trajectory" subtitle="Your last 10 published results">
                    {loading ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading chart...</p>
                    ) : (
                        <div style={{ marginTop: '0.75rem' }}>
                            <ScoreTrajectory data={analytics?.scoreTrajectory || []} />
                        </div>
                    )}
                </Card>

                {/* Grade Distribution */}
                <Card title="Grade Distribution" subtitle="Distribution across published results">
                    {loading ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading...</p>
                    ) : analytics?.gradeDistribution && Object.keys(analytics.gradeDistribution).length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.5rem' }}>
                            {Object.entries(analytics.gradeDistribution)
                                .sort((a, b) => ['A+','A','B+','B','C+','C','D','F'].indexOf(a[0]) - ['A+','A','B+','B','C+','C','D','F'].indexOf(b[0]))
                                .map(([grade, count]) => {
                                    const total = Object.values(analytics.gradeDistribution).reduce((s, v) => s + v, 0);
                                    const pct = Math.round((count / total) * 100);
                                    return (
                                        <div key={grade}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                                                <span style={{ fontSize: '0.8125rem', fontWeight: '700', color: gradeColor(grade) }}>{grade}</span>
                                                <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{count} exam{count !== 1 ? 's' : ''} ({pct}%)</span>
                                            </div>
                                            <div style={{ height: '5px', background: 'var(--surface-elevated)', borderRadius: '3px', overflow: 'hidden' }}>
                                                <div style={{ height: '100%', width: `${pct}%`, background: gradeColor(grade), borderRadius: '3px', transition: 'width 0.6s ease' }} />
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    ) : (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>No published results yet.</p>
                    )}
                    <div style={{ marginTop: '1.25rem' }}>
                        <Button variant="secondary" size="sm" onClick={() => navigate('/student/results')}>
                            View All Results
                        </Button>
                    </div>
                </Card>
            </div>

            {/* Upcoming Exams */}
            <Card title="Upcoming Exams">
                {loading ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading upcoming exams...</p>
                ) : !analytics?.upcomingExams || analytics.upcomingExams.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                        No upcoming exams scheduled. Check back later.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                        {analytics.upcomingExams.map((exam, idx) => {
                            const timeStatus = getExamTimeStatus(exam);
                            const isLast = idx === analytics.upcomingExams.length - 1;
                            return (
                                <div
                                    key={exam._id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        paddingBottom: isLast ? 0 : '0.75rem',
                                        borderBottom: isLast ? 'none' : '1px solid var(--border)',
                                    }}
                                >
                                    <div>
                                        <p style={{ margin: 0, fontWeight: '600' }}>{exam.title}</p>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            {exam.subject} &middot; {exam.duration} min &middot; {exam.status.charAt(0).toUpperCase() + exam.status.slice(1)}
                                        </p>
                                    </div>
                                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: timeStatus.color, whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                                        {timeStatus.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
                <div style={{ marginTop: '1.25rem' }}>
                    <Button variant="primary" size="sm" onClick={() => navigate('/student/exams')}>
                        View Available Exams
                    </Button>
                </div>
            </Card>
        </div>
    );
};

export default StudentDashboard;
