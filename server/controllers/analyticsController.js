const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const User = require('../models/User');
const Exam = require('../models/Exam');
const Submission = require('../models/Submission');
const Violation = require('../models/Violation');
const { ROLES, EXAM_STATUS, SUBMISSION_STATUS } = require('../utils/constants');

// ---------------------------------------------------------------------------
// GET /api/v1/analytics/admin
// Role: admin only
// Returns system-wide aggregate stats
// ---------------------------------------------------------------------------
const getAdminAnalytics = asyncHandler(async (req, res) => {
    const [
        totalStudents,
        totalProctors,
        totalAdmins,
        totalExams,
        publishedExams,
        activeExams,
        completedExams,
        totalSubmissions,
        submittedSubmissions,
        violationCount,
        unreviewedViolationCount,
    ] = await Promise.all([
        User.countDocuments({ role: ROLES.STUDENT, isActive: true }),
        User.countDocuments({ role: ROLES.PROCTOR, isActive: true }),
        User.countDocuments({ role: ROLES.ADMIN, isActive: true }),
        Exam.countDocuments(),
        Exam.countDocuments({ status: EXAM_STATUS.PUBLISHED }),
        Exam.countDocuments({ status: EXAM_STATUS.ACTIVE }),
        Exam.countDocuments({ status: EXAM_STATUS.COMPLETED }),
        Submission.countDocuments(),
        Submission.countDocuments({ status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] } }),
        Violation.countDocuments(),
        Violation.countDocuments({ reviewed: false }),
    ]);

    // Pass rate from submitted submissions where percentage >= 40
    const passedCount = await Submission.countDocuments({
        status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] },
        $expr: {
            $gte: [
                { $ifNull: ['$overriddenPercentage', '$percentage'] },
                40
            ]
        }
    });

    const passRate = submittedSubmissions > 0
        ? Math.round((passedCount / submittedSubmissions) * 100)
        : 0;

    // Average score across all submitted submissions
    const scoreAgg = await Submission.aggregate([
        { $match: { status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] } } },
        {
            $group: {
                _id: null,
                avgPct: {
                    $avg: {
                        $ifNull: ['$overriddenPercentage', '$percentage']
                    }
                }
            }
        }
    ]);
    const avgScore = scoreAgg.length > 0 ? Math.round(scoreAgg[0].avgPct) : 0;

    // Violation type breakdown
    const violationBreakdown = await Violation.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
    ]);

    // Recent registrations (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentRegistrations = await User.countDocuments({ createdAt: { $gte: sevenDaysAgo } });

    // Exam creation trend — last 6 months grouped by month
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const examTrend = await Exam.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        {
            $group: {
                _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
                count: { $sum: 1 }
            }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Submission trend — last 6 months
    const submissionTrend = await Submission.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        {
            $group: {
                _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
                count: { $sum: 1 }
            }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    return sendSuccess(res, 200, 'Admin analytics fetched', {
        users: {
            totalStudents,
            totalProctors,
            totalAdmins,
            total: totalStudents + totalProctors + totalAdmins,
            recentRegistrations,
        },
        exams: {
            total: totalExams,
            published: publishedExams,
            active: activeExams,
            completed: completedExams,
            draft: totalExams - publishedExams - activeExams - completedExams,
        },
        submissions: {
            total: totalSubmissions,
            submitted: submittedSubmissions,
            passRate,
            avgScore,
        },
        violations: {
            total: violationCount,
            unreviewed: unreviewedViolationCount,
            breakdown: violationBreakdown,
        },
        trends: {
            exams: examTrend,
            submissions: submissionTrend,
        },
    });
});

