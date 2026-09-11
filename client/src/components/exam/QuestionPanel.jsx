import React from 'react';

/**
 * QuestionPanel — renders a single question with its answer controls.
 * Supports: mcq, msq (multiple-select), numerical, truefalse, descriptive.
 *
 * @prop {number[]|null} optionOrder  — Per-student shuffled index array from server.
 *   e.g. [2, 0, 3, 1] means display question.options in that index order.
 *   If null/empty, original order is used.
 */
export default function QuestionPanel({ question, index, total, answer, onAnswer, onClear, optionOrder }) {
    if (!question) return null;

    // Apply server-provided option shuffle (or use original order)
    const getDisplayOptions = (opts) => {
        if (!optionOrder || optionOrder.length !== opts.length) return opts;
        return optionOrder.map(i => opts[i]);
    };

    const handleMCQ = (option) => onAnswer(option);
    const handleMSQ = (option) => {
        const current = Array.isArray(answer) ? answer : [];
        if (current.includes(option)) {
            onAnswer(current.filter(o => o !== option));
        } else {
            onAnswer([...current, option]);
        }
    };
    const handleNumerical = (val) => {
        const num = val === '' ? null : Number(val);
        onAnswer(num);
    };
    const handleTrueFalse = (val) => onAnswer(val);
    const handleDescriptive = (val) => onAnswer(val);

    return (
        <div className="qp-container">
            {/* Question header */}
            <div className="qp-header">
                <span className="qp-counter">Question {index + 1} of {total}</span>
                <span className="qp-type-badge">{getTypeLabel(question.type)}</span>
                <span className="qp-marks">{question.marks} Mark{question.marks !== 1 ? 's' : ''}</span>
            </div>

            {/* Question text */}
            <div className="qp-text">{question.questionText}</div>

            {/* Answer area */}
            <div className="qp-answers">
                {question.type === 'mcq' && (
                    <div className="qp-options">
                        {getDisplayOptions(question.options).map((opt, i) => (
                            <label key={i} className={`qp-option${answer === opt ? ' qp-option--selected' : ''}`}>
                                <input
                                    type="radio"
                                    name={`q_${question._id}`}
                                    value={opt}
                                    checked={answer === opt}
                                    onChange={() => handleMCQ(opt)}
                                />
                                <span className="qp-option-key">{String.fromCharCode(65 + i)}</span>
                                <span className="qp-option-text">{opt}</span>
                            </label>
                        ))}
                    </div>
                )}

                {question.type === 'msq' && (
                    <div className="qp-options">
                        <p className="qp-hint">Select all that apply</p>
                        {getDisplayOptions(question.options).map((opt, i) => {
                            const selected = Array.isArray(answer) && answer.includes(opt);
                            return (
                                <label key={i} className={`qp-option${selected ? ' qp-option--selected' : ''}`}>
                                    <input
                                        type="checkbox"
                                        value={opt}
                                        checked={selected}
                                        onChange={() => handleMSQ(opt)}
                                    />
                                    <span className="qp-option-key">{String.fromCharCode(65 + i)}</span>
                                    <span className="qp-option-text">{opt}</span>
                                </label>
                            );
                        })}
                    </div>
                )}

                {question.type === 'truefalse' && (
                    <div className="qp-options">
                        {['True', 'False'].map(val => (
                            <label key={val} className={`qp-option${answer === val ? ' qp-option--selected' : ''}`}>
                                <input
                                    type="radio"
                                    name={`q_${question._id}`}
                                    value={val}
                                    checked={answer === val}
                                    onChange={() => handleTrueFalse(val)}
                                />
                                <span className="qp-option-text">{val}</span>
                            </label>
                        ))}
                    </div>
                )}

                {question.type === 'numerical' && (
                    <div className="qp-numerical">
                        <label className="qp-numerical-label">Enter your answer:</label>
                        <input
                            type="number"
                            className="qp-numerical-input"
                            value={answer ?? ''}
                            onChange={e => handleNumerical(e.target.value)}
                            placeholder="Type a number..."
                        />
                    </div>
                )}

                {question.type === 'descriptive' && (
                    <div className="qp-descriptive">
                        <label className="qp-descriptive-label">Your Answer:</label>
                        <textarea
                            className="qp-descriptive-input"
                            rows={6}
                            value={answer ?? ''}
                            onChange={e => handleDescriptive(e.target.value)}
                            placeholder="Type your answer here..."
                        />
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
