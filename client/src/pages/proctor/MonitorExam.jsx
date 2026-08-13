import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const MonitorExam = () => {
    const navigate = useNavigate();

    return (
        <div className="monitor-exam-page" id="monitor-exam-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Live Monitoring</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Real-time student video grids, status updates, and proctoring controls.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/proctor/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Live Classroom Monitors">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Real-time student grids and live feeds via Socket.io will be implemented in Task 7.
                </p>
            </Card>
        </div>
    );
};

export default MonitorExam;
