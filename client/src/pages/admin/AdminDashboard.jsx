import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import StatsCard from '../../components/dashboard/StatsCard';
import RecentActivity from '../../components/dashboard/RecentActivity';
import { useNavigate } from 'react-router-dom';
import analyticsService from '../../services/analyticsService';
import violationService from '../../services/violationService';
import '../../components/dashboard/Dashboard.css';

// ── Inline SVG Bar Chart ────────────────────────────────────────────────────
function BarChart({ data = [], color = '#7c6af7' }) {
    if (!data || data.length === 0) return null;
    const maxVal = Math.max(...data.map(d => d.count), 1);
    return (
        <div className="bar-chart" role="img" aria-label="Score distribution bar chart">
            {data.map((bucket, i) => {
                const heightPct = (bucket.count / maxVal) * 100;
                return (
                    <div key={i} className="bar-chart__bar-wrap" title={`${bucket.range}: ${bucket.count} students`}>
                        <span className="bar-chart__val">{bucket.count > 0 ? bucket.count : ''}</span>
                        <div
                            className="bar-chart__bar"
                            style={{ height: `${Math.max(heightPct, 2)}%`, background: color, opacity: 0.75 + (heightPct / 400) }}
                        />
                        <span className="bar-chart__label">{bucket.range?.replace('%', '')}</span>
                    </div>
                );
            })}
        </div>
    );
}

// ── Month label helper ──────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function trendLabel(trend = []) {
    if (!trend || trend.length < 2) return null;
    const last = trend[trend.length - 1].count;
    const prev = trend[trend.length - 2].count;
    if (prev === 0) return null;
    const delta = ((last - prev) / prev * 100).toFixed(0);
    return delta > 0
        ? { direction: 'up', label: `${delta}% vs last month` }
        : delta < 0
        ? { direction: 'down', label: `${Math.abs(delta)}% vs last month` }
        : { direction: 'neutral', label: 'No change vs last month' };
}

