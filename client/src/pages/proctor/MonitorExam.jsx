import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { SocketContext } from '../../context/SocketContext';
import examService from '../../services/examService';
import submissionService from '../../services/submissionService';
import Button from '../../components/common/Button';
import './MonitorExam.css';

export default function MonitorExam() {
    const navigate = useNavigate();
    const { socket } = useContext(SocketContext);

    const [exams, setExams] = useState([]);
    const [selectedExamId, setSelectedExamId] = useState('');
    const [students, setStudents] = useState({});
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);

    // Warning modal state
    const [warningTarget, setWarningTarget] = useState(null); // { studentId, studentName }
    const [warningMsg, setWarningMsg] = useState('Suspicious movement detected. Please keep your face in frame.');

    // Snapshot preview modal state
    const [selectedSnapshot, setSelectedSnapshot] = useState(null);

    const getSnapshotUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:')) return url;
        const baseUrl = import.meta.env.VITE_API_URL
            ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, '')
            : 'http://localhost:5000';
        return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    // ── 1. Fetch Proctor's Exams ──────────────────────────────────────────────
    useEffect(() => {
        let isMounted = true;
        const fetchExams = async () => {
            try {
                setLoading(true);
                const res = await examService.getExams();
                const examList = res.data || [];
                if (isMounted) {
                    setExams(examList);
                    // Default to first active or published exam
                    const activeExam = examList.find(e => e.status === 'active' || e.status === 'published');
                    if (activeExam) {
                        setSelectedExamId(activeExam._id);
                    } else if (examList.length > 0) {
                        setSelectedExamId(examList[0]._id);
                    }
                }
            } catch (err) {
                toast.error('Failed to load exams.');
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchExams();
        return () => { isMounted = false; };
    }, []);

    // ── 2. Load Submissions & Bind Socket when selectedExamId changes ─────────
    useEffect(() => {
        if (!selectedExamId) return;

        let isMounted = true;

        // Load current submissions for this exam to seed student list
        const loadSubmissions = async () => {
            try {
                const res = await submissionService.getExamSubmissions(selectedExamId);
                const subList = res.data || [];
                const studentMap = {};

                subList.forEach(sub => {
                    const student = sub.studentId || {};
                    const id = student._id || sub._id;
                    studentMap[id] = {
                        studentId: id,
                        studentName: student.name || 'Student',
                        studentEmail: student.email || '—',
                        submissionId: sub._id,
                        status: sub.status === 'in_progress' ? 'online' : (sub.status === 'submitted' ? 'completed' : 'offline'),
                        currentQuestion: sub.answers?.length || 1,
                        totalQuestions: sub.questionStates?.length || 10,
                        faceStatus: 'detected',
                        noFaceCount: sub.noFaceCount || 0,
                        tabSwitchCount: sub.tabSwitchCount || 0,
                        fullscreenExitCount: sub.fullscreenExitCount || 0,
                        lastSeen: new Date(),
                    };
                });

                if (isMounted) {
                    setStudents(studentMap);
                }
            } catch (err) {
                console.error('Failed to load initial submissions:', err);
            }
        };

        loadSubmissions();

        if (socket) {
            socket.emit('join_exam_room', { examId: selectedExamId, role: 'proctor' });

            const handleStatusUpdate = (data) => {
                if (!data?.studentId) return;
                setStudents(prev => {
                    const existing = prev[data.studentId] || {};
                    return {
                        ...prev,
                        [data.studentId]: {
                            ...existing,
                            ...data,
                            status: data.status || 'online',
                            lastSeen: new Date(),
                        }
                    };
                });
            };

            const handleViolationAlert = (alert) => {
                const studentId = alert.studentId;
                const studentName = alert.studentName || 'Student';
                const type = alert.type || 'violation';
                const screenshotUrl = alert.screenshotUrl || '';

                const newAlertItem = {
                    id: `${Date.now()}_${Math.random()}`,
                    studentId,
                    studentName,
                    type,
                    screenshotUrl,
                    time: alert.timestamp || new Date(),
                    desc: formatViolationType(type),
                };

                setAlerts(prev => [newAlertItem, ...prev.slice(0, 49)]); // keep latest 50

                // Update student's state & flash alert
                setStudents(prev => {
                    const existing = prev[studentId] || { studentId, studentName };
                    const isNoFace = type === 'no_face';
                    const isTab = type === 'tab_switch';
                    return {
                        ...prev,
                        [studentId]: {
                            ...existing,
                            faceStatus: isNoFace ? 'no_face' : (type === 'multiple_faces' ? 'multiple_faces' : existing.faceStatus),
                            noFaceCount: (existing.noFaceCount || 0) + (isNoFace ? 1 : 0),
                            tabSwitchCount: (existing.tabSwitchCount || 0) + (isTab ? 1 : 0),
                            lastScreenshotUrl: screenshotUrl || existing.lastScreenshotUrl || '',
                            hasAlert: true,
                            lastAlertTime: new Date(),
                        }
                    };
                });

                // Clear alert flash after 4 seconds
                setTimeout(() => {
                    setStudents(prev => {
                        if (!prev[studentId]) return prev;
                        return {
                            ...prev,
                            [studentId]: {
                                ...prev[studentId],
                                hasAlert: false,
                            }
                        };
                    });
                }, 4000);

                toast.error(`${studentName}: ${formatViolationType(type)}`, {
                    duration: 4000,
                });
            };

            const handleStudentDisconnected = ({ studentId }) => {
                if (!studentId) return;
                setStudents(prev => {
                    if (!prev[studentId]) return prev;
                    return {
                        ...prev,
                        [studentId]: {
                            ...prev[studentId],
                            status: 'disconnected',
                        }
                    };
                });
            };

            socket.on('student_status_update', handleStatusUpdate);
            socket.on('violation_alert', handleViolationAlert);
            socket.on('student_disconnected', handleStudentDisconnected);

            return () => {
                socket.off('student_status_update', handleStatusUpdate);
                socket.off('violation_alert', handleViolationAlert);
                socket.off('student_disconnected', handleStudentDisconnected);
                socket.emit('leave_exam_room', { examId: selectedExamId });
            };
        }
    }, [selectedExamId, socket]);

    // ── Helper formatters ─────────────────────────────────────────────────────
    const formatViolationType = (type) => {
        switch (type) {
            case 'no_face': return 'No face detected in webcam';
            case 'multiple_faces': return 'Multiple faces in frame';
            case 'tab_switch': return 'Switched exam browser tab';
            case 'fullscreen_exit': return 'Exited fullscreen mode';
            case 'copy_paste': return 'Clipboard copy/paste blocked';
            case 'devtools_open': return 'Developer tools opened';
            default: return `Suspicious incident (${type})`;
        }
    };

    // ── Actions ───────────────────────────────────────────────────────────────
    const handleSendWarning = () => {
        if (!warningTarget || !selectedExamId || !socket) return;
        socket.emit('proctor_send_warning', {
            examId: selectedExamId,
            studentId: warningTarget.studentId,
            message: warningMsg.trim() || 'Please keep your eyes on the exam screen.',
        });
        toast.success(`Warning dispatched to ${warningTarget.studentName}`);
        setWarningTarget(null);
    };

    const handleForceSubmit = (student) => {
        if (!window.confirm(`Are you sure you want to force-submit and terminate ${student.studentName}'s exam immediately?`)) {
            return;
        }

        if (socket && selectedExamId) {
            socket.emit('proctor_force_submit', {
                examId: selectedExamId,
                studentId: student.studentId,
                submissionId: student.submissionId,
                reason: 'force_terminated_by_proctor',
            });
        }

        toast.success(`Terminated and force-submitted ${student.studentName}'s session.`);
        setStudents(prev => ({
            ...prev,
            [student.studentId]: {
                ...prev[student.studentId],
                status: 'completed',
            }
        }));
    };

    const currentExam = exams.find(e => e._id === selectedExamId);
    const studentList = Object.values(students);
    const activeCount = studentList.filter(s => s.status === 'online' || s.status === 'active').length;
    const totalViolations = studentList.reduce((acc, s) => acc + (s.noFaceCount || 0) + (s.tabSwitchCount || 0), 0);

    return (
        <div className="mo-root" id="monitor-exam-page">
            {/* Header */}
            <div className="mo-header">
                <div className="mo-header__left">
                    <div className="mo-title-row">
                        <h1 className="mo-title">Live Exam Monitoring</h1>
                        <span className="mo-live-badge">
                            <span className="mo-live-dot" />
                            Live Cockpit
                        </span>
                    </div>
                    <p className="mo-subtitle">
                        Real-time student supervision, webcam state detection, and instant incident response.
                    </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/proctor/dashboard')}>
                    Back to Dashboard
                </Button>
            </div>

            {/* Exam Selector & Stats Bar */}
            <div className="mo-controls">
                <label className="mo-selector-label" htmlFor="exam-select">Active Exam:</label>
                <select
                    id="exam-select"
                    className="mo-select"
                    value={selectedExamId}
                    onChange={(e) => {
                        setSelectedExamId(e.target.value);
                        setAlerts([]);
                    }}
                >
                    {exams.length === 0 ? (
                        <option value="">No exams available</option>
                    ) : (
                        exams.map(exam => (
                            <option key={exam._id} value={exam._id}>
                                {exam.title} ({exam.status.toUpperCase()})
                            </option>
                        ))
                    )}
                </select>

                <div className="mo-stats-strip">
                    <div className="mo-stat-chip">
                        <span>Status:</span>
                        <strong style={{ textTransform: 'capitalize', color: currentExam?.status === 'active' ? '#4ade80' : '#c084fc' }}>
                            {currentExam?.status || '—'}
                        </strong>
                    </div>
                    <div className="mo-stat-chip">
                        <span>Students Online:</span>
                        <strong style={{ color: '#60a5fa' }}>{activeCount}</strong>
                    </div>
                    <div className="mo-stat-chip">
                        <span>Violations Flagged:</span>
                        <strong style={{ color: totalViolations > 0 ? '#ef4444' : '#94a3b8' }}>
                            {totalViolations}
                        </strong>
                    </div>
                </div>
            </div>

            {/* Main Layout: Grid + Alert Stream */}
            <div className="mo-layout">
                {/* Left: Students Grid */}
                <div className="mo-grid-container">
                    <div className="mo-section-title">
                        <span>Active Examinees ({studentList.length})</span>
                    </div>

                    {loading ? (
                        <div className="mo-empty">Loading examinees...</div>
                    ) : studentList.length === 0 ? (
                        <div className="mo-empty">
                            No students have started or joined this exam yet.
                        </div>
                    ) : (
                        <div className="mo-student-grid">
                            {studentList.map(student => {
                                const isOnline = student.status === 'online' || student.status === 'active';
                                const qCurrent = student.currentQuestion || 1;
                                const qTotal = student.totalQuestions || 10;
                                const progressPct = Math.min(100, Math.round((qCurrent / qTotal) * 100));

                                return (
                                    <div
                                        key={student.studentId}
                                        className={`mo-student-card ${student.hasAlert ? 'has-alert' : ''}`}
                                    >
                                        <div className="mo-card-header">
                                            <div className="mo-avatar">
                                                {student.studentName ? student.studentName.charAt(0).toUpperCase() : 'S'}
                                            </div>
                                            <div className="mo-student-info">
                                                <h3 className="mo-student-name">{student.studentName}</h3>
                                                <p className="mo-student-email">{student.studentEmail}</p>
                                            </div>
                                            <span className={`mo-status-indicator ${isOnline ? 'online' : 'disconnected'}`}>
                                                {student.status === 'completed' ? 'Submitted' : (isOnline ? 'Active' : 'Offline')}
                                            </span>
                                        </div>

                                        <div className="mo-card-details">
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                                                <span>Progress: Q{qCurrent} of {qTotal}</span>
                                                <span>{progressPct}%</span>
                                            </div>
                                            <div className="mo-progress-bar-bg">
                                                <div className="mo-progress-bar-fill" style={{ width: `${progressPct}%` }} />
                                            </div>

                                            <div className="mo-pills-row" style={{ marginTop: '0.4rem' }}>
                                                {student.faceStatus === 'no_face' ? (
                                                    <span className="mo-pill face-warn">No Face</span>
                                                ) : student.faceStatus === 'multiple_faces' ? (
                                                    <span className="mo-pill face-warn">2+ Faces</span>
                                                ) : (
                                                    <span className="mo-pill face-ok">Face OK</span>
                                                )}

                                                <span className="mo-pill tab-pill">
                                                    Tabs: {student.tabSwitchCount || 0}
                                                </span>

                                                {(student.noFaceCount || 0) > 0 && (
                                                    <span className="mo-pill face-warn">
                                                        No-Face: {student.noFaceCount}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {student.lastScreenshotUrl && (
                                            <div style={{ marginTop: '0.4rem' }}>
                                                <button
                                                    type="button"
                                                    className="mo-btn-snapshot-pill"
                                                    onClick={() => setSelectedSnapshot({
                                                        studentName: student.studentName,
                                                        type: student.faceStatus || 'violation',
                                                        screenshotUrl: student.lastScreenshotUrl,
                                                        time: student.lastAlertTime,
                                                        desc: formatViolationType(student.faceStatus),
                                                    })}
                                                    title="View latest incident snapshot"
                                                >
                                                    Latest Evidence Snapshot
                                                </button>
                                            </div>
                                        )}

                                        {student.status !== 'completed' && (
                                            <div className="mo-card-actions">
                                                <button
                                                    className="mo-btn mo-btn-warn"
                                                    onClick={() => setWarningTarget(student)}
                                                >
                                                    Send Warning
                                                </button>
                                                <button
                                                    className="mo-btn mo-btn-terminate"
                                                    onClick={() => handleForceSubmit(student)}
                                                >
                                                    Force Submit
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Right: Live Incident Alert Stream */}
                <div className="mo-stream-card">
                    <div className="mo-stream-header">
                        <span style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                            Live Incident Stream
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                            {alerts.length} event{alerts.length !== 1 ? 's' : ''}
                        </span>
                    </div>

                    {alerts.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            No suspicious incidents detected yet.
                        </div>
                    ) : (
                        <div className="mo-stream-list">
                            {alerts.map(alert => (
                                <div 
                                    key={alert.id} 
                                    className={`mo-stream-item${alert.screenshotUrl ? ' has-snapshot' : ''}`}
                                    onClick={() => alert.screenshotUrl && setSelectedSnapshot(alert)}
                                    style={{ cursor: alert.screenshotUrl ? 'pointer' : 'default' }}
                                    title={alert.screenshotUrl ? 'Click to inspect incident snapshot' : ''}
                                >
                                    <div className="mo-stream-content" style={{ flex: 1 }}>
                                        <div className="mo-stream-top">
                                            <span className="mo-stream-student">{alert.studentName}</span>
                                            <span className="mo-stream-time">
                                                {alert.time ? new Date(alert.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Just now'}
                                            </span>
                                        </div>
                                        <span className="mo-stream-desc">
                                            {alert.desc}
                                        </span>
                                    </div>
                                    {alert.screenshotUrl && (
                                        <div className="mo-stream-thumb-wrap">
                                            <img 
                                                src={getSnapshotUrl(alert.screenshotUrl)} 
                                                alt="Incident snapshot" 
                                                className="mo-stream-thumb-img"
                                                onError={(e) => { e.target.style.display = 'none'; }}
                                            />
                                            <span className="mo-stream-badge">
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Warning Dispatch Modal */}
            {warningTarget && (
                <div className="mo-modal-overlay" onClick={() => setWarningTarget(null)}>
                    <div className="mo-modal" onClick={e => e.stopPropagation()}>
                        <h2 className="mo-modal-title">Send Warning to {warningTarget.studentName}</h2>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            This high-priority warning will appear immediately on the student's examination screen.
                        </p>
                        <input
                            type="text"
                            className="mo-modal-input"
                            value={warningMsg}
                            onChange={e => setWarningMsg(e.target.value)}
                            placeholder="Enter warning instruction..."
                        />
                        <div className="mo-modal-actions">
                            <Button variant="secondary" size="sm" onClick={() => setWarningTarget(null)}>
                                Cancel
                            </Button>
                            <Button variant="primary" size="sm" onClick={handleSendWarning}>
                                Dispatch Warning
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Live Snapshot Evidence Modal */}
            {selectedSnapshot && (
                <div className="mo-modal-overlay" onClick={() => setSelectedSnapshot(null)}>
                    <div className="mo-modal mo-snapshot-modal" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h2 className="mo-modal-title" style={{ margin: 0 }}>Incident Snapshot Evidence</h2>
                                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                    {selectedSnapshot.studentName} — {selectedSnapshot.desc || formatViolationType(selectedSnapshot.type)}
                                </p>
                            </div>
                            <span className="mo-pill face-warn" style={{ fontSize: '0.8rem' }}>
                                {selectedSnapshot.type ? selectedSnapshot.type.replace('_', ' ').toUpperCase() : 'VIOLATION'}
                            </span>
                        </div>

                        <div className="mo-evidence-view">
                            <div className="mo-evidence-frame">
                                <img
                                    src={getSnapshotUrl(selectedSnapshot.screenshotUrl)}
                                    alt="Live Incident Snapshot"
                                    className="mo-evidence-img"
                                />
                            </div>
                            <div className="mo-evidence-meta">
                                <span>
                                    Captured at {selectedSnapshot.time ? new Date(selectedSnapshot.time).toLocaleTimeString() : 'Just now'}
                                </span>
                                <a
                                    href={getSnapshotUrl(selectedSnapshot.screenshotUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mo-evidence-ext-link"
                                >
                                    Open Full Resolution ↗
                                </a>
                            </div>
                        </div>

                        <div className="mo-modal-actions">
                            <Button 
                                variant="secondary" 
                                size="sm" 
                                onClick={() => setSelectedSnapshot(null)}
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
