/**
 * OngkirKotaView - CRUD for master_harga_ongkir_kota
 * Redesigned with Stitch-style UI
 */

import { useEffect, useRef, useState } from 'react';
import {
  Plus, Search, Pencil, Trash2, Download, AlertCircle, SearchX,
  ChevronLeft, ChevronRight, X, Check, RefreshCw, AlertTriangle, CheckCircle, XCircle, Building2
} from 'lucide-react';
import type { MasterHargaOngkir } from '../../types';
import * as api from '../../services/masterDataApi';

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString('id-ID')}`;
}

interface FormState {
  id: number | null;
  kota: string;
  zona: string;
  harga_ongkir: string;
  is_active: boolean;
}

const blankForm: FormState = { id: null, kota: '', zona: '', harga_ongkir: '', is_active: true };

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

export function OngkirKotaView() {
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
    ? Math.round(rows.reduce((sum, r) => sum + r.harga_ongkir, 0) / rows.length)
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
          <h1 className="dash-page-title ongkir-header__title">Ongkir Kota</h1>
          <p className="dash-page-subtitle ongkir-header__subtitle">Kelola tarif ongkir berdasarkan kota untuk perhitungan kerugian yang akurat.</p>
        </div>
      </div>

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

      {/* Table Container - Controls INSIDE like Produk */}
      <div className="ongkir-table-container">
        {/* Controls - INSIDE container like Produk */}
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
    </div>
  );
}
