# Progress Log — retur-management-system

> Last updated: 2026-07-11

---

## 2026-07-11 — PaketController admin page + Enum list search + brand deduplication
**Status:** Committed (pending)

### PaketController — Admin Data Paket page (new)
- New `PaketController` with two admin-only (auth:sanctum + role:atasan) endpoints:
  - `GET /api/paket/list` — paginated, searchable, filterable list of PaketRetur records
  - `GET /api/paket/{id}` — full detail including DataProduk (Tahap 2 items) that ResiController omits
- Supports search on nomor_resi, kode_transit, kota_pelanggan, nama_penerima; filters for status, brand, platform, ekspedisi, and date range
- Migration: adds `ongkir_kerugian` column (nullable decimal 12,2) to `paket_retur` (replaces migration deleted earlier due to filename typo)
- Full test suite (23 tests) covering auth, pagination, search, filters, ordering, detail shape, edge cases, read-only confirmation
- `OngkirKerugianTest` (6 E2E tests) covering persist()/correct()/recomputeTotals() with real seeder data
- Frontend: `PaketReturView` admin page with search bar, filter bar, paginated table, detail modal with confidence score bars and OCR raw text view

### Enum list endpoints — search support
- `brandList`, `platformList`, `ekspedisiList`, `jenisShippingList` now accept `search` query param
- Frontend EnumMasterView passes search and `include_inactive: true` to enum list APIs

### Database seeders — brand deduplication
- `EnumBrandSeeder`: merged duplicate brands (ADMIN HAIBUNA + HAIBUNA SKINCARE → haibuna official; ALMOMSTOREJOGJA → almom official; yumms typo → yummys mom n babe); reduced from 21 to 17 rows; switched brand lookup to `slug` for idempotency
- `TabelKodeSeeder`: applied same brand merges; removed H3 and A2 (duplicates after brand merge); switched brand lookup to `slug`; reorganized code comments by brand; reduced from 63 to 61 rows

### Bug fixes
- `ProdukController::ringkasan` — was returning 404 for all errors; now returns 404 only when paket not found, 422 for other service failures
- `Tahap2EdgeCaseTest::setUp` — replaced hard `create()` with `firstOrCreate` to avoid duplicate-key errors on repeated runs
- `AuthContext` — added `.trim()` to email on login
- `Login` error extraction — improved to check field-level errors first, then top-level message, then fallback

### New files this session
| File | Description |
|---|---|
| `backend/app/Http/Controllers/Api/PaketController.php` | Admin PaketRetur listing + detail controller |
| `backend/database/migrations/2026_07_10_000002_add_ongkir_kerugian_to_paket_retur_table.php` | Adds `ongkir_kerugian` to `paket_retur` (replaces deleted typo file) |
| `backend/docs/schema-db.md` | Full database schema documentation |
| `backend/tests/Feature/Api/PaketControllerTest.php` | 23 tests for PaketController |
| `backend/tests/Feature/Api/OngkirKerugianTest.php` | 6 E2E tests for kota→ongkir wiring |
| `frontend/src/components/dashboard/PaketReturView.tsx` | Admin Data Paket page |
| `frontend/src/services/paketApi.ts` | Paket API client + TypeScript interfaces |

### Deleted files this session
| File | Reason |
|---|---|
| `backend/database/migrations/2026_07_10_000002_add_ongkir_kerusakan_to_paket_retur_table.php` | Filename had typo (`kerusakan`); replaced by correctly-named migration |
| `backend/tests/Feature/Api/DebugSeederTest.php` | Debug test file; no longer needed |

---

## 2026-07-10 (evening) — Ongkir Kerugian (shipping cost loss) integration
**Status:** Completed, verified via Tinker; not yet merged

