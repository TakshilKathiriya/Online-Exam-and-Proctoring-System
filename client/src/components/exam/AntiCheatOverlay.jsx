import React, { useState, useEffect } from 'react';

/**
 * AntiCheatOverlay — non-blocking warning toasts for proctoring violations.
 * Shows violation type, remaining tab-switch allowance, and a persistent
 * fullscreen-exit reminder ribbon.
 */
export default function AntiCheatOverlay({ warnings, tabSwitchCount = 0, tabSwitchLimit = 3, fullscreenExitCount = 0 }) {
    const [visible, setVisible] = useState([]);

    useEffect(() => {
        if (!warnings || warnings.length === 0) return;
        const latest = warnings[warnings.length - 1];
        const id = Date.now();
        setVisible(prev => [...prev, { id, ...latest }]);
        const timer = setTimeout(() => {
            setVisible(prev => prev.filter(w => w.id !== id));
        }, 6000);
        return () => clearTimeout(timer);
    }, [warnings?.length]);

    const remaining = Math.max(0, tabSwitchLimit - tabSwitchCount);

    return (
        <>
            {/* Floating violation toasts */}
            {visible.length > 0 && (
                <div className="anticheat-overlay" role="alert" aria-live="assertive">
                    {visible.map(w => (
                        <div key={w.id} className={`anticheat-toast anticheat-toast--${w.type}`}>
                            <div className="anticheat-toast__icon">{getIcon(w.type)}</div>
                            <div className="anticheat-toast__body">
                                <strong className="anticheat-toast__title">{getTitle(w.type)}</strong>
                                <span className="anticheat-toast__msg">{getMessage(w.type, remaining)}</span>
                            </div>
                            <button
                                className="anticheat-toast__close"
                                onClick={() => setVisible(prev => prev.filter(x => x.id !== w.id))}
                                aria-label="Dismiss"
                            >&#x2715;</button>
                        </div>
                    ))}
                </div>
            )}

            {/* Persistent violation counter bar (shown once any violations exist) */}
            {(tabSwitchCount > 0 || fullscreenExitCount > 0) && (
                <div className="anticheat-status-bar">
                    {tabSwitchCount > 0 && (
                        <span className={`anticheat-status-bar__item${remaining <= 1 ? ' anticheat-status-bar__item--critical' : remaining <= 2 ? ' anticheat-status-bar__item--warn' : ''}`}>
                            Tab Switches: {tabSwitchCount} / {tabSwitchLimit}
                            {remaining > 0 && <em> ({remaining} remaining)</em>}
                            {remaining === 0 && <em> — Limit reached!</em>}
                        </span>
                    )}
                    {fullscreenExitCount > 0 && (
                        <span className="anticheat-status-bar__item anticheat-status-bar__item--warn">
                            Fullscreen Exits: {fullscreenExitCount}
                        </span>
                    )}
                </div>
            )}
        </>
    );
}

function getIcon(type) {
    const icons = {
        tab_switch:      '⚠',
        fullscreen_exit: '⛶',
        copy_paste:      '⊘',
        right_click:     '⊘',
        devtools_open:   '⛔',
    };
    return icons[type] || '⚠';
}

function getTitle(type) {
    const titles = {
        tab_switch:      'Tab Switch Detected',
        fullscreen_exit: 'Fullscreen Exited',
        copy_paste:      'Copy/Paste Blocked',
        right_click:     'Right-Click Blocked',
        devtools_open:   'Developer Tools Detected',
    };
    return titles[type] || 'Violation Detected';
}

function getMessage(type, remaining) {
    if (type === 'tab_switch') {
        if (remaining <= 0) return 'Tab switch limit reached. Exam has been auto-submitted.';
        return `This tab switch has been recorded. You have ${remaining} switch${remaining !== 1 ? 'es' : ''} remaining before auto-submit.`;
    }
    if (type === 'fullscreen_exit') return 'You exited fullscreen. This violation has been logged. Please return to fullscreen immediately.';
    if (type === 'copy_paste')     return 'Copy, cut, and paste are not permitted during this exam.';
    if (type === 'right_click')    return 'Right-clicking is disabled during the exam.';
    if (type === 'devtools_open')  return 'Developer tools usage has been detected and logged.';
    return 'Suspicious activity detected. This incident has been recorded.';
}
