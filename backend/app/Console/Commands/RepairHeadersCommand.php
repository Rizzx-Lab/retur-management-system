<?php

namespace App\Console\Commands;

use App\Services\GoogleSheetsService;
use Illuminate\Console\Command;

/**
 * Artisan command to repair header rows on existing Google Sheets tabs.
 *
 * Existing tabs may have fewer than 35 columns (e.g., 15 or 23 columns).
 * This command detects missing "Produk N" headers and fills them in
 * without touching headers that already exist and match.
 *
 * Usage:
 *   php artisan sheets:repair-headers       # Repair headers on all tabs
 *   php artisan sheets:repair-headers --dry-run  # Preview without writing
 *
 * Idempotent — safe to run multiple times.
 */
class RepairHeadersCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'sheets:repair-headers
                            {--dry-run : Show what would be written without making API calls}';

    /**
     * The console command description.
     */
    protected $description = 'Repair header rows on existing Google Sheets tabs — fills in missing Produk columns';

    public function __construct()
    {
        parent::__construct();
    }

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');

        if ($dryRun) {
            $this->warn('DRY RUN — no changes will be written.');
        }

        $sheets = new GoogleSheetsService();

        // Check configuration
        try {
            $sheets->ensureConfigured();
        } catch (\RuntimeException $e) {
            $this->error('Google Sheets is not configured.');
            $this->line('');
            $this->line('Error: ' . $e->getMessage());
            $this->line('');
            $this->line('To fix this:');
            $this->line('  1. Set GOOGLE_SHEETS_CREDENTIALS_PATH in .env');
            $this->line('  2. Set GOOGLE_SHEETS_SPREADSHEET_ID in .env');
            $this->line('  3. Share your spreadsheet with the service account email');

            return Command::FAILURE;
        }

        $expectedHeaders = GoogleSheetsService::getHeaders();
        $expectedCount = count($expectedHeaders); // 35
        $this->line("Expected header count: {$expectedCount} columns (A–" . GoogleSheetsService::getColumnLetter($expectedCount) . ")");
        $this->line('');

        // List all tabs
        try {
            $tabs = $sheets->listSheets();
        } catch (\Throwable $e) {
            $this->error('Failed to list sheets: ' . $e->getMessage());
            return Command::FAILURE;
        }

        if (empty($tabs)) {
            $this->warn('No tabs found in the spreadsheet.');
            return Command::SUCCESS;
        }

        $this->info('Checking ' . count($tabs) . ' tab(s)...');
        $this->line('');

        $checked = 0;
        $alreadyCorrect = 0;
        $needsUpdate = 0;
        $updated = 0;
        $errors = 0;

        $progressBar = $this->output->createProgressBar(count($tabs));
        $progressBar->start();

        foreach ($tabs as $tabTitle) {
            $progressBar->advance();

            try {
                $current = $sheets->readHeaders($tabTitle);
                $result = $this->analyzeAndRepair($sheets, $tabTitle, $current, $expectedHeaders, $dryRun);

                $checked++;

                if ($result === 'correct') {
                    $alreadyCorrect++;
                } elseif ($result === 'would_update') {
                    $needsUpdate++;
                } elseif ($result === 'updated') {
                    $updated++;
                }
            } catch (\Throwable $e) {
                $errors++;
                $this->line('');
                $this->error("  ✗ {$tabTitle}: {$e->getMessage()}");
            }
        }

        $progressBar->finish();
        $this->line('');
        $this->line('');

        // Summary
        $this->info('Summary');
        $this->line(str_repeat('-', 50));
        $this->line("Tabs checked       : {$checked}");
        $this->line("Already correct    : {$alreadyCorrect}");
        $this->line("Needs update       : {$needsUpdate}");
        $this->line("Updated (real run) : {$updated}");
        $this->line("Errors              : {$errors}");

        if ($dryRun && $needsUpdate > 0) {
            $this->line('');
            $this->warn("Run without --dry-run to apply the {$needsUpdate} pending header repair(s).");
        }

        if ($errors > 0) {
            return Command::FAILURE;
        }

        return Command::SUCCESS;
    }

    /**
     * Analyze current headers and repair if needed.
     *
     * @param GoogleSheetsService $sheets
     * @param string              $tabTitle
     * @param array               $current     Current headers read from the sheet
     * @param array               $expected    Full expected headers (35 columns)
     * @param bool                $dryRun
     * @return string             'correct' | 'would_update' | 'updated'
     */
    private function analyzeAndRepair(
        GoogleSheetsService $sheets,
        string $tabTitle,
        array $current,
        array $expected,
        bool $dryRun
    ): string {
        $currentCount = count($current);
        $expectedCount = count($expected);

        // Identify which column indices differ (or are missing)
        $differingIndices = [];
        for ($i = 0; $i < $expectedCount; $i++) {
            $expectedHeader = $expected[$i];
            $currentHeader = $current[$i] ?? null;

            // Mark as needing update if: missing, empty, or different
            if ($currentHeader !== $expectedHeader) {
                $differingIndices[] = $i;
            }
        }

        if (empty($differingIndices)) {
            return 'correct';
        }

        $firstDiff = $differingIndices[0];          // 0-based
        $startCol  = $firstDiff + 1;                 // 1-based for writeHeaders()

        // Build the slice of values to write: expected value for each differing index
        $slice = [];
        for ($i = $firstDiff; $i < $expectedCount; $i++) {
            $slice[] = $expected[$i];
        }

        $firstColLetter = GoogleSheetsService::getColumnLetter($startCol);
        $lastColLetter  = GoogleSheetsService::getColumnLetter($expectedCount);
        $range = "{$firstColLetter}:{$lastColLetter}";

        // Human-readable list of what differs
        $diffDetails = implode(', ', array_map(
            fn($i) => GoogleSheetsService::getColumnLetter($i + 1) . '=' . $expected[$i],
            $differingIndices
        ));

        if ($dryRun) {
            $this->line('');
            $this->warn("  ⚠  {$tabTitle}:");
            $this->line("      Current columns : {$currentCount} ({$currentCount} headers)");
            $this->line("      Expected columns: {$expectedCount} (A–{$lastColLetter})");
            $this->line("      Write range      : {$range} (row 1)");
            $this->line("      Differing        : {$diffDetails}");
            return 'would_update';
        }

        // Real run: write only the missing/differing slice, starting at firstDiff
        $sheets->writeHeaders($tabTitle, 1, $slice, $startCol);

        $this->line('');
        $this->info("  ✓ {$tabTitle}: repaired headers at row 1, range {$range}");
        return 'updated';
    }
}
