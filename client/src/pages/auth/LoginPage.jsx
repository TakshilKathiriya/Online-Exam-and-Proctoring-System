import { useEffect } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import LoginForm from '../../components/auth/LoginForm';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

const LoginPage = () => {
    const { login, loading, error, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Check for auth_error in URL parameters (e.g. from Google OAuth callback)
    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const authError = searchParams.get('auth_error');
        if (authError) {
            const errorMessages = {
                access_denied: 'Google sign-in was cancelled.',
                invalid_state: 'Authentication session expired. Please try again.',
                session_expired: 'Authentication session expired. Please try again.',
                no_code: 'Google did not return an authorization code.',
                verification_failed: 'Google token verification failed.',
                invalid_domain: 'Only @bvmengineering.ac.in accounts are allowed.',
                user_error: 'Failed to create or link your account.',
            };
            toast.error(errorMessages[authError] || 'Google authentication failed.');
            // Clean up the URL search params without page reload
            window.history.replaceState(null, '', location.pathname);
        }
    }, [location]);

    // If already authenticated, redirect to dashboard
    if (isAuthenticated && user) {
        return <Navigate to={DASHBOARD_ROUTES[user.role]} replace />;
    }

    const handleLogin = async (credentials) => {
        try {
            const userData = await login(credentials);
            toast.success('Login successful!');
            navigate(DASHBOARD_ROUTES[userData.role], { replace: true });
        } catch (err) {
            if (err.needsPassword) {
                toast.error(
                    'This account was registered with Google. Please sign in with Google first, then set a password from your profile.',
                    { duration: 6000 }
                );
            } else {
                toast.error(err.message || 'Login failed');
            }
        }
    };

    return (
        <div className="auth-page" id="login-page">
            <div className="auth-page__content">
                <LoginForm onSubmit={handleLogin} loading={loading} error={error} />
            </div>
        </div>
    );
};

export default LoginPage;
