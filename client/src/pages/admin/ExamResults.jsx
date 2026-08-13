import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const ExamResults = () => {
    const navigate = useNavigate();

    return (
        <div className="exam-results-page" id="exam-results-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Exam Results</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Review student scores, answers, and override AI evaluations.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/admin/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Student Submissions & Scores">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Detailed grading dashboards and results reporting will be implemented in Task 8.
                </p>
            </Card>
        </div>
    );
};

export default ExamResults;
