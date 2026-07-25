# Unmatched City Ongkir Resolution

## Background

When a package's `kota_pelanggan` cannot be matched to any row in `master_harga_ongkir_kota`, the `ongkir_kerugian` (shipping cost as loss) cannot be determined. This document investigates the current behavior and implements a non-blocking "flagged for follow-up" system.

---

## Current Behavior

### How `resolveOngkir()` Works

Located in `backend/app/Services/ResiScanService.php` (lines 1079–1136):

```php
public function resolveOngkir(?string $kotaPelanggan): ?array
{
    if ($kotaPelanggan === null || trim($kotaPelanggan) === '') {
        return null;
    }

    $input = trim($kotaPelanggan);

    // Strip common Indonesian admin prefixes
    $normalizedInput = preg_replace('/^(kota\s+|kab\.\s*|kabupaten\s+)/i', '', $input);

    // Step 1: Exact match
    $record = MasterHargaOngkirKota::where('kota', $normalizedInput)
        ->where('is_active', true)->first();
    if ($record) {
        return ['harga_ongkir' => (float) $record->harga_ongkir, 'matched_kota_id' => $record->id];
    }

    // Step 2: Case-insensitive match
    $record = MasterHargaOngkirKota::whereRaw('UPPER(kota) = ?', [strtoupper($normalizedInput)])
        ->where('is_active', true)->first();
    if ($record) {
        return ['harga_ongkir' => (float) $record->harga_ongkir, 'matched_kota_id' => $record->id];
    }

    // Step 3: Partial/contains match
    $record = MasterHargaOngkirKota::where('is_active', true)
        ->get()
        ->first(function ($row) use ($normalizedInput, $input) {
            // ... str_contains check both ways
        });

    if ($record) {
        return ['harga_ongkir' => (float) $record->harga_ongkir, 'matched_kota_id' => $record->id];
    }

    return null; // ← NO MATCH FOUND
}
```

### When `resolveOngkir()` Is Called

**In `persist()` (manual entry, line 411–421):**
```php
$ongkirResult = $this->resolveOngkir($kotaPelanggan);
$ongkirKerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
// ...
PaketRetur::create([
    'ongkir_kerugikan' => $ongkirKerugian, // ← null if no match
    'total_kerugian' => $ongkirKerugian ?? 0.0, // ← 0 if null
]);
```

**In `correct()` (worker correction, line 537–540):**
```php
$ongkirResult = $this->resolveOngkir($kotaPelanggan);
$ongkirKerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
$paket->ongkir_kerugian = $ongkirKerugian; // ← null if no match
$paket->recomputeTotals();
```

**In `recomputeTotals()` (PaketRetur.php, line 127):**
```php
$this->total_kerugian = $totalProduk + ($this->ongkir_kerugikan ?? 0);
```

### What Happens on Unmatched City

| Condition | Result |
|-----------|--------|
| `kota_pelanggan` is null | `resolveOngkir()` returns `null` immediately |
| No match in master table | `resolveOngkir()` returns `null` after all 3 steps |
| `ongkir_kerugikan` | Set to `null` (NOT 0) |
| `total_kerugikan` | Computed as `total_kerugikan_produk + 0` (null coalesced to 0) |
| Worker flow | **Non-blocking** — package saves normally |
| Exception thrown | **No** |
| Log entry | **No** |
| Flag set | **No** |

### Impact on Dashboard Analytics

`total_kerugikan` is used as-is in all dashboard aggregation queries:

- `getSummary()` → `COALESCE(SUM(total_kerugikan), 0)` — unresolved packages contribute **0**
- `getPlatformDistribution()` → `COALESCE(SUM(paket_retur.total_kerugikan), 0)` — unresolved packages contribute **0**
- `getKotaDistribution()` → `SUM(COALESCE(paket_retur.total_kerugikan, 0))` — unresolved packages contribute **0** to their city's total
- `getKerugianTrend()` → `(float) ($paket->total_kerugikan ?? 0)` — unresolved packages contribute **0**

**Problem**: A package with 5 products worth Rp 200,000 in losses but an unresolved city shows as **Rp 0 total_kerugikan** in the dashboard, making it look like it caused zero loss when the real shipping cost is simply unknown. This understates the true cost of returns.

### Summary of Current Behavior

