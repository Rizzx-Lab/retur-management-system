# CHANGELOG-2026-07-20-FATHIR

## Perubahan oleh Fathir (Branch: fe-fathir)

Tanggal: 2026-07-20

---

## Ringkasan

Perubahan konsistensi UI pada dashboard pages untuk menyesuaikan dengan `design-system.md`. Fokus pada:
1. Konsistensi typography (page title 30px, font heading)
2. Konsistensi spacing dan border-radius
3. Redesain layout controls pada halaman data master
4. **UNIFIED layout untuk SEMUA halaman enum** (Brand, Platform, Ekspedisi, Shipping) - semua sekarang memiliki struktur yang sama seperti halaman Produk

---

## File yang Diubah

| File | Perubahan |
|------|-----------|
| `frontend/src/components/dashboard/MasterProdukView.tsx` | Konsistensi layout dan typography |
| `frontend/src/components/dashboard/OngkirKotaView.tsx` | Redesain header layout, controls dipindahkan ke dalam table container |
| `frontend/src/components/dashboard/TabelKodeView.tsx` | Unified layout controls - hapus tombol duplikat, samakan dengan halaman lain |
| `frontend/src/components/dashboard/EnumMasterView.tsx` | **SEMUA halaman enum** - unified layout controls |
| `frontend/src/components/dashboard/UserManagementView.tsx` | **UNIFIED** - hapus tombol duplikat, controls bar di dalam container |
| `frontend/src/index.css` | Konsistensi border-radius, typography scale, button styling |

---

## Detail Perubahan

### 1. MasterProdukView.tsx

```diff
- <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
+ <div style={{ padding: '24px', width: '100%' }}>

- <p style={{ fontSize: '16px', ... }}>
+ <p style={{ fontSize: '14px', ... }}>
```

**Alasan:** Menggunakan `width: 100%` untuk konsistensi dengan komponen lain yang lebih fluid, dan mengurangi font size description menjadi 14px sesuai scale di design-system.md Section 14.8.

---

### 2. OngkirKotaView.tsx

**Perubahan utama:**
- Header layout dirombak total
- Tombol "Tambah Kota" dipindahkan dari header ke dalam table container
- Controls (search, filter, export) dipindahkan ke dalam table container
- Menambah subtitle pada header: "Kelola tarif ongkir berdasarkan kota..."

**Struktur baru:**
```
Header
├── Title: "Ongkir Kota"
└── Subtitle: "Kelola tarif ongkir..."

Stats Cards (tetap)

Table Container (dengan controls di dalam)
├── Controls Bar (BARU - di dalam container)
│   ├── Title + Count Badge
│   └── Search + Filter + Export + Tambah buttons
└── Table Content
```

**Alasan:** Mengikuti pola layout yang sama dengan halaman lain seperti `MasterProdukView`, di mana controls berada di dalam table container untuk konsistensi UX.

---

### 3. TabelKodeView.tsx

```diff
- <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
+ <div style={{ padding: '24px', width: '100%' }}>

- <h2 style={{ fontSize: '24px', fontWeight: 600, ... }}>
+ <h2 style={{ fontSize: '30px', fontWeight: 700, ... }}>

+ <button className="tabelkode-btn tabelkode-btn--primary" onClick={openCreate}>
+   <Plus size={18} />
+   Tambah
+ </button>
```

**Alasan:**
- Menggunakan `width: 100%` untuk konsistensi
- Page title 30px sesuai design-system.md Section 14.8 (h1 harus 30px, bukan 24px)
- Menambah tombol "Tambah" di footer table agar konsisten dengan komponen lain

---

### 4. index.css

**Perubahan border-radius:**

```diff
- border-radius: var(--radius-lg); /* 20px */
+ border-radius: var(--radius-md); /* 12px */
```

Untuk button styles:
- `.brand-btn`
- `.shipping-btn`
- `.masterproduk-btn`
- `.tabelkode-btn`

**Perubahan typography:**

```diff
- .dash-page-title {
-   font-size: 24px;
-   color: var(--color-ink);
- }
+ .dash-page-title {
+   font-size: 30px;
+   font-weight: 700;
+   color: var(--color-primary);
+ }

- .dash-page-subtitle {
-   font-size: var(--text-caption-size);
-   margin-left: var(--space-2);
- }
+ .dash-page-subtitle {
+   font-size: 14px;
+   margin: 0;
+ }
```

**Penghapusan:**

```diff
- .brand-header__text .dash-page-title {
-   font-size: 24px;
-   margin-bottom: var(--space-1);
- }
- .brand-header__text .dash-page-subtitle {
-   font-size: 14px;
-   color: var(--color-ink-muted);
-   margin-left: 0;
- }
```

**Alasan:**
- Border-radius 12px (`--radius-md`) lebih sesuai untuk buttons sesuai design-system.md Section 4
- Typography scale diperbaiki sesuai design-system.md Section 14.8
- Page title menggunakan `var(--color-primary)` untuk visual identity anchoring
- Cleanup CSS yang tidak diperlukan lagi

