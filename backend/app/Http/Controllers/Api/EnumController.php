<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * EnumController
 *
 * Provides enum/lookup data for dropdowns in the worker UI (read).
 * Also handles CRUD operations for dashboard master data management (write).
 *
 * Read operations (existing):
 *   GET /api/enums/jenis-shipping
 *   GET /api/enums/ekspedisi
 *   GET /api/enums/platform
 *   GET /api/enums/brand
 *
 * Write operations (new — dashboard CRUD):
 *   POST   /api/enums/brand/{id?}
 *   PATCH  /api/enums/brand/{id}
 *   DELETE /api/enums/brand/{id}
 *   (same pattern for platform, ekspedisi, jenis_shipping)
 *
 * NOTE: Authentication is not yet implemented. All write operations are open.
 * Auth middleware (Atasan role check) will be added in a future auth prompt.
 *
 * @see context.md Section 6.1: Jenis Shipping, Brand, Platform, Ekspedisi must be dropdowns
 */
class EnumController extends Controller
{
    // =====================================================================
    // Read Operations (existing)
    // =====================================================================

    public function jenisShipping(): JsonResponse
    {
        $items = EnumJenisShipping::orderBy('nama')->get(['id', 'nama']);
        return response()->json($items);
    }

    public function ekspedisi(): JsonResponse
    {
        $items = EnumEkspedisi::orderBy('nama')->get(['id', 'nama']);
        return response()->json($items);
    }

    public function platform(): JsonResponse
    {
        $items = EnumPlatform::orderBy('nama')->get(['id', 'nama']);
        return response()->json($items);
    }

    public function brand(): JsonResponse
    {
        $items = EnumBrand::where('is_active', true)->orderBy('nama')->get(['id', 'nama', 'slug']);
        return response()->json($items);
    }

    // =====================================================================
    // Brand CRUD
    // =====================================================================