// ── Violation type label ────────────────────────────────────────────────────
const formatViolationType = (type) => {
    if (!type) return 'Unknown';
    return type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

// ── Main Component ──────────────────────────────────────────────────────────
const AdminDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [analytics, setAnalytics] = useState(null);
    const [recentViolations, setRecentViolations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [analyticsRes, violationsRes] = await Promise.all([
                analyticsService.getAdminAnalytics(),
                violationService.getAllViolations({ limit: 8 }),
            ]);
            setAnalytics(analyticsRes?.data || null);

            const vList = Array.isArray(violationsRes?.data?.data?.violations)
                ? violationsRes.data.data.violations
                : [];
            setRecentViolations(vList);
        } catch (err) {
            console.error('[AdminDashboard] Failed to load analytics:', err);
            setError('Failed to load dashboard data. Please refresh.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Build activity feed from recent violations
    const activityFeed = recentViolations.slice(0, 6).map(v => ({
        id: v._id,
        title: `${formatViolationType(v.type)} — ${v.studentId?.name || 'Unknown Student'}`,
        subtitle: v.examId?.title ? `Exam: ${v.examId.title}` : 'Unknown Exam',
        timestamp: v.createdAt,
        type: 'violation',
    }));

    const examsTrend = trendLabel(analytics?.trends?.exams);
    const subTrend = trendLabel(analytics?.trends?.submissions);

    return (
        <div className="admin-dashboard-container" id="admin-dashboard">
            {/* Header */}
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Admin Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. System-wide overview and audit at a glance.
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

            {/* Top Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <StatsCard
                    loading={loading}
                    title="Total Students"
                    value={analytics?.users?.totalStudents}
                    subtitle={analytics?.users?.recentRegistrations != null ? `+${analytics.users.recentRegistrations} this week` : undefined}
                    accent="var(--primary-light)"
                    trend={analytics?.users?.recentRegistrations > 0 ? { direction: 'up', label: `${analytics.users.recentRegistrations} new this week` } : undefined}
                />
                <StatsCard
                    loading={loading}
                    title="Total Proctors"
                    value={analytics?.users?.totalProctors}
                    subtitle="Active proctor accounts"
                    accent="var(--info)"
                />
                <StatsCard
                    loading={loading}
                    title="Total Exams"
                    value={analytics?.exams?.total}
                    subtitle={analytics?.exams?.active != null ? `${analytics.exams.active} currently active` : undefined}
                    accent="var(--warning)"
                    trend={examsTrend || undefined}
                />
                <StatsCard
                    loading={loading}
                    title="Total Submissions"
                    value={analytics?.submissions?.total}
                    subtitle={analytics?.submissions?.passRate != null ? `${analytics.submissions.passRate}% pass rate` : undefined}
                    accent="var(--success)"
                    trend={subTrend || undefined}
                />
                <StatsCard
                    loading={loading}
                    title="Avg Score"
                    value={analytics?.submissions?.avgScore != null ? `${analytics.submissions.avgScore}%` : null}
                    subtitle="Across all submitted exams"
                    accent="var(--primary-light)"
                />
                <StatsCard
                    loading={loading}
                    title="Violation Alerts"
                    value={analytics?.violations?.total}
                    subtitle={analytics?.violations?.unreviewed != null ? `${analytics.violations.unreviewed} pending review` : undefined}
                    accent="var(--danger)"
                    trend={analytics?.violations?.unreviewed > 0 ? { direction: 'down', label: `${analytics.violations.unreviewed} unreviewed` } : undefined}
                />
            </div>

            {/* Middle Row — Exam Status + Violation Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                {/* Exam Status Breakdown */}
                <Card title="Exam Status Breakdown">
                    {loading ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading...</p>
                    ) : analytics?.exams ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                            {[
                                { label: 'Draft', value: analytics.exams.draft, color: 'var(--text-muted)' },
                                { label: 'Published', value: analytics.exams.published, color: 'var(--info)' },
                                { label: 'Active', value: analytics.exams.active, color: 'var(--success)' },
                                { label: 'Completed', value: analytics.exams.completed, color: 'var(--primary-light)' },
                            ].map(item => {
                                const total = analytics.exams.total || 1;
                                const pct = Math.round((item.value / total) * 100);
                                return (
                                    <div key={item.label}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                                            <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{item.label}</span>
                                            <span style={{ fontSize: '0.8125rem', fontWeight: '700', color: item.color }}>{item.value} ({pct}%)</span>
                                        </div>
                                        <div style={{ height: '6px', background: 'var(--surface-elevated)', borderRadius: '3px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', width: `${pct}%`, background: item.color, borderRadius: '3px', transition: 'width 0.6s ease' }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No data available.</p>
                    )}
                    <div style={{ marginTop: '1.25rem' }}>
                        <Button variant="secondary" size="sm" onClick={() => navigate('/admin/exams')}>
                            Manage All Exams
                        </Button>
                    </div>
                </Card>

                {/* Violation Type Breakdown */}
                <Card title="Violation Type Breakdown">
                    {loading ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading...</p>
                    ) : analytics?.violations?.breakdown?.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                            {analytics.violations.breakdown.map(item => {
                                const total = analytics.violations.total || 1;
                                const pct = Math.round((item.count / total) * 100);
                                return (
                                    <div key={item._id}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                                            <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{formatViolationType(item._id)}</span>
                                            <span style={{ fontSize: '0.8125rem', fontWeight: '700', color: 'var(--danger)' }}>{item.count} ({pct}%)</span>
                                        </div>
                                        <div style={{ height: '6px', background: 'var(--surface-elevated)', borderRadius: '3px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', width: `${pct}%`, background: 'var(--danger)', borderRadius: '3px', opacity: 0.7, transition: 'width 0.6s ease' }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>No violations recorded yet.</p>
                    )}
                    <div style={{ marginTop: '1.25rem' }}>
                        <Button variant="outline" size="sm" onClick={() => navigate('/admin/violations')}>
                            View All Violations
                        </Button>
                    </div>
                </Card>
            </div>

            {/* Bottom Row — Quick Actions + Live Activity Feed */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                {/* Quick Actions */}
                <Card title="Quick Actions" subtitle="Jump to key management pages">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
                        <Button variant="primary" size="sm" onClick={() => navigate('/admin/users')}>
                            Manage Users
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => navigate('/admin/exams')}>
                            Manage Exams
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => navigate('/admin/violations')}>
                            Review Violations
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => navigate('/admin/results')}>
                            View Exam Results
                        </Button>
                    </div>
                </Card>

                {/* Live Activity Feed */}
                <Card title="Recent Violation Activity">
                    <RecentActivity
                        loading={loading}
                        items={activityFeed}
                        emptyText="No recent violations. All systems clear."
                    />
                </Card>
            </div>
        </div>
    );
};

export default AdminDashboard;
