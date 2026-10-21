import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import violationService from '../../services/violationService';
import examService from '../../services/examService';
import Button from '../../components/common/Button';
import { downloadViolationAuditPDF } from '../../services/pdfService';
import './ViolationLogs.css';

export default function ViolationLogs() {
    const navigate = useNavigate();

    const [violations, setViolations] = useState([]);
    const [exams, setExams] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);
    const [loading, setLoading] = useState(true);

    // Filters
    const [selectedExam, setSelectedExam] = useState('');
    const [selectedType, setSelectedType] = useState('all');
    const [selectedSeverity, setSelectedSeverity] = useState('all');
    const [selectedReviewed, setSelectedReviewed] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    // Modal state
    const [detailModalItem, setDetailModalItem] = useState(null);

    // ── Load Exams for filter dropdown ─────────────────────────────────────────
    useEffect(() => {
        const fetchExams = async () => {
            try {
                const res = await examService.getExams();
                setExams(res.data || []);
            } catch (err) {
                console.error('Failed to load exams list for filter:', err);
            }
        };
        fetchExams();
    }, []);

    // ── Fetch Violations from Backend ─────────────────────────────────────────
    const fetchViolations = useCallback(async () => {
        setLoading(true);
        try {
            const params = { page, limit: 15 };
            if (selectedExam) params.examId = selectedExam;
            if (selectedType !== 'all') params.type = selectedType;
            if (selectedSeverity !== 'all') params.severity = selectedSeverity;
            if (selectedReviewed !== 'all') params.reviewed = selectedReviewed === 'true';

            const res = await violationService.getAllViolations(params);
            const data = res.data?.data || res.data || {};
            setViolations(data.violations || []);
            setTotal(data.total || 0);
            setPages(data.pages || 1);
        } catch (err) {
            toast.error('Failed to load violation audit logs.');
        } finally {
            setLoading(false);
        }
    }, [page, selectedExam, selectedType, selectedSeverity, selectedReviewed]);

    useEffect(() => {
        fetchViolations();
    }, [fetchViolations]);

    // ── Review Action ─────────────────────────────────────────────────────────
    const handleReviewViolation = async (id) => {
        try {
            await violationService.reviewViolation(id);
            toast.success('Violation marked as reviewed.');
            setViolations(prev =>
                prev.map(v => v._id === id ? { ...v, reviewed: true } : v)
            );
            if (detailModalItem && detailModalItem._id === id) {
                setDetailModalItem(prev => ({ ...prev, reviewed: true }));
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to review violation.');
        }
    };

    const handleDownloadAuditPDF = () => {
        const examMeta = selectedExam
            ? exams.find(e => e._id === selectedExam) || {}
            : {};
        const title = examMeta.title || 'All Exams';
        try {
            downloadViolationAuditPDF(filteredViolations, title, {
                subject: examMeta.subject,
                code: examMeta.code,
            });
        } catch (err) {
            toast.error('Failed to generate audit PDF. Please try again.');
        }
    };

    // ── Formatters ────────────────────────────────────────────────────────────
    const formatTypeLabel = (type) => {
        switch (type) {
            case 'tab_switch': return 'Tab Switch';
            case 'no_face': return 'No Face Detected';
            case 'multiple_faces': return 'Multiple Faces';
            case 'fullscreen_exit': return 'Fullscreen Exit';
            case 'copy_paste': return 'Copy / Paste';
            case 'devtools_open': return 'DevTools Opened';
            default: return type ? type.replace('_', ' ') : 'Violation';
        }
    };

    const getSnapshotUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:')) return url;
        const baseUrl = import.meta.env.VITE_API_URL
            ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, '')
            : 'http://localhost:5000';
        return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    const unreviewedCount = violations.filter(v => !v.reviewed).length;
    const criticalCount = violations.filter(v => v.severity === 'critical' || v.severity === 'high').length;

    // Filter by search term on client (student name or email)
    const filteredViolations = violations.filter(v => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        const studentName = v.studentId?.name?.toLowerCase() || '';
        const studentEmail = v.studentId?.email?.toLowerCase() || '';
        return studentName.includes(q) || studentEmail.includes(q);
    });

    return (
        <div className="vl-root" id="violation-logs-page">
            {/* Header */}
            <div className="vl-header">
                <div>
                    <h1 className="vl-title">Violation Audit Logs</h1>
                    <p className="vl-subtitle">
                        Comprehensive security audit history, incident snapshots, and proctor review records.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <Button variant="outline" size="sm" onClick={handleDownloadAuditPDF}>
                        Download Audit PDF
                    </Button>
                    <Button variant="secondary" onClick={() => navigate('/proctor/dashboard')}>
                        Back to Dashboard
                    </Button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="vl-stats-grid">
                <div className="vl-stat-card">
                    <span className="vl-stat-label">Total Incidents</span>
                    <span className="vl-stat-value" style={{ color: 'var(--text-primary)' }}>{total}</span>
                </div>
                <div className="vl-stat-card">
                    <span className="vl-stat-label">Unreviewed Alerts</span>
                    <span className="vl-stat-value" style={{ color: '#fbbf24' }}>{unreviewedCount}</span>
                </div>
                <div className="vl-stat-card">
                    <span className="vl-stat-label">High / Critical Flags</span>
                    <span className="vl-stat-value" style={{ color: '#ef4444' }}>{criticalCount}</span>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="vl-filter-bar">
                <div className="vl-filter-group">
                    <label className="vl-filter-label" htmlFor="filter-exam">Exam:</label>
                    <select
                        id="filter-exam"
                        className="vl-select"
                        value={selectedExam}
                        onChange={e => { setSelectedExam(e.target.value); setPage(1); }}
                    >
                        <option value="">All Exams</option>
                        {exams.map(e => (
                            <option key={e._id} value={e._id}>
                                {e.title} ({e.code || e.subject})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="vl-filter-group">
                    <label className="vl-filter-label" htmlFor="filter-type">Type:</label>
                    <select
                        id="filter-type"
                        className="vl-select"
                        value={selectedType}
                        onChange={e => { setSelectedType(e.target.value); setPage(1); }}
                    >
                        <option value="all">All Types</option>
                        <option value="no_face">No Face</option>
                        <option value="multiple_faces">Multiple Faces</option>
                        <option value="tab_switch">Tab Switch</option>
                        <option value="fullscreen_exit">Fullscreen Exit</option>
                        <option value="copy_paste">Copy / Paste</option>
                        <option value="devtools_open">DevTools</option>
                        <option value="multi_screen">Multi-Screen / Mirroring</option>
                    </select>
                </div>

                <div className="vl-filter-group">
                    <label className="vl-filter-label" htmlFor="filter-severity">Severity:</label>
                    <select
                        id="filter-severity"
                        className="vl-select"
                        value={selectedSeverity}
                        onChange={e => { setSelectedSeverity(e.target.value); setPage(1); }}
                    >
                        <option value="all">All Severities</option>
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                    </select>
                </div>

                <div className="vl-filter-group">
                    <label className="vl-filter-label" htmlFor="filter-status">Status:</label>
                    <select
                        id="filter-status"
                        className="vl-select"
                        value={selectedReviewed}
                        onChange={e => { setSelectedReviewed(e.target.value); setPage(1); }}
                    >
                        <option value="all">All Status</option>
                        <option value="false">Unreviewed Only</option>
                        <option value="true">Reviewed Only</option>
                    </select>
                </div>

                <div className="vl-filter-group" style={{ marginLeft: 'auto' }}>
                    <input
                        type="text"
                        className="vl-input"
                        placeholder="Search student name/email..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Audit Logs Table */}
            <div className="vl-table-card">
                <div className="vl-table-wrapper">
                    <table className="vl-table">
                        <thead>
                            <tr>
                                <th>Timestamp</th>
                                <th>Student</th>
                                <th>Exam</th>
                                <th>Incident</th>
                                <th>Evidence</th>
                                <th>Severity</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                                        Loading audit logs...
                                    </td>
                                </tr>
                            ) : filteredViolations.length === 0 ? (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                                        No violations found matching the criteria.
                                    </td>
                                </tr>
                            ) : (
                                filteredViolations.map(violation => {
                                    const student = violation.studentId || {};
                                    const exam = violation.examId || {};
                                    const timeStr = violation.createdAt
                                        ? new Date(violation.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
                                        : '—';

                                    return (
                                        <tr key={violation._id}>
                                            <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                                                {timeStr}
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
                                                <div style={{ fontWeight: '500', color: 'var(--text-primary)' }}>
                                                    {exam.title || 'Exam'}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    {exam.code || exam.subject || ''}
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: '600' }}>
                                                    {formatTypeLabel(violation.type)}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {violation.description}
                                                </div>
                                            </td>
                                            <td>
                                                {violation.screenshotUrl ? (
                                                    <button
                                                        type="button"
                                                        className={`vl-thumb-btn${violation.type === 'multiple_faces' ? ' vl-thumb-btn--critical' : ''}`}
                                                        onClick={() => setDetailModalItem(violation)}
                                                        title="Click to view snapshot evidence"
                                                    >
                                                        <img
                                                            src={getSnapshotUrl(violation.screenshotUrl)}
                                                            alt="Evidence snapshot"
                                                            className="vl-thumb-img"
                                                            onError={(e) => { e.target.style.display = 'none'; }}
                                                        />
                                                        <span className={`vl-thumb-badge${violation.type === 'multiple_faces' ? ' vl-thumb-badge--critical' : ''}`}>
                                                            {violation.type === 'multiple_faces' ? 'Multiple Faces' : 'Snapshot'}
                                                        </span>
                                                    </button>
                                                ) : (
                                                    <span className="vl-no-snapshot" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                                                        No photo
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className={`vl-badge ${violation.severity || 'medium'}`}>
                                                    {violation.severity || 'medium'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`vl-badge ${violation.reviewed ? 'reviewed' : 'pending'}`}>
                                                    {violation.reviewed ? 'Reviewed' : 'Pending'}
                                                </span>
                                            </td>
                                            <td style={{ whiteSpace: 'nowrap' }}>
                                                {!violation.reviewed ? (
                                                    <button
                                                        className="vl-action-btn vl-btn-review"
                                                        onClick={() => handleReviewViolation(violation._id)}
                                                    >
                                                        Mark Reviewed
                                                    </button>
                                                ) : (
                                                    <span style={{ fontSize: '0.8rem', color: '#4ade80', fontWeight: '600' }}>
                                                        Acknowledged
                                                    </span>
                                                )}
                                                <button
                                                    className="vl-action-btn vl-btn-details"
                                                    onClick={() => setDetailModalItem(violation)}
                                                >
                                                    Details
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                <div className="vl-pagination">
                    <span>
                        Showing Page {page} of {pages} ({total} total entries)
                    </span>
                    <div className="vl-page-controls">
                        <button
                            className="vl-page-btn"
                            disabled={page <= 1}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                        >
                            Previous
                        </button>
                        <button
                            className="vl-page-btn"
                            disabled={page >= pages}
                            onClick={() => setPage(p => Math.min(pages, p + 1))}
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* Incident Details & Snapshot Modal */}
            {detailModalItem && (
                <div className="vl-modal-overlay" onClick={() => setDetailModalItem(null)}>
                    <div className="vl-modal" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-primary)' }}>
                                Incident Audit & Evidence
                            </h2>
                            <span className={`vl-badge ${detailModalItem.severity || 'medium'}`}>
                                {detailModalItem.severity || 'medium'}
                            </span>
                        </div>

                        {/* Snapshot Evidence Display */}
                        {detailModalItem.screenshotUrl ? (
                            <div className="vl-evidence-box">
                                <div className="vl-evidence-top">
                                    <span className="vl-evidence-label">
                                        Visual Evidence Snapshot
                                    </span>
                                    <a
                                        href={getSnapshotUrl(detailModalItem.screenshotUrl)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="vl-evidence-link"
                                    >
                                        Open Full Image ↗
                                    </a>
                                </div>
                                <div className="vl-evidence-frame">
                                    <img
                                        src={getSnapshotUrl(detailModalItem.screenshotUrl)}
                                        alt="Incident snapshot evidence"
                                        className="vl-evidence-img"
                                    />
                                </div>
                                <div className="vl-evidence-caption">
                                    <span>
                                        Storage: {detailModalItem.screenshotUrl.includes('cloudinary') ? 'Cloudinary Cloud Storage' : 'Local System Storage'}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="vl-evidence-empty">
                                <span>No camera snapshot was captured for this event.</span>
                            </div>
                        )}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div className="vl-detail-row">
                                <span>Student:</span>
                                <span>{detailModalItem.studentId?.name || 'Unknown'} ({detailModalItem.studentId?.email})</span>
                            </div>
                            <div className="vl-detail-row">
                                <span>Exam:</span>
                                <span>{detailModalItem.examId?.title || 'Exam'}</span>
                            </div>
                            <div className="vl-detail-row">
                                <span>Incident Type:</span>
                                <span>{formatTypeLabel(detailModalItem.type)}</span>
                            </div>
                            <div className="vl-detail-row">
                                <span>Timestamp:</span>
                                <span>{detailModalItem.createdAt ? new Date(detailModalItem.createdAt).toLocaleString() : '—'}</span>
                            </div>
                            <div className="vl-detail-row">
                                <span>Review Status:</span>
                                <span style={{ color: detailModalItem.reviewed ? '#4ade80' : '#fbbf24' }}>
                                    {detailModalItem.reviewed ? 'Reviewed & Verified' : 'Pending Proctor Review'}
                                </span>
                            </div>
                            <div>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                                    Full Description:
                                </span>
                                <div style={{ background: 'rgba(15, 15, 24, 0.7)', padding: '0.75rem', borderRadius: '8px', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                                    {detailModalItem.description || 'No additional details logged.'}
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                            {!detailModalItem.reviewed && (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => handleReviewViolation(detailModalItem._id)}
                                >
                                    Mark Reviewed
                                </Button>
                            )}
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setDetailModalItem(null)}
                            >
                                Close
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
