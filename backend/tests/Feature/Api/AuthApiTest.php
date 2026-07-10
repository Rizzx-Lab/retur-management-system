<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use DatabaseMigrations;

    // ========================================
    // LOGIN TESTS
    // ========================================

    public function test_login_success_worker(): void
    {
        $user = User::factory()->workerTahap1()->create([
            'email' => 'andi@returapp.local',
            'password' => 'password',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'andi@returapp.local',
            'password' => 'password',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Login berhasil.',
                'redirect_to' => '/worker',
                'token_type' => 'Bearer',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => 'andi@returapp.local',
                    'role' => User::ROLE_WORKER_TAHAP1,
                ],
            ])
            ->assertJsonStructure([
                'success',
                'message',
                'token',
                'token_type',
                'expires_in',
                'user' => ['id', 'name', 'email', 'role'],
                'redirect_to',
            ]);

        // Token expires_in should be 7 days (604800 seconds)
        $this->assertEquals(604800, $response->json('expires_in'));

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_login_success_atasan(): void
    {
        User::factory()->atasan()->create([
            'email' => 'fariz@returapp.local',
            'password' => 'password',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'fariz@returapp.local',
            'password' => 'password',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('redirect_to', '/dashboard')
            ->assertJsonPath('user.role', User::ROLE_ATASAN)
            ->assertJsonStructure(['expires_in', 'token_type']);
    }

    public function test_login_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'andi@returapp.local',
            'password' => 'password',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'andi@returapp.local',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_inactive_user(): void
    {
        User::factory()->inactive()->create([
            'email' => 'inactive@returapp.local',
            'password' => 'password',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'inactive@returapp.local',
            'password' => 'password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_requires_email_and_password(): void
    {
        $response = $this->postJson('/api/auth/login', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_login_rate_limiting(): void
    {
        $user = User::factory()->create([
            'password' => 'password',
        ]);

        // Make 5 failed login attempts (should all pass through)
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ]);
        }

        // 6th attempt should be rate limited
        $response = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(429);
    }

    // ========================================
    // TOKEN EXPIRATION TESTS
    // ========================================

    public function test_login_creates_token_with_expiration(): void
    {
        $user = User::factory()->create([
            'email' => 'test@returapp.local',
            'password' => 'password',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'test@returapp.local',
            'password' => 'password',
        ]);

        $response->assertStatus(200);

        // Check token has expiration set
        $token = $user->fresh()->tokens()->first();
        $this->assertNotNull($token->expires_at);
        $this->assertTrue($token->expires_at->isFuture());
    }

    public function test_authenticated_request_with_valid_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('auth-token')->plainTextToken;

        $response = $this->withToken($token)->getJson('/api/auth/me');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'user' => [
                    'id' => $user->id,
                    'email' => $user->email,
                ],
            ]);
    }

    public function test_request_without_token_returns_401(): void
    {
        $response = $this->getJson('/api/auth/me');

        $response->assertStatus(401)
            ->assertJson([
                'success' => false,
                'message' => 'Unauthenticated.',
            ]);
    }

    // ========================================
    // REFRESH TOKEN TESTS
    // ========================================

    public function test_refresh_token_success(): void
    {
        $user = User::factory()->create();
        $oldToken = $user->createToken('auth-token')->plainTextToken;

        // Verify old token exists
        $this->assertDatabaseCount('personal_access_tokens', 1);

        // Refresh token
        $response = $this->withToken($oldToken)->postJson('/api/auth/refresh');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Token berhasil di-refresh.',
                'token_type' => 'Bearer',
            ])
            ->assertJsonStructure([
                'success',
                'message',
                'token',
                'token_type',
                'expires_in',
                'user',
            ]);

        // Old token should be deleted
        $this->assertDatabaseCount('personal_access_tokens', 1);

        // New token should work
        $newToken = $response->json('token');
        $meResponse = $this->withToken($newToken)->getJson('/api/auth/me');
        $meResponse->assertStatus(200);
    }

    public function test_refresh_requires_authentication(): void
    {
        $response = $this->postJson('/api/auth/refresh');

        $response->assertStatus(401);
    }

    // ========================================
    // LOGOUT TESTS
    // ========================================

    public function test_logout_revokes_all_tokens_by_default(): void
    {
        $user = User::factory()->create();

        // Create multiple tokens
        $token1 = $user->createToken('device-1')->plainTextToken;
        $token2 = $user->createToken('device-2')->plainTextToken;

        $this->assertDatabaseCount('personal_access_tokens', 2);

        // Logout (default: logout_all=true)
        $response = $this->withToken($token1)->postJson('/api/auth/logout');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Logout berhasil dari semua perangkat.',
            ]);

        // All tokens should be deleted
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_logout_current_device_only(): void
    {
        $user = User::factory()->create();

        // Create multiple tokens
        $token1 = $user->createToken('device-1')->plainTextToken;
        $token2 = $user->createToken('device-2')->plainTextToken;

        $this->assertDatabaseCount('personal_access_tokens', 2);

        // Logout current device only
        $response = $this->withToken($token1)->postJson('/api/auth/logout?logout_all=false');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Logout berhasil dari perangkat ini.',
            ]);

        // Other token should still exist
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_logout_requires_authentication(): void
    {
        $response = $this->postJson('/api/auth/logout');

        $response->assertStatus(401);
    }

    // ========================================
    // ME (CURRENT USER) TESTS
    // ========================================

    public function test_me_returns_authenticated_user(): void
    {
        $user = User::factory()->workerTahap1()->create();

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/auth/me');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                ],
            ]);
    }

    public function test_me_requires_authentication(): void
    {
        $response = $this->getJson('/api/auth/me');

        $response->assertStatus(401);
    }

    // ========================================
    // PASSWORD VALIDATION TESTS (User Creation)
    // ========================================

    public function test_create_user_requires_strong_password(): void
    {
        $atasan = User::factory()->atasan()->create();

        Sanctum::actingAs($atasan, ['*']);

        // Password too short
        $response = $this->postJson('/api/users', [
            'name' => 'New User',
            'email' => 'new@returapp.local',
            'password' => 'weak',
            'password_confirmation' => 'weak',
            'role' => User::ROLE_WORKER_TAHAP1,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        // Password without uppercase
        $response = $this->postJson('/api/users', [
            'name' => 'New User',
            'email' => 'new@returapp.local',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => User::ROLE_WORKER_TAHAP1,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        // Password without number
        $response = $this->postJson('/api/users', [
            'name' => 'New User',
            'email' => 'new@returapp.local',
            'password' => 'PasswordOnly',
            'password_confirmation' => 'PasswordOnly',
            'role' => User::ROLE_WORKER_TAHAP1,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    public function test_create_user_accepts_valid_password(): void
    {
        $atasan = User::factory()->atasan()->create();

        Sanctum::actingAs($atasan, ['*']);

        $response = $this->postJson('/api/users', [
            'name' => 'New User',
            'email' => 'new@returapp.local',
            'password' => 'Password123',
            'password_confirmation' => 'Password123',
            'role' => User::ROLE_WORKER_TAHAP1,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'message' => 'User berhasil dibuat.',
            ]);
    }

    public function test_create_user_requires_password_confirmation(): void
    {
        $atasan = User::factory()->atasan()->create();

        Sanctum::actingAs($atasan, ['*']);

        $response = $this->postJson('/api/users', [
            'name' => 'New User',
            'email' => 'new@returapp.local',
            'password' => 'Password123',
            // No password_confirmation
            'role' => User::ROLE_WORKER_TAHAP1,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    // ========================================
    // USER DEACTIVATION SECURITY TESTS
    // ========================================

    public function test_cannot_deactivate_self(): void
    {
        $atasan = User::factory()->atasan()->create();

        Sanctum::actingAs($atasan, ['*']);

        $response = $this->deleteJson("/api/users/{$atasan->id}");

        $response->assertStatus(403)
            ->assertJson([
                'success' => false,
                'message' => 'Tidak dapat menonaktifkan akun sendiri.',
            ]);

        // User should still be active
        $this->assertTrue($atasan->fresh()->is_active);
    }

    public function test_cannot_deactivate_last_atasan(): void
    {
        // Create atasan1 (will become inactive - simulating a scenario where
        // an atasan is about to leave but is deactivating their replacement)
        $atasan1 = User::factory()->atasan()->create([
            'is_active' => false, // Inactive (e.g., resigned employee)
        ]);

        // Create atasan2 (this is the LAST active atasan)
        $atasan2 = User::factory()->atasan()->create();

        // Verify we have exactly 1 active atasan
        $activeCount = User::where('role', User::ROLE_ATASAN)
            ->where('is_active', true)
            ->count();
        $this->assertEquals(1, $activeCount);

        // Create a token for atasan1 (even though inactive)
        // Note: In production, inactive users can't login, but existing tokens
        // might still be valid until they expire. This tests the business rule.
        $token = $atasan1->createToken('test-token')->plainTextToken;

        // Try to deactivate atasan2 (the last active atasan)
        $response = $this->withToken($token)->deleteJson("/api/users/{$atasan2->id}");

        $response->assertStatus(403)
            ->assertJson([
                'success' => false,
                'message' => 'Tidak dapat menonaktifkan atasan terakhir.',
            ]);

        // User should still be active
        $atasan2->refresh();
        $this->assertTrue($atasan2->is_active);
    }

    public function test_can_deactivate_other_user(): void
    {
        $atasan = User::factory()->atasan()->create();
        $worker = User::factory()->workerTahap1()->create();

        Sanctum::actingAs($atasan, ['*']);

        $response = $this->deleteJson("/api/users/{$worker->id}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'User berhasil dinonaktifkan.',
            ]);

        // Worker should be deactivated
        $this->assertFalse($worker->fresh()->is_active);
    }

    public function test_can_deactivate_inactive_user(): void
    {
        $atasan = User::factory()->atasan()->create();
        $otherAtasan = User::factory()->atasan()->create();
        $worker = User::factory()->workerTahap1()->inactive()->create();

        Sanctum::actingAs($atasan, ['*']);

        $response = $this->deleteJson("/api/users/{$worker->id}");

        // Should succeed even if already inactive
        $response->assertStatus(200);
    }
}
