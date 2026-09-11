import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import examService from '../../services/examService';

// ── Step 1: Exam Details Form ─────────────────────────────────────────────────
const StepExamDetails = ({ data, onChange, onNext }) => {
    const handleSubmit = (e) => {
        e.preventDefault();
        if (!data.title || !data.subject || !data.duration || !data.startTime || !data.endTime) {
            toast.error('Please fill in all required fields.');
            return;
        }
        if (new Date(data.endTime) <= new Date(data.startTime)) {
            toast.error('End time must be after start time.');
            return;
        }
        onNext();
    };

    return (
        <form onSubmit={handleSubmit} className="exam-wizard__form">
            <div className="exam-wizard__grid">
                <div className="auth-form__field">
                    <label className="auth-form__label">Exam Title *</label>
                    <input className="auth-form__input" value={data.title}
                        onChange={e => onChange('title', e.target.value)}
                        placeholder="e.g. Mid Semester Mathematics" maxLength={100} />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Subject *</label>
                    <input className="auth-form__input" value={data.subject}
                        onChange={e => onChange('subject', e.target.value)}
                        placeholder="e.g. Mathematics" />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Description</label>
                    <textarea className="auth-form__input exam-wizard__textarea" value={data.description}
                        onChange={e => onChange('description', e.target.value)}
                        placeholder="Optional exam description..." maxLength={500} rows={3} />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Duration (minutes) *</label>
                    <input className="auth-form__input" type="number" min={1} max={480}
                        value={data.duration} onChange={e => onChange('duration', e.target.value)}
                        placeholder="60" />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Total Marks</label>
                    <input className="auth-form__input" type="number" min={1}
                        value={data.totalMarks} onChange={e => onChange('totalMarks', e.target.value)} />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Passing Marks</label>
                    <input className="auth-form__input" type="number" min={0}
                        value={data.passingMarks} onChange={e => onChange('passingMarks', e.target.value)} />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">Start Time *</label>
                    <input className="auth-form__input" type="datetime-local"
                        value={data.startTime} onChange={e => onChange('startTime', e.target.value)} />
                </div>
                <div className="auth-form__field">
                    <label className="auth-form__label">End Time *</label>
                    <input className="auth-form__input" type="datetime-local"
                        value={data.endTime} onChange={e => onChange('endTime', e.target.value)} />
                </div>
            </div>

            <div className="exam-wizard__section-title">Proctoring Rules</div>
            <div className="exam-wizard__rules">
                {[
                    ['faceDetection', 'Face Detection'],
                    ['fullScreenRequired', 'Require Full Screen'],
                    ['blockCopyPaste', 'Block Copy/Paste'],
                    ['disableDevTools', 'Disable Dev Tools'],
                ].map(([key, label]) => (
                    <label key={key} className="exam-wizard__toggle">
                        <input type="checkbox" checked={data.proctoringRules[key]}
                            onChange={e => onChange(`proctoringRules.${key}`, e.target.checked)} />
                        <span className="exam-wizard__toggle-label">{label}</span>
                    </label>
                ))}
                <div className="auth-form__field">
                    <label className="auth-form__label">Tab Switch Limit</label>
                    <input className="auth-form__input" type="number" min={0} max={10}
                        value={data.proctoringRules.tabSwitchLimit}
                        onChange={e => onChange('proctoringRules.tabSwitchLimit', parseInt(e.target.value))} />
                </div>
            </div>

            <div className="exam-wizard__actions">
                <button type="submit" className="btn btn--primary">Next: Add Questions →</button>
            </div>
        </form>
    );
};

// ── Step 2: Question Builder ───────────────────────────────────────────────────
const EMPTY_MCQ = { type: 'mcq', questionText: '', options: ['', '', '', ''], correctAnswer: '', marks: 1 };
const EMPTY_DESC = { type: 'descriptive', questionText: '', referenceAnswer: '', marks: 5 };

