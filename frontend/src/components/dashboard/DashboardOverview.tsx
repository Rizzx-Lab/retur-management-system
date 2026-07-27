/**
 * DashboardOverview - Summary cards + charts for Atasan dashboard
 * Redesigned with StackBlitz design (dark sidebar, green/teal theme)
 * All functionality preserved - only UI changed
 */

import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  ResponsiveContainer,
} from 'recharts';
import {
  Calendar, Download, Package, Wallet, TrendingDown, BarChart2, Zap, RefreshCw,
  LineChart as LineChartIcon, PieChart, MoreVertical, ChevronLeft, ChevronRight, Filter, X,
  ExternalLink
} from 'lucide-react';
import {
  getDashboardSummary,
  getKerugianTrend,
  getPlatformDistribution,
  getTopCustomers,
  getSyncStatus,
  triggerSyncSheets,
  type SummaryPeriod,
} from '../../services/dashboardApi';
import type {
  DashboardSummaryResponse,
  KerugianTrendResponse,
  PlatformDistributionResponse,
  TopCustomersResponse,
  SyncStatus,
  SyncReport,
} from '../../types';
import { formatDatetime } from '../../utils/dateUtils';

function formatRupiah(n: number) {
  if (n === 0) return 'Rp 0';
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)}rb`;
  return `Rp ${n.toLocaleString('id-ID')}`;
}

type Period = SummaryPeriod;

export function DashboardOverview() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [trend, setTrend] = useState<KerugianTrendResponse | null>(null);
  const [platform, setPlatform] = useState<PlatformDistributionResponse | null>(null);
  const [topCustomers, setTopCustomers] = useState<TopCustomersResponse | null>(null);

  // ── PERIOD STATE ──
  const [period, setPeriod] = useState<Period>('monthly');
  const [customFrom, setCustomFrom] = useState<string>(''); // YYYY-MM-DD
  const [customTo, setCustomTo] = useState<string>('');     // YYYY-MM-DD
  const [showDatePicker, setShowDatePicker] = useState(false);
  const datePickerRef = useRef<HTMLDivElement>(null);

  // ── SORT STATE FOR TOP CUSTOMERS ──
  const [topCustomersSort, setTopCustomersSort] = useState<'tertinggi' | 'terbaru'>('tertinggi');

  // ── OVERFLOW MENU STATE ──
  const [showPlatformMenu, setShowPlatformMenu] = useState(false);
  const platformMenuRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // ── CLOSE DATE PICKER ON OUTSIDE CLICK ──
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false);
      }
      if (platformMenuRef.current && !platformMenuRef.current.contains(e.target as Node)) {
        setShowPlatformMenu(false);
      }
    }
    if (showDatePicker || showPlatformMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDatePicker, showPlatformMenu]);

  // ── HELPERS: compute API params from current state ──
  function summaryParams() {
    if (period === 'custom') {
      return { period, from: customFrom || undefined, to: customTo || undefined };
    }
    return { period };
  }

  // ── LOAD DATA UTAMA (period changes trigger re-fetch) ──
  useEffect(() => {
    setLoading(true);
    setError(null);
    const params = summaryParams();
    Promise.all([
      getDashboardSummary(params),
      getPlatformDistribution(period),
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
  }, [period, customFrom, customTo]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── LOAD CHART TREND ──
  useEffect(() => {
    if (loading) return;
    setChartLoading(true);
    const params: { period: Period; from?: string; to?: string } = { period };
    if (period === 'custom') {
      if (customFrom) params.from = customFrom;
      if (customTo) params.to = customTo;
    }
    getKerugianTrend(params)
      .then((t) => setTrend(t))
      .catch(() => setTrend(null))
      .finally(() => setChartLoading(false));
  }, [period, customFrom, customTo, loading]);

  // ── RELOAD PLATFORM DISTRIBUTION + TOP CUSTOMERS SAAT PERIOD BERUBAH ──
  useEffect(() => {
    if (loading) return;
    Promise.all([
      getPlatformDistribution(period),
      getTopCustomers(10),
    ]).then(([p, c]) => {
      setPlatform(p);
      setTopCustomers(c);
    }).catch(() => {});
  }, [period]); // eslint-disable-line react-hooks/exhaustive-deps

  function handlePeriodChange(newPeriod: Period) {
    if (newPeriod === period) return;
    setPeriod(newPeriod);
    setShowDatePicker(false);
    if (newPeriod !== 'custom') {
      setCustomFrom('');
      setCustomTo('');
    }
  }

  function handleApplyCustomRange() {
    if (!customFrom || !customTo) return;
    setShowDatePicker(false);
    // period is already 'custom' if user typed; if not, switch to custom
    if (period !== 'custom') setPeriod('custom');
  }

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
          {/* ── SCOPE DISPLAY + DATE PICKER ── */}
          <div style={{ position: 'relative' }} ref={datePickerRef}>
            <button
              className="dashboard-btn dashboard-btn--secondary"
              onClick={() => setShowDatePicker((v) => !v)}
              title="Ubah periode tanggal"
            >
              <Calendar size={18} />
              {summary?.scope_label ?? 'Memuat...'}
              {period === 'custom' && (
                <span style={{
                  marginLeft: '6px',
                  padding: '1px 6px',
                  background: 'var(--color-primary)',
                  color: 'white',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: 700,
                }}>
                  CUSTOM
                </span>
              )}
            </button>

            {/* Dropdown panel */}
            {showDatePicker && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                background: 'white',
                border: '1px solid var(--color-border)',
                borderRadius: '12px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                padding: '16px',
                zIndex: 200,
                minWidth: '280px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-ink)' }}>
                    Pilih Tanggal
                  </span>
                  <button
                    onClick={() => setShowDatePicker(false)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)', display: 'flex', padding: '2px' }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Quick picks */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginBottom: '14px' }}>
                  {([
                    { value: 'daily' as Period, label: 'Harian' },
                    { value: 'weekly' as Period, label: 'Mingguan' },
                    { value: 'monthly' as Period, label: 'Bulanan' },
                  ]).map((opt) => (
                    <button
                      key={opt.value}
                      className={`dashboard-btn dashboard-btn--ghost${period === opt.value ? ' dashboard-btn--active' : ''}`}
                      style={{ fontSize: '11px', padding: '6px 8px' }}
                      onClick={() => handlePeriodChange(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Divider */}
                <div style={{ borderTop: '1px solid var(--color-border)', marginBottom: '12px' }} />

                {/* Custom range */}
                <div style={{ marginBottom: '12px' }}>
                  <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                    Rentang Kustom
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--color-ink-muted)', minWidth: '28px' }}>Dari</label>
                      <input
                        type="date"
                        value={customFrom}
                        onChange={(e) => setCustomFrom(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          border: '1px solid var(--color-border)',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontFamily: 'inherit',
                          color: 'var(--color-ink)',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--color-ink-muted)', minWidth: '28px' }}>Sampai</label>
                      <input
                        type="date"
                        value={customTo}
                        onChange={(e) => setCustomTo(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          border: '1px solid var(--color-border)',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontFamily: 'inherit',
                          color: 'var(--color-ink)',
                        }}
                      />
                    </div>
                  </div>
                  {customFrom && customTo && customTo < customFrom && (
                    <p style={{ fontSize: '11px', color: 'var(--color-danger)', marginTop: '4px' }}>
                      Tanggal akhir harus setelah tanggal mulai.
                    </p>
                  )}
                </div>

                <button
                  className="dashboard-btn dashboard-btn--primary"
                  style={{ width: '100%' }}
                  onClick={handleApplyCustomRange}
                  disabled={!customFrom || !customTo || customTo < customFrom}
                >
                  Terapkan Tanggal Kustom
                </button>
              </div>
            )}
          </div>

          <button className="dashboard-btn dashboard-btn--primary">
            <Download size={18} />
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
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)' }}>
              {period === 'daily' ? 'Hari ini' : period === 'weekly' ? 'Minggu ini' : period === 'custom' ? 'Kustom' : 'Bulan ini'}
            </span>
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
              <Wallet size={20} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', color: 'var(--color-danger)', fontSize: '10px', fontWeight: 'bold' }}>
              <TrendingDown size={12} />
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
              <BarChart2 size={20} />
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
              <Zap size={20} />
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
        overflow: 'hidden',
        position: 'relative',
        marginBottom: '24px',
      }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: '6px', height: '100%', background: '#F59E0B' }} />
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
                  ? formatDatetime(syncStatus.last_synced_at)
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
              className="dashboard-btn dashboard-btn--primary"
              onClick={handleSyncSheets}
              disabled={syncing || !syncStatus?.sheets_configured}
            >
              <RefreshCw size={20} />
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
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '400px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Tren Kerugian
            </h4>
            <div style={{ display: 'flex', padding: '4px', background: 'var(--color-surface-sunken)', borderRadius: '8px' }}>
              {(['daily', 'weekly', 'monthly', 'custom'] as Period[]).map((p) => (
                <button
                  key={p}
                  className={`dashboard-btn dashboard-btn--ghost${period === p ? ' dashboard-btn--active' : ''}`}
                  onClick={() => handlePeriodChange(p)}
                  disabled={chartLoading}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : p === 'monthly' ? 'Bulanan' : 'Kustom'}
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
              <RechartsLineChart data={trend.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="period_label" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v: unknown) => formatRupiah(v as number)} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => [formatRupiah(v as number), 'Kerugian']} />
                <Line
                  type="monotone"
                  dataKey="total_kerugian"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={{ fill: 'var(--chart-1)', r: 3 }}
                  name="Kerugian"
                />
              </RechartsLineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px dashed var(--color-border)' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--color-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <LineChartIcon size={32} style={{ color: 'var(--color-ink-muted)' }} />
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
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '400px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Distribusi per Platform
            </h4>
            <div style={{ position: 'relative' }} ref={platformMenuRef}>
              <button
                className="dashboard-btn-icon"
                aria-label="Opsi lainnya"
                onClick={() => setShowPlatformMenu((v) => !v)}
              >
                <MoreVertical size={18} />
              </button>
              {showPlatformMenu && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  right: 0,
                  background: 'white',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                  zIndex: 100,
                  minWidth: '160px',
                  overflow: 'hidden',
                }}>
                  {platform?.data && platform.data.length > 0 ? (
                    platform.data.map((p) => (
                      <button
                        key={p.platform_id}
                        onClick={() => {
                          navigate(`/dashboard/platforms/${p.platform_id}`);
                          setShowPlatformMenu(false);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '10px 14px',
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                          fontSize: '13px',
                          color: 'var(--color-ink)',
                          textAlign: 'left',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-surface-sunken)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
                      >
                        <ExternalLink size={14} />
                        {p.platform_nama}
                      </button>
                    ))
                  ) : (
                    <div style={{ padding: '12px 14px', fontSize: '13px', color: 'var(--color-ink-muted)' }}>
                      Tidak ada data platform
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {platform?.data && platform.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={platform.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="platform_nama" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => [String(v), 'Jumlah Paket']} />
                <Bar dataKey="paket_count" fill="var(--chart-2)" name="Jumlah Paket" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px dashed var(--color-border)' }}>
              <div style={{ position: 'relative', width: '160px', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }} viewBox="0 0 36 36">
                  <circle cx="18" cy="18" fill="transparent" r="15.9" stroke="#e5e7eb" strokeWidth="3" />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <PieChart size={32} style={{ color: 'var(--color-ink-muted)' }} />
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
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '16px 20px',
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
            <span style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', color: 'var(--color-ink-muted)' }}>
              <Filter size={16} />
            </span>
            <select
              value={topCustomersSort}
              onChange={(e) => setTopCustomersSort(e.target.value as 'tertinggi' | 'terbaru')}
              style={{
                padding: '6px 32px 6px 32px',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 500,
                background: 'white',
                appearance: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="tertinggi">Retur Tertinggi</option>
              <option value="terbaru">Kerugian Tertinggi</option>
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
                {([...topCustomers.data].sort((a, b) =>
                  topCustomersSort === 'tertinggi'
                    ? b.return_count - a.return_count
                    : b.total_kerugian - a.total_kerugian
                )).map((c, i) => (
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
              padding: '12px 20px',
              background: 'var(--color-surface-sunken)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>
                Menampilkan {topCustomers.data.length} dari {topCustomers.total_distinct_customers ?? 0} data
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="dashboard-pagination__btn" disabled>
                  <ChevronLeft size={18} />
                </button>
                <button className="dashboard-pagination__btn" disabled>
                  <ChevronRight size={18} />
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