import React, { useEffect, useRef, useState, useCallback } from 'react';

/**
 * QuestionPanel — renders a single question with its answer controls.
 * Supports: mcq, msq (multiple-select), numerical, truefalse, descriptive.
 *
 * Draft autosave: descriptive answers are saved to localStorage every 10 seconds
 * and on every keystroke (debounced 2s). On page reload, the draft is restored
 * automatically so no work is lost even if the browser crashes offline.
 *
 * @prop {number[]|null} optionOrder  — Per-student shuffled index array from server.
 *   e.g. [2, 0, 3, 1] means display question.options in that index order.
 *   If null/empty, original order is used.
 * @prop {Function} onClearDraft — called by parent after Save & Next to wipe draft
 */
export default function QuestionPanel({ question, index, total, answer, onAnswer, onClear, optionOrder, disabled = false, submissionId }) {
    if (!question) return null;

    const isDescriptive = question.type === 'descriptive';

    // ── Draft autosave for descriptive answers ────────────────────────────────
    const draftKey = submissionId ? `exam_draft_${submissionId}_${question._id}` : null;
    const debounceRef = useRef(null);
    const [draftRestored, setDraftRestored] = useState(false);
    const [draftStatus, setDraftStatus] = useState('idle');

    // On mount: restore draft if the answer from server is empty/null
    useEffect(() => {
        if (!isDescriptive || !draftKey) return;
        try {
            const draft = localStorage.getItem(draftKey);
            if (draft && (!answer || answer === '')) {
                onAnswer(draft);
                setDraftRestored(true);
                // Auto-clear the "restored" badge after 4 seconds
                setTimeout(() => setDraftRestored(false), 4000);
            }
        } catch { /* ignore */ }
    // Only run on question change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [question._id, draftKey]);

    // Save draft to localStorage when answer changes (debounced 600ms)
    useEffect(() => {
        if (!isDescriptive || !draftKey) return;
        if (!answer && answer !== 0) return; // nothing to save

        setDraftStatus('saving');
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            try {
                if (answer) {
                    localStorage.setItem(draftKey, answer);
                } else {
                    localStorage.removeItem(draftKey);
                }
                setDraftStatus('saved');
            } catch { /* storage full */ }
        }, 600);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [answer, draftKey, isDescriptive]);

    // Clear draft from localStorage when answer is explicitly cleared
    const handleClearWithDraft = useCallback(() => {
        if (draftKey) {
            try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
        }
        onClear?.();
    }, [draftKey, onClear]);

    // ── Option helpers ────────────────────────────────────────────────────────
    const getDisplayOptions = (opts) => {
        if (!optionOrder || optionOrder.length !== opts.length) return opts;
        return optionOrder.map(i => opts[i]);
    };

    const handleMCQ = (option) => { if (!disabled) onAnswer(option); };
    const handleMSQ = (option) => {
        if (disabled) return;
        const current = Array.isArray(answer) ? answer : [];
        if (current.includes(option)) {
            onAnswer(current.filter(o => o !== option));
        } else {
            onAnswer([...current, option]);
        }
    };
    const handleNumerical = (val) => {
        if (disabled) return;
        if (val === '') {
            onAnswer(null);
            return;
        }
        // Validate valid finite number, prevent exponential 'e' or invalid characters
        const cleanVal = val.replace(/[^0-9.-]/g, '');
        const num = Number(cleanVal);
        if (!isNaN(num) && isFinite(num)) {
            onAnswer(num);
        }
    };
    const handleTrueFalse   = (val) => { if (!disabled) onAnswer(val); };
    const handleDescriptive = (val) => { if (!disabled) onAnswer(val); };

    return (
        <div className={`qp-container${disabled ? ' qp-container--disabled' : ''}`}>
            {/* Question header */}
            <div className="qp-header">
                <span className="qp-counter">Question {index + 1} of {total}</span>
                <span className="qp-type-badge">{getTypeLabel(question.type)}</span>
                <span className="qp-marks">{question.marks} Mark{question.marks !== 1 ? 's' : ''}</span>
            </div>

            {/* Question text */}
            <p className="qp-text">{question.questionText}</p>

            {/* Question image (if uploaded by proctor) */}
            {question.imageUrl && (
                <div style={{
                    margin: '0.75rem 0 1rem',
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    display: 'inline-block',
                }}>
                    <img
                        src={question.imageUrl}
                        alt="Question figure"
                        style={{
                            display: 'block',
                            maxWidth: '100%',
                            maxHeight: '300px',
                            objectFit: 'contain',
                        }}
                    />
                </div>
            )}

            {/* Answer area */}
            <div className="qp-answers">
                {question.type === 'mcq' && (() => {
                    // Multi-correct MCQ: correctAnswers is a non-empty array stored by the proctor
                    const isMultiCorrect = Array.isArray(question.correctAnswers) && question.correctAnswers.length > 0;
                    if (isMultiCorrect) {
                        return (
                            <div className="qp-options">
                                <p className="qp-hint">Select all correct answers</p>
                                {getDisplayOptions(question.options).map((opt, i) => {
                                    const selected = Array.isArray(answer) && answer.includes(opt);
                                    return (
                                        <label key={i} className={`qp-option${selected ? ' qp-option--selected' : ''}${disabled ? ' qp-option--disabled' : ''}`}>
                                            <input
                                                type="checkbox"
                                                value={opt}
                                                checked={selected}
                                                onChange={() => {
                                                    if (disabled) return;
                                                    const current = Array.isArray(answer) ? answer : [];
                                                    if (current.includes(opt)) {
                                                        onAnswer(current.filter(o => o !== opt));
                                                    } else {
                                                        onAnswer([...current, opt]);
                                                    }
                                                }}
                                                disabled={disabled}
                                            />
                                            <span className="qp-option-key">{String.fromCharCode(65 + i)}</span>
                                            <p className="qp-option-text" style={{ margin: 0 }}>{opt}</p>
                                        </label>
                                    );
                                })}
                            </div>
                        );
                    }
                    // Single-correct MCQ: radio buttons
                    return (
                        <div className="qp-options">
                            {getDisplayOptions(question.options).map((opt, i) => (
                                <label key={i} className={`qp-option${answer === opt ? ' qp-option--selected' : ''}${disabled ? ' qp-option--disabled' : ''}`}>
                                    <input
                                        type="radio"
                                        name={`q_${question._id}`}
                                        value={opt}
                                        checked={answer === opt}
                                        onChange={() => handleMCQ(opt)}
                                        disabled={disabled}
                                    />
                                    <span className="qp-option-key">{String.fromCharCode(65 + i)}</span>
                                    <p className="qp-option-text" style={{ margin: 0 }}>{opt}</p>
                                </label>
                            ))}
                        </div>
                    );
                })()}

                {question.type === 'msq' && (
                    <div className="qp-options">
                        <p className="qp-hint">Select all that apply</p>
                        {getDisplayOptions(question.options).map((opt, i) => {
                            const selected = Array.isArray(answer) && answer.includes(opt);
                            return (
                                <label key={i} className={`qp-option${selected ? ' qp-option--selected' : ''}${disabled ? ' qp-option--disabled' : ''}`}>
                                    <input
                                        type="checkbox"
                                        value={opt}
                                        checked={selected}
                                        onChange={() => handleMSQ(opt)}
                                        disabled={disabled}
                                    />
                                    <span className="qp-option-key">{String.fromCharCode(65 + i)}</span>
                                    <p className="qp-option-text" style={{ margin: 0 }}>{opt}</p>
                                </label>
                            );
                        })}
                    </div>
                )}

                {question.type === 'truefalse' && (
                    <div className="qp-options">
                        {['True', 'False'].map(val => (
                            <label key={val} className={`qp-option${answer === val ? ' qp-option--selected' : ''}${disabled ? ' qp-option--disabled' : ''}`}>
                                <input
                                    type="radio"
                                    name={`q_${question._id}`}
                                    value={val}
                                    checked={answer === val}
                                    onChange={() => handleTrueFalse(val)}
                                    disabled={disabled}
                                />
                                <p className="qp-option-text" style={{ margin: 0 }}>{val}</p>
                            </label>
                        ))}
                    </div>
                )}

                {question.type === 'numerical' && (
                    <div className="qp-numerical">
                        <p className="qp-numerical-label" style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>Enter your answer:</p>
                        <input
                            type="number"
                            step="any"
                            className="qp-numerical-input"
                            value={answer ?? ''}
                            onChange={e => handleNumerical(e.target.value)}
                            onKeyDown={e => {
                                // Prevent invalid numeric input keys like 'e', 'E', '+'
                                if (['e', 'E', '+'].includes(e.key)) {
                                    e.preventDefault();
                                }
                            }}
                            placeholder="Type a number..."
                            disabled={disabled}
                        />
                    </div>
                )}

                {question.type === 'descriptive' && (
                    <div className="qp-descriptive">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                            <p className="qp-descriptive-label" style={{ margin: 0, fontWeight: 600 }}>Your Answer:</p>

                            {/* Draft autosave indicator */}
                            {draftRestored && (
                                <span style={{
                                    fontSize: '0.72rem', fontWeight: 600,
                                    color: '#065f46', background: '#d1fae5',
                                    border: '1px solid #6ee7b7',
                                    borderRadius: 6, padding: '2px 8px',
                                    animation: 'fadeIn 0.3s ease',
                                }}>
                                    Draft restored
                                </span>
                            )}
                            {answer && !draftRestored && draftKey && draftStatus !== 'idle' && (
                                <span style={{
                                    fontSize: '0.7rem',
                                    color: draftStatus === 'saved' ? '#10b981' : '#94a3b8',
                                    marginLeft: 'auto',
                                    fontWeight: 500,
                                    transition: 'color 0.2s',
                                }}>
                                    {draftStatus === 'saving' ? 'Saving draft...' : 'Draft saved'}
                                </span>
                            )}
                        </div>
                        <textarea
                            className="qp-descriptive-input"
                            rows={8}
                            value={answer ?? ''}
                            onChange={e => handleDescriptive(e.target.value)}
                            placeholder="Type your answer here... (auto-saved as draft)"
                            disabled={disabled}
                        />
                        {/* Character count */}
                        {answer && (
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8', textAlign: 'right', marginTop: '0.25rem' }}>
                                {String(answer).length} characters
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function getTypeLabel(type) {
    const map = {
        mcq: 'MCQ',
        msq: 'Multiple Select',
        numerical: 'Numerical',
        truefalse: 'True / False',
        descriptive: 'Descriptive',
    };
    return map[type] || type.toUpperCase();
}
