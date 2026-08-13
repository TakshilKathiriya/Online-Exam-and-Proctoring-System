import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const MyResults = () => {
    const navigate = useNavigate();

    return (
        <div className="my-results-page" id="my-results-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>My Results</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Track your academic scores and evaluation reports.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/student/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Grades & Results Report">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Your grade sheets and pass/fail summary metrics will be implemented in Task 8.
                </p>
            </Card>
        </div>
    );
};

export default MyResults;
