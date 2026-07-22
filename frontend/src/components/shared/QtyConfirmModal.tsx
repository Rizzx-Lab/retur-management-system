/**
 * QtyConfirmModal — Quick quantity confirmation after barcode scan match.
 * Redesigned to match detail paket style
 */

import { useState, useCallback, useEffect } from 'react';
import { Package, Plus, Minus, Check, X } from 'lucide-react';
import type { BarcodeFoundResponse } from '../../types';

interface QtyConfirmModalProps {
  product: BarcodeFoundResponse;
  onConfirm: (qty: number) => void;
  onCancel: () => void;
}

export function QtyConfirmModal({
  product,
  onConfirm,
  onCancel,
}: QtyConfirmModalProps) {
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setQty(1);
  }, [product.master_produk_id]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  const handleConfirm = useCallback(async () => {
    if (qty < 1) return;
    setSubmitting(true);
    try {
      await onConfirm(qty);
    } finally {
      setSubmitting(false);
    }
  }, [qty, onConfirm]);

  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(n);

  const total = qty * product.harga_satuan;

  return (
    <div className="paket-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="qty-modal-title" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="paket-modal paket-modal--confirm">
        {/* Header */}
        <div className="paket-modal__header">
          <h2 id="qty-modal-title" className="paket-modal__title">
            <Package size={20} strokeWidth={2} style={{ display: 'inline', marginRight: 8, verticalAlign: 'middle', color: 'var(--color-primary)' }} />
            Produk Ditemukan
          </h2>
          <button className="paket-modal__close" onClick={onCancel} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        {/* Product Info Section */}
        <div className="qty-modal-product-section">
          <div className="qty-modal-product-grid">
            <div className="qty-modal-field">
              <span className="qty-modal-label">Nama Produk</span>
              <span className="qty-modal-value qty-modal-value--large">{product.nama_produk}</span>
            </div>
            <div className="qty-modal-field">
              <span className="qty-modal-label">Brand</span>
              <span className="qty-modal-value">{product.brand.nama}</span>
            </div>
            <div className="qty-modal-field">
              <span className="qty-modal-label">Harga Satuan</span>
              <span className="qty-modal-value qty-modal-value--price">{formatRupiah(product.harga_satuan)}</span>
            </div>
            <div className="qty-modal-field">
              <span className="qty-modal-label">Satuan</span>
              <span className="qty-modal-value">{product.satuan}</span>
            </div>
          </div>
        </div>

        {/* Quantity Section */}
        <div className="qty-modal-qty-section">
          <span className="qty-modal-label">Jumlah (Qty)</span>
          <div className="qty-modal-qty-controls">
            <button
              type="button"
              className="qty-modal-qty-btn"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1 || submitting}
              aria-label="Kurangi jumlah"
            >
              <Minus size={18} strokeWidth={2.5} />
            </button>
            <input
              id="qty-confirm-input"
              type="number"
              min={1}
              className="qty-modal-qty-input"
              value={qty}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!isNaN(v) && v >= 1) setQty(v);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirm();
              }}
              disabled={submitting}
              autoFocus
            />
            <button
              type="button"
              className="qty-modal-qty-btn"
              onClick={() => setQty((q) => q + 1)}
              disabled={submitting}
              aria-label="Tambah jumlah"
            >
              <Plus size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Total Preview */}
        <div className="qty-modal-total-section">
          <span className="qty-modal-label">Total Kerugian</span>
          <span className="qty-modal-total-value">{formatRupiah(total)}</span>
        </div>

        {/* Actions */}
        <div className="qty-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={submitting || qty < 1}
          >
            <Check size={14} strokeWidth={2} />
            {submitting ? 'Menyimpan...' : 'Tambah Produk'}
          </button>
        </div>
      </div>
    </div>
  );
}
