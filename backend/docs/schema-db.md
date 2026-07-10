# Database Schema Documentation

This document describes the database schema for the Retur (Return Package Management) application. The system tracks return packages through a two-stage workflow: Tahap 1 (resi/receipt scanning) and Tahap 2 (product scanning).

---

## users

Stores application users (workers and managers). Authentication is handled via Laravel Sanctum.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| name | varchar(255) | No | - | User's display name |
| email | varchar(255) | No | - | Unique, used for login |
| email_verified_at | timestamp | Yes | null | |
| password | varchar(255) | No | - | Hashed |
| role | varchar(30) | No | 'worker_tahap1' | worker_tahap1, worker_tahap2, atasan |
| is_active | boolean | No | true | |
| phone | varchar(20) | Yes | null | |
| remember_token | varchar(100) | Yes | null | |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- hasMany PaketRetur via `worker_tahap1_id` (packages processed at Tahap 1)
- hasMany PaketRetur via `worker_tahap2_id` (packages processed at Tahap 2)

**Indexes & Unique constraints:**
- Unique index on `email`
- Index on `role`

---

## password_reset_tokens

Laravel's built-in table for password reset functionality.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| email | varchar(255) | No | - | Primary key |
| token | varchar(255) | No | - | |
| created_at | timestamp | Yes | null | |

---

## sessions

Laravel's session storage table.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | varchar(255) | No | - | Primary key |
| user_id | bigint unsigned | Yes | null | FK to users |
| ip_address | varchar(45) | Yes | null | |
| user_agent | text | Yes | null | |
| payload | longtext | No | - | |
| last_activity | int | No | - | Indexed |

**Relationships:**
- belongsTo User via `user_id` (nullable)

---

## personal_access_tokens

Laravel Sanctum tokens for API authentication.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| tokenable_type | varchar(255) | No | - | Morph type |
| tokenable_id | bigint unsigned | No | - | Morph ID (FK to users) |
| name | text | No | - | Token name |
| token | varchar(64) | No | - | Unique, hashed |
| abilities | text | Yes | null | JSON array of permissions |
| last_used_at | timestamp | Yes | null | |
| expires_at | timestamp | Yes | null | Indexed |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- morphTo User (morph: tokenable)

---

## enum_jenis_shipping

Lookup table for shipping service types (ECO, REG, EZ, STD, etc.). These are standardized dropdown values, not free text.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| nama | varchar(50) | No | - | Standardized shipping type (e.g., ECO, REG) |
| deskripsi | varchar(255) | Yes | null | Description (e.g., "Economy", "Regular") |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- hasMany DataResi via `jenis_shipping_id`

**Indexes & Unique constraints:**
- Unique index on `nama`

---

## enum_ekspedisi

Lookup table for courier/shipping service providers (J&T, SiCepat, JNE, Ninja, etc.).

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| nama | varchar(100) | No | - | Courier name (e.g., "J&T Express") |
| logo_url | varchar(255) | Yes | null | URL to courier logo |
| tipe_format | varchar(50) | No | 'unknown' | structured, minim_structure, unknown |
| catatan_ocr | text | Yes | null | Notes for AI Vision OCR strategy |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- hasMany DataResi via `ekspedisi_id`
- hasMany TabelKode via `ekspedisi_id`

**Indexes & Unique constraints:**
- Unique index on `nama`

---

## enum_platform

Lookup table for marketplace platforms (Shopee, TikTok, Tokopedia, Lazada, etc.).

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| nama | varchar(100) | No | - | Platform name |
| logo_url | varchar(255) | Yes | null | URL to platform logo |
| slug | varchar(50) | No | - | URL-safe identifier |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- hasMany DataResi via `platform_id`
- hasMany TabelKode via `platform_id`

**Indexes & Unique constraints:**
- Unique index on `nama`
- Unique index on `slug`

---

## enum_brand

Lookup table for product brands.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| nama | varchar(200) | No | - | Brand name as written on products |
| slug | varchar(100) | No | - | URL-safe identifier |
| kategori | varchar(255) | Yes | null | e.g., skincare, mom, baby |
| is_active | boolean | No | true | |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- hasMany DataResi via `brand_id`
- hasMany MasterProduk via `brand_id`
- hasMany TabelKode via `brand_id`

**Indexes & Unique constraints:**
- Unique index on `nama`
- Unique index on `slug`

---

## master_produk

Product catalog / master data table. Used for barcode lookup during Tahap 2.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| barcode | varchar(50) | Yes | null | EAN-13, UPC, or QR code |
| nama_produk | varchar(500) | No | - | Product name as registered |
| brand_id | bigint unsigned | No | - | FK to enum_brand |
| harga_satuan | decimal(12,2) | No | 0 | Unit price |
| satuan | varchar(20) | No | 'pcs' | Unit: pcs, box, pack, etc. |
| is_active | boolean | No | true | |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- belongsTo EnumBrand via `brand_id`
- hasMany DataProduk via `master_produk_id`

