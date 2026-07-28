<?php

/**
 * DataProdukObserver
 *
 * Touches the parent PaketRetur record when Sheets-relevant fields are modified,
 * making the paket eligible for Google Sheets resync.
 *
 * Sheets columns affected (Produk 1 through Produk N):
 *   - nama_produk_snapshot → product name in each slot
 *   - qty → number of slots the product fills
 *
 * Edge cases handled:
 *   - Only triggers on Sheets-relevant field changes (wasChanged check)
 *   - Skips for irrelevant field changes (catatan, harga_satuan_snapshot, etc.)
 *   - Uses query builder for mass update (not looping Eloquent saves)
 *   - Handles created, updated, and deleted events
 *
 * Sheets-relevant fields:
 *   - nama_produk_snapshot (product name displayed in sheet)
 *   - qty (quantity of units, expands to multiple slots)
 */

namespace App\Observers;

use App\Models\DataProduk;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class DataProdukObserver
{
    /**
     * Fields that appear in the Sheets mapping and require PaketRetur resync.
     * Changes to these fields affect the "Produk N" columns.
     */
    private const SYNC_RELEVANT_FIELDS = [
        'nama_produk_snapshot',
        'qty',
    ];

    /**
     * Handle the DataProduk "created" event.
     *
     * A new product line item always requires resync of the parent paket,
     * regardless of which fields are set.
     */
    public function created(DataProduk $model): void
    {
        $this->touchParentPaket($model, 'created');
    }

    /**
     * Handle the DataProduk "updated" event.
     */
    public function updated(DataProduk $model): void
    {
        // Only trigger on relevant field changes
        if (!$this->hasRelevantChanges($model)) {
            return;
        }

        $this->touchParentPaket($model, 'updated');
    }

    /**
     * Handle the DataProduk "deleted" event.
     *
     * Removing a product line item always requires resync of the parent paket.
     */
    public function deleted(DataProduk $model): void
    {
        $this->touchParentPaket($model, 'deleted');
    }

    /**
     * Check if any Sheets-relevant fields changed.
     */
    protected function hasRelevantChanges(DataProduk $model): bool
    {
        foreach (self::SYNC_RELEVANT_FIELDS as $field) {
            if ($model->wasChanged($field)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Touch the parent PaketRetur to make it eligible for resync.
     * Uses query builder for efficient mass update.
     *
     * @param DataProduk $model
     * @param string $event 'created', 'updated', or 'deleted'
     */
    protected function touchParentPaket(DataProduk $model, string $event): void
    {
        if (!$model->paket_retur_id) {
            return;
        }

        // Use query builder for mass update (efficient, no model events)
        // addSecond() ensures timestamp is always different from current time
        $affected = DB::table('paket_retur')
            ->where('id', $model->paket_retur_id)
            ->whereIn('status', ['tahap2_completed', 'synced'])
            ->update(['updated_at' => now()->addSecond()]);

        if ($affected > 0) {
            Log::info('DataProdukObserver: Touched PaketRetur', [
                'data_produk_id' => $model->id,
                'paket_retur_id' => $model->paket_retur_id,
                'event' => $event,
                'changed_fields' => $model->wasChanged() ? array_keys($model->getChanges()) : [],
                'affected_records' => $affected,
            ]);
        }
    }
}
