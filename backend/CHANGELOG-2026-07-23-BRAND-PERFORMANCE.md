# CHANGELOG-2026-07-23-BRAND-PERFORMANCE

## Perubahan: Laporan Performansi Brand — API Integration & Bahasa Indonesia

Tanggal: 2026-07-23

---

## Ringkasan

Update **Laporan Performansi Brand** untuk:
1. **Replace mock data** → koneksi ke database via API endpoint baru
2. **Sesuaikan metric** dengan data yang tersedia di schema (tidak ada return rate, alasan retur, dll.)
3. **Translate semua teks** ke Bahasa Indonesia (banyak teks masih campur EN/ID)
4. **Update BrandHistoricalComparison** — replace mock data → API + translate

---

## File yang Dibuat

| File | Deskripsi |
|------|-----------|
| `backend/app/Services/BrandPerformanceService.php` | Service untuk aggregasi query brand performance |
| `backend/app/Http/Controllers/Api/Dashboard/BrandPerformanceController.php` | Controller untuk endpoint brand performance |
| `backend/tests/Feature/Api/BrandPerformanceApiTest.php` | Test untuk endpoint brand performance |
| `PLAN-2026-07-23-BRAND-PERFORMANCE.md` | Plan document |

---

## File yang Diubah

| File | Perubahan |
|------|-----------|
| `backend/routes/api.php` | Tambah route `GET /api/dashboard/brand-performance` |
| `frontend/src/types/index.ts` | Tambahkan type `BrandPerformanceResponse` dan related types |
| `frontend/src/services/dashboardApi.ts` | Tambahkan function `getBrandPerformance()` |
| `frontend/src/components/dashboard/BrandPerformanceReport.tsx` | Replace mock → API + translate EN→ID |
| `frontend/src/components/dashboard/BrandHistoricalComparison.tsx` | Replace mock → API + translate EN→ID |

---

## API Endpoint

### `GET /api/dashboard/brand-performance`

**Query params:**
- `period`: `monthly` | `weekly` | `daily` (default: `monthly`)
- `from`: YYYY-MM-DD (default: 30 days ago)
- `to`: YYYY-MM-DD (default: today)

**Response:**
```json
{
  "success": true,
  "summary": {
    "total_paket": 1155,
    "total_kerugian": 42800000,
    "avg_kerugian_per_paket": 37056,
    "paket_bulan_ini": 142,
    "paket_bulan_lalu": 128,
    "trend_paket_percent": 10.9
  },
  "top_brand_chart": [
    { "id": 1, "nama": "Brand Alpha", "paket_count": 482 }
  ],
  "ekspedisi_breakdown": [
    { "id": 1, "nama": "J&T Express", "paket_count": 580, "percentage": 42.0 }
  ],
  "brands": [
    {
      "id": 1,
      "nama": "Brand Alpha",
      "kategori": "skincare",
      "total_paket": 482,
      "total_kerugian": 18420000,
      "avg_kerugian": 38216,
      "top_platform": "Shopee",
      "top_ekspedisi": "J&T Express",
      "trend_paket_percent": 4.2,
      "trend_kerugian_percent": 2.1
    }
  ]
}
```

---

## Perubahan Data Display

### Metric Cards

| Sebelum | Sesudah |
|---------|---------|
| Return Rate (%) | **Total Paket Retur** |
| Top Return Category | **Total Kerugian** |
| Avg Processing Time | **Rata-rata Kerugian per Paket** |
| Loss Prevention (ROI) | **Tren vs Bulan Lalu** |

### Donut Chart

| Sebelum | Sesudah |
|---------|---------|
| Primary Reasons for Returns | **Breakdown Ekspedisi** |

### Table Columns

| Sebelum | Sesudah |
|---------|---------|
| Brand Name | Nama Brand |
| Total Returns | Total Paket |
| Return Rate (%) | Tingkat Retur (%) |
| Top Return Reason | Top Platform |
| Change (vs Last Month) | Tren Paket |
| — | **Kategori** (kolom baru) |
| — | **Top Ekspedisi** (kolom baru) |
| — | **Total Kerugian** (kolom baru) |
| — | **Rata-rata/Paket** (kolom baru) |

---

## Perubahan Teks EN→ID

### BrandPerformanceReport.tsx

| Sebelum | Sesudah |
|---------|---------|
| "Brand Performance Report" | "Laporan Performansi Brand" |
| "Brand List" | "Daftar Brand" |
| "Export Detailed Report" | "Ekspor Laporan Detail" |
| "Return Rate (%)" | "Total Paket Retur" |
| "Top Return Category" | "Total Kerugian" |
| "Avg. Processing Time" | "Rata-rata Kerugian per Paket" |
| "Loss Prevention (ROI)" | "Tren vs Bulan Lalu" |
| "Top 5 Brands by Return Volume" | "Top 5 Brand berdasarkan Volume Retur" |
| "Primary Reasons for Returns" | "Breakdown Ekspedisi" |
| "Detailed Brand Performance" | "Detail Performa Brand" |
| "Total Returns" | "Total Paket" |
| "Top Return Reason" | "Alasan Retur Terbanyak" |
| "Change (vs Last Month)" | "Perubahan (vs Bulan Lalu)" |
| "Search brand..." | "Cari brand..." |
| "Showing X-Y of Z brands" | "Menampilkan X-Y dari Z brand" |

