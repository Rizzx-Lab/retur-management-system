/**
 * QtyConfirmModal — Quick quantity confirmation after barcode scan match.
 */

import { useState, useCallback, useEffect } from 'react';
import { Package, Plus, Minus, Check } from 'lucide-react';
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
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="qty-modal-title">
      <div className="modal-content">
        <div className="modal-header">
          <h2 id="qty-modal-title" className="modal-title">
            <Package size={18} strokeWidth={2} style={{ display: 'inline', marginRight: 8, verticalAlign: 'middle' }} />
            Produk Ditemukan
          </h2>
        </div>

        <div className="modal-product-info">
          <div className="modal-product-name">{product.nama_produk}</div>
          <div className="modal-product-brand">{product.brand.nama}</div>
          <div className="modal-product-price">
            {formatRupiah(product.harga_satuan)} / {product.satuan}
          </div>
        </div>

        <div className="modal-qty-section">
          <label className="modal-qty-label" htmlFor="qty-confirm-input">
            Jumlah (Qty)
          </label>
          <div className="modal-qty-controls">
            <button
              type="button"
              className="modal-qty-btn"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="Kurangi jumlah"
            >
              <Minus size={20} strokeWidth={2.5} />
            </button>
            <input
              id="qty-confirm-input"
              type="number"
              min={1}
              className="modal-qty-input"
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
              className="modal-qty-btn"
              onClick={() => setQty((q) => q + 1)}
              disabled={submitting}
              aria-label="Tambah jumlah"
            >
              <Plus size={20} strokeWidth={2.5} />
            </button>
          </div>

          <div className="modal-total-preview">
            <span className="modal-total-label">Total:</span>
            <span className="modal-total-value">{formatRupiah(total)}</span>
          </div>
        </div>

        <div className="modal-actions">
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
