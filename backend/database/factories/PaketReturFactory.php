<?php

namespace Database\Factories;

use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use App\Models\TabelKode;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PaketRetur>
 */
class PaketReturFactory extends Factory
{
    protected $model = PaketRetur::class;

    public function definition(): array
    {
        return [
            'tanggal' => fake()->dateTimeBetween('-7 days', 'now'),
            'status' => PaketRetur::STATUS_DRAFT,
            'worker_tahap1_id' => User::factory()->workerTahap1(),
            'tahap1_completed_at' => null,
            'worker_tahap2_id' => null,
            'tahap2_completed_at' => null,
            'tabel_kode_id' => null,
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
            'sheets_row_id' => null,
            'synced_at' => null,
        ];
    }

    /**
     * Package with Tahap 1 completed.
     */
    public function tahap1Completed(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => PaketRetur::STATUS_TAHAP1_COMPLETED,
            'tahap1_completed_at' => now(),
        ]);
    }

    /**
     * Package with Tahap 2 completed.
     */
    public function tahap2Completed(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'worker_tahap2_id' => User::factory()->workerTahap2(),
            'tahap2_completed_at' => now(),
        ]);
    }

    /**
     * Fully completed and synced package.
     */
    public function synced(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => PaketRetur::STATUS_SYNCED,
            'sheets_row_id' => 'ROW_' . fake()->randomNumber(4),
            'synced_at' => now(),
        ]);
    }

    /**
     * Package with matched kode toko.
     */
    public function withKodeToko(): static
    {
        return $this->state(fn (array $attributes) => [
            'tabel_kode_id' => TabelKode::factory(),
        ]);
    }
}
