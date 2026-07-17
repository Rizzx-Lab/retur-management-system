/**
 * MasterProdukView - CRUD for master_produk table
 * Redesigned with StackBlitz design (stats cards, modern table, glassmorphism)
 * All functionality preserved - only UI changed
 */

import { useEffect, useRef, useState } from 'react';
import { Check, X, Search, Filter, Plus, Pencil, Trash2, Package, CircleCheck, Shapes, ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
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

// ─── HELPER FUNCTIONS ──────────────────────────────────────────────────────────

function getInitials(name: string): string {
  if (!name) return '?';
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

function getColorFromString(str: string): string {
  const colors = ['#2F9179', '#6BC9AA', '#95D3BA', '#505F76', '#B7C8E1', '#D0E1FB', '#F59E0B', '#EF4444'];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

// ─── MAIN VIEW ──────────────────────────────────────────────────────────────────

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

  // Stats
  const [totalProducts, setTotalProducts] = useState(0);
  const [activeProducts, setActiveProducts] = useState(0);
  const [totalCategories, setTotalCategories] = useState(0);

  function load(p = 1, q = search) {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number | boolean> = { page: p, per_page: 10, include_inactive: true };
    if (q) params.search = q;
    api.listMasterProduk(params as Parameters<typeof api.listMasterProduk>[0])
      .then((res) => {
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
        
        // Calculate stats from all data (not just current page)
        api.listMasterProduk({ include_inactive: true, per_page: 1000 } as any)
          .then((allRes) => {
            const allData = Array.isArray(allRes) ? allRes : (allRes as unknown as { data: MasterProduk[] }).data ?? [];
            setTotalProducts(allData.length);
            const active = allData.filter((p: MasterProduk) => p.is_active !== false).length;
            setActiveProducts(active);
            // Get unique categories (using brand names as categories for demo)
            const cats = new Set(allData.map((p: MasterProduk) => p.brand?.nama).filter(Boolean));
            setTotalCategories(cats.size);
          })
          .catch(() => {});
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    api.listBrands({ include_inactive: true }).then((r) => setBrands(r.data)).catch(() => {});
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

  // ─── RENDER ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <section style={{ marginBottom: '32px' }}>
        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: '0 0 4px' }}>
          Manajemen Produk
        </h2>
        <p style={{ fontSize: '16px', color: 'var(--color-ink-muted)', margin: 0, maxWidth: '600px' }}>
          Kelola daftar master data produk dan informasi harga. Pastikan data produk selalu sinkron dengan sistem warehouse utama.
        </p>
      </section>

      {/* Stats Cards */}
      <section style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '20px',
        marginBottom: '32px',
      }}>
        <div style={{
          background: 'white',
          padding: '24px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '8px',
            background: 'rgba(47, 145, 121, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
          }}>
            <Package size={32} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: '0 0 2px' }}>
              Total Produk
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {totalProducts.toLocaleString()}
            </h3>
          </div>
        </div>

        <div style={{
          background: 'white',
          padding: '24px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '8px',
            background: 'rgba(47, 145, 121, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
          }}>
            <CircleCheck size={32} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: '0 0 2px' }}>
              Produk Aktif
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {activeProducts.toLocaleString()}
            </h3>
          </div>
        </div>

        <div style={{
          background: 'white',
          padding: '24px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '8px',
            background: 'rgba(47, 145, 121, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
          }}>
            <Shapes size={32} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: '0 0 2px' }}>
              Kategori Produk
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '30px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {totalCategories}
            </h3>
          </div>
        </div>
      </section>

      {/* Table Container */}
      <section style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
        overflow: 'hidden',
      }}>
        {/* Table Controls */}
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
              Master Data Produk
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {total} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: 'white',
              border: '1px solid var(--color-border)',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 500,
              color: 'var(--color-ink)',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-surface-sunken)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'white'}>
              <Filter size={18} />
              Kategori
            </button>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                placeholder="Search barcode/name..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '256px',
                  outline: 'none',
                  transition: 'all 0.2s',
                  background: 'white',
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
              />
            </div>
            <button
              onClick={openCreate}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                background: 'var(--color-primary)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-primary-hover)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'var(--color-primary)'}
            >
              <Plus size={18} />
              Tambah
            </button>
          </div>
        </div>

        {/* Loading / Error / Table */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" style={{ width: '32px', height: '32px' }} />
            <span>Memuat data...</span>
          </div>
        ) : error ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-danger)' }}>{error}</div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <p style={{ fontSize: '16px', margin: 0 }}>Belum ada data produk.</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'var(--color-surface-sunken)', color: 'var(--color-ink-muted)', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>Barcode</th>
                    <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>Nama Produk</th>
                    <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>Harga</th>
                    <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>Status</th>
                    <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)', textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody style={{ divideY: '1px solid rgba(191, 201, 195, 0.3)' }}>
                  {rows.map((row) => {
                    const brandName = row.brand?.nama || '—';
                    const initials = getInitials(brandName);
                    const color = getColorFromString(brandName);
                    const isActive = row.is_active !== false;

                    return (
                      <tr key={row.id} style={{ transition: 'background 0.15s' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-surface-sunken)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                        <td style={{ padding: '12px 24px', fontFamily: 'monospace', fontSize: '14px', color: 'var(--color-ink)' }}>
                          {row.barcode}
                        </td>
                        <td style={{ padding: '12px 24px' }}>
                            <div>
                              <p style={{ fontSize: '16px', fontWeight: 500, color: 'var(--color-primary)', margin: 0 }}>
                                {row.nama_produk}
                              </p>
                              <p style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: '2px 0 0' }}>
                                Kategori: {brandName}
                              </p>
                            </div>
                        </td>
                        <td style={{ padding: '12px 24px', fontWeight: 600, color: 'var(--color-primary)', fontSize: '15px' }}>
                          {formatRupiah(row.harga_satuan)}
                        </td>
                        <td style={{ padding: '12px 24px' }}>
                          {isActive ? (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '2px 10px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: '#d1fae5',
                              color: '#065f46',
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#065f46' }} />
                              Aktif
                            </span>
                          ) : (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '2px 10px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: '#f3f4f6',
                              color: '#6b7280',
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#6b7280' }} />
                              Non-Aktif
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '12px 24px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                            <button
                              onClick={() => openEdit(row)}
                              style={{
                                padding: '8px',
                                background: 'transparent',
                                border: 'none',
                                borderRadius: '8px',
                                color: 'var(--color-ink-muted)',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-primary)'; e.currentTarget.style.background = 'rgba(47, 145, 121, 0.1)'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-ink-muted)'; e.currentTarget.style.background = 'transparent'; }}
                              title="Edit"
                            >
                              <Pencil size={20} />
                            </button>
                            <button
                              onClick={() => setDeleteId(row.id)}
                              style={{
                                padding: '8px',
                                background: 'transparent',
                                border: 'none',
                                borderRadius: '8px',
                                color: 'var(--color-ink-muted)',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.background = 'rgba(186, 26, 26, 0.1)'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-ink-muted)'; e.currentTarget.style.background = 'transparent'; }}
                              title="Hapus"
                            >
                              <Trash2 size={20} />
                            </button>
                          </div>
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
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid var(--color-border)',
              background: 'var(--color-surface-sunken)',
            }}>
              <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>
                Menampilkan <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{rows.length}</span> dari <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{total.toLocaleString()}</span> produk
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  onClick={() => load(page - 1, search)}
                  disabled={page <= 1}
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: page <= 1 ? 'not-allowed' : 'pointer',
                    opacity: page <= 1 ? 0.3 : 1,
                  }}
                >
                  <ChevronLeft size={18} />
                </button>
                <span style={{
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  background: 'var(--color-primary)',
                  color: 'white',
                  fontSize: '12px',
                  fontWeight: 700,
                }}>
                  {page}
                </span>
                <button
                  onClick={() => load(page + 1, search)}
                  disabled={page >= lastPage}
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    border: '1px solid var(--color-border)',
                    background: 'white',
                    cursor: page >= lastPage ? 'not-allowed' : 'pointer',
                    opacity: page >= lastPage ? 0.3 : 1,
                  }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Footer */}
      <footer style={{
        marginTop: '32px',
        paddingTop: '24px',
        borderTop: '1px solid rgba(191, 201, 195, 0.3)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        fontSize: '12px',
        fontWeight: 500,
        color: 'var(--color-ink-muted)',
        opacity: 0.6,
      }}>
        <p style={{ margin: 0 }}>© 2024 PT Aaron Innovation Indonesia. All rights reserved.</p>
        <div style={{ display: 'flex', gap: '24px' }}>
          <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>System Status</a>
          <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Documentation</a>
          <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Support Center</a>
        </div>
      </footer>

      {/* ─── CREATE/EDIT MODAL ─── */}
      {showForm && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            width: '100%',
            maxWidth: '520px',
            maxHeight: '90vh',
            overflowY: 'auto',
          }}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 600, color: 'var(--color-ink)', margin: '0 0 16px' }}>
              {form.id !== null ? 'Edit' : 'Tambah'} Produk
            </h2>
            {formError && (
              <div style={{ padding: '12px 16px', background: '#fee2e2', borderRadius: '8px', color: '#991b1b', marginBottom: '16px' }}>
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: '4px' }}>
                  Barcode <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  required
                  placeholder="8991234567890"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'all 0.2s',
                    fontFamily: 'monospace',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: '4px' }}>
                  Nama Produk <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  value={form.nama_produk}
                  onChange={(e) => setForm({ ...form, nama_produk: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'all 0.2s',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: '4px' }}>
                  Brand <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <select
                  value={form.brand_id}
                  onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'all 0.2s',
                    appearance: 'none',
                    cursor: 'pointer',
                    background: 'white',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
                >
                  <option value="">— Pilih Brand —</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.nama}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: '4px' }}>
                  Harga Satuan <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="number"
                  value={form.harga_satuan}
                  onChange={(e) => setForm({ ...form, harga_satuan: e.target.value })}
                  required
                  placeholder="85000"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'all 0.2s',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: '4px' }}>
                  Satuan
                </label>
                <input
                  type="text"
                  value={form.satuan}
                  onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                  placeholder="pcs"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'all 0.2s',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-primary)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-border)'}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-ink)', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                  Aktif
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  style={{
                    padding: '10px 20px',
                    background: 'transparent',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: 500,
                    color: 'var(--color-ink-muted)',
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: '10px 24px',
                    background: 'var(--color-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: saving ? 'not-allowed' : 'pointer',
                    opacity: saving ? 0.6 : 1,
                  }}
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── DELETE CONFIRMATION ─── */}
      {deleteId !== null && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={(e) => e.target === e.currentTarget && setDeleteId(null)}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            width: '100%',
            maxWidth: '400px',
          }}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 600, color: 'var(--color-ink)', margin: '0 0 8px' }}>
              Konfirmasi Hapus
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: '0 0 16px' }}>
              Apakah Anda yakin ingin menghapus produk ini?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                onClick={() => setDeleteId(null)}
                style={{
                  padding: '10px 20px',
                  background: 'transparent',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: 'var(--color-ink-muted)',
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                onClick={() => handleDelete(deleteId)}
                style={{
                  padding: '10px 24px',
                  background: 'var(--color-danger)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}