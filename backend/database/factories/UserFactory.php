<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => User::ROLE_WORKER,
            'is_active' => true,
            'phone' => fake()->phoneNumber(),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Configure the model factory: atasan role.
     */
    public function atasan(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_ATASAN,
            'name' => fake()->name() . ' (Manager)',
        ]);
    }

    /**
     * Configure the model factory: worker role.
     */
    public function worker(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_WORKER,
        ]);
    }

    /**
     * @deprecated Use worker() instead. Kept for backward compatibility.
     */
    public function workerTahap2(): static
    {
        return $this->worker();
    }

    /**
     * @deprecated Use worker() instead. Kept for backward compatibility.
     */
    public function workerTahap1(): static
    {
        return $this->worker();
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the user is inactive.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }
}
