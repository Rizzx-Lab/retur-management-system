# Progress Log — retur-management-system

> Last updated: 2026-07-11

---

## 2026-07-11 — STEP 3: Worker Flow Redesign — Unified Return Flow Component
**Status:** Completed, verified, pending commit

### Frontend-only changes
- New unified `WorkerReturnFlow.tsx` component (697 lines) replacing 5 separate route-based screens: `ResiScan → ResiReview → FotoIsiPaket → ProdukScan → ProdukRingkasan`
- Single route at `/worker/process` with internal state machine: `scanning_resi → reviewing_resi → scanning_produk → finalizing`
- Split-screen layout: camera top half, product list bottom half (CSS classes `.return-flow-split`, `.return-flow-top`, `.return-flow-bottom`)
- `WorkerShell.tsx` updated: FAB navigation now points to `/worker/process` instead of `/worker/scan`; active tab detection also checks `/worker/process`
- Old 5 components preserved (not deleted) for rollback reference; routes still exist but are no longer used in navigation
- Follows design-system.md: `--color-teal` primary accent, Material Symbols Outlined icons, 4/8/12/16/24/32px spacing scale, 150ms transitions
- Low-confidence handling unchanged (informational only, no hard gate)
- **Build result:** 13 pre-existing TypeScript errors (baseline, unchanged); `WorkerReturnFlow.tsx` has zero TypeScript errors

### Files changed
| File | Change | Description |
|---|---|---|
| `frontend/src/views/worker/WorkerReturnFlow.tsx` | **CREATED** | Unified 5-step flow component |
| `frontend/src/App.tsx` | Modified | Added `/worker/process` route |
| `frontend/src/index.css` | Modified | Added `.return-flow-*` CSS classes |
| `frontend/src/views/worker/WorkerShell.tsx` | Modified | Navigate to `/worker/process` |
| `frontend/src/views/worker/index.ts` | Modified | Export WorkerReturnFlow |

---

## 2026-07-11 — STEP 2: worker_id at scan time + Idempotency Keys
**Status:** Completed, committed

- `worker_id` set at scan time in `ResiScanService::persist()` and `ProdukScanService::tambah()` (not deferred to Tahap 2)
- Idempotency key support added to three endpoints: `POST /api/resi/scan`, `POST /api/resi/manual`, `POST /api/produk/{id}/tambah`
- New `IdempotencyKey` model + `IdempotencyService`: stores request hash, response, and expiry; returns cached response on duplicate request
- New `GET /api/resi/{id}` endpoint returns paket detail for resi lookup (used by barcode-scanned resi paths)
- Fixed `ProdukApiTest`: added `actingAs()` auth setup, corrected 409 status code assertions
- Fixed `OngkirKerugianTest`: test data fix (brand matching in seeder)
- 11 new tests in `IdempotencyAndWorkerIdTest.php`

### Files changed
| File | Change | Description |
|---|---|---|
| `backend/app/Http/Controllers/Api/Resi/ResiController.php` | Modified | Added idempotency + GET /{id} |
| `backend/app/Http/Controllers/Api/Produk/ProdukController.php` | Modified | Added idempotency to tambah |
| `backend/app/Services/ResiScanService.php` | Modified | Set worker_id at persist |
| `backend/app/Services/ProdukScanService.php` | Modified | Set worker_id at tambah |
| `backend/app/Models/IdempotencyKey.php` | **CREATED** | Idempotency key model |
| `backend/app/Services/IdempotencyService.php` | **CREATED** | Idempotency check/set logic |
| `backend/database/migrations/..._create_idempotency_keys_table.php` | **CREATED** | IdempotencyKey migration |
| `backend/database/migrations/..._add_worker_id_to_paket_retur_table.php` | **CREATED** | worker_id column |
| `backend/tests/Feature/Api/IdempotencyAndWorkerIdTest.php` | **CREATED** | 11 idempotency tests |
| `backend/tests/Feature/Api/ProdukApiTest.php` | Modified | Auth setup + 409 fix |
| `backend/tests/Feature/Api/OngkirKerugianTest.php` | Modified | Test data fix |

