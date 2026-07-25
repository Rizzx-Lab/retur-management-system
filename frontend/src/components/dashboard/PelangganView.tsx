/**
 * PelangganView - Customer List Page
 *
 * Shows resolved customer names (nama_pelanggan_resolved) with stats.
 * Legacy entries (where nama_pelanggan_resolved is null) are flagged with "(legacy)" suffix
 * and a badge so users can distinguish them.
 *
 * Per customer-name-resolution.md:
 * - Customers are the non-store side of the resi label (recipient when sender is brand,
 *   or sender when recipient is brand)
 * - This view shows actual customers, not store names
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  BarChart,
  TrendingUp,
  TrendingDown,
  Minus,
  UserCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getPelangganList } from '../../services/dashboardApi';
import type { PelangganListResponse } from '../../types';

type Period = 'daily' | 'weekly' | 'monthly';

// Format rupiah helper
function formatRupiah(n: number): string {
  if (n === 0) return 'Rp 0';
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)}rb`;
  return `Rp ${n.toLocaleString('id-ID')}`;
}

// Legacy badge component
function LegacyBadge() {
  return (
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
      letterSpacing: '0.03em',
    }}>
      <AlertCircle size={10} />
      Data Lama
    </span>
  );
}

// Trend indicator component
function TrendIndicator({ direction, percentage }: { direction: string; percentage: number }) {
  const isUp = direction === 'up';
  const isDown = direction === 'down';
  const color = isUp ? 'var(--color-danger)' : isDown ? 'var(--color-success)' : 'var(--color-ink-muted)';
  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      color,
      fontSize: '13px',
      fontWeight: 600,
    }}>
      <Icon size={14} />
      {percentage.toFixed(1)}%
    </span>
  );
}

// Stats card component
function PelangganStatCard({
  icon,
  label,
  value,
  subtext,
  accentColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtext?: string;
  accentColor: string;
}) {
  return (
    <div style={{
      background: 'white',
      borderRadius: '12px',
      border: '1px solid var(--color-border)',
      padding: '20px 24px',
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
    }}>
      <div style={{
        width: '48px',
        height: '48px',
        borderRadius: '12px',
        background: accentColor === 'primary' ? 'var(--color-primary-tint)' : 'rgba(80, 95, 118, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: accentColor === 'primary' ? 'var(--color-primary)' : 'var(--color-secondary)',
        flexShrink: 0,
      }}>
        {icon}
      </div>
      <div>
        <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' }}>
          {label}
        </p>
        <p style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
          {value}
        </p>
        {subtext && <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>{subtext}</p>}
      </div>
    </div>
  );
}

export function PelangganView() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PelangganListResponse | null>(null);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Period>('monthly');
  const [hasLegacyData, setHasLegacyData] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Calculate aggregate stats from loaded data
  const stats = {
    totalPelanggan: data?.total ?? 0,
    totalPaket: data?.data.reduce((sum, p) => sum + p.paket_count, 0) ?? 0,
    totalKerugian: data?.data.reduce((sum, p) => sum + p.total_kerugian, 0) ?? 0,
    avgRetur: data && data.total > 0
      ? (data.data.reduce((sum, p) => sum + p.paket_count, 0) / data.data.length).toFixed(1)
      : '0',
  };

  const load = useCallback(async (q = search, p = period, page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const result = await getPelangganList({
        search: q || undefined,
        period: p,
        page,
        per_page: 20,
      });
      setData(result);
      setHasLegacyData(result.has_legacy_data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data pelanggan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(val, period, 1), 300);
  }

  function handlePeriodChange(newPeriod: Period) {
    setPeriod(newPeriod);
    load(search, newPeriod, 1);
  }

  function handlePageChange(newPage: number) {
    load(search, period, newPage);
  }

  return (
    <div style={{ padding: '24px' }}>
      {/* Page Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-primary)', margin: '0 0 8px' }}>
          Daftar Pelanggan
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>
          Pantau pelanggan berdasarkan data retur yang telah diproses.
          {hasLegacyData && (
            <span style={{ marginLeft: '8px', color: '#d97706' }}>
              (<AlertCircle size={12} style={{ verticalAlign: 'middle' }} /> Sebagian data lama mungkin tidak akurat)
            </span>
          )}
        </p>
      </div>

      {/* Stats Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '16px',
        marginBottom: '24px',
      }}>
        <PelangganStatCard
          icon={<UserCircle size={24} />}
          label="Total Pelanggan"
          value={stats.totalPelanggan.toLocaleString('id-ID')}
          subtext="Pelanggan berbeda"
          accentColor="primary"
        />
        <PelangganStatCard
          icon={<BarChart size={24} />}
          label="Total Paket"
          value={stats.totalPaket.toLocaleString('id-ID')}
          subtext="Semua periode"
          accentColor="secondary"
        />
        <PelangganStatCard
          icon={<TrendingUp size={24} />}
          label="Total Kerugian"
          value={formatRupiah(stats.totalKerugian)}
          accentColor="danger"
        />
        <PelangganStatCard
          icon={<UserCircle size={24} />}
          label="Rata-rata Retur"
          value={`${stats.avgRetur}`}
          subtext="per pelanggan"
          accentColor="secondary"
        />
      </div>

      {/* Legacy Data Notice */}
      {hasLegacyData && (
        <div style={{
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '8px',
          padding: '12px 16px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}>
          <AlertCircle size={20} style={{ color: '#d97706', flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#92400e', margin: '0 0 2px' }}>
              Data Lama Terdeteksi
            </p>
            <p style={{ fontSize: '12px', color: '#d97706', margin: 0 }}>
              Beberapa pelanggan ditampilkan dengan label "Data Lama" — ini berarti nama mereka diambil dari
              sistem lama sebelum resolusi otomatis dinyalakan. Data baru akan otomatis menggunakan nama
              pelanggan yang benar.
            </p>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
      }}>
        {/* Controls Bar */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: 'var(--color-surface-sunken)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Daftar Pelanggan
            </h3>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {data?.total ?? 0} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Period Filter */}
            <div style={{ display: 'flex', gap: '4px' }}>
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <button
                  key={p}
                  onClick={() => handlePeriodChange(p)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: period === p ? 'var(--color-primary)' : 'var(--color-border)',
                    background: period === p ? 'var(--color-primary-tint)' : 'white',
                    color: period === p ? 'var(--color-primary)' : 'var(--color-ink)',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
            </div>

            {/* Search */}
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                placeholder="Cari nama pelanggan..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '220px',
                  outline: 'none',
                  background: 'white',
                }}
              />
            </div>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>
            {error}
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" />
            <span>Memuat data pelanggan...</span>
          </div>
        ) : data && data.data.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <UserCircle size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
            <p>Belum ada data pelanggan.</p>
          </div>
        ) : (
          <>
            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ background: 'var(--color-surface-sunken)', borderBottom: '1px solid var(--color-border)' }}>
                    <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', width: '35%' }}>Nama Pelanggan</th>
                    <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Paket</th>
                    <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Kerugian</th>
                    <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Rata-rata</th>
                    <th style={{ textAlign: 'center', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Trend</th>
                    <th style={{ textAlign: 'center', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.data.map((pelanggan, index) => (
                    <tr
                      key={`${pelanggan.name}-${index}`}
                      style={{ borderBottom: '1px solid var(--color-border)', background: 'white' }}
                    >
                      <td style={{ padding: '12px 24px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            background: pelanggan.is_legacy ? 'rgba(245, 158, 11, 0.15)' : 'var(--color-primary-tint)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: pelanggan.is_legacy ? '#d97706' : 'var(--color-primary)',
                            fontWeight: 700,
                            fontSize: '14px',
                            flexShrink: 0,
                          }}>
                            {pelanggan.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontWeight: 600, color: 'var(--color-ink)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {pelanggan.is_legacy ? pelanggan.original_name || pelanggan.name : pelanggan.name}
                              </span>
                              {pelanggan.is_legacy && <LegacyBadge />}
                            </div>
                            {pelanggan.is_legacy && (
                              <span style={{ fontSize: '11px', color: 'var(--color-ink-muted)' }}>
                                ({pelanggan.name})
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 24px', textAlign: 'right', fontWeight: 600, color: 'var(--color-primary)' }}>
                        {pelanggan.paket_count.toLocaleString('id-ID')}
                      </td>
                      <td style={{ padding: '12px 24px', textAlign: 'right', fontWeight: 600, color: 'var(--color-danger)' }}>
                        {formatRupiah(pelanggan.total_kerugian)}
                      </td>
                      <td style={{ padding: '12px 24px', textAlign: 'right', color: 'var(--color-ink-muted)' }}>
                        {formatRupiah(pelanggan.avg_kerugian)}
                      </td>
                      <td style={{ padding: '12px 24px', textAlign: 'center' }}>
                        <TrendIndicator direction={pelanggan.trend_direction} percentage={pelanggan.trend_percentage} />
                      </td>
                      <td style={{ padding: '12px 24px', textAlign: 'center' }}>
                        <button
                          onClick={() => navigate(`/dashboard/pelanggan/${encodeURIComponent(pelanggan.name)}`)}
                          style={{
                            padding: '8px',
                            borderRadius: '6px',
                            border: '1px solid var(--color-border)',
                            background: 'var(--color-surface-sunken)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--color-primary)',
                            transition: 'all 0.15s',
                          }}
                          title="Lihat Detail"
                        >
                          <BarChart size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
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
                Menampilkan {data?.data.length ?? 0} dari {data?.total ?? 0} data
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => handlePageChange((data?.current_page ?? 1) - 1)}
                  disabled={(data?.current_page ?? 1) <= 1}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: (data?.current_page ?? 1) <= 1 ? 'not-allowed' : 'pointer',
                    opacity: (data?.current_page ?? 1) <= 1 ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '13px',
                  }}
                >
                  <ChevronLeft size={16} />
                  Prev
                </button>
                <span style={{ fontSize: '13px', color: 'var(--color-ink)', padding: '0 8px' }}>
                  Halaman {data?.current_page ?? 1} / {data?.last_page ?? 1}
                </span>
                <button
                  onClick={() => handlePageChange((data?.current_page ?? 1) + 1)}
                  disabled={(data?.current_page ?? 1) >= (data?.last_page ?? 1)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: (data?.current_page ?? 1) >= (data?.last_page ?? 1) ? 'not-allowed' : 'pointer',
                    opacity: (data?.current_page ?? 1) >= (data?.last_page ?? 1) ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '13px',
                  }}
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
