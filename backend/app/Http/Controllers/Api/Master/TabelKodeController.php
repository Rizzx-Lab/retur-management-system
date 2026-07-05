<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CreateTabelKodeRequest;
use App\Http\Requests\Api\UpdateTabelKodeRequest;
use App\Models\TabelKode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * TabelKodeController - CRUD for tabel_kode (Brand × Platform × Ekspedisi → Kode).
 *
 * Handles:
 *   - Listing all kode entries with pagination
 *   - Creating new entries
 *   - Updating entries
 *   - Deleting entries (blocked if referenced by paket_retur)
 *
 * NOTE: Authentication is not yet implemented.
 */
class TabelKodeController extends Controller
{
    /**
     * GET /api/master/tabel-kode
     *
     * List all tabel kode entries with pagination.
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = (int) $request->query('per_page', 20);
        $perPage = max(5, min(100, $perPage));
        $search = $request->query('search', '');
        $brandId = $request->query('brand_id');
        $platformId = $request->query('platform_id');
        $includeInactive = $request->boolean('include_inactive', false);

        $query = TabelKode::with(['brand', 'platform', 'ekspedisi'])
            ->orderBy('kode_toko');

        if (!$includeInactive) {
            $query->where('is_active', true);
        }

        if ($search) {
            $query->where('kode_toko', 'like', "%{$search}%");
        }

        if ($brandId) {
            $query->where('brand_id', $brandId);
        }

        if ($platformId) {
            $query->where('platform_id', $platformId);
        }

        $items = $query->paginate($perPage);

        return response()->json($items);
    }

    /**
     * GET /api/master/tabel-kode/{id}
     *
     * Get a single tabel kode entry.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function show(int $id): JsonResponse
    {
        $item = TabelKode::with(['brand', 'platform', 'ekspedisi'])->find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Kode tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    /**
     * POST /api/master/tabel-kode
     *
     * Create a new tabel kode entry.
     *
     * @param CreateTabelKodeRequest $request
     * @return JsonResponse
     */
    public function store(CreateTabelKodeRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $item = TabelKode::create($data);
        $item->load(['brand', 'platform', 'ekspedisi']);

        return response()->json([
            'success' => true,
            'message' => 'Kode berhasil dibuat.',
            'data' => $item,
        ], 201);
    }

    /**
     * PATCH /api/master/tabel-kode/{id}
     *
     * Update a tabel kode entry.
     *
     * @param UpdateTabelKodeRequest $request
     * @param int $id
     * @return JsonResponse
     */
    public function update(UpdateTabelKodeRequest $request, int $id): JsonResponse
    {
        $item = TabelKode::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Kode tidak ditemukan.',
            ], 404);
        }

        $item->update($request->validated());
        $item->load(['brand', 'platform', 'ekspedisi']);

        return response()->json([
            'success' => true,
            'message' => 'Kode berhasil diperbarui.',
            'data' => $item,
        ]);
    }

    /**
     * DELETE /api/master/tabel-kode/{id}
     *
     * Delete a tabel kode entry.
     * Blocked if the kode is referenced by any paket_retur.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function destroy(int $id): JsonResponse
    {
        $item = TabelKode::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Kode tidak ditemukan.',
            ], 404);
        }

        if ($item->paketRetur()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Kode tidak dapat dihapus karena sudah digunakan di paket retur. Pertimbangkan untuk menonaktifkan (is_active = false) sebagai gantinya.',
            ], 422);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Kode berhasil dihapus.',
        ]);
    }
}
