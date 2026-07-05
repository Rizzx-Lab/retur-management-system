/**
 * Produk API Service
 *
 * Frontend API integration layer for Tahap 2 (Produk/Barcode Scan).
 * Communicates with Laravel backend via:
 *   POST /api/produk/lookup-barcode     - Look up barcode → product details or not found
 *   GET  /api/produk/{paketId}/ringkasan - Summary of all lines + total kerugian
 *   POST /api/produk/{paketId}/tambah   - Add a product line
 *   PATCH /api/produk/{paketId}/{dataProdukId} - Edit a line
 *   DELETE /api/produk/{paketId}/{dataProdukId} - Remove a line
 *   POST /api/produk/{paketId}/selesai  - Finalize Tahap 2
 *
 * Per Prompt 5 backend contract.
 */

import type {
  LookupBarcodeResponse,
  TambahProdukResponse,
  RingkasanResponse,
  SelesaiResponse,
} from '../types';

// ApiError and createApiError, isApiError re-exported from resiApi via services/index.ts barrel
import { createApiError, isApiError } from './resiApi';

// Re-export ApiError type so consumers can import from this module
export type { ApiError } from './resiApi';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api';

// =============================================================================
// Generic fetch
// =============================================================================

async function apiFetch<T>(
  input: RequestInfo,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await response.json();

  if (!response.ok) {
    // 409 Conflict = already finalized
    // 422 = validation errors
    const message = Array.isArray(data.errors)
      ? data.errors.join(', ')
      : data.message ?? 'Terjadi kesalahan server.';
    throw createApiError(message, response.status);
  }

  return data as T;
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
  const data = await apiFetch<LookupBarcodeResponse>(
    `${API_BASE}/produk/lookup-barcode`,
    {
      method: 'POST',
      body: JSON.stringify({ barcode: barcode.trim() }),
    }
  );
  return data;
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
  const data = await apiFetch<TambahProdukResponse>(
    `${API_BASE}/produk/${encodeURIComponent(paketId)}/tambah`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return data;
}

// =============================================================================
// Edit Product Line
// =============================================================================

export interface EditPayload {
  qty?: number;
  harga_satuan_snapshot?: number;
  nama_produk_snapshot?: string;
  brand_manual?: string;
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
  const data = await apiFetch<
    { success: true; message: string; line: import('../types').ProdukLine } | { success: false; message: string }
  >(
    `${API_BASE}/produk/${encodeURIComponent(paketId)}/${dataProdukId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return data;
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
  dataProdukId: number
): Promise<{ success: true; message: string } | { success: false; message: string }> {
  const data = await apiFetch<
    { success: true; message: string } | { success: false; message: string }
  >(
    `${API_BASE}/produk/${encodeURIComponent(paketId)}/${dataProdukId}`,
    { method: 'DELETE' }
  );
  return data;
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
  const data = await apiFetch<RingkasanResponse>(
    `${API_BASE}/produk/${encodeURIComponent(paketId)}/ringkasan`
  );
  return data;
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
  const data = await apiFetch<SelesaiResponse>(
    `${API_BASE}/produk/${encodeURIComponent(paketId)}/selesai`,
    { method: 'POST' }
  );
  return data;
}

/**
 * Check if an API error is a 409 Conflict (already finalized).
 */
export function isConflictError(error: unknown): boolean {
  return isApiError(error) && error.status === 409;
}
