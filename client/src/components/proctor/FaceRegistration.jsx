import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import toast from 'react-hot-toast';
import authService from '../../services/authService';
import '../../styles/AvailableExams.css';

export default function FaceRegistration({ onComplete, onCancel }) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [modelsLoaded, setModelsLoaded] = useState(false);
    const [isDetecting, setIsDetecting] = useState(false);

    useEffect(() => {
        const loadModels = async () => {
            const MODEL_URL = '/models';
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
            ]);
            setModelsLoaded(true);
        };
        loadModels();
    }, []);

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    };

    const startVideo = async () => {
        try {
            const strm = await navigator.mediaDevices.getUserMedia({ video: true });
            streamRef.current = strm;
            if (videoRef.current) {
                videoRef.current.srcObject = strm;
            }
        } catch (err) {
            toast.error("Unable to access webcam. Please allow camera permissions.");
        }
    };

    useEffect(() => {
        if (modelsLoaded) startVideo();
        return () => {
            stopCamera();
        };
    }, [modelsLoaded]);

    const handleRegister = async () => {
        if (!videoRef.current) return;
        setIsDetecting(true);

        try {
            const detections = await faceapi.detectSingleFace(
                videoRef.current,
                new faceapi.TinyFaceDetectorOptions()
            ).withFaceLandmarks().withFaceDescriptor();

            if (!detections) {
                toast.error("No face detected! Please ensure your face is clearly visible.");
                setIsDetecting(false);
                return;
            }

            // Capture snapshot photo
            const video = videoRef.current;
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
            const ctx = canvas.getContext('2d');
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const photo = canvas.toDataURL('image/jpeg', 0.85);

            // Save the descriptor array and photo to user profile
            const descriptorArray = Array.from(detections.descriptor);
            const res = await authService.saveRegistrationPhoto({ faceReference: descriptorArray, photo });
            toast.success("Face and registration photo saved successfully!");
            stopCamera();
            onComplete?.(res?.data?.user || { faceReference: descriptorArray, registrationPhoto: photo });
        } catch (err) {
            console.error('Failed to register face:', err);
            toast.error("Failed to register face. Please try again.");
        } finally {
            setIsDetecting(false);
        }
    };

    const handleCancel = () => {
        stopCamera();
        onCancel();
    };

    return (
        <div className="submit-modal-overlay" style={{ zIndex: 9999 }}>
            <div className="submit-modal" style={{ textAlign: 'center' }}>
                <div className="submit-modal__header">
                    <h2>Face Registration</h2>
                    <p>Please register your face for AI proctoring before starting the exam.</p>
                </div>
                
                <div style={{ position: 'relative', margin: '1rem auto', width: '320px', height: '240px', backgroundColor: '#000', borderRadius: '8px', overflow: 'hidden' }}>
                    {!modelsLoaded ? (
                        <div style={{ color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>Loading AI Models...</div>
                    ) : (
                        <video ref={videoRef} autoPlay muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
                    )}
                </div>

                <div className="submit-modal__actions" style={{ justifyContent: 'center', marginTop: '1.5rem' }}>
                    <button className="submit-modal__cancel" onClick={handleCancel}>Cancel</button>
                    <button className="submit-modal__confirm" onClick={handleRegister} disabled={isDetecting || !modelsLoaded}>
                        {isDetecting ? 'Detecting...' : 'Register Face'}
                    </button>
                </div>
            </div>
        </div>
    );
}