- Connected the previously-orphaned `master_harga_ongkir_kota` table to the loss calculation flow.
- Added `resolveOngkir(?string $kotaPelanggan)` to `ResiScanService` — fuzzy-matches kota_pelanggan against `master_harga_ongkir_kota` (exact match → case-insensitive → contains, with "Kota"/"Kab." prefix stripping). Returns `['kota' => ..., 'harga_ongkir' => ...]` or null.
- Added `ongkir_kerugian` column to `paket_retur` via migration `2026_07_10_000002_add_ongkir_kerugian_to_paket_retur_table.php` (nullable decimal 12,2).
- `PaketRetur::recomputeTotals()` updated: `total_kerugian = total_kerugian_produk + ($this->ongkir_kerugian ?? 0)`.
- **Bug found and fixed:** `manualEntry()` was calling `$paket->save()` before `$paket` existed (undefined variable — would have crashed on every manual entry with a matched brand/platform/ekspedisi combination). Refactored to resolve all fields (kode toko, kota pelanggan, ongkir) before the single `PaketRetur::create()` call.
- **Bug found and fixed:** `persist()` computed ongkir but never wrote it back to the paket record. Fixed by adding `$paket->ongkir_kerugian` assignment + `recomputeTotals()` call right after computation.
- Verified end-to-end via `php artisan tinker`: `manualEntry()` with `kota_penerima=Surabaya` correctly resolved `ongkir_kerugian=10000.00` and `total_kerugian=10000.00`, persisted correctly to DB.
- Sheets sync (column J) updated: `kota_pelanggan` used if set, fallback to legacy `alamat_kota` for pre-migration records.
- **Not yet tested:** `persist()` (OCR scan path) and `correct()` (worker correction path) with real ongkir resolution — only `manualEntry()` has been verified end-to-end.
- **Not yet done:** frontend display of `ongkir_kerugian` as a separate line item in `ResiReview.tsx` / `ProdukRingkasan.tsx`.

### Uncommitted files changed this session
| File | +lines | -lines |
|---|---|---|
| `backend/app/Services/ResiScanService.php` | +409 | -... |
| `backend/app/Services/SheetsSyncOrchestrator.php` | +8 | -... |
| `backend/app/Models/PaketRetur.php` | +13 | -... |
| `backend/app/Http/Controllers/Api/Resi/ResiController.php` | +19 | -... |
| `backend/app/Http/Requests/Api/ManualEntryRequest.php` | +29 | -... |
| `backend/app/Http/Requests/Api/CorrectResiRequest.php` | +9 | -... |
| `backend/app/Models/DataResi.php` | +9 | -... |
| `frontend/src/views/worker/ResiReview.tsx` | +219 | -... |
| `frontend/src/views/worker/ManualEntry.tsx` | +114 | -... |
| `frontend/src/types/index.ts` | +53 | -... |
| `frontend/src/index.css` | +93 | -... |
| `backend/database/migrations/2026_07_10_000001_...` | **new** | — |
| `backend/database/migrations/2026_07_10_000002_...` | **new** | — |

---

## 2026-07-10 (midday) — kota_pelanggan resolution (sender/recipient city disambiguation)
**Status:** Completed; part of the same uncommitted session as ongkir work

- **Problem:** `alamat_kota` field was defined as "sender city only", but the app has only one flow (retur) covering both genuine returns (sender=customer) and cancelled-order labels (sender=our brand) — no way to know which in advance, and no separate status is tracked for this distinction by design.
- OCR extraction updated to capture 4 fields instead of 1: `nama_pengirim`, `kota_pengirim`, `nama_penerima`, `kota_penerima` (each with confidence score).
- Added `resolveKotaPelanggan()` to `ResiScanService`: fuzzy-matches sender/recipient names against `enum_brand` (reusing existing brand data, no new store-name list needed) to determine which side is the customer.
- Added `fuzzyMatchBrand()` helper (mirrors `resolveBrand()` matching style: exact → case-insensitive → slug/partial).
- New DB columns on `data_resi` via migration `2026_07_10_000001_add_sender_recipient_and_kota_pelanggan_to_data_resi.php`:
  - `nama_pengirim`, `kota_pengirim` (raw sender from label, stored for audit)
  - `nama_penerima`, `kota_penerima` (raw recipient from label, stored for audit)
  - `kota_pelanggan` (resolved customer city — downstream canonical field)
- Legacy `nama_pelanggan`/`alamat_kota` kept for backward compat with existing records.
- Frontend (`ResiReview.tsx`, `ManualEntry.tsx`) updated: `kota_pelanggan` as main editable field (orange border if unresolved), raw sender/recipient shown in collapsible "Detail Label" section.
- **Known unresolved side effect:** `resolveKotaPelanggan()` also auto-writes `brand_id` when it finds a match — this creates a second write-path to `brand_id` alongside the original OCR-based `resolveBrand()`. Risk: sender/recipient name may be a generic store account shared across multiple product brands, so the auto-matched brand could be wrong, cascading into wrong `kode_toko`. Flagged as a future task.

---

## 2026-07-10 (morning) — Auth, pagination, seeder improvements, mobile UI polish
**Status:** Committed (`79c0fd5`, 09:02)

