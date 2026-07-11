<?php

namespace Database\Factories;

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
            // STEP 1: worker_id mirrors worker_tahap1_id (same worker as Tahap 1).
            // This is the consolidated single-worker FK added by the migration.
            // STEP 2 (services update) will set worker_id at package creation time.
            'worker_id' => User::factory()->workerTahap1(),
            'tabel_kode_id' => null,
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
            'sheets_row_id' => null,
            'synced_at' => null,
        ];
    }

    /**
     * Keep worker_id in sync with worker_tahap1_id when the latter is
     * explicitly overridden (e.g. in tests or when the factory is called
     * with ['worker_tahap1_id' => $specificUser->id]).
     *
     * Without this hook, Laravel resolves worker_tahap1_id's sub-factory
     * lazily, so an explicit override leaves worker_id pointing to a
     * different (factory-internal) user. This callback ensures both
     * fields always reference the same user after creation.
     */
    public function configure(): static
    {
        return $this->afterCreating(function (PaketRetur $paket) {
            if ($paket->worker_tahap1_id !== null && $paket->worker_id !== $paket->worker_tahap1_id) {
                $paket->worker_id = $paket->worker_tahap1_id;
                $paket->saveQuietly();
            }
        });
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
