import { useState, useEffect, useCallback, useRef } from 'react';
import * as faceapi from '@vladmandic/face-api';

// Cached detector options:
// - inputSize: 416 provides high spatial resolution to catch small or distant faces
// - scoreThreshold: 0.15 allows partial faces (half face at frame edge, side profile, peeking) to be recognized
const DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.15,
});

// Consecutive-frame threshold before marking a violation.
// 1 = immediate (first bad frame triggers warning); the 10-second countdown is the real buffer.
const CONSECUTIVE_THRESHOLD = 1;
const CONSECUTIVE_MISMATCH_THRESHOLD = 3;

export function useFaceDetection(videoRef, active = false, registeredFaceDescriptor = null) {
    const [modelsLoaded, setModelsLoaded]           = useState(false);
    const [faceCount, setFaceCount]                 = useState(0);
    const [isMatch, setIsMatch]                     = useState(true);
    const [hasDetected, setHasDetected]             = useState(false);
    // activeFaceViolation: 'no_face' | 'multiple_faces' | null
    // Computed inside detectFace (interval) so it fires every tick, not just on state change.
    const [activeFaceViolation, setActiveFaceViolation] = useState(null);

    const detectionInterval     = useRef(null);
    const isDetectingRef        = useRef(false);
    const consecutiveNoFace     = useRef(0);
    const consecutiveMultiFace  = useRef(0);
    const consecutiveMismatch   = useRef(0);

    useEffect(() => {
        let isMounted = true;
        const loadModels = async () => {
            try {
                const MODEL_URL = '/models';
                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
                ]);
                if (isMounted) setModelsLoaded(true);
            } catch (err) {
                console.error('Failed to load Face-API models:', err);
            }
        };
        loadModels();
        return () => { isMounted = false; };
    }, []);

    const detectFace = useCallback(async () => {
        const video = videoRef.current;
        if (!video || !modelsLoaded || isDetectingRef.current) return;

        // Ensure video is actively playing and has dimensions
        if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0 || video.paused) {
            return;
        }

        isDetectingRef.current = true;
        try {
            let count = 0;
            let matched = true;

            if (registeredFaceDescriptor) {
                // Full detection: landmarks + descriptor for identity matching
                const detections = await faceapi.detectAllFaces(video, DETECTOR_OPTIONS)
                    .withFaceLandmarks()
                    .withFaceDescriptors();

                count = detections.length;

                if (count === 1) {
                    const descArray = Array.isArray(registeredFaceDescriptor)
                        ? registeredFaceDescriptor
                        : Object.values(registeredFaceDescriptor);
                    const distance = faceapi.euclideanDistance(
                        detections[0].descriptor,
                        new Float32Array(descArray)
                    );
                    matched = distance < 0.62;
                } else {
                    matched = count === 1;
                }
            } else {
                // Lightweight: presence + count only
                const detections = await faceapi.detectAllFaces(video, DETECTOR_OPTIONS);
                count = detections.length;
                matched = count === 1;
            }

            setFaceCount(count);
            setIsMatch(matched);
            setHasDetected(true);

            // ── Consecutive-frame violation tracking ──────────────────────────────
            // This runs on EVERY interval tick (not on state change), so consecutive
            // counting works correctly even when faceCount doesn't change value.
            if (count === 0) {
                consecutiveNoFace.current    += 1;
                consecutiveMultiFace.current  = 0;
                consecutiveMismatch.current   = 0;
                if (consecutiveNoFace.current >= CONSECUTIVE_THRESHOLD) {
                    setActiveFaceViolation('no_face');
                }
            } else if (count > 1) {
                consecutiveMultiFace.current += 1;
                consecutiveNoFace.current     = 0;
                consecutiveMismatch.current   = 0;
                setActiveFaceViolation('multiple_faces');
            } else {
                // Exactly 1 face
                consecutiveNoFace.current    = 0;
                consecutiveMultiFace.current = 0;

                if (registeredFaceDescriptor && !matched) {
                    consecutiveMismatch.current += 1;
                    if (consecutiveMismatch.current >= CONSECUTIVE_MISMATCH_THRESHOLD) {
                        setActiveFaceViolation('face_mismatch');
                    }
                } else {
                    consecutiveMismatch.current = 0;
                    setActiveFaceViolation(null);
                }
            }

        } catch (err) {
            // Guard against temporary WebGL context loss or video texture read error
            console.warn('Face detection frame warning:', err?.message || err);
        } finally {
            isDetectingRef.current = false;
        }
    }, [videoRef, modelsLoaded, registeredFaceDescriptor]);

    useEffect(() => {
        if (active && modelsLoaded) {
            // Run immediate initial detection
            detectFace();
            detectionInterval.current = setInterval(detectFace, 500);
        } else {
            if (detectionInterval.current) {
                clearInterval(detectionInterval.current);
                detectionInterval.current = null;
            }
            // Reset counters when detection stops
            consecutiveNoFace.current    = 0;
            consecutiveMultiFace.current = 0;
            consecutiveMismatch.current  = 0;
        }

        return () => {
            if (detectionInterval.current) {
                clearInterval(detectionInterval.current);
                detectionInterval.current = null;
            }
        };
    }, [active, modelsLoaded, detectFace]);

    return { modelsLoaded, faceCount, isMatch, hasDetected, activeFaceViolation };
}
