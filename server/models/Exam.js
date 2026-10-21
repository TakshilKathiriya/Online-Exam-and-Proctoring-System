const mongoose = require('mongoose');
const { EXAM_STATUS } = require('../utils/constants');

const examSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Exam title is required'],
            trim: true,
            maxlength: [100, 'Title cannot exceed 100 characters'],
        },
        description: {
            type: String,
            trim: true,
            maxlength: [500, 'Description cannot exceed 500 characters'],
        },
        subject: {
            type: String,
            required: [true, 'Subject is required'],
            trim: true,
        },
        code: {
            type: String,
            unique: true,
            trim: true,
            uppercase: true,
        },
        duration: {
            type: Number,
            required: [true, 'Duration in minutes is required'],
            min: [1, 'Duration must be at least 1 minute'],
        },
        totalMarks: {
            type: Number,
            default: 100,
            min: 0,
        },
        passingMarks: {
            type: Number,
            default: 40,
            min: 0,
        },
        startTime: {
            type: Date,
            required: [true, 'Start time is required'],
        },
        endTime: {
            type: Date,
            required: [true, 'End time is required'],
        },
        status: {
            type: String,
            enum: Object.values(EXAM_STATUS),
            default: EXAM_STATUS.DRAFT,
        },
        assignedEmails: {
            type: [String],
            default: [],
        },
        proctoringRules: {
            faceDetection: { type: Boolean, default: true },
            tabSwitchLimit: { type: Number, default: 3 },
            enableNoFaceLimit: { type: Boolean, default: true },
            noFaceLimit: { type: Number, default: 1, min: 1, max: 20 },
            multipleFaceLimit: { type: Number, default: 1, min: 1, max: 20 },
            faceMismatchLimit: { type: Number, default: 2, min: 1, max: 20 },
            fullscreenExitLimit: { type: Number, default: 3, min: 1, max: 20 },
            totalViolationLimit: { type: Number, default: 6, min: 1, max: 50 },
            fullScreenRequired: { type: Boolean, default: true },
            blockCopyPaste: { type: Boolean, default: true },
            disableDevTools: { type: Boolean, default: true },
            blockMultiScreen: { type: Boolean, default: true },
            multiScreenLimit: { type: Number, default: 1, min: 1, max: 10 },
            detectScreenAccess: { type: Boolean, default: true },
        },
        questions: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Question',
            },
        ],
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'Creator (proctor) ID is required'],
            index: true,
        },
    },
    {
        timestamps: true,
    }
);

// Auto-generate exam code if not provided
examSchema.pre('validate', function () {
    if (!this.code && this.title) {
        const randomHex = Math.floor(1000 + Math.random() * 9000);
        const prefix = this.title.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'EXM');
        this.code = `${prefix}-${randomHex}`;
    }
});

module.exports = mongoose.model('Exam', examSchema);
