<?php

namespace App\Services;

use App\Models\DataProduk;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * BrandPerformanceService - Aggregasi data performansi brand untuk dashboard.
 *
 * Menyediakan data untuk Laporan Performansi Brand:
 *   - Summary metrics (total paket, total kerugian, avg/paket, trend)
 *   - Top brand chart data
 *   - Breakdown ekspedisi
 *   - Detail per brand (dengan breakdown platform & ekspedisi)
 *
 * Hanya menghitung paket dengan status tahap2_completed atau synced.
 */
class BrandPerformanceService
{
    /**
     * Get all brand performance data.
     *
     * @param string $period 'daily' | 'weekly' | 'monthly'
     * @param Carbon|null $from Start date
     * @param Carbon|null $to End date
     * @return array
     */
    public function getBrandPerformance(
        string $period = 'monthly',
        ?Carbon $from = null,
        ?Carbon $to = null
    ): array {
        $from = $from ?? Carbon::now('Asia/Jakarta')->subDays(30)->startOfDay();
        $to = $to ?? Carbon::now('Asia/Jakarta')->endOfDay();

        return [
            'summary' => $this->getSummary($from, $to),
            'top_brand_chart' => $this->getTopBrandChart($from, $to),
            'ekspedisi_breakdown' => $this->getEkspedisiBreakdown($from, $to),
            'brands' => $this->getBrandsDetail($from, $to),
        ];
    }

