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
     * Per context.md Section 4: three roles - Worker Tahap 1, Worker Tahap 2, Atasan.
     */
    public const ROLE_WORKER_TAHAP1 = 'worker_tahap1';
    public const ROLE_WORKER_TAHAP2 = 'worker_tahap2';
    public const ROLE_ATASAN = 'atasan';

    public const ROLES = [
        self::ROLE_WORKER_TAHAP1,
        self::ROLE_WORKER_TAHAP2,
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
     * Check if user is an atasan (manager).
     */
    public function isAtasan(): bool
    {
        return $this->role === self::ROLE_ATASAN;
    }

    /**
     * Check if user is a Tahap 1 worker.
     */
    public function isWorkerTahap1(): bool
    {
        return $this->role === self::ROLE_WORKER_TAHAP1;
    }

    /**
     * Check if user is a Tahap 2 worker.
     */
    public function isWorkerTahap2(): bool
    {
        return $this->role === self::ROLE_WORKER_TAHAP2;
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
