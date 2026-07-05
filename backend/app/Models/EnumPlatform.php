<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EnumPlatform extends Model
{
    use HasFactory;

    protected $table = 'enum_platform';

    protected $fillable = [
        'nama',
        'logo_url',
        'slug',
    ];

    /**
     * Get data_resi records from this platform.
     */
    public function dataResi(): HasMany
    {
        return $this->hasMany(DataResi::class, 'platform_id');
    }

    /**
     * Get tabel_kode records for this platform.
     */
    public function tabelKode(): HasMany
    {
        return $this->hasMany(TabelKode::class, 'platform_id');
    }
}