// ---------------------------------------------------------------------------
// GET /api/v1/analytics/proctor
// Role: proctor only — scoped to their own exams
// ---------------------------------------------------------------------------
const getProctorAnalytics = asyncHandler(async (req, res) => {
    const proctorId = req.user._id;

    // All exams by this proctor
    const exams = await Exam.find({ createdBy: proctorId }).select('_id status title').lean();
    const examIds = exams.map(e => e._id);

    const [
        totalExams,
        activeExams,
        completedExams,
        totalSubmissions,
        violationCount,
        unreviewedViolations,
    ] = await Promise.all([
        Exam.countDocuments({ createdBy: proctorId }),
        Exam.countDocuments({ createdBy: proctorId, status: EXAM_STATUS.ACTIVE }),
        Exam.countDocuments({ createdBy: proctorId, status: EXAM_STATUS.COMPLETED }),
        examIds.length > 0 ? Submission.countDocuments({ examId: { $in: examIds } }) : 0,
        examIds.length > 0 ? Violation.countDocuments({ examId: { $in: examIds } }) : 0,
        examIds.length > 0 ? Violation.countDocuments({ examId: { $in: examIds }, reviewed: false }) : 0,
    ]);

    // Pass rate for this proctor's exams
    const submittedSubs = examIds.length > 0
        ? await Submission.countDocuments({
            examId: { $in: examIds },
            status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] }
          })
        : 0;

    const passedSubs = examIds.length > 0
        ? await Submission.countDocuments({
            examId: { $in: examIds },
            status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] },
            $expr: { $gte: [{ $ifNull: ['$overriddenPercentage', '$percentage'] }, 40] }
          })
        : 0;

    const passRate = submittedSubs > 0 ? Math.round((passedSubs / submittedSubs) * 100) : 0;

    // Average score
    const scoreAgg = examIds.length > 0
        ? await Submission.aggregate([
            {
                $match: {
                    examId: { $in: examIds },
                    status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] }
                }
            },
            {
                $group: {
                    _id: null,
                    avgPct: { $avg: { $ifNull: ['$overriddenPercentage', '$percentage'] } }
                }
            }
        ])
        : [];

    const avgScore = scoreAgg.length > 0 ? Math.round(scoreAgg[0].avgPct) : 0;

    // Violation type breakdown for this proctor's exams
    const violationBreakdown = examIds.length > 0
        ? await Violation.aggregate([
            { $match: { examId: { $in: examIds } } },
            { $group: { _id: '$type', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
          ])
        : [];

    // Per-exam submission counts
    const perExamStats = examIds.length > 0
        ? await Submission.aggregate([
            { $match: { examId: { $in: examIds } } },
            { $group: { _id: '$examId', count: { $sum: 1 }, avgPct: { $avg: { $ifNull: ['$overriddenPercentage', '$percentage'] } } } }
          ])
        : [];

    return sendSuccess(res, 200, 'Proctor analytics fetched', {
        exams: {
            total: totalExams,
            active: activeExams,
            completed: completedExams,
            draft: totalExams - activeExams - completedExams,
        },
        submissions: {
            total: totalSubmissions,
            submitted: submittedSubs,
            passRate,
            avgScore,
        },
        violations: {
            total: violationCount,
            unreviewed: unreviewedViolations,
            breakdown: violationBreakdown,
        },
        perExamStats,
    });
});

// ---------------------------------------------------------------------------
// GET /api/v1/analytics/student
// Role: student only — scoped to their own submissions
// ---------------------------------------------------------------------------
const getStudentAnalytics = asyncHandler(async (req, res) => {
    const studentId = req.user._id;

    const submissions = await Submission.find({ studentId })
        .populate('examId', 'title subject totalMarks passingMarks startTime endTime duration status')
        .lean();

    const submitted = submissions.filter(s =>
        [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED].includes(s.status)
    );
    const published = submitted.filter(s => s.resultsPublished);

    const completedCount = submitted.length;
    const publishedCount = published.length;

    // Average score across published results
    const avgScore = publishedCount > 0
        ? Math.round(published.reduce((sum, s) => sum + (s.overriddenPercentage ?? s.percentage ?? 0), 0) / publishedCount)
        : null;

    // Best score
    const bestScore = publishedCount > 0
        ? Math.max(...published.map(s => s.overriddenPercentage ?? s.percentage ?? 0))
        : null;

    // Total violations (integrity index)
    const totalViolations = submissions.reduce((sum, s) =>
        sum + (s.tabSwitchCount || 0) + (s.fullscreenExitCount || 0) + (s.noFaceCount || 0) + (s.multipleFaceCount || 0) + (s.copyPasteCount || 0)
    , 0);

    // Score trajectory — last 10 published results sorted by submittedAt
    const scoreTrajectory = published
        .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))
        .slice(-10)
        .map(s => ({
            examTitle: s.examId?.title || 'Exam',
            subject: s.examId?.subject || '',
            percentage: s.overriddenPercentage ?? s.percentage ?? 0,
            grade: s.overriddenGradeLetter || s.gradeLetter || '',
            submittedAt: s.submittedAt,
        }));

    // Upcoming exams (published/active, not yet taken)
    const takenExamIds = submissions.map(s => s.examId?._id?.toString() || s.examId?.toString()).filter(Boolean);
    const now = new Date();
    const upcomingExams = await Exam.find({
        status: { $in: [EXAM_STATUS.PUBLISHED, EXAM_STATUS.ACTIVE] },
        endTime: { $gte: now },
        _id: { $nin: takenExamIds }
    }).select('title subject duration startTime endTime status').sort({ startTime: 1 }).limit(5).lean();

    // Grade distribution
    const gradeDistribution = {};
    published.forEach(s => {
        const g = s.overriddenGradeLetter || s.gradeLetter || 'N/A';
        gradeDistribution[g] = (gradeDistribution[g] || 0) + 1;
    });

    return sendSuccess(res, 200, 'Student analytics fetched', {
        summary: {
            completedExams: completedCount,
            publishedResults: publishedCount,
            avgScore,
            bestScore,
            totalViolations,
            upcomingCount: upcomingExams.length,
        },
        scoreTrajectory,
        gradeDistribution,
        upcomingExams,
    });
});

