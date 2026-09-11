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
        // MCQ only — exactly 4 options
        options: {
            type: [String],
            validate: {
                validator: function (opts) {
                    if (this.type === QUESTION_TYPES.MCQ) {
                        return Array.isArray(opts) && opts.length === 4;
                    }
                    return true;
                },
                message: 'MCQ questions must have exactly 4 options',
            },
        },
        // MCQ only — must be one of the options
        correctAnswer: {
            type: String,
            validate: {
                validator: function (val) {
                    if (this.type === QUESTION_TYPES.MCQ) {
                        return typeof val === 'string' && val.trim().length > 0;
                    }
                    return true;
                },
                message: 'MCQ questions must have a correct answer',
            },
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
        order: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);
