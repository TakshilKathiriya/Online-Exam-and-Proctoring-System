const mongoose = require('mongoose');
const { QUESTION_TYPES } = require('../utils/constants');

const questionSchema = new mongoose.Schema(
    {
        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Exam',
            required: [true, 'Exam reference is required'],
            index: true,
        },
        type: {
            type: String,
            enum: Object.values(QUESTION_TYPES),
            required: [true, 'Question type is required'],
        },
        questionText: {
            type: String,
            required: [true, 'Question text is required'],
            trim: true,
            maxlength: [2000, 'Question text cannot exceed 2000 characters'],
        },
        // MCQ / MSQ only — between 2 and 10 options
        options: {
            type: [String],
            validate: {
                validator: function (opts) {
                    if (this.type === QUESTION_TYPES.MCQ || this.type === QUESTION_TYPES.MSQ) {
                        return Array.isArray(opts) && opts.length >= 2 && opts.length <= 10;
                    }
                    return true;
                },
                message: 'MCQ/MSQ questions must have between 2 and 10 options',
            },
        },
        // MCQ only (single-correct) — the one correct option text
        correctAnswer: {
            type: String,
            default: '',
        },
        // MSQ / multi-correct MCQ — array of correct option texts
        correctAnswers: {
            type: [String],
            default: [],
        },
        // Descriptive only — model answer used by AI grader
        referenceAnswer: {
            type: String,
            trim: true,
            maxlength: [5000, 'Reference answer cannot exceed 5000 characters'],
        },
        marks: {
            type: Number,
            required: [true, 'Marks are required'],
            min: [1, 'Marks must be at least 1'],
        },
        // Optional image attached to the question — stored exclusively on Cloudinary
        imageUrl: {
            type: String,
            trim: true,
            default: '',
        },
        // Cloudinary public_id for the image (needed to delete old images on update)
        imagePublicId: {
            type: String,
            trim: true,
            default: '',
        },
        order: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);
