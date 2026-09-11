const crypto = require('crypto');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendError } = require('../utils/apiResponse');
const { exchangeCodeForProfile, verifyGoogleIdToken, oauthClient } = require('../utils/googleOAuth');

// In-memory CSRF state store
const oauthStateStore = new Map();
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Periodically clean up expired state tokens
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of oauthStateStore.entries()) {
        if (now > value.expiresAt) {
            oauthStateStore.delete(key);
        }
    }
}, 5 * 60 * 1000);

const sendTokenResponse = (user, statusCode, res, message) => {
    const token = user.getSignedJwtToken();

    const cookieExpire = parseInt(process.env.JWT_COOKIE_EXPIRE, 10) || 7;
    const cookieOptions = {
        expires: new Date(Date.now() + cookieExpire * 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    };

    const userData = user.toObject();
    delete userData.password;

    res.status(statusCode).cookie('token', token, cookieOptions).json({
        success: true,
        message,
        data: { user: userData, token },
    });
};

const findOrCreateGoogleUser = async ({ googleId, email, name, picture, emailVerified }, requestedRole) => {
    if (!emailVerified) {
        throw Object.assign(new Error('Google email is not verified'), { statusCode: 400 });
    }

    if (requestedRole === 'admin') {
        throw Object.assign(new Error('Admin registration via Google is not allowed'), { statusCode: 400 });
    }

    // 1. Look up by googleId
    let user = await User.findOne({ googleId });

    if (user) {
        if (!user.isActive) {
            throw Object.assign(new Error('Account has been deactivated. Contact admin.'), { statusCode: 401 });
        }
        user.lastLogin = new Date();
        if (picture && !user.avatar) user.avatar = picture;
        await user.save({ validateBeforeSave: false });
        return user;
    }

    // 2. Look up by email (linking local account)
    user = await User.findOne({ email });

    if (user) {
        if (!user.isActive) {
            throw Object.assign(new Error('Account has been deactivated. Contact admin.'), { statusCode: 401 });
        }
        user.googleId = googleId;
        user.authProvider = user.authProvider === 'local' ? 'both' : 'google';
        user.isVerified = true;
        if (picture && !user.avatar) user.avatar = picture;
        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });
        return user;
    }

    // 3. Create new user
    const newRole = ['student', 'proctor'].includes(requestedRole) ? requestedRole : 'student';

    user = await User.create({
        name,
        email,
        googleId,
        authProvider: 'google',
        isVerified: true,
        role: newRole,
        avatar: picture || '',
        isActive: true,
        // Proctors require admin approval; students are auto-approved
        isApproved: newRole === 'proctor' ? false : true,
        lastLogin: new Date(),
    });

    return user;
};

/**
 * @desc    Initiate Google OAuth flow
 * @route   GET /api/v1/auth/google
 */
const initiateGoogleAuth = asyncHandler(async (req, res) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_CALLBACK_URL) {
        console.error('[GoogleOAuth] Missing required environment variables');
        return sendError(res, 503, 'Google authentication is not configured on this server.');
    }

    const requestedRole = ['student', 'proctor'].includes(req.query.role) ? req.query.role : 'student';

    // Capture the frontend origin so we redirect back to the right port after OAuth.
    // We use an explicit `returnTo` query param rather than the Referer header because
    // Helmet sets Referrer-Policy: no-referrer, so the Referer header is stripped by browsers.
    // Only allow localhost origins (or configured CLIENT_URL) to prevent open redirect.
    let clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
    const returnTo = req.query.returnTo;
    if (returnTo) {
        try {
            const parsed = new URL(returnTo);
            const allowed = process.env.CLIENT_URL || 'http://localhost:5173';
            // Only accept same-host redirects (any port on localhost in dev)
            const allowedHost = new URL(allowed).hostname;
            if (parsed.hostname === allowedHost || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
                clientOrigin = parsed.origin;
            }
        } catch (e) {
            // Invalid URL — ignore, use default
        }
    }

    const state = crypto.randomBytes(32).toString('hex');
    oauthStateStore.set(state, {
        role: requestedRole,
        clientOrigin,
        expiresAt: Date.now() + STATE_TTL_MS,
    });

    const authUrl = oauthClient.generateAuthUrl({
        access_type: 'online',
        scope: ['openid', 'profile', 'email'],
        state,
        prompt: 'select_account',
        hd: 'bvmengineering.ac.in',
    });

    res.redirect(authUrl);
});

