<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TabelKode extends Model
{
    use HasFactory;

    protected $table = 'tabel_kode';

    protected $fillable = [
        'brand_id',
        'platform_id',
        'ekspedisi_id',
        'kode_toko',
        'keterangan',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    /**
     * Get the brand for this kode.
     */
    public function brand(): BelongsTo
    {
        return $this->belongsTo(EnumBrand::class, 'brand_id');
    }

    /**
     * Get the platform for this kode.
     */
    public function platform(): BelongsTo
    {
        return $this->belongsTo(EnumPlatform::class, 'platform_id');
    }

    /**
     * Get the ekspedisi for this kode.
     */
    public function ekspedisi(): BelongsTo
    {
        return $this->belongsTo(EnumEkspedisi::class, 'ekspedisi_id');
    }

    /**
     * Get paket_retur records using this kode.
     */
    public function paketRetur(): HasMany
    {
        return $this->hasMany(PaketRetur::class, 'tabel_kode_id');
    }

    /**
     * Look up kode by brand, platform, and ekspedisi IDs.
     *
     * @param int $brandId
     * @param int $platformId
     * @param int $ekspedisiId
     * @return static|null
     */
    public static function lookup(int $brandId, int $platformId, int $ekspedisiId): ?static
    {
        return static::where('brand_id', $brandId)
            ->where('platform_id', $platformId)
            ->where('ekspedisi_id', $ekspedisiId)
            ->where('is_active', true)
            ->first();
    }
}
