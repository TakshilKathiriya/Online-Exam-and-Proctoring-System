import React from 'react';

/**
 * ExamControls — fixed bottom navigation bar
 *
 * Layout (3 zones):
 *  LEFT   │  Previous
 *  CENTER │  Mark for Review & Next · Clear Response
 *  RIGHT  │  Next (ghost)  ·  Save & Next / Save & Review (primary)
 */
export default function ExamControls({
    currentIndex,
    total,
    onPrevious,
    onSaveAndNext,
    onNext,
    onMarkAndNext,
    onClearResponse,
    isSaving,
    disabled = false,
}) {
    const isFirst = currentIndex === 0;
    const isLast  = currentIndex === total - 1;

    return (
        <div className={`exam-controls${disabled ? ' exam-controls--disabled' : ''}`}>

            {/* ── LEFT: Previous ── */}
            <div className="exam-controls__left">
                <button
                    id="ec-btn-previous"
                    className="ec-btn ec-btn--secondary"
                    onClick={onPrevious}
                    disabled={isFirst || disabled}
                    type="button"
                    title="Go to previous question"
                >
                    <svg viewBox="0 0 20 20" fill="currentColor" className="ec-btn__icon" aria-hidden="true">
                        <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clipRule="evenodd"/>
                    </svg>
                    Previous
                </button>
            </div>

            {/* ── CENTER: Mark for Review + Clear ── */}
            <div className="exam-controls__center">
                <button
                    id="ec-btn-mark"
                    className="ec-btn ec-btn--mark"
                    onClick={onMarkAndNext}
                    disabled={disabled}
                    type="button"
                    title="Mark this question for review and go to next"
                >
                    Mark &amp; Review
                </button>

                <button
                    id="ec-btn-clear"
                    className="ec-btn ec-btn--ghost ec-btn--danger"
                    onClick={onClearResponse}
                    disabled={disabled}
                    type="button"
                    title="Clear your response for this question"
                >
                    Clear Response
                </button>
            </div>

            {/* ── RIGHT: Next (skip) + Save & Next (persist) ── */}
            <div className="exam-controls__right">
                {!isLast && (
                    <button
                        id="ec-btn-next"
                        className="ec-btn ec-btn--ghost"
                        onClick={onNext}
                        disabled={disabled}
                        type="button"
                        title="Skip to next question without saving"
                    >
                        Next
                        <svg viewBox="0 0 20 20" fill="currentColor" className="ec-btn__icon ec-btn__icon--right" aria-hidden="true">
                            <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd"/>
                        </svg>
                    </button>
                )}

                <button
                    id="ec-btn-save-next"
                    className="ec-btn ec-btn--primary"
                    onClick={onSaveAndNext}
                    disabled={isSaving || disabled}
                    type="button"
                    title={isLast ? 'Save answer and review all questions' : 'Save answer and go to next question'}
                >
                    {isSaving
                        ? <><span className="ec-btn__spinner" aria-hidden="true" />Saving…</>
                        : isLast
                            ? 'Save & Review'
                            : <>Save &amp; Next <svg viewBox="0 0 20 20" fill="currentColor" className="ec-btn__icon ec-btn__icon--right" aria-hidden="true"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd"/></svg></>
                    }
                </button>
            </div>
        </div>
    );
}
