<?php

namespace Tests\Feature\Api;

use App\Models\IdempotencyKey;
use App\Models\PaketRetur;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\MasterProduk;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Tests for idempotency key behavior and worker_id assignment.
 *
 * These tests cover:
 * 1. Idempotency key: duplicate request with same key doesn't create duplicate record
 * 2. Idempotency key: different keys create separate records
 * 3. Idempotency key: omitted key behaves as before (normal behavior)
 * 4. worker_id: set correctly at scan time
 * 5. worker_id: preserved through tambahProduk/finalizeTahap2
 * 6. Backward compatibility: worker_tahap1_id/worker_tahap2_id still work
 */
class IdempotencyAndWorkerIdTest extends TestCase
{
    use DatabaseMigrations;

    private User $worker;
    private EnumBrand $brand;
    private MasterProduk $produk;
    private PaketRetur $paket;

    protected function setUp(): void
    {
        parent::setUp();

        // Create worker
        $this->worker = User::factory()->create([
            'role' => User::ROLE_WORKER_TAHAP1,
            'is_active' => true,
        ]);
        $this->actingAs($this->worker, 'sanctum');

        // Create brand
        $this->brand = EnumBrand::create([
            'nama' => 'Test Brand',
            'slug' => 'test-brand-' . uniqid(),
        ]);

        // Create produk
        $this->produk = MasterProduk::create([
            'barcode' => '1234567890123',
            'nama_produk' => 'Test Product',
            'brand_id' => $this->brand->id,
            'harga_satuan' => 50000,
            'satuan' => 'pcs',
            'is_active' => true,
        ]);

        // Create paket with Tahap 1 completed
        $this->paket = PaketRetur::create([
            'status' => 'tahap1_completed',
            'tanggal' => now()->toDateString(),
            'worker_id' => $this->worker->id,
            'worker_tahap1_id' => $this->worker->id,
        ]);

        DataResi::create([
            'paket_retur_id' => $this->paket->id,
            'kode_transit' => 'JT001',
            'nomor_resi' => 'JT001',
            'nama_pelanggan' => 'Test Customer',
            'alamat_kota' => 'Jakarta',
        ]);
    }

    // =======================================================================
    // Idempotency Key Tests - Manual Entry
    // =======================================================================

    public function test_idempotency_key_duplicate_manual_entry_returns_original_response(): void
    {
        $idempotencyKey = Str::uuid()->toString();
        $payload = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT002',
            'nomor_resi' => 'JT002',
            'nama_pengirim' => 'Test Store',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
            'idempotency_key' => $idempotencyKey,
        ];

        // First request - should create record
        $response1 = $this->postJson('/api/resi/manual', $payload);
        $response1->assertStatus(201);
        $paketId1 = $response1->json('paket_retur_id');

        // Second request with same idempotency key - should return original response
        $response2 = $this->postJson('/api/resi/manual', $payload);
        $response2->assertStatus(201);
        $paketId2 = $response2->json('paket_retur_id');

        // Should be the same paket
        $this->assertEquals($paketId1, $paketId2);

