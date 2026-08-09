/**
 * TypeScript Type Definitions
 *
 * Types for the application:
 * - API response types (matching backend ResiController.php)
 * - Domain models
 * - Form data types
 */

// =============================================================================
// Confidence & Field Types
// =============================================================================

export type ConfidenceStatus = 'ok' | 'low_confidence' | 'missing';

export interface FieldResult {
  value: string | null;
  confidence: number;
  status: ConfidenceStatus;
}

export interface ConfidenceScores {
  jenis_shipping: number;
  kode_transit: number;
  nomor_resi: number;
  nama_pengirim: number;
  kota_pengirim: number;
  nama_penerima: number;
  kota_penerima: number;
  brand: number;
  platform: number;
  ekspedisi: number;
  kota_pelanggan: number; // Resolved customer city confidence
}

export interface ExtractionResult {
  jenis_shipping: FieldResult;
  kode_transit: FieldResult;
  nomor_resi: FieldResult;
  nama_pengirim: FieldResult;
  kota_pengirim: FieldResult;
  nama_penerima: FieldResult;
  kota_penerima: FieldResult;
  brand: FieldResult;
  platform: FieldResult;
  ekspedisi: FieldResult;
  // NOTE: kota_pelanggan is NOT in extraction — it is resolved server-side
  // from nama_pengirim/nama_penerima and appears only in confidence_scores
}

// =============================================================================
// Enum Types (for dropdowns)
// =============================================================================

export interface EnumOption {
  id: number;
  nama: string;
  slug?: string;
}

// =============================================================================
// Scan Response Types
// =============================================================================

export interface ScanSuccessResponse {
  success: true;
  paket_retur_id: string;
  data_resi_id: number;
  detected_ekspedisi: string | null;
  kode_toko: string | null;
  has_low_confidence: boolean;
  confidence_scores: ConfidenceScores;
  extraction: ExtractionResult;
  needs_review: boolean;
  fields_needing_review: string[];
}

export interface ScanErrorResponse {
  success: false;
  errors: string[];
}

export type ScanResponse = ScanSuccessResponse | ScanErrorResponse;

// =============================================================================
// Paket Detail Types
// =============================================================================

export interface PaketDetailData {
  jenis_shipping: { value: string | null; raw_value: number | null };
  kode_transit: string | null;
  nomor_resi: string | null;
  // Sender side (raw OCR — audit/reference)
  nama_pengirim: string | null;
  kota_pengirim: string | null;
  // Recipient side (raw OCR — audit/reference)
  nama_penerima: string | null;
  kota_penerima: string | null;
  // Resolved customer city and name — downstream read targets
  kota_pelanggan: string | null;
  nama_pelanggan_resolved: string | null;
  // Deprecated legacy fields (kept for backward compat)
  nama_pelanggan: string | null;
  alamat_kota: string | null;
  brand: { value: string | null; raw_value: number | null };
  platform: { value: string | null; raw_value: number | null };
  ekspedisi: { value: string | null; raw_value: number | null };
  ocr_text_raw: string | null;
  foto_isi_paket_path: string | null;
}

export interface PaketDetailResponse {
  success: true;
  paket_retur_id: string;
  status: string;
  tanggal: string;
  worker_tahap1: string | null;
  kode_toko: string | null;
  has_low_confidence: boolean;
  confidence_scores: ConfidenceScores;
  fields_needing_review: string[];
  data: PaketDetailData | null;
}

export interface PaketNotFoundResponse {
  success: false;
  message: string;
}

// =============================================================================
// Correction Types
// =============================================================================

export interface CorrectionPayload {
  jenis_shipping?: string;
  kode_transit?: string;
  nomor_resi?: string;
  // New split sender/recipient fields
  nama_pengirim?: string;
  kota_pengirim?: string;
  nama_penerima?: string;
  kota_penerima?: string;
  // Resolved customer city (worker override when ambiguous)
  kota_pelanggan?: string;
  // Resolved customer name — explicit worker override (takes priority over auto-resolution)
  nama_pelanggan_resolved?: string;
  // Deprecated legacy fields (accepted for backward compat)
  nama_pelanggan?: string;
  alamat_kota?: string;
  brand?: string;
  platform?: string;
  ekspedisi?: string;
}

