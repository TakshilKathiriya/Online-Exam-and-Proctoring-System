const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * Helper: Send token response with cookie
 */
const sendTokenResponse = (user, statusCode, res, message) => {
    const token = user.getSignedJwtToken();

    const cookieExpire = parseInt(process.env.JWT_COOKIE_EXPIRE, 10) || 7;
    const options = {
        expires: new Date(Date.now() + cookieExpire * 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    };

    // Remove password from output
    const userData = user.toObject();
    delete userData.password;

    res.status(statusCode).cookie('token', token, options).json({
        success: true,
        message,
        data: { user: userData, token },
    });
};

/**
 * @desc    Register a new user
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
    const { name, email, password, role } = req.body;

    // Disallow admin registration
    if (role === 'admin') {
        return sendError(res, 400, 'Admin registration is disabled. System admin account is pre-configured.');
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
        return sendError(res, 400, 'A user with this email already exists.');
    }

    const finalRole = role || 'student';
    const user = await User.create({
        name,
        email,
        password,
        role: finalRole,
        // Proctors must wait for admin approval before accessing the dashboard
        isApproved: finalRole === 'proctor' ? false : true,
    });

    sendTokenResponse(user, 201, res, 'Registration successful');
});

/**
 * @desc    Login user
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Find user and include password for comparison
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
        return sendError(res, 401, 'Invalid email or password.');
    }

    if (!user.isActive) {
        return sendError(res, 401, 'Account has been deactivated. Contact admin.');
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
        return sendError(res, 401, 'Invalid email or password.');
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    sendTokenResponse(user, 200, res, 'Login successful');
});

/**
 * @desc    Logout user (clear cookie)
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
    res.cookie('token', 'none', {
        expires: new Date(Date.now() + 5 * 1000), // Expire in 5 seconds
        httpOnly: true,
    });

    sendSuccess(res, 200, 'Logged out successfully');
});

/**
 * @desc    Get current logged-in user
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    sendSuccess(res, 200, 'User profile fetched', user);
});

/**
 * @desc    Update user profile (name, email)
 * @route   PUT /api/v1/auth/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
    const fieldsToUpdate = {};
    if (req.body.name) fieldsToUpdate.name = req.body.name;
    if (req.body.email) fieldsToUpdate.email = req.body.email;
    if (req.body.avatar !== undefined) fieldsToUpdate.avatar = req.body.avatar;

    const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
        new: true,
        runValidators: true,
    });

    sendSuccess(res, 200, 'Profile updated successfully', user);
});

/**
 * @desc    Change password
 * @route   PUT /api/v1/auth/password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id).select('+password');

    // Google-only accounts have no local password — they cannot use this endpoint
    if (user.authProvider === 'google') {
        return sendError(res, 400, 'Google accounts do not have a local password. Use your Google account to sign in.');
    }

    // Check current password
    const isMatch = await user.matchPassword(req.body.currentPassword);
    if (!isMatch) {
        return sendError(res, 401, 'Current password is incorrect.');
    }

    user.password = req.body.newPassword;
    await user.save();

    sendTokenResponse(user, 200, res, 'Password changed successfully');
});


module.exports = {
    register,
    login,
    logout,
    getMe,
    updateProfile,
    changePassword,
};
