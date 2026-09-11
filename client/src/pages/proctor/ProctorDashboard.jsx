import React from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const ProctorDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    return (
        <div className="proctor-dashboard-container" id="proctor-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Proctor Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Monitor ongoing examinations and verify identity and flags.
                </p>
            </div>

            <div className="dashboard__content" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <Card variant="accent" title="Live Exams" subtitle="Active exams requiring proctoring">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--primary-light)' }}>
                        2
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        12 Students Currently Testing
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/proctor/monitor')}>
                        Go Live Monitor
                    </Button>
                </Card>

                <Card title="Violation Alerts" subtitle="Recent AI flagged incidents">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--danger)' }}>
                        5
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        2 Urgent tab-switches detected
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/proctor/violations')}>
                        Review Violations
                    </Button>
                </Card>

                <Card title="Manage & Create Exams" subtitle="Create, edit, and configure exams">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--info)' }}>
                        8
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        Create new exams & set rules
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/proctor/exams')}>
                        Manage Exams
                    </Button>
                </Card>
            </div>

            <Card title="Live Proctor Feed">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                    <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Chemistry Final Exam started</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Proctoring system initialized</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--success)' }}>LIVE NOW</span>
                    </div>
                    <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>AI Flag: Student "Bob"</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tab-switch detected on Question 15</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>15 mins ago</span>
                    </div>
                    <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Webcam verified: Student "Alice"</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Face match 98% similarity index</p>
                        </div>
                        <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>30 mins ago</span>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default ProctorDashboard;
