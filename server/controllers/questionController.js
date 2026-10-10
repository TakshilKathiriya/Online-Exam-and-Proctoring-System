const Question = require('../models/Question');
const Exam = require('../models/Exam');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { ROLES } = require('../utils/constants');
const { uploadQuestionImage, deleteCloudinaryImage } = require('../utils/cloudinary');

/**
 * Helper: verify that the requesting proctor owns the exam
 */
const verifyExamOwnership = async (examId, userId, role) => {
    const exam = await Exam.findById(examId);
    if (!exam) return { error: 'Exam not found.', status: 404 };
    if (role === ROLES.PROCTOR && exam.createdBy.toString() !== userId.toString()) {
        return { error: 'Access denied. You can only manage questions for your own exams.', status: 403 };
    }
    return { exam };
};

/**
 * @desc    Get all questions for an exam
 * @route   GET /api/v1/exams/:examId/questions
 * @access  Private (Proctor owner, Admin, Student if exam published)
 */
const getQuestions = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    const { error, status, exam } = await verifyExamOwnership(examId, req.user._id, req.user.role);
    if (error) return sendError(res, status, error);

    const questions = await Question.find({ exam: examId }).sort({ order: 1, createdAt: 1 });

    sendSuccess(res, 200, 'Questions fetched successfully', questions);
});

/**
 * @desc    Add a question to an exam
 * @route   POST /api/v1/exams/:examId/questions
 * @access  Private — Proctor (owner) only
 */
const addQuestion = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    const { error, status, exam } = await verifyExamOwnership(examId, req.user._id, req.user.role);
    if (error) return sendError(res, status, error);

    // Count existing questions to set the order
    const count = await Question.countDocuments({ exam: examId });

    // Extract optional base64 image from request body
    const { imageBase64, ...questionData } = req.body;

    let imageUrl = questionData.imageUrl || '';
    let imagePublicId = questionData.imagePublicId || '';

    if (imageBase64) {
        const result = await uploadQuestionImage(imageBase64, { examId });
        imageUrl = result.url;
        imagePublicId = result.publicId;
    }

    const question = await Question.create({
        ...questionData,
        exam: examId,
        order: count,
        imageUrl,
        imagePublicId,
    });

    // Push question ref into exam.questions array
    await Exam.findByIdAndUpdate(examId, { $push: { questions: question._id } });

    sendSuccess(res, 201, 'Question added successfully', question);
});

/**
 * @desc    Update a question
 * @route   PUT /api/v1/exams/:examId/questions/:id
 * @access  Private — Proctor (owner) only
 */
const updateQuestion = asyncHandler(async (req, res) => {
    const { examId, id } = req.params;

    const { error, status } = await verifyExamOwnership(examId, req.user._id, req.user.role);
    if (error) return sendError(res, status, error);

    const question = await Question.findOne({ _id: id, exam: examId });
    if (!question) return sendError(res, 404, 'Question not found in this exam.');

    // Extract optional base64 image from request body
    const { imageBase64, removeImage, ...updateData } = req.body;

    // Case 1: new image provided — delete old one and upload new
    if (imageBase64) {
        if (question.imagePublicId) {
            await deleteCloudinaryImage(question.imagePublicId);
        }
        const result = await uploadQuestionImage(imageBase64, { examId });
        updateData.imageUrl = result.url;
        updateData.imagePublicId = result.publicId;
    }

    // Case 2: explicitly remove the existing image
    if (removeImage && !imageBase64) {
        if (question.imagePublicId) {
            await deleteCloudinaryImage(question.imagePublicId);
        }
        updateData.imageUrl = '';
        updateData.imagePublicId = '';
    }

    const updated = await Question.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
    });

    sendSuccess(res, 200, 'Question updated successfully', updated);
});

/**
 * @desc    Delete a question
 * @route   DELETE /api/v1/exams/:examId/questions/:id
 * @access  Private — Proctor (owner) only
 */
const deleteQuestion = asyncHandler(async (req, res) => {
    const { examId, id } = req.params;

    const { error, status } = await verifyExamOwnership(examId, req.user._id, req.user.role);
    if (error) return sendError(res, status, error);

    const question = await Question.findOne({ _id: id, exam: examId });
    if (!question) return sendError(res, 404, 'Question not found in this exam.');

    // Delete associated Cloudinary image if present
    if (question.imagePublicId) {
        await deleteCloudinaryImage(question.imagePublicId);
    }

    await Question.findByIdAndDelete(id);
    await Exam.findByIdAndUpdate(examId, { $pull: { questions: id } });

    sendSuccess(res, 200, 'Question deleted successfully');
});

/**
 * @desc    Reorder questions (pass array of { id, order })
 * @route   PUT /api/v1/exams/:examId/questions/reorder
 * @access  Private — Proctor (owner) only
 */
const reorderQuestions = asyncHandler(async (req, res) => {
    const { examId } = req.params;
    const { order } = req.body; // [{ id: "...", order: 0 }, ...]

    const { error, status } = await verifyExamOwnership(examId, req.user._id, req.user.role);
    if (error) return sendError(res, status, error);

    if (!Array.isArray(order)) {
        return sendError(res, 400, 'order must be an array of { id, order } objects.');
    }

    const bulkOps = order.map(({ id, order: orderIndex }) => ({
        updateOne: {
            filter: { _id: id, exam: examId },
            update: { $set: { order: orderIndex } },
        },
    }));

    await Question.bulkWrite(bulkOps);

    sendSuccess(res, 200, 'Questions reordered successfully');
});

module.exports = {
    getQuestions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    reorderQuestions,
};
