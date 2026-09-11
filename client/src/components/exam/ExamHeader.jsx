import React from 'react';

/**
 * ExamHeader — fixed top bar during exam
 */
export default function ExamHeader({
    examTitle,
    subject,
    studentName,
    formatted,
    isWarning,
    isCritical,
    isFullscreen,
    onEnterFullscreen,
    tabSwitchCount,
    fullscreenExitCount,
    tabSwitchLimit = 3,
    onSubmit,
}) {
    const timerClass = isCritical
        ? 'exam-header__timer exam-header__timer--critical'
        : isWarning
            ? 'exam-header__timer exam-header__timer--warning'
            : 'exam-header__timer';

    const violations = tabSwitchCount + fullscreenExitCount;

    return (
        <header className="exam-header">
            {/* Left: exam info */}
            <div className="exam-header__left">
                <div className="exam-header__title">{examTitle}</div>
                <div className="exam-header__subject">{subject}</div>
            </div>

            {/* Center: student + timer */}
            <div className="exam-header__center">
                <div className="exam-header__student">{studentName}</div>
                <div className={timerClass}>
                    <span className="exam-header__timer-label">Time Remaining</span>
                    <span className="exam-header__timer-value">{formatted}</span>
                </div>
            </div>

            {/* Right: controls */}
            <div className="exam-header__right">
                {/* Fullscreen indicator */}
                <button
                    className={`exam-header__fullscreen-btn${isFullscreen ? ' exam-header__fullscreen-btn--active' : ''}`}
                    onClick={onEnterFullscreen}
                    title={isFullscreen ? 'Fullscreen active' : 'Enter fullscreen'}
                    type="button"
                >
                    {isFullscreen ? 'Fullscreen Active' : 'Enter Fullscreen'}
                </button>

                {/* Monitoring indicator */}
                <div className={`exam-header__monitor${violations > 0 ? ' exam-header__monitor--warn' : ''}`}>
                    <span className="exam-header__monitor-dot" />
                    <span>Monitored</span>
                    {tabSwitchCount > 0 && (
                        <span className={`exam-header__monitor-count${tabSwitchCount >= tabSwitchLimit ? ' exam-header__monitor-count--critical' : ''}`}>
                            Tabs: {tabSwitchCount}/{tabSwitchLimit}
                        </span>
                    )}
                </div>

                {/* Submit */}
                <button className="exam-header__submit-btn" onClick={onSubmit} type="button">
                    Submit Exam
                </button>
            </div>
        </header>
    );
}
