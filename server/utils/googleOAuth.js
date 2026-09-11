const { OAuth2Client } = require('google-auth-library');

/**
 * Singleton OAuth2Client — reused across requests.
 * GOOGLE_CLIENT_ID must be set in server environment variables.
 * The client secret is NEVER passed here; it is only used on the server
 * side during the authorization-code token exchange.
 */
const oauthClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_CALLBACK_URL
);

/**
 * Verify a Google ID token (returned by Google Sign-In button / GSI).
 * Validates: signature, audience (client ID), issuer, expiry, email_verified.
 *
 * @param {string} idToken - Raw Google ID token string
 * @returns {Promise<{googleId: string, email: string, name: string, picture: string, emailVerified: boolean}>}
 * @throws Error if token is invalid
 */
const verifyGoogleIdToken = async (idToken) => {
    const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    // Validate critical claims
    if (!payload) throw new Error('Empty token payload');
    if (!payload.email) throw new Error('Token missing email claim');
    if (!payload.email_verified) throw new Error('Google email not verified');
    if (!payload.sub) throw new Error('Token missing sub claim');

    return {
        googleId: payload.sub,
        email: payload.email.toLowerCase().trim(),
        name: payload.name || payload.given_name || payload.email.split('@')[0],
        picture: payload.picture || '',
        emailVerified: payload.email_verified,
    };
};

/**
 * Exchange an authorization code for tokens (Authorization Code Flow).
 * Used by the redirect-based OAuth callback route.
 *
 * @param {string} code - Authorization code from Google's redirect
 * @returns {Promise<{googleId, email, name, picture, emailVerified}>}
 * @throws Error if exchange or verification fails
 */
const exchangeCodeForProfile = async (code) => {
    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.id_token) {
        throw new Error('No id_token in Google token response');
    }

    return verifyGoogleIdToken(tokens.id_token);
};

module.exports = { oauthClient, verifyGoogleIdToken, exchangeCodeForProfile };
