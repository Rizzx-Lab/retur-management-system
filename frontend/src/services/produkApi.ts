/**
 * Produk API Service
 *
 * Frontend API integration layer for Tahap 2 (Produk/Barcode Scan).
 * Communicates with Laravel backend via:
 *   POST /api/produk/lookup-barcode     - Look up barcode → product details or not found
 *   GET  /api/produk/search            - Search products by name (autocomplete)
 *   GET  /api/produk/{paketId}/ringkasan - Summary of all lines + total kerugian
 *   POST /api/produk/{paketId}/tambah   - Add a product line
 *   PATCH /api/produk/{paketId}/{dataProdukId} - Edit a line
 *   DELETE /api/produk/{paketId}/{dataProdukId} - Remove a line
 *   POST /api/produk/{paketId}/selesai  - Finalize Tahap 2
 *
 * Per Prompt 5 backend contract.
 *
 * FIX: sebelumnya menggunakan fetch() polos TANPA Authorization header,
 * menyebabkan semua request ke endpoint /api/produk/* mengembalikan 401 Unauthenticated.
 * Sekarang menggunakan instance axios 'api' dari @/services/index.ts yang sudah
 * punya request interceptor membaca token dari sessionStorage (konsisten dengan
 * AuthContext), sehingga semua request otomatis ter-authenticate.
 */

import type {
  LookupBarcodeResponse,
  TambahProdukResponse,
  RingkasanResponse,
  SelesaiResponse,
} from '../types';

import { api, createApiError, isApiError } from './index';

// ApiError type is available from ./index barrel (re-exported from resiApi)
// No need to re-export here to avoid duplicate export conflict in index.ts barrel

// =============================================================================
// Product Search (Autocomplete)
// =============================================================================

export interface ProdukSearchResult {
  id: number;
  nama_produk: string;
  barcode: string | null;
  brand: { id: number; nama: string } | null;
  harga_satuan: number;
  satuan: string;
}

export interface ProdukSearchResponse {
  success: boolean;
  results: ProdukSearchResult[];
}

/**
 * Search master products by partial name (for worker autocomplete).
 *
 * @param query - Partial product name (min 2 chars before backend searches)
 * @param limit - Max results to return (default 15)
 * @throws ApiError on network/server errors
 */
export async function searchProduk(
  query: string,
  limit = 15
): Promise<ProdukSearchResponse> {
  try {
    const response = await api.get<ProdukSearchResponse>(
      '/produk/search',
      { params: { query, limit } }
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.message ?? err.message ?? 'Terjadi kesalahan server.';
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Barcode Lookup
// =============================================================================

/**
 * Look up a barcode in the master produk catalog.
 *
 * @param barcode - The barcode string to look up
 * @returns LookupBarcodeResponse with found=true (product details) or found=false
 * @throws ApiError on network/server errors
 */
export async function lookupBarcode(barcode: string): Promise<LookupBarcodeResponse> {
  try {
    const response = await api.post<LookupBarcodeResponse>(
      '/produk/lookup-barcode',
      { barcode: barcode.trim() },
      { headers: { 'Content-Type': 'application/json' } }
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Add Product Line
// =============================================================================

export interface TambahPayload {
  /** Barcode-matched: ID from master_produk */
  master_produk_id?: number;
  /** Barcode-matched: scanned barcode (stored as snapshot) */
  barcode_snapshot?: string;
  /** Manual input fields (used when not found in master) */
  is_manual_input?: boolean;
  /** Manual: product name */
  nama_produk?: string;
  /** Manual: brand name text */
  brand_manual?: string;
  /** Manual: unit price in Rupiah */
  harga_satuan?: number;
  /** Quantity */
  qty: number;
  /** Optional notes */
  catatan?: string;
  /** Correction mode: bypass tahap2_completed lock guard (re-scan flow) */
  correction_mode?: boolean;
}

/**
 * Add a product line to a paket.
 *
 * @param paketId - The paket_retur UUID
 * @param payload - Either master_produk_id (barcode-matched) or manual fields
 * @throws ApiError on failure
 */
export async function tambahProduk(
  paketId: string,
  payload: TambahPayload
): Promise<TambahProdukResponse> {
  try {
    const response = await api.post<TambahProdukResponse>(
      `/produk/${encodeURIComponent(paketId)}/tambah`,
      payload,
      { headers: { 'Content-Type': 'application/json' } }
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Edit Product Line
// =============================================================================

export interface EditPayload {
  qty?: number;
  harga_satuan_snapshot?: number;
  nama_produk_snapshot?: string;
  brand_manual?: string;
  /** Correction mode: bypass tahap2_completed lock guard (re-scan flow) */
  correction_mode?: boolean;
}

/**
 * Edit an existing product line.
 *
 * @param paketId - The paket_retur UUID
 * @param dataProdukId - The data_produk record ID
 * @param payload - Fields to update (all optional)
 * @throws ApiError on failure (including "no changes" 422)
 */
export async function editProduk(
  paketId: string,
  dataProdukId: number,
  payload: EditPayload
): Promise<{ success: true; message: string; line: import('../types').ProdukLine } | { success: false; message: string }> {
  try {
    const response = await api.patch<
      { success: true; message: string; line: import('../types').ProdukLine } | { success: false; message: string }
    >(
      `/produk/${encodeURIComponent(paketId)}/${dataProdukId}`,
      payload,
      { headers: { 'Content-Type': 'application/json' } }
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Delete Product Line
// =============================================================================

/**
 * Delete a product line from a paket.
 *
 * @param paketId - The paket_retur UUID
 * @param dataProdukId - The data_produk record ID
 * @throws ApiError on failure
 */
export async function hapusProduk(
  paketId: string,
  dataProdukId: number,
  correctionMode?: boolean
): Promise<{ success: true; message: string } | { success: false; message: string }> {
  try {
    const response = await api.delete<{ success: true; message: string }>(
      `/produk/${encodeURIComponent(paketId)}/${dataProdukId}`,
      correctionMode ? { params: { correction_mode: true } } : {}
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Ringkasan (Summary)
// =============================================================================

/**
 * Fetch the current state of all product lines + totals for a paket.
 * Safe to call even after Tahap 2 is finalized (read-only).
 *
 * @param paketId - The paket_retur UUID
 * @throws ApiError on failure (404 paket not found)
 */
export async function getRingkasan(paketId: string): Promise<RingkasanResponse> {
  try {
    const response = await api.get<RingkasanResponse>(
      `/produk/${encodeURIComponent(paketId)}/ringkasan`
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Selesai (Finalize Tahap 2)
// =============================================================================

/**
 * Finalize Tahap 2: lock the record, prevent further edits.
 *
 * @param paketId - The paket_retur UUID
 * @throws ApiError with status 409 if already finalized
 * @throws ApiError with message if no products added
 */
export async function selesaiProduk(paketId: string): Promise<SelesaiResponse> {
  try {
    const response = await api.post<SelesaiResponse>(
      `/produk/${encodeURIComponent(paketId)}/selesai`
    );
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');
    throw createApiError(msg, status);
  }
}

/**
 * Check if an API error is a 409 Conflict (already finalized).
 */
export function isConflictError(error: unknown): boolean {
  return isApiError(error) && error.status === 409;
}
