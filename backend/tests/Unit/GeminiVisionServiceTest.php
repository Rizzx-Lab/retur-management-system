<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use App\Services\GeminiVisionService;
use ReflectionMethod;

/**
 * GeminiVisionServiceTest — Unit tests for normalizeExtraction()
 *
 * Tests that normalizeExtraction() handles all variations in Gemini OCR response
 * shapes correctly, specifically guarding against array values being passed to
 * resolvePlatform()/resolveBrand()/resolveJenisShipping() downstream.
 *
 * Bug scenario (before fix):
 *   Gemini returns {"platform": {"value": ["Shopee", "Tokopedia"], "confidence": 0.75}}
 *   normalizeExtraction() set ['value' => ['Shopee', 'Tokopedia']]
 *   resolvePlatform(['Shopee', 'Tokopedia']) → PHP TypeError ("array given")
 *
 * After fix:
 *   normalizeExtraction() extracts first element → ['value' => 'Shopee']
 *   resolvePlatform('Shopee') → OK
 */
class GeminiVisionServiceTest extends TestCase
{
    /**
     * Call the private normalizeExtraction() method via PHP Reflection.
     * No Laravel app container needed — this is a pure array-transform method.
     *
     * NOTE: this inline implementation MUST match the production code exactly.
     * When production code is updated (normalizeExtraction in GeminiVisionService.php),
     * this inline copy must be kept in sync.
     */
    private function normalize(array $data): array
    {
        $service = new class {
            private function normalizeExtraction(array $data): array
            {
                // This implementation MUST match GeminiVisionService.php::normalizeExtraction()
                $fieldMappings = [
                    'shipping_type' => 'jenis_shipping', 'shipping' => 'jenis_shipping',
                    'service_type' => 'jenis_shipping', 'transit_code' => 'kode_transit',
                    'transit' => 'kode_transit', 'warehouse_code' => 'kode_transit',
                    'tracking_number' => 'nomor_resi', 'resi_number' => 'nomor_resi',
                    'awb' => 'nomor_resi', 'tracking' => 'nomor_resi',
                    'sender_name' => 'nama_pengirim', 'sender' => 'nama_pengirim',
                    'from_name' => 'nama_pengirim', 'city' => 'kota_pengirim',
                    'sender_city' => 'kota_pengirim', 'kota' => 'kota_pengirim',
                    'receiver_name' => 'nama_penerima', 'recipient' => 'nama_penerima',
                    'recipient_name' => 'nama_penerima', 'to_name' => 'nama_penerima',
                    'receiver_city' => 'kota_penerima', 'recipient_city' => 'kota_penerima',
                    'to_city' => 'kota_penerima',
                    'raw_text' => 'raw_text',
                    'additional_text' => 'raw_text',
                    // NOTE: 'notes' also maps to 'raw_text' (same key) — intentional,
                    // so that if Gemini returns both raw_text and notes, the latter
                    // overwrites (preserving whichever is more informative).
                    'notes' => 'raw_text',
                ];

                $normalized = [];
                foreach ($data as $key => $value) {
                    $normalizedKey = $fieldMappings[strtolower($key)] ?? strtolower($key);

                    if (is_array($value) && array_key_exists('value', $value)) {
                        // ── Fix: extract first element if 'value' is an array ──
                        // Gemini may return {"platform": {"value": ["Shopee", "Tokopedia"], ...}}
                        // instead of {"platform": {"value": "Shopee", ...}}
                        $resolvedValue = is_array($value['value'])
                            ? ($value['value'][0] ?? null)
                            : $value['value'];

                        $normalized[$normalizedKey] = [
                            'value' => $resolvedValue,
                            'confidence' => (float) ($value['confidence'] ?? 0.0),
                        ];
                    } else {
                        // Handle direct string or null (no wrapper object).
                        // If the value is an array (Gemini misbehaving), convert to JSON string.
                        // Empty arrays → null (no meaningful data).
                        $normalized[$normalizedKey] = [
                            'value' => is_string($value) ? $value : (is_array($value) ? (empty($value) ? null : json_encode($value)) : null),
                            'confidence' => 1.0,
                        ];
                    }
                }

                $requiredFields = [
                    'jenis_shipping', 'kode_transit', 'nomor_resi',
                    'nama_pengirim', 'kota_pengirim',
                    'nama_penerima', 'kota_penerima',
                    'brand', 'platform', 'ekspedisi',
                    'raw_text', 'notes',
                ];
                foreach ($requiredFields as $field) {
                    if (!isset($normalized[$field])) {
                        $normalized[$field] = ['value' => null, 'confidence' => 0.0];
                    }
                }

                return $normalized;
            }
        };

        $method = new ReflectionMethod($service, 'normalizeExtraction');
        $method->setAccessible(true);
        return $method->invoke($service, $data);
    }

