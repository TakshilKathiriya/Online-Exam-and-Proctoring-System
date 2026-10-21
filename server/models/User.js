const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ROLES } = require('../utils/constants');

const userSchema = new mongoose.Schema(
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
            unique: true,
            lowercase: true,
            trim: true,
            validate: {
                validator: function (v) {
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return false;
                    // Enforce institutional domain in strict production mode
                    if (process.env.NODE_ENV === 'production' && process.env.STRICT_DOMAIN !== 'false') {
                        return /^[a-zA-Z0-9._%+-]+@bvmr?engineering\.ac\.in$/i.test(v);
                    }
                    return true;
                },
                message: 'Please provide a valid email address',
            },
        },
        password: {
            type: String,
            required: [
                function () {
                    return this.authProvider === 'local';
                },
                'Password is required',
            ],
            validate: {
                validator: function (v) {
                    if (this.authProvider === 'google' && !v) return true;
                    return typeof v === 'string' && v.length >= 6;
                },
                message: 'Password must be at least 6 characters',
            },
            select: false,
        },
        googleId: {
            type: String,
            default: undefined,
        },
        authProvider: {
            type: String,
            enum: ['local', 'google', 'both'],
            default: 'local',
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
        role: {
            type: String,
            enum: Object.values(ROLES),
            default: ROLES.STUDENT,
        },
        avatar: {
            type: String,
            default: '',
        },
        faceReference: {
            type: [Number],
            default: [],
        },
        registrationPhoto: {
            type: String,
            default: '',
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        // Proctors require admin approval before accessing the dashboard.
        // Students and admins are auto-approved on registration.
        isApproved: {
            type: Boolean,
            default: true,
        },
        lastLogin: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
);

// Sparse unique index on googleId
userSchema.index({ googleId: 1 }, { unique: true, sparse: true });

// Hash password before saving
userSchema.pre('save', async function () {
    if (!this.password || !this.isModified('password')) return;
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare entered password with hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
    if (!this.password) return false;
    return await bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT token
userSchema.methods.getSignedJwtToken = function () {
    return jwt.sign({ id: this._id, role: this.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE || '7d',
    });
};

// Pre-save hook: Enforce strict single-admin system constraint
userSchema.pre('save', async function () {
    if (this.isModified('role') && this.role === 'admin') {
        const existingAdminCount = await this.constructor.countDocuments({
            role: 'admin',
            _id: { $ne: this._id },
        });
        if (existingAdminCount >= 1) {
            throw new Error('System Security Constraint: Only one System Admin is permitted.');
        }
    }
});

module.exports = mongoose.model('User', userSchema);


