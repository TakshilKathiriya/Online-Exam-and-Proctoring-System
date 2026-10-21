const mongoose = require('mongoose');

const violationSchema = new mongoose.Schema(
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
        submissionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Submission',
            required: [true, 'Submission ID is required'],
            index: true,
        },
        type: {
            type: String,
            enum: ['no_face', 'multiple_faces', 'face_mismatch', 'tab_switch', 'fullscreen_exit', 'copy_paste', 'right_click', 'devtools_open', 'multi_screen'],
            required: [true, 'Violation type is required'],
        },
        severity: {
            type: String,
            enum: ['low', 'medium', 'high', 'critical'],
            default: 'medium',
        },
        screenshotUrl: {
            type: String,
            default: '',
        },
        description: {
            type: String,
            default: '',
        },
        reviewed: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Violation', violationSchema);
