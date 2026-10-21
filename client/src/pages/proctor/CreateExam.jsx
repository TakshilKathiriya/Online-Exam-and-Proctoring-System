import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth';
import examService from '../../services/examService';

// ── Helper: convert ISO date to datetime-local format ──────────────────────────
function toDatetimeLocal(isoString) {
    if (!isoString) return '';
    const dt = new Date(isoString);
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

// ── Step 1: Exam Details Form ─────────────────────────────────────────────────
const StepExamDetails = ({ data, onChange, onNext }) => {
    const minDateTime = toDatetimeLocal(new Date());

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!data.title || !data.subject || !data.duration || !data.startTime || !data.endTime) {
            toast.error('Please fill in all required fields.');
            return;
        }
        const durationNum = Number(data.duration);
        if (isNaN(durationNum) || durationNum < 1 || durationNum > 480) {
            toast.error('Duration must be between 1 and 480 minutes.');
            return;
        }
        const totalMarksNum = Number(data.totalMarks);
        if (isNaN(totalMarksNum) || totalMarksNum < 1) {
            toast.error('Total marks must be a positive number of at least 1.');
            return;
        }
        const passingMarksNum = Number(data.passingMarks);
        if (isNaN(passingMarksNum) || passingMarksNum < 0) {
            toast.error('Passing marks cannot be negative.');
            return;
        }
        if (passingMarksNum > totalMarksNum) {
            toast.error('Passing marks cannot exceed total marks.');
            return;
        }
        if (new Date(data.startTime) < new Date(Date.now() - 60000)) {
            toast.error('Exam start time cannot be in the past. It must be scheduled from today onwards.');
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
                    <p className="auth-form__label">Exam Title *</p>
                    <input className="auth-form__input" value={data.title}
                        onChange={e => onChange('title', e.target.value)}
                        placeholder="e.g. Mid Semester Mathematics" maxLength={100} />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Subject *</p>
                    <input className="auth-form__input" value={data.subject}
                        onChange={e => onChange('subject', e.target.value)}
                        placeholder="e.g. Mathematics" />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Description</p>
                    <textarea className="auth-form__input exam-wizard__textarea" value={data.description}
                        onChange={e => onChange('description', e.target.value)}
                        placeholder="Optional exam description..." maxLength={500} rows={3} />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Duration (minutes) *</p>
                    <input className="auth-form__input" type="number" min={1} max={480}
                        value={data.duration}
                        onChange={e => {
                            const val = e.target.value;
                            if (val === '') { onChange('duration', ''); return; }
                            const num = parseInt(val, 10);
                            onChange('duration', isNaN(num) ? 1 : Math.max(1, Math.min(480, num)));
                        }}
                        placeholder="60" />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Total Marks</p>
                    <input className="auth-form__input" type="number" min={1}
                        value={data.totalMarks}
                        onChange={e => {
                            const val = e.target.value;
                            if (val === '') { onChange('totalMarks', ''); return; }
                            const num = parseInt(val, 10);
                            onChange('totalMarks', isNaN(num) ? 1 : Math.max(1, num));
                        }} />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Passing Marks</p>
                    <input className="auth-form__input" type="number" min={0}
                        value={data.passingMarks}
                        onChange={e => {
                            const val = e.target.value;
                            if (val === '') { onChange('passingMarks', ''); return; }
                            const num = parseInt(val, 10);
                            onChange('passingMarks', isNaN(num) ? 0 : Math.max(0, num));
                        }} />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">Start Time *</p>
                    <input className="auth-form__input" type="datetime-local"
                        min={minDateTime}
                        value={data.startTime} onChange={e => onChange('startTime', e.target.value)} />
                </div>
                <div className="auth-form__field">
                    <p className="auth-form__label">End Time *</p>
                    <input className="auth-form__input" type="datetime-local"
                        min={data.startTime || minDateTime}
                        value={data.endTime} onChange={e => onChange('endTime', e.target.value)} />
                </div>
            </div>

            <div className="auth-form__field" style={{ marginTop: '1.5rem' }}>
                <p className="auth-form__label">Restricted Access (Assigned Emails)</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                    Leave empty to make the exam open to all. Or provide a comma-separated list of student emails. Only these students will see and take the exam.
                </p>
                <textarea className="auth-form__input exam-wizard__textarea" rows={3}
                    value={data.assignedEmailsText}
                    onChange={e => onChange('assignedEmailsText', e.target.value)}
                    placeholder="student1@example.com, student2@example.com" />
                <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--primary-light)', cursor: 'pointer', fontWeight: 600 }}>
                        Upload CSV / Text File
                        <input type="file" accept=".csv, .txt" style={{ display: 'none' }}
                            onChange={(e) => {
                                const file = e.target.files[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = (evt) => {
                                    const text = evt.target.result;
                                    const emails = text.split(/[\r\n,]+/).map(el => el.trim()).filter(Boolean);
                                    const current = data.assignedEmailsText ? data.assignedEmailsText.split(',').map(el => el.trim()).filter(Boolean) : [];
                                    const unique = Array.from(new Set([...current, ...emails]));
                                    onChange('assignedEmailsText', unique.join(', '));
                                    e.target.value = null;
                                };
                                reader.readAsText(file);
                            }}
                        />
                    </label>
                </div>
            </div>

            <p className="exam-wizard__section-title">Proctoring Rules</p>
            <div className="exam-wizard__rules">
                {[
                    ['faceDetection', 'Face Detection'],
                    ['enableNoFaceLimit', 'Limit No-Face Violations'],
                    ['fullScreenRequired', 'Require Full Screen'],
                    ['blockCopyPaste', 'Block Copy/Paste'],
                    ['disableDevTools', 'Disable Dev Tools'],
                    ['blockMultiScreen', 'Block Multi-Screen & Mirroring'],
                    ['detectScreenAccess', 'Detect Screen Access & Duplicate Display (10s Countdown)'],
                ].map(([key, label]) => (
                    <label key={key} className="exam-wizard__toggle">
                        <input type="checkbox" checked={data.proctoringRules[key]}
                            onChange={e => onChange(`proctoringRules.${key}`, e.target.checked)} />
                        <span className="exam-wizard__toggle-label">{label}</span>
                    </label>
                ))}
                {data.proctoringRules.blockMultiScreen && (
                    <div className="auth-form__field">
                        <p className="auth-form__label">Multi-Screen Warning Limit (Auto-Submit)</p>
                        <input className="auth-form__input" type="number" min={1} max={10}
                            value={data.proctoringRules.multiScreenLimit ?? 1}
                            onChange={e => {
                                const val = e.target.value;
                                if (val === '') { onChange('proctoringRules.multiScreenLimit', 1); return; }
                                const num = parseInt(val, 10);
                                onChange('proctoringRules.multiScreenLimit', isNaN(num) ? 1 : Math.max(1, Math.min(10, num)));
                            }} />
                    </div>
                )}
                <div className="auth-form__field">
                    <p className="auth-form__label">Tab Switch Limit</p>
                    <input className="auth-form__input" type="number" min={0} max={10}
                        value={data.proctoringRules.tabSwitchLimit}
                        onChange={e => {
                            const val = e.target.value;
                            if (val === '') { onChange('proctoringRules.tabSwitchLimit', 0); return; }
                            const num = parseInt(val, 10);
                            onChange('proctoringRules.tabSwitchLimit', isNaN(num) ? 0 : Math.max(0, Math.min(10, num)));
                        }} />
                </div>
                {data.proctoringRules.enableNoFaceLimit && (
                    <div className="auth-form__field">
                        <p className="auth-form__label">No-Face Limit (Auto-Submit)</p>
                        <input className="auth-form__input" type="number" min={1} max={20}
                            value={data.proctoringRules.noFaceLimit ?? 3}
                            onChange={e => {
                                const val = e.target.value;
                                if (val === '') { onChange('proctoringRules.noFaceLimit', 1); return; }
                                const num = parseInt(val, 10);
                                onChange('proctoringRules.noFaceLimit', isNaN(num) ? 1 : Math.max(1, Math.min(20, num)));
                            }} />
                    </div>
                )}
                {data.proctoringRules.faceDetection && (
                    <div className="auth-form__field">
                        <p className="auth-form__label">Face Mismatch Limit (Auto-Submit)</p>
                        <input className="auth-form__input" type="number" min={1} max={20}
                            value={data.proctoringRules.faceMismatchLimit ?? 2}
                            onChange={e => {
                                const val = e.target.value;
                                if (val === '') { onChange('proctoringRules.faceMismatchLimit', 1); return; }
                                const num = parseInt(val, 10);
                                onChange('proctoringRules.faceMismatchLimit', isNaN(num) ? 1 : Math.max(1, Math.min(20, num)));
                            }} />
                    </div>
                )}
            </div>

            <div className="exam-wizard__actions">
                <button type="submit" className="btn btn--primary">Next: Add Questions</button>
            </div>
        </form>
    );
};

