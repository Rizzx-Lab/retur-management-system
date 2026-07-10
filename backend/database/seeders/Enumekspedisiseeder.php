<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class EnumEkspedisiSeeder extends Seeder
{
    /**
     * Sumber data: sheet "KODE " -- nama ekspedisi asli tidak konsisten
     * (mis. 'SHOpee Express' vs 'Shopee Express', 'indopaket' vs 'INDOpaket',
     * 'jne' vs 'JNE') -- sudah dinormalisasi ke satu nama kanonik per ekspedisi.
     *
     * tipe_format ('structured' / 'minim') dipakai untuk routing prompt AI Vision:
     * - CONFIRMED dari dokumen desain: SiCepat & JNE = structured, J&T = minim
     * - ASUMSI SEMENTARA (belum dikonfirmasi user) untuk: Shopee Express,
     *   Lazada Express, Ninja Xpress -> ditandai 'structured' karena contoh OCR
     *   mentah menunjukkan label field yang cukup jelas (FROM/TO, Product Name, dst)
     * - ASUMSI SEMENTARA untuk: Indopaket, GTL, POS Aja -> ditandai 'minim'
     *   karena belum ada contoh resi yang bisa dicek.
     * -> Sesuaikan tipe_format ini setelah sample resi asli tersedia (Prioritas 2).
     *
     * CATATAN: migration enum_ekspedisi belum sempat saya lihat isinya secara
     * pasti. Kolom `tipe_format` diasumsikan ADA (sesuai dokumen desain awal
     * proyek yang menyebutnya eksplisit). Kolom opsional lain (`slug`,
     * `is_active`) dideteksi otomatis lewat Schema::hasColumn supaya seeder
     * tetap aman jalan kalau ternyata tidak ada.
     */
    public function run(): void
    {
        $ekspedisi = [
            ['GTL', 'minim'],
            ['Indopaket', 'minim'],
            ['J&T Cargo', 'minim'],
            ['J&T Express', 'minim'],
            ['JNE', 'structured'],
            ['Lazada Express', 'structured'],
            ['Ninja Xpress', 'structured'],
            ['POS Aja', 'minim'],
            ['Shopee Express', 'structured'],
            ['SiCepat', 'structured'],
        ];

        $hasTipeFormat = Schema::hasColumn('enum_ekspedisi', 'tipe_format');
        $hasSlug = Schema::hasColumn('enum_ekspedisi', 'slug');
        $hasActive = Schema::hasColumn('enum_ekspedisi', 'is_active');

        foreach ($ekspedisi as [$nama, $tipe]) {
            $data = ['nama' => $nama];
            if ($hasTipeFormat) {
                $data['tipe_format'] = $tipe;
            }
            if ($hasSlug) {
                $data['slug'] = Str::slug($nama);
            }
            if ($hasActive) {
                $data['is_active'] = true;
            }

            DB::table('enum_ekspedisi')->updateOrInsert(['nama' => $nama], $data);
        }
    }
}