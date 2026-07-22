import useAuth from '../../hooks/useAuth';
import '../Dashboard.css';

const ProctorDashboard = () => {
    const { user, logout } = useAuth();

    return (
        <div className="dashboard" id="proctor-dashboard">
            <div className="dashboard__header">
                <div>
                    <h1>Proctor Dashboard</h1>
                    <p className="dashboard__subtitle">
                        Welcome back, <strong>{user?.name}</strong>
                    </p>
                </div>
                <button className="dashboard__logout" onClick={logout} id="proctor-logout-btn">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Logout
                </button>
            </div>
            <div className="dashboard__content">
                <div className="dashboard__card dashboard__card--accent">
                    <div className="dashboard__card-icon">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                    </div>
                    <h3>Live Monitoring</h3>
                    <p>Monitor student exams in real-time and review violation logs. Live dashboard coming in Task 7.</p>
                </div>
                <div className="dashboard__card">
                    <h4>Quick Info</h4>
                    <div className="dashboard__info">
                        <span>Role</span>
                        <span className="dashboard__badge dashboard__badge--proctor">Proctor</span>
                    </div>
                    <div className="dashboard__info">
                        <span>Email</span>
                        <span>{user?.email}</span>
                    </div>
                    <div className="dashboard__info">
                        <span>Member since</span>
                        <span>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProctorDashboard;
