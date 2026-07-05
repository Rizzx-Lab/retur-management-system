/**
 * ManualProdukEntry — Fallback manual product entry when barcode is not found.
 */

import { useState, useCallback } from 'react';
import { Plus } from 'lucide-react';

interface ManualProdukEntryProps {
  barcode?: string;
  onSubmit: (data: {
    nama_produk_snapshot: string;
    brand_manual: string;
    harga_satuan_snapshot: number;
    qty: number;
    is_manual_input: true;
  }) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

export function ManualProdukEntry({
  barcode,
  onSubmit,
  onCancel,
  submitting = false,
}: ManualProdukEntryProps) {
  const [namaProduk, setNamaProduk] = useState('');
  const [brandManual, setBrandManual] = useState('');
  const [hargaSatuan, setHargaSatuan] = useState('');
  const [qty, setQty] = useState('1');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!namaProduk.trim()) {
      newErrors.nama_produk = 'Nama produk wajib diisi.';
    }
    const harga = parseFloat(hargaSatuan);
    if (!hargaSatuan || isNaN(harga) || harga <= 0) {
      newErrors.harga_satuan = 'Harga satuan wajib diisi dan harus angka positif.';
    }
    const qtyNum = parseInt(qty, 10);
    if (!qty || isNaN(qtyNum) || qtyNum < 1) {
      newErrors.qty = 'Jumlah wajib diisi dan minimal 1.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [namaProduk, hargaSatuan, qty]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validate()) return;
      await onSubmit({
        nama_produk_snapshot: namaProduk.trim(),
        brand_manual: brandManual.trim(),
        harga_satuan_snapshot: parseFloat(hargaSatuan),
        qty: parseInt(qty, 10),
        is_manual_input: true,
      });
    },
    [validate, onSubmit, namaProduk, brandManual, hargaSatuan, qty]
  );

  const formatRupiah = (n: string) => {
    const num = parseFloat(n);
    if (isNaN(num)) return '';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(num);
  };

  const previewTotal = () => {
    const h = parseFloat(hargaSatuan);
    const q = parseInt(qty, 10);
    if (isNaN(h) || isNaN(q) || h <= 0 || q < 1) return null;
    return formatRupiah(String(h * q));
  };

  return (
    <div className="manual-produk-entry">
      <div className="manual-produk-entry-header">
        <h3 className="manual-produk-entry-title">
          Input Manual Produk
        </h3>
        {barcode && (
          <p className="manual-produk-entry-barcode">
            Barcode tidak ditemukan: <code>{barcode}</code>
          </p>
        )}
      </div>

      <form className="manual-produk-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor="manual-nama">
            Nama Produk <span className="field-required">*</span>
          </label>
          <input
            id="manual-nama"
            type="text"
            className={`field-input ${errors.nama_produk ? 'field-input-error' : ''}`}
            value={namaProduk}
            onChange={(e) => setNamaProduk(e.target.value)}
            placeholder="Contoh: Yummy's Body Butter 200ml"
            disabled={submitting}
            autoFocus
          />
          {errors.nama_produk && (
            <p className="form-error">{errors.nama_produk}</p>
          )}
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="manual-brand">
            Brand
          </label>
          <input
            id="manual-brand"
            type="text"
            className="field-input"
            value={brandManual}
            onChange={(e) => setBrandManual(e.target.value)}
            placeholder="Contoh: Yummy's Mom n Babe"
            disabled={submitting}
          />
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <label className="form-label" htmlFor="manual-harga">
              Harga Satuan (Rp) <span className="field-required">*</span>
            </label>
            <input
              id="manual-harga"
              type="number"
              min={0}
              step={100}
              className={`field-input ${errors.harga_satuan ? 'field-input-error' : ''}`}
              value={hargaSatuan}
              onChange={(e) => setHargaSatuan(e.target.value)}
              placeholder="85000"
              disabled={submitting}
            />
            {errors.harga_satuan && (
              <p className="form-error">{errors.harga_satuan}</p>
            )}
            {hargaSatuan && (
              <p className="form-help">{formatRupiah(hargaSatuan)}</p>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="manual-qty">
              Jumlah <span className="field-required">*</span>
            </label>
            <input
              id="manual-qty"
              type="number"
              min={1}
              className={`field-input ${errors.qty ? 'field-input-error' : ''}`}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="1"
              disabled={submitting}
            />
            {errors.qty && (
              <p className="form-error">{errors.qty}</p>
            )}
          </div>
        </div>

        {previewTotal() && (
          <div className="manual-total-preview">
            <span>Total: </span>
            <strong>{previewTotal()}</strong>
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            <Plus size={14} strokeWidth={2} />
            {submitting ? 'Menyimpan...' : 'Tambah Manual'}
          </button>
        </div>
      </form>
    </div>
  );
}
