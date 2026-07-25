<?php

namespace App\Console\Commands;

use App\Models\DataResi;
use App\Services\ResiScanService;
use Illuminate\Console\Command;

/**
 * Backfill nama_pelanggan_resolved for existing data_resi rows.
 *
 * This resolves the customer name (the non-store side of the resi label) using
 * the same brand-matching logic as resolveKotaPelanggan() in ResiScanService.
 *
 * For each data_resi row where nama_pelanggan_resolved IS NULL:
 *   1. Score nama_pengirim against all brands → find best match + confidence
 *   2. Score nama_penerima against all brands → find best match + confidence
 *   3. Pick the higher confidence → determine which side is the store
 *   4. Set nama_pelanggan_resolved to the NON-store side's name
 *
 * Usage:
 *   php artisan resi:backfill-customer-names        # live run
 *   php artisan resi:backfill-customer-names --dry-run  # preview only
 *
 * Safe to re-run: rows that already have nama_pelanggan_resolved set are skipped.
 */
class BackfillCustomerNames extends Command
{
    protected $signature = 'resi:backfill-customer-names
                            {--dry-run : Preview what would be updated without making changes}';

    protected $description = 'Backfill nama_pelanggan_resolved for existing data_resi rows using brand-matching logic';

    // Borderline threshold: warn for matches between 70-80% confidence
    private const BORDERLINE_MIN = 70;
    private const BORDERLINE_MAX = 80;

    public function handle(ResiScanService $resiScanService): int
    {
        $dryRun = (bool) $this->option('dry-run');

        $this->info('=================================================');
        $this->info(' Backfill nama_pelanggan_resolved');
        $this->info('=================================================');

        if ($dryRun) {
            $this->warn('[DRY RUN] No changes will be made.');
            $this->newLine();
        }

        // Find all rows that need backfilling
        $rowsToProcess = DataResi::whereNull('nama_pelanggan_resolved')
            ->orWhere('nama_pelanggan_resolved', '')
            ->orderBy('id')
            ->get();

        $totalRows = $rowsToProcess->count();

        if ($totalRows === 0) {
            $this->info('No rows need backfilling (all rows already have nama_pelanggan_resolved set).');
            return Command::SUCCESS;
        }

        $this->info("Found {$totalRows} row(s) needing backfill.");
        $this->newLine();

        // Track statistics
        $stats = [
            'processed' => 0,
            'resolved' => 0,
            'null' => 0,
            'borderline' => 0,
        ];

        // Per-row results for summary
        $results = [];

        // Process each row
        $bar = $this->output->createProgressBar($totalRows);
        $bar->start();

        foreach ($rowsToProcess as $row) {
            $stats['processed']++;

            // Resolve customer name using the service
            $resolution = $resiScanService->resolveCustomerName(
                $row->nama_pengirim,
                $row->nama_penerima
            );

            $customerName = $resolution['customer_name'];
            $confidence = $resolution['match_confidence'];
            $matchedSide = $resolution['matched_side'];

            // Check if borderline confidence
            $isBorderline = $confidence !== null
                && $confidence >= self::BORDERLINE_MIN
                && $confidence <= self::BORDERLINE_MAX;

            if ($isBorderline) {
                $stats['borderline']++;
            }

            // Record result
            $results[] = [
                'id' => $row->id,
                'nama_pengirim' => $row->nama_pengirim ?? '(empty)',
                'nama_penerima' => $row->nama_penerima ?? '(empty)',
                'customer_name' => $customerName,
                'confidence' => $confidence,
                'matched_side' => $matchedSide,
                'is_borderline' => $isBorderline,
            ];

            if ($customerName !== null) {
                $stats['resolved']++;
            } else {
                $stats['null']++;
            }

            // Update the row (if not dry-run)
            if (!$dryRun) {
                $row->nama_pelanggan_resolved = $customerName;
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
            $confidenceStr = $r['confidence'] !== null
                ? number_format($r['confidence'], 1) . '%'
                : 'N/A';

            $flag = '';
            if ($r['is_borderline']) {
                $flag = ' [BORDERLINE]';
            }

            return [
                $r['id'],
                $r['nama_pengirim'],
                $r['nama_penerima'],
                $r['customer_name'] ?? '(null)',
                $confidenceStr . $flag,
                $r['matched_side'] ?? 'none',
            ];
        }, $results);

        $this->table(
            ['ID', 'Nama Pengirim', 'Nama Penerima', 'Resolved Customer', 'Confidence', 'Matched Side'],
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
                ['Total rows processed', $stats['processed']],
                ['Successfully resolved (customer name set)', $stats['resolved']],
                ['No match found (stayed null)', $stats['null']],
                ['Borderline confidence (70-80%)', $stats['borderline']],
            ]
        );

        $this->newLine();

        if ($stats['borderline'] > 0) {
            $this->warn("⚠️  {$stats['borderline']} row(s) have borderline match confidence (70-80%).");
            $this->warn('   Please review these rows manually to verify the resolution is correct.');
            $this->newLine();
        }

        if ($dryRun) {
            $this->warn('[DRY RUN COMPLETE] No changes were made.');
            $this->info('Run without --dry-run to apply the changes.');
        } else {
            $this->info('✅ Backfill complete!');
        }

        return Command::SUCCESS;
    }
}
