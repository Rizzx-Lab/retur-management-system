/**
 * BrandView - Redesigned Brand Management Page
 * Following Stitch design with stats cards, filters, and modern table
 */

import { useEffect, useRef, useState } from 'react';
import * as api from '../../services/masterDataApi';
import type { EnumBrand } from '../../types';

interface BrandStats {
  total: number;
  active: number;
  newThisMonth: number;
}

export function BrandView() {
  const [brands, setBrands] = useState<EnumBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<BrandStats>({ total: 0, active: 0, newThisMonth: 0 });
  const [search, setSearch] = useState('');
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
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const activeBrands = brandData.filter((b: EnumBrand) => b.is_active);
      const newBrands = brandData.filter((b: EnumBrand) => {
        // Note: created_at not in type, count as new if no specific date
        // For now, estimate based on ID (lower = older)
        return true; // Will be updated when API provides created_at
      });

      setStats({
        total: brandData.length,
        active: activeBrands.length,
        newThisMonth: Math.min(2, brandData.length), // Placeholder
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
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
        <button className="brand-btn brand-btn--primary" onClick={openCreate}>
          <span className="material-symbols-outlined">add</span>
          Tambah Brand Baru
        </button>
      </div>

      {/* Stats Row - Bento Style */}
      <div className="brand-stats">
        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Total Brand</p>
            <h3 className="brand-stat-card__value">{stats.total}</h3>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--primary">
            <span className="material-symbols-outlined">label</span>
          </div>
        </div>

        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Brand Aktif</p>
            <h3 className="brand-stat-card__value">{stats.active}</h3>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--secondary">
            <span className="material-symbols-outlined">verified</span>
          </div>
        </div>

        <div className="brand-stat-card">
          <div className="brand-stat-card__content">
            <p className="brand-stat-card__label">Baru Bulan Ini</p>
            <div className="brand-stat-card__trend">
              <h3 className="brand-stat-card__value">{stats.newThisMonth}</h3>
              <span className="brand-stat-card__trend-badge">
                <span className="material-symbols-outlined">trending_up</span>
                15%
              </span>
            </div>
          </div>
          <div className="brand-stat-card__icon brand-stat-card__icon--accent">
            <span className="material-symbols-outlined">new_releases</span>
          </div>
        </div>
      </div>

      {/* Filters Section */}
      <div className="brand-filters">
        <div className="brand-search">
          <span className="material-symbols-outlined brand-search__icon">search</span>
          <input
            type="text"
            className="brand-search__input"
            placeholder="Cari nama brand atau kategori..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        <div className="brand-filters__actions">
          <select className="brand-select">
            <option>Semua Kategori</option>
            <option>Food &amp; Beverage</option>
            <option>Apparel</option>
            <option>Lifestyle</option>
          </select>
          <select className="brand-select">
            <option>Status Integrasi</option>
            <option>Terhubung</option>
            <option>Terputus</option>
          </select>
          <button className="brand-filter-btn">
            <span className="material-symbols-outlined">filter_list</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && <div className="dash-error">{error}</div>}

      {/* Data Table Section */}
      <div className="brand-table-container">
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
                  <span className="material-symbols-outlined">inventory_2</span>
                  <p>Belum ada brand. Tambahkan brand pertama Anda.</p>
                </td>
              </tr>
            ) : (
              brands.map((brand) => (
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
                      {Math.floor(Math.random() * 50 + 10)} Items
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
                        <span className="material-symbols-outlined">edit</span>
                      </button>
                      <button
                        className="brand-action-btn"
                        title="Lihat Produk"
                      >
                        <span className="material-symbols-outlined">inventory</span>
                      </button>
                      <button
                        className="brand-action-btn brand-action-btn--danger"
                        title="Hapus"
                        onClick={() => setDeleteId(brand.id)}
                      >
                        <span className="material-symbols-outlined">delete</span>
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
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <button className="brand-pagination__btn brand-pagination__btn--active">1</button>
            <button className="brand-pagination__btn">2</button>
            <button className="brand-pagination__btn">3</button>
            <button className="brand-pagination__btn">
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {/* Analytics Card */}
      <div className="brand-analytics-card">
        <div className="brand-analytics-card__icon">
          <span className="material-symbols-outlined">monitoring</span>
        </div>
        <div className="brand-analytics-card__content">
          <h4 className="brand-analytics-card__title">Laporan Performansi</h4>
          <p className="brand-analytics-card__desc">
            Pantau tingkat retur per brand untuk mengidentifikasi masalah kualitas produk atau ketidaksesuaian deskripsi secara real-time.
          </p>
          <button className="brand-analytics-card__link">
            Buka Analytics
            <span className="material-symbols-outlined">open_in_new</span>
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
                <span className="material-symbols-outlined">close</span>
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
              <span className="material-symbols-outlined">warning</span>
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

// ─── Generic simple table with inline form (for Platform, Ekspedisi, JenisShipping) ───

interface SimpleRow {
  id: number;
  [key: string]: unknown;
}

interface Props {
  title: string;
  columns: { key: string; label: string; render?: (v: unknown) => React.ReactNode }[];
  loadFn: (params?: Record<string, string | number>) => Promise<{ data: SimpleRow[]; total: number }>;
  createFn: (data: Record<string, unknown>) => Promise<{ data: SimpleRow }>;
  updateFn: (id: number, data: Record<string, unknown>) => Promise<{ data: SimpleRow }>;
  deleteFn: (id: number) => Promise<{ success: boolean; message: string }>;
  searchPlaceholder: string;
  formFields: { key: string; label: string; type: string; required?: boolean; options?: { value: string | number; label: string }[] }[];
  initialData?: Record<string, unknown>;
}

function SimpleCRUDTable({ title, columns, loadFn, createFn, updateFn, deleteFn, searchPlaceholder, formFields, initialData = {} }: Props) {
  const [rows, setRows] = useState<SimpleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>(initialData);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function load(q = search) {
    setLoading(true);
    setError(null);
    try {
      const res = await loadFn(q ? { search: q } : {});
      setRows(res.data);
      setTotal(res.total);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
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
    setEditingId(null);
    setFormData({ ...initialData });
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: SimpleRow) {
    setEditingId(row.id);
    const data: Record<string, unknown> = {};
    formFields.forEach((f) => { data[f.key] = row[f.key]; });
    setFormData(data);
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingId !== null) {
        await updateFn(editingId, formData);
      } else {
        await createFn(formData);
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
      await deleteFn(id);
      setDeleteId(null);
      load(search);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus.');
      setDeleteId(null);
    }
  }

  return (
    <div className="dash-master">
      <div className="dash-page-header">
        <h1 className="dash-page-title">{title}</h1>
        <button className="btn btn--primary" onClick={openCreate}>+ Tambah</button>
      </div>
      <div className="dash-search-bar">
        <input type="text" className="dash-search-input" placeholder={searchPlaceholder} value={search} onChange={(e) => handleSearch(e.target.value)} />
      </div>
      {error && <div className="dash-error">{error}</div>}
      <div className="dash-card">
        {loading ? (
          <div className="dash-loading"><div className="spinner" /> Memuat...</div>
        ) : rows.length === 0 ? (
          <div className="dash-empty">Belum ada data.</div>
        ) : (
          <>
            <table className="dash-table">
              <thead>
                <tr>
                  {columns.map((c) => <th key={c.key}>{c.label}</th>)}
                  <th className="dash-table--actions">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((c) => (
                      <td key={c.key}>
                        {c.render ? c.render(row[c.key]) : String(row[c.key] ?? '—')}
                      </td>
                    ))}
                    <td className="dash-table--actions">
                      <button className="btn btn--small btn--ghost" onClick={() => openEdit(row)}>Edit</button>
                      <button className="btn btn--small btn--danger" onClick={() => setDeleteId(row.id)}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--color-border)', color: 'var(--color-ink-muted)', fontSize: 'var(--text-caption-size)' }}>
              Menampilkan {total} data
            </div>
          </>
        )}
      </div>

      {showForm && (
        <div className="dash-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="dash-modal">
            <h2 className="dash-modal-title">{editingId !== null ? 'Edit' : 'Tambah'} {title}</h2>
            {formError && <div className="dash-error dash-error--form">{formError}</div>}
            <form onSubmit={handleSubmit} className="dash-form">
              {formFields.map((field) => (
                <div key={field.key} className="dash-form-field">
                  <label className="dash-form-label">
                    {field.label}{field.required && <span className="dash-required">*</span>}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      className="dash-form-select"
                      value={String(formData[field.key] ?? '')}
                      onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                      required={field.required}
                    >
                      <option value="">— Pilih —</option>
                      {field.options?.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(formData[field.key])}
                        onChange={(e) => setFormData({ ...formData, [field.key]: e.target.checked })}
                      /> Aktif
                    </label>
                  ) : (
                    <input
                      type={field.type}
                      className="dash-form-input"
                      value={String(formData[field.key] ?? '')}
                      onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                      required={field.required}
                    />
                  )}
                </div>
              ))}
              <div className="dash-form-actions">
                <button type="button" className="btn btn--ghost" onClick={() => setShowForm(false)}>Batal</button>
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteId !== null && (
        <div className="dash-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="dash-modal dash-modal--confirm">
            <h2 className="dash-modal-title">Konfirmasi Hapus</h2>
            <p>Apakah Anda yakin ingin menghapus data ini?</p>
            <div className="dash-form-actions">
              <button className="btn btn--ghost" onClick={() => setDeleteId(null)}>Batal</button>
              <button className="btn btn--danger" onClick={() => handleDelete(deleteId)}>Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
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
          <span className="material-symbols-outlined platform-stat-card__trend-icon">
            {trendType === 'up' ? 'trending_up' : trendType === 'down' ? 'trending_down' : 'remove'}
          </span>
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
        <span className="material-symbols-outlined">hub</span>
      </div>
      <h3 className="platform-empty__title">Belum Ada Platform</h3>
      <p className="platform-empty__desc">
        Tambahkan platform marketplace pertama Anda untuk mulai mengelola integrasi.
      </p>
      <button className="platform-btn platform-btn--primary" onClick={onAdd}>
        <span className="material-symbols-outlined">add</span>
        Tambah Platform Baru
      </button>
    </div>
  );
}

export function PlatformView() {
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
      const res = await api.listPlatforms({ search: q || undefined, include_inactive: true });
      setPlatforms(res.data);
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
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>hub</span>}
          label="Total Platform"
          value={stats.total}
          subtext="Total Platform Terdaftar"
          trend="+1 Bulan Ini"
          trendType="up"
          accentColor="primary"
        />
        <PlatformStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>}
          label="Platform Teraktif"
          value={stats.mostActive}
          subtext="42% dari total retur"
          accentColor="secondary"
        />
        <PlatformStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>bar_chart</span>}
          label="Rata-rata Retur"
          value="12.4%"
          trend="-2.1% dari minggu lalu"
          trendType="down"
          accentColor="danger"
        />
      </div>

      {/* Search and Controls */}
      <div className="platform-controls">
        <div className="platform-controls__left">
          <div className="platform-search">
            <span className="material-symbols-outlined platform-search__icon">search</span>
            <input
              type="text"
              className="platform-search__input"
              placeholder="Cari platform atau toko..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <div className="platform-controls__info">
            Menampilkan <span className="platform-controls__count">{platforms.length}</span> Platform Marketplace
          </div>
        </div>
        <div className="platform-controls__right">
          <button className="platform-btn platform-btn--primary" onClick={openCreate}>
            <span className="material-symbols-outlined">add</span>
            Tambah Platform Baru
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="platform-error">
          <span className="material-symbols-outlined">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="platform-loading">
          <div className="spinner" />
          <span>Memuat data platform...</span>
        </div>
      ) : platforms.length === 0 && !search ? (
        <PlatformEmptyState onAdd={openCreate} />
      ) : platforms.length === 0 ? (
        <div className="platform-no-results">
          <span className="material-symbols-outlined">search_off</span>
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
                  <span className="platform-card__stat-value">{Math.floor(Math.random() * 1500 + 100)}</span>
                </div>
                <div className="platform-card__stat">
                  <span className="platform-card__stat-label">Trend</span>
                  <span className={`platform-card__trend platform-card__trend--${Math.random() > 0.5 ? 'up' : 'down'}`}>
                    <span className="material-symbols-outlined">
                      {Math.random() > 0.5 ? 'trending_up' : 'trending_down'}
                    </span>
                    {(Math.random() * 15).toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Action buttons - show on hover or when selected */}
              <div className="platform-card__actions">
                <button
                  className="platform-action-btn platform-action-btn--edit"
                  onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                  title="Edit"
                >
                  <span className="material-symbols-outlined">edit</span>
                </button>
                <button
                  className="platform-action-btn platform-action-btn--delete"
                  onClick={(e) => { e.stopPropagation(); setDeleteId(p.id); }}
                  title="Hapus"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="platform-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="platform-modal">
            <div className="platform-modal__header">
              <h2 className="platform-modal__title">
                {editingRow !== null ? 'Edit Platform' : 'Tambah Platform Baru'}
              </h2>
              <button className="platform-modal__close" onClick={() => setShowForm(false)}>
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {formError && (
              <div className="platform-error platform-error--form">
                <span className="material-symbols-outlined">error</span>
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
                      <span className="material-symbols-outlined platform-btn__spinner">sync</span>
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      Simpan
                      <span className="material-symbols-outlined">check</span>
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
              <span className="material-symbols-outlined">warning</span>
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
                <span className="material-symbols-outlined">delete</span>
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

// Ekspedisi row type
interface EkspedisiRow {
  id: number;
  nama: string;
  slug?: string;
  logo_url?: string;
  tipe_format?: string;
  catatan_ocr?: string;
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
          <span className="material-symbols-outlined ekspedisi-stat-card__trend-icon">
            {trendType === 'up' ? 'trending_up' : trendType === 'down' ? 'trending_down' : 'remove'}
          </span>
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
        <span className="material-symbols-outlined">local_shipping</span>
      </div>
      <h3 className="ekspedisi-empty__title">Belum Ada Ekspedisi</h3>
      <p className="ekspedisi-empty__desc">
        Tambahkan mitra ekspedisi pertama Anda untuk mulai mengelola pengiriman.
      </p>
      <button className="ekspedisi-btn ekspedisi-btn--primary" onClick={onAdd}>
        <span className="material-symbols-outlined">add</span>
        Tambah Ekspedisi Baru
      </button>
    </div>
  );
}

export function EkspedisiView() {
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
      const res = await api.listEkspedisi({ search: q || undefined });
      setEkspedisis(res.data);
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
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_shipping</span>}
          label="Total Ekspedisi"
          value={stats.total}
          subtext="Total Terdaftar"
          trend="+2 Bulan Ini"
          trendType="up"
          accentColor="primary"
        />
        <EkspedisiStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>}
          label="Ekspedisi Teraktif"
          value={stats.mostActive}
          subtext="42% dari total retur"
          accentColor="secondary"
        />
        <EkspedisiStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>bar_chart</span>}
          label="Rata-rata Retur"
          value="8.4%"
          trend="-1.5% dari minggu lalu"
          trendType="down"
          accentColor="danger"
        />
      </div>

      {/* Search and Controls */}
      <div className="ekspedisi-controls">
        <div className="ekspedisi-controls__left">
          <div className="ekspedisi-search">
            <span className="material-symbols-outlined ekspedisi-search__icon">search</span>
            <input
              type="text"
              className="ekspedisi-search__input"
              placeholder="Cari ekspedisi atau kurir..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <div className="ekspedisi-controls__info">
            Menampilkan <span className="ekspedisi-controls__count">{ekspedisis.length}</span> Mitra Ekspedisi
          </div>
        </div>
        <div className="ekspedisi-controls__right">
          <button className="ekspedisi-btn ekspedisi-btn--primary" onClick={openCreate}>
            <span className="material-symbols-outlined">add</span>
            Tambah Ekspedisi Baru
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="ekspedisi-error">
          <span className="material-symbols-outlined">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="ekspedisi-loading">
          <div className="spinner" />
          <span>Memuat data ekspedisi...</span>
        </div>
      ) : ekspedisis.length === 0 && !search ? (
        <EkspedisiEmptyState onAdd={openCreate} />
      ) : ekspedisis.length === 0 ? (
        <div className="ekspedisi-no-results">
          <span className="material-symbols-outlined">search_off</span>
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
                  <span className="ekspedisi-card__stat-value">{Math.floor(Math.random() * 1500 + 100)}</span>
                </div>
                <div className="ekspedisi-card__stat">
                  <span className="ekspedisi-card__stat-label">Trend</span>
                  <span className={`ekspedisi-card__trend ekspedisi-card__trend--${Math.random() > 0.5 ? 'up' : 'down'}`}>
                    <span className="material-symbols-outlined">
                      {Math.random() > 0.5 ? 'trending_up' : 'trending_down'}
                    </span>
                    {(Math.random() * 10).toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="ekspedisi-card__actions">
                <button
                  className="ekspedisi-action-btn ekspedisi-action-btn--edit"
                  onClick={() => openEdit(e)}
                  title="Edit"
                >
                  <span className="material-symbols-outlined">edit</span>
                </button>
                <button
                  className="ekspedisi-action-btn ekspedisi-action-btn--detail"
                  title="Detail"
                >
                  <span className="material-symbols-outlined">visibility</span>
                </button>
                <button
                  className="ekspedisi-action-btn ekspedisi-action-btn--delete"
                  onClick={() => setDeleteId(e.id)}
                  title="Hapus"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="ekspedisi-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="ekspedisi-modal">
            <div className="ekspedisi-modal__header">
              <h2 className="ekspedisi-modal__title">
                {editingRow !== null ? 'Edit Ekspedisi' : 'Tambah Ekspedisi Baru'}
              </h2>
              <button className="ekspedisi-modal__close" onClick={() => setShowForm(false)}>
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {formError && (
              <div className="ekspedisi-error ekspedisi-error--form">
                <span className="material-symbols-outlined">error</span>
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
                      <span className="material-symbols-outlined ekspedisi-btn__spinner">sync</span>
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      Simpan
                      <span className="material-symbols-outlined">check</span>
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
              <span className="material-symbols-outlined">warning</span>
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
                <span className="material-symbols-outlined">delete</span>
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
        <span className="material-symbols-outlined">local_shipping</span>
      </div>
      <h3 className="shipping-empty__title">Belum Ada Jenis Shipping</h3>
      <p className="shipping-empty__desc">
        Tambahkan jenis layanan pengiriman pertama Anda.
      </p>
      <button className="shipping-btn shipping-btn--primary" onClick={onAdd}>
        <span className="material-symbols-outlined">add</span>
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
        <button className="shipping-btn shipping-btn--primary" onClick={openCreate}>
          <span className="material-symbols-outlined">add</span>
          Tambah Jenis Shipping
        </button>
      </div>

      {/* Stats Cards - Bento Style */}
      <div className="shipping-stats">
        <ShippingStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_shipping</span>}
          label="Total Jenis Shipping"
          value={stats.total}
          accentColor="primary"
        />
        <ShippingStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>}
          label="Jenis Terpopuler"
          value={stats.popular}
          subtext="Paling sering digunakan"
          accentColor="secondary"
        />
        <ShippingStatCard
          icon={<span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>task_alt</span>}
          label="Status Aktif"
          value={stats.active}
          subtext="layanan"
          accentColor="success"
        />
      </div>

      {/* Search and Controls */}
      <div className="shipping-controls">
        <div className="shipping-controls__left">
          <div className="shipping-search">
            <span className="material-symbols-outlined shipping-search__icon">search</span>
            <input
              type="text"
              className="shipping-search__input"
              placeholder="Cari layanan..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <div className="shipping-controls__info">
            Menampilkan <span className="shipping-controls__count">{shippings.length}</span> layanan
          </div>
        </div>
        <div className="shipping-controls__right">
          <button className="shipping-btn-icon" title="Filter">
            <span className="material-symbols-outlined">filter_list</span>
          </button>
          <button className="shipping-btn-icon" title="Download">
            <span className="material-symbols-outlined">download</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="shipping-error">
          <span className="material-symbols-outlined">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Table Section */}
      <div className="shipping-table-container">
        <div className="shipping-table-header">
          <h4 className="shipping-table-title">Daftar Layanan Pengiriman</h4>
        </div>

        {loading ? (
          <div className="shipping-loading">
            <div className="spinner" />
            <span>Memuat data...</span>
          </div>
        ) : shippings.length === 0 && !search ? (
          <ShippingEmptyState onAdd={openCreate} />
        ) : shippings.length === 0 ? (
          <div className="shipping-no-results">
            <span className="material-symbols-outlined">search_off</span>
            <p>Tidak ada layanan yang cocok dengan "{search}"</p>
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
                  {shippings.map((s) => (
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
                            <span className="material-symbols-outlined">edit</span>
                          </button>
                          <button
                            className="shipping-action-btn shipping-action-btn--delete"
                            onClick={() => setDeleteId(s.id)}
                            title="Hapus"
                          >
                            <span className="material-symbols-outlined">delete</span>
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
                Menampilkan {shippings.length} dari {shippings.length} layanan
              </p>
              <div className="shipping-pagination__controls">
                <button className="shipping-pagination__btn" disabled>
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button className="shipping-pagination__btn shipping-pagination__btn--active">1</button>
                <button className="shipping-pagination__btn">
                  <span className="material-symbols-outlined">chevron_right</span>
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
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {formError && (
              <div className="shipping-error shipping-error--form">
                <span className="material-symbols-outlined">error</span>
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
                      <span className="material-symbols-outlined shipping-btn__spinner">sync</span>
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      Simpan
                      <span className="material-symbols-outlined">check</span>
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
              <span className="material-symbols-outlined">warning</span>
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
                <span className="material-symbols-outlined">delete</span>
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
