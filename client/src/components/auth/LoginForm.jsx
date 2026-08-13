import { useState } from 'react';
import { Link } from 'react-router-dom';
import { validateLoginForm } from '../../utils/validators';
import GoogleAuthButton from './GoogleAuthButton';
import './AuthForms.css';

const LoginForm = ({ onSubmit, loading, error }) => {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [showPassword, setShowPassword] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        // Clear field error on change
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const errors = validateLoginForm(formData);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        onSubmit(formData);
    };

    return (
        <form className="auth-form" onSubmit={handleSubmit} id="login-form">
            <div className="auth-form__header">
                <div className="auth-form__icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                </div>
                <h2>Welcome back</h2>
                <p>Sign in to your account to continue</p>
            </div>

            {error && (
                <div className="auth-form__error" id="login-error">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                    {error}
                </div>
            )}

            <div className="auth-form__field">
                <label htmlFor="login-email">Email</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <polyline points="22,6 12,13 2,6" />
                    </svg>
                    <input
                        type="email"
                        id="login-email"
                        name="email"
                        placeholder="Enter your email"
                        value={formData.email}
                        onChange={handleChange}
                        autoComplete="email"
                    />
                </div>
                {fieldErrors.email && <span className="auth-form__field-error">{fieldErrors.email}</span>}
            </div>

            <div className="auth-form__field">
                <label htmlFor="login-password">Password</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <input
                        type={showPassword ? 'text' : 'password'}
                        id="login-password"
                        name="password"
                        placeholder="Enter your password"
                        value={formData.password}
                        onChange={handleChange}
                        autoComplete="current-password"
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
                {fieldErrors.password && <span className="auth-form__field-error">{fieldErrors.password}</span>}
            </div>

            <button
                type="submit"
                className="auth-form__submit"
                disabled={loading}
                id="login-submit"
            >
                {loading ? (
                    <span className="auth-form__spinner" />
                ) : (
                    'Sign In'
                )}
            </button>

            <div className="auth-form__divider">
                <span>OR</span>
            </div>

            <GoogleAuthButton role="student" label="Continue with Google" />

            <p className="auth-form__footer">
                Don&apos;t have an account?{' '}
                <Link to="/register">Create one</Link>
            </p>
        </form>
    );
};

export default LoginForm;
