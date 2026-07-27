/**
 * ResiScan Screen — Tahap 1 (New Design)
 *
 * Layout baru dengan:
 * - Header dengan back button & avatar
 * - Step indicator (Resi → Produk)
 * - Camera viewport di atas dengan scanner overlay
 * - Hasil OCR muncul di bawah dalam card layout
 * - Bottom navigation tab
 *
 * Semua logic (camera, OCR, correction) tetap dipertahankan.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, FileText, Check, Camera, Edit, ArrowRight, Zap, ZoomIn } from 'lucide-react';
import {
  scanResi,
  getPaketDetail,
  correctResi,
  completeTahap1,
  getJenisShippingOptions,
  getEkspedisiOptions,
  getPlatformOptions,
  getBrandOptions,
} from '../../services/resiApi';
import { resizeImage, formatFileSize, dataUrlToFile } from '../../services/imageResize';
import { FieldInput, DropdownField, WorkerStepHeader } from '../../components/shared';
import type { ScanResponse, PaketDetailResponse, CorrectionPayload, EnumOption } from '../../types';

type ScanState =
  | 'idle'
  | 'camera-active'
  | 'resizing'
  | 'uploading'
  | 'reviewing'
  | 'submitting'
  | 'success'
  | 'not-configured'
  | 'error';

/**
 * Safely parse kode_transit from the API.
 *
 * Guards against a FieldResult JSON string stored in the DB
 * (e.g. '{"value":null,"confidence":0}') by parsing and extracting .value.
 * Falls back to empty string for null, invalid JSON, or null .value.
 */
function safeParseKodeTransit(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw === 'string' && raw.trim() !== '') {
    if (raw.trimStart().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && 'value' in parsed) {
          return typeof parsed.value === 'string' ? parsed.value : '';
        }
      } catch {
        // Not valid JSON — treat as raw string (fall through)
      }
    }
    // Normal clean string
    return raw;
  }
  return '';
}

