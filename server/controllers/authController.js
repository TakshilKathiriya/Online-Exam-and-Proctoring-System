const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { generateOTP, sendOTPEmail } = require('../utils/emailService');
const { uploadRegistrationPhoto } = require('../utils/cloudinary');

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

    // Remove sensitive fields from output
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

/**
 * @desc    Step 1 of registration — validate input and send OTP to email
 * @route   POST /api/v1/auth/register/send-otp
 * @access  Public
 */
const sendRegistrationOTP = asyncHandler(async (req, res) => {
    const { name, email, role } = req.body;

    // Disallow admin registration
    if (role === 'admin') {
        return sendError(res, 400, 'Admin registration is disabled.');
    }

    // Check if a verified account already exists with this email
    const existingUser = await User.findOne({ email });
    if (existingUser) {
        return sendError(res, 400, 'An account with this email already exists. Please log in.');
    }

    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store in temporary PendingRegistration collection
    await PendingRegistration.findOneAndUpdate(
        { email },
        {
            name,
            email,
            role: ['student', 'proctor'].includes(role) ? role : 'student',
            otp,
            otpExpiry,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
    );

    try {
        await sendOTPEmail(email, otp, name);
    } catch (emailErr) {
        console.error('[OTP] Failed to send OTP email:', emailErr.message);
        return sendError(res, 500, 'Failed to send OTP email. Please try again later.');
    }

    sendSuccess(res, 200, `Verification OTP sent to ${email}. It expires in 10 minutes.`);
});

/**
 * @desc    Step 2 of registration — verify OTP and activate account
 * @route   POST /api/v1/auth/register/verify-otp
 * @access  Public
 */
const verifyRegistrationOTP = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;

    const pending = await PendingRegistration.findOne({ email });

    if (!pending) {
        return sendError(res, 404, 'No pending registration found for this email or OTP expired. Please register again.');
    }

    if (!pending.otp || pending.otp !== otp) {
        return sendError(res, 400, 'Invalid OTP. Please check the code and try again.');
    }

    if (!pending.otpExpiry || pending.otpExpiry < new Date()) {
        return sendError(res, 400, 'OTP has expired. Please request a new one.');
    }

    // Create verified user — authProvider is 'local' but no password yet.
    // The User schema allows no password when authProvider is NOT 'local',
    // so we use 'google' temporarily. Once the user sets a password on
    // SetPasswordPage, setPassword() flips authProvider to 'local'.
    const user = await User.create({
        name: pending.name,
        email: pending.email,
        role: pending.role,
        isVerified: true,
        isApproved: pending.role === 'proctor' ? false : true,
        authProvider: 'google', // Flipped to 'local' by setPassword()
    });

    // Clean up pending registration
    await PendingRegistration.deleteOne({ email });

    sendTokenResponse(user, 201, res, 'Email verified! Please set your password to continue.');
});

/**
 * @desc    Resend OTP to the same email
 * @route   POST /api/v1/auth/register/resend-otp
 * @access  Public
 */
const resendOTP = asyncHandler(async (req, res) => {
    const { email } = req.body;

    const pending = await PendingRegistration.findOne({ email });

    if (!pending) {
        return sendError(res, 404, 'No pending registration found for this email. Please register again.');
    }

    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    pending.otp = otp;
    pending.otpExpiry = otpExpiry;
    await pending.save();

    try {
        await sendOTPEmail(email, otp, pending.name);
    } catch (emailErr) {
        console.error('[OTP] Failed to resend OTP:', emailErr.message);
        return sendError(res, 500, 'Failed to resend OTP. Please try again later.');
    }

    sendSuccess(res, 200, 'A new OTP has been sent to your email.');
});

/**
 * @desc    Login user (email + password only)
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
        return sendError(res, 401, 'Invalid email or password.');
    }

    // User created via OTP flow but has not yet set a password
    if (!user.password && user.authProvider === 'google' && !user.googleId) {
        return sendError(res, 403, 'Please complete your registration by setting a password.', null, { needsPassword: true });
    }

    // Google-only users who haven't set a local password
    if (!user.password && user.authProvider === 'google') {
        return sendError(res, 403, 'Please set a password for your account first.', null, { needsPassword: true });
    }

    if (!user.isActive) {
        return sendError(res, 401, 'Account has been deactivated. Contact admin.');
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
        return sendError(res, 401, 'Invalid email or password.');
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    sendTokenResponse(user, 200, res, 'Login successful');
});

/**
 * @desc    Set password for Google-registered users (one-time setup)
 * @route   POST /api/v1/auth/set-password
 * @access  Private (requires valid JWT from Google OAuth)
 */
