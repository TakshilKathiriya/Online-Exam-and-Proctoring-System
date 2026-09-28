const Exam = require('../models/Exam');
const { EXAM_STATUS } = require('./constants');

/**
 * Automatically update exam statuses according to schedule:
 * - DRAFT exams are not altered.
 * - PUBLISHED exams become ACTIVE once startTime has arrived.
 * - PUBLISHED or ACTIVE exams become COMPLETED once endTime has passed.
 */
const updateExamStatuses = async () => {
    try {
        const now = new Date();

        // 1. Transition PUBLISHED -> ACTIVE when startTime <= now and endTime > now
        const activatedResult = await Exam.updateMany(
            {
                status: EXAM_STATUS.PUBLISHED,
                startTime: { $lte: now },
                endTime: { $gt: now },
            },
            {
                $set: { status: EXAM_STATUS.ACTIVE }
            }
        );

        // 2. Transition PUBLISHED or ACTIVE -> COMPLETED when endTime <= now
        const completedResult = await Exam.updateMany(
            {
                status: { $in: [EXAM_STATUS.PUBLISHED, EXAM_STATUS.ACTIVE] },
                endTime: { $lte: now },
            },
            {
                $set: { status: EXAM_STATUS.COMPLETED }
            }
        );

        if (activatedResult.modifiedCount > 0 || completedResult.modifiedCount > 0) {
            console.log(`[ExamLifecycle] Updated: ${activatedResult.modifiedCount} activated, ${completedResult.modifiedCount} completed.`);
        }
    } catch (err) {
        console.error('[ExamLifecycle] Error updating exam statuses:', err.message);
    }
};

/**
 * Initialize periodic lifecycle cron/timer (checks every 30 seconds)
 */
const initExamLifecycleCron = (intervalMs = 30000) => {
    // Initial run immediately
    updateExamStatuses();
    // Schedule periodic execution
    const intervalId = setInterval(updateExamStatuses, intervalMs);
    return intervalId;
};

module.exports = {
    updateExamStatuses,
    initExamLifecycleCron,
};
