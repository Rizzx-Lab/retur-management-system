<?php

/**
 * GeminiVisionService
 *
 * Handles Google Gemini Vision API calls for resi OCR extraction.
 * Implements two-pass approach:
 *   Pass 1: Ekspedisi detection (identify courier type)
 *   Pass 2: Field extraction using strategy-matched prompt
 *
 * @see context.md Section 3 (Tahap 1) and Section 5 (Karakteristik Format Resi)
 */

namespace App\Services;

use GeminiAPI\Client;
use GeminiAPI\Enums\MimeType;
use GeminiAPI\Enums\ModelName;
use GeminiAPI\Resources\Parts\ImagePart;
use GeminiAPI\Resources\Parts\TextPart;
use Illuminate\Support\Facades\Log;

class GeminiVisionService
{
    private ?Client $client = null;
    private string $model = ModelName::GeminiProVision->value; // Vision model for image + text

    /**
     * Ensure the API key is configured and client is initialized.
     * Throws only when actually calling API methods, not on construction.
     * This allows the manual-entry fallback to work even without Gemini configured.
     */
    private function ensureConfigured(): void
    {
        if ($this->client !== null) {
            return;
        }

        $apiKey = config('services.gemini.api_key');

        if (empty($apiKey)) {
            throw new \RuntimeException(
                'GEMINI_API_KEY is not configured. Please add it to your .env file as GEMINI_API_KEY.'
            );
        }

        $this->client = new Client($apiKey);
    }

    /**
     * Ekspedisi detection prompt.
     * Lightweight, asks only for courier identification.
     */
    private const DETECTION_PROMPT = <<<'PROMPT'
You are an Indonesian shipping receipt analyzer.

Look at this image of a shipping receipt/waybill (resi pengiriman).

Your ONLY task: identify which courier/shipping service printed this receipt.

Look for:
- Company logo
- Company name in header
- URL patterns (jne.co.id, sicepat.id, jet.co.id, ninja-express.com, etc.)
- Any text indicating the courier

Respond ONLY with a JSON object in this exact format:
{
  "detected_courier": "Courier Name",
  "confidence": 0.95,
  "reasoning": "Brief explanation"
}

Valid courier names to return (if matched):
- "J&T Express"
- "Sicepat"
- "JNE"
- "Ninja Express"
- "Lazada Express"
- "J&T Cargo"
- "SiCepat"
- "unknown" (if you cannot determine)

Return ONLY the JSON. No markdown, no explanation outside the JSON.
PROMPT;

    /**
     * Structured extraction prompt (Sicepat, JNE, Lazada Express).
     * For receipts with clear labels, tables, and "DATA RETUR" sections.
     */
    private const EXTRACTION_PROMPT_STRUCTURED = <<<'PROMPT'
You are an Indonesian shipping receipt OCR system. Extract data from this receipt.

This receipt appears to be from a courier with a STRUCTURED format (clear labels and tables).

Extract the following fields. For each field:
- Return the extracted value
- Rate your confidence in the extraction (0.0 = completely unsure, 1.0 = completely sure)

Fields to extract:
1. jenis_shipping: The shipping service type (e.g., REG, ECO, EZ, STD, Halu)
2. kode_transit: The transit/warehouse code (format like 500-GSK02-03A)
3. nomor_resi: The main tracking/resi number (usually the longest alphanumeric code)
4. nama_pelanggan: The SENDER's name (NOT the recipient). Look for "Dari:" label.
5. alamat_kota: The sender's CITY only (not full address). Look for city names like "Jakarta", "Surabaya", "Bandung", etc.
6. brand: The product brand if visible (e.g., "Yummy's", "Haibuna", "Beautee Haven")
7. platform: The marketplace if visible (Shopee, TikTok, Tokopedia, Lazada)
8. ekspedisi: The courier name (J&T Express, Sicepat, JNE, Ninja, etc.)
9. raw_text: Any other text that might be useful for reference

Look specifically for:
- "Dari:" label = sender information
- "DATA RETUR" section = return data
- Product table with columns: Product Name, SKU, Qty
- "Tipe Layanan" or "Service Type" = shipping type

Respond ONLY with valid JSON in this exact format:
{
  "jenis_shipping": {"value": "REG", "confidence": 0.95},
  "kode_transit": {"value": "500-GSK02-03A", "confidence": 0.88},
  "nomor_resi": {"value": "JT1234567890", "confidence": 0.99},
  "nama_pelanggan": {"value": "Dewi Lestari", "confidence": 0.85},
  "alamat_kota": {"value": "Jakarta Selatan", "confidence": 0.90},
  "brand": {"value": "Yummy's Mom n Babe", "confidence": 0.75},
  "platform": {"value": "Shopee", "confidence": 0.80},
  "ekspedisi": {"value": "Sicepat", "confidence": 0.98},
  "raw_text": "Any additional text...",
  "notes": "Any extraction notes..."
}

Return ONLY the JSON. No markdown, no explanation outside the JSON.
If a field cannot be found, set value to null and confidence to 0.0.
PROMPT;

