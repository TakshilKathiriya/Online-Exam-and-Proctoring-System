import useAuth from '../../hooks/useAuth';
import '../Dashboard.css';

const StudentDashboard = () => {
    const { user, logout } = useAuth();

    return (
        <div className="dashboard" id="student-dashboard">
            <div className="dashboard__header">
                <div>
                    <h1>Student Dashboard</h1>
                    <p className="dashboard__subtitle">
                        Welcome back, <strong>{user?.name}</strong>
                    </p>
                </div>
                <button className="dashboard__logout" onClick={logout} id="student-logout-btn">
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
                            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                        </svg>
                    </div>
                    <h3>My Exams</h3>
                    <p>View available exams, take tests, and review your results. Exam features coming in Task 5.</p>
                </div>
                <div className="dashboard__card">
                    <h4>Quick Info</h4>
                    <div className="dashboard__info">
                        <span>Role</span>
                        <span className="dashboard__badge dashboard__badge--student">Student</span>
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

export default StudentDashboard;