// ---------------------------------------------------------------------------
// GET /api/v1/analytics/exam/:examId
// Role: proctor (own exam) or admin
// Per-exam analytics: score distribution, pass/fail, avg time, violations
// ---------------------------------------------------------------------------
const getExamAnalytics = asyncHandler(async (req, res) => {
    const { examId } = req.params;

    // Authorization check: proctor can only access their own exam
    const exam = await Exam.findById(examId).populate('createdBy', 'name email').lean();
    if (!exam) {
        return sendError(res, 404, 'Exam not found.');
    }

    if (req.user.role === ROLES.PROCTOR && exam.createdBy._id.toString() !== req.user._id.toString()) {
        return sendError(res, 403, 'You are not authorized to view analytics for this exam.');
    }

    const submissions = await Submission.find({
        examId,
        status: { $in: [SUBMISSION_STATUS.SUBMITTED, SUBMISSION_STATUS.GRADED, SUBMISSION_STATUS.REVIEWED] }
    }).populate('studentId', 'name email').lean();

    const totalSubmissions = submissions.length;
    const passingPct = exam.passingMarks && exam.totalMarks
        ? Math.round((exam.passingMarks / exam.totalMarks) * 100)
        : 40;

    const passed = submissions.filter(s => (s.overriddenPercentage ?? s.percentage ?? 0) >= passingPct);
    const failed = submissions.length - passed.length;
    const passRate = totalSubmissions > 0 ? Math.round((passed.length / totalSubmissions) * 100) : 0;

    const avgScore = totalSubmissions > 0
        ? Math.round(submissions.reduce((sum, s) => sum + (s.overriddenPercentage ?? s.percentage ?? 0), 0) / totalSubmissions)
        : 0;

    const avgTimeSpent = totalSubmissions > 0
        ? Math.round(submissions.reduce((sum, s) => sum + (s.timeSpent || 0), 0) / totalSubmissions)
        : 0;

    // Score distribution in 10% buckets
    const buckets = Array.from({ length: 10 }, (_, i) => ({
        range: `${i * 10}-${(i + 1) * 10}%`,
        count: 0,
    }));
    submissions.forEach(s => {
        const pct = s.overriddenPercentage ?? s.percentage ?? 0;
        const bucketIdx = Math.min(9, Math.floor(pct / 10));
        buckets[bucketIdx].count += 1;
    });

    // Grade letter distribution
    const gradeDistribution = {};
    submissions.forEach(s => {
        const g = s.overriddenGradeLetter || s.gradeLetter || 'N/A';
        gradeDistribution[g] = (gradeDistribution[g] || 0) + 1;
    });

    // Violation stats for this exam
    const violations = await Violation.find({ examId }).lean();
    const violationBreakdown = {};
    violations.forEach(v => {
        violationBreakdown[v.type] = (violationBreakdown[v.type] || 0) + 1;
    });

    const avgTabSwitches = totalSubmissions > 0
        ? +(submissions.reduce((s, sub) => s + (sub.tabSwitchCount || 0), 0) / totalSubmissions).toFixed(1)
        : 0;
    const avgFaceViolations = totalSubmissions > 0
        ? +(submissions.reduce((s, sub) => s + (sub.noFaceCount || 0) + (sub.multipleFaceCount || 0), 0) / totalSubmissions).toFixed(1)
        : 0;

    // Top violators (sorted by total violation count)
    const violatorList = submissions
        .map(s => ({
            studentId: s.studentId?._id,
            name: s.studentId?.name || 'Unknown',
            email: s.studentId?.email || '',
            violations: (s.tabSwitchCount || 0) + (s.fullscreenExitCount || 0) + (s.noFaceCount || 0) + (s.multipleFaceCount || 0) + (s.copyPasteCount || 0),
            percentage: s.overriddenPercentage ?? s.percentage ?? 0,
        }))
        .sort((a, b) => b.violations - a.violations)
        .slice(0, 10);

    return sendSuccess(res, 200, 'Exam analytics fetched', {
        exam: {
            _id: exam._id,
            title: exam.title,
            subject: exam.subject,
            code: exam.code,
            duration: exam.duration,
            totalMarks: exam.totalMarks,
            passingMarks: exam.passingMarks,
            status: exam.status,
            createdBy: exam.createdBy,
            startTime: exam.startTime,
            endTime: exam.endTime,
        },
        submissions: {
            total: totalSubmissions,
            passed: passed.length,
            failed,
            passRate,
            avgScore,
            avgTimeSpent,
        },
        scoreDistribution: buckets,
        gradeDistribution,
        violations: {
            total: violations.length,
            breakdown: violationBreakdown,
            avgTabSwitches,
            avgFaceViolations,
        },
        topViolators: violatorList,
    });
});

module.exports = {
    getAdminAnalytics,
    getProctorAnalytics,
    getStudentAnalytics,
    getExamAnalytics,
};
