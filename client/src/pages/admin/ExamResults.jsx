import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth';
import examService from '../../services/examService';
import submissionService from '../../services/submissionService';
import Button from '../../components/common/Button';
import './ExamResults.css';

export default function ExamResults() {
    const { examId: routeExamId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [exams, setExams] = useState([]);
    const [selectedExamId, setSelectedExamId] = useState(routeExamId || '');
    const [examDetails, setExamDetails] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [filterResult, setFilterResult] = useState('all'); // all, pass, fail

    const isProctor = user?.role === 'proctor';
    const basePath = isProctor ? '/proctor' : '/admin';

    // ── 1. Load Exams List ───────────────────────────────────────────────────
    useEffect(() => {
        const fetchExams = async () => {
            try {
                const res = await examService.getExams();
                const examList = res.data || [];
                setExams(examList);
                if (!selectedExamId && examList.length > 0) {
                    setSelectedExamId(examList[0]._id);
                }
            } catch (err) {
                console.error('Failed to load exams:', err);
            }
        };
        fetchExams();
    }, [selectedExamId]);

    // ── 2. Load Submissions & Exam Details for Selected Exam ────────────────
    useEffect(() => {
        if (!selectedExamId) return;

        let isMounted = true;
        const fetchResults = async () => {
            setLoading(true);
            try {
                // Fetch exam info
                const examRes = await examService.getExamById(selectedExamId);
                if (isMounted) setExamDetails(examRes.data || null);

                // Fetch exam submissions
                const subsRes = await submissionService.getExamSubmissions(selectedExamId);
                if (isMounted) setSubmissions(subsRes.data || []);
            } catch (err) {
                toast.error('Failed to load exam submissions.');
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchResults();
        return () => { isMounted = false; };
    }, [selectedExamId]);

    // ── 3. Performance Analytics Calculations ────────────────────────────────
    const analytics = useMemo(() => {
        const submittedList = submissions.filter(s => s.status === 'submitted');
        const count = submittedList.length;

        if (count === 0) {
            return {
                totalSubmissions: submissions.length,
                submittedCount: 0,
                avgScore: 0,
                avgPercentage: 0,
                highestScore: 0,
                lowestScore: 0,
                passRate: 0,
                grades: { 'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 'C': 0, 'D': 0, 'F': 0 },
            };
        }

        const scores = submittedList.map(s => s.totalScore || 0);
        const maxMarks = examDetails?.totalMarks || 100;
        const passingMarks = examDetails?.passingMarks || 40;

        const totalScoreSum = scores.reduce((a, b) => a + b, 0);
        const avgScore = (totalScoreSum / count).toFixed(1);
        const avgPercentage = ((totalScoreSum / (count * maxMarks)) * 100).toFixed(1);
        const highestScore = Math.max(...scores);
        const lowestScore = Math.min(...scores);

        const passCount = submittedList.filter(s => (s.totalScore || 0) >= passingMarks).length;
        const passRate = Math.round((passCount / count) * 100);

        const grades = { 'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 'C': 0, 'D': 0, 'F': 0 };
        submittedList.forEach(s => {
            const letter = s.gradeLetter || 'F';
            if (grades[letter] !== undefined) grades[letter] += 1;
            else grades['F'] += 1;
        });

        return {
            totalSubmissions: submissions.length,
            submittedCount: count,
            avgScore,
            avgPercentage,
            highestScore,
            lowestScore,
            passRate,
            grades,
        };
    }, [submissions, examDetails]);

    // ── 4. Ranked and Filtered Submissions ────────────────────────────────────
    const rankedSubmissions = useMemo(() => {
        // Sort submitted first by score desc, then pending
        const sorted = [...submissions].sort((a, b) => {
            if (a.status !== 'submitted' && b.status === 'submitted') return 1;
            if (a.status === 'submitted' && b.status !== 'submitted') return -1;
            return (b.totalScore || 0) - (a.totalScore || 0);
        });

        const passingMarks = examDetails?.passingMarks || 40;

        return sorted.filter(s => {
            const studentName = s.studentId?.name?.toLowerCase() || '';
            const studentEmail = s.studentId?.email?.toLowerCase() || '';
            const q = searchTerm.toLowerCase();
            const matchesSearch = !q || studentName.includes(q) || studentEmail.includes(q);

            if (!matchesSearch) return false;

            const isPassed = (s.totalScore || 0) >= passingMarks;
            if (filterResult === 'pass') return isPassed && s.status === 'submitted';
            if (filterResult === 'fail') return !isPassed && s.status === 'submitted';

            return true;
        });
    }, [submissions, examDetails, searchTerm, filterResult]);

    // ── 5. Export CSV Utility ────────────────────────────────────────────────
    const handleExportCSV = () => {
        if (submissions.length === 0) {
            toast.error('No submissions available to export.');
            return;
        }

        const maxMarks = examDetails?.totalMarks || 100;
        const passingMarks = examDetails?.passingMarks || 40;

        const headers = ['Rank', 'Student Name', 'Student Email', 'Score', 'Total Marks', 'Percentage', 'Grade', 'Result', 'Violations', 'Submitted Date'];
        const rows = rankedSubmissions.map((s, idx) => {
            const student = s.studentId || {};
            const isPassed = (s.totalScore || 0) >= passingMarks;
            const violationsTotal = (s.tabSwitchCount || 0) + (s.fullscreenExitCount || 0) + (s.noFaceCount || 0);
            return [
                idx + 1,
                `"${student.name || 'Unknown'}"`,
                `"${student.email || '—'}"`,
                s.totalScore ?? 0,
                maxMarks,
                `${s.percentage || 0}%`,
                s.gradeLetter || '—',
                s.status === 'submitted' ? (isPassed ? 'PASS' : 'FAIL') : 'PENDING',
                violationsTotal,
                s.submittedAt ? new Date(s.submittedAt).toISOString() : '—',
            ].join(',');
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const filename = `exam_results_${examDetails?.code || 'exam'}_${new Date().toISOString().slice(0, 10)}.csv`;
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(`Exported ${rankedSubmissions.length} rows to ${filename}`);
    };

    const maxMarks = examDetails?.totalMarks || 100;
    const passingMarks = examDetails?.passingMarks || 40;

    return (
        <div className="er-root" id="exam-results-page">
            {/* Header */}
            <div className="er-header">
                <div>
                    <h1 className="er-title">Exam Results & Class Analytics</h1>
                    <p className="er-subtitle">
                        Comprehensive performance overview, student rankings, and grading distribution.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate(`${basePath}/exams`)}>
                    Back to Exams
                </Button>
            </div>

            {/* Exam Selector & Actions Toolbar */}
            <div className="er-controls">
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-secondary)' }} htmlFor="er-exam-select">
                    Selected Exam:
                </label>
                <select
                    id="er-exam-select"
                    className="er-select"
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                >
                    {exams.map(e => (
                        <option key={e._id} value={e._id}>
                            {e.title} ({e.subject || e.code || 'Exam'})
                        </option>
                    ))}
                </select>

                <button className="er-export-btn" onClick={handleExportCSV}>
                    Export to CSV
                </button>
            </div>

            {/* Class KPI Metric Cards */}
            <div className="er-stats-grid">
                <div className="er-stat-card">
                    <span className="er-stat-label">Total Submissions</span>
                    <span className="er-stat-value" style={{ color: 'var(--text-primary)' }}>
                        {analytics.submittedCount} / {analytics.totalSubmissions}
                    </span>
                </div>
                <div className="er-stat-card">
                    <span className="er-stat-label">Average Score</span>
                    <span className="er-stat-value" style={{ color: '#60a5fa' }}>
                        {analytics.avgScore} <small style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>/ {maxMarks}</small>
                    </span>
                </div>
                <div className="er-stat-card">
                    <span className="er-stat-label">Pass Rate</span>
                    <span className="er-stat-value" style={{ color: analytics.passRate >= 70 ? '#4ade80' : '#fbbf24' }}>
                        {analytics.passRate}%
                    </span>
                </div>
                <div className="er-stat-card">
                    <span className="er-stat-label">Highest Score</span>
                    <span className="er-stat-value" style={{ color: '#4ade80' }}>
                        {analytics.highestScore}
                    </span>
                </div>
                <div className="er-stat-card">
                    <span className="er-stat-label">Lowest Score</span>
                    <span className="er-stat-value" style={{ color: '#f87171' }}>
                        {analytics.lowestScore}
                    </span>
                </div>
            </div>

            {/* Grade Distribution Bar */}
            <div className="er-grade-strip">
                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)' }}>
                    Grade Distribution:
                </span>
                <div className="er-grade-pills">
                    {Object.entries(analytics.grades).map(([grade, count]) => {
                        const isPass = grade !== 'F';
                        return (
                            <span
                                key={grade}
                                className="er-grade-pill"
                                style={{
                                    background: isPass ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                    color: isPass ? '#4ade80' : '#f87171',
                                    border: `1px solid ${isPass ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`
                                }}
                            >
                                <span>{grade}:</span>
                                <strong>{count}</strong>
                            </span>
                        );
                    })}
                </div>
            </div>

            {/* Student Rankings & Detailed Results Table */}
            <div className="er-table-card">
                <div className="er-table-toolbar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                            Ranked Submissions ({rankedSubmissions.length})
                        </span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <select
                            className="er-select"
                            style={{ minWidth: '130px', padding: '0.35rem 0.65rem' }}
                            value={filterResult}
                            onChange={e => setFilterResult(e.target.value)}
                        >
                            <option value="all">All Results</option>
                            <option value="pass">Passed Only</option>
                            <option value="fail">Failed Only</option>
                        </select>

                        <input
                            type="text"
                            className="er-select"
                            style={{ minWidth: '200px', padding: '0.35rem 0.65rem' }}
                            placeholder="Search student..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="er-table-wrapper">
                    <table className="er-table">
                        <thead>
                            <tr>
                                <th style={{ width: '60px' }}>Rank</th>
                                <th>Student</th>
                                <th>Score</th>
                                <th>Percentage</th>
                                <th>Grade</th>
                                <th>Status</th>
                                <th>Violations</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                                        Loading results...
                                    </td>
                                </tr>
                            ) : rankedSubmissions.length === 0 ? (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                                        No student submissions found.
                                    </td>
                                </tr>
                            ) : (
                                rankedSubmissions.map((sub, idx) => {
                                    const student = sub.studentId || {};
                                    const isSubmitted = sub.status === 'submitted';
                                    const isPassed = (sub.totalScore || 0) >= passingMarks;
                                    const violationsTotal = (sub.tabSwitchCount || 0) + (sub.fullscreenExitCount || 0) + (sub.noFaceCount || 0);

                                    let rankClass = '';
                                    if (idx === 0) rankClass = 'er-rank-1';
                                    else if (idx === 1) rankClass = 'er-rank-2';
                                    else if (idx === 2) rankClass = 'er-rank-3';

                                    return (
                                        <tr key={sub._id}>
                                            <td>
                                                <span className={`er-rank-pill ${rankClass}`}>
                                                    {idx + 1}
                                                </span>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: '600', color: 'var(--text-primary)' }}>
                                                    {student.name || 'Unknown Student'}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    {student.email || '—'}
                                                </div>
                                            </td>
                                            <td>
                                                <span style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--text-primary)' }}>
                                                    {sub.totalScore ?? 0}
                                                </span>
                                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    {' '}/ {maxMarks}
                                                </span>
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <span style={{ fontWeight: '600' }}>{sub.percentage || 0}%</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span style={{
                                                    fontWeight: '700',
                                                    padding: '0.2rem 0.5rem',
                                                    borderRadius: '6px',
                                                    background: isPassed ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                                    color: isPassed ? '#4ade80' : '#f87171',
                                                    border: `1px solid ${isPassed ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                                                }}>
                                                    {sub.gradeLetter || '—'}
                                                </span>
                                            </td>
                                            <td>
                                                {isSubmitted ? (
                                                    <span style={{ color: isPassed ? '#4ade80' : '#f87171', fontWeight: '700', fontSize: '0.8rem' }}>
                                                        {isPassed ? 'PASSED' : 'FAILED'}
                                                    </span>
                                                ) : (
                                                    <span style={{ color: '#fbbf24', fontSize: '0.8rem', fontWeight: '600' }}>
                                                        IN PROGRESS
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span style={{
                                                    color: violationsTotal > 0 ? '#f87171' : 'var(--text-secondary)',
                                                    fontWeight: violationsTotal > 0 ? '700' : 'normal',
                                                    fontSize: '0.85rem'
                                                }}>
                                                    {violationsTotal} incident{violationsTotal !== 1 ? 's' : ''}
                                                </span>
                                            </td>
                                            <td>
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => navigate(`${basePath}/exams/${selectedExamId}/submissions`)}
                                                >
                                                    Review Answers
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
