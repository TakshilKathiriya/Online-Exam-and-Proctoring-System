import React from 'react';

/**
 * NavigationPanel — right sidebar with question state grid
 * States: unvisited | unanswered | answered | marked | answered-marked | current
 */
export default function NavigationPanel({ questions, questionStates, currentIndex, onNavigate, studentName, disabled = false }) {
    const getState = (questionId) => {
        const s = questionStates.find(qs => qs.questionId === questionId || qs.questionId?._id === questionId);
        return s?.status || 'unvisited';
    };

    const counts = {
        answered: questionStates.filter(s => s.status === 'answered' || s.status === 'answered-marked').length,
        unanswered: questionStates.filter(s => s.status === 'unanswered').length,
        marked: questionStates.filter(s => s.status === 'marked' || s.status === 'answered-marked').length,
        unvisited: questionStates.filter(s => s.status === 'unvisited').length,
    };

    return (
        <div className={`nav-panel${disabled ? ' nav-panel--disabled' : ''}`}>
            {/* Student info */}
            <div className="nav-panel__student">
                <div className="nav-panel__avatar">{studentName?.charAt(0)?.toUpperCase() || 'S'}</div>
                <span className="nav-panel__name">{studentName}</span>
            </div>

            {/* Summary counts */}
            <div className="nav-panel__summary">
                <div className="nav-summary-item nav-summary-item--answered">
                    <span className="nav-summary-dot" />
                    <span>{counts.answered} Answered</span>
                </div>
                <div className="nav-summary-item nav-summary-item--unanswered">
                    <span className="nav-summary-dot" />
                    <span>{counts.unanswered} Not Answered</span>
                </div>
                <div className="nav-summary-item nav-summary-item--marked">
                    <span className="nav-summary-dot" />
                    <span>{counts.marked} Marked</span>
                </div>
                <div className="nav-summary-item nav-summary-item--unvisited">
                    <span className="nav-summary-dot" />
                    <span>{counts.unvisited} Not Visited</span>
                </div>
            </div>

            <div className="nav-panel__label">Questions</div>

            {/* Question grid */}
            <div className="nav-panel__grid">
                {questions.map((q, i) => {
                    const state = getState(q._id);
                    const isCurrent = i === currentIndex;
                    return (
                        <button
                            key={q._id}
                            className={`nav-btn nav-btn--${state}${isCurrent ? ' nav-btn--current' : ''}`}
                            onClick={() => !disabled && onNavigate(i)}
                            disabled={disabled}
                            title={`Question ${i + 1}: ${state}`}
                            type="button"
                        >
                            {i + 1}
                        </button>
                    );
                })}
            </div>

            {/* Legend */}
            <div className="nav-panel__legend">
                <div className="nav-legend-item"><span className="nav-btn nav-btn--answered nav-btn--mini" /> Answered</div>
                <div className="nav-legend-item"><span className="nav-btn nav-btn--unanswered nav-btn--mini" /> Not Answered</div>
                <div className="nav-legend-item"><span className="nav-btn nav-btn--marked nav-btn--mini" /> Marked</div>
                <div className="nav-legend-item"><span className="nav-btn nav-btn--answered-marked nav-btn--mini" /> Ans. & Marked</div>
                <div className="nav-legend-item"><span className="nav-btn nav-btn--unvisited nav-btn--mini" /> Not Visited</div>
            </div>
        </div>
    );
}
