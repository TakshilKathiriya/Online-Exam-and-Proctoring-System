import { useNavigate, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import RegisterForm from '../../components/auth/RegisterForm';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

const RegisterPage = () => {
    const { sendOTP, loading, error, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

    // If already authenticated, redirect to dashboard
    if (isAuthenticated && user) {
        return <Navigate to={DASHBOARD_ROUTES[user.role]} replace />;
    }

    const handleRegister = async (data) => {
        try {
            await sendOTP(data);
            toast.success('OTP sent! Check your email inbox.');
            navigate('/verify-email', {
                state: { email: data.email, name: data.name },
                replace: false,
            });
        } catch (err) {
            toast.error(err.message || 'Failed to send OTP');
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