    /**
     * GET /api/enums/brand/list - List all brands (including inactive, for management)
     *
     * Always ordered by id ascending. Supports search on nama.
     * Includes real produk_count from master_produk and created_at for stats.
     */
    public function brandList(Request $request): JsonResponse
    {
        $includeInactive = $request->boolean('include_inactive', false);
        $search = $request->query('search', '');
        $query = EnumBrand::query();

        if (!$includeInactive) {
            $query->where('is_active', true);
        }

        if ($search !== '') {
            $query->where('nama', 'like', '%' . $search . '%');
        }

        // Eager load produk count using withCount (avoids N+1 query problem)
        // Alias 'as produk_count' to match frontend field name
        $query->withCount(['masterProduk as produk_count']);

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('id', 'asc')->get(['id', 'nama', 'slug', 'kategori', 'is_active', 'created_at']),
        ]);
    }

    /**
     * POST /api/enums/brand - Create a new brand
     */
    public function brandStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => 'required|string|max:200|unique:enum_brand,nama',
            'slug' => 'nullable|string|max:100|unique:enum_brand,slug',
            'kategori' => 'nullable|string|max:100',
            'is_active' => 'nullable|boolean',
        ]);

        // Auto-generate slug from nama if not provided
        if (empty($validated['slug'])) {
            $validated['slug'] = \Illuminate\Support\Str::slug($validated['nama']);
        }

        $validated['is_active'] = $validated['is_active'] ?? true;

        $brand = EnumBrand::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Brand berhasil dibuat.',
            'data' => $brand,
        ], 201);
    }

    /**
     * GET /api/enums/brand/{id} - Get single brand
     */
    public function brandShow(int $id): JsonResponse
    {
        $brand = EnumBrand::find($id);

        if (!$brand) {
            return response()->json([
                'success' => false,
                'message' => 'Brand tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $brand,
        ]);
    }

    /**
     * PATCH /api/enums/brand/{id} - Update a brand
     */
    public function brandUpdate(Request $request, int $id): JsonResponse
    {
        $brand = EnumBrand::find($id);

        if (!$brand) {
            return response()->json([
                'success' => false,
                'message' => 'Brand tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'nama' => 'sometimes|string|max:200|unique:enum_brand,nama,' . $id,
            'slug' => 'sometimes|nullable|string|max:100|unique:enum_brand,slug,' . $id,
            'kategori' => 'nullable|string|max:100',
            'is_active' => 'sometimes|boolean',
        ]);

        $brand->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Brand berhasil diperbarui.',
            'data' => $brand,
        ]);
    }

    /**
     * DELETE /api/enums/brand/{id} - Delete a brand
     *
     * Deletion is blocked if the brand is referenced by:
     *   - master_produk (via brand_id)
     *   - tabel_kode (via brand_id)
     *   - data_resi (via brand_id)
     */
    public function brandDestroy(int $id): JsonResponse
    {
        $brand = EnumBrand::find($id);

        if (!$brand) {
            return response()->json([
                'success' => false,
                'message' => 'Brand tidak ditemukan.',
            ], 404);
        }

        // Check for references
        $references = [];
        if ($brand->masterProduk()->count() > 0) {
            $references[] = 'master_produk';
        }
        if ($brand->tabelKode()->count() > 0) {
            $references[] = 'tabel_kode';
        }
        if ($brand->dataResi()->count() > 0) {
            $references[] = 'data_resi';
        }

        if (count($references) > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Brand tidak dapat dihapus karena digunakan di: ' . implode(', ', $references) . '. Pertimbangkan untuk menonaktifkan (is_active = false) sebagai gantinya.',
            ], 422);
        }

        $brand->delete();

        return response()->json([
            'success' => true,
            'message' => 'Brand berhasil dihapus.',
        ]);
    }

    // =====================================================================
    // Platform CRUD
    // =====================================================================

    /**
     * GET /api/enums/platform/list - List all platforms (supports search)
     *
     * NOTE: enum_platform does NOT have an is_active column, so the
     * include_inactive parameter is accepted but ignored here.
     */
    public function platformList(Request $request): JsonResponse
    {
        $search = $request->query('search', '');
        $query = EnumPlatform::query();

        if ($search !== '') {
            $query->where('nama', 'like', '%' . $search . '%');
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('id', 'asc')->get(['id', 'nama', 'slug', 'logo_url']),
        ]);
    }

    /**
     * POST /api/enums/platform - Create a new platform
     */
    public function platformStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => 'required|string|max:200|unique:enum_platform,nama',
            'slug' => 'nullable|string|max:100|unique:enum_platform,slug',
            'logo_url' => 'nullable|string|max:2000',
        ]);

        if (empty($validated['slug'])) {
            $validated['slug'] = \Illuminate\Support\Str::slug($validated['nama']);
        }

        $platform = EnumPlatform::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Platform berhasil dibuat.',
            'data' => $platform,
        ], 201);
    }

    /**
     * GET /api/enums/platform/{id} - Get single platform
     */
    public function platformShow(int $id): JsonResponse
    {
        $platform = EnumPlatform::find($id);

        if (!$platform) {
            return response()->json([
                'success' => false,
                'message' => 'Platform tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $platform,
        ]);
    }

    /**
     * PATCH /api/enums/platform/{id} - Update a platform
     */
    public function platformUpdate(Request $request, int $id): JsonResponse
    {
        $platform = EnumPlatform::find($id);

        if (!$platform) {
            return response()->json([
                'success' => false,
                'message' => 'Platform tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'nama' => 'sometimes|string|max:200|unique:enum_platform,nama,' . $id,
            'slug' => 'sometimes|nullable|string|max:100|unique:enum_platform,slug,' . $id,
            'logo_url' => 'nullable|string|max:2000',
        ]);

        $platform->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Platform berhasil diperbarui.',
            'data' => $platform,
        ]);
    }

    /**
     * DELETE /api/enums/platform/{id} - Delete a platform
     *
     * Deletion blocked if referenced by data_resi or tabel_kode.
     */
    public function platformDestroy(int $id): JsonResponse
    {
        $platform = EnumPlatform::find($id);

        if (!$platform) {
            return response()->json([
                'success' => false,
                'message' => 'Platform tidak ditemukan.',
            ], 404);
        }

        $references = [];
        if ($platform->dataResi()->count() > 0) {
            $references[] = 'data_resi';
        }
        if ($platform->tabelKode()->count() > 0) {
            $references[] = 'tabel_kode';
        }

        if (count($references) > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Platform tidak dapat dihapus karena digunakan di: ' . implode(', ', $references) . '.',
            ], 422);
        }

        $platform->delete();

        return response()->json([
            'success' => true,
            'message' => 'Platform berhasil dihapus.',
        ]);
    }

    // =====================================================================
    // Ekspedisi CRUD
    // =====================================================================

    /**
     * GET /api/enums/ekspedisi/list - List all ekspedisi (supports search)
     */
    public function ekspedisiList(Request $request): JsonResponse
    {
        $search = $request->query('search', '');
        $query = EnumEkspedisi::query();

        if ($search !== '') {
            $query->where('nama', 'like', '%' . $search . '%');
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('id', 'asc')->get(['id', 'nama', 'logo_url', 'tipe_format']),
        ]);
    }

    /**
     * POST /api/enums/ekspedisi - Create a new ekspedisi
     */
    public function ekspedisiStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => 'required|string|max:200|unique:enum_ekspedisi,nama',
            'slug' => 'nullable|string|max:100',
            'logo_url' => 'nullable|string|max:2000',
            'tipe_format' => 'nullable|string|max:50',
            'catatan_ocr' => 'nullable|string',
        ]);

        $ekspedisi = EnumEkspedisi::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Ekspedisi berhasil dibuat.',
            'data' => $ekspedisi,
        ], 201);
    }

    /**
     * GET /api/enums/ekspedisi/{id} - Get single ekspedisi
     */
    public function ekspedisiShow(int $id): JsonResponse
    {
        $ekspedisi = EnumEkspedisi::find($id);

        if (!$ekspedisi) {
            return response()->json([
                'success' => false,
                'message' => 'Ekspedisi tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $ekspedisi,
        ]);
    }

    /**
     * PATCH /api/enums/ekspedisi/{id} - Update an ekspedisi
     */
    public function ekspedisiUpdate(Request $request, int $id): JsonResponse
    {
        $ekspedisi = EnumEkspedisi::find($id);

        if (!$ekspedisi) {
            return response()->json([
                'success' => false,
                'message' => 'Ekspedisi tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'nama' => 'sometimes|string|max:200|unique:enum_ekspedisi,nama,' . $id,
            'slug' => 'nullable|string|max:100',
            'logo_url' => 'nullable|string|max:2000',
            'tipe_format' => 'nullable|string|max:50',
            'catatan_ocr' => 'nullable|string',
        ]);

        $ekspedisi->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Ekspedisi berhasil diperbarui.',
            'data' => $ekspedisi,
        ]);
    }

    /**
     * DELETE /api/enums/ekspedisi/{id} - Delete an ekspedisi
     *
     * Deletion blocked if referenced by data_resi or tabel_kode.
     */
    public function ekspedisiDestroy(int $id): JsonResponse
    {
        $ekspedisi = EnumEkspedisi::find($id);

        if (!$ekspedisi) {
            return response()->json([
                'success' => false,
                'message' => 'Ekspedisi tidak ditemukan.',
            ], 404);
        }

        $references = [];
        if ($ekspedisi->dataResi()->count() > 0) {
            $references[] = 'data_resi';
        }
        if ($ekspedisi->tabelKode()->count() > 0) {
            $references[] = 'tabel_kode';
        }

        if (count($references) > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Ekspedisi tidak dapat dihapus karena digunakan di: ' . implode(', ', $references) . '.',
            ], 422);
        }

        $ekspedisi->delete();

        return response()->json([
            'success' => true,
            'message' => 'Ekspedisi berhasil dihapus.',
        ]);
    }

    // =====================================================================
    // Jenis Shipping CRUD
    // =====================================================================

    /**
     * GET /api/enums/jenis-shipping/list - List all jenis shipping (supports search)
     */
    public function jenisShippingList(Request $request): JsonResponse
    {
        $search = $request->query('search', '');
        $query = EnumJenisShipping::query();

        if ($search !== '') {
            $query->where('nama', 'like', '%' . $search . '%');
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('id', 'asc')->get(['id', 'nama', 'deskripsi']),
        ]);
    }

    /**
     * POST /api/enums/jenis-shipping - Create a new jenis shipping
     */
    public function jenisShippingStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => 'required|string|max:100|unique:enum_jenis_shipping,nama',
            'deskripsi' => 'nullable|string|max:255',
        ]);

        $item = EnumJenisShipping::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Jenis shipping berhasil dibuat.',
            'data' => $item,
        ], 201);
    }

    /**
     * GET /api/enums/jenis-shipping/{id} - Get single jenis shipping
     */
    public function jenisShippingShow(int $id): JsonResponse
    {
        $item = EnumJenisShipping::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Jenis shipping tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    /**
     * PATCH /api/enums/jenis-shipping/{id} - Update a jenis shipping
     */
    public function jenisShippingUpdate(Request $request, int $id): JsonResponse
    {
        $item = EnumJenisShipping::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Jenis shipping tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'nama' => 'sometimes|string|max:100|unique:enum_jenis_shipping,nama,' . $id,
            'deskripsi' => 'nullable|string|max:255',
        ]);

        $item->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Jenis shipping berhasil diperbarui.',
            'data' => $item,
        ]);
    }

    /**
     * DELETE /api/enums/jenis-shipping/{id} - Delete a jenis shipping
     *
     * Deletion blocked if referenced by data_resi.
     */
    public function jenisShippingDestroy(int $id): JsonResponse
    {
        $item = EnumJenisShipping::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Jenis shipping tidak ditemukan.',
            ], 404);
        }

        if ($item->dataResi()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Jenis shipping tidak dapat dihapus karena digunakan di data_resi.',
            ], 422);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Jenis shipping berhasil dihapus.',
        ]);
    }
}
