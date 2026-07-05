/**
 * MasterProdukView - CRUD for master_produk table
 *
 * Per context.md Section 6.3: Kelola data master
 */

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { MasterProduk, EnumBrand } from '../../types';
import * as api from '../../services/masterDataApi';

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString('id-ID')}`;
}

interface FormState {
  id: number | null;
  barcode: string;
  nama_produk: string;
  brand_id: string;
  harga_satuan: string;
  satuan: string;
  is_active: boolean;
}

const blankForm: FormState = {
  id: null,
  barcode: '',
  nama_produk: '',
  brand_id: '',
  harga_satuan: '',
  satuan: 'pcs',
  is_active: true,
};

export function MasterProdukView() {
  const [rows, setRows] = useState<MasterProduk[]>([]);
  const [brands, setBrands] = useState<EnumBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function load(p = 1, q = search) {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number | boolean> = { page: p, per_page: 20, include_inactive: true };
    if (q) params.search = q;
    api.listMasterProduk(params as Parameters<typeof api.listMasterProduk>[0])
      .then((res) => {
        setRows(Array.isArray(res) ? res : (res as unknown as { data: MasterProduk[] }).data ?? []);
        const data = Array.isArray(res) ? res : (res as unknown as { data: MasterProduk[]; current_page: number; last_page: number; total: number }).data ?? [];
        if (!Array.isArray(res)) {
          setPage((res as unknown as { current_page: number }).current_page ?? 1);
          setLastPage((res as unknown as { last_page: number }).last_page ?? 1);
          setTotal((res as unknown as { total: number }).total ?? 0);
          setRows(data);
        } else {
          setPage(1); setLastPage(1); setTotal(data.length);
          setRows(data);
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    api.listBrands().then((r) => setBrands(r.data)).catch(() => {});
    load();
  }, []);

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

  function openEdit(row: MasterProduk) {
    setForm({
      id: row.id,
      barcode: row.barcode,
      nama_produk: row.nama_produk,
      brand_id: String(row.brand_id),
      harga_satuan: String(row.harga_satuan),
      satuan: row.satuan,
      is_active: row.is_active,
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const payload = {
      barcode: form.barcode,
      nama_produk: form.nama_produk,
      brand_id: Number(form.brand_id),
      harga_satuan: Number(form.harga_satuan),
      satuan: form.satuan,
      is_active: form.is_active,
    };
    try {
      if (form.id !== null) {
        await api.updateMasterProduk(form.id, payload);
      } else {
        await api.createMasterProduk(payload);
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
      await api.deleteMasterProduk(id);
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
        <h1 className="dash-page-title">Produk</h1>
        <button className="btn btn--primary" onClick={openCreate}>+ Tambah</button>
      </div>
      <div className="dash-search-bar">
        <input type="text" className="dash-search-input" placeholder="Cari nama produk atau barcode..." value={search} onChange={(e) => handleSearch(e.target.value)} />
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
                  <th>ID</th>
                  <th>Barcode</th>
                  <th>Nama Produk</th>
                  <th>Brand</th>
                  <th className="dash-table--num">Harga</th>
                  <th>Satuan</th>
                  <th>Aktif</th>
                  <th className="dash-table--actions">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.barcode}</td>
                    <td>{row.nama_produk}</td>
                    <td>{row.brand?.nama ?? '—'}</td>
                    <td className="dash-table--num">{formatRupiah(row.harga_satuan)}</td>
                    <td>{row.satuan}</td>
                    <td>{row.is_active ? <span style={{ color: 'var(--color-success)' }}><Check size={14} strokeWidth={2.5} /></span> : <span style={{ color: 'var(--color-ink-faint)' }}><X size={14} strokeWidth={2.5} /></span>}</td>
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

      {/* Create/Edit Form */}
      {showForm && (
        <div className="dash-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="dash-modal">
            <h2 className="dash-modal-title">{form.id !== null ? 'Edit' : 'Tambah'} Produk</h2>
            {formError && <div className="dash-error dash-error--form">{formError}</div>}
            <form onSubmit={handleSubmit} className="dash-form">
              <div className="dash-form-field">
                <label className="dash-form-label">Barcode <span className="dash-required">*</span></label>
                <input type="text" className="dash-form-input" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} required placeholder="8991234567890" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Nama Produk <span className="dash-required">*</span></label>
                <input type="text" className="dash-form-input" value={form.nama_produk} onChange={(e) => setForm({ ...form, nama_produk: e.target.value })} required />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Brand <span className="dash-required">*</span></label>
                <select className="dash-form-select" value={form.brand_id} onChange={(e) => setForm({ ...form, brand_id: e.target.value })} required>
                  <option value="">— Pilih —</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.nama}</option>)}
                </select>
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Harga Satuan <span className="dash-required">*</span></label>
                <input type="number" className="dash-form-input" value={form.harga_satuan} onChange={(e) => setForm({ ...form, harga_satuan: e.target.value })} required placeholder="85000" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Satuan</label>
                <input type="text" className="dash-form-input" value={form.satuan} onChange={(e) => setForm({ ...form, satuan: e.target.value })} placeholder="pcs" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Aktif
                </label>
              </div>
              <div className="dash-form-actions">
                <button type="button" className="btn btn--ghost" onClick={() => setShowForm(false)}>Batal</button>
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteId !== null && (
        <div className="dash-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="dash-modal dash-modal--confirm">
            <h2 className="dash-modal-title">Konfirmasi Hapus</h2>
            <p>Apakah Anda yakin ingin menghapus produk ini?</p>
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
