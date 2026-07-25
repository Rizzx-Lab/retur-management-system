# FEATURE_EKSPRESI_DETAIL.md

> Dokumentasi feature: Ekspedisi Detail Page + Platform Detail Page Fix

**Tanggal:** 2026-07-24
**Status:** ✅ Completed

---

## 1. Ringkasan

Feature ini mencakup:
1. **Fix PlatformDetailView** - Mengubah semua teks bahasa Inggris ke Bahasa Indonesia
2. **Create EkspedisiDetailView** - Halaman detail ekspedisi baru dengan layout yang sama dengan PlatformDetailView

---

## 2. Perubahan Files

### Backend (Laravel)

| File | Perubahan |
|------|----------|
| `app/Services/DashboardAnalyticsService.php` | Tambah method `getEkspedisiDetail()` |
| `app/Http/Controllers/Api/Dashboard/DashboardController.php` | Tambah method `ekspedisiDetail()` |
| `routes/api.php` | Tambah route `GET /dashboard/ekspedisi/{id}/detail` |

### Frontend (React/TypeScript)

| File | Perubahan |
|------|----------|
| `services/dashboardApi.ts` | Tambah type `EkspedisiDetailResponse` + function `getEkspedisiDetail()` |
| `components/dashboard/EkspedisiDetailView.tsx` | **BARU** - Halaman detail ekspedisi |
| `views/dashboard/index.ts` | Export `EkspedisiDetailView` |
| `App.tsx` | Tambah route `/dashboard/ekspedisi/:ekspedisiId` |
| `components/dashboard/EnumMasterView.tsx` | Tambah link navigasi ke detail dari list |
| `components/dashboard/PlatformDetailView.tsx` | Fix bahasa Indonesia (teks Inggris → Indonesia) |

---

## 3. API Specification

### GET /api/dashboard/ekspedisi/{id}/detail

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | string | `monthly` | `daily`, `weekly`, atau `monthly` |

**Response:**
```json
{
  "success": true,
  "ekspedisi": {
    "id": 1,
    "nama": "JNE Express",
    "slug": "jne"
  },
  "stats": {
    "total_paket": 150,
    "total_kerugian": 2500000,
    "avg_per_hari": 5.2,
    "trend_percentage": 12.5,
    "trend_direction": "up"
  },
  "trend": [
    { "period_label": "Jun 2026", "count": 45, "kerugian": 750000 },
    { "period_label": "Jul 2026", "count": 50, "kerugian": 820000 }
  ]
}
```

**Error Response (404):**
```json
{
  "success": false,
  "message": "Ekspedisi tidak ditemukan."
}
```

---

## 4. UI Specification

### Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│ [←] Daftar Ekspedisi /Nama Ekspedisi Detail            │
├─────────────────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────┐                │
│ │  🚚      │ │ Total    │ │ Rata-rata│  ← Bento Grid  │
│ │  Logo    │ │ Retur    │ │ Retur/Hari               │
│ │  Nama    │ │ 150      │ │ 5.2                       │
│ └──────────┘ └──────────┘ └──────────┘                │
├─────────────────────────────────────────────────────────┤
│ Tren Volume Retur              [Harian][Mingguan][Bulanan]│
│ ┌─────────────────────────────────────────────────────┐ │
│ │              Bar Chart (6 bulan terakhir)            │ │
│ └─────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────┤
│ Daftar Paket                           [Cari ID paket...] │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ ID Paket │ Brand │ Tanggal │ Kerugian │ Status │  │ │
│ ├─────────────────────────────────────────────────────┤ │
│ │ #abc1234 │ Yummy │ 24 Jul  │ Rp 25rb │ Tahap2 │  │ │
│ └─────────────────────────────────────────────────────┘ │
│ Menampilkan X dari Y data              [< 1 2 3 >]         │
└─────────────────────────────────────────────────────────┘
```

### Components

| Component | Description |
|-----------|-------------|
| `EkspedisiDetailView` | Main container component |
| `StatusBadge` | Badge untuk status paket (Draft, Tahap 1, Tahap 2, Synced) |
| `PaketDetailModal` | Modal popup untuk lihat detail paket (reusable, dari PaketDetailModal.tsx) |

### Features

1. **Bento Grid Header** - 3 cards: Profile, Total Retur, Rata-rata/Hari
2. **Trend Chart** - Bar chart dengan filter period (Harian/Mingguan/Bulanan)
3. **Paket Table** - Tabel dengan pagination dan search
4. **Detail Modal** - Popup untuk lihat detail paket

---

## 5. Fix PlatformDetailView - Bahasa Indonesia

### Teks yang Diubah

| Sebelum (English) | Sesudah (Indonesia) |
|-------------------|---------------------|
| Expedition List | Daftar Platform |
| Platform Detail | Detail Platform |
| Active Partner | Partner Aktif |
| Return Volume Trend | Tren Volume Retur |
| Associated Packages | Daftar Paket |
| Filter by ID... | Cari ID paket... |
| Package ID | ID Paket |
| Showing X of Y entries | Menampilkan X dari Y data |

---

## 6. Routing

### Routes

| Route | Component | Description |
|-------|-----------|-------------|
| `/dashboard/ekspedisi` | `EkspedisiView` | List semua ekspedisi |
| `/dashboard/ekspedisi/:ekspedisiId` | `EkspedisiDetailView` | Detail satu ekspedisi |

### Navigation Flow

1. Dashboard → Sidebar "Ekspedisi" → List View
2. List View → Click "Detail" button (mata) → Detail View
3. Detail View → Breadcrumb "Daftar Ekspedisi" → Kembali ke List

---

## 7. Notes

- Halaman ini mengikuti pattern yang sama dengan `PlatformDetailView` untuk konsistensi UI
- API endpoint mirip dengan `platformDetail` tapi untuk `enum_ekspedisi` table
- Paket list difilter berdasarkan `ekspedisi_id` dari `data_resi`
- Chart menggunakan library `recharts`

---

## 8. Screenshot (Preview)

```
┌─────────────────────────────────────────────────────────────────┐
│ ← Daftar Ekspedisi / JNE Express Detail                        │
├─────────────────────────────────────────────────────────────────┤
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────┐ │
│ │      🚚         │ │ Total Retur      │ │ Rata-rata Retur/Hari│
│ │   JNE Express   │ │     150         │ │       5.2           │
│ │  [Partner Aktif] │ │ Rp 25.000.000   │ │ Paket per hari      │
│ └─────────────────┘ └─────────────────┘ └─────────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│ Tren Volume Retur                    [Harian] [Mingguan] [Bulanan]│
│ ▓▓▓▓▓▓▓▓▓▓▓                                                │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                                      │
├─────────────────────────────────────────────────────────────────┤
│ Daftar Paket                                    [Cari ID paket...]│
│ ┌──────────────────────────────────────────────────────────────┐│
│ │ ID PAKET │ BRAND    │ TANGGAL    │ KERUGIAN │ STATUS      │││
│ ├──────────────────────────────────────────────────────────────┤│
│ │ #abc1234 │ Yummys   │ 24 Jul 2026│ Rp 25rb  │ [Tahap 2]  │││
│ │ #def5678 │ Baby Co  │ 23 Jul 2026│ Rp 15rb  │ [Synced]    │││
│ └──────────────────────────────────────────────────────────────┘│
│ Menampilkan 2 dari 150 data                      [< 1 2 3 >]   │
└─────────────────────────────────────────────────────────────────┘
```

---

*Document created: 2026-07-24*
