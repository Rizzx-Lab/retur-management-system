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
use App\Models\MasterHargaOngkirKota;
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

    /**
     * Minimum similarity score (0-100) required to accept a brand match.
     * Below this threshold, no match is returned (null).
     * 70% allows for OCR typos like "Beaute" vs "Beautee" while preventing
     * spurious matches like random names matching brand slugs.
     */
    private const BRAND_SIMILARITY_THRESHOLD = 70;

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
     * kota_pelanggan is auto-resolved via resolveKotaPelanggan() whenever
     * nama_pengirim/nama_penerima/kota_pengirim/kota_penerima changes.
     * Workers can also override kota_pelanggan directly (kota_pelanggan in corrections).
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

            // Map frontend field names to DB columns.
            // kota_pelanggan is NOT in this map — it is recomputed via resolveKotaPelanggan.
            $fieldMapping = [
                'jenis_shipping' => 'jenis_shipping_id',
                'kode_transit' => 'kode_transit',
                'nomor_resi' => 'nomor_resi',
                // Raw sender/recipient fields — stored for audit, editable by worker
                'nama_pengirim' => 'nama_pengirim',
                'kota_pengirim' => 'kota_pengirim',
                'nama_penerima' => 'nama_penerima',
                'kota_penerima' => 'kota_penerima',
                // Deprecated but still accepted for backward compat
                'nama_pelanggan' => 'nama_pengirim',
                'alamat_kota' => 'kota_pengirim',
                // Explicit worker override for resolved customer name — stored directly,
                // not mapped to any other column; takes priority over resolveKotaPelanggan()
                'nama_pelanggan_resolved' => 'nama_pelanggan_resolved',
                // enum FKs
                'brand' => 'brand_id',
                'platform' => 'platform_id',
                'ekspedisi' => 'ekspedisi_id',
            ];

            $ekstraFieldsChanged = false;

            // Save explicit worker override for nama_pelanggan_resolved before the foreach loop.
            // This is stored directly — it takes priority over resolveKotaPelanggan()'s
            // auto-resolution result and must not be silently overwritten.
            if (array_key_exists('nama_pelanggan_resolved', $corrections)) {
                $dataResi->nama_pelanggan_resolved = $corrections['nama_pelanggan_resolved'];
            }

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

                // Track if sender/recipient/city fields changed (triggers kota_pelanggan recompute)
                if (in_array($dbField, ['nama_pengirim', 'kota_pengirim', 'nama_penerima', 'kota_penerima'])) {
                    $ekstraFieldsChanged = true;
                }
            }

            // Update confidence scores if provided
            if (isset($corrections['confidence_scores'])) {
                $dataResi->confidence_scores = $corrections['confidence_scores'];
            }

            // Recompute kota_pelanggan and nama_pelanggan_resolved if any sender/recipient field changed,
            // OR if worker explicitly overrode either field directly.
            if ($ekstraFieldsChanged
                || array_key_exists('kota_pelanggan', $corrections)
                || array_key_exists('nama_pelanggan', $corrections)) {
                $kotaPelangganResult = $this->resolveKotaPelanggan(
                    $dataResi->nama_pengirim,
                    $dataResi->kota_pengirim,
                    $dataResi->nama_penerima,
                    $dataResi->kota_penerima,
                    $corrections['kota_pelanggan'] ?? null,
                    $corrections['nama_pelanggan'] ?? null  // Worker override for customer name
                );
                $dataResi->kota_pelanggan = $kotaPelangganResult['kota_pelanggan'];
                // Only overwrite nama_pelanggan_resolved if the worker did NOT explicitly
                // provide it — their manual input takes priority over auto-resolution.
                if (!array_key_exists('nama_pelanggan_resolved', $corrections)) {
                    $dataResi->nama_pelanggan_resolved = $kotaPelangganResult['nama_pelanggan_resolved'];
                }

                // If brand was resolved from sender/recipient name, set brand_id
                // and recompute kode_toko using the already-resolved ekspedisi/platform.
                // Only auto-assign if the worker did NOT explicitly override the brand.
                if ($kotaPelangganResult['matched_brand_id'] && !isset($corrections['brand'])) {
                    $dataResi->brand_id = $kotaPelangganResult['matched_brand_id'];
                    $this->recomputeKodeToko($paket, $dataResi);
                }

                // Recompute ongkir_kerugian from the new kota_pelanggan and sync total.
                $ongkirResult = $this->resolveOngkir($kotaPelangganResult['kota_pelanggan']);
                $paket->ongkir_kerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
                $paket->recomputeTotals(); // includes product sum + ongkir
            }

            // Recompute has_low_confidence
            $dataResi->checkLowConfidence();

            // Recompute tabel_kode if enum fields changed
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
     * Workers fill in sender/recipient fields directly; kota_pelanggan is
     * resolved via resolveKotaPelanggan() from those values.
     *
     * All enum/kode/kota/ongkir resolution happens BEFORE PaketRetur::create()
     * so the record is created once, fully populated, with no calls to
     * $paket->save() on an object that doesn't exist yet.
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
            // Raw sender/recipient from manual form
            $namaPengirim = $data['nama_pengirim'] ?? null;
            $kotaPengirim = $data['kota_pengirim'] ?? null;
            $namaPenerima = $data['nama_penerima'] ?? null;
            $kotaPenerima = $data['kota_penerima'] ?? null;

            // Legacy compat: nama_pelanggan and alamat_kota accepted as fallback
            $namaPengirim = $namaPengirim ?? $data['nama_pelanggan'] ?? null;
            $kotaPengirim = $kotaPengirim ?? $data['alamat_kota'] ?? null;

            // Resolve enum IDs
            $jenisShippingId = $this->resolveJenisShipping($data['jenis_shipping'] ?? null);
            $brandResolution = $this->resolveBrand($data['brand'] ?? null);
            $brandId = $brandResolution !== null ? $brandResolution['brand_id'] : null;
            $platformId = $this->resolvePlatform($data['platform'] ?? null);
            $ekspedisiId = $this->resolveEkspedisi($data['ekspedisi'] ?? null);

            // Auto-lookup tabel_kode — resolve the ID only; $paket does not exist yet.
            $kodeTokoId = null;
            if ($brandId && $platformId && $ekspedisiId) {
                $kode = TabelKode::lookup($brandId, $platformId, $ekspedisiId);
                if ($kode) {
                    $kodeTokoId = $kode->id;
                }
            }

            // Resolve kota_pelanggan and nama_pelanggan_resolved from sender/recipient names + cities
            $kotaPelangganResult = $this->resolveKotaPelanggan(
                $namaPengirim,
                $kotaPengirim,
                $namaPenerima,
                $kotaPenerima,
                $data['kota_pelanggan'] ?? null,  // worker may override kota directly
                $data['nama_pelanggan'] ?? null   // worker may override customer name directly
            );
            $kotaPelanggan = $kotaPelangganResult['kota_pelanggan'];
            $namaPelangganResolved = $kotaPelangganResult['nama_pelanggan_resolved'];

            // If brand wasn't captured from the form but was resolved via
            // sender/recipient name matching, use that instead.
            if ($kotaPelangganResult['matched_brand_id'] && !$brandId) {
                $brandId = $kotaPelangganResult['matched_brand_id'];
                if ($brandId && $platformId && $ekspedisiId) {
                    $kode = TabelKode::lookup($brandId, $platformId, $ekspedisiId);
                    if ($kode) {
                        $kodeTokoId = $kode->id;
                    }
                }
            }

            // Resolve ongkir from kota_pelanggan.
            $ongkirResult = $this->resolveOngkir($kotaPelanggan);
            $ongkirkerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
            // Flag: ongkir unresolved when kota_pelanggan is known but no match found in master table.
            // Null kota_pelanggan does NOT set this flag—that means the city was never determined.
            $ongkirUnresolved = ($ongkirResult === null && $kotaPelanggan !== null);

            // Create paket_retur— single create call, everything already resolved above.
            $paket = PaketRetur::create([
                'tanggal' => now(),
                'status' => PaketRetur::STATUS_DRAFT,
                'worker_tahap1_id' => $workerId, // Backward compat - Tahap 1 worker assignment
                'worker_id' => $workerId,         // Primary worker_id for continuous single-worker flow
                'tabel_kode_id' => $kodeTokoId,
                'ongkir_kerugian' => $ongkirkerugian,
                'ongkir_unresolved' => $ongkirUnresolved,
                'total_kerugian_produk' => 0.0,
                'total_kerugian' => $ongkirkerugian ?? 0.0,
            ]);

            // All manual entry fields have confidence = 1.0 (worker-verified)
            $confidenceScores = [
                'jenis_shipping' => 1.0,
                'kode_transit' => 1.0,
                'nomor_resi' => 1.0,
                'nama_pengirim' => 1.0,
                'kota_pengirim' => 1.0,
                'nama_penerima' => 1.0,
                'kota_penerima' => 1.0,
                'brand' => 1.0,
                'platform' => 1.0,
                'ekspedisi' => 1.0,
                'kota_pelanggan' => $kotaPelanggan !== null ? 1.0 : 0.0,
            ];

            DataResi::create([
                'paket_retur_id' => $paket->id,
                'jenis_shipping_id' => $jenisShippingId,
                'kode_transit' => $data['kode_transit'] ?? null,
                'nomor_resi' => $data['nomor_resi'] ?? null,
                // Legacy fields (kept for compat)
                'nama_pelanggan' => $namaPengirim,
                'alamat_kota' => $kotaPengirim,
                // New split fields
                'nama_pengirim' => $namaPengirim,
                'kota_pengirim' => $kotaPengirim,
                'nama_penerima' => $namaPenerima,
                'kota_penerima' => $kotaPenerima,
                // Resolved
                'kota_pelanggan' => $kotaPelanggan,
                'nama_pelanggan_resolved' => $namaPelangganResolved,
                'ocr_text_raw' => '[Manual entry - no OCR]',
                'foto_isi_paket_path' => null,
                'confidence_scores' => $confidenceScores,
                'brand_id' => $brandId,
                'platform_id' => $platformId,
                'ekspedisi_id' => $ekspedisiId,
                'has_low_confidence' => $kotaPelanggan === null,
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
                'worker_tahap1_id' => $workerId, // Backward compat - Tahap 1 worker assignment
                'worker_id' => $workerId,         // Primary worker_id for continuous single-worker flow
                'total_kerugian_produk' => 0.0,
                'total_kerugian' => 0.0,
            ]);

            // Raw sender/recipient fields from OCR
            $namaPengirim = $extraction['nama_pengirim']['value'] ?? null;
            $kotaPengirim = $extraction['kota_pengirim']['value'] ?? null;
            $namaPenerima = $extraction['nama_penerima']['value'] ?? null;
            $kotaPenerima = $extraction['kota_penerima']['value'] ?? null;

            // Resolve enum IDs from extracted values
            $jenisShippingId = $this->resolveJenisShipping($extraction['jenis_shipping']['value'] ?? null);
            $brandResolution = $this->resolveBrand($extraction['brand']['value'] ?? null);
            $brandId = $brandResolution !== null ? $brandResolution['brand_id'] : null;
            $brandConfidence = $brandResolution !== null ? $brandResolution['confidence'] : 0;
            $platformId = $this->resolvePlatform($extraction['platform']['value'] ?? null);
            $ekspedisiId = $this->resolveEkspedisi($extraction['ekspedisi']['value'] ?? null);

            // Auto-lookup tabel_kode using the brand from OCR extraction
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

            // Resolve which side (sender/recipient) holds the customer city and name
            // by matching sender/recipient names against enum_brand.
            // This uses the enum-based brand match even if the OCR brand field
            // failed — the enum_brand list is the source of truth for store names.
            $kotaPelangganResult = $this->resolveKotaPelanggan(
                $namaPengirim,
                $kotaPengirim,
                $namaPenerima,
                $kotaPenerima
            );
            $kotaPelanggan = $kotaPelangganResult['kota_pelanggan'];
            $namaPelangganResolved = $kotaPelangganResult['nama_pelanggan_resolved'];
            $matchedBrandId = $kotaPelangganResult['matched_brand_id'];

            // Resolve ongkir from kota_pelanggan and store on the paket.
            // If kota_pelanggan is null (unresolved), ongkir_kerugian stays null.
            $ongkirResult = $this->resolveOngkir($kotaPelanggan);
            $ongkirkerugian = $ongkirResult !== null ? $ongkirResult['harga_ongkir'] : null;
            // Flag: set only when kota_pelanggan is known but no match was found.
            $paket->ongkir_unresolved = ($ongkirResult === null && $kotaPelanggan !== null);
            $paket->ongkir_kerugian = $ongkirkerugian;
            $paket->recomputeTotals(); // total_kerugian = total_kerugian_produk + ongkir_kerugian

            // Determine the winning brand_id from two scoring processes:
            //   Process 1 (resolveBrand):   brand from OCR's dedicated brand field
            //   Process 2 (resolveKotaPelanggan): brand from sender/recipient name match
            //
            // Priority rule:
            //   - Process 2 wins if its score is STRICTLY HIGHER than process 1's score
            //   - On a TIE (both score 100): prefer the brand with the LONGER slug — longer
            //     slug = more specific sub-brand (e.g. "yummys-mom-n-babe" beats "yummys").
            //     This is a heuristic specific to this dataset's brand seeding pattern.
            //   - Otherwise: process 1 wins (or is already null, handled by the > check)
            if ($matchedBrandId !== null && ($brandId === null || $kotaPelangganResult['match_confidence'] > $brandConfidence)) {
                $brandId = $matchedBrandId;
            } elseif ($matchedBrandId !== null && $brandId !== null
                && $kotaPelangganResult['match_confidence'] === $brandConfidence) {
                // Tie-break: prefer the brand with the longer slug (more specific).
                $brandRecordP1 = EnumBrand::find($brandId);
                $brandRecordP2 = EnumBrand::find($matchedBrandId);
                if ($brandRecordP1 !== null
                    && $brandRecordP2 !== null
                    && strlen($brandRecordP2->slug) > strlen($brandRecordP1->slug)) {
                    $brandId = $matchedBrandId;
                }
            }

            // Apply winning brand_id to kode_toko and log — only when an override happened
            // (process 2 won, or tie-break switched brand). The initial kode_toko lookup
            // at lines 533-541 already handles the "process 1 only" path; this block
            // only runs when that result needs updating.
            if ($matchedBrandId !== null && $brandId !== null) {
                $brandRecord = EnumBrand::find($brandId);
                $isOverride = $brandId === $matchedBrandId;
                Log::info('ResiScanService: Brand assigned', [
                    'paket_id' => $paket->id,
                    'brand_id' => $brandId,
                    'brand' => $brandRecord?->nama,
                    'matched_side' => $kotaPelangganResult['matched_side'],
                    'match_confidence' => $kotaPelangganResult['match_confidence'],
                    'override' => $isOverride,
                ]);
                if ($brandId && $platformId && $ekspedisiId) {
                    $kode = TabelKode::lookup($brandId, $platformId, $ekspedisiId);
                    if ($kode) {
                        $paket->tabel_kode_id = $kode->id;
                        $kodeTokoId = $kode->id;
                        $kodeToko = $kode->kode_toko;
                        $paket->save();
                    }
                }
            }

            // If kota_pelanggan resolved as null (ambiguous/neither side matched
            // known brand), mark the confidence score as low so it gets flagged for
            // worker review. Override the stored score: 0 means worker must fill it.
            if ($kotaPelanggan === null) {
                $confidenceScores['kota_pelanggan'] = 0.0;
            } else {
                $confidenceScores['kota_pelanggan'] = 1.0;
            }

            // Defensive: ocr_text_raw must be a string (or null).
            // Guard against Gemini returning an array for raw_text or notes
            // (which normalizes to raw_text), causing "Array to string conversion".
            $rawText = $extraction['raw_text'] ?? null;
            if (is_array($rawText)) {
                Log::warning('ResiScanService: raw_text is array — converting to JSON string', [
                    'raw_text_type' => gettype($rawText),
                    'raw_text_value' => $rawText,
                ]);
                $rawText = json_encode($rawText);
            }

            // Create data_resi
            $dataResi = DataResi::create([
                'paket_retur_id' => $paket->id,
                'jenis_shipping_id' => $jenisShippingId,
                'kode_transit' => $extraction['kode_transit']['value'] ?? null,
                'nomor_resi' => $extraction['nomor_resi']['value'] ?? null,
                // DEPRECATED legacy fields — kept for backward compat with existing records
                'nama_pelanggan' => $namaPengirim,
                'alamat_kota' => $kotaPengirim,
                // New split fields
                'nama_pengirim' => $namaPengirim,
                'kota_pengirim' => $kotaPengirim,
                'nama_penerima' => $namaPenerima,
                'kota_penerima' => $kotaPenerima,
                // Resolved customer city and name
                'kota_pelanggan' => $kotaPelanggan,
                'nama_pelanggan_resolved' => $namaPelangganResolved,
                // OCR raw text + photo
                'ocr_text_raw' => $rawText,
                'foto_isi_paket_path' => null, // Will be set in completeTahap1
                // Enums
                'confidence_scores' => $confidenceScores,
                'brand_id' => $brandId,
                'platform_id' => $platformId,
                'ekspedisi_id' => $ekspedisiId,
                // Flag
                'has_low_confidence' => $this->hasLowConfidence($confidenceScores),
            ]);

            Log::info('ResiScanService: Persisted scan result', [
                'paket_id' => $paket->id,
                'data_resi_id' => $dataResi->id,
                'kode_toko' => $kodeToko,
                'kota_pelanggan' => $kotaPelanggan,
                'nama_pelanggan_resolved' => $namaPelangganResolved,
                'matched_side' => $kotaPelangganResult['matched_side'],
                'match_confidence' => $kotaPelangganResult['match_confidence'],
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
            'nama_pengirim' => $extraction['nama_pengirim']['confidence'] ?? 0.0,
            'kota_pengirim' => $extraction['kota_pengirim']['confidence'] ?? 0.0,
            'nama_penerima' => $extraction['nama_penerima']['confidence'] ?? 0.0,
            'kota_penerima' => $extraction['kota_penerima']['confidence'] ?? 0.0,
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
     * Resolve which city is the customer's city and name by scoring sender/recipient
     * names against the enum_brand list and picking the highest-confidence match.
     *
     * Logic:
     *   1. Score nama_pengirim against ALL brands, find best match with confidence
     *   2. Score nama_penerima against ALL brands, find best match with confidence
     *   3. Compare the two best matches; pick whichever has the higher score
     *      → If sender matches higher: sender is our brand/store → customer = recipient
     *      → If recipient matches higher: recipient is our brand/store → customer = sender
     *   4. If neither match meets BRAND_SIMILARITY_THRESHOLD: kota_pelanggan = null, nama_pelanggan_resolved = null
     *   5. If caller provides explicit kota_pelanggan override, use it (but still resolve customer name)
     *
     * NOTE: Do NOT attempt to clean/merge enum_brand data here — that is a
     * separate future task. Fuzzy matching tolerates the known messiness.
     *
     * @param string|null $namaPengirim   Sender name from OCR
     * @param string|null $kotaPengirim  Sender city from OCR
     * @param string|null $namaPenerima  Recipient name from OCR
     * @param string|null $kotaPenerima  Recipient city from OCR
     * @param string|null $workerOverrideKota Direct kota_pelanggan override from worker
     * @param string|null $workerOverrideNamaPelanggan Direct nama_pelanggan override from worker
     * @return array{
     *     kota_pelanggan: string|null,
     *     nama_pelanggan_resolved: string|null,
     *     matched_side: string|null,
     *     matched_brand_id: int|null,
     *     match_confidence: float|null
     * }
     */
    private function resolveKotaPelanggan(
        ?string $namaPengirim,
        ?string $kotaPengirim,
        ?string $namaPenerima,
        ?string $kotaPenerima,
        ?string $workerOverrideKota = null,
        ?string $workerOverrideNamaPelanggan = null
    ): array {
        // Worker explicitly overrode both kota_pelanggan and nama_pelanggan
        if ($workerOverrideNamaPelanggan !== null && trim($workerOverrideNamaPelanggan) !== '') {
            return [
                'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                    ? trim($workerOverrideKota)
                    : null,
                'nama_pelanggan_resolved' => trim($workerOverrideNamaPelanggan),
                'matched_side' => 'worker_override',
                'matched_brand_id' => null,
                'match_confidence' => null,
            ];
        }

        // Score both sender and recipient names against all brands
        $senderMatch = $this->scoreBrandMatch($namaPengirim);
        $recipientMatch = $this->scoreBrandMatch($namaPenerima);

        // Pick the side with the higher confidence score
        if ($senderMatch !== null && $recipientMatch !== null) {
            if ($senderMatch['confidence'] >= $recipientMatch['confidence']) {
                // Sender is the store → customer is the recipient
                return [
                    'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                        ? trim($workerOverrideKota)
                        : $kotaPenerima,
                    'nama_pelanggan_resolved' => $namaPenerima,
                    'matched_side' => 'sender_is_store',
                    'matched_brand_id' => $senderMatch['brand']->id,
                    'match_confidence' => $senderMatch['confidence'],
                ];
            } else {
                // Recipient is the store → customer is the sender
                return [
                    'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                        ? trim($workerOverrideKota)
                        : $kotaPengirim,
                    'nama_pelanggan_resolved' => $namaPengirim,
                    'matched_side' => 'recipient_is_store',
                    'matched_brand_id' => $recipientMatch['brand']->id,
                    'match_confidence' => $recipientMatch['confidence'],
                ];
            }
        }

        if ($senderMatch !== null) {
            // Sender is the store → customer is the recipient
            return [
                'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                    ? trim($workerOverrideKota)
                    : $kotaPenerima,
                'nama_pelanggan_resolved' => $namaPenerima,
                'matched_side' => 'sender_is_store',
                'matched_brand_id' => $senderMatch['brand']->id,
                'match_confidence' => $senderMatch['confidence'],
            ];
        }

        if ($recipientMatch !== null) {
            // Recipient is the store → customer is the sender
            return [
                'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                    ? trim($workerOverrideKota)
                    : $kotaPengirim,
                'nama_pelanggan_resolved' => $namaPengirim,
                'matched_side' => 'recipient_is_store',
                'matched_brand_id' => $recipientMatch['brand']->id,
                'match_confidence' => $recipientMatch['confidence'],
            ];
        }

        // Neither side matched a known brand — ambiguous, return null
        // But still respect worker override for kota if provided
        return [
            'kota_pelanggan' => $workerOverrideKota !== null && trim($workerOverrideKota) !== ''
                ? trim($workerOverrideKota)
                : null,
            'nama_pelanggan_resolved' => null,
            'matched_side' => null,
            'matched_brand_id' => null,
            'match_confidence' => null,
        ];
    }

    /**
     * Resolve the customer name for a given sender/recipient pair.
     *
     * This is a public version of the core logic extracted from resolveKotaPelanggan()
     * for use in backfill commands and other contexts where only the customer name
     * (not kota_pelanggan) is needed.
     *
     * Logic:
     *   1. Score nama_pengirim against all brands, find best match with confidence
     *   2. Score nama_penerima against all brands, find best match with confidence
     *   3. Compare the two best matches; pick whichever has the higher score
     *      → If sender matches higher: sender is our brand → customer = recipient
     *      → If recipient matches higher: recipient is our brand → customer = sender
     *   4. If neither match meets BRAND_SIMILARITY_THRESHOLD: returns null
     *
     * @param string|null $namaPengirim  Sender name from OCR
     * @param string|null $namaPenerima  Recipient name from OCR
     * @return array{
     *     customer_name: string|null,
     *     matched_side: string|null,
     *     matched_brand_id: int|null,
     *     match_confidence: float|null
     * }
     */
    public function resolveCustomerName(
        ?string $namaPengirim,
        ?string $namaPenerima
    ): array {
        // Score both sender and recipient names against all brands
        $senderMatch = $this->scoreBrandMatch($namaPengirim);
        $recipientMatch = $this->scoreBrandMatch($namaPenerima);

        // Pick the side with the higher confidence score
        if ($senderMatch !== null && $recipientMatch !== null) {
            if ($senderMatch['confidence'] >= $recipientMatch['confidence']) {
                // Sender is the store → customer is the recipient
                return [
                    'customer_name' => $namaPenerima,
                    'matched_side' => 'sender_is_store',
                    'matched_brand_id' => $senderMatch['brand']->id,
                    'match_confidence' => $senderMatch['confidence'],
                ];
            } else {
                // Recipient is the store → customer is the sender
                return [
                    'customer_name' => $namaPengirim,
                    'matched_side' => 'recipient_is_store',
                    'matched_brand_id' => $recipientMatch['brand']->id,
                    'match_confidence' => $recipientMatch['confidence'],
                ];
            }
        }

        if ($senderMatch !== null) {
            // Sender is the store → customer is the recipient
            return [
                'customer_name' => $namaPenerima,
                'matched_side' => 'sender_is_store',
                'matched_brand_id' => $senderMatch['brand']->id,
                'match_confidence' => $senderMatch['confidence'],
            ];
        }

        if ($recipientMatch !== null) {
            // Recipient is the store → customer is the sender
            return [
                'customer_name' => $namaPengirim,
                'matched_side' => 'recipient_is_store',
                'matched_brand_id' => $recipientMatch['brand']->id,
                'match_confidence' => $recipientMatch['confidence'],
            ];
        }

        // Neither side matched a known brand
        return [
            'customer_name' => null,
            'matched_side' => null,
            'matched_brand_id' => null,
            'match_confidence' => null,
        ];
    }

    /**
     * Score a name string against all brands in enum_brand using similarity analysis.
     * Returns the best matching brand and its confidence score, or null if below threshold.
     *
     * Uses similar_text() to compute a similarity percentage between the input
     * and each brand's nama field (normalized). The brand with the highest
     * similarity score wins — not first-found, not longest name.
     *
     * For slug substring matches, longer/more-specific matches are preferred
     * to avoid issues like "Yummys Baby" incorrectly matching plain "yummys"
     * when "yummys-baby-natural-skincare" is a more accurate match.
     *
     * @param string|null $name The OCR'd name to match
     * @return array{brand: EnumBrand, confidence: float}|null Best match above threshold, or null
     */
    private function scoreBrandMatch(?string $name): ?array
    {
        if (!$name || trim($name) === '') {
            return null;
        }

        $normalized = trim($name);
        $inputSlug = \Illuminate\Support\Str::slug($normalized);
        $inputLower = mb_strtolower($normalized);

        $allBrands = EnumBrand::all();

        $bestMatch = null;
        $bestScore = 0;

        foreach ($allBrands as $brand) {
            $brandName = trim($brand->nama);
            $brandLower = mb_strtolower($brandName);
            $brandSlug = $brand->slug;

            // Compute similar_text ratio (0-100)
            $similarity = 0;
            similar_text($inputLower, $brandLower, $similarity);

            // Boost for exact slug match (very strong signal)
            if ($inputSlug === $brandSlug) {
                $similarity = 100;
            }
            // Boost for exact case-insensitive nama match
            elseif ($inputLower === $brandLower) {
                $similarity = max($similarity, 95);
            }
            // Handle slug substring matches
            elseif (!empty($inputSlug) && !empty($brandSlug)) {
                // Calculate how much of the brand slug is matched by the input
                // Longer matched portions indicate more specific matches
                $slugBoost = $this->calculateSlugMatchBoost($inputSlug, $brandSlug, $similarity);
                $similarity = max($similarity, $slugBoost);
            }

            if ($similarity > $bestScore) {
                $bestScore = $similarity;
                $bestMatch = $brand;
            }
        }

        // Only return match if above threshold
        if ($bestMatch !== null && $bestScore >= self::BRAND_SIMILARITY_THRESHOLD) {
            return [
                'brand' => $bestMatch,
                'confidence' => round($bestScore, 1),
            ];
        }

        return null;
    }

    /**
     * Calculate a slug match boost score based on substring overlap.
     *
     * The key insight: when comparing "yummys-baby" against both "yummys" and
     * "yummys-baby-natural-skincare", the longer/more-specific match should win.
     *
     * Logic:
     * - If input slug equals brand slug: 100% (exact match, handled before)
     * - If brand slug starts with input slug (input is prefix of brand): favor longer brands
     * - If input slug starts with brand slug (brand is prefix of input): moderate boost
     * - If brand slug contains input slug as a separate word (not just substring): strong boost
     * - Otherwise: fall back to base similarity
     *
     * @param string $inputSlug Slugified input
     * @param string $brandSlug Brand's slug
     * @param float $baseSimilarity Base similar_text() score
     * @return float Boosted similarity score
     */
    private function calculateSlugMatchBoost(string $inputSlug, string $brandSlug, float $baseSimilarity): float
    {
        // Check if brand slug starts with input (input is a prefix of a more specific brand)
        // e.g., input="yummys-baby" matches brand="yummys-baby-natural-skincare"
        if (str_starts_with($brandSlug, $inputSlug)) {
            // Longer brands get higher boost (they're more specific matches)
            // Base boost 70%, plus bonus for extra specificity
            $extraChars = strlen($brandSlug) - strlen($inputSlug);
            $bonus = min($extraChars / strlen($inputSlug) * 20, 20); // Up to +20% for being more specific
            return 70 + $bonus;
        }

        // Check if input slug starts with brand slug (brand is a prefix of input)
        // e.g., input="tokoonline" matches brand="tokoonline"
        if (str_starts_with($inputSlug, $brandSlug)) {
            return 80;
        }

        // Check if brand slug contains input slug as a distinct word (with word boundaries)
        // e.g., input="yummys" contained in "yummys-baby-natural-skincare"
        // Split by hyphen and check if input matches any complete word
        $brandWords = explode('-', $brandSlug);
        foreach ($brandWords as $word) {
            if ($word === $inputSlug) {
                // Input matches a complete word in the brand slug - strong signal
                return 75;
            }
        }

        // Simple substring containment check
        if (str_contains($brandSlug, $inputSlug) || str_contains($inputSlug, $brandSlug)) {
            return $baseSimilarity;
        }

        // Fall back to base similarity
        return $baseSimilarity;
    }

    /**
     * Resolve the shipping cost (ongkir) for a customer city.
     *
     * Matches kota_pelanggan against master_harga_ongkir_kota.kota using the same
     * fuzzy strategy as resolveBrand(): exact → case-insensitive → contains.
     * Prefixes "Kota ", "Kab. ", "Kabupaten " are stripped before matching since
     * the master table stores bare city names (e.g. "Surabaya" not "Kota Surabaya").
     *
     * Only matches rows where is_active = true.
     *
     * Gracefully degrades — returns null if kota_pelanggan is null or no match found.
     * Does NOT throw or crash, matching the TabelKode::lookup() null-on-no-match pattern.
     *
     * @param string|null $kotaPelanggan The resolved customer city (may contain prefix)
     * @return array{harga_ongkir: float, matched_kota_id: int}|null
     */
    public function resolveOngkir(?string $kotaPelanggan): ?array
    {
        if ($kotaPelanggan === null || trim($kotaPelanggan) === '') {
            return null;
        }

        $input = trim($kotaPelanggan);

        // Strip common Indonesian admin prefixes that OCR/senders may add.
        // The master table stores bare names like "Surabaya", not "Kota Surabaya".
        $normalizedInput = preg_replace('/^(kota\s+|kab\.\s*|kabupaten\s+)/i', '', $input);

        // Step 1: Exact match on kota (already stored bare in master table)
        $record = MasterHargaOngkirKota::where('kota', $normalizedInput)
            ->where('is_active', true)
            ->first();
        if ($record) {
            return [
                'harga_ongkir' => (float) $record->harga_ongkir,
                'matched_kota_id' => $record->id,
            ];
        }

        // Step 2: Case-insensitive match
        $record = MasterHargaOngkirKota::whereRaw('UPPER(kota) = ?', [strtoupper($normalizedInput)])
            ->where('is_active', true)
            ->first();
        if ($record) {
            return [
                'harga_ongkir' => (float) $record->harga_ongkir,
                'matched_kota_id' => $record->id,
            ];
        }

        // Step 3: Partial/contains match — input contains the master kota, or vice versa.
        // Useful for "Jakarta Selatan" matching "jakarta selatan" in the table.
        // Also handle the reverse: input "jakarta selatan" matching table "Jakarta".
        $record = MasterHargaOngkirKota::where('is_active', true)
            ->get()
            ->first(function ($row) use ($normalizedInput, $input) {
                $masterKota = trim($row->kota);
                $lowerInput = mb_strtolower($normalizedInput);
                $lowerMaster = mb_strtolower($masterKota);
                $lowerRaw = mb_strtolower(trim($input));

                return str_contains($lowerRaw, $lowerMaster)
                    || str_contains($lowerMaster, $lowerInput);
            });

        if ($record) {
            return [
                'harga_ongkir' => (float) $record->harga_ongkir,
                'matched_kota_id' => $record->id,
            ];
        }

        return null;
    }

    /**
     * Resolve Brand to enum ID.
     * Uses the same similarity-scoring approach as scoreBrandMatch() for consistency.
     *
     * @param string|null $value The OCR'd brand value
     * @return array{brand_id: int, confidence: float}|null The matched brand with its confidence score, or null if below threshold
     */
    private function resolveBrand(?string $value): ?array
    {
        if (!$value) return null;

        $match = $this->scoreBrandMatch($value);
        return $match !== null ? [
            'brand_id' => $match['brand']->id,
            'confidence' => $match['confidence'],
        ] : null;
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
            'brand_id' => $this->resolveBrand($value)['brand_id'] ?? null,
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