<?php

/**
 * PaketReturObserver
 *
 * Event-driven observer that dispatches Sheets sync jobs when a PaketRetur
 * becomes eligible for Google Sheets synchronization.
 *
 * Sync eligibility criteria (matching SheetsSyncOrchestrator::getEligibleRecords()):
 *   - status = 'tahap2_completed' OR 'synced'
 *   - has data_resi (Tahap 1 complete)
 *   - AND either:
 *       - sheets_row_id IS NULL (never synced), OR
 *       - updated_at > synced_at (modified since last sync)
 *
 * Deduplication strategy:
 *   Uses Laravel's $pendingJobs static cache to prevent dispatching duplicate
 *   jobs for the same record within the same request lifecycle.
 */

namespace App\Observers;

use App\Jobs\SyncSingleRecordToSheets;
use App\Models\PaketRetur;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PaketReturObserver
{
    /**
     * Static cache to prevent duplicate job dispatches within same request.
     * Format: ['paket_id' => true]
     *
     * @var array<string, bool>
     */
    protected static array $pendingJobs = [];

    /**
     * Handle the PaketRetur "updated" event.
     *
     * Dispatch sync job when:
     *   1. Status changed TO tahap2_completed (newly eligible)
     *   2. Status is tahap2_completed/synced AND other eligible fields changed
     *   3. Already synced record was modified (needs resync)
     *
     * Skip dispatch when:
     *   - No data_resi exists yet (not eligible)
     *   - Only non-sync-relevant fields changed (e.g., unrelated timestamps)
     *   - Job already dispatched for this paket in this request lifecycle
     */
    public function updated(PaketRetur $paket): void
    {
        // Skip if not eligible (no data_resi relationship)
        // Note: We check this via the status check below, which is more accurate
        // as the data_resi relationship may not be loaded

        // Check if status changed to tahap2_completed
        $statusJustCompleted = $paket->wasChanged('status')
            && $paket->status === PaketRetur::STATUS_TAHAP2_COMPLETED;

        // Check if already eligible (tahap2_completed or synced) and was modified
        $isEligible = in_array($paket->status, [
            PaketRetur::STATUS_TAHAP2_COMPLETED,
            PaketRetur::STATUS_SYNCED,
        ], true);

        // Read updated_at and synced_at fresh from the database instead of trusting the
        // in-memory model.  DataProdukObserver::touchParentPaket() uses a raw DB query
        // (DB::table(...)->update()) to bump paket_retur.updated_at, which bypasses
        // Eloquent and leaves the current model instance's updated_at stale.  Any other
        // code that raw-updates this table's updated_at would have the same effect.
        // Reading only the two columns we need is cheaper than a full $paket->refresh().
        $freshTimestamps = DB::table('paket_retur')
            ->where('id', $paket->id)
            ->first(['updated_at', 'synced_at']);

        $needsResync = $paket->sheets_row_id !== null
            && $freshTimestamps?->synced_at !== null
            && $freshTimestamps->updated_at > $freshTimestamps->synced_at;

        // Check if this is a first-time sync (never synced)
        $isFirstSync = $paket->sheets_row_id === null;

        // Dispatch conditions:
        // - Just completed Tahap 2 (first eligible moment)
        // - Already eligible and modified (resync case)
        // - Has been synced before and updated (needsResync)
        $shouldSync = ($statusJustCompleted || $isEligible) && ($isFirstSync || $needsResync);

        // If status changed to tahap2_completed, always sync (even if just created and completed in same request)
        if ($statusJustCompleted && $this->hasDataResi($paket)) {
            $shouldSync = true;
        }

        // Skip if already dispatched in this request lifecycle (deduplication)
        if ($shouldSync && $this->hasPendingJob($paket->id)) {
            Log::debug("PaketReturObserver: Skipping duplicate dispatch", [
                'paket_id' => $paket->id,
            ]);
            return;
        }

        // Dispatch if eligible
        if ($shouldSync) {
            $this->dispatchSyncJob($paket, [
                'trigger' => $statusJustCompleted ? 'status_completed' : ($needsResync ? 'resync' : 'first_sync'),
                'status' => $paket->status,
                'has_data_resi' => $this->hasDataResi($paket),
                'sheets_row_id' => $paket->sheets_row_id,
            ]);
        }
    }

    /**
     * Handle the PaketRetur "created" event.
     *
     * Note: Newly created paket records start with status='draft', so this
     * typically won't trigger a sync immediately. The 'updated' event will
     * fire when status changes to tahap2_completed.
     *
     * We keep this handler for edge cases where a paket might be created
     * already in tahap2_completed state (e.g., via API direct insert).
     */
    public function created(PaketRetur $paket): void
    {
        $isEligible = $this->isEligibleForSync($paket);

        if ($isEligible && $paket->sheets_row_id === null) {
            $this->dispatchSyncJob($paket, [
                'trigger' => 'created_eligible',
                'status' => $paket->status,
                'has_data_resi' => $this->hasDataResi($paket),
            ]);
        }
    }

    /**
     * Check if the paket has a related data_resi record.
     * Uses relationship check if loaded, otherwise queries.
     */
    protected function hasDataResi(PaketRetur $paket): bool
    {
        // If relationship is loaded, use it
        if ($paket->relationLoaded('dataResi') && $paket->dataResi) {
            return true;
        }

        // Otherwise check via exists
        return $paket->dataResi()->exists();
    }

    /**
     * Check if the paket is eligible for Sheets sync.
     */
    protected function isEligibleForSync(PaketRetur $paket): bool
    {
        // Must have tahap2_completed or synced status
        if (!in_array($paket->status, [
            PaketRetur::STATUS_TAHAP2_COMPLETED,
            PaketRetur::STATUS_SYNCED,
        ], true)) {
            return false;
        }

        // Must have data_resi
        if (!$this->hasDataResi($paket)) {
            return false;
        }

        // Must either never be synced or be updated since last sync
        if ($paket->sheets_row_id !== null && $paket->synced_at !== null) {
            if ($paket->updated_at <= $paket->synced_at) {
                return false; // No changes since last sync
            }
        }

        return true;
    }

    /**
     * Check if a job is already pending for this paket ID.
     */
    protected function hasPendingJob(string $paketId): bool
    {
        return isset(self::$pendingJobs[$paketId]);
    }

    /**
     * Mark a job as pending for deduplication.
     */
    protected function markPendingJob(string $paketId): void
    {
        self::$pendingJobs[$paketId] = true;
    }

    /**
     * Dispatch the sync job and log the action.
     */
    protected function dispatchSyncJob(PaketRetur $paket, array $context): void
    {
        // Mark as pending before dispatch to prevent duplicates
        $this->markPendingJob($paket->id);

        Log::info("PaketReturObserver: Dispatching sync job", [
            'paket_id' => $paket->id,
            ...$context,
        ]);

        SyncSingleRecordToSheets::dispatch($paket);
    }

    /**
     * Clear the pending jobs cache.
     *
     * Called at the end of a request lifecycle.
     * Note: In Laravel 11+, you can use middleware for this.
     * For Laravel 12, we rely on process isolation or call this manually.
     */
    public static function clearPendingJobs(): void
    {
        self::$pendingJobs = [];
    }
}
