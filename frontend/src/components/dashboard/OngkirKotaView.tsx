/**
 * OngkirKotaView - CRUD for master_harga_ongkir_kota
 */

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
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

export function OngkirKotaView() {
  const [rows, setRows] = useState<MasterHargaOngkir[]>([]);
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
    <div className="dash-master">
      <div className="dash-page-header">
        <h1 className="dash-page-title">Ongkir Kota</h1>
        <button className="btn btn--primary" onClick={openCreate}>+ Tambah</button>
      </div>
      <div className="dash-search-bar">
        <input type="text" className="dash-search-input" placeholder="Cari kota..." value={search} onChange={(e) => handleSearch(e.target.value)} />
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
                <tr><th>ID</th><th>Kota</th><th>Zona</th><th className="dash-table--num">Harga Ongkir</th><th>Aktif</th><th className="dash-table--actions">Aksi</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.kota}</td>
                    <td>{row.zona ?? '—'}</td>
                    <td className="dash-table--num">{formatRupiah(row.harga_ongkir)}</td>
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

      {showForm && (
        <div className="dash-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="dash-modal">
            <h2 className="dash-modal-title">{form.id !== null ? 'Edit' : 'Tambah'} Ongkir Kota</h2>
            {formError && <div className="dash-error dash-error--form">{formError}</div>}
            <form onSubmit={handleSubmit} className="dash-form">
              <div className="dash-form-field">
                <label className="dash-form-label">Kota <span className="dash-required">*</span></label>
                <input type="text" className="dash-form-input" value={form.kota} onChange={(e) => setForm({ ...form, kota: e.target.value })} required placeholder="Jakarta Selatan" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Zona</label>
                <input type="text" className="dash-form-input" value={form.zona} onChange={(e) => setForm({ ...form, zona: e.target.value })} placeholder="Jabodetabek" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Harga Ongkir <span className="dash-required">*</span></label>
                <input type="number" className="dash-form-input" value={form.harga_ongkir} onChange={(e) => setForm({ ...form, harga_ongkir: e.target.value })} required placeholder="15000" />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Aktif</label>
              </div>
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
