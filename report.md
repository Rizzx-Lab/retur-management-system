# Report — Worker PWA UI Implementation (Worker Shell + Tabs)

**Tanggal:** 2026-07-04
**Status:** Implementasi UI frontend selesai, **backend endpoints belum terimplementasi**

---

## 1. Ringkasan Perubahan (Frontend — dari session sebelumnya)

### Files Baru

| File | Deskripsi |
|---|---|
| `frontend/src/views/worker/WorkerShell.tsx` | Layout shell dengan 3-tab bottom nav. Tab Date & Recent render di dalam shell; tab Scan navigasi ke `/worker/scan` (full-screen). |
| `frontend/src/views/worker/DateTab.tsx` | Timeline aktivitas per jam. Header: tanggal + total paket + prev/next day. Rows per jam (06:00–22:00). Chip per paket (shipping type + jam). Tap chip → `EntryDetailSheet`. Read-only. |
| `frontend/src/views/worker/RecentDataTab.tsx` | List entri 24 jam terakhir. Card per entri (no resi, kurir·kode toko·waktu). 3 action button: Detail / Edit / Delete (optimistic UI). Delete dengan konfirmasi modal. Empty state dengan CTA ke Scan. |
| `frontend/src/views/worker/EntryDetailSheet.tsx` | Bottom sheet read-only untuk detail paket. Dipakai bersama DateTab dan RecentDataTab. Tombol Edit → navigate ke `/worker/review/:id`. |

### Files Modifikasi (Frontend)

| File | Perubahan |
|---|---|
| `frontend/src/App.tsx` | Root redirect `/` → `/worker`. Routing baru: `/worker` (shell) dengan nested routes `date` & `recent`. Routes scan flow (`/scan`, `/review/:id`, `/foto/:id`, `/manual`, `/produk/*`) tetap standalone tanpa shell. |
| `frontend/src/services/resiApi.ts` | Tambah `getRecentEntries()`, `getDailyStats(date)`, `deletePaket(paketId)`. Semua dengan graceful fallback: jika endpoint belum ada, return empty response (bukan error). |
| `frontend/src/types/index.ts` | Tambah `RecentEntry`, `RecentEntriesResponse`, `DailyStatsResponse`, `HourlyBucket`. |
| `frontend/src/views/worker/FotoIsiPaket.tsx` | Post-save redirect: `navigate('/worker/scan')` → `navigate('/worker/recent')`. Sesuai requirement Section 4b: "redirect back to the Recent data tab". |
| `frontend/src/views/worker/ResiReview.tsx` | "Batal" button: `navigate('/worker/scan')` → `navigate('/worker/recent')`. |
| `frontend/src/views/worker/ResiScan.tsx` | "Batal" button: `navigate('/worker/scan')` → `navigate('/worker/recent')`. |
| `frontend/src/views/worker/index.ts` | Export `WorkerShell`, `DateTab`, `RecentDataTab`, `EntryDetailSheet`. |
| `frontend/src/index.css` | Tambah ~300 baris CSS: `.worker-shell`, `.worker-nav`, `.date-tab`, `.recent-tab`, `.recent-card`, `.entry-detail-sheet`, skeleton states (`.skeleton-line`, `.skeleton-chip`), shimmer animation. |

---

## 2. Backend Implementation (Session Ini)

### Files Baru

| File | Deskripsi |
|---|---|
| `backend/tests/Feature/Api/WorkerRecentApiTest.php` | 12 test cases covering all 3 endpoints. Uses `RefreshDatabase` trait. |

### Files Modifikasi

| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/Api/Resi/ResiController.php` | Tambah 3 method: `recent()`, `dailyStats()`, `destroy()`. Tambah 2 private helper: `formatRecentEntry()` dan `emptyHourlyBuckets()`. Tambah `use Illuminate\Http\Request;`. |
| `backend/routes/api.php` | Tambah 3 route: `GET /api/resi/recent`, `GET /api/resi/daily-stats`, `DELETE /api/resi/{paketId}`. Route `DELETE` dideklarasikan SEBELUM `GET /{paketId}` untuk menghindari conflict (Laravel match berdasarkan urutan). |

### Exact Response Shapes

**`GET /api/resi/recent`**
```json
{
  "success": true,
  "entries": [
    {
      "paket_retur_id": "uuid",
      "tanggal": "2026-07-04T09:15:00+07:00",
      "jenis_shipping": { "value": "ECO" },
      "nomor_resi": "JT123456789",
      "kode_toko": "M1",
      "ekspedisi": { "value": "J&T" },
      "platform": { "value": "Shopee" },
      "brand": { "value": "Yummy's Mom n Babe" },
      "status": "tahap1_completed",
      "tahap1_selesai": true,
      "tahap2_selesai": false,
      "worker_tahap1": "Fariz"
    }
  ],
  "total": 1
}
```

**`GET /api/resi/daily-stats?date=2026-07-04`**
```json
{
  "success": true,
  "date": "2026-07-04",
  "total": 3,
  "buckets": [
    { "hour": 0, "count": 0, "entries": [] },
    { "hour": 1, "count": 0, "entries": [] },
    ...
    { "hour": 9, "count": 2, "entries": [/* RecentEntry objects */] },
    ...
    { "hour": 23, "count": 0, "entries": [] }
  ]
}
```
> **Design decision:** Semua 24 jam (0–23) selalu diinclude dalam response, meskipun kosong. Ini menjaga response shape stabil untuk frontend.

**`DELETE /api/resi/{paketId}`**
```json
// Success
{ "success": true, "message": "Paket berhasil dihapus." }

// Paket tidak ditemukan
{ "success": false, "message": "Paket tidak ditemukan." }
```
> HTTP status: selalu 200 (bukan 404 untuk not-found — graceful JSON response).

---

## 3. Open Questions — Decisions

### Q1: Soft delete atau hard delete?

**Jawaban: Hard delete.**

Alasan:
- Tidak ada kolom `deleted_at` atau trait `SoftDeletes` di `PaketRetur` — struktur database tidak perlu diubah.
- Tidak ada kebutuhan audit trail yang teridentifikasi dari konteks.
- Sheets sync adalah proses async background (per context.md Section 7) — jika baris sudah tersinkron ke Sheets lalu di-hard-delete dari DB, baris di Sheets tetap ada. Ini adalah masalah reconciliation untuk layer sync (bisa ditangani di prompt Sheets sync yang akan datang), bukan tanggung jawab endpoint delete ini.

**Implikasi:** Jika suatu saat perlu audit trail, akan perlu migrasi untuk menambahkan soft delete. Konfirmasi dengan user jika ini akan jadi requirement.

### Q2: Hour dengan zero entries — include atau omit dari response?

**Jawaban: Include (selalu semua 24 jam).**

Alasan: Frontend (`DateTab.tsx`) sudah me-render 24 baris jam regardless — jika sebuah jam kosong, tampilkan teks "belum ada input". Jika kita omit jam kosong dari response, frontend harus handle missing hours, yang menambah kompleksitas. Include-all menjaga response shape stabil dan frontend tetap sederhana.

---

## 4. Test Results

```
✅ 74 tests passed (297 assertions)
   12 dari WorkerRecentApiTest — baru di session ini
   62 dari suite existing — tidak ada yang regress

WorkerRecentApiTest — semua 12 test case PASS:
  ✅ T1:  recent — returns entries within 24h
  ✅ T2:  recent — entry exactly at 24h boundary is excluded
  ✅ T3:  recent — entry older than 24h is excluded
  ✅ T4:  recent — empty list when no entries (not an error)
  ✅ T5:  recent — returns entries in newest-first order
  ✅ T6:  daily-stats — correct grouping per hour
  ✅ T7:  daily-stats — correct total count for the day
  ✅ T8:  daily-stats — invalid/malformed date handled gracefully (no crash)
  ✅ T9:  daily-stats — date with zero entries returns valid empty response
  ✅ T10: delete — existing ID returns { success: true }
  ✅ T11: delete — deleted entry no longer appears in recent
  ✅ T12: delete — non-existent ID returns { success: false, message } without 404
