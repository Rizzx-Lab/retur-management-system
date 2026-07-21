/**
 * ProdukScan Screen — Tahap 2: Barcode scanning products
 * Per design-system.md Section 9: no emoji, no exclamation points
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Lock, AlertCircle, ListChecks, ChevronLeft } from 'lucide-react';
import {
  lookupBarcode,
  tambahProduk,
  editProduk,
  hapusProduk,
  getRingkasan,
  isConflictError,
} from '../../services/produkApi';
import type {
  ProdukLine,
  BarcodeFoundResponse,
} from '../../types';
import { BarcodeInput, CameraBarcodeScan, LineList, QtyConfirmModal, ManualProdukEntry, WorkerStepHeader } from '../../components/shared';

type ScanScreenState =
  | 'loading'
  | 'ready'
  | 'lookup-loading'
  | 'product-found'
  | 'product-not-found'
  | 'adding'
  | 'tahap1-blocked'
  | 'not-found'
  | 'error';

export function ProdukScan() {
  const { paketId } = useParams<{ paketId: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const isCorrectionMode = new URLSearchParams(location.search).get('mode') === 'correction';

  const [state, setState] = useState<ScanScreenState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [lines, setLines] = useState<ProdukLine[]>([]);
  const [locked, setLocked] = useState(false);

  const [foundProduct, setFoundProduct] = useState<BarcodeFoundResponse | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [lastBarcode, setLastBarcode] = useState('');

  const [addingError, setAddingError] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadRingkasan = useCallback(async () => {
    if (!paketId) return;
    try {
      const data = await getRingkasan(paketId);
      if (!isMountedRef.current) return;
      setLines(data.lines);
      setLocked(data.locked);
      setState('ready');
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const status = (err as { status?: number }).status;
      if (status === 404) {
        setErrorMessage('Paket tidak ditemukan.');
        setState('not-found');
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Gagal memuat data produk.'
        );
        setState('error');
      }
    }
  }, [paketId]);

  useEffect(() => {
    void loadRingkasan();
  }, [loadRingkasan]);

  // Override locked=false when entering via correction mode (tahap2_completed re-scan).
  // In correction mode the backend will also bypass its lock guard via correction_mode param.
  useEffect(() => {
    if (isCorrectionMode) {
      setLocked(false);
    }
  }, [isCorrectionMode]);

  const handleBarcode = useCallback(
    async (barcode: string) => {
      if (!paketId || locked) return;
      setState('lookup-loading');
      setLastBarcode(barcode);
      setFoundProduct(null);
      setShowManual(false);
      setAddingError(null);

      try {
        const result = await lookupBarcode(barcode);
        if (!isMountedRef.current) return;

        if (result.found) {
          setFoundProduct(result as BarcodeFoundResponse);
          setState('product-found');
        } else {
          setShowManual(true);
          setState('product-not-found');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        setErrorMessage(err instanceof Error ? err.message : 'Gagal mencari barcode.');
        setState('error');
      }
    },
    [paketId, locked]
  );

  const handleAddFound = useCallback(
    async (qty: number) => {
      if (!paketId || !foundProduct) return;
      setState('adding');

      try {
        const result = await tambahProduk(paketId, {
          master_produk_id: foundProduct.master_produk_id,
          barcode_snapshot: foundProduct.barcode,
          qty,
          is_manual_input: false,
          correction_mode: isCorrectionMode,
        });

        if (!isMountedRef.current) return;

        if (!result.success) {
          setAddingError(result.message);
          setState('product-found');
          return;
        }

        await loadRingkasan();
        setFoundProduct(null);
        setState('ready');
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        if (isConflictError(err)) {
          setLocked(true);
          setErrorMessage('Tahap 2 sudah diselesaikan.');
          setState('error');
        } else {
          setAddingError(err instanceof Error ? err.message : 'Gagal menambahkan produk.');
          setState('product-found');
        }
      }
    },
    [paketId, foundProduct, loadRingkasan]
  );

  const handleAddManual = useCallback(
    async (data: {
      nama_produk_snapshot: string;
      brand_manual: string;
      harga_satuan_snapshot: number;
      qty: number;
      is_manual_input: true;
    }) => {
      if (!paketId) return;
      setState('adding');

      try {
        const result = await tambahProduk(paketId, {
          ...data,
          correction_mode: isCorrectionMode,
        });

        if (!isMountedRef.current) return;

        if (!result.success) {
          setAddingError(result.message);
          setState('product-not-found');
          return;
        }

        await loadRingkasan();
        setShowManual(false);
        setLastBarcode('');
        setState('ready');
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        if (isConflictError(err)) {
          setLocked(true);
          setErrorMessage('Tahap 2 sudah diselesaikan.');
          setState('error');
        } else {
          setAddingError(err instanceof Error ? err.message : 'Gagal menambahkan produk.');
          setState('product-not-found');
        }
      }
    },
    [paketId, loadRingkasan]
  );

  const handleEdit = useCallback(
    async (dataProdukId: number, qty: number) => {
      if (!paketId) return;
      try {
        await editProduk(paketId, dataProdukId, { qty, correction_mode: isCorrectionMode });
        await loadRingkasan();
      } catch (err: unknown) {
        if (isConflictError(err)) {
          setLocked(true);
          setErrorMessage('Tahap 2 sudah diselesaikan.');
          setState('error');
        }
        throw err;
      }
    },
    [paketId, loadRingkasan]
  );

  const handleDelete = useCallback(
    async (dataProdukId: number) => {
      if (!paketId) return;
      try {
        const result = await hapusProduk(paketId, dataProdukId, isCorrectionMode);
        if (!isMountedRef.current) return;
        if (!result.success) {
          throw new Error(result.message);
        }
        await loadRingkasan();
      } catch (err: unknown) {
        if (isConflictError(err)) {
          setLocked(true);
          setErrorMessage('Tahap 2 sudah diselesaikan.');
          setState('error');
        }
        throw err;
      }
    },
    [paketId, loadRingkasan]
  );

  const handleBack = useCallback(() => {
    navigate('/worker/scan');
  }, [navigate]);

  const handleShowSummary = useCallback(() => {
    if (paketId) navigate(`/worker/produk/ringkasan/${paketId}`);
  }, [paketId, navigate]);

  const isProcessing = state === 'lookup-loading' || state === 'adding';

  if (state === 'loading') {
    return (
      <div className="produk-scan-screen">
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Memuat data produk...</p>
        </div>
      </div>
    );
  }

  if (state === 'not-found' || state === 'error') {
    return (
      <div className="produk-scan-screen">
        <div className="scan-error">
          <h2 className="scan-error-title">Terjadi Kesalahan</h2>
          <p className="scan-error-message">{errorMessage}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/worker/scan')}
          >
            <ChevronLeft size={16} strokeWidth={2} />
            Kembali ke Scan Resi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="produk-scan-screen">
      {/* Shared step header — step 2 (Produk) active, step 1 (Resi) completed */}
      <WorkerStepHeader title="Scan Produk" activeStep={2} onBack={handleBack} />

      {/* Paket info bar */}
      <div className="produk-scan-info">
        <span className="produk-scan-info__paket">Paket: {paketId?.slice(0, 8)}...</span>
        {locked && (
          <span className="locked-badge">
            <Lock size={12} strokeWidth={2} />
            Terkunci
          </span>
        )}
      </div>

      {!locked && (
        <section className="camera-barcode-section">
          <div className="camera-barcode-viewport">
            <CameraBarcodeScan onScan={handleBarcode} />
          </div>
        </section>
      )}

      {!locked && (
        <BarcodeInput
          onBarcode={handleBarcode}
          disabled={isProcessing}
        />
      )}

      {state === 'lookup-loading' && (
        <div className="produk-lookup-loading">
          <div className="loading-spinner-sm" />
          <span>Mencari barcode...</span>
        </div>
      )}

      {state === 'product-found' && foundProduct && (
        <QtyConfirmModal
          product={foundProduct}
          onConfirm={handleAddFound}
          onCancel={() => {
            setFoundProduct(null);
            setState('ready');
          }}
        />
      )}

      {state === 'product-not-found' && showManual && (
        <ManualProdukEntry
          barcode={lastBarcode}
          submitting={false}
          onSubmit={handleAddManual}
          onCancel={() => {
            setShowManual(false);
            setLastBarcode('');
            setState('ready');
          }}
        />
      )}

      {addingError && (
        <div className="produk-error-banner">
          <span><AlertCircle size={14} strokeWidth={2} style={{ display: 'inline', marginRight: 4 }} />{addingError}</span>
          <button
            type="button"
            className="produk-error-dismiss"
            onClick={() => setAddingError(null)}
          >
            x
          </button>
        </div>
      )}

      <LineList
        lines={lines}
        locked={locked}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onShowSummary={handleShowSummary}
      />

      {lines.length > 0 && !locked && (
        <div className="produk-summary-cta">
          <button
            type="button"
            className="btn btn-primary btn-large"
            onClick={handleShowSummary}
          >
            <ListChecks size={16} strokeWidth={2} />
            Lihat Ringkasan dan Selesaikan
          </button>
        </div>
      )}
    </div>
  );
}
