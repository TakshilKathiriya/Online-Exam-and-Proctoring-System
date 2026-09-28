import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useExamTimer — countdown timer for exam taking
 *
 * @param {number} initialSeconds  — authoritative seconds from the server (replaces durationMinutes)
 * @param {string} sessionKey      — unique key for sessionStorage persistence (fallback only)
 * @param {Function} onExpire      — called when timer hits 0
 * @param {boolean} enabled        — only tick when true (after verification)
 *
 * @returns {{ timeRemaining, isWarning, isCritical, formatted }}
 *   timeRemaining — seconds left
 *   isWarning     — true when ≤ 5 minutes left
 *   isCritical    — true when ≤ 1 minute left
 *   formatted     — "HH:MM:SS" string
 */
export function useExamTimer(initialSeconds, sessionKey, onExpire, enabled = true) {
    const storageKey = `exam_timer_${sessionKey}`;

    // Use server-provided initialSeconds as the source of truth.
    // sessionStorage is only a fallback for when the server value is unavailable
    // (e.g. very old submissions without examDeadline). The server value always wins.
    const getInitial = () => {
        if (initialSeconds != null && initialSeconds > 0) return initialSeconds;
        // Fallback: try sessionStorage (legacy path — no examDeadline on server)
        try {
            const saved = sessionStorage.getItem(storageKey);
            if (saved) {
                const parsed = parseInt(saved, 10);
                if (!isNaN(parsed) && parsed > 0) return parsed;
            }
        } catch (_) { /* ignore */ }
        return 0;
    };

    const [timeRemaining, setTimeRemaining] = useState(getInitial);
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    // When initialSeconds changes (server data arrives), sync the timer
    useEffect(() => {
        if (initialSeconds != null && initialSeconds > 0) {
            setTimeRemaining(initialSeconds);
            // Clear stale sessionStorage so it doesn't override next load
            try { sessionStorage.removeItem(storageKey); } catch (_) {}
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialSeconds]);

    // Format seconds → "HH:MM:SS"
    const formatted = useCallback((secs) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
    }, []);

    useEffect(() => {
        if (!enabled) return;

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
                // Persist every 10 seconds as a fallback only (server deadline is authoritative)
                if (next % 10 === 0) {
                    try { sessionStorage.setItem(storageKey, String(next)); } catch (_) {}
                }
                return next;
            });
        }, 1000);

        return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled]);

    return {
        timeRemaining,
        isWarning: timeRemaining <= 300 && timeRemaining > 60,   // 5 min
        isCritical: timeRemaining <= 60,                          // 1 min
        formatted: formatted(timeRemaining),
    };
}
