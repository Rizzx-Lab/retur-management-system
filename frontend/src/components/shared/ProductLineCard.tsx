/**
 * ProductLineCard — Displays a single scanned product line with inline edit/delete.
 *
 * Shows:
 * - Product name (with "Manual" badge if is_manual_input)
 * - Brand
 * - Qty × Harga Satuan = Kerugian per Baris
 * - Edit button (opens inline qty editor)
 * - Delete button (with confirmation)
 */

import { useState, useCallback } from 'react';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import type { ProdukLine } from '../../types';

interface ProductLineCardProps {
  line: ProdukLine;
  /** Called when user confirms delete */
  onDelete: (dataProdukId: number) => Promise<void>;
  /** Called when user saves qty edit */
  onEdit: (dataProdukId: number, qty: number) => Promise<void>;
  /** Disabled when paket is locked (tahap2_completed) */
  locked?: boolean;
}

export function ProductLineCard({
  line,
  onDelete,
  onEdit,
  locked = false,
}: ProductLineCardProps) {
  const [editingQty, setEditingQty] = useState(false);
  const [editQtyValue, setEditQtyValue] = useState(String(line.qty));
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(n);

  const handleSaveQty = useCallback(async () => {
    const newQty = parseInt(editQtyValue, 10);
    if (isNaN(newQty) || newQty < 1) {
      setError('Jumlah harus minimal 1.');
      return;
    }
    if (newQty === line.qty) {
      setEditingQty(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onEdit(line.id, newQty);
      setEditingQty(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }, [editQtyValue, line.id, line.qty, onEdit]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    setError(null);
    try {
      await onDelete(line.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus.');
      setDeleting(false);
    }
  }, [line.id, onDelete]);

  const startEdit = () => {
    setEditQtyValue(String(line.qty));
    setEditingQty(true);
    setError(null);
  };

  return (
    <div className={`product-line-card ${locked ? 'product-line-card-locked' : ''}`}>
      <div className="product-line-header">
        <div className="product-line-name">
          {line.nama_produk_snapshot}
          {line.is_manual_input && (
            <span className="product-line-badge-manual">Manual</span>
          )}
        </div>
        {!locked && (
          <div className="product-line-actions">
            <button
              type="button"
              className="product-line-btn-icon"
              onClick={startEdit}
              disabled={editingQty || saving || deleting}
              title="Edit jumlah"
              aria-label="Edit jumlah"
            >
              <Pencil size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="product-line-btn-icon product-line-btn-delete"
              onClick={handleDelete}
              disabled={saving || deleting}
              title="Hapus baris"
              aria-label="Hapus baris"
            >
              {deleting ? '...' : <Trash2 size={14} strokeWidth={2} />}
            </button>
          </div>
        )}
      </div>

      {line.brand_snapshot && (
        <div className="product-line-brand">{line.brand_snapshot}</div>
      )}

      <div className="product-line-price-row">
        {editingQty ? (
          <div className="product-line-edit-qty">
            <div className="product-line-edit-qty-group">
              <label className="product-line-edit-label" htmlFor={`qty-${line.id}`}>
                Jumlah:
              </label>
              <input
                id={`qty-${line.id}`}
                type="number"
                min={1}
                className="product-line-edit-input"
                value={editQtyValue}
                onChange={(e) => setEditQtyValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveQty();
                  if (e.key === 'Escape') setEditingQty(false);
                }}
                disabled={saving}
                autoFocus
              />
            </div>
            <div className="product-line-edit-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveQty}
                disabled={saving}
              >
                <Check size={12} strokeWidth={2} />
                Simpan
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingQty(false)}
                disabled={saving}
              >
                <X size={12} strokeWidth={2} />
                Batal
              </button>
            </div>
            {error && <p className="product-line-error">{error}</p>}
          </div>
        ) : (
          <>
            <span className="product-line-qty-price">
              {line.qty} × {formatRupiah(line.harga_satuan_snapshot)}
            </span>
            <span className="product-line-total">
              {formatRupiah(line.kerugian_per_baris)}
            </span>
          </>
        )}
      </div>

      {error && !editingQty && <p className="product-line-error">{error}</p>}
    </div>
  );
}
