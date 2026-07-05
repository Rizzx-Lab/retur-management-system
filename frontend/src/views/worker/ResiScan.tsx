/**
 * ResiScan Screen
 * Tahap 1 Step 1: Camera capture + upload for OCR extraction.
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Scan, FileText } from 'lucide-react';
import { CameraCapture } from '../../components/shared/CameraCapture';
import { scanResi } from '../../services/resiApi';
import { resizeImage, formatFileSize } from '../../services/imageResize';
import type { ScanResponse } from '../../types';

type ScanState = 'idle' | 'resizing' | 'uploading' | 'success' | 'error' | 'not-configured';

export function ResiScan() {
  const navigate = useNavigate();

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [paketId, setPaketId] = useState<string | null>(null);
  const [resizedInfo, setResizedInfo] = useState<{
    size: number;
    width: number;
    height: number;
  } | null>(null);

  const handleCapture = useCallback(async (file: File) => {
    setScanState('resizing');
    setErrorMessage('');

    try {
      const resized = await resizeImage(file, {
        maxDimension: 1600,
        quality: 82,
        mimeType: 'image/jpeg',
      });

      setResizedInfo({
        size: resized.size,
        width: resized.width,
        height: resized.height,
      });

      setScanState('uploading');

      const response = await scanResi(file);

      if (!response.success) {
        throw new Error(
          Array.isArray((response as any).errors)
            ? (response as any).errors.join(', ')
            : 'Upload gagal.'
        );
      }

      const successResponse = response as Extract<ScanResponse, { success: true }>;

      setPaketId(successResponse.paket_retur_id);
      setScanState('success');

      setTimeout(() => {
        navigate(`/worker/review/${successResponse.paket_retur_id}`);
      }, 500);

    } catch (err: any) {
      if (err.status === 503) {
        setScanState('not-configured');
        setErrorMessage(err.message);
      } else {
        setScanState('error');
        setErrorMessage(err.message ?? 'Terjadi kesalahan saat upload.');
      }
    }
  }, [navigate]);

  const handleManualEntry = useCallback(() => {
    navigate('/worker/manual');
  }, [navigate]);

  return (
    <div className="resi-scan-screen">
      <header className="screen-header">
        <h1 className="screen-title">Scan Resi</h1>
        <p className="screen-subtitle">Ambil foto resi pengiriman untuk diproses</p>
      </header>

      <div className="scan-content">
        {scanState === 'idle' && (
          <div className="scan-idle">
            <div className="scan-idle-icon">
              <Camera size={48} strokeWidth={1.5} />
            </div>
            <p className="scan-idle-text">
              Tekan tombol di bawah untuk mengaktifkan kamera
            </p>
            <CameraCapture
              onCapture={handleCapture}
              buttonLabel="Ambil Foto Resi"
            />
          </div>
        )}

        {scanState === 'resizing' && (
          <div className="scan-processing">
            <div className="scan-processing-spinner" />
            <p>Mengoptimasi foto...</p>
            <p className="scan-processing-hint">
              Memperkecil ukuran gambar untuk mengirim ke server
            </p>
          </div>
        )}

        {scanState === 'uploading' && (
          <div className="scan-processing">
            <div className="scan-processing-spinner" />
            <p>Mengupload dan memproses resi...</p>
            {resizedInfo && (
              <p className="scan-processing-hint">
                Ukuran: {formatFileSize(resizedInfo.size)} · {resizedInfo.width}×{resizedInfo.height}px
              </p>
            )}
          </div>
        )}

        {scanState === 'success' && paketId && (
          <div className="scan-success">
            <div className="scan-success-icon" style={{ color: 'var(--color-success)' }}>
              <Scan size={64} strokeWidth={1.5} />
            </div>
            <p>Resi berhasil diproses.</p>
            <p className="scan-success-hint">Melanjutkan ke layar review...</p>
          </div>
        )}

        {scanState === 'not-configured' && (
          <div className="scan-error">
            <h2 className="scan-error-title">Ekstraksi Otomatis Belum Tersedia</h2>
            <p className="scan-error-message">{errorMessage}</p>
            <p className="scan-error-hint">
              Anda bisa memasukkan data resi secara manual di bawah ini.
            </p>

            <button
              type="button"
              className="btn btn-primary btn-large"
              onClick={handleManualEntry}
            >
              <FileText size={16} strokeWidth={2} />
              Input Manual Resi
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setScanState('idle')}
            >
              Coba Lagi
            </button>
          </div>
        )}

        {scanState === 'error' && (
          <div className="scan-error">
            <h2 className="scan-error-title">Gagal Memproses Resi</h2>
            <p className="scan-error-message">{errorMessage}</p>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setScanState('idle');
                setErrorMessage('');
                setResizedInfo(null);
              }}
            >
              Coba Lagi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
