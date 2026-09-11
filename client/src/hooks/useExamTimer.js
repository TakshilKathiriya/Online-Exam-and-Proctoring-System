import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useExamTimer — countdown timer for exam taking
 *
 * @param {number} durationMinutes — total exam duration in minutes
 * @param {string} sessionKey      — unique key for sessionStorage persistence (use submissionId)
 * @param {Function} onExpire      — called when timer hits 0
 *
 * @returns {{ timeRemaining, isWarning, isCritical, formatted }}
 *   timeRemaining — seconds left
 *   isWarning     — true when ≤ 5 minutes left
 *   isCritical    — true when ≤ 1 minute left
 *   formatted     — "HH:MM:SS" string
 */
export function useExamTimer(durationMinutes, sessionKey, onExpire) {
    const totalSeconds = durationMinutes * 60;
    const storageKey = `exam_timer_${sessionKey}`;

    // Initialise from sessionStorage if resuming, otherwise full duration
    const getInitial = () => {
        try {
            const saved = sessionStorage.getItem(storageKey);
            if (saved) {
                const parsed = parseInt(saved, 10);
                if (!isNaN(parsed) && parsed > 0) return parsed;
            }
        } catch (_) { /* ignore */ }
        return totalSeconds;
    };

    const [timeRemaining, setTimeRemaining] = useState(getInitial);
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    // Format seconds → "HH:MM:SS"
    const formatted = useCallback((secs) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
    }, []);

    useEffect(() => {
        if (timeRemaining <= 0) {
            sessionStorage.removeItem(storageKey);
            onExpireRef.current?.();
            return;
        }

        const interval = setInterval(() => {
            setTimeRemaining(prev => {
                const next = prev - 1;
                if (next <= 0) {
                    clearInterval(interval);
                    sessionStorage.removeItem(storageKey);
                    onExpireRef.current?.();
                    return 0;
                }
                // Persist every 5 seconds to reduce storage writes
                if (next % 5 === 0) {
                    try { sessionStorage.setItem(storageKey, String(next)); } catch (_) { /* ignore */ }
                }
                return next;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, []); // run once on mount

    return {
        timeRemaining,
        isWarning: timeRemaining <= 300 && timeRemaining > 60,   // 5 min
        isCritical: timeRemaining <= 60,                          // 1 min
        formatted: formatted(timeRemaining),
    };
}
