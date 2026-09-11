import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';
import '../../components/auth/AuthForms.css';

const RESEND_COOLDOWN = 60; // seconds

const VerifyEmailPage = () => {
    const { verifyOTP, resendOTP, loading, error, setError, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const email = location.state?.email || '';
    const name = location.state?.name || '';

    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
    const [canResend, setCanResend] = useState(false);
    const inputRefs = useRef([]);

    // If no email in state, redirect back to register
    if (!email) {
        return <Navigate to="/register" replace />;
    }

    // If already authenticated, redirect to dashboard
    if (isAuthenticated && user) {
        return <Navigate to={DASHBOARD_ROUTES[user.role]} replace />;
    }

    // Countdown timer for resend button
    useEffect(() => {
        if (resendTimer <= 0) {
            setCanResend(true);
            return;
        }
        const timer = setTimeout(() => setResendTimer((t) => t - 1), 1000);
        return () => clearTimeout(timer);
    }, [resendTimer]);

    const handleOtpChange = (index, value) => {
        if (!/^\d*$/.test(value)) return; // digits only
        const newOtp = [...otp];
        newOtp[index] = value.slice(-1); // only last char
        setOtp(newOtp);
        if (error) setError(null);

        // Auto-focus next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        const newOtp = [...otp];
        for (let i = 0; i < pasted.length; i++) {
            newOtp[i] = pasted[i];
        }
        setOtp(newOtp);
        // Focus last filled or next empty
        const nextIndex = Math.min(pasted.length, 5);
        inputRefs.current[nextIndex]?.focus();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const otpCode = otp.join('');
        if (otpCode.length < 6) {
            toast.error('Please enter the full 6-digit OTP');
            return;
        }

        try {
            await verifyOTP({ email, otp: otpCode });
            toast.success('Email verified! Please set your password.');
            navigate('/set-password', { replace: true });
        } catch (err) {
            toast.error(err.message || 'OTP verification failed');
            setOtp(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
        }
    };

    const handleResend = async () => {
        if (!canResend) return;
        try {
            await resendOTP(email);
            toast.success('New OTP sent to your email!');
            setResendTimer(RESEND_COOLDOWN);
            setCanResend(false);
            setOtp(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
        } catch (err) {
            toast.error(err.message || 'Failed to resend OTP');
        }
    };

    return (
        <div className="auth-page" id="verify-email-page">
            <div className="auth-page__content">
                <form className="auth-form" onSubmit={handleSubmit} id="verify-otp-form">
                    <div className="auth-form__header">
                        <div className="auth-form__icon">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                                <polyline points="22,6 12,13 2,6" />
                            </svg>
                        </div>
                        <h2>Verify your email</h2>
                        <p>
                            Enter the 6-digit code sent to<br />
                            <strong style={{ color: 'var(--primary-light, #818cf8)' }}>{email}</strong>
                        </p>
                    </div>


                    {error && (
                        <div className="auth-form__error" id="verify-error">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="15" y1="9" x2="9" y2="15" />
                                <line x1="9" y1="9" x2="15" y2="15" />
                            </svg>
                            {error}
                        </div>
                    )}

                    {/* OTP digit boxes */}
                    <div className="otp-inputs" onPaste={handlePaste}>
                        {otp.map((digit, index) => (
                            <input
                                key={index}
                                ref={(el) => (inputRefs.current[index] = el)}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                className={`otp-input${digit ? ' otp-input--filled' : ''}`}
                                id={`otp-digit-${index}`}
                                value={digit}
                                onChange={(e) => handleOtpChange(index, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(index, e)}
                                autoFocus={index === 0}
                                autoComplete="one-time-code"
                            />
                        ))}
                    </div>

                    <button
                        type="submit"
                        className="auth-form__submit"
                        disabled={loading || otp.join('').length < 6}
                        id="verify-submit"
                    >
                        {loading ? <span className="auth-form__spinner" /> : 'Verify & Create Account'}
                    </button>

                    <p className="auth-form__footer" style={{ marginTop: '1.25rem' }}>
                        Didn&apos;t receive the code?{' '}
                        {canResend ? (
                            <button
                                type="button"
                                className="auth-form__link-btn"
                                onClick={handleResend}
                                id="resend-otp-btn"
                            >
                                Resend OTP
                            </button>
                        ) : (
                            <span style={{ color: 'var(--text-muted)' }}>
                                Resend in {resendTimer}s
                            </span>
                        )}
                    </p>

                    <p className="auth-form__footer" style={{ marginTop: '0.5rem' }}>
                        <button
                            type="button"
                            className="auth-form__link-btn"
                            onClick={() => navigate('/register')}
                        >
                            ← Back to Register
                        </button>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default VerifyEmailPage;
