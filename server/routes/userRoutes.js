const express = require('express');
const router = express.Router();
const {
    getUsers,
    getUser,
    updateUser,
    deleteUser,
    approveProctor,
    rejectProctor,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const { validateAdminUpdateUser } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');

// All routes require authentication + admin role
router.use(protect);
router.use(authorize(ROLES.ADMIN));

// Root users collection
router.get('/', getUsers);

// Specific action sub-routes (placed BEFORE /:id to ensure clear route precedence)
router.patch('/:id/approve', approveProctor);
router.patch('/:id/reject', rejectProctor);

// Single user BY ID
router.route('/:id')
    .get(getUser)
    .put(validateAdminUpdateUser, updateUser)
    .delete(deleteUser);

module.exports = router;
