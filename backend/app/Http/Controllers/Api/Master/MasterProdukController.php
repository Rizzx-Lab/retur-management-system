<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CreateMasterProdukRequest;
use App\Http\Requests\Api\UpdateMasterProdukRequest;
use App\Models\MasterProduk;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * MasterProdukController - CRUD for master_produk (product catalog).
 *
 * Handles:
 *   - Listing all products with pagination
 *   - Creating new products
 *   - Updating products
 *   - Deleting products (blocked if referenced by data_produk)
 *
 * NOTE: Authentication is not yet implemented.
 */
class MasterProdukController extends Controller
{
    /**
     * GET /api/master/produk
     *
     * List all master products with pagination.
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
        $includeInactive = $request->boolean('include_inactive', false);

        $query = MasterProduk::with('brand')
            ->orderBy('nama_produk');

        if (!$includeInactive) {
            $query->where('is_active', true);
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('nama_produk', 'like', "%{$search}%")
                    ->orWhere('barcode', 'like', "%{$search}%");
            });
        }

        if ($brandId) {
            $query->where('brand_id', $brandId);
        }

        $produk = $query->paginate($perPage);

        return response()->json($produk);
    }

    /**
     * GET /api/master/produk/{id}
     *
     * Get a single master product.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function show(int $id): JsonResponse
    {
        $produk = MasterProduk::with('brand')->find($id);

        if (!$produk) {
            return response()->json([
                'success' => false,
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $produk,
        ]);
    }

    /**
     * POST /api/master/produk
     *
     * Create a new master product.
     *
     * @param CreateMasterProdukRequest $request
     * @return JsonResponse
     */
    public function store(CreateMasterProdukRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $produk = MasterProduk::create($data);
        $produk->load('brand');

        return response()->json([
            'success' => true,
            'message' => 'Produk berhasil dibuat.',
            'data' => $produk,
        ], 201);
    }

    /**
     * PATCH /api/master/produk/{id}
     *
     * Update a master product.
     *
     * @param UpdateMasterProdukRequest $request
     * @param int $id
     * @return JsonResponse
     */
    public function update(UpdateMasterProdukRequest $request, int $id): JsonResponse
    {
        $produk = MasterProduk::find($id);

        if (!$produk) {
            return response()->json([
                'success' => false,
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        $produk->update($request->validated());
        $produk->load('brand');

        return response()->json([
            'success' => true,
            'message' => 'Produk berhasil diperbarui.',
            'data' => $produk,
        ]);
    }

    /**
     * DELETE /api/master/produk/{id}
     *
     * Delete a master product.
     * Blocked if the product is referenced by any data_produk.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function destroy(int $id): JsonResponse
    {
        $produk = MasterProduk::find($id);

        if (!$produk) {
            return response()->json([
                'success' => false,
                'message' => 'Produk tidak ditemukan.',
            ], 404);
        }

        if ($produk->dataProduk()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Produk tidak dapat dihapus karena sudah digunakan di ' . $produk->dataProduk()->count() . ' entri retur. Pertimbangkan untuk menonaktifkan (is_active = false) sebagai gantinya.',
            ], 422);
        }

        $produk->delete();

        return response()->json([
            'success' => true,
            'message' => 'Produk berhasil dihapus.',
        ]);
    }
}
