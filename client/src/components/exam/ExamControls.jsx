import React from 'react';

/**
 * ExamControls — fixed bottom navigation bar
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
}) {
    const isFirst = currentIndex === 0;
    const isLast = currentIndex === total - 1;

    return (
        <div className="exam-controls">
            <div className="exam-controls__left">
                <button
                    className="ec-btn ec-btn--secondary"
                    onClick={onPrevious}
                    disabled={isFirst}
                    type="button"
                >
                    Previous
                </button>
            </div>

            <div className="exam-controls__center">
                <button
                    className="ec-btn ec-btn--mark"
                    onClick={onMarkAndNext}
                    type="button"
                >
                    Mark for Review & Next
                </button>
            </div>

            <div className="exam-controls__right">
                {!isLast && (
                    <button
                        className="ec-btn ec-btn--ghost"
                        onClick={onNext}
                        type="button"
                    >
                        Next
                    </button>
                )}
                <button
                    className="ec-btn ec-btn--primary"
                    onClick={onSaveAndNext}
                    disabled={isSaving}
                    type="button"
                >
                    {isSaving ? 'Saving...' : isLast ? 'Save & Review' : 'Save & Next'}
                </button>
            </div>
        </div>
    );
}
