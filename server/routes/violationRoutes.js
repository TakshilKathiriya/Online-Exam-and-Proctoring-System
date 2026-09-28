const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    getAllViolations,
    getViolationsByExam,
    getViolationsBySubmission,
    reviewViolation,
} = require('../controllers/violationController');

router.use(protect);

router.get('/', authorize('proctor', 'admin'), getAllViolations);
router.get('/exam/:examId', authorize('proctor', 'admin'), getViolationsByExam);
router.get('/submission/:submissionId', authorize('proctor', 'admin'), getViolationsBySubmission);
router.put('/:id/review', authorize('proctor', 'admin'), reviewViolation);

module.exports = router;
