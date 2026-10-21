import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useAntiCheat — enforces all proctoring rules on the client side.
 *
 * Rules enforced:
 *  1. Tab switch / window blur detection (Page Visibility API + window blur)
 *  2. Fullscreen exit detection & re-entry prompt
 *  3. Copy / Cut / Paste prevention
 *  4. Right-click (context menu) prevention
 *  5. Keyboard shortcut blocking (F12, Ctrl+Shift+I, Ctrl+U, Ctrl+S, PrintScreen, etc.)
 *  6. DevTools open detection (size heuristic)
 *  7. Text selection prevention (CSS-level handled in CSS; this blocks programmatic selection)
 *  8. Multi-monitor / Screen mirroring detection (Window Management API + screen coordinates)
 *
 * @param {boolean}  active          — only run when exam is active
 * @param {Function} onViolation     — callback(type, count) called on each event
 * @param {number}   tabSwitchLimit  — auto-submit threshold for tab switches (default 3)
 *
 * @returns {{ tabSwitchCount, fullscreenExitCount, copyPasteCount, multiScreenCount, isFullscreen, isMultiScreen, enterFullscreen }}
 */
export function useAntiCheat(active, onViolation, tabSwitchLimit = 3, options = {}) {
    const { blockMultiScreen = true } = options;
    const [tabSwitchCount, setTabSwitchCount]         = useState(0);
    const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
    const [copyPasteCount, setCopyPasteCount]         = useState(0);
    const [multiScreenCount, setMultiScreenCount]     = useState(0);
    const [isMultiScreen, setIsMultiScreen]           = useState(false);
    const [isFullscreen, setIsFullscreen]             = useState(!!document.fullscreenElement);

    const isMultiRef        = useRef(false);

    const tabSwitchRef      = useRef(0);
    const onViolationRef    = useRef(onViolation);
    onViolationRef.current  = onViolation;

    const fire = useCallback((type) => {
        onViolationRef.current?.(type);
    }, []);

    // ── Enter fullscreen ───────────────────────────────────────────────────────
    const enterFullscreen = useCallback(() => {
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen;
        if (req) req.call(el).catch(() => {});
    }, []);

    useEffect(() => {
        if (!active) return;

        // ── 1. Tab switch (Page Visibility API) ───────────────────────────────
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                tabSwitchRef.current += 1;
                setTabSwitchCount(tabSwitchRef.current);
                fire('tab_switch');
            }
        };

        // ── 2. Window blur (alt-tab, OS switcher, new window) ─────────────────
        const handleWindowBlur = () => {
            // Only fire if page visibility hasn't already fired this cycle
            if (document.visibilityState !== 'hidden') {
                tabSwitchRef.current += 1;
                setTabSwitchCount(tabSwitchRef.current);
                fire('tab_switch');
            }
        };

        // ── 3. Fullscreen exit ─────────────────────────────────────────────────
        const handleFullscreenChange = () => {
            const inFs = !!document.fullscreenElement;
            setIsFullscreen(inFs);
            if (!inFs) {
                setFullscreenExitCount(c => c + 1);
                fire('fullscreen_exit');
            }
        };

        // ── 4. Copy / Cut / Paste prevention ──────────────────────────────────
        const handleCopyPaste = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setCopyPasteCount(c => c + 1);
            fire('copy_paste');
        };

        // ── 5. Right-click prevention ──────────────────────────────────────────
        const handleContextMenu = (e) => {
            e.preventDefault();
            e.stopPropagation();
            fire('right_click');
        };

        // ── 6. Keyboard shortcut blocking & F11 Fullscreen Handler ──────────
        const blockedKeys = new Set([
            'F12', 'F10', 'F5', 'PrintScreen',
        ]);
        const handleKeyDown = (e) => {
            const ctrl  = e.ctrlKey || e.metaKey;
            const shift = e.shiftKey;
            const key   = e.key;

            // F11: Restore fullscreen mode when out of fullscreen
            if (key === 'F11') {
                e.preventDefault();
                if (!document.fullscreenElement) {
                    enterFullscreen();
                }
                return;
            }

            // Block developer tool shortcuts
            if (blockedKeys.has(key)) { e.preventDefault(); return; }

            // Ctrl+Shift+I / Ctrl+Shift+J / Ctrl+Shift+C (DevTools)
            if (ctrl && shift && ['i', 'j', 'c', 'I', 'J', 'C'].includes(key)) {
                e.preventDefault(); return;
            }
            // Ctrl+U (view source)
            if (ctrl && ['u', 'U'].includes(key)) { e.preventDefault(); return; }
            // Ctrl+S (save page)
            if (ctrl && ['s', 'S'].includes(key)) { e.preventDefault(); return; }
            // Ctrl+P (print)
            if (ctrl && ['p', 'P'].includes(key)) { e.preventDefault(); return; }
            // Ctrl+A (select all) — prevent full-page selection
            if (ctrl && ['a', 'A'].includes(key)) { e.preventDefault(); return; }
        };

        // ── 7. DevTools open detection (window size heuristic) ────────────────
        let devToolsOpen = false;
        const detectDevTools = () => {
            const threshold = 160;
            const widthDiff  = window.outerWidth  - window.innerWidth;
            const heightDiff = window.outerHeight - window.innerHeight;
            const isOpen = widthDiff > threshold || heightDiff > threshold;
            if (isOpen && !devToolsOpen) {
                devToolsOpen = true;
                fire('devtools_open');
            } else if (!isOpen) {
                devToolsOpen = false;
            }
        };
        const devToolsInterval = setInterval(detectDevTools, 1500);

        // ── 8. Multi-monitor / Screen mirroring detection ─────────────────────
        let screenDetailsInstance = null;
        const checkMultiScreen = () => {
            if (!blockMultiScreen) {
                setIsMultiScreen(false);
                isMultiRef.current = false;
                return;
            }
            let isMulti = false;

            // Check Chromium Window Management API isExtended flag
            if (window.screen && window.screen.isExtended) {
                isMulti = true;
            }

            // Secondary screen coordinate offset heuristic
            if (window.screen && (window.screen.availLeft > 0 || window.screen.availTop > 0)) {
                isMulti = true;
            }

            // Multi-screen details array check if permission was granted
            if (screenDetailsInstance && screenDetailsInstance.screens && screenDetailsInstance.screens.length > 1) {
                isMulti = true;
            }

            if (isMulti) {
                setIsMultiScreen(true);
                if (!isMultiRef.current) {
                    isMultiRef.current = true;
                    setMultiScreenCount(c => c + 1);
                    fire('multi_screen');
                }
            } else {
                setIsMultiScreen(false);
                isMultiRef.current = false;
            }
        };

        // Attempt to subscribe to modern Window Management API
        if ('getScreenDetails' in window) {
            window.getScreenDetails().then((details) => {
                screenDetailsInstance = details;
                checkMultiScreen();
                details.addEventListener('screenschange', checkMultiScreen);
            }).catch(() => {
                // Not granted or unsupported — fallback checks still run
            });
        }

        checkMultiScreen();
        const multiScreenInterval = setInterval(checkMultiScreen, 1500);
        window.addEventListener('resize', checkMultiScreen);

        // ── Register all listeners ─────────────────────────────────────────────
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('blur', handleWindowBlur);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
        document.addEventListener('copy',  handleCopyPaste);
        document.addEventListener('paste', handleCopyPaste);
        document.addEventListener('cut',   handleCopyPaste);
        document.addEventListener('contextmenu', handleContextMenu);
        document.addEventListener('keydown', handleKeyDown, { capture: true });

        // NOTE: Do NOT call enterFullscreen() here — browsers block fullscreen
        // requests that are not initiated by a direct user gesture (click/keypress).
        // Fullscreen is requested when the student clicks the fullscreen button
        // or presses F11.

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('blur', handleWindowBlur);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
            document.removeEventListener('copy',  handleCopyPaste);
            document.removeEventListener('paste', handleCopyPaste);
            document.removeEventListener('cut',   handleCopyPaste);
            document.removeEventListener('contextmenu', handleContextMenu);
            document.removeEventListener('keydown', handleKeyDown, { capture: true });
            window.removeEventListener('resize', checkMultiScreen);
            clearInterval(devToolsInterval);
            clearInterval(multiScreenInterval);
            if (screenDetailsInstance) {
                screenDetailsInstance.removeEventListener('screenschange', checkMultiScreen);
            }
        };
    }, [active, fire, enterFullscreen, blockMultiScreen]);

    return {
        tabSwitchCount,
        fullscreenExitCount,
        copyPasteCount,
        multiScreenCount,
        isMultiScreen,
        isFullscreen,
        enterFullscreen,
    };
}
