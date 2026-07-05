<?php

use App\Http\Controllers\Api\Dashboard\DashboardController;
use App\Http\Controllers\Api\EnumController;
use App\Http\Controllers\Api\Master\MasterHargaOngkirController;
use App\Http\Controllers\Api\Master\MasterProdukController;
use App\Http\Controllers\Api\Master\TabelKodeController;
use App\Http\Controllers\Api\Produk\ProdukController;
use App\Http\Controllers\Api\Resi\ResiController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - Tahap 1: Resi Scan
|--------------------------------------------------------------------------
|
| Per context.md Section 3 - Tahap 1 steps 1-9
|
*/

// Enum/lookup routes (read-only, used by worker UI dropdowns)
Route::get('/enums/jenis-shipping', [EnumController::class, 'jenisShipping'])->name('enums.jenis-shipping');
Route::get('/enums/ekspedisi', [EnumController::class, 'ekspedisi'])->name('enums.ekspedisi');
Route::get('/enums/platform', [EnumController::class, 'platform'])->name('enums.platform');
Route::get('/enums/brand', [EnumController::class, 'brand'])->name('enums.brand');

// Stats routes
Route::get('/stats/worker', [StatsController::class, 'workerStats'])->name('stats.worker');

// Resi routes
Route::prefix('resi')->group(function () {
    // GET /api/resi/recent — entries from last 24 hours (worker Recent Data tab)
    Route::get('/recent', [ResiController::class, 'recent'])->name('resi.recent');

    // GET /api/resi/daily-stats?date=YYYY-MM-DD — hourly breakdown (worker Date tab)
    Route::get('/daily-stats', [ResiController::class, 'dailyStats'])->name('resi.daily-stats');

    // POST /api/resi/scan - Upload resi image and process OCR
    Route::post('/scan', [ResiController::class, 'scan'])->name('resi.scan');

    // DELETE /api/resi/{paketId} — delete paket entry
    // NOTE: declared BEFORE GET so DELETE is matched first (same URL pattern)
    Route::delete('/{paketId}', [ResiController::class, 'destroy'])->name('resi.destroy');

    // GET /api/resi/{paketId} - Get extracted data for review
    Route::get('/{paketId}', [ResiController::class, 'show'])->name('resi.show');

    // PATCH /api/resi/{paketId} - Worker corrects extracted fields
    Route::patch('/{paketId}', [ResiController::class, 'correct'])->name('resi.correct');

    // POST /api/resi/{paketId}/complete - Mark Tahap 1 complete, attach photo
    Route::post('/{paketId}/complete', [ResiController::class, 'complete'])->name('resi.complete');

    // POST /api/resi/manual - Create a paket manually (fallback when extraction unavailable)
    Route::post('/manual', [ResiController::class, 'manual'])->name('resi.manual');
});

/*
|--------------------------------------------------------------------------
| API Routes - Tahap 2: Produk Scan
|--------------------------------------------------------------------------
|
| Per context.md Section 3 - Tahap 2 steps 1-5
| Barcode decoding is client-side (ZXing/html5-qrcode) — per Section 7
|
*/

// POST /api/produk/lookup-barcode - Look up barcode against master_produk
Route::post('/produk/lookup-barcode', [ProdukController::class, 'lookupBarcode'])
    ->name('produk.lookup-barcode');

// Routes that require a paketId
Route::prefix('produk/{paketId}')->group(function () {
    // GET /api/produk/{paketId}/ringkasan - Summary of all lines + total kerugian
    Route::get('/ringkasan', [ProdukController::class, 'ringkasan'])
        ->name('produk.ringkasan');

    // POST /api/produk/{paketId}/tambah - Add a product line
    Route::post('/tambah', [ProdukController::class, 'tambahProduk'])
        ->name('produk.tambah');

    // POST /api/produk/{paketId}/selesai - Finalize Tahap 2
    Route::post('/selesai', [ProdukController::class, 'selesai'])
        ->name('produk.selesai');

    // PATCH /api/produk/{paketId}/{dataProdukId} - Edit a product line
    Route::patch('/{dataProdukId}', [ProdukController::class, 'editProduk'])
        ->name('produk.edit');

    // DELETE /api/produk/{paketId}/{dataProdukId} - Remove a product line
    Route::delete('/{dataProdukId}', [ProdukController::class, 'hapusProduk'])
        ->name('produk.hapus');
});

/*
|--------------------------------------------------------------------------
| API Routes - Dashboard (Atasan)
|--------------------------------------------------------------------------
|
| Per context.md Section 3 & 4: Dashboard atasan features
| NOTE: Authentication not yet implemented — all routes open.
| Auth middleware (Atasan role) will be added in future auth prompt.
|
*/

Route::prefix('dashboard')->name('dashboard.')->group(function () {
    // Analytics
    Route::get('/kerugian-trend', [DashboardController::class, 'kerugianTrend'])
        ->name('kerugian-trend');
    Route::get('/platform-distribution', [DashboardController::class, 'platformDistribution'])
        ->name('platform-distribution');
    Route::get('/top-customers', [DashboardController::class, 'topCustomers'])
        ->name('top-customers');
    Route::get('/summary', [DashboardController::class, 'summary'])
        ->name('summary');

    // Google Sheets sync (on-demand trigger for Atasan)
    Route::post('/sync-sheets', [DashboardController::class, 'syncSheets'])
        ->name('sync-sheets');
    Route::get('/sync-status', [DashboardController::class, 'syncStatus'])
        ->name('sync-status');
});

