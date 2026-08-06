/**
 * WorkerReturnFlow - Unified Return Processing Component
 * STEP 3: Frontend-only, online-only implementation
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Package, ListChecks, Lock, AlertCircle } from 'lucide-react';
import { CameraCapture } from '../../components/shared/CameraCapture';
import { CameraBarcodeScan } from '../../components/shared/CameraBarcodeScan';
import { BarcodeInput } from '../../components/shared/BarcodeInput';
import { FieldInput } from '../../components/shared/FieldInput';
import { DropdownField } from '../../components/shared/DropdownField';
import { QtyConfirmModal } from '../../components/shared/QtyConfirmModal';
import { ManualProdukEntry } from '../../components/shared/ManualProdukEntry';
import { ProductLineCard } from '../../components/shared/ProductLineCard';
import { resizeImage, dataUrlToFile } from '../../services/imageResize';
import { scanResi, getPaketDetail, correctResi, getJenisShippingOptions, getEkspedisiOptions, getPlatformOptions, getBrandOptions } from '../../services/resiApi';
import { lookupBarcode, tambahProduk, editProduk, hapusProduk, getRingkasan, selesaiProduk, isConflictError } from '../../services/produkApi';
import type { ScanResponse, PaketDetailResponse, CorrectionPayload, EnumOption, ProdukLine, BarcodeFoundResponse } from '../../types';

type FlowPhase = 'scanning_resi' | 'reviewing_resi' | 'scanning_produk' | 'finalizing';
type ResiScanState = 'idle' | 'resizing' | 'uploading' | 'success' | 'error' | 'not_configured';
type ReviewState = 'loading' | 'ready' | 'saving' | 'error';
type ProdukState = 'loading' | 'ready' | 'lookup' | 'found' | 'not_found' | 'adding' | 'error';
type FinalizeState = 'ready' | 'finalizing' | 'success' | 'already_finalized';

interface FlowState {
  phase: FlowPhase;
  paketId: string | null;
  kodeToko: string | null;
  resiScanState: ResiScanState;
  reviewState: ReviewState;
  produkState: ProdukState;
  finalizeState: FinalizeState;
  errorMessage: string;
  lines: ProdukLine[];
  locked: boolean;
  foundProduct: BarcodeFoundResponse | null;
  showManual: boolean;
  lastBarcode: string;
  addingError: string | null;
}

export function WorkerReturnFlow() {
  const navigate = useNavigate();

  const [state, setState] = useState<FlowState>({
    phase: 'scanning_resi',
    paketId: null,
    kodeToko: null,
    resiScanState: 'idle',
    reviewState: 'loading',
    produkState: 'loading',
    finalizeState: 'ready',
    errorMessage: '',
    lines: [],
    locked: false,
    foundProduct: null,
    showManual: false,
    lastBarcode: '',
    addingError: null,
  });

  const isMountedRef = useRef(true);

  // Resi review fields
  const [jenisShipping, setJenisShipping] = useState('');
  const [kodeTransit, setKodeTransit] = useState('');
  const [nomorResi, setNomorResi] = useState('');
  const [brand, setBrand] = useState('');
  const [platform, setPlatform] = useState('');
  const [ekspedisi, setEkspedisi] = useState('');
  const [namaPengirim, setNamaPengirim] = useState('');
  const [kotaPengirim, setKotaPengirim] = useState('');
  const [namaPenerima, setNamaPenerima] = useState('');
  const [kotaPenerima, setKotaPenerima] = useState('');
  const [kotaPelanggan, setKotaPelanggan] = useState<string | null>(null);
  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({});
  const [hasLowConfidence, setHasLowConfidence] = useState(false);
  const [kodeToko, setKodeToko] = useState<string | null>(null);

  // Enum options
  const [jenisShippingOptions, setJenisShippingOptions] = useState<EnumOption[]>([]);
  const [ekspedisiOptions, setEkspedisiOptions] = useState<EnumOption[]>([]);
  const [platformOptions, setPlatformOptions] = useState<EnumOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<EnumOption[]>([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  const updateState = useCallback((updates: Partial<FlowState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  const getConfidence = useCallback((field: string): number => {
    if (field === 'kota_pelanggan') {
      return kotaPelanggan !== null ? 1.0 : 0.0;
    }
    return confidenceScores[field] ?? 1.0;
  }, [confidenceScores, kotaPelanggan]);

  // Load enum options when entering review phase
  useEffect(() => {
    if (state.phase !== 'reviewing_resi') return;
    const loadOptions = async () => {
      try {
        const [shippingOpts, ekspedisiOpts, platformOpts, brandOpts] = await Promise.all([
          getJenisShippingOptions(),
          getEkspedisiOptions(),
          getPlatformOptions(),
          getBrandOptions(),
        ]);
        if (!isMountedRef.current) return;
        setJenisShippingOptions(shippingOpts);
        setEkspedisiOptions(ekspedisiOpts);
        setPlatformOptions(platformOpts);
        setBrandOptions(brandOpts);
      } catch { /* non-fatal */ }
    };
    loadOptions();
  }, [state.phase]);

  // Load paket detail when entering review phase
  useEffect(() => {
    if (state.phase !== 'reviewing_resi' || !state.paketId) return;
    updateState({ reviewState: 'loading' });

    const loadPaketDetail = async () => {
      try {
        const [paket] = await Promise.all([getPaketDetail(state.paketId!)]);
        if (!isMountedRef.current) return;
        if (!paket.success) throw new Error((paket as { success: boolean; message?: string }).message ?? 'Gagal memuat data.');

        const data = paket as PaketDetailResponse;
        setJenisShipping(data.data?.jenis_shipping?.value ?? '');
        setKodeTransit(data.data?.kode_transit ?? '');
        setNomorResi(data.data?.nomor_resi ?? '');
        setBrand(data.data?.brand?.value ?? '');
        setPlatform(data.data?.platform?.value ?? '');
        setEkspedisi(data.data?.ekspedisi?.value ?? '');
        setNamaPengirim(data.data?.nama_pengirim ?? '');
        setKotaPengirim(data.data?.kota_pengirim ?? '');
        setNamaPenerima(data.data?.nama_penerima ?? '');
        setKotaPenerima(data.data?.kota_penerima ?? '');
        setKotaPelanggan(data.data?.kota_pelanggan ?? null);
        setConfidenceScores({ ...data.confidence_scores });
        setKodeToko(data.kode_toko);
        setHasLowConfidence(data.has_low_confidence);
        updateState({ reviewState: 'ready', kodeToko: data.kode_toko });
      } catch (err: any) {
        if (!isMountedRef.current) return;
        updateState({ reviewState: 'error', errorMessage: err.message });
      }
    };
    loadPaketDetail();
  }, [state.phase, state.paketId, updateState]);

  // Load produk ringkasan when entering produk phase
  useEffect(() => {
    if (state.phase !== 'scanning_produk' || !state.paketId) return;
    updateState({ produkState: 'loading' });

    const loadRingkasan = async () => {
      try {
        const data = await getRingkasan(state.paketId!);
        if (!isMountedRef.current) return;
        updateState({ lines: data.lines, locked: data.locked, produkState: 'ready' });
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        const status = (err as { status?: number }).status;
        if (status === 404) {
          updateState({ produkState: 'error', errorMessage: 'Paket tidak ditemukan.' });
        } else {
          updateState({ produkState: 'error', errorMessage: err instanceof Error ? err.message : 'Gagal memuat data.' });
        }
      }
    };
    loadRingkasan();
  }, [state.phase, state.paketId, updateState]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleResiCapture = useCallback(async (file: File) => {
    updateState({ resiScanState: 'resizing', errorMessage: '' });
    try {
      const result = await resizeImage(file, { maxDimension: 1600, quality: 82 });
      const resizedFile = dataUrlToFile(result.dataUrl, file.name);
      updateState({ resiScanState: 'uploading' });
      const response = await scanResi(resizedFile);
      if (!response.success) {
        const errResp = response as { success: false; errors?: string[] };
        throw new Error(Array.isArray(errResp.errors) ? errResp.errors.join(', ') : 'Upload gagal.');
      }
      const successResp = response as Extract<ScanResponse, { success: true }>;
      updateState({
        resiScanState: 'success',
        paketId: successResp.paket_retur_id,
        phase: 'reviewing_resi',
      });
    } catch (err: unknown) {
      const axiosErr = err as { status?: number; message?: string };
      if (axiosErr.status === 503) {
        updateState({ resiScanState: 'not_configured', errorMessage: axiosErr.message });
      } else {
        updateState({ resiScanState: 'error', errorMessage: axiosErr.message ?? 'Terjadi kesalahan.' });
      }
    }
  }, [updateState]);

  const handleReviewSave = useCallback(async () => {
    if (!state.paketId) return;
    updateState({ reviewState: 'saving' });
    const changes: CorrectionPayload = {};
    if (jenisShipping) changes.jenis_shipping = jenisShipping;
    if (kodeTransit) changes.kode_transit = kodeTransit;
    if (nomorResi) changes.nomor_resi = nomorResi;
    if (brand) changes.brand = brand;
    if (platform) changes.platform = platform;
    if (ekspedisi) changes.ekspedisi = ekspedisi;
    if (namaPengirim !== undefined) changes.nama_pengirim = namaPengirim;
    if (kotaPengirim !== undefined) changes.kota_pengirim = kotaPengirim;
    if (namaPenerima !== undefined) changes.nama_penerima = namaPenerima;
    if (kotaPenerima !== undefined) changes.kota_penerima = kotaPenerima;
    if (kotaPelanggan !== null) changes.kota_pelanggan = kotaPelanggan;

    try {
      await correctResi(state.paketId, changes);
      updateState({ phase: 'scanning_produk', reviewState: 'ready' });
    } catch (err: any) {
      updateState({ reviewState: 'ready', errorMessage: err.message });
    }
  }, [state.paketId, jenisShipping, kodeTransit, nomorResi, brand, platform, ekspedisi, namaPengirim, kotaPengirim, namaPenerima, kotaPenerima, kotaPelanggan, updateState]);

  const handleBarcode = useCallback(async (barcode: string) => {
    if (!state.paketId || state.locked) return;
    updateState({ produkState: 'lookup', lastBarcode: barcode, foundProduct: null, showManual: false, addingError: null });
    try {
      const result = await lookupBarcode(barcode);
      if (!isMountedRef.current) return;
      if (result.found) {
        updateState({ foundProduct: result as BarcodeFoundResponse, produkState: 'found' });
      } else {
        updateState({ showManual: true, produkState: 'not_found' });
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      updateState({ produkState: 'error', errorMessage: err instanceof Error ? err.message : 'Gagal mencari barcode.' });
    }
  }, [state.paketId, state.locked, updateState]);

  /**
   * Check if a line with the exact product name (case-insensitive) already exists
   * in the current list. If so, increment its qty via editProduk instead of
   * creating a duplicate entry. Otherwise, call tambahProduk as normal.
   * @param addQty - quantity being added; used for the merge increment
   */
  const mergeOrAddProduk = useCallback(
    async (
      productName: string,
      addQty: number,
      addFn: () => Promise<{ success: boolean; message?: string }>
    ): Promise<{ merged: boolean; success: boolean; message?: string }> => {
      const match = state.lines.find(
        (l) => l.nama_produk_snapshot.toLowerCase() === productName.toLowerCase()
      );
      if (match) {
        try {
          const result = await editProduk(state.paketId!, match.id, { qty: match.qty + addQty });
          if (!isMountedRef.current) return { merged: false, success: false };
          if (!result.success) return { merged: false, success: false, message: result.message };
          const data = await getRingkasan(state.paketId!);
          updateState({ lines: data.lines ?? [] });
          return { merged: true, success: true };
        } catch (err: unknown) {
          if (!isMountedRef.current) return { merged: false, success: false };
          if (isConflictError(err)) {
            updateState({ locked: true, produkState: 'error', errorMessage: 'Tahap 2 sudah diselesaikan.' });
          }
          return { merged: false, success: false, message: err instanceof Error ? err.message : 'Gagal memperbarui produk.' };
        }
      }
      const addResult = await addFn();
      if (!isMountedRef.current) return { merged: false, success: false };
      return { merged: false, ...addResult };
    },
    [state.lines, state.paketId, updateState]
  );

  const handleAddFound = useCallback(async (qty: number) => {
    const foundProduct = state.foundProduct;
    const paketId = state.paketId;
    if (!paketId || !foundProduct) return;
    updateState({ produkState: 'adding' });

    const { success, message } = await mergeOrAddProduk(
      foundProduct.nama_produk,
      qty,
      async () => {
        const result = await tambahProduk(paketId, {
          master_produk_id: foundProduct.master_produk_id,
          barcode_snapshot: foundProduct.barcode,
          qty,
          is_manual_input: false,
        });
        return result;
      }
    );

    if (!isMountedRef.current) return;
    if (!success) {
      updateState({ addingError: message ?? 'Gagal menambahkan.', produkState: 'found' });
      return;
    }
    updateState({ foundProduct: null, produkState: 'ready' });
  }, [state.paketId, state.foundProduct, mergeOrAddProduk, updateState]);

  const handleAddManual = useCallback(async (data: { nama_produk: string; brand_manual: string; harga_satuan: number; qty: number; is_manual_input: true }) => {
    const paketId = state.paketId;
    if (!paketId) return;
    updateState({ produkState: 'adding' });

    const { success, message } = await mergeOrAddProduk(
      data.nama_produk,
      data.qty,
      async () => {
        const result = await tambahProduk(paketId, data);
        return result;
      }
    );

    if (!isMountedRef.current) return;
    if (!success) {
      updateState({ addingError: message ?? 'Gagal menambahkan.', produkState: 'not_found' });
      return;
    }
    updateState({ showManual: false, lastBarcode: '', produkState: 'ready' });
  }, [state.paketId, mergeOrAddProduk, updateState]);

  const handleEditLine = useCallback(async (dataProdukId: number, qty: number) => {
    if (!state.paketId) return;
    try {
      await editProduk(state.paketId, dataProdukId, { qty });
      const data = await getRingkasan(state.paketId);
      updateState({ lines: data.lines ?? [], addingError: '' });
    } catch (err) {
      updateState({ addingError: err instanceof Error ? err.message : 'Gagal mengubah jumlah.' });
    }
  }, [state.paketId, updateState]);

  const handleDeleteLine = useCallback(async (dataProdukId: number) => {
    if (!state.paketId) return;
    try {
      const result = await hapusProduk(state.paketId, dataProdukId);
      if (!result.success) {
        updateState({ addingError: result.message });
        return;
      }
      const data = await getRingkasan(state.paketId);
      updateState({ lines: data.lines ?? [], addingError: '' });
    } catch (err) {
      updateState({ addingError: err instanceof Error ? err.message : 'Gagal menghapus produk.' });
    }
  }, [state.paketId, updateState]);

  const handleShowSummary = useCallback(() => {
    updateState({ phase: 'finalizing' });
  }, [updateState]);

  const handleFinalize = useCallback(async () => {
    if (!state.paketId) return;
    updateState({ finalizeState: 'finalizing' });
    try {
      await selesaiProduk(state.paketId);
      updateState({ finalizeState: 'success', locked: true });
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      if (isConflictError(err)) {
        updateState({ finalizeState: 'already_finalized' });
      } else {
        updateState({ finalizeState: 'ready', errorMessage: err instanceof Error ? err.message : 'Gagal menyelesaikan.' });
      }
    }
  }, [state.paketId, updateState]);

  const handleBackToProduk = useCallback(() => {
    updateState({ phase: 'scanning_produk', finalizeState: 'ready' });
  }, [updateState]);

  const handleCancel = useCallback(() => {
    navigate('/worker/recent');
  }, [navigate]);

  // ── Render helpers ────────────────────────────────────────────────────────

  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n);

  const totalKerugian = state.lines.reduce((sum, l) => sum + l.kerugian_per_baris, 0);

  // Phase: scanning_resi
  if (state.phase === 'scanning_resi') {
    return (
      <div className="return-flow-screen">
        <header className="screen-header">
          <h1 className="screen-title">Scan Resi</h1>
          <p className="screen-subtitle">Ambil foto resi pengiriman untuk diproses</p>
        </header>

        {state.resiScanState === 'idle' && (
          <div className="scan-idle">
            <div className="scan-idle-icon">
              <Package size={48} strokeWidth={1.5} style={{ color: 'var(--color-teal)' }} />
            </div>
            <p className="scan-idle-text">Tekan tombol di bawah untuk mengaktifkan kamera</p>
            <CameraCapture onCapture={handleResiCapture} buttonLabel="Ambil Foto Resi" />
          </div>
        )}

        {state.resiScanState === 'resizing' && (
          <div className="scan-processing">
            <div className="loading-spinner" />
            <p>Mengoptimasi foto...</p>
            <p className="scan-processing-hint">Memperkecil ukuran gambar untuk mengirim ke server</p>
          </div>
        )}

        {state.resiScanState === 'uploading' && (
          <div className="scan-processing">
            <div className="loading-spinner" />
            <p>Mengupload dan memproses resi...</p>
          </div>
        )}

        {state.resiScanState === 'success' && (
          <div className="scan-success">
            <div style={{ color: 'var(--color-success)' }}><Check size={64} strokeWidth={1.5} /></div>
            <p>Resi berhasil diproses.</p>
            <p className="scan-success-hint">Melanjutkan ke review...</p>
          </div>
        )}

        {(state.resiScanState === 'not_configured' || state.resiScanState === 'error') && (
          <div className="scan-error">
            <h2 className="scan-error-title">
              {state.resiScanState === 'not_configured' ? 'Ekstraksi Otomatis Belum Tersedia' : 'Gagal Memproses Resi'}
            </h2>
            <p className="scan-error-message">{state.errorMessage}</p>
            <button type="button" className="btn btn-secondary" onClick={() => updateState({ resiScanState: 'idle' })}>
              Coba Lagi
            </button>
          </div>
        )}
      </div>
    );
  }

  // Phase: reviewing_resi
  if (state.phase === 'reviewing_resi') {
    if (state.reviewState === 'loading') {
      return (
        <div className="return-flow-screen">
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Memuat data resi...</p>
          </div>
        </div>
      );
    }

    if (state.reviewState === 'error') {
      return (
        <div className="return-flow-screen">
          <div className="error-state">
            <p>{state.errorMessage}</p>
            <button type="button" className="btn btn-secondary" onClick={handleCancel}>Kembali</button>
          </div>
        </div>
      );
    }

    const kotaPelangganNeedsInput = kotaPelanggan === null;

    return (
      <div className="return-flow-screen">
        <header className="screen-header">
          <h1 className="screen-title">Review Resi</h1>
          {kodeToko && (
            <div className="kode-toko-badge">
              Kode Toko: <strong>{kodeToko}</strong>
            </div>
          )}
        </header>

        {kotaPelangganNeedsInput && (
          <div className="review-notice review-notice-warning">
            Tidak dapat menentukan kota pelanggan secara otomatis. Isi field Kota Pelanggan di bawah ini.
          </div>
        )}

        {hasLowConfidence && (
          <div className="review-notice review-notice-warning">
            Beberapa field perlu review. Perhatikan field yang ditandai.
          </div>
        )}

        {state.errorMessage && (
          <div className="review-notice review-notice-error">{state.errorMessage}</div>
        )}

        <div className="review-form">
          <div className="review-row">
            <DropdownField label="Jenis Shipping" value={jenisShipping} onChange={setJenisShipping} options={jenisShippingOptions} confidence={getConfidence('jenis_shipping')} required />
            <FieldInput label="Kode Transit" value={kodeTransit} onChange={setKodeTransit} confidence={getConfidence('kode_transit')} placeholder="Contoh: 500-GSK02-03A" />
          </div>

          <FieldInput label="Nomor Resi" value={nomorResi} onChange={setNomorResi} confidence={getConfidence('nomor_resi')} required />

          <FieldInput
            label="Kota Pelanggan"
            value={kotaPelanggan ?? ''}
            onChange={(v) => setKotaPelanggan(v || null)}
            confidence={getConfidence('kota_pelanggan')}
            placeholder="Contoh: Jakarta Selatan"
            helpText={kotaPelangganNeedsInput ? 'Tidak dapat otomatis — isi manual' : 'Kota pelanggan sudah otomatis ditentukan'}
            required
          />

          <div className="review-row review-row-3">
            <DropdownField label="Brand" value={brand} onChange={setBrand} options={brandOptions} confidence={getConfidence('brand')} />
            <DropdownField label="Platform" value={platform} onChange={setPlatform} options={platformOptions} confidence={getConfidence('platform')} />
            <DropdownField label="Ekspedisi" value={ekspedisi} onChange={setEkspedisi} options={ekspedisiOptions} confidence={getConfidence('ekspedisi')} required />
          </div>
        </div>

        <div className="review-actions">
          <button type="button" className="btn btn-secondary" onClick={handleCancel} disabled={state.reviewState === 'saving'}>Batal</button>
          <button type="button" className="btn btn-primary" onClick={handleReviewSave} disabled={state.reviewState === 'saving'}>
            {state.reviewState === 'saving' ? 'Menyimpan...' : 'Lanjut ke Scan Produk'}
          </button>
        </div>
      </div>
    );
  }

  // Phase: scanning_produk
  if (state.phase === 'scanning_produk') {
    if (state.produkState === 'loading') {
      return (
        <div className="return-flow-screen">
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Memuat data produk...</p>
          </div>
        </div>
      );
    }

    if (state.produkState === 'error') {
      return (
        <div className="return-flow-screen">
          <div className="scan-error">
            <h2 className="scan-error-title">Terjadi Kesalahan</h2>
            <p className="scan-error-message">{state.errorMessage}</p>
            <button type="button" className="btn btn-secondary" onClick={handleCancel}>Kembali</button>
          </div>
        </div>
      );
    }

    const isProcessing = state.produkState === 'lookup' || state.produkState === 'adding';

    return (
      <div className="return-flow-screen return-flow-split">
        {/* Top: Camera area */}
        <div className="return-flow-top">
          <header className="screen-header">
            <h1 className="screen-title">Scan Produk</h1>
            <p className="screen-subtitle">
              Paket: {state.paketId?.slice(0, 8)}...
              {state.locked && <span className="locked-badge"><Lock size={12} /> Terkunci</span>}
            </p>
          </header>

          {!state.locked && <CameraBarcodeScan onScan={handleBarcode} />}

          {!state.locked && <BarcodeInput onBarcode={handleBarcode} disabled={isProcessing} />}

          {state.produkState === 'lookup' && (
            <div className="produk-lookup-loading">
              <div className="loading-spinner-sm" />
              <span>Mencari barcode...</span>
            </div>
          )}

          {state.addingError && (
            <div className="produk-error-banner">
              <span><AlertCircle size={14} />{state.addingError}</span>
              <button type="button" className="produk-error-dismiss" onClick={() => updateState({ addingError: null })}>x</button>
            </div>
          )}
        </div>

        {/* Bottom: Product list */}
        <div className="return-flow-bottom">
          <div className="line-list">
            <div className="line-list-header">
              <h3 className="line-list-title">Produk ({state.lines.length})</h3>
              {state.lines.length > 0 && !state.locked && (
                <button type="button" className="btn btn-primary btn-sm" onClick={handleShowSummary}>
                  <ListChecks size={14} /> Selesai
                </button>
              )}
            </div>

            {state.lines.length === 0 ? (
              <div className="line-list-empty">
                <Package size={40} strokeWidth={1.5} style={{ color: 'var(--color-ink-faint)' }} />
                <p className="line-list-empty-text">Belum ada produk yang discan.</p>
                <p className="line-list-empty-hint">Scan barcode untuk menambah produk.</p>
              </div>
            ) : (
              <div className="line-list-items">
                {state.lines.map((line) => (
                  <ProductLineCard key={line.id} line={line} locked={state.locked} onEdit={handleEditLine} onDelete={handleDeleteLine} />
                ))}
              </div>
            )}

            {state.lines.length > 0 && (
              <div className="line-list-total">
                <span className="line-list-total-label">Total Kerugian</span>
                <span className="line-list-total-value">{formatRupiah(totalKerugian)}</span>
              </div>
            )}
          </div>

          {state.locked && (
            <div className="line-list-locked-notice">
              <Lock size={14} /> Tahap 2 sudah diselesaikan.
            </div>
          )}
        </div>

        {/* Modals */}
        {state.produkState === 'found' && state.foundProduct && (
          <QtyConfirmModal
            product={state.foundProduct}
            onConfirm={handleAddFound}
            onCancel={() => updateState({ foundProduct: null, produkState: 'ready' })}
          />
        )}

        {state.produkState === 'not_found' && state.showManual && (
          <ManualProdukEntry
            barcode={state.lastBarcode}
            submitting={(state.produkState as ProdukState) === 'adding'}
            onSubmit={handleAddManual}
            onCancel={() => updateState({ showManual: false, lastBarcode: '', produkState: 'ready' })}
          />
        )}
      </div>
    );
  }

  // Phase: finalizing
  if (state.phase === 'finalizing') {
    if (state.finalizeState === 'already_finalized') {
      return (
        <div className="return-flow-screen">
          <div className="scan-error">
            <div style={{ color: 'var(--color-ink-muted)' }}><Lock size={48} strokeWidth={1.5} /></div>
            <h2 className="scan-error-title">Tahap 2 Sudah Diselesaikan</h2>
            <p className="scan-error-message">{state.errorMessage || 'Data tidak dapat diubah lagi.'}</p>
            <div className="produk-ringkasan-total">
              <span>Total Kerugian:</span>
              <strong>{formatRupiah(totalKerugian)}</strong>
            </div>
            <button type="button" className="btn btn-primary btn-large" onClick={handleCancel}>Scan Resi Baru</button>
          </div>
        </div>
      );
    }

    if (state.finalizeState === 'success') {
      return (
        <div className="return-flow-screen">
          <div className="complete-success">
            <div style={{ color: 'var(--color-success)' }}><Check size={64} strokeWidth={2} /></div>
            <h2>Tahap 2 Berhasil Diselesaikan</h2>
            <p>Paket retur telah tercatat. Total kerugian: <strong>{formatRupiah(totalKerugian)}</strong></p>
            <button type="button" className="btn btn-primary btn-large" onClick={handleCancel}>Scan Resi Baru</button>
          </div>
        </div>
      );
    }

    return (
      <div className="return-flow-screen">
        <header className="screen-header">
          <h1 className="screen-title">Ringkasan Produk</h1>
          <p className="screen-subtitle">
            {state.lines.length} produk · {formatRupiah(totalKerugian)} total kerugian
          </p>
        </header>

        <div className="produk-ringkasan-lines">
          {state.lines.map((line: ProdukLine) => (
            <div key={line.id} className="produk-ringkasan-line">
              <div className="produk-ringkasan-line-info">
                <div className="produk-ringkasan-line-name">
                  {line.nama_produk_snapshot}
                  {line.is_manual_input && <span className="product-line-badge-manual">Manual</span>}
                </div>
                {line.brand_snapshot && <div className="produk-ringkasan-line-brand">{line.brand_snapshot}</div>}
              </div>
              <div className="produk-ringkasan-line-price">
                <div className="produk-ringkasan-line-qty">Qty: {line.qty}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="produk-ringkasan-total">
          <span className="produk-ringkasan-total-label">Total Kerugian</span>
          <span className="produk-ringkasan-total-value">{formatRupiah(totalKerugian)}</span>
        </div>

        {state.errorMessage && (
          <div className="produk-error-banner">
            <span><AlertCircle size={14} />{state.errorMessage}</span>
            <button type="button" className="produk-error-dismiss" onClick={() => updateState({ errorMessage: '' })}>x</button>
          </div>
        )}

        <div className="produk-ringkasan-actions">
          <button type="button" className="btn btn-secondary" onClick={handleBackToProduk}>
            <ChevronLeft size={16} /> Kembali
          </button>
          <button type="button" className="btn btn-primary btn-large" onClick={handleFinalize} disabled={state.finalizeState === 'finalizing'}>
            <Check size={16} /> {state.finalizeState === 'finalizing' ? 'Menyelesaikan...' : 'Selesaikan Tahap 2'}
          </button>
        </div>
      </div>
    );
  }

  return null;
}

