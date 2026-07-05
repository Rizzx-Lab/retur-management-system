<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaketRetur;
use Illuminate\Http\JsonResponse;
use Carbon\Carbon;

/**
 * StatsController
 *
 * Provides worker statistics for the ProgressIndicator component.
 * GET /api/stats/worker
 *
 * Returns daily, weekly, and monthly package counts for the current worker.
 * Currently unauthenticated — worker identification via header or default to all workers.
 */
class StatsController extends Controller
{
    /**
     * GET /api/stats/worker
     *
     * Returns package counts for today, this week, and this month.
     * Currently returns counts for all workers (auth not yet implemented).
     */
    public function workerStats(): JsonResponse
    {
        $now = Carbon::now('Asia/Jakarta');

        // For now, count all workers' packages
        // Auth will be added in a later prompt
        $stats = [
            'hari_ini' => PaketRetur::whereDate('tanggal', $now->toDateString())->count(),
            'minggu_ini' => PaketRetur::whereBetween('tanggal', [
                $now->startOfWeek(),
                $now->endOfWeek(),
            ])->count(),
            'bulan_ini' => PaketRetur::whereYear('tanggal', $now->year)
                ->whereMonth('tanggal', $now->month)
                ->count(),
        ];

        return response()->json($stats);
    }
}
