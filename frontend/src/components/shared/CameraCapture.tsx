/**
 * CameraCapture Component
 *
 * Access device camera (mobile-first) and capture photos.
 * Used for: resi photo (ResiScan) and package contents photo (FotoIsiPaket).
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, CameraOff, RefreshCw } from 'lucide-react';
import type { CameraStatus, CameraError } from '../../types';

interface CameraCaptureProps {
  /** Called when a photo is captured (as a File object) */
  onCapture: (file: File) => void;
  /** Label shown on the capture button */
  buttonLabel?: string;
  /** Whether to show the captured image preview */
  showPreview?: boolean;
  /** Optional pre-captured file to display */
  initialFile?: File | null;
  /** Class name for the container */
  className?: string;
}
  
export function CameraCapture({
  onCapture,
  buttonLabel = 'Ambil Foto',
  showPreview = true,
  initialFile,
  className = '',
}: CameraCaptureProps) {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraError | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(initialFile ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (initialFile) {
      setCapturedFile(initialFile);
      setPreviewUrl(URL.createObjectURL(initialFile));
    }
  }, [initialFile]);

  const startCamera = useCallback(async () => {
    setStatus('requesting');
    setError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setError({
        type: 'unknown',
        message: 'Kamera tidak tersedia di browser ini.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setStatus('active');

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setStatus('error');

      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError') {
          setError({
            type: 'permission',
            message: 'Izin kamera ditolak. Mohon izinkan akses kamera di pengaturan browser.',
          });
        } else if (err.name === 'NotFoundError') {
          setError({
            type: 'not-found',
            message: 'Kamera tidak ditemukan. Pastikan perangkat memiliki kamera.',
          });
        } else {
          setError({
            type: 'unknown',
            message: `Tidak dapat mengakses kamera: ${err.message}`,
          });
        }
      } else {
        setError({
          type: 'unknown',
          message: 'Terjadi kesalahan saat mengakses kamera.',
        });
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
  }, []);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const file = new File([blob], `photo_${timestamp}.jpg`, {
          type: 'image/jpeg',
        });

        setCapturedFile(file);

        const url = URL.createObjectURL(file);
        setPreviewUrl(url);

        onCapture(file);

        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  }, [onCapture, stopCamera]);

  const retake = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setCapturedFile(null);
    setPreviewUrl(null);
    startCamera();
  }, [previewUrl, startCamera]);

  return (
    <div className={`camera-capture ${className}`}>
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {error && (
        <div className="camera-error">
          <CameraOff size={40} strokeWidth={1.5} style={{ color: 'var(--color-ink-muted)' }} />
          <p className="camera-error-message">{error.message}</p>
          {error.type === 'permission' && (
            <button
              type="button"
              className="camera-retry-btn"
              onClick={startCamera}
            >
              Coba Lagi
            </button>
          )}
        </div>
      )}

      {(status === 'active' || status === 'requesting') && !capturedFile && (
        <div className="camera-preview">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="camera-video"
          />

          {status === 'requesting' && (
            <div className="camera-loading">
              <div className="camera-loading-spinner" />
              <span>Mengaktifkan kamera...</span>
            </div>
          )}

          {status === 'active' && (
            <button
              type="button"
              className="camera-capture-btn"
              onClick={capturePhoto}
              aria-label="Ambil foto"
            >
              <span className="camera-capture-btn-inner" />
            </button>
          )}
        </div>
      )}

      {showPreview && previewUrl && (
        <div className="camera-result">
          <img
            src={previewUrl}
            alt="Hasil foto"
            className="camera-result-image"
          />
          <button
            type="button"
            className="camera-retake-btn"
            onClick={retake}
          >
            <RefreshCw size={14} strokeWidth={2} style={{ display: 'inline', marginRight: 4 }} />
            Ambil Ulang
          </button>
        </div>
      )}

      {!error && !previewUrl && status === 'idle' && (
        <div className="camera-idle">
          <button
            type="button"
            className="camera-start-btn"
            onClick={startCamera}
          >
            <Camera size={18} strokeWidth={2} style={{ display: 'inline', marginRight: 8 }} />
            {buttonLabel}
          </button>
        </div>
      )}
    </div>
  );
}
