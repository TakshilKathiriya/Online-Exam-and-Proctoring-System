import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import StatsCard from '../../components/dashboard/StatsCard';
import RecentActivity from '../../components/dashboard/RecentActivity';
import { useNavigate } from 'react-router-dom';
import analyticsService from '../../services/analyticsService';
import examService from '../../services/examService';
import violationService from '../../services/violationService';
import '../../components/dashboard/Dashboard.css';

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

    const [analytics, setAnalytics] = useState(null);
    const [exams, setExams] = useState([]);
    const [violations, setViolations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [analyticsRes, examsRes, violationsRes] = await Promise.all([
                analyticsService.getProctorAnalytics(),
                examService.getExams({ limit: 100 }),
                violationService.getAllViolations({ limit: 20 }),
            ]);

            setAnalytics(analyticsRes?.data || null);

            const examList = Array.isArray(examsRes?.data) ? examsRes.data : [];
            setExams(examList);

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

    // Computed stats from exams list
    const liveExamCount = exams.filter((e) => e.status === 'active').length;
    const totalExamCount = exams.length;
    const unreviewedViolations = violations.filter((v) => !v.reviewed);
    const violationAlertCount = unreviewedViolations.length;

    // Activity feed from recent violations mapped to RecentActivity format
    const activityFeed = violations
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5)
        .map((v) => ({
            id: v._id,
            title: `${formatViolationType(v.type)}${v.studentId?.name ? ` \u2014 ${v.studentId.name}` : ''}`,
            subtitle: `${v.examId?.title || 'Unknown exam'}${v.reviewed ? ' (Reviewed)' : ' (Pending review)'}`,
            timestamp: v.createdAt,
            type: 'violation',
        }));

    // Active exam entries for the feed
    const activeExamFeed = exams
        .filter((e) => e.status === 'active')
        .slice(0, 2)
        .map((e) => ({
            id: e._id,
            title: `${e.title} is live`,
            subtitle: `${e.subject} \u00b7 Proctoring system active`,
            timestamp: e.updatedAt || e.createdAt,
            type: 'exam',
        }));

    const combinedFeed = [...activeExamFeed, ...activityFeed].slice(0, 6);

    return (
        <div className="proctor-dashboard-container" id="proctor-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Proctor Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Monitor ongoing examinations and verify identity and flags.
                </p>
            </div>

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

            {/* Primary Cards */}
            <div
                className="dashboard__content"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}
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

                <Card title="Manage Exams" subtitle="Create, edit, and configure exams">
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

            {/* Analytics Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <StatsCard
                    loading={loading}
                    title="Pass Rate"
                    value={analytics?.submissions?.passRate != null ? `${analytics.submissions.passRate}%` : '\u2014'}
                    subtitle={analytics?.submissions?.submitted != null ? `${analytics.submissions.submitted} submissions` : 'Across your exams'}
                    accent="var(--success)"
                />
                <StatsCard
                    loading={loading}
                    title="Avg Score"
                    value={analytics?.submissions?.avgScore != null ? `${analytics.submissions.avgScore}%` : '\u2014'}
                    subtitle="Average across your exams"
                    accent="var(--warning)"
                />
                <StatsCard
                    loading={loading}
                    title="Completed Exams"
                    value={analytics?.exams?.completed ?? '\u2014'}
                    subtitle={analytics?.exams?.total != null ? `Out of ${analytics.exams.total} total` : undefined}
                    accent="var(--primary-light)"
                />
                <StatsCard
                    loading={loading}
                    title="Total Violations"
                    value={analytics?.violations?.total ?? '\u2014'}
                    subtitle={analytics?.violations?.unreviewed != null ? `${analytics.violations.unreviewed} unreviewed` : undefined}
                    accent="var(--danger)"
                />
            </div>

            {/* Live Proctor Feed */}
            <Card title="Live Proctor Feed">
                <RecentActivity
                    loading={loading}
                    items={combinedFeed}
                    emptyText="No active events. All clear."
                />
            </Card>
        </div>
    );
};

export default ProctorDashboard;
