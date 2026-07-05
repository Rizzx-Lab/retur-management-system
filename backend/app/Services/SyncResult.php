<?php

namespace App\Services;

/**
 * Result of a syncRow() call in GoogleSheetsSyncService.
 */
class SyncResult
{
    public bool $success;
    public ?int $rowNumber;
    public ?string $sheetTitle;
    public ?string $errorMessage;

    private function __construct(
        bool $success,
        ?int $rowNumber = null,
        ?string $sheetTitle = null,
        ?string $errorMessage = null
    ) {
        $this->success = $success;
        $this->rowNumber = $rowNumber;
        $this->sheetTitle = $sheetTitle;
        $this->errorMessage = $errorMessage;
    }

    public static function success(int $rowNumber, string $sheetTitle): self
    {
        return new self(true, $rowNumber, $sheetTitle);
    }

    public static function failure(string $errorMessage): self
    {
        return new self(false, null, null, $errorMessage);
    }

    public function toArray(): array
    {
        if ($this->success) {
            return [
                'success' => true,
                'row_number' => $this->rowNumber,
                'sheet_title' => $this->sheetTitle,
            ];
        }

        return [
            'success' => false,
            'error' => $this->errorMessage,
        ];
    }
}
