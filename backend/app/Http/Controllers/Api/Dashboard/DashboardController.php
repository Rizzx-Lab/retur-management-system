<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Services\DashboardAnalyticsService;
use App\Services\GoogleSheetsService;
use App\Services\GoogleSheetsSyncService;
use App\Services\SheetsSyncOrchestrator;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * DashboardController - Atasan Dashboard Analytics
 *
 * Provides analytics data for the Atasan web dashboard:
 *   - Kerugian trend over time (line chart)
 *   - Platform distribution (bar chart)
 *   - Top returning customers (table)
 *   - All-time summary totals
 *
 * Per context.md Section 4: Atasan role features
 * Per context.md Section 3: "Dashboard atasan... grafik kerugian, distribusi platform,
 * frekuensi retur per pelanggan, kelola data master, kontrol akses user"
 *
 * NOTE: Authentication is not yet implemented. These endpoints are open to all.
 * Auth middleware will be added in a future auth prompt (see Section 11 gap).
 *
 * @see PLANNING.md PROMPT 7 analysis for API contract
 */
class DashboardController extends Controller
{
    public function __construct(
        private DashboardAnalyticsService $analyticsService,
        private GoogleSheetsService $sheetsService,
        private GoogleSheetsSyncService $syncService,
        private SheetsSyncOrchestrator $orchestrator
    ) {}

