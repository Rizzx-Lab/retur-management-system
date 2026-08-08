/**
 * Dashboard API - Analytics endpoints for Atasan dashboard
 *
 * Per context.md Section 4: "grafik kerugian, distribusi platform,
 * frekuensi retur per pelanggan"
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

// Shared period type — used by summary, trend, and distribution queries
export type SummaryPeriod = 'daily' | 'weekly' | 'monthly' | 'custom';

// Kerugian trend

export async function getKerugianTrend(params?: {
  period?: SummaryPeriod;
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);

  const url = `${API_BASE}/dashboard/kerugian-trend${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  return handleResponse<import('../types').KerugianTrendResponse>(res);
}

// Platform distribution

export async function getPlatformDistribution(period?: SummaryPeriod) {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);
  const url = `${API_BASE}/dashboard/platform-distribution${qs.size > 0 ? '?' + qs.toString() : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').PlatformDistributionResponse>(res);
}

// Ekspedisi distribution — mirrors platform-distribution but scoped by ekspedisi

export interface EkspedisiDistributionItem {
  ekspedisi_id: number;
  ekspedisi_nama: string;
  ekspedisi_slug: string | null;
  ekspedisi_logo_url: string | null;
  paket_count: number;
  total_kerugian: number;
  trend_percentage: number;
  trend_direction: 'up' | 'down' | 'stable';
}

export interface EkspedisiDistributionResponse {
  success: true;
  data: EkspedisiDistributionItem[];
  total_paket: number;
  total_kerugian: number;
}

export async function getEkspedisiDistribution(period?: SummaryPeriod) {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);
  const url = `${API_BASE}/dashboard/ekspedisi-distribution${qs.size > 0 ? '?' + qs.toString() : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<EkspedisiDistributionResponse>(res);
}

// Top customers

export async function getTopCustomers(limit = 10) {
  const res = await fetch(`${API_BASE}/dashboard/top-customers?limit=${limit}`, {
    headers: getHeaders(),
  });
  return handleResponse<import('../types').TopCustomersResponse>(res);
}

// Dashboard summary — accepts period to scope totals to a date range

export async function getDashboardSummary(params?: {
  period?: SummaryPeriod;
  from?: string;  // YYYY-MM-DD — required when period=custom
  to?: string;    // YYYY-MM-DD — required when period=custom
}) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);

  const url = `${API_BASE}/dashboard/summary${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').DashboardSummaryResponse>(res);
}

// Google Sheets sync status (GET — no API call, just stats)

export async function getSyncStatus() {
  const res = await fetch(`${API_BASE}/dashboard/sync-status`, {
    headers: getHeaders(),
  });
  return handleResponse<import('../types').SyncStatus>(res);
}

// Trigger Google Sheets sync (POST)

export async function triggerSyncSheets() {
  const res = await fetch(`${API_BASE}/dashboard/sync-sheets`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({}),
  });
  return handleResponse<import('../types').SyncReport>(res);
}

// Platform detail

export interface PlatformDetailResponse {
  success: boolean;
  platform: {
    id: number;
    nama: string;
    slug: string | null;
    logo_url: string | null;
  };
  stats: {
    total_paket: number;
    total_kerugian: number;
    avg_per_hari: number;
    trend_percentage: number;
    trend_direction: 'up' | 'down' | 'stable';
  };
  trend: Array<{
    period_label: string;
    count: number;
    kerugian: number;
  }>;
}

export async function getPlatformDetail(platformId: number, period?: 'daily' | 'weekly' | 'monthly') {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);

  const url = `${API_BASE}/dashboard/platform/${platformId}/detail${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  return handleResponse<PlatformDetailResponse>(res);
}

// Ekspedisi detail

export interface EkspedisiDetailResponse {
  success: boolean;
  ekspedisi: {
    id: number;
    nama: string;
    slug: string | null;
  };
  stats: {
    total_paket: number;
    total_kerugian: number;
    avg_per_hari: number;
    trend_percentage: number;
    trend_direction: 'up' | 'down' | 'stable';
  };
  trend: Array<{
    period_label: string;
    count: number;
    kerugian: number;
  }>;
}

export async function getEkspedisiDetail(ekspedisiId: number, period?: 'daily' | 'weekly' | 'monthly') {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);

  const url = `${API_BASE}/dashboard/ekspedisi/${ekspedisiId}/detail${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  return handleResponse<EkspedisiDetailResponse>(res);
}

// Brand Performance

export async function getBrandPerformance(params?: {
  period?: 'daily' | 'weekly' | 'monthly';
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);

  const url = `${API_BASE}/dashboard/brand-performance${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  return handleResponse<import('../types').BrandPerformanceResponse>(res);
}

// Brand Performance Historical Trend

export interface BrandHistoricalTrendItem {
  month: string;
  label: string;
  paket_count: number;
  total_kerugian: number;
}

export interface BrandChartDataItem {
  brand_id: number;
  brand_nama: string;
  monthly_trend: BrandHistoricalTrendItem[];
  reliability_score: number;
}

export interface BrandSummaryItem {
  brand_id: number;
  brand_nama: string;
  total_paket: number;
  total_kerugian: number;
  avg_kerugian_per_paket: number;
  trend_paket_percent: number;
  trend_direction: 'up' | 'down' | 'stable';
  reliability_score: number;
  has_low_confidence_pct: number;
  ongkir_unresolved_pct: number;
}

export interface BrandPerformanceHistoryResponse {
  success: boolean;
  meta: {
    from: string | null;
    to: string;
    brand_count: number;
    total_paket: number;
    oldest_data_month: string | null;
  };
  summary: {
    avg_monthly_paket: number;
    total_brand_count: number;
    total_kerugian: number;
    avg_reliability_score: number;
  };
  chart_data: BrandChartDataItem[];
  brand_summary: BrandSummaryItem[];
}

export async function getBrandPerformanceHistory(params?: {
  from?: string;
  to?: string;
  brand_id?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  if (params?.brand_id) qs.set('brand_id', String(params.brand_id));

  const url = `${API_BASE}/dashboard/brand-performance/history${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  return handleResponse<BrandPerformanceHistoryResponse>(res);
}

// Pelanggan (Customer) list - shows real customer names via nama_pelanggan_resolved

export async function getPelangganList(params?: {
  period?: SummaryPeriod;
  search?: string;
  page?: number;
  per_page?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));

  const url = `${API_BASE}/dashboard/pelanggan-list${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').PelangganListResponse>(res);
}

// Pelanggan detail - stats and paket list for a single customer

export async function getPelangganDetail(
  customerName: string,
  params?: {
    period?: SummaryPeriod;
    page?: number;
    per_page?: number;
  }
) {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));

  // URL encode the customer name for safety
  const encodedName = encodeURIComponent(customerName);
  const url = `${API_BASE}/dashboard/pelanggan/${encodedName}/detail${qs.size ? '?' + qs : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').PelangganDetailResponse>(res);
}

// Kota (City) distribution - grouped by kota_pelanggan

export async function getKotaDistribution(period?: SummaryPeriod) {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);
  const url = `${API_BASE}/dashboard/kota-distribution${qs.size > 0 ? '?' + qs.toString() : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').KotaDistributionResponse>(res);
}

// Unresolved ongkir - packages where kota_pelanggan is known but no match in master table

export async function getUnresolvedOngkirKota(period?: SummaryPeriod) {
  const qs = new URLSearchParams();
  if (period) qs.set('period', period);
  const url = `${API_BASE}/dashboard/unresolved-ongkir-kota${qs.size > 0 ? '?' + qs.toString() : ''}`;
  const res = await fetch(url, { headers: getHeaders() });
  return handleResponse<import('../types').UnresolvedOngkirResponse>(res);
}
