<?php

/**
 * TabelKodeObserver
 *
 * Touches related PaketRetur records when the store code (kode_toko) changes,
 * making them eligible for Google Sheets resync.
 *
 * Sheets column: H (Kode Toko) — uses TabelKode.kode_toko
 *
 * Edge cases handled:
 *   - Only triggers on 'kode_toko' field changes (wasChanged check)
 *   - Skips for irrelevant field changes (keterangan, is_active, etc.)
 *
 * Note: Uses Laravel's $touches for the actual timestamp update,
 * but we need an observer to conditionally apply it only on relevant changes.
 */

namespace App\Observers;

use App\Models\TabelKode;
use Illuminate\Support\Facades\Log;

class TabelKodeObserver
{
    /**
     * Fields that, when changed, require PaketRetur resync.
     */
    private const SYNC_RELEVANT_FIELDS = ['kode_toko'];

    /**
     * Handle the TabelKode "updated" event.
     */
    public function updated(TabelKode $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        // Touch related PaketRetur records
        // Use addSecond() to ensure timestamp is always different
        $affected = $model->paketRetur()
            ->whereIn('status', ['tahap2_completed', 'synced'])
            ->update(['updated_at' => now()->addSecond()]);

        Log::info('TabelKodeObserver: Touched PaketRetur records', [
            'tabel_kode_id' => $model->id,
            'old_kode_toko' => $model->getOriginal('kode_toko'),
            'new_kode_toko' => $model->getAttribute('kode_toko'),
            'affected_records' => $affected,
        ]);
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(TabelKode $model): bool
    {
        foreach (self::SYNC_RELEVANT_FIELDS as $field) {
            if ($model->wasChanged($field)) {
                return true;
            }
        }
        return false;
    }
}
