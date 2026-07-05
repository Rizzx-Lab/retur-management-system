<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DataProduk extends Model
{
    use HasFactory;

    protected $table = 'data_produk';

    protected $fillable = [
        'paket_retur_id',
        'master_produk_id',
        'is_manual_input',
        'nama_produk_snapshot',
        'barcode_snapshot',
        'brand_snapshot',
        'qty',
        'harga_satuan_snapshot',
        'kerugian_per_baris',
        'catatan',
    ];

    protected $casts = [
        'qty' => 'integer',
        'harga_satuan_snapshot' => 'decimal:2',
        'kerugian_per_baris' => 'decimal:2',
        'is_manual_input' => 'boolean',
    ];

    /**
     * Boot: auto-compute kerugian_per_baris on save.
     */
    protected static function booted(): void
    {
        static::saving(function (DataProduk $produk) {
            $produk->kerugian_per_baris = $produk->qty * $produk->harga_satuan_snapshot;
        });
    }

    /**
     * Get the parent paket_retur.
     */
    public function paketRetur(): BelongsTo
    {
        return $this->belongsTo(PaketRetur::class, 'paket_retur_id');
    }

    /**
     * Get the master produk reference.
     */
    public function masterProduk(): BelongsTo
    {
        return $this->belongsTo(MasterProduk::class, 'master_produk_id');
    }
}
