<?php

/**
 * GoogleSheetsSyncService
 *
 * Sync-specific Google Sheets operations.
 * Wraps GoogleSheetsService with:
 *   - Tab auto-creation with headers on first record of a month
 *   - Retry logic for transient failures
 *   - Consistent sheets_row_id format: "SheetTitle!A{rowNumber}"
 *
 * This service does NOT handle database queries or eligibility filtering —
 * those are handled by SheetsSyncOrchestrator.
 *
 * Usage:
 *   $syncService = new GoogleSheetsSyncService(new GoogleSheetsService());
 *   $result = $syncService->syncRow($sheetTitle, $rowData, $existingSheetsRowId);
 */

namespace App\Services;

use Illuminate\Support\Facades\Log;

class GoogleSheetsSyncService
{
    private GoogleSheetsService $sheets;

    /** Maximum retry attempts for transient API failures. */
    private const MAX_RETRIES = 3;

    /** Base delay in seconds for exponential backoff. */
    private const RETRY_DELAY_BASE = 2;

    public function __construct(GoogleSheetsService $sheets)
    {
        $this->sheets = $sheets;
    }

    /**
     * Sync a row to the sheet.
     *
     * If $existingSheetsRowId is provided and non-null:
     *   → Update the existing row (sheets_row_id format: "SheetTitle!A{rowNumber}")
     *
     * If $existingSheetsRowId is null:
     *   → Append a new row to the tab
     *
     * @param string $sheetTitle  The tab title (e.g. "Retur 2026-07")
     * @param array  $rowData     Array of values matching HEADERS (base 15 + produk columns)
     * @param string|null $existingSheetsRowId  Current sheets_row_id, or null for new row
     * @return SyncResult
     */
    public function syncRow(string $sheetTitle, array $rowData, ?string $existingSheetsRowId = null): SyncResult
    {
        // Ensure 15 columns
        $rowData = $this->normalizeRowData($rowData);

        try {
            if ($existingSheetsRowId !== null && $this->looksLikeSheetsRowId($existingSheetsRowId)) {
                // Update existing row
                $result = $this->updateRowWithRetry($existingSheetsRowId, $rowData);
            } else {
                // Append new row
                $result = $this->appendRowWithRetry($sheetTitle, $rowData);
            }

            return SyncResult::success(
                rowNumber: $result['row_number'],
                sheetTitle: $result['sheet_title'],
            );
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsSyncService: syncRow failed', [
                'sheet_title' => $sheetTitle,
                'existing_sheets_row_id' => $existingSheetsRowId,
                'error' => $e->getMessage(),
            ]);

