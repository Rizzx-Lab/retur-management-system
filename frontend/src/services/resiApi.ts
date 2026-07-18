/**
 * Resi API Service
 *
 * Frontend API integration layer for Tahap 1 (Resi Scan).
 * Communicates with Laravel backend via:
 *   POST /api/resi/scan       - Upload resi image
 *   GET  /api/resi/{paketId}  - Get paket detail
 *   PATCH /api/resi/{paketId} - Correct extracted fields
 *   POST  /api/resi/{paketId}/complete - Mark Tahap 1 complete
 *
 * Also handles graceful degradation when GEMINI_API_KEY is not configured.
 *
 * FIX: sebelumnya menggunakan fetch() polos TANPA Authorization header,
 * menyebabkan semua request ke endpoint /api/resi/* mengembalikan 401 Unauthenticated
 * karena middleware auth:sanctum tidak menemukan token.
 *
 * Sekarang menggunakan instance axios 'api' dari @/services/index.ts yang sudah
 * punya request interceptor membaca token dari sessionStorage (konsisten dengan
 * AuthContext), sehingga semua request otomatis ter-authenticate.
 */

import type {
  ScanResponse,
  PaketDetailResponse,
  CorrectionPayload,
  CorrectionResponse,
  CompleteResponse,
  WorkerStats,
  EnumOption,
} from '../types';

import { api } from './index';

// =============================================================================
// ApiError utilities (defined once, re-exported for consumers)
// =============================================================================

/**
 * Custom API error with status code.
 */
export function createApiError(message: string, status: number): ApiError {
  const error = new Error(message) as ApiError;
  error.name = 'ApiError';
  error.status = status;
  return error;
}

export interface ApiError extends Error {
  status: number;
}

export function isApiError(error: unknown): error is ApiError {
  return (
    error !== null &&
    typeof error === 'object' &&
    'name' in error &&
    (error as any).name === 'ApiError' &&
    'status' in error
  );
}

// =============================================================================
// Resi Scan API
// =============================================================================

/**
 * Upload a resi image and get extraction results.
 *
 * @param imageFile - The resized image File (max 1600px, JPEG ~82%)
 * @returns ScanResponse with extracted fields and confidence scores
 * @throws ApiError on failure
 */
export async function scanResi(imageFile: File): Promise<ScanResponse> {
  const formData = new FormData();
  formData.append('image', imageFile);

  try {
    const response = await api.post<ScanResponse>('/resi/scan', formData, {
      // axios auto-sets Content-Type: multipart/form-data; boundary=... when body is FormData
      // (the request interceptor in index.ts removes any stale default Content-Type first)
      headers: { 'Accept': 'application/json' },
    });
    return response.data;
  } catch (err: any) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Terjadi kesalahan server.');

    // Detect "not configured" errors (Gemini API key missing)
    if (
      status === 500 &&
      (msg.toLowerCase().includes('gemini') ||
        msg.toLowerCase().includes('api_key') ||
        msg.toLowerCase().includes('not configured') ||
        msg.toLowerCase().includes('configured'))
    ) {
      throw createApiError(
        'Ekstraksi otomatis belum tersedia. Masukkan data secara manual.',
        503
      );
    }
    throw createApiError(msg, status);
  }
}

// =============================================================================
// Paket Detail API
// =============================================================================

/**
 * Fetch paket detail by ID.
 * Used by ResiReview screen to load extracted data.
 */
export async function getPaketDetail(paketId: string): Promise<PaketDetailResponse> {
  const response = await api.get<PaketDetailResponse>(
    `/resi/${encodeURIComponent(paketId)}`
  );
  return response.data;
}

// =============================================================================
// Correction API
// =============================================================================

/**
 * Submit field corrections for a paket.
 * All fields are optional - only changed fields need to be sent.
 */
export async function correctResi(
  paketId: string,
  corrections: CorrectionPayload
): Promise<CorrectionResponse> {
  const response = await api.patch<CorrectionResponse>(
    `/resi/${encodeURIComponent(paketId)}`,
    corrections,
    { headers: { 'Content-Type': 'application/json' } }
  );
  return response.data;
}

// =============================================================================
// Complete Tahap 1 API
// =============================================================================

/**
 * Mark Tahap 1 complete and optionally attach package contents photo.
 */
export async function completeTahap1(
  paketId: string,
  fotoIsiPaketFile?: File
): Promise<CompleteResponse> {
  const formData = new FormData();

  if (fotoIsiPaketFile) {
    formData.append('foto_isi_paket', fotoIsiPaketFile);
  }

  const response = await api.post<CompleteResponse>(
    `/resi/${encodeURIComponent(paketId)}/complete`,
    formData,
    { headers: { 'Accept': 'application/json' } }
  );
  return response.data;
}

