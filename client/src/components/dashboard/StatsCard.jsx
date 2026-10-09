import React from 'react';

/**
 * StatsCard — reusable metric card with optional trend indicator and value badge.
 *
 * Props:
 *  - title (string): card label
 *  - value (string|number): primary metric displayed large
 *  - subtitle (string): secondary line of context
 *  - trend (object): { direction: 'up'|'down'|'neutral', label: string }
 *  - accent (string): CSS color variable or hex for the value
 *  - icon (ReactNode): optional inline SVG icon
 *  - loading (bool): shows skeleton state
 */
const StatsCard = ({
    title,
    value,
    subtitle,
    trend,
    accent = 'var(--primary-light)',
    icon,
    loading = false,
}) => {
    const trendColor =
        !trend ? undefined
        : trend.direction === 'up' ? 'var(--success)'
        : trend.direction === 'down' ? 'var(--danger)'
        : 'var(--text-muted)';

    const trendArrow =
        !trend ? null
        : trend.direction === 'up' ? '▲'
        : trend.direction === 'down' ? '▼'
        : '─';

    return (
        <div className="sc-card" id={`stats-card-${title?.toLowerCase().replace(/\s+/g, '-')}`}>
            <div className="sc-card__header">
                <span className="sc-card__title">{title}</span>
                {icon && <span className="sc-card__icon">{icon}</span>}
            </div>

            {loading ? (
                <div className="sc-skeleton" aria-label="Loading metric">
                    <div className="sc-skeleton__value" />
                    <div className="sc-skeleton__sub" />
                </div>
            ) : (
                <>
                    <div className="sc-card__value" style={{ color: accent }}>
                        {value ?? '—'}
                    </div>
                    {subtitle && (
                        <p className="sc-card__subtitle">{subtitle}</p>
                    )}
                    {trend && (
                        <span className="sc-card__trend" style={{ color: trendColor }}>
                            {trendArrow} {trend.label}
                        </span>
                    )}
                </>
            )}
        </div>
    );
};

export default StatsCard;
