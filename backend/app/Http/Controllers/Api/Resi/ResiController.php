<?php

namespace App\Http\Controllers\Api\Resi;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CompleteTahap1Request;
use App\Http\Requests\Api\CorrectResiRequest;
use App\Http\Requests\Api\ManualEntryRequest;
use App\Http\Requests\Api\ScanResiRequest;
use App\Models\PaketRetur;
use App\Services\IdempotencyService;
use App\Services\ResiScanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * ResiController - Tahap 1: Scan Resi
 *
 * Handles resi photo upload, OCR via Gemini Vision, field extraction,
 * confidence scoring, tabel_kode auto-lookup, and worker correction.
 *
 * Endpoints:
 *   POST   /api/resi/scan           - Upload resi image and process OCR
 *   GET    /api/resi/{paketId}       - Get extracted data for a package
 *   PATCH  /api/resi/{paketId}     - Worker corrects extracted fields
 *   POST   /api/resi/{paketId}/complete - Mark Tahap 1 complete, attach photo
 *
 * Note: ResiScanService is lazy-resolved to avoid instantiating the
 * Gemini API client on read-only endpoints (GET show).
 *
 * @see context.md Section 3 - Tahap 1 steps 1-9
 * @see context.md Section 5 - Karakteristik Format Resi
 */
class ResiController extends Controller
{
    /**
     * Lazy-resolve ResiScanService only when needed (write operations).
     * This avoids instantiating Gemini client on read-only GET/show requests.
     */
    private function scanService(): ResiScanService
    {
        return app(ResiScanService::class);
    }

    /**
     * POST /api/resi/scan
     *
     * Upload a resi photo and process it through Gemini Vision OCR.
     * Returns extracted fields with confidence scores and auto-matched kode toko.
     *
     * Per context.md Tahap 1 steps 1-8:
     * - Image is received (client-side already resized to 1600px JPEG)
     * - Gemini Vision extracts fields
     * - Confidence scores returned per field
     * - tabel_kode auto-lookup
     * - Data persisted to data_resi + paket_retur
     *
     * Supports idempotency key for safe retries (STEP 2).
     * If idempotency_key is provided and already processed, returns the original response.
     *
     * @param ScanResiRequest $request Validated request with 'image' file
     * @return JsonResponse
     */
    public function scan(ScanResiRequest $request): JsonResponse
    {
        $idempotencyKey = $request->input('idempotency_key');

        // Check idempotency: if key already processed, return original response
        if ($idempotencyKey) {
            $idempotency = app(IdempotencyService::class)->check($idempotencyKey, 'resi.scan');
            if ($idempotency['already_processed']) {
                return app(IdempotencyService::class)->buildResponse(
                    $idempotency['response_body'],
                    $idempotency['response_status']
                );
            }
        }

        $image = $request->file('image');

        // Get worker ID if authenticated (auth added in later prompt)
        $workerId = $request->user()?->id;

        $result = $this->scanService()->scan($image, $workerId);

        if (!$result['success']) {
            $response = [
                'success' => false,
                'errors' => $result['errors'],
            ];
            $status = 422;
        } else {
            // Build response with extraction results and field statuses
            $response = [
                'success' => true,
                'paket_retur_id' => $result['paket_retur_id'],
                'data_resi_id' => $result['data_resi_id'],
                'detected_ekspedisi' => $result['detected_ekspedisi'],
                'kode_toko' => $result['kode_toko'],
                'has_low_confidence' => $result['has_low_confidence'],
                'confidence_scores' => $result['confidence_scores'],
                'extraction' => $this->formatExtractionResponse($result),
                'needs_review' => $result['has_low_confidence'],
                'fields_needing_review' => $this->getFieldsNeedingReview($result['confidence_scores']),
            ];
            $status = 201;
        }

        // Store idempotency response if key provided
        if ($idempotencyKey) {
            app(IdempotencyService::class)->store(
                $idempotencyKey,
                'resi.scan',
                $response,
                $status,
                $result['paket_retur_id'] ?? null,
                $workerId
            );
        }

        return response()->json($response, $status);
    }

