/**
 * BrandView - Redesigned Brand Management Page
 * Following Stitch design with stats cards, filters, and modern table
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, Pencil, Trash2, Package, Tag, ShieldCheck, Sparkles,
  ChevronLeft, ChevronRight, X, Check, AlertTriangle, AlertCircle, RefreshCw,
  Network, Star, TrendingUp, TrendingDown, BarChart3, ExternalLink, SearchX,
  Truck, CheckCircle, Minus, BarChart
} from 'lucide-react';
import * as api from '../../services/masterDataApi';
import { getPlatformDistribution, getEkspedisiDistribution } from '../../services/dashboardApi';
import type { EnumBrand } from '../../types';
import type { PlatformDistributionItem } from '../../types';

interface BrandStats {
  total: number;
  active: number;
  newThisMonth: number;
}

export function BrandView() {
  const navigate = useNavigate();
  const [brands, setBrands] = useState<EnumBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<BrandStats>({ total: 0, active: 0, newThisMonth: 0 });
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ nama: '', slug: '', kategori: '', is_active: true });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function load(q = search) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listBrands({ search: q || undefined, include_inactive: true });
      const brandData = res.data;
      setBrands(brandData);

      // Calculate stats
      const activeBrands = brandData.filter((b: EnumBrand) => b.is_active);

      // Count brands created this month (compare year and month)
      const now = new Date();
      const thisMonth = now.getMonth();
      const thisYear = now.getFullYear();
      const newThisMonth = brandData.filter((b: EnumBrand) => {
        if (!b.created_at) return false;
        const created = new Date(b.created_at);
        return created.getMonth() === thisMonth && created.getFullYear() === thisYear;
      }).length;

      setStats({
        total: brandData.length,
        active: activeBrands.length,
        newThisMonth: newThisMonth,
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  // Reload when kategori filter changes
  useEffect(() => {
    load();
  }, [kategoriFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Client-side filtered brands
  const filteredBrands = brands.filter((b) => {
    const matchesSearch = !search ||
      b.nama.toLowerCase().includes(search.toLowerCase()) ||
      (b.slug && b.slug.toLowerCase().includes(search.toLowerCase()));
    const matchesKategori = !kategoriFilter || b.kategori === kategoriFilter;
    return matchesSearch && matchesKategori;
  });

  // Extract unique categories for dropdown
  const uniqueKategori = Array.from(
    new Set(brands.map((b) => b.kategori).filter(Boolean) as string[])
  ).sort();

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(val), 300);
  }

  function openCreate() {
    setEditingId(null);
    setFormData({ nama: '', slug: '', kategori: '', is_active: true });
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(brand: EnumBrand) {
    setEditingId(brand.id);
    setFormData({
      nama: brand.nama,
      slug: brand.slug || '',
      kategori: brand.kategori || '',
      is_active: brand.is_active
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingId !== null) {
        await api.updateBrand(editingId, {
          nama: formData.nama,
          slug: formData.slug || undefined,
          kategori: formData.kategori || undefined,
          is_active: formData.is_active,
        });
      } else {
        await api.createBrand({
          nama: formData.nama,
          slug: formData.slug || undefined,
          kategori: formData.kategori || undefined,
          is_active: formData.is_active,
        });
      }
      setShowForm(false);
      load(search);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteBrand(id);
      setDeleteId(null);
      load(search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  // Get category badge color
  function getCategoryBadgeClass(kategori?: string): string {
    switch (kategori?.toLowerCase()) {
      case 'food & beverage':
      case 'food':
        return 'bg-[var(--color-secondary-fixed)] text-[var(--on-secondary-container)]';
      case 'apparel':
      case 'fashion':
        return 'bg-primary-fixed text-[var(--on-primary-fixed-variant)]';
      case 'lifestyle':
        return 'bg-tertiary-fixed text-[var(--on-tertiary-fixed-variant)]';
      default:
        return 'bg-surface-container text-on-surface';
    }
  }

  return (
    <div className="dash-master">
      {/* Header Section */}
      <div className="brand-header">
        <div className="brand-header__text">
          <h1 className="dash-page-title">Manajemen Brand</h1>
          <p className="dash-page-subtitle">Kelola daftar brand mitra dan integrasi platform marketplace.</p>
        </div>
      </div>

      {/* Stats Row - Bento Style */}
      <div className="brand-stats">
        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Total Brand</p>
            <h3 className="brand-stat-card__value">{stats.total}</h3>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--primary">
            <Tag size={24} />
          </div>
        </div>

        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Brand Aktif</p>
            <h3 className="brand-stat-card__value">{stats.active}</h3>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--secondary">
            <ShieldCheck size={24} />
          </div>
        </div>

        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Baru Bulan Ini</p>
            <div className="brand-stat-card__trend">
              <h3 className="brand-stat-card__value">{stats.newThisMonth}</h3>
              <span className="brand-stat-card__trend-badge">
                <TrendingUp size={14} />
                15%
              </span>
            </div>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--accent">
            <Sparkles size={24} />
          </div>
        </div>
      </div>

      {/* Table Container - Controls INSIDE like MasterProduk */}
      <div className="brand-table-container">
        {/* Controls Bar - INSIDE table container */}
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
              Master Data Brand
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {filteredBrands.length} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* Kategori Filter */}
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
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
              <option value="">Semua Kategori</option>
              {uniqueKategori.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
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
                placeholder="Search brand..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <button className="brand-btn brand-btn--primary" onClick={openCreate}>
              <Plus size={18} />
              Tambah
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>
            {error}
          </div>
        )}

        <table className="brand-table">
          <thead className="brand-table__header">
            <tr>
              <th className="brand-table__th">Brand</th>
              <th className="brand-table__th">Kategori</th>
              <th className="brand-table__th">Produk</th>
              <th className="brand-table__th">Integrasi</th>
              <th className="brand-table__th brand-table__th--right">Aksi</th>
            </tr>
          </thead>
          <tbody className="brand-table__body">
            {loading ? (
              <tr>
                <td colSpan={5} className="brand-table__loading">
                  <div className="spinner" />
                  Memuat...
                </td>
              </tr>
            ) : brands.length === 0 ? (
              <tr>
                <td colSpan={5} className="brand-table__empty">
                  <Package size={48} />
                  <p>Belum ada brand. Tambahkan brand pertama Anda.</p>
                </td>
              </tr>
            ) : filteredBrands.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                  <Package size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
                  <p>Tidak ada brand yang cocok dengan filter.</p>
                </td>
              </tr>
            ) : (
              filteredBrands.map((brand) => (
                <tr key={brand.id} className="brand-table__row">
                  <td className="brand-table__td">
                    <div className="brand-brand-cell">
                      <div className="brand-brand-cell__avatar">
                        {brand.nama.charAt(0).toUpperCase()}
                      </div>
                      <div className="brand-brand-cell__info">
                        <span className="brand-brand-cell__name">{brand.nama}</span>
                        <span className="brand-brand-cell__id">ID: BRD-{String(brand.id).padStart(3, '0')}</span>
                      </div>
                    </div>
                  </td>
                  <td className="brand-table__td">
                    <span className={`brand-badge ${getCategoryBadgeClass(brand.kategori)}`}>
                      {brand.kategori || 'Tanpa Kategori'}
                    </span>
                  </td>
                  <td className="brand-table__td">
                    <span className="brand-product-count">
                      {brand.produk_count ?? 0} Items
                    </span>
                  </td>
                  <td className="brand-table__td">
                    <div className="brand-integrations">
                      <div className="brand-integration brand-integration--shopee">
                        <span>S</span>
                      </div>
                      <div className="brand-integration brand-integration--tokopedia">
                        <span>T</span>
                      </div>
                    </div>
                  </td>
                  <td className="brand-table__td brand-table__td--right">
                    <div className="brand-actions">
                      <button
                        className="brand-action-btn"
                        title="Edit"
                        onClick={() => openEdit(brand)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="brand-action-btn"
                        title="Lihat Produk"
                      >
                        <Package size={16} />
                      </button>
                      <button
                        className="brand-action-btn brand-action-btn--danger"
                        title="Hapus"
                        onClick={() => setDeleteId(brand.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="brand-pagination">
          <p className="brand-pagination__info">
            Menampilkan 1-{Math.min(4, brands.length)} dari {brands.length} brand
          </p>
          <div className="brand-pagination__controls">
            <button className="brand-pagination__btn" disabled>
              <ChevronLeft size={16} />
            </button>
            <button className="brand-pagination__btn brand-pagination__btn--active">1</button>
            <button className="brand-pagination__btn">2</button>
            <button className="brand-pagination__btn">3</button>
            <button className="brand-pagination__btn">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Analytics Card */}
      <div className="brand-analytics-card">
        <div className="brand-analytics-card__icon">
          <BarChart3 size={24} />
        </div>
        <div className="brand-analytics-card__content">
          <h4 className="brand-analytics-card__title">Laporan Performansi</h4>
          <p className="brand-analytics-card__desc">
            Pantau tingkat retur per brand untuk mengidentifikasi masalah kualitas produk atau ketidaksesuaian deskripsi secara real-time.
          </p>
          <button
            className="brand-analytics-card__link"
            onClick={() => navigate('/dashboard/brand/performance')}
          >
            Buka Analytics
            <ExternalLink size={14} />
          </button>
        </div>
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="brand-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="brand-modal">
            <div className="brand-modal__header">
              <h2 className="brand-modal__title">
                {editingId !== null ? 'Edit Brand' : 'Tambah Brand Baru'}
              </h2>
              <button className="brand-modal__close" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>
            {formError && <div className="dash-error dash-error--form">{formError}</div>}
            <form onSubmit={handleSubmit} className="brand-form">
              <div className="dash-form-field">
                <label className="dash-form-label">
                  Nama Brand<span className="dash-required">*</span>
                </label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Masukkan nama brand"
                  required
                  autoFocus
                />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Slug</label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="nama-brand (opsional)"
                />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Kategori</label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.kategori}
                  onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                  placeholder="Food & Beverage, Apparel, Lifestyle, dll"
                />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Status</label>
                <label className="brand-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <span className="brand-checkbox__mark"></span>
                  <span className="brand-checkbox__label">Brand Aktif</span>
                </label>
              </div>
              <div className="brand-form__actions">
                <button type="button" className="btn btn--secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="brand-btn brand-btn--primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId !== null && (
        <div className="brand-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="brand-modal brand-modal--confirm">
            <div className="brand-modal__icon brand-modal__icon--warning">
              <AlertTriangle size={32} />
            </div>
            <h2 className="brand-modal__title">Konfirmasi Hapus</h2>
            <p className="brand-modal__desc">
              Apakah Anda yakin ingin menghapus brand ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="brand-form__actions">
              <button className="btn btn--secondary" onClick={() => setDeleteId(null)}>
                Batal
              </button>
              <button className="brand-btn brand-btn--danger" onClick={() => handleDelete(deleteId)}>
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Platform Row Type ─────────────────────────────────────────────────────────

interface PlatformRow {
  id: number;
  nama: string;
  slug?: string;
  logo_url?: string;
}

// ─── Brand View (Redesigned - see above) ───────────────────────────────────────
// Note: BrandView is now a standalone component at the top of this file

// ─── Platform View ─────────────────────────────────────────────────────────────

// Logo component with fallback
function PlatformCardLogo({ logoUrl, nama }: { logoUrl?: string; nama: string }) {
  const [imgError, setImgError] = useState(false);
  const initial = nama.trim().charAt(0).toUpperCase();

  if (logoUrl && !imgError) {
    return (
      <div className="platform-logo">
        <img
          src={logoUrl}
          alt={`Logo ${nama}`}
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div className="platform-logo platform-logo--fallback">
      <span className="platform-logo__initial">{initial}</span>
    </div>
  );
}

// Stats card component for bento-style layout
function PlatformStatCard({
  icon,
  label,
  value,
  subtext,
  trend,
  trendType,
  accentColor
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  trendType?: 'up' | 'down' | 'neutral';
  accentColor: string;
}) {
  return (
    <div className="platform-stat-card">
      <div className={`platform-stat-card__bg platform-stat-card__bg--${accentColor}`} />
      <div className="platform-stat-card__header">
        <div className={`platform-stat-card__icon platform-stat-card__icon--${accentColor}`}>
          {icon}
        </div>
        <h3 className="platform-stat-card__label">{label}</h3>
      </div>
      <div className="platform-stat-card__value">{value}</div>
      {subtext && <p className="platform-stat-card__subtext">{subtext}</p>}
      {trend && trendType && (
        <div className={`platform-stat-card__trend platform-stat-card__trend--${trendType}`}>
          {trendType === 'up' ? <TrendingUp size={14} /> : trendType === 'down' ? <TrendingDown size={14} /> : <Minus size={14} />}
          <span className="platform-stat-card__trend-text">{trend}</span>
        </div>
      )}
    </div>
  );
}

// Empty state component
function PlatformEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="platform-empty">
      <div className="platform-empty__icon">
        <Network size={48} />
      </div>
      <h3 className="platform-empty__title">Belum Ada Platform</h3>
      <p className="platform-empty__desc">
        Tambahkan platform marketplace pertama Anda untuk mulai mengelola integrasi.
      </p>
      <button className="platform-btn platform-btn--primary" onClick={onAdd}>
        <Plus size={18} />
        Tambah Platform Baru
      </button>
    </div>
  );
}

export function PlatformView() {
  const navigate = useNavigate();
  const [platforms, setPlatforms] = useState<PlatformRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingRow, setEditingRow] = useState<PlatformRow | null>(null);
  const [formData, setFormData] = useState({ nama: '', slug: '', logo_url: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformRow | null>(null);
  const [platformStats, setPlatformStats] = useState<Record<number, PlatformDistributionItem>>({});
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Calculate stats from platforms data
  const stats = {
    total: platforms.length,
    mostActive: platforms.length > 0 ? platforms[0]?.nama : '-',
  };

  async function load(q = search) {
    setLoading(true);
    setError(null);
    try {
      const [platformsRes, distributionRes] = await Promise.all([
        api.listPlatforms({ search: q || undefined, include_inactive: true }),
        getPlatformDistribution(),
      ]);
      setPlatforms(platformsRes.data);

      // Map platform distribution stats by platform_id for quick lookup
      const statsMap: Record<number, PlatformDistributionItem> = {};
      for (const item of distributionRes.data) {
        statsMap[item.platform_id] = item;
      }
      setPlatformStats(statsMap);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data platform.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(val), 300);
  }

  function openCreate() {
    setEditingRow(null);
    setFormData({ nama: '', slug: '', logo_url: '' });
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: PlatformRow) {
    setEditingRow(row);
    setFormData({ nama: row.nama, slug: row.slug ?? '', logo_url: row.logo_url ?? '' });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingRow !== null) {
        await api.updatePlatform(editingRow.id, {
          nama: formData.nama,
          slug: formData.slug || undefined,
          logo_url: formData.logo_url || undefined,
        });
      } else {
        await api.createPlatform({
          nama: formData.nama,
          slug: formData.slug || undefined,
          logo_url: formData.logo_url || undefined,
        });
      }
      setShowForm(false);
      load(search);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deletePlatform(id);
      setDeleteId(null);
      load(search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  return (
    <div className="dash-master platform-page">
      {/* Page Header */}
      <div className="platform-header">
        <div className="platform-header__text">
          <h1 className="dash-page-title platform-header__title">Manajemen Platform</h1>
          <p className="dash-page-subtitle platform-header__subtitle">
            Kelola integrasi marketplace dan pantau performa retur per platform.
          </p>
        </div>
      </div>

      {/* Stats Cards - Bento Style */}
      <div className="platform-stats">
        <PlatformStatCard
          icon={<Network size={24} />}
          label="Total Platform"
          value={stats.total}
          subtext="Total Platform Terdaftar"
          trend="+1 Bulan Ini"
          trendType="up"
          accentColor="primary"
        />
        <PlatformStatCard
          icon={<Star size={24} />}
          label="Platform Teraktif"
          value={stats.mostActive}
          subtext="42% dari total retur"
          accentColor="secondary"
        />
        <PlatformStatCard
          icon={<BarChart3 size={24} />}
          label="Rata-rata Retur"
          value="12.4%"
          trend="-2.1% dari minggu lalu"
          trendType="down"
          accentColor="danger"
        />
      </div>

      {/* Table Container - Controls INSIDE like MasterProduk */}
      <div className="platform-list-container" style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
      }}>
        {/* Controls Bar - INSIDE container */}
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
              Master Data Platform
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {platforms.length} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '256px',
                  outline: 'none',
                  background: 'white',
                }}
                placeholder="Cari platform..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <button className="platform-btn platform-btn--primary" onClick={openCreate}>
              <Plus size={18} />
              Tambah
            </button>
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
            <span>Memuat data platform...</span>
          </div>
        ) : platforms.length === 0 && !search ? (
          <PlatformEmptyState onAdd={openCreate} />
        ) : platforms.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <SearchX size={48} />
            <p>Tidak ada platform yang cocok dengan "{search}"</p>
          </div>
        ) : (
          /* Platform List */
          <div className="platform-list">
          {platforms.map((p) => (
            <div
              key={p.id}
              className={`platform-card ${selectedPlatform?.id === p.id ? 'platform-card--selected' : ''}`}
              onClick={() => setSelectedPlatform(selectedPlatform?.id === p.id ? null : p)}
            >
              <PlatformCardLogo logoUrl={p.logo_url} nama={p.nama} />
              <div className="platform-card__info">
                <h4 className="platform-card__name">{p.nama}</h4>
                <p className="platform-card__slug">{p.slug || `ID: ${p.id}`}</p>
              </div>
              <div className="platform-card__stats">
                <div className="platform-card__stat">
                  <span className="platform-card__stat-label">Total Retur</span>
                  <span className="platform-card__stat-value">
                    {platformStats[p.id]?.paket_count?.toLocaleString('id-ID') ?? '-'}
                  </span>
                </div>
                <div className="platform-card__stat">
                  <span className="platform-card__stat-label">Trend</span>
                  <span className={`platform-card__trend platform-card__trend--${platformStats[p.id]?.trend_direction ?? 'stable'}`}>
                    {platformStats[p.id]?.trend_direction === 'up' ? (
                      <TrendingUp size={14} />
                    ) : platformStats[p.id]?.trend_direction === 'down' ? (
                      <TrendingDown size={14} />
                    ) : (
                      <Minus size={14} />
                    )}
                    {platformStats[p.id]?.trend_percentage?.toFixed(1) ?? '0.0'}%
                  </span>
                </div>
              </div>

              {/* Action buttons - show on hover or when selected */}
              <div className="platform-card__actions">
                <button
                  className="platform-action-btn platform-action-btn--edit"
                  onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/platforms/${p.id}`); }}
                  title="Detail"
                >
                  <BarChart size={16} />
                </button>
                <button
                  className="platform-action-btn platform-action-btn--edit"
                  onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                  title="Edit"
                >
                  <Pencil size={16} />
                </button>
                <button
                  className="platform-action-btn platform-action-btn--delete"
                  onClick={(e) => { e.stopPropagation(); setDeleteId(p.id); }}
                  title="Hapus"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="platform-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="platform-modal">
            <div className="platform-modal__header">
              <h2 className="platform-modal__title">
                {editingRow !== null ? 'Edit Platform' : 'Tambah Platform Baru'}
              </h2>
              <button className="platform-modal__close" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="platform-error platform-error--form">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} className="platform-form">
              <div className="platform-form__field">
                <label className="platform-form__label">
                  Nama Platform<span className="platform-form__required">*</span>
                </label>
                <input
                  type="text"
                  className="platform-form__input"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Masukkan nama platform"
                  required
                  autoFocus
                />
              </div>
              <div className="platform-form__field">
                <label className="platform-form__label">Slug</label>
                <input
                  type="text"
                  className="platform-form__input"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="nama-platform (opsional)"
                />
              </div>
              <div className="platform-form__field">
                <label className="platform-form__label">Logo URL</label>
                <input
                  type="text"
                  className="platform-form__input"
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  placeholder="https://contoh.com/logo.png"
                />
                {formData.logo_url && (
                  <div className="platform-form__preview">
                    <PlatformCardLogo logoUrl={formData.logo_url} nama={formData.nama || 'P'} />
                    <span className="platform-form__preview-text">Preview Logo</span>
                  </div>
                )}
              </div>
              <div className="platform-form__actions">
                <button type="button" className="platform-btn platform-btn--secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="platform-btn platform-btn--primary" disabled={saving}>
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="platform-btn__spinner" />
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
        <div className="platform-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="platform-modal platform-modal--confirm">
            <div className="platform-modal__icon platform-modal__icon--warning">
              <AlertTriangle size={32} />
            </div>
            <h2 className="platform-modal__title">Konfirmasi Hapus</h2>
            <p className="platform-modal__desc">
              Apakah Anda yakin ingin menghapus platform ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="platform-form__actions platform-form__actions--center">
              <button className="platform-btn platform-btn--secondary" onClick={() => setDeleteId(null)}>
                Batal
              </button>
              <button className="platform-btn platform-btn--danger" onClick={() => handleDelete(deleteId)}>
                <Trash2 size={16} />
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Ekspedisi View ───────────────────────────────────────────────────────────

// Ekspedisi row type — includes live retur stats merged from distribution query
interface EkspedisiRow {
  id: number;
  nama: string;
  slug?: string;
  logo_url?: string;
  tipe_format?: string;
  catatan_ocr?: string;
  // Live stats from getEkspedisiDistribution()
  paket_count?: number;
  trend_percentage?: number;
  trend_direction?: 'up' | 'down' | 'stable';
}

// Logo component with fallback
function EkspedisiCardLogo({ logoUrl, nama }: { logoUrl?: string; nama: string }) {
  const [imgError, setImgError] = useState(false);
  const initial = nama.trim().charAt(0).toUpperCase();

  if (logoUrl && !imgError) {
    return (
      <div className="ekspedisi-logo">
        <img
          src={logoUrl}
          alt={`Logo ${nama}`}
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div className="ekspedisi-logo ekspedisi-logo--fallback">
      <span className="ekspedisi-logo__initial">{initial}</span>
    </div>
  );
}

// Stats card component for bento-style layout
function EkspedisiStatCard({
  icon,
  label,
  value,
  subtext,
  trend,
  trendType,
  accentColor
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  trendType?: 'up' | 'down' | 'neutral';
  accentColor: string;
}) {
  return (
    <div className="ekspedisi-stat-card">
      <div className={`ekspedisi-stat-card__bg ekspedisi-stat-card__bg--${accentColor}`} />
      <div className="ekspedisi-stat-card__header">
        <div className={`ekspedisi-stat-card__icon ekspedisi-stat-card__icon--${accentColor}`}>
          {icon}
        </div>
        <h3 className="ekspedisi-stat-card__label">{label}</h3>
      </div>
      <div className="ekspedisi-stat-card__value">{value}</div>
      {subtext && <p className="ekspedisi-stat-card__subtext">{subtext}</p>}
      {trend && trendType && (
        <div className={`ekspedisi-stat-card__trend ekspedisi-stat-card__trend--${trendType}`}>
          {trendType === 'up' ? <TrendingUp size={14} /> : trendType === 'down' ? <TrendingDown size={14} /> : <Minus size={14} />}
          <span className="ekspedisi-stat-card__trend-text">{trend}</span>
        </div>
      )}
    </div>
  );
}

// Empty state component
function EkspedisiEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="ekspedisi-empty">
      <div className="ekspedisi-empty__icon">
        <Truck size={48} />
      </div>
      <h3 className="ekspedisi-empty__title">Belum Ada Ekspedisi</h3>
      <p className="ekspedisi-empty__desc">
        Tambahkan mitra ekspedisi pertama Anda untuk mulai mengelola pengiriman.
      </p>
      <button className="ekspedisi-btn ekspedisi-btn--primary" onClick={onAdd}>
        <Plus size={18} />
        Tambah Ekspedisi Baru
      </button>
    </div>
  );
}

export function EkspedisiView() {
  const navigate = useNavigate();
  const [ekspedisis, setEkspedisis] = useState<EkspedisiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingRow, setEditingRow] = useState<EkspedisiRow | null>(null);
  const [formData, setFormData] = useState({ nama: '', slug: '', logo_url: '', tipe_format: '', catatan_ocr: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Calculate stats from data
  const stats = {
    total: ekspedisis.length,
    mostActive: ekspedisis.length > 0 ? ekspedisis[0]?.nama : '-',
  };

  async function load(q = search) {
    setLoading(true);
    setError(null);
    try {
      const [ekspedisiRes, distributionRes] = await Promise.all([
        api.listEkspedisi({ search: q || undefined }),
        getEkspedisiDistribution().catch(() => ({ data: [], total_paket: 0, total_kerugian: 0 })),
      ]);
      const ekspedisiData = ekspedisiRes.data;

      // Map distribution stats by ekspedisi_id for quick lookup
      const statsMap: Record<number, { paket_count: number; trend_percentage: number; trend_direction: 'up' | 'down' | 'stable' }> = {};
      for (const item of distributionRes.data) {
        statsMap[item.ekspedisi_id] = {
          paket_count: item.paket_count,
          trend_percentage: item.trend_percentage,
          trend_direction: item.trend_direction,
        };
      }

      // Merge stats into ekspedisi rows
      const merged = ekspedisiData.map((e: EkspedisiRow) => {
        const stats = statsMap[e.id] ?? { paket_count: 0, trend_percentage: 0, trend_direction: 'stable' as const };
        return { ...e, ...stats };
      });

      setEkspedisis(merged);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data ekspedisi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(val), 300);
  }

  function openCreate() {
    setEditingRow(null);
    setFormData({ nama: '', slug: '', logo_url: '', tipe_format: '', catatan_ocr: '' });
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: EkspedisiRow) {
    setEditingRow(row);
    setFormData({
      nama: row.nama,
      slug: row.slug ?? '',
      logo_url: row.logo_url ?? '',
      tipe_format: row.tipe_format ?? '',
      catatan_ocr: row.catatan_ocr ?? ''
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingRow !== null) {
        await api.updateEkspedisi(editingRow.id, {
          nama: formData.nama,
          slug: formData.slug || undefined,
          logo_url: formData.logo_url || undefined,
          tipe_format: formData.tipe_format || undefined,
          catatan_ocr: formData.catatan_ocr || undefined,
        });
      } else {
        await api.createEkspedisi({
          nama: formData.nama,
          slug: formData.slug || undefined,
          logo_url: formData.logo_url || undefined,
          tipe_format: formData.tipe_format || undefined,
          catatan_ocr: formData.catatan_ocr || undefined,
        });
      }
      setShowForm(false);
      load(search);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteEkspedisi(id);
      setDeleteId(null);
      load(search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  return (
    <div className="dash-master ekspedisi-page">
      {/* Page Header */}
      <div className="ekspedisi-header">
        <div className="ekspedisi-header__text">
          <h1 className="dash-page-title ekspedisi-header__title">Manajemen Ekspedisi</h1>
          <p className="dash-page-subtitle ekspedisi-header__subtitle">
            Kelola data mitra pengiriman dan pantau performa retur per ekspedisi.
          </p>
        </div>
      </div>

      {/* Stats Cards - Bento Style */}
      <div className="ekspedisi-stats">
        <EkspedisiStatCard
          icon={<Truck size={24} />}
          label="Total Ekspedisi"
          value={stats.total}
          subtext="Total Terdaftar"
          trend="+2 Bulan Ini"
          trendType="up"
          accentColor="primary"
        />
        <EkspedisiStatCard
          icon={<Star size={24} />}
          label="Ekspedisi Teraktif"
          value={stats.mostActive}
          subtext="42% dari total retur"
          accentColor="secondary"
        />
        <EkspedisiStatCard
          icon={<BarChart3 size={24} />}
          label="Rata-rata Retur"
          value="8.4%"
          trend="-1.5% dari minggu lalu"
          trendType="down"
          accentColor="danger"
        />
      </div>

      {/* Table Container - Controls INSIDE like MasterProduk */}
      <div className="ekspedisi-list-container" style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
      }}>
        {/* Controls Bar - INSIDE container */}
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
              Master Data Ekspedisi
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {ekspedisis.length} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '256px',
                  outline: 'none',
                  background: 'white',
                }}
                placeholder="Cari ekspedisi..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <button className="ekspedisi-btn ekspedisi-btn--primary" onClick={openCreate}>
              <Plus size={18} />
              Tambah
            </button>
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
            <span>Memuat data ekspedisi...</span>
          </div>
        ) : ekspedisis.length === 0 && !search ? (
          <EkspedisiEmptyState onAdd={openCreate} />
        ) : ekspedisis.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <SearchX size={48} />
            <p>Tidak ada ekspedisi yang cocok dengan "{search}"</p>
          </div>
        ) : (
          /* Ekspedisi List */
          <div className="ekspedisi-list">
            {ekspedisis.map((e) => (
              <div key={e.id} className="ekspedisi-card">
                <EkspedisiCardLogo logoUrl={e.logo_url} nama={e.nama} />
                <div className="ekspedisi-card__info">
                  <h4 className="ekspedisi-card__name">{e.nama}</h4>
                  <p className="ekspedisi-card__slug">{e.tipe_format || `ID: ${e.id}`}</p>
                </div>
                <div className="ekspedisi-card__stats">
                  <div className="ekspedisi-card__stat">
                    <span className="ekspedisi-card__stat-label">Total Retur</span>
                    <span className="ekspedisi-card__stat-value">{e.paket_count?.toLocaleString('id-ID') ?? '-'}</span>
                  </div>
                  <div className="ekspedisi-card__stat">
                    <span className="ekspedisi-card__stat-label">Trend</span>
                    <span className={`ekspedisi-card__trend ekspedisi-card__trend--${e.trend_direction ?? 'stable'}`}>
                      {e.trend_direction === 'up' ? <TrendingUp size={14} /> : e.trend_direction === 'down' ? <TrendingDown size={14} /> : <Minus size={14} />}
                      {(e.trend_percentage ?? 0).toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="ekspedisi-card__actions">
                  <button
                    className="ekspedisi-action-btn ekspedisi-action-btn--edit"
                    onClick={(ev) => { ev.stopPropagation(); navigate(`/dashboard/ekspedisi/${e.id}`); }}
                    title="Analytics"
                  >
                    <BarChart size={16} />
                  </button>
                  <button
                    className="ekspedisi-action-btn ekspedisi-action-btn--edit"
                    onClick={() => openEdit(e)}
                    title="Edit"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="ekspedisi-action-btn ekspedisi-action-btn--delete"
                    onClick={() => setDeleteId(e.id)}
                    title="Hapus"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="ekspedisi-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="ekspedisi-modal">
            <div className="ekspedisi-modal__header">
              <h2 className="ekspedisi-modal__title">
                {editingRow !== null ? 'Edit Ekspedisi' : 'Tambah Ekspedisi Baru'}
              </h2>
              <button className="ekspedisi-modal__close" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="ekspedisi-error ekspedisi-error--form">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} className="ekspedisi-form">
              <div className="ekspedisi-form__field">
                <label className="ekspedisi-form__label">
                  Nama Ekspedisi<span className="ekspedisi-form__required">*</span>
                </label>
                <input
                  type="text"
                  className="ekspedisi-form__input"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Masukkan nama ekspedisi"
                  required
                  autoFocus
                />
              </div>
              <div className="ekspedisi-form__field">
                <label className="ekspedisi-form__label">Slug</label>
                <input
                  type="text"
                  className="ekspedisi-form__input"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="nama-ekspedisi (opsional)"
                />
              </div>
              <div className="ekspedisi-form__field">
                <label className="ekspedisi-form__label">Logo URL</label>
                <input
                  type="text"
                  className="ekspedisi-form__input"
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  placeholder="https://contoh.com/logo.png"
                />
              </div>
              <div className="ekspedisi-form__field">
                <label className="ekspedisi-form__label">Format</label>
                <select
                  className="ekspedisi-form__select"
                  value={formData.tipe_format}
                  onChange={(e) => setFormData({ ...formData, tipe_format: e.target.value })}
                >
                  <option value="">— Pilih Format —</option>
                  <option value="structured">Structured</option>
                  <option value="minim_structure">Minim Structure</option>
                </select>
              </div>
              <div className="ekspedisi-form__field">
                <label className="ekspedisi-form__label">Catatan OCR</label>
                <input
                  type="text"
                  className="ekspedisi-form__input"
                  value={formData.catatan_ocr}
                  onChange={(e) => setFormData({ ...formData, catatan_ocr: e.target.value })}
                  placeholder="Catatan untuk OCR (opsional)"
                />
              </div>
              <div className="ekspedisi-form__actions">
                <button type="button" className="ekspedisi-btn ekspedisi-btn--secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="ekspedisi-btn ekspedisi-btn--primary" disabled={saving}>
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="ekspedisi-btn__spinner" />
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
        <div className="ekspedisi-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="ekspedisi-modal ekspedisi-modal--confirm">
            <div className="ekspedisi-modal__icon ekspedisi-modal__icon--warning">
              <AlertTriangle size={32} />
            </div>
            <h2 className="ekspedisi-modal__title">Konfirmasi Hapus</h2>
            <p className="ekspedisi-modal__desc">
              Apakah Anda yakin ingin menghapus ekspedisi ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="ekspedisi-form__actions ekspedisi-form__actions--center">
              <button className="ekspedisi-btn ekspedisi-btn--secondary" onClick={() => setDeleteId(null)}>
                Batal
              </button>
              <button className="ekspedisi-btn ekspedisi-btn--danger" onClick={() => handleDelete(deleteId)}>
                <Trash2 size={16} />
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Jenis Shipping View ───────────────────────────────────────────────────────

// Jenis Shipping row type
interface JenisShippingRow {
  id: number;
  nama: string;
  kode?: string;
  deskripsi?: string;
  is_active?: boolean;
}

// Stats card component for bento-style layout
function ShippingStatCard({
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
    <div className="shipping-stat-card">
      <div className={`shipping-stat-card__icon shipping-stat-card__icon--${accentColor}`}>
        {icon}
      </div>
      <div className="shipping-stat-card__content">
        <p className="shipping-stat-card__label">{label}</p>
        <h3 className="shipping-stat-card__value">{value}</h3>
        {subtext && <p className="shipping-stat-card__subtext">{subtext}</p>}
      </div>
    </div>
  );
}

// Empty state component
function ShippingEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="shipping-empty">
      <div className="shipping-empty__icon">
        <Truck size={48} />
      </div>
      <h3 className="shipping-empty__title">Belum Ada Jenis Shipping</h3>
      <p className="shipping-empty__desc">
        Tambahkan jenis layanan pengiriman pertama Anda.
      </p>
      <button className="shipping-btn shipping-btn--primary" onClick={onAdd}>
        <Plus size={18} />
        Tambah Jenis Shipping
      </button>
    </div>
  );
}

export function JenisShippingView() {
  const [shippings, setShippings] = useState<JenisShippingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editingRow, setEditingRow] = useState<JenisShippingRow | null>(null);
  const [formData, setFormData] = useState({ nama: '', kode: '', deskripsi: '', is_active: true });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Calculate stats
  const stats = {
    total: shippings.length,
    popular: shippings.length > 0 ? shippings[0]?.nama : '-',
    active: shippings.filter(s => s.is_active !== false).length,
  };

  async function load(q = search) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listJenisShipping({ search: q || undefined });
      setShippings(res.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  // Reload when status filter changes
  useEffect(() => {
    load();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Client-side filtered shippings
  const filteredShippings = shippings.filter((s) => {
    const matchesSearch = !search ||
      s.nama.toLowerCase().includes(search.toLowerCase()) ||
      (s.kode && s.kode.toLowerCase().includes(search.toLowerCase()));
    const isActive = s.is_active !== false;
    const matchesStatus = !statusFilter ||
      (statusFilter === 'active' && isActive) ||
      (statusFilter === 'inactive' && !isActive);
    return matchesSearch && matchesStatus;
  });

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(val), 300);
  }

  function openCreate() {
    setEditingRow(null);
    setFormData({ nama: '', kode: '', deskripsi: '', is_active: true });
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: JenisShippingRow) {
    setEditingRow(row);
    setFormData({
      nama: row.nama,
      kode: (row as any).kode || '',
      deskripsi: row.deskripsi || '',
      is_active: row.is_active !== false
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingRow !== null) {
        await api.updateJenisShipping(editingRow.id, {
          nama: formData.nama,
          kode: formData.kode || undefined,
          deskripsi: formData.deskripsi || undefined,
          is_active: formData.is_active,
        });
      } else {
        await api.createJenisShipping({
          nama: formData.nama,
          kode: formData.kode || undefined,
          deskripsi: formData.deskripsi || undefined,
          is_active: formData.is_active,
        });
      }
      setShowForm(false);
      load(search);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteJenisShipping(id);
      setDeleteId(null);
      load(search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  return (
    <div className="dash-master shipping-page">
      {/* Page Header */}
      <div className="shipping-header">
        <div className="shipping-header__text">
          <h1 className="dash-page-title shipping-header__title">Manajemen Jenis Shipping</h1>
          <p className="dash-page-subtitle shipping-header__subtitle">
            Kelola master data jenis layanan pengiriman untuk standarisasi data operasional.
          </p>
        </div>
      </div>

      {/* Stats Cards - Bento Style */}
      <div className="shipping-stats">
        <ShippingStatCard
          icon={<Truck size={24} />}
          label="Total Jenis Shipping"
          value={stats.total}
          accentColor="primary"
        />
        <ShippingStatCard
          icon={<Star size={24} />}
          label="Jenis Terpopuler"
          value={stats.popular}
          subtext="Paling sering digunakan"
          accentColor="secondary"
        />
        <ShippingStatCard
          icon={<CheckCircle size={24} />}
          label="Status Aktif"
          value={stats.active}
          subtext="layanan"
          accentColor="success"
        />
      </div>

      {/* Table Container - Controls INSIDE like MasterProduk */}
      <div className="shipping-table-container">
        {/* Controls Bar - INSIDE container */}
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
              Master Data Shipping
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {filteredShippings.length} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
                placeholder="Cari layanan..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <button className="shipping-btn shipping-btn--primary" onClick={openCreate}>
              <Plus size={18} />
              Tambah
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>
            {error}
          </div>
        )}

        {/* Table Section */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" />
            <span>Memuat data...</span>
          </div>
        ) : shippings.length === 0 && !search ? (
          <ShippingEmptyState onAdd={openCreate} />
        ) : filteredShippings.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <SearchX size={48} />
            <p>Tidak ada layanan yang cocok dengan filter.</p>
          </div>
        ) : (
          <>
            <div className="shipping-table-wrapper">
              <table className="shipping-table">
                <thead>
                  <tr>
                    <th className="shipping-table__th">ID</th>
                    <th className="shipping-table__th">KODE</th>
                    <th className="shipping-table__th">NAMA LAYANAN</th>
                    <th className="shipping-table__th">STATUS</th>
                    <th className="shipping-table__th shipping-table__th--right">AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShippings.map((s) => (
                    <tr key={s.id} className="shipping-table__row">
                      <td className="shipping-table__td shipping-table__td--muted">{s.id}</td>
                      <td className="shipping-table__td">
                        <span className="shipping-kode-badge">{s.kode || s.nama.substring(0, 3).toUpperCase()}</span>
                      </td>
                      <td className="shipping-table__td shipping-table__td--name">{s.nama}</td>
                      <td className="shipping-table__td">
                        <span className={`shipping-status-badge ${s.is_active !== false ? 'shipping-status-badge--active' : 'shipping-status-badge--inactive'}`}>
                          {s.is_active !== false ? 'Aktif' : 'Non-Aktif'}
                        </span>
                      </td>
                      <td className="shipping-table__td shipping-table__td--actions">
                        <div className="shipping-table__actions">
                          <button
                            className="shipping-action-btn shipping-action-btn--edit"
                            onClick={() => openEdit(s)}
                            title="Edit"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="shipping-action-btn shipping-action-btn--delete"
                            onClick={() => setDeleteId(s.id)}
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
            <div className="shipping-pagination">
              <p className="shipping-pagination__info">
                Menampilkan {filteredShippings.length} dari {filteredShippings.length} layanan
              </p>
              <div className="shipping-pagination__controls">
                <button className="shipping-pagination__btn" disabled>
                  <ChevronLeft size={16} />
                </button>
                <button className="shipping-pagination__btn shipping-pagination__btn--active">1</button>
                <button className="shipping-pagination__btn">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="shipping-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="shipping-modal">
            <div className="shipping-modal__header">
              <h2 className="shipping-modal__title">
                {editingRow !== null ? 'Edit Jenis Shipping' : 'Tambah Jenis Shipping'}
              </h2>
              <button className="shipping-modal__close" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="shipping-error shipping-error--form">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} className="shipping-form">
              <div className="shipping-form__field">
                <label className="shipping-form__label">
                  Nama Layanan<span className="shipping-form__required">*</span>
                </label>
                <input
                  type="text"
                  className="shipping-form__input"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Contoh: Economy, Regular, Express"
                  required
                  autoFocus
                />
              </div>
              <div className="shipping-form__field">
                <label className="shipping-form__label">Kode</label>
                <input
                  type="text"
                  className="shipping-form__input"
                  value={formData.kode}
                  onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
                  placeholder="Contoh: ECO, REG, EZ"
                />
              </div>
              <div className="shipping-form__field">
                <label className="shipping-form__label">Deskripsi</label>
                <input
                  type="text"
                  className="shipping-form__input"
                  value={formData.deskripsi}
                  onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                  placeholder="Deskripsi layanan (opsional)"
                />
              </div>
              <div className="shipping-form__field">
                <label className="shipping-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <span className="shipping-checkbox__mark"></span>
                  <span className="shipping-checkbox__label">Layanan Aktif</span>
                </label>
              </div>
              <div className="shipping-form__actions">
                <button type="button" className="shipping-btn shipping-btn--secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="shipping-btn shipping-btn--primary" disabled={saving}>
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="shipping-btn__spinner" />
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
        <div className="shipping-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="shipping-modal shipping-modal--confirm">
            <div className="shipping-modal__icon shipping-modal__icon--warning">
              <AlertTriangle size={32} />
            </div>
            <h2 className="shipping-modal__title">Konfirmasi Hapus</h2>
            <p className="shipping-modal__desc">
              Apakah Anda yakin ingin menghapus jenis shipping ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="shipping-form__actions shipping-form__actions--center">
              <button className="shipping-btn shipping-btn--secondary" onClick={() => setDeleteId(null)}>
                Batal
              </button>
              <button className="shipping-btn shipping-btn--danger" onClick={() => handleDelete(deleteId)}>
                <Trash2 size={16} />
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
