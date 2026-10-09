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


// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Sanitize request data against NoSQL query injection (Express 5 compatible)
const mongoSanitize = require('express-mongo-sanitize');
app.use((req, res, next) => {
    if (req.body) mongoSanitize.sanitize(req.body);
    if (req.params) mongoSanitize.sanitize(req.params);
    if (req.query) mongoSanitize.sanitize(req.query);
    next();
});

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
const submissionRoutes = require('./routes/submissionRoutes');
const violationRoutes = require('./routes/violationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

// Mount routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/exams', examRoutes);
app.use('/api/v1/submissions', submissionRoutes);
app.use('/api/v1/violations', violationRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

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
    // Connect to MongoDB (non-blocking -- server starts even if DB is down)
    const dbConnected = await connectDB();

    const server = app.listen(PORT, () => {
        console.log(`\n Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        console.log(` Health check: http://localhost:${PORT}/api/v1/health\n`);
    });

    // Initialize Socket.io
    const { Server } = require('socket.io');
    const jwt = require('jsonwebtoken');
    const io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_URL || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true,
        },
    });

    // Authenticate socket connections
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token ||
            socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
            socket.handshake.headers?.cookie?.split('; ')?.find(c => c.startsWith('token='))?.split('=')[1];

        if (!token) {
            // Allow in development if needed, but flag as unauthenticated
            if (process.env.NODE_ENV === 'development') {
                return next();
            }
            return next(new Error('Authentication error: token required'));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded;
            next();
        } catch (err) {
            if (process.env.NODE_ENV === 'development') {
                return next();
            }
            return next(new Error('Authentication error: invalid token'));
        }
    });

    // Socket.io connection logic
    io.on('connection', (socket) => {
        console.log(`Socket connected: ${socket.id} (${socket.user?.role || 'guest'})`);

        socket.on('join_exam_room', ({ examId, role }) => {
            if (examId) {
                socket.join(`exam_${examId}`);
                socket.currentExamId = examId;
                console.log(`${role || socket.user?.role} joined room exam_${examId}`);
                // Notify proctors that a participant has joined
                if (role === 'student' || socket.user?.role === 'student') {
                    socket.to(`exam_${examId}`).emit('student_status_update', {
                        examId,
                        studentId: socket.user?.id || socket.user?._id,
                        status: 'active',
                        socketId: socket.id,
                        lastSeen: new Date(),
                    });
                }
            }
        });

        socket.on('leave_exam_room', ({ examId }) => {
            if (examId) {
                socket.leave(`exam_${examId}`);
                socket.currentExamId = null;
                console.log(`Left room exam_${examId}`);
            }
        });

        socket.on('student_heartbeat', (data) => {
            if (data?.examId) {
                socket.to(`exam_${data.examId}`).emit('student_status_update', {
                    ...data,
                    socketId: socket.id,
                    lastSeen: new Date(),
                });
            }
        });

        socket.on('proctor_send_warning', ({ examId, studentId, message }) => {
            if (examId) {
                io.to(`exam_${examId}`).emit('proctor_warning', {
                    examId,
                    studentId,
                    message,
                    timestamp: new Date(),
                });
            }
        });

        socket.on('proctor_force_submit', ({ examId, studentId, submissionId, reason }) => {
            if (examId) {
                io.to(`exam_${examId}`).emit('force_submit_command', {
                    examId,
                    studentId,
                    submissionId,
                    reason: reason || 'force_submitted_by_proctor',
                });
            }
        });

        socket.on('new_violation', (violationData) => {
            // Broadcast to all clients in the exam room (proctors)
            io.to(`exam_${violationData.examId}`).emit('violation_alert', violationData);
        });

        socket.on('disconnect', () => {
            console.log(`Socket disconnected: ${socket.id}`);
            if (socket.currentExamId) {
                io.to(`exam_${socket.currentExamId}`).emit('student_disconnected', {
                    studentId: socket.user?.id || socket.user?._id,
                    socketId: socket.id,
                });
            }
        });
    });

    // Start background exam lifecycle updater only if DB connected
    if (dbConnected) {
        const { initExamLifecycleCron } = require('./utils/examLifecycle');
        initExamLifecycleCron(30000);
    } else {
        console.warn('Exam lifecycle cron skipped -- database is not connected.');
    }
};

// Global safety nets to prevent silent crashes
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    // Allow the process to stay alive for non-fatal errors in development
    if (process.env.NODE_ENV !== 'development') {
        process.exit(1);
    }
});

startServer();

module.exports = app;

