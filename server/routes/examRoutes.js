const express = require('express');
const router = express.Router();
const {
    getExams,
    getExamById,
    createExam,
    updateExam,
    deleteExam,
    publishExam,
} = require('../controllers/examController');
const {
    getQuestions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    reorderQuestions,
} = require('../controllers/questionController');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

// All routes require authentication
router.use(protect);

// ─── Exam routes ──────────────────────────────────────────────────────────────

router
    .route('/')
    .get(authorize(ROLES.PROCTOR, ROLES.ADMIN, ROLES.STUDENT), getExams)
    .post(authorize(ROLES.PROCTOR), createExam);

router
    .route('/:id')
    .get(authorize(ROLES.PROCTOR, ROLES.ADMIN, ROLES.STUDENT), getExamById)
    .put(authorize(ROLES.PROCTOR), updateExam)
    .delete(authorize(ROLES.PROCTOR, ROLES.ADMIN), deleteExam); // Admin can force-delete

router.put('/:id/publish', authorize(ROLES.PROCTOR), publishExam);

// ─── Question routes (nested under exam) ─────────────────────────────────────

router
    .route('/:examId/questions')
    .get(authorize(ROLES.PROCTOR, ROLES.ADMIN, ROLES.STUDENT), getQuestions)
    .post(authorize(ROLES.PROCTOR), addQuestion);

router
    .route('/:examId/questions/reorder')
    .put(authorize(ROLES.PROCTOR), reorderQuestions);

router
    .route('/:examId/questions/:id')
    .put(authorize(ROLES.PROCTOR), updateQuestion)
    .delete(authorize(ROLES.PROCTOR), deleteQuestion);

module.exports = router;
