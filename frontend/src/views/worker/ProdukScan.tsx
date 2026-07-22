/**
 * ProdukScan Screen — Tahap 2: Barcode scanning products
 * Redesigned based on Tailwind mockup design
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, AlertCircle, ListChecks, Plus, Flashlight, Focus, Camera, ScanBarcode, Pencil, Trash2, X, Check } from 'lucide-react';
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
import { BarcodeInput, CameraBarcodeScan, QtyConfirmModal, ManualProdukEntry } from '../../components/shared';

type ScanScreenState =
  | 'loading'
  | 'ready'
  | 'lookup-loading'
  | 'product-found'
  | 'product-not-found'
  | 'adding'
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
  const [showCamera, setShowCamera] = useState(false);

  const [foundProduct, setFoundProduct] = useState<BarcodeFoundResponse | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [lastBarcode, setLastBarcode] = useState('');

  const [addingError, setAddingError] = useState<string | null>(null);

  // Edit state per product
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editQty, setEditQty] = useState<string>('');

  isMountedRef: useRef<boolean>;

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(n);

  const totalKerugian = lines.reduce((sum, l) => sum + l.kerugian_per_baris, 0);

  const loadRingkasan = useCallback(async () => {
    if (!paketId) return;
    try {
      const data = await getRingkasan(paketId);
      if (!isMountedRef.current) return;
      setLines(data.lines);
      setLocked(isCorrectionMode ? false : data.locked);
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

  const handleBarcode = useCallback(
    async (barcode: string) => {
      if (!paketId || locked) return;
      setState('lookup-loading');
      setLastBarcode(barcode);
      setFoundProduct(null);
      setShowManual(false);
      setAddingError(null);
      setShowCamera(false);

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
        setEditingId(null);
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

  const handleTakePhoto = useCallback(() => {
    setShowCamera(!showCamera);
  }, [showCamera]);

  const handleCloseCamera = useCallback(() => {
    setShowCamera(false);
  }, []);

  const startEdit = useCallback((line: ProdukLine) => {
    setEditingId(line.id);
    setEditQty(String(line.qty));
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditQty('');
  }, []);

  const saveEdit = useCallback(async (lineId: number) => {
    const newQty = parseInt(editQty, 10);
    if (isNaN(newQty) || newQty < 1) {
      return;
    }
    await handleEdit(lineId, newQty);
  }, [editQty, handleEdit]);

  const isProcessing = state === 'lookup-loading' || state === 'adding';

  if (state === 'loading') {
    return (
      <div className="ps-loading">
        <div className="ps-loading-spinner" />
        <p>Memuat data produk...</p>
      </div>
    );
  }

  if (state === 'not-found' || state === 'error') {
    return (
      <div className="ps-error-screen">
        <h2 className="ps-error-title">Terjadi Kesalahan</h2>
        <p className="ps-error-message">{errorMessage}</p>
        <button type="button" className="ps-btn ps-btn-secondary" onClick={() => navigate('/worker/scan')}>
          <ArrowLeft size={16} />
          Kembali ke Scan Resi
        </button>
      </div>
    );
  }

  return (
    <div className="ps-screen">
      {/* Header */}
      <header className="ps-header">
        <div className="ps-header-left">
          <button className="ps-header-back" onClick={handleBack}>
            <ArrowLeft size={24} />
          </button>
          <h1 className="ps-header-title">Scan Isi Paket</h1>
        </div>
        <div className="ps-header-avatar">
          <div className="ps-avatar-placeholder">W</div>
        </div>
      </header>

      {/* Stepper */}
      <section className="ps-stepper">
        <div className="ps-stepper-container">
          {/* Step 1: Resi - Completed */}
          <div className="ps-step completed">
            <div className="ps-step-circle completed">
              <Check size={14} strokeWidth={3} />
            </div>
            <span className="ps-step-label">Resi</span>
          </div>

          {/* Connector */}
          <div className="ps-stepper-line active" />

          {/* Step 2: Produk - Active */}
          <div className="ps-step active">
            <div className="ps-step-circle active">2</div>
            <span className="ps-step-label">Produk</span>
          </div>

          {/* Connector */}
          <div className="ps-stepper-line" />

          {/* Step 3: Selesai */}
          <div className="ps-step">
            <div className="ps-step-circle">3</div>
            <span className="ps-step-label">Selesai</span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="ps-main">
        {/* Camera Section */}
        {!locked && (
          <section className="ps-camera-section">
            <div className="ps-camera-viewport">
              {/* Camera Overlay Grid */}
              <div className="ps-camera-overlay" />

              {/* Scan Line Animation */}
              <div className="ps-scan-line" />

              {/* Show Camera Scanner OR Placeholder */}
              {showCamera ? (
                <div className="ps-camera-scanning">
                  <CameraBarcodeScan onScan={handleBarcode} />
                  <button className="ps-camera-close-btn" onClick={handleCloseCamera}>
                    <X size={20} />
                  </button>
                </div>
              ) : (
                <div className="ps-camera-placeholder" onClick={handleTakePhoto}>
                  <ScanBarcode size={48} strokeWidth={1.5} />
                  <p>Posisikan barcode produk di dalam bingkai</p>
                </div>
              )}

              {/* Camera HUD Buttons */}
              <div className="ps-camera-hud">
                <button className="ps-camera-hud-btn">
                  <Flashlight size={20} />
                </button>
                <button className="ps-camera-hud-btn">
                  <Focus size={20} />
                </button>
              </div>

              {/* Take Photo Button */}
              <div className="ps-camera-action">
                <button className="ps-take-photo-btn" onClick={handleTakePhoto}>
                  <Camera size={20} />
                  <span>{showCamera ? 'Tutup Kamera' : 'Ambil Foto Produk'}</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Product List Section */}
        <section className="ps-product-section">
          <div className="ps-product-header">
            <h2 className="ps-product-title">Daftar Isi Paket</h2>
            <span className="ps-resi-badge">Resi: #{paketId?.slice(0, 8) || '---'}</span>
          </div>

          {/* Info Banner */}
          <div className="ps-info-banner">
            <AlertCircle size={16} />
            <p>Silakan masukkan detail produk secara manual di bawah ini.</p>
          </div>

          {/* Product Cards */}
          <div className="ps-product-list">
            {lines.map((line) => (
              <div key={line.id} className="ps-product-card">
                <div className="ps-product-card-info">
                  <div className="ps-product-name">
                    {line.nama_produk_snapshot}
                    {line.is_manual_input && (
                      <span className="ps-badge-manual">Manual</span>
                    )}
                  </div>
                  {line.brand_snapshot && (
                    <div className="ps-product-brand">{line.brand_snapshot}</div>
                  )}
                </div>

                {/* Edit Mode */}
                {editingId === line.id ? (
                  <div className="ps-product-edit">
                    <input
                      type="number"
                      className="ps-edit-qty-input"
                      value={editQty}
                      onChange={(e) => setEditQty(e.target.value)}
                      min={1}
                      autoFocus
                    />
                    <button className="ps-edit-btn ps-edit-save" onClick={() => saveEdit(line.id)}>
                      <Check size={14} />
                    </button>
                    <button className="ps-edit-btn ps-edit-cancel" onClick={cancelEdit}>
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="ps-product-card-actions">
                    <div className="ps-product-qty">{line.qty}x</div>
                    {!locked && (
                      <>
                        <button
                          className="ps-action-btn"
                          onClick={() => startEdit(line)}
                          title="Edit jumlah"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="ps-action-btn ps-action-delete"
                          onClick={() => handleDelete(line.id)}
                          title="Hapus produk"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Manual Entry - New Product */}
            {!locked && (
              <div className="ps-add-product-card">
                <div className="ps-add-product-row">
                  <div className="ps-add-product-field">
                    <label className="ps-field-label">Nama Produk</label>
                    <input
                      type="text"
                      className="ps-text-input"
                      placeholder="Contoh: Aero Running Shoes"
                    />
                  </div>
                  <div className="ps-add-product-qty">
                    <label className="ps-field-label">QTY</label>
                    <div className="ps-qty-box">
                      <input
                        type="number"
                        className="ps-qty-input-small"
                        defaultValue={1}
                        min={1}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add More Button */}
            {!locked && (
              <button className="ps-add-more-btn">
                <Plus size={20} />
                <span>TAMBAH PRODUK</span>
              </button>
            )}

            {/* Summary Total */}
            {lines.length > 0 && (
              <div className="ps-summary-total">
                <span className="ps-total-label">Total Kerugian:</span>
                <span className="ps-total-value">{formatRupiah(totalKerugian)}</span>
              </div>
            )}

            {/* Selesaikan Button */}
            {lines.length > 0 && !locked && (
              <button className="ps-selesaikan-btn" onClick={handleShowSummary}>
                <ListChecks size={18} />
                <span>Lihat Ringkasan dan Selesaikan</span>
              </button>
            )}
          </div>
        </section>
      </main>

      {/* Barcode Input Section */}
      {!locked && (
        <div className="ps-barcode-section">
          <BarcodeInput
            onBarcode={handleBarcode}
            disabled={isProcessing}
            label="Scan Barcode"
          />
        </div>
      )}

      {/* Loading State */}
      {state === 'lookup-loading' && (
        <div className="ps-lookup-loading">
          <div className="ps-loading-spinner-sm" />
          <span>Mencari barcode...</span>
        </div>
      )}

      {/* Product Found Modal */}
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

      {/* Manual Entry Modal */}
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

      {/* Error Banner */}
      {addingError && (
        <div className="ps-error-banner">
          <AlertCircle size={14} />
          <span>{addingError}</span>
          <button onClick={() => setAddingError(null)}>x</button>
        </div>
      )}
    </div>
  );
}
