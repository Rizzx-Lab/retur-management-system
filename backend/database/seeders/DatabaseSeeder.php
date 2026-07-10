<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     *
     * Urutan WAJIB dijaga karena ada foreign key dependency:
     * Enum (Brand/Platform/Ekspedisi/JenisShipping) HARUS jalan duluan,
     * baru MasterProduk & TabelKode (keduanya butuh lookup ID dari enum).
     *
     * Ini menggantikan pemanggilan MasterDataSeeder::class yang lama --
     * MasterDataSeeder JANGAN ikut dipanggil lagi karena isinya data dummy
     * yang akan menimpa balik data asli dari seeder baru ini kalau
     * urutannya salah taruh.
     */
    public function run(): void
    {
        // 1. Enum/lookup - data ASLI dari spreadsheet perusahaan
        $this->call([
            EnumBrandSeeder::class,
            EnumPlatformSeeder::class,
            EnumEkspedisiSeeder::class,
            EnumJenisShippingSeeder::class,
        ]);

        // 2. Users
        $this->call([
            UserSeeder::class,
        ]);

        // 3. Master data ASLI dari spreadsheet (butuh enum di atas sudah ada)
        $this->call([
            MasterProdukSeeder::class,
            MasterHargaOngkirKotaSeeder::class,
            TabelKodeSeeder::class,
        ]);
    }
}