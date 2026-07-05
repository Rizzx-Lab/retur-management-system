/**
 * DashboardOverview - Summary cards + charts for Atasan dashboard
 * Per design-system.md Section 10: chart colors --chart-1 through --chart-4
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
  const [error, setError] = useState<string | null>(null);

  // Sheets sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      getDashboardSummary(),
      getKerugianTrend({ period }),
      getPlatformDistribution(),
      getTopCustomers(10),
      getSyncStatus().catch(() => null),
    ])
      .then(([s, t, p, c, sync]) => {
        setSummary(s);
        setTrend(t);
        setPlatform(p);
        setTopCustomers(c);
        if (sync) setSyncStatus(sync as SyncStatus);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [period]);

  async function handleSyncSheets() {
    if (!syncStatus?.sheets_configured) return;
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const report: SyncReport = await triggerSyncSheets();
      if (report.not_configured) {
        setSyncError('Google Sheets belum dikonfigurasi. Lihat error detail di backend.');
      } else if (report.success) {
        setSyncMessage(`${report.synced_count} rekord berhasil disinkronkan.`);
      } else {
        setSyncError(`Sinkronisasi selesai dengan ${report.failed_count} kegagalan.`);
      }
      // Refresh sync status
      const updated = await getSyncStatus().catch(() => null);
      if (updated) setSyncStatus(updated as SyncStatus);
    } catch (e: unknown) {
      setSyncError((e as Error).message || 'Gagal memicu sinkronisasi.');
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return (
      <div className="dash-overview">
        <div className="dash-loading">
          <div className="spinner" />
          Memuat data...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dash-overview">
        <div className="dash-error">
          Gagal memuat data: {error}
          <br />
          <small>Pastikan backend Laravel berjalan di port 8000.</small>
        </div>
      </div>
    );
  }

  return (
    <div className="dash-overview">
      <div className="dash-page-header">
        <h1 className="dash-page-title">Dashboard Overview</h1>
        <span className="dash-page-subtitle">Ringkasan data retur produk</span>
      </div>

      <div className="dash-summary-cards">
        <div className="dash-card dash-card--stat">
          <div className="dash-card-label">Total Paket</div>
          <div className="dash-card-value">{summary?.total_paket ?? 0}</div>
          <div className="dash-card-sub">{summary?.bulan_ini_paket ?? 0} bulan ini</div>
        </div>
        <div className="dash-card dash-card--stat">
          <div className="dash-card-label">Total Kerugian</div>
          <div className="dash-card-value dash-card-value--rupiah">
            {formatRupiah(summary?.total_kerugian ?? 0)}
          </div>
          <div className="dash-card-sub">{formatRupiah(summary?.bulan_ini_kerugian ?? 0)} bulan ini</div>
        </div>
        <div className="dash-card dash-card--stat">
          <div className="dash-card-label">Rata-rata per Paket</div>
          <div className="dash-card-value dash-card-value--rupiah">
            {formatRupiah(summary?.avg_kerugian_per_paket ?? 0)}
          </div>
        </div>
        <div className="dash-card dash-card--stat">
          <div className="dash-card-label">Platform Aktif</div>
          <div className="dash-card-value">{platform?.data.length ?? 0}</div>
          <div className="dash-card-sub">{platform?.total_paket ?? 0} total paket</div>
        </div>
      </div>

      {/* Google Sheets Sync Status Card */}
      <div className="dash-card dash-card--sync">
        <div className="dash-card-header">
          <h2 className="dash-card-title">Sinkronisasi Google Sheets</h2>
          {!syncStatus?.sheets_configured && (
            <span className="dash-sync-badge dash-sync-badge--warning">Belum Dikonfigurasi</span>
          )}
          {syncStatus?.sheets_configured && syncStatus.eligible_now > 0 && (
            <span className="dash-sync-badge dash-sync-badge--pending">
              {syncStatus.eligible_now} rekord menunggu
            </span>
          )}
          {syncStatus?.sheets_configured && syncStatus.eligible_now === 0 && (
            <span className="dash-sync-badge dash-sync-badge--ok">Semua terkini</span>
          )}
        </div>
        <div className="dash-sync-body">
          {syncMessage && (
            <div className="dash-sync-alert dash-sync-alert--success">{syncMessage}</div>
          )}
          {syncError && (
            <div className="dash-sync-alert dash-sync-alert--error">{syncError}</div>
          )}
          {syncStatus ? (
            <div className="dash-sync-stats">
              <div className="dash-sync-stat">
                <span className="dash-sync-stat-label">Belum pernah sync</span>
                <span className="dash-sync-stat-value">{syncStatus.never_synced}</span>
              </div>
              <div className="dash-sync-stat">
                <span className="dash-sync-stat-label">Butuh update</span>
                <span className="dash-sync-stat-value">{syncStatus.needs_resync}</span>
              </div>
              <div className="dash-sync-stat">
                <span className="dash-sync-stat-label">Terakhir sync</span>
                <span className="dash-sync-stat-value">
                  {syncStatus.last_synced_at
                    ? new Date(syncStatus.last_synced_at).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Belum pernah'}
                </span>
              </div>
            </div>
          ) : (
            <div className="dash-sync-loading">Memuat status sync...</div>
          )}
        </div>
        <div className="dash-sync-actions">
          <button
            className="dash-btn dash-btn--primary"
            onClick={handleSyncSheets}
            disabled={syncing || !syncStatus?.sheets_configured}
          >
            {syncing ? 'Sinkronisasi...' : 'Sync Sekarang'}
          </button>
          {!syncStatus?.sheets_configured && (
            <p className="dash-sync-hint">
              Konfigurasi kredensial Google Sheets di <code>GOOGLE_SHEETS_CREDENTIALS_PATH</code> dan{' '}
              <code>GOOGLE_SHEETS_SPREADSHEET_ID</code> pada file .env backend untuk mengaktifkan.
            </p>
          )}
        </div>
      </div>

      <div className="dash-charts-row">
        <div className="dash-card dash-card--chart">
          <div className="dash-card-header">
            <h2 className="dash-card-title">Tren Kerugian</h2>
            <div className="dash-period-selector">
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <button
                  key={p}
                  className={`dash-period-btn${period === p ? ' dash-period-btn--active' : ''}`}
                  onClick={() => setPeriod(p)}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
            </div>
          </div>
          {trend?.data.length ? (
            <ResponsiveContainer width="100%" height={250}>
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
            <div className="dash-empty">Belum ada data untuk periode ini.</div>
          )}
        </div>

        <div className="dash-card dash-card--chart">
          <div className="dash-card-header">
            <h2 className="dash-card-title">Distribusi per Platform</h2>
          </div>
          {platform?.data.length ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={platform.data} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="platform_nama" type="category" width={90} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: unknown) => [String(v), 'Jumlah Paket']} />
                {/* Chart colors per design-system.md Section 10 */}
                <Bar dataKey="paket_count" fill="var(--chart-2)" name="Jumlah Paket" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="dash-empty">Belum ada data platform.</div>
          )}
        </div>
      </div>

      <div className="dash-card">
        <div className="dash-card-header">
          <h2 className="dash-card-title">
            Frekuensi Retur per Pelanggan
          </h2>
          <span className="dash-card-sub">
            ({topCustomers?.total_distinct_customers ?? 0} pelanggan aktif)
          </span>
        </div>
        {topCustomers?.data.length ? (
          <table className="dash-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Nama Pelanggan</th>
                <th className="dash-table--num">Jumlah Retur</th>
                <th className="dash-table--num">Total Kerugian</th>
              </tr>
            </thead>
            <tbody>
              {topCustomers.data.map((c, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{c.customer_name || <em className="text-muted">tidak ada nama</em>}</td>
                  <td className="dash-table--num">{c.return_count}</td>
                  <td className="dash-table--num">{formatRupiah(c.total_kerugian)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="dash-empty">Belum ada data pelanggan.</div>
        )}
      </div>
    </div>
  );
}
