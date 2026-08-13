import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const ViolationLogs = () => {
    const navigate = useNavigate();

    return (
        <div className="violation-logs-page" id="violation-logs-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Violation Logs</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Review student alerts, screenshots, and security integrity.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/proctor/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Violation Archives">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Lists of violations and filters will be implemented in Task 7.
                </p>
            </Card>
        </div>
    );
};

export default ViolationLogs;
