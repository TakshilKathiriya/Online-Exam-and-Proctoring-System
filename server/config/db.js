const mongoose = require('mongoose');

let mongod = null;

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
      });
      console.log(`🔑 Single Admin created -> Email: ${adminEmail} | Password: ${adminPassword}`);
    } else {
      adminUser.name = adminName;
      adminUser.email = adminEmail;
      adminUser.password = adminPassword;
      adminUser.role = ROLES.ADMIN;
      adminUser.isActive = true;
      await adminUser.save();
      console.log(`🔑 Single Admin synced -> Email: ${adminEmail} | Password: ${adminPassword}`);
    }
  } catch (err) {
    console.error('Error seeding admin user:', err.message);
  }
};

/**
 * Connect to MongoDB
 * @returns {boolean} Whether connection was successful
 */
const connectDB = async () => {
  try {
    // Try connecting to the configured MONGO_URI
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 2000, // Timeout quickly if MongoDB is not running
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await seedAdminUser();
    return true;
  } catch (error) {
    console.log('Local MongoDB connection failed. Starting in-memory MongoDB server...');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      const conn = await mongoose.connect(uri);
      console.log(`In-memory MongoDB Connected: ${conn.connection.host}`);
      await seedAdminUser();
      return true;
    } catch (memError) {
      console.error(`Failed to start in-memory MongoDB: ${memError.message}`);
      console.error('Server will start without database. Install and start MongoDB to enable full functionality.');
      return false;
    }
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
};

connectDB.disconnectDB = disconnectDB;

module.exports = connectDB;
