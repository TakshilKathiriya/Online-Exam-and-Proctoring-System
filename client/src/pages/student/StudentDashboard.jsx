import React from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const StudentDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    return (
        <div className="student-dashboard-container" id="student-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Student Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Access your exams, review grades, and monitor your progress.
                </p>
            </div>

            <div className="dashboard__content" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <Card variant="accent" title="Available Exams" subtitle="Exams ready for you to take">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--primary-light)' }}>
                        3
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        Next Exam: Biology Final (Tomorrow)
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/student/exams')}>
                        View Available Exams
                    </Button>
                </Card>

                <Card title="My Results" subtitle="Your graded exam submissions">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--success)' }}>
                        85%
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        Average Grade across 5 subjects
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/student/results')}>
                        View Results
                    </Button>
                </Card>

                <Card title="Violation Index" subtitle="Track your safety integrity score">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--info)' }}>
                        Good
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        0 Flagged events on record
                    </p>
                    <Button variant="outline" size="sm" disabled>
                        Integrity Verified
                    </Button>
                </Card>
            </div>

            <Card title="Upcoming Deadlines">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Midterm Physics Exam</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Duration: 60 mins | Scheduled</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', fontWeight: '500', color: 'var(--warning)' }}>Starts in 2 hours</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Intro to Web Dev MCQ</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Duration: 30 mins | Open</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', fontWeight: '500', color: 'var(--success)' }}>Open Now</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Chemistry Quiz 2</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Duration: 45 mins | Scheduled</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Aug 3, 2026</span>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default StudentDashboard;
