const express = require('express');
const router = express.Router();
const {
    register,
    login,
    logout,
    getMe,
    updateProfile,
    changePassword,
} = require('../controllers/authController');
const {
    initiateGoogleAuth,
    handleGoogleCallback,
    verifyGoogleToken,
} = require('../controllers/googleAuthController');
const { protect } = require('../middleware/auth');
const {
    validateRegister,
    validateLogin,
    validateUpdateProfile,
    validateChangePassword,
} = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');

// ─────────────────────────────────────────────────────────────────────────────
// Local authentication routes (unchanged — existing users unaffected)
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/register — Local email/password registration
router.post('/register', authLimiter, validateRegister, register);

// POST /api/v1/auth/login — Local email/password login
router.post('/login', authLimiter, validateLogin, login);

// ─────────────────────────────────────────────────────────────────────────────
// Google OAuth routes (Authorization Code Flow — redirect-based)
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/v1/auth/google — Redirect browser to Google's OAuth consent page.
//   Optional query: ?role=student|proctor (defaults to student)
//   Generates a CSRF state token; stores it server-side.
router.get('/google', authLimiter, initiateGoogleAuth);

// GET /api/v1/auth/google/callback — Google redirects here after user consent.
//   Validates state (CSRF), exchanges code for tokens, verifies ID token,
//   enforces domain restriction, creates/links user, sets HttpOnly JWT cookie,
//   then redirects the browser to the React frontend success route.
router.get('/google/callback', handleGoogleCallback);

// ─────────────────────────────────────────────────────────────────────────────
// Google One Tap / GSI token verification (POST — no redirect)
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/google/verify — Frontend submits a Google credential (ID token)
//   obtained from the Google Identity Services library.
//   Backend verifies the token with Google's API — never trusts raw claims.
//   Returns the same JWT response as local login.
router.post('/google/verify', authLimiter, verifyGoogleToken);

// ─────────────────────────────────────────────────────────────────────────────
// Protected routes (unchanged — existing behaviour preserved)
// ─────────────────────────────────────────────────────────────────────────────

// POST /api/v1/auth/logout — Clear JWT cookie and localStorage token
router.post('/logout', protect, logout);

// GET /api/v1/auth/me — Return current authenticated user profile
router.get('/me', protect, getMe);

// PUT /api/v1/auth/profile — Update name/email/avatar
router.put('/profile', protect, validateUpdateProfile, updateProfile);

// PUT /api/v1/auth/password — Change password (local users only)
router.put('/password', protect, validateChangePassword, changePassword);

module.exports = router;
