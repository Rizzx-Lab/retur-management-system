<?php

namespace Tests\Feature\Api;

use Tests\TestCase;
use App\Models\PaketRetur;
use App\Models\DataResi;
use App\Models\MasterProduk;
use App\Models\EnumBrand;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;

class ProdukApiTest extends TestCase
{
    use DatabaseMigrations;

    private PaketRetur $paket;
    private EnumBrand $brand;
    private MasterProduk $produk;

    protected function setUp(): void
    {
        parent::setUp();

        // Authenticate as a worker so requests to /api/produk/* pass auth:sanctum
        $user = User::factory()->create([
            'role' => User::ROLE_WORKER_TAHAP2,
            'is_active' => true,
        ]);
        $this->actingAs($user, 'sanctum');

        // Create brand (unique name per test via DatabaseMigrations)
        $this->brand = EnumBrand::create([
            'nama' => 'Yummy\'s Mom n Babe Test',
            'slug' => 'yummys-test-' . uniqid(),
        ]);

        // Create a paket that has completed Tahap 1
        $this->paket = PaketRetur::create([
            'status' => 'tahap1_completed',
            'tanggal' => now()->toDateString(),
        ]);

        DataResi::create([
            'paket_retur_id' => $this->paket->id,
            'kode_transit' => 'JT123456',
            'nomor_resi' => 'JT123456',
            'nama_pelanggan' => 'Siti',
            'alamat_kota' => 'Jakarta',
        ]);

        // Create a master produk
        $this->produk = MasterProduk::create([
            'barcode' => '8998123450001',
            'nama_produk' => 'Yummy\'s Mom Body Butter 200ml',
            'brand_id' => $this->brand->id,
            'harga_satuan' => 85000,
            'satuan' => 'pcs',
            'is_active' => true,
        ]);
    }

    // =======================================================================
    // T1: Barcode lookup — product found
    // =======================================================================
    public function test_barcode_lookup_found(): void
    {
        $response = $this->postJson('/api/produk/lookup-barcode', [
            'barcode' => '8998123450001',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'found' => true,
                'master_produk_id' => $this->produk->id,
                'barcode' => '8998123450001',
                'nama_produk' => "Yummy's Mom Body Butter 200ml",
                'harga_satuan' => 85000,
                'satuan' => 'pcs',
            ])
            ->assertJsonPath('brand.nama', $this->brand->nama);
    }

    // =======================================================================
    // T2: Barcode lookup — not found (NOT an error)
    // =======================================================================
    public function test_barcode_lookup_not_found(): void
    {
        $response = $this->postJson('/api/produk/lookup-barcode', [
            'barcode' => '0000000000000',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'found' => false,
                'barcode' => '0000000000000',
                'message' => 'Barcode tidak ditemukan dalam master produk.',
            ]);
    }

