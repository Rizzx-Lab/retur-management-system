<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Dashboard\BrandPerformanceController;
use App\Http\Controllers\Api\Dashboard\DashboardController;
use App\Http\Controllers\Api\EnumController;
use App\Http\Controllers\Api\Master\MasterHargaOngkirController;
use App\Http\Controllers\Api\Master\MasterProdukController;
use App\Http\Controllers\Api\Master\TabelKodeController;
use App\Http\Controllers\Api\PaketController;
use App\Http\Controllers\Api\Produk\ProdukController;
use App\Http\Controllers\Api\Resi\ResiController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - Authentication
|--------------------------------------------------------------------------
|
| Rate limiting: 5 attempts per minute for login (brute-force protection).
| Token expiration: 7 days (configurable via AUTH_TOKEN_EXPIRY_DAYS).
|
*/

/*
|--------------------------------------------------------------------------
| Public Authentication Routes (Rate Limited)
|--------------------------------------------------------------------------
*/
Route::middleware('throttle:5,1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login'])->name('auth.login');
});

Route::middleware('auth:sanctum')->group(function () {
    /*
    |--------------------------------------------------------------------------
    | Authenticated Routes
    |--------------------------------------------------------------------------
    */
    Route::get('/auth/me', [AuthController::class, 'me'])->name('auth.me');
    Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::post('/auth/refresh', [AuthController::class, 'refresh'])->name('auth.refresh');
});

/*
|--------------------------------------------------------------------------
| Enum/lookup routes (read-only, dipakai dropdown worker UI)
|--------------------------------------------------------------------------
|
| FIX: sebelumnya sama sekali terbuka tanpa login. Sekarang wajib login
| (auth:sanctum) -- tapi TIDAK dibatasi role tertentu, karena worker
| (bukan cuma atasan) juga butuh dropdown ini buat Tahap 1 & 2.
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/enums/jenis-shipping', [EnumController::class, 'jenisShipping'])->name('enums.jenis-shipping');
    Route::get('/enums/ekspedisi', [EnumController::class, 'ekspedisi'])->name('enums.ekspedisi');
    Route::get('/enums/platform', [EnumController::class, 'platform'])->name('enums.platform');
    Route::get('/enums/brand', [EnumController::class, 'brand'])->name('enums.brand');

    // Stats routes
    Route::get('/stats/worker', [StatsController::class, 'workerStats'])->name('stats.worker');

    /*
    |----------------------------------------------------------------------
    | API Routes - Tahap 1: Resi Scan
    |----------------------------------------------------------------------
    */
    Route::prefix('resi')->group(function () {
        Route::get('/recent', [ResiController::class, 'recent'])->name('resi.recent');
        Route::get('/daily-stats', [ResiController::class, 'dailyStats'])->name('resi.daily-stats');
        Route::post('/scan', [ResiController::class, 'scan'])->name('resi.scan');

        // NOTE: declared BEFORE GET so DELETE is matched first (same URL pattern)
        Route::delete('/{paketId}', [ResiController::class, 'destroy'])->name('resi.destroy');
        Route::get('/{paketId}', [ResiController::class, 'show'])->name('resi.show');
        Route::patch('/{paketId}', [ResiController::class, 'correct'])->name('resi.correct');
        Route::post('/{paketId}/complete', [ResiController::class, 'complete'])->name('resi.complete');
        Route::post('/manual', [ResiController::class, 'manual'])->name('resi.manual');
    });

    /*
    |----------------------------------------------------------------------
    | API Routes - Tahap 2: Produk Scan
    |----------------------------------------------------------------------
    */
    Route::post('/produk/lookup-barcode', [ProdukController::class, 'lookupBarcode'])
        ->name('produk.lookup-barcode');

    Route::get('/produk/search', [ProdukController::class, 'searchProduk'])
        ->name('produk.search');

    Route::prefix('produk/{paketId}')->group(function () {
        Route::get('/ringkasan', [ProdukController::class, 'ringkasan'])
            ->name('produk.ringkasan');
        Route::post('/tambah', [ProdukController::class, 'tambahProduk'])
            ->name('produk.tambah');
        Route::post('/selesai', [ProdukController::class, 'selesai'])
            ->name('produk.selesai');
        Route::patch('/{dataProdukId}', [ProdukController::class, 'editProduk'])
            ->name('produk.edit');
        Route::delete('/{dataProdukId}', [ProdukController::class, 'hapusProduk'])
            ->name('produk.hapus');
    });
});

