import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const AvailableExams = () => {
    const navigate = useNavigate();

    return (
        <div className="available-exams-page" id="available-exams-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Available Exams</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Browse scheduled exams, view guidelines, and initiate test taking.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/student/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Published Examinations">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Listings of published exams with duration and scheduled timings will be implemented in Task 5.
                </p>
            </Card>
        </div>
    );
};

export default AvailableExams;
