<?php

namespace Database\Factories;

use App\Models\MasterHargaOngkirKota;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MasterHargaOngkirKota>
 */
class MasterHargaOngkirKotaFactory extends Factory
{
    protected $model = MasterHargaOngkirKota::class;

    public function definition(): array
    {
        return [
            'kota' => fake()->city(),
            'harga_ongkir' => fake()->randomElement([12000, 15000, 18000, 22000, 25000, 30000]),
            'zona' => fake()->randomElement(['Jabodetabek', 'Jawa', 'Sumatera', 'Sulawesi', 'Kalimantan', 'Bali']),
            'is_active' => true,
        ];
    }
}
