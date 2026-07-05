<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CreateMasterHargaOngkirRequest;
use App\Http\Requests\Api\UpdateMasterHargaOngkirRequest;
use App\Models\MasterHargaOngkirKota;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * MasterHargaOngkirController - CRUD for master_harga_ongkir_kota.
 *
 * Handles:
 *   - Listing all cities with ongkir
 *   - Creating new entries
 *   - Updating entries
 *   - Deleting entries (allowed — no FK references)
 *
 * NOTE: Authentication is not yet implemented.
 */
class MasterHargaOngkirController extends Controller
{
    /**
     * GET /api/master/harga-ongkir
     *
     * List all harga ongkir entries with pagination.
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = (int) $request->query('per_page', 20);
        $perPage = max(5, min(100, $perPage));
        $search = $request->query('search', '');
        $zona = $request->query('zona', '');
        $includeInactive = $request->boolean('include_inactive', false);

        $query = MasterHargaOngkirKota::query();

        if (!$includeInactive) {
            $query->where('is_active', true);
        }

        if ($search) {
            $query->where('kota', 'like', "%{$search}%");
        }

        if ($zona) {
            $query->where('zona', $zona);
        }

        $items = $query->orderBy('kota')->paginate($perPage);

        return response()->json($items);
    }

    /**
     * GET /api/master/harga-ongkir/{id}
     *
     * Get a single harga ongkir entry.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function show(int $id): JsonResponse
    {
        $item = MasterHargaOngkirKota::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Entry tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    /**
     * POST /api/master/harga-ongkir
     *
     * Create a new harga ongkir entry.
     *
     * @param CreateMasterHargaOngkirRequest $request
     * @return JsonResponse
     */
    public function store(CreateMasterHargaOngkirRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $item = MasterHargaOngkirKota::create($data);

        return response()->json([
            'success' => true,
            'message' => 'Harga ongkir berhasil dibuat.',
            'data' => $item,
        ], 201);
    }

    /**
     * PATCH /api/master/harga-ongkir/{id}
     *
     * Update a harga ongkir entry.
     *
     * @param UpdateMasterHargaOngkirRequest $request
     * @param int $id
     * @return JsonResponse
     */
    public function update(UpdateMasterHargaOngkirRequest $request, int $id): JsonResponse
    {
        $item = MasterHargaOngkirKota::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Entry tidak ditemukan.',
            ], 404);
        }

        $item->update($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Harga ongkir berhasil diperbarui.',
            'data' => $item,
        ]);
    }

    /**
     * DELETE /api/master/harga-ongkir/{id}
     *
     * Delete a harga ongkir entry.
     * Allowed — no FK references to this table yet.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function destroy(int $id): JsonResponse
    {
        $item = MasterHargaOngkirKota::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Entry tidak ditemukan.',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Harga ongkir berhasil dihapus.',
        ]);
    }
}
