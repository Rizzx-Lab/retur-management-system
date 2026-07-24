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
}
