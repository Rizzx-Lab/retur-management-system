<?php

namespace Tests\Unit;

use App\Models\EnumBrand;
use App\Services\ResiScanService;
use App\Services\GeminiVisionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ResiScanServiceBrandMatchTest extends TestCase
{
    use RefreshDatabase;

    private ResiScanService $service;

    protected function setUp(): void
    {
        parent::setUp();

        // Seed the enum_brand table with the actual test data
        $this->seedEnumBrands();

        // Create the service with a mock vision service
        $visionService = $this->createMock(GeminiVisionService::class);
        $this->service = new ResiScanService($visionService);
    }

    private function seedEnumBrands(): void
    {
        $brands = [
            ['ALMONDE STORE',               'almonde-store',               null],
            ['Beautee Haven',               'beautee-haven',               null],
            ['SERENEMOTHEROODCO',           'serenemotheroodco',           null],
            ['YUMMYS',                      'yummys',                      null],
            ['a healthy bites',              'a-healthy-bites',             null],
            ['almom official',               'almom-official',              null],
            ['apotek natura herbalife',       'apotek-natura-herbalife',     null],
            ['blinkberry.idn',              'blinkberry-idn',              null],
            ['haibuna official',             'haibuna-official',            null],
            ['lookafit',                    'lookafit',                    null],
            ['skincare bumil busui',         'skincare-bumil-busui',        null],
            ['yummys almond',               'yummys-almond',               null],
            ['yummys baby natural skincare', 'yummys-baby-natural-skincare', null],
            ['yummys baby official store',   'yummys-baby-official-store',  null],
            ['yummys mom n babe',            'yummys-mom-n-babe',           null],
            ['yummys motherlacto indonesia', 'yummys-motherlacto-indonesia', null],
            ['Belum Dikategorikan',          'belum-dikategorikan',        'placeholder'],
        ];

        foreach ($brands as $b) {
            [$nama, $slug, $kategori] = $b;
            EnumBrand::create([
                'nama' => $nama,
                'slug' => $slug,
                'kategori' => $kategori,
                'is_active' => true,
            ]);
        }
    }

    /**
     * Use reflection to access the private scoreBrandMatch method
     */
    private function scoreBrandMatch(?string $name): ?array
    {
        $reflection = new \ReflectionClass($this->service);
        $method = $reflection->getMethod('scoreBrandMatch');
        $method->setAccessible(true);
        return $method->invoke($this->service, $name);
    }

    /**
     * Test Scenario 1: "Yummys Baby"
     * Should NOT default to plain "yummys" — should score higher against
     * a more specific Yummys sub-brand if genuinely more similar.
     */
    public function test_yummys_baby_matches_sub_brand_with_highest_score(): void
    {
        // "Yummys Baby" should score higher against sub-brands like "yummys baby natural skincare"
        // and "yummys baby official store" than against plain "yummys"

        $result = $this->scoreBrandMatch('Yummys Baby');

        $this->assertNotNull($result, 'Expected a match for "Yummys Baby"');

        // The brand should be one of the baby sub-brands, not plain "yummys"
        $matchedSlug = $result['brand']->slug;
        $confidence = $result['confidence'];

        // Verify it's a yummys baby sub-brand, not just "yummys"
        $this->assertStringContainsString('yummys', $matchedSlug);
        $this->assertNotEquals('yummys', $matchedSlug, 'Should not match plain "yummys" for "Yummys Baby"');

        // Confidence should be decent
        $this->assertGreaterThanOrEqual(70, $confidence);

        // Let's verify by checking all yummys brands
        $yummysBabyNatural = $this->scoreBrandMatch('yummys baby natural skincare');
        $yummysBabyOfficial = $this->scoreBrandMatch('yummys baby official store');

        // Both of these exact matches should score higher than or equal to the partial
        $this->assertGreaterThanOrEqual($result['confidence'], $yummysBabyNatural['confidence']);
        $this->assertGreaterThanOrEqual($result['confidence'], $yummysBabyOfficial['confidence']);
    }

    /**
     * Test Scenario 2: "Yummys Mom N Babe"
     * Should match "yummys mom n babe" with very high confidence (>90%).
     */
    public function test_yummys_mom_n_babe_matches_with_high_confidence(): void
    {
        $result = $this->scoreBrandMatch('Yummys Mom N Babe');

        $this->assertNotNull($result, 'Expected a match for "Yummys Mom N Babe"');
        $this->assertEquals('yummys-mom-n-babe', $result['brand']->slug);
        $this->assertGreaterThanOrEqual(90, $result['confidence'], 'Exact-ish match should have 90%+ confidence');
    }

    /**
     * Test Scenario 3: "Toko Yummys"
     * Should show its actual best-scoring match.
     *
     * Note: "Toko Yummys" containing "Yummys" as a complete word correctly
     * matches "yummys" with ~70% confidence. This is valid behavior since
     * "Toko Yummys" IS referring to Yummys brand (possibly a third-party seller).
     * The key is that the match has a realistic confidence score based on
     * actual similarity, not just blindly returning "yummys".
     */
    public function test_toko_yummys_shows_best_score(): void
    {
        $result = $this->scoreBrandMatch('Toko Yummys');

        // This should match "yummys" because "Yummys" is a complete word in "Toko Yummys"
        $this->assertNotNull($result, 'Expected "Toko Yummys" to match yummys brand');
        $this->assertEquals('yummys', $result['brand']->slug);

        // The confidence should be realistic (~70-75%)
        // Not 100% (which would indicate blind matching)
        $this->assertGreaterThanOrEqual(70, $result['confidence']);
        $this->assertLessThan(85, $result['confidence']);

        // Verify it's based on word-level matching, not just substring
        $this->assertStringContainsString('yummys', $result['brand']->slug);
    }

    /**
     * Test Scenario 4: Unrelated Name (e.g., "Ahmad Wijaya")
     * Should return null / no match, not accidentally match a brand.
     */
    public function test_unrelated_name_returns_no_match(): void
    {
        $result = $this->scoreBrandMatch('Ahmad Wijaya');

        $this->assertNull($result, 'Random name "Ahmad Wijaya" should not match any brand');
    }

    /**
     * Test Scenario 5: "Beaute Haven" (OCR typo)
     * Should recover correctly where exact/substring approach would fail.
     */
    public function test_beaute_haven_recovers_from_typo(): void
    {
        // "Beaute Haven" is a typo of "Beautee Haven"
        $result = $this->scoreBrandMatch('Beaute Haven');

        // Similarity between "beaute haven" and "beautee haven" should be high
        // (10 chars out of ~12-13 match = ~77-83%)
        $this->assertNotNull($result, 'Should recover "Beaute Haven" as typo of "Beautee Haven"');
        $this->assertEquals('beautee-haven', $result['brand']->slug);
        $this->assertGreaterThanOrEqual(70, $result['confidence'], 'Typo should still meet threshold');
    }

    /**
     * Additional test: Exact brand name should match with 100% confidence
     */
    public function test_exact_match_returns_full_confidence(): void
    {
        $result = $this->scoreBrandMatch('Beautee Haven');

        $this->assertNotNull($result);
        $this->assertEquals('beautee-haven', $result['brand']->slug);
        $this->assertEquals(100, $result['confidence']);
    }

    /**
     * Additional test: Case-insensitive should still match
     */
    public function test_case_insensitive_match_works(): void
    {
        $result = $this->scoreBrandMatch('BEAUTEE HAVEN');

        $this->assertNotNull($result);
        $this->assertEquals('beautee-haven', $result['brand']->slug);
        $this->assertEquals(100, $result['confidence']);
    }

    /**
     * Additional test: Empty input should return null
     */
    public function test_empty_input_returns_null(): void
    {
        $this->assertNull($this->scoreBrandMatch(''));
        $this->assertNull($this->scoreBrandMatch(null));
        $this->assertNull($this->scoreBrandMatch('   '));
    }

    /**
     * Additional test: resolveKotaPelanggan should pick the side with higher confidence
     */
    public function test_resolve_kota_pelanggan_picks_higher_confidence_side(): void
    {
        $reflection = new \ReflectionClass($this->service);
        $method = $reflection->getMethod('resolveKotaPelanggan');
        $method->setAccessible(true);

        // Test case: sender matches a brand with high confidence, recipient with lower
        // The result should pick the sender's matched brand
        $result = $method->invoke(
            $this->service,
            'Beautee Haven',  // High confidence match
            'Jakarta',
            'John Doe',       // No match
            'Surabaya',
            null
        );

        $this->assertEquals('sender_is_store', $result['matched_side']);
        $this->assertEquals('Surabaya', $result['kota_pelanggan']); // Customer city = recipient city
        $this->assertEquals(100, $result['match_confidence']);
    }
}