/*
|--------------------------------------------------------------------------
| API Routes - Master Data Management
|--------------------------------------------------------------------------
|
| CRUD for master data tables (brand, platform, ekspedisi, jenis_shipping,
| master_produk, tabel_kode, master_harga_ongkir_kota).
|
*/

// Enum CRUD (brand, platform, ekspedisi, jenis_shipping)
Route::prefix('enums')->name('enums.')->group(function () {
    // Brand
    Route::get('/brand/list', [EnumController::class, 'brandList'])->name('brand.list');
    Route::post('/brand', [EnumController::class, 'brandStore'])->name('brand.store');
    Route::get('/brand/{id}', [EnumController::class, 'brandShow'])->name('brand.show');
    Route::patch('/brand/{id}', [EnumController::class, 'brandUpdate'])->name('brand.update');
    Route::delete('/brand/{id}', [EnumController::class, 'brandDestroy'])->name('brand.destroy');

    // Platform
    Route::get('/platform/list', [EnumController::class, 'platformList'])->name('platform.list');
    Route::post('/platform', [EnumController::class, 'platformStore'])->name('platform.store');
    Route::get('/platform/{id}', [EnumController::class, 'platformShow'])->name('platform.show');
    Route::patch('/platform/{id}', [EnumController::class, 'platformUpdate'])->name('platform.update');
    Route::delete('/platform/{id}', [EnumController::class, 'platformDestroy'])->name('platform.destroy');

    // Ekspedisi
    Route::get('/ekspedisi/list', [EnumController::class, 'ekspedisiList'])->name('ekspedisi.list');
    Route::post('/ekspedisi', [EnumController::class, 'ekspedisiStore'])->name('ekspedisi.store');
    Route::get('/ekspedisi/{id}', [EnumController::class, 'ekspedisiShow'])->name('ekspedisi.show');
    Route::patch('/ekspedisi/{id}', [EnumController::class, 'ekspedisiUpdate'])->name('ekspedisi.update');
    Route::delete('/ekspedisi/{id}', [EnumController::class, 'ekspedisiDestroy'])->name('ekspedisi.destroy');

    // Jenis Shipping
    Route::get('/jenis-shipping/list', [EnumController::class, 'jenisShippingList'])->name('jenis-shipping.list');
    Route::post('/jenis-shipping', [EnumController::class, 'jenisShippingStore'])->name('jenis-shipping.store');
    Route::get('/jenis-shipping/{id}', [EnumController::class, 'jenisShippingShow'])->name('jenis-shipping.show');
    Route::patch('/jenis-shipping/{id}', [EnumController::class, 'jenisShippingUpdate'])->name('jenis-shipping.update');
    Route::delete('/jenis-shipping/{id}', [EnumController::class, 'jenisShippingDestroy'])->name('jenis-shipping.destroy');
});

// Master Produk
Route::prefix('master/produk')->name('master.produk.')->group(function () {
    Route::get('/', [MasterProdukController::class, 'index'])->name('index');
    Route::post('/', [MasterProdukController::class, 'store'])->name('store');
    Route::get('/{masterProduk}', [MasterProdukController::class, 'show'])->name('show');
    Route::patch('/{masterProduk}', [MasterProdukController::class, 'update'])->name('update');
    Route::delete('/{masterProduk}', [MasterProdukController::class, 'destroy'])->name('destroy');
});

// Master Harga Ongkir
Route::prefix('master/harga-ongkir')->name('master.harga-ongkir.')->group(function () {
    Route::get('/', [MasterHargaOngkirController::class, 'index'])->name('index');
    Route::post('/', [MasterHargaOngkirController::class, 'store'])->name('store');
    Route::get('/{id}', [MasterHargaOngkirController::class, 'show'])->name('show');
    Route::patch('/{id}', [MasterHargaOngkirController::class, 'update'])->name('update');
    Route::delete('/{id}', [MasterHargaOngkirController::class, 'destroy'])->name('destroy');
});

// Tabel Kode
Route::prefix('master/tabel-kode')->name('master.tabel-kode.')->group(function () {
    Route::get('/', [TabelKodeController::class, 'index'])->name('index');
    Route::post('/', [TabelKodeController::class, 'store'])->name('store');
    Route::get('/{tabelKode}', [TabelKodeController::class, 'show'])->name('show');
    Route::patch('/{tabelKode}', [TabelKodeController::class, 'update'])->name('update');
    Route::delete('/{tabelKode}', [TabelKodeController::class, 'destroy'])->name('destroy');
});

/*
|--------------------------------------------------------------------------
| API Routes - User Management
|--------------------------------------------------------------------------
|
| CRUD for users (worker + atasan roles).
| NOTE: Authentication not yet implemented.
|
*/

Route::prefix('users')->name('users.')->group(function () {
    Route::get('/', [UserController::class, 'index'])->name('index');
    Route::post('/', [UserController::class, 'store'])->name('store');
    Route::get('/{user}', [UserController::class, 'show'])->name('show');
    Route::patch('/{user}', [UserController::class, 'update'])->name('update');
    Route::delete('/{user}', [UserController::class, 'destroy'])->name('destroy');
});
