/**
 * PlatformDetailView - Detail page for a single platform
 *
 * Shows:
 *   - Platform profile card (logo, name, badge)
 *   - Stats cards (total retur, avg/hari, trend)
 *   - Trend chart (filterable by period)
 *   - Associated packages table
 */

import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Package,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Calendar,
  Eye,
  Search,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  getPlatformDetail,
  type PlatformDetailResponse,
} from '../../services/dashboardApi';
import {
  listPaket,
  type PaketListRow,
} from '../../services/paketApi';
import { PaketDetailModal } from './PaketDetailModal';
import { formatDate } from '../../utils/dateUtils';

type Period = 'daily' | 'weekly' | 'monthly';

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

export function PlatformDetailView() {
  const { platformId } = useParams<{ platformId: string }>();
  const navigate = useNavigate();
  const id = Number(platformId);

  // Detail data - split into stats (load once) and trend (reload on period change)
  const [platform, setPlatform] = useState<PlatformDetailResponse['platform'] | null>(null);
  const [stats, setStats] = useState<PlatformDetailResponse['stats'] | null>(null);
  const [trend, setTrend] = useState<PlatformDetailResponse['trend']>([]);
  const [loading, setLoading] = useState(true);
  const [trendLoading, setTrendLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>('monthly');

  // Paket list
  const [pakets, setPakets] = useState<PaketListRow[]>([]);
  const [paketsLoading, setPaketsLoading] = useState(true);
  const [paketPage, setPaketPage] = useState(1);
  const [paketLastPage, setPaketLastPage] = useState(1);
  const [paketTotal, setPaketTotal] = useState(0);
  const [paketSearch, setPaketSearch] = useState('');

  // Paket detail modal
  const [selectedPaketId, setSelectedPaketId] = useState<string | null>(null);

  // Load platform info + stats (once on mount)
  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        // Load with monthly as default, we just need platform info and initial stats
        const data = await getPlatformDetail(id, 'monthly');
        setPlatform(data.platform);
        setStats(data.stats);
        setTrend(data.trend);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Gagal memuat data.');
      } finally {
        setLoading(false);
      }
    }
    if (id) loadInitial();
  }, [id]);

  // Load trend when period changes (only trend, not the whole page)
  useEffect(() => {
    async function loadTrend() {
      setTrendLoading(true);
      try {
        const data = await getPlatformDetail(id, period);
        setTrend(data.trend);
      } catch {
        // Silent fail for trend
        setTrend([]);
      } finally {
        setTrendLoading(false);
      }
    }
    if (id) loadTrend();
  }, [id, period]);

  // Load paket list
  const loadPakets = useCallback(async (page = 1, search = '') => {
    setPaketsLoading(true);
    try {
      const data = await listPaket({
        platform_id: id,
        page,
        per_page: 10,
        search: search || undefined,
      });
      setPakets(data.data);
      setPaketPage(data.current_page);
      setPaketLastPage(data.last_page);
      setPaketTotal(data.total);
    } catch {
      // Silent fail for paket list
      setPakets([]);
    } finally {
      setPaketsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadPakets(1, '');
  }, [id, loadPakets]);

  const handleSearch = (val: string) => {
    setPaketSearch(val);
    loadPakets(1, val);
  };

  // Loading state
  if (loading) {
    return (
      <div className="dash-main" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px', gap: '12px', color: 'var(--color-ink-muted)' }}>
          <div className="spinner" style={{ width: '32px', height: '32px' }} />
          <span>Memuat data platform...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !platform || !stats) {
    return (
      <div className="dash-main" style={{ padding: '24px' }}>
        <div className="dash-error">
          {error || 'Platform tidak ditemukan.'}
          <br />
          <button
            className="dashboard-btn dashboard-btn--secondary"
            onClick={() => navigate('/dashboard/platform')}
            style={{ marginTop: '16px' }}
          >
            <ChevronLeft size={18} />
            Kembali ke Platform
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <button
          onClick={() => navigate('/dashboard/platform')}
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
          Expedition List
        </button>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '14px' }}>{platform.nama} Detail</span>
      </div>

      {/* Bento Header Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Platform Profile Card */}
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
            padding: '12px',
            background: 'white',
            borderRadius: '12px',
            border: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {platform.logo_url ? (
              <img src={platform.logo_url} alt={platform.nama} style={{ maxWidth: '100%', maxHeight: '100%' }} />
            ) : (
              <span style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-primary)' }}>
                {platform.nama.substring(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-primary)', margin: '0 0 8px' }}>
            {platform.nama}
          </h2>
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
            Active Partner
          </span>
        </div>

        {/* Stats: Total Retur */}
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
              {stats.trend_direction === 'up' ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {stats.trend_percentage}%
            </span>
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' }}>
              Total Retur
            </p>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {stats.total_paket.toLocaleString()}
            </p>
            <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>
              {formatRupiah(stats.total_kerugian)} kerugian
            </p>
          </div>
        </div>

        {/* Stats: Avg Per Hari */}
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
              background: 'rgba(80, 95, 118, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-secondary)',
            }}>
              <Calendar size={20} />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' }}>
              Rata-rata Retur/Hari
            </p>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-secondary)', margin: 0 }}>
              {stats.avg_per_hari}
            </p>
            <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>
              Paket per hari (bulan ini)
            </p>
          </div>
        </div>
      </div>

      {/* Trend Chart Section */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        padding: '24px',
        marginBottom: '24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Return Volume Trend
            </h3>
            <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>
              Trend retur per {period === 'daily' ? 'hari' : period === 'weekly' ? 'minggu' : 'bulan'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
              <button
                key={p}
                className={`dashboard-btn dashboard-btn--ghost${period === p ? ' dashboard-btn--active' : ''}`}
                onClick={() => setPeriod(p)}
              >
                {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
              </button>
            ))}
          </div>
        </div>

        {trendLoading ? (
          <div style={{ height: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="spinner" style={{ width: '24px', height: '24px' }} />
          </div>
        ) : trend.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="period_label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: unknown) => [`${v} paket`, 'Jumlah']} />
              <Bar dataKey="count" fill="var(--color-primary)" name="Jumlah Paket" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div style={{
            height: '250px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            background: 'var(--color-surface-sunken)',
            borderRadius: '8px',
            border: '1px dashed var(--color-border)',
          }}>
            <BarChart3 size={48} style={{ color: 'var(--color-ink-muted)' }} />
            <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>Belum ada data untuk periode ini.</p>
          </div>
        )}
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
            Associated Packages
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                placeholder="Filter by ID..."
                value={paketSearch}
                onChange={(e) => handleSearch(e.target.value)}
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '200px',
                  outline: 'none',
                  background: 'white',
                }}
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)', borderBottom: '1px solid var(--color-border)' }}>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Package ID</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tanggal</th>
                <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kerugian</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</th>
                <th style={{ textAlign: 'center', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {paketsLoading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                    <div className="spinner" style={{ width: '24px', height: '24px', margin: '0 auto' }} />
                  </td>
                </tr>
              ) : pakets.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                    Belum ada paket untuk platform ini.
                  </td>
                </tr>
              ) : (
                pakets.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '12px 24px', color: 'var(--color-primary)', fontWeight: 600, fontFamily: 'monospace', fontSize: '12px' }}>
                      #{p.id.toString().slice(0, 8)}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink)' }}>
                      {p.brand ?? '—'}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-ink-muted)' }}>
                      {formatDate(p.tanggal)}
                    </td>
                    <td style={{ padding: '12px 24px', color: 'var(--color-danger)', fontWeight: 600, textAlign: 'right' }}>
                      {formatRupiah(p.total_kerugian ?? 0)}
                    </td>
                    <td style={{ padding: '12px 24px' }}>
                      <StatusBadge status={p.status} />
                    </td>
                    <td style={{ padding: '12px 24px', textAlign: 'center' }}>
                      <button
                        className="dashboard-btn-icon"
                        title="Lihat detail"
                        onClick={() => setSelectedPaketId(String(p.id))}
                      >
                        <Eye size={18} />
                      </button>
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
            Showing {pakets.length} of {paketTotal} entries
          </p>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              className="dashboard-pagination__btn"
              disabled={paketPage <= 1}
              onClick={() => loadPakets(paketPage - 1, paketSearch)}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ padding: '8px 12px', fontSize: '14px', fontWeight: 500 }}>
              {paketPage} / {paketLastPage}
            </span>
            <button
              className="dashboard-pagination__btn"
              disabled={paketPage >= paketLastPage}
              onClick={() => loadPakets(paketPage + 1, paketSearch)}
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
