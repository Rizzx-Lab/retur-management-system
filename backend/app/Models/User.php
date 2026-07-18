<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * User role constants.
     * Per context.md Section 4: two roles - Worker, Atasan.
     */
    public const ROLE_WORKER = 'worker';
    public const ROLE_ATASAN = 'atasan';

    /**
     * @deprecated These constants are no longer valid role values.
     * They are retained as dead-end string aliases only because the
     * UserSeeder previously used them and some test files still reference
     * them in POST payloads (where the role validation fails on a
     * different field first, e.g. password). Do not use in new code.
     */
    public const ROLE_WORKER_TAHAP1 = 'worker_tahap1'; // deprecated
    public const ROLE_WORKER_TAHAP2 = 'worker_tahap2'; // deprecated

    public const ROLES = [
        self::ROLE_WORKER,
        self::ROLE_ATASAN,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'is_active',
        'phone',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Get packages processed by this worker (Tahap 1).
     */
    public function paketReturAsTahap1(): HasMany
    {
        return $this->hasMany(PaketRetur::class, 'worker_tahap1_id');
    }

    /**
     * Get packages processed by this worker (Tahap 2).
     */
    public function paketReturAsTahap2(): HasMany
    {
        return $this->hasMany(PaketRetur::class, 'worker_tahap2_id');
    }

    /**
     * Get all packages assigned to this user via the consolidated worker_id field.
     *
     * STEP 1: This relation is added alongside the existing worker_tahap1_id and
     * worker_tahap2_id relations which are NOT modified in this step. In STEP 2
     * (services update), the ResiScanService and ProdukScanService will be updated
     * to populate worker_id alongside the existing stage-specific IDs.
     *
     * @see MIGRATION_STEP1_REPORT.md
     */
    public function paketRetursAsWorker(): HasMany
    {
        return $this->hasMany(PaketRetur::class, 'worker_id');
    }

    /**
     * Check if user is an atasan (manager).
     */
    public function isAtasan(): bool
    {
        return $this->role === self::ROLE_ATASAN;
    }

    /**
     * Check if user is a worker.
     */
    public function isWorker(): bool
    {
        return $this->role === self::ROLE_WORKER;
    }

    /**
     * Scope: active users only.
     */
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    /**
     * Scope: filter by role.
     */
    public function scopeByRole($query, string $role)
    {
        return $query->where('role', $role);
    }
}
