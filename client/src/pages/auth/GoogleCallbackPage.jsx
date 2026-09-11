import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { DASHBOARD_ROUTES } from '../../utils/constants';
import toast from 'react-hot-toast';

/**
 * GoogleCallbackPage
 *
 * This page is the frontend destination after a successful Google OAuth redirect.
 * The server redirects to: /auth/google/success#token=<JWT>
 *
 * The token is passed as a URL fragment (#) so it is:
 *   - Not sent to any server in HTTP headers
 *   - Not logged in server access logs
 *
 * This page reads the fragment, stores the token in localStorage (matching
 * the existing auth architecture), then calls /api/v1/auth/me to load the
 * full user profile and populates AuthContext.
 *
 * On failure (bad token / network error / missing token), the user is
 * redirected to /login with an appropriate toast message.
 */
const GoogleCallbackPage = () => {
    const navigate = useNavigate();
    const { loadUser } = useAuth();
    const processed = useRef(false); // prevent double execution in React StrictMode

    useEffect(() => {
        if (processed.current) return;
        processed.current = true;

        const handleCallback = async () => {
            try {
                // Check for error params first (set by backend on failure)
                const searchParams = new URLSearchParams(window.location.search);
                const authError = searchParams.get('auth_error');

                if (authError) {
                    const errorMessages = {
                        access_denied: 'Google sign-in was cancelled.',
                        invalid_state: 'Authentication session expired. Please try again.',
                        session_expired: 'Authentication session expired. Please try again.',
                        no_code: 'Google did not return an authorization code.',
                        verification_failed: 'Google token verification failed.',
                        invalid_domain: 'Only @bvmengineering.ac.in accounts are allowed.',
                        user_error: 'Failed to create or link your account.',
                    };
                    const msg = errorMessages[authError] || 'Google authentication failed.';
                    toast.error(msg);
                    navigate('/login', { replace: true });
                    return;
                }

                // Extract token from URL fragment (#token=...)
                const fragment = window.location.hash;
                if (!fragment || !fragment.startsWith('#token=')) {
                    toast.error('Authentication failed: no token received.');
                    navigate('/login', { replace: true });
                    return;
                }

                const token = decodeURIComponent(fragment.slice('#token='.length));
                if (!token || token.split('.').length !== 3) {
                    toast.error('Authentication failed: invalid token format.');
                    navigate('/login', { replace: true });
                    return;
                }

                // Store token (matches existing architecture in AuthContext)
                localStorage.setItem('token', token);

                // Load user profile into AuthContext (calls /api/v1/auth/me)
                await loadUser();

                // Read the now-loaded user from localStorage-backed AuthContext
                // We re-read from the API response cached in context
                // Determine dashboard based on user role
                // loadUser sets the user in context; we need to read it from the store
                // So we do a small trick: re-read the user via the auth service
                const { default: authService } = await import('../../services/authService');
                const res = await authService.getMe();
                const userData = res.data.data;

                // Clear the fragment from the URL for security (prevents token in browser history)
                window.history.replaceState(null, '', window.location.pathname + window.location.search);

                // Only redirect brand-new Google users (no password set, first-ever login)
                // A returning user who skipped set-password still has authProvider='google'
                // but we don't want to loop them back every time.
                const isNewGoogleUser =
                    userData.authProvider === 'google' &&
                    userData.lastLogin &&
                    Date.now() - new Date(userData.lastLogin).getTime() < 30_000;

                if (isNewGoogleUser) {
                    toast.success(`Welcome, ${userData.name}! Please set a password to complete your setup.`);
                    navigate('/set-password', { replace: true });
                } else {
                    toast.success('Signed in with Google!');
                    navigate(DASHBOARD_ROUTES[userData.role] || '/student/dashboard', { replace: true });
                }

            } catch (err) {
                console.error('[GoogleCallback] Error:', err.message);
                localStorage.removeItem('token');
                toast.error('Google sign-in failed. Please try again.');
                navigate('/login', { replace: true });
            }
        };

        handleCallback();
    }, [navigate, loadUser]);

    return (
        <div className="auth-page" id="google-callback-page">
            <div className="auth-page__content">
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '1.25rem',
                        padding: '2rem',
                    }}
                >
                    {/* Spinner */}
                    <div
                        style={{
                            width: '48px',
                            height: '48px',
                            border: '3px solid rgba(99, 102, 241, 0.2)',
                            borderTop: '3px solid #6366f1',
                            borderRadius: '50%',
                            animation: 'spin 0.8s linear infinite',
                        }}
                    />
                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.95rem', margin: 0 }}>
                        Completing Google sign-in…
                    </p>
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
            </div>
        </div>
    );
};

export default GoogleCallbackPage;