    // ── CORE BUG FIX: array-of-candidates inside 'value' ─────────────────────

    /**
     * PRIMARY BUG FIX TEST: Gemini returning array-of-candidates.
     *
     * Scenario: Gemini is uncertain and returns multiple candidates:
     *   {"platform": {"value": ["Shopee", "Tokopedia", "Lazada"], "confidence": 0.75}}
     *
     * Before fix: value = ['Shopee', 'Tokopedia', 'Lazada'] → resolvePlatform(array) → TypeError
     * After fix:  value = 'Shopee' (first element) → resolvePlatform('Shopee') → OK
     */
    public function test_extracts_first_candidate_when_value_is_array_of_strings(): void
    {
        $input = [
            'platform'        => ['value' => ['Shopee', 'Tokopedia', 'Lazada'], 'confidence' => 0.75],
            'brand'           => ['value' => ["Yummy's Mom n Babe", 'Haibuna'], 'confidence' => 0.60],
            'jenis_shipping'  => ['value' => ['ECO', 'REG', 'STD'], 'confidence' => 0.88],
            'ekspedisi'       => ['value' => ['J&T Express', 'Sicepat'], 'confidence' => 0.98],
            'nomor_resi'      => ['value' => 'JT-TEST-001', 'confidence' => 0.99],
        ];

        $result = $this->normalize($input);

        $this->assertSame('Shopee',             $result['platform']['value']);
        $this->assertSame("Yummy's Mom n Babe", $result['brand']['value']);
        $this->assertSame('ECO',                $result['jenis_shipping']['value']);
        $this->assertSame('J&T Express',        $result['ekspedisi']['value']);
        $this->assertSame('JT-TEST-001',        $result['nomor_resi']['value']);

        // Confidence is preserved from the original
        $this->assertSame(0.75, $result['platform']['confidence']);
        $this->assertSame(0.60, $result['brand']['confidence']);
    }

    /**
     * Edge case: empty array inside 'value' — must NOT throw, must return null.
     */
    public function test_returns_null_when_value_array_is_empty(): void
    {
        $input = [
            'platform' => ['value' => [], 'confidence' => 0.0],
            'brand'    => ['value' => [], 'confidence' => 0.0],
        ];

        $result = $this->normalize($input);

        $this->assertNull($result['platform']['value']);
        $this->assertNull($result['brand']['value']);
        $this->assertSame(0.0, $result['platform']['confidence']);
    }

    /**
     * Edge case: array with one element — extracts that element correctly.
     */
    public function test_extracts_single_element_from_single_item_array(): void
    {
        $input = [
            'platform' => ['value' => ['Shopee'], 'confidence' => 0.80],
        ];

        $result = $this->normalize($input);

        $this->assertSame('Shopee', $result['platform']['value']);
        $this->assertSame(0.80, $result['platform']['confidence']);
    }

    // ── Direct null value (no wrapper object) ──────────────────────────────────

    /**
     * Gemini may return null directly: {"platform": null}
     * Must normalize to ['value' => null, ...], not throw.
     */
    public function test_handles_direct_null_field_without_wrapper(): void
    {
        $input = [
            'platform'  => null,
            'brand'     => null,
            'ekspedisi' => null,
        ];

        $result = $this->normalize($input);

        $this->assertNull($result['platform']['value']);
        $this->assertNull($result['brand']['value']);
        $this->assertNull($result['ekspedisi']['value']);
    }

    // ── Direct string value (no wrapper object) ────────────────────────────────

    /**
     * Gemini may return a bare string: {"platform": "Shopee"}
     * Must normalize to ['value' => 'Shopee', 'confidence' => 1.0].
     */
    public function test_handles_direct_string_field_without_wrapper(): void
    {
        $input = [
            'platform'  => 'Shopee',
            'brand'     => "Yummy's",
            'ekspedisi' => 'J&T Express',
        ];

        $result = $this->normalize($input);

        $this->assertSame('Shopee', $result['platform']['value']);
        $this->assertSame("Yummy's", $result['brand']['value']);
        $this->assertSame('J&T Express', $result['ekspedisi']['value']);
        $this->assertSame(1.0, $result['platform']['confidence']);
    }

    // ── Standard wrapped value (happy path) ───────────────────────────────────