### BrandHistoricalComparison.tsx

| Sebelum | Sesudah |
|---------|---------|
| "Brand Historical Comparison" | "Perbandingan Historis Brand" |
| "Historical Data" | "Rincian Historis Granular" |
| "Monthly/Quarterly" | "Bulanan/Kuartalan" |
| "Export CSV" | "Ekspor CSV" |
| "Total Scanned" | "Total Paket" |
| "Estimated Loss" | "Total Kerugian" |
| "Improvement" | "Tren" |
| "YoY Analysis" | "Analisis YoY" |

---

## Data yang Tidak Bisa Ditampilkan (dihapus/diganti)

| Original | Alasan | Gantinya |
|----------|--------|----------|
| Return Rate (%) | Tidak ada field `total_orders_shipped` | **Total Paket Retur** |
| Top Return Category | Tidak ada kolom kategori produk retur | **Kategori Brand** (dari `enum_brand.kategori`) |
| Top Return Reason | Tidak ada kolom alasan retur | **Breakdown Ekspedisi** (ekspedisi dengan paket terbanyak) |
| Average Processing Time | Tidak ada timestamp processing duration | **Avg Kerugian per Paket** |

---

## Test Results

```
php artisan test --filter=BrandPerformanceApiTest

✓ brand performance returns correct structure
✓ brand performance with no data
✓ brand performance aggregates correctly
✓ brand performance excludes draft status
✓ brand performance includes synced status
✓ brand performance respects date range
✓ brand performance trend calculation
✓ brand performance top platform calculation
✓ brand performance ekspedisi breakdown
✓ brand performance brand kategori
✓ brand performance multiple brands ranked by volume

Tests: 11 passed (56 assertions)
Duration: 13.03s
```

---

## Commit Status

**Branch:** `feature/brand-performance-api`
**Status:** Ready for review

---

## Next Steps

1. [ ] Review perubahan dengan tim
2. [ ] Commit perubahan
3. [ ] Push ke repository
4. [ ] Merge ke branch utama

---

## Catatan

- API endpoint memerlukan authentication (role: atasan)
- Data diambil dari tabel: `paket_retur`, `data_resi`, `enum_brand`, `enum_platform`, `enum_ekspedisi`
- Hanya paket dengan status `tahap2_completed` atau `synced` yang dihitung
- Untuk historical comparison yang lebih lengkap, perlu endpoint terpisah dengan data time-series per brand

---

## Update 2026-07-23 (Breadcrumb Fix & Modal Detail)

### Perubahan

1. **Breadcrumb Consistency**
   - Breadcrumb di BrandPerformanceReport dan BrandHistoricalComparison sekarang konsisten:
     - Dashboard → Manajemen Brand → Laporan Performansi → Perbandingan Historis
   - Teks "Laporan Performa" diubah menjadi "Laporan Performansi" untuk konsistensi

2. **Modal Detail Brand**
   - Tombol "Detail" di tabel Laporan Performansi Brand sekarang membuka modal
   - Modal menampilkan informasi lengkap brand:
     - Total Paket Retur
     - Total Kerugian
     - Rata-rata Kerugian/Paket
     - Top Platform
     - Top Ekspedisi
     - Kategori
     - Tren Paket (%)
     - Tren Kerugian (%)

### File Diubah

| File | Perubahan |
|------|-----------|
| `frontend/src/components/dashboard/BrandPerformanceReport.tsx` | Breadcrumb konsisten + modal detail |
| `frontend/src/components/dashboard/BrandHistoricalComparison.tsx` | Breadcrumb konsisten |

### Build Status

```
✓ 2469 modules transformed.
✓ built in 2.75s
```

---

*Dokumen ini di-generate pada 2026-07-23*
*Updated: 2026-07-24 (timezone fix + PaketDetailModal + route fix)*

---

## Update 2026-07-24 (Timezone Fix — Asia/Jakarta + PaketDetailModal + Route Fix)

### Masalah

Semua halaman admin dan worker menampilkan tanggal/waktu berdasarkan timezone browser user. Kalau browser user tidak diset ke WIB, tanggal yang tampil bisa berbeda dari tanggal sebenarnya. Misalnya kalau browser user pakai UTC, tanggal akan tampil mundur 7 jam.

### Solusi

