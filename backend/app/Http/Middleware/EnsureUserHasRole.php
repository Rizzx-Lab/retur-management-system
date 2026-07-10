<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * EnsureUserHasRole - membatasi route berdasarkan kolom `role` di tabel users.
 *
 * Dipasang SETELAH middleware 'auth:sanctum' (butuh $request->user() sudah ada).
 * Bisa dipakai untuk 1 atau lebih role sekaligus, contoh:
 *
 *   Route::middleware(['auth:sanctum', 'role:atasan'])->group(...);
 *   Route::middleware(['auth:sanctum', 'role:worker_tahap1,worker_tahap2'])->group(...);
 */
class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user || !in_array($user->role, $roles, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke fitur ini.',
            ], 403);
        }

        return $next($request);
    }
}