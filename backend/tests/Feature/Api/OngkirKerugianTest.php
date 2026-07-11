<?php

namespace Tests\Feature\Api;

use Tests\TestCase;
use App\Models\PaketRetur;
use App\Models\DataResi;
use App\Models\DataProduk;
use App\Models\User;
use App\Services\ResiScanService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

/**
 * OngkirKerugianTest — End-to-end tests for kota_pelanggan → ongkir_kerugian wiring.
 *
 * Tests persist() (via Reflection), correct(), and recomputeTotals().
 * DB_SEED=true in phpunit.xml, so master_harga_ongkir_kota is seeded before each test class.
 * We query the seeder values dynamically to avoid hard-coding assumptions.
 */
class OngkirKerugianTest extends TestCase
{
    use RefreshDatabase;

    private ?User $workerUser = null;

    protected function setUp(): void
    {
        parent::setUp();
        // RefreshDatabase wipes the DB; UserSeeder runs (DB_SEED=true) so users exist.
        $this->workerUser = User::factory()->workerTahap1()->create();
    }

    /**
     * Build a minimal valid extraction array for persist().
     * Each field has ['value' => ..., 'confidence' => 1.0].
     */
    private function makeExtraction(array $overrides = []): array
    {
        return array_merge([
            'jenis_shipping' => ['value' => 'ECO',         'confidence' => 1.0],
            'kode_transit'   => ['value' => '500-ABC-01', 'confidence' => 1.0],
            'nomor_resi'     => ['value' => 'JT-TEST-001','confidence' => 1.0],
            'nama_pengirim'  => ['value' => 'Random Sender','confidence' => 1.0],
            'kota_pengirim'  => ['value' => 'Unknown City', 'confidence' => 1.0],
            'nama_penerima'  => ['value' => 'Random Customer','confidence' => 1.0],
            'kota_penerima'  => ['value' => 'Unknown City', 'confidence' => 1.0],
            'brand'          => ['value' => 'Shopee',      'confidence' => 1.0],
            'platform'       => ['value' => 'Shopee',      'confidence' => 1.0],
            'ekspedisi'      => ['value' => 'J&T Express', 'confidence' => 1.0],
        ], $overrides);
    }

    private function buildConfidenceScores(array $extraction): array
    {
        return [
            'jenis_shipping' => $extraction['jenis_shipping']['confidence'] ?? 0.0,
            'kode_transit'   => $extraction['kode_transit']['confidence']   ?? 0.0,
            'nomor_resi'     => $extraction['nomor_resi']['confidence']     ?? 0.0,
            'nama_pengirim'  => $extraction['nama_pengirim']['confidence']  ?? 0.0,
            'kota_pengirim'  => $extraction['kota_pengirim']['confidence']  ?? 0.0,
            'nama_penerima'  => $extraction['nama_penerima']['confidence']  ?? 0.0,
            'kota_penerima'  => $extraction['kota_penerima']['confidence']  ?? 0.0,
            'brand'          => $extraction['brand']['confidence']           ?? 0.0,
            'platform'       => $extraction['platform']['confidence']        ?? 0.0,
            'ekspedisi'      => $extraction['ekspedisi']['confidence']       ?? 0.0,
        ];
    }

    /**
     * Call the private persist() method via Reflection.
     * Returns ['paket_retur_id' => ..., 'data_resi_id' => ..., 'kode_toko' => ...]
     * or ['errors' => [...]] on failure.
     */
    private function callPersist(ResiScanService $service, array $extraction): array
    {
        $reflMethod = new \ReflectionMethod($service, 'persist');
        $reflMethod->setAccessible(true);
        return $reflMethod->invoke(
            $service,
            '/fake/image.jpg',
            $extraction,
            $this->buildConfidenceScores($extraction),
            $this->workerUser->id
        );
    }

    /**
     * Persist a paket with an UNKNOWN city, so kota_pelanggan is null.
     * Returns the PaketRetur instance.
     */
    private function persistUnknownCity(): PaketRetur
    {
        $service = app(ResiScanService::class);
        $extraction = $this->makeExtraction([
            'nama_pengirim' => ['value' => 'Random Shop',        'confidence' => 1.0],
            'kota_pengirim' => ['value' => 'Kota Asing Sekali',  'confidence' => 1.0],
            'nama_penerima' => ['value' => 'Unknown Customer',    'confidence' => 1.0],
            'kota_penerima' => ['value' => 'Kota Asing Sekali',  'confidence' => 1.0],
        ]);
        $result = $this->callPersist($service, $extraction);
        if (!isset($result['paket_retur_id'])) {
            $this->fail('setup persist failed: ' . json_encode($result['errors'] ?? $result));
        }
        return PaketRetur::find($result['paket_retur_id']);
    }

