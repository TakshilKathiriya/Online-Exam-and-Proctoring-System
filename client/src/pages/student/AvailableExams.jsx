import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import '../../styles/StudentExams.css';
import useAuth from '../../hooks/useAuth';
import examService from '../../services/examService';
import submissionService from '../../services/submissionService';

export default function AvailableExams() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedExam, setSelectedExam] = useState(null); // instructions modal
    const [starting, setStarting] = useState(false);
    // Map of examId -> submission for any IN_PROGRESS submissions
    const [inProgressMap, setInProgressMap] = useState({});

    useEffect(() => {
        const load = async () => {
            try {
                const [examsRes, submissionsRes] = await Promise.all([
                    examService.getExams(),
                    submissionService.getMySubmissions().catch(() => ({ data: [] })),
                ]);

                setExams(examsRes.data || []);

                // Build a lookup of examId → submission for IN_PROGRESS ones
                const submissions = submissionsRes.data || [];
                const map = {};
                submissions.forEach(sub => {
                    const examId = sub.examId?._id || sub.examId;
                    if (sub.status === 'IN_PROGRESS' && examId) {
                        map[examId] = sub;
                    }
                });
                setInProgressMap(map);
            } catch {
                toast.error('Failed to load exams.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    // Navigate directly to exam (used for both start and resume)
    const handleStart = () => {
        if (!selectedExam) return;
        setStarting(true);
        try {
            navigate(`/student/exams/${selectedExam._id}/take`);
        } finally {
            setStarting(false);
        }
    };

    // Resume goes directly — no instructions modal needed
    const handleResume = (examId) => {
        navigate(`/student/exams/${examId}/take`);
    };

    const formatDuration = (mins) => {
        if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60 > 0 ? `${mins % 60}m` : ''}`.trim();
        return `${mins} min`;
    };

    const formatDate = (d) => d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

    const getTimeStatus = (exam) => {
        const now = new Date();
        if (exam.startTime && new Date(exam.startTime) > now) return 'upcoming';
        if (exam.endTime && new Date(exam.endTime) < now) return 'expired';
        return 'live';
    };

    return (
        <div className="ae-page">
            <div className="ae-page__header">
                <div>
                    <h1 className="ae-page__title">Available Exams</h1>
                    <p className="ae-page__sub">Published examinations available for you to attempt.</p>
                </div>
            </div>

            {loading ? (
                <div className="ae-loading">
                    {[1, 2, 3].map(i => <div key={i} className="ae-skeleton" />)}
                </div>
            ) : exams.length === 0 ? (
                <div className="ae-empty">
                    <p>No exams available at the moment.</p>
                    <span>Check back later or contact your proctor.</span>
                </div>
            ) : (
                <div className="ae-grid">
                    {exams.map(exam => {
                        const status = getTimeStatus(exam);
                        const isInProgress = !!inProgressMap[exam._id];

                        return (
                            <div key={exam._id} className={`ae-card${isInProgress ? ' ae-card--resume' : ''}`}>
                                <div className="ae-card__top">
                                    <div>
                                        <h2 className="ae-card__title">{exam.title}</h2>
                                        <p className="ae-card__subject">{exam.subject}</p>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
                                        <span className={`ae-card__status ae-card__status--${status}`}>
                                            {status === 'live' ? 'Live' : status === 'upcoming' ? 'Upcoming' : 'Ended'}
                                        </span>
                                        {isInProgress && (
                                            <span className="ae-card__status ae-card__status--resume">
                                                In Progress
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {exam.description && (
                                    <p className="ae-card__desc">{exam.description}</p>
                                )}

                                <div className="ae-card__meta">
                                    <div className="ae-meta-item">
                                        <span className="ae-meta-label">Duration</span>
                                        <span className="ae-meta-val">{formatDuration(exam.duration)}</span>
                                    </div>
                                    <div className="ae-meta-item">
                                        <span className="ae-meta-label">Total Marks</span>
                                        <span className="ae-meta-val">{exam.totalMarks}</span>
                                    </div>
                                    <div className="ae-meta-item">
                                        <span className="ae-meta-label">Questions</span>
                                        <span className="ae-meta-val">{exam.questions?.length ?? '—'}</span>
                                    </div>
                                    <div className="ae-meta-item">
                                        <span className="ae-meta-label">Passing Marks</span>
                                        <span className="ae-meta-val">{exam.passingMarks}</span>
                                    </div>
                                </div>

                                <div className="ae-card__schedule">
                                    <span>{formatDate(exam.startTime)} - {formatDate(exam.endTime)}</span>
                                </div>

                                <div className="ae-card__actions">
                                    {isInProgress ? (
                                        // Resume button — skip instructions, go straight to exam
                                        <button
                                            className="ae-btn ae-btn--resume"
                                            onClick={() => handleResume(exam._id)}
                                            disabled={status === 'expired'}
                                        >
                                            Resume Exam
                                        </button>
                                    ) : (
                                        // Start button — shows instructions modal first
                                        <button
                                            className="ae-btn ae-btn--start"
                                            disabled={status !== 'live'}
                                            onClick={() => setSelectedExam(exam)}
                                        >
                                            {status === 'live' ? 'Start Exam' : status === 'upcoming' ? 'Not Started Yet' : 'Exam Ended'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Instructions modal — only shown for fresh starts, not resumes */}
            {selectedExam && (
                <div className="ae-modal-overlay" onClick={() => setSelectedExam(null)}>
                    <div className="ae-modal" onClick={e => e.stopPropagation()}>
                        <div className="ae-modal__header">
                            <h2>{selectedExam.title}</h2>
                            <button className="ae-modal__close" onClick={() => setSelectedExam(null)}>x</button>
                        </div>

                        <div className="ae-modal__body">
                            <div className="ae-modal__grid">
                                <div>
                                    <h3 className="ae-modal__section">Exam Instructions</h3>
                                    <ul className="ae-instructions">
                                        <li>Total Questions: <strong>{selectedExam.questions?.length}</strong></li>
                                        <li>Total Marks: <strong>{selectedExam.totalMarks}</strong></li>
                                        <li>Duration: <strong>{formatDuration(selectedExam.duration)}</strong></li>
                                        <li>Passing Marks: <strong>{selectedExam.passingMarks}</strong></li>
                                        <li>You <strong>can revisit</strong> questions during the exam.</li>
                                        <li>The exam will <strong>auto-submit</strong> when the timer reaches 00:00:00.</li>
                                    </ul>
                                </div>

                                <div>
                                    <h3 className="ae-modal__section">Proctoring Rules</h3>
                                    <ul className="ae-instructions ae-instructions--warn">
                                        {selectedExam.proctoringRules?.fullScreenRequired && (
                                            <li>Fullscreen mode is <strong>required</strong> throughout the exam.</li>
                                        )}
                                        {selectedExam.proctoringRules?.blockCopyPaste && (
                                            <li>Copy and paste is <strong>disabled</strong> during this exam.</li>
                                        )}
                                        <li>Tab switching will be <strong>detected and recorded</strong>.</li>
                                        <li>Exiting fullscreen will be logged as a violation.</li>
                                        <li>Do <strong>not</strong> refresh or close the browser window during the exam.</li>
                                    </ul>
                                </div>
                            </div>

                            <div className="ae-modal__notice">
                                By clicking <strong>Start Exam</strong>, you agree to abide by the exam rules.
                            </div>
                        </div>

                        <div className="ae-modal__footer">
                            <button className="ae-btn ae-btn--cancel" onClick={() => setSelectedExam(null)}>
                                Cancel
                            </button>
                            <button
                                className="ae-btn ae-btn--confirm"
                                onClick={() => handleStart()}
                                disabled={starting}
                            >
                                {starting ? 'Starting...' : 'I Agree, Start Exam'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
