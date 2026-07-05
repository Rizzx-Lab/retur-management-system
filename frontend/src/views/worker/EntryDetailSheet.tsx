/**
 * EntryDetailSheet — Read-only detail view (bottom sheet)
 *
 * Shared between DateTab and RecentDataTab.
 */

import { X, Pencil } from 'lucide-react';
import type { RecentEntry } from '../../services/resiApi';

interface EntryDetailSheetProps {
  entry: RecentEntry;
  open: boolean;
  onClose: () => void;
  onEdit: () => void;
}

function formatDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function EntryDetailSheet({ entry, open, onClose, onEdit }: EntryDetailSheetProps) {
  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Detail Paket"
    >
      <div
        className="modal-content entry-detail-sheet"
        onClick={e => e.stopPropagation()}
      >
        <div className="entry-detail-sheet__handle" />

        <div className="entry-detail-sheet__header">
          <h2 className="entry-detail-sheet__title">Detail Paket</h2>
          <button
            type="button"
            className="entry-detail-sheet__close"
            onClick={onClose}
            aria-label="Tutup"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <div className="entry-detail-sheet__fields">
          <div className="entry-detail-row">
            <span className="entry-detail-label">No. Resi</span>
            <span className="entry-detail-value">{entry.nomor_resi ?? '—'}</span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Jenis Shipping</span>
            <span className="entry-detail-value">
              {entry.jenis_shipping?.value ?? '—'}
            </span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Kode Toko</span>
            <span className="entry-detail-value entry-detail-value--highlight">
              {entry.kode_toko ?? '—'}
            </span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Ekspedisi</span>
            <span className="entry-detail-value">{entry.ekspedisi?.value ?? '—'}</span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Platform</span>
            <span className="entry-detail-value">{entry.platform?.value ?? '—'}</span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Brand</span>
            <span className="entry-detail-value">{entry.brand?.value ?? '—'}</span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Waktu Input</span>
            <span className="entry-detail-value">{formatDateTime(entry.tanggal)}</span>
          </div>
          <div className="entry-detail-row">
            <span className="entry-detail-label">Status</span>
            <span className="entry-detail-value">
              {entry.tahap1_selesai ? 'Selesai Tahap 1' : 'Tahap 1 pending'}
              {entry.tahap2_selesai ? ' · Selesai Tahap 2' : ''}
            </span>
          </div>
        </div>

        <div className="entry-detail-sheet__actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Tutup
          </button>
          <button type="button" className="btn btn-primary" onClick={onEdit}>
            <Pencil size={14} strokeWidth={2} />
            Edit / Koreksi
          </button>
        </div>
      </div>
    </div>
  );
}
