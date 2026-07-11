/**
 * Enum Views - Simple CRUD views for enum tables
 *
 * Individual views for brand, platform, ekspedisi, and jenis_shipping.
 */

import { useEffect, useRef, useState } from 'react';
import { Check, X, Link2 } from 'lucide-react';
import * as api from '../../services/masterDataApi';

// ─── Generic simple table with inline form ──────────────────────────

interface SimpleRow {
  id: number;
  [key: string]: unknown;
}

interface Props {
  title: string;
  columns: { key: string; label: string; render?: (v: unknown) => React.ReactNode }[];
  loadFn: (params?: Record<string, string | number>) => Promise<{ data: SimpleRow[]; current_page: number; last_page: number; total: number }>;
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
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>(initialData);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function load(p = 1, q = search) {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number> = { page: p, per_page: 20 };
    if (q) params.search = q;
    try {
      const res = await loadFn(params);
      setRows(res.data);
      setPage(res.current_page);
      setLastPage(res.last_page);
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
    searchTimer.current = setTimeout(() => load(1, val), 300);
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
      load(page, search);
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
      load(page, search);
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
            <div className="dash-pagination">
              <span className="dash-pagination-info">Menampilkan {rows.length} dari {total} data</span>
              <div className="dash-pagination-controls">
                <button className="btn btn--small" disabled={page <= 1} onClick={() => load(page - 1, search)}>←</button>
                <span>{page} / {lastPage}</span>
                <button className="btn btn--small" disabled={page >= lastPage} onClick={() => load(page + 1, search)}>→</button>
              </div>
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

// ─── Brand View ───────────────────────────────────────────────────────────────

export function BrandView() {
  return (
    <SimpleCRUDTable
      title="Brand"
      searchPlaceholder="Cari brand..."
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'nama', label: 'Nama Brand' },
        { key: 'kategori', label: 'Kategori', render: (v) => String(v ?? '—') },
        { key: 'is_active', label: 'Aktif', render: (v) => v ? <span style={{ color: 'var(--color-success)' }}><Check size={14} strokeWidth={2.5} /></span> : <span style={{ color: 'var(--color-ink-faint)' }}><X size={14} strokeWidth={2.5} /></span> },
      ]}
      formFields={[
        { key: 'nama', label: 'Nama Brand', type: 'text', required: true },
        { key: 'slug', label: 'Slug', type: 'text' },
        { key: 'kategori', label: 'Kategori', type: 'text' },
        { key: 'is_active', label: 'Aktif', type: 'checkbox' },
      ]}
      initialData={{ is_active: true }}
      loadFn={async (params) => {
        const res = await api.listBrands({ search: params?.search, include_inactive: true });
        return { data: res.data as unknown as SimpleRow[], current_page: 1, last_page: 1, total: res.data.length };
      }}
      createFn={async (d) => {
        const res = await api.createBrand(d as Parameters<typeof api.createBrand>[0]);
        return { data: res.data as unknown as SimpleRow };
      }}
      updateFn={async (id, d) => {
        const res = await api.updateBrand(id, d as Parameters<typeof api.updateBrand>[1]);
        return { data: res.data as unknown as SimpleRow };
      }}
      deleteFn={async (id) => api.deleteBrand(id) as unknown as Promise<{ success: boolean; message: string }>}
    />
  );
}

// ─── Platform View ─────────────────────────────────────────────────────────────

export function PlatformView() {
  return (
    <SimpleCRUDTable
      title="Platform"
      searchPlaceholder="Cari platform..."
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'nama', label: 'Nama Platform' },
        { key: 'logo_url', label: 'Logo URL', render: (v) => v ? <a href={String(v)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)' }}><Link2 size={14} strokeWidth={2} /></a> : '—' },
      ]}
      formFields={[
        { key: 'nama', label: 'Nama Platform', type: 'text', required: true },
        { key: 'slug', label: 'Slug', type: 'text' },
        { key: 'logo_url', label: 'Logo URL', type: 'text' },
      ]}
      loadFn={async (params) => {
        const res = await api.listPlatforms({ search: params?.search, include_inactive: true });
        return { data: res.data as unknown as SimpleRow[], current_page: 1, last_page: 1, total: res.data.length };
      }}
      createFn={async (d) => {
        const res = await api.createPlatform(d as Parameters<typeof api.createPlatform>[0]);
        return { data: res.data as unknown as SimpleRow };
      }}
      updateFn={async (id, d) => {
        const res = await api.updatePlatform(id, d as Parameters<typeof api.updatePlatform>[1]);
        return { data: res.data as unknown as SimpleRow };
      }}
      deleteFn={async (id) => api.deletePlatform(id) as unknown as Promise<{ success: boolean; message: string }>}
    />
  );
}

// ─── Ekspedisi View ───────────────────────────────────────────────────────────

export function EkspedisiView() {
  return (
    <SimpleCRUDTable
      title="Ekspedisi"
      searchPlaceholder="Cari ekspedisi..."
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'nama', label: 'Nama Ekspedisi' },
        { key: 'tipe_format', label: 'Format', render: (v) => String(v ?? '—') },
      ]}
      formFields={[
        { key: 'nama', label: 'Nama Ekspedisi', type: 'text', required: true },
        { key: 'logo_url', label: 'Logo URL', type: 'text' },
        { key: 'tipe_format', label: 'Format', type: 'select', options: [
          { value: 'structured', label: 'Structured' },
          { value: 'minim_structure', label: 'Minim Structure' },
        ]},
        { key: 'catatan_ocr', label: 'Catatan OCR', type: 'text' },
      ]}
      loadFn={async (params) => {
        const res = await api.listEkspedisi({ search: params?.search });
        return { data: res.data as unknown as SimpleRow[], current_page: 1, last_page: 1, total: res.data.length };
      }}
      createFn={async (d) => {
        const res = await api.createEkspedisi(d as Parameters<typeof api.createEkspedisi>[0]);
        return { data: res.data as unknown as SimpleRow };
      }}
      updateFn={async (id, d) => {
        const res = await api.updateEkspedisi(id, d as Parameters<typeof api.updateEkspedisi>[1]);
        return { data: res.data as unknown as SimpleRow };
      }}
      deleteFn={async (id) => api.deleteEkspedisi(id) as unknown as Promise<{ success: boolean; message: string }>}
    />
  );
}

// ─── Jenis Shipping View ───────────────────────────────────────────────────────

export function JenisShippingView() {
  return (
    <SimpleCRUDTable
      title="Jenis Shipping"
      searchPlaceholder="Cari jenis shipping..."
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'nama', label: 'Nama' },
        { key: 'deskripsi', label: 'Deskripsi', render: (v) => String(v ?? '—') },
      ]}
      formFields={[
        { key: 'nama', label: 'Nama (ECO, REG, dll)', type: 'text', required: true },
        { key: 'deskripsi', label: 'Deskripsi', type: 'text' },
      ]}
      loadFn={async (params) => {
        const res = await api.listJenisShipping({ search: params?.search });
        return { data: res.data as unknown as SimpleRow[], current_page: 1, last_page: 1, total: res.data.length };
      }}
      createFn={async (d) => {
        const res = await api.createJenisShipping(d as Parameters<typeof api.createJenisShipping>[0]);
        return { data: res.data as unknown as SimpleRow };
      }}
      updateFn={async (id, d) => {
        const res = await api.updateJenisShipping(id, d as Parameters<typeof api.updateJenisShipping>[1]);
        return { data: res.data as unknown as SimpleRow };
      }}
      deleteFn={async (id) => api.deleteJenisShipping(id) as unknown as Promise<{ success: boolean; message: string }>}
    />
  );
}
