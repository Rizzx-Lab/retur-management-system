<?php

namespace App\Services;

use App\Models\PaketRetur;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * DashboardAnalyticsService - Aggregation logic for Atasan dashboard.
 *
 * Handles:
 *   - Kerugian trend over time (daily/weekly/monthly)
 *   - Platform distribution (retur count + kerugian per platform)
 *   - Top returning customers (by nama_pelanggan)
 *   - All-time summary totals
 *
 * Uses PHP-side aggregation for database-agnostic compatibility
 * (works with both MySQL and SQLite for testing).
 *
 * Per context.md Section 4: Atasan dashboard features
 */
class DashboardAnalyticsService
{
    /**
     * Get kerugian trend over time.
     *
     * @param string $period 'daily' | 'weekly' | 'monthly'
     * @param Carbon|null $from Start date (default: 30 days ago)
     * @param Carbon|null $to End date (default: today)
     * @return array{period: string, data: array, from: string, to: string}
     */
    public function getKerugianTrend(
        string $period = 'monthly',
        ?Carbon $from = null,
        ?Carbon $to = null
    ): array {
        $from = $from ?? Carbon::now('Asia/Jakarta')->subDays(30)->startOfDay();
        $to = $to ?? Carbon::now('Asia/Jakarta')->endOfDay();

        $pakets = PaketRetur::whereIn('status', [
            PaketRetur::STATUS_TAHAP2_COMPLETED,
            PaketRetur::STATUS_SYNCED,
        ])
            ->whereBetween('tanggal', [$from, $to])
            ->get(['id', 'tanggal', 'total_kerugian']);

        $grouped = [];
        foreach ($pakets as $paket) {
            $tanggal = $paket->tanggal instanceof Carbon
                ? $paket->tanggal
                : Carbon::parse($paket->tanggal);

            $key = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => $tanggal->startOfWeek()->toDateString(),
                'monthly' => $tanggal->format('Y-m'),
                default => $tanggal->format('Y-m'),
            };

            $label = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => $tanggal->startOfWeek()->toDateString(),
                'monthly' => $tanggal->format('M Y'),
                default => $tanggal->format('M Y'),
            };

            if (!isset($grouped[$key])) {
                $grouped[$key] = [
                    'period_label' => $label,
                    'paket_count' => 0,
                    'total_kerugian' => 0.0,
                ];
            }

