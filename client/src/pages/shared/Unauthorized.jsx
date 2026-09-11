import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';

const Unauthorized = () => {
    const navigate = useNavigate();

    return (
        <div className="auth-page" id="unauthorized-page">
            <div className="auth-page__content" style={{ textAlign: 'center', maxWidth: '480px' }}>
                <h1 style={{ fontSize: '6rem', margin: '0', color: 'var(--danger)', lineHeight: '1', fontWeight: '800' }}>403</h1>
                <h2 style={{ fontSize: '1.75rem', marginBottom: '0.75rem', fontWeight: '700' }}>Access Denied</h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                    You don't have the required permissions to access this page. Please log in with a different account.
                </p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                    <Button
                        variant="secondary"
                        onClick={() => navigate(-1)}
                        id="unauthorized-back-btn"
                    >
                        Go Back
                    </Button>
                    <Button
                        variant="primary"
                        onClick={() => navigate('/login')}
                        id="unauthorized-login-btn"
                    >
                        Login Screen
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default Unauthorized;
