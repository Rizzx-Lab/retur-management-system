/**
 * DashboardOverview - Summary cards + charts for Atasan dashboard
 * Redesigned with StackBlitz design (dark sidebar, green/teal theme)
 * All functionality preserved - only UI changed
 */

import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  ResponsiveContainer,
} from 'recharts';
import { getDashboardSummary, getKerugianTrend, getPlatformDistribution, getTopCustomers, getSyncStatus, triggerSyncSheets } from '../../services/dashboardApi';
import type {
  DashboardSummaryResponse,
  KerugianTrendResponse,
  PlatformDistributionResponse,
  TopCustomersResponse,
  SyncStatus,
  SyncReport,
} from '../../types';

function formatRupiah(n: number) {
  if (n === 0) return 'Rp 0';
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)}rb`;
  return `Rp ${n.toLocaleString('id-ID')}`;
}

type Period = 'daily' | 'weekly' | 'monthly';

export function DashboardOverview() {
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [trend, setTrend] = useState<KerugianTrendResponse | null>(null);
  const [platform, setPlatform] = useState<PlatformDistributionResponse | null>(null);
  const [topCustomers, setTopCustomers] = useState<TopCustomersResponse | null>(null);
  const [period, setPeriod] = useState<Period>('monthly');
  
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // ── LOAD DATA UTAMA ──
  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      getDashboardSummary(),
      getPlatformDistribution(),
      getTopCustomers(10),
      getSyncStatus().catch(() => null),
    ])
      .then(([s, p, c, sync]) => {
        setSummary(s);
        setPlatform(p);
        setTopCustomers(c);
        if (sync) setSyncStatus(sync as SyncStatus);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // ── LOAD CHART TREND ──
  useEffect(() => {
    if (loading) return;
    setChartLoading(true);
    getKerugianTrend({ period })
      .then((t) => setTrend(t))
      .catch(() => setTrend(null))
      .finally(() => setChartLoading(false));
  }, [period, loading]);

  const handlePeriodChange = (newPeriod: Period) => {
    if (newPeriod === period) return;
    setPeriod(newPeriod);
  };

  async function handleSyncSheets() {
    if (!syncStatus?.sheets_configured) return;
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const report: SyncReport = await triggerSyncSheets();
      if (report.not_configured) {
        setSyncError('Google Sheets belum dikonfigurasi.');
      } else if (report.success) {
        setSyncMessage(`${report.synced_count} rekord berhasil disinkronkan.`);
      } else {
        setSyncError(`Sinkronisasi selesai dengan ${report.failed_count} kegagalan.`);
      }
      const updated = await getSyncStatus().catch(() => null);
      if (updated) setSyncStatus(updated as SyncStatus);
    } catch (e: unknown) {
      setSyncError((e as Error).message || 'Gagal memicu sinkronisasi.');
    } finally {
      setSyncing(false);
    }
  }

  // ── RENDER LOADING ──
  if (loading) {
    return (
      <div className="dash-main" style={{ padding: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--color-ink-muted)' }}>
          <div className="spinner" style={{ width: '32px', height: '32px' }} />
          <span>Memuat data dashboard...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dash-main" style={{ padding: '24px' }}>
        <div className="dash-error">
          Gagal memuat data: {error}
          <br />
          <small>Pastikan backend Laravel berjalan di port 8000.</small>
        </div>
      </div>
    );
  }

  // ── RENDER DASHBOARD ──
  return (
    <div style={{ padding: '24px' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '24px' }}>
        <div>
          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
            AKTIVITAS HARI INI
          </p>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: '4px 0 0' }}>
            Ringkasan Operasional
          </h2>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button style={{
            padding: '8px 16px',
            background: 'white',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>calendar_today</span>
            16 Juli 2026
          </button>
          <button style={{
            padding: '8px 16px',
            background: 'var(--color-primary)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>download</span>
            Ekspor Laporan
          </button>
        </div>
      </div>

      {/* ── SUMMARY STATISTICS GRID ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Total Paket */}
        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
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
              <span className="material-symbols-outlined">package_2</span>
            </div>
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)' }}>Bulan ini</span>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
            Total Paket
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '4px' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)' }}>
              {summary?.total_paket ?? 0}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>Paket</span>
          </div>
        </div>

        {/* Total Kerugian */}
        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'rgba(181, 74, 61, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-danger)',
            }}>
              <span className="material-symbols-outlined">account_balance_wallet</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', color: 'var(--color-danger)', fontSize: '10px', fontWeight: 'bold' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '12px' }}>trending_down</span>
              NEW
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
            Total Kerugian
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '4px' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-danger)' }}>
              {formatRupiah(summary?.total_kerugian ?? 0)}
            </span>
          </div>
        </div>

        {/* Rata-rata per Paket */}
        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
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
              <span className="material-symbols-outlined">analytics</span>
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
            Rata-rata per Paket
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '4px' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-secondary)' }}>
              {formatRupiah(summary?.avg_kerugian_per_paket ?? 0)}
            </span>
          </div>
        </div>

        {/* Platform Aktif */}
        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'rgba(47, 145, 121, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}>
              <span className="material-symbols-outlined">bolt</span>
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
            Platform Aktif
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)' }}>
              {platform?.data.length ?? 0}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>Total Paket</span>
          </div>
        </div>
      </div>

      {/* ── GOOGLE SHEETS SYNC ── */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        overflow: 'hidden',
        position: 'relative',
        marginBottom: '24px',
      }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: '6px', height: '100%', background: '#F59E0B' }} />
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg fill="none" height="24" viewBox="0 0 24 24" width="24" xmlns="http://www.w3.org/2000/svg">
                <path d="M14 2H6C4.89 2 4 2.89 4 4V20C4 21.11 4.89 22 6 22H18C19.11 22 20 21.11 20 20V8L14 2Z" fill="#107C41"/>
                <path d="M14 2L20 8H14V2Z" fill="#33C481"/>
                <path d="M16.5 13H7.5V14.5H16.5V13Z" fill="white"/>
                <path d="M16.5 16H7.5V17.5H16.5V16Z" fill="white"/>
                <path d="M16.5 10H7.5V11.5H16.5V10Z" fill="white"/>
              </svg>
            </div>
            <div style={{ flex: 1 }}>
              <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
                Sinkronisasi Google Sheets
              </h4>
              <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>
                Hubungkan dashboard dengan sumber data operasional utama Anda.
              </p>
            </div>
            <span style={{
              padding: '4px 12px',
              background: '#fef3c7',
              color: '#856404',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#F59E0B' }} />
              {!syncStatus?.sheets_configured ? 'Belum Dikonfigurasi' : syncStatus.eligible_now > 0 ? `${syncStatus.eligible_now} rekord menunggu` : 'Semua terkini'}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }}>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
                Belum Pernah Sync
              </p>
              <p style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 600, color: 'var(--color-ink)', margin: '4px 0 0' }}>
                {syncStatus?.never_synced ?? 0}
              </p>
            </div>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
                Butuh Update
              </p>
              <p style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 600, color: 'var(--color-ink)', margin: '4px 0 0' }}>
                {syncStatus?.needs_resync ?? 0}
              </p>
            </div>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
                Terakhir Sync
              </p>
              <p style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 600, color: syncStatus?.last_synced_at ? 'var(--color-ink)' : 'var(--color-ink-muted)', margin: '4px 0 0', opacity: syncStatus?.last_synced_at ? 1 : 0.6 }}>
                {syncStatus?.last_synced_at
                  ? new Date(syncStatus.last_synced_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                  : 'Belum pernah'}
              </p>
            </div>
          </div>

          {syncMessage && (
            <div style={{ padding: '12px 16px', background: '#d4edda', borderRadius: '8px', color: '#155724', fontSize: '14px' }}>
              {syncMessage}
            </div>
          )}
          {syncError && (
            <div style={{ padding: '12px 16px', background: '#f8d7da', borderRadius: '8px', color: '#721c24', fontSize: '14px' }}>
              {syncError}
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              onClick={handleSyncSheets}
              disabled={syncing || !syncStatus?.sheets_configured}
              style={{
                padding: '12px 24px',
                background: syncStatus?.sheets_configured ? 'var(--color-primary)' : '#e5e7eb',
                color: syncStatus?.sheets_configured ? 'white' : '#9ca3af',
                border: 'none',
                borderRadius: '8px',
                fontFamily: 'var(--font-body)',
                fontSize: '14px',
                fontWeight: 600,
                cursor: syncStatus?.sheets_configured ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>sync</span>
              {syncing ? 'Sinkronisasi...' : 'Sync Sekarang'}
            </button>
            {!syncStatus?.sheets_configured && (
              <p style={{ fontSize: '11px', color: 'var(--color-ink-muted)', maxWidth: '280px', margin: 0 }}>
                Konfigurasi kredensial Google Sheets di <code style={{ background: 'var(--color-surface-sunken)', padding: '2px 6px', borderRadius: '4px', fontSize: '11px' }}>.env</code> backend untuk mengaktifkan.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── CHARTS ROW ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Tren Kerugian */}
        <div style={{
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '400px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Tren Kerugian
            </h4>
            <div style={{ display: 'flex', padding: '4px', background: 'var(--color-surface-sunken)', borderRadius: '8px' }}>
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <button
                  key={p}
                  onClick={() => handlePeriodChange(p)}
                  disabled={chartLoading}
                  style={{
                    padding: '4px 12px',
                    fontSize: '12px',
                    fontWeight: 500,
                    border: 'none',
                    borderRadius: '6px',
                    cursor: chartLoading ? 'not-allowed' : 'pointer',
                    background: period === p ? 'var(--color-primary)' : 'transparent',
                    color: period === p ? 'white' : 'var(--color-ink-muted)',
                    transition: 'all 0.2s',
                  }}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
            </div>
          </div>

          {chartLoading ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', color: 'var(--color-ink-muted)' }}>
              <div className="spinner" style={{ width: '24px', height: '24px' }} />
              <span>Memuat data tren...</span>
            </div>
          ) : trend?.data && trend.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trend.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="period_label" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatRupiah(v)} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => [formatRupiah(v as number), 'Kerugian']} />
                <Line
                  type="monotone"
                  dataKey="total_kerugian"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={{ fill: 'var(--chart-1)', r: 3 }}
                  name="Kerugian"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px dashed var(--color-border)' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--color-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '32px', color: 'var(--color-ink-muted)' }}>query_stats</span>
              </div>
              <p style={{ fontSize: '16px', color: 'var(--color-ink-muted)', margin: 0 }}>Belum ada data untuk periode ini.</p>
              <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>Data akan muncul secara real-time setelah sinkronisasi.</p>
            </div>
          )}
        </div>

        {/* Distribusi per Platform */}
        <div style={{
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '400px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Distribusi per Platform
            </h4>
            <button style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', background: 'transparent', color: 'var(--color-ink-muted)', cursor: 'pointer' }}>
              <span className="material-symbols-outlined">more_vert</span>
            </button>
          </div>

          {platform?.data && platform.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={platform.data} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="platform_nama" type="category" width={90} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: unknown) => [String(v), 'Jumlah Paket']} />
                <Bar dataKey="paket_count" fill="var(--chart-2)" name="Jumlah Paket" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px dashed var(--color-border)' }}>
              <div style={{ position: 'relative', width: '160px', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }} viewBox="0 0 36 36">
                  <circle cx="18" cy="18" fill="transparent" r="15.9" stroke="#e5e7eb" strokeWidth="3" />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '32px', color: 'var(--color-ink-muted)' }}>pie_chart</span>
                  <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: 0 }}>Belum ada data</p>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--chart-1)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>Shopee</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--chart-2)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>Tokopedia</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--color-border)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>Lainnya</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── FREKUENSI RETUR PER PELANGGAN ── */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--color-surface-bright)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Frekuensi Retur per Pelanggan
            </h4>
            <span style={{
              padding: '2px 8px',
              background: 'var(--color-surface-sunken)',
              borderRadius: '4px',
              fontSize: '10px',
              fontWeight: 'bold',
              color: 'var(--color-ink-muted)',
            }}>
              ({topCustomers?.total_distinct_customers ?? 0} pelanggan aktif)
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <span className="material-symbols-outlined" style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '16px', color: 'var(--color-ink-muted)' }}>filter_list</span>
            <select style={{
              padding: '6px 32px 6px 32px',
              border: '1px solid var(--color-border)',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 500,
              background: 'white',
              appearance: 'none',
            }}>
              <option>Retur Tertinggi</option>
              <option>Terbaru</option>
            </select>
          </div>
        </div>

        {topCustomers?.data && topCustomers.data.length > 0 ? (
          <>
            <table style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '14px',
            }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '8px 16px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>#</th>
                  <th style={{ textAlign: 'left', padding: '8px 16px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Nama Pelanggan</th>
                  <th style={{ textAlign: 'right', padding: '8px 16px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Jumlah Retur</th>
                  <th style={{ textAlign: 'right', padding: '8px 16px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Total Kerugian</th>
                </tr>
              </thead>
              <tbody>
                {topCustomers.data.map((c, i) => (
                  <tr key={i}>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)' }}>{i + 1}</td>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)' }}>{c.customer_name || <em style={{ color: 'var(--color-ink-muted)' }}>tidak ada nama</em>}</td>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)', textAlign: 'right' }}>{c.return_count}</td>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-danger)', textAlign: 'right', fontWeight: 600 }}>{formatRupiah(c.total_kerugian)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{
              padding: '12px 24px',
              background: 'var(--color-surface-sunken)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>
                Menampilkan {topCustomers.data.length} dari {topCustomers.total_distinct_customers ?? 0} data
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button style={{ width: '32px', height: '32px', borderRadius: '4px', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-ink-muted)', background: 'transparent', cursor: 'pointer', opacity: 0.3 }} disabled>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>chevron_left</span>
                </button>
                <button style={{ width: '32px', height: '32px', borderRadius: '4px', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-ink-muted)', background: 'transparent', cursor: 'pointer', opacity: 0.3 }} disabled>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>chevron_right</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={{
            minHeight: '200px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '48px',
          }}>
            <img 
              style={{ width: '128px', height: '128px', opacity: 0.2, marginBottom: '16px', filter: 'grayscale(1)' }}
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuAzfjy37TCobqTB_XCjM8e-PfdO9KBGu6MA4Yg4Ovs3apQRNaej8ud_UqtGTkIJFyjQ2Ybrvh0kf5AEfgfbcTc3ZT1ShTCAe9D5FrbfX97GsTL8iECSe_EUjlFUDHQ5i-mbRgLDRM2aldkjcksOtsJEB6nWULPJQ4CMtwRFKdd8XFOuO9WnLV84JOhYEKdgIzVCWjcu9EtJrqcwmZIa7UueeYsr1Y4w9y9Mjeraw4fm1QHka8fZYZM"
              alt="Empty state"
            />
            <p style={{ fontSize: '16px', color: 'var(--color-ink-muted)', margin: 0 }}>Belum ada data pelanggan.</p>
            <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: '4px 0 0' }}>Daftar pelanggan dengan frekuensi retur tinggi akan tampil di sini.</p>
          </div>
        )}
      </div>

      {/* ── FOOTER ── */}
      <footer style={{
        paddingTop: '32px',
        marginTop: '24px',
        borderTop: '1px solid var(--color-border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px',
        opacity: 0.6,
      }}>
        <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>
          © 2026 PT Aaron Innovation Indonesia. Seluruh hak cipta dilindungi.
        </p>
        <div style={{ display: 'flex', gap: '24px' }}>
          <a href="#" style={{ fontSize: '12px', color: 'var(--color-ink-muted)', textDecoration: 'none' }}>Panduan Pengguna</a>
          <a href="#" style={{ fontSize: '12px', color: 'var(--color-ink-muted)', textDecoration: 'none' }}>Kebijakan Privasi</a>
          <a href="#" style={{ fontSize: '12px', color: 'var(--color-ink-muted)', textDecoration: 'none' }}>Hubungi Support</a>
        </div>
      </footer>
    </div>
  );
}