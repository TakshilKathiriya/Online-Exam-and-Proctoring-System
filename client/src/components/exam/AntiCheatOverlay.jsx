import React, { useState, useEffect } from 'react';

/**
 * AntiCheatOverlay — non-blocking violation toasts.
 * Shows what violation happened (type + generic message).
 * Does NOT reveal how many violations remain — this is intentional
 * to prevent students from calculating how many times they can cheat.
 */
export default function AntiCheatOverlay({ warnings }) {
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

    if (visible.length === 0) return null;

    return (
        <div className="anticheat-overlay" role="alert" aria-live="assertive">
            {visible.map(w => (
                <div key={w.id} className={`anticheat-toast anticheat-toast--${w.type}`}>
                    <div className="anticheat-toast__icon">{getIcon(w.type)}</div>
                    <div className="anticheat-toast__body">
                        <strong className="anticheat-toast__title">{getTitle(w.type)}</strong>
                        <span className="anticheat-toast__msg">{getMessage(w.type)}</span>
                    </div>
                    <button
                        className="anticheat-toast__close"
                        onClick={() => setVisible(prev => prev.filter(x => x.id !== w.id))}
                        aria-label="Dismiss"
                    >&#x2715;</button>
                </div>
            ))}
        </div>
    );
}

function getIcon(type) {
    const iconProps = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" };
    switch (type) {
        case 'fullscreen_exit':
            return (
                <svg {...iconProps}>
                    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                </svg>
            );
        case 'copy_paste':
        case 'right_click':
        case 'devtools_open':
            return (
                <svg {...iconProps}>
                    <circle cx="12" cy="12" r="10" />
                    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                </svg>
            );
        case 'no_face':
            return (
                <svg {...iconProps}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="18" y1="8" x2="23" y2="13" />
                    <line x1="23" y1="8" x2="18" y2="13" />
                </svg>
            );
        case 'multiple_faces':
            return (
                <svg {...iconProps}>
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case 'camera_error':
            return (
                <svg {...iconProps}>
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
            );
        case 'tab_switch':
        default:
            return (
                <svg {...iconProps}>
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
            );
    }
}

function getTitle(type) {
    const titles = {
        tab_switch:      'Tab Switch Detected',
        fullscreen_exit: 'Fullscreen Exited',
        copy_paste:      'Copy/Paste Blocked',
        right_click:     'Right-Click Blocked',
        devtools_open:   'Developer Tools Detected',
        no_face:         'No Face Detected',
        multiple_faces:  'Multiple Faces Detected',
        camera_error:    'Webcam Error',
    };
    return titles[type] || 'Violation Detected';
}

function getMessage(type) {
    if (type === 'tab_switch')      return 'Switching away from the exam has been recorded.';
    if (type === 'fullscreen_exit') return 'You exited fullscreen. Please return immediately.';
    if (type === 'copy_paste')      return 'Copy, cut, and paste are not permitted during this exam.';
    if (type === 'right_click')     return 'Right-clicking is disabled during the exam.';
    if (type === 'devtools_open')   return 'Developer tools usage has been detected and logged.';
    if (type === 'no_face')         return 'No face detected. Please look directly at the webcam.';
    if (type === 'multiple_faces')  return 'Multiple faces detected. Ensure you are alone.';
    if (type === 'camera_error')    return 'Webcam access failed. Ensure camera permissions are allowed.';
    return 'Suspicious activity detected. This incident has been recorded.';
}