1. **Silent null**: When `resolveOngkir()` finds no match, `ongkir_kerugikan` is set to `null` (correct — not confused with 0)
2. **Null coalesced to 0 in total**: `recomputeTotals()` uses `($this->ongkir_keruhkan ?? 0)`, so `total_kerugikan` is only missing the shipping cost, not the product cost
3. **No flag**: There is no `ongkir_unresolved` column or equivalent to indicate "this package couldn't have its ongkir resolved"
4. **No visibility**: Dashboard has no way to distinguish "genuinely low-loss package" from "package with unresolved ongkir that needs admin follow-up"
5. **No admin notification**: No "Ongkir Belum Diketahui" section exists

---

## Fix Implemented

### 1. New Column: `ongkir_unresolved`

**Migration**: `2026_07_25_ongkir_unresolved_flag.php`

```php
Schema::table('paket_retur', function (Blueprint $table) {
    $table->boolean('ongkir_unresolved')
        ->default(false)
        ->after('ongkir_kerugikan')
        ->comment('True when kota_pelanggan did not match any row in master_harga_ongkir_kota.');
});
```

### 2. Where the Flag Is Set

**In `persist()`** (ResiScanService.php):
```php
$ongkirResult = $this->resolveOngkir($kotaPelanggan);
$ongkirKerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
$paket = PaketRetur::create([
    'ongkir_keruhkan' => $ongkirKerugian,
    'ongkir_unresolved' => ($ongkirResult === null && $kotaPelanggan !== null),
    // ...
]);
```

**In `correct()`** (ResiScanService.php):
```php
$ongkirResult = $this->resolveOngkir($kotaPelanggan);
$ongkirKerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
$paket->ongkir_keruhkan = $ongkirKerugian;
$paket->ongkir_unresolved = ($ongkirResult === null && $kotaPelanggan !== null);
$paket->recomputeTotals();
```

**In `recomputeTotals()`** (PaketRetur.php): Flag is NOT recalculated here — it is only set when `kota_pelanggan` changes. The flag represents "the city at the time of scan could not be resolved" and should not change when products are added.

### 3. How `total_kerugikan` Excludes Unresolved Packages from Appearing as Zero-Loss

**Key insight**: The fix does NOT change how `total_kerinkan` is computed. Instead, the flag allows the dashboard to **filter out** unresolved packages from city-specific cost reports, or to show them separately.

For the aggregate summary (`getSummary()`, `getPlatformDistribution()`, etc.), unresolved packages still appear in `total_paket` counts — they are real returns. Their `total_kerugikan` correctly shows only the product loss (not the unknown ongkir). The new `ongkir_unresolved` flag allows the admin UI to surface these packages separately.

### 4. New Backend Method: `getUnresolvedOngkirKota()`

Added to `DashboardAnalyticsService.php`:
```php
public function getUnresolvedOngkirKota(string $period = 'monthly'): array
{
    // Returns packages with ongkir_unresolved = true
    // Grouped by kota_pelanggan (the unresolved city name)
    // Shows: city, paket_count, suggestion to add to master_harga_ongkir_kota
}
```

Returns:
```php
[
    'data' => [
        [
            'kota_display' => 'Semarang',
            'paket_count' => 3,
            'suggested_ongkir' => null, // admin fills this in
        ],
        // ...
    ],
    'total_unresolved' => 5,
]
```

### 5. New Backend Route

```
GET /api/dashboard/unresolved-ongkir-kota
```

---

## Admin Visibility

### New "Ongkir Belum Diketahui" Section

On the **"Kota & Ongkir" page** → **"Analitik Retur" tab**, a new section appears above the city table:

```
┌─────────────────────────────────────────────────────────────┐
│  ⚠ Ongkir Belum Diketahui                                  │
│  3 paket tidak dapat dipetakan ke tarif ongkir manapun     │
│  karena kota pelanggan tidak cocok dengan Data Master      │
├─────────────────────────────────────────────────────────────┤
│  Kota            │ Paket │ Tindakan                         │
│  Semarang        │ 3     │ [+] Tambah ke Master             │
│  Pati            │ 1     │ [+] Tambah ke Master             │
│  Kudus           │ 1     │ [+] Tambah ke Master             │
└─────────────────────────────────────────────────────────────┘
```

- Clicking "[+] Tambah ke Master" pre-fills the "Data Master" add form with the city name
- Admin can look up the real shipping cost and add it
- After adding, existing packages with that city still need the city name matched (via `correct()` or a backfill command)

### Worker-Facing Note (Non-Blocking)

The worker scan/correction screen remains **fully non-blocking**. No error, no required field. The flag is set silently and surfaced only on the admin analytics page.

---

## Status

Implemented and tested locally, not yet deployed.