        // Verify only ONE paket was created
        $this->assertDatabaseCount('paket_retur', 2); // 1 from setUp + 1 from manual entry
    }

    public function test_idempotency_key_different_keys_create_separate_records(): void
    {
        $payload1 = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT003',
            'nomor_resi' => 'JT003',
            'nama_pengirim' => 'Test Store 1',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer 1',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
            'idempotency_key' => Str::uuid()->toString(),
        ];

        $payload2 = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT004',
            'nomor_resi' => 'JT004',
            'nama_pengirim' => 'Test Store 2',
            'kota_pengirim' => 'Surabaya',
            'nama_penerima' => 'Test Customer 2',
            'kota_penerima' => 'Semarang',
            'ekspedisi' => 'JNE',
            'platform' => 'Tokopedia',
            'brand' => 'Test Brand',
            'idempotency_key' => Str::uuid()->toString(), // Different key
        ];

        // First request
        $response1 = $this->postJson('/api/resi/manual', $payload1);
        $response1->assertStatus(201);
        $paketId1 = $response1->json('paket_retur_id');

        // Second request with different key
        $response2 = $this->postJson('/api/resi/manual', $payload2);
        $response2->assertStatus(201);
        $paketId2 = $response2->json('paket_retur_id');

        // Should be DIFFERENT pakets
        $this->assertNotEquals($paketId1, $paketId2);

        // Verify TWO separate pakets were created
        $this->assertDatabaseCount('paket_retur', 3); // 1 from setUp + 2 from manual entries
    }

    public function test_idempotency_key_omitted_behaves_as_before(): void
    {
        $payload = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT005',
            'nomor_resi' => 'JT005',
            'nama_pengirim' => 'Test Store',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
            // NO idempotency_key
        ];

        // First request - should work
        $response1 = $this->postJson('/api/resi/manual', $payload);
        $response1->assertStatus(201);

        // Second request WITHOUT idempotency key - should create another record (no idempotency check)
        $payload['nomor_resi'] = 'JT006';
        $payload['kode_transit'] = 'JT006';
        $response2 = $this->postJson('/api/resi/manual', $payload);
        $response2->assertStatus(201);

        // Should be DIFFERENT pakets (normal behavior)
        $this->assertNotEquals($response1->json('paket_retur_id'), $response2->json('paket_retur_id'));

        // Verify TWO separate pakets were created
        $this->assertDatabaseCount('paket_retur', 3); // 1 from setUp + 2 from manual entries
    }

    // =======================================================================
    // Idempotency Key Tests - Produk Tambah
    // =======================================================================

    public function test_idempotency_key_duplicate_tambah_produk_returns_original_response(): void
    {
        $idempotencyKey = Str::uuid()->toString();

        $payload = [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
            'idempotency_key' => $idempotencyKey,
        ];

        // First request - should add product
        $response1 = $this->postJson("/api/produk/{$this->paket->id}/tambah", $payload);
        $response1->assertStatus(201);
        $dataProdukId1 = $response1->json('data_produk_id');

        // Second request with same idempotency key - should return original response
        $response2 = $this->postJson("/api/produk/{$this->paket->id}/tambah", $payload);
        $response2->assertStatus(201);
        $dataProdukId2 = $response2->json('data_produk_id');

        // Should be the same data_produk record
        $this->assertEquals($dataProdukId1, $dataProdukId2);

        // Verify only ONE data_produk was created
        $this->assertDatabaseCount('data_produk', 1);
    }

    // =======================================================================
    // Worker ID Tests
    // =======================================================================

    public function test_worker_id_set_at_manual_entry(): void
    {
        $payload = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT007',
            'nomor_resi' => 'JT007',
            'nama_pengirim' => 'Test Store',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
        ];

        $response = $this->postJson('/api/resi/manual', $payload);
        $response->assertStatus(201);

        $paketId = $response->json('paket_retur_id');
        $paket = PaketRetur::find($paketId);

        // worker_id should be set
        $this->assertEquals($this->worker->id, $paket->worker_id);
        // worker_tahap1_id should also be set for backward compat
        $this->assertEquals($this->worker->id, $paket->worker_tahap1_id);
    }

    public function test_worker_id_preserved_through_tambah_produk(): void
    {
        $payload = [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ];

        $response = $this->postJson("/api/produk/{$this->paket->id}/tambah", $payload);
        $response->assertStatus(201);

        $paket = PaketRetur::find($this->paket->id);

        // worker_id should still be set from scan/manual entry
        $this->assertEquals($this->worker->id, $paket->worker_id);
        // worker_tahap2_id should also be set for backward compat
        $this->assertEquals($this->worker->id, $paket->worker_tahap2_id);
    }

    public function test_worker_id_preserved_through_finalize_tahap2(): void
    {
        // Add a product first
        $this->postJson("/api/produk/{$this->paket->id}/tambah", [
            'master_produk_id' => $this->produk->id,
            'qty' => 2,
        ]);

        // Finalize Tahap 2
        $response = $this->postJson("/api/produk/{$this->paket->id}/selesai");
        $response->assertStatus(200);

        $paket = PaketRetur::find($this->paket->id);

        // Status should be tahap2_completed
        $this->assertEquals('tahap2_completed', $paket->status);

        // worker_id should still be set
        $this->assertEquals($this->worker->id, $paket->worker_id);
        // worker_tahap2_id should also be set for backward compat
        $this->assertEquals($this->worker->id, $paket->worker_tahap2_id);
    }

    public function test_backward_compat_worker_tahap1_id_still_works(): void
    {
        // Create a new authenticated user for this test
        $testWorker = User::factory()->create([
            'role' => User::ROLE_WORKER_TAHAP1,
            'is_active' => true,
        ]);

        $paket = PaketRetur::create([
            'status' => 'draft',
            'tanggal' => now()->toDateString(),
            'worker_tahap1_id' => $testWorker->id,
            // Note: worker_id intentionally not set - testing backward compat with legacy data
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'kode_transit' => 'JT008',
            'nomor_resi' => 'JT008',
            'nama_pelanggan' => 'Test Customer', // Required field
            'alamat_kota' => 'Jakarta',
        ]);

        // Upgrade to tahap1_completed
        $paket->status = 'tahap1_completed';
        $paket->save();

        // Verify backward compat field still works
        $this->assertEquals($testWorker->id, $paket->worker_tahap1_id);
        // Verify worker_id is null (legacy data without worker_id)
        $this->assertNull($paket->worker_id);
    }

    public function test_backward_compat_worker_tahap2_id_still_works(): void
    {
        // Create a new authenticated user for this test
        $testWorker = User::factory()->create([
            'role' => User::ROLE_WORKER_TAHAP1,
            'is_active' => true,
        ]);

        // Create paket with tahap2_id set - simulating legacy data
        $paket = PaketRetur::create([
            'status' => 'tahap1_completed',
            'tanggal' => now()->toDateString(),
            'worker_tahap1_id' => $testWorker->id,
            'worker_tahap2_id' => $testWorker->id,
            // Note: worker_id intentionally not set - testing backward compat with legacy data
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'kode_transit' => 'JT009',
            'nomor_resi' => 'JT009',
            'nama_pelanggan' => 'Test Customer', // Required field
            'alamat_kota' => 'Jakarta',
        ]);

        // Verify backward compat field still works
        $this->assertEquals($testWorker->id, $paket->worker_tahap2_id);
        // Verify worker_id is null (legacy data without worker_id)
        $this->assertNull($paket->worker_id);
    }

    // =======================================================================
    // Idempotency Key Storage Tests
    // =======================================================================

    public function test_idempotency_key_stored_in_database(): void
    {
        $idempotencyKey = Str::uuid()->toString();

        $payload = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT010',
            'nomor_resi' => 'JT010',
            'nama_pengirim' => 'Test Store',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
            'idempotency_key' => $idempotencyKey,
        ];

        $response = $this->postJson('/api/resi/manual', $payload);
        $response->assertStatus(201);

        // Verify idempotency key was stored
        $this->assertDatabaseHas('idempotency_keys', [
            'key' => $idempotencyKey,
            'endpoint' => 'resi.manual',
            'response_status' => 201,
            'created_by' => $this->worker->id,
        ]);
    }

    public function test_idempotency_key_stores_paket_retur_id(): void
    {
        $idempotencyKey = Str::uuid()->toString();

        $payload = [
            'jenis_shipping' => 'Reguler',
            'kode_transit' => 'JT011',
            'nomor_resi' => 'JT011',
            'nama_pengirim' => 'Test Store',
            'kota_pengirim' => 'Bandung',
            'nama_penerima' => 'Test Customer',
            'kota_penerima' => 'Jakarta',
            'ekspedisi' => 'JNE',
            'platform' => 'Shopee',
            'brand' => 'Test Brand',
            'idempotency_key' => $idempotencyKey,
        ];

        $response = $this->postJson('/api/resi/manual', $payload);
        $response->assertStatus(201);

        $paketId = $response->json('paket_retur_id');

        // Verify paket_retur_id was stored with the key
        $this->assertDatabaseHas('idempotency_keys', [
            'key' => $idempotencyKey,
            'endpoint' => 'resi.manual',
            'paket_retur_id' => $paketId,
        ]);
    }
}