Buat utility central `frontend/src/utils/dateUtils.ts` yang **selalu pakai `timeZone: 'Asia/Jakarta'`** untuk semua formatter tanggal. Semua halaman (worker + admin) import dari utility ini.

### File Baru

| File | Deskripsi |
|------|-----------|
| `frontend/src/utils/dateUtils.ts` | Utility central date formatting — semua pakai `timeZone: 'Asia/Jakarta'` |
| `frontend/src/components/dashboard/PaketDetailModal.tsx` | Modal popup detail paket retur |

### File Diubah

| File | Perubahan |
|------|-----------|
| `frontend/src/views/worker/DateTab.tsx` | Local `formatDate` / `formatDateShort` → import dari `dateUtils` |
| `frontend/src/views/worker/EntryDetailSheet.tsx` | Local `formatDateTime` → import dari `dateUtils` |
| `frontend/src/components/dashboard/PaketDetailModal.tsx` | Local `formatDatetime` → import dari `dateUtils` |
| `frontend/src/components/dashboard/DashboardOverview.tsx` | Inline `toLocaleString` → `formatDatetime` dari `dateUtils` |
| `frontend/src/components/dashboard/PaketReturView.tsx` | Local `formatDatetime` / `formatDate` + inline `toLocaleTimeString` → import dari `dateUtils` |
| `frontend/src/components/dashboard/PlatformDetailView.tsx` | Local `formatDate` → import dari `dateUtils`; tombol "Lihat Detail" buka `PaketDetailModal` (fix route bug) |
| `frontend/src/components/dashboard/BrandPerformanceReport.tsx` | Local inline date formatter → `formatDateFromDate` dari `dateUtils` |
| `frontend/src/views/dashboard/index.ts` | Export `PaketDetailModal` |


### Bug Fix: Route Action → Worker

**Sebelum:** Klik "Lihat Detail" di tabel Associated Packages (halaman Platform Detail) → `navigate('/dashboard/paket/${p.id}')` → route tidak ada → redirect ke `/worker` ❌

**Sesudah:** Klik "Lihat Detail" → `setSelectedPaketId(p.id)` → muncul `PaketDetailModal` ✅

Modal menampilkan:
- Informasi Paket (ID, tanggal, status, kode toko, worker Tahap 1 & 2)
- Timeline (Tahap 1 selesai, Tahap 2 selesai, Synced)
- Ringkasan Kerugian (Produk / Ongkir / Total)
- Data Resi (nomor resi, brand, platform, ekspedisi, kota, foto isi paket)
- Daftar Produk (barcode, qty, harga, kerugian)

### Build Status

```
✓ 2471 modules transformed.
✓ built in 3.73s
```

---

## Update 2026-07-24 (Platform Stats - Math.random() Fix)

### Masalah

Setiap kali halaman Manajemen Platform di-render ulang, angka "Total Retur" dan "Trend" di platform card berubah-ubah karena menggunakan `Math.random()` sebagai placeholder.

### Solusi

Enhance `DashboardAnalyticsService::getPlatformDistribution()` untuk menyertakan data trend per platform:
- `trend_percentage`: Perubahan persentase paket retur vs bulan lalu
- `trend_direction`: `up` | `down` | `stable`

Frontend `EnumMasterView.tsx` sekarang fetch dari API dan tampilkan data real.

### File Diubah

| File | Perubahan |
|------|-----------|
| `backend/app/Services/DashboardAnalyticsService.php` | Tambahkan query trend vs bulan lalu, return `platform_slug`, `platform_logo_url` |
| `frontend/src/types/index.ts` | Update `PlatformDistributionItem` type dengan `trend_percentage` dan `trend_direction` |
| `frontend/src/components/dashboard/EnumMasterView.tsx` | Fetch `getPlatformDistribution()` API, display real data |

### API Response Changes

```json
{
  "data": [
    {
      "platform_id": 1,
      "platform_nama": "Shopee",
      "platform_slug": "shopee",
      "platform_logo_url": "/logos/shopee.png",
      "paket_count": 358,
      "total_kerugian": 12500000,
      "trend_percentage": 13.6,
      "trend_direction": "up"
    }
  ]
}
```

### Build Status

```
✓ 2469 modules transformed.
✓ built in 2.66s
```

---

## Update 2026-07-24 (Filter Controls — MasterProduk + OngkirKota)

### MasterProdukView

- Dead "Kategori" filter button dihapus, ganti **dropdown Kategori** (nama brand)
- Filter client-side — reload table saat kategori berubah

### OngkirKotaView

- Dead "Filter" button dihapus, ganti **dropdown Zona** (dinamik dari data) + **dropdown Status** (Aktif/Nonaktif)
- Filter client-side — reload table saat filter berubah

### Build Status

```
✓ 2471 modules transformed.
✓ built in 2.38s
```