---

### 5. EnumMasterView.tsx - Unified Layout Controls

**Perubahan utama - SEMUA halaman enum sekarang konsisten:**

#### BrandView
- Tombol "Tambah Brand Baru" dipindahkan dari header ke dalam table container
- Controls bar baru dengan: judul section + count badge + search input + filter button + tombol Tambah
- Struktur baru di dalam table container (konsisten dengan MasterProdukView)

#### PlatformView
- Tombol "Tambah Platform Baru" dipindahkan dari header ke dalam table container
- Controls bar baru dengan: judul section + count badge + search input + tombol Tambah
- Container class diubah ke `.platform-list-container`

#### EkspedisiView
- Tombol "Tambah Ekspedisi Baru" dipindahkan dari header ke dalam table container
- Controls bar baru dengan: judul section + count badge + search input + tombol Tambah
- Container class diubah ke `.ekspedisi-list-container`

#### JenisShippingView
- Tombol "Tambah Jenis Shipping" dipindahkan dari header ke dalam table container
- Controls bar baru dengan: judul section + count badge + search input + filter button + tombol Tambah
- Hapus duplicate header title "Daftar Layanan Pengiriman"

**Struktur baru untuk SEMUA halaman (konsisten):**
```
Header
├── Title: "Manajemen [Data]"
└── Subtitle: "Deskripsi..."

Stats Cards (tetap)

Table Container
├── Controls Bar (DI DALAM container)
│   ├── Judul Section + Count Badge (kiri)
│   └── Buttons + Search Input (kanan)
└── Table Content
```

**Contoh Controls Bar:**
```jsx
<div style={{
  padding: '16px',
  borderBottom: '1px solid var(--color-border)',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  background: 'var(--color-surface-sunken)',
}}>
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
    <h4>Master Data Brand</h4>
    <span>{count} Total</span>
  </div>
  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
    <button className="xxx-btn-icon">Filter</button>
    <input placeholder="Search..." />
    <button className="xxx-btn xxx-btn--primary">Tambah</button>
  </div>
</div>
```

**Alasan:** Memastikan konsistensi layout antar SEMUA halaman data master. Tidak ada lagi halaman dengan layout yang berbeda. Semua mengikuti pola yang sama seperti di halaman Produk.

---

### 6. UserManagementView.tsx - Unified Layout Controls

**Perubahan utama:**
- Hapus tombol "Tambah User" dari header (ada duplicate dengan yang di dalam table container)
- Hapus search bar terpisah di luar container
- Controls bar baru di dalam table container: judul section + count badge + search input + tombol Tambah
- Container memiliki background white dengan border-radius 12px

**Struktur baru:**
```
Header
├── Title: "User Management"
└── Subtitle: "Kelola akses..."

Stats Cards (tetap)

Table Container
├── Controls Bar (DI DALAM container)
│   ├── "Master Data User" + Count Badge (kiri)
│   └── Search Input + "Tambah" button (kanan)
└── Table Content
```

**Alasan:** Konsisten dengan semua halaman lain - tidak ada lagi tombol Tambah di header yang terpisah dari controls bar.

---

## Design System Compliance

Perubahan ini memastikan compliance dengan `design-system.md`:

### Section 14.8 - Typography Scale (Dashboard)
| Element | Spec | Implementation |
|---------|------|----------------|
| Page title (h1) | 30px, 700, `var(--color-primary)` | ✅ Applied |
| Section header (h2) | 24px, 600, `var(--color-ink)` | ✅ Consistent |
| Caption/helper | 13px, 400, `var(--color-ink-muted)` | ✅ Applied |

### Section 4 - Shape & Spacing
| Token | Value | Implementation |
|-------|-------|----------------|
| `--radius-md` | 12px | ✅ Used for buttons |
| Spacing scale | 4/8/12/16/24/32px | ✅ Consistent |

### Section 14.4 - Buttons
- Button padding: `var(--space-3) var(--space-5)` (12px 20px)
- Button font-size: 13px
- Button font-weight: 600
- Button border-radius: `var(--radius-md)` (12px)

---

## Commit Status

**Branch:** `fe-fathir`
**Status:** Changes not staged for commit (working directory)
**Ahead of origin/fe-fathir:** 13 commits

---

## Next Steps

1. [ ] Review perubahan dengan teman (collaborator)
2. [ ] Commit perubahan dengan message yang deskriptif
3. [ ] Push ke origin/fe-fathir
4. [ ] Buat Pull Request untuk merge

---

## Catatan untuk Collaborator

File ini dibuat untuk mendokumentasikan perubahan yang dilakukan oleh Fathir pada branch `fe-fathir`. Perubahan ini fokus pada konsistensi UI sesuai dengan design-system.md yang sudah disepakati bersama.

Jika ada pertanyaan atau feedback tentang perubahan ini, silakan diskusikan sebelum merge.

---

*Dokumen ini di-generate pada 2026-07-20*
*Updated: 2026-07-20 (penambahan EnumMasterView unification)*
