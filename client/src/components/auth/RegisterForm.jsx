import { useState } from 'react';
import { Link } from 'react-router-dom';
import { validateRegisterForm } from '../../utils/validators';
import { ROLES, ROLE_LABELS } from '../../utils/constants';
import GoogleAuthButton from './GoogleAuthButton';
import './AuthForms.css';

const RegisterForm = ({ onSubmit, loading, error }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: ROLES.STUDENT,
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [showPassword, setShowPassword] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const errors = validateRegisterForm(formData);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        const { confirmPassword, ...submitData } = formData;
        onSubmit(submitData);
    };

    return (
        <form className="auth-form" onSubmit={handleSubmit} id="register-form">
            <div className="auth-form__header">
                <div className="auth-form__icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="8.5" cy="7" r="4" />
                        <line x1="20" y1="8" x2="20" y2="14" />
                        <line x1="23" y1="11" x2="17" y2="11" />
                    </svg>
                </div>
                <h2>Create account</h2>
                <p>Get started with your exam portal account</p>
            </div>

            {error && (
                <div className="auth-form__error" id="register-error">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                    {error}
                </div>
            )}

            <div className="auth-form__field">
                <label htmlFor="register-name">Full Name</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                    </svg>
                    <input
                        type="text"
                        id="register-name"
                        name="name"
                        placeholder="Enter your full name"
                        value={formData.name}
                        onChange={handleChange}
                        autoComplete="name"
                    />
                </div>
                {fieldErrors.name && <span className="auth-form__field-error">{fieldErrors.name}</span>}
            </div>

            <div className="auth-form__field">
                <label htmlFor="register-email">Email</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <polyline points="22,6 12,13 2,6" />
                    </svg>
                    <input
                        type="email"
                        id="register-email"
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
                <label htmlFor="register-role">Role</label>
                <div className="auth-form__input-wrapper auth-form__input-wrapper--select">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <select
                        id="register-role"
                        name="role"
                        value={formData.role}
                        onChange={handleChange}
                    >
                        {Object.values(ROLES)
                            .filter((role) => role !== ROLES.ADMIN)
                            .map((role) => (
                                <option key={role} value={role}>
                                    {ROLE_LABELS[role]}
                                </option>
                            ))}
                    </select>
                </div>
            </div>

            <div className="auth-form__field">
                <label htmlFor="register-password">Password</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <input
                        type={showPassword ? 'text' : 'password'}
                        id="register-password"
                        name="password"
                        placeholder="Create a password"
                        value={formData.password}
                        onChange={handleChange}
                        autoComplete="new-password"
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

            <div className="auth-form__field">
                <label htmlFor="register-confirm-password">Confirm Password</label>
                <div className="auth-form__input-wrapper">
                    <svg className="auth-form__input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    <input
                        type={showPassword ? 'text' : 'password'}
                        id="register-confirm-password"
                        name="confirmPassword"
                        placeholder="Confirm your password"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        autoComplete="new-password"
                    />
                </div>
                {fieldErrors.confirmPassword && <span className="auth-form__field-error">{fieldErrors.confirmPassword}</span>}
            </div>

            <button
                type="submit"
                className="auth-form__submit"
                disabled={loading}
                id="register-submit"
            >
                {loading ? (
                    <span className="auth-form__spinner" />
                ) : (
                    'Create Account'
                )}
            </button>

            <div className="auth-form__divider">
                <span>OR</span>
            </div>

            <GoogleAuthButton role={formData.role} label="Sign up with Google" />

            <p className="auth-form__footer">
                Already have an account?{' '}
                <Link to="/login">Sign in</Link>
            </p>
        </form>
    );
};

export default RegisterForm;
