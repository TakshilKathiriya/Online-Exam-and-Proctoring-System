import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const ExamReview = () => {
    const navigate = useNavigate();

    return (
        <div className="exam-review-page" id="exam-review-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Exam Review</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Review submitted answers, reference solutions, and grading feedback.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/student/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>
            <Card title="Submission Evaluation Details">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Detailed per-question evaluation with AI feedback will be implemented in Task 8.
                </p>
            </Card>
        </div>
    );
};

export default ExamReview;
