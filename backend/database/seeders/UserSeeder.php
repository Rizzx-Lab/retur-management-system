<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Seed test users with realistic roles.
     * Two roles: Worker, Atasan.
     */
    public function run(): void
    {
        // Atasan / Manager
        User::factory()->atasan()->create([
            'name' => 'Fariz Manager',
            'email' => 'fariz@returapp.local',
            'role' => User::ROLE_ATASAN,
            'phone' => '081234567890',
        ]);

        // Workers (merged from tahap1 & tahap2)
        User::factory()->worker()->create([
            'name' => 'Andi Worker',
            'email' => 'andi@returapp.local',
            'role' => User::ROLE_WORKER,
            'phone' => '081234567891',
        ]);

        User::factory()->worker()->create([
            'name' => 'Budi Worker',
            'email' => 'budi@returapp.local',
            'role' => User::ROLE_WORKER,
            'phone' => '081234567892',
        ]);

        User::factory()->worker()->create([
            'name' => 'Citra Worker',
            'email' => 'citra@returapp.local',
            'role' => User::ROLE_WORKER,
            'phone' => '081234567893',
        ]);

        User::factory()->worker()->create([
            'name' => 'Dewi Worker',
            'email' => 'dewi@returapp.local',
            'role' => User::ROLE_WORKER,
            'phone' => '081234567894',
        ]);

        // Test user (admin)
        User::factory()->create([
            'name' => 'Admin Test',
            'email' => 'admin@returapp.local',
            'role' => User::ROLE_ATASAN,
        ]);
    }
}
