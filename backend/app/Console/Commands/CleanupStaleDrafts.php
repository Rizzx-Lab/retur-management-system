<?php

namespace App\Console\Commands;

use App\Models\PaketRetur;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Delete paket_retur rows that were created but never completed (stuck in 'draft').
 *
 * These are created when a worker scans a resi (OCR runs, data extracted) but then
 * abandons the session before pressing "Simpan & Lanjut ke Scan Produk" — e.g. app
 * crash, connection loss, or deliberate abandonment. The row persists indefinitely,
 * polluting admin lists as "Tahap 1 pending".
 *
 * Cascade deletes are configured on the FKs:
 *   - data_resi.paket_retur_id  → onDelete('cascade')
 *   - data_produk.paket_retur_id → onDelete('cascade')
 * So deleting the paket_retur row automatically removes its data_resi and data_produk
 * children — no manual cleanup of those tables is needed.
 *
 * Usage:
 *   php artisan paket:cleanup-stale-drafts        # live run
 *   php artisan paket:cleanup-stale-drafts --dry-run  # preview what would be deleted
 */
class CleanupStaleDrafts extends Command
{
    protected $signature = 'paket:cleanup-stale-drafts
                            {--hours=1 : Delete drafts older than this many hours (default: 1) }
                            {--dry-run : Log what would be deleted without actually deleting}';

    protected $description = 'Delete paket_retur rows stuck in draft status older than N hours';

    public function handle(): int
    {
        $hours = (int) $this->option('hours');
        $dryRun = (bool) $this->option('dry-run');

        if ($hours < 1) {
            $this->error('Hours must be at least 1.');
            return Command::FAILURE;
        }

        $cutoff = now()->subHours($hours);

        $staleDrafts = PaketRetur::where('status', PaketRetur::STATUS_DRAFT)
            ->where('tanggal', '<', $cutoff)
            ->with('dataResi') // eager-load for the log message
            ->orderBy('tanggal')
            ->get();

        $count = $staleDrafts->count();

        if ($count === 0) {
            $this->info("No stale draft pakets found (older than {$hours}h, cutoff: {$cutoff->toDateTimeString()}).");
            return Command::SUCCESS;
        }

        $this->info("Found {$count} stale draft paket(s) older than {$hours}h (cutoff: {$cutoff->toDateTimeString()}).");

        // Render a table of what would be/is deleted
        $tableRows = $staleDrafts->map(fn ($p) => [
            $p->id,
            $p->tanggal->toDateTimeString(),
            $p->dataResi?->nomor_resi ?? '(no resi data)',
            $p->dataResi?->brand?->nama ?? '—',
        ])->toArray();

        $this->table(
            ['ID', 'Tanggal Dibuat', 'Nomor Resi', 'Brand'],
            $tableRows
        );

        if ($dryRun) {
            $ids = $staleDrafts->pluck('id')->join(', ');
            $this->warn('[DRY RUN] No rows were deleted.');
            Log::info("[DRY RUN] paket:cleanup-stale-drafts would delete {$count} draft paket(s): {$ids}");
            return Command::SUCCESS;
        }

        // Collect IDs before deleting (model events fire on each delete)
        $ids = $staleDrafts->pluck('id')->all();
        $idList = implode(', ', $ids);

        DB::transaction(function () use ($staleDrafts) {
            foreach ($staleDrafts as $paket) {
                $paket->delete(); // cascade deletes data_resi + data_produk
            }
        });

        $this->info("Deleted {$count} stale draft paket(s): {$idList}");
        Log::info("[paket:cleanup-stale-drafts] Deleted {$count} stale draft paket(s). IDs: {$idList}");

        return Command::SUCCESS;
    }
}
