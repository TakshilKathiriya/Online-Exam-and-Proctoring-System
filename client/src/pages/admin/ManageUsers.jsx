import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { getUsers, approveProctor, rejectProctor, deleteUser } from '../../services/userService';
import './ManageUsers.css';

const ManageUsers = () => {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [actionId, setActionId] = useState(null);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit: 100 };
            if (roleFilter !== 'all') params.role = roleFilter;
            if (search.trim()) params.search = search.trim();

            const res = await getUsers(params);
            setUsers(res.data || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to fetch users');
        } finally {
            setLoading(false);
        }
    }, [roleFilter, search]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleApprove = async (user) => {
        setActionId(user._id);
        try {
            await approveProctor(user._id);
            toast.success(`Approved ${user.name} as a Proctor`);
            setUsers((prev) =>
                prev.map((u) => (u._id === user._id ? { ...u, isApproved: true } : u))
            );
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to approve proctor');
        } finally {
            setActionId(null);
        }
    };

    const handleReject = async (user) => {
        if (!window.confirm(`Revoke approval for proctor ${user.name}?`)) return;
        setActionId(user._id);
        try {
            await rejectProctor(user._id);
            toast.success(`Revoked approval for ${user.name}`);
            setUsers((prev) =>
                prev.map((u) => (u._id === user._id ? { ...u, isApproved: false } : u))
            );
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to revoke approval');
        } finally {
            setActionId(null);
        }
    };

    const handleDelete = async (user) => {
        if (!window.confirm(`Are you sure you want to delete user ${user.name}?`)) return;
        setActionId(user._id);
        try {
            await deleteUser(user._id);
            toast.success(`User ${user.name} deleted`);
            setUsers((prev) => prev.filter((u) => u._id !== user._id));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete user');
        } finally {
            setActionId(null);
        }
    };

    // Stats
    const pendingProctorsCount = users.filter((u) => u.role === 'proctor' && !u.isApproved).length;
    const totalProctorsCount = users.filter((u) => u.role === 'proctor').length;
    const totalStudentsCount = users.filter((u) => u.role === 'student').length;

    return (
        <div className="manage-users-page" id="manage-users-page">
            {/* Header */}
            <div className="manage-users__header">
                <div>
                    <h1>Manage Users & Approvals</h1>
                    <p>Review registered users, approve proctor applications, and manage permissions.</p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/admin/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>

            {/* Banner for pending approvals */}
            {pendingProctorsCount > 0 && (
                <div className="manage-users__pending-banner" id="pending-banner">
                    <div className="manage-users__banner-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                    </div>
                    <div>
                        <strong>{pendingProctorsCount} Proctor Application{pendingProctorsCount > 1 ? 's' : ''} Pending Approval</strong>
                        <span>Review and approve proctors below to grant them dashboard access.</span>
                    </div>
                </div>
            )}

            {/* Stats Row */}
            <div className="manage-users__stats-row">
                <Card className="manage-users__stat-card">
                    <span className="manage-users__stat-num">{users.length}</span>
                    <span className="manage-users__stat-label">Total Users</span>
                </Card>
                <Card className={`manage-users__stat-card ${pendingProctorsCount > 0 ? 'manage-users__stat-card--warning' : ''}`}>
                    <span className="manage-users__stat-num">{pendingProctorsCount}</span>
                    <span className="manage-users__stat-label">Pending Proctors</span>
                </Card>
                <Card className="manage-users__stat-card">
                    <span className="manage-users__stat-num">{totalProctorsCount}</span>
                    <span className="manage-users__stat-label">Total Proctors</span>
                </Card>
                <Card className="manage-users__stat-card">
                    <span className="manage-users__stat-num">{totalStudentsCount}</span>
                    <span className="manage-users__stat-label">Total Students</span>
                </Card>
            </div>

            {/* Main Table Card */}
            <Card>
                {/* Controls */}
                <div className="manage-users__controls">
                    {/* Role Filter Tabs */}
                    <div className="manage-users__tabs">
                        {['all', 'proctor', 'student', 'admin'].map((role) => (
                            <button
                                key={role}
                                className={`manage-users__tab ${roleFilter === role ? 'manage-users__tab--active' : ''}`}
                                onClick={() => setRoleFilter(role)}
                            >
                                {role === 'all' ? 'All Roles' : role.charAt(0).toUpperCase() + role.slice(1)}
                                {role === 'proctor' && pendingProctorsCount > 0 && (
                                    <span className="manage-users__tab-badge">{pendingProctorsCount}</span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Search Bar */}
                    <div className="manage-users__search-wrap">
                        <svg className="manage-users__search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Search by name or email…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Users Table */}
                {loading ? (
                    <div style={{ padding: '3rem 0' }}>
                        <Loader text="Loading users..." />
                    </div>
                ) : users.length === 0 ? (
                    <div className="manage-users__empty">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                        </svg>
                        <p>No users found matching your criteria.</p>
                    </div>
                ) : (
                    <div className="manage-users__table-wrap">
                        <table className="manage-users__table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Role</th>
                                    <th>Auth Provider</th>
                                    <th>Approval Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => {
                                    const isProctorPending = user.role === 'proctor' && !user.isApproved;
                                    const isBusy = actionId === user._id;

                                    return (
                                        <tr key={user._id} className={isProctorPending ? 'manage-users__row--pending' : ''}>
                                            {/* User Info */}
                                            <td>
                                                <div className="manage-users__user-cell">
                                                    {user.avatar ? (
                                                        <img src={user.avatar} alt={user.name} className="manage-users__avatar" />
                                                    ) : (
                                                        <div className="manage-users__avatar manage-users__avatar--initials">
                                                            {user.name?.[0]?.toUpperCase() || 'U'}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <span className="manage-users__name">{user.name}</span>
                                                        <span className="manage-users__email">{user.email}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Role Badge */}
                                            <td>
                                                <span className={`manage-users__role-badge manage-users__role-badge--${user.role}`}>
                                                    {user.role}
                                                </span>
                                            </td>

                                            {/* Auth Provider */}
                                            <td>
                                                <span className="manage-users__provider-tag">
                                                    {user.authProvider === 'google' ? '🌐 Google' : user.authProvider === 'both' ? '🔗 Google + Local' : '🔑 Password'}
                                                </span>
                                            </td>

                                            {/* Approval Status */}
                                            <td>
                                                {user.role === 'proctor' ? (
                                                    user.isApproved ? (
                                                        <span className="manage-users__status-badge manage-users__status-badge--approved">
                                                            ✓ Approved
                                                        </span>
                                                    ) : (
                                                        <span className="manage-users__status-badge manage-users__status-badge--pending">
                                                            ⏳ Pending Admin Review
                                                        </span>
                                                    )
                                                ) : (
                                                    <span className="manage-users__status-badge manage-users__status-badge--active">
                                                        Active
                                                    </span>
                                                )}
                                            </td>

                                            {/* Action Buttons */}
                                            <td>
                                                <div className="manage-users__actions-cell">
                                                    {user.role === 'proctor' && !user.isApproved && (
                                                        <button
                                                            className="manage-users__btn manage-users__btn--approve"
                                                            onClick={() => handleApprove(user)}
                                                            disabled={isBusy}
                                                        >
                                                            {isBusy ? '...' : 'Approve'}
                                                        </button>
                                                    )}

                                                    {user.role === 'proctor' && user.isApproved && (
                                                        <button
                                                            className="manage-users__btn manage-users__btn--revoke"
                                                            onClick={() => handleReject(user)}
                                                            disabled={isBusy}
                                                        >
                                                            {isBusy ? '...' : 'Revoke'}
                                                        </button>
                                                    )}

                                                    {user.role !== 'admin' && (
                                                        <button
                                                            className="manage-users__btn manage-users__btn--danger"
                                                            onClick={() => handleDelete(user)}
                                                            disabled={isBusy}
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
};

export default ManageUsers;