// ── Step 2: Question Builder ───────────────────────────────────────────────────
const EMPTY_MCQ = { type: 'mcq', questionText: '', options: ['', '', '', ''], correctAnswer: '', correctAnswers: [], multiCorrect: false, marks: 1, imageBase64: '', imageUrl: '' };
const EMPTY_DESC = { type: 'descriptive', questionText: '', referenceAnswer: '', marks: 5, imageBase64: '', imageUrl: '' };

const StepQuestions = ({ questions, onAdd, onRemove, onUpdate, onNext, onBack, totalMarks }) => {
    const [form, setForm] = useState({ ...EMPTY_MCQ });
    const [qType, setQType] = useState('mcq');
    const [editIndex, setEditIndex] = useState(null); // null = adding new, number = editing that index

    const isEditing = editIndex !== null;

    const switchType = (type) => {
        setQType(type);
        setForm(type === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });
        setEditIndex(null); // cancel any edit when switching type
    };

    // ── Image helpers ──────────────────────────────────────────────────────────
    const handleImageChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5 MB.'); return; }
        const reader = new FileReader();
        reader.onload = (evt) => {
            setForm(f => ({ ...f, imageBase64: evt.target.result, imageUrl: '' }));
        };
        reader.readAsDataURL(file);
        e.target.value = null; // reset so same file can be re-selected
    };

    const handleRemoveImage = () => {
        setForm(f => ({ ...f, imageBase64: '', imageUrl: '', removeImage: true }));
    };

    const handleOptionChange = (idx, val) => {
        const opts = [...form.options];
        opts[idx] = val;
        setForm(f => ({ ...f, options: opts }));
    };

    const handleAddOption = () => {
        if (form.options.length >= 10) { toast.error('Maximum 10 options allowed.'); return; }
        setForm(f => ({ ...f, options: [...f.options, ''] }));
    };

    const handleRemoveOption = (idx) => {
        if (form.options.length <= 2) { toast.error('At least 2 options are required.'); return; }
        const removedText = form.options[idx];
        const opts = form.options.filter((_, i) => i !== idx);
        setForm(f => ({
            ...f,
            options: opts,
            // If the removed option was the single correct answer, clear it
            correctAnswer: f.correctAnswer === removedText ? '' : f.correctAnswer,
            // Remove from multi-correct selections too
            correctAnswers: (f.correctAnswers || []).filter(a => a !== removedText),
        }));
    };

    const handleEditClick = (index) => {
        const q = questions[index];
        setQType(q.type);
        const isMulti = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0;
        setForm({
            ...q,
            options: q.options ? [...q.options] : ['', '', '', ''],
            correctAnswers: isMulti ? [...q.correctAnswers] : [],
            multiCorrect: isMulti,
            imageBase64: '',          // base64 cleared — existing URL shown via imageUrl
            imageUrl: q.imageUrl || '',
        });
        setEditIndex(index);
    };

    const handleCancelEdit = () => {
        setEditIndex(null);
        setForm(qType === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });
    };

    const handleToggleCorrectAnswer = (optText) => {
        setForm(f => {
            const current = f.correctAnswers || [];
            if (current.includes(optText)) {
                return { ...f, correctAnswers: current.filter(a => a !== optText) };
            }
            return { ...f, correctAnswers: [...current, optText] };
        });
    };

    const handleAddOrUpdate = () => {
        if (!form.questionText.trim()) { toast.error('Question text is required.'); return; }
        if (form.type === 'mcq') {
            if (form.options.length < 2) { toast.error('At least 2 options are required for MCQ.'); return; }
            if (form.options.some(o => !o.trim())) { toast.error('All options must be filled in before adding the question.'); return; }
            if (form.multiCorrect) {
                if (!form.correctAnswers || form.correctAnswers.length < 2) {
                    toast.error('Select at least 2 correct answers for a multi-correct question.'); return;
                }
            } else {
                if (!form.correctAnswer.trim()) { toast.error('Correct answer is required.'); return; }
            }
        }

        const budget = Number(totalMarks) || 0;
        const newMarks = Number(form.marks) || 0;
        const existingTotal = questions.reduce((s, q, idx) => {
            // Exclude the question being edited from the running total
            if (isEditing && idx === editIndex) return s;
            return s + (Number(q.marks) || 0);
        }, 0);
        const newRunningTotal = existingTotal + newMarks;

        // Guard: block add/update if it would exceed the marks budget
        if (budget > 0 && newRunningTotal > budget) {
            const remaining = budget - existingTotal;
            toast.error(
                `Cannot ${isEditing ? 'update' : 'add'} question: total marks would exceed the exam limit of ${budget}. ` +
                `Remaining budget: ${remaining} mark${remaining === 1 ? '' : 's'}.`
            );
            return;
        }

        if (isEditing) {
            onUpdate(editIndex, { ...form });
            toast.success('Question updated.');
            setEditIndex(null);
        } else {
            onAdd({ ...form });
        }
        setForm(qType === 'mcq' ? { ...EMPTY_MCQ } : { ...EMPTY_DESC });

        // Auto-advance to Review step when marks budget is exactly filled
        if (budget > 0 && newRunningTotal === budget) {
            toast.success(`All ${budget} marks assigned. Moving to review.`);
            // Small delay so the success toast is readable before navigation
            setTimeout(() => onNext(), 800);
        }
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
                            <span className="exam-wizard__q-badge">
                                {q.type === 'mcq'
                                    ? (Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0 ? 'MCQ (Multi)' : 'MCQ')
                                    : 'Desc'}
                            </span>
                            {editIndex === i && <span className="exam-wizard__q-edit-badge">Editing</span>}
                            {(q.imageBase64 || q.imageUrl) && (
                                <span title="Has image" style={{ fontSize: '0.75rem', color: 'var(--primary-light, #818cf8)', display: 'flex', alignItems: 'center', gap: '2px' }}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                                </span>
                            )}
                            <span className="exam-wizard__q-text">{q.questionText}</span>
                            <span className="exam-wizard__q-marks">{q.marks} mk</span>
                            <button className="exam-wizard__q-remove" onClick={(e) => { e.stopPropagation(); onRemove(i); if (editIndex === i) handleCancelEdit(); }}
                                title="Remove question">&times;</button>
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
                    <p className="auth-form__label">Question Text *</p>
                    <textarea className="auth-form__input exam-wizard__textarea" rows={3}
                        value={form.questionText}
                        onChange={e => setForm(f => ({ ...f, questionText: e.target.value }))}
                        placeholder="Enter question..." />
                </div>

                {/* ── Optional Question Image ─────────────────────────────── */}
                <div className="auth-form__field">
                    <p className="auth-form__label">Question Image <span style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: '0.8rem' }}>(optional)</span></p>
                    {/* Preview area */}
                    {(form.imageBase64 || form.imageUrl) && (
                        <div style={{
                            position: 'relative',
                            display: 'inline-block',
                            marginBottom: '0.75rem',
                            borderRadius: '0.5rem',
                            overflow: 'hidden',
                            border: '1px solid var(--border-color, rgba(255,255,255,0.12))',
                        }}>
                            <img
                                src={form.imageBase64 || form.imageUrl}
                                alt="Question preview"
                                style={{ display: 'block', maxHeight: '180px', maxWidth: '100%', objectFit: 'contain' }}
                            />
                            <button
                                type="button"
                                onClick={handleRemoveImage}
                                title="Remove image"
                                style={{
                                    position: 'absolute',
                                    top: '6px',
                                    right: '6px',
                                    background: 'rgba(0,0,0,0.65)',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '50%',
                                    width: '26px',
                                    height: '26px',
                                    fontSize: '1rem',
                                    lineHeight: '1',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >&times;</button>
                        </div>
                    )}
                    {/* Upload button */}
                    {!(form.imageBase64 || form.imageUrl) && (
                        <label style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.45rem 1rem',
                            borderRadius: '0.4rem',
                            border: '1.5px dashed var(--primary-light, #818cf8)',
                            color: 'var(--primary-light, #818cf8)',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'background 0.15s',
                        }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(129,140,248,0.08)'}
                            onMouseLeave={e => e.currentTarget.style.background = ''}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                            Upload Image
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/gif,image/webp"
                                style={{ display: 'none' }}
                                onChange={handleImageChange}
                            />
                        </label>
                    )}
                    {(form.imageBase64 || form.imageUrl) && (
                        <label style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            marginLeft: '0.5rem',
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.4rem',
                            border: '1px solid var(--border-color, rgba(255,255,255,0.18))',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                        }}>
                            Replace Image
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/gif,image/webp"
                                style={{ display: 'none' }}
                                onChange={handleImageChange}
                            />
                        </label>
                    )}
                </div>

                {qType === 'mcq' && (
                    <>
                        <div className="exam-wizard__options">
                            {form.options.map((opt, i) => (
                                <div key={i} className="auth-form__field" style={{ position: 'relative' }}>
                                    <p className="auth-form__label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>Option {String.fromCharCode(65 + i)}</span>
                                        {form.options.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveOption(i)}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    color: '#f87171',
                                                    cursor: 'pointer',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 600,
                                                    padding: '0 0.25rem',
                                                    lineHeight: 1,
                                                }}
                                                title={`Remove option ${String.fromCharCode(65 + i)}`}
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </p>
                                    <input className="auth-form__input" value={opt}
                                        onChange={e => handleOptionChange(i, e.target.value)}
                                        placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                                </div>
                            ))}

                            {form.options.length < 10 && (
                                <div className="auth-form__field">
                                    <p className="auth-form__label" style={{ opacity: 0.65 }}>
                                        <span>Option {String.fromCharCode(65 + form.options.length)}</span>
                                    </p>
                                    <button
                                        type="button"
                                        className="auth-form__input exam-wizard__add-option-btn"
                                        onClick={handleAddOption}
                                    >
                                        + Add Option
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Multi-correct toggle */}
                        <div className="auth-form__field" style={{ marginBottom: '0.75rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                                <input
                                    type="checkbox"
                                    checked={!!form.multiCorrect}
                                    onChange={e => setForm(f => ({
                                        ...f,
                                        multiCorrect: e.target.checked,
                                        // Reset both answer fields when toggling
                                        correctAnswer: '',
                                        correctAnswers: [],
                                    }))}
                                />
                                Allow multiple correct answers
                            </label>
                        </div>

                        {/* Correct answer selector */}
                        {form.multiCorrect ? (
                            <div className="auth-form__field">
                                <p className="auth-form__label">Correct Answers * (select all that apply)</p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.25rem' }}>
                                    {form.options.map((opt, i) => {
                                        const checked = (form.correctAnswers || []).includes(opt);
                                        return (
                                            <label key={i} style={{
                                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                                cursor: 'pointer', fontSize: '0.9rem',
                                                padding: '0.4rem 0.6rem',
                                                borderRadius: '0.4rem',
                                                background: checked ? 'rgba(34,197,94,0.08)' : 'transparent',
                                                border: checked ? '1px solid rgba(34,197,94,0.3)' : '1px solid transparent',
                                                transition: 'all 0.15s',
                                            }}>
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleToggleCorrectAnswer(opt)}
                                                    disabled={!opt.trim()}
                                                />
                                                <span style={{ fontWeight: 600, marginRight: '0.25rem' }}>{String.fromCharCode(65 + i)}.</span>
                                                <span>{opt || '(empty)'}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                                {form.correctAnswers && form.correctAnswers.length > 0 && (
                                    <p style={{ fontSize: '0.78rem', color: '#22c55e', marginTop: '0.4rem' }}>
                                        {form.correctAnswers.length} correct answer{form.correctAnswers.length !== 1 ? 's' : ''} selected
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div className="auth-form__field">
                                <p className="auth-form__label">Correct Answer *</p>
                                <select className="auth-form__input" value={form.correctAnswer}
                                    onChange={e => setForm(f => ({ ...f, correctAnswer: e.target.value }))}>
                                    <option value="">Select correct option</option>
                                    {form.options.map((opt, i) => (
                                        <option key={i} value={opt}>{String.fromCharCode(65 + i)}: {opt || '(empty)'}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </>
                )}

                {qType === 'descriptive' && (
                    <div className="auth-form__field">
                        <p className="auth-form__label">Reference Answer (for AI grading)</p>
                        <textarea className="auth-form__input exam-wizard__textarea" rows={4}
                            value={form.referenceAnswer}
                            onChange={e => setForm(f => ({ ...f, referenceAnswer: e.target.value }))}
                            placeholder="Model answer used by AI to grade student responses..." />
                    </div>
                )}

                <div className="auth-form__field">
                    <p className="auth-form__label">Marks *</p>
                    <input className="auth-form__input" type="number" min={1} max={100} value={form.marks}
                        onChange={e => {
                            const val = e.target.value;
                            if (val === '') { setForm(f => ({ ...f, marks: '' })); return; }
                            const num = parseInt(val, 10);
                            setForm(f => ({ ...f, marks: isNaN(num) ? 1 : Math.max(1, Math.min(100, num)) }));
                        }} />
                    {(() => {
                        const budget = Number(totalMarks) || 0;
                        if (budget <= 0) return null;
                        const usedByOthers = questions.reduce((s, q, idx) => {
                            if (isEditing && idx === editIndex) return s;
                            return s + (Number(q.marks) || 0);
                        }, 0);
                        const remaining = budget - usedByOthers;
                        const currentInput = Number(form.marks) || 0;
                        const wouldExceed = currentInput > remaining;
                        return (
                            <p style={{
                                fontSize: '0.78rem',
                                marginTop: '0.35rem',
                                color: wouldExceed ? '#f87171' : 'var(--text-secondary)',
                                fontWeight: wouldExceed ? 600 : 400,
                            }}>
                                Marks used: {usedByOthers + currentInput} / {budget}
                                {wouldExceed && ' - Exceeds exam total marks limit'}
                            </p>
                        );
                    })()}
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <button type="button" className={`btn ${isEditing ? 'btn--primary' : 'btn--secondary'}`} onClick={handleAddOrUpdate}>
                        {isEditing ? 'Update Question' : '+ Add Question'}
                    </button>
                    {isEditing && (
                        <button type="button" className="btn btn--ghost" onClick={handleCancelEdit}>
                            Cancel Edit
                        </button>
                    )}
                </div>
            </div>

            <div className="exam-wizard__actions">
                <button type="button" className="btn btn--ghost" onClick={onBack}>Back</button>
                <button type="button" className="btn btn--primary" onClick={onNext}
                    disabled={questions.length === 0}>
                    Next: Review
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
                        <span className="alert__icon">!</span>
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
                <h3 className="exam-wizard__review-title">Exam Summary</h3>
                <div className="exam-wizard__review-grid">
                    <div><p className="label">Title</p><p className="exam-wizard__review-val">{examData.title}</p></div>
                    <div><p className="label">Subject</p><p className="exam-wizard__review-val">{examData.subject}</p></div>
                    <div><p className="label">Duration</p><p className="exam-wizard__review-val">{examData.duration} min</p></div>
                    <div><p className="label">Total Marks</p><p className="exam-wizard__review-val">{examData.totalMarks}</p></div>
                    <div><p className="label">Passing Marks</p><p className="exam-wizard__review-val">{examData.passingMarks}</p></div>
                    <div><p className="label">Questions</p><p className="exam-wizard__review-val">{questions.length}</p></div>
                    <div>
                        <p className="label">Marks from questions</p>
                        <p className="exam-wizard__review-val" style={marksMismatch ? { color: '#f87171', fontWeight: 700 } : {}}>
                            {totalMarksFromQ}{marksMismatch ? ` (expected ${expectedMarks})` : ''}
                        </p>
                    </div>
                    <div><p className="label">Start</p><p className="exam-wizard__review-val">{new Date(examData.startTime).toLocaleString()}</p></div>
                    <div><p className="label">End</p><p className="exam-wizard__review-val">{new Date(examData.endTime).toLocaleString()}</p></div>
                    <div>
                        <p className="label">Proctoring</p>
                        <p className="exam-wizard__review-val">
                            {examData.proctoringRules.faceDetection ? 'Face Detection' : 'No Face Detection'}
                            {examData.proctoringRules.faceDetection ? ` (Max ${examData.proctoringRules.faceMismatchLimit ?? 2} mismatch warnings)` : ''}
                            {examData.proctoringRules.enableNoFaceLimit ? ` (Max ${examData.proctoringRules.noFaceLimit ?? 3} no-face warnings)` : ''}
                            {` · Max ${examData.proctoringRules.tabSwitchLimit} tab switches`}
                            {examData.proctoringRules.blockMultiScreen ? ` · Max ${examData.proctoringRules.multiScreenLimit ?? 1} multi-screen warnings` : ''}
                            {examData.proctoringRules.detectScreenAccess ? ' · 10s Screen Access Warning' : ''}
                        </p>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                        <p className="label">Assigned Students</p>
                        <p className="exam-wizard__review-val">
                            {examData.assignedEmailsText.trim() 
                                ? `${examData.assignedEmailsText.split(',').filter(e=>e.trim()).length} student(s) assigned` 
                                : 'Open to all (No restriction)'}
                        </p>
                    </div>
                </div>
                <h4 className="exam-wizard__review-sub">Questions ({questions.length})</h4>
                <ol className="exam-wizard__review-qlist">
                    {questions.map((q, i) => (
                        <li key={i}>
                            <p className="exam-wizard__review-qline">
                                <span className="exam-wizard__q-badge">{q.type === 'mcq' ? 'MCQ' : 'Desc'}</span>
                                {' '}{q.questionText} <em>({q.marks} mk)</em>
                            </p>
                            {(q.imageBase64 || q.imageUrl) && (
                                <img
                                    src={q.imageBase64 || q.imageUrl}
                                    alt={`Question ${i + 1} image`}
                                    style={{
                                        marginTop: '0.4rem',
                                        maxHeight: '100px',
                                        maxWidth: '200px',
                                        objectFit: 'contain',
                                        borderRadius: '0.35rem',
                                        border: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                                    }}
                                />
                            )}
                        </li>
                    ))}
                </ol>
            </div>
            <div className="exam-wizard__actions">
                <button type="button" className="btn btn--ghost" onClick={onBack} disabled={isSaving}>Back</button>
                <button type="button" className="btn btn--secondary" onClick={() => onSave(false)} disabled={isSaving || marksMismatch}>
                    {isSaving ? 'Saving...' : isEditing ? 'Update as Draft' : 'Save as Draft'}
                </button>
                {!isEditing && (
                    <button type="button" className="btn btn--primary" onClick={() => onSave(true)} disabled={isSaving || marksMismatch}>
                        {isSaving ? 'Publishing...' : 'Publish Now'}
                    </button>
                )}
            </div>
        </div>
    );
};

// ── Main Wizard Component ──────────────────────────────────────────────────────
const INITIAL_EXAM = {
    title: '', description: '', subject: '', duration: 60,
    totalMarks: 100, passingMarks: 40,
    startTime: '', endTime: '',
    assignedEmailsText: '',
    proctoringRules: {
        faceDetection: true, tabSwitchLimit: 3,
        faceMismatchLimit: 2,
        enableNoFaceLimit: true, noFaceLimit: 3,
        fullScreenRequired: true, blockCopyPaste: true, disableDevTools: true,
        blockMultiScreen: true, multiScreenLimit: 1,
        detectScreenAccess: true,
    },
};

const STEPS = ['Exam Details', 'Add Questions', 'Review & Publish'];

export default function CreateExam() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const basePath = user?.role === 'admin' ? '/admin' : '/proctor';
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
                    assignedEmailsText: exam.assignedEmails ? exam.assignedEmails.join(', ') : '',
                    proctoringRules: {
                        faceDetection: exam.proctoringRules?.faceDetection ?? true,
                        tabSwitchLimit: exam.proctoringRules?.tabSwitchLimit ?? 3,
                        faceMismatchLimit: exam.proctoringRules?.faceMismatchLimit ?? 2,
                        enableNoFaceLimit: exam.proctoringRules?.enableNoFaceLimit ?? true,
                        noFaceLimit: exam.proctoringRules?.noFaceLimit ?? 3,
                        fullScreenRequired: exam.proctoringRules?.fullScreenRequired ?? true,
                        blockCopyPaste: exam.proctoringRules?.blockCopyPaste ?? true,
                        disableDevTools: exam.proctoringRules?.disableDevTools ?? true,
                        blockMultiScreen: exam.proctoringRules?.blockMultiScreen ?? true,
                        multiScreenLimit: exam.proctoringRules?.multiScreenLimit ?? 1,
                        detectScreenAccess: exam.proctoringRules?.detectScreenAccess ?? true,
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
                        correctAnswers: q.correctAnswers || [],
                        referenceAnswer: q.referenceAnswer || '',
                        marks: q.marks || 1,
                        imageUrl: q.imageUrl || '',
                        imagePublicId: q.imagePublicId || '',
                        imageBase64: '',
                    }));
                    setQuestions(mappedQuestions);
                    setOriginalQuestionIds(exam.questions.map(q => q._id));
                }
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load exam data.');
                navigate(`${basePath}/exams`);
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
            const payload = {
                ...examData,
                assignedEmails: examData.assignedEmailsText
                    .split(',')
                    .map(e => e.trim().toLowerCase())
                    .filter(e => e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
            };

            if (isEditing) {
                // ── UPDATE MODE ──
                // 1. Update exam details
                await examService.updateExam(examId, payload);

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
                const examRes = await examService.createExam(payload);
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

            navigate(`${basePath}/exams`);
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
                            <span className="exam-wizard__step-num">
                                {i < step ? (
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                                ) : i + 1}
                            </span>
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
                        totalMarks={examData.totalMarks}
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
