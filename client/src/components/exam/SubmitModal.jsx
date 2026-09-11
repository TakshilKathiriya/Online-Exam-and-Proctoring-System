import React from 'react';

/**
 * SubmitModal — confirmation modal before final submission
 */
export default function SubmitModal({ exam, questions, questionStates, timeRemaining, onCancel, onConfirm, isSubmitting }) {
    const answered = questionStates.filter(s => s.status === 'answered' || s.status === 'answered-marked').length;
    const marked = questionStates.filter(s => s.status === 'marked' || s.status === 'answered-marked').length;
    const unanswered = questions.length - answered;

    const formatTime = (secs) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
    };

    return (
        <div className="submit-modal-overlay">
            <div className="submit-modal">
                <div className="submit-modal__header">
                    <h2>Submit Exam</h2>
                    <p>Please review your progress before submitting.</p>
                </div>

                <div className="submit-modal__summary">
                    <div className="submit-summary-row">
                        <span>Total Questions</span>
                        <strong>{questions.length}</strong>
                    </div>
                    <div className="submit-summary-row submit-summary-row--answered">
                        <span>Answered</span>
                        <strong>{answered}</strong>
                    </div>
                    <div className="submit-summary-row submit-summary-row--unanswered">
                        <span>Not Answered</span>
                        <strong>{unanswered}</strong>
                    </div>
                    <div className="submit-summary-row submit-summary-row--marked">
                        <span>Marked for Review</span>
                        <strong>{marked}</strong>
                    </div>
                    <div className="submit-summary-row">
                        <span>Time Remaining</span>
                        <strong>{formatTime(timeRemaining)}</strong>
                    </div>
                </div>

                <div className="submit-modal__warning">
                    <strong>Submission is final and cannot be undone.</strong> Once submitted, you will not be able to change your answers.
                </div>

                <div className="submit-modal__actions">
                    <button
                        className="submit-modal__cancel"
                        onClick={onCancel}
                        disabled={isSubmitting}
                        type="button"
                    >
                        Cancel
                    </button>
                    <button
                        className="submit-modal__confirm"
                        onClick={onConfirm}
                        disabled={isSubmitting}
                        type="button"
                    >
                        {isSubmitting ? 'Submitting...' : 'Submit Exam'}
                    </button>
                </div>
            </div>
        </div>
    );
}