/**
 * @desc    Handle Google OAuth callback
 * @route   GET /api/v1/auth/google/callback
 */
const handleGoogleCallback = asyncHandler(async (req, res) => {
    const { code, state, error: googleError } = req.query;

    // Use stored client origin or fallback to environment variable
    let clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

    if (!state || !oauthStateStore.has(state)) {
        console.warn('[GoogleOAuth] Invalid or missing state parameter — possible CSRF attempt');
        return res.redirect(`${clientUrl}/login?auth_error=invalid_state`);
    }

    const stateData = oauthStateStore.get(state);
    oauthStateStore.delete(state);

    if (stateData && stateData.clientOrigin) {
        clientUrl = stateData.clientOrigin;
    }

    if (googleError) {
        console.warn(`[GoogleOAuth] Consent denied or error from Google: ${googleError}`);
        return res.redirect(`${clientUrl}/login?auth_error=access_denied`);
    }

    if (Date.now() > stateData.expiresAt) {
        console.warn('[GoogleOAuth] State token expired');
        return res.redirect(`${clientUrl}/login?auth_error=session_expired`);
    }

    if (!code) {
        console.warn('[GoogleOAuth] No authorization code in callback');
        return res.redirect(`${clientUrl}/login?auth_error=no_code`);
    }

    let profile;
    try {
        profile = await exchangeCodeForProfile(code);
    } catch (err) {
        console.error('[GoogleOAuth] Token exchange/verification failed:', err.message);
        return res.redirect(`${clientUrl}/login?auth_error=verification_failed`);
    }

    // Domain validation
    const isBvmDomain = /^[a-zA-Z0-9._%+-]+@bvmr?engineering\.ac\.in$/i.test(profile.email);
    const allowAnyDomain = process.env.ALLOW_ANY_GOOGLE_DOMAIN === 'true' || process.env.NODE_ENV === 'development';

    if (!isBvmDomain && !allowAnyDomain) {
        console.warn(`[GoogleOAuth] Non-BVM email rejected: ${profile.email}`);
        return res.redirect(`${clientUrl}/login?auth_error=invalid_domain`);
    }

    let user;
    try {
        user = await findOrCreateGoogleUser(profile, stateData.role);
    } catch (err) {
        const errCode = err.statusCode || 500;
        console.error('[GoogleOAuth] User find/create failed:', err.message);
        return res.redirect(`${clientUrl}/login?auth_error=user_error&code=${errCode}`);
    }

    const token = user.getSignedJwtToken();
    const cookieExpire = parseInt(process.env.JWT_COOKIE_EXPIRE, 10) || 7;
    res.cookie('token', token, {
        expires: new Date(Date.now() + cookieExpire * 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    });

    const redirectUrl = `${clientUrl}/auth/google/success#token=${encodeURIComponent(token)}`;
    res.redirect(redirectUrl);
});

/**
 * @desc    Verify Google ID token directly
 * @route   POST /api/v1/auth/google/verify
 */
const verifyGoogleToken = asyncHandler(async (req, res) => {
    const { credential, role } = req.body;

    if (!credential || typeof credential !== 'string') {
        return sendError(res, 400, 'Google credential token is required.');
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
        return sendError(res, 503, 'Google authentication is not configured.');
    }

    let profile;
    try {
        profile = await verifyGoogleIdToken(credential);
    } catch (err) {
        console.error('[GoogleOAuth] ID token verification failed:', err.message);
        return sendError(res, 401, 'Google authentication failed. Invalid or expired token.');
    }

    const isBvmDomain = /^[a-zA-Z0-9._%+-]+@bvmr?engineering\.ac\.in$/i.test(profile.email);
    const allowAnyDomain = process.env.ALLOW_ANY_GOOGLE_DOMAIN === 'true' || process.env.NODE_ENV === 'development';

    if (!isBvmDomain && !allowAnyDomain) {
        return sendError(res, 403, 'Access restricted to @bvmengineering.ac.in accounts.');
    }

    let user;
    try {
        user = await findOrCreateGoogleUser(profile, role);
    } catch (err) {
        return sendError(res, err.statusCode || 500, err.message || 'Google authentication failed.');
    }

    sendTokenResponse(user, 200, res, 'Google authentication successful');
});

module.exports = {
    initiateGoogleAuth,
    handleGoogleCallback,
    verifyGoogleToken,
};
