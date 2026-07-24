/**
 * UserManagementView - User management for Atasan dashboard
 * Redesigned with Stitch-style UI
 */

import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Users, Shield, Wrench, Search, Pencil, Trash2, ChevronLeft, ChevronRight,
  X, Check, RefreshCw, AlertTriangle, AlertCircle, Plus, CheckCircle, XCircle
} from 'lucide-react';
import type { User, UserRole } from '../../types';
import * as api from '../../services/userApi';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'worker', label: 'Worker' },
  { value: 'atasan', label: 'Atasan' },
  { value: 'admin', label: 'Admin' },
];

interface FormState {
  id: number | null;
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  role: UserRole;
  phone: string;
  is_active: boolean;
}

const blankForm: FormState = {
  id: null,
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
  role: 'worker',
  phone: '',
  is_active: true,
};

// User avatar component
function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map(n => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="user-avatar">
      {initials || '??'}
    </div>
  );
}

// Role badge component with Stitch colors
function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, { bg: string; color: string; label: string }> = {
    atasan: { bg: 'rgba(47, 145, 121, 0.1)', color: 'var(--color-primary)', label: 'Super Admin' },
    admin: { bg: 'rgba(107, 114, 128, 0.1)', color: 'var(--color-ink-muted)', label: 'Admin' },
    worker: { bg: 'rgba(46, 125, 50, 0.1)', color: '#166534', label: 'Staff' },
  };
  const s = map[role] ?? { bg: 'rgba(0,0,0,0.05)', color: 'var(--color-ink-muted)', label: role };
  return (
    <span className="user-role-badge" style={{ background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

// Status badge
function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`user-status-badge ${active ? 'user-status-badge--active' : 'user-status-badge--inactive'}`}>
      {active ? <CheckCircle size={14} className="user-status-badge__icon" /> : <XCircle size={14} className="user-status-badge__icon" />}
      {active ? 'AKTIF' : 'NON-AKTIF'}
    </span>
  );
}

// Empty state
function UserEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="user-empty">
      <div className="user-empty__icon">
        <Users size={48} />
      </div>
      <h3 className="user-empty__title">Belum Ada User</h3>
      <p className="user-empty__desc">Tambahkan user pertama untuk memulai.</p>
      <button className="user-btn user-btn--primary" onClick={onAdd}>
        <Plus size={18} />
        Tambah User
      </button>
    </div>
  );
}