const StepQuestions = ({ questions, onAdd, onRemove, onUpdate, onNext, onBack }) => {
    const [form, setForm] = useState({ ...EMPTY_MCQ });
    const [qType, setQType] = useState('mcq');
    const [editIndex, setEditIndex] = useState(null); // null = adding new, number = editing that index

    const isEditing = editIndex !== null;

    const switchType = (type) => {
        setQType(type);
        setForm(type === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });
        setEditIndex(null); // cancel any edit when switching type
    };

    const handleOptionChange = (idx, val) => {
        const opts = [...form.options];
        opts[idx] = val;
        setForm(f => ({ ...f, options: opts }));
    };

    const handleEditClick = (index) => {
        const q = questions[index];
        setQType(q.type);
        setForm({
            ...q,
            options: q.options ? [...q.options] : ['', '', '', ''],
        });
        setEditIndex(index);
    };

    const handleCancelEdit = () => {
        setEditIndex(null);
        setForm(qType === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });
    };

    const handleAddOrUpdate = () => {
        if (!form.questionText.trim()) { toast.error('Question text is required.'); return; }
        if (form.type === 'mcq') {
            if (form.options.some(o => !o.trim())) { toast.error('All 4 options are required for MCQ.'); return; }
            if (!form.correctAnswer.trim()) { toast.error('Correct answer is required.'); return; }
        }

        if (isEditing) {
            onUpdate(editIndex, { ...form });
            toast.success('Question updated.');
            setEditIndex(null);
        } else {
            onAdd({ ...form });
        }
        setForm(qType === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });
    };

    return (
        <div className="exam-wizard__questions">
            {/* Question list */}
            {questions.length > 0 && (
                <div className="exam-wizard__q-list">
                    {questions.map((q, i) => (
                        <div key={i}
                            className={`exam-wizard__q-item${editIndex === i ? ' exam-wizard__q-item--editing' : ''}`}
                            onClick={() => handleEditClick(i)}
                            style={{ cursor: 'pointer' }}
                            title="Click to edit this question">
                            <span className="exam-wizard__q-num">{i + 1}</span>
                            <span className="exam-wizard__q-badge">{q.type === 'mcq' ? 'MCQ' : 'Desc'}</span>
                            {editIndex === i && <span className="exam-wizard__q-edit-badge">✏️ Editing</span>}
                            <span className="exam-wizard__q-text">{q.questionText}</span>
                            <span className="exam-wizard__q-marks">{q.marks} mk</span>
                            <button className="exam-wizard__q-remove" onClick={(e) => { e.stopPropagation(); onRemove(i); if (editIndex === i) handleCancelEdit(); }}
                                title="Remove question">✕</button>
                        </div>
                    ))}
                </div>
            )}

            {/* Add / Edit question form */}
            <div className={`exam-wizard__add-q${isEditing ? ' exam-wizard__add-q--editing' : ''}`}>

                <div className="exam-wizard__type-tabs">
                    <button type="button"
                        className={`exam-wizard__type-tab${qType === 'mcq' ? ' active' : ''}`}
                        onClick={() => switchType('mcq')}>MCQ</button>
                    <button type="button"
                        className={`exam-wizard__type-tab${qType === 'descriptive' ? ' active' : ''}`}
                        onClick={() => switchType('descriptive')}>Descriptive</button>
                </div>

                <div className="auth-form__field">
                    <label className="auth-form__label">Question Text *</label>
                    <textarea className="auth-form__input exam-wizard__textarea" rows={3}
                        value={form.questionText}
                        onChange={e => setForm(f => ({ ...f, questionText: e.target.value }))}
                        placeholder="Enter question..." />
                </div>

                {qType === 'mcq' && (
                    <>
                        <div className="exam-wizard__options">
                            {form.options.map((opt, i) => (
                                <div key={i} className="auth-form__field">
                                    <label className="auth-form__label">Option {String.fromCharCode(65 + i)}</label>
                                    <input className="auth-form__input" value={opt}
                                        onChange={e => handleOptionChange(i, e.target.value)}
                                        placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                                </div>
                            ))}
                        </div>
                        <div className="auth-form__field">
                            <label className="auth-form__label">Correct Answer *</label>
                            <select className="auth-form__input" value={form.correctAnswer}
                                onChange={e => setForm(f => ({ ...f, correctAnswer: e.target.value }))}>
                                <option value="">Select correct option</option>
                                {form.options.map((opt, i) => (
                                    <option key={i} value={opt}>{String.fromCharCode(65 + i)}: {opt || '(empty)'}</option>
                                ))}
                            </select>
                        </div>
                    </>
                )}

                {qType === 'descriptive' && (
                    <div className="auth-form__field">
                        <label className="auth-form__label">Reference Answer (for AI grading)</label>
                        <textarea className="auth-form__input exam-wizard__textarea" rows={4}
                            value={form.referenceAnswer}
                            onChange={e => setForm(f => ({ ...f, referenceAnswer: e.target.value }))}
                            placeholder="Model answer used by AI to grade student responses..." />
                    </div>
                )}

                <div className="auth-form__field">
                    <label className="auth-form__label">Marks *</label>
                    <input className="auth-form__input" type="number" min={1} value={form.marks}
                        onChange={e => setForm(f => ({ ...f, marks: parseInt(e.target.value) || 1 }))} />
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <button type="button" className={`btn ${isEditing ? 'btn--primary' : 'btn--secondary'}`} onClick={handleAddOrUpdate}>
                        {isEditing ? '✓ Update Question' : '+ Add Question'}
                    </button>
                    {isEditing && (
                        <button type="button" className="btn btn--ghost" onClick={handleCancelEdit}>
                            Cancel Edit
                        </button>
                    )}
                </div>
            </div>

            <div className="exam-wizard__actions">
                <button type="button" className="btn btn--ghost" onClick={onBack}>← Back</button>
                <button type="button" className="btn btn--primary" onClick={onNext}
                    disabled={questions.length === 0}>
                    Next: Review →
                </button>
            </div>
        </div>
    );
};