    /**
     * GET /api/resi/{paketId}
     *
     * Get extracted data for a package. Used by worker to review and correct.
     *
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function show(string $paketId): JsonResponse
    {
        $paket = PaketRetur::with([
            'dataResi.jenisShipping',
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'tabelKode',
            'workerTahap1',
        ])->find($paketId);

        if (!$paket) {
            return response()->json([
                'success' => false,
                'message' => 'Package not found.',
            ], 404);
        }

        $dataResi = $paket->dataResi;

        $response = [
            'success' => true,
            'paket_retur_id' => $paket->id,
            'status' => $paket->status,
            'tanggal' => $paket->tanggal->toIso8601String(),
            'worker_tahap1' => $paket->workerTahap1?->name,
            'kode_toko' => $paket->tabelKode?->kode_toko,
            'has_low_confidence' => $dataResi?->has_low_confidence ?? false,
            'confidence_scores' => $dataResi?->confidence_scores ?? [],
            'fields_needing_review' => $dataResi
                ? $this->getFieldsNeedingReview($dataResi->confidence_scores ?? [])
                : [],
            'data' => $dataResi ? [
                'jenis_shipping' => [
                    'value' => $dataResi->jenisShipping?->nama,
                    'raw_value' => $dataResi->jenis_shipping_id,
                ],
                'kode_transit' => $this->parseKodeTransitValue($dataResi->kode_transit),
                'nomor_resi' => $dataResi->nomor_resi,
                // Sender side (raw OCR — audit/reference fields)
                'nama_pengirim' => $dataResi->nama_pengirim,
                'kota_pengirim' => $dataResi->kota_pengirim,
                // Recipient side (raw OCR — audit/reference fields)
                'nama_penerima' => $dataResi->nama_penerima,
                'kota_penerima' => $dataResi->kota_penerima,
                // Resolved customer city and name (the city to use for ongkir lookup)
                'kota_pelanggan' => $dataResi->kota_pelanggan,
                'nama_pelanggan_resolved' => $dataResi->nama_pelanggan_resolved,
                // Deprecated legacy fields (kept for backward compat with older client versions)
                'nama_pelanggan' => $dataResi->nama_pelanggan,
                'alamat_kota' => $dataResi->alamat_kota,
                'brand' => [
                    'value' => $dataResi->brand?->nama,
                    'raw_value' => $dataResi->brand_id,
                ],
                'platform' => [
                    'value' => $dataResi->platform?->nama,
                    'raw_value' => $dataResi->platform_id,
                ],
                'ekspedisi' => [
                    'value' => $dataResi->ekspedisi?->nama,
                    'raw_value' => $dataResi->ekspedisi_id,
                ],
                'ocr_text_raw' => $dataResi->ocr_text_raw,
                'foto_isi_paket_path' => $dataResi->foto_isi_paket_path,
            ] : null,
        ];

        return response()->json($response);
    }

    /**
     * PATCH /api/resi/{paketId}
     *
     * Worker corrects extracted fields before final save.
     * Per context.md Tahap 1 step 8.
     *
     * @param CorrectResiRequest $request Validated corrections
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function correct(CorrectResiRequest $request, string $paketId): JsonResponse
    {
        $result = $this->scanService()->correct($paketId, $request->validated());

        if (!$result['success']) {
            return response()->json([
                'success' => false,
                'errors' => $result['errors'],
            ], 422);
        }

        // Return updated data
        $paket = PaketRetur::with([
            'dataResi.jenisShipping',
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'tabelKode',
        ])->find($paketId);

        return response()->json([
            'success' => true,
            'message' => 'Koreksi berhasil disimpan.',
            'paket_retur_id' => $paketId,
            'kode_toko' => $paket->tabelKode?->kode_toko,
            'has_low_confidence' => $paket->dataResi?->has_low_confidence ?? false,
            'confidence_scores' => $paket->dataResi?->confidence_scores ?? [],
            'fields_needing_review' => $paket->dataResi
                ? $this->getFieldsNeedingReview($paket->dataResi->confidence_scores ?? [])
                : [],
        ]);
    }

    /**
     * POST /api/resi/{paketId}/complete
     *
     * Mark Tahap 1 as complete and attach package contents photo.
     * Per context.md Tahap 1 step 9.
     *
     * @param CompleteTahap1Request $request Optional foto_isi_paket
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function complete(CompleteTahap1Request $request, string $paketId): JsonResponse
    {
        $fotoIsiPaket = $request->file('foto_isi_paket');

        $result = $this->scanService()->completeTahap1($paketId, $fotoIsiPaket);

        if (!$result['success']) {
            return response()->json([
                'success' => false,
                'errors' => $result['errors'],
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Tahap 1 berhasil diselesaikan.',
            'paket_retur_id' => $paketId,
            'status' => PaketRetur::STATUS_TAHAP1_COMPLETED,
            'ready_for_tahap2' => true,
        ]);
    }

    /**
     * GET /api/resi/recent
     *
     * Returns all paket entries from the last 24 hours, newest first.
     * Used by the Recent Data tab in the worker PWA.
     *
     * Non-functional: reads from app DB only — does NOT touch or wait on Sheets sync.
     *
     * @return JsonResponse
     */
    public function recent(): JsonResponse
    {
        $cutoff = now()->subHours(24);

        $pakets = PaketRetur::with([
            'dataResi.jenisShipping',
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'tabelKode',
            'workerTahap1',
        ])
            ->where('tanggal', '>', $cutoff) // strict > : entry at exactly 24h boundary is excluded
            ->orderBy('tanggal', 'desc')
            ->get();

        $entries = $pakets->map(fn ($p) => $this->formatRecentEntry($p));

        return response()->json([
            'success' => true,
            'entries' => $entries,
            'total' => $entries->count(),
        ]);
    }

