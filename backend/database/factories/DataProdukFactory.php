<?php

namespace Database\Factories;

use App\Models\DataProduk;
use App\Models\MasterProduk;
use App\Models\PaketRetur;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DataProduk>
 */
class DataProdukFactory extends Factory
{
    protected $model = DataProduk::class;

    public function definition(): array
    {
        $qty = fake()->randomElement([1, 1, 1, 2, 3]);
        $hargaSatuan = fake()->randomElement([25000, 35000, 50000, 75000, 100000, 125000]);

        return [
            'paket_retur_id' => PaketRetur::factory(),
            'master_produk_id' => MasterProduk::factory(),
            'is_manual_input' => false,
            'nama_produk_snapshot' => fake()->words(3, true),
            'barcode_snapshot' => fake()->ean13(),
            'brand_snapshot' => fake()->company(),
            'qty' => $qty,
            'harga_satuan_snapshot' => $hargaSatuan,
            'kerugian_per_baris' => $qty * $hargaSatuan,
            'catatan' => null,
        ];
    }

    /**
     * Manual input (barcode not found, worker entered manually).
     */
    public function manualInput(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_manual_input' => true,
            'master_produk_id' => null,
            'barcode_snapshot' => null,
        ]);
    }
}
