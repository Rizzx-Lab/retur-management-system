<?php

namespace Tests\Feature\Api;

use Tests\TestCase;
use App\Models\PaketRetur;
use App\Models\DataProduk;
use App\Models\MasterProduk;
use App\Models\EnumBrand;
use App\Models\EnumPlatform;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\TabelKode;
use Illuminate\Foundation\Testing\DatabaseMigrations;

/**
 * Tahap2EdgeCaseTest — Edge case tests for Tahap 2 (barcode scan + produk matching).
 *
 * Uses DatabaseMigrations (fresh DB per test) so test data isolation is guaranteed.
 * setUp() creates the master_produk record each time the database is fresh.
 *
 * Edge cases:
 *   E1:  Very large qty (9999) — integer range + decimal precision
 *   E2:  Very high harga_satuan (10M) — decimal 14,2 range
 *   E3:  Duplicate barcode scans create multiple lines
 *   E4:  Finalize with max safe extreme values
 *   E5:  Edit after finalize blocked (409)
 *   E6:  Delete after finalize blocked (409)
 *   E7:  needs_resync = 0 after normal completion
 *   E8:  Draft status blocks all Tahap 2 operations
 *   E9:  LookupBarcode with various string formats
 *  E10:  Finalize with single product (minimum entry)
 */
class Tahap2EdgeCaseTest extends TestCase
{
    use DatabaseMigrations;

    // Fixed enum IDs seeded by migrations:
    // enum_jenis_shipping.id=1 (ECO), enum_ekspedisi.id=1 (J&T Express)
    // enum_platform.id=1 (Shopee), enum_brand.id=1 ("Yummy's Mom n Babe")
    private int $brandId = 1;
    private int $platformId = 1;
    private int $ekspedisiId = 1;
    private int $masterProdukId;
    private string $masterProdukBarcode = '8998123450001';

    protected function setUp(): void
    {
        parent::setUp();
        // Create master_produk in the fresh database.
        $produk = MasterProduk::create([
            'brand_id' => $this->brandId,
            'nama_produk' => "Yummy's Mom Body Butter 200ml",
            'barcode' => $this->masterProdukBarcode,
            'harga_satuan' => 85000,
            'satuan' => 'pcs',
            'is_active' => true,
        ]);
        $this->masterProdukId = $produk->id;
    }

    private function createTabelKode(): void
    {
        TabelKode::create([
            'brand_id' => $this->brandId,
            'platform_id' => $this->platformId,
            'ekspedisi_id' => $this->ekspedisiId,
            'kode_toko' => 'M1',
        ]);
    }

