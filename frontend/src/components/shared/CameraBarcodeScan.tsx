/**
 * CameraBarcodeScan — Camera-based Barcode Scanning (HP Mode)
 */

import { useState, useCallback, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, RefreshCw } from 'lucide-react';

type CameraScanState = 'idle' | 'requesting' | 'scanning' | 'error';

interface CameraBarcodeScanProps {
  onScan: (barcode: string) => void;
  show?: boolean;
}

export function CameraBarcodeScan({ onScan, show = true }: CameraBarcodeScanProps) {
  const [state, setState] = useState<CameraScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerIdRef = useRef(`cam-scan-${Math.random().toString(36).slice(2, 8)}`);

  const startScanning = useCallback(async () => {
    if (isScanning || state === 'requesting') return;

    setState('requesting');
    setErrorMessage('');

    try {
      const scanner = new Html5Qrcode(containerIdRef.current);
      scannerRef.current = scanner;

      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        throw new Error('Tidak ada kamera yang ditemukan.');
      }

      const backCamera = devices.find(
        (d) =>
          d.label.toLowerCase().includes('back') ||
          d.label.toLowerCase().includes('rear') ||
          d.label.toLowerCase().includes('environment')
      );
      const cameraId = backCamera?.id ?? devices[0].id;

      setState('scanning');
      setIsScanning(true);

      await scanner.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 0.75,
        },
        (decodedText) => {
          void scanner.stop().then(() => {
            setIsScanning(false);
            setState('idle');
            scannerRef.current = null;
            onScan(decodedText.trim());
          });
        },
        () => {
          // Scan failure — ignore, keep scanning
        }
      );
    } catch (err: unknown) {
      setIsScanning(false);
      setState('error');
      const msg = err instanceof Error ? err.message : 'Gagal mengakses kamera.';
      if (msg.includes('permission') || msg.includes('NotAllowed')) {
        setErrorMessage('Izin kamera ditolak. Silakan aktifkan kamera di pengaturan browser.');
      } else if (msg.includes('NotFound') || msg.includes('no cameras')) {
        setErrorMessage('Kamera tidak ditemukan di perangkat ini.');
      } else {
        setErrorMessage(msg);
      }
      scannerRef.current = null;
    }
  }, [isScanning, state, onScan]);

  const stopScanning = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
    setState('idle');
  }, []);

  if (!show) return null;

  const showScanner = state === 'scanning' || state === 'requesting';

  return (
    <div className="camera-barcode-scan">
      <div
        id={containerIdRef.current}
        className="camera-barcode-container"
        style={{ display: showScanner ? 'block' : 'none' }}
      />

      {showScanner && (
        <div className="camera-barcode-overlay">
          <div className="camera-barcode-scan-line" />
          <p className="camera-barcode-scan-hint">
            {state === 'requesting' ? 'Mengaktifkan kamera...' : 'Arahkan barcode ke kamera'}
          </p>
          <button
            type="button"
            className="btn btn-secondary camera-barcode-stop"
            onClick={stopScanning}
          >
            Batal
          </button>
        </div>
      )}

      {state === 'idle' && (
        <button
          type="button"
          className="btn btn-primary barcode-scan-btn"
          onClick={startScanning}
          aria-label="Scan barcode dengan kamera"
        >
          <Camera size={16} strokeWidth={2} />
          Scan dengan Kamera
        </button>
      )}

      {state === 'error' && (
        <div className="camera-barcode-error">
          <p className="camera-barcode-error-msg">{errorMessage}</p>
          <div className="camera-barcode-error-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={startScanning}
            >
              <RefreshCw size={14} strokeWidth={2} />
              Coba Lagi
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setState('idle')}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
