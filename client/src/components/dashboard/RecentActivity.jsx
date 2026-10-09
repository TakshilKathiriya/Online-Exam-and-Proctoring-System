import React from 'react';

/**
 * RecentActivity — real-time event feed component.
 *
 * Props:
 *  - items (array): [{ id, title, subtitle, timestamp, type: 'violation'|'exam'|'submission'|'user' }]
 *  - loading (bool): shows skeleton state
 *  - emptyText (string): message when no items
 */

const typeColors = {
    violation: 'var(--danger)',
    exam: 'var(--primary-light)',
    submission: 'var(--success)',
    user: 'var(--info)',
};

const typeDots = {
    violation: '#ef4444',
    exam: '#7c6af7',
    submission: '#22c55e',
    user: '#3b82f6',
};

const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const now = new Date();
    const past = new Date(dateStr);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const RecentActivity = ({ items = [], loading = false, emptyText = 'No recent activity.' }) => {
    if (loading) {
        return (
            <div className="ra-list" aria-label="Loading activity feed">
                {[1, 2, 3].map(i => (
                    <div key={i} className="ra-item ra-item--skeleton">
                        <div className="ra-skeleton__dot" />
                        <div className="ra-skeleton__content">
                            <div className="ra-skeleton__title" />
                            <div className="ra-skeleton__sub" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (!items || items.length === 0) {
        return (
            <p className="ra-empty">{emptyText}</p>
        );
    }

    return (
        <div className="ra-list">
            {items.map((item, idx) => {
                const isLast = idx === items.length - 1;
                return (
                    <div
                        key={item.id || idx}
                        className={`ra-item${isLast ? ' ra-item--last' : ''}`}
                    >
                        <span
                            className="ra-item__dot"
                            style={{ background: typeDots[item.type] || '#94a3b8' }}
                        />
                        <div className="ra-item__body">
                            <p className="ra-item__title">{item.title}</p>
                            {item.subtitle && (
                                <p className="ra-item__sub">{item.subtitle}</p>
                            )}
                        </div>
                        <span className="ra-item__time">
                            {formatTimeAgo(item.timestamp)}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

export default RecentActivity;