**Indexes & Unique constraints:**
- Unique index on `barcode`
- Composite index on `[brand_id, is_active]`

---

## master_harga_ongkir_kota

City shipping cost reference table. Used to look up shipping costs for loss (kerugian) calculation.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| kota | varchar(200) | No | - | City name (matches kota_pelanggan from data_resi) |
| harga_ongkir | decimal(12,2) | No | 0 | Shipping cost to/from this city |
| zona | varchar(255) | Yes | null | Shipping zone: Jabodetabek, Jawa, Sumatera, etc. |
| is_active | boolean | No | true | |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Indexes & Unique constraints:**
- Unique index on `kota`

---

## tabel_kode

Digitized store code lookup table. Maps Brand × Platform × Ekspedisi → Kode Toko. Replaces the manual paper lookup from the legacy workflow.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| brand_id | bigint unsigned | No | - | FK to enum_brand |
| platform_id | bigint unsigned | No | - | FK to enum_platform |
| ekspedisi_id | bigint unsigned | No | - | FK to enum_ekspedisi |
| kode_toko | varchar(20) | No | - | Store code (e.g., M1, M2, B1) |
| keterangan | text | Yes | null | Additional notes |
| is_active | boolean | No | true | |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- belongsTo EnumBrand via `brand_id`
- belongsTo EnumPlatform via `platform_id`
- belongsTo EnumEkspedisi via `ekspedisi_id`
- hasMany PaketRetur via `tabel_kode_id`

**Indexes & Unique constraints:**
- Unique constraint on `[brand_id, platform_id, ekspedisi_id]` (tabel_kode_unique)
- Composite index on `[brand_id, platform_id, ekspedisi_id]`

---

## paket_retur

Central entity linking Tahap 1 (data_resi) and Tahap 2 (data_produk). Each return package has one record here, generated at Tahap 1 save.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | char(36) UUID | No | auto | Primary key (UUID) |
| tanggal | datetime | No | - | Date/time package was registered |
| status | varchar(30) | No | 'draft' | draft, tahap1_completed, tahap2_completed, synced |
| worker_tahap1_id | bigint unsigned | Yes | null | FK to users (Tahap 1 worker) |
| tahap1_completed_at | datetime | Yes | null | When Tahap 1 was completed |
| worker_tahap2_id | bigint unsigned | Yes | null | FK to users (Tahap 2 worker) |
| tahap2_completed_at | datetime | Yes | null | When Tahap 2 was completed |
| tabel_kode_id | bigint unsigned | Yes | null | FK to tabel_kode (matched kode toko) |
| total_kerugian | decimal(14,2) | No | 0 | Total loss = produk + ongkir |
| total_kerugian_produk | decimal(14,2) | No | 0 | Sum of kerugian_per_baris from data_produk only |
| ongkir_kerugian | decimal(12,2) | Yes | null | Shipping cost loss (from master_harga_ongkir_kota) |
| sheets_row_id | varchar(255) | Yes | null | Row ID in Google Sheets after sync |
| synced_at | datetime | Yes | null | When synced to Sheets |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- belongsTo User via `worker_tahap1_id`
- belongsTo User via `worker_tahap2_id`
- belongsTo TabelKode via `tabel_kode_id`
- hasOne DataResi via `paket_retur_id`
- hasMany DataProduk via `paket_retur_id`

**Indexes & Unique constraints:**
- Index on `status`
- Index on `tanggal`
- Composite index on `[status, tanggal]`
- Index on `worker_tahap1_id`
- Index on `worker_tahap2_id`

---

## data_resi

