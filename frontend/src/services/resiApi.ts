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

// API base URL from environment
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api';

/**
 * Generic fetch wrapper that handles JSON responses and errors.
 */
async function apiFetch<T>(
  input: RequestInfo,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      'Accept': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await response.json();

  if (!response.ok) {
    // Handle Laravel validation errors (422) and server errors (500)
    const message = Array.isArray(data.errors)
      ? data.errors.join(', ')
      : data.message ?? 'Terjadi kesalahan server.';
    throw createApiError(message, response.status);
  }

  return data as T;
}

/**
 * Custom API error with status code.
 * Uses a plain object factory to avoid erasableSyntaxOnly restriction.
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
    const data = await apiFetch<ScanResponse>(
      `${API_BASE}/resi/scan`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return data;
  } catch (error) {
    if (isApiError(error)) {
      // Detect "not configured" errors
      const msg = error.message.toLowerCase();
      if (
        error.status === 500 &&
        (msg.includes('gemini') ||
          msg.includes('api_key') ||
          msg.includes('not configured') ||
          msg.includes('configured'))
      ) {
        // Re-throw with a clearer signal for the UI layer
        throw createApiError(
          'Ekstraksi otomatis belum tersedia. Masukkan data secara manual.',
          503 // Use 503 to signal "service unavailable"
        );
      }
      throw error;
    }
    throw createApiError('Gagal terhubung ke server.', 0);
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
  const data = await apiFetch<PaketDetailResponse>(
    `${API_BASE}/resi/${encodeURIComponent(paketId)}`
  );
  return data;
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
  const data = await apiFetch<CorrectionResponse>(
    `${API_BASE}/resi/${encodeURIComponent(paketId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(corrections),
    }
  );
  return data;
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

  const data = await apiFetch<CompleteResponse>(
    `${API_BASE}/resi/${encodeURIComponent(paketId)}/complete`,
    {
      method: 'POST',
      body: formData,
    }
  );
  return data;
}

// =============================================================================
// Enum / Lookup APIs
// =============================================================================

/**
 * Fetch enum options for dropdowns.
 * These are needed for the ResiReview correction form.
 */
export async function getEnumOptions(endpoint: string): Promise<EnumOption[]> {
  const data = await apiFetch<EnumOption[]>(`${API_BASE}/${endpoint}`);
  return data;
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
    const data = await apiFetch<WorkerStats>(`${API_BASE}/stats/worker`);
    return data;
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
    const data = await apiFetch<import('../types').RecentEntriesResponse>(
      `${API_BASE}/resi/recent`
    );
    return data;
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
    const data = await apiFetch<import('../types').DailyStatsResponse>(
      `${API_BASE}/resi/daily-stats?date=${encodeURIComponent(date)}`
    );
    return data;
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
export async function deletePaket(paketId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const data = await apiFetch<{ success: boolean; message?: string }>(
      `${API_BASE}/resi/${encodeURIComponent(paketId)}`,
      { method: 'DELETE' }
    );
    return data;
  } catch (error) {
    if (isApiError(error)) {
      return { success: false, message: error.message };
    }
    return { success: false, message: 'Gagal terhubung ke server.' };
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
    const response = await apiFetch<ManualEntryResponse>(
      `${API_BASE}/resi/manual`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return response;
  } catch (error) {
    if (isApiError(error)) {
      return {
        success: false,
        errors: [error.message],
      };
    }
    return {
      success: false,
      errors: ['Gagal terhubung ke server.'],
    };
  }
}
