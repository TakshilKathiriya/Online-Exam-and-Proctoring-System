const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError, sendPaginated } = require('../utils/apiResponse');

/**
 * @desc    Get all users (with pagination, search, filter)
 * @route   GET /api/v1/users
 * @access  Admin
 */
const getUsers = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    // Build filter query
    const filter = {};

    if (req.query.role) {
        filter.role = req.query.role;
    }

    if (req.query.isActive !== undefined) {
        filter.isActive = req.query.isActive === 'true';
    }

    if (req.query.search) {
        filter.$or = [
            { name: { $regex: req.query.search, $options: 'i' } },
            { email: { $regex: req.query.search, $options: 'i' } },
        ];
    }

    const total = await User.countDocuments(filter);
    const users = await User.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 });

    sendPaginated(res, 200, 'Users fetched successfully', {
        data: users,
        total,
        page,
        limit,
    });
});

/**
 * @desc    Get single user by ID
 * @route   GET /api/v1/users/:id
 * @access  Admin
 */
const getUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    sendSuccess(res, 200, 'User fetched successfully', user);
});

/**
 * @desc    Update user (admin)
 * @route   PUT /api/v1/users/:id
 * @access  Admin
 */
const updateUser = asyncHandler(async (req, res) => {
    const fieldsToUpdate = {};
    if (req.body.name) fieldsToUpdate.name = req.body.name;
    if (req.body.email) fieldsToUpdate.email = req.body.email;
    if (req.body.role) {
        if (req.body.role === 'admin') {
            return sendError(res, 400, 'Cannot assign Admin role. Only one system admin account is allowed.');
        }
        fieldsToUpdate.role = req.body.role;
    }
    if (req.body.isActive !== undefined) fieldsToUpdate.isActive = req.body.isActive;

    const user = await User.findByIdAndUpdate(req.params.id, fieldsToUpdate, {
        new: true,
        runValidators: true,
    });

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    sendSuccess(res, 200, 'User updated successfully', user);
});

/**
 * @desc    Delete user
 * @route   DELETE /api/v1/users/:id
 * @access  Admin
 */
const deleteUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    // Prevent admin from deleting themselves
    if (user._id.toString() === req.user.id) {
        return sendError(res, 400, 'You cannot delete your own account.');
    }

    await User.findByIdAndDelete(req.params.id);

    sendSuccess(res, 200, 'User deleted successfully');
});

/**
 * @desc    Approve a proctor account
 * @route   PATCH /api/v1/users/:id/approve
 * @access  Admin
 */
const approveProctor = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    if (user.role !== 'proctor') {
        return sendError(res, 400, 'Only proctor accounts require approval.');
    }

    if (user.isApproved) {
        return sendError(res, 400, 'This proctor is already approved.');
    }

    user.isApproved = true;
    await user.save({ validateBeforeSave: false });

    sendSuccess(res, 200, `Proctor ${user.name} has been approved successfully.`, user);
});

/**
 * @desc    Reject (revoke) a proctor account approval
 * @route   PATCH /api/v1/users/:id/reject
 * @access  Admin
 */
const rejectProctor = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return sendError(res, 404, 'User not found.');
    }

    if (user.role !== 'proctor') {
        return sendError(res, 400, 'Only proctor accounts can be rejected.');
    }

    user.isApproved = false;
    await user.save({ validateBeforeSave: false });

    sendSuccess(res, 200, `Proctor ${user.name} approval has been revoked.`, user);
});

module.exports = {
    getUsers,
    getUser,
    updateUser,
    deleteUser,
    approveProctor,
    rejectProctor,
};
