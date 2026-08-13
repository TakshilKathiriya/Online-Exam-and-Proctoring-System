import React from 'react';
import useAuth from '../../hooks/useAuth';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const AdminDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    return (
        <div className="admin-dashboard-container" id="admin-dashboard">
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Admin Dashboard</h1>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Welcome back, <strong>{user?.name}</strong>. Manage registered users, proctor accounts, and audit logs.
                </p>
            </div>

            <div className="dashboard__content" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <Card variant="accent" title="User Management" subtitle="Manage students, proctors & admins">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--primary-light)' }}>
                        148
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        12 Active Right Now
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate('/admin/users')}>
                        Manage Users
                    </Button>
                </Card>

                <Card title="Proctors & Staff" subtitle="Active proctor accounts">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0' }}>
                        12
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        All proctors active
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/admin/users')}>
                        View Proctors
                    </Button>
                </Card>

                <Card title="System Proctor Logs" subtitle="AI & Human violation flags">
                    <div style={{ fontSize: '2.5rem', fontWeight: '800', margin: '1rem 0', color: 'var(--danger)' }}>
                        23
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
                        5 Flagged for Review
                    </p>
                    <Button variant="outline" size="sm" onClick={() => navigate('/admin/users')}>
                        View Related Users
                    </Button>
                </Card>
            </div>

            <Card title="Recent Activity Logs">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Chemistry Final Exam Scheduled</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>By Proctor Smith</p>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>10 mins ago</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>Student "Alice" registered</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>New account approval auto-granted</p>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>2 hours ago</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ margin: 0, fontWeight: '600' }}>AI Violation alert triggered</p>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Multiple faces detected during Math Midterm</p>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>5 hours ago</span>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default AdminDashboard;
