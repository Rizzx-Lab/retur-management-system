<?php

namespace App\Console\Commands;

use App\Services\GoogleSheetsService;
use App\Services\GoogleSheetsSyncService;
use App\Services\SheetsSyncOrchestrator;
use Illuminate\Console\Command;

/**
 * Artisan command to sync paket_retur records to Google Sheets.
 *
 * Usage:
 *   php artisan sync:sheets           # Run full sync
 *   php artisan sync:sheets --dry-run # Preview what would be synced
 *
 * Scheduled automatically every 15 minutes via routes/console.php.
 */
class SyncSheetsCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'sync:sheets
                            {--dry-run : Preview records that would be synced without making API calls}';

    /**
     * The console command description.
     */
    protected $description = 'Sync completed paket_retur records to Google Sheets';

    public function __construct()
    {
        parent::__construct();
    }

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $dryRun = $this->option('dry-run');

        if ($dryRun) {
            $this->info('Running in dry-run mode — no API calls will be made.');
        }

        $sheets = new GoogleSheetsService();
        $syncService = new GoogleSheetsSyncService($sheets);
        $orchestrator = new SheetsSyncOrchestrator($syncService);

        // Check configuration first
        try {
            $sheets->ensureConfigured();
        } catch (\RuntimeException $e) {
            $this->error('Google Sheets is not configured.');
            $this->line('');
            $this->line('Error: ' . $e->getMessage());
            $this->line('');
            $this->line('To fix this:');
            $this->line('  1. Create a Google Cloud service account at https://console.cloud.google.com');
            $this->line('  2. Download the JSON key file');
            $this->line('  3. Place it somewhere accessible (e.g., storage/app/credentials/sheets.json)');
            $this->line('  4. Set GOOGLE_SHEETS_CREDENTIALS_PATH=/path/to/credentials.json in .env');
            $this->line('  5. Set GOOGLE_SHEETS_SPREADSHEET_ID=your_id in .env');
            $this->line('  6. Share your spreadsheet with the service account email');
            $this->line('');

            return Command::FAILURE;
        }

        if ($dryRun) {
            $report = $orchestrator->runDryRun();
        } else {
            $report = $orchestrator->runSync();
        }

        // Render report
        $this->line('');
        $this->info("Sync Report");
        $this->line(str_repeat('-', 50));
        $this->line("Eligible records : {$report->totalEligible}");

        if ($report->notConfigured) {
            $this->error("Sheets not configured — aborting.");
            return Command::FAILURE;
        }

        if ($report->totalEligible === 0) {
            $this->warn('No records need syncing. All caught up!');
            return Command::SUCCESS;
        }

        $this->line("Synced successfully : {$report->syncedCount}");
        $this->line("Failed              : {$report->failedCount}");

        if ($report->failedCount > 0) {
            $this->line('');
            $this->error('Failed records:');
            foreach ($report->results as $paketId => $result) {
                if (!($result['success'] ?? false)) {
                    $error = $result['error'] ?? 'Unknown error';
                    $this->line("  - {$paketId}: {$error}");
                }
            }
        }

        $this->line('');
        if ($report->failedCount === 0) {
            $this->info('All records synced successfully.');
            return Command::SUCCESS;
        } else {
            $this->warn("Sync completed with {$report->failedCount} failure(s). Check logs for details.");
            return Command::FAILURE;
        }
    }
}
