/**
 * Paket API - Admin listing and detail for PaketRetur (package/parcel data)
 *
 * Endpoints:
 *   GET /api/paket/list  - Paginated, searchable, filterable list
 *   GET /api/paket/{id}  - Full detail with DataProduk (Tahap 2 items)
 *
 * Uses axios with the default Authorization header set by AuthContext.
 * AuthContext stores the Sanctum token in both sessionStorage AND sets it as
 * axios.defaults.headers.common['Authorization'], so axios requests are always
 * authenticated as long as the user is logged in.
 */

import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

// validateStatus: only resolve for 2xx — throw AxiosError for 401/403/etc.
// This ensures .catch() in components fires for auth failures (401) and the
// component can redirect to /login.
async function apiGet<T>(url: string): Promise<T> {
  const res = await axios.get<T>(url, { validateStatus: (status) => status >= 200 && status < 300 });
  return res.data;
}

export interface PaketListRow {
  id: string;
  tanggal: string;
  status: 'draft' | 'tahap1_completed' | 'tahap2_completed' | 'synced';
  nomor_resi: string | null;
  kode_transit: string | null;
  kota_pelanggan: string | null;
  kode_toko: string | null;
  brand: string | null;
  platform: string | null;
  ekspedisi: string | null;
  jenis_shipping: string | null;
  worker_tahap1: string | null;
  worker_tahap2: string | null;
  total_kerugian: number;
  total_kerugian_produk: number;
  ongkir_kerugian: number | null;
  has_low_confidence: boolean;
}

export interface PaketListResponse {
  success: boolean;
  data: PaketListRow[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PaketDetailDataResi {
  id: number;
  jenis_shipping: { id: number; nama: string } | null;
  kode_transit: string | null;
  nomor_resi: string | null;
  nama_pengirim: string | null;
  kota_pengirim: string | null;
  nama_penerima: string | null;
  kota_penerima: string | null;
  kota_pelanggan: string | null;
  nama_pelanggan_resolved: string | null;
  brand: { id: number; nama: string } | null;
  platform: { id: number; nama: string } | null;
  ekspedisi: { id: number; nama: string } | null;
  ocr_text_raw: string | null;
  foto_isi_paket_path: string | null;
  confidence_scores: Record<string, number> | null;
  has_low_confidence: boolean;
}

export interface PaketDetailDataProduk {
  id: number;
  nama_produk_snapshot: string;
  barcode_snapshot: string | null;
  brand_snapshot: string | null;
  qty: number;
  harga_satuan_snapshot: number;
  kerugian_per_baris: number;
  catatan: string | null;
  is_manual_input: boolean;
  master_produk_id: number | null;
}

export interface PaketDetail {
  id: string;
  tanggal: string;
  status: 'draft' | 'tahap1_completed' | 'tahap2_completed' | 'synced';
  total_kerugian: number;
  total_kerugian_produk: number;
  ongkir_kerugian: number | null;
  sheets_row_id: string | null;
  synced_at: string | null;
  worker_tahap1: { id: number; name: string } | null;
  worker_tahap2: { id: number; name: string } | null;
  tahap1_completed_at: string | null;
  tahap2_completed_at: string | null;
}

export interface PaketDetailResponse {
  success: boolean;
  paket: PaketDetail;
  data_resi: PaketDetailDataResi | null;
  tabel_kode: { id: number; kode_toko: string } | null;
  data_produk: PaketDetailDataProduk[];
}

export interface PaketListParams {
  search?: string;
  status?: string;
  brand_id?: number;
  platform_id?: number;
  ekspedisi_id?: number;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export async function listPaket(params?: PaketListParams): Promise<PaketListResponse> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.brand_id) qs.set('brand_id', String(params.brand_id));
  if (params?.platform_id) qs.set('platform_id', String(params.platform_id));
  if (params?.ekspedisi_id) qs.set('ekspedisi_id', String(params.ekspedisi_id));
  if (params?.date_from) qs.set('date_from', params.date_from);
  if (params?.date_to) qs.set('date_to', params.date_to);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));

  const url = `${API_BASE}/paket/list${qs.size > 0 ? '?' + qs.toString() : ''}`;
  return apiGet<PaketListResponse>(url);
}

export async function getPaketDetail(id: string): Promise<PaketDetailResponse> {
  return apiGet<PaketDetailResponse>(`${API_BASE}/paket/${id}`);
}
