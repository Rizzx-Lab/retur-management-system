<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class EnumPlatformSeeder extends Seeder
{
    /**
     * Sumber: sheet "KODE " -- 5 platform, datanya bersih (tidak ada
     * inkonsistensi penulisan seperti brand/ekspedisi).
     *
     * CATATAN: migration enum_platform belum sempat saya lihat isinya
     * (beda dengan enum_brand, master_produk, dll yang sudah dicocokkan
     * persis ke migration). Seeder ini otomatis DETEKSI kolom yang tersedia
     * lewat Schema::hasColumn, jadi tetap aman jalan baik skemanya cuma
     * `nama` saja, atau ada tambahan `slug` / `is_active` seperti enum_brand.
     * Kalau ternyata ada kolom lain yang wajib diisi (NOT NULL tanpa
     * default), kabari saya untuk disesuaikan lagi.
     */
    public function run(): void
    {
        $platforms = ['CRM', 'LAZADA', 'SHOPEE', 'TIKTOK', 'TOKOPEDIA'];

        $hasSlug = Schema::hasColumn('enum_platform', 'slug');
        $hasActive = Schema::hasColumn('enum_platform', 'is_active');

        foreach ($platforms as $nama) {
            $data = ['nama' => $nama];
            if ($hasSlug) {
                $data['slug'] = Str::slug($nama);
            }
            if ($hasActive) {
                $data['is_active'] = true;
            }

            DB::table('enum_platform')->updateOrInsert(['nama' => $nama], $data);
        }
    }
}