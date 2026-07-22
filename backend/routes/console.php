<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Scheduled Tasks — Google Sheets Sync
|--------------------------------------------------------------------------
|
| Sync paket_retur records to Google Sheets every 15 minutes.
| This catches records that completed while the system was running.
| The on-demand endpoint (POST /api/dashboard/sync-sheets) is also available
| for immediate syncs from the Atasan dashboard.
|
| Per Prompt 8 analysis: 15-minute interval balances freshness vs API rate limits.
|
*/
Schedule::command('sync:sheets')
    ->everyFifteenMinutes()
    ->withoutOverlapping()
    ->runInBackground()
    ->appendOutputTo(storage_path('logs/sync-sheets.log'));

/*
|--------------------------------------------------------------------------
| Scheduled Tasks — Stale Draft Cleanup
|--------------------------------------------------------------------------
|
| Delete paket_retur rows stuck in 'draft' (created by abandoned OCR sessions)
| that are older than 1 hour. These represent workers who scanned a resi
| but never completed Tahap 1 (e.g. connection lost, app closed, session
| abandoned) — the row should not persist as a phantom "Tahap 1 pending" entry.
|
| Cascade deletes on FKs handle data_resi + data_produk automatically.
| Runs every 15 minutes so stuck drafts persist for at most ~15 minutes.
|
*/
Schedule::command('paket:cleanup-stale-drafts --hours=1')
    ->everyFifteenMinutes()
    ->withoutOverlapping()
    ->appendOutputTo(storage_path('logs/cleanup-stale-drafts.log'));
