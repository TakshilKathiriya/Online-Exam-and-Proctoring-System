const express = require('express');
const router = express.Router();
const { getUsers, getUser, updateUser, deleteUser } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const { validateAdminUpdateUser } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');

// All routes require authentication + admin role
router.use(protect);
router.use(authorize(ROLES.ADMIN));

router.route('/').get(getUsers);
router.route('/:id').get(getUser).put(validateAdminUpdateUser, updateUser).delete(deleteUser);

module.exports = router;
