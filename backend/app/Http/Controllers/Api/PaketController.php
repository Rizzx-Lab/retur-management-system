<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaketRetur;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * PaketController - Admin listing and detail for PaketRetur (package/parcel data)
 *
 * Endpoints:
 *   GET /api/paket/list  - Paginated, searchable, filterable list
 *   GET /api/paket/{id}  - Full detail with DataProduk (Tahap 2 items)
 *
 * Guarded by: ['auth:sanctum', 'role:atasan']
 *
 * @see PaketRetur model
 * @see DataResi model
 * @see DataProduk model
 */
class PaketController extends Controller
{
    /**
     * GET /api/paket/list
     *
     * Paginated list of PaketRetur records with eager-loaded relations.
     * Supports search, status filter, brand/platform/ekspedisi filters, and date range.
     *
     * Query params:
     *   - search         string   matches nomor_resi, kode_transit, kota_pelanggan, nama_penerima
     *   - status         string   filter by status (draft|tahap1_completed|tahap2_completed|synced)
     *   - brand_id       int      filter by brand
     *   - platform_id    int      filter by platform
     *   - ekspedisi_id   int      filter by ekspedisi
     *   - date_from      string   YYYY-MM-DD, filter by tanggal >= date_from
     *   - date_to        string   YYYY-MM-DD, filter by tanggal <= date_to
     *   - page           int      page number (default 1)
     *   - per_page       int      items per page (default 20, max 100)
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:draft,tahap1_completed,tahap2_completed,synced',
            'brand_id' => 'nullable|integer|exists:enum_brand,id',
            'platform_id' => 'nullable|integer|exists:enum_platform,id',
            'ekspedisi_id' => 'nullable|integer|exists:enum_ekspedisi,id',
            'date_from' => 'nullable|date_format:Y-m-d',
            'date_to' => 'nullable|date_format:Y-m-d|after_or_equal:date_from',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $search = $request->query('search', '');
        $status = $request->query('status');
        $brandId = $request->query('brand_id');
        $platformId = $request->query('platform_id');
        $ekspedisiId = $request->query('ekspedisi_id');
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');
        $perPage = (int) $request->query('per_page', 20);

        $query = PaketRetur::with([
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'dataResi.jenisShipping',
            'workerTahap1',
            'workerTahap2',
            'tabelKode',
        ]);

        // Search: nomor_resi, kode_transit, kota_pelanggan, nama_penerima
        if ($search !== '') {
            $query->whereHas('dataResi', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $like = '%' . $search . '%';
                    $sub->where('nomor_resi', 'like', $like)
                        ->orWhere('kode_transit', 'like', $like)
                        ->orWhere('kota_pelanggan', 'like', $like)
                        ->orWhere('nama_penerima', 'like', $like)
                        ->orWhere('nama_pengirim', 'like', $like);
                });
            });
        }

        // Status filter
        if ($status !== null && $status !== '') {
            $query->where('status', $status);
        }

        // Brand filter
        if ($brandId !== null) {
            $query->whereHas('dataResi', fn ($q) => $q->where('brand_id', $brandId));
        }

        // Platform filter
        if ($platformId !== null) {
            $query->whereHas('dataResi', fn ($q) => $q->where('platform_id', $platformId));
        }

        // Ekspedisi filter
        if ($ekspedisiId !== null) {
            $query->whereHas('dataResi', fn ($q) => $q->where('ekspedisi_id', $ekspedisiId));
        }

        // Date range filter
        if ($dateFrom !== null && $dateFrom !== '') {
            $query->whereDate('tanggal', '>=', $dateFrom);
        }

        if ($dateTo !== null && $dateTo !== '') {
            $query->whereDate('tanggal', '<=', $dateTo);
        }

        // Order by newest first
        $query->orderBy('tanggal', 'desc');

        $paginated = $query->paginate($perPage);

        $rows = collect($paginated->items())->map(fn ($p) => $this->formatListRow($p));

        return response()->json([
            'success' => true,
            'data' => $rows,
            'current_page' => $paginated->currentPage(),
            'last_page' => $paginated->lastPage(),
            'per_page' => $paginated->perPage(),
            'total' => $paginated->total(),
        ]);
    }

    /**
     * GET /api/paket/{id}
     *
     * Full detail for a single PaketRetur, including DataResi and DataProduk list.
     * This extends the existing ResiController::show() by also including DataProduk
     * (Tahap 2 items) which ResiController does not load.
     *
     * @param string $id UUID of paket_retur
     * @return JsonResponse
     */
    public function show(string $id): JsonResponse
    {
        $paket = PaketRetur::with([
            'dataResi.jenisShipping',
            'dataResi.brand',
            'dataResi.platform',
            'dataResi.ekspedisi',
            'tabelKode',
            'workerTahap1',
            'workerTahap2',
            'dataProduk.masterProduk',
        ])->find($id);

        if (!$paket) {
            return response()->json([
                'success' => false,
                'message' => 'Paket tidak ditemukan.',
            ], 404);
        }

        $dataResi = $paket->dataResi;

        return response()->json([
            'success' => true,
            'paket' => [
                'id' => $paket->id,
                'tanggal' => $paket->tanggal->toIso8601String(),
                'status' => $paket->status,
                'total_kerugian' => $paket->total_kerugian,
                'total_kerugian_produk' => $paket->total_kerugian_produk,
                'ongkir_kerugian' => $paket->ongkir_kerugian,
                'sheets_row_id' => $paket->sheets_row_id,
                'synced_at' => $paket->synced_at?->toIso8601String(),
                'worker_tahap1' => $paket->workerTahap1 ? [
                    'id' => $paket->workerTahap1->id,
                    'name' => $paket->workerTahap1->name,
                ] : null,
                'worker_tahap2' => $paket->workerTahap2 ? [
                    'id' => $paket->workerTahap2->id,
                    'name' => $paket->workerTahap2->name,
                ] : null,
                'tahap1_completed_at' => $paket->tahap1_completed_at?->toIso8601String(),
                'tahap2_completed_at' => $paket->tahap2_completed_at?->toIso8601String(),
            ],
            'data_resi' => $dataResi ? [
                'id' => $dataResi->id,
                'jenis_shipping' => $dataResi->jenisShipping ? [
                    'id' => $dataResi->jenisShipping->id,
                    'nama' => $dataResi->jenisShipping->nama,
                ] : null,
                'kode_transit' => $dataResi->kode_transit,
                'nomor_resi' => $dataResi->nomor_resi,
                'nama_pengirim' => $dataResi->nama_pengirim,
                'kota_pengirim' => $dataResi->kota_pengirim,
                'nama_penerima' => $dataResi->nama_penerima,
                'kota_penerima' => $dataResi->kota_penerima,
                'kota_pelanggan' => $dataResi->kota_pelanggan,
                'nama_pelanggan_resolved' => $dataResi->nama_pelanggan_resolved,
                'brand' => $dataResi->brand ? [
                    'id' => $dataResi->brand->id,
                    'nama' => $dataResi->brand->nama,
                ] : null,
                'platform' => $dataResi->platform ? [
                    'id' => $dataResi->platform->id,
                    'nama' => $dataResi->platform->nama,
                ] : null,
                'ekspedisi' => $dataResi->ekspedisi ? [
                    'id' => $dataResi->ekspedisi->id,
                    'nama' => $dataResi->ekspedisi->nama,
                ] : null,
                'ocr_text_raw' => $dataResi->ocr_text_raw,
                'foto_isi_paket_path' => $dataResi->foto_isi_paket_path,
                'confidence_scores' => $dataResi->confidence_scores,
                'has_low_confidence' => $dataResi->has_low_confidence,
            ] : null,
            'tabel_kode' => $paket->tabelKode ? [
                'id' => $paket->tabelKode->id,
                'kode_toko' => $paket->tabelKode->kode_toko,
            ] : null,
            'data_produk' => $paket->dataProduk->map(fn ($dp) => [
                'id' => $dp->id,
                'nama_produk_snapshot' => $dp->nama_produk_snapshot,
                'barcode_snapshot' => $dp->barcode_snapshot,
                'brand_snapshot' => $dp->brand_snapshot,
                'qty' => $dp->qty,
                'harga_satuan_snapshot' => $dp->harga_satuan_snapshot,
                'kerugian_per_baris' => $dp->kerugian_per_baris,
                'catatan' => $dp->catatan,
                'is_manual_input' => $dp->is_manual_input,
                'master_produk_id' => $dp->master_produk_id,
            ])->all(),
        ]);
    }

    /**
     * Format a PaketRetur model into a list row for the admin table.
     */
    private function formatListRow(PaketRetur $paket): array
    {
        $dataResi = $paket->dataResi;

        return [
            'id' => $paket->id,
            'tanggal' => $paket->tanggal->toIso8601String(),
            'status' => $paket->status,
            'nomor_resi' => $dataResi?->nomor_resi,
            'kode_transit' => $dataResi?->kode_transit,
            'kota_pelanggan' => $dataResi?->kota_pelanggan,
            'kode_toko' => $paket->tabelKode?->kode_toko,
            'brand' => $dataResi?->brand?->nama,
            'platform' => $dataResi?->platform?->nama,
            'ekspedisi' => $dataResi?->ekspedisi?->nama,
            'jenis_shipping' => $dataResi?->jenisShipping?->nama,
            'worker_tahap1' => $paket->workerTahap1?->name,
            'worker_tahap2' => $paket->workerTahap2?->name,
            'total_kerugian' => $paket->total_kerugian,
            'total_kerugian_produk' => $paket->total_kerugian_produk,
            'ongkir_kerugian' => $paket->ongkir_kerugian,
            'has_low_confidence' => $dataResi?->has_low_confidence ?? false,
        ];
    }
}
