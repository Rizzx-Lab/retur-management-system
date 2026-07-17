/**
 * PaketReturView - Admin listing page for PaketRetur (package/parcel data)
 * Redesigned with StackBlitz design (glassmorphism filter panel, modern table)
 * All functionality preserved - only UI changed
 */

import { useEffect, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import axios from 'axios';
import { Eye, Search, X, AlertCircle, ChevronLeft, ChevronRight, Filter, Package, Calendar } from 'lucide-react';
import * as paketApi from '../../services/paketApi';
import * as masterDataApi from '../../services/masterDataApi';
import type {
  PaketListRow,
  PaketDetailResponse,
} from '../../services/paketApi';
import type { EnumBrand, EnumPlatform, EnumEkspedisi } from '../../types';

// ─── Status badge ───────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; className: string; bgColor: string; textColor: string; dotColor: string }> = {
  draft: {
    label: 'Draft',
    className: 'paket-status--draft',
    bgColor: '#f3f4f6',
    textColor: '#6b7280',
    dotColor: '#9ca3af',
  },
  tahap1_completed: {
    label: 'Tahap 1',
    className: 'paket-status--tahap1',
    bgColor: '#fef3c7',
    textColor: '#92400e',
    dotColor: '#f59e0b',
  },
  tahap2_completed: {
    label: 'Tahap 2',
    className: 'paket-status--tahap2',
    bgColor: '#dbeafe',
    textColor: '#1e40af',
    dotColor: '#3b82f6',
  },
  synced: {
    label: 'Synced',
    className: 'paket-status--synced',
    bgColor: '#d1fae5',
    textColor: '#065f46',
    dotColor: '#10b981',
  },
  pending: {
    label: 'Pending',
    className: 'paket-status--pending',
    bgColor: '#fef3c7',
    textColor: '#92400e',
    dotColor: '#f59e0b',
  },
  completed: {
    label: 'Completed',
    className: 'paket-status--completed',
    bgColor: '#d1fae5',
    textColor: '#065f46',
    dotColor: '#10b981',
  },
  scanned: {
    label: 'Scanned',
    className: 'paket-status--scanned',
    bgColor: '#dbeafe',
    textColor: '#1e40af',
    dotColor: '#3b82f6',
  },
  dispute: {
    label: 'Dispute',
    className: 'paket-status--dispute',
    bgColor: '#fee2e2',
    textColor: '#991b1b',
    dotColor: '#ef4444',
  },
};

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      padding: '4px 12px',
      borderRadius: '999px',
      fontSize: '11px',
      fontWeight: 700,
      backgroundColor: config.bgColor,
      color: config.textColor,
    }}>
      <span style={{
        width: '6px',
        height: '6px',
        borderRadius: '50%',
        backgroundColor: config.dotColor,
        animation: 'pulse-dot 2s infinite',
      }} />
      {config.label}
    </span>
  );
}

// ─── Format helpers ────────────────────────────────────────────────────────────

