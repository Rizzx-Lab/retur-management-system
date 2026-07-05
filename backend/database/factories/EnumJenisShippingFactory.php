<?php

namespace Database\Factories;

use App\Models\EnumJenisShipping;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EnumJenisShipping>
 */
class EnumJenisShippingFactory extends Factory
{
    protected $model = EnumJenisShipping::class;

    public function definition(): array
    {
        static $seq = 0;
        $seq++;
        return [
            'nama' => "TestShipType{$seq}",
            'deskripsi' => null,
        ];
    }
}
