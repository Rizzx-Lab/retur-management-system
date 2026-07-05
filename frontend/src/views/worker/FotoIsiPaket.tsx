/**
 * FotoIsiPaket Screen — Tahap 1 Step 3
 * Per design-system.md Section 9: no emoji, no exclamation points
 */

import { useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, SkipForward } from 'lucide-react';
import { CameraCapture } from '../../components/shared';
import { completeTahap1 } from '../../services/resiApi';

type CompleteState = 'idle' | 'uploading' | 'success' | 'error' | 'skip';

export function FotoIsiPaket() {
  const { paketId } = useParams<{ paketId: string }>();
  const navigate = useNavigate();

  const [completeState, setCompleteState] = useState<CompleteState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);

  const handleCapture = useCallback((file: File) => {
    setFotoFile(file);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!paketId) return;

    setCompleteState('uploading');
    setErrorMessage('');

    try {
      const response = await completeTahap1(paketId, fotoFile ?? undefined);

      if (!response.success) {
        throw new Error(
          Array.isArray((response as any).errors)
            ? (response as any).errors.join(', ')
            : 'Gagal menyelesaikan Tahap 1.'
        );
      }

      setCompleteState('success');

      setTimeout(() => {
        navigate('/worker/recent');
      }, 1500);

    } catch (err: any) {
      setCompleteState('error');
      setErrorMessage(err.message ?? 'Terjadi kesalahan.');
    }
  }, [paketId, fotoFile, navigate]);

  const handleSkip = useCallback(async () => {
    if (!paketId) return;

    setCompleteState('uploading');

    try {
      const response = await completeTahap1(paketId, undefined);

      if (!response.success) {
        throw new Error(
          Array.isArray((response as any).errors)
            ? (response as any).errors.join(', ')
            : 'Gagal menyelesaikan Tahap 1.'
        );
      }

      setCompleteState('success');

      setTimeout(() => {
        navigate('/worker/recent');
      }, 1500);

    } catch (err: any) {
      setCompleteState('error');
      setErrorMessage(err.message ?? 'Terjadi kesalahan.');
    }
  }, [paketId, navigate]);

  return (
    <div className="foto-isi-paket-screen">
      <header className="screen-header">
        <h1 className="screen-title">Foto Isi Paket</h1>
        <p className="screen-subtitle">
          Ambil foto isi paket untuk dokumentasi. Langkah ini opsional.
        </p>
      </header>

      {completeState === 'success' && (
        <div className="complete-success">
          <div style={{ color: 'var(--color-success)' }}>
            <Check size={64} strokeWidth={2} />
          </div>
          <h2>Tahap 1 Selesai</h2>
          <p>Paket berhasil disimpan dan siap untuk Tahap 2.</p>
          <p className="complete-success-hint">Kembali ke scan resi...</p>
        </div>
      )}

      {completeState !== 'success' && (
        <>
          <div className="foto-camera-area">
            {!fotoFile ? (
              <CameraCapture
                onCapture={handleCapture}
                buttonLabel="Ambil Foto Isi Paket"
                showPreview={true}
              />
            ) : (
              <div className="foto-preview-area">
                <div style={{ color: 'var(--color-success)' }}>
                  <Check size={32} strokeWidth={2} />
                </div>
                <p className="foto-preview-label">Foto berhasil diambil</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setFotoFile(null)}
                >
                  Ambil Ulang
                </button>
              </div>
            )}
          </div>

          {completeState === 'error' && (
            <div className="foto-error">
              <p>{errorMessage}</p>
            </div>
          )}

          <div className="foto-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/worker/recent')}
              disabled={completeState === 'uploading'}
            >
              <ChevronLeft size={16} strokeWidth={2} />
              Batal
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleSkip}
              disabled={completeState === 'uploading'}
            >
              <SkipForward size={16} strokeWidth={2} />
              Lewati Foto
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={completeState === 'uploading'}
            >
              <Check size={16} strokeWidth={2} />
              {completeState === 'uploading' ? 'Menyimpan...' : 'Simpan dan Selesai'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
