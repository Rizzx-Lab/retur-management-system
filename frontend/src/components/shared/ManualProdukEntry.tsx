/**
 * ManualProdukEntry — Fallback manual product entry when barcode is not found.
 */

import { useState, useCallback } from 'react';
import { Plus } from 'lucide-react';

interface ManualProdukEntryProps {
  barcode?: string;
  onSubmit: (data: {
    nama_produk: string;
    brand_manual: string;
    harga_satuan: number;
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
  const [qty, setQty] = useState('1');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!namaProduk.trim()) {
      newErrors.nama_produk = 'Nama produk wajib diisi.';
    }
    const qtyNum = parseInt(qty, 10);
    if (!qty || isNaN(qtyNum) || qtyNum < 1) {
      newErrors.qty = 'Jumlah wajib diisi dan minimal 1.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [namaProduk, qty]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validate()) return;
      await onSubmit({
        nama_produk: namaProduk.trim(),
        brand_manual: brandManual.trim(),
        harga_satuan: 0,
        qty: parseInt(qty, 10),
        is_manual_input: true,
      });
    },
    [validate, onSubmit, namaProduk, brandManual, qty]
  );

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
