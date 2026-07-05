# CONTEXT.md — Sistem Pendataan & Manajemen Retur Produk

> Baca file ini sepenuhnya sebelum mengerjakan task apapun di repo ini. File ini adalah sumber kebenaran utama tentang latar belakang, tujuan, dan keputusan desain proyek. Jangan mengubah keputusan arsitektur di bawah tanpa konfirmasi eksplisit dari user.

## 1. Ringkasan Proyek

Membangun sistem web (PWA) untuk menggantikan/melengkapi alur kerja manual pendataan barang retur yang saat ini berjalan di **AppSheet ("OCR CRM I-N3S") + Google Sheets**. Sistem lama punya masalah akurasi OCR resi yang rendah sehingga admin retur menghabiskan banyak waktu mengoreksi data manual.

**Volume kerja:** 250+ laporan retur/hari, ~1.500 entri/bulan.

**Baseline performa manusia (bukan sistem):**
- ~300 paket/hari — dicapai 2 worker fokus penuh, kerja pipeline paralel, hafal kode toko.
- ~80 paket/hari — kondisi normal tanpa worker khusus/hafalan.
- **Target sistem baru:** menstandarkan proses lewat otomatisasi sehingga worker *tanpa hafalan* bisa mendekati performa "fokus penuh", bukan bergantung pada kemampuan personal.

## 2. Alur Kerja Lama (Existing, untuk referensi migrasi data/logika)

**Tahap 1 (Worker/HP):** foto resi → OCR AppSheet isi kolom (Jenis Shipping, Kode Transit, Nomor Resi, Nama Pelanggan, Alamat kota, OCR Text mentah) → worker koreksi manual → foto isi paket → Save → masuk ke Google Sheets (tab per bulan).

**Tahap 2 (Rekan kerja, di Sheets):** cocokkan Brand+Platform+Ekspedisi ke tabel kode kertas fisik (manual) → input kode (mis. M1, B2, N6) → pilih produk dari dropdown per brand → sistem hitung kerugian per baris otomatis.

**Catatan penting soal makna data (jangan diubah tanpa konfirmasi):**
- "Nama Pelanggan" = nama **pengirim** (customer yang retur), BUKAN nama toko tujuan — dipakai untuk analisis "user paling sering retur".
- "Alamat" hanya level **kota**, tidak perlu detail jalan/RT/RW.

## 3. Alur Kerja Baru (Target Sistem)

### Tahap 1 — Scan Resi (Worker, HP)
1. Worker foto resi via web app (PWA) di HP.
2. **Client-side resize** sebelum upload: HTML5 Canvas API, maks. 1600px sisi terpanjang, JPEG quality ~80–85% (hemat token AI 2–4x vs kirim foto native 3060×4080px).
3. Foto dikirim ke backend → diproses **Google Gemini Vision**.
4. Sistem deteksi dulu jenis/layout resi (ekspedisi) → sesuaikan strategi ekstraksi (prompt berbeda per jenis ekspedisi — lihat Bagian 5).
5. AI Vision ekstrak: Jenis Shipping, Kode Transit, Nomor Resi, Nama Pelanggan (pengirim), Alamat (kota), dan jika terbaca: Brand, Platform (Shopee/TikTok/Tokopedia), Ekspedisi.
6. Sistem otomatis cocokkan ke **tabel kode digital** (Brand × Platform × Ekspedisi → Kode Toko), menggantikan tabel kertas.
7. Tiap kolom hasil ekstraksi punya **confidence score**. Kolom confidence rendah di-highlight agar worker cuma review bagian itu, bukan seluruh form.
8. Worker koreksi seperlunya → foto isi paket → Save.
9. Data tersimpan dengan **ID unik per paket retur** — penghubung ke Tahap 2.

### Tahap 2 — Scan Produk (Worker, HP atau PC)
1. Worker scan barcode tiap produk (kamera HP via browser, atau scanner USB di PC) — pakai library **ZXing** atau **html5-qrcode**, langsung di browser, tanpa kirim ke AI Vision (gratis & cepat).
2. Barcode dicocokkan otomatis ke data master produk (nama, harga satuan) — tanpa dropdown manual.
3. Fallback: input manual jika barcode tidak terbaca (kemasan rusak/label sobek).
4. Sistem gabungkan data Tahap 1 + Tahap 2 berdasarkan ID paket → hitung total kerugian otomatis.
5. Worker verifikasi ringkasan → konfirmasi simpan.

**Catatan operasional:** Tahap 1 & 2 bisa dikerjakan 1 worker end-to-end ATAU 2 worker paralel (1 fokus resi, 1 fokus produk). Sistem harus mendukung keduanya — ini keputusan operasional, bukan batasan teknis.