export function ResiScan() {
  const navigate = useNavigate();

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [paketId, setPaketId] = useState<string | null>(null);
  const [resizedInfo, setResizedInfo] = useState<{ size: number; width: number; height: number } | null>(null);
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);

  // ── Field koreksi ─────────────────────────────────────────────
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
  const [namaPelanggan, setNamaPelanggan] = useState<string | null>(null);
  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({});
  const [kodeToko, setKodeToko] = useState<string | null>(null);
  const [ocrTextRaw, setOcrTextRaw] = useState<string | null>(null);
  const [legacyNamaPelanggan, setLegacyNamaPelanggan] = useState('');
  const [legacyAlamatKota, setLegacyAlamatKota] = useState('');

  const [jenisShippingOptions, setJenisShippingOptions] = useState<EnumOption[]>([]);
  const [ekspedisiOptions, setEkspedisiOptions] = useState<EnumOption[]>([]);
  const [platformOptions, setPlatformOptions] = useState<EnumOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<EnumOption[]>([]);

  const [showOcrText, setShowOcrText] = useState(false);
  const [showSenderRecipient, setShowSenderRecipient] = useState(false);

  // ── Camera refs ──────────────────────────────────────────────
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);

  const startCamera = useCallback(async () => {
    setScanState('camera-active');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (isMountedRef.current) {
        setScanState('idle');
        setErrorMessage('Kamera tidak tersedia di browser ini.');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      if (isMountedRef.current) {
        setScanState('idle');
        setErrorMessage('Tidak dapat mengakses kamera. Pastikan izin kamera diberikan.');
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    startCamera();
    return () => {
      isMountedRef.current = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
    };
  }, [startCamera]);

  // ── Muat data hasil OCR ──────────────────────────────────────
  const loadReviewData = useCallback(async (id: string) => {
    try {
      const [paket, shippingOpts, ekspedisiOpts, platformOpts, brandOpts] = await Promise.all([
        getPaketDetail(id),
        getJenisShippingOptions(),
        getEkspedisiOptions(),
        getPlatformOptions(),
        getBrandOptions(),
      ]);

      if (!paket.success) {
        throw new Error((paket as { success: boolean; message?: string }).message ?? 'Gagal memuat data paket.');
      }

      const data = paket as PaketDetailResponse;

      setJenisShipping(data.data?.jenis_shipping?.value ?? '');
      setKodeTransit(safeParseKodeTransit(data.data?.kode_transit));
      setNomorResi(data.data?.nomor_resi ?? '');
      setBrand(data.data?.brand?.value ?? '');
      setPlatform(data.data?.platform?.value ?? '');
      setEkspedisi(data.data?.ekspedisi?.value ?? '');
      setNamaPengirim(data.data?.nama_pengirim ?? '');
      setKotaPengirim(data.data?.kota_pengirim ?? '');
      setNamaPenerima(data.data?.nama_penerima ?? '');
      setKotaPenerima(data.data?.kota_penerima ?? '');
      setKotaPelanggan(data.data?.kota_pelanggan ?? null);
      setNamaPelanggan(data.data?.nama_pelanggan_resolved ?? null);
      setLegacyNamaPelanggan(data.data?.nama_pelanggan ?? '');
      setLegacyAlamatKota(data.data?.alamat_kota ?? '');
      setConfidenceScores({ ...data.confidence_scores });
      setKodeToko(data.kode_toko);
      setOcrTextRaw(data.data?.ocr_text_raw ?? null);

      setJenisShippingOptions(shippingOpts);
      setEkspedisiOptions(ekspedisiOpts);
      setPlatformOptions(platformOpts);
      setBrandOptions(brandOpts);

      const hasSenderRecipient =
        data.data?.nama_pengirim || data.data?.kota_pengirim ||
        data.data?.nama_penerima || data.data?.kota_penerima;
      if (!hasSenderRecipient) setShowSenderRecipient(true);

      setScanState('reviewing');
    } catch (err: any) {
      setScanState('error');
      const msg = err.response?.data?.message ?? err.response?.data?.errors
        ? (Array.isArray(err.response?.data?.errors)
          ? err.response?.data?.errors.join(', ')
          : err.response?.data?.errors)
        : (err.message ?? 'Gagal memuat data hasil scan.');
      setErrorMessage(msg);
    }
  }, []);

  // ── Capture & Upload ─────────────────────────────────────────
  const handleCapture = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    // Fix 1: Guard against zero-dimension canvas (race condition: video dimensions
    // may not be available yet if capture fires before first frame is decoded).
    // Wait for the video's 'resize' event, which fires when dimensions become known.
    if (!video.videoWidth || !video.videoHeight) {
      try {
        await new Promise<void>((resolve) => {
          const onResize = () => {
            video.removeEventListener('resize', onResize);
            resolve();
          };
          video.addEventListener('resize', onResize);
          // Timeout fallback — if dimensions never arrive, abort capture
          setTimeout(resolve, 2000);
        });
      } catch {
        // Fallback timeout resolved — proceed to check dimensions below
      }
    }

    // If dimensions are still zero after waiting, show error instead of capturing
    if (!video.videoWidth || !video.videoHeight) {
      setScanState('error');
      setErrorMessage('Kamera belum siap. Coba lagi dalam beberapa detik.');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    setCapturedImageUrl(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();

    canvas.toBlob(
      (blob) => {
        // Fix 2: Detect null or suspiciously-small blob and surface diagnostics.
        // A real photo is always at least several KB; anything < 500 B is invalid.
        if (!blob || blob.size < 500) {
          console.error(
            '[handleCapture] Invalid blob —',
            'blob is',
            blob === null ? 'null' : `size=${blob.size} B`,
            '| canvas size:',
            canvas.width,
            'x',
            canvas.height,
            '| video size:',
            video.videoWidth,
            'x',
            video.videoHeight
          );
          setScanState('error');
          setErrorMessage('Gagal mengambil foto. Coba lagi.');
          return;
        }
        const file = new File([blob], `resi_${Date.now()}.jpg`, { type: 'image/jpeg' });
        processFile(file);
      },
      'image/jpeg',
      0.92
    );
  }, [stopCamera]);

  const processFile = useCallback(async (file: File) => {
    setScanState('resizing');
    setErrorMessage('');

    try {
      const resized = await resizeImage(file, { maxDimension: 1600, quality: 82, mimeType: 'image/jpeg' });
      setResizedInfo({ size: resized.size, width: resized.width, height: resized.height });
      setScanState('uploading');

      // Fix 4: Send the resized blob to the backend, not the original file.
      // resized.dataUrl is the canvas output from resizeImage() — use it to build
      // a proper File object for upload (reduces size by ~2–4× vs original).
      const resizedFile = dataUrlToFile(resized.dataUrl, `resi_${Date.now()}.jpg`);
      const response = await scanResi(resizedFile);

      if (!response.success) {
        const errResp = response as { success: false; errors?: string[] };
        throw new Error(
          Array.isArray(errResp.errors) ? errResp.errors.join(', ') : 'Upload gagal.'
        );
      }

      const successResp = response as Extract<ScanResponse, { success: true }>;
      setPaketId(successResp.paket_retur_id);
      await loadReviewData(successResp.paket_retur_id);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { errors?: string[]; message?: string } } };
      const status = axiosErr.response?.status;
      const data = axiosErr.response?.data;
      const msg = data?.errors
        ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
        : (data?.message ?? 'Terjadi kesalahan saat upload.');

      if (status === 503) {
        setScanState('not-configured');
        setErrorMessage(msg);
      } else {
        setScanState('error');
        setErrorMessage(msg);
      }
    }
  }, [loadReviewData]);

  const handleRetake = useCallback(() => {
    setScanState('idle');
    setErrorMessage('');
    setResizedInfo(null);
    setCapturedImageUrl(null);
    setPaketId(null);
    startCamera();
  }, [startCamera]);

  const handleManualEntry = useCallback(() => {
    navigate('/worker/manual');
  }, [navigate]);

  const handleBack = useCallback(() => {
    stopCamera();
    requestAnimationFrame(() => {
      navigate('/worker/date');
    });
  }, [navigate, stopCamera]);

  const getConfidence = useCallback((field: string): number => {
    if (field === 'kota_pelanggan') return kotaPelanggan !== null ? 1.0 : 0.0;
    return confidenceScores[field] ?? 0.0;
  }, [confidenceScores, kotaPelanggan]);

  const kotaPelangganNeedsInput = kotaPelanggan === null;

  // ── Submit akhir ──────────────────────────────────────────────
  const handleSubmitFinal = useCallback(async () => {
    if (!paketId) return;

    setScanState('submitting');
    setErrorMessage('');

    const changes: CorrectionPayload = {};
    if (jenisShipping) changes.jenis_shipping = jenisShipping;
    if (kodeTransit) changes.kode_transit = kodeTransit;
    if (nomorResi) changes.nomor_resi = nomorResi;
    if (brand) changes.brand = brand;
    if (platform) changes.platform = platform;
    if (ekspedisi) changes.ekspedisi = ekspedisi;
    if (namaPengirim) changes.nama_pengirim = namaPengirim;
    if (kotaPengirim) changes.kota_pengirim = kotaPengirim;
    if (namaPenerima) changes.nama_penerima = namaPenerima;
    if (kotaPenerima) changes.kota_penerima = kotaPenerima;
    if (kotaPelanggan !== null) changes.kota_pelanggan = kotaPelanggan;
    if (namaPelanggan !== null) changes.nama_pelanggan = namaPelanggan;

    try {
      const correctionResp = await correctResi(paketId, changes);
      if (!correctionResp.success) {
        const errResp = correctionResp as { success: false; errors?: string[] };
        throw new Error(
          Array.isArray(errResp.errors)
            ? errResp.errors.join(', ')
            : 'Gagal menyimpan koreksi.'
        );
      }
      const okCorrection = correctionResp as { success: true; kode_toko?: string };
      if (okCorrection.kode_toko !== undefined) setKodeToko(okCorrection.kode_toko);

      const completeResp = await completeTahap1(paketId);
      if (!completeResp.success) {
        const errComplete = completeResp as { success: false; errors?: string[] };
        throw new Error(
          Array.isArray(errComplete.errors)
            ? errComplete.errors.join(', ')
            : 'Gagal menyelesaikan Tahap 1.'
        );
      }

      setScanState('success');
      setTimeout(() => navigate(`/worker/produk/scan/${paketId}`), 1200);
    } catch (err: unknown) {
      setScanState('reviewing');
      const axiosErr = err as { response?: { data?: { errors?: string[]; message?: string } } };
      const data = axiosErr.response?.data;
      const msg = data?.errors
        ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
        : (data?.message ?? 'Gagal menyimpan data.');
      setErrorMessage(msg);
    }
  }, [paketId, jenisShipping, kodeTransit, nomorResi, brand, platform, ekspedisi,
      namaPengirim, kotaPengirim, namaPenerima, kotaPenerima, kotaPelanggan, namaPelanggan,
      navigate]);

  const isReviewing = scanState === 'reviewing';
  const isSubmitting = scanState === 'submitting';
  const isSuccess = scanState === 'success';
  const isError = scanState === 'error';
  const isNotConfigured = scanState === 'not-configured';

  return (
    <div className="resi-scan-page">
      {/* Shared step header */}
      <WorkerStepHeader title="Scan Paket" activeStep={1} completedSteps={[]} onBack={handleBack} />

      <main className="resi-scan-content">
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Camera Section */}
        <section className="resi-scan-camera-section">
          <div className="camera-viewport">
            {/* Scanner Overlay */}
            {(scanState === 'camera-active') && (
              <div className="scanner-overlay">
                <div className="scanner-overlay__frame">
                  <div className="scanner-overlay__corner scanner-overlay__corner--tl" />
                  <div className="scanner-overlay__corner scanner-overlay__corner--tr" />
                  <div className="scanner-overlay__corner scanner-overlay__corner--bl" />
                  <div className="scanner-overlay__corner scanner-overlay__corner--br" />
                </div>
                <div className="scan-line"></div>
              </div>
            )}

            {/* Video/Captured Image */}
            {scanState === 'camera-active' && (
              <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
            )}

            {(scanState === 'idle') && (
              <div className="camera-idle-state">
                <Camera size={48} className="camera-idle-state__icon" />
                <p className="camera-idle-state__text">Tekan tombol di bawah untuk mengaktifkan kamera</p>
              </div>
            )}

            {capturedImageUrl && scanState !== 'idle' && scanState !== 'camera-active' && (
              <img src={capturedImageUrl} alt="Foto resi" className="camera-captured-image" />
            )}

            {/* Camera Controls */}
            {(scanState === 'camera-active') && (
              <div className="camera-controls">
                <div className="camera-controls__top-right">
                  <button type="button" className="camera-control-btn" aria-label="Flash">
                    <Zap size={20} />
                  </button>
                  <button type="button" className="camera-control-btn" aria-label="Zoom">
                    <ZoomIn size={20} />
                  </button>
                </div>
                <button type="button" className="capture-btn" onClick={handleCapture} aria-label="Ambil foto resi">
                  <Camera size={24} />
                  <span>Ambil Foto Resi</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Status Messages */}
        {scanState === 'camera-active' && (
          <div className="scan-status scan-status--hinting">
            <Camera size={18} />
            <span>Arahkan kamera ke label resi</span>
          </div>
        )}

        {scanState === 'resizing' && (
          <div className="scan-status scan-status--processing">
            <div className="spinner-sm"></div>
            <span>Mengoptimasi foto...</span>
          </div>
        )}

        {scanState === 'uploading' && resizedInfo && (
          <div className="scan-status scan-status--processing">
            <div className="spinner-sm"></div>
            <span>Mengupload &amp; OCR · {formatFileSize(resizedInfo.size)} · {resizedInfo.width}×{resizedInfo.height}px</span>
          </div>
        )}

        {/* ── HASIL SCAN ── */}
        {isReviewing && (
          <div className="ocr-results">
            <div className="ocr-results__header">
              <h2 className="ocr-results__title">Data Hasil Scan</h2>
              <div className="ocr-results__status ocr-results__status--valid">
                <Check size={14} />
                <span>Valid Terdeteksi</span>
              </div>
            </div>

            {/* Kode Toko Badge */}
            {kodeToko && (
              <div className="kode-toko-badge">
                <span className="kode-toko-badge__label">Kode Toko:</span>
                <strong>{kodeToko}</strong>
              </div>
            )}

            {/* Warning if kota pelanggan needs input */}
            {kotaPelangganNeedsInput && (
              <div className="ocr-notice ocr-notice--warning">
                Tidak dapat menentukan kota pelanggan secara otomatis. Isi field Kota Pelanggan di bawah ini.
              </div>
            )}

            {errorMessage && (
              <div className="ocr-notice ocr-notice--error">{errorMessage}</div>
            )}

            {/* Card: Info Pengirim */}
            <div className="data-card">
              <div className="data-card__header">
                <svg className="data-card__icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
                <h3 className="data-card__title">Informasi Pengirim</h3>
              </div>
              <div className="data-card__content">
                <div className="data-item">
                  <span className="data-item__label">Nama Pelanggan</span>
                  <span className="data-item__value">{namaPengirim || legacyNamaPelanggan || '-'}</span>
                </div>
                <div className="data-item">
                  <span className="data-item__label">Alamat</span>
                  <span className="data-item__value">{kotaPengirim || legacyAlamatKota || kotaPelanggan || '-'}</span>
                </div>
              </div>
            </div>

            {/* Card: Detail Pengiriman */}
            <div className="data-card">
              <div className="data-card__header">
                <svg className="data-card__icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>
                </svg>
                <h3 className="data-card__title">Detail Pengiriman</h3>
              </div>
              <div className="data-card__content data-card__content--grid">
                <div className="data-item data-item--full">
                  <span className="data-item__label">Nomor Resi</span>
                  <span className="data-item__value data-item__value--mono">{nomorResi || '-'}</span>
                </div>
                <div className="data-item">
                  <span className="data-item__label">Jenis Shipping</span>
                  <span className="data-item__value">{jenisShipping || '-'}</span>
                </div>
                <div className="data-item">
                  <span className="data-item__label">Platform</span>
                  <span className="data-item__value">{platform || '-'}</span>
                </div>
                <div className="data-item">
                  <span className="data-item__label">Ekspedisi</span>
                  <span className="data-item__value">{ekspedisi || '-'}</span>
                </div>
                <div className="data-item">
                  <span className="data-item__label">Kode Transit</span>
                  <span className="data-item__value">{kodeTransit || '-'}</span>
                </div>
              </div>
            </div>

            {/* Card: Brand */}
            {brand && (
              <div className="data-card">
                <div className="data-card__header">
                  <svg className="data-card__icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/>
                  </svg>
                  <h3 className="data-card__title">Brand Mitra</h3>
                </div>
                <div className="data-card__content">
                  <div className="brand-badge">
                    <span className="brand-badge__name">{brand}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Expandable Fields for Correction */}
            <div className="correction-section">
              <button
                type="button"
                className="correction-toggle"
                onClick={() => setShowSenderRecipient(!showSenderRecipient)}
              >
                <span className="correction-toggle__text">
                  <ChevronDown size={16} />
                  Koreksi Data (Jika Perlu)
                </span>
                {showSenderRecipient ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showSenderRecipient && (
                <div className="correction-form">
                  <FieldInput
                    label="Kota Pelanggan"
                    value={kotaPelanggan ?? ''}
                    onChange={(v) => setKotaPelanggan(v || null)}
                    confidence={getConfidence('kota_pelanggan')}
                    placeholder="Contoh: Jakarta Selatan"
                    helpText={kotaPelangganNeedsInput ? 'Tidak dapat otomatis — isi manual' : 'Kota pelanggan sudah otomatis ditentukan'}
                    required
                  />

                  <FieldInput
                    label="Nama Pelanggan"
                    value={namaPelanggan ?? ''}
                    onChange={(v) => setNamaPelanggan(v || null)}
                    confidence={namaPelanggan !== null ? 1.0 : 0.0}
                    placeholder="Contoh: Ahmad Wijaya"
                    helpText={namaPelanggan === null ? 'Tidak dapat otomatis — isi manual' : 'Nama pelanggan sudah otomatis ditentukan'}
                  />

                  <div className="correction-form__row">
                    <DropdownField
                      label="Jenis Shipping"
                      value={jenisShipping}
                      onChange={setJenisShipping}
                      options={jenisShippingOptions}
                      confidence={getConfidence('jenis_shipping')}
                      required
                    />
                    <DropdownField
                      label="Platform"
                      value={platform}
                      onChange={setPlatform}
                      options={platformOptions}
                      confidence={getConfidence('platform')}
                    />
                  </div>

                  <div className="correction-form__row">
                    <DropdownField
                      label="Brand"
                      value={brand}
                      onChange={setBrand}
                      options={brandOptions}
                      confidence={getConfidence('brand')}
                    />
                    <DropdownField
                      label="Ekspedisi"
                      value={ekspedisi}
                      onChange={setEkspedisi}
                      options={ekspedisiOptions}
                      confidence={getConfidence('ekspedisi')}
                      required
                    />
                  </div>

                  <FieldInput
                    label="Nomor Resi"
                    value={nomorResi}
                    onChange={setNomorResi}
                    confidence={getConfidence('nomor_resi')}
                    required
                  />

                  <FieldInput
                    label="Kode Transit"
                    value={kodeTransit}
                    onChange={setKodeTransit}
                    confidence={getConfidence('kode_transit')}
                    placeholder="Contoh: 500-GSK02-03A"
                  />
                </div>
              )}
            </div>

            {/* OCR Text Raw (Expandable) */}
            {ocrTextRaw && (
              <div className="ocr-text-section">
                <button
                  type="button"
                  className="correction-toggle"
                  onClick={() => setShowOcrText(!showOcrText)}
                >
                  <span className="correction-toggle__text">
                    <FileText size={16} />
                    Teks OCR Mentah
                  </span>
                  {showOcrText ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showOcrText && <pre className="ocr-text-raw">{ocrTextRaw}</pre>}
              </div>
            )}
          </div>
        )}

        {/* Success State */}
        {isSuccess && (
          <div className="scan-success">
            <div className="scan-success__icon">
              <Check size={48} />
            </div>
            <p className="scan-success__title">Paket berhasil disimpan!</p>
            <p className="scan-success__sub">Kembali ke daftar terbaru...</p>
          </div>
        )}

        {/* Not Configured State */}
        {isNotConfigured && (
          <div className="scan-error-state">
            <p className="scan-error-state__title">Ekstraksi Otomatis Belum Tersedia</p>
            <p className="scan-error-state__message">{errorMessage}</p>
            <div className="scan-error-state__actions">
              <button type="button" className="btn btn-primary" onClick={handleManualEntry}>
                <Edit size={20} />
                Input Manual Resi
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setScanState('idle')}>
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {/* Error State */}
        {isError && (
          <div className="scan-error-state">
            <p className="scan-error-state__title">Gagal Memproses Resi</p>
            <p className="scan-error-state__message">{errorMessage}</p>
            <button type="button" className="btn btn-primary" onClick={handleRetake}>
              Ambil Ulang Foto
            </button>
          </div>
        )}

        {/* Idle State - Start Camera Button */}
        {scanState === 'idle' && !capturedImageUrl && (
          <button type="button" className="btn btn-primary btn-large" onClick={startCamera}>
            <Camera size={24} />
            Aktifkan Kamera
          </button>
        )}
      </main>

      {/* Bottom Action Bar - Always visible */}
      <div className="action-bar">
        {/* Submit Button - Only show when reviewing */}
        {(isReviewing || isSubmitting) && (
          <button type="button" className="btn btn-primary btn-full" onClick={handleSubmitFinal} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <div className="spinner-sm"></div>
                Menyimpan...
              </>
            ) : (
              <>
                Simpan & Lanjut ke Scan Produk
                <ArrowRight size={20} />
              </>
            )}
          </button>
        )}

        {/* Input Manual Button - Show when not reviewing */}
        {!isReviewing && !isSubmitting && (
          <button type="button" className="btn btn-secondary btn-full" onClick={handleManualEntry}>
            <Edit size={20} />
            Input Manual
          </button>
        )}
      </div>
    </div>
  );
}