    /**
     * Get summary metrics for overview cards.
     */
    private function getSummary(Carbon $from, Carbon $to): array
    {
        $now = Carbon::now('Asia/Jakarta');
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonth()->endOfMonth();

        // All-time total (within date range)
        $allTime = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as total_paket')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        $totalPaket = (int) ($allTime->total_paket ?? 0);
        $totalKerugian = (float) ($allTime->total_kerugian ?? 0);

        // This month
        $thisMonth = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfMonth, $to])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        $paketBulanIni = (int) ($thisMonth->paket_count ?? 0);

        // Last month
        $lastMonth = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfLastMonth, $endOfLastMonth])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->first();

        $paketBulanLalu = (int) ($lastMonth->paket_count ?? 0);

        // Trend calculation
        $trendPercent = 0.0;
        if ($paketBulanLalu > 0) {
            $trendPercent = round((($paketBulanIni - $paketBulanLalu) / $paketBulanLalu) * 100, 1);
        }

        return [
            'total_paket' => $totalPaket,
            'total_kerugian' => $totalKerugian,
            'avg_kerugian_per_paket' => $totalPaket > 0
                ? round($totalKerugian / $totalPaket, 2)
                : 0.0,
            'paket_bulan_ini' => $paketBulanIni,
            'paket_bulan_lalu' => $paketBulanLalu,
            'trend_paket_percent' => $trendPercent,
        ];
    }

    /**
     * Get top 5 brands by paket count for bar chart.
     */
    private function getTopBrandChart(Carbon $from, Carbon $to): array
    {
        $data = DB::table('enum_brand')
            ->join('data_resi', 'enum_brand.id', '=', 'data_resi.brand_id')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->whereNotNull('enum_brand.id')
            ->selectRaw('enum_brand.id as id')
            ->selectRaw('enum_brand.nama as nama')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('enum_brand.id', 'enum_brand.nama')
            ->orderByDesc('paket_count')
            ->limit(5)
            ->get()
            ->toArray();

        return array_map(fn($item) => (array) $item, $data);
    }

    /**
     * Get ekspedisi breakdown for donut chart.
     */
    private function getEkspedisiBreakdown(Carbon $from, Carbon $to): array
    {
        $data = DB::table('enum_ekspedisi')
            ->join('data_resi', 'enum_ekspedisi.id', '=', 'data_resi.ekspedisi_id')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->whereNotNull('enum_ekspedisi.id')
            ->selectRaw('enum_ekspedisi.id as id')
            ->selectRaw('enum_ekspedisi.nama as nama')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('enum_ekspedisi.id', 'enum_ekspedisi.nama')
            ->orderByDesc('paket_count')
            ->limit(5)
            ->get()
            ->toArray();

        $total = array_sum(array_column($data, 'paket_count'));

        return array_map(function ($item) use ($total) {
            $item = (array) $item;
            $item['percentage'] = $total > 0
                ? round(($item['paket_count'] / $total) * 100, 1)
                : 0;
            return $item;
        }, $data);
    }

    /**
     * Get detailed brand performance data.
     */
    private function getBrandsDetail(Carbon $from, Carbon $to): array
    {
        $now = Carbon::now('Asia/Jakarta');
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonth()->endOfMonth();

        // Get all brands with pakets
        $brands = DB::table('enum_brand')
            ->leftJoin('data_resi', 'enum_brand.id', '=', 'data_resi.brand_id')
            ->leftJoin('paket_retur', function ($join) use ($from, $to) {
                $join->on('data_resi.paket_retur_id', '=', 'paket_retur.id')
                    ->whereIn('paket_retur.status', [
                        PaketRetur::STATUS_TAHAP2_COMPLETED,
                        PaketRetur::STATUS_SYNCED,
                    ])
                    ->whereBetween('paket_retur.tanggal', [$from, $to]);
            })
            ->selectRaw('enum_brand.id as id')
            ->selectRaw('enum_brand.nama as nama')
            ->selectRaw('enum_brand.kategori as kategori')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as total_paket')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->groupBy('enum_brand.id', 'enum_brand.nama', 'enum_brand.kategori')
            ->orderByDesc('total_paket')
            ->get()
            ->toArray();

        $result = [];
        foreach ($brands as $brand) {
            $brand = (array) $brand;
            $brandId = $brand['id'];
            $totalPaket = (int) $brand['total_paket'];

            // Get top platform for this brand
            $topPlatform = $this->getTopPlatformForBrand($brandId, $from, $to);

            // Get top ekspedisi for this brand
            $topEkspedisi = $this->getTopEkspedisiForBrand($brandId, $from, $to);

            // Get trend vs last month
            $trend = $this->getBrandTrend($brandId, $startOfMonth, $startOfLastMonth, $endOfLastMonth);

            $result[] = [
                'id' => $brandId,
                'nama' => $brand['nama'],
                'kategori' => $brand['kategori'] ?? '-',
                'total_paket' => $totalPaket,
                'total_kerugian' => (float) $brand['total_kerugian'],
                'avg_kerugian' => $totalPaket > 0
                    ? round((float) $brand['total_kerugian'] / $totalPaket, 2)
                    : 0.0,
                'top_platform' => $topPlatform,
                'top_ekspedisi' => $topEkspedisi,
                'trend_paket_percent' => $trend['paket_percent'],
                'trend_kerugian_percent' => $trend['kerugian_percent'],
            ];
        }

        return $result;
    }

    /**
     * Get top platform for a specific brand.
     */
    private function getTopPlatformForBrand(int $brandId, Carbon $from, Carbon $to): ?string
    {
        $result = DB::table('enum_platform')
            ->join('data_resi', 'enum_platform.id', '=', 'data_resi.platform_id')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('data_resi.brand_id', $brandId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->selectRaw('enum_platform.nama as nama')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('enum_platform.id', 'enum_platform.nama')
            ->orderByDesc('paket_count')
            ->limit(1)
            ->value('nama');

        return $result;
    }

    /**
     * Get top ekspedisi for a specific brand.
     */
    private function getTopEkspedisiForBrand(int $brandId, Carbon $from, Carbon $to): ?string
    {
        $result = DB::table('enum_ekspedisi')
            ->join('data_resi', 'enum_ekspedisi.id', '=', 'data_resi.ekspedisi_id')
            ->join('paket_retur', 'data_resi.paket_retur_id', '=', 'paket_retur.id')
            ->where('data_resi.brand_id', $brandId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$from, $to])
            ->selectRaw('enum_ekspedisi.nama as nama')
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->groupBy('enum_ekspedisi.id', 'enum_ekspedisi.nama')
            ->orderByDesc('paket_count')
            ->limit(1)
            ->value('nama');

        return $result;
    }

    /**
     * Get trend data for a specific brand (this month vs last month).
     */
    private function getBrandTrend(int $brandId, Carbon $startOfMonth, Carbon $startOfLastMonth, Carbon $endOfLastMonth): array
    {
        // This month
        $thisMonth = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->where('data_resi.brand_id', $brandId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfMonth, Carbon::now('Asia/Jakarta')])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        // Last month
        $lastMonth = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->where('data_resi.brand_id', $brandId)
            ->whereIn('paket_retur.status', [
                PaketRetur::STATUS_TAHAP2_COMPLETED,
                PaketRetur::STATUS_SYNCED,
            ])
            ->whereBetween('paket_retur.tanggal', [$startOfLastMonth, $endOfLastMonth])
            ->selectRaw('COUNT(DISTINCT paket_retur.id) as paket_count')
            ->selectRaw('COALESCE(SUM(paket_retur.total_kerugian), 0) as total_kerugian')
            ->first();

        $thisPaket = (int) ($thisMonth->paket_count ?? 0);
        $lastPaket = (int) ($lastMonth->paket_count ?? 0);
        $thisKerugian = (float) ($thisMonth->total_kerugian ?? 0);
        $lastKerugian = (float) ($lastMonth->total_kerugian ?? 0);

        $paketPercent = 0.0;
        if ($lastPaket > 0) {
            $paketPercent = round((($thisPaket - $lastPaket) / $lastPaket) * 100, 1);
        }

        $kerugianPercent = 0.0;
        if ($lastKerugian > 0) {
            $kerugianPercent = round((($thisKerugian - $lastKerugian) / $lastKerugian) * 100, 1);
        }

        return [
            'paket_percent' => $paketPercent,
            'kerugian_percent' => $kerugianPercent,
        ];
    }

    /**
     * Get historical trend data for brand performance chart.
     *
     * Aggregates paket_retur data by brand + month, computes reliability scores,
     * and returns structured data for the history page chart and summary table.
     *
     * @param Carbon|null $from Start date (null = earliest available data)
     * @param Carbon|null $to End date (null = today)
     * @param int|null $brandId Filter to specific brand (null = all brands)
     * @return array{
     *   meta: array{from: string|null, to: string|null, brand_count: int, total_paket: int, oldest_data_month: string|null},
     *   summary: array{avg_monthly_paket: float, total_brand_count: int, total_kerugian: float, avg_reliability_score: float},
     *   chart_data: array<array{brand_id: int, brand_nama: string, monthly_trend: array<array{month: string, label: string, paket_count: int, total_kerugian: float}>, reliability_score: int}>,
     *   brand_summary: array<array{brand_id: int, brand_nama: string, total_paket: int, total_kerugian: float, avg_kerugian_per_paket: float, trend_paket_percent: float, trend_direction: string, reliability_score: int, has_low_confidence_pct: float, ongkir_unresolved_pct: float}>
     * }
     */
    public function getHistoricalTrend(
        ?Carbon $from = null,
        ?Carbon $to = null,
        ?int $brandId = null
    ): array {
        $to = $to ?? Carbon::now('Asia/Jakarta')->endOfDay();
        $completedStatuses = [
            PaketRetur::STATUS_TAHAP2_COMPLETED,
            PaketRetur::STATUS_SYNCED,
        ];

        // ── 1. Get all pakets with brand + tanggal for the range ──
        $query = DB::table('paket_retur')
            ->join('data_resi', 'paket_retur.id', '=', 'data_resi.paket_retur_id')
            ->join('enum_brand', 'data_resi.brand_id', '=', 'enum_brand.id')
            ->whereIn('paket_retur.status', $completedStatuses)
            ->whereBetween('paket_retur.tanggal', [$from ?? Carbon::create(2026, 7, 1, 0, 0, 0, 'Asia/Jakarta'), $to])
            ->whereNotNull('data_resi.brand_id')
            ->selectRaw('enum_brand.id as brand_id')
            ->selectRaw('enum_brand.nama as brand_nama')
            ->selectRaw('paket_retur.id as paket_id')
            ->selectRaw('paket_retur.tanggal')
            ->selectRaw('paket_retur.total_kerugian')
            ->selectRaw('paket_retur.ongkir_unresolved')
            ->selectRaw('data_resi.has_low_confidence');

        if ($brandId !== null) {
            $query->where('enum_brand.id', $brandId);
        }

        $pakets = $query->get()->toArray();

        // ── 2. Find oldest data month ──
        $oldestDataMonth = null;
        if (!empty($pakets)) {
            $tanggalValues = array_column($pakets, 'tanggal');
            $carbonDates = array_map(fn($t) => Carbon::parse($t), $tanggalValues);
            $minDate = min($carbonDates);
            $oldestDataMonth = $minDate->format('Y-m');
        }

        // ── 3. Build month-keyed data per brand ──
        // Structure: $brandMonthly[$brandId][$monthKey] = ['paket_count' => N, 'total_kerugian' => X, 'low_conf' => N, 'unresolved' => N]
        $brandMonthly = [];
        $brandInfo = []; // brand_id => brand_nama
        $totalPaketAll = 0;
        $totalKerugianAll = 0.0;

        foreach ($pakets as $paket) {
            $brandIdKey = $paket->brand_id;
            $brandNama = $paket->brand_nama;
            $tanggal = $paket->tanggal instanceof Carbon
                ? $paket->tanggal
                : Carbon::parse($paket->tanggal);
            $monthKey = $tanggal->format('Y-m');

            if (!isset($brandInfo[$brandIdKey])) {
                $brandInfo[$brandIdKey] = $brandNama;
            }
            if (!isset($brandMonthly[$brandIdKey])) {
                $brandMonthly[$brandIdKey] = [];
            }
            if (!isset($brandMonthly[$brandIdKey][$monthKey])) {
                $brandMonthly[$brandIdKey][$monthKey] = [
                    'paket_count' => 0,
                    'total_kerugian' => 0.0,
                    'low_confidence_count' => 0,
                    'ongkir_unresolved_count' => 0,
                ];
            }

            $brandMonthly[$brandIdKey][$monthKey]['paket_count']++;
            $brandMonthly[$brandIdKey][$monthKey]['total_kerugian'] += (float) ($paket->total_kerugian ?? 0);
            $totalPaketAll++;
            $totalKerugianAll += (float) ($paket->total_kerugian ?? 0);

            if ($paket->has_low_confidence) {
                $brandMonthly[$brandIdKey][$monthKey]['low_confidence_count']++;
            }
            if ($paket->ongkir_unresolved) {
                $brandMonthly[$brandIdKey][$monthKey]['ongkir_unresolved_count']++;
            }
        }

        // ── 4. Sort months and build chart_data + brand_summary ──
        $chartData = [];
        $brandSummary = [];
        $reliabilityScores = [];

        foreach ($brandInfo as $bId => $bNama) {
            $monthly = $brandMonthly[$bId] ?? [];
            ksort($monthly); // Sort by month ascending

            // Build monthly_trend array
            $monthlyTrend = [];
            $totalPaketBrand = 0;
            $totalKerugianBrand = 0.0;
            $lowConfAll = 0;
            $unresolvedAll = 0;

            foreach ($monthly as $monthKey => $data) {
                $monthDate = Carbon::createFromFormat('Y-m', $monthKey);
                $monthlyTrend[] = [
                    'month' => $monthKey,
                    'label' => $monthDate->format('M Y'),
                    'paket_count' => $data['paket_count'],
                    'total_kerugian' => round($data['total_kerugian'], 2),
                ];
                $totalPaketBrand += $data['paket_count'];
                $totalKerugianBrand += $data['total_kerugian'];
                $lowConfAll += $data['low_confidence_count'];
                $unresolvedAll += $data['ongkir_unresolved_count'];
            }

            // Calculate trend_paket_percent (latest month vs previous month)
            $monthKeys = array_keys($monthly);
            $trendPaketPercent = 0.0;
            $trendDirection = 'stable';
            if (count($monthKeys) >= 2) {
                $latestMonthKey = end($monthKeys);
                $prevMonthKey = $monthKeys[count($monthKeys) - 2];
                $latestCount = $monthly[$latestMonthKey]['paket_count'];
                $prevCount = $monthly[$prevMonthKey]['paket_count'];
                if ($prevCount > 0) {
                    $trendPaketPercent = round((($latestCount - $prevCount) / $prevCount) * 100, 1);
                    $trendDirection = $trendPaketPercent > 0 ? 'up' : ($trendPaketPercent < 0 ? 'down' : 'stable');
                } elseif ($latestCount > 0) {
                    $trendDirection = 'up';
                }
            }

            // Calculate reliability score (Option 1 formula)
            // penalti_trend: only if rising
            $penaltiTrend = $trendPaketPercent > 0 ? min(30, $trendPaketPercent * 1.5) : 0;
            // penalti_confidence
            $penaltiConfidence = $totalPaketBrand > 0
                ? ($lowConfAll / $totalPaketBrand) * 40
                : 0;
            // penalti_unresolved
            $penaltiUnresolved = $totalPaketBrand > 0
                ? ($unresolvedAll / $totalPaketBrand) * 30
                : 0;

            $reliabilityScore = max(0, min(100, (int) round(100 - $penaltiTrend - $penaltiConfidence - $penaltiUnresolved)));
            $reliabilityScores[] = $reliabilityScore;

            // Calculate percentages
            $lowConfPct = $totalPaketBrand > 0 ? round(($lowConfAll / $totalPaketBrand) * 100, 1) : 0;
            $unresolvedPct = $totalPaketBrand > 0 ? round(($unresolvedAll / $totalPaketBrand) * 100, 1) : 0;

            // Build chart_data entry
            $chartData[] = [
                'brand_id' => (int) $bId,
                'brand_nama' => $bNama,
                'monthly_trend' => $monthlyTrend,
                'reliability_score' => $reliabilityScore,
            ];

            // Build brand_summary entry
            $brandSummary[] = [
                'brand_id' => (int) $bId,
                'brand_nama' => $bNama,
                'total_paket' => $totalPaketBrand,
                'total_kerugian' => round($totalKerugianBrand, 2),
                'avg_kerugian_per_paket' => $totalPaketBrand > 0
                    ? round($totalKerugianBrand / $totalPaketBrand, 2)
                    : 0.0,
                'trend_paket_percent' => $trendPaketPercent,
                'trend_direction' => $trendDirection,
                'reliability_score' => $reliabilityScore,
                'has_low_confidence_pct' => $lowConfPct,
                'ongkir_unresolved_pct' => $unresolvedPct,
            ];
        }

        // Sort brand_summary by total_paket descending
        usort($brandSummary, fn($a, $b) => $b['total_paket'] <=> $a['total_paket']);

        // Sort chart_data to match brand_summary order
        $brandOrder = array_column($brandSummary, 'brand_id');
        usort($chartData, function ($a, $b) use ($brandOrder) {
            return array_search($a['brand_id'], $brandOrder) <=> array_search($b['brand_id'], $brandOrder);
        });

        // Calculate summary metrics
        $brandCount = count($brandInfo);
        $monthCount = count(array_unique(array_keys($monthly ?? ['' => true])));
        $avgMonthlyPaket = $monthCount > 0 && $brandCount > 0
            ? round($totalPaketAll / ($monthCount * $brandCount), 1)
            : 0;
        $avgReliabilityScore = !empty($reliabilityScores)
            ? round(array_sum($reliabilityScores) / count($reliabilityScores), 1)
            : 0;

        return [
            'meta' => [
                'from' => $from?->toDateString(),
                'to' => $to->toDateString(),
                'brand_count' => $brandCount,
                'total_paket' => $totalPaketAll,
                'oldest_data_month' => $oldestDataMonth,
            ],
            'summary' => [
                'avg_monthly_paket' => $avgMonthlyPaket,
                'total_brand_count' => $brandCount,
                'total_kerugian' => round($totalKerugianAll, 2),
                'avg_reliability_score' => $avgReliabilityScore,
            ],
            'chart_data' => $chartData,
            'brand_summary' => $brandSummary,
        ];
    }
}
