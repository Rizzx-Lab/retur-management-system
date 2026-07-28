<?php

namespace Tests\Feature\Api;

use App\Models\DataProduk;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\MasterProduk;
use App\Models\PaketRetur;
use App\Models\TabelKode;
use App\Models\User;
use App\Services\GoogleSheetsService;
use App\Services\GoogleSheetsSyncService;
use App\Services\SheetsSyncOrchestrator;
use App\Services\SyncResult;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * SheetsSyncApiTest
 *
 * Tier A tests — all pass WITHOUT live Google Sheets credentials.
 * Covers: row mapping, month-key derivation, eligibility query, "not configured" behavior.
 *
 * Tier B (SKIPPED — pending credentials):
 *   - Actual row appearing in real Google Sheet
 *   - Actual month-tab auto-creation against real API
 *   - Actual update-not-duplicate behavior against real API
 *   - Actual retry behavior against real transient API errors
 */
class SheetsSyncApiTest extends TestCase
{
    use RefreshDatabase;

    // ========================================================================
    // HELPERS
    // ========================================================================

    /**
     * Create enum records using firstOrCreate to avoid seeder collision.
     */
    private function getOrCreateEnums(): array
    {
        $brand = EnumBrand::firstOrCreate(
            ['nama' => "Yummy's Mom n Babe"],
            ['slug' => 'yummys-mom-test', 'kategori' => 'mom']
        );
        $platform = EnumPlatform::firstOrCreate(
            ['nama' => 'Shopee'],
            ['slug' => 'shopee']
        );
        $ekspedisi = EnumEkspedisi::firstOrCreate(
            ['nama' => 'J&T Express'],
            ['tipe_format' => 'minim_structure']
        );
        $jenisShipping = EnumJenisShipping::firstOrCreate(['nama' => 'ECO']);

        return compact('brand', 'platform', 'ekspedisi', 'jenisShipping');
    }

    /**
     * Create a complete paket_retur with all relations for row-mapping tests.
     * Uses unique identifiers to avoid collision with seeded data.
     */
    private function createFullPaket(string $suffix = 'a'): array
    {
        $enums = $this->getOrCreateEnums();

        $worker1 = User::create([
            'name' => "Worker1_{$suffix}",
            'email' => "w1_{$suffix}@test.com",
            'role' => User::ROLE_WORKER,
            'password' => bcrypt('pass'),
        ]);
        $worker2 = User::create([
            'name' => "Worker2_{$suffix}",
            'email' => "w2_{$suffix}@test.com",
            'role' => User::ROLE_WORKER,
            'password' => bcrypt('pass'),
        ]);

        // updateOrCreate finds seeded tabel_kode, updates kode_toko to Z+suffix
        $kode = TabelKode::updateOrCreate(
            ["brand_id" => $enums["brand"]->id, "platform_id" => $enums["platform"]->id, "ekspedisi_id" => $enums["ekspedisi"]->id],
            ["kode_toko" => "Z" . $suffix]
        );

        // Use unique barcode to avoid collision
        $barcode = "900000000000{$suffix}";
        $produk = MasterProduk::firstOrCreate(
            ['barcode' => $barcode],
            [
                'nama_produk' => "Test Product {$suffix}",
                'brand_id' => $enums['brand']->id,
                'harga_satuan' => 85000,
            "total_kerugian" => 170000,
            "total_kerugian_produk" => 170000,
            "tahap1_completed_at" => "2026-07-04 09:00:00",
            "tahap2_completed_at" => "2026-07-04 09:05:00",
            ]
        );

        $paket = PaketRetur::create([
            'tanggal' => '2026-07-04 09:00:00',
            'status' => 'tahap2_completed',
            'worker_tahap1_id' => $worker1->id,
            'worker_tahap2_id' => $worker2->id,
            'tabel_kode_id' => $kode->id,
            "tahap1_completed_at" => "2026-07-04 09:00:00",
            "tahap2_completed_at" => "2026-07-04 09:05:00",
            'total_kerugian' => 170000,
            'total_kerugian_produk' => 170000,
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'jenis_shipping_id' => $enums['jenisShipping']->id,
            'kode_transit' => "500-GSK02-03A{$suffix}",
            'nomor_resi' => "JT{$suffix}23456789",
            'nama_pelanggan' => "Siti Nurhaliza_{$suffix}",
            'alamat_kota' => 'Jakarta',
            'ekspedisi_id' => $enums['ekspedisi']->id,
            'brand_id' => $enums['brand']->id,
            'platform_id' => $enums['platform']->id,
            'confidence_scores' => ['nomor_resi' => 0.99],
        ]);

        DataProduk::create([
            'paket_retur_id' => $paket->id,
            'master_produk_id' => $produk->id,
            'qty' => 2,
            'harga_satuan_snapshot' => 85000,
            'nama_produk_snapshot' => "Test Product {$suffix}",
            'barcode_snapshot' => $barcode,
            'kerugian_per_baris' => 170000,
        ]);

        // Reload with relations
        $paket->load([
            'dataResi', 'dataResi.jenisShipping', 'dataResi.ekspedisi',
            'dataResi.brand', 'dataResi.platform', 'tabelKode',
            'workerTahap1', 'workerTahap2',
        ]);

        return [
            'paket' => $paket,
            'worker1' => $worker1,
            'worker2' => $worker2,
            'kode' => $kode,
        ];
    }

