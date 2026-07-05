/**
 * ProdukRingkasan Screen — Tahap 2: Verification & Finalize screen.
 * Per design-system.md Section 9: no emoji, no exclamation points
 */

import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Lock, Check, ChevronLeft, AlertCircle } from 'lucide-react';
import { getRingkasan, selesaiProduk, isConflictError } from '../../services/produkApi';
import type { RingkasanResponse, ProdukLine } from '../../types';

type RingkaState =
  | 'loading'
  | 'ready'
  | 'finalizing'
  | 'success'
  | 'error'
  | 'already-finalized';

export function ProdukRingkasan() {
  const { paketId } = useParams<{ paketId: string }>();
  const navigate = useNavigate();

  const [state, setState] = useState<RingkaState>('loading');
  const [data, setData] = useState<RingkasanResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(n);

  const loadRingkasan = useCallback(async () => {
    if (!paketId) return;
    try {
      const result = await getRingkasan(paketId);
      setData(result);
      if (result.locked) {
        setState('already-finalized');
      } else {
        setState('ready');
      }
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status === 404) {
        setErrorMessage('Paket tidak ditemukan.');
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat ringkasan.');
      }
      setState('error');
    }
  }, [paketId]);

  useEffect(() => {
    void loadRingkasan();
  }, [loadRingkasan]);

  const handleFinalize = useCallback(async () => {
    if (!paketId) return;
    setState('finalizing');
    setErrorMessage('');

    try {
      const result = await selesaiProduk(paketId);
      if (!result.success) {
        if (result.message.includes('sudah diselesaikan')) {
          setState('already-finalized');
        } else {
          setErrorMessage(result.message);
          setState('error');
        }
        return;
      }
      await loadRingkasan();
      setState('success');
    } catch (err: unknown) {
      if (isConflictError(err)) {
        setState('already-finalized');
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal menyelesaikan Tahap 2.');
        setState('error');
      }
    }
  }, [paketId, loadRingkasan]);

  const isLoading = state === 'finalizing';
  const total = data?.total_kerugian_produk ?? 0;
  const lines = data?.lines ?? [];

  if (state === 'loading') {
    return (
      <div className="produk-ringkasan-screen">
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Memuat ringkasan...</p>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="produk-ringkasan-screen">
        <div className="scan-error">
          <h2 className="scan-error-title">Gagal Memuat Ringkasan</h2>
          <p className="scan-error-message">{errorMessage}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(`/worker/produk/scan/${paketId}`)}
          >
            <ChevronLeft size={16} strokeWidth={2} />
            Kembali ke Scan Produk
          </button>
        </div>
      </div>
    );
  }

  if (state === 'already-finalized') {
    return (
      <div className="produk-ringkasan-screen">
        <div className="scan-error">
          <div style={{ color: 'var(--color-ink-muted)' }}>
            <Lock size={48} strokeWidth={1.5} />
          </div>
          <h2 className="scan-error-title">Tahap 2 Sudah Diselesaikan</h2>
          <p className="scan-error-message">
            {errorMessage || 'Data tidak dapat diubah lagi.'}
          </p>
          <div className="produk-ringkasan-final-total">
            <span>Total Kerugian:</span>
            <strong>{formatRupiah(total)}</strong>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-large"
            onClick={() => navigate('/worker/scan')}
          >
            Scan Resi Baru
          </button>
        </div>
      </div>
    );
  }

  if (state === 'success') {
    return (
      <div className="produk-ringkasan-screen">
        <div className="complete-success">
          <div style={{ color: 'var(--color-success)' }}>
            <Check size={64} strokeWidth={2} />
          </div>
          <h2>Tahap 2 Berhasil Diselesaikan</h2>
          <p className="complete-success-hint">
            Paket retur telah tercatat. Total kerugian:{' '}
            <strong>{formatRupiah(total)}</strong>
          </p>
          <div className="produk-success-actions">
            <button
              type="button"
              className="btn btn-primary btn-large"
              onClick={() => navigate('/worker/scan')}
            >
              Scan Resi Baru
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="produk-ringkasan-screen">
      <header className="screen-header">
        <h1 className="screen-title">Ringkasan Produk</h1>
        <p className="screen-subtitle">
          {lines.length} produk · {formatRupiah(total)} total kerugian
        </p>
      </header>

      <div className="produk-ringkasan-lines">
        {lines.map((line: ProdukLine) => (
          <div key={line.id} className="produk-ringkasan-line">
            <div className="produk-ringkasan-line-info">
              <div className="produk-ringkasan-line-name">
                {line.nama_produk_snapshot}
                {line.is_manual_input && (
                  <span className="product-line-badge-manual">Manual</span>
                )}
              </div>
              {line.brand_snapshot && (
                <div className="produk-ringkasan-line-brand">{line.brand_snapshot}</div>
              )}
            </div>
            <div className="produk-ringkasan-line-price">
              <div className="produk-ringkasan-line-qty">
                {line.qty} × {formatRupiah(line.harga_satuan_snapshot)}
              </div>
              <div className="produk-ringkasan-line-total">
                {formatRupiah(line.kerugian_per_baris)}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="produk-ringkasan-total">
        <span className="produk-ringkasan-total-label">Total Kerugian</span>
        <span className="produk-ringkasan-total-value">
          {formatRupiah(total)}
        </span>
      </div>

      {state === 'finalizing' && errorMessage && (
        <div className="produk-error-banner">
          <span><AlertCircle size={14} strokeWidth={2} style={{ display: 'inline', marginRight: 4 }} />{errorMessage}</span>
          <button
            type="button"
            className="produk-error-dismiss"
            onClick={() => {
              setErrorMessage('');
              setState('ready');
            }}
          >
            x
          </button>
        </div>
      )}

      {lines.length === 0 && (
        <div className="line-list-empty">
          <p className="line-list-empty-text">Belum ada produk yang ditambahkan.</p>
        </div>
      )}

      <div className="produk-ringkasan-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate(`/worker/produk/scan/${paketId}`)}
          disabled={isLoading}
        >
          <ChevronLeft size={16} strokeWidth={2} />
          Kembali
        </button>

        {lines.length > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-large"
            onClick={handleFinalize}
            disabled={isLoading}
          >
            <Check size={16} strokeWidth={2} />
            {isLoading ? 'Menyelesaikan...' : 'Selesaikan Tahap 2'}
          </button>
        )}
      </div>

      {lines.length === 0 && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate(`/worker/produk/scan/${paketId}`)}
        >
          <ChevronLeft size={16} strokeWidth={2} />
          Kembali ke Scan Produk
        </button>
      )}
    </div>
  );
}
