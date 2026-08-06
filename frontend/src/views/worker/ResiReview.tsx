/**
 * ResiReview Screen — Tahap 1 Step 2: Review and correct extracted fields.
 *
 * Key flow change:
 * - OCR extracts sender/recipient sides (nama_pengirim, kota_pengirim,
 *   nama_penerima, kota_penerima) independently
 * - Server resolves kota_pelanggan by matching nama_pengirim/nama_penerima
 *   against enum_brand — the customer city is whichever side is NOT our store
 * - kota_pelanggan is shown as the main editable field (highlighted orange if null)
 * - Sender/recipient raw fields are in a collapsible section below for reference
 *
 * Per design-system.md Section 9: no emoji in labels, no exclamation points
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, FileText, Camera } from 'lucide-react';
import {
  FieldInput,
  DropdownField,
} from '../../components/shared';
import {
  getPaketDetail,
  correctResi,
  completeTahap1,
  getJenisShippingOptions,
  getEkspedisiOptions,
  getPlatformOptions,
  getBrandOptions,
} from '../../services/resiApi';
import type {
  PaketDetailResponse,
  EnumOption,
  CorrectionPayload,
} from '../../types';

type ReviewState = 'loading' | 'ready' | 'saving' | 'error';

export function ResiReview() {
  const { paketId } = useParams<{ paketId: string }>();
  const navigate = useNavigate();

  const [reviewState, setReviewState] = useState<ReviewState>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  // Core resi fields
  const [jenisShipping, setJenisShipping] = useState('');
  const [kodeTransit, setKodeTransit] = useState('');
  const [nomorResi, setNomorResi] = useState('');

  // Brand / platform / ekspedisi
  const [brand, setBrand] = useState('');
  const [platform, setPlatform] = useState('');
  const [ekspedisi, setEkspedisi] = useState('');

  // --- NEW: sender/recipient split fields (raw OCR — shown in collapsible section) ---
  const [namaPengirim, setNamaPengirim] = useState('');
  const [kotaPengirim, setKotaPengirim] = useState('');
  const [namaPenerima, setNamaPenerima] = useState('');
  const [kotaPenerima, setKotaPenerima] = useState('');

  // --- NEW: resolved customer city and name — main editable fields ---
  const [kotaPelanggan, setKotaPelanggan] = useState<string | null>(null);
  const [namaPelanggan, setNamaPelanggan] = useState<string | null>(null);

  // Confidence scores
  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({});
  const [kodeToko, setKodeToko] = useState<string | null>(null);
  const [paketStatus, setPaketStatus] = useState<string>('draft');

  // Enum dropdown options
  const [jenisShippingOptions, setJenisShippingOptions] = useState<EnumOption[]>([]);
  const [ekspedisiOptions, setEkspedisiOptions] = useState<EnumOption[]>([]);
  const [platformOptions, setPlatformOptions] = useState<EnumOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<EnumOption[]>([]);

  // Collapsible sections
  const [showOcrText, setShowOcrText] = useState(false);
  const [showSenderRecipient, setShowSenderRecipient] = useState(false);
  const [ocrTextRaw, setOcrTextRaw] = useState<string | null>(null);

  // Legacy compat fields (shown in sender/recipient section for older packages)
  const [legacyNamaPelanggan, setLegacyNamaPelanggan] = useState('');
  const [legacyAlamatKota, setLegacyAlamatKota] = useState('');

  // Guards async state writes against stale renders / component unmount
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // ── Load paket detail + enum dropdowns ─────────────────────────────────────
  // Extracted to a named useCallback so it can be re-called from handleSave
  // (e.g. when a 'draft' paket is reloaded after the worker returns to it).
  const loadData = useCallback(async () => {
    // paketId is string | undefined from useParams — guard narrows it to string
    // for the getPaketDetail call below.
    if (!paketId) return;

    try {
      const [paket, shippingOpts, ekspedisiOpts, platformOpts, brandOpts] =
        await Promise.all([
          getPaketDetail(paketId),
            getJenisShippingOptions(),
            getEkspedisiOptions(),
            getPlatformOptions(),
            getBrandOptions(),
          ]);

        if (!paket.success) {
          throw new Error((paket as { success: boolean; message?: string }).message ?? 'Gagal memuat data paket.');
        }

        if (!isMountedRef.current) return;

        const data = paket as PaketDetailResponse;

        // Core fields
        setJenisShipping(data.data?.jenis_shipping?.value ?? '');
        setKodeTransit(data.data?.kode_transit ?? '');
        setNomorResi(data.data?.nomor_resi ?? '');
        setBrand(data.data?.brand?.value ?? '');
        setPlatform(data.data?.platform?.value ?? '');
        setEkspedisi(data.data?.ekspedisi?.value ?? '');

        // --- NEW: split sender/recipient fields ---
        setNamaPengirim(data.data?.nama_pengirim ?? '');
        setKotaPengirim(data.data?.kota_pengirim ?? '');
        setNamaPenerima(data.data?.nama_penerima ?? '');
        setKotaPenerima(data.data?.kota_penerima ?? '');

        // --- NEW: resolved customer city and name ---
        setKotaPelanggan(data.data?.kota_pelanggan ?? null);
        setNamaPelanggan(data.data?.nama_pelanggan_resolved ?? null);

        // Legacy compat (pre-migration packages)
        setLegacyNamaPelanggan(data.data?.nama_pelanggan ?? '');
        setLegacyAlamatKota(data.data?.alamat_kota ?? '');

        // Confidence & status
        setConfidenceScores({ ...data.confidence_scores });
        setKodeToko(data.kode_toko);
        setPaketStatus(data.status ?? 'draft');
        setOcrTextRaw(data.data?.ocr_text_raw ?? null);

        // Enum dropdowns
        setJenisShippingOptions(shippingOpts);
        setEkspedisiOptions(ekspedisiOpts);
        setPlatformOptions(platformOpts);
        setBrandOptions(brandOpts);

        // Auto-expand the sender/recipient section if neither side was extracted
        const hasSenderRecipient =
          (data.data?.nama_pengirim || data.data?.kota_pengirim ||
           data.data?.nama_penerima || data.data?.kota_penerima);
        if (!hasSenderRecipient) {
          setShowSenderRecipient(true);
        }

        setReviewState('ready');
      } catch (err: any) {
        if (!isMountedRef.current) return;
        setReviewState('error');
        setErrorMessage(err.message ?? 'Gagal memuat data.');
      }
  }, [paketId]); // closes useCallback

  // ── Mount: trigger initial load ────────────────────────────────────────────
  useEffect(() => {
    if (!paketId) return;
    void loadData();
  }, [paketId, loadData]);

  /**
   * Confidence for a field from the stored confidence_scores JSON.
   * kota_pelanggan is NOT in OCR extraction — it is server-resolved.
   * Confidence = 1.0 if resolved (non-null), 0.0 if null (needs manual input).
   */
  const getConfidence = useCallback((field: string): number => {
    if (field === 'kota_pelanggan') {
      // kota_pelanggan confidence: 1.0 = resolved, 0.0 = null (worker must fill)
      return kotaPelanggan !== null ? 1.0 : 0.0;
    }
    return confidenceScores[field] ?? 0.0;
  }, [confidenceScores, kotaPelanggan]);

  /**
   * True if kota_pelanggan needs manual input (null = ambiguous/neither side matched)
   */
  const kotaPelangganNeedsInput = kotaPelanggan === null;

  const handleSave = useCallback(async () => {
    if (!paketId) return;

    setReviewState('saving');

    const changes: CorrectionPayload = {};

    if (jenisShipping) changes.jenis_shipping = jenisShipping;
    if (kodeTransit) changes.kode_transit = kodeTransit;
    if (nomorResi) changes.nomor_resi = nomorResi;
    if (brand) changes.brand = brand;
    if (platform) changes.platform = platform;
    if (ekspedisi) changes.ekspedisi = ekspedisi;

    // --- NEW: sender/recipient fields (editable in collapsible section) ---
    if (namaPengirim) changes.nama_pengirim = namaPengirim;
    if (kotaPengirim) changes.kota_pengirim = kotaPengirim;
    if (namaPenerima) changes.nama_penerima = namaPenerima;
    if (kotaPenerima) changes.kota_penerima = kotaPenerima;

    // --- NEW: kota_pelanggan and nama_pelanggan (main editable fields) ---
    if (kotaPelanggan !== null) changes.kota_pelanggan = kotaPelanggan;
    if (namaPelanggan !== null) changes.nama_pelanggan_resolved = namaPelanggan;

    try {
      const response = await correctResi(paketId, changes);

      if (!response.success) {
        const errResp = response as { success: false; errors?: string[] };
        throw new Error(
          Array.isArray(errResp.errors)
            ? errResp.errors.join(', ')
            : 'Gagal menyimpan koreksi.'
        );
      }

      const ok = response as { success: true; kode_toko?: string };
      if (ok.kode_toko !== undefined) {
        setKodeToko(ok.kode_toko);
      }

      // Status-aware navigation: route to correct next screen
      if (paketStatus === 'tahap2_completed') {
        navigate(`/worker/produk/scan/${paketId}?mode=correction`);
      } else if (paketStatus === 'tahap1_completed') {
        navigate(`/worker/produk/scan/${paketId}`);
      } else if (paketStatus === 'draft') {
        // Draft paket: OCR data already extracted. Confirm Tahap 1 and advance
        // to produk scanning. Worker can still re-scan via the "Ambil Ulang Foto"
        // flow (future: navigate to /worker/scan?resume=${paketId}).
        await completeTahap1(paketId);
        navigate(`/worker/produk/scan/${paketId}`);
      } else {
        // Unknown status — safe fallback to ProdukScan; backend will show
        // the "Tahap 1 belum dimulai" guard if truly draft
        console.warn('[ResiReview] Unknown status at save — routing to ProdukScan');
        navigate(`/worker/produk/scan/${paketId}`);
      }
    } catch (err: unknown) {
      setReviewState('ready');
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan koreksi.');
    }
  }, [paketId, jenisShipping, kodeTransit, nomorResi, brand, platform, ekspedisi,
      namaPengirim, kotaPengirim, namaPenerima, kotaPenerima, kotaPelanggan, navigate, paketStatus, loadData]);

  if (reviewState === 'loading') {
    return (
      <div className="resi-review-screen">
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Memuat data resi...</p>
        </div>
      </div>
    );
  }

  if (reviewState === 'error') {
    return (
      <div className="resi-review-screen">
        <div className="error-state">
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/worker/recent')}
          >
            Kembali ke Scan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="resi-review-screen">
      <header className="screen-header">
        <h1 className="screen-title">Review Resi</h1>
        {kodeToko && (
          <div className="kode-toko-badge">
            Kode Toko: <strong>{kodeToko}</strong>
          </div>
        )}
      </header>

      {/* Warning if kota_pelanggan couldn't be auto-resolved */}
      {kotaPelangganNeedsInput && (
        <div className="review-notice review-notice-warning">
          Tidak dapat menentukan kota pelanggan secara otomatis.
          Isi field Kota Pelanggan di bawah ini.
        </div>
      )}

      {errorMessage && (
        <div className="review-notice review-notice-error">
          {errorMessage}
        </div>
      )}

      <div className="review-form">
        {/* Row: Jenis Shipping + Kode Transit */}
        <div className="review-row">
          <DropdownField
            label="Jenis Shipping"
            value={jenisShipping}
            onChange={setJenisShipping}
            options={jenisShippingOptions}
            confidence={getConfidence('jenis_shipping')}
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

        {/* Nomor Resi */}
        <FieldInput
          label="Nomor Resi"
          value={nomorResi}
          onChange={setNomorResi}
          confidence={getConfidence('nomor_resi')}
          required
        />

        {/* =================================================================
            NEW: Kota Pelanggan — main editable field
            Highlighted orange if null (auto-resolve failed).
            Workers fill this when the sender/recipient names could not be matched.
        ================================================================= */}
        <FieldInput
          label="Kota Pelanggan"
          value={kotaPelanggan ?? ''}
          onChange={(v) => setKotaPelanggan(v || null)}
          confidence={getConfidence('kota_pelanggan')}
          placeholder="Contoh: Jakarta Selatan"
          helpText={
            kotaPelangganNeedsInput
              ? 'Tidak dapat otomatis — isi manual'
              : 'Kota pelanggan sudah otomatis ditentukan dari nama pengirim/penerima'
          }
          required
        />

        {/* =================================================================
            NEW: Nama Pelanggan — resolved customer name
            Similar to Kota Pelanggan, this is auto-resolved from the non-store
            side of the label and can be manually overridden.
        ================================================================= */}
        <FieldInput
          label="Nama Pelanggan"
          value={namaPelanggan ?? ''}
          onChange={(v) => setNamaPelanggan(v || null)}
          confidence={namaPelanggan !== null ? 1.0 : 0.0}
          placeholder="Contoh: Ahmad Wijaya"
          helpText={
            namaPelanggan === null
              ? 'Tidak dapat otomatis — isi manual'
              : 'Nama pelanggan sudah otomatis ditentukan dari nama pengirim/penerima'
          }
        />

        {/* Row: Brand + Platform + Ekspedisi */}
        <div className="review-row review-row-3">
          <DropdownField
            label="Brand"
            value={brand}
            onChange={setBrand}
            options={brandOptions}
            confidence={getConfidence('brand')}
          />
          <DropdownField
            label="Platform"
            value={platform}
            onChange={setPlatform}
            options={platformOptions}
            confidence={getConfidence('platform')}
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

        {/* =================================================================
            NEW: Collapsible Sender/Recipient section
            Shows raw OCR fields for audit/debug reference.
            Workers can also edit these if OCR read them wrong.
        ================================================================= */}
        <div className="ocr-section">
          <button
            type="button"
            className="ocr-toggle"
            onClick={() => setShowSenderRecipient(!showSenderRecipient)}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ChevronDown size={14} strokeWidth={2} />
              Detail Label (Pengirim & Penerima)
            </span>
            {showSenderRecipient ? (
              <ChevronUp size={14} strokeWidth={2} />
            ) : (
              <ChevronDown size={14} strokeWidth={2} />
            )}
          </button>

          {showSenderRecipient && (
            <div className="sender-recipient-grid">
              {/* SENDER side */}
              <div className="sender-recipient-block">
                <p className="sender-recipient-label">Pengirim (Dari)</p>
                <FieldInput
                  label="Nama Pengirim"
                  value={namaPengirim}
                  onChange={setNamaPengirim}
                  confidence={getConfidence('nama_pengirim')}
                  placeholder="Nama pengirim"
                  helpText="Nama di sisi kiri label"
                />
                <FieldInput
                  label="Kota Pengirim"
                  value={kotaPengirim}
                  onChange={setKotaPengirim}
                  confidence={getConfidence('kota_pengirim')}
                  placeholder="Contoh: Jakarta Selatan"
                  helpText="Kota pengirim"
                />
              </div>

              {/* RECIPIENT side */}
              <div className="sender-recipient-block">
                <p className="sender-recipient-label">Penerima (Ke)</p>
                <FieldInput
                  label="Nama Penerima"
                  value={namaPenerima}
                  onChange={setNamaPenerima}
                  confidence={getConfidence('nama_penerima')}
                  placeholder="Nama penerima"
                  helpText="Nama di sisi kanan label"
                />
                <FieldInput
                  label="Kota Penerima"
                  value={kotaPenerima}
                  onChange={setKotaPenerima}
                  confidence={getConfidence('kota_penerima')}
                  placeholder="Contoh: Surabaya"
                  helpText="Kota penerima"
                />
              </div>

              {/* Legacy fields — only shown when old packages have no new fields */}
              {(legacyNamaPelanggan || legacyAlamatKota) ? (
                <div className="sender-recipient-block legacy-block">
                  <p className="sender-recipient-label">Data Lama (compatibility)</p>
                  <FieldInput
                    label="Nama Pelanggan (lama)"
                    value={legacyNamaPelanggan}
                    onChange={setLegacyNamaPelanggan}
                    confidence={1.0}
                    placeholder="Deprecated field"
                  />
                  <FieldInput
                    label="Alamat Kota (lama)"
                    value={legacyAlamatKota}
                    onChange={setLegacyAlamatKota}
                    confidence={1.0}
                    placeholder="Deprecated field"
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Raw OCR text (existing) */}
        {ocrTextRaw && (
          <div className="ocr-section">
            <button
              type="button"
              className="ocr-toggle"
              onClick={() => setShowOcrText(!showOcrText)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={14} strokeWidth={2} />
                Teks OCR Mentah
              </span>
              {showOcrText ? (
                <ChevronUp size={14} strokeWidth={2} />
              ) : (
                <ChevronDown size={14} strokeWidth={2} />
              )}
            </button>
            {showOcrText && (
              <pre className="ocr-text">{ocrTextRaw}</pre>
            )}
          </div>
        )}
      </div>

      <div className="review-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate('/worker/recent')}
          disabled={reviewState === 'saving'}
        >
          Batal
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={reviewState === 'saving'}
        >
          {reviewState === 'saving' ? 'Menyimpan...' : (
            <>
              <Camera size={16} strokeWidth={2} />
              {paketStatus === 'tahap2_completed'
                ? 'Scan Ulang'
                : paketStatus === 'tahap1_completed'
                ? 'Lanjutkan Tahap 2'
                : paketStatus === 'draft'
                ? 'Lanjutkan Scan Resi'
                : 'Foto Isi Paket'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