export interface CorrectionSuccessResponse {
  success: true;
  message: string;
  paket_retur_id: string;
  kode_toko: string | null;
  has_low_confidence: boolean;
  confidence_scores: ConfidenceScores;
  fields_needing_review: string[];
}

export interface CorrectionErrorResponse {
  success: false;
  errors: string[];
}

export type CorrectionResponse = CorrectionSuccessResponse | CorrectionErrorResponse;

// =============================================================================
// Complete Types
// =============================================================================

export interface CompleteSuccessResponse {
  success: true;
  message: string;
  paket_retur_id: string;
  status: string;
  ready_for_tahap2: boolean;
}

export interface CompleteErrorResponse {
  success: false;
  errors: string[];
}

export type CompleteResponse = CompleteSuccessResponse | CompleteErrorResponse;

// =============================================================================
// Stats Types
// =============================================================================

export interface WorkerStats {
  hari_ini: number;
  minggu_ini: number;
  bulan_ini: number;
}

// =============================================================================
// Manual Entry Types
// =============================================================================

export interface ManualEntryPayload {
  jenis_shipping: string;
  kode_transit?: string;
  nomor_resi: string;
  // Sender side
  nama_pengirim: string;
  kota_pengirim: string;
  // Recipient side
  nama_penerima: string;
  kota_penerima: string;
  // Resolved customer city (optional — resolveKotaPelanggan() auto-fills from sender/recipient)
  kota_pelanggan?: string;
  // Deprecated legacy fields
  nama_pelanggan?: string;
  alamat_kota?: string;
  brand?: string;
  platform?: string;
  ekspedisi?: string;
}

// =============================================================================
// Camera Types
// =============================================================================

export type CameraStatus = 'idle' | 'requesting' | 'active' | 'error' | 'unsupported';

export interface CameraError {
  type: 'permission' | 'not-found' | 'unknown';
  message: string;
}

// =============================================================================
// Tahap 2 — Produk/Barcode Types
// Per Prompt 5 backend contract
// =============================================================================

// Barcode lookup

export interface BarcodeFoundResponse {
  success: true;
  found: true;
  master_produk_id: number;
  barcode: string;
  nama_produk: string;
  brand: { id: number; nama: string };
  harga_satuan: number;
  satuan: string;
}

export interface BarcodeNotFoundResponse {
  success: true;
  found: false;
  barcode: string;
  message: string;
}

export type LookupBarcodeResponse = BarcodeFoundResponse | BarcodeNotFoundResponse;

// Product line (returned by tambah & ringkasan)

export interface ProdukLine {
  id: number;
  master_produk_id: number | null;
  is_manual_input: boolean;
  nama_produk_snapshot: string;
  barcode_snapshot: string | null;
  brand_snapshot: string | null;
  qty: number;
  harga_satuan_snapshot: number;
  kerugian_per_baris: number;
}

// Tambah product

export interface TambahProdukSuccess {
  success: true;
  data_produk_id: number;
  paket_retur_id: string;
  line: ProdukLine;
}

export interface TambahProdukError {
  success: false;
  message: string;
}

export type TambahProdukResponse = TambahProdukSuccess | TambahProdukError;

// Ringkasan (summary)

export interface RingkasanResponse {
  success: true;
  paket_retur_id: string;
  status: string;
  tahap1_selesai: boolean;
  tahap2_selesai: boolean;
  locked: boolean;
  total_lines: number;
  total_kerugian_produk: number;
  total_kerugian: number;
  lines: ProdukLine[];
}

// Selesai (finalize)

export interface SelesaiSuccess {
  success: true;
  message: string;
  paket_retur_id: string;
  status: string;
  total_kerugian: number;
}

export interface SelesaiError {
  success: false;
  message: string;
}

export type SelesaiResponse = SelesaiSuccess | SelesaiError;

// =============================================================================
// Dashboard Atasan Types
// Per Prompt 7 context.md Section 4
// =============================================================================

// Kerugian trend

export interface TrendDataPoint {
  period_label: string;
  paket_count: number;
  total_kerugian: number;
}