/*
|--------------------------------------------------------------------------
| API Routes - Dashboard, Master Data, User Management (KHUSUS ATASAN)
|--------------------------------------------------------------------------
|
| FIX PENTING: sebelumnya SEMUA route di bawah ini terbuka tanpa login sama
| sekali (komentar lama bilang "Authentication not yet implemented"). Ini
| lubang keamanan nyata: siapapun bisa hapus/edit data master, bikin/hapus
| user, atau lihat data analitik kerugian tanpa login, cukup panggil
| endpoint-nya langsung (mis. lewat Postman), karena RoleBasedRoute di
| frontend cuma ngeblok TAMPILAN halaman React, bukan API-nya.
|
| Sekarang semua digroup pakai ['auth:sanctum', 'role:atasan'] -- wajib
| login DAN role user-nya harus 'atasan'. Middleware 'role' didefinisikan
| di app/Http/Middleware/EnsureUserHasRole.php (file baru, perlu didaftarkan
| aliasnya di bootstrap/app.php).
*/
Route::middleware(['auth:sanctum', 'role:atasan'])->group(function () {

    // Dashboard analytics + Sheets sync
    Route::prefix('dashboard')->name('dashboard.')->group(function () {
        Route::get('/kerugian-trend', [DashboardController::class, 'kerugianTrend'])
            ->name('kerugian-trend');
        Route::get('/platform-distribution', [DashboardController::class, 'platformDistribution'])
            ->name('platform-distribution');
        Route::get('/ekspedisi-distribution', [DashboardController::class, 'ekspedisiDistribution'])
            ->name('ekspedisi-distribution');
        Route::get('/top-customers', [DashboardController::class, 'topCustomers'])
            ->name('top-customers');
        Route::get('/summary', [DashboardController::class, 'summary'])
            ->name('summary');
        Route::post('/sync-sheets', [DashboardController::class, 'syncSheets'])
            ->name('sync-sheets');
        Route::get('/sync-status', [DashboardController::class, 'syncStatus'])
            ->name('sync-status');
        Route::get('/platform/{id}/detail', [DashboardController::class, 'platformDetail'])
            ->name('platform.detail');
        Route::get('/ekspedisi/{id}/detail', [DashboardController::class, 'ekspedisiDetail'])
            ->name('ekspedisi.detail');
        Route::get('/pelanggan-list', [DashboardController::class, 'pelangganList'])
            ->name('pelanggan-list');
        Route::get('/pelanggan/{name}/detail', [DashboardController::class, 'pelangganDetail'])
            ->name('pelanggan.detail');
        Route::get('/kota-distribution', [DashboardController::class, 'kotaDistribution'])
            ->name('kota-distribution');
        Route::get('/unresolved-ongkir-kota', [DashboardController::class, 'unresolvedOngkirKota'])
            ->name('unresolved-ongkir-kota');
        Route::get('/brand-performance', [BrandPerformanceController::class, 'index'])
            ->name('brand-performance');
        Route::get('/brand-performance/history', [BrandPerformanceController::class, 'historical'])
            ->name('brand-performance.history');
    });

    // Enum CRUD (brand, platform, ekspedisi, jenis_shipping) -- dipakai Dashboard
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

    // User Management -- paling sensitif, wajib atasan
    Route::prefix('users')->name('users.')->group(function () {
        Route::get('/', [UserController::class, 'index'])->name('index');
        Route::post('/', [UserController::class, 'store'])->name('store');
        Route::get('/{user}', [UserController::class, 'show'])->name('show');
        Route::patch('/{user}', [UserController::class, 'update'])->name('update');
        Route::delete('/{user}', [UserController::class, 'destroy'])->name('destroy');
    });

    // Paket / Data Paket -- read-only admin listing (write = worker scan flow)
    Route::prefix('paket')->name('paket.')->group(function () {
        Route::get('/list', [PaketController::class, 'index'])->name('list');
        Route::get('/{id}', [PaketController::class, 'show'])->name('show');
    });
});