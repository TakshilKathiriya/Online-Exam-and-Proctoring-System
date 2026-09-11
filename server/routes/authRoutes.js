const express = require('express');
const router = express.Router();
const {
    sendRegistrationOTP,
    verifyRegistrationOTP,
    resendOTP,
    login,
    setPassword,
    logout,
    getMe,
    updateProfile,
    changePassword,
} = require('../controllers/authController');
const {
    initiateGoogleAuth,
    handleGoogleCallback,
} = require('../controllers/googleAuthController');
const { protect } = require('../middleware/auth');
const {
    validateLogin,
    validateUpdateProfile,
    validateChangePassword,
    validateSendOTP,
    validateVerifyOTP,
    validateSetPassword,
} = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');

// ─────────────────────────────────────────────────────────────────────────────
// Registration — two-step OTP flow
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/register/send-otp  — validate input + send OTP to email
router.post('/register/send-otp', authLimiter, validateSendOTP, sendRegistrationOTP);

// POST /api/v1/auth/register/verify-otp — verify OTP + activate account + return JWT
router.post('/register/verify-otp', authLimiter, validateVerifyOTP, verifyRegistrationOTP);

// POST /api/v1/auth/register/resend-otp — resend a fresh OTP to the same email
router.post('/register/resend-otp', authLimiter, resendOTP);

// ─────────────────────────────────────────────────────────────────────────────
// Login — email + password only (no Google on login page)
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/login
router.post('/login', authLimiter, validateLogin, login);

// ─────────────────────────────────────────────────────────────────────────────
// Google OAuth routes (used on Register page only)
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/v1/auth/google — redirect to Google consent page
router.get('/google', authLimiter, initiateGoogleAuth);

// GET /api/v1/auth/google/callback — Google redirects here after consent
router.get('/google/callback', handleGoogleCallback);

// ─────────────────────────────────────────────────────────────────────────────
// Protected routes
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/set-password — one-time password setup for Google users
router.post('/set-password', protect, validateSetPassword, setPassword);

// POST /api/v1/auth/logout
router.post('/logout', protect, logout);

// GET /api/v1/auth/me
router.get('/me', protect, getMe);

// PUT /api/v1/auth/profile
router.put('/profile', protect, validateUpdateProfile, updateProfile);

// PUT /api/v1/auth/password
router.put('/password', protect, validateChangePassword, changePassword);

module.exports = router;
