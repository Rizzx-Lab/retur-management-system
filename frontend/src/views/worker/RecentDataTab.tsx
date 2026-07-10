/**
 * RecentDataTab — Real-time Entry List (Material Design 3)
 * Matches the worker app UI design with live sync indicator
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRecentEntries, deletePaket, type RecentEntry } from '../../services/resiApi';
import { EntryDetailSheet } from './EntryDetailSheet';

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

// Get ekspedisi icon based on courier name
function getEkspedisiIcon(ekspedisiName: string): string {
  const name = (ekspedisiName || '').toLowerCase();

  if (name.includes('jne')) return 'local_shipping';
  if (name.includes('j&t') || name.includes('jnt')) return 'package_2';
  if (name.includes('sicepat')) return 'shuttle';
  if (name.includes('anteraja') || name.includes('anter')) return 'shuttle';
  if (name.includes('pos')) return 'mail';
  if (name.includes('tiki')) return 'inventory';
  if (name.includes(' Ninja') || name.includes('ninja')) return 'flash_on';

  // Default package icon
  return 'box';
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

  // Calculate today's entries count
  const todayCount = entries.filter(entry => {
    const entryDate = new Date(entry.tanggal);
    const today = new Date();
    return (
      entryDate.getDate() === today.getDate() &&
      entryDate.getMonth() === today.getMonth() &&
      entryDate.getFullYear() === today.getFullYear()
    );
  }).length;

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
      {/* Header with Live Indicator */}
      <header className="recent-header">
        <div className="recent-header__title-group">
          <h1 className="recent-header__title">Terbaru</h1>
          <div className="recent-header__live-indicator">
            <span className="recent-header__live-dot" />
            <span className="recent-header__live-text">SINKRONISASI REAL-TIME</span>
          </div>
        </div>
      </header>

      {/* Summary Card */}
      <section className="recent-summary">
        <div className="recent-summary__card">
          <div className="recent-summary__info">
            <span className="recent-summary__label">TOTAL SCAN HARI INI</span>
            <span className="recent-summary__count">{todayCount}</span>
          </div>
          <div className="recent-summary__icon">
            <span className="material-symbols-outlined">inventory_2</span>
          </div>
        </div>
      </section>

      {/* Section Title */}
      <section className="recent-section-title">
        <h2 className="recent-section-title__text">RIWAYAT SCAN TERAKHIR</h2>
      </section>

      {error && (
        <div className="recent-error">
          <span>{error}</span>
          <button type="button" className="retry-btn" onClick={loadEntries}>
            <span className="material-symbols-outlined">refresh</span>
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="recent-list">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="recent-card recent-card--skeleton">
              <div className="recent-card__icon-skeleton" />
              <div className="recent-card__content-skeleton">
                <div className="skeleton-line skeleton-line--title" />
                <div className="skeleton-line skeleton-line--sub" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && entries.length === 0 && !error && (
        <div className="recent-empty">
          <div className="recent-empty__icon">
            <span className="material-symbols-outlined">inventory_2</span>
          </div>
          <h3 className="recent-empty__title">Belum ada data</h3>
          <p className="recent-empty__text">
            Data scan akan muncul di sini setelah worker menginput resi.
          </p>
          <button
            type="button"
            className="recent-empty__btn"
            onClick={() => navigate('/worker/scan')}
          >
            <span className="material-symbols-outlined">qr_code_scanner</span>
            Scan Resi Sekarang
          </button>
        </div>
      )}

      {/* Entry List */}
      {!loading && entries.length > 0 && (
        <div className="recent-list">
          {entries.map(entry => {
            const receiptNo = entry.nomor_resi ?? '—';
            const courier = entry.ekspedisi?.value ?? '—';
            const storeCode = entry.kode_toko ?? '—';
            const time = formatTime(entry.tanggal);
            const customerName = entry.nama_penerima ?? '—';
            const icon = getEkspedisiIcon(courier);

            return (
              <button
                key={entry.paket_retur_id}
                type="button"
                className="recent-card"
                onClick={() => handleDetail(entry)}
              >
                <div className="recent-card__icon">
                  <span className="material-symbols-outlined">{icon}</span>
                </div>

                <div className="recent-card__content">
                  <div className="recent-card__header">
                    <h3 className="recent-card__name">{customerName}</h3>
                    <span className="recent-card__time">{time}</span>
                  </div>

                  <div className="recent-card__meta">
                    <span className="recent-card__courier">{courier}</span>
                    <span className="recent-card__separator">•</span>
                    <span className="recent-card__code">{receiptNo}</span>
                  </div>

                  <div className="recent-card__status">
                    <span className="material-symbols-outlined recent-card__status-icon">check_circle</span>
                    <span className="recent-card__status-text">BERHASIL DITERIMA</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom spacing for nav bar */}
      <div className="recent-bottom-spacer" />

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
