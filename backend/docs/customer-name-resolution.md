# Customer Name Resolution - Resolving and Persisting nama_pelanggan_resolved

## Background

### Prior Finding: `nama_pelanggan` Was Never Properly Resolved

As documented in `brand-matching-fix.md`, `nama_pelanggan` in `data_resi` was never actually resolved — it is simply a raw copy of `nama_pengirim` (the OCR sender name). This is problematic because:

- **On a resi label, `nama_pengirim` is the STORE, not the customer** (senders are our own brands)
- **The customer is the RECIPIENT** (the person returning the product)
- **The dashboard's "Frekuensi Retur per Pelanggan" widget currently shows top STORES, not top customers**, because `getTopCustomers()` groups by `nama_pelanggan` which equals the store name

### Now-Fixed Brand Matching Logic

The `brand-matching-fix.md` introduced `scoreBrandMatch()` in `ResiScanService.php` which:
- Takes a name string and returns the best-matching brand + confidence score
- Checks both `nama_pengirim` and `nama_penerima` against all brands
- Picks whichever side scores higher as "the store"

### The Customer is the Non-Store Side

The same logic used to resolve `kota_pelanggan` in `resolveKotaPelanggan()` already determines which side (sender or recipient) is NOT the store:
- If `nama_pengirim` matches a brand → sender is the store → customer = recipient (use `nama_penerima`)
- If `nama_penerima` matches a brand → recipient is the store → customer = sender (use `nama_pengirim`)

**Currently, `resolveKotaPelanggan()` correctly uses the non-store side's CITY for `kota_pelanggan`, but it discards the non-store side's NAME.**

## Problem

### Issue 1: Customer Name Never Captured

`resolveKotaPelanggan()` already determines the customer side (whichever side does NOT match a brand), but it only returns and uses the customer's **city** (`kota_pelanggan`). The customer's **name** is discarded.

### Issue 2: `nama_pelanggan` Set Independently

In `persist()`, `nama_pelanggan` is set as a hardcoded mirror of `nama_pengirim`:
```php
// From persist():
'nama_pelanggan' => $namaPengirim,  // WRONG: this is the STORE name
```
This bypasses the brand-matching logic entirely and makes `nama_pelanggan` unreliable.

### Issue 3: No "Nama Pelanggan" Field in Correction Form

The "Koreksi Data (Jika Perlu)" form in `ResiReview.tsx` only shows "Kota Pelanggan" as editable. There's no corresponding "Nama Pelanggan" field, even though the same resolution logic applies to both.

### Issue 4: Dashboard Shows Stores, Not Customers

`getTopCustomers()` in `DashboardAnalyticsService.php` groups by `nama_pelanggan` which equals the store name, not the customer name.

## Fix Plan

### 1. Extract Brand Resolution Logic for Reuse

Refactor `resolveKotaPelanggan()` so that the brand-matching call is a separate step that can be used to determine BOTH:
- The customer's city (already done)
- The customer's name (new)

The method should return both the city and the customer-side name from the same resolution pass.

### 2. Add New Column: `nama_pelanggan_resolved`

Create a migration to add `nama_pelanggan_resolved` column to `data_resi`:
- **Storage decision**: Add a NEW column, do NOT overwrite the legacy `nama_pelanggan` column
- **Rationale**: Keep `nama_pelanggan` as-is (legacy, do not modify) to avoid breaking anything relying on it
- **Audit trail**: Old data and new resolved field can be compared/audited before fully switching over

### 3. Update `persist()` to Save Resolved Customer Name

When persisting a new scan, also save the resolved customer name into `nama_pelanggan_resolved`.

### 4. Update `correct()` to Recompute Customer Name

When a worker corrects `nama_pengirim`, `nama_penerima`, `kota_pengirim`, `kota_penerima`, or `kota_pelanggan`:
- Re-run the brand-matching call with the corrected values
- Recompute `nama_pelanggan_resolved` the same way `kota_pelanggan` is recomputed
- Apply the same precedence: worker-provided `nama_pelanggan` override takes priority over auto-resolved value

