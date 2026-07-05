<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MasterProduk extends Model
{
    use HasFactory;

    protected $table = 'master_produk';

    protected $fillable = [
        'barcode',
        'nama_produk',
        'brand_id',
        'harga_satuan',
        'satuan',
        'is_active',
    ];

    protected $casts = [
        'harga_satuan' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    /**
     * Get the brand this product belongs to.
     */
    public function brand(): BelongsTo
    {
        return $this->belongsTo(EnumBrand::class, 'brand_id');
    }

    /**
     * Get data_produk records referencing this product.
     */
    public function dataProduk(): HasMany
    {
        return $this->hasMany(DataProduk::class, 'master_produk_id');
    }

    /**
     * Scope: active products only.
     */
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    /**
     * Scope: find by barcode.
     */
    public function scopeByBarcode($query, string $barcode)
    {
        return $query->where('barcode', $barcode);
    }
}
