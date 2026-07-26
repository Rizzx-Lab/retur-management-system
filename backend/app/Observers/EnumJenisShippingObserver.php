<?php

/**
 * EnumJenisShippingObserver
 *
 * Touches related PaketRetur records when the shipping type name changes,
 * making them eligible for Google Sheets resync.
 *
 * Sheets column: D (Jenis Shipping) — uses EnumJenisShipping.nama
 *
 * Edge cases handled:
 *   - Batched updates for large datasets (avoids table locks)
 *   - Only triggers on 'nama' field changes (wasChanged check)
 *   - Skips for irrelevant field changes (deskripsi, etc.)
 */

namespace App\Observers;

use App\Models\EnumJenisShipping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class EnumJenisShippingObserver
{
    /**
     * Batch size for mass updates (records per query).
     */
    private const BATCH_SIZE = 1000;

    /**
     * Fields that, when changed, require PaketRetur resync.
     */
    private const SYNC_RELEVANT_FIELDS = ['nama'];

    /**
     * Handle the EnumJenisShipping "updated" event.
     */
    public function updated(EnumJenisShipping $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        $affected = $this->touchRelatedPaketRetur($model);

        Log::info('EnumJenisShippingObserver: Touched PaketRetur records', [
            'enum_jenis_shipping_id' => $model->id,
            'old_nama' => $model->getOriginal('nama'),
            'new_nama' => $model->getAttribute('nama'),
            'affected_records' => $affected,
        ]);
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(EnumJenisShipping $model): bool
    {
        foreach (self::SYNC_RELEVANT_FIELDS as $field) {
            if ($model->wasChanged($field)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Mass-update updated_at on all PaketRetur records that reference this
     * shipping type through their DataResi relationship.
     *
     * Uses batched updates to avoid long table locks on large datasets.
     *
     * @return int Number of records affected
     */
    protected function touchRelatedPaketRetur(EnumJenisShipping $model): int
    {
        // Use addSecond() to ensure timestamp is always different
        $now = now()->addSecond();
        $totalAffected = 0;

        // Use cursor() to avoid loading all records into memory
        // Then update in batches
        $paketIds = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->where('data_resi.jenis_shipping_id', $model->id)
            ->whereIn('paket_retur.status', ['tahap2_completed', 'synced'])
            ->select('paket_retur.id')
            ->cursor();

        $ids = [];
        foreach ($paketIds as $row) {
            $ids[] = $row->id;

            // Process in batches
            if (count($ids) >= self::BATCH_SIZE) {
                $totalAffected += $this->touchBatch($ids, $now);
                $ids = [];
            }
        }

        // Process remaining
        if (!empty($ids)) {
            $totalAffected += $this->touchBatch($ids, $now);
        }

        return $totalAffected;
    }

    /**
     * Update a batch of PaketRetur records.
     *
     * @param array $ids
     * @param \Carbon\Carbon $now
     * @return int Rows affected
     */
    protected function touchBatch(array $ids, $now): int
    {
        if (empty($ids)) {
            return 0;
        }

        return DB::table('paket_retur')
            ->whereIn('id', $ids)
            ->update(['updated_at' => $now]);
    }
}
