<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EnumEkspedisi extends Model
{
    use HasFactory;

    protected $table = 'enum_ekspedisi';

    protected $fillable = [
        'nama',
        'slug',
        'logo_url',
        'tipe_format',
        'catatan_ocr',
    ];

    /**
     * Get data_resi records using this courier.
     */
    public function dataResi(): HasMany
    {
        return $this->hasMany(DataResi::class, 'ekspedisi_id');
    }

    /**
     * Get tabel_kode records for this courier.
     */
    public function tabelKode(): HasMany
    {
        return $this->hasMany(TabelKode::class, 'ekspedisi_id');
    }
}