    /**
     * Minimal-structure extraction prompt (J&T Express, Ninja).
     * For receipts with no explicit labels, brand mixed in address, free-text products.
     */
    private const EXTRACTION_PROMPT_MINIMAL = <<<'PROMPT'
You are an Indonesian shipping receipt OCR system. Extract data from this receipt.

This receipt appears to be from a courier with MINIMAL/NO STRUCTURE (no clear labels, text mixed in address paragraphs).

This is more challenging. Be thorough and look carefully.

Extract the following fields. For each field:
- Return the extracted value (or null if not found)
- Rate your confidence in the extraction (0.0 = completely unsure, 1.0 = completely sure)

Fields to extract:
1. jenis_shipping: The shipping service type (REG, ECO, EZ, STD, Halu, etc.)
2. kode_transit: Any code that looks like a transit/warehouse code (format like XXX-XXXXXX-XX)
3. nomor_resi: The longest/numeric-heavy tracking number (appears multiple times on the receipt)
4. nama_pelanggan: The SENDER's name. Look for a name before the city in the sender address.
5. alamat_kota: The sender's CITY only. Look for recognizable city names in the sender address area.
6. brand: Product brand name (look in product lines or in the address area for brand keywords like "Yummy's", "Haibuna", "Beautee", "Almom", "Skincare", "Baby")
7. platform: Marketplace (Shopee, TikTok, Tokopedia, Lazada - look for shop/store names or platform logos)
8. ekspedisi: The courier name (J&T Express, Ninja Express, etc.)
9. raw_text: Copy the most important text lines from the receipt

TIPS FOR MINIMAL STRUCTURE:
- The tracking number (nomor_resi) often appears at the top and is the longest code
- Brand names may be mixed into the address text (e.g., "Yummy's Baby Natural Skincare" might appear near city names)
- Product names may be on separate lines below the address section
- City names to look for: Jakarta, Surabaya, Bandung, Semarang, Yogyakarta, Medan, Makassar, Palembang, Denpasar, Malang, dll

Respond ONLY with valid JSON:
{
  "jenis_shipping": {"value": "ECO", "confidence": 0.65},
  "kode_transit": {"value": null, "confidence": 0.0},
  "nomor_resi": {"value": "JT000123456789", "confidence": 0.90},
  "nama_pelanggan": {"value": "Siti Nurhaliza", "confidence": 0.70},
  "alamat_kota": {"value": "Surabaya", "confidence": 0.75},
  "brand": {"value": "Yummy's", "confidence": 0.50},
  "platform": {"value": "Shopee", "confidence": 0.60},
  "ekspedisi": {"value": "J&T Express", "confidence": 0.95},
  "raw_text": "JT000123456789\nSiti Nurhaliza\nSurabaya Yummy's Baby...",
  "notes": "Brand name found mixed in address area, confidence lower due to messy layout"
}

Return ONLY the JSON. No markdown, no explanation outside the JSON.
PROMPT;

