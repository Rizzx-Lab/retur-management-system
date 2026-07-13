# Changelog — 2026-07-13

## Ringkasan

Hari ini dilakukan refactoring besar pada alur kerja **Tahap 1 (Scan Resi)** di sisi frontend. Alur sebelumnya terdiri dari 3 halaman terpisah yang saling bergantian — sekarang digabung menjadi **1 halaman alur menyatu** agar lebih sesuai dengan alur kerja asli worker di lapangan.

---

## File yang Diubah

| File | Jenis Perubahan | Baris |
|------|----------------|-------|
| `frontend/src/views/worker/ResiScan.tsx` | Refactoring besar (3 halaman → 1 halaman) | +717 / -89 |
| `frontend/src/index.css` | Penambahan styling | +780 |
| `frontend/src/services/resiApi.ts` | Penambahan field baru | +5 |
| `frontend/src/views/worker/DateTab.tsx` | Minor fix | -1 |
| `frontend/src/views/worker/RecentDataTab.tsx` | Minor update | +7 / -2 |
| `frontend/src/views/worker/ResiReview.tsx` | Minor update | -2 |
| `frontend/src/views/worker/WorkerShell.tsx` | Minor update | -2 |
| `frontend/src/components/dashboard/EnumMasterView.tsx` | Minor fix | +1 / -1 |

**Total: +1.389 baris ditambahkan, -127 baris dihapus**

---

## Detail Perubahan

### 1. ResiScan.tsx — Refactoring Alur Menyatu

#### Sebelum (3 halaman terpisah)
```
ResiScan.tsx  →  ResiReview.tsx  →  FotoIsiPaket.tsx
(pilih tanggal)  (review hasil OCR)  (foto isi paket)
```

#### Sesudah (1 halaman alur tunggal)
```
ResiScan.tsx (3 langkah dalam 1 halaman)
├── Langkah 1: Kamera aktif → worker foto resi
├── Langkah 2: Foto diupload + OCR → hasil muncul di BAWAH kamera, langsung dikoreksi
├── Langkah 3: Foto isi paket (di bawah form review)
└── Submit: "Simpan & Lanjut" → kirim semua sekaligus → navigate ke /worker/recent
```

#### Perubahan Teknis

**Imports & State:**
- Tambah `useRef`, `useEffect` — untuk kamera live streaming
- Tambah banyak API call functions: `getPaketDetail`, `correctResi`, `completeTahap1`, `getJenisShippingOptions`, `getEkspedisiOptions`, `getPlatformOptions`, `getBrandOptions`
- Tambah `FieldInput`, `DropdownField` components
- State baru: `capturedImageUrl`, semua field koreksi (`jenisShipping`, `kodeTransit`, `nomorResi`, `brand`, `platform`, `ekspedisi`, `namaPengirim`, `kotaPengirim`, `namaPenerima`, `kotaPenerima`, `kotaPelanggan`)
- State enum options: `jenisShippingOptions`, `ekspedisiOptions`, `platformOptions`, `brandOptions`
- State foto isi paket: `fotoIsiPaketFile`, `fotoIsiPaketPreviewUrl`

**State Machine (ScanState):**
```typescript
// Sebelum:
type ScanState = 'idle' | 'resizing' | 'uploading' | 'success' | 'error' | 'not-configured';

// Sesudah:
type ScanState =
  | 'idle'
  | 'camera-active'    // kamera live streaming aktif
  | 'resizing'
  | 'uploading'
  | 'reviewing'        // hasil OCR tampil, worker koreksi + foto isi paket
  | 'submitting'       // submit semua data
  | 'success'
  | 'not-configured'
  | 'error';
```

**Fitur Baru:**

1. **Kamera Live Streaming**
   - Pakai `navigator.mediaDevices.getUserMedia` langsung di komponen
   - Overlay frame scan dengan corner markers dan scan line animation
   - Tombol capture besar untuk ambil foto

2. **Bug Fix Race Condition Kamera**
   - Menggunakan `isMountedRef` untuk menandai apakah komponen masih ter-mount
   - Mencegah stream kamera tetap nyala setelah user navigasi ke halaman lain
   - Cleanup yang robust di `useEffect` return

3. **Hasil OCR Langsung di Tempat**
   - Setelah upload selesai, langsung `loadReviewData()` untuk mengambil hasil OCR
   - Semua field hasil OCR tampil di bawah area kamera (foto resi yang baru diambil)
   - Worker bisa koreksi tanpa pindah halaman

