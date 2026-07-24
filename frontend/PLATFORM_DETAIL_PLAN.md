# Platform Detail Page - Implementation Plan

## Context
Membuat halaman detail platform di dashboard admin yang menampilkan statistik dan paket-paket yang terkait dengan platform tersebut.

**Reference:** Mockup dari Figma/mobile preview menunjukkan layout dengan:
- Profile card (logo, nama, badge)
- Stats cards (total retur, rata-rata per hari, trend)
- Bar chart trend bulanan (filterable)
- Table paket dengan pagination

## Goals
1. Backend: Endpoint `/api/platforms/{id}/detail` untuk stats per platform
2. Frontend: Halaman `PlatformDetailView` dengan layout lengkap
3. Integration: Tombol "Detail" di `PlatformView` membuka halaman baru
4. Data real: Semua stats dan table mengambil dari database (bukan Math.random())

## Decisions
| # | Decision | Value |
|---|----------|-------|
| 1 | Route | `/dashboard/platforms/:id` |
| 2 | Trend Chart | Filterable (daily/weekly/monthly) |
| 3 | Table Columns | Paket ID, Brand, Tanggal, Kerugikan, Status, Action |
| 4 | View Detail Paket | Buka modal existing |

## Todo List

### Backend
- [x] 1. Tambah method `getPlatformDetail(platformId, period)` di DashboardAnalyticsService
- [x] 2. Tambah endpoint `GET /api/dashboard/platform/{id}/detail` di routes
- [x] 3. Test endpoint dengan curl/browser

### Frontend
- [x] 4. Buat `PlatformDetailView.tsx` (layout shell + breadcrumb)
- [x] 5. Buat `PlatformProfileCard.tsx` (logo + info) - integrated in PlatformDetailView
- [x] 6. Buat `PlatformStatsCards.tsx` (3 stat cards) - integrated in PlatformDetailView
- [x] 7. Buat `PlatformTrendChart.tsx` (bar chart, filterable) - integrated in PlatformDetailView
- [x] 8. Buat `PlatformPaketTable.tsx` (table + pagination) - integrated in PlatformDetailView
- [x] 9. Update `App.tsx` dengan route baru
- [x] 10. Update `PlatformView` - tambah button Detail (BarChart icon)

### Testing & Build
- [x] 11. Build frontend - SUCCESS
- [ ] 12. Test manual - halaman bisa diakses
- [ ] 13. Test manual - data tampil dengan benar

## API Contract

### Endpoint: `GET /api/dashboard/platform/{id}/detail`

**Query Parameters:**
- `period`: `daily` | `weekly` | `monthly` (default: `monthly`)

**Response:**
```json
{
  "success": true,
  "platform": {
    "id": 1,
    "nama": "Shopee",
    "slug": "shopee",
    "logo_url": "https://..."
  },
  "stats": {
    "total_paket": 1402,
    "total_kerugian": 50000000,
    "avg_per_hari": 46.7,
    "trend_percentage": 12.5,
    "trend_direction": "up"
  },
  "trend": [
    {"period_label": "Jan 2026", "count": 124, "kerugian": 5000000},
    {"period_label": "Feb 2026", "count": 185, "kerugian": 7500000}
  ]
}
```

## File Changes

### Backend
```
backend/app/Services/DashboardAnalyticsService.php    - ADD getPlatformDetail method
backend/app/Http/Controllers/Api/Dashboard/DashboardController.php - ADD platformDetail method
backend/routes/api.php                            - ADD route GET /dashboard/platform/{id}/detail
```

### Frontend
```
frontend/src/components/dashboard/PlatformDetailView.tsx    - NEW (main page component)
frontend/src/services/dashboardApi.ts             - ADD getPlatformDetail function + types
frontend/src/App.tsx                              - ADD route /dashboard/platforms/:platformId
frontend/src/views/dashboard/index.ts               - EXPORT PlatformDetailView
frontend/src/components/dashboard/EnumMasterView.tsx - ADD navigate + Detail button
```

## Status
- [x] Backend implementation complete
- [x] Frontend implementation complete
- [x] Build successful
- [ ] Manual testing pending