    /**
     * GET /api/dashboard/kerugian-trend
     *
     * Kerugian trend over time for line chart visualization.
     *
     * Query params:
     *   - period: 'daily' | 'weekly' | 'monthly' (default: 'monthly')
     *   - from: YYYY-MM-DD (default: 30 days ago)
     *   - to: YYYY-MM-DD (default: today)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function kerugianTrend(Request $request): JsonResponse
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

        $result = $this->analyticsService->getKerugianTrend($period, $from, $to);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/platform-distribution
     *
     * Breakdown of retur volume and kerugian by platform.
     * Returns platform_id, platform_nama, paket_count, total_kerugian.
     *
     * Query params:
     *   - period: 'daily'|'weekly'|'monthly' (default: 'monthly')
     *
     * @return JsonResponse
     */
    public function platformDistribution(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        $validPeriods = ['daily', 'weekly', 'monthly'];
        if (!in_array($period, $validPeriods, true)) {
            $period = 'monthly';
        }

        $result = $this->analyticsService->getPlatformDistribution($period);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/ekspedisi-distribution
     *
     * Breakdown of retur volume and trend by ekspedisi.
     * Mirrors platformDistribution() but scoped by ekspedisi_id.
     *
     * Query params:
     *   - period: 'daily'|'weekly'|'monthly' (default: 'monthly')
     *
     * @return JsonResponse
     */
    public function ekspedisiDistribution(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $result = $this->analyticsService->getEkspedisiDistribution($period);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/top-customers
     *
     * Top N returning customers by nama_pelanggan.
     *
     * NOTE: nama_pelanggan is free-text from OCR/manual input.
     * Aggregation is on exact match (case-insensitive, trimmed).
     * Near-duplicates (e.g., "Siti" vs "Siti Rahayu") are NOT grouped.
     * See getTopCustomers() in DashboardAnalyticsService for limitation note.
     *
     * Query params:
     *   - limit: int (default: 10, max: 100)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function topCustomers(Request $request): JsonResponse
    {
        $limit = (int) $request->query('limit', 10);
        $limit = max(1, min(100, $limit)); // Clamp to 1-100

        $result = $this->analyticsService->getTopCustomers($limit);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/summary
     *
     * Period-scoped totals for dashboard overview cards.
     *
     * Query params:
     *   - period: 'daily' | 'weekly' | 'monthly' | 'custom' (default: 'monthly')
     *   - from:   YYYY-MM-DD  — required when period=custom
     *   - to:     YYYY-MM-DD  — required when period=custom
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function summary(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly', 'custom'])) {
            $period = 'monthly';
        }

        $from = $request->query('from')
            ? Carbon::parse($request->query('from'))->startOfDay()
            : null;
        $to = $request->query('to')
            ? Carbon::parse($request->query('to'))->endOfDay()
            : null;

        $result = $this->analyticsService->getSummary($period, $from, $to);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * POST /api/dashboard/sync-sheets
     *
     * On-demand trigger to sync all eligible paket_retur records to Google Sheets.
     *
     * Response when not configured:
     *   { "success": false, "not_configured": true, "message": "..." }
     *
     * Response on success:
     *   { "success": true, "total_eligible": N, "synced_count": M, "failed_count": F }
     *
     * @return JsonResponse
     */
    public function syncSheets(): JsonResponse
    {
        // Check configuration first
        try {
            $this->sheetsService->ensureConfigured();
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'not_configured' => true,
                'message' => 'Google Sheets is not configured. ' .
                             'Please add your service-account credentials to continue.',
                'detail' => $e->getMessage(),
            ], 503);
        }

        $report = $this->orchestrator->runSync();

        if ($report->notConfigured) {
            return response()->json([
                'success' => false,
                'not_configured' => true,
                'message' => 'Google Sheets is not configured.',
                'detail' => $report->notConfiguredMessage,
            ], 503);
        }

        $statusCode = $report->isFullySuccessful() ? 200 : 207; // 207 = Multi-Status if partial failure

        return response()->json($report->toArray(), $statusCode);
    }

    /**
     * GET /api/dashboard/sync-status
     *
     * Return current sync eligibility stats (no API calls made).
     * Used by the dashboard to show "N records pending sync" without triggering a sync.
     *
     * Response:
     *   {
     *     "eligible_now": 5,
     *     "never_synced": 3,
     *     "needs_resync": 2,
     *     "last_synced_at": "2026-07-04T12:00:00+07:00",
     *     "sheets_configured": true
     *   }
     *
     * @return JsonResponse
     */
    public function syncStatus(): JsonResponse
    {
        $stats = $this->orchestrator->getSyncStats();

        $sheetsConfigured = false;
        try {
            $this->sheetsService->ensureConfigured();
            $sheetsConfigured = true;
        } catch (\RuntimeException $e) {
            // Not configured
        }

        return response()->json([
            'success' => true,
            'sheets_configured' => $sheetsConfigured,
            ...$stats,
        ]);
    }

    /**
     * GET /api/dashboard/platform/{id}/detail
     *
     * Detailed stats for a single platform including:
     *   - Platform info (nama, logo, etc.)
     *   - Stats (total_paket, total_kerugian, avg_per_hari, trend)
     *   - Trend data for chart (filterable by period)
     *
     * @param Request $request
     * @param int $id Platform ID
     * @return JsonResponse
     */
    public function platformDetail(Request $request, int $id): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $result = $this->analyticsService->getPlatformDetail($id, $period);

        if ($result['platform'] === null) {
            return response()->json([
                'success' => false,
                'message' => 'Platform tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/ekspedisi/{id}/detail
     *
     * Detailed stats for a single ekspedisi including:
     *   - Ekspedisi info (nama, slug)
     *   - Stats (total_paket, total_kerugian, avg_per_hari, trend)
     *   - Trend data for chart (filterable by period)
     *
     * @param Request $request
     * @param int $id Ekspedisi ID
     * @return JsonResponse
     */
    public function ekspedisiDetail(Request $request, int $id): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $result = $this->analyticsService->getEkspedisiDetail($id, $period);

        if ($result['ekspedisi'] === null) {
            return response()->json([
                'success' => false,
                'message' => 'Ekspedisi tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/pelanggan-list
     *
     * Paginated list of customers (pelanggan) with return stats.
     * Groups by nama_pelanggan_resolved (with legacy fallback to nama_pelanggan).
     *
     * Query params:
     *   - period: 'daily'|'weekly'|'monthly' (default: 'monthly')
     *   - search: string (optional, partial name match)
     *   - page: int (default: 1)
     *   - per_page: int (default: 20)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function pelangganList(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $search = $request->query('search');
        $page = (int) $request->query('page', 1);
        $perPage = (int) $request->query('per_page', 20);

        // Clamp values
        $page = max(1, $page);
        $perPage = max(1, min(100, $perPage));

        $result = $this->analyticsService->getPelangganList($period, $search, $page, $perPage);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/pelanggan/{name}/detail
     *
     * Detailed stats and paket list for a single customer.
     *
     * @param Request $request
     * @param string $name URL-encoded customer name (may include "(legacy)" suffix)
     * @return JsonResponse
     */
    public function pelangganDetail(Request $request, string $name): JsonResponse
    {
        // URL decode the name (Laravel does this automatically, but be explicit)
        $customerName = urldecode($name);

        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $page = (int) $request->query('page', 1);
        $perPage = (int) $request->query('per_page', 20);

        // Clamp values
        $page = max(1, $page);
        $perPage = max(1, min(100, $perPage));

        $result = $this->analyticsService->getPelangganDetail($customerName, $period, $page, $perPage);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

    /**
     * GET /api/dashboard/kota-distribution
     *
     * City (kota) distribution of returns, grouped by kota_pelanggan.
     * Case-insensitive normalization handles inconsistent casing.
     * Null kota_pelanggan rows are returned as "Kota Tidak Diketahui" bucket.
     *
     * Query params:
     *   - period: 'daily'|'weekly'|'monthly' (default: 'monthly')
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function kotaDistribution(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');
        if (!in_array($period, ['daily', 'weekly', 'monthly'])) {
            $period = 'monthly';
        }

        $result = $this->analyticsService->getKotaDistribution($period);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }
}


    /**
     * GET /api/dashboard/unresolved-ongkir-kota
     *
     * Returns packages with ongkir_unresolved = true (kota_pelanggan known but
     * no match in master_harga_ongkir_kota), grouped by unresolved city name.
     * Used by the "Ongkir Belum Diketahui" section on the Kota & Ongkir page.
     */
    public function unresolvedOngkirKota(Request $request): JsonResponse
    {
        $period = $request->query('period', 'monthly');

        $result = $this->analyticsService->getUnresolvedOngkirKota($period);

        return response()->json([
            'success' => true,
            ...$result,
        ]);
    }

