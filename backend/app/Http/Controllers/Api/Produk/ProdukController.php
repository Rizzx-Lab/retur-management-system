<?php

namespace App\Http\Controllers\Api\Produk;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\EditProdukRequest;
use App\Http\Requests\Api\LookupBarcodeRequest;
use App\Http\Requests\Api\TambahProdukRequest;
use App\Services\IdempotencyService;
use App\Services\ProdukScanService;
use Illuminate\Http\JsonResponse;

/**
 * ProdukController - Tahap 2: Barcode Scan + Produk Matching
 *
 * Handles:
 *   - Barcode lookup against master_produk
 *   - Adding/editing/removing product lines on a paket_retur
 *   - Summary view with total kerugian
 *   - Finalizing Tahap 2
 *
 * Per context.md Section 3 Tahap 2:
 *   1. Worker scans barcode → lookup
 *   2. System matches to master_produk → product name + unit price
 *   3. Fallback: manual input if barcode not found
 *   4. Combine Tahap 1 + 2 by paket ID → compute total kerugian
 *   5. Worker verifies summary → confirm save
 *
 * Barcode decoding itself is client-side (ZXing/html5-qrcode) — per context.md Section 7.
 *
 * @see context.md Section 3 - Tahap 2
 * @see context.md Section 7 - Barcode library decision: ZXing/html5-qrcode
 */
class ProdukController extends Controller
{
    public function __construct(
        private ProdukScanService $produkService
    ) {}

    /**
     * POST /api/produk/lookup-barcode
     *
     * Look up a barcode against master_produk.
     * Returns product details if found, or "not found" (NOT an error)
     * so the frontend can offer manual entry.
     *
     * @param LookupBarcodeRequest $request Validated with 'barcode' string
     * @return JsonResponse
     */
    public function lookupBarcode(LookupBarcodeRequest $request): JsonResponse
    {
        $result = $this->produkService->lookupBarcode($request->validated('barcode'));

        return response()->json($result);
    }

    /**
     * GET /api/produk/search?query={partial_name}
     *
     * Lightweight product name search for worker autocomplete.
     * Returns up to 15 active products whose nama_produk matches the query.
     * No role restriction — accessible to any authenticated worker.
     *
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function searchProduk(\Illuminate\Http\Request $request): JsonResponse
    {
        $result = $this->produkService->searchProduk(
            $request->query('query', ''),
            $request->integer('limit', 15)
        );

        return response()->json($result);
    }

    /**
     * POST /api/produk/{paketId}/tambah
     *
     * Add a product line to a paket_retur.
     * Supports both barcode-matched (master_produk_id) and manual-input paths.
     *
     * Supports idempotency key for safe retries (STEP 2).
     * If idempotency_key is provided and already processed, returns the original response.
     *
     * @param TambahProdukRequest $request Validated
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function tambahProduk(TambahProdukRequest $request, string $paketId): JsonResponse
    {
        $idempotencyKey = $request->input('idempotency_key');

        // Check idempotency: if key already processed, return original response
        if ($idempotencyKey) {
            $idempotency = app(IdempotencyService::class)->check($idempotencyKey, 'produk.tambah');
            if ($idempotency['already_processed']) {
                return app(IdempotencyService::class)->buildResponse(
                    $idempotency['response_body'],
                    $idempotency['response_status']
                );
            }
        }

        $workerId = $request->user()?->id;
        $correctionMode = $request->boolean('correction_mode');
        $result = $this->produkService->tambahProduk($paketId, $request->validated(), $workerId, $correctionMode);

        if (!$result['success']) {
            $status = isset($result['locked']) && $result['locked']
                ? 409
                : (isset($result['message']) && str_contains($result['message'], 'tidak ditemukan')
                    ? 404
                    : 422);

            $response = [
                'success' => false,
                'message' => $result['message'],
            ];
        } else {
            $status = 201;
            $response = $result;
        }

        // Store idempotency response if key provided
        if ($idempotencyKey) {
            $paketReturId = $result['paket_retur_id'] ?? null;
            app(IdempotencyService::class)->store(
                $idempotencyKey,
                'produk.tambah',
                $response,
                $status,
                $paketReturId,
                $workerId
            );
        }

        return response()->json($response, $status);
    }

    /**
     * PATCH /api/produk/{paketId}/{dataProdukId}
     *
     * Edit an existing product line.
     * All fields optional — worker updates what's changed.
     *
     * @param EditProdukRequest $request Validated
     * @param string $paketId UUID of paket_retur
     * @param int $dataProdukId
     * @return JsonResponse
     */
    public function editProduk(EditProdukRequest $request, string $paketId, int $dataProdukId): JsonResponse
    {
        $correctionMode = $request->boolean('correction_mode');
        $result = $this->produkService->editProduk($paketId, $dataProdukId, $request->validated(), $correctionMode);

        if (!$result['success']) {
            $status = isset($result['locked']) && $result['locked']
                ? 409
                : (isset($result['message']) && str_contains($result['message'], 'tidak ditemukan')
                    ? 404
                    : 422);

            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $status);
        }

        return response()->json($result);
    }

    /**
     * DELETE /api/produk/{paketId}/{dataProdukId}
     *
     * Remove a product line before Tahap 2 is finalized.
     *
     * @param string $paketId UUID of paket_retur
     * @param int $dataProdukId
     * @return JsonResponse
     */
    public function hapusProduk(string $paketId, int $dataProdukId, \Illuminate\Http\Request $request): JsonResponse
    {
        $correctionMode = $request->boolean('correction_mode');
        $result = $this->produkService->hapusProduk($paketId, $dataProdukId, $correctionMode);

        if (!$result['success']) {
            $status = isset($result['locked']) && $result['locked']
                ? 409
                : (isset($result['message']) && str_contains($result['message'], 'tidak ditemukan')
                    ? 404
                    : 422);

            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $status);
        }

        return response()->json($result);
    }

    /**
     * GET /api/produk/{paketId}/ringkasan
     *
     * Get summary of all product lines + total kerugian for review.
     * Per context.md Tahap 2 step 5: "Worker verifikasi ringkasan → konfirmasi simpan".
     *
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function ringkasan(string $paketId): JsonResponse
    {
        $result = $this->produkService->getRingkasan($paketId);

        if (!$result['success']) {
            $status = isset($result['message']) && str_contains($result['message'], 'tidak ditemukan')
                ? 404
                : 422;

            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $status);
        }

        return response()->json($result);
    }

    /**
     * POST /api/produk/{paketId}/selesai
     *
     * Finalize Tahap 2: lock record, update status to tahap2_completed.
     * After this, no more edits/adds/deletes are allowed on this paket.
     *
     * @param string $paketId UUID of paket_retur
     * @return JsonResponse
     */
    public function selesai(string $paketId): JsonResponse
    {
        $result = $this->produkService->finalizeTahap2($paketId);

        if (!$result['success']) {
            $status = isset($result['message']) && str_contains($result['message'], 'sudah diselesaikan')
                ? 409
                : 422;

            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $status);
        }

        return response()->json($result);
    }
}
