<?php

namespace Database\Factories;

use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumPlatform;
use App\Models\TabelKode;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TabelKode>
 */
class TabelKodeFactory extends Factory
{
    protected $model = TabelKode::class;

    public function definition(): array
    {
        return [
            'brand_id' => EnumBrand::factory(),
            'platform_id' => EnumPlatform::factory(),
            'ekspedisi_id' => EnumEkspedisi::factory(),
            'kode_toko' => strtoupper(fake()->randomLetter()) . fake()->numberBetween(1, 99),
            'keterangan' => fake()->sentence(),
            'is_active' => true,
        ];
    }
}
