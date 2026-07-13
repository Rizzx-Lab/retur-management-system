<?php

namespace App\Services;

use App\Models\IdempotencyKey;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

/**
 * IdempotencyService - Handles idempotency key logic for safe request retries.
 *
 * Design principles:
 * - Keys are optional: if idempotency_key is not provided, normal behavior applies
 * - Keys are unique per endpoint: the same key can be used for different endpoints
 * - Keys expire after 24 hours to prevent unbounded table growth
 * - On duplicate key: return the ORIGINAL response without re-processing
 * - On new key: process request, store response, return result
 *
 * This enables STEP 4 (offline/auto-sync) to safely retry failed requests without
 * creating duplicate records.
 *
 * @see STEP 2 context - Idempotency key support for offline/auto-sync
 */
class IdempotencyService
{
    /**
     * Check if a request with this idempotency key has already been processed.
     *
     * @param string $key The idempotency key (e.g., UUID from client)
     * @param string $endpoint The endpoint identifier (e.g., 'resi.scan', 'resi.manual', 'produk.tambah')
     * @return array{already_processed: bool, response_body: array|null, response_status: int|null}
     */
    public function check(string $key, string $endpoint): array
    {
        $record = IdempotencyKey::where('key', $key)
            ->where('endpoint', $endpoint)
            ->first();

        if ($record) {
            // Key exists - return the original response
            return [
                'already_processed' => true,
                'response_body' => $record->response_body,
                'response_status' => $record->response_status,
            ];
        }

        return [
            'already_processed' => false,
            'response_body' => null,
            'response_status' => null,
        ];
    }

    /**
     * Store the response for a processed request.
     *
     * @param string $key The idempotency key
     * @param string $endpoint The endpoint identifier
     * @param array $responseBody The response body to return on duplicate
     * @param int $responseStatus The HTTP status code
     * @param string|null $paketReturId The paket_retur.id created (if applicable)
     * @param int|null $createdBy The worker_id who made the request
     * @return IdempotencyKey
     */
    public function store(
        string $key,
        string $endpoint,
        array $responseBody,
        int $responseStatus,
        ?string $paketReturId = null,
        ?int $createdBy = null
    ): IdempotencyKey {
        $record = IdempotencyKey::create([
            'key' => $key,
            'endpoint' => $endpoint,
            'paket_retur_id' => $paketReturId,
            'response_body' => $responseBody,
            'response_status' => $responseStatus,
            'created_by' => $createdBy,
        ]);

        Log::info('IdempotencyService: Stored response', [
            'key' => $key,
            'endpoint' => $endpoint,
            'paket_retur_id' => $paketReturId,
        ]);

        return $record;
    }

    /**
     * Delete expired idempotency keys (older than 24 hours).
     * Should be run as a scheduled job.
     *
     * @return int Number of keys deleted
     */
    public function cleanupExpired(): int
    {
        $count = IdempotencyKey::where('created_at', '<', now()->subHours(24))->delete();

        Log::info('IdempotencyService: Cleaned up expired keys', ['count' => $count]);

        return $count;
    }

    /**
     * Build a JsonResponse from stored response data.
     *
     * @param array $responseBody
     * @param int $responseStatus
     * @return JsonResponse
     */
    public function buildResponse(array $responseBody, int $responseStatus): JsonResponse
    {
        return response()->json($responseBody, $responseStatus);
    }
}
