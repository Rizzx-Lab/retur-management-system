/**
 * PelangganDetailView - Detail page for a single customer (pelanggan)
 *
 * Shows:
 *   - Customer profile card (name, legacy badge if applicable)
 *   - Stats cards (total paket, kerugian, trend)
 *   - Associated packages table
 */

import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Package,
  TrendingUp,
  TrendingDown,
  UserCircle,
  AlertCircle,
} from 'lucide-react';
import { getPelangganDetail } from '../../services/dashboardApi';
import { PaketDetailModal } from './PaketDetailModal';
import { formatDate } from '../../utils/dateUtils';
import type {
  PelangganStats,
  PelangganPaketItem,
} from '../../types';

// Format rupiah helper
function formatRupiah(n: number): string {
  if (n === 0) return 'Rp 0';
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)}rb`;
  return `Rp ${n.toLocaleString('id-ID')}`;
}

// Status badge component
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; color: string; label: string }> = {
    draft: { bg: '#f3f4f6', color: '#6b7280', label: 'Draft' },
    tahap1_completed: { bg: '#fef3c7', color: '#92400e', label: 'Tahap 1' },
    tahap2_completed: { bg: '#dbeafe', color: '#1e40af', label: 'Tahap 2' },
    synced: { bg: '#d1fae5', color: '#065f46', label: 'Synced' },
  };
  const s = config[status] ?? config.draft;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 10px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 600,
        background: s.bg,
        color: s.color,
      }}
    >
      {s.label}
    </span>
  );
}

export function PelangganDetailView() {
  const { pelangganId } = useParams<{ pelangganId: string }>();
  const navigate = useNavigate();

  // Decode the customer name from URL parameter
  const customerName = pelangganId ? decodeURIComponent(pelangganId) : '';

  // Detail data
  const [customer, setCustomer] = useState<{ name: string; original_name: string; is_legacy: boolean } | null>(null);
  const [stats, setStats] = useState<PelangganStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Paket list
  const [pakets, setPakets] = useState<PelangganPaketItem[]>([]);
  const [paketsLoading, setPaketsLoading] = useState(true);
  const [paketPage, setPaketPage] = useState(1);
  const [paketLastPage, setPaketLastPage] = useState(1);
  const [paketTotal, setPaketTotal] = useState(0);

  // Paket detail modal
  const [selectedPaketId, setSelectedPaketId] = useState<string | null>(null);

  // Load customer info + stats
  useEffect(() => {
    async function loadInitial() {
      if (!customerName) return;
      setLoading(true);
      setError(null);
      try {
        const data = await getPelangganDetail(customerName);
        setCustomer(data.customer);
        setStats(data.stats);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Gagal memuat data pelanggan.');
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, [customerName]);

  // Load paket list
  const loadPakets = useCallback(async (page = 1) => {
    if (!customerName) return;
    setPaketsLoading(true);
    try {
      const data = await getPelangganDetail(customerName, { page, per_page: 10 });
      setPakets(data.pakets);
      setPaketPage(data.paket_pagination.current_page);
      setPaketLastPage(data.paket_pagination.last_page);
      setPaketTotal(data.paket_pagination.total);
    } catch {
      setPakets([]);
    } finally {
      setPaketsLoading(false);
    }
  }, [customerName]);

  useEffect(() => {
    if (customerName) loadPakets(1);
  }, [customerName, loadPakets]);

  // Loading state
  if (loading) {
    return (
      <div style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px', gap: '12px', color: 'var(--color-ink-muted)' }}>
          <div className="spinner" style={{ width: '32px', height: '32px' }} />
          <span>Memuat data pelanggan...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !customer || !stats) {
    return (
      <div style={{ padding: '24px' }}>
        <div style={{
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          padding: '24px',
        }}>
          <div style={{ color: 'var(--color-danger)' }}>
            {error || 'Pelanggan tidak ditemukan.'}
          </div>
          <button
            onClick={() => navigate('/dashboard/pelanggan')}
            style={{
              marginTop: '16px',
              padding: '8px 16px',
              borderRadius: '6px',
              border: '1px solid var(--color-border)',
              background: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ChevronLeft size={18} />
            Kembali ke Daftar Pelanggan
          </button>
        </div>
      </div>
    );
  }

  const displayName = customer.is_legacy ? customer.original_name : customer.name;

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
        <button
          onClick={() => navigate('/dashboard/pelanggan')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            background: 'none',
            border: 'none',
            color: 'var(--color-ink-muted)',
            cursor: 'pointer',
            fontSize: '14px',
            padding: '4px 0',
          }}
        >
          <ChevronLeft size={18} />
          Daftar Pelanggan
        </button>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '14px' }}>
          {displayName}
        </span>
        {customer.is_legacy && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 8px',
            borderRadius: '999px',
            fontSize: '10px',
            fontWeight: 700,
            background: 'rgba(245, 158, 11, 0.15)',
            color: '#d97706',
            textTransform: 'uppercase',
          }}>
            <AlertCircle size={10} />
            Data Lama
          </span>
        )}
      </div>

      {/* Legacy Notice */}
      {customer.is_legacy && (
        <div style={{
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '8px',
          padding: '12px 16px',
          marginBottom: '24px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}>
          <AlertCircle size={20} style={{ color: '#d97706', flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#92400e', margin: '0 0 2px' }}>
              Data dari Sistem Lama
            </p>
            <p style={{ fontSize: '12px', color: '#d97706', margin: 0 }}>
              Nama pelanggan ini berasal dari sistem lama sebelum resolusi otomatis dinyalakan.
              Mungkin nama yang tampil adalah nama toko/brand, bukan nama pelanggan sebenarnya.
            </p>
          </div>
        </div>
      )}

      {/* Bento Header Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Customer Profile Card */}
        <div style={{
          gridColumn: 'span 4',
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          padding: '32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}>
          <div style={{
            width: '80px',
            height: '80px',
            marginBottom: '16px',
            borderRadius: '50%',
            background: customer.is_legacy ? 'rgba(245, 158, 11, 0.15)' : 'var(--color-primary-tint)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: customer.is_legacy ? '#d97706' : 'var(--color-primary)',
          }}>
            <UserCircle size={48} />
          </div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 700, color: 'var(--color-primary)', margin: '0 0 8px', wordBreak: 'break-word' }}>
            {displayName}
          </h2>
          {customer.is_legacy && (
            <p style={{ fontSize: '11px', color: 'var(--color-ink-muted)', margin: '0 0 8px' }}>
              ({customer.name})
            </p>
          )}
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 12px',
            background: 'var(--color-primary-tint)',
            color: 'var(--color-primary)',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            {customer.is_legacy ? 'Legacy Data' : 'Active Customer'}
          </span>
        </div>

        {/* Stats: Total Paket */}
        <div style={{
          gridColumn: 'span 4',
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'var(--color-surface-sunken)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}>
              <Package size={20} />
            </div>
            <span style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
              fontWeight: 600,
              color: stats.trend_direction === 'up' ? 'var(--color-danger)' : 'var(--color-success)',
            }}>
              {stats.trend_direction === 'up' ? <TrendingUp size={14} /> : stats.trend_direction === 'down' ? <TrendingDown size={14} /> : null}
              {stats.trend_percentage}%
            </span>
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' }}>
              Total Paket
            </p>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {stats.all_time_paket.toLocaleString()}
            </p>
            <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>
              {formatRupiah(stats.all_time_kerugian)} total kerugian
            </p>
          </div>
        </div>

        {/* Stats: Avg Kerugian */}
        <div style={{
          gridColumn: 'span 4',
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-danger)',
            }}>
              <TrendingDown size={20} />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' }}>
              Rata-rata Kerugian
            </p>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-danger)', margin: 0 }}>
              {formatRupiah(stats.avg_kerugian)}
            </p>
            <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>
              per paket retur
            </p>
          </div>
        </div>
      </div>

      {/* Paket Table Section */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
      }}>
        {/* Table Header */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--color-surface-sunken)',
        }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
            Daftar Paket
          </h3>
          <span style={{ fontSize: '13px', color: 'var(--color-ink-muted)' }}>
            {paketTotal} total paket
          </span>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)', borderBottom: '1px solid var(--color-border)' }}>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ID Paket</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>No. Resi</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Platform</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tanggal</th>
                <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kerugian</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {paketsLoading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                    <div className="spinner" style={{ width: '24px', height: '24px', margin: '0 auto' }} />
                  </td>
                </tr>
              ) : pakets.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                    Belum ada paket untuk pelanggan ini.
                  </td>
                </tr>
              ) : (
                pakets.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '12px 24px', color: 'var(--color-primary)', fontWeight: 600, fontFamily: 'monospace', fontSize: '12px' }}>
                      #{p.id.toString().slice(0, 8)}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink)', fontFamily: 'monospace', fontSize: '12px', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.no_resi || '—'}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink)' }}>
                      {p.brand ?? '—'}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink)' }}>
                      {p.platform ?? '—'}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink-muted)' }}>
                      {formatDate(p.scan_date)}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-danger)', fontWeight: 600, textAlign: 'right' }}>
                      {formatRupiah(p.kerugian)}
                    </td>
                    <td style={{ padding: '12px 24px' }}>
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{
          padding: '12px 24px',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--color-surface-sunken)',
        }}>
          <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>
            Menampilkan {pakets.length} dari {paketTotal} data
          </p>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                background: 'white',
                cursor: paketPage <= 1 ? 'not-allowed' : 'pointer',
                opacity: paketPage <= 1 ? 0.5 : 1,
              }}
              disabled={paketPage <= 1}
              onClick={() => loadPakets(paketPage - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ padding: '8px 12px', fontSize: '14px', fontWeight: 500 }}>
              {paketPage} / {paketLastPage}
            </span>
            <button
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                background: 'white',
                cursor: paketPage >= paketLastPage ? 'not-allowed' : 'pointer',
                opacity: paketPage >= paketLastPage ? 0.5 : 1,
              }}
              disabled={paketPage >= paketLastPage}
              onClick={() => loadPakets(paketPage + 1)}
            >
              <TrendingUp size={16} style={{ transform: 'rotate(90deg)' }} />
            </button>
          </div>
        </div>

        {/* Detail Paket Modal */}
        {selectedPaketId && (
          <PaketDetailModal
            paketId={selectedPaketId}
            onClose={() => setSelectedPaketId(null)}
          />
        )}
      </div>
    </div>
  );
}
