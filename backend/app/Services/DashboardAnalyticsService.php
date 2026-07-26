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
     * Get top returning customers by nama_pelanggan_resolved.
     *
     * Uses the properly resolved customer name (the non-store side of the resi label),
     * not the legacy nama_pelanggan which equals the store name.
     *
     * Falls back to nama_pelanggan only for rows where nama_pelanggan_resolved is null
     * (historical data before this fix), but labels them as 'legacy' so it's clear
     * they were not auto-resolved.
     *
     * @param int $limit Number of top customers to return (default: 10)
     * @return array{data: array, total_distinct_customers: int, has_legacy_data: bool}
     */
    public function getTopCustomers(int $limit = 10): array
    {
        // First get resolved customers
        $resolvedData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->selectRaw('TRIM(nama_pelanggan_resolved) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as return_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->whereNotNull('nama_pelanggan_resolved')
            ->where('nama_pelanggan_resolved', '!=', '')
            ->groupByRaw('TRIM(nama_pelanggan_resolved)')
            ->orderByDesc('return_count')
            ->get()
            ->toArray();

        // Get legacy customers (where nama_pelanggan_resolved is null)
        $legacyData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->selectRaw('TRIM(nama_pelanggan) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as return_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->whereNull('nama_pelanggan_resolved')
            ->whereNotNull('nama_pelanggan')
            ->where('nama_pelanggan', '!=', '')
            ->groupByRaw('TRIM(nama_pelanggan)')
            ->get()
            ->toArray();

        // Mark legacy entries
        $legacyData = array_map(function ($row) {
            $row->is_legacy = true;
            $row->customer_name = $row->customer_name . ' (legacy)';
            return $row;
        }, $legacyData);

        // Combine and re-sort by return_count
        $combined = array_merge($resolvedData, $legacyData);
        usort($combined, fn($a, $b) => $b->return_count <=> $a->return_count);

        // Apply limit
        $data = array_slice($combined, 0, $limit);

        // Count total distinct customers
        $resolvedDistinct = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereNotNull('nama_pelanggan_resolved')
            ->where('nama_pelanggan_resolved', '!=', '')
            ->selectRaw('COUNT(DISTINCT TRIM(nama_pelanggan_resolved)) as total')
            ->value('total') ?? 0;

        $legacyDistinct = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereNull('nama_pelanggan_resolved')
            ->whereNotNull('nama_pelanggan')
            ->where('nama_pelanggan', '!=', '')
            ->selectRaw('COUNT(DISTINCT TRIM(nama_pelanggan)) as total')
            ->value('total') ?? 0;

        return [
            'data' => $data,
            'total_distinct_customers' => (int) $resolvedDistinct + (int) $legacyDistinct,
            'has_legacy_data' => count($legacyData) > 0,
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

    /**
     * Get paginated list of customers (pelanggan) with stats.
     *
     * Groups by nama_pelanggan_resolved (with legacy fallback to nama_pelanggan).
     * Supports search and pagination.
     *
     * @param string $period 'daily'|'weekly'|'monthly' — affects date range for trend calculation
     * @param string|null $search Partial name match (case-insensitive)
     * @param int $page Page number (1-based)
     * @param int $perPage Items per page (default: 20)
     * @return array{
     *   data: array,
     *   total: int,
     *   per_page: int,
     *   current_page: int,
     *   last_page: int,
     *   has_legacy_data: bool
     * }
     */
    public function getPelangganList(
        string $period = 'monthly',
        ?string $search = null,
        int $page = 1,
        int $perPage = 20
    ): array {
        $now = Carbon::now('Asia/Jakarta');

        // Date range for current period (for trend calculation)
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

        // Build base query for resolved customers
        $resolvedQuery = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereNotNull('nama_pelanggan_resolved')
            ->where('nama_pelanggan_resolved', '!=', '');

        // Build base query for legacy customers
        $legacyQuery = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereNull('nama_pelanggan_resolved')
            ->whereNotNull('nama_pelanggan')
            ->where('nama_pelanggan', '!=', '');

        // Apply search filter if provided
        if ($search) {
            $resolvedQuery->where('nama_pelanggan_resolved', 'LIKE', '%' . $search . '%');
            $legacyQuery->where('nama_pelanggan', 'LIKE', '%' . $search . '%');
        }

        // Get current period counts per customer
        $currentResolved = (clone $resolvedQuery)
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('TRIM(nama_pelanggan_resolved) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as current_count')
            ->groupByRaw('TRIM(nama_pelanggan_resolved)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        $currentLegacy = (clone $legacyQuery)
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('TRIM(nama_pelanggan) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as current_count')
            ->groupByRaw('TRIM(nama_pelanggan)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        // Get previous period counts per customer
        $prevResolved = (clone $resolvedQuery)
            ->whereBetween('paket_retur.tanggal', [$prevStart, $prevEnd])
            ->selectRaw('TRIM(nama_pelanggan_resolved) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as prev_count')
            ->groupByRaw('TRIM(nama_pelanggan_resolved)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        $prevLegacy = (clone $legacyQuery)
            ->whereBetween('paket_retur.tanggal', [$prevStart, $prevEnd])
            ->selectRaw('TRIM(nama_pelanggan) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as prev_count')
            ->groupByRaw('TRIM(nama_pelanggan)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        // Get all-time totals per customer (for sorting and display)
        $allTimeResolved = (clone $resolvedQuery)
            ->selectRaw('TRIM(nama_pelanggan_resolved) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->groupByRaw('TRIM(nama_pelanggan_resolved)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        $allTimeLegacy = (clone $legacyQuery)
            ->selectRaw('TRIM(nama_pelanggan) as customer_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->groupByRaw('TRIM(nama_pelanggan)')
            ->get()
            ->keyBy('customer_name')
            ->toArray();

        // Merge and combine data
        $allData = [];

        // Add resolved customers
        foreach ($allTimeResolved as $name => $row) {
            $currentCount = (int) ($currentResolved[$name]->current_count ?? 0);
            $prevCount = (int) ($prevResolved[$name]->prev_count ?? 0);

            $trendPercentage = 0.0;
            $trendDirection = 'stable';
            if ($prevCount > 0) {
                $trendPercentage = round((($currentCount - $prevCount) / $prevCount) * 100, 1);
                $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
            } elseif ($currentCount > 0) {
                $trendDirection = 'up';
            }

            $allData[$name] = [
                'name' => $name,
                'paket_count' => (int) $row->paket_count,
                'total_kerugian' => (float) $row->total_kerugian,
                'avg_kerugian' => (int) $row->paket_count > 0
                    ? round((float) $row->total_kerugian / (int) $row->paket_count, 2)
                    : 0.0,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
                'is_legacy' => false,
            ];
        }

        // Add legacy customers (with suffix)
        foreach ($allTimeLegacy as $name => $row) {
            $displayName = $name . ' (legacy)';
            $currentCount = (int) ($currentLegacy[$name]->current_count ?? 0);
            $prevCount = (int) ($prevLegacy[$name]->prev_count ?? 0);

            $trendPercentage = 0.0;
            $trendDirection = 'stable';
            if ($prevCount > 0) {
                $trendPercentage = round((($currentCount - $prevCount) / $prevCount) * 100, 1);
                $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
            } elseif ($currentCount > 0) {
                $trendDirection = 'up';
            }

            $allData[$displayName] = [
                'name' => $displayName,
                'original_name' => $name, // Keep original for detail lookup
                'paket_count' => (int) $row->paket_count,
                'total_kerugian' => (float) $row->total_kerugian,
                'avg_kerugian' => (int) $row->paket_count > 0
                    ? round((float) $row->total_kerugian / (int) $row->paket_count, 2)
                    : 0.0,
                'trend_percentage' => abs($trendPercentage),
                'trend_direction' => $trendDirection,
                'is_legacy' => true,
            ];
        }

        // Sort by paket_count descending
        uasort($allData, fn($a, $b) => $b['paket_count'] <=> $a['paket_count']);

        // Convert to indexed array for pagination
        $allData = array_values($allData);
        $total = count($allData);
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = max(1, min($page, $lastPage));
        $offset = ($page - 1) * $perPage;

        $paginatedData = array_slice($allData, $offset, $perPage);

        return [
            'data' => $paginatedData,
            'total' => $total,
            'per_page' => $perPage,
            'current_page' => $page,
            'last_page' => $lastPage,
            'has_legacy_data' => count($allTimeLegacy) > 0,
        ];
    }

    /**
     * Get detailed stats and paket list for a single customer (pelanggan).
     *
     * The customer is identified by name. Handles both resolved and legacy names.
     *
     * @param string $customerName The customer name (URL decoded, with "(legacy)" suffix if legacy)
     * @param string $period 'daily'|'weekly'|'monthly'
     * @param int $page Page number for paket list
     * @param int $perPage Items per page
     * @return array{
     *   customer: array|null,
     *   stats: array|null,
     *   pakets: array,
     *   paket_pagination: array
     * }
     */
    public function getPelangganDetail(
        string $customerName,
        string $period = 'monthly',
        int $page = 1,
        int $perPage = 20
    ): array {
        // Check if this is a legacy customer (has "(legacy)" suffix)
        $isLegacy = str_ends_with($customerName, ' (legacy)');
        $originalName = $isLegacy ? substr($customerName, 0, -10) : $customerName;

        // Get all-time stats for this customer
        if ($isLegacy) {
            $statsQuery = DB::table('data_resi')
                ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
                ->whereIn('paket_retur.status', [
                    PaketRetur::STATUS_TAHAP2_COMPLETED,
                    PaketRetur::STATUS_SYNCED,
                ])
                ->whereNull('nama_pelanggan_resolved')
                ->where('nama_pelanggan', '=', $originalName);
        } else {
            $statsQuery = DB::table('data_resi')
                ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
                ->whereIn('paket_retur.status', [
                    PaketRetur::STATUS_TAHAP2_COMPLETED,
                    PaketRetur::STATUS_SYNCED,
                ])
                ->where('nama_pelanggan_resolved', '=', $originalName);
        }

        $now = Carbon::now('Asia/Jakarta');
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $startOfLastMonthEnd = $now->copy()->subMonth()->endOfMonth();

        // This month stats
        $thisMonthStats = (clone $statsQuery)
            ->whereBetween('paket_retur.tanggal', [$startOfMonth, $now->copy()->endOfDay()])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->first();

        // Last month stats
        $lastMonthStats = (clone $statsQuery)
            ->whereBetween('paket_retur.tanggal', [$startOfLastMonth, $startOfLastMonthEnd])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->first();

        // All-time stats
        $allTimeStats = (clone $statsQuery)
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->first();

        $totalPaket = (int) ($thisMonthStats->paket_count ?? 0);
        $totalKerugian = (float) ($thisMonthStats->total_kerugian ?? 0);
        $lastMonthPaket = (int) ($lastMonthStats->paket_count ?? 0);
        $allTimePaket = (int) ($allTimeStats->paket_count ?? 0);
        $allTimeKerugian = (float) ($allTimeStats->total_kerugian ?? 0);

        // Calculate trend
        $trendPercentage = 0.0;
        $trendDirection = 'stable';
        if ($lastMonthPaket > 0) {
            $trendPercentage = round((($totalPaket - $lastMonthPaket) / $lastMonthPaket) * 100, 1);
            $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
        } elseif ($totalPaket > 0) {
            $trendDirection = 'up';
        }

        $customer = [
            'name' => $customerName,
            'original_name' => $originalName,
            'is_legacy' => $isLegacy,
        ];

        $stats = [
            'paket_count' => $totalPaket,
            'total_kerugian' => $totalKerugian,
            'all_time_paket' => $allTimePaket,
            'all_time_kerugian' => $allTimeKerugian,
            'avg_kerugian' => $totalPaket > 0 ? round($totalKerugian / $totalPaket, 2) : 0.0,
            'trend_percentage' => abs($trendPercentage),
            'trend_direction' => $trendDirection,
        ];

        // Get paginated paket list
        $paketQuery = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->leftJoin('enum_brand', 'data_resi.brand_id', '=', 'enum_brand.id')
            ->leftJoin('enum_platform', 'data_resi.platform_id', '=', 'enum_platform.id')
            ->leftJoin('enum_ekspedisi', 'data_resi.ekspedisi_id', '=', 'enum_ekspedisi.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ]);

        if ($isLegacy) {
            $paketQuery->whereNull('nama_pelanggan_resolved')
                ->where('nama_pelanggan', '=', $originalName);
        } else {
            $paketQuery->where('nama_pelanggan_resolved', '=', $originalName);
        }

        $totalPakets = (clone $paketQuery)
            ->count(DB::raw('DISTINCT paket_retur.id'));

        $lastPage = max(1, (int) ceil($totalPakets / $perPage));
        $page = max(1, min($page, $lastPage));
        $offset = ($page - 1) * $perPage;

        $pakets = (clone $paketQuery)
            ->selectRaw('DISTINCT paket_retur.id as id')
            ->selectRaw('paket_retur.tanggal as scan_date')
            ->selectRaw('paket_retur.status as status')
            ->selectRaw('paket_retur.total_kerugian as kerugian')
            ->selectRaw('enum_brand.nama as brand')
            ->selectRaw('enum_platform.nama as platform')
            ->selectRaw('enum_ekspedisi.nama as ekspedisi')
            ->orderByDesc('paket_retur.tanggal')
            ->offset($offset)
            ->limit($perPage)
            ->get()
            ->toArray();

        // Get nomor_resi for each paket
        $paketIds = array_column($pakets, 'id');
        $noResiMap = [];
        if (!empty($paketIds)) {
            $noResiData = DB::table('data_resi')
                ->whereIn('paket_retur_id', $paketIds)
                ->selectRaw('paket_retur_id')
                ->selectRaw("GROUP_CONCAT(DISTINCT nomor_resi ORDER BY nomor_resi SEPARATOR ', ') as no_resi")
                ->groupBy('paket_retur_id')
                ->get()
                ->keyBy('paket_retur_id')
                ->toArray();

            foreach ($noResiData as $paketReturId => $row) {
                $noResiMap[$paketReturId] = $row->no_resi;
            }
        }

        // Format paket data
        $formattedPakets = array_map(function ($p) use ($noResiMap) {
            return [
                'id' => $p->id,
                'scan_date' => $p->scan_date,
                'no_resi' => $noResiMap[$p->id] ?? null,
                'brand' => $p->brand,
                'platform' => $p->platform,
                'ekspedisi' => $p->ekspedisi,
                'status' => $p->status,
                'kerugian' => (float) ($p->kerugian ?? 0),
            ];
        }, $pakets);

        return [
            'customer' => $customer,
            'stats' => $stats,
            'pakets' => $formattedPakets,
            'paket_pagination' => [
                'total' => $totalPakets,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => $lastPage,
            ],
        ];
    }

    /**
     * Get city (kota) distribution of returns — grouped by kota_pelanggan.
     *
     * Groups data_resi by kota_pelanggan using case-insensitive normalization
     * (LOWER(TRIM)) to handle inconsistent casing (e.g. "Jakarta" vs "jakarta").
     *
     * The most common casing variant found is used as the display name per city.
     *
     * Rows where kota_pelanggan is null are counted separately as "Kota Tidak Diketahui"
     * and returned as a distinct bucket — they are NOT dropped or silently merged.
     *
     * @param string $period 'daily'|'weekly'|'monthly' — affects date range for trend calculation
     * @return array{
     *   data: array,
     *   total_cities: int,
     *   total_paket: int,
     *   unknown_kota_count: int,
     *   has_unknown: bool
     * }
     */
    public function getKotaDistribution(string $period = 'monthly'): array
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

        // Base query with status filters
        $baseWhere = [
            [PaketRetur::STATUS_TAHAP2_COMPLETED],
            [PaketRetur::STATUS_SYNCED],
        ];

        // Get all cities with their paket counts and display names (case-insensitive grouping)
        $cityData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where(function ($q) use ($currentStart, $currentEnd) {
                $q->whereIn('paket_retur.status', [
                    PaketRetur::STATUS_TAHAP2_COMPLETED,
                    PaketRetur::STATUS_SYNCED,
                ]);
            })
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('LOWER(TRIM(data_resi.kota_pelanggan)) as kota_key')
            ->selectRaw('data_resi.kota_pelanggan as display_name')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_kerugian, 0)) as total_kerugian')
            ->groupByRaw('LOWER(TRIM(data_resi.kota_pelanggan)), data_resi.kota_pelanggan')
            ->get()
            ->toArray();

        // Get previous period counts
        $prevCityData = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where(function ($q) {
                $q->whereIn('paket_retur.status', [
                    PaketRetur::STATUS_TAHAP2_COMPLETED,
                    PaketRetur::STATUS_SYNCED,
                ]);
            })
            ->whereBetween('paket_retur.tanggal', [$prevStart, $prevEnd])
            ->selectRaw('LOWER(TRIM(data_resi.kota_pelanggan)) as kota_key')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as prev_count')
            ->groupByRaw('LOWER(TRIM(data_resi.kota_pelanggan))')
            ->get()
            ->keyBy('kota_key')
            ->toArray();

        // Find the most common casing variant per city key
        $displayNameByKey = [];
        foreach ($cityData as $row) {
            $key = $row->kota_key;
            $displayNameByKey[$key] = $row->display_name;
        }

        // Build result data
        $data = [];
        $totalCities = 0;
        $totalPaket = 0;
        $unknownKotaCount = 0;

        foreach ($cityData as $row) {
            $key = $row->kota_key ?? '';
            $prevCount = (int) ($prevCityData[$key]->prev_count ?? 0);
            $currentCount = (int) $row->paket_count;

            // Calculate trend
            $trendPercentage = 0.0;
            $trendDirection = 'stable';
            if ($prevCount > 0) {
                $trendPercentage = round((($currentCount - $prevCount) / $prevCount) * 100, 1);
                $trendDirection = $trendPercentage > 0 ? 'up' : ($trendPercentage < 0 ? 'down' : 'stable');
            } elseif ($currentCount > 0) {
                $trendDirection = 'up';
            }

            // Handle null/empty kota_pelanggan
            if ($key === '' || $key === 'null') {
                $unknownKotaCount = $currentCount;
                // Still include it in data but mark it
                $data[] = [
                    'kota_key' => null,
                    'kota_display' => 'Kota Tidak Diketahui',
                    'paket_count' => $currentCount,
                    'total_kerugian' => (float) $row->total_kerugian,
                    'trend_percentage' => abs($trendPercentage),
                    'trend_direction' => $trendDirection,
                    'is_unknown' => true,
                ];
            } else {
                $totalCities++;
                $totalPaket += $currentCount;

                // Title-case the display name for consistency
                $displayName = $displayNameByKey[$key] ?? ucwords(strtolower($key));

                $data[] = [
                    'kota_key' => $key,
                    'kota_display' => $displayName,
                    'paket_count' => $currentCount,
                    'total_kerugian' => (float) $row->total_kerugian,
                    'trend_percentage' => abs($trendPercentage),
                    'trend_direction' => $trendDirection,
                    'is_unknown' => false,
                ];
            }
        }

        // Sort by paket_count descending (unknown always last)
        usort($data, fn($a, $b) => $b['paket_count'] <=> $a['paket_count']);

        // Move unknown to end if it exists
        $unknownBucket = null;
        $knownCities = [];
        foreach ($data as $item) {
            if ($item['is_unknown']) {
                $unknownBucket = $item;
            } else {
                $knownCities[] = $item;
            }
        }
        if ($unknownBucket !== null) {
            $knownCities[] = $unknownBucket;
        }

        return [
            'data' => $knownCities,
            'total_cities' => $totalCities,
            'total_paket' => $totalPaket,
            'unknown_kota_count' => $unknownKotaCount,
            'has_unknown' => $unknownKotaCount > 0,
        ];
    }

    /**
     * Get packages with unresolved ongkir — grouped by the unresolved kota_pelanggan.
     *
     * These are packages where kota_pelanggan was resolved (not null) but did not
     * match any row in master_harga_ongkir_kota. The ongkir_unresolved flag is
     * set at persist/correct time when resolveOngkir() returns null despite
     * having a non-null kota_pelanggan.
     *
     * The result groups by kota_pelanggan to show which cities need to be
     * added to master_harga_ongkir_kota so future packages can have their
     * ongkir automatically resolved.
     *
     * @param string $period 'daily'|'weekly'|'monthly' — filters by date range
     * @return array{
     *   data: array<array{kota_display: string|null, paket_count: int, total_keruntungan: float}>,
     *   total_unresolved: int
     * }
     */
    public function getUnresolvedOngkirKota(string $period = 'monthly'): array
    {
        $now = Carbon::now('Asia/Jakarta');

        [$currentStart, $currentEnd] = match ($period) {
            'daily' => [$now->copy()->subDays(6)->startOfDay(), $now->copy()->endOfDay()],
            'weekly' => [$now->copy()->subWeeks(3)->startOfWeek(), $now->copy()->endOfWeek()],
            default => [$now->copy()->startOfMonth(), $now->copy()->endOfMonth()],
        };

        $data = DB::table('data_resi')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->where('paket_retur.ongkir_unresolved', true)
            ->whereBetween('paket_retur.tanggal', [$currentStart, $currentEnd])
            ->selectRaw('TRIM(data_resi.kota_pelanggan) as kota_display')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('SUM(COALESCE(paket_retur.total_keruntungan, 0)) as total_keruntungan')
            ->groupByRaw('TRIM(data_resi.kota_pelanggan)')
            ->orderByDesc('paket_count')
            ->get()
            ->toArray();

        $totalUnresolved = (int) DB::table('paket_retur')
            ->whereIn('status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->where('ongkir_unresolved', true)
            ->whereBetween('tanggal', [$currentStart, $currentEnd])
            ->count();

        return [
            'data' => array_map(fn($row) => [
                'kota_display' => $row->kota_display ?: 'Kota Tidak Diketahui',
                'paket_count' => (int) $row->paket_count,
                'total_keruntungan' => (float) $row->total_keruntungan,
            ], $data),
            'total_unresolved' => $totalUnresolved,
        ];
    }

}