Tahap 1 output - data extracted/scanned from the shipping receipt. One record per paket_retur.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| paket_retur_id | char(36) UUID | No | - | FK to paket_retur |
| jenis_shipping_id | bigint unsigned | Yes | null | FK to enum_jenis_shipping |
| kode_transit | varchar(100) | Yes | null | Transit code (e.g., 500-GSK02-03A) |
| nomor_resi | varchar(100) | No | - | Barcode + OCR text from receipt |
| nama_pelanggan | varchar(300) | No | - | **DEPRECATED** - customer name |
| alamat_kota | varchar(200) | No | - | **DEPRECATED** - city |
| nama_pengirim | varchar(300) | Yes | null | Raw sender name from OCR |
| kota_pengirim | varchar(200) | Yes | null | Raw sender city from OCR |
| nama_penerima | varchar(300) | Yes | null | Raw recipient name from OCR |
| kota_penerima | varchar(200) | Yes | null | Raw recipient city from OCR |
| kota_pelanggan | varchar(200) | Yes | null | Resolved customer city (for ongkir lookup) |
| ocr_text_raw | longtext | Yes | null | Raw AI Vision output |
| foto_isi_paket_path | varchar(255) | Yes | null | Path to package contents photo |
| confidence_scores | json | Yes | null | Per-field AI confidence scores |
| brand_id | bigint unsigned | Yes | null | FK to enum_brand |
| platform_id | bigint unsigned | Yes | null | FK to enum_platform |
| ekspedisi_id | bigint unsigned | Yes | null | FK to enum_ekspedisi |
| has_low_confidence | boolean | No | false | True if any score < 0.7 |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- belongsTo PaketRetur via `paket_retur_id`
- belongsTo EnumJenisShipping via `jenis_shipping_id`
- belongsTo EnumEkspedisi via `ekspedisi_id`
- belongsTo EnumBrand via `brand_id`
- belongsTo EnumPlatform via `platform_id`

**Indexes & Unique constraints:**
- Unique index on `paket_retur_id`
- Index on `kode_transit`
- Index on `nomor_resi`
- Index on `alamat_kota`
- Index on `kota_pengirim`
- Index on `kota_penerima`
- Index on `kota_pelanggan`
- Composite index on `[nomor_resi, kode_transit]`

---

## data_produk

Tahap 2 output - scanned products from the return package. Multiple records per paket_retur (one per product line).

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| paket_retur_id | char(36) UUID | No | - | FK to paket_retur |
| master_produk_id | bigint unsigned | Yes | null | FK to master_produk |
| is_manual_input | boolean | No | false | True if barcode not found |
| nama_produk_snapshot | varchar(500) | No | - | Product name snapshot |
| barcode_snapshot | varchar(50) | Yes | null | Barcode at time of scan |
| brand_snapshot | varchar(200) | Yes | null | Brand name at time of scan |
| qty | int | No | 1 | Quantity of this product |
| harga_satuan_snapshot | decimal(12,2) | No | 0 | Unit price at time of return |
| kerugian_per_baris | decimal(14,2) | No | 0 | Computed: qty × harga_satuan_snapshot |
| catatan | text | Yes | null | Worker notes |
| created_at | timestamp | Yes | null | |
| updated_at | timestamp | Yes | null | |

**Relationships:**
- belongsTo PaketRetur via `paket_retur_id`
- belongsTo MasterProduk via `master_produk_id`

**Indexes & Unique constraints:**
- Index on `paket_retur_id`
- Composite index on `[paket_retur_id, id]`

---

## cache & cache_locks

Laravel's cache table and locks for distributed caching.

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| key | varchar(255) | No | - | Primary key |
| value | mediumtext | No | - | Cached value |
| expiration | int | No | - | Unix timestamp, indexed |

**Indexes & Unique constraints:**
- Primary key on `key`
- Index on `expiration`

---

## jobs, job_batches, failed_jobs

Laravel's queue infrastructure tables.

**jobs:**
| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| queue | varchar(255) | No | - | Indexed |
| payload | longtext | No | - | |
| attempts | tinyint unsigned | No | - | |
| reserved_at | int unsigned | Yes | null | |
| available_at | int unsigned | No | - | |
| created_at | int unsigned | No | - | |

**job_batches:**
| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | varchar(255) | No | - | Primary key |
| name | varchar(255) | No | - | |
| total_jobs | int | No | - | |
| pending_jobs | int | No | - | |
| failed_jobs | int | No | - | |
| failed_job_ids | longtext | No | - | |
| options | mediumtext | Yes | null | |
| cancelled_at | int | Yes | null | |
| created_at | int | No | - | |
| finished_at | int | Yes | null | |

**failed_jobs:**
| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | bigint | No | auto | Primary key |
| uuid | varchar(255) | No | - | Unique |
| connection | text | No | - | |
| queue | text | No | - | |
| payload | longtext | No | - | |
| exception | longtext | No | - | |
| failed_at | timestamp | No | current | |

---

## Pivot/Junction Tables

No dedicated pivot tables exist in this schema. All many-to-many relationships are implemented through:

1. **Direct foreign keys on the child table** (e.g., `data_resi.brand_id` → `enum_brand.id`)
2. **Composite unique constraints** (e.g., `tabel_kode` has unique `[brand_id, platform_id, ekspedisi_id]`)

The relationship between PaketRetur and other entities is handled through the following junction patterns:
- **PaketRetur → TabelKode**: One-to-One (each paket_retur matches one kode toko)
- **PaketRetur → DataResi**: One-to-One (each paket_retur has one resi record)
- **PaketRetur → DataProduk**: One-to-Many (each paket_retur has multiple products)

---

## Orphan/Unused Tables