    /**
     * GET /api/resi/daily-stats?date=YYYY-MM-DD
     *
     * Returns hourly breakdown of paket entries for a given date.
     * Used by the Date tab timeline in the worker PWA.
     *
     * All 24 hours (0–23) are included in the response, even if empty —
     * this keeps the response shape stable for the frontend.
     *
     * Non-functional: reads from app DB only — does NOT touch or wait on Sheets sync.
     *
     * @param string $date  YYYY-MM-DD query param
     * @return JsonResponse
     */
    public function dailyStats(Request $request): JsonResponse
    {
        $dateParam = $request->query('date');

        if (!$dateParam || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateParam)) {
            return response()->json([
                'success' => true,
                'date' => $dateParam ?? '',
                'total' => 0,
                'buckets' => $this->emptyHourlyBuckets(),
            ]);
        }

        $cutoffStart = \Carbon\Carbon::parse($dateParam)->startOfDay();
        $cutoffEnd = \Carbon\Carbon::parse($dateParam)->endOfDay();

        $pakets = PaketRetur::with([
            'dataResi.jenisShipping',
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'tabelKode',
            'workerTahap1',
        ])
            ->whereBetween('tanggal', [$cutoffStart, $cutoffEnd])
            ->orderBy('tanggal', 'asc')
            ->get();

        // Group by hour in Asia/Jakarta (WIB / UTC+7) timezone to match displayed time
        // Previously used format('G') which returns UTC hour, causing a 7-hour offset
        // between the displayed time (converted to local by browser) and the slot header.
        $grouped = $pakets->groupBy(fn ($p) => (int) $p->tanggal->setTimezone('Asia/Jakarta')->format('G')); // G = 0-23 without leading zero

        $buckets = [];
        for ($hour = 0; $hour <= 23; $hour++) {
            $entries = $grouped->has($hour)
                ? $grouped->get($hour)->map(fn ($p) => $this->formatRecentEntry($p))
                : collect();

            $buckets[] = [
                'hour' => $hour,
                'count' => $entries->count(),
                'entries' => $entries->values()->all(),
            ];
        }

