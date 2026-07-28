<?php

/**
 * GoogleSheetsService
 *
 * Low-level Google Sheets API v4 wrapper.
 * Wraps the google/apiclient library with service-account authentication.
 *
 * Key design:
 * - Lazy initialization: credentials are validated only when first API call is made,
 *   not when the service is constructed. This allows the system to run without
 *   crashing when credentials are missing.
 * - All public API methods throw RuntimeException on failure (not configured, auth
 *   errors, rate limits, network errors) — callers decide how to handle.
 *
 * Usage:
 *   $service = new GoogleSheetsService();
 *   $service->appendRow($spreadsheetId, $sheetTitle, ['val1', 'val2']);
 */

namespace App\Services;

use Google\Client;
use Google\Service\Sheets;
use Illuminate\Support\Facades\Log;

class GoogleSheetsService
{
    /** Number of product columns (Produk 1 through Produk N). */
    public const PRODUK_COLUMN_COUNT = 20;

    /** Base header row values (15 columns, A-O). */
    private const BASE_HEADERS = [
        'Tanggal',
        'No. Resi',
        'Kode Transit',
        'Jenis Shipping',
        'Ekspedisi',
        'Platform',
        'Brand',
        'Kode Toko',
        'Nama Pelanggan',
        'Kota',
        'Total Kerugian',
        'Worker Tahap 1',
        'Worker Tahap 2',
        'Tahap 1 Selesai',
        'Tahap 2 Selesai',
    ];

    /**
     * Full header row including dynamic product columns.
     * Columns P through AI (columns 16-35) are "Produk 1" through "Produk 20".
     *
     * @return array<string>
     */
    public static function getHeaders(): array
    {
        $headers = self::BASE_HEADERS;

        for ($i = 1; $i <= self::PRODUK_COLUMN_COUNT; $i++) {
            $headers[] = "Produk {$i}";
        }

        return $headers;
    }

    /**
     * Get the total number of columns (base 15 + produk columns).
     */
    public static function getTotalColumnCount(): int
    {
        return count(self::BASE_HEADERS) + self::PRODUK_COLUMN_COUNT;
    }

    private ?Sheets $sheets = null;

    /**
     * Ensure the service is configured with valid credentials.
     * Lazy-initializes the Google Sheets client.
     *
     * Throws RuntimeException if credentials are missing or invalid.
     */
    public function ensureConfigured(): void
    {
        if ($this->sheets !== null) {
            return;
        }

        $credentialsPath = config('services.google_sheets.credentials_path');

        if (empty($credentialsPath) || !file_exists($credentialsPath)) {
            throw new \RuntimeException(
                'Google Sheets credentials not configured. ' .
                'Please place your service-account JSON file and set ' .
                'GOOGLE_SHEETS_CREDENTIALS_PATH in your .env file.'
            );
        }

        $client = new Client();
        $client->setAuthConfig($credentialsPath);
        $client->addScope(Sheets::SPREADSHEETS);

        $this->sheets = new Sheets($client);
    }

    /**
     * Get the raw Sheets service instance.
     * Initializes if needed.
     *
     * @throws \RuntimeException if not configured
     */
    public function getSheets(): Sheets
    {
        $this->ensureConfigured();
        return $this->sheets;
    }

    /**
     * Get the configured spreadsheet ID.
     *
     * @throws \RuntimeException if not configured
     */
    public function getSpreadsheetId(): string
    {
        $id = config('services.google_sheets.spreadsheet_id');

        if (empty($id)) {
            throw new \RuntimeException(
                'Google Sheets spreadsheet ID not configured. ' .
                'Please set GOOGLE_SHEETS_SPREADSHEET_ID in your .env file.'
            );
        }

        return $id;
    }

