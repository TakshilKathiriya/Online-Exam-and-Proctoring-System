const mongoose = require('mongoose');
const { SUBMISSION_STATUS, QUESTION_TYPES } = require('../utils/constants');

// Per-question answer sub-document
const answerSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true,
    },
    type: {
        type: String,
        enum: Object.values(QUESTION_TYPES),
        required: true,
    },
    // Flexible response field: string (mcq/descriptive), number (numerical), array (msq)
    response: { type: mongoose.Schema.Types.Mixed, default: null },
    savedAt: { type: Date, default: Date.now },
    // AI Evaluation fields for descriptive answers
    aiScore: { type: Number, default: null },
    aiFeedback: { type: String, default: '' },
    evaluatedAt: { type: Date, default: null },
}, { _id: false });

// Per-question proctor score override sub-document
const gradeOverrideSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true,
    },
    // Marks awarded by proctor (overrides auto-graded value)
    awardedMarks: { type: Number, required: true, min: 0 },
    // Optional feedback from proctor
    feedback: { type: String, trim: true, maxlength: 500 },
    overriddenAt: { type: Date, default: Date.now },
}, { _id: false });

// Per-question state sub-document for navigation panel
const questionStateSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true,
    },
    status: {
        type: String,
        enum: ['unvisited', 'unanswered', 'answered', 'marked', 'answered-marked'],
        default: 'unvisited',
    },
}, { _id: false });

const submissionSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'Student ID is required'],
            index: true,
        },
        examId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Exam',
            required: [true, 'Exam ID is required'],
            index: true,
        },

        // Per-student shuffled question order (array of Question ObjectIds in display order)
        questionOrder: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Question',
        }],

        // Per-student shuffled option indices per question: { [questionId]: [0,2,1,3] }
        optionOrders: {
            type: Map,
            of: [Number],
            default: {},
        },

        // Answer state per question
        answers: [answerSchema],
        questionStates: [questionStateSchema],

        // Scoring (populated on submit)
        totalScore: { type: Number, default: 0 },
        maxScore: { type: Number, default: 0 },
        percentage: { type: Number, default: 0 },
        gradeLetter: { type: String, default: '' },

        // Proctor overrides — per-question mark adjustments
        gradeOverrides: [gradeOverrideSchema],
        // Recalculated total after proctor override (null = not overridden yet)
        overriddenTotalScore: { type: Number, default: null },
        overriddenPercentage: { type: Number, default: null },
        overriddenGradeLetter: { type: String, default: null },

        // Result publication
        resultsPublished: { type: Boolean, default: false },
        publishedAt: { type: Date, default: null },

        // Submission lifecycle
        status: {
            type: String,
            enum: Object.values(SUBMISSION_STATUS),
            default: SUBMISSION_STATUS.IN_PROGRESS,
        },
        evaluationStatus: {
            type: String,
            enum: ['pending', 'evaluated'],
            default: 'pending',
        },

        // Timestamps
        startedAt: { type: Date, default: Date.now },
        examDeadline: { type: Date, default: null }, // UTC timestamp when this student's time expires
        submittedAt: { type: Date },
        timeSpent: { type: Number, default: 0 }, // seconds

        // Anti-cheat event counts
        tabSwitchCount: { type: Number, default: 0 },
        fullscreenExitCount: { type: Number, default: 0 },
        copyPasteCount: { type: Number, default: 0 },
        noFaceCount: { type: Number, default: 0 },
        multipleFaceCount: { type: Number, default: 0 },
        faceMismatchCount: { type: Number, default: 0 },
        multiScreenCount: { type: Number, default: 0 },
    },
    { timestamps: true }
);

// Index for querying student exam submissions ordered by recency
submissionSchema.index({ studentId: 1, examId: 1, createdAt: -1 });

const Submission = mongoose.model('Submission', submissionSchema);

// Drop legacy unique index if present in MongoDB to allow multiple attempts
Submission.collection.dropIndex('studentId_1_examId_1').catch(() => {});

module.exports = Submission;
