import React from 'react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';

const ManageExams = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const basePath = user?.role === ROLES.ADMIN ? '/admin' : '/proctor';

    return (
        <div className="manage-exams-page" id="manage-exams-page">
            <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: '800', margin: '0 0 0.25rem' }}>Manage Exams</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Create, edit, archive, and publish exams.
                    </p>
                </div>
                <Button variant="primary" onClick={() => navigate(`${basePath}/exams/create`)} id="create-exam-btn">
                    + Create Exam
                </Button>
            </div>
            <Card title="Exam Catalogs">
                <p style={{ color: 'var(--text-secondary)' }}>
                    Listings of drafts and published examinations with status badges will be implemented in Task 4.
                </p>
            </Card>
        </div>
    );
};

export default ManageExams;
