const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Protect routes — verify JWT token
 */
const protect = asyncHandler(async (req, res, next) => {
    let token;

    // Check for token in Authorization header or cookies
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return sendError(res, 401, 'Not authorized. No token provided.');
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user to request
    const user = await User.findById(decoded.id);

    if (!user) {
        return sendError(res, 401, 'User no longer exists.');
    }

    if (!user.isActive) {
        return sendError(res, 401, 'Account has been deactivated. Contact admin.');
    }

    req.user = user;
    next();
});

/**
 * Authorize by role — restrict access to specific roles
 * @param  {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return sendError(
                res,
                403,
                `Role '${req.user.role}' is not authorized to access this route.`
            );
        }
        next();
    };
};

module.exports = { protect, authorize };
