const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    getAdminAnalytics,
    getProctorAnalytics,
    getStudentAnalytics,
    getExamAnalytics,
} = require('../controllers/analyticsController');

// All analytics routes require authentication
router.use(protect);

// Admin system-wide stats
router.get('/admin', authorize('admin'), getAdminAnalytics);

// Proctor — scoped to their own exams
router.get('/proctor', authorize('proctor'), getProctorAnalytics);

// Student — scoped to their own submissions
router.get('/student', authorize('student'), getStudentAnalytics);

// Per-exam analytics — proctor (owner) or admin
router.get('/exam/:examId', authorize('proctor', 'admin'), getExamAnalytics);

module.exports = router;
