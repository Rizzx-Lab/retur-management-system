# Feature: Edit/Koreksi — "Scan Ulang" & "Lanjutkan Tahap 2" Flow

## Context & Goal

### Problem
Workers can access "Edit / Koreksi" on any existing paket from the Paket Detail sheet. Currently, this always navigates to `FotoIsiPaket.tsx` (a photo-of-package-contents step) after saving resi corrections. This step is a legacy remnant from before the barcode-based "Scan Produk" (Stage 2) flow existed. The FotoIsiPaket step is meaningless for workers who have already completed Stage 1 — and entirely wrong for workers who need to correct products on a paket that's already fully processed.

### Goal
Replace the "Foto Isi Paket" button/step with a status-aware flow:
- **tahap1_completed** (Stage 2 never finished — e.g., connection dropped): Worker clicks "Lanjutkan Tahap 2" → goes directly to ProdukScan with existing lines loaded and camera active. No unlock needed — not locked.
- **tahap2_completed** (Stage 2 already finalized): Worker clicks "Scan Ulang" → goes to ProdukScan in "correction mode" (camera unlocked via `?mode=correction` query param) with existing lines displayed, can add/edit/delete products, mutations bypass the lock guard on the backend.
- **draft** (Stage 1 not even done): Falls back to navigating to ProdukScan — the backend guard at `checkPaketForTahap2()` will return "Tahap 1 belum dimulai" which is the correct behavior.

### ManualEntry Fix
`ManualEntry.tsx` (alternative Tahap 1 entry via manual form) currently creates a paket with `status = 'draft'` then navigates directly to FotoIsiPaket without ever calling `completeTahap1()`. Since FotoIsiPaket is being deleted, this path needs to call `completeTahap1()` to properly transition the paket to `tahap1_completed` before navigating to ProdukScan — matching the behavior of `ResiScan.tsx`.

### Draft Label Fix
The admin dashboard shows `draft` status as the badge label "Draft" — confusing because workers never see or interact with "draft" pakets directly. The display label should be changed to "Belum Discan" (Indonesian: "Not yet scanned") which aligns with the error message workers see ("Tahap 1 belum dimulai"). The underlying status value `'draft'` is NOT changed — it is the business logic gate and admin filter value.

---

## TODO Checklist

### Part A/B — ResiReview branching + label
- [x] `frontend/src/views/worker/ResiReview.tsx` — add `paketStatus` state from `getPaketDetail()` result
- [x] `frontend/src/views/worker/ResiReview.tsx` — dynamic button label: 'Scan Ulang' / 'Lanjutkan Tahap 2' / 'Foto Isi Paket'
- [x] `frontend/src/views/worker/ResiReview.tsx` — branch `navigate()` by status at line 211

### Part C — Correction mode unlock
- [x] `frontend/src/views/worker/ProdukScan.tsx` — read `?mode=correction`, override `locked = false`
- [x] `frontend/src/services/produkApi.ts` — add `correction_mode?: boolean` to `TambahPayload` and `EditPayload`
- [x] `frontend/src/services/produkApi.ts` — add `correctionMode?: boolean` param to `hapusProduk()`
- [x] `backend/app/Services/ProdukScanService.php` — add `correction_mode` guard to `tambahProduk()`
- [x] `backend/app/Services/ProdukScanService.php` — add `correction_mode` guard to `editProduk()`
- [x] `backend/app/Services/ProdukScanService.php` — add `correction_mode` guard to `hapusProduk()`
- [x] `backend/app/Http/Controllers/Api/Produk/ProdukController.php` — pass `correction_mode` to service methods

### ManualEntry fix
- [x] `frontend/src/views/worker/ManualEntry.tsx` — add `completeTahap1` import
- [x] `frontend/src/views/worker/ManualEntry.tsx` — call `completeTahap1()` before navigate
- [x] `frontend/src/views/worker/ManualEntry.tsx` — change navigate target to ProdukScan

### Draft label fix
- [x] `frontend/src/components/dashboard/PaketReturView.tsx` — change `STATUS_CONFIG.draft.label` to 'Belum Discan'
- [x] `frontend/src/components/dashboard/PaketReturView.tsx` — update `<option value="draft">` text to 'Belum Discan'

### File cleanup / deletion
- [x] Delete `frontend/src/views/worker/FotoIsiPaket.tsx`
- [x] Delete `frontend/src/__tests__/WorkerReturnFlow.test.ts`
- [x] `frontend/src/App.tsx` — remove `FotoIsiPaket` import
- [x] `frontend/src/App.tsx` — remove `<Route path="/worker/foto/:paketId">` block
- [x] `frontend/src/views/worker/index.ts` — remove `export { FotoIsiPaket }`

### Verification
- [x] `npm run build` — frontend passes with zero errors
- [x] `php -l` on modified backend files — zero syntax errors
- [x] Grep for `FotoIsiPaket` and `/worker/foto/` — zero remaining source-code references (only comments/documentation remain)
- [x] All TODO items above checked off
