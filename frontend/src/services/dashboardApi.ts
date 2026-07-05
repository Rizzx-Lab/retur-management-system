/**
 * Dashboard API - Analytics endpoints for Atasan dashboard
 *
 * Per context.md Section 4: "grafik kerugian, distribusi platform,
 * frekuensi retur per pelanggan"
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// Kerugian trend

export async function getKerugianTrend(params?: {
  period?: 'daily' | 'weekly' | 'monthly';
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);

  const url = `${API_BASE}/dashboard/kerugian-trend${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url);
  return handleResponse<import('../types').KerugianTrendResponse>(res);
}

// Platform distribution

export async function getPlatformDistribution() {
  const res = await fetch(`${API_BASE}/dashboard/platform-distribution`);
  return handleResponse<import('../types').PlatformDistributionResponse>(res);
}

// Top customers

export async function getTopCustomers(limit = 10) {
  const res = await fetch(`${API_BASE}/dashboard/top-customers?limit=${limit}`);
  return handleResponse<import('../types').TopCustomersResponse>(res);
}

// Dashboard summary

export async function getDashboardSummary() {
  const res = await fetch(`${API_BASE}/dashboard/summary`);
  return handleResponse<import('../types').DashboardSummaryResponse>(res);
}

// Google Sheets sync status (GET — no API call, just stats)

export async function getSyncStatus() {
  const res = await fetch(`${API_BASE}/dashboard/sync-status`);
  return handleResponse<import('../types').SyncStatus>(res);
}

// Trigger Google Sheets sync (POST)

export async function triggerSyncSheets() {
  const res = await fetch(`${API_BASE}/dashboard/sync-sheets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<import('../types').SyncReport>(res);
}