### ModelName

**File:** `app/Models/ModelName.php`

This appears to be an unused scaffold model. The class is empty with no fillable attributes, relationships, or business logic. No controllers, services, or other parts of the codebase reference it (except `GeminiVisionService.php` which only imports it as a namespace placeholder).

**Recommendation:** Remove if not actively used.

---

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users {
        bigint id PK
        string name
        string email UK
        timestamp email_verified_at
        string password
        string role
        boolean is_active
        string phone
        timestamp created_at
        timestamp updated_at
    }

    personal_access_tokens {
        bigint id PK
        string tokenable_type
        bigint tokenable_id
        text name
        string token UK
        text abilities
        timestamp last_used_at
        timestamp expires_at
        timestamp created_at
        timestamp updated_at
    }

    enum_brand {
        bigint id PK
        string nama UK
        string slug UK
        string kategori
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    enum_platform {
        bigint id PK
        string nama UK
        string logo_url
        string slug UK
        timestamp created_at
        timestamp updated_at
    }

    enum_ekspedisi {
        bigint id PK
        string nama UK
        string logo_url
        string tipe_format
        text catatan_ocr
        timestamp created_at
        timestamp updated_at
    }

    enum_jenis_shipping {
        bigint id PK
        string nama UK
        string deskripsi
        timestamp created_at
        timestamp updated_at
    }

    master_produk {
        bigint id PK
        string barcode UK
        string nama_produk
        bigint brand_id FK
        decimal harga_satuan
        string satuan
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    master_harga_ongkir_kota {
        bigint id PK
        string kota UK
        decimal harga_ongkir
        string zona
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    tabel_kode {
        bigint id PK
        bigint brand_id FK
        bigint platform_id FK
        bigint ekspedisi_id FK
        string kode_toko
        text keterangan
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    paket_retur {
        uuid id PK
        datetime tanggal
        string status
        bigint worker_tahap1_id FK
        datetime tahap1_completed_at
        bigint worker_tahap2_id FK
        datetime tahap2_completed_at
        bigint tabel_kode_id FK
        decimal total_kerugian
        decimal total_kerugian_produk
        decimal ongkir_kerugian
        string sheets_row_id
        datetime synced_at
        timestamp created_at
        timestamp updated_at
    }

    data_resi {
        bigint id PK
        uuid paket_retur_id FK UK
        bigint jenis_shipping_id FK
        string kode_transit
        string nomor_resi
        string nama_pelanggan
        string alamat_kota
        string nama_pengirim
        string kota_pengirim
        string nama_penerima
        string kota_penerima
        string kota_pelanggan
        longtext ocr_text_raw
        string foto_isi_paket_path
        json confidence_scores
        bigint brand_id FK
        bigint platform_id FK
        bigint ekspedisi_id FK
        boolean has_low_confidence
        timestamp created_at
        timestamp updated_at
    }

    data_produk {
        bigint id PK
        uuid paket_retur_id FK
        bigint master_produk_id FK
        boolean is_manual_input
        string nama_produk_snapshot
        string barcode_snapshot
        string brand_snapshot
        int qty
        decimal harga_satuan_snapshot
        decimal kerugian_per_baris
        text catatan
        timestamp created_at
        timestamp updated_at
    }

    users ||--o{ paket_retur : "worker_tahap1"
    users ||--o{ paket_retur : "worker_tahap2"
    users ||--o{ personal_access_tokens : "tokenable"

    enum_brand ||--o{ master_produk : "hasMany"
    enum_brand ||--o{ data_resi : "hasMany"
    enum_brand ||--o{ tabel_kode : "hasMany"

    enum_platform ||--o{ data_resi : "hasMany"
    enum_platform ||--o{ tabel_kode : "hasMany"

    enum_ekspedisi ||--o{ data_resi : "hasMany"
    enum_ekspedisi ||--o{ tabel_kode : "hasMany"

    enum_jenis_shipping ||--o{ data_resi : "hasMany"

    master_produk ||--o{ data_produk : "hasMany"

    tabel_kode ||--o{ paket_retur : "hasMany"

    paket_retur ||--|| data_resi : "hasOne"
    paket_retur ||--o{ data_produk : "hasMany"
```

---

## Table Ordering Reference

Tables are organized in logical order for documentation purposes:

1. **Authentication/Users** (core users, sessions, tokens)
2. **Enumeration/Lookup Tables** (enum_brand, enum_platform, enum_ekspedisi, enum_jenis_shipping)
3. **Master/Reference Data** (master_produk, master_harga_ongkir_kota, tabel_kode)
4. **Transaction Tables** (paket_retur, data_resi, data_produk)
5. **Infrastructure** (cache, cache_locks, jobs, job_batches, failed_jobs)
