# Sistem Pendataan & Manajemen Retur Produk

> **Lihat [`context.md`](./context.md) untuk detail lengkap proyek.**

Sistem web PWA untuk menggantikan alur kerja manual pendataan barang retur yang saat ini berjalan di AppSheet + Google Sheets.

## Struktur Proyek

```
retur/
├── backend/              # Laravel API Backend
│   ├── app/
│   │   ├── Http/Controllers/Api/
│   │   │   ├── Resi/      # Tahap 1: Scan Resi (OCR)
│   │   │   ├── Produk/    # Tahap 2: Scan Produk (Barcode)
│   │   │   └── Dashboard/ # Dashboard & Analytics
│   │   └── Models/
│   │       └── Master/    # Data Master (Kode, Harga)
│   └── config/
├── frontend/             # React PWA Frontend
│   ├── src/
│   │   ├── views/
│   │   │   ├── worker/   # Mobile-first worker UI
│   │   │   └── dashboard/# Desktop dashboard UI
│   │   ├── components/
│   │   │   └── shared/   # Reusable components
│   │   ├── services/      # API integration
│   │   └── types/        # TypeScript definitions
│   └── public/           # PWA assets
└── samples/              # (Opsional) Sample resi untuk testing
```

## Prerequisites

- **PHP** 8.2+
- **Composer** 2.x
- **Node.js** 18+
- **npm** 9+
- **MySQL** 8.0+ (atau gunakan SQLite untuk development)

## Setup Instructions

### 1. Clone & Environment Setup

```bash
# Clone repository
cd retur

# Setup backend
cd backend
cp .env.example .env
php artisan key:generate

# Setup frontend
cd ../frontend
cp .env.example .env
```

### 2. Backend Configuration

Edit `backend/.env` dengan kredensial Anda:

```env
# Database (MySQL)
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=retur_app
DB_USERNAME=root
DB_PASSWORD=your_password

# Google Gemini API
GEMINI_API_KEY=your_gemini_api_key

# Google Sheets
GOOGLE_SHEETS_CREDENTIALS_PATH=/path/to/credentials.json
GOOGLE_SHEETS_SPREADSHEET_ID=your_spreadsheet_id
```

#### Membuat Database MySQL

```bash
mysql -u root -p
CREATE DATABASE retur_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

#### Install Backend Dependencies

```bash
cd backend
composer install
```

### 3. Frontend Configuration

Edit `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

#### Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Menjalankan Development Server

**Terminal 1 - Backend:**
```bash
cd backend
php artisan serve
# Server berjalan di http://localhost:8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
# Server berjalan di http://localhost:5173
```

### 5. Testing PWA (Optional)

Untuk testing PWA secara lokal dengan HTTPS:

1. Gunakan ngrok atau similar untuk expose frontend
2. Atau gunakan `npm run preview` dengan konfigurasi HTTPS

## Stack Teknis

| Komponen | Teknologi |
|----------|-----------|
| Backend API | Laravel 12 (PHP 8.2+) |
| Frontend | React 18 + TypeScript + Vite |
| PWA | vite-plugin-pwa |
| AI Vision | Google Gemini Vision API |
| Barcode | ZXing / html5-qrcode |
| Database | MySQL (default) / SQLite (dev) |
| Sheets Sync | Google Sheets API v4 |
| Auth | Laravel Sanctum |

## Development

### Backend Commands

```bash
# Generate API key
php artisan key:generate

# Run migrations (for Prompt 2+)
php artisan migrate

# Create controller
php artisan make:controller Api/Resi/ResiController

# Create model
php artisan make:model ModelName

# Run tests
php artisan test
```

### Frontend Commands

```bash
# Development server
npm run dev

# Build for production
npm run build

# Type checking
npm run lint
npm run tsc
```

## Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────┐
│                     Mobile PWA (Worker)                    │
│  ┌──────────────┐  ┌──────────────┐                         │
│  │  Tahap 1     │  │  Tahap 2     │                         │
│  │  Scan Resi   │  │  Scan Produk │                         │
│  │  (Camera)    │  │  (Barcode)   │                         │
│  └──────┬───────┘  └──────┬───────┘                         │
└─────────┼─────────────────┼─────────────────────────────────┘
          │                 │
          ▼                 ▼
┌─────────────────────────────────────────────────────────────┐
│                    Laravel API Backend                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  OCR/Vision  │  │   Produk     │  │  Dashboard   │      │
│  │   Service    │  │   Service   │  │   Service    │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │               │
│  ┌──────▼──────────────────▼──────────────────▼───────┐     │
│  │                    MySQL Database                    │     │
│  └─────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────┐
│                   Google Sheets (Sync)                       │
│  Tab per bulan, rotasi otomatis                              │
└─────────────────────────────────────────────────────────────┘
```

## Referensi

- [Context.md](./context.md) - Sumber kebenaran utama proyek
- [Laravel Documentation](https://laravel.com/docs/)
- [Vite PWA Plugin](https://vite-pwa-org.netlify.app/)
- [Google Gemini API](https://ai.google.dev/)
- [Google Sheets API](https://developers.google.com/sheets/api)

---

*Last Updated: 2026-07-02*
