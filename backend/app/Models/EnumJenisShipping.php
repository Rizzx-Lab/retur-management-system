<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EnumJenisShipping extends Model
{
    use HasFactory;

    protected $table = 'enum_jenis_shipping';

    protected $fillable = [
        'nama',
        'deskripsi',
    ];

    /**
     * Get data_resi records using this shipping type.
     */
    public function dataResi(): HasMany
    {
        return $this->hasMany(DataResi::class, 'jenis_shipping_id');
    }
}