    // ---------------------------------------------------------------------------
    // Scenario A: persist() — kota_pelanggan has a MATCH in master_harga_ongkir_kota
    // We pick a city that is UNAMBIGUOUSLY matched (known by fuzzyMatchBrand → null,
    // jakarta check → not triggered). Using kota_penerima = a known city directly.
    // ---------------------------------------------------------------------------

    public function test_persist_sets_ongkir_kerugian_and_total_kerugian_when_kota_matches(): void
    {
        $service = app(ResiScanService::class);

        // Use a city that definitely exists in the seeder: "Surabaya"
        // Since neither sender nor recipient matches a brand, kota_pelanggan falls
        // through to the jakarta check. kota_pengirim='Unknown City', kota_penerima='Surabaya'.
        // jakarta check: neither contains "jakarta" → kota_pelanggan = kota_penerima = 'Surabaya'.
        $extraction = $this->makeExtraction([
            'nama_pengirim' => ['value' => 'Random Sender',    'confidence' => 1.0],
            'kota_pengirim' => ['value' => 'Unknown City',     'confidence' => 1.0],
            'nama_penerima' => ['value' => 'Random Customer', 'confidence' => 1.0],
            'kota_penerima' => ['value' => 'Surabaya',       'confidence' => 1.0],
        ]);

        $result = $this->callPersist($service, $extraction);

        if (!isset($result['paket_retur_id'])) {
            $this->fail('persist() failed: ' . json_encode($result['errors'] ?? $result));
        }

        $paket = PaketRetur::find($result['paket_retur_id']);
        $this->assertNotNull($paket);

        // Get the actual seeder value for Surabaya
        $surabayaOngkir = DB::table('master_harga_ongkir_kota')
            ->where('kota', 'surabaya')->value('harga_ongkir');

        $this->assertNotNull($surabayaOngkir, 'Surabaya must exist in master_harga_ongkir_kota seeder');
        $this->assertNotNull($paket->ongkir_kerugian,
            'ongkir_kerugian should not be null when kota_pelanggan matches');
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->ongkir_kerugian,
            'ongkir_kerugian should equal Surabaya harga_ongkir from seeder');
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->total_kerugian,
            'total_kerugian should be ongkir only at Tahap 1 (no products yet)');
        $this->assertEquals(0.00, (float) $paket->total_kerugian_produk,
            'total_kerugian_produk should be 0 (no products scanned yet)');
    }

    // ---------------------------------------------------------------------------
    // Scenario B: persist() — kota_pelanggan has NO match in master_harga_ongkir_kota
    // Expected: ongkir_kerugian = null, total_kerugian = 0
    // ---------------------------------------------------------------------------

    public function test_persist_leaves_ongkir_kerugian_null_when_kota_has_no_match(): void
    {
        $service = app(ResiScanService::class);

        $extraction = $this->makeExtraction([
            'nama_pengirim' => ['value' => 'Random Shop',        'confidence' => 1.0],
            'kota_pengirim' => ['value' => 'Kota Tidak Dikenal', 'confidence' => 1.0],
            'nama_penerima' => ['value' => 'Unknown Customer',   'confidence' => 1.0],
            'kota_penerima' => ['value' => 'Kota Tidak Dikenal', 'confidence' => 1.0],
        ]);

        $result = $this->callPersist($service, $extraction);

        if (!isset($result['paket_retur_id'])) {
            $this->fail('persist() failed: ' . json_encode($result['errors'] ?? $result));
        }

        $paket = PaketRetur::find($result['paket_retur_id']);
        $this->assertNotNull($paket);

        $this->assertNull($paket->ongkir_kerugian, 'ongkir_kerugian should be null when kota_pelanggan has no match');
        $this->assertEquals(0.00, (float) $paket->total_kerugian, 'total_kerugian should be 0 when no city match and no products');
        $this->assertEquals(0.00, (float) $paket->total_kerugian_produk, 'total_kerugian_produk should be 0');
    }

    // ---------------------------------------------------------------------------
    // Scenario C: correct() — worker changes kota_pelanggan from null to matched city
    //              (2 steps: null → Surabaya, then Surabaya → Bandung)
    // ---------------------------------------------------------------------------

    public function test_correct_updates_ongkir_kerugian_when_kota_changes_to_different_matched_city(): void
    {
        $service = app(ResiScanService::class);
        $paket = $this->persistUnknownCity();

        $this->assertNull($paket->ongkir_kerugian, 'precondition: ongkir_kerugian should be null before correction');

        // Get actual seeder values for Surabaya and Bandung
        $surabayaOngkir = DB::table('master_harga_ongkir_kota')->where('kota', 'surabaya')->value('harga_ongkir');
        $bandungOngkir  = DB::table('master_harga_ongkir_kota')->where('kota', 'bandung')->value('harga_ongkir');
        $this->assertNotNull($surabayaOngkir, 'Surabaya must be in seeder');
        $this->assertNotNull($bandungOngkir,  'Bandung must be in seeder');

        // Step 2: Worker corrects kota_pelanggan to 'Surabaya' (direct override)
        $correctResult = $service->correct($paket->id, ['kota_pelanggan' => 'Surabaya']);
        $this->assertTrue($correctResult['success'], 'correct() should succeed: ' . json_encode($correctResult['errors']));

        $paket->refresh();
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->ongkir_kerugian,
            'ongkir_kerugian should update to Surabaya ongkir from seeder');
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->total_kerugian,
            'total_kerugian should reflect Surabaya ongkir');

        // Step 3: Worker changes to Bandung
        $correctResult2 = $service->correct($paket->id, ['kota_pelanggan' => 'Bandung']);
        $this->assertTrue($correctResult2['success']);

        $paket->refresh();
        $this->assertEquals((float) $bandungOngkir, (float) $paket->ongkir_kerugian,
            'ongkir_kerugian should update to Bandung ongkir from seeder');
        $this->assertEquals((float) $bandungOngkir, (float) $paket->total_kerugian,
            'total_kerugian should update to Bandung ongkir');
    }

    // ---------------------------------------------------------------------------
    // Scenario D: correct() — worker changes kota_pelanggan from null to matched
    //              (ongkir_kerugian was null, should become non-null)
    // ---------------------------------------------------------------------------

    public function test_correct_sets_ongkir_kerugian_when_changing_from_unmatched_to_matched_city(): void
    {
        $service = app(ResiScanService::class);
        $paket = $this->persistUnknownCity();

        $this->assertNull($paket->ongkir_kerugian, 'precondition: ongkir_kerugian should be null');
        $this->assertEquals(0.00, (float) $paket->total_kerugian);

        // Get actual seeder value for Surabaya (a known matched city)
        $surabayaOngkir = DB::table('master_harga_ongkir_kota')->where('kota', 'surabaya')->value('harga_ongkir');
        $this->assertNotNull($surabayaOngkir, 'Surabaya must be in seeder');

        // Worker corrects to 'Surabaya'
        $correctResult = $service->correct($paket->id, ['kota_pelanggan' => 'Surabaya']);
        $this->assertTrue($correctResult['success'], 'correct() should succeed: ' . json_encode($correctResult['errors']));

        $paket->refresh();
        $this->assertNotNull($paket->ongkir_kerugian,
            'ongkir_kerugian should become non-null after correcting to a known city');
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->ongkir_kerugian,
            'ongkir_kerugian should equal Surabaya harga_ongkir from seeder');
        $this->assertEquals((float) $surabayaOngkir, (float) $paket->total_kerugian,
            'total_kerugian should update to new ongkir sum');
    }

    // ---------------------------------------------------------------------------
    // Scenario E: recomputeTotals() — product sum + ongkir = total_kerugian
    // Uses direct PaketRetur creation to isolate recomputeTotals() logic.
    // ---------------------------------------------------------------------------

    public function test_recomputeTotals_includes_ongkir_kerugian_in_total_kerugian(): void
    {
        // Create paket directly with ongkir_kerugian already set (no products yet)
        $paket = PaketRetur::create([
            'tanggal' => now(),
            'status' => PaketRetur::STATUS_DRAFT,
            'worker_tahap1_id' => $this->workerUser->id,
            'ongkir_kerugian' => 10000.00,
            'total_kerugian_produk' => 0.0,
            'total_kerugian' => 0.0,
        ]);
        $paket->recomputeTotals();
        $paket->save();

        $this->assertEquals(0.00, (float) $paket->total_kerugian_produk);
        $this->assertEquals(10000.00, (float) $paket->total_kerugian,
            'total_kerugian should equal ongkir_kerugian (10000) with no products');

        // Add a product line: qty=2, harga_satuan=25000 → kerugian_per_baris=50000
        DataProduk::create([
            'paket_retur_id' => $paket->id,
            'nama_produk_snapshot' => 'Test Product',
            'qty' => 2,
            'harga_satuan_snapshot' => 25000,
            'kerugian_per_baris' => 50000,
            'is_manual_input' => true,
        ]);

        // recomputeTotals: total_kerugian_produk = 50000, ongkir_kerugian = 10000
        $paket->recomputeTotals();
        $paket->save();

        $this->assertEquals(50000.00, (float) $paket->total_kerugian_produk);
        $this->assertEquals(60000.00, (float) $paket->total_kerugian,
            'total_kerugian should be product_sum (50000) + ongkir_kerugian (10000) = 60000');
    }
}
