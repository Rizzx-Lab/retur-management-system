<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Seed test users with realistic roles.
     * Per context.md Section 4: three roles - Worker Tahap 1, Worker Tahap 2, Atasan.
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

        // Worker Tahap 1 - specialized resi scanners
        User::factory()->workerTahap1()->create([
            'name' => 'Andi Worker',
            'email' => 'andi@returapp.local',
            'role' => User::ROLE_WORKER_TAHAP1,
            'phone' => '081234567891',
        ]);

        User::factory()->workerTahap1()->create([
            'name' => 'Budi Worker',
            'email' => 'budi@returapp.local',
            'role' => User::ROLE_WORKER_TAHAP1,
            'phone' => '081234567892',
        ]);

        // Worker Tahap 2 - product scanners
        User::factory()->workerTahap2()->create([
            'name' => 'Citra Worker',
            'email' => 'citra@returapp.local',
            'role' => User::ROLE_WORKER_TAHAP2,
            'phone' => '081234567893',
        ]);

        User::factory()->workerTahap2()->create([
            'name' => 'Dewi Worker',
            'email' => 'dewi@returapp.local',
            'role' => User::ROLE_WORKER_TAHAP2,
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
