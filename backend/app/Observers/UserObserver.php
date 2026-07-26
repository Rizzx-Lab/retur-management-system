<?php

/**
 * UserObserver
 *
 * Touches related PaketRetur records when a worker's name changes,
 * making them eligible for Google Sheets resync.
 *
 * Sheets columns: L (Worker Tahap 1), M (Worker Tahap 2) — use User.name
 *
 * Edge cases handled:
 *   - Only triggers on 'name' field changes (wasChanged check)
 *   - Skips for irrelevant field changes (email, password, role, etc.)
 *   - Updates both Tahap 1 and Tahap 2 relationships
 */

namespace App\Observers;

use App\Models\User;
use Illuminate\Support\Facades\Log;

class UserObserver
{
    /**
     * Fields that, when changed, require PaketRetur resync.
     */
    private const SYNC_RELEVANT_FIELDS = ['name'];

    /**
     * Handle the User "updated" event.
     */
    public function updated(User $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        $affected = 0;

        // Use addSecond() to ensure timestamp is always different
        $newTimestamp = now()->addSecond();

        // Touch PaketRetur records where this user is Tahap 1 worker
        $affected += $model->paketReturAsTahap1()
            ->whereIn('status', ['tahap2_completed', 'synced'])
            ->update(['updated_at' => $newTimestamp]);

        // Touch PaketRetur records where this user is Tahap 2 worker
        $affected += $model->paketReturAsTahap2()
            ->whereIn('status', ['tahap2_completed', 'synced'])
            ->update(['updated_at' => $newTimestamp]);

        Log::info('UserObserver: Touched PaketRetur records', [
            'user_id' => $model->id,
            'old_name' => $model->getOriginal('name'),
            'new_name' => $model->getAttribute('name'),
            'affected_records' => $affected,
        ]);
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(User $model): bool
    {
        foreach (self::SYNC_RELEVANT_FIELDS as $field) {
            if ($model->wasChanged($field)) {
                return true;
            }
        }
        return false;
    }
}
