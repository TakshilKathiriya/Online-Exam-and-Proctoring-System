const Exam = require('../models/Exam');
const Question = require('../models/Question');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError, sendPaginated } = require('../utils/apiResponse');
const { ROLES, EXAM_STATUS } = require('../utils/constants');
const { updateExamStatuses } = require('../utils/examLifecycle');
const { sendExamPublishedEmail } = require('../utils/emailService');

/**
 * @desc    Get exams list
 * @route   GET /api/v1/exams
 * @access  Private (Proctor gets only their exams; Student gets published exams; Admin gets all)
 */
const getExams = asyncHandler(async (req, res) => {
    // Keep statuses fresh based on current time
    await updateExamStatuses();

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const filter = {};

    // PROCTOR: Only see exams created by this proctor
    if (req.user.role === ROLES.PROCTOR) {
        filter.createdBy = req.user._id;
    }

    // STUDENT: Only see published or active exams that haven't expired
    if (req.user.role === ROLES.STUDENT) {
        filter.status = { $in: [EXAM_STATUS.PUBLISHED, EXAM_STATUS.ACTIVE] };
        filter.endTime = { $gt: new Date() }; // hide exams past their end time
        
        // Ensure student is assigned to this exam (or the exam is open to all if empty)
        filter.$and = [
            {
                $or: [
                    { assignedEmails: { $exists: false } },
                    { assignedEmails: { $size: 0 } },
                    { assignedEmails: req.user.email }
                ]
            }
        ];
    }

    // Optional status filter from query (for proctor/admin)
    if (req.query.status && req.user.role !== ROLES.STUDENT) {
        filter.status = req.query.status;
    }

    // Search by title or subject
    if (req.query.search) {
        const searchOr = [
            { title: { $regex: req.query.search, $options: 'i' } },
            { subject: { $regex: req.query.search, $options: 'i' } },
            { code: { $regex: req.query.search, $options: 'i' } },
        ];
        if (filter.$and) {
            filter.$and.push({ $or: searchOr });
        } else {
            filter.$or = searchOr;
        }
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
    const { startTime, endTime } = req.body;

    // Validate start time is not in the past (with 1-min tolerance for network lag)
    if (startTime && new Date(startTime) < new Date(Date.now() - 60000)) {
        return sendError(res, 400, 'Exam start time cannot be in the past. It must be scheduled from today onwards.');
    }

    if (startTime && endTime && new Date(endTime) <= new Date(startTime)) {
        return sendError(res, 400, 'Exam end time must be after start time.');
    }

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

    const startTime = req.body.startTime || exam.startTime;
    const endTime = req.body.endTime || exam.endTime;

    if (req.body.startTime && new Date(req.body.startTime) < new Date(Date.now() - 60000)) {
        return sendError(res, 400, 'Exam start time cannot be in the past. It must be scheduled from today onwards.');
    }

    if (startTime && endTime && new Date(endTime) <= new Date(startTime)) {
        return sendError(res, 400, 'Exam end time must be after start time.');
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

    await Question.deleteMany({ exam: req.params.id });
    await Exam.findByIdAndDelete(req.params.id);

    sendSuccess(res, 200, 'Exam deleted successfully');
});

/**
 * @desc    Publish an exam (draft → published)
 * @route   PUT /api/v1/exams/:id/publish
 * @access  Proctor (creator only)
 */
const publishExam = asyncHandler(async (req, res) => {
    const exam = await Exam.findById(req.params.id).populate('questions');

    if (!exam) return sendError(res, 404, 'Exam not found.');

    if (exam.createdBy.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'Access denied. You can only publish your own exams.');
    }

    if (exam.status !== EXAM_STATUS.DRAFT) {
        return sendError(res, 400, `Exam is already ${exam.status}. Only draft exams can be published.`);
    }

    if (new Date(exam.endTime) <= new Date()) {
        return sendError(res, 400, 'Cannot publish an exam whose end time has already passed.');
    }

    if (!exam.questions || exam.questions.length === 0) {
        return sendError(res, 400, 'Cannot publish an exam with no questions. Add at least one question first.');
    }

    // Validate that question marks sum equals exam totalMarks
    const questionMarksSum = exam.questions.reduce((sum, q) => sum + (q.marks || 0), 0);
    if (exam.totalMarks > 0 && questionMarksSum !== exam.totalMarks) {
        return sendError(res, 400, `Marks mismatch: questions total ${questionMarksSum} marks but exam total is ${exam.totalMarks}. Please adjust before publishing.`);
    }

    exam.status = EXAM_STATUS.PUBLISHED;
    await exam.save();

    // ── Dispatch background email notification to eligible students ─────────────
    (async () => {
        try {
            let recipients = [];
            if (exam.assignedEmails && exam.assignedEmails.length > 0) {
                // Find registered student names for these emails
                const users = await User.find({ email: { $in: exam.assignedEmails } }).select('name email');
                const userMap = new Map(users.map(u => [u.email.toLowerCase(), u.name]));
                recipients = exam.assignedEmails.map(em => ({
                    email: em,
                    name: userMap.get(em.toLowerCase()) || 'Student',
                }));
            } else {
                // Open to all: notify all active student accounts
                const allStudents = await User.find({ role: ROLES.STUDENT, isActive: true }).select('name email');
                recipients = allStudents.map(s => ({ email: s.email, name: s.name }));
            }

            for (const r of recipients) {
                await sendExamPublishedEmail({
                    toEmail: r.email,
                    name: r.name,
                    examTitle: exam.title,
                    subject: exam.subject,
                    startTime: exam.startTime,
                    endTime: exam.endTime,
                    duration: exam.duration,
                    examCode: exam.code,
                }).catch(err => console.error(`[EmailService] Failed to send exam notice to ${r.email}:`, err.message));
            }
        } catch (emailErr) {
            console.error('[EmailService] Error dispatching exam published notifications:', emailErr.message);
        }
    })();

    sendSuccess(res, 200, 'Exam published successfully', exam);
});

module.exports = {
    getExams,
    getExamById,
    createExam,
    updateExam,
    deleteExam,
    publishExam,
};
