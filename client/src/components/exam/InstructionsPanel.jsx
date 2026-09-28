import React from 'react';

/**
 * InstructionsPanel — modal panel shown during exam to recap rules and instructions
 */
export default function InstructionsPanel({ exam, onClose }) {
    if (!exam) return null;

    const formatDuration = (mins) => {
        if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60 > 0 ? `${mins % 60}m` : ''}`.trim();
        return `${mins} min`;
    };

    return (
        <div className="submit-modal-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
            <div className="submit-modal" onClick={e => e.stopPropagation()}>
                <div className="submit-modal__header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0 }}>Exam Instructions</h2>
                    <button 
                        onClick={onClose}
                        style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-secondary)' }}
                    >
                        &times;
                    </button>
                </div>

                <div className="submit-modal__summary" style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
                    <ul style={{ paddingLeft: '1.2rem', lineHeight: '1.8' }}>
                        <li>Total Questions: <strong>{exam.questions?.length || 0}</strong></li>
                        <li>Total Marks: <strong>{exam.totalMarks}</strong></li>
                        <li>Duration: <strong>{formatDuration(exam.duration)}</strong></li>
                        <li>Passing Marks: <strong>{exam.passingMarks}</strong></li>
                        <li>You <strong>can revisit</strong> questions during the exam.</li>
                        <li>The exam will <strong>auto-submit</strong> when the timer reaches 00:00:00.</li>
                    </ul>
                    
                    <h3 style={{ marginTop: '1.5rem', marginBottom: '0.5rem', fontSize: '1.1rem' }}>Proctoring Rules</h3>
                    <ul style={{ paddingLeft: '1.2rem', lineHeight: '1.8', color: 'var(--error-color)' }}>
                        {exam.proctoringRules?.fullScreenRequired && (
                            <li>Fullscreen mode is <strong>required</strong> throughout the exam.</li>
                        )}
                        {exam.proctoringRules?.blockCopyPaste && (
                            <li>Copy and paste is <strong>disabled</strong> during this exam.</li>
                        )}
                        <li>Tab switching will be <strong>detected and recorded</strong>.</li>
                        <li>Exiting fullscreen will be logged as a violation.</li>
                        <li>Do <strong>not</strong> refresh or close the browser window during the exam.</li>
                    </ul>
                </div>

                <div className="submit-modal__actions" style={{ justifyContent: 'center' }}>
                    <button
                        className="submit-modal__cancel"
                        onClick={onClose}
                        type="button"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