export function UserManagementView() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Calculate stats
  const adminCount = users.filter(u => u.role === 'admin' || u.role === 'atasan').length;
  const workerCount = users.filter(u => u.role === 'worker').length;

  // Filter users client-side
  const filteredUsers = users.filter(u => {
    const matchesSearch = !search ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || u.role === roleFilter;
    const matchesStatus = !statusFilter ||
      (statusFilter === 'active' && u.is_active) ||
      (statusFilter === 'inactive' && !u.is_active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const totalFiltered = filteredUsers.length;

  function load(_p = 1) {
    setLoading(true);
    setError(null);
    api.listUsers({ per_page: 20 })
      .then((res) => {
        setUsers(res.data);
        setPage(res.current_page);
        setLastPage(res.last_page);
        setTotal(res.total);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  function openCreate() {
    setForm(blankForm);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(user: User) {
    setForm({
      id: user.id,
      name: user.name,
      email: user.email,
      password: '',
      password_confirmation: '',
      role: user.role,
      phone: user.phone ?? '',
      is_active: user.is_active,
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (!form.id && !form.password) {
        setFormError('Password wajib diisi untuk user baru.');
        setSaving(false);
        return;
      }
      if (form.id !== null) {
        // Update existing user - only send password if provided
        const updateData: Record<string, unknown> = {
          name: form.name,
          email: form.email,
          role: form.role,
          is_active: form.is_active,
        };
        // Only include phone if it's not empty
        if (form.phone.trim()) {
          updateData.phone = form.phone;
        }
        // Only include password if provided
        if (form.password) {
          updateData.password = form.password;
          updateData.password_confirmation = form.password_confirmation;
        }
        await api.updateUser(form.id, updateData as Parameters<typeof api.updateUser>[1]);
      } else {
        // Create new user - include password_confirmation
        await api.createUser({
          name: form.name,
          email: form.email,
          password: form.password,
          password_confirmation: form.password_confirmation,
          role: form.role,
          phone: form.phone || undefined,
          is_active: form.is_active,
        });
      }
      setShowForm(false);
      load();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(id: number) {
    setDeleteError(null);
    try {
      await api.deactivateUser(id);
      setDeleteId(null);
      load();
    } catch (e: unknown) {
      // Show the specific error message from backend
      let errorMessage = 'Gagal menonaktifkan user.';
      if (axios.isAxiosError(e) && e.response?.data?.message) {
        errorMessage = e.response.data.message;
      } else if (e instanceof Error) {
        errorMessage = e.message;
      }
      setDeleteError(errorMessage);
    }
  }

  return (
    <div className="dash-master user-page">
      {/* Page Header */}
      <div className="user-header">
        <div className="user-header__text">
          <h1 className="dash-page-title user-header__title">User Management</h1>
          <p className="dash-page-subtitle user-header__subtitle">
            Kelola akses dan hak istimewa pengguna sistem ReturHub.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '16px',
        marginBottom: '24px',
      }}>
        <div style={{
          background: 'white',
          padding: '16px 20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '10px',
            background: 'rgba(47, 145, 121, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
          }}>
            <Users size={24} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
              Total User
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '28px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {total || users.length}
            </h3>
          </div>
        </div>

        <div style={{
          background: 'white',
          padding: '16px 20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '10px',
            background: 'rgba(80, 95, 118, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-secondary)',
          }}>
            <Shield size={24} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
              Admin
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '28px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {adminCount}
            </h3>
          </div>
        </div>

        <div style={{
          background: 'white',
          padding: '16px 20px',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '10px',
            background: 'rgba(46, 125, 50, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#166534',
          }}>
            <Wrench size={24} />
          </div>
          <div>
            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ink-muted)', margin: 0 }}>
              Worker
            </p>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '28px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              {workerCount}
            </h3>
          </div>
        </div>
      </div>

      {/* Table Container - Controls INSIDE like MasterProduk */}
      <div className="user-table-container" style={{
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
              Master Data User
            </h4>
            <span style={{
              background: 'rgba(47, 145, 121, 0.1)',
              color: 'var(--color-primary)',
              padding: '2px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
            }}>
              {totalFiltered} Total
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              style={{
                padding: '8px 12px',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                background: 'white',
                cursor: 'pointer',
                minWidth: '120px',
              }}
            >
              <option value="">Semua Role</option>
              <option value="worker">Worker</option>
              <option value="atasan">Atasan</option>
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
                minWidth: '120px',
              }}
            >
              <option value="">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>

            {/* Search */}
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
                placeholder="Cari user..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button className="user-btn user-btn--primary" onClick={openCreate}>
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

        {/* Loading / Empty State / Table */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', gap: '12px', color: 'var(--color-ink-muted)' }}>
            <div className="spinner" />
            <span>Memuat data...</span>
          </div>
        ) : users.length === 0 ? (
          <UserEmptyState onAdd={openCreate} />
        ) : filteredUsers.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            <Users size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
            <p style={{ fontSize: '16px' }}>Tidak ada user yang cocok dengan filter.</p>
          </div>
        ) : (
          <>
            <div className="user-table-wrapper">
              <table className="user-table">
                <thead>
                  <tr>
                    <th className="user-table__th">ID</th>
                    <th className="user-table__th">Nama</th>
                    <th className="user-table__th">Email</th>
                    <th className="user-table__th">Role</th>
                    <th className="user-table__th">Telepon</th>
                    <th className="user-table__th user-table__th--center">Status</th>
                    <th className="user-table__th user-table__th--center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="user-table__row">
                      <td className="user-table__td user-table__td--muted">#{String(u.id).padStart(3, '0')}</td>
                      <td className="user-table__td">
                        <div className="user-table__user">
                          <UserAvatar name={u.name} />
                          <span className="user-table__name">{u.name}</span>
                        </div>
                      </td>
                      <td className="user-table__td user-table__td--email">{u.email}</td>
                      <td className="user-table__td">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="user-table__td user-table__td--phone">{u.phone || '—'}</td>
                      <td className="user-table__td user-table__td--center">
                        <StatusBadge active={u.is_active} />
                      </td>
                      <td className="user-table__td user-table__td--center">
                        <div className="user-table__actions">
                          <button
                            className="user-action-btn user-action-btn--edit"
                            onClick={() => openEdit(u)}
                            title="Edit"
                          >
                            <Pencil size={16} />
                          </button>
                          {u.is_active && (
                            <button
                              className="user-action-btn user-action-btn--delete"
                              onClick={() => setDeleteId(u.id)}
                              title="Hapus"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="user-pagination">
              <p className="user-pagination__info">
                Menampilkan <span className="user-pagination__current">{filteredUsers.length}</span> dari <span className="user-pagination__total">{totalFiltered}</span> User
              </p>
              <div className="user-pagination__controls">
                <button
                  className="user-pagination__btn"
                  disabled={page <= 1}
                  onClick={() => load(page - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button className="user-pagination__btn user-pagination__btn--active">{page}</button>
                <span className="user-pagination__ellipsis">...</span>
                <button className="user-pagination__btn">{lastPage}</button>
                <button
                  className="user-pagination__btn"
                  disabled={page >= lastPage}
                  onClick={() => load(page + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="user-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="user-modal">
            <div className="user-modal__header">
              <h2 className="user-modal__title">
                {form.id !== null ? 'Edit' : 'Tambah'} User
              </h2>
              <button className="user-modal__close" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>
            {formError && (
              <div className="user-error user-error--form">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmit} className="user-form">
              <div className="user-form__field">
                <label className="user-form__label">
                  Nama<span className="user-form__required">*</span>
                </label>
                <input
                  type="text"
                  className="user-form__input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nama lengkap"
                  required
                  autoFocus
                />
              </div>
              <div className="user-form__field">
                <label className="user-form__label">
                  Email<span className="user-form__required">*</span>
                </label>
                <input
                  type="email"
                  className="user-form__input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="email@returhub.id"
                  required
                />
              </div>
              <div className="user-form__field">
                <label className="user-form__label">
                  Password{!form.id && <span className="user-form__required">*</span>}
                  {form.id && <span className="user-form__hint"> (kosongkan jika tidak diubah)</span>}
                </label>
                <input
                  type="password"
                  className="user-form__input"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required={!form.id}
                  placeholder={form.id ? '••••••••' : 'Minimal 8 karakter'}
                  autoComplete={form.id ? 'new-password' : 'new-password'}
                />
              </div>
              {!form.id && (
                <div className="user-form__field">
                  <label className="user-form__label">
                    Konfirmasi Password<span className="user-form__required">*</span>
                  </label>
                  <input
                    type="password"
                    className="user-form__input"
                    value={form.password_confirmation}
                    onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                    required
                    placeholder="Ulangi password"
                    autoComplete="new-password"
                  />
                </div>
              )}
              <div className="user-form__field">
                <label className="user-form__label">
                  Role<span className="user-form__required">*</span>
                </label>
                <select
                  className="user-form__select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                  required
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div className="user-form__field">
                <label className="user-form__label">Telepon</label>
                <input
                  type="text"
                  className="user-form__input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                />
              </div>
              <div className="user-form__field">
                <label className="user-checkbox">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  <span className="user-checkbox__mark"></span>
                  <span className="user-checkbox__label">User Aktif</span>
                </label>
              </div>
              <div className="user-form__actions">
                <button type="button" className="user-btn user-btn--secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="user-btn user-btn--primary" disabled={saving}>
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="user-btn__spinner" />
                      Menyimpan...
                    </>
                  ) : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {deleteId !== null && (
        <div className="user-modal-overlay" onClick={() => { setDeleteId(null); setDeleteError(null); }}>
          <div className="user-modal user-modal--confirm">
            <div className="user-modal__icon user-modal__icon--warning">
              <AlertTriangle size={32} />
            </div>
            <h2 className="user-modal__title">Nonaktifkan User</h2>
            {deleteError ? (
              <div style={{ color: 'var(--color-danger)', fontSize: '14px', marginBottom: '16px', textAlign: 'center' }}>
                <AlertCircle size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                {deleteError}
              </div>
            ) : (
              <p className="user-modal__desc">
                User akan dinonaktifkan dan tidak bisa login lagi. Data tidak dihapus.
              </p>
            )}
            <div className="user-form__actions user-form__actions--center">
              <button className="user-btn user-btn--secondary" onClick={() => { setDeleteId(null); setDeleteError(null); }}>
                Tutup
              </button>
              {!deleteError && (
                <button className="user-btn user-btn--danger" onClick={() => handleDeactivate(deleteId)}>
                  <Check size={16} />
                  Ya, Nonaktifkan
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
