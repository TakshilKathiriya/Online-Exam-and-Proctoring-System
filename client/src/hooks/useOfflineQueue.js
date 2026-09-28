import { useState, useEffect, useRef, useCallback } from 'react';
import submissionService from '../services/submissionService';

const ANSWER_QUEUE_KEY  = 'exam_offline_answers';
const VIOLATION_QUEUE_KEY = 'exam_offline_violations';

// ── Helpers ──────────────────────────────────────────────────────────────────
const readQueue = (key) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
};

const writeQueue = (key, items) => {
    try { localStorage.setItem(key, JSON.stringify(items)); } catch { /* storage full */ }
};

const clearQueue = (key) => {
    try { localStorage.removeItem(key); } catch {}
};

const isNetworkError = (err) => {
    return !err.response ||
           err.code === 'ECONNABORTED' ||
           err.name === 'AbortError' ||
           (typeof err.message === 'string' && (
               err.message.includes('timeout') ||
               err.message.includes('Network Error') ||
               err.message.includes('Failed to fetch')
           ));
};

/**
 * useOfflineQueue — buffers saveAnswer and logViolation calls to localStorage
 * when the browser is offline and flushes them automatically on reconnect.
 *
 * @param {string}   submissionId     — active submission id
 * @param {boolean}  active           — only queue/flush when exam is active
 * @returns {{
 *   isOnline: boolean,
 *   answerQueueSize: number,
 *   violationQueueSize: number,
 *   queueAnswer: (questionId, type, response) => Promise<any>,
 *   queueViolation: (violationType, snapshot?) => Promise<any>,
 * }}
 */
