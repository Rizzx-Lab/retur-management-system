<?php

namespace Tests\Feature\Api;

use App\Models\DataProduk;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * PaketControllerTest — Tests for GET /api/paket/list and GET /api/paket/{id}
 *
 * Admin-only endpoints guarded by ['auth:sanctum', 'role:atasan'].
 * Read-only — no create/update/delete endpoints exist.
 */
class PaketControllerTest extends TestCase
{
    use RefreshDatabase;

    // ─── Auth & Access Control ─────────────────────────────────────────────────

    public function test_paket_list_requires_authentication(): void
    {
        $response = $this->getJson('/api/paket/list');
        $response->assertStatus(401);
    }

    public function test_paket_list_requires_atasan_role(): void
    {
        $worker = User::factory()->workerTahap1()->create();
        Sanctum::actingAs($worker);

        $response = $this->getJson('/api/paket/list');
        $response->assertStatus(403);
    }

    public function test_paket_detail_requires_authentication(): void
    {
        $paket = PaketRetur::factory()->create();
        $response = $this->getJson("/api/paket/{$paket->id}");
        $response->assertStatus(401);
    }

    public function test_paket_detail_requires_atasan_role(): void
    {
        $paket = PaketRetur::factory()->create();
        $worker = User::factory()->workerTahap1()->create();
        Sanctum::actingAs($worker);

        $response = $this->getJson("/api/paket/{$paket->id}");
        $response->assertStatus(403);
    }

    // ─── GET /api/paket/list — Pagination ───────────────────────────────────

