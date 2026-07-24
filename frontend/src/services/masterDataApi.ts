/**
 * Master Data API - CRUD for master data tables
 *
 * Handles: enum_brand, enum_platform, enum_ekspedisi, enum_jenis_shipping,
 * master_produk, master_harga_ongkir_kota, tabel_kode
 *
 * Per context.md Section 4: "kelola data master"
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

// FIX: fetch() polos sebelumnya TIDAK pernah nempelin header Authorization,
// jadi token dari AuthContext (Sanctum) nggak ikut kekirim ke request-request
// di file ini -- begitu backend mem-protect endpoint /api/master/* dan
// /api/enums/* pakai middleware auth:sanctum, semua request di file ini
// bakal gagal 401 Unauthorized. `apiFetch` di bawah ini pengganti drop-in
// untuk `fetch()` biasa: otomatis nempelin token dari sessionStorage (sesuai
// AuthContext yang sudah diubah ke sessionStorage) ke header Authorization,
// kalau tokennya ada.
function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = sessionStorage.getItem('token');
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...options, headers });
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function apiDelete(url: string): Promise<{ success: boolean; message: string }> {
  const res = await apiFetch(url, { method: 'DELETE' });
  return handleResponse<{ success: boolean; message: string }>(res);
}

// ─── Enum Brand ──────────────────────────────────────────────────────────────

export async function listBrands(params?: { search?: string | number; include_inactive?: boolean }) {
  const qs = new URLSearchParams({ include_inactive: params?.include_inactive !== false ? 'true' : 'false' });
  if (params?.search) qs.set('search', String(params.search));
  const res = await apiFetch(`${API_BASE}/enums/brand/list?${qs}`);
  return handleResponse<{ success: true; data: import('../types').EnumBrand[] }>(res);
}

export async function createBrand(data: { nama: string; slug?: string; kategori?: string; is_active?: boolean }) {
  const res = await apiFetch(`${API_BASE}/enums/brand`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumBrand }>(res);
}

export async function updateBrand(id: number, data: Partial<import('../types').EnumBrand>) {
  const res = await apiFetch(`${API_BASE}/enums/brand/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumBrand }>(res);
}

export async function deleteBrand(id: number) {
  return apiDelete(`${API_BASE}/enums/brand/${id}`);
}

// ─── Enum Platform ───────────────────────────────────────────────────────────

export async function listPlatforms(params?: { search?: string | number; include_inactive?: boolean }) {
  const qs = new URLSearchParams({ include_inactive: params?.include_inactive !== false ? 'true' : 'false' });
  if (params?.search) qs.set('search', String(params.search));
  const res = await apiFetch(`${API_BASE}/enums/platform/list?${qs}`);
  return handleResponse<{ success: true; data: import('../types').EnumPlatform[] }>(res);
}

export async function createPlatform(data: { nama: string; slug?: string; logo_url?: string }) {
  const res = await apiFetch(`${API_BASE}/enums/platform`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumPlatform }>(res);
}

export async function updatePlatform(id: number, data: Partial<import('../types').EnumPlatform>) {
  const res = await apiFetch(`${API_BASE}/enums/platform/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumPlatform }>(res);
}

export async function deletePlatform(id: number) {
  return apiDelete(`${API_BASE}/enums/platform/${id}`);
}

// ─── Enum Ekspedisi ──────────────────────────────────────────────────────────

export async function listEkspedisi(params?: { search?: string | number }) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', String(params.search));
  const res = await apiFetch(`${API_BASE}/enums/ekspedisi/list?${qs}`);
  return handleResponse<{ success: true; data: import('../types').EnumEkspedisi[] }>(res);
}

export async function createEkspedisi(data: { nama: string; slug?: string; logo_url?: string; tipe_format?: string; catatan_ocr?: string }) {
  const res = await apiFetch(`${API_BASE}/enums/ekspedisi`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumEkspedisi }>(res);
}

export async function updateEkspedisi(id: number, data: Partial<import('../types').EnumEkspedisi>) {
  const res = await apiFetch(`${API_BASE}/enums/ekspedisi/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumEkspedisi }>(res);
}

export async function deleteEkspedisi(id: number) {
  return apiDelete(`${API_BASE}/enums/ekspedisi/${id}`);
}

// ─── Enum Jenis Shipping ─────────────────────────────────────────────────────

export async function listJenisShipping(params?: { search?: string | number }) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', String(params.search));
  const res = await apiFetch(`${API_BASE}/enums/jenis-shipping/list?${qs}`);
  return handleResponse<{ success: true; data: import('../types').EnumJenisShipping[] }>(res);
}

export async function createJenisShipping(data: { nama: string; kode?: string; deskripsi?: string; is_active?: boolean }) {
  const res = await apiFetch(`${API_BASE}/enums/jenis-shipping`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumJenisShipping }>(res);
}

export async function updateJenisShipping(id: number, data: Partial<import('../types').EnumJenisShipping>) {
  const res = await apiFetch(`${API_BASE}/enums/jenis-shipping/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').EnumJenisShipping }>(res);
}

export async function deleteJenisShipping(id: number) {
  return apiDelete(`${API_BASE}/enums/jenis-shipping/${id}`);
}

// ─── Master Produk ────────────────────────────────────────────────────────────

// FIX: menambahkan `page` -- sebelumnya tidak ada di sini sama sekali,
// jadi parameter `page` yang dikirim komponen (MasterProdukView.tsx) selalu
// dibuang begitu saja. Request ke backend tidak pernah membawa `?page=...`,
// jadi tombol "berikutnya"/"sebelumnya" tidak pernah benar-benar berpindah
// halaman -- ini penyebab bug yang kamu laporkan.
export async function listMasterProduk(params?: { page?: number; search?: string; brand_id?: number; include_inactive?: boolean; per_page?: number }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.search) qs.set('search', params.search);
  if (params?.brand_id) qs.set('brand_id', String(params.brand_id));
  if (params?.include_inactive) qs.set('include_inactive', '1');
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const res = await apiFetch(`${API_BASE}/master/produk?${qs}`);
  return handleResponse<import('../types').MasterProduk[] & { current_page: number; last_page: number; total: number }>(res);
}

export async function createMasterProduk(data: {
  barcode: string;
  nama_produk: string;
  brand_id: number;
  harga_satuan: number;
  satuan?: string;
  is_active?: boolean;
}) {
  const res = await apiFetch(`${API_BASE}/master/produk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').MasterProduk }>(res);
}

export async function updateMasterProduk(id: number, data: Partial<import('../types').MasterProduk>) {
  const res = await apiFetch(`${API_BASE}/master/produk/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').MasterProduk }>(res);
}

export async function deleteMasterProduk(id: number) {
  return apiDelete(`${API_BASE}/master/produk/${id}`);
}

// ─── Master Harga Ongkir ──────────────────────────────────────────────────────

// FIX: sama seperti listMasterProduk -- menambahkan `page` yang sebelumnya hilang.
export async function listHargaOngkir(params?: { page?: number; search?: string; zona?: string; include_inactive?: boolean; per_page?: number }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.search) qs.set('search', params.search);
  if (params?.zona) qs.set('zona', params.zona);
  if (params?.include_inactive) qs.set('include_inactive', '1');
  if (params?.per_page) qs.set('per_page', String(params.per_page ?? 100));
  const res = await apiFetch(`${API_BASE}/master/harga-ongkir?${qs}`);
  return handleResponse<import('../types').MasterHargaOngkir[] & { current_page: number; last_page: number; total: number }>(res);
}

export async function createHargaOngkir(data: { kota: string; zona?: string; harga_ongkir: number; is_active?: boolean }) {
  const res = await apiFetch(`${API_BASE}/master/harga-ongkir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').MasterHargaOngkir }>(res);
}

export async function updateHargaOngkir(id: number, data: Partial<import('../types').MasterHargaOngkir>) {
  const res = await apiFetch(`${API_BASE}/master/harga-ongkir/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').MasterHargaOngkir }>(res);
}

export async function deleteHargaOngkir(id: number) {
  return apiDelete(`${API_BASE}/master/harga-ongkir/${id}`);
}

// ─── Tabel Kode ───────────────────────────────────────────────────────────────

// FIX: sama seperti listMasterProduk -- menambahkan `page` yang sebelumnya hilang.
export async function listTabelKode(params?: {
  page?: number;
  search?: string;
  brand_id?: number;
  platform_id?: number;
  ekspedisi_id?: number;
  include_inactive?: boolean;
  per_page?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.search) qs.set('search', params.search);
  if (params?.brand_id) qs.set('brand_id', String(params.brand_id));
  if (params?.platform_id) qs.set('platform_id', String(params.platform_id));
  if (params?.ekspedisi_id) qs.set('ekspedisi_id', String(params.ekspedisi_id));
  if (params?.include_inactive) qs.set('include_inactive', '1');
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const res = await apiFetch(`${API_BASE}/master/tabel-kode?${qs}`);
  return handleResponse<import('../types').TabelKode[] & { current_page: number; last_page: number; total: number }>(res);
}

export async function createTabelKode(data: {
  brand_id: number;
  platform_id: number;
  ekspedisi_id: number;
  kode_toko: string;
  is_active?: boolean;
}) {
  const res = await apiFetch(`${API_BASE}/master/tabel-kode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').TabelKode }>(res);
}

export async function updateTabelKode(id: number, data: Partial<import('../types').TabelKode>) {
  const res = await apiFetch(`${API_BASE}/master/tabel-kode/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<{ success: true; message: string; data: import('../types').TabelKode }>(res);
}

export async function deleteTabelKode(id: number) {
  return apiDelete(`${API_BASE}/master/tabel-kode/${id}`);
}