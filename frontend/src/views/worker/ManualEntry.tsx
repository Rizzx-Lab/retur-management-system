/**
 * ManualEntry Screen — Input Manual Resi (New Design)
 *
 * Workers fill in the sender and recipient sides of the label directly.
 * The server resolves kota_pelanggan via resolveKotaPelanggan() by matching
 * nama_pengirim/nama_penerima against enum_brand.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ChevronLeft, FileText, Truck, ClipboardList } from 'lucide-react';
import {
  createManualEntry,
  completeTahap1,
  getJenisShippingOptions,
  getEkspedisiOptions,
  getPlatformOptions,
  getBrandOptions,
} from '../../services/resiApi';
import { SearchableDropdown } from '../../components/shared';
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

  // Sender side (required)
  const [namaPengirim, setNamaPengirim] = useState('');
  const [kotaPengirim, setKotaPengirim] = useState('');

  // Recipient side (required)
  const [namaPenerima, setNamaPenerima] = useState('');
  const [kotaPenerima, setKotaPenerima] = useState('');

  // kota_pelanggan — optional; server-side resolve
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
        nama_pengirim: namaPengirim,
        kota_pengirim: kotaPengirim,
        nama_penerima: namaPenerima,
        kota_penerima: kotaPenerima,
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

      setTimeout(async () => {
        if (response.paket_retur_id) {
          // Transition paket to tahap1_completed before entering produk scanning
          await completeTahap1(response.paket_retur_id, undefined);
          navigate(`/worker/produk/scan/${response.paket_retur_id}`);
        } else {
          navigate('/worker/scan');
        }
      }, 1000);

    } catch (err: unknown) {
      setEntryState('error');
      setErrorMessage(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  }, [jenisShipping, kodeTransit, nomorResi, namaPengirim, kotaPengirim,
      namaPenerima, kotaPenerima, brand, platform, ekspedisi, navigate]);

  const handleBack = useCallback(() => {
    navigate('/worker/scan');
  }, [navigate]);

  if (entryState === 'success') {
    return (
      <div className="manual-entry-page">
        <header className="manual-entry-header">
          <button type="button" className="manual-entry-header__back-btn" onClick={handleBack} aria-label="Kembali">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h1 className="manual-entry-header__title">Input Manual Resi</h1>
        </header>
        <main className="manual-entry-content">
          <div className="manual-entry-success">
            <div className="manual-entry-success__icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h2 className="manual-entry-success__title">Data Berhasil Disimpan</h2>
            {paketId && <p className="manual-entry-success__id">ID Paket: {paketId}</p>}
            <p className="manual-entry-success__hint">Melanjutkan...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="manual-entry-page">
      {/* Header */}
      <header className="manual-entry-header">
        <button type="button" className="manual-entry-header__back-btn" onClick={handleBack} aria-label="Kembali">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h1 className="manual-entry-header__title">Input Manual Resi</h1>
      </header>

      <main className="manual-entry-content">
        {/* Hero Card */}
        <div className="manual-entry-hero">
          <div className="manual-entry-hero__content">
            <h2 className="manual-entry-hero__title">Entry Data Pengiriman</h2>
            <p className="manual-entry-hero__subtitle">
              Pastikan semua data sesuai dengan struk fisik sebelum menekan tombol simpan.
            </p>
          </div>
          <div className="manual-entry-hero__icon">
            <FileText size={48} />
          </div>
        </div>

        {/* Error Message */}
        {entryState === 'error' && errorMessage && (
          <div className="manual-entry-error">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Section: Informasi Pengiriman */}
          <section className="manual-entry-card">
            <div className="manual-entry-card__header">
              <Truck size={20} className="manual-entry-card__icon" />
              <h3 className="manual-entry-card__title">Informasi Pengiriman</h3>
            </div>

            <div className="manual-entry-grid manual-entry-grid--2">
              <SearchableDropdown
                label="Jenis Shipping"
                value={jenisShipping}
                onChange={setJenisShipping}
                options={jenisShippingOptions}
                placeholder="Ketik untuk mencari..."
                required
              />

              <div className="manual-entry-field">
                <label className="manual-entry-label">Kode Transit</label>
                <input
                  type="text"
                  className="manual-entry-input"
                  value={kodeTransit}
                  onChange={(e) => setKodeTransit(e.target.value)}
                  placeholder="Contoh: 500-GSK02-03A"
                />
              </div>
            </div>

            <div className="manual-entry-field">
              <label className="manual-entry-label">
                Nomor Resi <span className="manual-entry-label__required">*</span>
              </label>
              <div className="manual-entry-input-wrapper">
                <input
                  type="text"
                  className="manual-entry-input manual-entry-input--mono"
                  value={nomorResi}
                  onChange={(e) => setNomorResi(e.target.value)}
                  placeholder="Nomor resi pengiriman"
                  required
                />
              </div>
            </div>
          </section>

          {/* Section: Detail Label */}
          <section className="manual-entry-card manual-entry-card--alt">
            <div className="manual-entry-card__header">
              <ClipboardList size={20} className="manual-entry-card__icon" />
              <h3 className="manual-entry-card__title">Detail Label (Pengirim & Penerima)</h3>
            </div>

            {/* Pengirim */}
            <div className="manual-entry-sender-group">
              <div className="manual-entry-sender-header">
                <span>PENGIRIM (DARI)</span>
              </div>
              <div className="manual-entry-field">
                <label className="manual-entry-label">
                  Nama Pengirim <span className="manual-entry-label__required">*</span>
                </label>
                <input
                  type="text"
                  className="manual-entry-input"
                  value={namaPengirim}
                  onChange={(e) => setNamaPengirim(e.target.value)}
                  placeholder="Nama pengirim"
                  required
                />
                <p className="manual-entry-help-text">Nama di sisi kiri label</p>
              </div>
              <div className="manual-entry-field">
                <label className="manual-entry-label">
                  Kota Pengirim <span className="manual-entry-label__required">*</span>
                </label>
                <input
                  type="text"
                  className="manual-entry-input"
                  value={kotaPengirim}
                  onChange={(e) => setKotaPengirim(e.target.value)}
                  placeholder="Contoh: Jakarta Selatan"
                  required
                />
              </div>
            </div>

            {/* Penerima */}
            <div className="manual-entry-recipient-group">
              <div className="manual-entry-sender-header">
                <span>PENERIMA (KE)</span>
              </div>
              <div className="manual-entry-field">
                <label className="manual-entry-label">
                  Nama Penerima <span className="manual-entry-label__required">*</span>
                </label>
                <input
                  type="text"
                  className="manual-entry-input"
                  value={namaPenerima}
                  onChange={(e) => setNamaPenerima(e.target.value)}
                  placeholder="Nama penerima"
                  required
                />
                <p className="manual-entry-help-text">Nama di sisi kanan label</p>
              </div>
              <div className="manual-entry-field">
                <label className="manual-entry-label">
                  Kota Penerima <span className="manual-entry-label__required">*</span>
                </label>
                <input
                  type="text"
                  className="manual-entry-input"
                  value={kotaPenerima}
                  onChange={(e) => setKotaPenerima(e.target.value)}
                  placeholder="Contoh: Surabaya"
                  required
                />
              </div>
            </div>
          </section>

          {/* Section: Metadata */}
          <section className="manual-entry-card">
            <div className="manual-entry-field">
              <label className="manual-entry-label">Kota Pelanggan</label>
              <input
                type="text"
                className="manual-entry-input manual-entry-input--readonly"
                value={kotaPelanggan}
                onChange={(e) => setKotaPelanggan(e.target.value)}
                placeholder="Akan diisi otomatis dari data di atas"
                readOnly
              />
              <p className="manual-entry-help-text manual-entry-help-text--muted">
                Diisi otomatis bila nama pengirim/penerima cocok dengan brand
              </p>
            </div>

            <div className="manual-entry-grid manual-entry-grid--3">
              <SearchableDropdown
                label="Brand"
                value={brand}
                onChange={setBrand}
                options={brandOptions}
                placeholder="Ketik untuk mencari..."
              />

              <SearchableDropdown
                label="Platform"
                value={platform}
                onChange={setPlatform}
                options={platformOptions}
                placeholder="Ketik untuk mencari..."
              />

              <SearchableDropdown
                label="Ekspedisi"
                value={ekspedisi}
                onChange={setEkspedisi}
                options={ekspedisiOptions}
                placeholder="Ketik untuk mencari..."
                required
              />
            </div>
          </section>
        </form>
      </main>

      {/* Footer Actions */}
      <footer className="manual-entry-footer">
        <button
          type="button"
          className="manual-entry-btn manual-entry-btn--secondary"
          onClick={handleBack}
          disabled={entryState === 'submitting'}
        >
          <ChevronLeft size={20} />
          Batal
        </button>
        <button
          type="submit"
          className="manual-entry-btn manual-entry-btn--primary"
          disabled={entryState === 'submitting'}
        >
          {entryState === 'submitting' ? (
            <>
              <div className="spinner-sm"></div>
              Menyimpan...
            </>
          ) : (
            <>
              <Save size={20} />
              Simpan Data
            </>
          )}
        </button>
      </footer>
    </div>
  );
}
