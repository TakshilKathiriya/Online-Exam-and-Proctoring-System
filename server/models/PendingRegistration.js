const mongoose = require('mongoose');

const pendingRegistrationSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
            maxlength: [50, 'Name cannot exceed 50 characters'],
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            lowercase: true,
            trim: true,
        },
        role: {
            type: String,
            enum: ['student', 'proctor'],
            default: 'student',
        },
        otp: {
            type: String,
            required: true,
        },
        otpExpiry: {
            type: Date,
            required: true,
        },
        createdAt: {
            type: Date,
            default: Date.now,
            expires: 600, // TTL: auto-purge after 10 minutes
        },
    },
    { timestamps: false }
);

// Unique per email — only one pending registration per email at a time
pendingRegistrationSchema.index({ email: 1 }, { unique: true });

module.exports = mongoose.model('PendingRegistration', pendingRegistrationSchema);
