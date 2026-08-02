<?php

namespace App\Console\Commands;

use App\Models\PaketRetur;
use Illuminate\Console\Command;

/**
 * Backfill total_kerugian from ongkir_kerugian for existing paket_retur rows.
 *
 * After the formula change in PaketRetur::recomputeTotals(), total_kerugian
 * should contain only the ongkir_kerugian value (shipping cost loss), NOT the
 * sum of product losses + ongkir. This command applies that correction to
 * existing records.
 *
 * For each paket_retur row:
 *   1. Read ongkir_kerugian (may be null → defaults to 0)
 *   2. Write that value to total_kerugian
 *   3. Leave total_kerugian_produk and ongkir_kerugian untouched
 *
 * Usage:
 *   php artisan paket:backfill-totals              # live run
 *   php artisan paket:backfill-totals --dry-run    # preview only
 *
 * Safe to re-run: always overwrites total_kerugian to ongkir_kerugian (or 0).
 */
class BackfillPaketTotals extends Command
{
    protected $signature = 'paket:backfill-totals
                            {--dry-run : Preview what would be updated without making changes}';

    protected $description = 'Backfill total_kerugian from ongkir_kerugian for existing paket_retur rows';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');

        $this->info('=================================================');
        $this->info(' Backfill total_kerugian from ongkir_kerugian');
        $this->info('=================================================');

        if ($dryRun) {
            $this->warn('[DRY RUN] No changes will be made.');
            $this->newLine();
        }

        // Load all paket_retur records (no filter — always process all)
        $rows = PaketRetur::orderBy('id')->get();

        $totalRows = $rows->count();

        if ($totalRows === 0) {
            $this->info('No paket_retur records found.');
            return Command::SUCCESS;
        }

        $this->info("Found {$totalRows} paket_retur record(s).");
        $this->newLine();

        // Track statistics
        $stats = [
            'processed' => 0,
            'updated' => 0,
            'unchanged' => 0,
        ];

        // Per-row results for summary
        $results = [];

        // Process each row
        $bar = $this->output->createProgressBar($totalRows);
        $bar->start();

        foreach ($rows as $row) {
            $stats['processed']++;

            $oldValue = (float) $row->total_kerugian;
            $newValue = (float) ($row->ongkir_kerugian ?? 0);

            $results[] = [
                'id' => $row->id,
                'total_kerugian_before' => $oldValue,
                'ongkir_kerugian' => $row->ongkir_kerugian !== null ? (float) $row->ongkir_kerugian : null,
                'total_kerugian_after' => $newValue,
            ];

            if (abs($oldValue - $newValue) > 0.001) {
                $stats['updated']++;
            } else {
                $stats['unchanged']++;
            }

            // Update the row (if not dry-run)
            if (!$dryRun) {
                $row->total_kerugian = $newValue;
                $row->save();
            }

            $bar->advance();
        }

        $bar->finish();
        $this->newLine(2);

        // Print per-row summary
        $this->info('=================================================');
        $this->info(' PER-ROW RESULTS');
        $this->info('=================================================');
        $this->newLine();

        $tableRows = array_map(function ($r) {
            $wasChanged = abs($r['total_kerugian_before'] - $r['total_kerugian_after']) > 0.001;
            $ongkirDisplay = $r['ongkir_kerugian'] !== null
                ? number_format($r['ongkir_kerugian'], 2)
                : 'null';

            return [
                $r['id'],
                number_format($r['total_kerugian_before'], 2),
                $ongkirDisplay,
                number_format($r['total_kerugian_after'], 2),
                $wasChanged ? 'CHANGED' : 'unchanged',
            ];
        }, $results);

        $this->table(
            ['ID', 'total_kerugian (before)', 'ongkir_kerugian', 'total_kerugian (after)', 'Status'],
            $tableRows
        );

        $this->newLine();

        // Print final summary
        $this->info('=================================================');
        $this->info(' FINAL SUMMARY');
        $this->info('=================================================');
        $this->newLine();

        $this->table(
            ['Metric', 'Count'],
            [
                ['Total records processed', $stats['processed']],
                ['Records updated (value changed)', $stats['updated']],
                ['Records unchanged (already correct)', $stats['unchanged']],
            ]
        );

        $this->newLine();

        if ($dryRun) {
            $this->warn('[DRY RUN COMPLETE] No changes were made.');
            $this->info('Run without --dry-run to apply the changes.');
        } else {
            $this->info('Backfill complete!');
        }

        return Command::SUCCESS;
    }
}