// =============================================================================
// Enum / Lookup APIs
// =============================================================================

/**
 * Fetch enum options for dropdowns.
 * These are needed for the ResiReview correction form.
 */
export async function getEnumOptions(endpoint: string): Promise<EnumOption[]> {
  const response = await api.get<EnumOption[]>(`/${endpoint}`);
  return response.data;
}

export async function getJenisShippingOptions(): Promise<EnumOption[]> {
  return getEnumOptions('enums/jenis-shipping');
}

export async function getEkspedisiOptions(): Promise<EnumOption[]> {
  return getEnumOptions('enums/ekspedisi');
}

export async function getPlatformOptions(): Promise<EnumOption[]> {
  return getEnumOptions('enums/platform');
}

export async function getBrandOptions(): Promise<EnumOption[]> {
  return getEnumOptions('enums/brand');
}

// =============================================================================
// Stats API
// =============================================================================

/**
 * Fetch worker statistics for the progress indicator.
 */
export async function getWorkerStats(): Promise<WorkerStats> {
  try {
    const response = await api.get<WorkerStats>('/stats/worker');
    return response.data;
  } catch {
    // Gracefully return zeros if endpoint doesn't exist yet
    return { hari_ini: 0, minggu_ini: 0, bulan_ini: 0 };
  }
}

// =============================================================================
// Recent Entries & Daily Stats APIs (Worker Tabs)
// =============================================================================

export type { RecentEntriesResponse, DailyStatsResponse, HourlyBucket, RecentEntry } from '../types';

/**
 * Fetch all paket entries from the last 24 hours for the current worker.
 * Used by the "Recent data" tab (Section 4 in prompt).
 *
 * GET /api/resi/recent
 */
export async function getRecentEntries(): Promise<import('../types').RecentEntriesResponse> {
  try {
    const response = await api.get<import('../types').RecentEntriesResponse>('/resi/recent');
    return response.data;
  } catch {
    // Gracefully return empty list if not implemented yet
    return { success: true, entries: [], total: 0 };
  }
}

/**
 * Fetch hourly breakdown of paket entries for a specific date.
 * Used by the "Date" tab timeline (Section 3 in prompt).
 *
 * GET /api/resi/daily-stats?date=YYYY-MM-DD
 */
export async function getDailyStats(date: string): Promise<import('../types').DailyStatsResponse> {
  try {
    const response = await api.get<import('../types').DailyStatsResponse>(
      `/resi/daily-stats?date=${encodeURIComponent(date)}`
    );
    return response.data;
  } catch {
    // Gracefully return empty stats if not implemented yet
    return { success: true, date, total: 0, buckets: [] };
  }
}

/**
 * Delete a paket entry.
 * Only allowed for entries still in recent window.
 *
 * DELETE /api/resi/{paketId}
 */
export async function deletePaket(
  paketId: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const response = await api.delete<{ success: boolean; message?: string }>(
      `/resi/${encodeURIComponent(paketId)}`
    );
    return response.data;
  } catch (err: any) {
    const data = err.response?.data;
    const msg = data?.message ?? err.message ?? 'Gagal terhubung ke server.';
    return { success: false, message: msg };
  }
}

// =============================================================================
// Manual Entry API
// =============================================================================

export interface ManualEntryResponse {
  success: boolean;
  paket_retur_id?: string;
  message?: string;
  errors?: string[];
}

/**
 * Create a paket manually (fallback when Gemini extraction is unavailable).
 * Submits all Tahap 1 fields directly without OCR.
 */
export async function createManualEntry(data: {
  jenis_shipping: string;
  kode_transit: string;
  nomor_resi: string;
  nama_pelanggan?: string;
  alamat_kota?: string;
  brand: string;
  platform: string;
  ekspedisi: string;
  nama_pengirim?: string;
  kota_pengirim?: string;
  nama_penerima?: string;
  kota_penerima?: string;
  kota_pelanggan?: string;
}): Promise<ManualEntryResponse> {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });

  try {
    const response = await api.post<ManualEntryResponse>('/resi/manual', formData, {
      headers: { 'Accept': 'application/json' },
    });
    return response.data;
  } catch (err: any) {
    const data = err.response?.data;
    const msg = data?.errors
      ? (Array.isArray(data.errors) ? data.errors.join(', ') : data.errors)
      : (data?.message ?? err.message ?? 'Gagal terhubung ke server.');
    return { success: false, errors: [msg] };
  }
}
