import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';
import examService from '../../services/examService';
import submissionService from '../../services/submissionService';

// Format a time delta relative to now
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

// Derive a single integrity label from all submissions
const deriveIntegrityStatus = (submissions) => {
    if (!submissions || submissions.length === 0) return { label: 'Good', color: 'var(--info)', count: 0 };
    let totalViolations = 0;
    submissions.forEach((sub) => {
        totalViolations +=
            (sub.tabSwitchCount || 0) +
            (sub.fullscreenExitCount || 0) +
            (sub.copyPasteCount || 0) +
            (sub.noFaceCount || 0) +
            (sub.multipleFaceCount || 0);
    });
    if (totalViolations === 0) return { label: 'Good', color: 'var(--info)', count: 0 };
    if (totalViolations <= 3) return { label: 'Fair', color: 'var(--warning)', count: totalViolations };
    return { label: 'Flagged', color: 'var(--danger)', count: totalViolations };
};

const StudentDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [availableExams, setAvailableExams] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [examsRes, submissionsRes] = await Promise.all([
                examService.getExams({ limit: 100 }),
                submissionService.getMySubmissions(),
            ]);

            // examService.getExams() → returns response.data = { success, message, data: [...], pagination }
            // so the exams array lives at examsRes.data
            const exams = Array.isArray(examsRes?.data) ? examsRes.data : [];
            setAvailableExams(exams);

            // submissionService.getMySubmissions() → returns res.data = { success, message, data: [...] }
            // service already strips the axios wrapper, so the submissions array lives at submissionsRes.data
            const subs = Array.isArray(submissionsRes?.data) ? submissionsRes.data : [];
            setSubmissions(subs);
        } catch (err) {
            console.error('[StudentDashboard] Failed to load dashboard data:', err);
            setError('Failed to load dashboard data. Please refresh the page.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    // Computed stats
    const availableCount = availableExams.length;

    const gradedSubmissions = submissions.filter(
        (s) => s.status === 'graded' || s.status === 'reviewed'
    );
    const avgGrade =
        gradedSubmissions.length > 0
            ? Math.round(
                gradedSubmissions.reduce((sum, s) => {
                    const pct =
                        s.overriddenPercentage != null ? s.overriddenPercentage : s.percentage || 0;
                    return sum + pct;
                }, 0) / gradedSubmissions.length
            )
            : null;

    const integrityStatus = deriveIntegrityStatus(submissions);

    // Upcoming exams sorted by startTime — up to 5
    const upcomingExams = [...availableExams]
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
        .slice(0, 5);

    return (
        <div className="student-dashboard-container" id="student-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Student Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Access your exams, review grades, and monitor your progress.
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
                <Card variant="accent" title="Available Exams" subtitle="Exams ready for you to take">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--primary-light)' }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : (
                            availableCount
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching exam data...'
                            : availableCount === 0
                            ? 'No exams available right now'
                            : `${availableCount} exam${availableCount === 1 ? '' : 's'} open or scheduled`}
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/student/exams')}>
                        View Available Exams
                    </Button>
                </Card>

                <Card title="My Results" subtitle="Your graded exam submissions">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--success)' }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : avgGrade !== null ? (
                            `${avgGrade}%`
                        ) : (
                            'N/A'
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching results...'
                            : gradedSubmissions.length === 0
                            ? 'No graded submissions yet'
                            : `Average across ${gradedSubmissions.length} graded submission${gradedSubmissions.length === 1 ? '' : 's'}`}
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/student/results')}>
                        View Results
                    </Button>
                </Card>

                <Card title="Violation Index" subtitle="Track your academic integrity score">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: integrityStatus.color }}>
                        {loading ? (
                            <span style={{ fontSize: '1.25rem', fontWeight: '400', color: 'var(--text-muted)' }}>Loading...</span>
                        ) : (
                            integrityStatus.label
                        )}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        {loading
                            ? 'Fetching integrity data...'
                            : integrityStatus.count === 0
                            ? '0 flagged events on record'
                            : `${integrityStatus.count} flagged event${integrityStatus.count === 1 ? '' : 's'} on record`}
                    </p>
                    <Button variant="outline" size="sm" disabled>
                        Integrity Verified
                    </Button>
                </Card>
            </div>

            <Card title="Upcoming Exams">
                {loading ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                        Loading upcoming exams...
                    </p>
                ) : upcomingExams.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                        No upcoming exams scheduled. Check back later.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                        {upcomingExams.map((exam, idx) => {
                            const timeStatus = getExamTimeStatus(exam);
                            const isLast = idx === upcomingExams.length - 1;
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
                                            {exam.subject} &middot; Duration: {exam.duration} mins &middot;{' '}
                                            {exam.status.charAt(0).toUpperCase() + exam.status.slice(1)}
                                        </p>
                                    </div>
                                    <span
                                        style={{
                                            fontSize: '0.875rem',
                                            fontWeight: '500',
                                            color: timeStatus.color,
                                            whiteSpace: 'nowrap',
                                            marginLeft: '1rem',
                                        }}
                                    >
                                        {timeStatus.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>
        </div>
    );
};

export default StudentDashboard;
