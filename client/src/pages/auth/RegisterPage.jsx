import { useEffect } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import RegisterForm from '../../components/auth/RegisterForm';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

const RegisterPage = () => {
    const { register, loading, error, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Check for auth_error in URL parameters
    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const authError = searchParams.get('auth_error');
        if (authError) {
            const errorMessages = {
                access_denied: 'Google registration was cancelled.',
                invalid_state: 'Authentication session expired. Please try again.',
                session_expired: 'Authentication session expired. Please try again.',
                no_code: 'Google did not return an authorization code.',
                verification_failed: 'Google token verification failed.',
                invalid_domain: 'Only @bvmengineering.ac.in accounts are allowed.',
                user_error: 'Failed to create your account with Google.',
            };
            toast.error(errorMessages[authError] || 'Google registration failed.');
            window.history.replaceState(null, '', location.pathname);
        }
    }, [location]);

    // If already authenticated, redirect to dashboard
    if (isAuthenticated && user) {
        return <Navigate to={DASHBOARD_ROUTES[user.role]} replace />;
    }

    const handleRegister = async (data) => {
        try {
            const userData = await register(data);
            toast.success('Account created successfully!');
            navigate(DASHBOARD_ROUTES[userData.role], { replace: true });
        } catch (err) {
            toast.error(err.message || 'Registration failed');
        }
    };

    return (
        <div className="auth-page" id="register-page">
            <div className="auth-page__content">
                <RegisterForm onSubmit={handleRegister} loading={loading} error={error} />
            </div>
        </div>
    );
};

export default RegisterPage;
