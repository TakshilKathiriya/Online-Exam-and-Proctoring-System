const Exam = require('../models/Exam');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError, sendPaginated } = require('../utils/apiResponse');
const { ROLES, EXAM_STATUS } = require('../utils/constants');

/**
 * @desc    Get exams list
 * @route   GET /api/v1/exams
 * @access  Private (Proctor gets only their exams; Student gets published exams; Admin gets all)
 */
const getExams = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const filter = {};

    // PROCTOR: Only see exams created by this proctor
    if (req.user.role === ROLES.PROCTOR) {
        filter.createdBy = req.user._id;
    }

    // STUDENT: Only see published or active exams
    if (req.user.role === ROLES.STUDENT) {
        filter.status = { $in: [EXAM_STATUS.PUBLISHED, EXAM_STATUS.ACTIVE] };
    }

    // Optional status filter from query (for proctor/admin)
    if (req.query.status && req.user.role !== ROLES.STUDENT) {
        filter.status = req.query.status;
    }

    // Search by title or subject
    if (req.query.search) {
        filter.$or = [
            { title: { $regex: req.query.search, $options: 'i' } },
            { subject: { $regex: req.query.search, $options: 'i' } },
            { code: { $regex: req.query.search, $options: 'i' } },
        ];
    }

    const total = await Exam.countDocuments(filter);
    const exams = await Exam.find(filter)
        .populate('createdBy', 'name email')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

    sendPaginated(res, 200, 'Exams fetched successfully', {
        data: exams,
        total,
        page,
        limit,
    });
});

/**
 * @desc    Get single exam by ID
 * @route   GET /api/v1/exams/:id
 * @access  Private
 */
const getExamById = asyncHandler(async (req, res) => {
    const exam = await Exam.findById(req.params.id)
        .populate('createdBy', 'name email')
        .populate('questions');

    if (!exam) {
        return sendError(res, 404, 'Exam not found.');
    }

    // Check ownership if user is a Proctor
    if (req.user.role === ROLES.PROCTOR && exam.createdBy._id.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied. You can only view exams created by you.');
    }

    sendSuccess(res, 200, 'Exam fetched successfully', exam);
});

/**
 * @desc    Create new exam
 * @route   POST /api/v1/exams
 * @access  Proctor / Admin
 */
const createExam = asyncHandler(async (req, res) => {
    const examData = {
        ...req.body,
        createdBy: req.user._id, // Assign creator to logged-in user
    };

    const exam = await Exam.create(examData);
    await exam.populate('createdBy', 'name email');

    sendSuccess(res, 201, 'Exam created successfully', exam);
});

/**
 * @desc    Update exam
 * @route   PUT /api/v1/exams/:id
 * @access  Proctor (creator only) / Admin
 */
const updateExam = asyncHandler(async (req, res) => {
    let exam = await Exam.findById(req.params.id);

    if (!exam) {
        return sendError(res, 404, 'Exam not found.');
    }

    // Verify creator ownership for proctors
    if (req.user.role === ROLES.PROCTOR && exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied. You can only edit exams created by you.');
    }

    exam = await Exam.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
    }).populate('createdBy', 'name email');

    sendSuccess(res, 200, 'Exam updated successfully', exam);
});

/**
 * @desc    Delete exam
 * @route   DELETE /api/v1/exams/:id
 * @access  Proctor (creator only) / Admin
 */
const deleteExam = asyncHandler(async (req, res) => {
    const exam = await Exam.findById(req.params.id);

    if (!exam) {
        return sendError(res, 404, 'Exam not found.');
    }

    // Verify creator ownership for proctors
    if (req.user.role === ROLES.PROCTOR && exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied. You can only delete exams created by you.');
    }

    await Exam.findByIdAndDelete(req.params.id);

    sendSuccess(res, 200, 'Exam deleted successfully');
});

module.exports = {
    getExams,
    getExamById,
    createExam,
    updateExam,
    deleteExam,
};
