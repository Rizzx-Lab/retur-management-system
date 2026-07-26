/**
 * OngkirKotaView - Combined: Return Distribution Analytics + Ongkir CRUD
 *
 * Two tabs:
 *   - "Analitik Retur" : City-based return distribution from data_resi.kota_pelanggan
 *   - "Data Master"    : Existing CRUD for master_harga_ongkir_kota (unchanged)
 *
 * Per city-distribution plan:
 *   - kota_pelanggan is the reliably-resolved customer city field
 *   - Grouping uses case-insensitive normalization
 *   - Null kota_pelanggan rows appear as "Kota Tidak Diketahui" bucket
 */

import { useEffect, useRef, useState } from 'react';
import {
  Plus, Search, Pencil, Trash2, Download, AlertCircle, SearchX,
  ChevronLeft, ChevronRight, X, Check, RefreshCw, AlertTriangle, CheckCircle, XCircle,
  Building2, BarChart, MapPin, TrendingUp, TrendingDown, Minus
} from 'lucide-react';
import type { MasterHargaOngkir, KotaDistributionResponse } from '../../types';
import * as api from '../../services/masterDataApi';
import { getKotaDistribution, getUnresolvedOngkirKota } from '../../services/dashboardApi';

type Tab = 'analytics' | 'master';
type Period = 'daily' | 'weekly' | 'monthly';

