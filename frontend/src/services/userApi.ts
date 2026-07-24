/**
 * User Management API
 *
 * CRUD for users (worker + atasan roles).
 * Per context.md Section 4: "kontrol akses user"
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

/**
 * Get auth token from sessionStorage (consistent with AuthContext)
 * Returns null if no token exists
 */
function getAuthToken(): string | null {
  return sessionStorage.getItem('token');
}

/**
 * Get common headers including Authorization
 */
function getHeaders(): HeadersInit {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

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
  const res = await fetch(`${API_BASE}/users?${qs}`, {
    headers: getHeaders(),
  });
  return handleResponse<{
    current_page: number;
    last_page: number;
    total: number;
    data: import('../types').User[];
  }>(res);
}

export async function getUser(id: number) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    headers: getHeaders(),
  });
  return handleResponse<{ success: true; data: import('../types').User } | { success: false; message: string }>(res);
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  role: import('../types').UserRole;
  phone?: string;
  is_active?: boolean;
}) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').User }>(res);
}

export async function updateUser(id: number, data: Partial<import('../types').User>) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'PATCH',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').User }>(res);
}

export async function deactivateUser(id: number) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  return handleResponse<{ success: true; message: string }>(res);
}