const setPassword = asyncHandler(async (req, res) => {
    const { password } = req.body;

    if (!password || password.length < 6) {
        return sendError(res, 400, 'Password must be at least 6 characters.');
    }

    const user = await User.findById(req.user.id).select('+password');

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    user.password = password;
    // OTP-registered users were stored with authProvider='google' temporarily;
    // flip to 'local'. Real Google users who set a password become 'both'.
    if (user.authProvider === 'google') {
        const hasGoogleId = !!user.googleId;
        user.authProvider = hasGoogleId ? 'both' : 'local';
    }
    await user.save();

    sendTokenResponse(user, 200, res, 'Password set successfully. You can now log in with your email and password.');
});

/**
 * @desc    Logout user (clear cookie)
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
    res.cookie('token', 'none', {
        expires: new Date(Date.now() + 5 * 1000),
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
 * @desc    Update face reference
 * @route   PUT /api/v1/auth/me/face-reference
 * @access  Private
 */
const updateFaceReference = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return sendError(res, 404, 'User not found');

    const { faceReference, photo } = req.body;

    // Accept either a plain array [Number] or a JSON string for backwards compatibility
    let descriptorArray;
    if (Array.isArray(faceReference)) {
        descriptorArray = faceReference;
    } else if (typeof faceReference === 'string') {
        try { descriptorArray = JSON.parse(faceReference); } catch { descriptorArray = []; }
    }

    if (!Array.isArray(descriptorArray) || descriptorArray.length === 0) {
        return sendError(res, 400, 'Face reference must be a non-empty array of numbers');
    }

    user.faceReference = descriptorArray;

    if (photo) {
        try {
            const photoUrl = await uploadRegistrationPhoto(photo, {
                studentId: user._id,
                email: user.email,
            });
            if (photoUrl) {
                user.registrationPhoto = photoUrl;
                if (!user.avatar) user.avatar = photoUrl;
            }
        } catch (uploadErr) {
            console.error('Failed to upload registration photo in updateFaceReference:', uploadErr.message);
        }
    }

    await user.save();

    sendSuccess(res, 200, 'Face reference updated successfully', user);
});

/**
 * @desc    Save registration photo and face descriptor
 * @route   PUT /api/v1/auth/me/registration-photo
 * @access  Private
 */
const saveRegistrationPhoto = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return sendError(res, 404, 'User not found');

    const { faceReference, photo } = req.body;

    let descriptorArray;
    if (Array.isArray(faceReference)) {
        descriptorArray = faceReference;
    } else if (typeof faceReference === 'string') {
        try { descriptorArray = JSON.parse(faceReference); } catch { descriptorArray = []; }
    }

    if (!Array.isArray(descriptorArray) || descriptorArray.length === 0) {
        return sendError(res, 400, 'Face reference must be a non-empty array of numbers');
    }

    user.faceReference = descriptorArray;

    if (photo) {
        try {
            const photoUrl = await uploadRegistrationPhoto(photo, {
                studentId: user._id,
                email: user.email,
            });
            if (photoUrl) {
                user.registrationPhoto = photoUrl;
                if (!user.avatar) user.avatar = photoUrl;
            }
        } catch (uploadErr) {
            console.error('Failed to upload registration photo:', uploadErr.message);
        }
    }

    await user.save();

    sendSuccess(res, 200, 'Registration photo and face reference saved successfully', user);
});

/**
 * @desc    Change password
 * @route   PUT /api/v1/auth/password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id).select('+password');

    if (!user.password) {
        return sendError(res, 400, 'No password set. Use the set-password endpoint first.');
    }

    const isMatch = await user.matchPassword(req.body.currentPassword);
    if (!isMatch) {
        return sendError(res, 401, 'Current password is incorrect.');
    }

    user.password = req.body.newPassword;
    await user.save();

    sendTokenResponse(user, 200, res, 'Password changed successfully');
});

const googleAuthInit = asyncHandler(async (req, res) => {
    // Google auth init stub
});

const googleAuthCallback = asyncHandler(async (req, res) => {
    // Google auth callback stub
});


module.exports = {
    sendRegistrationOTP,
    verifyRegistrationOTP,
    resendOTP,
    setPassword,
    login,
    logout,
    getMe,
    updateProfile,
    updateFaceReference,
    saveRegistrationPhoto,
    changePassword,
    googleAuthInit,
    googleAuthCallback,
};
