import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';

const CreateExam = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const basePath = user?.role === ROLES.ADMIN ? '/admin' : '/proctor';

    return (
        <div className="create-exam-page" id="create-exam-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Create New Exam</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Configure details, add questions, and set proctoring rules.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate(`${basePath}/exams`)}>
                    Back to Exams
                </Button>
            </div>
            <Card title="Exam Configuration Details">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Exam Builder forms and question configuration tools will be implemented in Task 4.
                </p>
            </Card>
        </div>
    );
};

export default CreateExam;
