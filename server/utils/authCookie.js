/**
 * Shared authentication cookie and JWT response helpers.
 * Uses SameSite=None + Secure in production so cross-origin frontend/backend
 * deployments (e.g. Vercel + Render) handle auth cookies consistently.
 */

const getAuthCookieOptions = ({ includeExpiry = true } = {}) => {
    const isProduction = process.env.NODE_ENV === 'production';
    const options = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
    };

    if (includeExpiry) {
        const cookieExpireDays = parseInt(process.env.JWT_COOKIE_EXPIRE, 10) || 7;
        options.expires = new Date(Date.now() + cookieExpireDays * 24 * 60 * 60 * 1000);
    }

    return options;
};

const sendTokenResponse = (user, statusCode, res, message) => {
    const token = user.getSignedJwtToken();
    const options = getAuthCookieOptions();

    const userData = user.toObject();
    delete userData.password;
    delete userData.otp;
    delete userData.otpExpiry;

    res.status(statusCode).cookie('token', token, options).json({
        success: true,
        message,
        data: { user: userData, token },
    });
};

const clearAuthCookie = (res) => {
    const options = {
        ...getAuthCookieOptions({ includeExpiry: false }),
        expires: new Date(Date.now() + 5 * 1000),
    };
    res.cookie('token', 'none', options);
};

module.exports = {
    getAuthCookieOptions,
    sendTokenResponse,
    clearAuthCookie,
};