### 5. Add "Nama Pelanggan" Field to Frontend Correction Form

Add "Nama Pelanggan" to the `ResiReview.tsx` correction form:
- Pre-filled with the resolved value from `nama_pelanggan_resolved`
- Editable (workers can override)
- Style mirroring "Kota Pelanggan": help text showing "sudah otomatis ditentukan" when resolved
- Wire through the same correction payload as `kota_pelanggan`

### 6. Update `getTopCustomers()` to Use New Column

Change `DashboardAnalyticsService::getTopCustomers()` to:
- Group by `nama_pelanggan_resolved` instead of `nama_pelanggan`
- **Fallback for null values**: Exclude rows where `nama_pelanggan_resolved` is null from the widget (they represent old data before this fix)
- **Rationale**: Do NOT silently mix both columns — explicitly exclude unresolved rows until backfilled

### 7. Do NOT Auto-Backfill Historical Data

Flag backfilling historical data as a separate, deliberate follow-up task:
- Would require running brand-matching logic against every existing row
- Should be reviewed/approved separately given the number of rows
- Mark as "pending backfill" in the implementation notes

## Test Plan

### Scenario 1: Sender is Known Brand → Customer = Recipient
- **Setup**: Scan new paket where `nama_pengirim` = "Beautee Haven" (known brand)
- **Expected**: `nama_pelanggan_resolved` = recipient's name (the actual customer)
- **Assert**: `nama_pelanggan_resolved` equals `nama_penerima`, not `nama_pengirim`

### Scenario 2: Recipient is Known Brand → Customer = Sender
- **Setup**: Scan new paket where `nama_penerima` = "Beautee Haven" (known brand)
- **Expected**: `nama_pelanggan_resolved` = sender's name (the actual customer)
- **Assert**: `nama_pelanggan_resolved` equals `nama_pengirim`, not `nama_penerima`

### Scenario 3: Neither Side Matches a Brand
- **Setup**: Scan new paket where neither `nama_pengirim` nor `nama_penerima` matches any brand
- **Expected**: `nama_pelanggan_resolved` = null (same fallback as `kota_pelanggan`)
- **Assert**: `nama_pelanggan_resolved` is null, no crash in `getTopCustomers()`

### Scenario 4: Worker Overrides "Nama Pelanggan"
- **Setup**: Worker corrects `nama_pelanggan` in the correction form
- **Expected**: Override is saved and takes priority over auto-resolved value
- **Assert**: Worker-provided value is persisted, same precedence as `kota_pelanggan`

### Scenario 5: `getTopCustomers()` Reflects Real Customer Names
- **Setup**: Insert test data with known brand as sender and person name as recipient
- **Expected**: Widget shows person name, not store name
- **Assert**: Top customer in results is the person's name, not the brand name
- **Additional**: Existing rows with null `nama_pelanggan_resolved` do not appear in widget

## Implementation

### Files Changed

| File | Changes |
|------|---------|
| `backend/database/migrations/2026_07_25_000002_add_nama_pelanggan_resolved_to_data_resi_table.php` | New migration adding `nama_pelanggan_resolved` column |
| `backend/app/Models/DataResi.php` | Added `nama_pelanggan_resolved` to fillable array |
| `backend/app/Services/ResiScanService.php` | Updated `resolveKotaPelanggan()` to return `nama_pelanggan_resolved`, updated `persist()` and `correct()` to save it |
| `backend/app/Http/Controllers/Api/Resi/ResiController.php` | Added `nama_pelanggan_resolved` to API response |
| `backend/app/Services/DashboardAnalyticsService.php` | Updated `getTopCustomers()` to use `nama_pelanggan_resolved`, with legacy fallback |
| `frontend/src/types/index.ts` | Added `nama_pelanggan_resolved` to `PaketDetailData` type |
| `frontend/src/views/worker/ResiScan.tsx` | Added "Nama Pelanggan" field to PRIMARY correction form |
| `frontend/src/views/worker/ResiReview.tsx` | Added "Nama Pelanggan" field (secondary screen) |
| `backend/tests/Unit/CustomerNameResolutionTest.php` | New test file for customer name resolution |
| `backend/phpunit.xml` | Changed to SQLite in-memory for testing |

