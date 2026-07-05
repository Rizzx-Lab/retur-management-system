<?php

namespace Database\Factories;

use App\Models\EnumBrand;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EnumBrand>
 */
class EnumBrandFactory extends Factory
{
    protected $model = EnumBrand::class;

    public function definition(): array
    {
        static $seq = 0;
        $seq++;
        return [
            'nama' => "TestBrand{$seq}",
            'slug' => "test-brand-{$seq}",
            'kategori' => 'skincare',
            // is_active NOT set here — let the test specify it
        ];
    }

    /**
     * Active brand (default).
     */
    public function active(): static
    {
        return $this->state(fn (array $attributes) => ['is_active' => true]);
    }

    /**
     * Inactive brand.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => ['is_active' => false]);
    }
}
