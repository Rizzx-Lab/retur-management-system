/**
 * ResiScan Screen — Tahap 1, Alur Menyatu (Scan → Review → Foto Isi Paket → Submit)
 *
 * PERUBAHAN BESAR: sebelumnya 3 langkah ini ada di 3 halaman terpisah
 * (ResiScan.tsx -> ResiReview.tsx -> FotoIsiPaket.tsx), pindah halaman
 * tiap selesai 1 langkah. Sesuai alur kerja asli worker (kertas resi),
 * sekarang digabung jadi 1 halaman:
 *
 *   1. Kamera aktif -> worker foto resi
 *   2. Foto otomatis diupload + di-OCR -> hasilnya (Nomor Resi, Brand,
 *      Platform, Kota, dst) MUNCUL DI BAWAH area kamera, bisa dikoreksi
 *      di tempat (bukan pindah halaman)
 *   3. Di bawah hasil OCR, ada kolom foto isi paket
 *   4. Tombol "Simpan & Lanjut" di paling bawah: kirim koreksi field +
 *      foto isi paket sekaligus, baru navigasi balik ke /worker/recent
 *
 * Semua logic dari ResiReview.tsx (field koreksi, dropdown enum,
 * confidence badge, kota_pelanggan resolution) dan FotoIsiPaket.tsx
 * (ambil foto isi paket, skip opsional) dipindah ke sini, tidak dihapus.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, FileText, Check } from 'lucide-react';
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
import { resizeImage, formatFileSize } from '../../services/imageResize';
import { FieldInput, DropdownField } from '../../components/shared';
import type { ScanResponse, PaketDetailResponse, CorrectionPayload, EnumOption } from '../../types';

type ScanState =
  | 'idle'
  | 'camera-active'
  | 'resizing'
  | 'uploading'
  | 'reviewing'   // hasil OCR sudah tampil, worker bisa koreksi + foto isi paket
  | 'submitting'  // kirim koreksi + foto isi paket
  | 'success'
  | 'not-configured'
  | 'error';

export function ResiScan() {
  const navigate = useNavigate();

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [paketId, setPaketId] = useState<string | null>(null);
  const [resizedInfo, setResizedInfo] = useState<{ size: number; width: number; height: number } | null>(null);
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);

  // ── Field koreksi (dipindah dari ResiReview.tsx) ────────────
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

  // ── Foto isi paket (dipindah dari FotoIsiPaket.tsx) ─────────
  const [fotoIsiPaketFile, setFotoIsiPaketFile] = useState<File | null>(null);
  const [fotoIsiPaketPreviewUrl, setFotoIsiPaketPreviewUrl] = useState<string | null>(null);
  const fotoIsiPaketInputRef = useRef<HTMLInputElement>(null);

  // ── Camera refs ──────────────────────────────────────────────
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // FIX: penanda apakah komponen masih terpasang. getUserMedia() itu
  // asynchronous -- kalau user pindah halaman SEBELUM proses ini selesai,
  // stream kamera baru akan "siap" SETELAH komponen sudah dibongkar, dan
  // tidak akan pernah dimatikan (bocor, tetap nyala walau halaman sudah
  // pindah). Penanda ini dicek begitu stream siap: kalau komponen sudah
  // tidak terpasang lagi, stream langsung dimatikan saat itu juga, bukan
  // disimpan/dipakai.
  const isMountedRef = useRef(true);

  const startCamera = useCallback(async () => {
    setScanState('camera-active');
    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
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
        // Halaman sudah ditinggalkan sebelum stream ini siap -- matikan
        // langsung, jangan simpan ke ref manapun.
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
    // FIX: cleanup ini SENGAJA tidak bergantung pada fungsi stopCamera dari
    // luar closure -- langsung baca streamRef/videoRef saat unmount terjadi,
    // dan set isMountedRef=false agar stream yang baru selesai SETELAH
    // unmount (race condition di atas) langsung dimatikan sendiri saat siap.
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Muat data hasil OCR + dropdown enum, lalu tampilkan form review ──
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
        throw new Error((paket as any).message ?? 'Gagal memuat data paket.');
      }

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
      setErrorMessage(err.message ?? 'Gagal memuat data hasil scan.');
    }
  }, []);

  // ── Capture & Upload ─────────────────────────────────────────
  const handleCapture = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    setCapturedImageUrl(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `resi_${Date.now()}.jpg`, { type: 'image/jpeg' });
        processFile(file);
      },
      'image/jpeg',
      0.92
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopCamera]);

  const processFile = useCallback(async (file: File) => {
    setScanState('resizing');
    setErrorMessage('');

    try {
      const resized = await resizeImage(file, { maxDimension: 1600, quality: 82, mimeType: 'image/jpeg' });
      setResizedInfo({ size: resized.size, width: resized.width, height: resized.height });
      setScanState('uploading');

      const response = await scanResi(file);

      if (!response.success) {
        throw new Error(
          Array.isArray((response as any).errors) ? (response as any).errors.join(', ') : 'Upload gagal.'
        );
      }

      const successResp = response as Extract<ScanResponse, { success: true }>;
      setPaketId(successResp.paket_retur_id);

      // Alih-alih pindah halaman, muat data hasil OCR dan tampilkan
      // di bawah area kamera untuk direview di tempat.
      await loadReviewData(successResp.paket_retur_id);
    } catch (err: any) {
      if (err.status === 503) {
        setScanState('not-configured');
        setErrorMessage(err.message);
      } else {
        setScanState('error');
        setErrorMessage(err.message ?? 'Terjadi kesalahan saat upload.');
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
    // FIX: beri jeda 1 frame sebelum navigate, supaya browser benar-benar
    // sempat melepas hardware kamera (release track) sebelum React Router
    // membongkar komponen ini. Tanpa ini, di beberapa browser mobile
    // kamera masih "kedip" aktif sesaat meski stopCamera() sudah dipanggil.
    requestAnimationFrame(() => {
      navigate('/worker/date');
    });
  }, [navigate, stopCamera]);

  const getConfidence = useCallback((field: string): number => {
    if (field === 'kota_pelanggan') return kotaPelanggan !== null ? 1.0 : 0.0;
    return confidenceScores[field] ?? 1.0;
  }, [confidenceScores, kotaPelanggan]);

  const kotaPelangganNeedsInput = kotaPelanggan === null;

  // ── Foto isi paket handlers ──────────────────────────────────
  const handlePilihFotoIsiPaket = useCallback(() => {
    fotoIsiPaketInputRef.current?.click();
  }, []);

  const handleFotoIsiPaketChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFotoIsiPaketFile(file);
    setFotoIsiPaketPreviewUrl(URL.createObjectURL(file));
  }, []);

  // ── Submit akhir: kirim koreksi field + foto isi paket sekaligus ──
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
    if (namaPengirim !== undefined) changes.nama_pengirim = namaPengirim;
    if (kotaPengirim !== undefined) changes.kota_pengirim = kotaPengirim;
    if (namaPenerima !== undefined) changes.nama_penerima = namaPenerima;
    if (kotaPenerima !== undefined) changes.kota_penerima = kotaPenerima;
    if (kotaPelanggan !== null) changes.kota_pelanggan = kotaPelanggan;

    try {
      const correctionResp = await correctResi(paketId, changes);
      if (!correctionResp.success) {
        throw new Error(
          Array.isArray((correctionResp as any).errors)
            ? (correctionResp as any).errors.join(', ')
            : 'Gagal menyimpan koreksi.'
        );
      }
      const successResp = correctionResp as any;
      if (successResp.kode_toko !== undefined) setKodeToko(successResp.kode_toko);

      const completeResp = await completeTahap1(paketId, fotoIsiPaketFile ?? undefined);
      if (!completeResp.success) {
        throw new Error(
          Array.isArray((completeResp as any).errors)
            ? (completeResp as any).errors.join(', ')
            : 'Gagal menyelesaikan Tahap 1.'
        );
      }

      setScanState('success');
      setTimeout(() => navigate('/worker/recent'), 1200);
    } catch (err: any) {
      setScanState('reviewing');
      setErrorMessage(err.message ?? 'Gagal menyimpan data.');
    }
  }, [paketId, jenisShipping, kodeTransit, nomorResi, brand, platform, ekspedisi,
      namaPengirim, kotaPengirim, namaPenerima, kotaPenerima, kotaPelanggan,
      fotoIsiPaketFile, navigate]);

  const isProcessing = scanState === 'resizing' || scanState === 'uploading';
  const isReviewing = scanState === 'reviewing';
  const isSubmitting = scanState === 'submitting';
  const isSuccess = scanState === 'success';
  const isError = scanState === 'error';
  const isNotConfigured = scanState === 'not-configured';
  const isIdle = scanState === 'idle' || scanState === 'camera-active';

  return (
    <div className="resi-scan-page">
      <header className="resi-scan-header">
        <div className="resi-scan-header__left">
          <button type="button" className="resi-scan-header__back-btn" onClick={handleBack} aria-label="Kembali">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className="resi-scan-header__title">Scan Paket</h1>
        </div>
        <div className="resi-scan-header__avatar">
          <span className="material-symbols-outlined">person</span>
        </div>
      </header>

      <main className="resi-scan-content">
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* ── Camera Viewport — jadi foto resi hasil scan setelah capture ── */}
        <section className="resi-scan-camera-section">
          {scanState === 'idle' && (
            <div className="resi-scan-camera-idle">
              <div className="resi-scan-camera-idle-icon">
                <span className="material-symbols-outlined">videocam</span>
              </div>
              <p className="resi-scan-camera-idle-text">Tekan tombol di bawah untuk mengaktifkan kamera</p>
            </div>
          )}

          {scanState === 'camera-active' && (
            <>
              <video ref={videoRef} autoPlay playsInline muted className="camera-video"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div className="resi-scan-overlay">
                <div className="resi-scan-overlay__dark-border" />
                <div className="resi-scan-overlay__frame">
                  <div className="resi-scan-overlay__corner resi-scan-overlay__corner--tl" />
                  <div className="resi-scan-overlay__corner resi-scan-overlay__corner--tr" />
                  <div className="resi-scan-overlay__corner resi-scan-overlay__corner--bl" />
                  <div className="resi-scan-overlay__corner resi-scan-overlay__corner--br" />
                  <div className="resi-scan-overlay__scan-line" />
                </div>
              </div>
              <button type="button" className="resi-scan-capture-btn" onClick={handleCapture} aria-label="Ambil foto resi">
                <span className="material-symbols-outlined">photo_camera</span>
                <span>Ambil Foto</span>
              </button>
            </>
          )}

          {/* Setelah foto diambil: tampilkan foto resi yang barusan discan,
              bukan cuma ikon -- foto ini "diam" di sini selama proses OCR
              dan review, sesuai alur asli (kamera "berubah" jadi hasil foto). */}
          {capturedImageUrl && scanState !== 'idle' && scanState !== 'camera-active' && (
            <img src={capturedImageUrl} alt="Foto resi" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          )}
        </section>

        {/* ── Status di bawah kamera selama proses ─────────────── */}
        {scanState === 'camera-active' && (
          <div className="resi-scan-status">
            <span className="material-symbols-outlined">qr_code_scanner</span>
            <span>Arahkan kamera ke label resi</span>
          </div>
        )}

        {scanState === 'resizing' && (
          <div className="resi-scan-status resi-scan-status--processing">
            <span className="material-symbols-outlined spinner-animate">refresh</span>
            <span>Mengoptimasi foto...</span>
          </div>
        )}

        {scanState === 'uploading' && resizedInfo && (
          <div className="resi-scan-status resi-scan-status--processing">
            <span className="material-symbols-outlined spinner-animate">cloud_upload</span>
            <span>Mengupload &amp; OCR · {formatFileSize(resizedInfo.size)} · {resizedInfo.width}×{resizedInfo.height}px</span>
          </div>
        )}

        {/* ── HASIL SCAN: muncul di bawah kamera, bisa dikoreksi ─── */}
        {isReviewing && (
          <>
            {kodeToko && (
              <div className="kode-toko-badge">Kode Toko: <strong>{kodeToko}</strong></div>
            )}

            {kotaPelangganNeedsInput && (
              <div className="review-notice review-notice-warning">
                Tidak dapat menentukan kota pelanggan secara otomatis. Isi field Kota Pelanggan di bawah ini.
              </div>
            )}

            {errorMessage && (
              <div className="review-notice review-notice-error">{errorMessage}</div>
            )}

            <div className="review-form">
              <div className="review-row">
                <DropdownField
                  label="Jenis Shipping" value={jenisShipping} onChange={setJenisShipping}
                  options={jenisShippingOptions} confidence={getConfidence('jenis_shipping')} required
                />
                <FieldInput
                  label="Kode Transit" value={kodeTransit} onChange={setKodeTransit}
                  confidence={getConfidence('kode_transit')} placeholder="Contoh: 500-GSK02-03A"
                />
              </div>

              <FieldInput
                label="Nomor Resi" value={nomorResi} onChange={setNomorResi}
                confidence={getConfidence('nomor_resi')} required
              />

              <FieldInput
                label="Kota Pelanggan" value={kotaPelanggan ?? ''}
                onChange={(v) => setKotaPelanggan(v || null)}
                confidence={getConfidence('kota_pelanggan')} placeholder="Contoh: Jakarta Selatan"
                helpText={kotaPelangganNeedsInput ? 'Tidak dapat otomatis — isi manual' : 'Kota pelanggan sudah otomatis ditentukan dari nama pengirim/penerima'}
                required
              />

              <div className="review-row review-row-3">
                <DropdownField label="Brand" value={brand} onChange={setBrand} options={brandOptions} confidence={getConfidence('brand')} />
                <DropdownField label="Platform" value={platform} onChange={setPlatform} options={platformOptions} confidence={getConfidence('platform')} />
                <DropdownField label="Ekspedisi" value={ekspedisi} onChange={setEkspedisi} options={ekspedisiOptions} confidence={getConfidence('ekspedisi')} required />
              </div>

              <div className="ocr-section">
                <button type="button" className="ocr-toggle" onClick={() => setShowSenderRecipient(!showSenderRecipient)}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ChevronDown size={14} strokeWidth={2} />
                    Detail Label (Pengirim & Penerima)
                  </span>
                  {showSenderRecipient ? <ChevronUp size={14} strokeWidth={2} /> : <ChevronDown size={14} strokeWidth={2} />}
                </button>

                {showSenderRecipient && (
                  <div className="sender-recipient-grid">
                    <div className="sender-recipient-block">
                      <p className="sender-recipient-label">Pengirim (Dari)</p>
                      <FieldInput label="Nama Pengirim" value={namaPengirim} onChange={setNamaPengirim} confidence={getConfidence('nama_pengirim')} placeholder="Nama pengirim" helpText="Nama di sisi kiri label" />
                      <FieldInput label="Kota Pengirim" value={kotaPengirim} onChange={setKotaPengirim} confidence={getConfidence('kota_pengirim')} placeholder="Contoh: Jakarta Selatan" helpText="Kota pengirim" />
                    </div>
                    <div className="sender-recipient-block">
                      <p className="sender-recipient-label">Penerima (Ke)</p>
                      <FieldInput label="Nama Penerima" value={namaPenerima} onChange={setNamaPenerima} confidence={getConfidence('nama_penerima')} placeholder="Nama penerima" helpText="Nama di sisi kanan label" />
                      <FieldInput label="Kota Penerima" value={kotaPenerima} onChange={setKotaPenerima} confidence={getConfidence('kota_penerima')} placeholder="Contoh: Surabaya" helpText="Kota penerima" />
                    </div>
                    {(legacyNamaPelanggan || legacyAlamatKota) ? (
                      <div className="sender-recipient-block legacy-block">
                        <p className="sender-recipient-label">Data Lama (compatibility)</p>
                        <FieldInput label="Nama Pelanggan (lama)" value={legacyNamaPelanggan} onChange={setLegacyNamaPelanggan} confidence={1.0} placeholder="Deprecated field" />
                        <FieldInput label="Alamat Kota (lama)" value={legacyAlamatKota} onChange={setLegacyAlamatKota} confidence={1.0} placeholder="Deprecated field" />
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {ocrTextRaw && (
                <div className="ocr-section">
                  <button type="button" className="ocr-toggle" onClick={() => setShowOcrText(!showOcrText)}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FileText size={14} strokeWidth={2} />
                      Teks OCR Mentah
                    </span>
                    {showOcrText ? <ChevronUp size={14} strokeWidth={2} /> : <ChevronDown size={14} strokeWidth={2} />}
                  </button>
                  {showOcrText && <pre className="ocr-text">{ocrTextRaw}</pre>}
                </div>
              )}
            </div>

            {/* ── FOTO ISI PAKET — di bawah hasil review, sebelum submit ── */}
            <section className="resi-scan-photo-section">
              <p className="resi-scan-photo-section__title">Foto Isi Paket</p>

              <input
                ref={fotoIsiPaketInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleFotoIsiPaketChange}
              />

              {!fotoIsiPaketPreviewUrl ? (
                <button type="button" className="resi-scan-photo-btn" onClick={handlePilihFotoIsiPaket}>
                  <span className="material-symbols-outlined">add_a_photo</span>
                  <span className="resi-scan-photo-btn-text">Ambil Foto Isi Paket (opsional)</span>
                </button>
              ) : (
                <div className="foto-preview-area">
                  <img src={fotoIsiPaketPreviewUrl} alt="Foto isi paket" style={{ maxHeight: 160, borderRadius: 12, objectFit: 'cover' }} />
                  <button type="button" className="btn btn-secondary" onClick={() => { setFotoIsiPaketFile(null); setFotoIsiPaketPreviewUrl(null); }}>
                    Ambil Ulang
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {/* ── Success ─────────────────────────────────────────── */}
        {isSuccess && (
          <div className="resi-scan-success">
            <div className="resi-scan-success-icon">
              <span className="material-symbols-outlined">check_circle</span>
            </div>
            <p className="resi-scan-success-title">Paket berhasil disimpan!</p>
            <p className="resi-scan-success-sub">Kembali ke daftar terbaru...</p>
          </div>
        )}

        {/* ── Not Configured ──────────────────────────────────── */}
        {isNotConfigured && (
          <div className="resi-scan-not-configured">
            <p className="resi-scan-not-configured-title">Ekstraksi Otomatis Belum Tersedia</p>
            <p className="resi-scan-not-configured-message">{errorMessage}</p>
            <div className="resi-scan-not-configured-actions">
              <button type="button" className="resi-scan-save-btn" onClick={handleManualEntry}>
                <span className="material-symbols-outlined">edit_note</span>
                Input Manual Resi
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setScanState('idle')} style={{ width: '100%', height: 44 }}>
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {/* ── Error (di luar mode reviewing) ──────────────────── */}
        {isError && (
          <div className="resi-scan-error">
            <p className="resi-scan-error-title">Gagal Memproses Resi</p>
            <p className="resi-scan-error-message">{errorMessage}</p>
            <button type="button" className="btn btn-primary" onClick={handleRetake} style={{ width: '100%', height: 44 }}>
              Ambil Ulang Foto
            </button>
          </div>
        )}

        {scanState === 'idle' && (
          <button type="button" className="resi-scan-save-btn" onClick={startCamera}>
            <span className="material-symbols-outlined">videocam</span>
            Aktifkan Kamera
          </button>
        )}
      </main>

      {/* ── Bottom Action Bar ────────────────────────────────── */}
      {isIdle && (
        <div className="resi-scan-action-bar">
          <button type="button" className="resi-scan-save-btn" onClick={handleManualEntry}>
            <span className="material-symbols-outlined">edit_note</span>
            Input Manual
          </button>
        </div>
      )}

      {isProcessing && (
        <div className="resi-scan-action-bar">
          <button type="button" className="resi-scan-save-btn" disabled>
            <span className="material-symbols-outlined spinner-animate">refresh</span>
            Memproses...
          </button>
        </div>
      )}

      {(isReviewing || isSubmitting) && (
        <div className="resi-scan-action-bar">
          <button type="button" className="resi-scan-save-btn" onClick={handleSubmitFinal} disabled={isSubmitting}>
            {isSubmitting ? (
              <span className="material-symbols-outlined spinner-animate">refresh</span>
            ) : (
              <Check size={20} strokeWidth={2} />
            )}
            {isSubmitting ? 'Menyimpan...' : 'Simpan & Lanjut'}
          </button>
        </div>
      )}
    </div>
  );
}