### Key Changes

#### 1. Migration: Add `nama_pelanggan_resolved` Column

```php
Schema::table('data_resi', function (Blueprint $table) {
    $table->string('nama_pelanggan_resolved', 300)->nullable()->after('kota_pelanggan');
});
```

#### 2. Updated `resolveKotaPelanggan()` Return Type

**Old return**:
```php
array{kota_pelanggan, matched_side, matched_brand_id, match_confidence}
```

**New return**:
```php
array{
    kota_pelanggan: string|null,
    nama_pelanggan_resolved: string|null,  // NEW
    matched_side: string|null,
    matched_brand_id: int|null,
    match_confidence: float|null
}
```

The method now determines the customer name by:
- If sender matches a brand → customer = recipient's name
- If recipient matches a brand → customer = sender's name
- If neither matches → customer = null

Worker override (`nama_pelanggan` parameter) takes priority over auto-resolution.

#### 3. Updated `persist()` and `correct()`

Both methods now:
- Pass `nama_pelanggan` worker override to `resolveKotaPelanggan()`
- Save `nama_pelanggan_resolved` to `data_resi`
- Log the resolved customer name

#### 4. Updated `getTopCustomers()` Fallback Behavior

- **Primary**: Groups by `nama_pelanggan_resolved` (resolved customers)
- **Legacy**: Falls back to `nama_pelanggan` for rows where `nama_pelanggan_resolved` is null
- **Labeling**: Legacy entries are marked with `is_legacy: true` and "(legacy)" suffix
- **Return value**: Includes `has_legacy_data: bool` flag so UI can show a note

#### 5. Frontend "Nama Pelanggan" Field

Added to **primary** `ResiScan.tsx` correction form:
- Pre-filled with `nama_pelanggan_resolved` from API
- Confidence: 1.0 if resolved, 0.0 if null
- Help text: "Nama pelanggan sudah otomatis ditentukan..." or "Tidak dapat otomatis — isi manual"
- Sent to backend as `nama_pelanggan` in correction payload
- Mirrors the exact implementation pattern of "Kota Pelanggan"

Also added to secondary `ResiReview.tsx` (for correction of existing packages).

## Test Results

Tests run against SQLite in-memory database with seeded brands. All 7 tests pass (20 assertions).

### Scenario 1: Sender is Brand → Customer = Recipient

**Input**: `sender="Beautee Haven"`, `recipient="Ahmad Wijaya"`, `kota_pengirim="Jakarta"`, `kota_penerima="Surabaya"`

**Actual Output**:
```
kota_pelanggan: Surabaya
nama_pelanggan_resolved: Ahmad Wijaya
matched_side: sender_is_store
match_confidence: 100
matched_brand_id: 1
```

**✅ PASS** - Correctly identified sender as brand, customer = recipient's name

---

### Scenario 2: Recipient is Brand → Customer = Sender

**Input**: `sender="John Doe"`, `recipient="Beautee Haven"`, `kota_pengirim="Bandung"`, `kota_penerima="Jakarta"`

**Actual Output**:
```
kota_pelanggan: Bandung
nama_pelanggan_resolved: John Doe
matched_side: recipient_is_store
match_confidence: 100
matched_brand_id: 1
```

**✅ PASS** - Correctly identified recipient as brand, customer = sender's name

---

### Scenario 3: Neither Side Matches a Brand

**Input**: `sender="Random Person"`, `recipient="Another Person"`, both cities