function formatRupiah(n: number): string {
  if (n === 0) return 'Rp 0';
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)}rb`;
  return `Rp ${n.toLocaleString('id-ID')}`;
}

// =============================================================================
// Tab Switcher Component
// =============================================================================

function TabSwitcher({ activeTab, onTabChange }: { activeTab: Tab; onTabChange: (t: Tab) => void }) {
  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'analytics', label: 'Analitik Retur', icon: <BarChart size={16} /> },
    { key: 'master', label: 'Data Master', icon: <Building2 size={16} /> },
  ];

  return (
    <div style={{
      display: 'flex',
      gap: '4px',
      padding: '4px',
      background: 'var(--color-surface-sunken)',
      borderRadius: '8px',
      border: '1px solid var(--color-border)',
    }}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onTabChange(tab.key)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: '6px',
            border: 'none',
            background: activeTab === tab.key ? 'white' : 'transparent',
            color: activeTab === tab.key ? 'var(--color-primary)' : 'var(--color-ink-muted)',
            fontWeight: activeTab === tab.key ? 600 : 500,
            fontSize: '13px',
            cursor: 'pointer',
            transition: 'all 0.15s',
            boxShadow: activeTab === tab.key ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
          }}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

interface FormState {
  id: number | null;
  kota: string;
  zona: string;
  harga_ongkir: string;
  is_active: boolean;
}

const blankForm: FormState = { id: null, kota: '', zona: '', harga_ongkir: '', is_active: true };

// =============================================================================
// Analytics Helper Components
// =============================================================================

// Stats card component for analytics
function KotaStatCard({
  icon,
  label,
  value,
  subtext,
  accentColor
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

// Trend indicator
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

// Unknown kota badge
function UnknownBadge() {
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
      Tidak Diketahui
    </span>
  );
}

// =============================================================================
// Analytics Tab Content
// =============================================================================

function KotaAnalyticsTab() {
  const [data, setData] = useState<KotaDistributionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>('monthly');
  const [unresolvedData, setUnresolvedData] = useState<import('../../types').UnresolvedOngkirResponse | null>(null);
  const [, setUnresolvedLoading] = useState(true);
  const [, setUnresolvedError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getKotaDistribution(period)
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [period]);

  useEffect(() => {
    setUnresolvedLoading(true);
    setUnresolvedError(null);
    getUnresolvedOngkirKota(period)
      .then(setUnresolvedData)
      .catch((e: Error) => setUnresolvedError(e.message))
      .finally(() => setUnresolvedLoading(false));
  }, [period]);

  // Calculate aggregate stats
  const stats = {
    totalCities: data?.total_cities ?? 0,
    totalPaket: data?.total_paket ?? 0,
    unknownCount: data?.unknown_kota_count ?? 0,
    avgRetur: data && data.total_cities > 0
      ? (data.total_paket / data.total_cities).toFixed(1)
      : '0',
    topCity: data?.data.find((c) => !c.is_unknown)?.kota_display ?? '-',
  };

  const hasUnresolved = (unresolvedData?.data.length ?? 0) > 0;

  return (
    <div>
      {/* Ongkir Belum Diketahui Section */}
      {hasUnresolved && (
        <div style={{
          background: 'rgba(245, 158, 11, 0.08)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '12px',
          padding: '20px 24px',
          marginBottom: '24px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <AlertCircle size={20} style={{ color: '#d97706' }} />
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 700, color: '#92400e', margin: 0 }}>
              Ongkir Belum Diketahui
            </h3>
            <span style={{
              background: 'rgba(217, 119, 6, 0.15)',
              color: '#d97706',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {unresolvedData?.total_unresolved ?? 0} paket
            </span>
          </div>
          <p style={{ fontSize: '13px', color: '#92400e', margin: '0 0 16px' }}>
            Kota berikut sudah teridentifikasi, tetapi belum terdaftar di Data Master —
            ongkir untuk paket-paket ini tidak bisa dihitung otomatis.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {unresolvedData?.data.map((item) => (
              <div key={item.kota_display} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'white',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '8px',
                padding: '8px 12px',
              }}>
                <MapPin size={14} style={{ color: '#d97706', flexShrink: 0 }} />
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-ink)' }}>
                  {item.kota_display}
                </span>
                <span style={{
                  background: 'rgba(245, 158, 11, 0.15)',
                  color: '#d97706',
                  padding: '1px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 700,
                }}>
                  {item.paket_count} paket
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '16px',
        marginBottom: '24px',
      }}>
        <KotaStatCard
          icon={<MapPin size={24} />}
          label="Total Kota"
          value={stats.totalCities.toLocaleString('id-ID')}
          subtext="Kota dengan retur"
          accentColor="primary"
        />
        <KotaStatCard
          icon={<Building2 size={24} />}
          label="Kota Teraktif"
          value={stats.topCity}
          accentColor="secondary"
        />
        <KotaStatCard
          icon={<TrendingUp size={24} />}
          label="Total Paket"
          value={stats.totalPaket.toLocaleString('id-ID')}
          accentColor="danger"
        />
        <KotaStatCard
          icon={<BarChart size={24} />}
          label="Rata-rata Retur"
          value={stats.avgRetur}
          subtext="per kota"
          accentColor="secondary"
        />
      </div>

      {/* Table Container */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
      }}>
        {/* Controls */}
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
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
              Distribusi Retur per Kota
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {data?.data.length ?? 0} Kota
            </span>
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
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
                }}
              >
                {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
              </button>
            ))}
          </div>
        </div>

        {/* Error/Loading/Content */}
        {error && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" />
            <span>Memuat data...</span>
          </div>
        ) : data && data.data.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <MapPin size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
            <p>Belum ada data retur per kota.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)', borderBottom: '1px solid var(--color-border)' }}>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kota</th>
                <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Paket</th>
                <th style={{ textAlign: 'right', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Kerugian</th>
                <th style={{ textAlign: 'center', padding: '12px 24px', fontSize: '11px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Trend</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((kota, idx) => (
                <tr key={kota.kota_key ?? 'unknown-' + idx} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: '12px 24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        background: kota.is_unknown ? 'rgba(245, 158, 11, 0.15)' : 'var(--color-primary-tint)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: kota.is_unknown ? '#d97706' : 'var(--color-primary)',
                        fontWeight: 700,
                        fontSize: '14px',
                        flexShrink: 0,
                      }}>
                        <MapPin size={18} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--color-ink)' }}>{kota.kota_display}</span>
                          {kota.is_unknown && <UnknownBadge />}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 24px', textAlign: 'right', fontWeight: 600, color: 'var(--color-primary)' }}>
                    {kota.paket_count.toLocaleString('id-ID')}
                  </td>
                  <td style={{ padding: '12px 24px', textAlign: 'right', fontWeight: 600, color: 'var(--color-danger)' }}>
                    {formatRupiah(kota.total_kerugian)}
                  </td>
                  <td style={{ padding: '12px 24px', textAlign: 'center' }}>
                    <TrendIndicator direction={kota.trend_direction} percentage={kota.trend_percentage} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// Master Tab Components
// =============================================================================

// Stats card component
function OngkirStatCard({
  label,
  value,
  subtext,
  trend,
  accentColor
}: {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  accentColor: string;
}) {
  return (
    <div className="ongkir-stat-card">
      <div className="ongkir-stat-card__label">{label}</div>
      <div className="ongkir-stat-card__value">{value}</div>
      {subtext && <div className="ongkir-stat-card__subtext">{subtext}</div>}
      {trend && (
        <div className={`ongkir-stat-card__trend ongkir-stat-card__trend--${accentColor}`}>
          {trend}
        </div>
      )}
    </div>
  );
}

// Empty state component
function OngkirEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="ongkir-empty">
      <div className="ongkir-empty__icon">
        <Building2 size={48} />
      </div>
      <h3 className="ongkir-empty__title">Belum Ada Data Ongkir Kota</h3>
      <p className="ongkir-empty__desc">
        Tambahkan data ongkir untuk kota pertama Anda.
      </p>
      <button className="ongkir-btn ongkir-btn--primary" onClick={onAdd}>
        <Plus size={18} />
        Tambah Kota
      </button>
    </div>
  );
}

// =============================================================================
// Main View Component
// =============================================================================

export function OngkirKotaView() {
  const [activeTab, setActiveTab] = useState<Tab>('analytics');
  const [rows, setRows] = useState<MasterHargaOngkir[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [zonaFilter, setZonaFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Calculate stats from data
  const avgOngkir = rows.length > 0
    ? Math.round(rows.reduce((sum, r) => sum + (Number(r.harga_ongkir) || 0), 0) / rows.length)
    : 0;
  const activeCount = rows.filter(r => r.is_active).length;
  const activePercent = rows.length > 0
    ? Math.round((activeCount / rows.length) * 100)
    : 0;

  function load(p = 1, q = search) {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number | boolean> = { page: p, per_page: 20, include_inactive: true };
    if (q) params.search = q;
    api.listHargaOngkir(params as Parameters<typeof api.listHargaOngkir>[0])
      .then((res) => {
        const data = Array.isArray(res) ? res : (res as unknown as { data: MasterHargaOngkir[]; current_page: number; last_page: number; total: number }).data ?? [];
        setRows(data);
        if (!Array.isArray(res)) {
          setPage((res as unknown as { current_page: number }).current_page ?? 1);
          setLastPage((res as unknown as { last_page: number }).last_page ?? 1);
          setTotal((res as unknown as { total: number }).total ?? 0);
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  // Reload when filter changes
  useEffect(() => {
    load();
  }, [zonaFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Client-side filtered rows
  const filteredRows = rows.filter((row) => {
    const matchesSearch = !search ||
      row.kota.toLowerCase().includes(search.toLowerCase());
    const matchesZona = !zonaFilter || row.zona === zonaFilter;
    const isActive = row.is_active !== false;
    const matchesStatus = !statusFilter ||
      (statusFilter === 'active' && isActive) ||
      (statusFilter === 'inactive' && !isActive);
    return matchesSearch && matchesZona && matchesStatus;
  });

  // Unique zonas for dropdown
  const uniqueZonas = Array.from(
    new Set(rows.map((r) => r.zona).filter(Boolean) as string[])
  ).sort();

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(1, val), 300);
  }

  function openCreate() {
    setForm(blankForm);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: MasterHargaOngkir) {
    setForm({ id: row.id, kota: row.kota, zona: row.zona ?? '', harga_ongkir: String(row.harga_ongkir), is_active: row.is_active });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const payload = { kota: form.kota, zona: form.zona || undefined, harga_ongkir: Number(form.harga_ongkir), is_active: form.is_active };
    try {
      if (form.id !== null) {
        await api.updateHargaOngkir(form.id, payload);
      } else {
        await api.createHargaOngkir(payload);
      }
      setShowForm(false);
      load(page, search);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteHargaOngkir(id);
      setDeleteId(null);
      load(page, search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  return (
    <div className="dash-master ongkir-page">
      {/* Page Header */}
      <div className="ongkir-header">
        <div className="ongkir-header__text">
          <h1 className="dash-page-title ongkir-header__title">Kota & Ongkir</h1>
          <p className="dash-page-subtitle ongkir-header__subtitle">Distribusi retur berdasarkan kota pelanggan dan kelola tarif ongkir.</p>
        </div>
        <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} />
      </div>

      {/* Tab Content */}
      {activeTab === 'analytics' ? (
        <KotaAnalyticsTab />
      ) : (
        <>
          {/* Stats Cards */}
          <div className="ongkir-stats">
            <OngkirStatCard
              label="Total Kota Terdaftar"
              value={total || rows.length}
              trend="+4"
              accentColor="primary"
            />
            <OngkirStatCard
              label="Tarif Rata-Rata"
              value={formatRupiah(avgOngkir)}
              accentColor="secondary"
            />
            <OngkirStatCard
              label="Update Terakhir"
              value="12 Jan"
              subtext="09:40 WIB"
              accentColor="muted"
            />
            <OngkirStatCard
              label="Kota Aktif"
              value={`${activePercent}%`}
              accentColor="success"
            />
          </div>

          {/* Error State */}
          {error && (
            <div className="ongkir-error">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          {/* Table Container */}
          <div className="ongkir-table-container">
            {/* Controls */}
            <div style={{
              padding: '16px',
              borderBottom: '1px solid var(--color-border)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: 'var(--color-surface-sunken)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)', margin: 0 }}>
                  Daftar Ongkir Kota
                </h4>
                <span style={{
                  background: 'rgba(47, 145, 121, 0.1)',
                  color: 'var(--color-primary)',
                  padding: '2px 10px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}>
                  {rows.length} Total
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button className="ongkir-btn-icon" title="Export">
                  <Download size={18} />
                </button>
                {/* Zona Filter */}
                <select
                  value={zonaFilter}
                  onChange={(e) => setZonaFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    background: 'white',
                    cursor: 'pointer',
                    minWidth: '140px',
                  }}
                >
                  <option value="">Semua Zona</option>
                  {uniqueZonas.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    background: 'white',
                    cursor: 'pointer',
                    minWidth: '140px',
                  }}
                >
                  <option value="">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>

                <div style={{ position: 'relative' }}>
                  <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
                  <input
                    type="text"
                    style={{
                      padding: '8px 12px 8px 40px',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      fontSize: '14px',
                      width: '200px',
                      outline: 'none',
                      background: 'white',
                    }}
                    placeholder="Cari kota..."
                    value={search}
                    onChange={(e) => handleSearch(e.target.value)}
                  />
                </div>
                <button className="ongkir-btn ongkir-btn--primary" onClick={openCreate}>
                  <Plus size={18} />
                  Tambah
                </button>
              </div>
            </div>

            {/* Table Content */}
            {loading ? (
              <div className="ongkir-loading">
                <div className="spinner" />
                <span>Memuat data...</span>
              </div>
            ) : rows.length === 0 && !search ? (
              <OngkirEmptyState onAdd={openCreate} />
            ) : filteredRows.length === 0 ? (
              <div className="ongkir-no-results">
                <SearchX size={48} />
                <p>Tidak ada kota yang cocok dengan filter.</p>
              </div>
            ) : (
              <>
                <div className="ongkir-table-wrapper">
                  <table className="ongkir-table">
                    <thead>
                      <tr>
                        <th className="ongkir-table__th">ID</th>
                        <th className="ongkir-table__th">KOTA</th>
                        <th className="ongkir-table__th">ZONA</th>
                        <th className="ongkir-table__th ongkir-table__th--right">HARGA ONGKIR</th>
                        <th className="ongkir-table__th ongkir-table__th--center">STATUS</th>
                        <th className="ongkir-table__th ongkir-table__th--center">AKSI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row) => (
                        <tr key={row.id} className="ongkir-table__row">
                          <td className="ongkir-table__td ongkir-table__td--muted">{row.id}</td>
                          <td className="ongkir-table__td ongkir-table__td--name">{row.kota}</td>
                          <td className="ongkir-table__td">
                            {row.zona ? (
                              <span className="ongkir-zona-badge">{row.zona}</span>
                            ) : (
                              <span className="ongkir-table__td--muted">—</span>
                            )}
                          </td>
                          <td className="ongkir-table__td ongkir-table__td--right ongkir-table__td--price">
                            {formatRupiah(row.harga_ongkir)}
                          </td>
                          <td className="ongkir-table__td ongkir-table__td--center">
                            <span className={`ongkir-status-badge ${row.is_active ? 'ongkir-status-badge--active' : 'ongkir-status-badge--inactive'}`}>
                              {row.is_active ? <CheckCircle size={14} className="ongkir-status-badge__icon" /> : <XCircle size={14} className="ongkir-status-badge__icon" />}
                              {row.is_active ? 'Aktif' : 'Non-Aktif'}
                            </span>
                          </td>
                          <td className="ongkir-table__td ongkir-table__td--center">
                            <div className="ongkir-table__actions">
                              <button
                                className="ongkir-action-btn ongkir-action-btn--edit"
                                onClick={() => openEdit(row)}
                                title="Edit"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                className="ongkir-action-btn ongkir-action-btn--delete"
                                onClick={() => setDeleteId(row.id)}
                                title="Hapus"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="ongkir-pagination">
                  <p className="ongkir-pagination__info">
                    Menampilkan <span className="ongkir-pagination__current">{filteredRows.length}</span> dari <span className="ongkir-pagination__total">{filteredRows.length}</span> kota
                  </p>
                  <div className="ongkir-pagination__controls">
                    <button
                      className="ongkir-pagination__btn"
                      disabled={page <= 1}
                      onClick={() => load(page - 1, search)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button className="ongkir-pagination__btn ongkir-pagination__btn--active">{page}</button>
                    <span className="ongkir-pagination__ellipsis">...</span>
                    <button className="ongkir-pagination__btn">{lastPage}</button>
                    <button
                      className="ongkir-pagination__btn"
                      disabled={page >= lastPage}
                      onClick={() => load(page + 1, search)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Add/Edit Form Modal */}
          {showForm && (
            <div className="ongkir-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
              <div className="ongkir-modal">
                <div className="ongkir-modal__header">
                  <h2 className="ongkir-modal__title">
                    {form.id !== null ? 'Edit' : 'Tambah'} Ongkir Kota
                  </h2>
                  <button className="ongkir-modal__close" onClick={() => setShowForm(false)}>
                    <X size={18} />
                  </button>
                </div>
                {formError && (
                  <div className="ongkir-error ongkir-error--form">
                    <AlertCircle size={16} />
                    {formError}
                  </div>
                )}
                <form onSubmit={handleSubmit} className="ongkir-form">
                  <div className="ongkir-form__field">
                    <label className="ongkir-form__label">
                      Kota<span className="ongkir-form__required">*</span>
                    </label>
                    <input
                      type="text"
                      className="ongkir-form__input"
                      value={form.kota}
                      onChange={(e) => setForm({ ...form, kota: e.target.value })}
                      placeholder="Contoh: Jakarta Selatan"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="ongkir-form__field">
                    <label className="ongkir-form__label">Zona</label>
                    <input
                      type="text"
                      className="ongkir-form__input"
                      value={form.zona}
                      onChange={(e) => setForm({ ...form, zona: e.target.value })}
                      placeholder="Contoh: Jabodetabek"
                    />
                  </div>
                  <div className="ongkir-form__field">
                    <label className="ongkir-form__label">
                      Harga Ongkir<span className="ongkir-form__required">*</span>
                    </label>
                    <input
                      type="number"
                      className="ongkir-form__input"
                      value={form.harga_ongkir}
                      onChange={(e) => setForm({ ...form, harga_ongkir: e.target.value })}
                      placeholder="15000"
                      required
                    />
                  </div>
                  <div className="ongkir-form__field">
                    <label className="ongkir-checkbox">
                      <input
                        type="checkbox"
                        checked={form.is_active}
                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      />
                      <span className="ongkir-checkbox__mark"></span>
                      <span className="ongkir-checkbox__label">Kota Aktif</span>
                    </label>
                  </div>
                  <div className="ongkir-form__actions">
                    <button type="button" className="ongkir-btn ongkir-btn--secondary" onClick={() => setShowForm(false)}>
                      Batal
                    </button>
                    <button type="submit" className="ongkir-btn ongkir-btn--primary" disabled={saving}>
                      {saving ? (
                        <>
                          <RefreshCw size={16} className="ongkir-btn__spinner" />
                          Menyimpan...
                        </>
                      ) : (
                        <>
                          Simpan
                          <Check size={16} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Confirmation Modal */}
          {deleteId !== null && (
            <div className="ongkir-modal-overlay" onClick={() => setDeleteId(null)}>
              <div className="ongkir-modal ongkir-modal--confirm">
                <div className="ongkir-modal__icon ongkir-modal__icon--warning">
                  <AlertTriangle size={32} />
                </div>
                <h2 className="ongkir-modal__title">Konfirmasi Hapus</h2>
                <p className="ongkir-modal__desc">
                  Apakah Anda yakin ingin menghapus data ongkir kota ini? Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="ongkir-form__actions ongkir-form__actions--center">
                  <button className="ongkir-btn ongkir-btn--secondary" onClick={() => setDeleteId(null)}>
                    Batal
                  </button>
                  <button className="ongkir-btn ongkir-btn--danger" onClick={() => handleDelete(deleteId)}>
                    <Trash2 size={16} />
                    Ya, Hapus
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
