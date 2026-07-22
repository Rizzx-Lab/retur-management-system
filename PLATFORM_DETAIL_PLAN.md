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
| 3 | Table Columns | Paket ID, Brand, Tanggal, Kerugian, Status, Action |
| 4 | View Detail Paket | Buka modal existing |

## Todo List

### Backend
- [ ] 1. Tambah method `getPlatformDetail(platformId, period)` di DashboardAnalyticsService
- [ ] 2. Tambah endpoint `GET /api/platforms/{id}/detail` di routes
- [ ] 3. Test endpoint dengan curl/browser

### Frontend
- [ ] 4. Buat `PlatformDetailView.tsx` (layout shell + breadcrumb)
- [ ] 5. Buat `PlatformProfileCard.tsx` (logo + info)
- [ ] 6. Buat `PlatformStatsCards.tsx` (3 stat cards)
- [ ] 7. Buat `PlatformTrendChart.tsx` (bar chart, filterable)
- [ ] 8. Buat `PlatformPaketTable.tsx` (table + pagination)
- [ ] 9. Update `App.tsx` dengan route baru
- [ ] 10. Update `PlatformView.tsx` - tambah button Detail

### Testing & Build
- [ ] 11. Build frontend - harus success
- [ ] 12. Test manual - halaman bisa diakses
- [ ] 13. Test manual - data tampil dengan benar

## API Contract

### Endpoint: `GET /api/platforms/{id}/detail`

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
backend/app/Services/DashboardAnalyticsService.php
backend/routes/api.php
```

### Frontend
```
frontend/src/components/dashboard/PlatformDetailView.tsx (NEW)
frontend/src/components/dashboard/PlatformProfileCard.tsx (NEW)
frontend/src/components/dashboard/PlatformStatsCards.tsx (NEW)
frontend/src/components/dashboard/PlatformTrendChart.tsx (NEW)
frontend/src/components/dashboard/PlatformPaketTable.tsx (NEW)
frontend/src/App.tsx (UPDATE)
frontend/src/views/worker/PlatformView.tsx (UPDATE) - note: actually in EnumMasterView.tsx
```