- Added `auth:sanctum` middleware to API routes (SPA auth via Laravel Sanctum).
- Improved master data seeders (enum_brand, enum_ekspedisi, enum_platform, tabel_kode, master_harga_ongkir_kota).
- Added pagination to list/filter endpoints.
- Worker mobile UI improvements (Responsive layout, better styling via `frontend/src/index.css`).

---

## 2026-07-09 — Session checkpoint
**Status:** Committed (`36d7f04`, 13:07)

- Mid-session checkpoint commit (no meaningful description of changes).

---

## 2026-07-05 — Initial project scaffold
**Status:** Committed (`f1b5df9`, 15:10)

- Full project scaffold through Prompt 8.
- Core tables: users, paket_retur, data_resi, data_produk, enum_brand, enum_ekspedisi, enum_platform, master_produk, master_harga_ongkir_kota, tabel_kode, cache, jobs.
- Initial Services: ResiScanService (stub), GeminiVisionService, SheetsSyncOrchestrator.
- Tahap 1 (Resi scan) and Tahap 2 (product review) worker flows.
- Sheets export via Google Sheets API.

---

## Schema evolution (migration timeline)

| Migration file | Date | Summary |
|---|---|---|
| `0001_01_01_000000_create_users_table.php` | 2026-07-05 | Core users table |
| `0001_01_01_000001_create_cache_table.php` | 2026-07-05 | Laravel cache |
| `0001_01_01_000002_create_jobs_table.php` | 2026-07-05 | Laravel jobs |
| `2026_07_02_000001_create_enum_jenis_shipping_table.php` | 2026-07-05 | Shipping type enum |
| `2026_07_02_000002_create_enum_ekspedisi_table.php` | 2026-07-05 | Courier enum (with `tipe_format` field — see tech debt) |
| `2026_07_02_000003_create_enum_platform_table.php` | 2026-07-05 | Platform enum |
| `2026_07_02_000004_create_enum_brand_table.php` | 2026-07-07 | Brand enum |
| `2026_07_02_000005_create_master_produk_table.php` | 2026-07-05 | Product master |
| `2026_07_02_000006_create_master_harga_ongkir_kota_table.php` | 2026-07-05 | Shipping price by city (now connected to ongkir_kerugian) |
| `2026_07_02_000007_create_tabel_kode_table.php` | 2026-07-07 | Store kode lookup table |
| `2026_07_02_000008_add_role_to_users_table.php` | 2026-07-05 | User roles (admin/worker) |
| `2026_07_02_000009_create_paket_retur_table.php` | 2026-07-05 | Main paket/return table |
| `2026_07_02_000010_create_data_resi_table.php` | 2026-07-05 | Resi data (Tahap 1) |
| `2026_07_02_000011_create_data_produk_table.php` | 2026-07-05 | Product data (Tahap 2) |
| `2026_07_08_000001_create_personal_access_tokens_table.php` | 2026-07-08 | Sanctum token table |
| `2026_07_10_000001_add_sender_recipient_and_kota_pelanggan_to_data_resi.php` | 2026-07-10 | kota_pelanggan migration |
| `2026_07_10_000002_add_ongkir_kerugian_to_paket_retur_table.php` | 2026-07-10 | ongkir_kerugian migration |

---

## Known open items / technical debt

- [ ] `enum_brand` has duplicate/messy entries (typos, inconsistent casing) — deferred cleanup.
- [ ] `enum_ekspedisi.tipe_format` field exists in DB but is not read by the actual OCR-strategy routing code — `getStrategyForCourier()` uses a hardcoded courier name list instead.
- [ ] Test suite (`DashboardApiTest`, `ProdukApiTest`, `WorkerRecentApiTest`) has pre-existing 401 failures — written before `auth:sanctum` middleware was added, never updated to authenticate first.
- [ ] `brand_id` auto-write side effect from `resolveKotaPelanggan()` — city resolution and brand resolution should be separated into independent steps.
- [ ] `persist()` and `correct()` paths for `ongkir_kerugian` not yet tested end-to-end (only `manualEntry()` verified via Tinker).
- [ ] Frontend display of `ongkir_kerugian` as a separate line item in `ResiReview.tsx` / `ProdukRingkasan.tsx`.
- [ ] Migrate legacy `nama_pelanggan`/`alamat_kota` reads across all other service files (currently only SheetsSyncOrchestrator has been updated to prefer `kota_pelanggan`).