4. **Form Review dengan Confidence Badge**
   - DropdownField & FieldInput dengan confidence indicator
   - Field dengan confidence rendah di-highlight
   - Collapse section untuk detail label (pengirim & penerima)
   - Tampilkan teks OCR mentah (expandable)

5. **Foto Isi Paket di Halaman yang Sama**
   - Input file dengan `capture="environment"`
   - Preview foto yang diambil
   - Tombol "Ambil Ulang" jika perlu

6. **Submit Terintegrasi**
   - Kirim `correctResi()` + `completeTahap1()` sekaligus
   - Navigate ke `/worker/recent` setelah sukses
   - Error handling per step

7. **Bottom Action Bar**
   - Tergantung state: "Aktifkan Kamera", "Input Manual", "Memproses...", atau "Simpan & Lanjut"
   - Posisi fixed di bawah layar

---

### 2. resiApi.ts — Penambahan Field

Fungsi `createManualEntry()` bertambah field baru untuk mendukung struktur data baru:

```typescript
nama_pengirim?: string;    // Nama pengirim (customer retur)
kota_pengirim?: string;    // Kota asal pengirim
nama_penerima?: string;    // Nama penerima (toko tujuan)
kota_penerima?: string;    // Kota tujuan
kota_pelanggan?: string;   // Kota pelanggan (dari nama pengirim/penerima)
```

---

### 3. index.css — Styling Baru

Tambahan ~780 baris CSS untuk:

- `.resi-scan-page` — container utama
- `.resi-scan-header` — header dengan back button dan avatar
- `.resi-scan-camera-section` — area kamera live streaming
- `.resi-scan-camera-idle` — state idle sebelum kamera aktif
- `.resi-scan-overlay` — overlay frame scan
- `.resi-scan-overlay__corner` — corner markers (tl, tr, bl, br)
- `.resi-scan-overlay__scan-line` — animasi garis scan
- `.resi-scan-capture-btn` — tombol ambil foto
- `.resi-scan-status` — status bar selama proses
- `.kode-toko-badge` — badge kode toko
- `.review-notice` — notice warning/error untuk field yang perlu perhatian
- `.review-form` — form koreksi hasil OCR
- `.review-row`, `.review-row-3` — grid layout untuk field
- `.ocr-section` — section collapsible untuk detail label
- `.sender-recipient-grid` — grid untuk pengirim & penerima
- `.sender-recipient-block` — block per pengirim/penerima
- `.ocr-text` — styled pre untuk teks OCR mentah
- `.resi-scan-photo-section` — section foto isi paket
- `.resi-scan-photo-btn` — tombol ambil foto isi paket
- `.foto-preview-area` — preview foto isi paket
- `.resi-scan-success` — state success
- `.resi-scan-not-configured` — state belum dikonfigurasi
- `.resi-scan-error` — state error
- `.resi-scan-action-bar` — bottom action bar
- `.resi-scan-save-btn` — tombol utama
- `.spinner-animate` — animasi spinner

---

### 4. File Minor

**DateTab.tsx (-1):** Minor cleanup

**RecentDataTab.tsx (+7/-2):** Minor update

**ResiReview.tsx (-2):** Minor update

**WorkerShell.tsx (-2):** Minor update

**EnumMasterView.tsx (+1/-1):** Minor fix

---

## Alasan Perubahan

1. **Alur kerja lebih natural** — Worker di lapangan bekerja dengan kertas resi di tangan. Mereka foto, cek hasil, foto isi paket, simpan. Semua di satu tempat (satu kertas), tidak bolak-balik halaman.

2. **Mengurangi gesekan (friction)** — Setiap perpindahan halaman = waktu + risiko salah klik.

3. **Kamera langsung live** — Tidak perlu pilih file terlebih dahulu. Kamera langsung nyala saat masuk halaman.

4. **Memperbaiki bug kamera** — Stream kamera yang tetap nyala setelah navigasi (race condition) diperbaiki dengan `isMountedRef`.

---

## Catatan

- File `ResiReview.tsx` dan `FotoIsiPaket.tsx` **tidak dihapus** — logicnya dipindahkan ke `ResiScan.tsx` untuk backward compatibility jika sewaktu-waktu perlu split lagi.
- Perubahan ini hanya di sisi **frontend** (`frontend/`). Backend (`backend/`) belum berubah.
- Belum ada unit test untuk perubahan ini.

---

*Dokumen ini di-generate otomatis pada 2026-07-13*
