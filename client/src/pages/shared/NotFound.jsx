import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';

const NotFound = () => {
    const navigate = useNavigate();

    return (
        <div className="auth-page" id="not-found-page">
            <div className="auth-page__content" style={{ textAlign: 'center', maxWidth: '480px' }}>
                <h1 style={{ fontSize: '6rem', margin: '0', color: 'var(--primary)', lineHeight: '1', fontWeight: '800' }}>404</h1>
                <h2 style={{ fontSize: '1.75rem', marginBottom: '0.75rem', fontWeight: '700' }}>Page Not Found</h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                    The page you are looking for doesn't exist, has been removed, or is temporarily unavailable.
                </p>
                <Button
                    variant="primary"
                    onClick={() => navigate('/login')}
                    id="not-found-back-btn"
                >
                    Go back to safety
                </Button>
            </div>
        </div>
    );
};

export default NotFound;
