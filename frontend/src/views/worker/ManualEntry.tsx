/**
 * ManualEntry Screen — Fallback form when Gemini extraction is not configured.
 *
 * Workers fill in the sender and recipient sides of the label directly.
 * The server resolves kota_pelanggan via resolveKotaPelanggan() by matching
 * nama_pengirim/nama_penerima against enum_brand.
 *
 * Per design-system.md Section 9: no emoji in labels, no exclamation points
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ChevronLeft } from 'lucide-react';
import {
  FieldInput,
  DropdownField,
} from '../../components/shared';
import {
  createManualEntry,
  getJenisShippingOptions,
  getEkspedisiOptions,
  getPlatformOptions,
  getBrandOptions,
} from '../../services/resiApi';
import type { EnumOption } from '../../types';

type EntryState = 'idle' | 'submitting' | 'success' | 'error';

export function ManualEntry() {
  const navigate = useNavigate();

  const [entryState, setEntryState] = useState<EntryState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [paketId, setPaketId] = useState<string | null>(null);

  const [jenisShippingOptions, setJenisShippingOptions] = useState<EnumOption[]>([]);
  const [ekspedisiOptions, setEkspedisiOptions] = useState<EnumOption[]>([]);
  const [platformOptions, setPlatformOptions] = useState<EnumOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<EnumOption[]>([]);

  // Core fields
  const [jenisShipping, setJenisShipping] = useState('');
  const [kodeTransit, setKodeTransit] = useState('');
  const [nomorResi, setNomorResi] = useState('');

  // --- NEW: sender side (required) ---
  const [namaPengirim, setNamaPengirim] = useState('');
  const [kotaPengirim, setKotaPengirim] = useState('');

  // --- NEW: recipient side (required) ---
  const [namaPenerima, setNamaPenerima] = useState('');
  const [kotaPenerima, setKotaPenerima] = useState('');

  // kota_pelanggan — optional; server-side resolveKotaPelanggan() fills it
  // from sender/recipient names if they match enum_brand
  const [kotaPelanggan, setKotaPelanggan] = useState('');

  // Brand / platform / ekspedisi
  const [brand, setBrand] = useState('');
  const [platform, setPlatform] = useState('');
  const [ekspedisi, setEkspedisi] = useState('');

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [shippingOpts, ekspedisiOpts, platformOpts, brandOpts] =
          await Promise.all([
            getJenisShippingOptions(),
            getEkspedisiOptions(),
            getPlatformOptions(),
            getBrandOptions(),
          ]);
        setJenisShippingOptions(shippingOpts);
        setEkspedisiOptions(ekspedisiOpts);
        setPlatformOptions(platformOpts);
        setBrandOptions(brandOpts);
      } catch {
        // Non-fatal: dropdowns just won't populate
      }
    };
    loadOptions();
  }, []);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setEntryState('submitting');
    setErrorMessage('');

    try {
      const response = await createManualEntry({
        jenis_shipping: jenisShipping,
        kode_transit: kodeTransit,
        nomor_resi: nomorResi,
        // New split fields
        nama_pengirim: namaPengirim,
        kota_pengirim: kotaPengirim,
        nama_penerima: namaPenerima,
        kota_penerima: kotaPenerima,
        // kota_pelanggan left empty — server resolves it via enum_brand match
        kota_pelanggan: kotaPelanggan || undefined,
        brand,
        platform,
        ekspedisi,
      });

      if (!response.success) {
        throw new Error(
          Array.isArray(response.errors)
            ? response.errors.join(', ')
            : 'Gagal menyimpan data.'
        );
      }

      setPaketId(response.paket_retur_id ?? null);
      setEntryState('success');

      setTimeout(() => {
        if (response.paket_retur_id) {
          navigate(`/worker/foto/${response.paket_retur_id}`);
        } else {
          navigate('/worker/scan');
        }
      }, 1000);

    } catch (err: any) {
      setEntryState('error');
      setErrorMessage(err.message ?? 'Terjadi kesalahan.');
    }
  }, [jenisShipping, kodeTransit, nomorResi, namaPengirim, kotaPengirim,
      namaPenerima, kotaPenerima, kotaPelanggan, brand, platform, ekspedisi, navigate]);

  if (entryState === 'success') {
    return (
      <div className="manual-entry-screen">
        <div className="manual-success">
          <h2>Data Berhasil Disimpan</h2>
          {paketId && <p>ID Paket: {paketId}</p>}
          <p className="manual-success-hint">Melanjutkan ke foto isi paket...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="manual-entry-screen">
      <header className="screen-header">
        <h1 className="screen-title">Input Manual Resi</h1>
        <p className="screen-subtitle">
          Ekstraksi otomatis belum tersedia. Masukkan data secara manual.
        </p>
      </header>

      {entryState === 'error' && errorMessage && (
        <div className="review-notice review-notice-error">
          {errorMessage}
        </div>
      )}

      <form className="review-form" onSubmit={handleSubmit}>
        {/* Jenis Shipping + Kode Transit */}
        <div className="review-row">
          <DropdownField
            label="Jenis Shipping"
            value={jenisShipping}
            onChange={setJenisShipping}
            options={jenisShippingOptions}
            required
          />
          <FieldInput
            label="Kode Transit"
            value={kodeTransit}
            onChange={setKodeTransit}
            placeholder="Contoh: 500-GSK02-03A"
          />
        </div>

        {/* Nomor Resi */}
        <FieldInput
          label="Nomor Resi"
          value={nomorResi}
          onChange={setNomorResi}
          required
          placeholder="Nomor resi pengiriman"
        />

        {/* ================================================================
            Sender / Recipient split
            Workers identify which side has our store name vs customer.
            Server resolves kota_pelanggan via enum_brand match on these names.
        ================================================================ */}
        <div className="manual-sender-recipient-section">
          <p className="manual-sender-recipient-title">
            Detail Label (Pengirim &amp; Penerima)
          </p>

          {/* Sender side (Dari) */}
          <div className="manual-side-block">
            <p className="manual-side-label">Pengirim (Dari)</p>
            <FieldInput
              label="Nama Pengirim"
              value={namaPengirim}
              onChange={setNamaPengirim}
              required
              placeholder="Nama pengirim"
              helpText="Nama di sisi kiri label"
            />
            <FieldInput
              label="Kota Pengirim"
              value={kotaPengirim}
              onChange={setKotaPengirim}
              required
              placeholder="Contoh: Jakarta Selatan"
            />
          </div>

          {/* Recipient side (Ke) */}
          <div className="manual-side-block">
            <p className="manual-side-label">Penerima (Ke)</p>
            <FieldInput
              label="Nama Penerima"
              value={namaPenerima}
              onChange={setNamaPenerima}
              required
              placeholder="Nama penerima"
              helpText="Nama di sisi kanan label"
            />
            <FieldInput
              label="Kota Penerima"
              value={kotaPenerima}
              onChange={setKotaPenerima}
              required
              placeholder="Contoh: Surabaya"
            />
          </div>
        </div>

        {/* kota_pelanggan — optional, auto-resolved if worker leaves blank.
            Show as optional so worker can override if brand matching fails. */}
        <FieldInput
          label="Kota Pelanggan"
          value={kotaPelanggan}
          onChange={setKotaPelanggan}
          placeholder="Akan diisi otomatis dari data di atas"
          helpText="Diisi otomatis bila nama pengirim/penerima cocok dengan brand"
        />

        {/* Brand / Platform / Ekspedisi */}
        <div className="review-row review-row-3">
          <DropdownField
            label="Brand"
            value={brand}
            onChange={setBrand}
            options={brandOptions}
          />
          <DropdownField
            label="Platform"
            value={platform}
            onChange={setPlatform}
            options={platformOptions}
          />
          <DropdownField
            label="Ekspedisi"
            value={ekspedisi}
            onChange={setEkspedisi}
            options={ekspedisiOptions}
            required
          />
        </div>

        <div className="review-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/worker/scan')}
            disabled={entryState === 'submitting'}
          >
            <ChevronLeft size={16} strokeWidth={2} />
            Batal
          </button>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={entryState === 'submitting'}
          >
            <Save size={16} strokeWidth={2} />
            {entryState === 'submitting' ? 'Menyimpan...' : 'Simpan Data'}
          </button>
        </div>
      </form>
    </div>
  );
}
