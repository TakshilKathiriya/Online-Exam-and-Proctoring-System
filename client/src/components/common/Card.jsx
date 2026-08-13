import React from 'react';

const Card = ({
    children,
    variant = 'default',
    title,
    subtitle,
    footer,
    className = '',
    onClick,
    id,
    ...rest
}) => {
    const isClickable = !!onClick;

    return (
        <div
            id={id}
            onClick={onClick}
            className={`card card--${variant} ${isClickable ? 'card--clickable' : ''} ${className}`}
            {...rest}
        >
            {(title || subtitle) && (
                <div className="card__header">
                    {title && <h3 className="card__title">{title}</h3>}
                    {subtitle && <p className="card__subtitle">{subtitle}</p>}
                </div>
            )}
            <div className="card__body">{children}</div>
            {footer && <div className="card__footer">{footer}</div>}
        </div>
    );
};

export default Card;
