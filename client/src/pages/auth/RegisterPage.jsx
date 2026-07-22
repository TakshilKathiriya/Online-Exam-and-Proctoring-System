import { useNavigate, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import RegisterForm from '../../components/auth/RegisterForm';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

const RegisterPage = () => {
    const { register, loading, error, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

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