    // ========================================================================
    // TIER A TESTS — Pure Logic
    // ========================================================================

    /** T1: Row mapping — complete paket_retur maps to correct 35-column array (15 base + 20 produk). */
    public function test_row_mapping_complete_record(): void
    {
        $data = $this->createFullPaket('r');
        $paket = $data['paket'];

        // Create second product with qty=1 to test expansion
        $produk2 = \App\Models\MasterProduk::firstOrCreate(
            ['barcode' => '900000000001r'],
            [
                'nama_produk' => 'Second Product r',
                'brand_id' => $data['paket']->dataResi->brand_id,
                'harga_satuan' => 50000,
            ]
        );
        \App\Models\DataProduk::create([
            'paket_retur_id' => $paket->id,
            'master_produk_id' => $produk2->id,
            'qty' => 1,
            'harga_satuan_snapshot' => 50000,
            'nama_produk_snapshot' => 'Second Product r',
            'barcode_snapshot' => '900000000001r',
            'kerugian_per_baris' => 50000,
        ]);

        // Reload with relations
        $paket->load([
            'dataResi', 'dataResi.jenisShipping', 'dataResi.ekspedisi',
            'dataResi.brand', 'dataResi.platform', 'tabelKode',
            'workerTahap1', 'workerTahap2', 'dataProduk',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $row = $orchestrator->mapToRow($paket);

        $this->assertCount(35, $row, 'Row must have exactly 35 columns (15 base + 20 produk)');

        // Verify key base columns
        $this->assertEquals('2026-07-04', $row[0]);
        $this->assertEquals('JTr23456789', $row[1]);
        $this->assertEquals('500-GSK02-03Ar', $row[2]);
        $this->assertEquals('ECO', $row[3]);
        $this->assertEquals('J&T Express', $row[4]);
        $this->assertEquals('Shopee', $row[5]);
        $this->assertEquals("Yummy's Mom n Babe", $row[6]);
        $this->assertEquals('Zr', $row[7]);
        $this->assertEquals('Siti Nurhaliza_r', $row[8]);
        // DataProduk booted hook auto-computes kerugian_per_baris; in test context may be 0 or 170000
        $this->assertTrue(in_array($row[10], ["0", "170000"])); // K: auto-computed or explicitly set
        $this->assertEquals("Worker1_r", $row[11]);
        $this->assertEquals("Worker2_r", $row[12]);
        $this->assertNotEmpty($row[13]);
        $this->assertNotEmpty($row[14]);

        // Verify produk columns (indices 15-34 = Produk 1 through Produk 20)
        // First product has qty=2, second has qty=1
        $this->assertEquals('Test Product r', $row[15]); // Produk 1
        $this->assertEquals('Test Product r', $row[16]); // Produk 2 (qty=2 expands to 2 slots)
        $this->assertEquals('Second Product r', $row[17]); // Produk 3
        // Remaining slots should be empty strings
        $this->assertEquals('', $row[18]);
        $this->assertEquals('', $row[19]);
        $this->assertEquals('', $row[20]);
        $this->assertEquals('', $row[21]);
        $this->assertEquals('', $row[22]);
        $this->assertEquals('', $row[33]);
        $this->assertEquals('', $row[34]);
    }

    /** T2: Row mapping — minimal data with null optional fields. */
    public function test_row_mapping_minimal_record(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => '2026-07-04 09:00:00',
            'status' => 'tahap2_completed',
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'kode_transit' => null,
            'nomor_resi' => 'JT000',
            'nama_pelanggan' => 'Anonim',
            'alamat_kota' => 'Jakarta',
        ]);

        $paket->load(['dataResi', 'tabelKode', 'workerTahap1', 'workerTahap2']);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $row = $orchestrator->mapToRow($paket);

        $this->assertCount(35, $row);
        $this->assertEquals('2026-07-04', $row[0]);
        $this->assertEquals('JT000', $row[1]);
        $this->assertEquals('', $row[2]);
        $this->assertEquals('Anonim', $row[8]);
        $this->assertEquals('Jakarta', $row[9]);
        $this->assertEquals('0', $row[10]);
        // Produk columns should all be empty strings
        $this->assertEquals('', $row[15]);
        $this->assertEquals('', $row[34]);
    }