---

## 2026-07-11 — STEP 1: worker_id Column + Relations
**Status:** Completed, committed

- Added `worker_id` column to `paket_retur` (nullable FK to users.id)
- Backfill: `worker_id = COALESCE(worker_tahap1_id, worker_tahap2_id)` for existing records
- `PaketRetur::worker()` relation → `User::paketRetursAsWorker()` reverse relation
- `worker_tahap1_id` and `worker_tahap2_id` kept for backward compatibility (not dropped)
- 17 new tests in `WorkerIdMigrationTest.php` including rollback-isolation test
- `User` model updated with `paketRetursAsWorker()` relationship

### Files changed
| File | Change | Description |
|---|---|---|
| `backend/app/Models/PaketRetur.php` | Modified | Added worker() relation, fillable |
| `backend/app/Models/User.php` | Modified | Added paketRetursAsWorker() relation |
| `backend/database/migrations/..._add_worker_id_to_paket_retur_table.php` | **CREATED** | worker_id column + backfill |
| `backend/tests/Feature/Api/WorkerIdMigrationTest.php` | **CREATED** | 17 migration tests |

---

## 2026-07-11 — STEP 4: Offline-First Support (planned)
**Status:** Not started

- IndexedDB local draft/queue storage for offline operation
- Connectivity detection (navigator.onLine + periodic fetch check)
- Optimistic UI for offline product-adds
- Auto-sync on reconnect using STEP 2's idempotency keys
- Service Worker / PWA manifest for offline asset caching
- Conflict resolution UI for sync-merge scenarios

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
| `backend/database/migrations/2026_07_10_000002_add_ongkir_kerugian_to_paket_retur_table.php` | Filename had typo (`kerugian`); replaced by correctly-named migration |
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
| `2026_07_11_000001_add_worker_id_to_paket_retur_table.php` | 2026-07-11 | worker_id column + backfill |
| `2026_07_11_000002_create_idempotency_keys_table.php` | 2026-07-11 | IdempotencyKey storage |

---

## 2026-07-17 — Dashboard UI Redesign + Testing Infrastructure
**Status:** Completed, pending commit

### Overview
Redesign seluruh komponen dashboard dengan desain modern StackBlitz/Stitch-style dan penambahan infrastruktur testing (Vitest).

### Frontend Changes

