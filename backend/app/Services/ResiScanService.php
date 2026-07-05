<?php

/**
 * ResiScanService
 *
 * Orchestrates the full Tahap 1 scan flow:
 * 1. Accept resi image upload
 * 2. Detect ekspedisi type (two-pass approach)
 * 3. Route to correct extraction strategy
 * 4. Look up tabel_kode
 * 5. Persist to data_resi + paket_retur
 * 6. Return structured response with confidence scores
 *
 * @see context.md Section 3 - Tahap 1 steps 1-9
 */

namespace App\Services;

use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use App\Models\TabelKode;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class ResiScanService
{
    private GeminiVisionService $visionService;

    /**
     * Confidence threshold for ekspedisi detection.
     * Below this, we fall back to the most forgiving extraction strategy.
     */
    private const DETECTION_CONFIDENCE_THRESHOLD = 0.5;

    public function __construct(GeminiVisionService $visionService)
    {
        $this->visionService = $visionService;
    }

    /**
     * Process a resi image upload.
     * Full flow: detect → extract → lookup kode → persist.
     *
     * @param UploadedFile $image The resi photo (client-resized to max 1600px)
     * @param int|null $workerId The worker who submitted this scan
     * @return array{
     *     success: bool,
     *     paket_retur_id: string|null,
     *     data_resi_id: int|null,
     *     detected_ekspedisi: string|null,
     *     extraction: array|null,
     *     confidence_scores: array,
     *     has_low_confidence: bool,
     *     kode_toko: string|null,
     *     errors: array
     * }
     */
    public function scan(UploadedFile $image, ?int $workerId = null): array
    {
        $result = [
            'success' => false,
            'paket_retur_id' => null,
            'data_resi_id' => null,
            'detected_ekspedisi' => null,
            'extraction' => null,
            'confidence_scores' => [],
            'has_low_confidence' => true,
            'kode_toko' => null,
            'errors' => [],
        ];

        // Step 1: Validate image
        if (!$this->isValidImage($image)) {
            $result['errors'][] = 'Invalid image file. Supported: JPEG, PNG, WebP.';
            return $result;
        }

        // Step 2: Save image to storage
        $imagePath = $this->saveImage($image);
        if (!$imagePath) {
            $result['errors'][] = 'Failed to save image.';
            return $result;
        }

        try {
            // Step 3: Ekspedisi detection (Pass 1)
            $detection = $this->visionService->detectEkspedisi($imagePath);
            $detectedCourier = $detection['detected_courier'];
            $detectionConfidence = $detection['confidence'];
            $result['detected_ekspedisi'] = $detectedCourier;

            Log::info('ResiScanService: Ekspedisi detection', [
                'courier' => $detectedCourier,
                'confidence' => $detectionConfidence,
            ]);

            // Step 4: Choose extraction strategy based on detection confidence
            $strategy = $detectionConfidence < self::DETECTION_CONFIDENCE_THRESHOLD
                ? 'minim_structure' // Fallback: use most forgiving strategy
                : $this->getStrategyForCourier($detectedCourier);

            // Step 5: Extract fields (Pass 2)
            $extraction = $strategy === 'minim_structure'
                ? $this->visionService->extractMinimalStructure($imagePath)
                : $this->visionService->extractStructured($imagePath);

            $result['extraction'] = $extraction;

            // Build confidence_scores for storage
            $confidenceScores = $this->buildConfidenceScores($extraction);
            $result['confidence_scores'] = $confidenceScores;
            $result['has_low_confidence'] = $this->hasLowConfidence($confidenceScores);

            // Step 6: Persist to database
            $persistResult = $this->persist($imagePath, $extraction, $confidenceScores, $workerId);
            $result['paket_retur_id'] = $persistResult['paket_retur_id'];
            $result['data_resi_id'] = $persistResult['data_resi_id'];
            $result['kode_toko'] = $persistResult['kode_toko'];
            $result['success'] = true;

        } catch (\Throwable $e) {
            Log::error('ResiScanService: Scan failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            $result['errors'][] = 'Scan failed: ' . $e->getMessage();

            // Clean up image on failure
            Storage::disk('public')->delete($imagePath);
        }

        return $result;
    }

    /**
     * Correct/update extracted fields for an existing paket_retur.
     * Per context.md Section 3, Tahap 1 step 8.
     *
     * @param string $paketId UUID of paket_retur
     * @param array $corrections Field corrections from worker
     * @return array{success: bool, errors: array}
     */
    public function correct(string $paketId, array $corrections): array
    {
        $result = ['success' => false, 'errors' => []];

        $paket = PaketRetur::find($paketId);
        if (!$paket) {
            $result['errors'][] = 'Package not found: ' . $paketId;
            return $result;
        }

        $dataResi = $paket->dataResi;
        if (!$dataResi) {
            $result['errors'][] = 'Resi data not found for this package.';
            return $result;
        }

        try {
            DB::beginTransaction();

            // Update data_resi fields
            $fieldMapping = [
                'jenis_shipping' => 'jenis_shipping_id',
                'kode_transit' => 'kode_transit',
                'nomor_resi' => 'nomor_resi',
                'nama_pelanggan' => 'nama_pelanggan',
                'alamat_kota' => 'alamat_kota',
                'brand' => 'brand_id',
                'platform' => 'platform_id',
                'ekspedisi' => 'ekspedisi_id',
            ];

            foreach ($corrections as $field => $value) {
                if (!isset($fieldMapping[$field])) {
                    continue;
                }

                $dbField = $fieldMapping[$field];

                // Resolve FK fields
                if (in_array($dbField, ['jenis_shipping_id', 'brand_id', 'platform_id', 'ekspedisi_id'])) {
                    $resolvedId = $this->resolveEnumId($dbField, $value);
                    if ($resolvedId) {
                        $dataResi->$dbField = $resolvedId;
                    }
                } else {
                    $dataResi->$dbField = $value;
                }
            }

            // Update confidence scores if provided
            if (isset($corrections['confidence_scores'])) {
                $dataResi->confidence_scores = $corrections['confidence_scores'];
            }

            // Recompute has_low_confidence
            $dataResi->checkLowConfidence();

            // Recompute tabel_kode if any of the lookup fields changed
            if (isset($corrections['brand']) || isset($corrections['platform']) || isset($corrections['ekspedisi'])) {
                $this->recomputeKodeToko($paket, $dataResi);
            }

            $dataResi->save();

            DB::commit();
            $result['success'] = true;

            Log::info('ResiScanService: Corrections applied', [
                'paket_id' => $paketId,
                'fields' => array_keys($corrections),
            ]);

        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('ResiScanService: Correction failed', [
                'paket_id' => $paketId,
                'error' => $e->getMessage(),
            ]);
            $result['errors'][] = 'Correction failed: ' . $e->getMessage();
        }

        return $result;
    }

    /**
     * Mark Tahap 1 as completed and attach package contents photo.
     * Per context.md Section 3, Tahap 1 step 9.
     *
     * @param string $paketId UUID of paket_retur
     * @param UploadedFile|null $contentsPhoto Photo of package contents
     * @return array{success: bool, errors: array}
     */
    public function completeTahap1(string $paketId, ?UploadedFile $contentsPhoto = null): array
    {
        $result = ['success' => false, 'errors' => []];

        $paket = PaketRetur::find($paketId);
        if (!$paket) {
            $result['errors'][] = 'Package not found: ' . $paketId;
            return $result;
        }

        try {
            DB::beginTransaction();

            // Save contents photo if provided
            if ($contentsPhoto) {
                $photoPath = $this->saveImage($contentsPhoto, 'foto_isi');
                if ($photoPath) {
                    $paket->dataResi->foto_isi_paket_path = $photoPath;
                    $paket->dataResi->save();
                }
            }

            // Update paket status
            $paket->status = PaketRetur::STATUS_TAHAP1_COMPLETED;
            $paket->tahap1_completed_at = now();
            $paket->save();

            DB::commit();
            $result['success'] = true;

        } catch (\Throwable $e) {
            DB::rollBack();
            $result['errors'][] = 'Failed to complete Tahap 1: ' . $e->getMessage();
        }

        return $result;
    }

    /**
     * Create a paket manually without OCR extraction.
     * Used as fallback when Gemini is not configured.
     *
     * @param array $data Field values (jenis_shipping, kode_transit, nomor_resi, etc.)
     * @param int|null $workerId
     * @return array{success: bool, paket_retur_id: string|null, errors: array}
     */
    public function manualEntry(array $data, ?int $workerId = null): array
    {
        $result = [
            'success' => false,
            'paket_retur_id' => null,
            'errors' => [],
        ];

        try {
            $paket = PaketRetur::create([
                'tanggal' => now(),
                'status' => PaketRetur::STATUS_DRAFT,
                'worker_tahap1_id' => $workerId,
            ]);

            // Resolve enum IDs
            $jenisShippingId = $this->resolveJenisShipping($data['jenis_shipping'] ?? null);
            $brandId = $this->resolveBrand($data['brand'] ?? null);
            $platformId = $this->resolvePlatform($data['platform'] ?? null);
            $ekspedisiId = $this->resolveEkspedisi($data['ekspedisi'] ?? null);

            // Auto-lookup tabel_kode
            $kodeTokoId = null;
            if ($brandId && $platformId && $ekspedisiId) {
                $kode = TabelKode::lookup($brandId, $platformId, $ekspedisiId);
                if ($kode) {
                    $kodeTokoId = $kode->id;
                    $paket->tabel_kode_id = $kodeTokoId;
                    $paket->save();
                }
            }

            // All manual entry fields have confidence = 1.0 (worker-verified)
            $confidenceScores = [
                'jenis_shipping' => 1.0,
                'kode_transit' => 1.0,
                'nomor_resi' => 1.0,
                'nama_pelanggan' => 1.0,
                'alamat_kota' => 1.0,
                'brand' => 1.0,
                'platform' => 1.0,
                'ekspedisi' => 1.0,
            ];

            DataResi::create([
                'paket_retur_id' => $paket->id,
                'jenis_shipping_id' => $jenisShippingId,
                'kode_transit' => $data['kode_transit'] ?? null,
                'nomor_resi' => $data['nomor_resi'] ?? null,
                'nama_pelanggan' => $data['nama_pelanggan'] ?? null,
                'alamat_kota' => $data['alamat_kota'] ?? null,
                'ocr_text_raw' => '[Manual entry - no OCR]',
                'foto_isi_paket_path' => null,
                'confidence_scores' => $confidenceScores,
                'brand_id' => $brandId,
                'platform_id' => $platformId,
                'ekspedisi_id' => $ekspedisiId,
                'has_low_confidence' => false,
            ]);

            $result['success'] = true;
            $result['paket_retur_id'] = $paket->id;

        } catch (\Throwable $e) {
            $result['errors'][] = 'Failed to create manual entry: ' . $e->getMessage();
        }

        return $result;
    }

    /**
     * Persist scan results to data_resi and paket_retur.
     */
    private function persist(
        string $imagePath,
        array $extraction,
        array $confidenceScores,
        ?int $workerId
    ): array {
        return DB::transaction(function () use ($imagePath, $extraction, $confidenceScores, $workerId) {
            // Create paket_retur
            $paket = PaketRetur::create([
                'tanggal' => now(),
                'status' => PaketRetur::STATUS_DRAFT,
                'worker_tahap1_id' => $workerId,
            ]);

            // Resolve enum IDs from extracted values
            $jenisShippingId = $this->resolveJenisShipping($extraction['jenis_shipping']['value'] ?? null);
            $brandId = $this->resolveBrand($extraction['brand']['value'] ?? null);
            $platformId = $this->resolvePlatform($extraction['platform']['value'] ?? null);
            $ekspedisiId = $this->resolveEkspedisi($extraction['ekspedisi']['value'] ?? null);

            // Auto-lookup tabel_kode
            $kodeToko = null;
            $kodeTokoId = null;
            if ($brandId && $platformId && $ekspedisiId) {
                $kode = TabelKode::lookup($brandId, $platformId, $ekspedisiId);
                if ($kode) {
                    $kodeTokoId = $kode->id;
                    $kodeToko = $kode->kode_toko;
                    $paket->tabel_kode_id = $kodeTokoId;
                    $paket->save();
                }
            }

            // Create data_resi
            $dataResi = DataResi::create([
                'paket_retur_id' => $paket->id,
                'jenis_shipping_id' => $jenisShippingId,
                'kode_transit' => $extraction['kode_transit']['value'] ?? null,
                'nomor_resi' => $extraction['nomor_resi']['value'] ?? null,
                'nama_pelanggan' => $extraction['nama_pelanggan']['value'] ?? null,
                'alamat_kota' => $extraction['alamat_kota']['value'] ?? null,
                'ocr_text_raw' => $extraction['raw_text'] ?? null,
                'foto_isi_paket_path' => null, // Will be set in completeTahap1
                'confidence_scores' => $confidenceScores,
                'brand_id' => $brandId,
                'platform_id' => $platformId,
                'ekspedisi_id' => $ekspedisiId,
                'has_low_confidence' => $this->hasLowConfidence($confidenceScores),
            ]);

            Log::info('ResiScanService: Persisted scan result', [
                'paket_id' => $paket->id,
                'data_resi_id' => $dataResi->id,
                'kode_toko' => $kodeToko,
                'has_low_confidence' => $dataResi->has_low_confidence,
            ]);

            return [
                'paket_retur_id' => $paket->id,
                'data_resi_id' => $dataResi->id,
                'kode_toko' => $kodeToko,
            ];
        });
    }

    /**
     * Validate uploaded image.
     */
    private function isValidImage(UploadedFile $image): bool
    {
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
        $maxSize = 10 * 1024 * 1024; // 10MB

        return in_array($image->getMimeType(), $allowedMimes) && $image->getSize() <= $maxSize;
    }

    /**
     * Save uploaded image to storage.
     */
    private function saveImage(UploadedFile $image, string $folder = 'resi'): string|false
    {
        $filename = sprintf(
            '%s_%s.%s',
            $folder,
            now()->format('Ymd_His'),
            $image->getClientOriginalExtension() ?: 'jpg'
        );

        return $image->storeAs($folder, $filename, 'public');
    }

    /**
     * Get extraction strategy based on detected courier.
     */
    private function getStrategyForCourier(string $courier): string
    {
        // Structured format couriers
        $structuredCouriers = ['Sicepat', 'SiCepat', 'JNE', 'Lazada Express'];

        // Default to minim_structure for unknown or J&T/Ninja
        $minimStructureCouriers = ['J&T Express', 'J&T Cargo', 'Ninja Express', 'unknown'];

        if (in_array($courier, $structuredCouriers, true)) {
            return 'structured';
        }

        if (in_array($courier, $minimStructureCouriers, true)) {
            return 'minim_structure';
        }

        // Unknown courier - use most forgiving strategy
        return 'minim_structure';
    }

    /**
     * Build confidence_scores array from extraction results.
     */
    private function buildConfidenceScores(array $extraction): array
    {
        return [
            'jenis_shipping' => $extraction['jenis_shipping']['confidence'] ?? 0.0,
            'kode_transit' => $extraction['kode_transit']['confidence'] ?? 0.0,
            'nomor_resi' => $extraction['nomor_resi']['confidence'] ?? 0.0,
            'nama_pelanggan' => $extraction['nama_pelanggan']['confidence'] ?? 0.0,
            'alamat_kota' => $extraction['alamat_kota']['confidence'] ?? 0.0,
            'brand' => $extraction['brand']['confidence'] ?? 0.0,
            'platform' => $extraction['platform']['confidence'] ?? 0.0,
            'ekspedisi' => $extraction['ekspedisi']['confidence'] ?? 0.0,
        ];
    }

    /**
     * Check if any field has low confidence (below threshold).
     */
    private function hasLowConfidence(array $confidenceScores): bool
    {
        foreach ($confidenceScores as $field => $score) {
            if (is_numeric($score) && $score < DataResi::CONFIDENCE_THRESHOLD) {
                return true;
            }
        }
        return false;
    }

    /**
     * Resolve Jenis Shipping to enum ID.
     */
    private function resolveJenisShipping(?string $value): ?int
    {
        if (!$value) return null;

        $normalized = strtoupper(trim($value));

        // Try exact match first
        $record = EnumJenisShipping::where('nama', $normalized)->first();
        if ($record) return $record->id;

        // Try case-insensitive match
        $record = EnumJenisShipping::whereRaw('UPPER(nama) = ?', [$normalized])->first();
        return $record?->id;
    }

    /**
     * Resolve Brand to enum ID.
     */
    private function resolveBrand(?string $value): ?int
    {
        if (!$value) return null;

        $normalized = trim($value);

        // Try exact match
        $record = EnumBrand::where('nama', $normalized)->first();
        if ($record) return $record->id;

        // Try case-insensitive match
        $record = EnumBrand::whereRaw('UPPER(nama) = ?', [strtoupper($normalized)])->first();
        if ($record) return $record->id;

        // Try slug match
        $slug = \Illuminate\Support\Str::slug($normalized);
        $record = EnumBrand::where('slug', 'like', '%' . $slug . '%')->first();
        return $record?->id;
    }

    /**
     * Resolve Platform to enum ID.
     */
    private function resolvePlatform(?string $value): ?int
    {
        if (!$value) return null;

        $normalized = trim($value);

        $record = EnumPlatform::where('nama', $normalized)
            ->orWhereRaw('UPPER(nama) = ?', [strtoupper($normalized)])
            ->first();

        return $record?->id;
    }

    /**
     * Resolve Ekspedisi to enum ID.
     */
    private function resolveEkspedisi(?string $value): ?int
    {
        if (!$value) return null;

        $normalized = trim($value);

        $record = EnumEkspedisi::where('nama', $normalized)
            ->orWhereRaw('UPPER(nama) = ?', [strtoupper($normalized)])
            ->first();

        return $record?->id;
    }

    /**
     * Resolve generic field name to FK ID using a value.
     */
    private function resolveEnumId(string $field, string $value): ?int
    {
        return match ($field) {
            'jenis_shipping_id' => $this->resolveJenisShipping($value),
            'brand_id' => $this->resolveBrand($value),
            'platform_id' => $this->resolvePlatform($value),
            'ekspedisi_id' => $this->resolveEkspedisi($value),
            default => null,
        };
    }

    /**
     * Recompute tabel_kode after corrections.
     */
    private function recomputeKodeToko(PaketRetur $paket, DataResi $dataResi): void
    {
        if ($dataResi->brand_id && $dataResi->platform_id && $dataResi->ekspedisi_id) {
            $kode = TabelKode::lookup($dataResi->brand_id, $dataResi->platform_id, $dataResi->ekspedisi_id);
            $paket->tabel_kode_id = $kode?->id;
            $paket->save();
        } else {
            $paket->tabel_kode_id = null;
            $paket->save();
        }
    }
}
