<?php

namespace App\Services;

/**
 * Report summarizing a sync run.
 */
class SyncReport
{
    /** @var bool True if Sheets is not configured at all */
    public bool $notConfigured = false;

    /** @var string|null Message when not configured */
    public ?string $notConfiguredMessage = null;

    /** @var int Number of records eligible for sync */
    public int $totalEligible = 0;

    /** @var int Number of records successfully synced */
    public int $syncedCount = 0;

    /** @var int Number of records that failed to sync */
    public int $failedCount = 0;

    /** @var int Number of records skipped (already up to date) */
    public int $skippedCount = 0;

    /** @var array<string, array{success: bool, row_number: int|null, sheet_title: string|null, error: string|null}> */
    public array $results = [];

    /**
     * Add a result for a paket ID.
     */
    public function addResult(string $paketId, SyncResult $result): void
    {
        $this->results[$paketId] = $result->toArray();

        if ($result->success) {
            $this->syncedCount++;
        } else {
            $this->failedCount++;
        }
    }

    /**
     * Add a skipped record (not eligible).
     */
    public function addSkipped(string $paketId): void
    {
        $this->skippedCount++;
        $this->results[$paketId] = ['skipped' => true];
    }

    /**
     * Check if all eligible records synced successfully.
     */
    public function isFullySuccessful(): bool
    {
        return !$this->notConfigured
            && $this->failedCount === 0
            && ($this->totalEligible === 0 || $this->syncedCount > 0);
    }

    /**
     * Convert to array for API response.
     */
    public function toArray(): array
    {
        if ($this->notConfigured) {
            return [
                'success' => false,
                'not_configured' => true,
                'message' => 'Google Sheets is not configured. ' .
                             'Please add your service-account credentials to continue.',
                'detail' => $this->notConfiguredMessage,
            ];
        }

        return [
            'success' => $this->isFullySuccessful(),
            'total_eligible' => $this->totalEligible,
            'synced_count' => $this->syncedCount,
            'failed_count' => $this->failedCount,
            'skipped_count' => $this->skippedCount,
            'results' => $this->results,
        ];
    }
}