            $grouped[$key]['paket_count']++;
            $grouped[$key]['total_kerugian'] += (float) ($paket->total_kerugian ?? 0);
        }

        ksort($grouped);
        $data = array_values($grouped);

        return [
            'period' => $period,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'data' => $data,
        ];
    }

    /**
     * Get platform distribution - retur count and kerugian per platform.
     *
     * Uses paket_retur.total_kerugian (already computed at Tahap 2 finalization)
     * for consistency with getKerugianTrend(), getTopCustomers(), and getSummary().
     * Does NOT sum data_produk.kerugian_per_baris directly, to avoid row-multiplication
     * from the join and to stay consistent with the single source of truth per paket.
     *
     * @param  string  $period  'daily'|'weekly'|'monthly' — affects date range
     * @return array{data: array, total_paket: int, total_kerugian: float}
     */
    public function getPlatformDistribution(string $period = 'monthly'): array
    {
        $now = Carbon::now('Asia/Jakarta');

        // Determine date ranges based on period
        [$currentStart, $currentEnd, $prevStart, $prevEnd] = match ($period) {
            'daily' => [
                $now->copy()->subDays(6)->startOfDay(),
                $now->copy()->endOfDay(),
                $now->copy()->subDays(13)->startOfDay(),
                $now->copy()->subDays(7)->endOfDay(),
            ],
            'weekly' => [
                $now->copy()->subWeeks(3)->startOfWeek(),
                $now->copy()->endOfWeek(),
                $now->copy()->subWeeks(7)->startOfWeek(),
                $now->copy()->subWeeks(4)->endOfWeek(),
            ],
            default => [   // monthly
                $now->copy()->startOfMonth(),
                $now->copy()->endOfMonth(),
                $now->copy()->subMonth()->startOfMonth(),
                $now->copy()->subMonth()->endOfMonth(),
            ],
        };

        // Get current period data per platform
        $currentData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->join('enum_platform', 'data_resi.platform_id', '=', 'enum_platform.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('enum_platform.id as platform_id')
            ->selectRaw('enum_platform.nama as platform_nama')
            ->selectRaw('enum_platform.slug as platform_slug')
            ->selectRaw('enum_platform.logo_url as platform_logo_url')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->groupBy('enum_platform.id', 'enum_platform.nama', 'enum_platform.slug', 'enum_platform.logo_url')
            ->get()
            ->keyBy('platform_id')
            ->toArray();

        // Get previous period data per platform
        $previousData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$prevStart, $prevEnd])
            ->selectRaw('data_resi.platform_id')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('data_resi.platform_id')
            ->get()
            ->keyBy('platform_id')
            ->toArray();

        // Combine and calculate trends
        $data = [];
        foreach ($currentData as $platformId => $row) {
            $prevCount = (int) ($previousData[$platformId]->paket_count ?? 0);
            $currentCount = (int) $row->paket_count;

            // Calculate trend percentage
            $trendPercentage = 0.0;
            $trendDirection = 'stable';
            if ($prevCount > 0) {
                $trendPercentage = round((($currentCount - $prevCount) / $prevCount) * 100, 1);
                $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
            } elseif ($currentCount > 0) {
                $trendDirection = 'up';
            }

            $data[] = [
                'platform_id' => (int) $platformId,
                'platform_nama' => $row->platform_nama,
                'platform_slug' => $row->platform_slug,
                'platform_logo_url' => $row->platform_logo_url,
                'paket_count' => $currentCount,
                'total_kerugian' => (float) $row->total_kerugian,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
            ];
        }

        // Sort by paket_count descending
        usort($data, fn($a, $b) => $b['paket_count'] <=> $a['paket_count']);

        $totalPaket = (int) array_sum(array_column($data, 'paket_count'));
        $totalKerugian = (float) array_sum(array_column($data, 'total_kerugian'));

        return [
            'data' => $data,
            'total_paket' => $totalPaket,
            'total_kerugian' => $totalKerugian,
        ];
    }

    /**
     * Get ekspedisi distribution — retur count and trend per ekspedisi.
     *
     * Mirrors getPlatformDistribution() but scoped by ekspedisi_id.
     * Uses paket_retur.total_kerugian for consistency with other dashboard
     * aggregation queries.
     *
     * @param  string  $period  'daily'|'weekly'|'monthly' — affects date range
     * @return array{data: array, total_paket: int, total_kerugian: float}
     */
    public function getEkspedisiDistribution(string $period = 'monthly'): array
    {
        $now = Carbon::now('Asia/Jakarta');

        [$currentStart, $currentEnd, $prevStart, $prevEnd] = match ($period) {
            'daily' => [
                $now->copy()->subDays(6)->startOfDay(),
                $now->copy()->endOfDay(),
                $now->copy()->subDays(13)->startOfDay(),
                $now->copy()->subDays(7)->endOfDay(),
            ],
            'weekly' => [
                $now->copy()->subWeeks(3)->startOfWeek(),
                $now->copy()->endOfWeek(),
                $now->copy()->subWeeks(7)->startOfWeek(),
                $now->copy()->subWeeks(4)->endOfWeek(),
            ],
            default => [
                $now->copy()->startOfMonth(),
                $now->copy()->endOfMonth(),
                $now->copy()->subMonth()->startOfMonth(),
                $now->copy()->subMonth()->endOfMonth(),
            ],
        };

        // Current period data per ekspedisi
        $currentData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->join('enum_ekspedisi', 'data_resi.ekspedisi_id', '=', 'enum_ekspedisi.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('enum_ekspedisi.id as ekspedisi_id')
            ->selectRaw('enum_ekspedisi.nama as ekspedisi_nama')
            ->selectRaw('enum_ekspedisi.slug as ekspedisi_slug')
            ->selectRaw('enum_ekspedisi.logo_url as ekspedisi_logo_url')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->groupBy('enum_ekspedisi.id', 'enum_ekspedisi.nama', 'enum_ekspedisi.slug', 'enum_ekspedisi.logo_url')
            ->get()
            ->keyBy('ekspedisi_id')
            ->toArray();

        // Previous period data per ekspedisi
        $previousData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$prevStart, $prevEnd])
            ->selectRaw('data_resi.ekspedisi_id as ekspedisi_id')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('data_resi.ekspedisi_id')
            ->get()
            ->keyBy('ekspedisi_id')
            ->toArray();

        $data = [];
        foreach ($currentData as $ekspedisiId => $row) {
            $prevCount = (int) ($previousData[$ekspedisiId]->paket_count ?? 0);
            $currentCount = (int) $row->paket_count;

            $trendPercentage = 0.0;
            $trendDirection = 'stable';
            if ($prevCount > 0) {
                $trendPercentage = round((($currentCount - $prevCount) / $prevCount) * 100, 1);
                $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
            } elseif ($currentCount > 0) {
                $trendDirection = 'up';
            }

            $data[] = [
                'ekspedisi_id' => (int) $ekspedisiId,
                'ekspedisi_nama' => $row->ekspedisi_nama,
                'ekspedisi_slug' => $row->ekspedisi_slug,
                'ekspedisi_logo_url' => $row->ekspedisi_logo_url,
                'paket_count' => $currentCount,
                'total_kerugian' => (float) $row->total_kerugian,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
            ];
        }

        usort($data, fn($a, $b) => $b['paket_count'] <=> $a['paket_count']);

        $totalPaket = (int) array_sum(array_column($data, 'paket_count'));
        $totalKerugian = (float) array_sum(array_column($data, 'total_kerugian'));

        return [
            'data' => $data,
            'total_paket' => $totalPaket,
            'total_kerugian' => $totalKerugian,
        ];
    }

    /**
     * Get top returning customers by nama_pelanggan.
     *
     * @param int $limit Number of top customers to return (default: 10)
     * @return array{data: array, total_distinct_customers: int}
     */
    public function getTopCustomers(int $limit = 10): array
    {
        $data = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->selectRaw('TRIM(UPPER(nama_pelanggan)) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as return_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->whereNotNull('nama_pelanggan')
            ->where('nama_pelanggan', '!=', '')
            ->groupByRaw('TRIM(UPPER(nama_pelanggan))')
            ->orderByDesc('return_count')
            ->limit($limit)
            ->get()
            ->toArray();

        $totalDistinct = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereNotNull('nama_pelanggan')
            ->where('nama_pelanggan', '!=', '')
            ->selectRaw('COUNT(DISTINCT TRIM(UPPER(nama_pelanggan))) as total')
            ->value('total');

        return [
            'data' => $data,
            'total_distinct_customers' => (int) $totalDistinct,
        ];
    }

    /**
     * Get period-scoped summary totals for the dashboard overview.
     *
     * When $period is 'custom', $from and $to define the date range.
     * Otherwise the range is derived from $period relative to today (Asia/Jakarta).
     *
     * @param  string       $period  'daily' | 'weekly' | 'monthly' | 'custom'
     * @param  Carbon|null  $from    Start of range (for 'custom', required)
     * @param  Carbon|null  $to      End of range   (for 'custom', required)
     * @return array{total_paket: int, total_kerugian: float, avg_kerugian_per_paket: float,
     *              scope_start: string|null, scope_end: string|null, scope_label: string}
     */
    public function getSummary(
        string $period = 'monthly',
        ?Carbon $from = null,
        ?Carbon $to = null
    ): array {
        $now = Carbon::now('Asia/Jakarta');

        // Resolve effective date range from period
        [$from, $to, $scopeLabel] = match ($period) {
            'daily' => [
                $now->copy()->startOfDay(),
                $now->copy()->endOfDay(),
                'Hari ini — ' . $now->copy()->format('j F Y'),
            ],
            'weekly' => [
                $now->copy()->startOfWeek(),
                $now->copy()->endOfWeek(),
                'Minggu ini — ' . $now->copy()->startOfWeek()->format('j F') . ' – ' . $now->copy()->endOfWeek()->format('j F Y'),
            ],
            'monthly' => [
                $now->copy()->startOfMonth(),
                $now->copy()->endOfMonth(),
                'Bulan ini — ' . $now->copy()->format('F Y'),
            ],
            'custom' => [
                $from ?? $now->copy()->startOfDay(),
                $to   ?? $now->copy()->endOfDay(),
                ($from ? $from->format('j F Y') : '...') . ' – ' . ($to ? $to->format('j F Y') : '...'),
            ],
            default => [
                $now->copy()->startOfMonth(),
                $now->copy()->endOfMonth(),
                'Bulan ini — ' . $now->copy()->format('F Y'),
            ],
        };

        $scoped = DB::table('paket_retur')
            ->whereIn('status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('tanggal', [$from, $to])
            ->selectRaw('COUNT(*) as total_paket')
            ->selectRaw('COALESCE(SUM(total_kerugian), 0) as total_kerugian')
            ->first();

        $totalPaket = (int) ($scoped->total_paket ?? 0);
        $totalKerugian = (float) ($scoped->total_kerugian ?? 0);

        return [
            'total_paket' => $totalPaket,
            'total_kerugian' => $totalKerugian,
            'avg_kerugian_per_paket' => $totalPaket > 0
                ? round($totalKerugian / $totalPaket, 2)
                : 0.0,
            'scope_start' => $from->toDateString(),
            'scope_end'   => $to->toDateString(),
            'scope_label' => $scopeLabel,
        ];
    }

    /**
     * Get detailed stats for a single platform.
     *
     * @param int $platformId
     * @param string $period 'daily' | 'weekly' | 'monthly'
     * @return array{platform: array, stats: array, trend: array}
     */
    public function getPlatformDetail(int $platformId, string $period = 'monthly'): array
    {
        // Get platform info
        $platform = DB::table('enum_platform')
            ->where('id', $platformId)
            ->first(['id', 'nama', 'slug', 'logo_url']);

        if (!$platform) {
            return [
                'platform' => null,
                'stats' => null,
                'trend' => [],
            ];
        }

        // Get stats
        $now = Carbon::now('Asia/Jakarta');
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $startOfLastMonthEnd = $now->copy()->subMonth()->endOfMonth();

        // This month stats
        $thisMonthStats = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('data_resi.platform_id', $platformId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        // Last month stats (for trend calculation)
        $lastMonthStats = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('data_resi.platform_id', $platformId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfLastMonth, $startOfLastMonthEnd])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        $totalPaket = (int) ($thisMonthStats->paket_count ?? 0);
        $totalKerugian = (float) ($thisMonthStats->total_kerugian ?? 0);
        $lastMonthPaket = (int) ($lastMonthStats->paket_count ?? 0);

        // Calculate avg per day (based on days passed this month)
        $daysPassed = (int) $now->copy()->day;
        $avgPerHari = $daysPassed > 0 ? round($totalPaket / $daysPassed, 1) : 0;

        // Calculate trend percentage
        $trendPercentage = 0.0;
        $trendDirection = 'stable';
        if ($lastMonthPaket > 0) {
            $trendPercentage = round((($totalPaket - $lastMonthPaket) / $lastMonthPaket) * 100, 1);
            $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
        }

        // Get trend data for the period
        $from = $now->copy()->subMonths(6)->startOfMonth();
        $to = $now->copy()->endOfMonth();

        $pakets = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('data_resi.platform_id', $platformId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->get(['paket_retur.id', 'paket_retur.tanggal', 'paket_retur.total_kerugian']);

        $grouped = [];
        foreach ($pakets as $paket) {
            $tanggal = $paket->tanggal instanceof Carbon
                ? $paket->tanggal
                : Carbon::parse($paket->tanggal);

            $key = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => $tanggal->startOfWeek()->toDateString(),
                'monthly' => $tanggal->format('Y-m'),
                default => $tanggal->format('Y-m'),
            };

            $label = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => 'Week ' . $tanggal->weekOfYear,
                'monthly' => $tanggal->format('M Y'),
                default => $tanggal->format('M Y'),
            };

            if (!isset($grouped[$key])) {
                $grouped[$key] = [
                    'period_label' => $label,
                    'count' => 0,
                    'kerugian' => 0.0,
                ];
            }

            $grouped[$key]['count']++;
            $grouped[$key]['kerugian'] += (float) ($paket->total_kerugian ?? 0);
        }

        ksort($grouped);
        $trend = array_values($grouped);

        return [
            'platform' => [
                'id' => $platform->id,
                'nama' => $platform->nama,
                'slug' => $platform->slug,
                'logo_url' => $platform->logo_url,
            ],
            'stats' => [
                'total_paket' => $totalPaket,
                'total_kerugian' => $totalKerugian,
                'avg_per_hari' => $avgPerHari,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
            ],
            'trend' => $trend,
        ];
    }

    /**
     * Get detailed stats for a single ekspedisi.
     *
     * @param int $ekspedisiId
     * @param string $period 'daily' | 'weekly' | 'monthly'
     * @return array{ekspedisi: array|null, stats: array|null, trend: array}
     */
    public function getEkspedisiDetail(int $ekspedisiId, string $period = 'monthly'): array
    {
        // Get ekspedisi info
        $ekspedisi = DB::table('enum_ekspedisi')
            ->where('id', $ekspedisiId)
            ->first(['id', 'nama', 'slug']);

        if (!$ekspedisi) {
            return [
                'ekspedisi' => null,
                'stats' => null,
                'trend' => [],
            ];
        }

        // Get stats
        $now = Carbon::now('Asia/Jakarta');
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $startOfLastMonthEnd = $now->copy()->subMonth()->endOfMonth();

        // This month stats
        $thisMonthStats = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('ekspedisi_id', $ekspedisiId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        // Last month stats (for trend calculation)
        $lastMonthStats = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('ekspedisi_id', $ekspedisiId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfLastMonth, $startOfLastMonthEnd])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        $totalPaket = (int) ($thisMonthStats->paket_count ?? 0);
        $totalKerugian = (float) ($thisMonthStats->total_kerugian ?? 0);
        $lastMonthPaket = (int) ($lastMonthStats->paket_count ?? 0);

        // Calculate avg per day (based on days passed this month)
        $daysPassed = (int) $now->copy()->day;
        $avgPerHari = $daysPassed > 0 ? round($totalPaket / $daysPassed, 1) : 0;

        // Calculate trend percentage
        $trendPercentage = 0.0;
        $trendDirection = 'stable';
        if ($lastMonthPaket > 0) {
            $trendPercentage = round((($totalPaket - $lastMonthPaket) / $lastMonthPaket) * 100, 1);
            $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
        }

        // Get trend data for the period
        $from = $now->copy()->subMonths(6)->startOfMonth();
        $to = $now->copy()->endOfMonth();

        $pakets = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('ekspedisi_id', $ekspedisiId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->get(['paket_retur.id', 'paket_retur.tanggal', 'paket_retur.total_kerugian']);

        $grouped = [];
        foreach ($pakets as $paket) {
            $tanggal = $paket->tanggal instanceof Carbon
                ? $paket->tanggal
                : Carbon::parse($paket->tanggal);

            $key = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => $tanggal->startOfWeek()->toDateString(),
                'monthly' => $tanggal->format('Y-m'),
                default => $tanggal->format('Y-m'),
            };

            $label = match ($period) {
                'daily' => $tanggal->toDateString(),
                'weekly' => 'Week ' . $tanggal->weekOfYear,
                'monthly' => $tanggal->format('M Y'),
                default => $tanggal->format('M Y'),
            };

            if (!isset($grouped[$key])) {
                $grouped[$key] = [
                    'period_label' => $label,
                    'count' => 0,
                    'kerugian' => 0.0,
                ];
            }

            $grouped[$key]['count']++;
            $grouped[$key]['kerugian'] += (float) ($paket->total_kerugian ?? 0);
        }

        ksort($grouped);
        $trend = array_values($grouped);

        return [
            'ekspedisi' => [
                'id' => $ekspedisi->id,
                'nama' => $ekspedisi->nama,
                'slug' => $ekspedisi->slug,
            ],
            'stats' => [
                'total_paket' => $totalPaket,
                'total_kerugian' => $totalKerugian,
                'avg_per_hari' => $avgPerHari,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
            ],
            'trend' => $trend,
        ];
    }
}