const Violation = require('../models/Violation');
const Exam = require('../models/Exam');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * @desc    Get all violations for a specific exam
 * @route   GET /api/v1/violations/exam/:examId
 * @access  Proctor / Admin
 */
const getViolationsByExam = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    const exam = await Exam.findById(examId);
    if (!exam) return sendError(res, 404, 'Exam not found');

    if (req.user.role === 'proctor' && exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied');
    }

    const violations = await Violation.find({ examId })
        .populate('studentId', 'name email')
        .sort({ createdAt: -1 });

    sendSuccess(res, 200, 'Violations fetched', violations);
});

/**
 * @desc    Get all violations for a student's submission
 * @route   GET /api/v1/violations/submission/:submissionId
 * @access  Proctor / Admin
 */
const getViolationsBySubmission = asyncHandler(async (req, res) => {
    const { submissionId } = req.params;
    const violations = await Violation.find({ submissionId })
        .sort({ createdAt: -1 });

    sendSuccess(res, 200, 'Violations fetched', violations);
});

/**
 * @desc    Get violations across exams (Proctor gets their exams; Admin gets all)
 * @route   GET /api/v1/violations
 * @access  Proctor / Admin
 */
const getAllViolations = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.user.role === 'proctor') {
        const proctorExams = await Exam.find({ createdBy: req.user._id }).select('_id');
        const examIds = proctorExams.map(e => e._id);
        filter.examId = { $in: examIds };
    }

    if (req.query.examId) {
        filter.examId = req.query.examId;
    }
    if (req.query.type) {
        filter.type = req.query.type;
    }
    if (req.query.severity) {
        filter.severity = req.query.severity;
    }
    if (req.query.reviewed !== undefined) {
        filter.reviewed = req.query.reviewed === 'true';
    }

    const total = await Violation.countDocuments(filter);
    const violations = await Violation.find(filter)
        .populate('studentId', 'name email')
        .populate('examId', 'title code subject')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    sendSuccess(res, 200, 'Violations fetched', {
        violations,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
    });
});

/**
 * @desc    Review/acknowledge a violation
 * @route   PUT /api/v1/violations/:id/review
 * @access  Proctor / Admin
 */
const reviewViolation = asyncHandler(async (req, res) => {
    const violation = await Violation.findById(req.params.id);
    if (!violation) return sendError(res, 404, 'Violation not found');

    violation.reviewed = true;
    await violation.save();

    sendSuccess(res, 200, 'Violation marked as reviewed', violation);
});

module.exports = {
    getAllViolations,
    getViolationsByExam,
    getViolationsBySubmission,
    reviewViolation,
};
