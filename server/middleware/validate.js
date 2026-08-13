const { body, validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

/**
 * Run validation results and return errors if any
 */
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const formattedErrors = errors.array().map((err) => ({
            field: err.path,
            message: err.msg,
        }));
        return sendError(res, 400, 'Validation failed', formattedErrors);
    }
    next();
};

/**
 * Validation rules for user registration
 */
const validateRegister = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Name is required')
        .isLength({ max: 50 })
        .withMessage('Name cannot exceed 50 characters'),
    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .custom((value) => {
            if (!/^[a-zA-Z0-9._%+-]+@bvm?engineering\.ac\.in$/i.test(value)) {
                throw new Error('Registration is restricted to @bvmengineering.ac.in domain emails');
            }
            return true;
        })
        .normalizeEmail(),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters'),
    body('role')
        .optional()
        .isIn(['student', 'proctor'])
        .withMessage('Role must be student or proctor'),
    handleValidationErrors,
];

/**
 * Validation rules for user login
 */
const validateLogin = [
    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email is required')
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
    handleValidationErrors,
];

/**
 * Validation rules for profile update
 */
const validateUpdateProfile = [
    body('name')
        .optional()
        .trim()
        .isLength({ max: 50 })
        .withMessage('Name cannot exceed 50 characters'),
    body('email')
        .optional()
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail(),
    handleValidationErrors,
];

/**
 * Validation rules for password change
 */
const validateChangePassword = [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
        .notEmpty()
        .withMessage('New password is required')
        .isLength({ min: 6 })
        .withMessage('New password must be at least 6 characters'),
    handleValidationErrors,
];

/**
 * Validation rules for admin updating a user
 */
const validateAdminUpdateUser = [
    body('name')
        .optional()
        .trim()
        .isLength({ max: 50 })
        .withMessage('Name cannot exceed 50 characters'),
    body('email')
        .optional()
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail(),
    body('role')
        .optional()
        .isIn(['student', 'proctor', 'admin'])
        .withMessage('Role must be student, proctor, or admin'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    handleValidationErrors,
];

module.exports = {
    handleValidationErrors,
    validateRegister,
    validateLogin,
    validateUpdateProfile,
    validateChangePassword,
    validateAdminUpdateUser,
};
