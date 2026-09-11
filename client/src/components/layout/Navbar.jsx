import React, { useState } from 'react';
import useAuth from '../../hooks/useAuth';

const Navbar = ({ onToggleSidebar }) => {
    const { user, logout } = useAuth();
    const [dropdownOpen, setDropdownOpen] = useState(false);

    const toggleDropdown = () => setDropdownOpen(!dropdownOpen);

    const getInitials = (name) => {
        if (!name) return 'U';
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    return (
        <nav className="navbar" id="app-navbar">
            <div className="navbar__left">
                <button
                    className="navbar__sidebar-toggle"
                    onClick={onToggleSidebar}
                    aria-label="Toggle Sidebar"
                    id="navbar-toggle-btn"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="3" y1="12" x2="21" y2="12" />
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <line x1="3" y1="18" x2="21" y2="18" />
                    </svg>
                </button>
                <div className="navbar__brand">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="navbar__brand-icon">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    <span className="navbar__brand-text">ProctorShield</span>
                </div>
            </div>

            <div className="navbar__right">
                <div className="navbar__user-menu">
                    <button
                        className="navbar__profile-trigger"
                        onClick={toggleDropdown}
                        aria-expanded={dropdownOpen}
                        id="navbar-profile-btn"
                    >
                        <div className="navbar__avatar">
                            {user?.avatar ? (
                                <img src={user.avatar} alt={user.name} />
                            ) : (
                                <span>{getInitials(user?.name)}</span>
                            )}
                        </div>
                        <div className="navbar__user-info-desktop">
                            <span className="navbar__user-name">{user?.name}</span>
                            <span className="navbar__user-role">{user?.role}</span>
                        </div>
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className={`navbar__caret ${dropdownOpen ? 'navbar__caret--open' : ''}`}
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </button>

                    {dropdownOpen && (
                        <>
                            <div className="navbar__dropdown-overlay" onClick={() => setDropdownOpen(false)} />
                            <div className="navbar__dropdown-menu" id="navbar-dropdown">
                                <div className="navbar__dropdown-header">
                                    <p className="navbar__dropdown-name">{user?.name}</p>
                                    <p className="navbar__dropdown-email">{user?.email}</p>
                                </div>
                                <div className="navbar__dropdown-divider" />
                                <button
                                    className="navbar__dropdown-item navbar__dropdown-item--logout"
                                    onClick={logout}
                                    id="navbar-logout-btn"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                        <polyline points="16 17 21 12 16 7" />
                                        <line x1="21" y1="12" x2="9" y2="12" />
                                    </svg>
                                    <span>Logout</span>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
