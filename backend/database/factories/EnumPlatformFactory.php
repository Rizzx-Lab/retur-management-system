<?php

namespace Database\Factories;

use App\Models\EnumPlatform;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EnumPlatform>
 */
class EnumPlatformFactory extends Factory
{
    protected $model = EnumPlatform::class;

    public function definition(): array
    {
        static $seq = 0;
        $seq++;
        return [
            'nama' => "TestPlatform{$seq}",
            'logo_url' => null,
            'slug' => "test-platform-{$seq}",
        ];
    }
}
