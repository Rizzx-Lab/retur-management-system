<?php

/**
 * EnumPlatformObserver
 *
 * Touches related PaketRetur records when the platform name changes,
 * making them eligible for Google Sheets resync.
 *
 * Sheets column: F (Platform) — uses EnumPlatform.nama
 *
 * Edge cases handled:
 *   - Batched updates for large datasets (avoids table locks)
 *   - Only triggers on 'nama' field changes (wasChanged check)
 *   - Skips for irrelevant field changes (logo_url, slug, etc.)
 */

namespace App\Observers;

use App\Models\EnumPlatform;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class EnumPlatformObserver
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
     * Handle the EnumPlatform "updated" event.
     */
    public function updated(EnumPlatform $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        $affected = $this->touchRelatedPaketRetur($model);

        Log::info('EnumPlatformObserver: Touched PaketRetur records', [
            'enum_platform_id' => $model->id,
            'old_nama' => $model->getOriginal('nama'),
            'new_nama' => $model->getAttribute('nama'),
            'affected_records' => $affected,
        ]);
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(EnumPlatform $model): bool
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
     * platform through their DataResi relationship.
     *
     * Uses batched updates to avoid long table locks on large datasets.
     *
     * @return int Number of records affected
     */
    protected function touchRelatedPaketRetur(EnumPlatform $model): int
    {
        // Use addSecond() to ensure timestamp is always different
        $now = now()->addSecond();
        $totalAffected = 0;

        $paketIds = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->where('data_resi.platform_id', $model->id)
            ->whereIn('paket_retur.status', ['tahap2_completed', 'synced'])
            ->select('paket_retur.id')
            ->cursor();

        $ids = [];
        foreach ($paketIds as $row) {
            $ids[] = $row->id;

            if (count($ids) >= self::BATCH_SIZE) {
                $totalAffected += $this->touchBatch($ids, $now);
                $ids = [];
            }
        }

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
