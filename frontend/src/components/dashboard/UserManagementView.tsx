/**
 * UserManagementView - User management for Atasan dashboard
 * Redesigned with Stitch-style UI
 */

import { useEffect, useState } from 'react';
import type { User, UserRole } from '../../types';
import * as api from '../../services/userApi';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'worker_tahap1', label: 'Worker Tahap 1' },
  { value: 'worker_tahap2', label: 'Worker Tahap 2' },
  { value: 'atasan', label: 'Atasan' },
  { value: 'admin', label: 'Admin' },
];

interface FormState {
  id: number | null;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string;
  is_active: boolean;
}

const blankForm: FormState = {
  id: null,
  name: '',
  email: '',
  password: '',
  role: 'worker_tahap1',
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

// Stats card component
function UserStatCard({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string | number;
}) {
  return (
    <div className="user-stat-card">
      <div className="user-stat-card__icon">
        <span className="material-symbols-outlined">{icon}</span>
      </div>
      <div className="user-stat-card__content">
        <span className="user-stat-card__label">{label}</span>
        <span className="user-stat-card__value">{value}</span>
      </div>
    </div>
  );
}

// Role badge component with Stitch colors
function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, { bg: string; color: string; label: string }> = {
    atasan: { bg: 'rgba(47, 145, 121, 0.1)', color: 'var(--color-primary)', label: 'Super Admin' },
    admin: { bg: 'rgba(107, 114, 128, 0.1)', color: 'var(--color-ink-muted)', label: 'Admin' },
    worker_tahap1: { bg: 'rgba(46, 125, 50, 0.1)', color: '#166534', label: 'Staff' },
    worker_tahap2: { bg: 'rgba(245, 158, 11, 0.1)', color: '#92400e', label: 'Staff Tahap 2' },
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
      <span className="material-symbols-outlined user-status-badge__icon">
        {active ? 'check_circle' : 'cancel'}
      </span>
      {active ? 'AKTIF' : 'NON-AKTIF'}
    </span>
  );
}

// Empty state
function UserEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="user-empty">
      <div className="user-empty__icon">
        <span className="material-symbols-outlined">group</span>
      </div>
      <h3 className="user-empty__title">Belum Ada User</h3>
      <p className="user-empty__desc">Tambahkan user pertama untuk memulai.</p>
      <button className="user-btn user-btn--primary" onClick={onAdd}>
        <span className="material-symbols-outlined">add</span>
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
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Calculate stats
  const adminCount = users.filter(u => u.role === 'admin' || u.role === 'atasan').length;
  const staffCount = users.filter(u => u.role === 'worker_tahap1').length;
  const workerCount = users.filter(u => u.role === 'worker_tahap2').length;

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
        await api.updateUser(form.id, {
          name: form.name,
          email: form.email,
          role: form.role,
          phone: form.phone || undefined,
          is_active: form.is_active,
        } as Parameters<typeof api.updateUser>[1]);
      } else {
        await api.createUser({
          name: form.name,
          email: form.email,
          password: form.password,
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
    try {
      await api.deactivateUser(id);
      setDeleteId(null);
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Gagal menonaktifkan.');
      setDeleteId(null);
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
        <button className="user-btn user-btn--primary" onClick={openCreate}>
          <span className="material-symbols-outlined">add</span>
          Tambah User
        </button>
      </div>

      {/* Stats Cards */}
      <div className="user-stats">
        <UserStatCard icon="group" label="Total User" value={total || users.length} />
        <UserStatCard icon="admin_panel_settings" label="Admin" value={adminCount} />
        <UserStatCard icon="badge" label="Staff" value={staffCount} />
        <UserStatCard icon="engineering" label="Worker" value={workerCount} />
      </div>

      {/* Search Bar */}
      <div className="user-search-bar">
        <div className="user-search">
          <span className="material-symbols-outlined user-search__icon">search</span>
          <input
            type="text"
            className="user-search__input"
            placeholder="Cari user berdasarkan nama atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="user-error">
          <span className="material-symbols-outlined">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Table Section */}
      <div className="user-table-container">
        {loading ? (
          <div className="user-loading">
            <div className="spinner" />
            <span>Memuat data...</span>
          </div>
        ) : users.length === 0 ? (
          <UserEmptyState onAdd={openCreate} />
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
                  {users.map((u) => (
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
                            <span className="material-symbols-outlined">edit</span>
                          </button>
                          {u.is_active && (
                            <button
                              className="user-action-btn user-action-btn--delete"
                              onClick={() => setDeleteId(u.id)}
                              title="Hapus"
                            >
                              <span className="material-symbols-outlined">delete</span>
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
                Menampilkan <span className="user-pagination__current">{users.length}</span> dari <span className="user-pagination__total">{total}</span> User
              </p>
              <div className="user-pagination__controls">
                <button
                  className="user-pagination__btn"
                  disabled={page <= 1}
                  onClick={() => load(page - 1)}
                >
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button className="user-pagination__btn user-pagination__btn--active">{page}</button>
                <span className="user-pagination__ellipsis">...</span>
                <button className="user-pagination__btn">{lastPage}</button>
                <button
                  className="user-pagination__btn"
                  disabled={page >= lastPage}
                  onClick={() => load(page + 1)}
                >
                  <span className="material-symbols-outlined">chevron_right</span>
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
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {formError && (
              <div className="user-error user-error--form">
                <span className="material-symbols-outlined">error</span>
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
                />
              </div>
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
                      <span className="material-symbols-outlined user-btn__spinner">sync</span>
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
        <div className="user-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="user-modal user-modal--confirm">
            <div className="user-modal__icon user-modal__icon--warning">
              <span className="material-symbols-outlined">warning</span>
            </div>
            <h2 className="user-modal__title">Nonaktifkan User</h2>
            <p className="user-modal__desc">
              User akan dinonaktifkan dan tidak bisa login lagi. Data tidak dihapus.
            </p>
            <div className="user-form__actions user-form__actions--center">
              <button className="user-btn user-btn--secondary" onClick={() => setDeleteId(null)}>
                Batal
              </button>
              <button className="user-btn user-btn--danger" onClick={() => handleDeactivate(deleteId)}>
                <span className="material-symbols-outlined">check</span>
                Ya, Nonaktifkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
