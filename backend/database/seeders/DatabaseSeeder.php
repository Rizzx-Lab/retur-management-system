<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     *
     * Order: Enum lookups → Master data → Users → Transaction data
     *
     * @see context.md Section 6.3 - Tabel Referensi / Data Master
     */
    public function run(): void
    {
        // 1. Enum/lookup seeders (migrations handle seeding for enums with explicit data)

        // 2. Users - create realistic test users
        $this->call([
            UserSeeder::class,
        ]);

        // 3. Master data with factories for realistic products
        $this->call([
            MasterDataSeeder::class,
        ]);
    }
}
