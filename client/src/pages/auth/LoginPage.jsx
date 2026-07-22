import { useNavigate, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import LoginForm from '../../components/auth/LoginForm';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

const LoginPage = () => {
    const { login, loading, error, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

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
            toast.error(err.message || 'Login failed');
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
