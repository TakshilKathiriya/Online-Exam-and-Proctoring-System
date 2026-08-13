const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const { globalLimiter } = require('./middleware/rateLimiter');
const { sendSuccess } = require('./utils/apiResponse');

// Initialize Express app
const app = express();

// --------------- Middleware ---------------

// Security headers
app.use(helmet());

// CORS configuration
const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
    cors({
        origin: (origin, callback) => {
            // Allow requests with no origin (server-to-server, curl, Postman)
            if (!origin) return callback(null, true);

            if (process.env.NODE_ENV === 'development') {
                // In development: allow any localhost / 127.0.0.1 port
                // Vite increments ports (5173 → 5174 → 5175 ...) if the default is busy
                const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
                if (isLocalhost) return callback(null, true);
            }

            // In production: strictly check against CLIENT_URL
            if (origin === allowedOrigin) return callback(null, true);

            callback(new Error(`CORS: origin '${origin}' not allowed`));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    })
);


// Rate limiting (global)
app.use(globalLimiter);

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Cookie parser
app.use(cookieParser());

// Request logging (dev only)
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Static files (for uploads)
app.use('/uploads', express.static('uploads'));

// --------------- Routes ---------------

// Health check
app.get('/api/v1/health', (req, res) => {
    const mongoose = require('mongoose');
    const dbConnected = mongoose.connection.readyState === 1;

    sendSuccess(res, 200, 'Server is running', {
        status: 'healthy',
        database: dbConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
    });
});

// Route imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const examRoutes = require('./routes/examRoutes');

// Mount routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/exams', examRoutes);

// Future route mounts (Tasks 4+)
// app.use('/api/v1/exams', examRoutes);
// app.use('/api/v1/submissions', submissionRoutes);
// app.use('/api/v1/violations', violationRoutes);
// app.use('/api/v1/analytics', analyticsRoutes);

// 404 handler for undefined routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
});

// Global error handler (must be last)
app.use(errorHandler);

// --------------- Server Startup ---------------

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    // Connect to MongoDB (non-blocking — server starts even if DB is down)
    await connectDB();

    app.listen(PORT, () => {
        console.log(`\n Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        console.log(` Health check: http://localhost:${PORT}/api/v1/health\n`);
    });
};

startServer();

module.exports = app;