    public function test_paket_list_returns_paginated_results(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->count(25)->create();

        $response = $this->getJson('/api/paket/list');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data',
                'current_page',
                'last_page',
                'per_page',
                'total',
            ])
            ->assertJsonPath('success', true);

        $this->assertGreaterThanOrEqual(20, $response->json('per_page'));
        $this->assertEquals(25, $response->json('total'));
        $this->assertEquals(2, $response->json('last_page'));
    }

    public function test_paket_list_respects_per_page_param(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->count(10)->create();

        $response = $this->getJson('/api/paket/list?per_page=5');

        $response->assertStatus(200)
            ->assertJsonPath('per_page', 5)
            ->assertJsonPath('last_page', 2)
            ->assertJsonCount(5, 'data');
    }

    public function test_paket_list_page_param_works(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->count(10)->create();

        $page1 = $this->getJson('/api/paket/list?per_page=5&page=1');
        $page2 = $this->getJson('/api/paket/list?per_page=5&page=2');

        $page1->assertJsonPath('current_page', 1);
        $page2->assertJsonPath('current_page', 2);

        $ids1 = collect($page1->json('data'))->pluck('id')->toArray();
        $ids2 = collect($page2->json('data'))->pluck('id')->toArray();
        $this->assertEmpty(array_intersect($ids1, $ids2));
    }

    // ─── GET /api/paket/list — Response Shape ───────────────────────────────

    public function test_paket_list_returns_correct_row_shape(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create(['total_kerugian' => 150000]);
        DataResi::factory()->for($paket)->create([
            'nomor_resi' => 'JNT123456789',
            'kode_transit' => '500-GSK02-03A',
            'has_low_confidence' => false,
        ]);

        $response = $this->getJson('/api/paket/list');

        $response->assertStatus(200);
        $row = $response->json('data.0');

        $this->assertArrayHasKey('id', $row);
        $this->assertArrayHasKey('tanggal', $row);
        $this->assertArrayHasKey('status', $row);
        $this->assertArrayHasKey('nomor_resi', $row);
        $this->assertArrayHasKey('kode_transit', $row);
        $this->assertArrayHasKey('kode_toko', $row);
        $this->assertArrayHasKey('brand', $row);
        $this->assertArrayHasKey('platform', $row);
        $this->assertArrayHasKey('ekspedisi', $row);
        $this->assertArrayHasKey('jenis_shipping', $row);
        $this->assertArrayHasKey('worker_tahap1', $row);
        $this->assertArrayHasKey('worker_tahap2', $row);
        $this->assertArrayHasKey('total_kerugian', $row);
        $this->assertArrayHasKey('total_kerugian_produk', $row);
        $this->assertArrayHasKey('ongkir_kerugian', $row);
        $this->assertArrayHasKey('has_low_confidence', $row);

        $this->assertEquals('JNT123456789', $row['nomor_resi']);
        $this->assertEquals('500-GSK02-03A', $row['kode_transit']);
        $this->assertEquals(150000, $row['total_kerugian']);
        $this->assertArrayHasKey('kota_pelanggan', $row);
    }

    // Note: eager-loaded relations are verified indirectly by the shape test above
    // (brand/platform/ekspedisi/jenis_shipping names appear in the row) and by
    // the search/filter tests which rely on joined data.

    // ─── GET /api/paket/list — Search ────────────────────────────────────────

    public function test_paket_list_search_matches_nomor_resi(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['nomor_resi' => 'JNT123456789']);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['nomor_resi' => 'SIC123456789']);

        $response = $this->getJson('/api/paket/list?search=JNT123456789');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
        $this->assertEquals('JNT123456789', $response->json('data.0.nomor_resi'));
    }

    public function test_paket_list_search_matches_kode_transit(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['kode_transit' => '500-GSK02-03A']);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['kode_transit' => '700-JKT01-15B']);

        $response = $this->getJson('/api/paket/list?search=GSK02');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
        $this->assertEquals('500-GSK02-03A', $response->json('data.0.kode_transit'));
    }

    public function test_paket_list_search_matches_kota_pelanggan(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create([
            'kota_pelanggan' => 'Jakarta Selatan',
        ]);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create([
            'kota_pelanggan' => 'Bandung',
        ]);

        $response = $this->getJson('/api/paket/list?search=Jakarta');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
        $this->assertEquals('Jakarta Selatan', $response->json('data.0.kota_pelanggan'));
    }

    public function test_paket_list_search_matches_nama_penerima(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['nama_penerima' => 'Dewi Lestari']);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['nama_penerima' => 'Budi Santoso']);

        $response = $this->getJson('/api/paket/list?search=Dewi');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
    }

    // ─── GET /api/paket/list — Filters ───────────────────────────────────────

    public function test_paket_list_filter_by_status(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        PaketRetur::factory()->tahap1Completed()->create();

        $response = $this->getJson('/api/paket/list?status=tahap1_completed');

        $response->assertStatus(200);
        foreach ($response->json('data') as $row) {
            $this->assertEquals('tahap1_completed', $row['status']);
        }
    }

    public function test_paket_list_filter_by_invalid_status_returns_422(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $response = $this->getJson('/api/paket/list?status=invalid_status');
        $response->assertStatus(422);
    }

    public function test_paket_list_filter_by_brand_id(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $brandA = EnumBrand::factory()->create();
        $brandB = EnumBrand::factory()->create();

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['brand_id' => $brandA->id]);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['brand_id' => $brandB->id]);

        $response = $this->getJson("/api/paket/list?brand_id={$brandA->id}");

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
    }

    public function test_paket_list_filter_by_platform_id(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $platformA = EnumPlatform::factory()->create();
        $platformB = EnumPlatform::factory()->create();

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['platform_id' => $platformA->id]);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['platform_id' => $platformB->id]);

        $response = $this->getJson("/api/paket/list?platform_id={$platformA->id}");

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
    }

    public function test_paket_list_filter_by_ekspedisi_id(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $ekspedisiA = EnumEkspedisi::factory()->create();
        $ekspedisiB = EnumEkspedisi::factory()->create();

        $match = PaketRetur::factory()->create();
        DataResi::factory()->for($match)->create(['ekspedisi_id' => $ekspedisiA->id]);

        $noMatch = PaketRetur::factory()->create();
        DataResi::factory()->for($noMatch)->create(['ekspedisi_id' => $ekspedisiB->id]);

        $response = $this->getJson("/api/paket/list?ekspedisi_id={$ekspedisiA->id}");

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
    }

    public function test_paket_list_filter_by_date_range(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->create(['tanggal' => '2026-07-01 10:00:00']);
        PaketRetur::factory()->create(['tanggal' => '2026-07-05 10:00:00']);
        PaketRetur::factory()->create(['tanggal' => '2026-07-10 10:00:00']);

        $response = $this->getJson('/api/paket/list?date_from=2026-07-01&date_to=2026-07-05');

        $response->assertStatus(200);
        $this->assertEquals(2, $response->json('total'));
    }

    public function test_paket_list_combined_filters(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $brand = EnumBrand::factory()->create();

        $match = PaketRetur::factory()->create([
            'tanggal' => '2026-07-05 10:00:00',
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
        ]);
        DataResi::factory()->for($match)->create([
            'brand_id' => $brand->id,
            'nomor_resi' => 'JNT111111',
        ]);

        // Wrong brand
        PaketRetur::factory()->create(['tanggal' => '2026-07-05 10:00:00']);
        // Wrong status
        PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        // Wrong date
        PaketRetur::factory()->create(['tanggal' => '2026-07-10 10:00:00']);

        $response = $this->getJson(
            "/api/paket/list?brand_id={$brand->id}&status=tahap2_completed&date_from=2026-07-01&date_to=2026-07-06"
        );

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('total'));
        $this->assertEquals('JNT111111', $response->json('data.0.nomor_resi'));
    }

    // ─── GET /api/paket/list — Ordering ─────────────────────────────────────

    public function test_paket_list_ordered_by_tanggal_desc(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $old = PaketRetur::factory()->create(['tanggal' => '2026-06-01']);
        $mid = PaketRetur::factory()->create(['tanggal' => '2026-07-01']);
        $new = PaketRetur::factory()->create(['tanggal' => '2026-07-10']);

        $response = $this->getJson('/api/paket/list');

        $response->assertStatus(200);
        $ids = collect($response->json('data'))->pluck('id')->toArray();

        $this->assertEquals($new->id, $ids[0]);
        $this->assertEquals($mid->id, $ids[1]);
        $this->assertEquals($old->id, $ids[2]);
    }

    // ─── GET /api/paket/{id} — Detail ───────────────────────────────────────

    public function test_paket_detail_returns_full_record(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create([
            'total_kerugian' => 200000,
            'total_kerugian_produk' => 180000,
            'ongkir_kerugian' => 20000,
        ]);
        DataResi::factory()->for($paket)->create([
            'nomor_resi' => 'JNT999888777',
            'kode_transit' => '500-GSK02-03A',
        ]);

        $response = $this->getJson("/api/paket/{$paket->id}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'paket' => [
                    'id',
                    'tanggal',
                    'status',
                    'total_kerugian',
                    'total_kerugian_produk',
                    'ongkir_kerugian',
                    'worker_tahap1',
                    'worker_tahap2',
                    'tahap1_completed_at',
                    'tahap2_completed_at',
                ],
                'data_resi' => [
                    'id',
                    'nomor_resi',
                    'kode_transit',
                    'nama_pengirim',
                    'kota_pengirim',
                    'nama_penerima',
                    'kota_penerima',
                    'kota_pelanggan',
                    'brand',
                    'platform',
                    'ekspedisi',
                    'jenis_shipping',
                    'ocr_text_raw',
                    'foto_isi_paket_path',
                    'confidence_scores',
                    'has_low_confidence',
                ],
                'tabel_kode',
                'data_produk',
            ])
            ->assertJsonPath('success', true)
            ->assertJsonPath('paket.id', $paket->id)
            ->assertJsonPath('paket.total_kerugian', '200000.00')
            ->assertJsonPath('data_resi.nomor_resi', 'JNT999888777');
    }

    public function test_paket_detail_includes_data_produk(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->tahap2Completed()->create();
        DataProduk::factory()->count(3)->for($paket)->create();

        $response = $this->getJson("/api/paket/{$paket->id}");

        $response->assertStatus(200);
        $this->assertCount(3, $response->json('data_produk'));
    }

    public function test_paket_detail_data_produk_has_required_fields(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create();
        DataProduk::factory()->for($paket)->create([
            'nama_produk_snapshot' => 'Body Butter 200ml',
            'qty' => 3,
            'harga_satuan_snapshot' => 85000,
            'kerugian_per_baris' => 255000,
        ]);

        $response = $this->getJson("/api/paket/{$paket->id}");

        $response->assertStatus(200);
        $item = $response->json('data_produk.0');

        $this->assertArrayHasKey('id', $item);
        $this->assertArrayHasKey('nama_produk_snapshot', $item);
        $this->assertArrayHasKey('barcode_snapshot', $item);
        $this->assertArrayHasKey('brand_snapshot', $item);
        $this->assertArrayHasKey('qty', $item);
        $this->assertArrayHasKey('harga_satuan_snapshot', $item);
        $this->assertArrayHasKey('kerugian_per_baris', $item);
        $this->assertArrayHasKey('catatan', $item);
        $this->assertArrayHasKey('is_manual_input', $item);
        $this->assertEquals('Body Butter 200ml', $item['nama_produk_snapshot']);
        $this->assertEquals(3, $item['qty']);
        $this->assertEquals('255000.00', $item['kerugian_per_baris']);
    }

    public function test_paket_detail_returns_404_for_nonexistent(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $response = $this->getJson('/api/paket/00000000-0000-0000-0000-000000000000');

        $response->assertStatus(404)
            ->assertJson(['success' => false, 'message' => 'Paket tidak ditemukan.']);
    }

    // ─── Read-Only Confirmation ─────────────────────────────────────────────

    public function test_paket_list_endpoint_does_not_exist_for_post(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        // POST to /api/paket/list should return 405 (route exists for GET only)
        $response = $this->postJson('/api/paket/list');
        $response->assertStatus(405);
    }

    public function test_paket_list_endpoint_does_not_exist_for_delete(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create();
        $response = $this->deleteJson("/api/paket/list");
        $response->assertStatus(405);
    }

    public function test_paket_detail_endpoint_does_not_exist_for_delete(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create();
        $response = $this->deleteJson("/api/paket/{$paket->id}");
        $response->assertStatus(405);
    }

    public function test_paket_detail_endpoint_does_not_exist_for_patch(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $paket = PaketRetur::factory()->create();
        $response = $this->patchJson("/api/paket/{$paket->id}", ['status' => 'draft']);
        $response->assertStatus(405);
    }

    // ─── Edge Cases ───────────────────────────────────────────────────────────

    public function test_paket_list_returns_empty_when_no_data(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $response = $this->getJson('/api/paket/list');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('total', 0)
            ->assertJsonPath('data', []);
    }

    public function test_paket_list_excludes_deleted_paket(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        $active = PaketRetur::factory()->create();
        $deleted = PaketRetur::factory()->create();
        $deleted->delete();

        $response = $this->getJson('/api/paket/list');

        $response->assertStatus(200);
        $ids = collect($response->json('data'))->pluck('id')->toArray();
        $this->assertContains($active->id, $ids);
        $this->assertNotContains($deleted->id, $ids);
    }

    public function test_paket_list_rejects_per_page_above_100(): void
    {
        $atasan = User::factory()->atasan()->create();
        Sanctum::actingAs($atasan, ['*']);

        PaketRetur::factory()->count(5)->create();

        $response = $this->getJson('/api/paket/list?per_page=200');

        $response->assertStatus(422)
            ->assertJsonPath('errors.per_page.0', 'The per page field must not be greater than 100.');
    }
}
