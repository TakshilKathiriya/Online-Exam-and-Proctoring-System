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
      console.log(`Initial Admin user initialized for ${adminEmail}`);
    } else {
      adminUser.name = adminName;
      adminUser.role = ROLES.ADMIN;
      adminUser.isActive = true;
      adminUser.isVerified = true;
      adminUser.isApproved = true;
      await adminUser.save();
      console.log(`Admin account verified for ${adminEmail}`);
    }
  } catch (err) {
    console.error('Error seeding admin user:', err.message);
  }
};

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 2000;

const connectDB = async () => {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const conn = await mongoose.connect(process.env.MONGO_URI);
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      await seedAdminUser();
      return true;
    } catch (error) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
      console.error(
        `MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed: ${error.message}`
      );
      if (attempt < MAX_RETRIES) {
        console.log(`Retrying in ${delay / 1000}s...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  console.error(
    'All MongoDB connection attempts exhausted. Server will run without database connectivity.'
  );
  return false;
};

// Log reconnection / disconnection events
mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected. Mongoose will attempt automatic reconnection.');
});

mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected successfully.');
});

const disconnectDB = async () => {
  await mongoose.disconnect();
};

connectDB.disconnectDB = disconnectDB;

module.exports = connectDB;
