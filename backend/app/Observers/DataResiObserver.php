<?php

/**
 * DataResiObserver
 *
 * Touches the parent PaketRetur record when fields that appear in the
 * Google Sheets output are modified.
 *
 * Sheets columns affected:
 *   - B: nomor_resi
 *   - C: kode_transit
 *   - I: nama_pelanggan / nama_pengirim
 *   - J: kota_pelanggan / alamat_kota
 *
 * Edge cases handled:
 *   - Only triggers on Sheets-relevant field changes (wasChanged check)
 *   - Skips for irrelevant field changes (ocr_text_raw, confidence_scores, etc.)
 */

namespace App\Observers;

use App\Models\DataResi;
use Illuminate\Support\Facades\Log;

class DataResiObserver
{
    /**
     * Fields that appear in the Sheets mapping and require PaketRetur resync.
     */
    private const SYNC_RELEVANT_FIELDS = [
        'nomor_resi',
        'kode_transit',
        'nama_pelanggan',
        'nama_pengirim',
        'kota_pelanggan',
        'alamat_kota',
    ];

    /**
     * Handle the DataResi "updated" event.
     */
    public function updated(DataResi $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        // Touch the parent PaketRetur if it exists and is eligible
        $paket = $model->paketRetur;

        if (!$paket) {
            return;
        }

        // Only update if the PaketRetur is in an eligible status
        if (!in_array($paket->status, ['tahap2_completed', 'synced'])) {
            return;
        }

        // Use addSecond() to ensure timestamp is always different from current time
        $paket->update(['updated_at' => now()->addSecond()]);

        Log::info('DataResiObserver: Touched PaketRetur', [
            'data_resi_id' => $model->id,
            'paket_retur_id' => $paket->id,
            'changed_fields' => array_keys($model->getChanges()),
        ]);
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(DataResi $model): bool
    {
        foreach (self::SYNC_RELEVANT_FIELDS as $field) {
            if ($model->wasChanged($field)) {
                return true;
            }
        }
        return false;
    }
}
