import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const { user, loading, isAuthenticated } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="auth-loading">
                <div className="auth-loading__spinner" />
                <p>Loading...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    // Proctor-specific: if not yet approved by admin, show pending page
    // Allow access to the pending page itself to avoid redirect loop
    if (
        user.role === ROLES.PROCTOR &&
        !user.isApproved &&
        location.pathname !== '/proctor/pending'
    ) {
        return <Navigate to="/proctor/pending" replace />;
    }

    return children;
};

export default ProtectedRoute;
