/**
 * RecentDataTab — 24-Hour Entry List for Edit/Delete
 * Per design-system.md Section 9: no emoji in empty states, no exclamation points
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Package, Scan } from 'lucide-react';
import { getRecentEntries, deletePaket, type RecentEntry } from '../../services/resiApi';
import { EntryDetailSheet } from './EntryDetailSheet';

function formatRelativeTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) return 'baru saja';
    if (diffMin < 60) return `${diffMin}m lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}j lalu`;
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export function RecentDataTab() {
  const navigate = useNavigate();

  const [entries, setEntries] = useState<RecentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedEntry, setSelectedEntry] = useState<RecentEntry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RecentEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getRecentEntries();
      if (!result.success) {
        setError('Gagal memuat data.');
        return;
      }
      const sorted = [...(result.entries ?? [])].sort(
        (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
      );
      setEntries(sorted);
    } catch {
      setError('Gagal memuat data. Coba refresh.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleDetail = useCallback((entry: RecentEntry) => {
    setSelectedEntry(entry);
    setSheetOpen(true);
  }, []);

  const handleEdit = useCallback((entry: RecentEntry) => {
    navigate(`/worker/review/${entry.paket_retur_id}`);
  }, [navigate]);

  const handleDeleteRequest = useCallback((entry: RecentEntry) => {
    setDeleteTarget(entry);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;

    const prev = [...entries];
    setEntries(prev => prev.filter(e => e.paket_retur_id !== deleteTarget.paket_retur_id));
    setDeleting(true);

    try {
      const result = await deletePaket(deleteTarget.paket_retur_id);
      if (!result.success) {
        setEntries(prev);
        setError(result.message ?? 'Gagal menghapus.');
      }
    } catch {
      setEntries(prev);
      setError('Gagal terhubung ke server.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }, [deleteTarget, entries]);

  const handleDeleteCancel = useCallback(() => {
    setDeleteTarget(null);
  }, []);

  const handleSheetClose = useCallback(() => {
    setSheetOpen(false);
    setSelectedEntry(null);
  }, []);

  return (
    <div className="recent-tab">
      <header className="recent-tab__header">
        <h1 className="recent-tab__title">Data 24 Jam Terakhir</h1>
        <p className="recent-tab__subtitle">
          {entries.length === 0 && !loading
            ? 'Belum ada data input hari ini'
            : `${entries.length} paket`}
        </p>
      </header>

      {error && (
        <div className="recent-tab__error">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={loadEntries}>
            <RefreshCw size={14} strokeWidth={2} />
          </button>
        </div>
      )}

      {loading && (
        <div className="recent-tab__list">
          {[1, 2, 3].map(i => (
            <div key={i} className="recent-card recent-card--skeleton">
              <div className="skeleton-line skeleton-line--title" />
              <div className="skeleton-line skeleton-line--sub" />
              <div className="recent-card__actions-skeleton">
                <div className="skeleton-chip" />
                <div className="skeleton-chip" />
                <div className="skeleton-chip skeleton-chip--danger" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && entries.length === 0 && !error && (
        <div className="recent-tab__empty">
          <Package size={48} strokeWidth={1.5} style={{ color: 'var(--color-ink-faint)' }} />
          <p className="recent-tab__empty-title">Belum ada data</p>
          <p className="recent-tab__empty-hint">
            Data yang diinput dalam 24 jam terakhir akan muncul di sini.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/worker/scan')}
          >
            <Scan size={16} strokeWidth={2} />
            Scan Resi Sekarang
          </button>
        </div>
      )}

      {!loading && entries.length > 0 && (
        <div className="recent-tab__list">
          {entries.map(entry => {
            const receiptNo = entry.nomor_resi ?? '—';
            const courier = entry.ekspedisi?.value ?? '—';
            const storeCode = entry.kode_toko ?? '—';
            const time = formatTime(entry.tanggal);
            const relative = formatRelativeTime(entry.tanggal);

            return (
              <div key={entry.paket_retur_id} className="recent-card">
                <div className="recent-card__header">
                  <span className="recent-card__receipt">{receiptNo}</span>
                  <span className="recent-card__time">{relative}</span>
                </div>

                <div className="recent-card__sub">
                  {courier !== '—' && <span>{courier}</span>}
                  {storeCode !== '—' && <span>· {storeCode}</span>}
                  <span>· {time}</span>
                  {entry.status && (
                    <span className={`recent-card__status recent-card__status--${entry.status}`}>
                      {entry.status}
                    </span>
                  )}
                </div>

                <div className="recent-card__actions">
                  <button
                    type="button"
                    className="recent-card__btn recent-card__btn--detail"
                    onClick={() => handleDetail(entry)}
                    title="Lihat detail"
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    className="recent-card__btn recent-card__btn--edit"
                    onClick={() => handleEdit(entry)}
                    title="Koreksi data"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="recent-card__btn recent-card__btn--delete"
                    onClick={() => handleDeleteRequest(entry)}
                    title="Hapus entri"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEntry && (
        <EntryDetailSheet
          entry={selectedEntry}
          open={sheetOpen}
          onClose={handleSheetClose}
          onEdit={() => {
            handleSheetClose();
            navigate(`/worker/review/${selectedEntry.paket_retur_id}`);
          }}
        />
      )}

      {deleteTarget && (
        <div className="modal-overlay" onClick={handleDeleteCancel} role="dialog" aria-modal="true">
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Hapus Entri?</h2>
            </div>
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ margin: 0, color: 'var(--color-ink)', fontSize: '14px' }}>
                Yakin ingin menghapus resi <strong>{deleteTarget.nomor_resi ?? deleteTarget.paket_retur_id}</strong>?
              </p>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-ink-muted)' }}>
                Data tidak dapat dikembalikan setelah dihapus.
              </p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleDeleteCancel}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteConfirm}
                disabled={deleting}
              >
                {deleting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