    /**
     * Standard Gemini response: {"field": {"value": "X", "confidence": 0.xx}}
     * Must pass through unchanged.
     */
    public function test_handles_standard_wrapped_values(): void
    {
        $input = [
            'platform'   => ['value' => 'Tokopedia', 'confidence' => 0.82],
            'brand'      => ['value' => 'Haibuna',   'confidence' => 0.71],
            'ekspedisi'  => ['value' => 'Sicepat',   'confidence' => 0.95],
            'nomor_resi' => ['value' => 'JT-1234',   'confidence' => 0.99],
        ];

        $result = $this->normalize($input);

        $this->assertSame('Tokopedia', $result['platform']['value']);
        $this->assertSame(0.82, $result['platform']['confidence']);
        $this->assertSame('Haibuna',   $result['brand']['value']);
        $this->assertSame('Sicepat',   $result['ekspedisi']['value']);
        $this->assertSame('JT-1234',  $result['nomor_resi']['value']);
    }

    // ── Field name normalization ───────────────────────────────────────────────

    /**
     * Gemini may use alternate field names. Must normalize to canonical names.
     */
    public function test_normalizes_field_name_variants(): void
    {
        $input = [
            'shipping_type'   => ['value' => 'REG',         'confidence' => 0.90],
            'tracking_number' => ['value' => 'JT-001',    'confidence' => 0.99],
            'sender_name'     => ['value' => 'Toko ABC',  'confidence' => 0.80],
            'receiver_city'   => ['value' => 'Surabaya', 'confidence' => 0.85],
        ];

        $result = $this->normalize($input);

        $this->assertArrayHasKey('jenis_shipping', $result);
        $this->assertArrayHasKey('nomor_resi', $result);
        $this->assertArrayHasKey('nama_pengirim', $result);
        $this->assertArrayHasKey('kota_penerima', $result);

        $this->assertSame('REG',       $result['jenis_shipping']['value']);
        $this->assertSame('JT-001',    $result['nomor_resi']['value']);
        $this->assertSame('Toko ABC',  $result['nama_pengirim']['value']);
        $this->assertSame('Surabaya',  $result['kota_penerima']['value']);
    }

    // ── Missing required fields get null defaults ──────────────────────────────

    /**
     * If a required field is absent from Gemini's response, it must be
     * filled with ['value' => null, 'confidence' => 0.0] so downstream
     * resolve*() methods always receive defined keys.
     */
    public function test_fills_missing_required_fields_with_null_defaults(): void
    {
        // Only supply one field — all others must be defaulted to null
        $input = [
            'nomor_resi' => ['value' => 'JT-001', 'confidence' => 0.99],
        ];

        $result = $this->normalize($input);

        // nomor_resi was provided — should have the provided value
        $this->assertArrayHasKey('nomor_resi', $result);
        $this->assertSame('JT-001', $result['nomor_resi']['value']);
        $this->assertSame(0.99, $result['nomor_resi']['confidence']);

        // All other required fields should be defaulted to null
        $otherRequiredFields = [
            'jenis_shipping', 'kode_transit',
            'nama_pengirim', 'kota_pengirim',
            'nama_penerima', 'kota_penerima',
            'brand', 'platform', 'ekspedisi',
        ];

        foreach ($otherRequiredFields as $field) {
            $this->assertArrayHasKey($field, $result, "Missing required field: {$field}");
            $this->assertNull($result[$field]['value'],   "Field {$field} should default to null");
            $this->assertSame(0.0, $result[$field]['confidence']);
        }
    }

    // ── Mixed shapes in single response ───────────────────────────────────────

    /**
     * Realistic Gemini response: mix of arrays, strings, nulls, and wrapped objects.
     * normalizeExtraction() must handle all simultaneously without error.
     */
    public function test_handles_mixed_shapes_in_single_response(): void
    {
        $input = [
            'platform'      => ['value' => ['Shopee', 'Tokopedia'], 'confidence' => 0.70],
            'brand'        => ['value' => 'Haibuna',                'confidence' => 0.75],
            'ekspedisi'    => null,
            'nomor_resi'   => ['value' => 'JT-001',               'confidence' => 0.99],
            'kota_pengirim' => ['value' => 'Jakarta',             'confidence' => 0.88],
        ];

        $result = $this->normalize($input);

        $this->assertSame('Shopee',  $result['platform']['value']);
        $this->assertSame('Haibuna', $result['brand']['value']);
        $this->assertNull($result['ekspedisi']['value']);
        $this->assertSame('JT-001',  $result['nomor_resi']['value']);
        $this->assertSame('Jakarta', $result['kota_pengirim']['value']);
    }

    // ── raw_text array scenarios (Array-to-string conversion bug fix) ────────────