### Sinkronisasi & Dashboard
- Data utama tersimpan di database aplikasi, **sync berkala ke Google Sheets** (Google Sheets API v4) dengan rotasi otomatis per bulan (tab per bulan, seperti sekarang).
- Dashboard atasan (web desktop): grafik kerugian, distribusi platform, frekuensi retur per pelanggan, kelola data master, kontrol akses user.

## 4. Peran Pengguna

| Peran | Perangkat | Tugas | Prioritas UI |
|---|---|---|---|
| Worker Tahap 1 | HP (PWA) | Scan resi, review/koreksi OCR, foto isi paket, simpan | Kecepatan & minim klik — dipakai 250+ kali/hari |
| Worker Tahap 2 | HP atau PC | Scan barcode produk, verifikasi, konfirmasi | Kecepatan, dukung scanner USB |
| Rekan Kerja (legacy role, bisa merge ke Worker Tahap 2) | HP/PC | Cocokkan kode, pilih produk (proses ini akan banyak diotomatisasi) | Fungsional |
| Atasan/Pemilik Sistem | Web desktop | Dashboard analitik, kelola data master, kontrol akses | Fungsional, data akurat & mudah dibaca |

## 5. Karakteristik Format Resi (untuk strategi prompt AI Vision)

**Resi terstruktur (mis. Sicepat):** header jelas (platform, ekspedisi, jenis layanan REG/ECO), label eksplisit "Dari"/"Ke", tabel Product Name/SKU/Qty, bahkan section "DATA RETUR" dengan field siap pakai. → confidence tinggi diharapkan.

**Resi minim struktur (mis. J&T Express):** tidak ada header platform eksplisit (cuma logo), brand bercampur di paragraf alamat, nama produk teks bebas terpotong, rawan noise OCR. → confidence lebih rendah, wajar butuh lebih banyak koreksi manual.

**Implikasi desain:** sistem HARUS deteksi jenis ekspedisi/layout dulu sebelum ekstraksi, dan pakai prompt/strategi Vision AI yang berbeda per kelompok format. Ekspedisi yang perlu didukung: J&T, Sicepat, JNE, Ninja, Lazada Express, dan lainnya (akan bertambah — lihat sampel resi di `/samples` jika tersedia).

## 6. Struktur Data

### 6.1 Data Tahap 1 (hasil scan resi)
| Field | Sumber | Catatan |
|---|---|---|
| Tanggal | Otomatis (timestamp) | |
| Jenis Shipping | OCR dari resi (ECO/REG/EZ/STD) | Harus jadi **dropdown terstandarisasi**, bukan teks bebas (data lama banyak inkonsistensi: "ECO" vs "Eco", bahkan nomor telepon salah masuk kolom ini) |
| Kode Transit | OCR dari resi | Contoh: `500-GSK02-03A` |
| Nomor Resi | Barcode + OCR teks | Ada scan barcode juga |
| Nama Pelanggan | OCR — nama pengirim (customer retur) | BUKAN nama toko |
| Alamat | OCR — kota asal pengirim | Level kota saja |
| OCR Text | Hasil mentah AI Vision | Simpan sebagai cadangan/referensi |
| Isi Paket (foto) | Foto manual worker | Sebelum data disimpan |
| Brand/Platform/Ekspedisi (jika terbaca) | OCR | Dipakai untuk lookup Kode Toko otomatis |
| Confidence score | AI Vision, per kolom | Untuk highlight kolom yang perlu direview |
| ID Paket (unik) | Generated saat save Tahap 1 | Penghubung ke Tahap 2 |

### 6.2 Data Tahap 2 (hasil scan produk)
- Kode toko (auto dari matching Tahap 1, atau override manual)
- Produk dalam paket (dari scan barcode → lookup master, atau input manual fallback)
- Harga satuan (lookup otomatis)
- Total kerugian per baris (kombinasi produk × toko × platform, kemungkinan + komponen ongkir — **belum dikonfirmasi**, lihat Bagian 8)

### 6.3 Tabel Referensi / Data Master
- **Tabel Kode:** Brand × Platform × Ekspedisi → Kode (contoh: M1–M10 untuk "yummys mom n babe"; brand lain: yummys baby natural skincare, skincare bumil busui, haibuna official, almom official, Beautee Haven, dll). Perlu didigitalisasi dari kertas fisik.
- **Harga Satuan:** referensi harga per kode produk.
- **Harga Ongkir Kota:** referensi biaya ongkir per kota tujuan (kemungkinan komponen kerugian — belum pasti).
- **Panduan Penting:** SOP internal, isinya sensitif/belum dipelajari detail — jangan diasumsikan strukturnya, tanya user jika relevan.

**Standardisasi wajib:** nama ekspedisi harus jadi dropdown/enum tetap di sistem baru (data lama tidak konsisten: "indopaket" vs "INDOpaket", "jne" vs "JNE", "pos aja", dll).

## 7. Keputusan Teknis (Sudah Ditetapkan)

