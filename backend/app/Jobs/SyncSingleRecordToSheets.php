<?php

/**
 * SyncSingleRecordToSheets Job
 *
 * Event-driven job that syncs a single PaketRetur record to Google Sheets.
 * Dispatched by PaketReturObserver when a record becomes eligible for sync.
 *
 * Design goals:
 * - Idempotent: safe to retry multiple times
 * - Non-crashing: catches all exceptions to avoid killing queue worker
 * - Observable: logs clearly so cron/queue failures are debuggable
 *
 * Shared hosting constraints:
 * - Queue processed via cron: `php artisan queue:work --stop-when-empty`
 * - No persistent worker, so job must complete quickly
 * - Retry backoff kept short (2min) to avoid long chains on failures
 */

namespace App\Jobs;

use App\Models\PaketRetur;
use App\Services\GoogleSheetsService;
use App\Services\GoogleSheetsSyncService;
use App\Services\SheetsSyncOrchestrator;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SyncSingleRecordToSheets implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Number of times the job may be attempted.
     * Set to 3 to handle transient failures (rate limits, network blips).
     */
    public int $tries = 3;

    /**
     * Seconds to wait before retrying the job.
     * Exponential backoff: 120s, 240s, 480s.
     *
     * Note: On shared hosting with cron-based queue processing,
     * each retry means the next cron run picks it up.
     */
    public array $backoff = [120, 240, 480];

    /**
     * Maximum seconds the job can run before timing out.
     * Sheets API calls should complete in < 30s typically.
     */
    public int $timeout = 60;

    /**
     * The PaketRetur ID to sync (UUID string).
     * Stored as string to avoid issues with model serialization.
     */
    protected string $paketId;

    /**
     * The attempt number for logging.
     */
    protected int $attemptNumber;

    public function __construct(PaketRetur $paket)
    {
        $this->paketId = $paket->id;
    }

    /**
     * Execute the job.
     *
     * Catches all exceptions to prevent worker crashes.
     * Logs both failures and successes for debugging.
     */
    public function handle(): void
    {
        $this->attemptNumber = $this->attempts();

        Log::info("SyncSingleRecordToSheets: Starting", [
            'paket_id' => $this->paketId,
            'attempt' => $this->attemptNumber,
            'max_tries' => $this->tries,
        ]);

        // Load the paket with required relations for syncRecord()
        $paket = PaketRetur::with([
            'dataResi',
            'dataResi.jenisShipping',
            'dataResi.ekspedisi',
            'dataResi.brand',
            'dataResi.platform',
            'tabelKode',
            'workerTahap1',
            'workerTahap2',
        ])->find($this->paketId);

        if (!$paket) {
            Log::warning("SyncSingleRecordToSheets: Paket not found, skipping", [
                'paket_id' => $this->paketId,
            ]);
            return; // Not a failure, just skip
        }

        // Skip if already synced and not modified since
        if ($paket->sheets_row_id && $paket->synced_at && !$paket->wasChanged()) {
            Log::info("SyncSingleRecordToSheets: No changes since last sync, skipping", [
                'paket_id' => $this->paketId,
                'sheets_row_id' => $paket->sheets_row_id,
                'synced_at' => $paket->synced_at,
            ]);
            return;
        }

        try {
            $sheets = new GoogleSheetsService();
            $syncService = new GoogleSheetsSyncService($sheets);
            $orchestrator = new SheetsSyncOrchestrator($syncService);

            $result = $orchestrator->syncRecord($paket);

            if ($result->success) {
                Log::info("SyncSingleRecordToSheets: SUCCESS", [
                    'paket_id' => $this->paketId,
                    'row_number' => $result->rowNumber,
                    'sheet_title' => $result->sheetTitle,
                    'sheets_row_id' => $paket->fresh()->sheets_row_id,
                    'attempt' => $this->attemptNumber,
                ]);
            } else {
                // Sync failed but didn't throw — retry
                Log::warning("SyncSingleRecordToSheets: Sync failed, will retry", [
                    'paket_id' => $this->paketId,
                    'error' => $result->errorMessage,
                    'attempt' => $this->attemptNumber,
                    'max_tries' => $this->tries,
                ]);

                // Throw to trigger retry mechanism
                throw new \RuntimeException($result->errorMessage ?? 'Sync failed');
            }
        } catch (\Throwable $e) {
            // Log the error with full context
            Log::error("SyncSingleRecordToSheets: EXCEPTION", [
                'paket_id' => $this->paketId,
                'error' => $e->getMessage(),
                'error_class' => get_class($e),
                'attempt' => $this->attemptNumber,
                'max_tries' => $this->tries,
                'trace' => $e->getTraceAsString(),
            ]);

            // Re-throw to let Laravel's queue retry mechanism handle it
            throw $e;
        }
    }

    /**
     * Handle a job failure after all retries exhausted.
     *
     * Called when all $tries attempts have failed.
     * This is the "final failure" handler — log clearly for debugging.
     */
    public function failed(?\Throwable $exception): void
    {
        Log::error("SyncSingleRecordToSheets: FAILED PERMANENTLY", [
            'paket_id' => $this->paketId,
            'error' => $exception?->getMessage() ?? 'Unknown error',
            'error_class' => $exception ? get_class($exception) : null,
            'attempts_made' => $this->attempts(),
        ]);

        // TODO: Optionally notify admin via email/webhook
        // Mail::to(config('mail.admin_address'))->send(new SyncFailedNotification($this->paketId, $exception));
    }

    /**
     * Get the tags for the job (for Horizon monitoring, if used).
     */
    public function tags(): array
    {
        return ['sheets-sync', 'paket:' . $this->paketId];
    }
}