    /**
     * Detect which courier/ekspedisi issued this resi.
     * Pass 1 of the two-pass approach.
     *
     * @param string $imagePath Path to the image file
     * @return array{detected_courier: string, confidence: float, reasoning: string}
     */
    public function detectEkspedisi(string $imagePath): array
    {
        $this->ensureConfigured();

        $mimeType = $this->getMimeType($imagePath);
        $imageData = $this->getImageData($imagePath);

        $imagePart = new ImagePart($mimeType, $imageData);
        $textPart = new TextPart(self::DETECTION_PROMPT);

        try {
            $response = $this->client
                ->generativeModel($this->model)
                ->generateContent($textPart, $imagePart);

            $text = trim($response->text());

            // Try to extract JSON from response (strip any markdown code blocks)
            $text = $this->stripMarkdown($text);
            $data = json_decode($text, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                Log::warning('GeminiVisionService: Failed to parse detection response as JSON', [
                    'raw_text' => $text,
                    'error' => json_last_error_msg(),
                ]);
                return [
                    'detected_courier' => 'unknown',
                    'confidence' => 0.0,
                    'reasoning' => 'Failed to parse Gemini response',
                ];
            }

            return [
                'detected_courier' => $data['detected_courier'] ?? 'unknown',
                'confidence' => (float) ($data['confidence'] ?? 0.0),
                'reasoning' => $data['reasoning'] ?? '',
            ];
        } catch (\Throwable $e) {
            Log::error('GeminiVisionService: Ekspedisi detection failed', [
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }

    /**
     * Extract resi fields using the structured strategy.
     * For Sicepat, JNE, Lazada Express receipts.
     */
    public function extractStructured(string $imagePath): array
    {
        return $this->extract($imagePath, 'structured');
    }

    /**
     * Extract resi fields using the minimal-structure strategy.
     * For J&T Express, Ninja Express receipts.
     */
    public function extractMinimalStructure(string $imagePath): array
    {
        return $this->extract($imagePath, 'minim_structure');
    }

    /**
     * Extract resi fields using the appropriate strategy.
     *
     * @param string $imagePath Path to the image file
     * @param string $strategy 'structured' or 'minim_structure'
     * @return array Extracted fields with confidence scores
     */
    public function extract(string $imagePath, string $strategy = 'structured'): array
    {
        $this->ensureConfigured();

        $mimeType = $this->getMimeType($imagePath);
        $imageData = $this->getImageData($imagePath);

        $prompt = $strategy === 'minim_structure'
            ? self::EXTRACTION_PROMPT_MINIMAL
            : self::EXTRACTION_PROMPT_STRUCTURED;

        $imagePart = new ImagePart($mimeType, $imageData);
        $textPart = new TextPart($prompt);

        try {
            $response = $this->client
                ->generativeModel($this->model)
                ->generateContent($textPart, $imagePart);

            $text = trim($response->text());
            $text = $this->stripMarkdown($text);

            $data = json_decode($text, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                Log::warning('GeminiVisionService: Failed to parse extraction response as JSON', [
                    'raw_text' => $text,
                    'error' => json_last_error_msg(),
                ]);
                // Return null values with 0 confidence
                return $this->emptyExtraction();
            }

            return $this->normalizeExtraction($data);
        } catch (\Throwable $e) {
            Log::error('GeminiVisionService: Extraction failed', [
                'error' => $e->getMessage(),
                'strategy' => $strategy,
            ]);
            throw $e;
        }
    }

    /**
     * Get MIME type from image file extension.
     */
    private function getMimeType(string $imagePath): MimeType
    {
        $extension = strtolower(pathinfo($imagePath, PATHINFO_EXTENSION));

        return match ($extension) {
            'jpg', 'jpeg' => MimeType::IMAGE_JPEG,
            'png' => MimeType::IMAGE_PNG,
            'webp' => MimeType::IMAGE_WEBP,
            'heic', 'heif' => MimeType::IMAGE_HEIC,
            default => MimeType::IMAGE_JPEG,
        };
    }

    /**
     * Get base64-encoded image data from file.
     */
    private function getImageData(string $imagePath): string
    {
        if (!file_exists($imagePath)) {
            throw new \RuntimeException("Image file not found: {$imagePath}");
        }

        $data = file_get_contents($imagePath);

        if ($data === false) {
            throw new \RuntimeException("Failed to read image file: {$imagePath}");
        }

        return base64_encode($data);
    }

    /**
     * Strip markdown code block wrappers from JSON.
     */
    private function stripMarkdown(string $text): string
    {
        $text = trim($text);

        // Remove ```json ... ``` wrapper
        if (preg_match('/^```json\s*(.*?)\s*```$/s', $text, $matches)) {
            return trim($matches[1]);
        }

        // Remove ``` ... ``` wrapper
        if (preg_match('/^```\s*(.*?)\s*```$/s', $text, $matches)) {
            return trim($matches[1]);
        }

        return $text;
    }

    /**
     * Return empty extraction with null values.
     */
    private function emptyExtraction(): array
    {
        return [
            'jenis_shipping' => ['value' => null, 'confidence' => 0.0],
            'kode_transit' => ['value' => null, 'confidence' => 0.0],
            'nomor_resi' => ['value' => null, 'confidence' => 0.0],
            'nama_pelanggan' => ['value' => null, 'confidence' => 0.0],
            'alamat_kota' => ['value' => null, 'confidence' => 0.0],
            'brand' => ['value' => null, 'confidence' => 0.0],
            'platform' => ['value' => null, 'confidence' => 0.0],
            'ekspedisi' => ['value' => null, 'confidence' => 0.0],
            'raw_text' => null,
            'notes' => 'Extraction failed - Gemini returned non-JSON response',
        ];
    }

    /**
     * Normalize extraction result to consistent format.
     * Handles variations in field naming from Gemini responses.
     */
    private function normalizeExtraction(array $data): array
    {
        // Map variations to standard field names
        $fieldMappings = [
            'shipping_type' => 'jenis_shipping',
            'shipping' => 'jenis_shipping',
            'service_type' => 'jenis_shipping',
            'transit_code' => 'kode_transit',
            'transit' => 'kode_transit',
            'warehouse_code' => 'kode_transit',
            'tracking_number' => 'nomor_resi',
            'resi_number' => 'nomor_resi',
            'awb' => 'nomor_resi',
            'tracking' => 'nomor_resi',
            'sender_name' => 'nama_pelanggan',
            'sender' => 'nama_pelanggan',
            'from_name' => 'nama_pelanggan',
            'city' => 'alamat_kota',
            'sender_city' => 'alamat_kota',
            'kota' => 'alamat_kota',
            'raw_text' => 'raw_text',
            'additional_text' => 'raw_text',
            'notes' => 'notes',
        ];

        // Normalize keys
        $normalized = [];
        foreach ($data as $key => $value) {
            $normalizedKey = $fieldMappings[strtolower($key)] ?? strtolower($key);

            if (is_array($value) && isset($value['value'])) {
                $normalized[$normalizedKey] = [
                    'value' => $value['value'],
                    'confidence' => (float) ($value['confidence'] ?? 0.0),
                ];
            } else {
                // Handle case where value is directly a string
                $normalized[$normalizedKey] = [
                    'value' => $value,
                    'confidence' => 1.0,
                ];
            }
        }

        // Ensure all required fields exist
        $requiredFields = [
            'jenis_shipping', 'kode_transit', 'nomor_resi',
            'nama_pelanggan', 'alamat_kota', 'brand', 'platform',
            'ekspedisi', 'raw_text', 'notes',
        ];

        foreach ($requiredFields as $field) {
            if (!isset($normalized[$field])) {
                $normalized[$field] = ['value' => null, 'confidence' => 0.0];
            }
        }

        return $normalized;
    }
}
