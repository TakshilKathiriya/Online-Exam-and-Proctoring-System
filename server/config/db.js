const mongoose = require('mongoose');

let mongod = null;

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
    return true;
  } catch (error) {
    console.log('Local MongoDB connection failed. Starting in-memory MongoDB server...');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      const conn = await mongoose.connect(uri);
      console.log(`In-memory MongoDB Connected: ${conn.connection.host}`);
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
