/**
 * ManualEntry Screen — Fallback form when Gemini extraction is not configured.
 * Per design-system.md Section 9: no emoji in labels, no exclamation points in copy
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

  const [jenisShipping, setJenisShipping] = useState('');
  const [kodeTransit, setKodeTransit] = useState('');
  const [nomorResi, setNomorResi] = useState('');
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [alamatKota, setAlamatKota] = useState('');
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
        nama_pelanggan: namaPelanggan,
        alamat_kota: alamatKota,
        brand: brand,
        platform: platform,
        ekspedisi: ekspedisi,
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
  }, [jenisShipping, kodeTransit, nomorResi, namaPelanggan, alamatKota, brand, platform, ekspedisi, navigate]);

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

        <FieldInput
          label="Nomor Resi"
          value={nomorResi}
          onChange={setNomorResi}
          required
          placeholder="Nomor resi pengiriman"
        />

        <FieldInput
          label="Nama Pelanggan (Pengirim)"
          value={namaPelanggan}
          onChange={setNamaPelanggan}
          placeholder="Nama pengirim (bukan toko tujuan)"
          helpText="Nama customer yang retur, bukan nama toko"
        />

        <FieldInput
          label="Alamat (Kota)"
          value={alamatKota}
          onChange={setAlamatKota}
          placeholder="Contoh: Jakarta Selatan"
          helpText="Hanya nama kota, tidak perlu detail jalan"
        />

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
