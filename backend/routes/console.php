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
