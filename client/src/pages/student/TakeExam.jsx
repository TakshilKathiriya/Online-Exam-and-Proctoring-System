import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';

const TakeExam = () => {
    const navigate = useNavigate();

    return (
        <div className="take-exam-page" id="take-exam-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Active Exam</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Currently taking test. Complete all questions before the timer expires.
                    </p>
                </div>
                <Button variant="danger" onClick={() => navigate('/student/dashboard')}>
                    Force Exit
                </Button>
            </div>
            <Card title="Exam Panel & Active Webcam">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Active test-taking interface, timer, and face-detection system will be implemented in Task 5 & Task 6.
                </p>
            </Card>
        </div>
    );
};

export default TakeExam;