// ── Step 3: Review & Submit ────────────────────────────────────────────────────
const StepReview = ({ examData, questions, onBack, onSave, isSaving, isEditing }) => {
    const totalMarksFromQ = questions.reduce((s, q) => s + (q.marks || 0), 0);
    const expectedMarks = Number(examData.totalMarks) || 0;
    const marksMismatch = expectedMarks > 0 && totalMarksFromQ !== expectedMarks;

    return (
        <div className="exam-wizard__review">
            {/* Marks mismatch warning */}
            {marksMismatch && (
                <div className="alert alert--warning" style={{ marginBottom: '1.25rem' }}>
                    <div className="alert__body">
                        <span className="alert__icon">⚠️</span>
                        <div className="alert__content">
                            <p className="alert__title">Marks Mismatch</p>
                            <p className="alert__message">
                                Total marks is set to <strong>{expectedMarks}</strong>, but sum of all question marks is <strong>{totalMarksFromQ}</strong>.
                                Please go back and adjust question marks or the total marks so they match.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="exam-wizard__review-card">
                <h3 className="exam-wizard__review-title">📋 Exam Summary</h3>
                <div className="exam-wizard__review-grid">
                    <div><span className="label">Title</span><span>{examData.title}</span></div>
                    <div><span className="label">Subject</span><span>{examData.subject}</span></div>
                    <div><span className="label">Duration</span><span>{examData.duration} min</span></div>
                    <div><span className="label">Total Marks</span><span>{examData.totalMarks}</span></div>
                    <div><span className="label">Passing Marks</span><span>{examData.passingMarks}</span></div>
                    <div><span className="label">Questions</span><span>{questions.length}</span></div>
                    <div>
                        <span className="label">Marks from questions</span>
                        <span style={marksMismatch ? { color: '#f87171', fontWeight: 700 } : {}}>
                            {totalMarksFromQ}{marksMismatch ? ` (expected ${expectedMarks})` : ''}
                        </span>
                    </div>
                    <div><span className="label">Start</span><span>{new Date(examData.startTime).toLocaleString()}</span></div>
                    <div><span className="label">End</span><span>{new Date(examData.endTime).toLocaleString()}</span></div>
                </div>
                <h4 className="exam-wizard__review-sub">Questions ({questions.length})</h4>
                <ol className="exam-wizard__review-qlist">
                    {questions.map((q, i) => (
                        <li key={i}>
                            <span className="exam-wizard__q-badge">{q.type === 'mcq' ? 'MCQ' : 'Desc'}</span>
                            {q.questionText} <em>({q.marks} mk)</em>
                        </li>
                    ))}
                </ol>
            </div>
            <div className="exam-wizard__actions">
                <button type="button" className="btn btn--ghost" onClick={onBack} disabled={isSaving}>← Back</button>
                <button type="button" className="btn btn--secondary" onClick={() => onSave(false)} disabled={isSaving || marksMismatch}>
                    {isSaving ? 'Saving…' : isEditing ? '💾 Update as Draft' : '💾 Save as Draft'}
                </button>
                {!isEditing && (
                    <button type="button" className="btn btn--primary" onClick={() => onSave(true)} disabled={isSaving || marksMismatch}>
                        {isSaving ? 'Publishing…' : '🚀 Publish Now'}
                    </button>
                )}
            </div>
        </div>
    );
};

// ── Helper: convert ISO date to datetime-local format ──────────────────────────
function toDatetimeLocal(isoString) {
    if (!isoString) return '';
    const dt = new Date(isoString);
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

// ── Main Wizard Component ──────────────────────────────────────────────────────
const INITIAL_EXAM = {
    title: '', description: '', subject: '', duration: 60,
    totalMarks: 100, passingMarks: 40,
    startTime: '', endTime: '',
    proctoringRules: {
        faceDetection: true, tabSwitchLimit: 3,
        fullScreenRequired: true, blockCopyPaste: true, disableDevTools: true,
    },
};

const STEPS = ['Exam Details', 'Add Questions', 'Review & Publish'];

export default function CreateExam() {
    const navigate = useNavigate();
    const { examId } = useParams();
    const isEditing = Boolean(examId);

    const [step, setStep] = useState(0);
    const [examData, setExamData] = useState(INITIAL_EXAM);
    const [questions, setQuestions] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Track original question IDs so we know which to delete/add/update on save
    const [originalQuestionIds, setOriginalQuestionIds] = useState([]);

    // ── Load existing exam data in edit mode ──
    useEffect(() => {
        if (!isEditing) return;

        const loadExam = async () => {
            setIsLoading(true);
            try {
                const res = await examService.getExamById(examId);
                const exam = res.data;

                setExamData({
                    title: exam.title || '',
                    description: exam.description || '',
                    subject: exam.subject || '',
                    duration: exam.duration || 60,
                    totalMarks: exam.totalMarks || 100,
                    passingMarks: exam.passingMarks || 40,
                    startTime: toDatetimeLocal(exam.startTime),
                    endTime: toDatetimeLocal(exam.endTime),
                    proctoringRules: {
                        faceDetection: exam.proctoringRules?.faceDetection ?? true,
                        tabSwitchLimit: exam.proctoringRules?.tabSwitchLimit ?? 3,
                        fullScreenRequired: exam.proctoringRules?.fullScreenRequired ?? true,
                        blockCopyPaste: exam.proctoringRules?.blockCopyPaste ?? true,
                        disableDevTools: exam.proctoringRules?.disableDevTools ?? true,
                    },
                });

                // Map populated questions to the wizard format
                if (exam.questions && exam.questions.length > 0) {
                    const mappedQuestions = exam.questions.map(q => ({
                        _id: q._id,
                        type: q.type || 'mcq',
                        questionText: q.questionText || '',
                        options: q.options || ['', '', '', ''],
                        correctAnswer: q.correctAnswer || '',
                        referenceAnswer: q.referenceAnswer || '',
                        marks: q.marks || 1,
                    }));
                    setQuestions(mappedQuestions);
                    setOriginalQuestionIds(exam.questions.map(q => q._id));
                }
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load exam data.');
                navigate('/proctor/exams');
            } finally {
                setIsLoading(false);
            }
        };

        loadExam();
    }, [examId, isEditing, navigate]);

    const handleChange = (path, value) => {
        setExamData(prev => {
            if (path.includes('.')) {
                const [parent, child] = path.split('.');
                return { ...prev, [parent]: { ...prev[parent], [child]: value } };
            }
            return { ...prev, [path]: value };
        });
    };

    const handleSave = async (publish) => {
        // ── Marks validation ──
        const totalMarksFromQ = questions.reduce((s, q) => s + (q.marks || 0), 0);
        const expectedMarks = Number(examData.totalMarks) || 0;
        if (expectedMarks > 0 && totalMarksFromQ !== expectedMarks) {
            toast.error(`Marks mismatch: questions total ${totalMarksFromQ} marks but exam total is ${expectedMarks}. Please adjust before saving.`);
            return;
        }

        setIsSaving(true);
        try {
            if (isEditing) {
                // ── UPDATE MODE ──
                // 1. Update exam details
                await examService.updateExam(examId, examData);

                // 2. Delete all original questions, then re-add current ones
                // (simplest approach to handle adds/removes/reorders)
                for (const qId of originalQuestionIds) {
                    try {
                        await examService.deleteQuestion(examId, qId);
                    } catch {
                        // Question may have already been deleted; ignore
                    }
                }

                // 3. Add all current questions
                for (const q of questions) {
                    const { _id, ...questionData } = q; // strip _id before sending
                    await examService.addQuestion(examId, questionData);
                }

                toast.success('Exam updated successfully!');
            } else {
                // ── CREATE MODE ──
                // 1. Create the exam
                const examRes = await examService.createExam(examData);
                const newExamId = examRes.data._id;

                // 2. Add all questions
                for (const q of questions) {
                    await examService.addQuestion(newExamId, q);
                }

                // 3. Optionally publish
                if (publish) {
                    await examService.publishExam(newExamId);
                    toast.success('Exam published successfully!');
                } else {
                    toast.success('Exam saved as draft!');
                }
            }

            navigate('/proctor/exams');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save exam.');
        } finally {
            setIsSaving(false);
        }
    };

    // Show loading state while fetching exam data in edit mode
    if (isLoading) {
        return (
            <div className="exam-wizard">
                <div className="page-loading">Loading exam data…</div>
            </div>
        );
    }

    return (
        <div className="exam-wizard">
            <div className="exam-wizard__header">
                <h1 className="exam-wizard__title">
                    {isEditing ? 'Edit Exam' : 'Create New Exam'}
                </h1>
                {/* Step indicator */}
                <div className="exam-wizard__steps">
                    {STEPS.map((s, i) => (
                        <div key={i} className={`exam-wizard__step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}>
                            <span className="exam-wizard__step-num">{i < step ? '✓' : i + 1}</span>
                            <span className="exam-wizard__step-label">{s}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="exam-wizard__body">
                {step === 0 && (
                    <StepExamDetails data={examData} onChange={handleChange} onNext={() => setStep(1)} />
                )}
                {step === 1 && (
                    <StepQuestions
                        questions={questions}
                        onAdd={q => setQuestions(prev => [...prev, q])}
                        onRemove={i => setQuestions(prev => prev.filter((_, idx) => idx !== i))}
                        onUpdate={(i, updatedQ) => setQuestions(prev => prev.map((q, idx) => idx === i ? updatedQ : q))}
                        onNext={() => setStep(2)}
                        onBack={() => setStep(0)}
                    />
                )}
                {step === 2 && (
                    <StepReview
                        examData={examData}
                        questions={questions}
                        onBack={() => setStep(1)}
                        onSave={handleSave}
                        isSaving={isSaving}
                        isEditing={isEditing}
                    />
                )}
            </div>
        </div>
    );
}