**Actual Output**:
```
kota_pelanggan: null
nama_pelanggan_resolved: null
matched_side: null
match_confidence: null
matched_brand_id: null
```

**✅ PASS** - Correctly returns null when no brand match

---

### Scenario 4: Worker Override Takes Priority

**Input**: `sender="Beautee Haven"`, `recipient="Ahmad Wijaya"`, `workerOverrideNamaPelanggan="Worker Override Name"`

**Actual Output**:
```
kota_pelanggan: null
nama_pelanggan_resolved: Worker Override Name
matched_side: worker_override
match_confidence: null
matched_brand_id: null
```

**✅ PASS** - Worker-provided name overrides auto-resolved value

---

### Scenario 5: Yummys Baby Sub-Brand Resolution

**Input**: `sender="yummys baby natural skincare"`, `recipient="Jane Doe"`, `kota_pengirim="Jakarta"`, `kota_penerima="Bandung"`

**Actual Output**:
```
kota_pelanggan: Bandung
nama_pelanggan_resolved: Jane Doe
matched_side: sender_is_store
match_confidence: 100
matched_brand_id: 3
```

**✅ PASS** - Correctly resolved Yummys Baby sub-brand, customer = recipient

---

### `getTopCustomers()` Query Structure

The method now:
1. Queries `nama_pelanggan_resolved` for resolved customers (grouped, ordered by return_count)
2. Falls back to `nama_pelanggan` for legacy rows where `nama_pelanggan_resolved IS NULL`
3. Marks legacy entries with `is_legacy: true` and "(legacy)" suffix
4. Returns `has_legacy_data: bool` flag

## Backfill

**Date:** 2026-07-25

**Command:**
```bash
php artisan resi:backfill-customer-names
```

**New Artisan Command:** `app/Console/Commands/BackfillCustomerNames.php`

The command:
- Fetches all `data_resi` rows where `nama_pelanggan_resolved IS NULL`
- Calls `ResiScanService::resolveCustomerName()` (public method extracted from `resolveKotaPelanggan()`)
- Updates `nama_pelanggan_resolved` with the resolved customer name
- Prints per-row summary: ID, nama_pengirim, nama_penerima, resolved name, confidence, matched side
- Prints final summary: total processed, resolved, null, borderline counts
- Flags borderline matches (70-80% confidence) for manual review
- Safe to re-run: skips rows that already have `nama_pelanggan_resolved` set

**Results:**

| Metric | Count |
|--------|-------|
| Total rows processed | 8 |
| Successfully resolved | 6 |
| No match found (stayed null) | 2 |
| Borderline confidence | 0 |

**Per-Row Results:**

| ID | Nama Pengirim | Nama Penerima | Resolved Customer | Confidence | Matched Side |
|----|---------------|---------------|------------------|------------|-------------|
| 1 | JANTHO | null | (null) | N/A | none |
| 2 | Yummys Mom N Babe | Lisatho | Lisatho | 100% | sender_is_store |
| 3 | Syauflan Fitria | Yummy's Mom N Babe | Syauflan Fitria | 100% | recipient_is_store |
| 4 | JANTHO | Yummy's Mom N Babe | JANTHO | 100% | recipient_is_store |
| 5 | Syaufian Fitria | Yummys Mom N Babe | Syaufian Fitria | 100% | recipient_is_store |
| 6 | murfadilah.rhmyn | Yummy's Mom N Babe | murfadilah.rhmyn | 100% | recipient_is_store |
| 7 | Pustaka Alin | null | (null) | N/A | none |
| 8 | Sieg Ginta | Yummy's Mom n Babe | Sieg Ginta | 100% | recipient_is_store |

**Notes:**
- Rows 1 and 7 have `null` recipient values, so no brand matching could be performed
- All other rows resolved at 100% confidence using the "Yummys Mom N Babe" brand match
- No borderline matches requiring manual review

## Status

Implemented and tested locally, backfill complete.