- **Platform:** Web app responsif (PWA) untuk worker — no app store, akses kamera langsung via browser.
- **Stack (dipertimbangkan, dipakai kecuali user bilang lain):** **Laravel + React**.
- **AI Vision:** Google Gemini Vision (kandidat utama) untuk ekstraksi resi. API key sudah tersedia.
- **Resize gambar:** client-side, HTML5 Canvas API, maks 1600px, JPEG ~80–85% quality.
- **Barcode scan produk:** ZXing atau html5-qrcode, client-side di browser, EAN-13/UPC/QR. Tidak lewat AI Vision.
- **Integrasi Sheets:** Google Sheets API v4, sinkronisasi berkala + rotasi sheet bulanan otomatis. Kredensial sudah tersedia.
- **Penghubung Tahap 1 & 2:** ID unik per paket retur, digenerate saat simpan Tahap 1.
- **Data uji nyata:** sudah ada beberapa contoh resi asli untuk validasi ekstraksi (lokasi: tanyakan/simpan di `/samples/resi` pada repo).

## 8. Hal yang Belum Dikonfirmasi (JANGAN diasumsikan, tandai TODO di kode/dok jika relevan)

1. Sistem baru menggantikan penuh AppSheet+Sheets, atau berjalan paralel?
2. Stack teknologi final ditentukan perusahaan atau bebas? (asumsi kerja: Laravel+React)
3. Apakah sudah ada database di balik sistem lama, atau murni Google Sheets?
4. Komponen pasti perhitungan kerugian: termasuk ongkir/biaya penanganan, atau cuma harga produk?
5. Rentang data historis yang perlu diakses dashboard lintas bulan?
6. Kelengkapan tabel kode kertas — sudah cover semua brand atau ada tambahan?
7. Mekanisme & siapa yang berwenang menambah brand/kode baru ke depan?
8. Validasi konsistensi barcode kemasan vs data master internal (perlu sampling 5–10 produk fisik).
9. Hardware Tahap 2: cukup kamera HP, atau perlu scanner barcode USB genggam?
10. Alokasi worker pasca-magang: dedicated atau sambilan? (menentukan target throughput realistis)
11. Pola operasional final: 1 worker end-to-end vs 2 worker paralel?

## 9. Non-Goals / Batasan Saat Ini

- Jangan bangun integrasi Google Sheets/Gemini API yang butuh kredensial baru tanpa konfirmasi — kredensial existing akan diberikan terpisah oleh user melalui env var, jangan hardcode.
- Jangan asumsikan skema akhir Tabel Kode/harga sebelum data master didigitalisasi dari kertas fisik — buat struktur yang gampang diisi ulang (seed/import), bukan hardcoded.
- Jangan ubah semantik field "Nama Pelanggan" dan "Alamat" (lihat Bagian 2) — ini keputusan desain yang disengaja.

## 10. Definisi Sukses (untuk validasi teknis)

- Worker tanpa hafalan kode bisa proses paket retur mendekati kecepatan worker berpengalaman.
- Kolom hasil OCR dengan confidence rendah selalu jelas ditandai — worker tidak perlu review seluruh form tiap kali.
- Sistem tetap berfungsi walau barcode produk tidak terbaca (fallback manual tersedia).
- Data tersinkron ke Sheets tanpa intervensi manual, dengan rotasi bulanan otomatis.

## 11. Pending Manual Setup (Check This Every Time — Do Not Assume Done)

These are external/credential-dependent steps the user (not the AI agent) must complete manually. As of the last update, they are **NOT yet done**:

| Item | Status | Needed For |
|---|---|---|
| `GEMINI_API_KEY` placed in `backend/.env` | ❌ NOT DONE | Real Gemini Vision extraction testing (Tahap 1 backend) |
| Real sample resi images placed in `/samples/resi/` | ❌ NOT DONE | Validating extraction accuracy against real receipts |
| Google Sheets service account credentials placed in backend | ❌ NOT DONE | Google Sheets sync integration |

**Instruction for any prompt that touches Gemini Vision, barcode/product data, or Sheets sync:** if a task depends on one of the items above and it is still marked NOT DONE, do not block full completion of the build — continue building and wiring the code so it is ready to work the moment the credential/data is provided (use the existing graceful-degradation error handling already built in Prompt 3, e.g. a clear "not configured" response instead of a crash). Clearly mark any test that requires the missing item as **SKIPPED — pending manual setup**, not as failed, and do not fabricate or mock results as if they were real. Re-list this exact table, updated, in that prompt's report so the user always sees current status.

**When the user says an item above is now done, update this table before starting that prompt's task.**

---
*Dokumen ini diturunkan dari `ringkasan_sistem_retur_v3.docx` (30 Juni 2026, disusun oleh Muhammad Fariz Setiawan). Update file ini jika ada keputusan baru dari perusahaan yang mengubah asumsi di atas.*