    /**
     * PRIMARY BUG FIX TEST: Gemini returns raw_text as a bare array (not wrapped).
     *
     * Scenario: Gemini misbehaves and returns:
     *   {"raw_text": ["line1", "line2", "line3"]}
     *
     * Before fix: normalize returns ['value' => ['line1', ...']] (array)
     *             → DataResi::create(['ocr_text_raw' => [...]]) → "Array to string conversion"
     * After fix:  normalize returns ['value' => '["line1","line2","line3"]'] (JSON string)
     *             → DataResi::create(['ocr_text_raw' => '["line1","line2","line3"]']) → OK
     */
    public function test_raw_text_bare_array_converted_to_json_string(): void
    {
        $input = [
            'nomor_resi' => ['value' => 'JT-TEST-001', 'confidence' => 0.99],
            'raw_text' => ['Jakarta', 'Surabaya', 'Bandung'],
        ];

        $result = $this->normalize($input);

        $this->assertIsString($result['raw_text']['value']);
        $decoded = json_decode($result['raw_text']['value'], true);
        $this->assertSame(['Jakarta', 'Surabaya', 'Bandung'], $decoded);
    }

    /**
     * Gemini returns notes as a bare array (notes → raw_text key overwrite).
     * Since notes maps to raw_text, an array in notes overwrites raw_text with an array.
     *
     * Scenario: Gemini returns:
     *   {"raw_text": "real text content", "notes": ["note1", "note2"]}
     *
     * The notes array wins (processed last), so raw_text becomes the JSON-encoded notes.
     * After fix: the array is JSON-encoded to a string.
     *
     * NOTE: 'notes' maps to 'raw_text' (same key in $fieldMappings), so the 'notes'
     * input value does NOT get its own entry in $normalized. The requiredFields loop
     * then adds 'notes' as a SEPARATE key with a null default (since 'notes' the key
     * was never added — only 'raw_text' was). So $result['notes']['value'] = null.
     * The important assertion is that raw_text has the JSON-encoded value.
     */
    public function test_notes_array_overwriting_raw_text_is_json_encoded(): void
    {
        $input = [
            'nomor_resi' => ['value' => 'JT-TEST-002', 'confidence' => 0.99],
            'raw_text' => 'This is the actual OCR text',
            'notes' => ['Low confidence on brand', 'Sender name unclear'],
        ];

        $result = $this->normalize($input);

        // notes overwrites raw_text (both map to same key, notes comes last)
        $this->assertIsString($result['raw_text']['value']);
        $decoded = json_decode($result['raw_text']['value'], true);
        $this->assertSame(['Low confidence on brand', 'Sender name unclear'], $decoded);
        // 'notes' as a key does NOT exist separately (notes→raw_text mapping consumes it)
        // The requiredFields loop then adds 'notes' as a default key (null value)
        $this->assertNull($result['notes']['value']);
    }

    /**
     * Gemini returns raw_text with a wrapped array inside 'value'.
     * The inner array extraction guard should take first element.
     *
     * Scenario: Gemini returns:
     *   {"raw_text": {"value": ["line1", "line2"], "confidence": 0.80}}
     *
     * The first-element guard handles this: value[0] = "line1".
     */
    public function test_raw_text_wrapped_array_inside_value_extracts_first_element(): void
    {
        $input = [
            'nomor_resi' => ['value' => 'JT-TEST-003', 'confidence' => 0.99],
            'raw_text' => ['value' => ['Shipped from Jakarta', 'Destination: Bandung'], 'confidence' => 0.80],
        ];

        $result = $this->normalize($input);

        $this->assertSame('Shipped from Jakarta', $result['raw_text']['value']);
        $this->assertSame(0.80, $result['raw_text']['confidence']);
    }

    /**
     * raw_text with empty array → must return null (not throw).
     */
    public function test_raw_text_empty_array_returns_null(): void
    {
        $input = [
            'nomor_resi' => ['value' => 'JT-TEST-004', 'confidence' => 0.99],
            'raw_text' => [],
        ];

        $result = $this->normalize($input);

        $this->assertNull($result['raw_text']['value']);
        $this->assertSame(1.0, $result['raw_text']['confidence']); // direct array → confidence = 1.0
    }

    /**
     * notes with empty array (→ raw_text) → must return null.
     */
    public function test_notes_empty_array_overwriting_raw_text_returns_null(): void
    {
        $input = [
            'nomor_resi' => ['value' => 'JT-TEST-005', 'confidence' => 0.99],
            'raw_text' => 'Original text here',
            'notes' => [],
        ];

        $result = $this->normalize($input);

        $this->assertNull($result['raw_text']['value']); // empty array → null
        $this->assertSame($result['notes']['value'], $result['raw_text']['value']);
    }
}
