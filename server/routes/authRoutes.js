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
    updateFaceReference,
    saveRegistrationPhoto,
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

// ─────────────────────────────────────────────────────────────────────────────
// Registration — two-step OTP flow
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/register/send-otp  — validate input + send OTP to email
router.post('/register/send-otp', validateSendOTP, sendRegistrationOTP);

// POST /api/v1/auth/register/verify-otp — verify OTP + activate account + return JWT
router.post('/register/verify-otp', validateVerifyOTP, verifyRegistrationOTP);

// POST /api/v1/auth/register/resend-otp — resend a fresh OTP to the same email
router.post('/register/resend-otp', resendOTP);

// ─────────────────────────────────────────────────────────────────────────────
// Login — email + password only (no Google on login page)
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/login
router.post('/login', validateLogin, login);

// ─────────────────────────────────────────────────────────────────────────────
// Google OAuth routes (used on Register page only)
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/v1/auth/google — redirect to Google consent page
router.get('/google', initiateGoogleAuth);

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

// PUT /api/v1/auth/me
router.put('/me', protect, updateProfile);

// PUT /api/v1/auth/me/face-reference
router.put('/me/face-reference', protect, updateFaceReference);

// PUT /api/v1/auth/me/registration-photo
router.put('/me/registration-photo', protect, saveRegistrationPhoto);

// PUT /api/v1/auth/change-password
router.put('/change-password', protect, changePassword);

module.exports = router;
