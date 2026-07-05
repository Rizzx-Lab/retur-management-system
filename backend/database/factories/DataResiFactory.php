<?php

namespace Database\Factories;

use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DataResi>
 */
class DataResiFactory extends Factory
{
    protected $model = DataResi::class;

    public function definition(): array
    {
        // Realistic examples from context.md Section 6.1
        $sampleNames = [
            'Dewi Lestari',
            'Siti Nurhaliza',
            'Ayu Wulandari',
            'Rina Susilowati',
            'Maya Safitri',
            'Anisa Rahman',
            'PutriAndini',
            'Sarah Amelia',
        ];

        $sampleCities = [
            'Jakarta Selatan',
            'Surabaya',
            'Bandung',
            'Semarang',
            'Yogyakarta',
            'Malang',
            'Medan',
            'Makassar',
            'Palembang',
            'Denpasar',
        ];

        return [
            'paket_retur_id' => PaketRetur::factory(),
            'jenis_shipping_id' => EnumJenisShipping::factory(),
            'kode_transit' => fake()->randomElement([
                '500-GSK02-03A',
                '700-JKT01-15B',
                '300-BDG04-08C',
                '900-SMG02-11D',
            ]),
            'nomor_resi' => strtoupper(fake()->bothify('????########')),
            'nama_pelanggan' => fake()->randomElement($sampleNames),
            'alamat_kota' => fake()->randomElement($sampleCities),
            'ocr_text_raw' => fake()->paragraph(),
            'foto_isi_paket_path' => 'uploads/foto_isi/' . fake()->uuid() . '.jpg',
            'confidence_scores' => [
                'jenis_shipping' => fake()->randomFloat(2, 0.6, 1.0),
                'kode_transit' => fake()->randomFloat(2, 0.5, 1.0),
                'nomor_resi' => fake()->randomFloat(2, 0.8, 1.0),
                'nama_pelanggan' => fake()->randomFloat(2, 0.7, 1.0),
                'alamat_kota' => fake()->randomFloat(2, 0.6, 1.0),
            ],
            'brand_id' => EnumBrand::factory(),
            'platform_id' => EnumPlatform::factory(),
            'ekspedisi_id' => EnumEkspedisi::factory(),
            'has_low_confidence' => false,
        ];
    }

    /**
     * Resi with low confidence (needs worker review).
     */
    public function lowConfidence(): static
    {
        return $this->state(fn (array $attributes) => [
            'confidence_scores' => [
                'jenis_shipping' => 0.45,
                'kode_transit' => 0.55,
                'nomor_resi' => 0.92,
                'nama_pelanggan' => 0.38,
                'alamat_kota' => 0.62,
            ],
            'has_low_confidence' => true,
        ]);
    }
}