            return SyncResult::failure($e->getMessage());
        }
    }

    /**
     * Append a row to a sheet, retrying on transient failures.
     *
     * @param string $sheetTitle Tab title
     * @param array $rowData     Row values (base + produk columns)
     * @return array{row_number: int, sheet_title: string}
     * @throws \RuntimeException after MAX_RETRIES failures
     */
    private function appendRowWithRetry(string $sheetTitle, array $rowData): array
    {
        $lastException = null;

        for ($attempt = 1; $attempt <= self::MAX_RETRIES; $attempt++) {
            try {
                return $this->sheets->appendRow($sheetTitle, $rowData);
            } catch (\Throwable $e) {
                $lastException = $e;

                if ($this->isRetryable($e)) {
                    $delay = self::RETRY_DELAY_BASE * pow(2, $attempt - 1);
                    Log::warning('GoogleSheetsSyncService: Transient failure, retrying', [
                        'attempt' => $attempt,
                        'max_retries' => self::MAX_RETRIES,
                        'delay_seconds' => $delay,
                        'error' => $e->getMessage(),
                    ]);
                    usleep($delay * 1_000_000);
                    continue;
                }

                // Non-retryable error — fail immediately
                throw $e;
            }
        }

        throw $lastException ?? new \RuntimeException('Max retries exceeded');
    }

    /**
     * Update an existing row, retrying on transient failures.
     *
     * @param string $sheetsRowId Full row ID (e.g. "Retur 2026-07!A5")
     * @param array $rowData     Row values (base + produk columns)
     * @return array{row_number: int, sheet_title: string}
     * @throws \RuntimeException after MAX_RETRIES failures
     */
    private function updateRowWithRetry(string $sheetsRowId, array $rowData): array
    {
        $lastException = null;

        for ($attempt = 1; $attempt <= self::MAX_RETRIES; $attempt++) {
            try {
                return $this->sheets->updateRow($sheetsRowId, $rowData);
            } catch (\Throwable $e) {
                $lastException = $e;

                // If the row was deleted from the sheet manually, fall back to append
                if (str_contains($e->getMessage(), 'does not exist') ||
                    str_contains($e->getMessage(), 'NOT_FOUND')) {
                    Log::warning('GoogleSheetsSyncService: Row not found in sheet, re-appending', [
                        'sheets_row_id' => $sheetsRowId,
                    ]);
                    // Extract sheet title from the row ID for re-append
                    if (preg_match('/^(.+)!A\d+$/', $sheetsRowId, $matches)) {
                        return $this->sheets->appendRow($matches[1], $rowData);
                    }
                }

                if ($this->isRetryable($e)) {
                    $delay = self::RETRY_DELAY_BASE * pow(2, $attempt - 1);
                    Log::warning('GoogleSheetsSyncService: Transient failure on update, retrying', [
                        'sheets_row_id' => $sheetsRowId,
                        'attempt' => $attempt,
                        'error' => $e->getMessage(),
                    ]);
                    usleep($delay * 1_000_000);
                    continue;
                }

                throw $e;
            }
        }

        throw $lastException ?? new \RuntimeException('Max retries exceeded');
    }

    /**
     * Check if an exception represents a retryable (transient) error.
     */
    private function isRetryable(\Throwable $e): bool
    {
        $msg = $e->getMessage();

        return str_contains($msg, 'RESOURCE_EXHAUSTED') ||
               str_contains($msg, '429') ||
               str_contains($msg, 'rate limit') ||
               str_contains($msg, 'timed out') ||
               str_contains($msg, 'connection') ||
               str_contains($msg, '503') ||
               str_contains($msg, '500');
    }

    /**
     * Check if a string looks like a valid sheets_row_id.
     * Valid format: "SheetTitle!A{number}" (e.g. "Retur 2026-07!A5")
     */
    public function looksLikeSheetsRowId(?string $value): bool
    {
        return $value !== null && preg_match('/^.+\!A\d+$/', $value) === 1;
    }

    /**
     * Normalize row data to exactly totalColumnCount columns (pad with empty strings).
     *
     * @param array $row
     * @param int|null $totalColumnCount Override column count (defaults to GoogleSheetsService::getTotalColumnCount())
     * @return array
     */
    public function normalizeRowData(array $row, ?int $totalColumnCount = null): array
    {
        $totalColumnCount = $totalColumnCount ?? GoogleSheetsService::getTotalColumnCount();

        $row = array_values($row);
        while (count($row) < $totalColumnCount) {
            $row[] = '';
        }
        return array_slice($row, 0, $totalColumnCount);
    }

    /**
     * Get the month tab key from a date.
     * Format: "Retur YYYY-MM" (e.g. "Retur 2026-07")
     *
     * @param \DateTimeInterface|string $date
     */
    public function getMonthTabKey($date): string
    {
        if (is_string($date)) {
            $date = \Carbon\Carbon::parse($date);
        } elseif ($date instanceof \DateTimeInterface) {
            $date = \Carbon\Carbon::instance($date);
        }

        return 'Retur ' . $date->format('Y-m');
    }

    /**
     * Build a sheets_row_id from sheet title and row number.
     */
    public function buildSheetsRowId(string $sheetTitle, int $rowNumber): string
    {
        return "{$sheetTitle}!A{$rowNumber}";
    }

    /**
     * Get the GoogleSheetsService instance (for direct API access if needed).
     */
    public function getSheetsService(): GoogleSheetsService
    {
        return $this->sheets;
    }
}
