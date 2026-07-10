<?php

/**
 * SheetsSyncOrchestrator
 *
 * Business logic for syncing paket_retur records to Google Sheets.
 *
 * Responsibilities:
 *   - Query eligible records (tahap2_completed or synced, not yet synced or updated since last sync)
 *   - Map PaketRetur + DataResi + DataProduk to a sheet row
 *   - Call GoogleSheetsSyncService to sync each record
 *   - Update sheets_row_id and synced_at on success
 *   - Track and report sync results
 *
 * This service is "pure" — it doesn't care HOW the sync is triggered
 * (scheduled command vs. on-demand HTTP endpoint).
 */

namespace App\Services;

use App\Models\PaketRetur;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class SheetsSyncOrchestrator
{
    private GoogleSheetsSyncService $syncService;

    public function __construct(GoogleSheetsSyncService $syncService)
    {
        $this->syncService = $syncService;
    }

    /**
     * Run a full sync: find eligible records, sync each, update state.
     *
     * @return SyncReport Summary of what was synced/failed/skipped
     */
    public function runSync(): SyncReport
    {
        $report = new SyncReport();

        // Check if Sheets is configured before querying DB
        try {
            $this->syncService->getSheetsService()->ensureConfigured();
        } catch (\RuntimeException $e) {
            Log::warning('SheetsSyncOrchestrator: Sheets not configured', [
                'message' => $e->getMessage(),
            ]);
            $report->notConfigured = true;
            $report->notConfiguredMessage = $e->getMessage();
            return $report;
        }

        $eligible = $this->getEligibleRecords();
        $report->totalEligible = $eligible->count();

        foreach ($eligible as $paket) {
            $result = $this->syncRecord($paket);
            $report->addResult($paket->id, $result);
        }

        return $report;
    }

    /**
     * Run a dry-run: same as runSync but don't actually call the Sheets API.
     *
     * @return SyncReport
     */
    public function runDryRun(): SyncReport
    {
        $report = new SyncReport();

        $eligible = $this->getEligibleRecords();
        $report->totalEligible = $eligible->count();

        foreach ($eligible as $paket) {
            $rowData = $this->mapToRow($paket);
            $sheetTitle = $this->syncService->getMonthTabKey($paket->tanggal);

            $report->addResult($paket->id, new SyncResult(true, 0, $sheetTitle));
        }

        return $report;
    }

    /**
     * Get records eligible for sync.
     *
     * Eligible = paket with:
     *   - status = 'tahap2_completed' OR status = 'synced'
     *   - has data_resi (Tahap 1 complete)
     *   - AND either:
     *       - sheets_row_id IS NULL (never synced), OR
     *       - updated_at > synced_at (modified since last sync)
     *
     * @return Collection<PaketRetur>
     */
    public function getEligibleRecords(): Collection
    {
        return PaketRetur::query()
            ->with([
                'dataResi',
                'dataResi.jenisShipping',
                'dataResi.ekspedisi',
                'dataResi.brand',
                'dataResi.platform',
                'tabelKode',
                'workerTahap1',
                'workerTahap2',
                'dataProduk',
            ])
            ->where(function ($q) {
                $q->where('status', PaketRetur::STATUS_TAHAP2_COMPLETED)
                  ->orWhere('status', PaketRetur::STATUS_SYNCED);
            })
            ->whereHas('dataResi')
            ->where(function ($q) {
                // Never synced OR updated since last sync
                $q->whereNull('sheets_row_id')
                  ->orWhereRaw('updated_at > synced_at');
            })
            ->orderBy('tanggal')
            ->get();
    }

    /**
     * Sync a single record to Sheets.
     *
     * @param PaketRetur $paket
     * @return SyncResult
     */
    public function syncRecord(PaketRetur $paket): SyncResult
    {
        $sheetTitle = $this->syncService->getMonthTabKey($paket->tanggal);
        $rowData = $this->mapToRow($paket);
        $existingSheetsRowId = $paket->sheets_row_id;

        $result = $this->syncService->syncRow($sheetTitle, $rowData, $existingSheetsRowId);

        if ($result->success) {
            // Build the new sheets_row_id
            $newSheetsRowId = $this->syncService->buildSheetsRowId(
                $result->sheetTitle,
                $result->rowNumber
            );

            // Update the record in DB
            $paket->update([
                'sheets_row_id' => $newSheetsRowId,
                'synced_at' => Carbon::now(),
                'status' => PaketRetur::STATUS_SYNCED,
            ]);

            Log::info('SheetsSyncOrchestrator: Synced record', [
                'paket_id' => $paket->id,
                'sheets_row_id' => $newSheetsRowId,
            ]);
        }

        return $result;
    }

    /**
     * Map a PaketRetur record to a sheet row (15 columns).
     *
     * Column order (matches HEADERS in GoogleSheetsService):
     *  A: Tanggal
     *  B: No. Resi
     *  C: Kode Transit
     *  D: Jenis Shipping
     *  E: Ekspedisi
     *  F: Platform
     *  G: Brand
     *  H: Kode Toko
     *  I: Nama Pelanggan
     *  J: Kota
     *  K: Total Kerugian
     *  L: Worker Tahap 1
     *  M: Worker Tahap 2
     *  N: Tahap 1 Selesai
     *  O: Tahap 2 Selesai
     *
     * @param PaketRetur $paket
     * @return array 15-element array of values
     */
    public function mapToRow(PaketRetur $paket): array
    {
        $resi = $paket->dataResi;

        // Helper: safely get relation value
        $relVal = fn($relation, $field = 'nama') => $relation ? ($relation->{$field} ?? null) : null;

        return [
            // A: Tanggal (date only)
            $paket->tanggal ? Carbon::parse($paket->tanggal)->format('Y-m-d') : '',

            // B: No. Resi
            $resi ? ($resi->nomor_resi ?? '') : '',

            // C: Kode Transit
            $resi ? ($resi->kode_transit ?? '') : '',

            // D: Jenis Shipping
            $relVal($resi?->jenisShipping),

            // E: Ekspedisi
            $relVal($resi?->ekspedisi),

            // F: Platform
            $relVal($resi?->platform),

            // G: Brand
            $relVal($resi?->brand),

            // H: Kode Toko
            $paket->tabelKode ? ($paket->tabelKode->kode_toko ?? '') : '',

            // I: Nama Pelanggan
            // Uses nama_pengirim as the customer name (legacy field — sender = customer)
            $resi ? ($resi->nama_pelanggan ?? $resi->nama_pengirim ?? '') : '',

            // J: Kota
            // DOWNSTREAM READ TARGET: kota_pelanggan is the resolved customer city.
            // This replaced alamat_kota (sender city only) as the single canonical field.
            // Fallback to alamat_kota for pre-migration records that have no kota_pelanggan.
            $resi ? ($resi->kota_pelanggan ?? $resi->alamat_kota ?? '') : '',

            // K: Total Kerugian
            $paket->total_kerugian
                ? number_format((float) $paket->total_kerugian, 0, '.', '')
                : '0',

            // L: Worker Tahap 1
            $paket->workerTahap1 ? ($paket->workerTahap1->name ?? '') : '',

            // M: Worker Tahap 2
            $paket->workerTahap2 ? ($paket->workerTahap2->name ?? '') : '',

            // N: Tahap 1 Selesai
            $paket->tahap1_completed_at
                ? Carbon::parse($paket->tahap1_completed_at)->format('Y-m-d H:i')
                : '',

            // O: Tahap 2 Selesai
            $paket->tahap2_completed_at
                ? Carbon::parse($paket->tahap2_completed_at)->format('Y-m-d H:i')
                : '',
        ];
    }

    /**
     * Get a summary of sync-eligible record counts by status.
     *
     * @return array
     */
    public function getSyncStats(): array
    {
        return [
            'eligible_now' => $this->getEligibleRecords()->count(),
            'never_synced' => \App\Models\PaketRetur::query()
                ->where(function ($q) {
                    $q->where('status', \App\Models\PaketRetur::STATUS_TAHAP2_COMPLETED)
                      ->orWhere('status', \App\Models\PaketRetur::STATUS_SYNCED);
                })
                ->whereHas('dataResi')
                ->whereNull('sheets_row_id')
                ->count(),
            'needs_resync' => \App\Models\PaketRetur::query()
                ->where('status', \App\Models\PaketRetur::STATUS_SYNCED)
                ->whereNotNull('sheets_row_id')
                ->whereRaw('updated_at > synced_at')
                ->count(),
            'last_synced_at' => \App\Models\PaketRetur::query()
                ->whereNotNull('synced_at')
                ->max('synced_at'),
        ];
    }
}
