<?php

namespace Database\Factories;

use App\Models\EnumBrand;
use App\Models\MasterProduk;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MasterProduk>
 */
class MasterProdukFactory extends Factory
{
    protected $model = MasterProduk::class;

    public function definition(): array
    {
        static $seq = 0;
        $seq++;
        return [
            'barcode' => "999" . str_pad((string) $seq, 10, '0', STR_PAD_LEFT),
            'nama_produk' => "Test Product {$seq}",
            'brand_id' => EnumBrand::factory(),
            'harga_satuan' => 50000,
            'satuan' => 'pcs',
            'is_active' => true,
        ];
    }

    /**
     * Product without barcode (manual-only).
     */
    public function withoutBarcode(): static
    {
        return $this->state(fn (array $attributes) => [
            'barcode' => null,
        ]);
    }
}
