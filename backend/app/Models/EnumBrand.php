<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EnumBrand extends Model
{
    use HasFactory;

    protected $table = 'enum_brand';

    protected $fillable = [
        'nama',
        'slug',
        'kategori',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    /**
     * Get data_resi records for this brand.
     */
    public function dataResi(): HasMany
    {
        return $this->hasMany(DataResi::class, 'brand_id');
    }

    /**
     * Get master_produk records for this brand.
     */
    public function masterProduk(): HasMany
    {
        return $this->hasMany(MasterProduk::class, 'brand_id');
    }

    /**
     * Get tabel_kode records for this brand.
     */
    public function tabelKode(): HasMany
    {
        return $this->hasMany(TabelKode::class, 'brand_id');
    }
}
