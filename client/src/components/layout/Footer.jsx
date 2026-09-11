import React from 'react';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="footer" id="app-footer">
            <div className="footer__content">
                <p className="footer__text">
                    &copy; {currentYear} ProctorShield. All rights reserved.
                </p>
                <div className="footer__links">
                    <span className="footer__version">v1.0.0</span>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