export interface KerugianTrendResponse {
  success: true;
  period: 'daily' | 'weekly' | 'monthly';
  from: string;
  to: string;
  data: TrendDataPoint[];
}

// Platform distribution

export interface PlatformDistributionItem {
  platform_id: number;
  platform_nama: string;
  platform_slug: string | null;
  platform_logo_url: string | null;
  paket_count: number;
  total_kerugian: number;
  trend_percentage: number;
  trend_direction: 'up' | 'down' | 'stable';
}

export interface PlatformDistributionResponse {
  success: true;
  data: PlatformDistributionItem[];
  total_paket: number;
  total_kerugian: number;
}

// Top customers

export interface TopCustomerItem {
  customer_name: string;
  return_count: number;
  total_kerugian: number;
}

export interface TopCustomersResponse {
  success: true;
  data: TopCustomerItem[];
  total_distinct_customers: number;
}

// Dashboard summary — period-scoped (replaces all-time + bulan-ini split)

export interface DashboardSummary {
  total_paket: number;
  total_kerugian: number;
  avg_kerugian_per_paket: number;
  scope_start: string | null;   // YYYY-MM-DD
  scope_end: string | null;     // YYYY-MM-DD
  scope_label: string;          // e.g. "Bulan ini — Juli 2026"
}

export interface DashboardSummaryResponse extends DashboardSummary {
  success: true;
}

// Master data types

export interface EnumBrand {
  id: number;
  nama: string;
  slug?: string;
  kategori?: string;
  is_active: boolean;
  created_at?: string;
  produk_count?: number;
}

export interface EnumPlatform {
  id: number;
  nama: string;
  slug?: string;
  logo_url?: string;
}

export interface EnumEkspedisi {
  id: number;
  nama: string;
  slug?: string;
  logo_url?: string;
  tipe_format?: string;
  catatan_ocr?: string;
}

export interface EnumJenisShipping {
  id: number;
  nama: string;
  kode?: string;
  deskripsi?: string;
  is_active?: boolean;
}

export interface MasterProduk {
  id: number;
  barcode: string;
  nama_produk: string;
  brand_id: number;
  brand?: EnumBrand;
  harga_satuan: number;
  satuan: string;
  is_active: boolean;
}

export interface MasterHargaOngkir {
  id: number;
  kota: string;
  zona?: string;
  harga_ongkir: number;
  is_active: boolean;
}

export interface TabelKode {
  id: number;
  brand_id: number;
  platform_id: number;
  ekspedisi_id: number;
  kode_toko: string;
  brand?: EnumBrand;
  platform?: EnumPlatform;
  ekspedisi?: EnumEkspedisi;
  is_active: boolean;
}

// User types

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'worker' | 'atasan' | 'admin';
  phone?: string;
  is_active: boolean;
  created_at?: string;
}

export type UserRole = User['role'];

// =============================================================================
// Worker Tabs (Date & Recent Data) Types
// Per Prompt Worker PWA UI
// =============================================================================

/** A paket retur entry shown in Recent Data or Date Timeline */
export interface RecentEntry {
  paket_retur_id: string;
  tanggal: string; // ISO datetime
  jenis_shipping: { value: string | null };
  nomor_resi: string | null;
  kode_toko: string | null;
  ekspedisi: { value: string | null };
  platform: { value: string | null };
  brand: { value: string | null };
  status: string;
  tahap1_selesai: boolean;
  tahap2_selesai: boolean;
  worker_tahap1: string | null;
}

/** API response for GET /api/resi/recent — entries within last 24h */
export interface RecentEntriesResponse {
  success: boolean;
  entries: RecentEntry[];
  total: number;
}

/** Hourly bucket used in the Date timeline */
export interface HourlyBucket {
  hour: number; // 0–23
  count: number;
  entries: RecentEntry[];
}

/** API response for GET /api/resi/daily-stats — hourly breakdown for a date */
export interface DailyStatsResponse {
  success: boolean;
  date: string; // YYYY-MM-DD
  total: number;
  buckets: HourlyBucket[];
}

// =============================================================================
// Google Sheets Sync Types
// Per Prompt 8 — Sheets Sync Integration
// =============================================================================

