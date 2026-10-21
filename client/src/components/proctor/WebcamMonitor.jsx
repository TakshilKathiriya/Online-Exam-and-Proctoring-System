import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { useFaceDetection } from '../../hooks/useFaceDetection';

const WebcamMonitor = forwardRef(function WebcamMonitor({ onViolation, active, registeredFaceDescriptor, onStatusChange }, ref) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [hasStarted, setHasStarted] = useState(false);

    const { modelsLoaded, faceCount, isMatch, hasDetected, activeFaceViolation } = useFaceDetection(
        videoRef,
        active && hasStarted,
        registeredFaceDescriptor
    );

    // Notify parent of live status (including activeFaceViolation computed inside the hook)
    useEffect(() => {
        onStatusChange?.({ faceCount, hasDetected, isMatch, modelsLoaded, activeFaceViolation });
    }, [faceCount, hasDetected, isMatch, modelsLoaded, activeFaceViolation, onStatusChange]);

    const stopCamera = () => {
        if (streamRef.current) {
            try {
                streamRef.current.getTracks().forEach(track => {
                    track.stop();
                    track.enabled = false;
                });
            } catch (_) {}
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setHasStarted(false);
    };

    // Capture an instant frame from video element as base64 JPEG
    const captureSnapshot = () => {
        try {
            if (!videoRef.current) return null;
            const video = videoRef.current;
            if (video.videoWidth === 0 || video.videoHeight === 0 || video.readyState < 2) return null;

            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth || 320;
            canvas.height = video.videoHeight || 240;
            const ctx = canvas.getContext('2d');

            // Mirror image horizontally to match natural mirrored camera preview
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            return canvas.toDataURL('image/jpeg', 0.65);
        } catch (err) {
            console.error('Failed to capture snapshot from webcam:', err);
            return null;
        }
    };

    // Expose captureSnapshot and stopCamera methods to parent components (TakeExam)
    useImperativeHandle(ref, () => ({
        captureSnapshot,
        stopCamera,
    }), []);

    // Fire onViolation for multiple_faces and face_mismatch (needs a snapshot + server log)
    // no_face is handled purely by TakeExam's 10-second countdown — no server log needed here
    const prevActiveFaceViolationRef = useRef(null);
    useEffect(() => {
        if (activeFaceViolation === 'multiple_faces' && prevActiveFaceViolationRef.current !== 'multiple_faces') {
            const snapshot = captureSnapshot();
            onViolation?.('multiple_faces', snapshot);
        } else if (activeFaceViolation === 'face_mismatch' && prevActiveFaceViolationRef.current !== 'face_mismatch') {
            const snapshot = captureSnapshot();
            onViolation?.('face_mismatch', snapshot);
        }
        prevActiveFaceViolationRef.current = activeFaceViolation;
    }, [activeFaceViolation, onViolation]);

    useEffect(() => {
        const startVideo = async () => {
            try {
                const strm = await navigator.mediaDevices.getUserMedia({
                    video: { width: { ideal: 640 }, height: { ideal: 480 } }
                });
                streamRef.current = strm;
                if (videoRef.current) {
                    videoRef.current.srcObject = strm;
                    setHasStarted(true);
                }
            } catch (err) {
                onViolation?.('camera_error', null);
            }
        };

        if (active) {
            startVideo();
        }

        return () => {
            stopCamera();
        };
    }, [active, onViolation]);

    if (!active) return null;

    const isIdentityMatch = registeredFaceDescriptor ? isMatch : true;
    const borderColor = !hasDetected
        ? '#6b7280' // gray while initializing
        : faceCount === 1 && isIdentityMatch
        ? '#10b981' // green
        : '#ef4444'; // red

    return (
        <div style={{
            position: 'fixed',
            bottom: '75px',
            right: '20px',
            width: '180px',
            height: '135px',
            backgroundColor: '#111827',
            borderRadius: '10px',
            overflow: 'hidden',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
            zIndex: 999,
            border: `2.5px solid ${borderColor}`,
            display: 'flex',
            flexDirection: 'column'
        }}>
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: 'scaleX(-1)' // mirror
                }}
            />
            {/* Status indicators */}
            <div style={{
                position: 'absolute',
                bottom: '4px',
                left: '4px',
                right: '4px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '11px',
                fontWeight: '600',
                color: 'white',
                background: 'rgba(17, 24, 39, 0.85)',
                backdropFilter: 'blur(4px)',
                padding: '3px 6px',
                borderRadius: '6px'
            }}>
                <span>
                    {!hasDetected ? 'Detecting...' : `${faceCount} Face${faceCount === 1 ? '' : 's'}`}
                </span>
                {hasDetected && faceCount === 1 && (
                    <span style={{ color: isIdentityMatch ? '#34d399' : '#f87171' }}>
                        {isIdentityMatch ? 'Verified' : 'Mismatch'}
                    </span>
                )}
                {hasDetected && faceCount === 0 && (
                    <span style={{ color: '#f87171' }}>No Face</span>
                )}
                {hasDetected && faceCount > 1 && (
                    <span style={{ color: '#f87171' }}>Multiple</span>
                )}
            </div>
        </div>
    );
});

export default WebcamMonitor;