```

**Catatan fix selama development:**
- T2 boundary fix: query `tanggal >= $cutoff` → `tanggal > $cutoff` (strict `>` : entry di exactly 24h boundary excluded)
- T8 assertion fix: `array_fill()` diganti dengan helper `emptyBuckets()` yang generate jam 0–23 dengan benar
- Unique constraint fix: `DatabaseMigrations` + `setUp()` caching model instance tidak cocok (DB fresh per test tapi instance stale). Solution: `RefreshDatabase` + factory per-call.

---

## 5. Build Status

**Frontend:**
```
npm run build  ✅ passed
TypeScript:   ✅ 0 errors
Vite build:    ✅ 2.77s
PWA generated: ✅ sw.js, manifest.webmanifest
```

**Backend:**
```
php artisan test  ✅ 74 passed (297 assertions, 15.71s)
```

---

## 6. Interruptions / Blocker Pengembangan

### 6.1 ✅ RESOLVED — Backend Endpoints

Semua 3 endpoint sudah implemented dan passing test:
- ✅ `GET /api/resi/recent`
- ✅ `GET /api/resi/daily-stats?date=`
- ✅ `DELETE /api/resi/{paketId}`

### 6.2 🔴 Context.md — Pending Manual Setup Belum Selesai

| Item | Status | Needed For |
|---|---|---|
| `GEMINI_API_KEY` di `backend/.env` | ❌ NOT DONE | Scan resi (Tahap 1) — tidak block UI tabs ini |
| Real sample resi di `/samples/resi/` | ❌ NOT DONE | Validasi akurasi OCR |

**TIDAK blocking** untuk implementasi ini karena graceful degradation sudah handle.

---

## 7. Decisions Desain yang Sudah Di-lock

| Keputusan | Alasan |
|---|---|
| Date Tab sebagai default landing (bukan Scan) | Per Section 1.5 prompt |
| Redirect post-save → Recent data tab | Per Section 4b prompt |
| Shell TIDAK membungkus scan flow pages | Multi-step linear flow — bottom nav tidak relevan |
| DELETE route sebelum GET route | Laravel routes match by declaration order |
| Hard delete (bukan soft delete) | Tidak ada soft delete infrastructure; Sheets sync reconciliation di separate concern |
| All 24 hours included in daily-stats response | Frontend expects stable shape, simpler to render empty "no input" text |
| Strict `>` untuk 24h cutoff | Entry di exactly 24h boundary harus excluded per T2 |

---

## 8. Hal yang Belum Diformalisasi (Section 5 Prompt)

| Item | Status | Action Needed |
|---|---|---|
| Mekanisme "entries > 24h" | ✅ Pure timestamp query (`tanggal > now()-24h`), bukan status field | Konfirmasi: apakah perlu status field untuk audit trail? |
| Detail — modal vs bottom sheet | ✅ Bottom sheet sudah diimplementasi | Konfirmasi: apakah cukup atau perlu full page? |
| Date tab — jump-to-date picker | Chevron navigation saja | Konfirmasi: perlu date picker atau cukup? |
| Sheets reconciliation setelah hard delete | Not yet needed — Sheets sync prompt belum ada | Akan ditangani di prompt Sheets sync |

---

## 9. Routemap — Worker UI (Lengkap)

```
/                          → redirect → /worker
/worker                    → WorkerShell (DateTab default)
/worker/date              → DateTab
/worker/recent            → RecentDataTab
/worker/scan              → ResiScan (standalone, full-screen)
                               → post-save: redirect → /worker/recent
/worker/review/:paketId   → ResiReview (standalone, full-screen)
                               → Batal: → /worker/recent
/worker/foto/:paketId     → FotoIsiPaket (standalone, full-screen)
                               → post-save: redirect → /worker/recent
/worker/manual            → ManualEntry (standalone, full-screen)
                               → Batal: → /worker/recent
/worker/produk/scan/:paketId            → ProdukScan
/worker/produk/ringkasan/:paketId        → ProdukRingkasan
/dashboard                → DashboardLayout + nested routes
```

**Backend API yang sudah implemented:**
```
GET  /api/resi/recent         ✅ WorkerRecentApiTest T1-T5
GET  /api/resi/daily-stats    ✅ WorkerRecentApiTest T6-T9
DELETE /api/resi/{paketId}    ✅ WorkerRecentApiTest T10-T12
```

---

## 10. Next Steps

1. **[🟡 Request Konfirmasi]**
   - Date Tab: perlu date picker atau cukup chevron navigation?
   - Detail: bottom sheet atau full page?
   - Sheets reconciliation: jika baris sudah sync ke Sheets lalu di-hard-delete, perlu怎么处理? (akan relevant di prompt Sheets sync)

2. **[🟢 Bisa kapan saja]**
   - Add `VITE_API_BASE_URL` env var untuk staging/production URL
   - Konfigurasi PWA manifest untuk name/icon
   - Bundle size optimization (lazy load tabs)
   - Implement Sheets sync dengan reconciliation logic