export interface SyncReport {
  success: boolean;
  not_configured?: boolean;
  message?: string;
  detail?: string;
  total_eligible?: number;
  synced_count?: number;
  failed_count?: number;
  skipped_count?: number;
  results?: Record<string, { success?: boolean; skipped?: boolean; row_number?: number; sheet_title?: string; error?: string }>;
}

export interface SyncStatus {
  success: boolean;
  sheets_configured: boolean;
  eligible_now: number;
  never_synced: number;
  needs_resync: number;
  last_synced_at: string | null;
}

// Re-export PaketRetur types for convenience
export type { PaketListRow, PaketListResponse } from '../services/paketApi';
export type { PaketDetailDataResi, PaketDetailDataProduk, PaketDetail } from '../services/paketApi';

// =============================================================================
// Brand Performance Types
// Per PLAN-2026-07-23-BRAND-PERFORMANCE.md
// =============================================================================

export interface BrandPerformanceSummary {
  total_paket: number;
  total_kerugian: number;
  avg_kerugian_per_paket: number;
  paket_bulan_ini: number;
  paket_bulan_lalu: number;
  trend_paket_percent: number;
}

export interface TopBrandChartItem {
  id: number;
  nama: string;
  paket_count: number;
}

export interface EkspedisiBreakdownItem {
  id: number;
  nama: string;
  paket_count: number;
  percentage: number;
}

export interface BrandPerformanceItem {
  id: number;
  nama: string;
  kategori: string;
  total_paket: number;
  total_kerugian: number;
  avg_kerugian: number;
  top_platform: string | null;
  top_ekspedisi: string | null;
  trend_paket_percent: number;
  trend_kerugian_percent: number;
}

export interface BrandPerformanceResponse {
  success: boolean;
  summary: BrandPerformanceSummary;
  top_brand_chart: TopBrandChartItem[];
  ekspedisi_breakdown: EkspedisiBreakdownItem[];
  brands: BrandPerformanceItem[];
}

// =============================================================================
// Pelanggan (Customer) Types
// Per customer-name-resolution.md - shows real customer names, not store names
// =============================================================================

export interface PelangganListItem {
  name: string;
  original_name?: string; // For legacy entries, the original name before suffix
  paket_count: number;
  total_kerugian: number;
  avg_kerugian: number;
  trend_percentage: number;
  trend_direction: 'up' | 'down' | 'stable';
  is_legacy: boolean;
}

export interface PelangganListResponse {
  success: true;
  data: PelangganListItem[];
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  has_legacy_data: boolean;
}

export interface PelangganStats {
  paket_count: number;
  total_kerugian: number;
  all_time_paket: number;
  all_time_kerugian: number;
  avg_kerugian: number;
  trend_percentage: number;
  trend_direction: 'up' | 'down' | 'stable';
}

export interface PelangganPaketItem {
  id: number;
  scan_date: string;
  no_resi: string | null;
  brand: string | null;
  platform: string | null;
  ekspedisi: string | null;
  status: string;
  kerugian: number;
}

export interface PelangganDetailResponse {
  success: true;
  customer: {
    name: string;
    original_name: string;
    is_legacy: boolean;
  };
  stats: PelangganStats;
  pakets: PelangganPaketItem[];
  paket_pagination: {
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
  };
}

// =============================================================================
// Kota (City) Distribution Types
// =============================================================================

export interface KotaDistributionItem {
  kota_key: string | null;
  kota_display: string;
  paket_count: number;
  total_kerugian: number;
  trend_percentage: number;
  trend_direction: 'up' | 'down' | 'stable';
  is_unknown: boolean;
}

export interface KotaDistributionResponse {
  success: true;
  data: KotaDistributionItem[];
  total_cities: number;
  total_paket: number;
  unknown_kota_count: number;
  has_unknown: boolean;
}

// Unresolved Ongkir (Unmatched City Shipping Cost) Types
// Packages where kota_pelanggan is known but no match in master_harga_ongkir_kota

export interface UnresolvedOngkirItem {
  kota_display: string;
  paket_count: number;
  total_kerugian: number;
}

export interface UnresolvedOngkirResponse {
  success: true;
  data: UnresolvedOngkirItem[];
  total_unresolved: number;
}
