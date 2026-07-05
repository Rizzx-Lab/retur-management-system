/**
 * ResiReview Screen — Tahap 1 Step 2: Review and correct extracted fields.
 * Per design-system.md Section 9: no emoji in labels, no exclamation points
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, FileText, Camera } from 'lucide-react';
import {
  FieldInput,
  DropdownField,
} from '../../components/shared';
import {
  getPaketDetail,
  correctResi,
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

  const [jenisShipping, setJenisShipping] = useState('');
  const [kodeTransit, setKodeTransit] = useState('');
  const [nomorResi, setNomorResi] = useState('');
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [alamatKota, setAlamatKota] = useState('');
  const [brand, setBrand] = useState('');
  const [platform, setPlatform] = useState('');
  const [ekspedisi, setEkspedisi] = useState('');

  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({});
  const [kodeToko, setKodeToko] = useState<string | null>(null);
  const [hasLowConfidence, setHasLowConfidence] = useState(false);

  const [jenisShippingOptions, setJenisShippingOptions] = useState<EnumOption[]>([]);
  const [ekspedisiOptions, setEkspedisiOptions] = useState<EnumOption[]>([]);
  const [platformOptions, setPlatformOptions] = useState<EnumOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<EnumOption[]>([]);

  const [showOcrText, setShowOcrText] = useState(false);
  const [ocrTextRaw, setOcrTextRaw] = useState<string | null>(null);

  useEffect(() => {
    if (!paketId) return;

    const loadData = async () => {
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
          throw new Error((paket as any).message ?? 'Gagal memuat data paket.');
        }

        const data = paket as PaketDetailResponse;

        setJenisShipping(data.data?.jenis_shipping?.value ?? '');
        setKodeTransit(data.data?.kode_transit ?? '');
        setNomorResi(data.data?.nomor_resi ?? '');
        setNamaPelanggan(data.data?.nama_pelanggan ?? '');
        setAlamatKota(data.data?.alamat_kota ?? '');
        setBrand(data.data?.brand?.value ?? '');
        setPlatform(data.data?.platform?.value ?? '');
        setEkspedisi(data.data?.ekspedisi?.value ?? '');

        setConfidenceScores({ ...data.confidence_scores });
        setKodeToko(data.kode_toko);
        setHasLowConfidence(data.has_low_confidence);
        setOcrTextRaw(data.data?.ocr_text_raw ?? null);

        setJenisShippingOptions(shippingOpts);
        setEkspedisiOptions(ekspedisiOpts);
        setPlatformOptions(platformOpts);
        setBrandOptions(brandOpts);

        setReviewState('ready');
      } catch (err: any) {
        setReviewState('error');
        setErrorMessage(err.message ?? 'Gagal memuat data.');
      }
    };

    loadData();
  }, [paketId]);

  const getConfidence = (field: string): number => {
    return confidenceScores[field] ?? 1.0;
  };

  const handleSave = useCallback(async () => {
    if (!paketId) return;

    setReviewState('saving');

    const changes: CorrectionPayload = {};
    if (jenisShipping) changes.jenis_shipping = jenisShipping;
    if (kodeTransit) changes.kode_transit = kodeTransit;
    if (nomorResi) changes.nomor_resi = nomorResi;
    if (namaPelanggan) changes.nama_pelanggan = namaPelanggan;
    if (alamatKota) changes.alamat_kota = alamatKota;
    if (brand) changes.brand = brand;
    if (platform) changes.platform = platform;
    if (ekspedisi) changes.ekspedisi = ekspedisi;

    try {
      const response = await correctResi(paketId, changes);

      if (!response.success) {
        throw new Error(
          Array.isArray((response as any).errors)
            ? (response as any).errors.join(', ')
            : 'Gagal menyimpan koreksi.'
        );
      }

      const successResp = response as any;
      if (successResp.kode_toko !== undefined) {
        setKodeToko(successResp.kode_toko);
      }

      navigate(`/worker/foto/${paketId}`);
    } catch (err: any) {
      setReviewState('ready');
      setErrorMessage(err.message ?? 'Gagal menyimpan koreksi.');
    }
  }, [paketId, jenisShipping, kodeTransit, nomorResi, namaPelanggan, alamatKota, brand, platform, ekspedisi, navigate]);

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

      {hasLowConfidence && (
        <div className="review-notice review-notice-warning">
          Beberapa kolom perlu direview. Kolom dengan border oranye butuh perhatian Anda.
        </div>
      )}

      {errorMessage && (
        <div className="review-notice review-notice-error">
          {errorMessage}
        </div>
      )}

      <div className="review-form">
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

        <FieldInput
          label="Nomor Resi"
          value={nomorResi}
          onChange={setNomorResi}
          confidence={getConfidence('nomor_resi')}
          required
        />

        <FieldInput
          label="Nama Pelanggan (Pengirim)"
          value={namaPelanggan}
          onChange={setNamaPelanggan}
          confidence={getConfidence('nama_pelanggan')}
          placeholder="Nama pengirim (bukan toko tujuan)"
          helpText="Nama customer yang retur, bukan nama toko"
        />

        <FieldInput
          label="Alamat (Kota)"
          value={alamatKota}
          onChange={setAlamatKota}
          confidence={getConfidence('alamat_kota')}
          placeholder="Contoh: Jakarta Selatan"
          helpText="Hanya nama kota, tidak perlu detail jalan"
        />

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
              Foto Isi Paket
            </>
          )}
        </button>
      </div>
    </div>
  );
}
