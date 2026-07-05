<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MasterHargaOngkirKota extends Model
{
    use HasFactory;

    protected $table = 'master_harga_ongkir_kota';

    protected $fillable = [
        'kota',
        'harga_ongkir',
        'zona',
        'is_active',
    ];

    protected $casts = [
        'harga_ongkir' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    /**
     * Scope: active cities only.
     */
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    /**
     * Scope: find by city name (case-insensitive).
     */
    public function scopeByKota($query, string $kota)
    {
        return $query->where('kota', $kota);
    }
}
