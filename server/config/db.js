const mongoose = require('mongoose');

/**
 * Seed single hardcoded admin user if not present
 */
const seedAdminUser = async () => {
  try {
    const User = require('../models/User');
    const { ROLES } = require('../utils/constants');

    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@bvmengineering.ac.in').toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
    const adminName = process.env.ADMIN_NAME || 'System Admin';

    let adminUser = await User.findOne({
      $or: [{ role: ROLES.ADMIN }, { email: adminEmail }],
    });

    if (!adminUser) {
      await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        role: ROLES.ADMIN,
        isActive: true,
        isVerified: true,
        isApproved: true,
      });
      console.log(`🔑 Single Admin created -> Email: ${adminEmail} | Password: ${adminPassword}`);
    } else {
      adminUser.name = adminName;
      adminUser.email = adminEmail;
      adminUser.password = adminPassword;
      adminUser.role = ROLES.ADMIN;
      adminUser.isActive = true;
      adminUser.isVerified = true;
      adminUser.isApproved = true;
      await adminUser.save();
      console.log(`🔑 Single Admin synced -> Email: ${adminEmail} | Password: ${adminPassword}`);
    }
  } catch (err) {
    console.error('Error seeding admin user:', err.message);
  }
};

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await seedAdminUser();
    return true;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
};

connectDB.disconnectDB = disconnectDB;

module.exports = connectDB;