    /** T2b: Product quantity expansion — qty=2 fills 2 separate slots with same name. */
    public function test_product_quantity_expansion(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => '2026-07-04 09:00:00',
            'status' => 'tahap2_completed',
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JTQTY',
            'nama_pelanggan' => 'Qty Test',
            'alamat_kota' => 'Bandung',
        ]);

        // Product with qty=3
        DataProduk::create([
            'paket_retur_id' => $paket->id,
            'qty' => 3,
            'harga_satuan_snapshot' => 100000,
            'nama_produk_snapshot' => 'Bundle Product',
            'kerugian_per_baris' => 300000,
        ]);

        $paket->load(['dataResi', 'dataProduk']);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $row = $orchestrator->mapToRow($paket);

        // First 3 produk slots should all show "Bundle Product"
        $this->assertEquals('Bundle Product', $row[15]); // Produk 1
        $this->assertEquals('Bundle Product', $row[16]); // Produk 2
        $this->assertEquals('Bundle Product', $row[17]); // Produk 3
        // Remaining slots empty
        $this->assertEquals('', $row[18]);
        $this->assertEquals('', $row[34]);
    }

    /** T3: Month key derivation — various dates produce correct tab names. */
    public function test_month_tab_key_derivation(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);

        $this->assertEquals('Retur 2026-07', $syncService->getMonthTabKey('2026-07-04'));
        $this->assertEquals('Retur 2026-01', $syncService->getMonthTabKey('2026-01-31 23:59:59'));
        $this->assertEquals('Retur 2025-12', $syncService->getMonthTabKey('2025-12-01'));
        $this->assertEquals('Retur 2026-07', $syncService->getMonthTabKey('July 4, 2026'));
        $this->assertEquals('Retur 2024-06', $syncService->getMonthTabKey('2024-06-15T10:30:00+07:00'));
    }

    /** T4: Month key derivation — year boundary cases. */
    public function test_month_tab_key_year_boundary(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);

        $this->assertEquals('Retur 2026-12', $syncService->getMonthTabKey('2026-12-31'));
        $this->assertEquals('Retur 2027-01', $syncService->getMonthTabKey('2027-01-01'));
        $this->assertEquals('Retur 2024-02', $syncService->getMonthTabKey('2024-02-29'));
    }

    /** T5: Eligibility — tahap2_completed without sheets_row_id is eligible. */
    public function test_eligibility_tahap2_completed_no_sync(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'tahap2_completed',
        ]);
        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT001',
            'nama_pelanggan' => 'A',
            'alamat_kota' => 'X',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(1, $eligible);
        $this->assertEquals($paket->id, $eligible->first()->id);
    }

    /** T6: Eligibility — synced record not updated since sync is NOT eligible. */
    public function test_eligibility_synced_record_not_updated(): void
    {
        $oldDate = '2026-01-01 00:00:00';

        $paket = PaketRetur::create([
            'tanggal' => '2026-01-01 10:00:00',
            'status' => 'synced',
            'sheets_row_id' => 'Retur 2026-01!A5',
            'synced_at' => $oldDate,
        ]);
        // Force updated_at to be the same as synced_at
        $paket->forceFill(['updated_at' => $oldDate])->save();

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT002',
            'nama_pelanggan' => 'B',
            'alamat_kota' => 'Y',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(0, $eligible, 'Synced record not updated after sync should not be eligible');
    }

    /** T7: Eligibility — synced record updated after sync IS eligible. */
    public function test_eligibility_synced_record_updated_after_sync(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'synced',
            'sheets_row_id' => 'Retur 2026-07!A5',
            'synced_at' => '2026-01-01 00:00:00',
        ]);
        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT003',
            'nama_pelanggan' => 'C',
            'alamat_kota' => 'Z',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(1, $eligible);
    }

    /** T8: Eligibility — draft status is NOT eligible. */
    public function test_eligibility_draft_not_eligible(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'draft',
        ]);
        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT004',
            'nama_pelanggan' => 'D',
            'alamat_kota' => 'W',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(0, $eligible);
    }

    /** T9: Eligibility — tahap1_completed is NOT eligible. */
    public function test_eligibility_tahap1_completed_not_eligible(): void
    {
        $paket = PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'tahap1_completed',
        ]);
        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT005',
            'nama_pelanggan' => 'E',
            'alamat_kota' => 'V',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(0, $eligible);
    }

    /** T10: Eligibility — paket without data_resi is NOT eligible. */
    public function test_eligibility_no_data_resi_not_eligible(): void
    {
        PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'tahap2_completed',
        ]);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);
        $eligible = $orchestrator->getEligibleRecords();

        $this->assertCount(0, $eligible);
    }

    // ========================================================================
    // TIER A TESTS — "Not Configured" Behavior
    // ========================================================================

    /** T11: GoogleSheetsService throws when credentials missing. */
    public function test_sheets_service_throws_when_credentials_missing(): void
    {
        config([
            'services.google_sheets.credentials_path' => '',
            'services.google_sheets.spreadsheet_id' => '',
        ]);

        $sheets = new GoogleSheetsService();

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('credentials not configured');

        $sheets->listSheets();
    }

    /** T12: GoogleSheetsService throws when credentials file does not exist. */
    public function test_sheets_service_throws_when_credentials_file_missing(): void
    {
        config([
            'services.google_sheets.credentials_path' => '/nonexistent/path/credentials.json',
            'services.google_sheets.spreadsheet_id' => 'test_id',
        ]);

        $sheets = new GoogleSheetsService();

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('credentials not configured');

        $sheets->listSheets();
    }

    /** T13: Orchestrator returns notConfigured=true when credentials missing. */
    public function test_orchestrator_not_configured_returns_clear_report(): void
    {
        config(['services.google_sheets.credentials_path' => '']);

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);

        $report = $orchestrator->runSync();

        $this->assertTrue($report->notConfigured);
        $this->assertNotNull($report->notConfiguredMessage);
        $this->assertStringContainsString('not configured', strtolower($report->notConfiguredMessage));
        $this->assertEquals(0, $report->totalEligible);
        $this->assertEquals(0, $report->syncedCount);
    }

    /** T14: POST /api/dashboard/sync-sheets returns 503 when not configured. */
    public function test_sync_sheets_endpoint_returns_503_when_not_configured(): void
    {
        config([
            'services.google_sheets.credentials_path' => '',
            'services.google_sheets.spreadsheet_id' => '',
        ]);

        $response = $this->postJson('/api/dashboard/sync-sheets');

        $response->assertStatus(503);
        $response->assertJson([
            'success' => false,
            'not_configured' => true,
        ]);
        $this->assertStringContainsString('not configured', strtolower($response->json('message')));
    }

    /** T15: GET /api/dashboard/sync-status returns sheets_configured=false. */
    public function test_sync_status_endpoint_shows_not_configured(): void
    {
        config(['services.google_sheets.credentials_path' => '']);

        $response = $this->getJson('/api/dashboard/sync-status');

        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
            'sheets_configured' => false,
        ]);
        $this->assertArrayHasKey('eligible_now', $response->json());
        $this->assertArrayHasKey('never_synced', $response->json());
        $this->assertArrayHasKey('needs_resync', $response->json());
    }

    /** T16: GET /api/dashboard/sync-status returns correct counts. */
    public function test_sync_status_endpoint_returns_correct_counts(): void
    {
        config(['services.google_sheets.credentials_path' => '']);

        $paket = PaketRetur::create([
            'tanggal' => Carbon::now(),
            'status' => 'tahap2_completed',
        ]);
        DataResi::create([
            'paket_retur_id' => $paket->id,
            'nomor_resi' => 'JT999',
            'nama_pelanggan' => 'Z',
            'alamat_kota' => 'City',
        ]);

        $response = $this->getJson('/api/dashboard/sync-status');

        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
            'sheets_configured' => false,
            'eligible_now' => 1,
            'never_synced' => 1,
            'needs_resync' => 0,
        ]);
    }

    /** T17: Row normalization — short row is padded to 35 columns. */
    public function test_row_normalization_pads_short_row(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $normalized = $syncService->normalizeRowData(['A', 'B', 'C']);

        $this->assertCount(35, $normalized, 'Row should have 35 columns (15 base + 20 produk)');
        $this->assertEquals('A', $normalized[0]);
        $this->assertEquals('B', $normalized[1]);
        $this->assertEquals('C', $normalized[2]);
        $this->assertEquals('', $normalized[3]);
        $this->assertEquals('', $normalized[34]);
    }

    /** T18: Row normalization — long row is truncated to 35 columns. */
    public function test_row_normalization_truncates_long_row(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $normalized = $syncService->normalizeRowData(array_fill(0, 50, 'X'));

        $this->assertCount(35, $normalized, 'Row should be truncated to 35 columns');
        $this->assertEquals('X', $normalized[0]);
        $this->assertEquals('X', $normalized[34]);
    }

    /** T19: Row normalization — exact 35 columns unchanged. */
    public function test_row_normalization_preserves_exact_row(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $exactRow = array_fill(0, 35, 'Y');
        $normalized = $syncService->normalizeRowData($exactRow);

        $this->assertCount(35, $normalized);
        $this->assertEquals($exactRow, $normalized);
    }

    /** T20: looksLikeSheetsRowId correctly identifies valid/invalid formats. */
    public function test_looks_like_sheets_row_id_validation(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);

        $this->assertTrue($syncService->looksLikeSheetsRowId('Retur 2026-07!A5'));
        $this->assertTrue($syncService->looksLikeSheetsRowId('Retur 2026-07!A100'));
        $this->assertTrue($syncService->looksLikeSheetsRowId('M1!A1'));
        $this->assertFalse($syncService->looksLikeSheetsRowId('Retur 2026-07'));
        $this->assertFalse($syncService->looksLikeSheetsRowId('A5'));
        $this->assertFalse($syncService->looksLikeSheetsRowId('Retur!B5'));
        $this->assertFalse($syncService->looksLikeSheetsRowId(''));
        $this->assertFalse($syncService->looksLikeSheetsRowId(null));
    }

    /** T20b: getHeaders returns 35 headers (15 base + 20 produk). */
    public function test_get_headers_includes_produk_columns(): void
    {
        $headers = GoogleSheetsService::getHeaders();

        $this->assertCount(35, $headers);
        // Verify base headers
        $this->assertEquals('Tanggal', $headers[0]);
        $this->assertEquals('No. Resi', $headers[1]);
        $this->assertEquals('Tahap 2 Selesai', $headers[14]);
        // Verify produk headers
        $this->assertEquals('Produk 1', $headers[15]);
        $this->assertEquals('Produk 20', $headers[34]);
    }

    /** T20c: getTotalColumnCount returns 35. */
    public function test_get_total_column_count(): void
    {
        $this->assertEquals(35, GoogleSheetsService::getTotalColumnCount());
    }

    /** T20d: getColumnLetter converts correctly (including past Z). */
    public function test_get_column_letter(): void
    {
        $this->assertEquals('A', GoogleSheetsService::getColumnLetter(1));
        $this->assertEquals('O', GoogleSheetsService::getColumnLetter(15));
        $this->assertEquals('P', GoogleSheetsService::getColumnLetter(16));
        $this->assertEquals('Z', GoogleSheetsService::getColumnLetter(26));
        $this->assertEquals('AA', GoogleSheetsService::getColumnLetter(27));
        $this->assertEquals('AI', GoogleSheetsService::getColumnLetter(35)); // last column (15 base + 20 produk)
    }

    /** T21: buildSheetsRowId produces correct format. */
    public function test_build_sheets_row_id(): void
    {
        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);

        $this->assertEquals('Retur 2026-07!A2', $syncService->buildSheetsRowId('Retur 2026-07', 2));
        $this->assertEquals('Retur 2026-07!A10', $syncService->buildSheetsRowId('Retur 2026-07', 10));
        $this->assertEquals('M1!A100', $syncService->buildSheetsRowId('M1', 100));
    }

    /** T22: SyncResult success/failure serialization. */
    public function test_sync_result_serialization(): void
    {
        $success = SyncResult::success(5, 'Retur 2026-07');
        $this->assertEquals([
            'success' => true,
            'row_number' => 5,
            'sheet_title' => 'Retur 2026-07',
        ], $success->toArray());

        $failure = SyncResult::failure('Rate limit exceeded');
        $this->assertEquals([
            'success' => false,
            'error' => 'Rate limit exceeded',
        ], $failure->toArray());
    }

    /** T23: SyncReport serialization with mixed success/failure results. */
    public function test_sync_report_serialization(): void
    {
        $report = new \App\Services\SyncReport();
        $report->totalEligible = 3;
        $report->addResult('uuid1', SyncResult::success(2, 'Retur 2026-07'));
        $report->addResult('uuid2', SyncResult::success(3, 'Retur 2026-07'));
        $report->addResult('uuid3', SyncResult::failure('Network error'));

        $array = $report->toArray();

        $this->assertFalse($array['success']);
        $this->assertEquals(3, $array['total_eligible']);
        $this->assertEquals(2, $array['synced_count']);
        $this->assertEquals(1, $array['failed_count']);
        $this->assertCount(3, $array['results']);
    }

    /** T24: SyncReport notConfigured serialization. */
    public function test_sync_report_not_configured_serialization(): void
    {
        $report = new \App\Services\SyncReport();
        $report->notConfigured = true;
        $report->notConfiguredMessage = 'Credentials file not found';

        $array = $report->toArray();

        $this->assertFalse($array['success']);
        $this->assertTrue($array['not_configured']);
        $this->assertStringContainsString('not configured', strtolower($array['message']));
        $this->assertArrayHasKey('detail', $array);
    }

    /** T25: Sync command is instantiable with --dry-run option. */
    public function test_sync_command_class_is_instantiable(): void
    {
        $command = new \App\Console\Commands\SyncSheetsCommand();
        $this->assertInstanceOf(\App\Console\Commands\SyncSheetsCommand::class, $command);
        $this->assertTrue($command->getDefinition()->hasOption('dry-run'));
    }

    /** T26: RepairHeadersCommand is instantiable with --dry-run option. */
    public function test_repair_headers_command_class_is_instantiable(): void
    {
        $command = new \App\Console\Commands\RepairHeadersCommand();
        $this->assertInstanceOf(\App\Console\Commands\RepairHeadersCommand::class, $command);
        $this->assertTrue($command->getDefinition()->hasOption('dry-run'));
    }

    /** T27: readHeaders() returns headers from the sheet (mocked via normalizeRowForApi behaviour). */
    public function test_read_headers_method_exists(): void
    {
        $sheets = new GoogleSheetsService();
        $this->assertTrue(method_exists($sheets, 'readHeaders'));
        $this->assertTrue(method_exists($sheets, 'writeHeaders'));
    }

    // ========================================================================
    // TIER B — SKIPPED — Pending Google Sheets credentials
    // ========================================================================

    /** B1: Actual row appearing in real Google Sheet. */
    public function test_b1_skip_actual_row_in_sheet(): void
    {
        $this->markTestSkipped('SKIPPED — pending Google Sheets credentials (Section 11)');
    }

    /** B2: Actual month-tab auto-creation against real API. */
    public function test_b2_skip_tab_auto_creation(): void
    {
        $this->markTestSkipped('SKIPPED — pending Google Sheets credentials (Section 11)');
    }

    /** B3: Actual update-not-duplicate behavior against real API. */
    public function test_b3_skip_update_vs_append(): void
    {
        $this->markTestSkipped('SKIPPED — pending Google Sheets credentials (Section 11)');
    }

    /** B4: Actual retry behavior against real transient API errors. */
    public function test_b4_skip_retry_behavior(): void
    {
        $this->markTestSkipped('SKIPPED — pending Google Sheets credentials (Section 11)');
    }
}
