const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    startExam,
    saveAnswer,
    updateQuestionState,
    logViolation,
    submitExam,
    getMySubmissions,
    getSubmissionById,
    getExamSubmissions,
    overrideScore,
    publishResults,
} = require('../controllers/submissionController');

// All routes require authentication
router.use(protect);

// Student routes
router.post('/start/:examId',           authorize('student'), startExam);
router.get('/my',                        authorize('student'), getMySubmissions);
router.put('/:submissionId/answer',     authorize('student'), saveAnswer);
router.put('/:submissionId/state',      authorize('student'), updateQuestionState);
router.put('/:submissionId/violation',  authorize('student'), logViolation);
router.put('/:submissionId/submit',     authorize('student'), submitExam);

// Proctor / Admin routes — exam-level
router.get('/exam/:examId',             authorize('proctor', 'admin'), getExamSubmissions);
router.put('/exam/:examId/publish-results', authorize('proctor', 'admin'), publishResults);

// Proctor / Admin routes — submission-level
router.put('/:submissionId/override',   authorize('proctor', 'admin'), overrideScore);

// Single submission detail — student (own) + proctor + admin
router.get('/:submissionId',            authorize('student', 'proctor', 'admin'), getSubmissionById);

module.exports = router;
