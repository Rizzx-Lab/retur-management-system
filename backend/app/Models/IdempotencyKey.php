<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * IdempotencyKey Model
 *
 * Stores idempotency keys for safe request retry support.
 * Each key is unique per endpoint and expires after 24 hours.
 *
 * @property int $id
 * @property string $key
 * @property string $endpoint
 * @property string|null $paket_retur_id
 * @property array $response_body
 * @property int $response_status
 * @property int|null $created_by
 * @property \Carbon\Carbon $created_at
 */
class IdempotencyKey extends Model
{
    /**
     * Indicates if the model should be timestamped.
     * We only have created_at, not updated_at.
     */
    public $timestamps = false;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'key',
        'endpoint',
        'paket_retur_id',
        'response_body',
        'response_status',
        'created_by',
        'created_at',
    ];

    /**
     * The attributes that should be cast.
     */
    protected $casts = [
        'response_body' => 'array',
        'response_status' => 'integer',
        'created_at' => 'datetime',
    ];

    /**
     * The user who created this idempotency key.
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
