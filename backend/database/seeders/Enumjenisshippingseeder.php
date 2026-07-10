<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class EnumJenisShippingSeeder extends Seeder
{
    /**
     * Sumber: kolom "Jenis Shipping" di sheet bulanan & arsip (OCR).
     * PERINGATAN: kolom asli SANGAT berantakan (52+ varian unik ditemukan,
     * termasuk typo seperti 'ECo', 'Ez(c)', 'Sicepat(c)', dan bahkan nomor
     * resi/nama ekspedisi yang salah ketik di kolom ini).
     * Seeder ini HANYA memuat jenis shipping yang benar-benar berbeda secara
     * bisnis (bukan typo/noise). Daftar ini kemungkinan perlu direvisi oleh
     * pemilik bisnis -- silakan tambah/hapus via CRUD Dashboard.
     *
     * '(c)' pada beberapa entri sepertinya menandakan "COD" -- jika benar,
     * sebaiknya jadi kolom terpisah (is_cod boolean), bukan bagian dari
     * jenis_shipping. Perlu konfirmasi user, belum ditambahkan di sini.
     *
     * CATATAN: migration enum_jenis_shipping belum sempat saya lihat isinya
     * secara pasti. Kolom opsional (`slug`, `is_active`) dideteksi otomatis
     * lewat Schema::hasColumn supaya seeder tetap aman jalan kalau ternyata
     * tidak ada / ada kolom tambahan lain.
     */
    public function run(): void
    {
        $jenis = ['ECO', 'EZ', 'REG', 'STD', 'NDD', 'GoSend Same Day'];

        $hasSlug = Schema::hasColumn('enum_jenis_shipping', 'slug');
        $hasActive = Schema::hasColumn('enum_jenis_shipping', 'is_active');

        foreach ($jenis as $nama) {
            $data = ['nama' => $nama];
            if ($hasSlug) {
                $data['slug'] = Str::slug($nama);
            }
            if ($hasActive) {
                $data['is_active'] = true;
            }

            DB::table('enum_jenis_shipping')->updateOrInsert(['nama' => $nama], $data);
        }
    }
}