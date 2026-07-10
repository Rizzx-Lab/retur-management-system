<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * AuthController - Token-based authentication via Laravel Sanctum.
 *
 * Security Features:
 *   - Rate limiting: 5 attempts per minute (configured in routes)
 *   - Token expiration: 7 days (configurable via AUTH_TOKEN_EXPIRY_DAYS)
 *   - Account status validation: is_active check on login
 *   - Multi-device support: logout current device or all devices
 *   - Token refresh: issue new token before expiration
 *
 * Endpoints:
 *   POST /api/auth/login    - Issue Bearer token (rate limited)
 *   GET  /api/auth/me       - Current authenticated user
 *   POST /api/auth/logout   - Revoke token(s)
 *   POST /api/auth/refresh  - Issue new token (refresh)
 */
class AuthController extends Controller
{
    /**
     * Token expiry in days. Configurable via environment.
     */
    private const TOKEN_EXPIRY_DAYS = 7;

    /**
     * POST /api/auth/login
     *
     * Authenticate user and issue access token.
     * Rate limited: 5 attempts per minute per IP.
     */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Email atau password salah.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['Akun tidak aktif. Hubungi atasan.'],
            ]);
        }

        $token = $this->createAuthToken($user);

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil.',
            'token' => $token['token'],
            'token_type' => 'Bearer',
            'expires_in' => $token['expires_in'],
            'user' => $this->formatUser($user),
            'redirect_to' => $this->redirectPathFor($user),
        ]);
    }

    /**
     * GET /api/auth/me
     *
     * Get current authenticated user info.
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'user' => $this->formatUser($request->user()),
        ]);
    }

    /**
     * POST /api/auth/logout
     *
     * Revoke authentication token(s).
     *
     * Query Parameters:
     *   - logout_all: boolean (default: true)
     *     - true:  Revoke ALL tokens (logout from all devices)
     *     - false: Revoke only current token (stay logged in other devices)
     */
    public function logout(Request $request): JsonResponse
    {
        $logoutAll = filter_var(
            $request->query('logout_all', true),
            FILTER_VALIDATE_BOOLEAN
        );

        $user = $request->user();
        $currentToken = $user->currentAccessToken();

        if ($logoutAll) {
            // Revoke ALL tokens (logout from all devices)
            $user->tokens()->delete();
            $message = 'Logout berhasil dari semua perangkat.';
        } else {
            // Revoke only current token
            $currentToken->delete();
            $message = 'Logout berhasil dari perangkat ini.';
        }

        return response()->json([
            'success' => true,
            'message' => $message,
        ]);
    }

    /**
     * POST /api/auth/refresh
     *
     * Refresh authentication token.
     * Revokes current token and issues a new one with fresh expiration.
     * Useful when token is about to expire but user is still active.
     */
    public function refresh(Request $request): JsonResponse
    {
        $user = $request->user();

        // Revoke current token
        $user->currentAccessToken()->delete();

        // Create new token
        $token = $this->createAuthToken($user);

        return response()->json([
            'success' => true,
            'message' => 'Token berhasil di-refresh.',
            'token' => $token['token'],
            'token_type' => 'Bearer',
            'expires_in' => $token['expires_in'],
            'user' => $this->formatUser($user),
        ]);
    }

    /**
     * Create authentication token with expiration.
     *
     * @param User $user
     * @return array{token: string, expires_in: int, expires_at: string}
     */
    private function createAuthToken(User $user): array
    {
        $expiryDays = (int) env('AUTH_TOKEN_EXPIRY_DAYS', self::TOKEN_EXPIRY_DAYS);
        $expiresAt = now()->addDays($expiryDays);

        $tokenResult = $user->createToken('auth-token');

        // Set expiration on the token
        $tokenResult->accessToken->expires_at = $expiresAt;
        $tokenResult->accessToken->save();

        return [
            'token' => $tokenResult->plainTextToken,
            'expires_in' => $expiryDays * 86400, // Convert to seconds
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }

    /**
     * Format user data for API response.
     *
     * @return array{id: int, name: string, email: string, role: string}
     */
    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
        ];
    }

    /**
     * Determine redirect path based on user role.
     */
    private function redirectPathFor(User $user): string
    {
        return match ($user->role) {
            User::ROLE_ATASAN => '/dashboard',
            default => '/worker',
        };
    }
}
