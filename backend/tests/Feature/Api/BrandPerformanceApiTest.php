<?php

namespace Tests\Feature\Api;

use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * BrandPerformanceApiTest - Tests for brand performance API endpoint.
 *
 * Covers:
 *   - Brand performance data structure
 *   - Summary metrics calculation
 *   - Top brand chart data
 *   - Ekspedisi breakdown
 *   - Brand detail with trend
 */
class BrandPerformanceApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Create an atasan user and authenticate for all tests
        $atasan = User::factory()->create(['role' => 'atasan']);
        Sanctum::actingAs($atasan, ['*']);
    }

    public function test_brand_performance_returns_correct_structure(): void
    {
        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'summary' => [
                    'total_paket',
                    'total_kerugian',
                    'avg_kerugian_per_paket',
                    'paket_bulan_ini',
                    'paket_bulan_lalu',
                    'trend_paket_percent',
                ],
                'top_brand_chart',
                'ekspedisi_breakdown',
                'brands',
            ]);
    }

    public function test_brand_performance_with_no_data(): void
    {
        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'summary' => [
                    'total_paket' => 0,
                    'total_kerugian' => 0.0,
                    'avg_kerugian_per_paket' => 0.0,
                    'paket_bulan_ini' => 0,
                    'paket_bulan_lalu' => 0,
                    'trend_paket_percent' => 0.0,
                ],
                'top_brand_chart' => [],
                'ekspedisi_breakdown' => [],
                'brands' => [],
            ]);
    }

    public function test_brand_performance_aggregates_correctly(): void
    {
        $brand = EnumBrand::factory()->create(['nama' => 'Test Brand']);
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        Carbon::setTestNow(Carbon::parse('2026-07-15', 'Asia/Jakarta'));

        // Create 2 completed pakets for this brand
        $p1 = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 100000,
        ]);
        $p2 = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 150000,
        ]);

        // Create data_resi for each paket
        DataResi::factory()->create([
            'paket_retur_id' => $p1->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $p2->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        $summary = $response->json('summary');
        $this->assertEquals(2, $summary['total_paket']);
        $this->assertEquals(250000, $summary['total_kerugian']);
        $this->assertEquals(125000, $summary['avg_kerugian_per_paket']);

        // Check brand detail
        $brands = $response->json('brands');
        $this->assertCount(1, $brands);
        $this->assertEquals('Test Brand', $brands[0]['nama']);
        $this->assertEquals(2, $brands[0]['total_paket']);
        $this->assertEquals(250000, $brands[0]['total_kerugian']);

        // Check top brand chart
        $chart = $response->json('top_brand_chart');
        $this->assertCount(1, $chart);
        $this->assertEquals('Test Brand', $chart[0]['nama']);
        $this->assertEquals(2, $chart[0]['paket_count']);

        Carbon::setTestNow();
    }

    public function test_brand_performance_excludes_draft_status(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        // Draft paket should be excluded
        $draft = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_DRAFT,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 999999,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $draft->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);
        $this->assertEquals(0, $response->json('summary.total_paket'));
    }

    public function test_brand_performance_includes_synced_status(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        $synced = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_SYNCED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 50000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $synced->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('summary.total_paket'));
    }

    public function test_brand_performance_respects_date_range(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        // Within range
        $inRange = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-07-10'),
            'total_kerugian' => 100000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $inRange->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        // Outside range
        $outRange = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-01-01'),
            'total_kerugian' => 999999,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $outRange->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance?from=2026-07-01&to=2026-07-31');

        $response->assertStatus(200);
        $this->assertEquals(1, $response->json('summary.total_paket'));
        $this->assertEquals(100000, $response->json('summary.total_kerugian'));
    }

    public function test_brand_performance_trend_calculation(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        Carbon::setTestNow(Carbon::parse('2026-07-15', 'Asia/Jakarta'));

        // This month: 2 pakets
        for ($i = 0; $i < 2; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 100000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand->id,
                'platform_id' => $platform->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        // Last month: 1 paket
        $lastMonth = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-06-15'),
            'total_kerugian' => 50000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $lastMonth->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        $summary = $response->json('summary');
        $this->assertEquals(2, $summary['paket_bulan_ini']);
        $this->assertEquals(1, $summary['paket_bulan_lalu']);
        $this->assertEquals(100.0, $summary['trend_paket_percent']); // 100% increase

        // Check brand trend
        $brands = $response->json('brands');
        $this->assertEquals(100.0, $brands[0]['trend_paket_percent']);

        Carbon::setTestNow();
    }

    public function test_brand_performance_top_platform_calculation(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform1 = EnumPlatform::factory()->create(['nama' => 'Shopee-TopPlatform-' . uniqid()]);
        $platform2 = EnumPlatform::factory()->create(['nama' => 'Tokopedia-TopPlatform-' . uniqid()]);
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        // More pakets from Shopee
        for ($i = 0; $i < 3; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 100000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand->id,
                'platform_id' => $platform1->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        // Fewer from Tokopedia
        $p = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 50000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform2->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        $brands = $response->json('brands');
        $this->assertEquals('Shopee-TopPlatform-' . substr($brands[0]['top_platform'], -13), $brands[0]['top_platform']);
    }

    public function test_brand_performance_ekspedisi_breakdown(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi1 = EnumEkspedisi::factory()->create(['nama' => 'J&T Express-Ekspedisi-' . uniqid()]);
        $ekspedisi2 = EnumEkspedisi::factory()->create(['nama' => 'SiCepat-Ekspedisi-' . uniqid()]);
        $jenisShipping = EnumJenisShipping::factory()->create();

        // 3 pakets from J&T
        for ($i = 0; $i < 3; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 100000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand->id,
                'platform_id' => $platform->id,
                'ekspedisi_id' => $ekspedisi1->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        // 2 pakets from SiCepat
        for ($i = 0; $i < 2; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 80000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand->id,
                'platform_id' => $platform->id,
                'ekspedisi_id' => $ekspedisi2->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        $breakdown = $response->json('ekspedisi_breakdown');
        $this->assertCount(2, $breakdown);

        // First should be J&T (3 pakets = 60%)
        $this->assertStringContainsString('J&T Express-Ekspedisi-', $breakdown[0]['nama']);
        $this->assertEquals(3, $breakdown[0]['paket_count']);
        $this->assertEquals(60.0, $breakdown[0]['percentage']);

        // Second should be SiCepat (2 pakets = 40%)
        $this->assertStringContainsString('SiCepat-Ekspedisi-', $breakdown[1]['nama']);
        $this->assertEquals(2, $breakdown[1]['paket_count']);
        $this->assertEquals(40.0, $breakdown[1]['percentage']);
    }

    public function test_brand_performance_brand_kategori(): void
    {
        $brand = EnumBrand::factory()->create([
            'nama' => 'Skincare Brand',
            'kategori' => 'skincare',
        ]);
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        $p = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 100000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        $brands = $response->json('brands');
        $this->assertEquals('skincare', $brands[0]['kategori']);
    }

    public function test_brand_performance_multiple_brands_ranked_by_volume(): void
    {
        $brand1 = EnumBrand::factory()->create(['nama' => 'Top Brand']);
        $brand2 = EnumBrand::factory()->create(['nama' => 'Second Brand']);
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        // Top brand: 5 pakets
        for ($i = 0; $i < 5; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 100000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand1->id,
                'platform_id' => $platform->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        // Second brand: 2 pakets
        for ($i = 0; $i < 2; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'tanggal' => Carbon::now('Asia/Jakarta'),
                'total_kerugian' => 50000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'brand_id' => $brand2->id,
                'platform_id' => $platform->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        $response = $this->getJson('/api/dashboard/brand-performance');

        $response->assertStatus(200);

        // Check brands ordered by volume
        $brands = $response->json('brands');
        $this->assertEquals('Top Brand', $brands[0]['nama']);
        $this->assertEquals(5, $brands[0]['total_paket']);
        $this->assertEquals('Second Brand', $brands[1]['nama']);
        $this->assertEquals(2, $brands[1]['total_paket']);

        // Check top brand chart (only top 5, so both should appear)
        $chart = $response->json('top_brand_chart');
        $this->assertEquals('Top Brand', $chart[0]['nama']);
        $this->assertEquals(5, $chart[0]['paket_count']);
    }
}