    private function createCompletedPaket(string $resiNo = 'JT20250607EDGE'): string
    {
        $create = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO',
            'nomor_resi' => $resiNo,
            'nama_pelanggan' => 'Edge Case Tester',
            'alamat_kota' => 'Jakarta',
        ]);
        $create->assertStatus(201);
        $paketId = $create->json('paket_retur_id');
        $this->postJson("/api/resi/{$paketId}/complete")->assertStatus(200);
        return $paketId;
    }

    public function test_large_qty_computed_correctly(): void
    {
        $paketId = $this->createCompletedPaket();

        $response = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId,
            'qty' => 9999,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('line.qty', 9999)
            ->assertJsonPath('line.kerugian_per_baris', 849915000.0);

        $lineId = $response->json('data_produk_id');
        $line = DataProduk::find($lineId);
        $this->assertEquals(9999, $line->qty);
        $this->assertEquals(849915000.00, (float) $line->kerugian_per_baris);
    }

    public function test_manual_high_harga_satuan_precision(): void
    {
        $paketId = $this->createCompletedPaket();

        $response = $this->postJson("/api/produk/{$paketId}/tambah", [
            'nama_produk' => 'Premium Product',
            'harga_satuan' => 10000000,
            'qty' => 100,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('line.harga_satuan_snapshot', 10000000.0)
            ->assertJsonPath('line.kerugian_per_baris', 1000000000.0);

        $lineId = $response->json('data_produk_id');
        $line = DataProduk::find($lineId);
        $this->assertEquals(10000000.00, (float) $line->harga_satuan_snapshot);
        $this->assertEquals(1000000000.00, (float) $line->kerugian_per_baris);
    }

    public function test_duplicate_barcode_scans_create_multiple_lines(): void
    {
        $paketId = $this->createCompletedPaket();

        $r1 = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $r1->assertStatus(201);
        $r1Id = $r1->json('data_produk_id');

        $r2 = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $r2->assertStatus(201);
        $r2Id = $r2->json('data_produk_id');

        $r3 = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $r3->assertStatus(201);
        $r3Id = $r3->json('data_produk_id');

        $this->assertNotEquals($r1Id, $r2Id);
        $this->assertNotEquals($r2Id, $r3Id);

        $summary = $this->getJson("/api/produk/{$paketId}/ringkasan");
        $summary->assertStatus(200)
            ->assertJsonPath('total_lines', 3)
            ->assertJsonPath('total_kerugian_per_produk', 255000.0);
    }

    public function test_finalize_with_max_safe_extreme_values(): void
    {
        $paketId = $this->createCompletedPaket('JT20250607EXTREME');

        // Validator limits qty to 9999. Using: 9999 × 10,000,000 = 99,990,000,000
        // decimal(14,2) supports up to 999,999,999,999.99, so this fits safely.
        $add = $this->postJson("/api/produk/{$paketId}/tambah", [
            'nama_produk' => 'Ultra Premium Product',
            'harga_satuan' => 10000000,
            'qty' => 9999,
        ]);
        $add->assertStatus(201)
            ->assertJsonPath('line.kerugian_per_baris', 99990000000.0);

        $finalize = $this->postJson("/api/produk/{$paketId}/selesai");
        $finalize->assertStatus(200)
            ->assertJsonPath('total_kerugian', 99990000000.0);
    }

    public function test_edit_locked_record_blocked(): void
    {
        $paketId = $this->createCompletedPaket('JT20250607LOCK1');
        $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $this->postJson("/api/produk/{$paketId}/selesai");

        $lineId = DataProduk::where('paket_retur_id', $paketId)->first()->id;

        $response = $this->patchJson("/api/produk/{$paketId}/{$lineId}", ['qty' => 5]);
        $response->assertStatus(409)->assertJson(['success' => false]);
    }

    public function test_delete_locked_record_blocked(): void
    {
        $paketId = $this->createCompletedPaket('JT20250607LOCK2');
        $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $this->postJson("/api/produk/{$paketId}/selesai");

        $lineId = DataProduk::where('paket_retur_id', $paketId)->first()->id;

        $response = $this->deleteJson("/api/produk/{$paketId}/{$lineId}");
        $response->assertStatus(409)->assertJson(['success' => false]);
    }

    public function test_needs_resync_is_zero_after_normal_completion(): void
    {
        $paketId = $this->createCompletedPaket('JT20250607SYNCE');
        $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $this->postJson("/api/produk/{$paketId}/selesai");

        $paket = PaketRetur::find($paketId);
        $paket->status = PaketRetur::STATUS_SYNCED;
        $paket->sheets_row_id = 'Retur 2026-07!A5';
        $paket->synced_at = now();
        $paket->save();

        $response = $this->getJson('/api/dashboard/sync-status');
        $response->assertStatus(200)
            ->assertJsonPath('needs_resync', 0)
            ->assertJsonPath('never_synced', 0);
    }

    public function test_draft_blocks_all_produk_operations(): void
    {
        $create = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO',
            'nomor_resi' => 'JT20250607DRAFT',
            'nama_pelanggan' => 'Draft Tester',
            'alamat_kota' => 'Jakarta',
        ]);
        $create->assertStatus(201);
        $paketId = $create->json('paket_retur_id');

        $paket = PaketRetur::find($paketId);
        $this->assertEquals('draft', $paket->status);

        $add = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $add->assertStatus(422)
            ->assertJson(['success' => false])
            ->assertJsonFragment(['message' => 'Tahap 1 belum dimulai. Harap selesaikan scan resi terlebih dahulu.']);

        $ringkasan = $this->getJson("/api/produk/{$paketId}/ringkasan");
        $ringkasan->assertStatus(422)->assertJson(['success' => false]);
    }

    public function test_barcode_lookup_various_formats(): void
    {
        // Normal barcode found
        $found = $this->postJson('/api/produk/lookup-barcode', ['barcode' => '8998123450001']);
        $found->assertStatus(200)->assertJsonPath('found', true);

        // All zeros not found
        $notFound1 = $this->postJson('/api/produk/lookup-barcode', ['barcode' => '000000000000']);
        $notFound1->assertStatus(200)->assertJsonPath('found', false);

        // Random string not found
        $notFound2 = $this->postJson('/api/produk/lookup-barcode', ['barcode' => 'NOTFOUND12345']);
        $notFound2->assertStatus(200)->assertJsonPath('found', false);

        // Very long string (49 chars) not found
        $notFound3 = $this->postJson('/api/produk/lookup-barcode', ['barcode' => str_repeat('9', 49)]);
        $notFound3->assertStatus(200)->assertJsonPath('found', false);
    }

    public function test_finalize_with_single_product_works(): void
    {
        $paketId = $this->createCompletedPaket('JT20250607SINGLE');

        $add = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 1,
        ]);
        $add->assertStatus(201)->assertJsonPath('line.kerugian', 85000.0);

        $finalize = $this->postJson("/api/produk/{$paketId}/selesai");
        $finalize->assertStatus(200)
            ->assertJson(['success' => true, 'status' => 'tahap2_completed'])
            ->assertJsonPath('total_kerugian', 85000.0);

        $summary = $this->getJson("/api/produk/{$paketId}/ringkasan");
        $summary->assertStatus(200)
            ->assertJsonPath('locked', true)
            ->assertJsonPath('total_lines', 1)
            ->assertJsonPath('total_kerugian_produk', 85000.0);
    }
}
