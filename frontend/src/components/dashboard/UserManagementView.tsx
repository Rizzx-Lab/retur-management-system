/**
 * UserManagementView - User management for Atasan dashboard
 *
 * Per context.md Section 4: "kontrol akses user"
 *
 * Features:
 * - List all users with pagination
 * - Create new user (name, email, password, role)
 * - Edit user (name, email, role, phone, is_active)
 * - Deactivate user (soft delete via is_active = false)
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

function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, { bg: string; color: string; label: string }> = {
    atasan: { bg: '#e3f2fd', color: '#1565c0', label: 'Atasan' },
    admin: { bg: '#f3e5f5', color: '#7b1fa2', label: 'Admin' },
    worker_tahap1: { bg: '#e8f5e9', color: '#2e7d32', label: 'Worker Tahap 1' },
    worker_tahap2: { bg: '#fff3e0', color: '#e65100', label: 'Worker Tahap 2' },
  };
  const s = map[role] ?? { bg: '#f5f5f5', color: '#424242', label: role };
  return (
    <span style={{ background: s.bg, color: s.color, padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>
      {s.label}
    </span>
  );
}

export function UserManagementView() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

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
    <div className="dash-master">
      <div className="dash-page-header">
        <h1 className="dash-page-title">User Management</h1>
        <button className="btn btn--primary" onClick={openCreate}>+ Tambah User</button>
      </div>
      {error && <div className="dash-error">{error}</div>}
      <div className="dash-card">
        {loading ? (
          <div className="dash-loading"><div className="spinner" /> Memuat...</div>
        ) : users.length === 0 ? (
          <div className="dash-empty">Belum ada user.</div>
        ) : (
          <>
            <table className="dash-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Telepon</th>
                  <th>Status</th>
                  <th className="dash-table--actions">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td><RoleBadge role={u.role} /></td>
                    <td>{u.phone ?? '—'}</td>
                    <td>{u.is_active ? <span style={{ color: 'green' }}>● Aktif</span> : <span style={{ color: 'red' }}>● Nonaktif</span>}</td>
                    <td className="dash-table--actions">
                      <button className="btn btn--small btn--ghost" onClick={() => openEdit(u)}>Edit</button>
                      {u.is_active && (
                        <button className="btn btn--small btn--danger" onClick={() => setDeleteId(u.id)}>Nonaktifkan</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="dash-pagination">
              <span className="dash-pagination-info">Menampilkan {users.length} dari {total} user</span>
              <div className="dash-pagination-controls">
                <button className="btn btn--small" disabled={page <= 1} onClick={() => load(page - 1)}>←</button>
                <span>{page} / {lastPage}</span>
                <button className="btn btn--small" disabled={page >= lastPage} onClick={() => load(page + 1)}>→</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create/Edit Form */}
      {showForm && (
        <div className="dash-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="dash-modal">
            <h2 className="dash-modal-title">{form.id !== null ? 'Edit' : 'Tambah'} User</h2>
            {formError && <div className="dash-error dash-error--form">{formError}</div>}
            <form onSubmit={handleSubmit} className="dash-form">
              <div className="dash-form-field">
                <label className="dash-form-label">Nama <span className="dash-required">*</span></label>
                <input type="text" className="dash-form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Email <span className="dash-required">*</span></label>
                <input type="email" className="dash-form-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">
                  Password {!form.id && <span className="dash-required">*</span>}
                  {form.id && <span style={{ fontWeight: 'normal', fontSize: 12 }}> (kosongkan jika tidak diubah)</span>}
                </label>
                <input type="password" className="dash-form-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!form.id} />
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Role <span className="dash-required">*</span></label>
                <select className="dash-form-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} required>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div className="dash-form-field">
                <label className="dash-form-label">Telepon</label>
                <input type="text" className="dash-form-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0812..." />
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

      {/* Deactivate Confirmation */}
      {deleteId !== null && (
        <div className="dash-modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="dash-modal dash-modal--confirm">
            <h2 className="dash-modal-title">Nonaktifkan User</h2>
            <p>User akan dinonaktifkan dan tidak bisa login lagi. Data tidak dihapus.</p>
            <div className="dash-form-actions">
              <button className="btn btn--ghost" onClick={() => setDeleteId(null)}>Batal</button>
              <button className="btn btn--danger" onClick={() => handleDeactivate(deleteId)}>Ya, Nonaktifkan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
