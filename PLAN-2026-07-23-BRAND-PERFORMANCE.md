# PLAN-2026-07-23-BRAND-PERFORMANCE

## Plan: Update Laporan Performansi Brand

Tanggal: 2026-07-23

---

## Ringkasan

Update **Laporan Performansi Brand** (`BrandPerformanceReport.tsx`) untuk:
1. **Replace mock data** → koneksi ke database via API endpoint baru
2. **Sesuaikan metric** dengan data yang tersedia di schema (tidak ada return rate, alasan retur, dll.)
3. **Translate semua teks** ke Bahasa Indonesia (banyak teks masih campur EN/ID)
4. **Update BrandHistoricalComparison** — replace mock data → API + translate

---

## Apa yang Tidak Bisa Ditampilkan (dihapus/diganti)

| Original | Alasan | Gantinya |
|----------|--------|----------|
| Return Rate (%) | Tidak ada field `total_orders_shipped` | **Total Paket Retur** |
| Top Return Category | Tidak ada kolom kategori produk retur | **Kategori Brand** (dari `enum_brand.kategori`) |
| Top Return Reason | Tidak ada kolom alasan retur | **Breakdown Ekspedisi** (ekspedisi dengan paket terbanyak) |
| Average Processing Time | Tidak ada timestamp processing duration | **Avg Kerugian per Paket** |

---

## Data yang Ditampilkan (sesuai schema)

### Summary Cards (4 metric cards)

| Card | Data | Sumber |
|------|------|--------|
| Total Paket Retur | `total_paket` | Count `paket_retur` via `data_resi.brand_id` |
| Total Kerugian | `total_kerugian` (Rp) | Sum `paket_retur.total_kerugian` |
| Avg Kerugian per Paket | `total_kerugian / total_paket` | Computed |
| Trend vs Bulan Lalu | `trend_paket_percent` (%) | Bandingkan bulan ini vs bulan lalu |

### Bar Chart (Top 5 Brand)
- X: Brand name
- Y: Paket count
- Data: Top 5 brand by volume

### Donut Chart (Breakdown)
- Ganti "Primary Reasons for Returns" → **Breakdown Ekspedisi**
- Data: Top ekspedisi by paket count

### Detailed Table

| Kolom | Sumber |
|-------|--------|
| Brand Name | `enum_brand.nama` |
| Kategori | `enum_brand.kategori` |
| Total Paket | Count paket per brand |
| Total Kerugian | Sum `total_kerugian` |
| Avg/Paket | `total_kerugian / total_paket` |
| Top Platform | Platform dengan paket terbanyak |
| Top Ekspedisi | Ekspedisi dengan paket terbanyak |
| Trend Paket | `% perubahan vs bulan lalu` |
| Trend Kerugian | `% perubahan kerugian vs bulan lalu` |

---

## File yang Akan Dibuat/Diubah

### Backend

| File | Aksi | Deskripsi |
|------|------|-----------|
| `backend/app/Http/Controllers/Api/Dashboard/BrandPerformanceController.php` | **BARU** | Controller untuk endpoint brand performance |
| `backend/app/Services/BrandPerformanceService.php` | **BARU** | Service untuk aggregasi query brand performance |
| `backend/routes/api.php` | UBAH | Tambah route `GET /dashboard/brand-performance` |
| `backend/tests/Feature/Api/BrandPerformanceApiTest.php` | **BARU** | Test untuk endpoint brand performance |

### Frontend

| File | Aksi | Deskripsi |
|------|------|-----------|
| `frontend/src/types/index.ts` | UBAH | Tambahkan type `BrandPerformanceResponse` |
| `frontend/src/services/dashboardApi.ts` | UBAH | Tambahkan function `getBrandPerformance()` |
| `frontend/src/components/dashboard/BrandPerformanceReport.tsx` | UBAH | Replace mock → API + translate EN→ID |
| `frontend/src/components/dashboard/BrandHistoricalComparison.tsx` | UBAH | Replace mock → API + translate EN→ID |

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
    { "nama": "J&T Express", "paket_count": 580, "percentage": 42 }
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

## Perubahan Teks EN→ID (BrandPerformanceReport)

| Sebelum | Sesudah |
|---------|---------|
| "Brand Performance Report" | "Laporan Performansi Brand" |
| "Brand List" | "Daftar Brand" |
| "Analisis data pengembalian produk untuk efisiensi operasional." | *(sama)* |
| "Export Detailed Report" | "Ekspor Laporan Detail" |
| "Return Rate (%)" | "Total Paket Retur" |
| "Top Return Category" | "Total Kerugian" |
| "Avg. Processing Time" | "Rata-rata Kerugian per Paket" |
| "Loss Prevention (ROI)" | "Tren vs Bulan Lalu" |
| "Top 5 Brands by Return Volume" | "Top 5 Brand berdasarkan Volume Retur" |
| "Primary Reasons for Returns" | "Breakdown Ekspedisi" |
| "Detailed Brand Performance" | "Detail Performa Brand" |
| "Brand Name" | "Nama Brand" |
| "Total Returns" | "Total Paket" |
| "Return Rate (%)" | "Tingkat Retur (%)" |
| "Top Return Reason" | "Alasan Retur Terbanyak" |
| "Change (vs Last Month)" | "Perubahan (vs Bulan Lalu)" |
| "Action" | "Aksi" |
| "Details" | "Detail" |
| "Search brand..." | "Cari brand..." |
| "Tidak ada brand yang cocok dengan pencarian." | *(sama)* |
| "Showing X-Y of Z brands" | "Menampilkan X-Y dari Z brand" |
| "Lihat Perbandingan Brand Historis Lengkap" | *(sama)* |

---

## Checklist Setelah Selesai

### Backend
- [ ] `BrandPerformanceService.php` dibuat dan query berfungsi
- [ ] `BrandPerformanceController.php` dibuat dan route注册
- [ ] Route `/api/dashboard/brand-performance` accessible via authenticated request
- [ ] Test `BrandPerformanceApiTest.php` dibuat dan passing

### Frontend
- [ ] Type `BrandPerformanceResponse` ditambahkan di `types/index.ts`
- [ ] Function `getBrandPerformance()` ditambahkan di `dashboardApi.ts`
- [ ] `BrandPerformanceReport.tsx` menggunakan API, bukan mock data
- [ ] Semua teks di `BrandPerformanceReport.tsx` dalam Bahasa Indonesia
- [ ] `BrandHistoricalComparison.tsx` menggunakan API, bukan mock data
- [ ] Semua teks di `BrandHistoricalComparison.tsx` dalam Bahasa Indonesia
- [ ] UI menampilkan data yang benar dari database

### Verification
- [ ] Page load tanpa error
- [ ] Data yang ditampilkan sesuai dengan data di database
- [ ] Tidak ada teks Bahasa Inggris yang tersisa
- [ ] Layout tetap sama (4 metric cards, bar chart, donut chart, table)

---

## Estimasi Effort

- Backend (Service + Controller + Route): ~1-2 jam
- Frontend (Type + API function): ~30 menit
- Frontend (Component refactor): ~2-3 jam
- Testing: ~1 jam

---

*Dokumen ini dibuat pada 2026-07-23*
