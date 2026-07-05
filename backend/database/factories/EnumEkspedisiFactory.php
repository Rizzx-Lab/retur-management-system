<?php

namespace Database\Factories;

use App\Models\EnumEkspedisi;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EnumEkspedisi>
 */
class EnumEkspedisiFactory extends Factory
{
    protected $model = EnumEkspedisi::class;

    public function definition(): array
    {
        static $seq = 0;
        $seq++;
        return [
            'nama' => "TestCourier{$seq}",
            'logo_url' => null,
            'tipe_format' => 'structured',
            'catatan_ocr' => null,
        ];
    }
}