function formatRupiah(value: number | null | undefined): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDatetime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name: string): string {
  if (!name) return '?';
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

function getColorFromString(str: string): string {
  const colors = ['#2F9179', '#6BC9AA', '#95D3BA', '#505F76', '#B7C8E1'];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function is401(e: unknown): boolean {
  return axios.isAxiosError(e) && e.response?.status === 401;
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function DetailModal({ paketId, onClose, navigate }: { paketId: string; onClose: () => void; navigate: NavigateFunction }) {
  const [detail, setDetail] = useState<PaketDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    paketApi.getPaketDetail(paketId)
      .then(setDetail)
      .catch((e: unknown) => {
        if (is401(e)) { onClose(); navigate('/login'); return; }
        setError(e instanceof Error ? e.message : 'Gagal memuat data.');
      })
      .finally(() => setLoading(false));
  }, [paketId, navigate, onClose]);

  const dr = detail?.data_resi;
  const dp = detail?.data_produk ?? [];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '16px',
    }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '16px',
        padding: '24px',
        width: '100%',
        maxWidth: '720px',
        maxHeight: '90vh',
        overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
            Detail Paket
          </h2>
          <button onClick={onClose} style={{
            padding: '4px 8px',
            background: 'transparent',
            border: 'none',
            color: 'var(--color-ink-muted)',
            cursor: 'pointer',
          }}>
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" style={{ width: '24px', height: '24px' }} />
            <span>Memuat...</span>
          </div>
        )}
        {error && (
          <div style={{ padding: '12px 16px', background: '#fee2e2', borderRadius: '8px', color: '#991b1b', marginBottom: '12px' }}>
            {error}
          </div>
        )}

        {!loading && detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Paket summary */}
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 12px' }}>
                Informasi Paket
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: '12px',
              }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ID</span>
                  <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block', fontFamily: 'monospace' }}>{detail.paket.id}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tanggal</span>
                  <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{formatDatetime(detail.paket.tanggal)}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</span>
                  <StatusBadge status={detail.paket.status} />
                </div>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kode Toko</span>
                  <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block', fontFamily: 'monospace' }}>
                    {detail.tabel_kode?.kode_toko ?? '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Kerugian summary */}
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 12px' }}>
                Ringkasan Kerugian
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '12px',
              }}>
                <div style={{ padding: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kerugian Produk</span>
                  <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-danger)', display: 'block' }}>
                    {formatRupiah(detail.paket.total_kerugian_produk)}
                  </span>
                </div>
                <div style={{ padding: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kerugian Ongkir</span>
                  <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-danger)', display: 'block' }}>
                    {formatRupiah(detail.paket.ongkir_kerugian)}
                  </span>
                </div>
                <div style={{ padding: '12px', background: 'rgba(47, 145, 121, 0.08)', borderRadius: '8px', border: '1px solid var(--color-primary)' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Kerugian</span>
                  <span style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-danger)', display: 'block' }}>
                    {formatRupiah(detail.paket.total_kerugian)}
                  </span>
                </div>
              </div>
            </div>

            {/* Data Resi */}
            {dr && (
              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Data Resi
                  {dr.has_low_confidence && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#92400e',
                      background: '#fef3c7',
                      padding: '2px 8px',
                      borderRadius: '999px',
                    }}>
                      <AlertCircle size={12} />
                      Low confidence
                    </span>
                  )}
                </h3>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                  gap: '12px',
                }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Nomor Resi</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block', fontFamily: 'monospace' }}>{dr.nomor_resi ?? '—'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Jenis Shipping</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{dr.jenis_shipping?.nama ?? '—'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{dr.brand?.nama ?? '—'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Platform</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{dr.platform?.nama ?? '—'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ekspedisi</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{dr.ekspedisi?.nama ?? '—'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kota Pelanggan</span>
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>{dr.kota_pelanggan ?? '—'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Data Produk */}
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 12px' }}>
                Produk ({dp.length} item)
              </h3>
              {dp.length === 0 ? (
                <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', fontStyle: 'italic' }}>Belum ada produk yang dipindai.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '8px 12px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Produk</th>
                      <th style={{ textAlign: 'left', padding: '8px 12px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Barcode</th>
                      <th style={{ textAlign: 'center', padding: '8px 12px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Qty</th>
                      <th style={{ textAlign: 'right', padding: '8px 12px', background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border-strong)' }}>Kerugian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dp.map((item) => (
                      <tr key={item.id}>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)' }}>
                          {item.nama_produk_snapshot}
                          {item.is_manual_input && (
                            <span style={{
                              fontSize: '10px',
                              fontWeight: 600,
                              color: '#92400e',
                              background: '#fef3c7',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              marginLeft: '6px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                            }}>manual</span>
                          )}
                        </td>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)', fontFamily: 'monospace', fontSize: '12px' }}>
                          {item.barcode_snapshot ?? '—'}
                        </td>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink)', textAlign: 'center' }}>
                          {item.qty}
                        </td>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-danger)', textAlign: 'right', fontWeight: 600 }}>
                          {formatRupiah(item.kerugian_per_baris)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main View ─────────────────────────────────────────────────────────────────

export function PaketReturView() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<PaketListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Filter state
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [brandId, setBrandId] = useState('');
  const [platformId, setPlatformId] = useState('');
  const [ekspedisiId, setEkspedisiId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Lookup data for dropdowns
  const [brands, setBrands] = useState<EnumBrand[]>([]);
  const [platforms, setPlatforms] = useState<EnumPlatform[]>([]);
  const [ekspedisis, setEkspedisis] = useState<EnumEkspedisi[]>([]);

  // Detail modal
  const [detailId, setDetailId] = useState<string | null>(null);

  // Load lookup data once
  useEffect(() => {
    Promise.all([
      masterDataApi.listBrands({ include_inactive: false }).then(r => r.data),
      masterDataApi.listPlatforms({ include_inactive: false }).then(r => r.data),
      masterDataApi.listEkspedisi({}).then(r => r.data),
    ]).then(([b, p, e]) => {
      setBrands(b);
      setPlatforms(p);
      setEkspedisis(e);
    }).catch(() => {});
  }, []);

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params: Parameters<typeof paketApi.listPaket>[0] = {
        page: p,
        per_page: 20,
      };
      if (search) params.search = search;
      if (status) params.status = status;
      if (brandId) params.brand_id = Number(brandId);
      if (platformId) params.platform_id = Number(platformId);
      if (ekspedisiId) params.ekspedisi_id = Number(ekspedisiId);
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const res = await paketApi.listPaket(params);
      setRows(res.data);
      setPage(res.current_page);
      setLastPage(res.last_page);
      setTotal(res.total);
    } catch (e: unknown) {
      if (is401(e)) {
        navigate('/login');
        return;
      }
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, [search, status, brandId, platformId, ekspedisiId, dateFrom, dateTo, navigate]);

  useEffect(() => { load(); }, [load]);

  function handleFilterChange() {
    load(1);
  }

  function clearFilters() {
    setSearch('');
    setStatus('');
    setBrandId('');
    setPlatformId('');
    setEkspedisiId('');
    setDateFrom('');
    setDateTo('');
    load(1);
  }

  const hasActiveFilters = search || status || brandId || platformId || ekspedisiId || dateFrom || dateTo;

  // ─── RENDER ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px', width: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
            Data Paket
          </h1>
          <p style={{ fontSize: '16px', color: 'var(--color-ink-muted)', margin: 0 }}>
            Manage and track all return packages within the system.
          </p>
        </div>

        {/* Total Packages Card */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '16px',
          padding: '12px 24px',
          background: 'white',
          borderRadius: '12px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          border: '1px solid var(--color-border)',
          alignSelf: 'flex-start',
        }}>
          <div style={{
            padding: '8px',
            background: 'rgba(47, 145, 121, 0.1)',
            borderRadius: '8px',
            color: 'var(--color-primary)',
          }}>
            <Package size={20} />
          </div>
          <div>
            <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: 0 }}>Total Packages</p>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {total.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* ── Glassmorphism Filter Panel ── */}
      <section style={{
        position: 'relative',
        borderRadius: '16px',
        padding: '24px',
        background: 'rgba(255, 255, 255, 0.8)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(191, 201, 195, 0.3)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        marginBottom: '20px',
        overflow: 'hidden',
      }}>
        {/* Decorative blur */}
        <div style={{
          position: 'absolute',
          right: '-80px',
          top: '-80px',
          width: '256px',
          height: '256px',
          background: 'rgba(47, 145, 121, 0.05)',
          borderRadius: '50%',
          filter: 'blur(80px)',
        }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', position: 'relative', zIndex: 1 }}>
          <Filter size={20} style={{ color: 'var(--color-primary)' }} />
          <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
            Smart Filters
          </h3>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '20px',
          position: 'relative',
          zIndex: 1,
        }}>
          {/* Date Range */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>
              Date Range
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={dateFrom && dateTo ? `${formatDate(dateFrom)} - ${formatDate(dateTo)}` : ''}
                placeholder="Pilih tanggal"
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  background: 'white',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'all 0.2s',
                  cursor: 'pointer',
                }}
                onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
                readOnly
                onClick={(e) => {
                  // Simple date picker fallback - show two date inputs inline
                  const container = document.createElement('div');
                  container.style.display = 'flex';
                  container.style.gap = '8px';
                  container.style.position = 'absolute';
                  container.style.top = '100%';
                  container.style.left = '0';
                  container.style.background = 'white';
                  container.style.padding = '12px';
                  container.style.borderRadius = '8px';
                  container.style.border = '1px solid var(--color-border)';
                  container.style.boxShadow = '0 4px 16px rgba(0,0,0,0.1)';
                  container.style.zIndex = '10';
                  container.style.marginTop = '4px';
                  
                  const fromInput = document.createElement('input');
                  fromInput.type = 'date';
                  fromInput.value = dateFrom;
                  fromInput.style.padding = '6px 10px';
                  fromInput.style.border = '1px solid var(--color-border)';
                  fromInput.style.borderRadius = '6px';
                  fromInput.style.fontSize = '13px';
                  fromInput.placeholder = 'From';
                  
                  const toInput = document.createElement('input');
                  toInput.type = 'date';
                  toInput.value = dateTo;
                  toInput.style.padding = '6px 10px';
                  toInput.style.border = '1px solid var(--color-border)';
                  toInput.style.borderRadius = '6px';
                  toInput.style.fontSize = '13px';
                  toInput.placeholder = 'To';
                  
                  const applyBtn = document.createElement('button');
                  applyBtn.textContent = 'Apply';
                  applyBtn.style.padding = '6px 16px';
                  applyBtn.style.background = 'var(--color-primary)';
                  applyBtn.style.color = 'white';
                  applyBtn.style.border = 'none';
                  applyBtn.style.borderRadius = '6px';
                  applyBtn.style.fontSize = '13px';
                  applyBtn.style.fontWeight = '600';
                  applyBtn.style.cursor = 'pointer';
                  
                  applyBtn.onclick = () => {
                    setDateFrom(fromInput.value);
                    setDateTo(toInput.value);
                    handleFilterChange();
                    container.remove();
                  };
                  
                  container.appendChild(fromInput);
                  container.appendChild(toInput);
                  container.appendChild(applyBtn);
                  
                  // Remove existing container
                  const existing = e.currentTarget.parentElement?.querySelector('div:last-child');
                  if (existing && existing !== container) existing.remove();
                  
                  e.currentTarget.parentElement?.appendChild(container);
                }}
              />
              <Calendar size={16} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
            </div>
          </div>

          {/* Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>
              Status
            </label>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); handleFilterChange(); }}
              style={{
                width: '100%',
                padding: '10px 16px',
                background: 'white',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                transition: 'all 0.2s',
                appearance: 'none',
                cursor: 'pointer',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            >
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="tahap1_completed">Tahap 1</option>
              <option value="tahap2_completed">Tahap 2</option>
              <option value="synced">Synced</option>
            </select>
          </div>

          {/* Brand */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>
              Brand
            </label>
            <select
              value={brandId}
              onChange={(e) => { setBrandId(e.target.value); handleFilterChange(); }}
              style={{
                width: '100%',
                padding: '10px 16px',
                background: 'white',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                transition: 'all 0.2s',
                appearance: 'none',
                cursor: 'pointer',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.nama}</option>
              ))}
            </select>
          </div>

          {/* Platform */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>
              Platform
            </label>
            <select
              value={platformId}
              onChange={(e) => { setPlatformId(e.target.value); handleFilterChange(); }}
              style={{
                width: '100%',
                padding: '10px 16px',
                background: 'white',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                transition: 'all 0.2s',
                appearance: 'none',
                cursor: 'pointer',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            >
              <option value="">All Platforms</option>
              {platforms.map((p) => (
                <option key={p.id} value={p.id}>{p.nama}</option>
              ))}
            </select>
          </div>

          {/* Expedition + Search */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>
              Expedition
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <select
                value={ekspedisiId}
                onChange={(e) => { setEkspedisiId(e.target.value); handleFilterChange(); }}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: 'white',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'all 0.2s',
                  appearance: 'none',
                  cursor: 'pointer',
                }}
                onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
              >
                <option value="">All Expeditions</option>
                {ekspedisis.map((e) => (
                  <option key={e.id} value={e.id}>{e.nama}</option>
                ))}
              </select>
              <button
                onClick={() => load(1)}
                style={{
                  padding: '10px 16px',
                  background: 'var(--color-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Search size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Reset Filter - if active */}
        {hasActiveFilters && (
          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={clearFilters}
              style={{
                padding: '6px 16px',
                background: 'transparent',
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 500,
                color: 'var(--color-ink-muted)',
                cursor: 'pointer',
              }}
            >
              Reset Filter
            </button>
          </div>
        )}
      </section>

      {/* ── Table ── */}
      <div style={{
        background: 'white',
        borderRadius: '16px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        border: '1px solid rgba(191, 201, 195, 0.3)',
        overflow: 'hidden',
      }}>
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" style={{ width: '32px', height: '32px' }} />
            <span>Memuat data...</span>
          </div>
        ) : error ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>
            {error}
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <p style={{ fontSize: '16px', margin: 0 }}>
              {hasActiveFilters ? 'Tidak ada hasil untuk filter yang dipilih.' : 'Belum ada data paket.'}
            </p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '14px',
              }}>
                <thead>
                  <tr style={{ background: 'var(--color-surface-sunken)', borderBottom: '1px solid rgba(191, 201, 195, 0.3)' }}>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Scan Date</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>No Resi</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Store/Brand</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Platform</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Expedition</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Status</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)' }}>Phase 1 &amp; 2</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', textAlign: 'right' }}>Total Loss</th>
                    <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const brandInitials = row.brand ? getInitials(row.brand) : '?';
                    const brandColor = row.brand ? getColorFromString(row.brand) : '#2F9179';
                    const timeStr = row.tanggal ? new Date(row.tanggal).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';

                    return (
                      <tr key={row.id} style={{ transition: 'background 0.15s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-surface-sunken)'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-ink)', margin: 0 }}>
                            {formatDate(row.tanggal)}
                          </p>
                          {timeStr && (
                            <p style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: '2px 0 0' }}>
                              {timeStr}
                            </p>
                          )}
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <span style={{
                            fontSize: '12px',
                            fontWeight: 500,
                            fontFamily: 'monospace',
                            background: 'rgba(208, 225, 251, 0.3)',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            color: 'var(--color-secondary)',
                          }}>
                            {row.nomor_resi ?? '—'}
                          </span>
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '8px',
                              background: `rgba(${parseInt(brandColor.slice(1,3), 16)}, ${parseInt(brandColor.slice(3,5), 16)}, ${parseInt(brandColor.slice(5,7), 16)}, 0.1)`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '10px',
                              fontWeight: 'bold',
                              color: brandColor,
                              flexShrink: 0,
                            }}>
                              {brandInitials}
                            </div>
                            <div>
                              <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
                                {row.brand ?? '—'}
                              </p>
                              <p style={{ fontSize: '10px', color: 'var(--color-ink-muted)', margin: 0 }}>
                                {row.kode_toko ?? '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '4px',
                              background: 'var(--color-primary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '8px',
                              fontWeight: 'bold',
                              color: 'white',
                            }}>
                              {row.platform ? row.platform.substring(0, 1).toUpperCase() : '?'}
                            </span>
                            <span style={{ fontSize: '14px', color: 'var(--color-ink)' }}>
                              {row.platform ?? '—'}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle', fontSize: '14px', color: 'var(--color-ink)' }}>
                          {row.ekspedisi ?? '—'}
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <StatusBadge status={row.status} />
                          {row.has_low_confidence && (
                            <span style={{ marginLeft: '4px', display: 'inline-flex', alignItems: 'center', color: '#92400e' }} title="Low confidence — perlu review">
                              <AlertCircle size={12} />
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle' }}>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {/* Worker avatars - simplified */}
                            {row.worker_tahap1 && (
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: getColorFromString(row.worker_tahap1),
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '11px',
                                fontWeight: 600,
                                border: '2px solid white',
                              }}>
                                {getInitials(row.worker_tahap1)}
                              </div>
                            )}
                            {!row.worker_tahap1 && (
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'var(--color-border)',
                                color: 'var(--color-ink-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '11px',
                                fontWeight: 600,
                                border: '2px solid white',
                              }}>
                                ?
                              </div>
                            )}
                            {row.worker_tahap2 && (
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: getColorFromString(row.worker_tahap2 + '2'),
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '11px',
                                fontWeight: 600,
                                border: '2px solid white',
                                marginLeft: '-8px',
                              }}>
                                {getInitials(row.worker_tahap2)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle', textAlign: 'right', fontSize: '14px', fontWeight: 700, color: 'var(--color-danger)' }}>
                          {formatRupiah(row.total_kerugian)}
                        </td>
                        <td style={{ padding: '16px 24px', verticalAlign: 'middle', textAlign: 'center' }}>
                          <button
                            onClick={() => setDetailId(row.id)}
                            style={{
                              padding: '8px',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: '50%',
                              cursor: 'pointer',
                              color: 'var(--color-primary)',
                              transition: 'all 0.15s',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(47, 145, 121, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                            title="Lihat detail"
                          >
                            <Eye size={18} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div style={{
              padding: '16px 24px',
              borderTop: '1px solid rgba(191, 201, 195, 0.3)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'var(--color-surface-sunken)',
            }}>
              <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>
                Showing {rows.length} of {total.toLocaleString()} packages
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => load(page - 1)}
                  disabled={page <= 1}
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: page <= 1 ? 'not-allowed' : 'pointer',
                    opacity: page <= 1 ? 0.3 : 1,
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={{ fontSize: '14px', fontWeight: 500, padding: '0 8px' }}>
                  {page} / {lastPage}
                </span>
                <button
                  onClick={() => load(page + 1)}
                  disabled={page >= lastPage}
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: page >= lastPage ? 'not-allowed' : 'pointer',
                    opacity: page >= lastPage ? 0.3 : 1,
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detail modal */}
      {detailId && (
        <DetailModal paketId={detailId} onClose={() => setDetailId(null)} navigate={navigate} />
      )}
    </div>
  );
}