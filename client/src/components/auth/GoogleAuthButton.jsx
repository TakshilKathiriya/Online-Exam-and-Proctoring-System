import { useState } from 'react';

/**
 * GoogleAuthButton
 *
 * Initiates the server-side Google OAuth Authorization Code Flow.
 * Clicking this button redirects the user to the backend route
 * GET /api/v1/auth/google, which then redirects to Google's consent page.
 *
 * Security notes:
 * - No Google Client Secret is ever in this file or any frontend file.
 * - VITE_GOOGLE_CLIENT_ID is the only Google credential exposed to the browser,
 *   and it is safe to do so (it is a public identifier).
 * - The actual OAuth token exchange happens entirely on the backend.
 * - CSRF state generation and validation happens entirely on the backend.
 * - The role param is an optional intent hint (backend validates it independently).
 *
 * @param {{ role?: string, label?: string }} props
 */
const GoogleAuthButton = ({ role = 'student', label = 'Continue with Google' }) => {
    const [isRedirecting, setIsRedirecting] = useState(false);

    const handleClick = () => {
        if (isRedirecting) return;
        setIsRedirecting(true);

        // Build the backend Google OAuth initiation URL
        // The backend generates a CSRF state token and redirects to Google
        const backendUrl =
            (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1') + '/auth/google';

        const params = new URLSearchParams();
        if (role && role !== 'student') {
            params.set('role', role);
        }
        // Pass our origin so the backend knows which port to redirect back to.
        // Helmet strips the Referer header, so we send it explicitly.
        params.set('returnTo', window.location.origin);

        const url = `${backendUrl}?${params}`;

        // Full-page redirect — not a popup.
        // Popups are blocked by browsers and require more complex error handling.
        window.location.href = url;
    };

    return (
        <button
            type="button"
            className={`auth-form__google-btn${isRedirecting ? ' auth-form__google-btn--loading' : ''}`}
            onClick={handleClick}
            disabled={isRedirecting}
            id="google-auth-btn"
            aria-label="Continue with Google"
        >
            {isRedirecting ? (
                <>
                    <span
                        style={{
                            display: 'inline-block',
                            width: '16px',
                            height: '16px',
                            border: '2px solid rgba(255,255,255,0.3)',
                            borderTop: '2px solid #fff',
                            borderRadius: '50%',
                            animation: 'btn-spin 0.7s linear infinite',
                            flexShrink: 0,
                        }}
                    />
                    <style>{`@keyframes btn-spin { to { transform: rotate(360deg); } }`}</style>
                    <span>Redirecting…</span>
                </>
            ) : (
                <>
                    {/* Official Google "G" logo mark (SVG) */}
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        focusable="false"
                    >
                        <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                        />
                        <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.27v3.15C3.25 21.3 7.31 24 12 24z"
                        />
                        <path
                            fill="#FBBC05"
                            d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.27C.46 8.2 0 10.04 0 12s.46 3.8 1.27 5.42l4.01-3.15z"
                        />
                        <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.27 6.58l4.01 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                        />
                    </svg>
                    <span>{label}</span>
                </>
            )}
        </button>
    );
};

export default GoogleAuthButton;
