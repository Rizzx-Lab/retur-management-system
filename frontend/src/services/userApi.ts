/**
 * User Management API
 *
 * CRUD for users (worker + atasan roles).
 * Per context.md Section 4: "kontrol akses user"
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function listUsers(params?: { per_page?: number }) {
  const qs = new URLSearchParams();
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const res = await fetch(`${API_BASE}/users?${qs}`);
  return handleResponse<{
    current_page: number;
    last_page: number;
    total: number;
    data: import('../types').User[];
  }>(res);
}

export async function getUser(id: number) {
  const res = await fetch(`${API_BASE}/users/${id}`);
  return handleResponse<{ success: true; data: import('../types').User } | { success: false; message: string }>(res);
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  role: import('../types').UserRole;
  phone?: string;
  is_active?: boolean;
}) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').User }>(res);
}

export async function updateUser(id: number, data: Partial<import('../types').User>) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').User }>(res);
}

export async function deactivateUser(id: number) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'DELETE',
  });
  return handleResponse<{ success: true; message: string }>(res);
}