#### Testing Infrastructure (Vitest)
- Added Vitest configuration: `vitest.config.ts`, `tsconfig.test.json`
- Added testing dependencies: `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `vitest`
- Added test scripts: `npm run test`, `npm run test:watch`
- Created test files:
  - `EnumMasterView.test.ts` - BrandView tests
  - `ManualEntry.test.ts` - ManualEntry tests
  - `PaketReturView.test.ts` - PaketReturView tests
  - `ResiReviewResiScan.test.ts` - ResiReview & ResiScan tests
  - `WorkerReturnFlow.test.ts` - WorkerReturnFlow tests
  - `imageResize.test.ts` - Image resize utility tests
  - `setup.ts` - @testing-library/jest-dom setup

#### New Component: SearchableDropdown
- `frontend/src/components/shared/SearchableDropdown.tsx` - Komponen dropdown dengan fitur search
- Features: type to filter, keyboard navigation, accessibility, clear button
- Used in ManualEntry.tsx untuk Brand, Platform, Ekspedisi dropdowns
- Exported via `frontend/src/components/shared/index.ts`

#### Dashboard UI Redesign (StackBlitz/Stitch Style)

| Component | Changes |
|-----------|---------|
| `DashboardOverview.tsx` | Stats cards, dark sidebar, green/teal theme, enhanced charts |
| `EnumMasterView.tsx` | Stats cards, modern table, glassmorphism, empty state |
| `MasterProdukView.tsx` | Avatar initials, stats cards, modern table, image preview |
| `PaketReturView.tsx` | Glassmorphism filter panel, status-colored badges, detail modal |
| `TabelKodeView.tsx` | Stats cards, platform color badges, modern table |
| `OngkirKotaView.tsx` | Stitch-style UI, stats cards, modern table, zona badges |
| `UserManagementView.tsx` | User avatars, stats cards, role badges, status badges |
| `WorkerReturnFlow.tsx` | Minor styling updates |
| `ManualEntry.tsx` | Design update + SearchableDropdown integration |
| `ResiReview.tsx` | Minor styling updates |
| `ResiScan.tsx` | Minor styling updates |

#### CSS Changes
- Added ~13.000 lines of CSS for new components and redesign
- Classes: `brand-*`, `ongkir-*`, `user-*`, `masterproduk-*`, `tabelkode-*`, `searchable-dropdown-*`
- Follows `design.md` color tokens: `--color-primary`, `--color-teal`, etc.

#### Git Configuration
- Removed `dist.zip` from tracked files (file deleted + git rm --cached)
- Added `*.zip` to `.gitignore`
- Updated `tsconfig.app.json` to exclude `src/__tests__`

### Design System Applied

| Aspect | Implementation |
|--------|----------------|
| Primary color | `--color-primary` (#2F9179) |
| Accent | `--color-teal` (#008080) |
| Stats cards | Per component dengan accent colors |
| Tables | Modern styling dengan hover states |
| Modals | Glassmorphism dengan icons |
| Badges | Color-coded untuk status/role/platform |
| Buttons | Primary, secondary, danger dengan icons |
| Empty states | Illustration + CTA buttons |

### Files Changed
| File | Change | Description |
|------|--------|-------------|
| `frontend/package.json` | Modified | Added test scripts + dependencies |
| `frontend/package-lock.json` | Modified | Updated lock file |
| `frontend/tsconfig.app.json` | Modified | Exclude tests from build |
| `frontend/.gitignore` | Modified | Added *.zip pattern |
| `frontend/dist.zip` | Deleted | Removed from tracked files |
| `frontend/src/index.css` | Modified | Added ~13k lines CSS |
| `frontend/src/components/dashboard/*.tsx` | Modified | 8 dashboard components redesigned |
| `frontend/src/components/shared/index.ts` | Modified | Export SearchableDropdown |
| `frontend/src/views/worker/*.tsx` | Modified | 4 worker views updated |
| `frontend/vitest.config.ts` | Created | Vitest configuration |
| `frontend/tsconfig.test.json` | Created | TypeScript for tests |
| `frontend/src/__tests__/*.test.ts` | Created | 6 test files + setup |

### Known Issues Fixed
- [x] `dist.zip` tracked in git - fixed (removed from git + added to .gitignore)

---

## Known open items / technical debt

- [ ] `Tahap2EdgeCaseTest::setUp` — FK constraint failures (test setup doesn't create a brand before referencing `brand_id`); only `setUp` was partially fixed, full test still fails
- [ ] `WorkerRecentApiTest.php` — 401 failures (needs `actingAs()` auth setup like `ProdukApiTest` got)
- [ ] Pre-existing frontend TypeScript errors (13 errors across `EnumMasterView.tsx`, `DateTab.tsx`, `ManualEntry.tsx`, `RecentDataTab.tsx`, `ResiReview.tsx`, `WorkerShell.tsx`) — unrelated to worker flow redesign, tracked separately
- [ ] `brand_id` auto-write side effect from `resolveKotaPelanggan()` — city resolution and brand resolution should be separated into independent steps
- [ ] `persist()` and `correct()` paths for `ongkir_kerugian` not yet tested end-to-end (only `manualEntry()` verified via Tinker)
- [ ] Frontend display of `ongkir_kerugian` as a separate line item in `ResiReview.tsx` / `ProdukRingkasan.tsx`
- [ ] Migrate legacy `nama_pelanggan`/`alamat_kota` reads across all other service files (currently only SheetsSyncOrchestrator has been updated to prefer `kota_pelanggan`)
- [x] `enum_ekspedisi.tipe_format` field — deferred (low priority, not blocking current flows)
- [x] `enum_brand` duplicate/typo cleanup — done (brand deduplication in EnumBrandSeeder + TabelKodeSeeder)
- [x] `OngkirKerugianTest` — fixed (test data brand matching in seeder)