    /**
     * List all sheet (tab) titles in the spreadsheet.
     *
     * @return string[] Array of sheet titles
     * @throws \RuntimeException on API error or not configured
     */
    public function listSheets(): array
    {
        // Always check credentials first (same pattern as other public methods)
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();

        try {
            $spreadsheet = $this->getSheets()->spreadsheets->get($spreadsheetId);
            $sheets = $spreadsheet->getSheets();

            return array_map(fn($s) => $s->getProperties()->getTitle(), $sheets);
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to list sheets', [
                'spreadsheet_id' => $spreadsheetId,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Read the header row (row 1) from a specific sheet tab.
     *
     * @param string $title Sheet tab title
     * @return array<string> Array of header values (may be shorter than expected for old tabs)
     * @throws \RuntimeException on API error or not configured
     */
    public function readHeaders(string $title): array
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();
        $range = "'{$title}'!A1:ZZ1"; // Read up to column ZZ (generous upper bound)

        try {
            $response = $this->getSheets()->spreadsheets_values->get($spreadsheetId, $range, [
                'majorDimension' => 'ROWS',
            ]);

            $values = $response->getValues() ?? [];

            if (empty($values)) {
                return [];
            }

            // Flatten the first row: Google returns 2D array [[val1, val2, ...]]
            $firstRow = $values[0];
            return array_map(function ($v) {
                return is_string($v) ? trim($v) : (string) $v;
            }, $firstRow);
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to read headers', [
                'title' => $title,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Write header values to a specific row in a sheet tab.
     *
     * @param string $title     Sheet tab title
     * @param int    $row       1-based row number
     * @param array  $headers  Array of header values to write
     * @param int    $startCol 1-based starting column (default 1 = column A)
     * @throws \RuntimeException on API error or not configured
     */
    public function writeHeaders(string $title, int $row, array $headers, int $startCol = 1): void
    {
        if (empty($headers)) {
            return;
        }

        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();
        $colCount = count($headers);
        $firstCol = self::getColumnLetter($startCol);
        $lastCol = self::getColumnLetter($startCol + $colCount - 1);
        $range = "'{$title}'!{$firstCol}{$row}:{$lastCol}{$row}";

        $body = new \Google\Service\Sheets\ValueRange([
            'values' => [$headers],
        ]);

        $params = ['valueInputOption' => 'USER_ENTERED'];

        try {
            $this->getSheets()->spreadsheets_values->update(
                $spreadsheetId,
                $range,
                $body,
                $params
            );
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to write headers', [
                'title' => $title,
                'row' => $row,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Check if a sheet (tab) with the given title exists.
     *
     * @param string $title Sheet title
     * @return bool
     * @throws \RuntimeException on API error or not configured
     */
    public function sheetExists(string $title): bool
    {
        return in_array($title, $this->listSheets(), true);
    }

    /**
     * Create a new sheet (tab) with the header row.
     *
     * @param string $title Sheet title (e.g. "Retur 2026-07")
     * @return array{name: string, gridProperties: array{rowCount: int, columnCount: int}}
     * @throws \RuntimeException on API error, not configured, or if tab already exists
     */
    public function createSheet(string $title): array
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();

        if ($this->sheetExists($title)) {
            throw new \RuntimeException("Sheet '{$title}' already exists.");
        }

        $body = new \Google\Service\Sheets\BatchUpdateSpreadsheetRequest([
            'requests' => [
                [
                    'addSheet' => [
                        'properties' => [
                            'title' => $title,
                        ],
                    ],
                ],
            ],
        ]);

        try {
            $response = $this->getSheets()->spreadsheets->batchUpdate($spreadsheetId, $body);
            $sheetId = $response->getReplies()[0]->getAddSheet()->getProperties()->getSheetId();

            // Write header row with all columns (base + produk)
            $headers = self::getHeaders();
            $lastColumn = self::getColumnLetter(count($headers));
            $this->writeRange($title, "A1:{$lastColumn}1", [$headers]);

            Log::info('GoogleSheetsService: Created sheet', [
                'title' => $title,
                'sheet_id' => $sheetId,
            ]);

            return [
                'name' => $title,
                'sheet_id' => $sheetId,
            ];
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to create sheet', [
                'title' => $title,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Get the next empty row number in a sheet (1-based, after header).
     *
     * @param string $title Sheet title
     * @return int Row number (1-based)
     * @throws \RuntimeException on API error or not configured
     */
    public function getNextRowNumber(string $title): int
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();
        $range = "'{$title}'!A:A";

        try {
            $response = $this->getSheets()->spreadsheets_values->get($spreadsheetId, $range, [
                'majorDimension' => 'ROWS',
            ]);

            $values = $response->getValues() ?? [];
            return count($values) + 1; // 1-based; if 1 row (header only), next is row 2
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to get next row', [
                'title' => $title,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Append a row to a sheet.
     * Auto-creates the tab with headers if it doesn't exist.
     *
     * @param string $sheetTitle Sheet tab title (e.g. "Retur 2026-07")
     * @param array $row Array of values (base + produk columns)
     * @return array{row_number: int, spreadsheet_id: string, sheet_title: string}
     * @throws \RuntimeException on API error or not configured
     */
    public function appendRow(string $sheetTitle, array $row): array
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();

        // Auto-create tab if missing
        if (!$this->sheetExists($sheetTitle)) {
            $this->createSheet($sheetTitle);
        }

        // DEFENSIVE: Re-normalize row to ensure sequential integer keys.
        // This fixes cases where the array might have non-sequential keys
        // (e.g., due to null handling in mapToRow, queue serialization, etc.)
        $row = $this->normalizeRowForApi($row);

        $rowNumber = $this->getNextRowNumber($sheetTitle);
        $totalColumns = count($row);
        $lastColumn = self::getColumnLetter($totalColumns);
        $range = "'{$sheetTitle}'!A{$rowNumber}:{$lastColumn}{$rowNumber}";

        // Double-check: ensure row is sequential before API call
        if (array_keys($row) !== range(0, count($row) - 1)) {
            Log::warning('GoogleSheetsService: Row keys not sequential after normalization', [
                'sheet_title' => $sheetTitle,
                'row_keys' => array_keys($row),
                'row_count' => count($row),
            ]);
            $row = array_values($row);
        }

        $body = new \Google\Service\Sheets\ValueRange([
            'values' => [$row],
        ]);

        $params = [
            'valueInputOption' => 'USER_ENTERED',
        ];

        try {
            $this->getSheets()->spreadsheets_values->update(
                $spreadsheetId,
                $range,
                $body,
                $params
            );

            Log::debug('GoogleSheetsService: Appended row', [
                'sheet_title' => $sheetTitle,
                'row_number' => $rowNumber,
                'row_count' => count($row),
            ]);

            return [
                'row_number' => $rowNumber,
                'spreadsheet_id' => $spreadsheetId,
                'sheet_title' => $sheetTitle,
            ];
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to append row', [
                'sheet_title' => $sheetTitle,
                'row' => $row,
                'row_keys' => array_keys($row),
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Update an existing row in a sheet.
     * The sheets_row_id format: "{sheetTitle}!A{rowNumber}"
     *
     * @param string $sheetsRowId Full row ID (e.g. "Retur 2026-07!A5")
     * @param array $row Array of values (base + produk columns)
     * @return array{row_number: int, spreadsheet_id: string, sheet_title: string}
     * @throws \RuntimeException on API error or not configured
     */
    public function updateRow(string $sheetsRowId, array $row): array
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();

        // Parse sheetsRowId format: "SheetTitle!A{rowNumber}"
        if (!preg_match('/^(.+)!A(\d+)$/', $sheetsRowId, $matches)) {
            throw new \RuntimeException(
                "Invalid sheets_row_id format: '{$sheetsRowId}'. Expected format: 'SheetTitle!A{rowNumber}'."
            );
        }

        $sheetTitle = $matches[1];
        $rowNumber = (int) $matches[2];

        // DEFENSIVE: Re-normalize row to ensure sequential integer keys
        $row = $this->normalizeRowForApi($row);

        $totalColumns = count($row);
        $lastColumn = self::getColumnLetter($totalColumns);
        $range = "'{$sheetTitle}'!A{$rowNumber}:{$lastColumn}{$rowNumber}";

        $body = new \Google\Service\Sheets\ValueRange([
            'values' => [$row],
        ]);

        $params = [
            'valueInputOption' => 'USER_ENTERED',
        ];

        try {
            $this->getSheets()->spreadsheets_values->update(
                $spreadsheetId,
                $range,
                $body,
                $params
            );

            Log::debug('GoogleSheetsService: Updated row', [
                'sheets_row_id' => $sheetsRowId,
                'row_number' => $rowNumber,
            ]);

            return [
                'row_number' => $rowNumber,
                'spreadsheet_id' => $spreadsheetId,
                'sheet_title' => $sheetTitle,
            ];
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to update row', [
                'sheets_row_id' => $sheetsRowId,
                'row' => $row,
                'row_keys' => array_keys($row),
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Write a range of values to a sheet.
     *
     * @param string $title Sheet title
     * @param string $range A1 notation (e.g. "A1:O1")
     * @param array $values 2D array of values
     * @throws \RuntimeException on API error or not configured
     */
    public function writeRange(string $title, string $range, array $values): void
    {
        $this->ensureConfigured();
        $spreadsheetId = $this->getSpreadsheetId();

        $body = new \Google\Service\Sheets\ValueRange([
            'values' => $values,
        ]);

        $params = [
            'valueInputOption' => 'USER_ENTERED',
        ];

        try {
            $this->getSheets()->spreadsheets_values->update(
                $spreadsheetId,
                "'{$title}'!{$range}",
                $body,
                $params
            );
        } catch (\Throwable $e) {
            Log::error('GoogleSheetsService: Failed to write range', [
                'title' => $title,
                'range' => $range,
                'error' => $e->getMessage(),
            ]);
            throw $this->wrapException($e);
        }
    }

    /**
     * Normalize a row array for Google Sheets API.
     *
     * Ensures:
     * - Array has sequential integer keys starting from 0
     * - All values are strings (or null/empty)
     * - Exactly totalColumnCount columns (pads with empty strings)
     *
     * This fixes issues where PHP arrays might have non-sequential keys
     * (causing json_encode to produce an object instead of an array).
     *
     * @param array $row
     * @param int|null $totalColumnCount Override column count (defaults to getTotalColumnCount())
     * @return array
     */
    public function normalizeRowForApi(array $row, ?int $totalColumnCount = null): array
    {
        $totalColumnCount = $totalColumnCount ?? self::getTotalColumnCount();

        // Re-index to sequential integer keys
        $row = array_values($row);

        // Ensure exactly totalColumnCount columns
        while (count($row) < $totalColumnCount) {
            $row[] = '';
        }
        $row = array_slice($row, 0, $totalColumnCount);

        // Ensure all values are strings (or null)
        // This fixes issues where objects or other types might cause API errors
        $row = array_map(function ($value) {
            if ($value === null) {
                return '';
            }
            if (is_scalar($value)) {
                return (string) $value;
            }
            // For objects/arrays, convert to string representation
            return json_encode($value) ?: '';
        }, $row);

        return $row;
    }

    /**
     * Convert a 1-based column index to a letter (A, B, ..., Z, AA, AB, ...).
     *
     * @param int $column 1-based column index
     * @return string Column letter(s)
     */
    public static function getColumnLetter(int $column): string
    {
        $letter = '';
        while ($column > 0) {
            $column--;
            $letter = chr(65 + ($column % 26)) . $letter;
            $column = (int) ($column / 26);
        }
        return $letter;
    }

    /**
     * Wrap a Google API exception into a clear RuntimeException.
     */
    private function wrapException(\Throwable $e): \RuntimeException
    {
        $message = $e->getMessage();

        // Provide clearer messages for common errors
        if (str_contains($message, 'invalid credentials') ||
            str_contains($message, 'UNAUTHENTICATED') ||
            str_contains($message, 'invalid grant') ||
            str_contains($message, 'could not be found')) {
            return new \RuntimeException(
                'Google Sheets authentication failed. Please verify your service-account credentials are valid.',
                0,
                $e
            );
        }

        if (str_contains($message, 'PERMISSION_DENIED') ||
            str_contains($message, '403')) {
            return new \RuntimeException(
                'Google Sheets permission denied. Ensure the service account has Editor access to the spreadsheet.',
                0,
                $e
            );
        }

        if (str_contains($message, 'RESOURCE_EXHAUSTED') ||
            str_contains($message, '429')) {
            return new \RuntimeException(
                'Google Sheets rate limit exceeded. Please try again in a few minutes.',
                0,
                $e
            );
        }

        if (str_contains($message, 'NOT_FOUND') ||
            str_contains($message, 'does not exist')) {
            return new \RuntimeException(
                'Spreadsheet not found. Please verify GOOGLE_SHEETS_SPREADSHEET_ID is correct.',
                0,
                $e
            );
        }

        return new \RuntimeException(
            "Google Sheets API error: {$message}",
            0,
            $e
        );
    }
}