        return response()->json([
            'success' => true,
            'date' => $dateParam,
            'total' => $pakets->count(),
            'buckets' => $buckets,
        ]);
    }

    /**
     * DELETE /api/resi/{paketId}
     *
     * Hard-deletes a paket entry.
     * Returns { success: false } for non-existent IDs — NOT a 404 crash.
     *
     * Non-functional: hard delete from app DB only — does NOT touch Sheets.
     * If a row already synced to Sheets gets hard-deleted here, the Sheets
     * row will remain orphaned. That is a reconciliation concern for the
     * sync layer (future prompt), not this endpoint.
     *
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function destroy(string $paketId): JsonResponse
    {
        $paket = PaketRetur::find($paketId);

        if (!$paket) {
            return response()->json([
                'success' => false,
                'message' => 'Paket tidak ditemukan.',
            ]);
        }

        // Cascade delete via model relationships (data_resi + data_produk cascade on DB)
        $paket->delete();

        return response()->json([
            'success' => true,
            'message' => 'Paket berhasil dihapus.',
        ]);
    }

    /**
     * Format a PaketRetur model into a RecentEntry array for the frontend.
     */
    private function formatRecentEntry(PaketRetur $paket): array
    {
        $dataResi = $paket->dataResi;

        return [
            'paket_retur_id' => $paket->id,
            'tanggal' => $paket->tanggal->toIso8601String(),
            'jenis_shipping' => [
                'value' => $dataResi?->jenisShipping?->nama,
            ],
            'nomor_resi' => $dataResi?->nomor_resi,
            'kode_toko' => $paket->tabelKode?->kode_toko,
            'ekspedisi' => [
                'value' => $dataResi?->ekspedisi?->nama,
            ],
            'platform' => [
                'value' => $dataResi?->platform?->nama,
            ],
            'brand' => [
                'value' => $dataResi?->brand?->nama,
            ],
            'status' => $paket->status,
            'tahap1_selesai' => in_array($paket->status, [
                PaketRetur::STATUS_TAHAP1_COMPLETED,
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ]),
            'tahap2_selesai' => in_array($paket->status, [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ]),
            'worker_tahap1' => $paket->workerTahap1?->name,
        ];
    }

    /**
     * Return 24 empty hourly buckets (used when date param is invalid or no data).
     */
    private function emptyHourlyBuckets(): array
    {
        $buckets = [];
        for ($hour = 0; $hour <= 23; $hour++) {
            $buckets[] = ['hour' => $hour, 'count' => 0, 'entries' => []];
        }
        return $buckets;
    }

    /**
     * POST /api/resi/manual
     *
     * Create a paket manually when Gemini extraction is unavailable/not configured.
     * This is the fallback path so workers are not blocked waiting on setup.
     *
     * Supports idempotency key for safe retries (STEP 2).
     * If idempotency_key is provided and already processed, returns the original response.
     *
     * @param ManualEntryRequest $request Validated manual entry fields
     * @return JsonResponse
     */
    public function manual(ManualEntryRequest $request): JsonResponse
    {
        $idempotencyKey = $request->input('idempotency_key');

        // Check idempotency: if key already processed, return original response
        if ($idempotencyKey) {
            $idempotency = app(IdempotencyService::class)->check($idempotencyKey, 'resi.manual');
            if ($idempotency['already_processed']) {
                return app(IdempotencyService::class)->buildResponse(
                    $idempotency['response_body'],
                    $idempotency['response_status']
                );
            }
        }

        $workerId = $request->user()?->id;

        $result = $this->scanService()->manualEntry($request->validated(), $workerId);

        if (!$result['success']) {
            $response = [
                'success' => false,
                'errors' => $result['errors'],
            ];
            $status = 422;
        } else {
            $response = [
                'success' => true,
                'paket_retur_id' => $result['paket_retur_id'],
                'message' => 'Data resi berhasil dibuat secara manual.',
            ];
            $status = 201;
        }

        // Store idempotency response if key provided
        if ($idempotencyKey) {
            app(IdempotencyService::class)->store(
                $idempotencyKey,
                'resi.manual',
                $response,
                $status,
                $result['paket_retur_id'] ?? null,
                $workerId
            );
        }

        return response()->json($response, $status);
    }

    /**
     * Format extraction results for API response.
     * Includes the new split sender/recipient fields.
     * NOTE: kota_pelanggan is NOT part of extraction — it is resolved server-side
     * from nama_pengirim/nama_penerima by resolveKotaPelanggan().
     * It appears only in confidence_scores, not in the extraction object.
     */
    private function formatExtractionResponse(array $result): array
    {
        $extraction = $result['extraction'] ?? [];
        $scores = $result['confidence_scores'] ?? [];

        return [
            'jenis_shipping' => $this->fieldResult($extraction['jenis_shipping'] ?? null, $scores['jenis_shipping'] ?? 0),
            'kode_transit' => $this->fieldResult($extraction['kode_transit'] ?? null, $scores['kode_transit'] ?? 0),
            'nomor_resi' => $this->fieldResult($extraction['nomor_resi'] ?? null, $scores['nomor_resi'] ?? 0),
            'nama_pengirim' => $this->fieldResult($extraction['nama_pengirim'] ?? null, $scores['nama_pengirim'] ?? 0),
            'kota_pengirim' => $this->fieldResult($extraction['kota_pengirim'] ?? null, $scores['kota_pengirim'] ?? 0),
            'nama_penerima' => $this->fieldResult($extraction['nama_penerima'] ?? null, $scores['nama_penerima'] ?? 0),
            'kota_penerima' => $this->fieldResult($extraction['kota_penerima'] ?? null, $scores['kota_penerima'] ?? 0),
            'brand' => $this->fieldResult($extraction['brand'] ?? null, $scores['brand'] ?? 0),
            'platform' => $this->fieldResult($extraction['platform'] ?? null, $scores['platform'] ?? 0),
            'ekspedisi' => $this->fieldResult($extraction['ekspedisi'] ?? null, $scores['ekspedisi'] ?? 0),
        ];
    }

    /**
     * Build a single field result with status.
     */
    private function fieldResult(?array $data, float $confidence): array
    {
        $value = is_array($data) ? ($data['value'] ?? null) : $data;
        $confidence = is_array($data) ? ($data['confidence'] ?? $confidence) : $confidence;

        return [
            'value' => $value,
            'confidence' => round($confidence, 2),
            'status' => $value === null
                ? 'missing'
                : ($confidence < 0.7 ? 'low_confidence' : 'ok'),
        ];
    }

    /**
     * Get list of fields that need worker review.
     */
    private function getFieldsNeedingReview(array $confidenceScores): array
    {
        $fields = [];

        foreach ($confidenceScores as $field => $score) {
            if (is_numeric($score) && $score < 0.7) {
                $fields[] = $field;
            }
        }

        return $fields;
    }

    /**
     * Safely extract kode_transit as a clean string.
     *
     * Guards against a FieldResult JSON string stored in the DB
     * (e.g. '{"value":null,"confidence":0}') by parsing and extracting .value.
     *
     * @param mixed $value Raw DB value
     * @return string|null Clean string, or null
     */
    private function parseKodeTransitValue(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        if (!is_string($value)) {
            return null;
        }

        $value = trim($value);

        if ($value === '') {
            return null;
        }

        // Guard against a stored FieldResult JSON string
        if (str_starts_with($value, '{"')) {
            $decoded = json_decode($value, true);
            if (is_array($decoded) && array_key_exists('value', $decoded)) {
                return is_string($decoded['value']) ? $decoded['value'] : null;
            }
        }

        // Normal clean string
        return $value;
    }
}
