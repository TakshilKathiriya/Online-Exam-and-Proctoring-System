import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as faceapi from '@vladmandic/face-api';
import toast from 'react-hot-toast';
import authService from '../../services/authService';
import { useFaceDetection } from '../../hooks/useFaceDetection';
import './ExamFaceVerificationModal.css';

/**
 * ExamFaceVerificationModal
 *
 * Two modes:
 *  - Normal (isResume=false): Full verification. Student must click "Capture Photo & Start Exam".
 *  - Resume (isResume=true):  Auto-verifies as soon as the registered face is matched.
 *    Shows a 2-second countdown before auto-entering so the student sees feedback.
 *    No button click required — seamless re-entry after page refresh.
 *
 * @prop {boolean}  isResume             - true when resuming an in-progress exam after refresh
 * @prop {Array}    registeredDescriptor - face descriptor array from the student's profile (required for resume)
 */
export default function ExamFaceVerificationModal({ examTitle, onVerified, onCancel, isResume = false, registeredDescriptor = null, registrationPhoto = null }) {
    const videoRef   = useRef(null);
    const streamRef  = useRef(null);

    const [hasCameraPermission, setHasCameraPermission] = useState(null);
    const [permissionError, setPermissionError]         = useState(null);
    const [isCapturing, setIsCapturing]                 = useState(false);
    const [autoCountdown, setAutoCountdown]             = useState(null); // null | 3 | 2 | 1
    const autoCountdownRef = useRef(null);

    // Pass registered descriptor to useFaceDetection so it computes isMatch live
    const { modelsLoaded, faceCount, isMatch, hasDetected } = useFaceDetection(
        videoRef,
        !!hasCameraPermission,
        registeredDescriptor ?? null
    );

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    };

    const clearAutoCountdown = () => {
        if (autoCountdownRef.current) {
            clearInterval(autoCountdownRef.current);
            autoCountdownRef.current = null;
        }
        setAutoCountdown(null);
    };

    // Request camera access
    const requestCameraPermission = async () => {
        setPermissionError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
            });
            streamRef.current = stream;
            setHasCameraPermission(true);
            if (videoRef.current) videoRef.current.srcObject = stream;
        } catch (err) {
            console.error('Camera permission request error:', err);
            setHasCameraPermission(false);
            setPermissionError(
                err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
                    ? 'Camera access was denied. Please allow camera permissions in your browser address bar and try again.'
                    : `Camera error (${err.name || 'Unavailable'}). Please verify your webcam is connected and not in use by another app.`
            );
        }
    };

    useEffect(() => {
        requestCameraPermission();
        return () => {
            stopCamera();
            clearAutoCountdown();
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (hasCameraPermission && streamRef.current && videoRef.current && !videoRef.current.srcObject) {
            videoRef.current.srcObject = streamRef.current;
        }
    }, [hasCameraPermission]);

    // ── Resume mode: auto-verify when registered face is matched ─────────────
    useEffect(() => {
        if (!isResume || !modelsLoaded || !hasDetected) return;

        const faceMatched = faceCount === 1 && (registeredDescriptor ? isMatch : true);

        if (faceMatched && autoCountdown === null && autoCountdownRef.current === null) {
            // Start 2-second countdown
            let count = 2;
            setAutoCountdown(count);
            autoCountdownRef.current = setInterval(() => {
                count -= 1;
                if (count <= 0) {
                    clearAutoCountdown();
                    handleCaptureAndProceed(true); // auto = true, skip button click
                } else {
                    setAutoCountdown(count);
                }
            }, 1000);
        } else if (!faceMatched && autoCountdown !== null) {
            // Face moved away — cancel countdown
            clearAutoCountdown();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isResume, modelsLoaded, hasDetected, faceCount, isMatch]);

    // Capture photo, extract descriptor and proceed — fullscreen is handled by TakeExam's onVerified
    const handleCaptureAndProceed = useCallback(async (auto = false) => {
        const video = videoRef.current;
        if (!video) return;
        if (!auto && faceCount !== 1) return; // manual click: still need face
        if (!auto && registeredDescriptor && !isMatch) {
            toast.error('Face does not match your registered profile photo.');
            return;
        }

        setIsCapturing(true);
        try {
            // Capture snapshot
            const canvas = document.createElement('canvas');
            canvas.width  = video.videoWidth  || 640;
            canvas.height = video.videoHeight || 480;
            const ctx = canvas.getContext('2d');
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const snapshot = canvas.toDataURL('image/jpeg', 0.85);

            // Extract descriptor as plain array
            let descriptorArray = null;
            try {
                const detection = await faceapi.detectSingleFace(
                    video,
                    new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.25 })
                ).withFaceLandmarks().withFaceDescriptor();

                if (detection?.descriptor) {
                    descriptorArray = Array.from(detection.descriptor);
                    // Save to user profile as array
                    await authService.updateFaceReference(descriptorArray);
                }
            } catch (descErr) {
                console.warn('Descriptor extraction warning:', descErr);
            }

            if (auto) {
                toast.success('Identity confirmed — resuming your exam!');
            } else {
                toast.success('Identity verified! Entering exam.');
            }
            stopCamera();
            onVerified({ snapshot, descriptor: descriptorArray });
        } catch (err) {
            console.error('Verification failed:', err);
            toast.error('Failed to capture verification photo. Please try again.');
            clearAutoCountdown();
        } finally {
            setIsCapturing(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [faceCount, onVerified]);

    // ── UI state ─────────────────────────────────────────────────────────────
    const isIdentityMatch = registeredDescriptor ? isMatch : true;
    const faceMatchedForResume = faceCount === 1 && isIdentityMatch;
    const isFaceValid = modelsLoaded && hasDetected && faceCount === 1 && isIdentityMatch;

    let statusBadge = null;
    let hintText = '';

    if (!modelsLoaded) {
        statusBadge = <span className="efv-status-badge efv-status-badge--loading">Loading AI Models...</span>;
        hintText = 'Initializing neural network face detector. Please wait a moment...';
    } else if (!hasDetected) {
        statusBadge = <span className="efv-status-badge efv-status-badge--warning">Detecting face...</span>;
        hintText = 'Looking for face in video frame. Please look directly at the webcam.';
    } else if (faceCount === 0) {
        statusBadge = <span className="efv-status-badge efv-status-badge--error">No Face Detected</span>;
        hintText = 'Your face is not visible in the frame. Please position yourself in front of the camera.';
    } else if (faceCount > 1) {
        statusBadge = <span className="efv-status-badge efv-status-badge--error">Multiple Faces ({faceCount})</span>;
        hintText = 'Multiple people detected. Only the examinee must be visible in the webcam.';
    } else if (registeredDescriptor && !isMatch) {
        statusBadge = <span className="efv-status-badge efv-status-badge--error">Face Not Recognised</span>;
        hintText = 'This face does not match your registered profile photo. Only the registered student is permitted.';
    } else if (isResume && autoCountdown !== null) {
        statusBadge = (
            <span className="efv-status-badge efv-status-badge--success">
                Identity Confirmed — Resuming in {autoCountdown}s...
            </span>
        );
        hintText = 'Your face matches your registered profile. Resuming exam automatically...';
    } else if (isResume && faceMatchedForResume) {
        statusBadge = <span className="efv-status-badge efv-status-badge--success">Face Matched — Verifying...</span>;
        hintText = 'Hold still — confirming identity before resuming your exam.';
    } else {
        statusBadge = <span className="efv-status-badge efv-status-badge--success">Face Verified & Positioned</span>;
        hintText = 'Your face matches your profile and is clearly centered. Click below to take your entry photo and enter the exam in Fullscreen.';
    }

    return (
        <div className="efv-overlay">
            <div className="efv-modal">
                <div className="efv-header">
                    <span className="efv-badge">
                        {isResume ? 'Resume Exam — Identity Check' : 'Mandatory Identity Verification'}
                    </span>
                    <h2 className="efv-title">{examTitle || 'Pre-Exam Verification'}</h2>
                    <p className="efv-subtitle">
                        {isResume
                            ? 'Your exam was interrupted. Look at the webcam — the exam will resume automatically once your face is recognised.'
                            : 'Your live webcam photo will be verified against your registered profile before entering fullscreen mode.'
                        }
                    </p>
                    {registrationPhoto && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '10px' }}>
                            <img
                                src={registrationPhoto}
                                alt="Registered Student Profile"
                                style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #6366f1' }}
                            />
                            <span style={{ fontSize: '12px', color: '#a5b4fc', fontWeight: '500' }}>
                                Registered Profile Reference
                            </span>
                        </div>
                    )}
                </div>

                {hasCameraPermission === false ? (
                    <div className="efv-permission-box">
                        <div className="efv-permission-icon">
                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                <circle cx="12" cy="13" r="4" />
                            </svg>
                        </div>
                        <p className="efv-permission-text">
                            Webcam access is required for AI proctoring and identity verification during this exam.
                        </p>
                        {permissionError && <div className="efv-error-box">{permissionError}</div>}
                        <button type="button" className="efv-btn-confirm" onClick={requestCameraPermission}>
                            Enable Camera Access
                        </button>
                    </div>
                ) : (
                    <>
                        <div className={`efv-preview-container ${
                            (isResume ? faceMatchedForResume : isFaceValid) ? 'efv-preview-container--verified'
                            : hasDetected && (faceCount !== 1 || (registeredDescriptor && !isMatch)) ? 'efv-preview-container--invalid'
                            : ''
                        }`}>
                            <video ref={videoRef} autoPlay playsInline muted className="efv-video" />
                            <div className="efv-face-guide">
                                <div className="efv-face-oval" />
                            </div>
                            {/* Auto-resume countdown ring overlay */}
                            {isResume && autoCountdown !== null && (
                                <div style={{
                                    position: 'absolute', inset: 0,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    background: 'rgba(16,185,129,0.15)',
                                    backdropFilter: 'blur(2px)',
                                }}>
                                    <div style={{
                                        width: 72, height: 72, borderRadius: '50%',
                                        background: 'rgba(16,185,129,0.9)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '2rem', fontWeight: 900, color: '#fff',
                                        boxShadow: '0 0 32px rgba(16,185,129,0.7)',
                                        animation: 'efvPulse 1s ease-in-out infinite',
                                    }}>
                                        {autoCountdown}
                                    </div>
                                </div>
                            )}
                        </div>

                        {statusBadge}
                        <p className="efv-hint">{hintText}</p>
                    </>
                )}

                <div className="efv-actions">
                    <button
                        type="button"
                        className="efv-btn-cancel"
                        onClick={onCancel}
                        disabled={isCapturing}
                    >
                        Cancel & Exit
                    </button>

                    {/* Manual confirm button — shown in resume mode as fallback if auto fails */}
                    {!isResume && (
                        <button
                            type="button"
                            className="efv-btn-confirm"
                            onClick={() => handleCaptureAndProceed(false)}
                            disabled={!isFaceValid || isCapturing || hasCameraPermission !== true}
                            title={!isFaceValid ? 'Your face must be clearly visible to proceed' : 'Capture photo and begin exam'}
                        >
                            {isCapturing ? <>Capturing & Entering Fullscreen...</> : <>Capture Photo & Start Exam</>}
                        </button>
                    )}

                    {/* Resume mode: manual fallback button (shown only if auto-detection fails after 10s) */}
                    {isResume && (
                        <button
                            type="button"
                            className="efv-btn-confirm"
                            onClick={() => handleCaptureAndProceed(false)}
                            disabled={!isFaceValid || isCapturing || hasCameraPermission !== true}
                            title={!isFaceValid ? 'Face must be visible to resume' : 'Manually confirm and resume exam'}
                        >
                            {isCapturing ? <>Verifying...</> : <>Confirm & Resume Exam</>}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
