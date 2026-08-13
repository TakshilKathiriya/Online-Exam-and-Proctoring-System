const express = require('express');
const router = express.Router();
const {
    getExams,
    getExamById,
    createExam,
    updateExam,
    deleteExam,
} = require('../controllers/examController');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

// All routes require authentication
router.use(protect);

router
    .route('/')
    .get(getExams)
    .post(authorize(ROLES.PROCTOR), createExam);

router
    .route('/:id')
    .get(getExamById)
    .put(authorize(ROLES.PROCTOR), updateExam)
    .delete(authorize(ROLES.PROCTOR), deleteExam);

module.exports = router;
