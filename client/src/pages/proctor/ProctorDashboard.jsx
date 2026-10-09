import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';
import examService from '../../services/examService';
import violationService from '../../services/violationService';

// Format a violation timestamp into a human-readable relative label
const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const now = new Date();
    const past = new Date(dateStr);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
};

// Convert a violation type snake_case to a readable label
const formatViolationType = (type) => {
    if (!type) return 'Unknown event';
    return type
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
};

const ProctorDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [exams, setExams] = useState([]);
    const [violations, setViolations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [examsRes, violationsRes] = await Promise.all([
                examService.getExams({ limit: 100 }),
                violationService.getAllViolations({ limit: 20 }),
            ]);

            // examService.getExams() → returns response.data = { success, message, data: [...], pagination }
            // so the exams array lives at examsRes.data
            const examList = Array.isArray(examsRes?.data) ? examsRes.data : [];
            setExams(examList);

            // violationService.getAllViolations() → returns raw axios response
            // Server uses sendSuccess(res, 200, '...', { violations: [...], total, ... })
            // so the array is at: violationsRes.data.data.violations
            const vList = Array.isArray(violationsRes?.data?.data?.violations)
                ? violationsRes.data.data.violations
                : [];
            setViolations(vList);
        } catch (err) {
            console.error('[ProctorDashboard] Failed to load dashboard data:', err);
            setError('Failed to load dashboard data. Please refresh.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    // Computed stats
    const liveExamCount = exams.filter((e) => e.status === 'active').length;
    const totalExamCount = exams.length;
    const unreviewedViolations = violations.filter((v) => !v.reviewed);
    const violationAlertCount = unreviewedViolations.length;

    // Recent feed entries: violations first, then active exams
    const recentFeed = [...violations]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

    return (
        <div className="proctor-dashboard-container" id="proctor-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Proctor Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Monitor ongoing examinations and verify identity and flags.
                </p>
            </div>

            {error && (
                <div
                    style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid var(--danger)',
                        borderRadius: '0.5rem',
                        padding: '0.75rem 1rem',
                        color: 'var(--danger)',
                        marginBottom: '1.5rem',
                        fontSize: '0.875rem',
                    }}
                >
                    {error}
                </div>
            )}

            <div
                className="dashboard__content"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}
            >
                <Card variant="accent" title="Live Exams" subtitle="Active exams requiring proctoring">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--primary-light)' }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : (
                            liveExamCount
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching exam data...'
                            : liveExamCount === 0
                            ? 'No exams currently active'
                            : `${liveExamCount} exam${liveExamCount === 1 ? '' : 's'} currently active`}
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/proctor/monitor')}>
                        Go Live Monitor
                    </Button>
                </Card>

                <Card title="Violation Alerts" subtitle="Recent AI flagged incidents">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--danger)' }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : (
                            violationAlertCount
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching violation alerts...'
                            : violationAlertCount === 0
                            ? 'No unreviewed violations'
                            : `${violationAlertCount} unreviewed flag${violationAlertCount === 1 ? '' : 's'} pending review`}
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/proctor/violations')}>
                        Review Violations
                    </Button>
                </Card>

                <Card title="Manage & Create Exams" subtitle="Create, edit, and configure exams">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--info)' }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : (
                            totalExamCount
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching exam data...'
                            : totalExamCount === 0
                            ? 'No exams created yet'
                            : `${totalExamCount} total exam${totalExamCount === 1 ? '' : 's'} managed by you`}
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/proctor/exams')}>
                        Manage Exams
                    </Button>
                </Card>
            </div>

            <Card title="Live Proctor Feed">
                {loading ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                        Loading feed...
                    </p>
                ) : recentFeed.length === 0 && liveExamCount === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                        No active events. All clear.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                        {/* Show active exams at the top of the feed */}
                        {exams
                            .filter((e) => e.status === 'active')
                            .slice(0, 2)
                            .map((exam, idx) => (
                                <div
                                    key={`exam-${exam._id}`}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        paddingBottom: '0.75rem',
                                        borderBottom: '1px solid var(--border)',
                                    }}
                                >
                                    <div>
                                        <p style={{ margin: 0, fontWeight: '600' }}>{exam.title} is live</p>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            {exam.subject} &middot; Proctoring system active
                                        </p>
                                    </div>
                                    <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--success)', whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                                        LIVE NOW
                                    </span>
                                </div>
                            ))}

                        {/* Recent violation events */}
                        {recentFeed.slice(0, 3).map((violation, idx) => {
                            const isLast = idx === Math.min(recentFeed.length, 3) - 1 && liveExamCount === 0;
                            return (
                                <div
                                    key={`violation-${violation._id}`}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        paddingBottom: isLast ? 0 : '0.75rem',
                                        borderBottom: isLast ? 'none' : '1px solid var(--border)',
                                    }}
                                >
                                    <div>
                                        <p style={{ margin: 0, fontWeight: '600' }}>
                                            {formatViolationType(violation.type)}
                                            {violation.studentId?.name ? ` — ${violation.studentId.name}` : ''}
                                        </p>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            {violation.examId?.title || 'Unknown exam'}
                                            {violation.reviewed ? ' (Reviewed)' : ' (Pending review)'}
                                        </p>
                                    </div>
                                    <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                                        {formatTimeAgo(violation.createdAt)}
                                    </span>
                                </div>
                            );
                        })}

                        {recentFeed.length === 0 && liveExamCount > 0 && (
                            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                No violation events logged yet for active exams.
                            </p>
                        )}
                    </div>
                )}
            </Card>
        </div>
    );
};

export default ProctorDashboard;
