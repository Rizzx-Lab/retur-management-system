<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Services\BrandPerformanceService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * BrandPerformanceController - Brand Performance Report API
 *
 * Menyediakan data untuk halaman Laporan Performansi Brand:
 *   - Summary metrics (total paket, total kerugian, avg/paket, trend)
 *   - Top brand chart data
 *   - Breakdown ekspedisi
 *   - Detail per brand dengan breakdown platform & ekspedisi
 *
 * Semua data di-query dari paket_retur, data_resi, dan enum tables.
 * Hanya menghitung paket dengan status tahap2_completed atau synced.
 */
class BrandPerformanceController extends Controller
{
    public function __construct(
        private BrandPerformanceService $brandPerformanceService
    ) {}

    /**
     * GET /api/dashboard/brand-performance
     *
     * Ambil semua data performansi brand untuk dashboard report.
     *
     * Query params:
     *   - period: 'daily' | 'weekly' | 'monthly' (default: 'monthly')
     *   - from: YYYY-MM-DD (default: 30 days ago)
     *   - to: YYYY-MM-DD (default: today)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $from = $request->query('from')
            ? Carbon::parse($request->query('from'))->startOfDay()
            : null;
        $to = $request->query('to')
            ? Carbon::parse($request->query('to'))->endOfDay()
            : null;

        $result = $this->brandPerformanceService->getBrandPerformance($period, $from, $to);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/brand-performance/history
     *
     * Ambil data historis performansi brand untuk halaman perbandingan historis.
     *
     * Query params:
     *   - from: YYYY-MM-DD (default: earliest available data)
     *   - to: YYYY-MM-DD (default: today)
     *   - brand_id: integer (optional, filter ke brand tertentu)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function historical(Request $request): JsonResponse
    {
        $from = $request->query('from')
            ? Carbon::parse($request->query('from'))->startOfDay()
            : null;
        $to = $request->query('to')
            ? Carbon::parse($request->query('to'))->endOfDay()
            : null;
        $brandId = $request->query('brand_id')
            ? (int) $request->query('brand_id')
            : null;

        $result = $this->brandPerformanceService->getHistoricalTrend($from, $to, $brandId);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }
}