    // =======================================================================
    // T3: Add barcode-matched line
    // =======================================================================
    public function test_add_barcode_matched_line(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'barcode_snapshot' => '8998123450001',
            'qty' => 2,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data_produk_id' => 1,
                'paket_retur_id' => $this->paket->id,
            ])
            ->assertJsonPath('line.qty', 2)
            ->assertJsonPath('line.harga_satuan_snapshot', 85000)
            ->assertJsonPath('line.kerugian_per_baris', 170000); // 2 × 85000
    }

    // =======================================================================
    // T4: Add manual-input line
    // =======================================================================
    public function test_add_manual_input_line(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'nama_produk' => 'Produk Manual 1',
            'brand_manual' => 'Brand Manual',
            'harga_satuan' => 50000,
            'qty' => 3,
        ]);

        $response->assertStatus(201)
            ->assertJson(['success' => true])
            ->assertJsonPath('line.is_manual_input', true)
            ->assertJsonPath('line.nama_produk_snapshot', 'Produk Manual 1')
            ->assertJsonPath('line.kerugian_per_baris', 150000); // 3 × 50000
    }

    // =======================================================================
    // T5: Multiple lines on same paket
    // =======================================================================
    public function test_multiple_lines_same_paket(): void
    {
        // Add first line
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);

        // Create second produk
        $brand2 = EnumBrand::create(['nama' => 'Brand B', 'slug' => 'brand-b']);
        $produk2 = MasterProduk::create([
            'barcode' => '8999999999999',
            'nama_produk' => 'Haibuna Serum',
            'brand_id' => $brand2->id,
            'harga_satuan' => 120000,
            'satuan' => 'pcs',
            'is_active' => true,
        ]);

        // Add second line
        $response2 = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $produk2->id,
            'qty' => 1,
        ]);

        $response2->assertStatus(201)
            ->assertJson(['success' => true]);

        // Verify both lines exist via ringkasan
        $ringkasan = $this->getJson("/api/produk/{$this->paket->id}/ringkasan");
        $ringkasan->assertJsonPath('total_lines', 2);
    }

    // =======================================================================
    // T6: Summary endpoint totals
    // =======================================================================
    public function test_summary_totals(): void
    {
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2, // 170000
        ]);
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'nama_produk' => 'Manual Product',
            'harga_satuan' => 50000,
            'qty' => 3, // 150000
        ]);

        $response = $this->getJson("/api/produk/{$this->paket->id}/ringkasan");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total_lines' => 2,
                'total_kerugian_produk' => 320000, // 170000 + 150000
            ]);
    }

    // =======================================================================
    // T7: Edit line (qty change)
    // =======================================================================
    public function test_edit_line_qty(): void
    {
        $add = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2, // 170000
        ]);

        $dataProdukId = $add->json('data_produk_id');

        $response = $this->patchJson("/api/produk/{$this->paket->id}/{$dataProdukId}", [
            'qty' => 5, // 425000
        ]);

        $response->assertStatus(200)
            ->assertJson(['success' => true])
            ->assertJsonPath('line.kerugian_per_baris', 425000); // 5 × 85000
    }

    // =======================================================================
    // T8: Summary after edit
    // =======================================================================
    public function test_summary_after_edit(): void
    {
        // Add first line (will be edited)
        $add1 = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2, // 170000
        ]);
        $dataProdukId1 = $add1->json('data_produk_id');

        // Add second line
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'nama_produk' => 'Manual Product',
            'harga_satuan' => 50000,
            'qty' => 3, // 150000
        ]);

        // Edit first line qty from 2 to 5
        $this->patchJson("/api/produk/{$this->paket->id}/{$dataProdukId1}", ['qty' => 5]);

        $response = $this->getJson("/api/produk/{$this->paket->id}/ringkasan");

        // Total: 425000 (product 1) + 150000 (manual product 2) = 575000
        $response->assertJsonPath('total_kerugian_produk', 575000);
    }

    // =======================================================================
    // T9: Delete line
    // =======================================================================
    public function test_delete_line(): void
    {
        $add = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);
        $dataProdukId = $add->json('data_produk_id');

        $response = $this->deleteJson("/api/produk/{$this->paket->id}/{$dataProdukId}");

        $response->assertStatus(200)
            ->assertJson(['success' => true]);
    }

    // =======================================================================
    // T10: Summary after delete
    // =======================================================================
    public function test_summary_after_delete(): void
    {
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2, // 170000
        ]);
        $add2 = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'is_manual_input' => true,
            'nama_produk_snapshot' => 'Manual',
            'harga_satuan_snapshot' => 50000,
            'qty' => 3, // 150000
        ]);
        $dataProdukId2 = $add2->json('data_produk_id');

        // Delete second line
        $this->deleteJson("/api/produk/{$this->paket->id}/{$dataProdukId2}");

        $response = $this->getJson("/api/produk/{$this->paket->id}/ringkasan");

        $response->assertJsonPath('total_lines', 1)
            ->assertJsonPath('total_kerugian_produk', 170000);
    }

    // =======================================================================
    // T11: Finalize Tahap 2
    // =======================================================================
    public function test_finalize_tahap2(): void
    {
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);

        $response = $this->postJson("/api/produk/{$this->paket->id}/selesai");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Tahap 2 berhasil diselesaikan.',
                'status' => 'tahap2_completed',
            ])
            ->assertJsonPath('total_kerugian', 170000);
    }

    // =======================================================================
    // T12: Add after finalize blocked
    // =======================================================================
    public function test_add_after_finalize_blocked(): void
    {
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);
        $this->postJson("/api/produk/{$this->paket->id}/selesai");

        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 1,
        ]);

        // Returns 409 Conflict because package is locked (tahap2_completed)
        // 409 is semantically correct for "resource state conflict" vs 422 for validation errors
        $response->assertStatus(409)
            ->assertJson([
                'success' => false,
            ])
            ->assertJsonPath('message', 'Tahap 2 sudah diselesaikan. Data tidak dapat diubah lagi.');
    }

    // =======================================================================
    // T13: Edit after finalize blocked
    // =======================================================================
    public function test_edit_after_finalize_blocked(): void
    {
        $add = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);
        $this->postJson("/api/produk/{$this->paket->id}/selesai");
        $dataProdukId = $add->json('data_produk_id');

        $response = $this->patchJson("/api/produk/{$this->paket->id}/{$dataProdukId}", [
            'qty' => 5,
        ]);

        // Returns 409 Conflict because package is locked (tahap2_completed)
        $response->assertStatus(409)
            ->assertJsonPath('message', 'Tahap 2 sudah diselesaikan. Data tidak dapat diubah lagi.');
    }

    // =======================================================================
    // T14: Delete after finalize blocked
    // =======================================================================
    public function test_delete_after_finalize_blocked(): void
    {
        $add = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);
        $this->postJson("/api/produk/{$this->paket->id}/selesai");
        $dataProdukId = $add->json('data_produk_id');

        $response = $this->deleteJson("/api/produk/{$this->paket->id}/{$dataProdukId}");

        // Returns 409 Conflict because package is locked (tahap2_completed)
        $response->assertStatus(409)
            ->assertJsonPath('message', 'Tahap 2 sudah diselesaikan. Data tidak dapat diubah lagi.');
    }

    // =======================================================================
    // T15: Tahap 1 dependency — blocked (draft paket)
    // =======================================================================
    public function test_tahap1_dependency_blocked(): void
    {
        $draftPaket = PaketRetur::create(['status' => 'draft', 'tanggal' => now()->toDateString()]);

        $response = $this->postJson("/api/produk/{$draftPaket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 1,
        ]);

        $response->assertStatus(422)
            ->assertJsonFragment(['message' => 'Tahap 1 belum dimulai. Harap selesaikan scan resi terlebih dahulu.']);
    }

    // =======================================================================
    // T16: Tahap 1 dependency — allowed (completed)
    // =======================================================================
    public function test_tahap1_dependency_allowed(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 1,
        ]);

        $response->assertStatus(201)
            ->assertJson(['success' => true]);
    }

    // =======================================================================
    // T17: Paket not found
    // =======================================================================
    public function test_paket_not_found(): void
    {
        $response = $this->postJson('/api/produk/nonexistent-uuid/tambah', [
            'master_produk_id' => $this->produk->id,
            'qty' => 1,
        ]);

        $response->assertStatus(404)
            ->assertJson([
                'success' => false,
                'message' => 'Paket tidak ditemukan.',
            ]);
    }

    // =======================================================================
    // T18: Finalize with no products blocked
    // =======================================================================
    public function test_finalize_with_no_products_blocked(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/selesai");

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'Belum ada produk yang ditambahkan. Tambahkan minimal satu produk sebelum menyelesaikan Tahap 2.',
            ]);
    }

    // =======================================================================
    // T19: Validation: missing qty
    // =======================================================================
    public function test_validation_missing_qty(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['qty']);
    }

    // =======================================================================
    // T20: Validation: neither barcode nor manual
    // =======================================================================
    public function test_validation_neither_barcode_nor_manual(): void
    {
        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'qty' => 1,
        ]);

        $response->assertStatus(422)
            ->assertJsonStructure([
                'message',
                'errors' => [
                    'master_produk_id',
                ],
            ])
            ->assertJsonPath('errors.master_produk_id.0', 'Harus memilih produk dari barcode scan atau mengisi input manual.');
    }

    // =======================================================================
    // T21: Validation: edit with no changes
    // =======================================================================
    public function test_validation_edit_no_changes(): void
    {
        $add = $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);
        $dataProdukId = $add->json('data_produk_id');

        $response = $this->patchJson("/api/produk/{$this->paket->id}/{$dataProdukId}", []);

        $response->assertStatus(422)
            ->assertJsonStructure([
                'message',
                'errors' => ['master_produk_id'],
            ])
            ->assertJsonPath('errors.master_produk_id.0', 'Minimal harus ada satu perubahan (produk, jumlah, atau catatan).');
    }

    // =======================================================================
    // T22: End-to-end flow (3 lines → summary → finalize)
    // =======================================================================
    public function test_end_to_end_flow(): void
    {
        // Line 1: barcode-matched
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'barcode_snapshot' => '8998123450001',
            'qty' => 2, // 170000
        ]);

        // Line 2: manual
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'nama_produk' => 'Produk Manual 1',
            'brand_manual' => 'Brand A',
            'harga_satuan' => 50000,
            'qty' => 3, // 150000
        ]);

        // Line 3: another barcode-matched
        $brand2 = EnumBrand::create(['nama' => 'Brand B', 'slug' => 'brand-b-' . uniqid()]);
        $produk2 = MasterProduk::create([
            'barcode' => '8999999999999',
            'nama_produk' => 'Produk 2',
            'brand_id' => $brand2->id,
            'harga_satuan' => 65000,
            'satuan' => 'pcs',
            'is_active' => true,
        ]);
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $produk2->id,
            'qty' => 1, // 65000
        ]);

        // Verify summary
        $ringkasan = $this->getJson("/api/produk/{$this->paket->id}/ringkasan");
        $ringkasan->assertStatus(200)
            ->assertJsonPath('total_lines', 3)
            ->assertJsonPath('total_kerugian_produk', 385000); // 170000 + 150000 + 65000

        // Finalize
        $finalize = $this->postJson("/api/produk/{$this->paket->id}/selesai");
        $finalize->assertStatus(200)
            ->assertJsonPath('total_kerugian', 385000)
            ->assertJsonPath('status', 'tahap2_completed');
    }
}