import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import './ProctorPendingPage.css';

const ProctorPendingPage = () => {
    const { user, logout, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [checking, setChecking] = useState(false);

    // Redirect if somehow approved (e.g. admin approved while page is open)
    useEffect(() => {
        if (user?.isApproved) {
            navigate('/proctor/dashboard', { replace: true });
        }
    }, [user, navigate]);

    const handleCheckStatus = async () => {
        setChecking(true);
        try {
            await refreshUser();
            // useEffect above will handle redirect if approved
        } catch (e) {
            // ignore
        } finally {
            setChecking(false);
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login', { replace: true });
    };

    return (
        <div className="proctor-pending" id="proctor-pending-page">
            {/* Animated background */}
            <div className="proctor-pending__bg" aria-hidden="true">
                <div className="proctor-pending__orb proctor-pending__orb--1" />
                <div className="proctor-pending__orb proctor-pending__orb--2" />
                <div className="proctor-pending__orb proctor-pending__orb--3" />
            </div>

            <div className="proctor-pending__card">
                {/* Animated icon */}
                <div className="proctor-pending__icon-wrap" aria-hidden="true">
                    <svg
                        className="proctor-pending__icon"
                        viewBox="0 0 64 64"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                    >
                        <circle cx="32" cy="32" r="30" stroke="url(#pending-gradient)" strokeWidth="2.5" strokeDasharray="8 4" />
                        <path
                            d="M32 18v14l8 8"
                            stroke="url(#pending-gradient)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <defs>
                            <linearGradient id="pending-gradient" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                                <stop stopColor="#6366f1" />
                                <stop offset="1" stopColor="#a78bfa" />
                            </linearGradient>
                        </defs>
                    </svg>
                    <div className="proctor-pending__pulse" />
                </div>

                <h1 className="proctor-pending__title">Pending Admin Approval</h1>

                <p className="proctor-pending__subtitle">
                    Your proctor account has been created successfully. A system administrator
                    must review and approve your account before you can access the proctoring dashboard.
                </p>

                {/* User info chip */}
                <div className="proctor-pending__user-chip">
                    {user?.avatar ? (
                        <img src={user.avatar} alt={user.name} className="proctor-pending__avatar" />
                    ) : (
                        <div className="proctor-pending__avatar proctor-pending__avatar--initials">
                            {user?.name?.[0]?.toUpperCase() || 'P'}
                        </div>
                    )}
                    <div>
                        <span className="proctor-pending__user-name">{user?.name}</span>
                        <span className="proctor-pending__user-email">{user?.email}</span>
                    </div>
                    <span className="proctor-pending__badge">Proctor</span>
                </div>

                {/* Steps */}
                <div className="proctor-pending__steps">
                    <div className="proctor-pending__step proctor-pending__step--done">
                        <div className="proctor-pending__step-icon">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <div>
                            <span className="proctor-pending__step-title">Account Created</span>
                            <span className="proctor-pending__step-desc">Your account is registered in the system</span>
                        </div>
                    </div>

                    <div className="proctor-pending__step proctor-pending__step--active">
                        <div className="proctor-pending__step-icon">
                            <div className="proctor-pending__step-spinner" />
                        </div>
                        <div>
                            <span className="proctor-pending__step-title">Under Review</span>
                            <span className="proctor-pending__step-desc">Admin is reviewing your proctor application</span>
                        </div>
                    </div>

                    <div className="proctor-pending__step proctor-pending__step--pending">
                        <div className="proctor-pending__step-icon">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                        </div>
                        <div>
                            <span className="proctor-pending__step-title">Dashboard Access Granted</span>
                            <span className="proctor-pending__step-desc">You'll be notified once approved</span>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="proctor-pending__actions">
                    <button
                        className="proctor-pending__btn proctor-pending__btn--primary"
                        onClick={handleCheckStatus}
                        disabled={checking}
                        id="check-status-btn"
                    >
                        {checking ? (
                            <>
                                <span className="proctor-pending__btn-spinner" />
                                Checking…
                            </>
                        ) : (
                            <>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <polyline points="1 4 1 10 7 10" />
                                    <path d="M3.51 15a9 9 0 1 0 .49-3.51" />
                                </svg>
                                Check Approval Status
                            </>
                        )}
                    </button>

                    <button
                        className="proctor-pending__btn proctor-pending__btn--ghost"
                        onClick={handleLogout}
                        id="logout-btn"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        Sign Out
                    </button>
                </div>

                <p className="proctor-pending__note">
                    Contact your administrator at{' '}
                    <a href="mailto:admin@bvmengineering.ac.in">admin@bvmengineering.ac.in</a>
                    {' '}if you need expedited access.
                </p>
            </div>
        </div>
    );
};

export default ProctorPendingPage;
