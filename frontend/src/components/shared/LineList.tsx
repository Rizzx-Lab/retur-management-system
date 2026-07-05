/**
 * LineList — Displays the running list of scanned product lines.
 */

import { Package, ListChecks } from 'lucide-react';
import type { ProdukLine } from '../../types';
import { ProductLineCard } from './ProductLineCard';

interface LineListProps {
  lines: ProdukLine[];
  locked?: boolean;
  onEdit: (dataProdukId: number, qty: number) => Promise<void>;
  onDelete: (dataProdukId: number) => Promise<void>;
  onShowSummary: () => void;
}

export function LineList({ lines, locked = false, onEdit, onDelete, onShowSummary }: LineListProps) {
  const totalKerugian = lines.reduce((sum, l) => sum + l.kerugian_per_baris, 0);
  const formatRupiah = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(n);

  if (lines.length === 0) {
    return (
      <div className="line-list-empty">
        <Package size={40} strokeWidth={1.5} style={{ color: 'var(--color-ink-faint)' }} />
        <p className="line-list-empty-text">Belum ada produk yang discan.</p>
        <p className="line-list-empty-hint">
          Scan barcode atau masukkan manual untuk menambah produk.
        </p>
      </div>
    );
  }

  return (
    <div className="line-list">
      <div className="line-list-header">
        <h3 className="line-list-title">
          Produk ({lines.length})
        </h3>
        {!locked && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onShowSummary}
          >
            <ListChecks size={14} strokeWidth={2} />
            Ringkasan
          </button>
        )}
      </div>

      <div className="line-list-items">
        {lines.map((line) => (
          <ProductLineCard
            key={line.id}
            line={line}
            locked={locked}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>

      <div className="line-list-total">
        <span className="line-list-total-label">Total Kerugian</span>
        <span className="line-list-total-value">{formatRupiah(totalKerugian)}</span>
      </div>

      {locked && (
        <div className="line-list-locked-notice">
          <span>Tahap 2 sudah diselesaikan. Data tidak dapat diubah.</span>
        </div>
      )}
    </div>
  );
}
