import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';
import FaceRegistration from '../../components/proctor/FaceRegistration';
import '../../components/auth/AuthForms.css';

const SetPasswordPage = () => {
    const { setPassword, loading, error, setError, user, setUser, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const [step, setStep] = useState(
        user?.authProvider === 'both' && user?.role === 'student' && !user?.faceReference?.length
            ? 'face'
            : 'password'
    );
    const [password, setPasswordValue] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [fieldError, setFieldError] = useState('');

    // Must be authenticated to access this page
    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    // If they already have a password set (local or both), and face is registered (or not a student), send them to dashboard
    if (user.authProvider === 'both' && (user.role !== 'student' || user.faceReference?.length > 0)) {
        return <Navigate to={DASHBOARD_ROUTES[user.role]} replace />;
    }

    const handleSkip = () => {
        if (user.role === 'student' && (!user.faceReference?.length || !user.registrationPhoto)) {
            setStep('face');
        } else {
            navigate(DASHBOARD_ROUTES[user.role], { replace: true });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFieldError('');
        if (error) setError(null);

        if (password.length < 6) {
            setFieldError('Password must be at least 6 characters.');
            return;
        }
        if (password !== confirmPassword) {
            setFieldError('Passwords do not match.');
            return;
        }

        try {
            const userData = await setPassword(password);
            toast.success('Password set successfully!');
            if (user.role === 'student' && (!userData?.faceReference?.length || !userData?.registrationPhoto)) {
                setStep('face');
            } else {
                navigate(DASHBOARD_ROUTES[userData.role] || '/student/dashboard', { replace: true });
            }
        } catch (err) {
            toast.error(err.message || 'Failed to set password');
        }
    };

    if (step === 'face') {
        return (
            <div className="auth-page" id="set-password-page">
                <div className="auth-page__content">
                    <FaceRegistration
                        onComplete={(savedUser) => {
                            if (savedUser) setUser(prev => ({ ...prev, ...savedUser }));
                            toast.success('Identity profile completed! Welcome to your dashboard.');
                            navigate(DASHBOARD_ROUTES[user.role] || '/student/dashboard', { replace: true });
                        }}
                        onCancel={() => {
                            toast('Face registration can be completed later before taking exams.', { icon: 'ℹ️' });
                            navigate(DASHBOARD_ROUTES[user.role] || '/student/dashboard', { replace: true });
                        }}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="auth-page" id="set-password-page">
            <div className="auth-page__content">
                <form className="auth-form" onSubmit={handleSubmit} id="set-password-form">
                    <div className="auth-form__header">
                        <div className="auth-form__icon" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                        </div>
                        <h2>Set your password</h2>
                        <p>
                            Hi <strong style={{ color: 'var(--primary-light, #818cf8)' }}>{user.name}</strong>!
                            Create a password to log in with your email next time.
                        </p>
                    </div>

                    {(error || fieldError) && (
                        <div className="auth-form__error" id="set-password-error">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="15" y1="9" x2="9" y2="15" />
                                <line x1="9" y1="9" x2="15" y2="15" />
                            </svg>
                            {fieldError || error}
                        </div>
                    )}

                    {/* Email (read-only, for reference) */}
                    <div className="auth-form__field">
                        <label>Your Email</label>
                        <div className="auth-form__input-wrapper">
                            <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                                <polyline points="22,6 12,13 2,6" />
                            </svg>
                            <input
                                type="email"
                                value={user.email}
                                readOnly
                                style={{ opacity: 0.6, cursor: 'default' }}
                                tabIndex={-1}
                            />
                        </div>
                    </div>

                    <div className="auth-form__field">
                        <label htmlFor="sp-password">New Password</label>
                        <div className="auth-form__input-wrapper">
                            <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                id="sp-password"
                                placeholder="Create a password (min. 6 chars)"
                                value={password}
                                onChange={(e) => setPasswordValue(e.target.value)}
                                autoComplete="new-password"
                                autoFocus
                            />
                            <button
                                type="button"
                                className="auth-form__toggle-password"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                        <line x1="1" y1="1" x2="23" y2="23" />
                                    </svg>
                                ) : (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                        <circle cx="12" cy="12" r="3" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="auth-form__field">
                        <label htmlFor="sp-confirm-password">Confirm Password</label>
                        <div className="auth-form__input-wrapper">
                            <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                            </svg>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                id="sp-confirm-password"
                                placeholder="Confirm your password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="auth-form__submit"
                        disabled={loading}
                        id="set-password-submit"
                        style={{ marginTop: '0.75rem', background: 'linear-gradient(135deg, #10b981, #059669)' }}
                    >
                        {loading ? <span className="auth-form__spinner" /> : 'Set Password & Continue'}
                    </button>

                    <p className="auth-form__footer" style={{ marginTop: '1.25rem' }}>
                        You can also skip this for now and set it later in your profile settings.{' '}
                        <button
                            type="button"
                            className="auth-form__link-btn"
                            onClick={handleSkip}
                        >
                            Skip for now →
                        </button>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default SetPasswordPage;
