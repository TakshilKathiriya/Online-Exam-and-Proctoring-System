import React from 'react';

const Loader = ({ size = 'md', fullPage = false, text = 'Loading...', className = '' }) => {
    if (fullPage) {
        return (
            <div className={`loader-overlay ${className}`} id="loader-fullpage">
                <div className="loader-container">
                    <div className={`loader-spinner loader-spinner--${size}`} />
                    {text && <p className="loader-text">{text}</p>}
                </div>
            </div>
        );
    }

    return (
        <div className={`loader-inline ${className}`}>
            <div className={`loader-spinner loader-spinner--${size}`} />
            {text && <span className="loader-text-inline">{text}</span>}
        </div>
    );
};

export default Loader;