export function useOfflineQueue(submissionId, active) {
    const [isOnline, setIsOnline] = useState(() => navigator.onLine);
    const [answerQueueSize, setAnswerQueueSize]       = useState(() => readQueue(ANSWER_QUEUE_KEY).length);
    const [violationQueueSize, setViolationQueueSize] = useState(() => readQueue(VIOLATION_QUEUE_KEY).length);
    const isFlushing = useRef(false);

    // Sync queue size state from localStorage
    const refreshSizes = useCallback(() => {
        setAnswerQueueSize(readQueue(ANSWER_QUEUE_KEY).length);
        setViolationQueueSize(readQueue(VIOLATION_QUEUE_KEY).length);
    }, []);

    // ── Flush answer queue in parallel ───────────────────────────────────────
    const flushAnswers = useCallback(async (subId) => {
        const queue = readQueue(ANSWER_QUEUE_KEY);
        if (!queue.length) return;

        const currentSubItems = queue.filter(item => item.submissionId === subId);
        const otherItems = queue.filter(item => item.submissionId !== subId);

        if (!currentSubItems.length) return;

        // Flush all pending answers concurrently in parallel (<300ms total)
        const results = await Promise.allSettled(
            currentSubItems.map(item =>
                submissionService.saveAnswer(item.submissionId, {
                    questionId: item.questionId,
                    type: item.type,
                    response: item.response,
                }, { timeout: 3500 })
            )
        );

        const failed = [...otherItems];
        let hasNetworkError = false;

        results.forEach((res, index) => {
            if (res.status === 'rejected') {
                failed.push(currentSubItems[index]);
                if (isNetworkError(res.reason)) {
                    hasNetworkError = true;
                }
            }
        });

        if (hasNetworkError) {
            setIsOnline(false);
        }

        writeQueue(ANSWER_QUEUE_KEY, failed);
        setAnswerQueueSize(failed.length);
    }, []);

    // ── Flush violation queue in parallel ─────────────────────────────────────
    const flushViolations = useCallback(async (subId) => {
        const queue = readQueue(VIOLATION_QUEUE_KEY);
        if (!queue.length) return;

        const currentSubItems = queue.filter(item => item.submissionId === subId);
        const otherItems = queue.filter(item => item.submissionId !== subId);

        if (!currentSubItems.length) return;

        const results = await Promise.allSettled(
            currentSubItems.map(item =>
                submissionService.logViolation(item.submissionId, item.violationType, item.snapshot || null)
            )
        );

        const failed = [...otherItems];
        let hasNetworkError = false;

        results.forEach((res, index) => {
            if (res.status === 'rejected') {
                failed.push(currentSubItems[index]);
                if (isNetworkError(res.reason)) {
                    hasNetworkError = true;
                }
            }
        });

        if (hasNetworkError) {
            setIsOnline(false);
        }

        writeQueue(VIOLATION_QUEUE_KEY, failed);
        setViolationQueueSize(failed.length);
    }, []);

    // ── Immediate manual sync function ────────────────────────────────────────
    const triggerSync = useCallback(async () => {
        if (!active || !submissionId || isFlushing.current) return;
        isFlushing.current = true;
        try {
            await flushAnswers(submissionId);
            await flushViolations(submissionId);
            // If queues emptied or reduced without network errors, mark online
            if (readQueue(ANSWER_QUEUE_KEY).length === 0) {
                setIsOnline(true);
            }
        } finally {
            isFlushing.current = false;
        }
    }, [active, submissionId, flushAnswers, flushViolations]);

    // ── Fast Active Connectivity Probe (Checks every 2s when offline) ─────────
    useEffect(() => {
        if (!active || !submissionId) return;

        // When offline, poll backend health every 2 seconds to detect reconnect instantly
        if (!isOnline) {
            const probeInterval = setInterval(async () => {
                if (isFlushing.current) return;
                try {
                    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
                    const healthUrl = `${baseUrl.replace(/\/$/, '')}/health`;
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 1500);

                    const res = await fetch(healthUrl, {
                        method: 'HEAD',
                        cache: 'no-store',
                        signal: controller.signal,
                    });
                    clearTimeout(timer);

                    if (res.ok || res.status < 500) {
                        // Connection restored! Flush immediately
                        setIsOnline(true);
                        triggerSync();
                    }
                } catch {
                    // Still offline — probe silently continues
                }
            }, 2000);

            return () => clearInterval(probeInterval);
        }
    }, [isOnline, active, submissionId, triggerSync]);

    // ── Online / offline event listeners ─────────────────────────────────────
    useEffect(() => {
        const handleOnline = async () => {
            setIsOnline(true);
            triggerSync();
        };

        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online',  handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online',  handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [triggerSync]);

    // ── Clean up queues when exam is no longer active ────────────────────────
    useEffect(() => {
        if (!active) {
            clearQueue(ANSWER_QUEUE_KEY);
            clearQueue(VIOLATION_QUEUE_KEY);
            setAnswerQueueSize(0);
            setViolationQueueSize(0);
        }
    }, [active]);

    // ── Buffer answer locally helper ──────────────────────────────────────────
    const bufferAnswerLocally = useCallback((questionId, type, response) => {
        const queue = readQueue(ANSWER_QUEUE_KEY);
        const idx = queue.findIndex(i => i.submissionId === submissionId && i.questionId === questionId);
        const item = { submissionId, questionId, type, response, queuedAt: Date.now() };
        if (idx >= 0) queue[idx] = item; else queue.push(item);
        writeQueue(ANSWER_QUEUE_KEY, queue);
        setAnswerQueueSize(queue.length);
    }, [submissionId]);

    // ── Remove confirmed answer from local queue ─────────────────────────────
    const removeAnswerFromQueue = useCallback((questionId) => {
        const queue = readQueue(ANSWER_QUEUE_KEY);
        const filtered = queue.filter(i => !(i.submissionId === submissionId && i.questionId === questionId));
        writeQueue(ANSWER_QUEUE_KEY, filtered);
        setAnswerQueueSize(filtered.length);
    }, [submissionId]);

    // ── Public: save answer with write-ahead offline fallback ────────────────
    const queueAnswer = useCallback(async (questionId, type, response) => {
        if (!submissionId) return;

        // If currently known offline or browser reports offline, save locally instantly (<1ms)
        if (!isOnline || !navigator.onLine) {
            bufferAnswerLocally(questionId, type, response);
            return null;
        }

        // Write-ahead: buffer into localStorage immediately so data is never lost
        bufferAnswerLocally(questionId, type, response);

        try {
            const res = await submissionService.saveAnswer(submissionId, { questionId, type, response });
            // Network succeeded: remove from pending offline queue
            removeAnswerFromQueue(questionId);
            return res;
        } catch (err) {
            if (isNetworkError(err)) {
                // Network dropped or timed out — mark offline immediately so following clicks are instant
                setIsOnline(false);
                // Keep item in buffer (already saved by bufferAnswerLocally)
                return null;
            }
            // Application error (e.g. invalid submission id)
            removeAnswerFromQueue(questionId);
            throw err;
        }
    }, [submissionId, isOnline, bufferAnswerLocally, removeAnswerFromQueue]);

    // ── Public: log violation with offline fallback ──────────────────────────
    const queueViolation = useCallback(async (violationType, snapshot = null) => {
        if (!submissionId) return;

        const queueItem = { submissionId, violationType, snapshot, queuedAt: Date.now() };

        if (!isOnline || !navigator.onLine) {
            const queue = readQueue(VIOLATION_QUEUE_KEY);
            queue.push(queueItem);
            writeQueue(VIOLATION_QUEUE_KEY, queue);
            setViolationQueueSize(queue.length);
            return null;
        }

        try {
            return await submissionService.logViolation(submissionId, violationType, snapshot);
        } catch (err) {
            if (isNetworkError(err)) {
                setIsOnline(false);
                const queue = readQueue(VIOLATION_QUEUE_KEY);
                queue.push(queueItem);
                writeQueue(VIOLATION_QUEUE_KEY, queue);
                setViolationQueueSize(queue.length);
                return null;
            }
            throw err;
        }
    }, [submissionId, isOnline]);

    return {
        isOnline,
        answerQueueSize,
        violationQueueSize,
        queueAnswer,
        queueViolation,
        triggerSync,
        refreshSizes,
    };
}
