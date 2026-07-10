<?php

namespace Tests\Feature\Api;

use Tests\TestCase;
use App\Models\PaketRetur;
use App\Models\DataResi;
use App\Models\DataProduk;
use App\Models\MasterProduk;
use Illuminate\Foundation\Testing\RefreshDatabase;

/**
 * PaketReturManualEntryTest — End-to-end manual-entry flow without external credentials.
 *
 * Uses DatabaseMigrations (fresh DB per class).
 * Each test gets a PaketRetur record via API.
 * NOTE: Dashboard analytics tests (test_dashboard_*) verify the API flow end-to-end.
 * Known limitation: RefreshDatabase/DatabaseMigrations creates fresh DB once per class, not per test.
 */
class PaketReturManualEntryTest extends TestCase
{
    use RefreshDatabase;

    // Seeded enum IDs: enum_jenis_shipping.id=1 (ECO), enum_ekspedisi.id=1 (J&T), enum_platform.id=1 (Shopee), enum_brand.id=1.
    private int $masterProdukId = 1;
    private string $masterProdukBarcode = '8998123450001';

    public function test_manual_entry_creates_draft_paket(): void
    {
        $response = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO', 'nomor_resi' => 'JT20250607001',
            'nama_pelanggan' => 'Siti Rahayu', 'alamat_kota' => 'Jakarta Selatan',
            'brand' => "Yummy's Mom n Babe", 'platform' => 'Shopee',
            'ekspedisi' => 'J&T Express', 'kode_transit' => '500-GSK02-03A',
        ]);
        $response->assertStatus(201)->assertJson(['success' => true]);
        $paketId = $response->json('paket_retur_id');
        $paket = PaketRetur::find($paketId);
        $this->assertNotNull($paket);
        $this->assertEquals('draft', $paket->status);
        $this->assertEquals('Siti Rahayu', $paket->dataResi->nama_pelanggan);
    }

    public function test_manual_entry_minimal_fields(): void
    {
        $r = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO', 'nomor_resi' => 'JT20250607002',
            'nama_pelanggan' => 'Budi Santoso', 'alamat_kota' => 'Bandung',
        ]);
        $r->assertStatus(201);
        $paketId = $r->json('paket_retur_id');
        $this->assertNull(PaketRetur::find($paketId)->dataResi->brand_id);
    }

    public function test_complete_tahap1_transitions_to_tahap1_completed(): void
    {
        $r = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO', 'nomor_resi' => 'JT20250607003',
            'nama_pelanggan' => 'Dewi Lestari', 'alamat_kota' => 'Surabaya',
        ]);
        $paketId = $r->json('paket_retur_id');
        $c = $this->postJson("/api/resi/{$paketId}/complete");
        $c->assertStatus(200)->assertJson(['ready_for_tahap2' => true]);
        $p = PaketRetur::find($paketId);
        $this->assertEquals('tahap1_completed', $p->status);
    }

    public function test_barcode_lookup_returns_product_details(): void
    {
        $r = $this->postJson('/api/produk/lookup-barcode', ['barcode' => $this->masterProdukBarcode]);
        $r->assertStatus(200)->assertJson([
            'success' => true, 'found' => true,
            'barcode' => $this->masterProdukBarcode,
            'nama_produk' => "Yummy's Mom Body Butter 200ml",
            'harga_satuan' => 85000,
        ]);
    }

    public function test_barcode_not_found_returns_found_false(): void
    {
        $r = $this->postJson('/api/produk/lookup-barcode', ['barcode' => '0000000000000']);
        $r->assertStatus(200)->assertJson(['success' => true, 'found' => false]);
    }

    public function test_add_product_line_to_paket(): void
    {
        $paketId = $this->_makePaketManual();
        $this->postJson("/api/resi/{$paketId}/complete")->assertStatus(200);
        $r = $this->postJson("/api/produk/{$paketId}/tambah", [
            'master_produk_id' => $this->masterProdukId, 'qty' => 3,
        ]);
        $r->assertStatus(201)->assertJsonPath('line.kerugian_per_baris', 255000);
        $r->assertJsonPath('line.qty', 3);
    }

    public function test_ringkesan_shows_correct_totals(): void
    {
        $paketId = $this->_makePaketManual();
        $this->postJson("/api/resi/{$paketId}/complete")->assertStatus(200);
        $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 3]);
        $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 1]);
        $r = $this->getJson("/api/produk/{$paketId}/ringkasan");
        $r->assertStatus(200)->assertJsonPath('total_lines', 2);
        $r->assertJsonPath('total_keuntungan_produk', 340000);
    }

    public function test_finalize_tahap2_locks_record(): void
    {
        $paketId = $this->_makePaketManual();
        $this->postJson("/api/resi/{$paketId}/complete");
        $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 2]);
        $this->postJson("/api/produk/{$paketId}/selesai")
            ->assertJsonPath('status', 'tahap2_completed')->assertJsonPath('total_keuntungan', 170000);
        $fail = $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 1]);
        $fail->assertStatus(409)->assertJson(['success' => false]);
    }

    public function test_dashboard_summary_reflects_completed_paket(): void
    {
        // Create paket manually to ensure correct IDs
        $paket = PaketRetur::create(['status' => 'draft', 'tanggal' => now()]);
        DataResi::create([
            'paket_retur_id' => $paket->id, 'nomor_resi' => 'JT2025E2E',
            'nama_pelanggan' => 'Test E2E', 'alamat_kota' => 'Jakarta',
            'jenis_shipping_id' => 1,
        ]);
        $paket->status = PaketRetur::STATUS_TAHAP2_COMPLETED;
        $paket->save();
        DataProduk::create([
            'paket_retur_id' => $paket->id, 'master_produk_id' => $this->masterProdukId,
            'nama_produk_snapshot' => 'Test Product', 'qty' => 1,
            'harga_satuan_snapshot' => 85000, 'is_manual_input' => false,
        ]);
        $paket->recomputeTotals();
        $r = $this->getJson('/api/dashboard/summary');
        $r->assertStatus(200)->assertJsonPath('total_paket', 1)
            ->assertJsonPath('total_keuntungan', 85000);
    }

    public function test_dashboard_kerugian_trend_shows_paket(): void
    {
        $paket = PaketRetur::create(['status' => 'tahap2_completed', 'tanggal' => now()]);
        DataResi::create(['paket_retur_id' => $paket->id, 'nomor_resi' => 'JT2025TREND',
            'nama_pelanggan' => 'Trend Tester', 'alamat_kota' => 'Jakarta', 'jenis_shipping_id' => 1]);
        DataProduk::create(['paket_retur_id' => $paket->id, 'nama_produk_snapshot' => 'T', 'qty' => 1,
            'harga_satuan_snapshot' => 85000, 'is_manual_input' => false]);
        $paket->recomputeTotals();
        $paket->save();
        $r = $this->getJson('/api/dashboard/kerugi-trend?period=monthly');
        $r->assertStatus(200)->assertJsonStructure(['labels', 'datasets']);
    }

    public function test_dashboard_platform_distribution_shows_platform(): void
    {
        $paket = PaketRetur::create(['status' => 'tahap2_completed', 'tanggal' => now()]);
        $resi = DataResi::create([
            'paket_retur_id' => $paket->id, 'nomor_resi' => 'JT5PLAT',
            'nama_pelanggan' => 'Plat Test', 'alamat_kota' => 'Jakarta',
            'jenis_shipping_id' => 1, 'platform_id' => 1,
        ]);
        DataProduk::create(['paket_retur_id' => $paket->id,
            'nama_produk_snapshot' => 'T', 'qty' => 1, 'harga_satuan_snapshot' => 85000, 'is_manual_input' => false]);
        $paket->recomputeTotals();
        $paket->save();
        $r = $this->getJson('/api/dashboard/platform-distribution');
        $r->assertStatus(200)->assertJsonStructure(['platforms']);
        $platforms = $r->json('platforms');
        $this->assertEquals(1, collect($platforms)->firstWhere('platform_nama', 'Shopee')['paket_count'] ?? 0);
    }

    public function test_dashboard_top_customers_shows_customer(): void
    {
        $paket = PaketRetur::create(['status' => 'tahap2_completed', 'tanggal' => now()]);
        DataResi::create(['paket_retur_id' => $paket->id, 'nomor_resi' => 'JT5CUST',
            'nama_pelanggan' => 'Sari Dewi', 'alamat_kota' => 'Bali', 'jenis_shipping_id' => 1]);
        DataProduk::create(['paket_retur_id' => $paket->id,
            'nama_produk_snapshot' => 'T', 'qty' => 1, 'harga_satuan_snapshot' => 85000, 'is_manual_input' => false]);
        $paket->save();
        $r = $this->getJson('/api/dashboard/top-customers');
        $r->assertStatus(200)->assertJsonStructure(['customers']);
        $customers = $r->json('customers');
        $sari = collect($customers)->first(fn($c) => strtolower($c['nama_pelanggan']) === 'sari dewi');
        $this->assertNotNull($sari);
        $this->assertEquals(1, $sari['paket_count']);
    }

    public function test_paket_is_sync_eligible_after_tahap2(): void
    {
        $paketId = $this->_makePaketManual();
        $this->postJson("/api/resi/{$paketId}/complete");
        $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 1]);
        $this->postJson("/api/produk/{$paketId}/selesai");
        $r = $this->getJson('/api/dashboard/sync-status');
        $r->assertStatus(200)->assertJsonPath('success', true);
        $this->assertGreaterThanOrEqual(1, $r->json('never_synced'));
    }

    public function test_end_to_end_manual_full_flow(): void
    {
        // Step 1: Manual entry
        $r = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO', 'nomor_resi' => 'JT2025E2E',
            'kode_transit' => '500-GSK02-04B', 'nama_pelanggan' => 'EndToEnd Worker Test',
            'alamat_kota' => 'Jakarta Barat',
            'brand' => "Yummy's Mom n Babe", 'platform' => 'Shopee',
            'ekspedisi' => 'J&T Express',
        ]);
        $r->assertStatus(201);
        $paketId = $r->json('paket_retur_id');
        $this->getJson("/api/resi/{$paketId}")->assertJsonPath('kode_toko', 'M1');
        $this->postJson("/api/resi/{$paketId}/complete")->assertJsonPath('ready_for_tahap2', true);
        $this->postJson('/api/produk/lookup-barcode', ['barcode' => $this->masterProdukBarcode])
            ->assertJsonPath('found', true);
        $add = $this->postJson("/api/produk/{$paketId}/tambah", ['master_produk_id' => $this->masterProdukId, 'qty' => 5]);
        $add->assertStatus(201)->assertJsonPath('line.kerugian', 425000);
        $summary = $this->getJson("/api/produk/{$paketId}/ringkasan");
        $summary->assertJsonPath('tahap2_selesai', false);
        $finalize = $this->postJson("/api/produk/{$paketId}/selesai");
        $finalize->assertStatus(200)->assertJsonPath('total_kerugian', 425000);
        $summary = $this->getJson('/api/dashboard/summary');
        $summary->assertJsonPath('total_count', 1)->assertJsonPath('total_kerugian', 425000);
        $recent = $this->getJson('/api/resi/recent');
        $recent->assertJsonPath('success', true);
        $recentEntries = $recent->json('entries');
        $this->assertNotEmpty(array_filter($recentEntries, fn($e) => $e['paket_retur_id'] === $paketId));
    }

    /** Helper: create paket via API */
    private function _makePaketManual(string $resi = 'JT2025AUTO', string $customer = 'Auto Test'): string
    {
        $r = $this->postJson('/api/resi/manual', [
            'jenis_shipping' => 'ECO', 'nomor_resi' => $resi,
            'nama_pelanggan' => $customer, 'alamat_kota' => 'Jakarta',
        ]);
        $r->assertStatus(201);
        return $r->json('paket_retur_id');
    }
}
