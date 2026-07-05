<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CreateUserRequest;
use App\Http\Requests\Api\UpdateUserRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * UserController - User management for Atasan dashboard.
 *
 * Handles:
 *   - Listing all users with pagination
 *   - Creating new users (with role assignment)
 *   - Updating users (name, email, role, is_active, phone)
 *   - Deactivating users (soft delete via is_active = false)
 *
 * NOTE: Authentication is not yet implemented. This controller is open to all.
 * Auth middleware (Atasan role check) will be added in a future auth prompt.
 *
 * Per context.md Section 4: Atasan role controls user access
 */
class UserController extends Controller
{
    /**
     * GET /api/users
     *
     * List all users with pagination.
     * Returns user list with masked password.
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = (int) $request->query('per_page', 20);
        $perPage = max(5, min(100, $perPage));

        $users = User::orderBy('name')
            ->paginate($perPage, [
                'id',
                'name',
                'email',
                'role',
                'phone',
                'is_active',
                'created_at',
            ]);

        return response()->json($users);
    }

    /**
     * GET /api/users/{id}
     *
     * Get a single user by ID.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function show(int $id): JsonResponse
    {
        $user = User::find($id, [
            'id',
            'name',
            'email',
            'role',
            'phone',
            'is_active',
            'created_at',
        ]);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $user,
        ]);
    }

    /**
     * POST /api/users
     *
     * Create a new user.
     *
     * @param CreateUserRequest $request
     * @return JsonResponse
     */
    public function store(CreateUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $user = User::create($data);

        return response()->json([
            'success' => true,
            'message' => 'User berhasil dibuat.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'is_active' => $user->is_active,
                'created_at' => $user->created_at->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * PATCH /api/users/{id}
     *
     * Update an existing user.
     *
     * @param UpdateUserRequest $request
     * @param int $id
     * @return JsonResponse
     */
    public function update(UpdateUserRequest $request, int $id): JsonResponse
    {
        $user = User::find($id);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan.',
            ], 404);
        }

        $data = $request->validated();
        $user->update($data);

        return response()->json([
            'success' => true,
            'message' => 'User berhasil diperbarui.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'is_active' => $user->is_active,
                'updated_at' => $user->updated_at->toIso8601String(),
            ],
        ]);
    }

    /**
     * DELETE /api/users/{id}
     *
     * Deactivate a user (soft delete via is_active = false).
     * Users are not hard-deleted to preserve audit trail.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function destroy(int $id): JsonResponse
    {
        $user = User::find($id);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan.',
            ], 404);
        }

        // Prevent self-deactivation
        // TODO: Check against authenticated user when auth is implemented
        // For now, just deactivate
        $user->update(['is_active' => false]);

        return response()->json([
            'success' => true,
            'message' => 'User berhasil dinonaktifkan.',
        ]);
    }
}
