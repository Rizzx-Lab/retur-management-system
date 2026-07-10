<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class TabelKodeSeeder extends Seeder
{
    /**
     * Sumber: sheet "KODE " -- 63 baris, DIKONFIRMASI user
     * sebagai data resmi final (bukan yang di-generate ke 19 baris dummy
     * M1-M10/B1-B4/H1-H3/BH1-3 di migration awal tabel_kode).
     *
     * PENTING: migration 2026_07_02_000007_create_tabel_kode_table.php
     * punya blok $seedData berisi 19 baris kode PERCOBAAN yang referensi
     * brand_id 1,2,4,6 dari 10-brand dummy lama. Kode-kode itu (M1-M10 dst)
     * TIDAK SAMA dengan kode asli di spreadsheet meski kebetulan mirip
     * penamaan. HAPUS blok $seedData & loop insert-nya dari migration
     * sebelum migrate:fresh, supaya tidak bentrok / duplikat kode_toko.
     *
     * Unique constraint tabel ini ada di (brand_id, platform_id, ekspedisi_id)
     * -- BUKAN kode_toko sendiri. Sudah divalidasi: 63 baris asli semuanya
     * kombinasi brand+platform+ekspedisi yang unik, tidak ada duplikat.
     *
     * Nama ekspedisi sudah dinormalisasi ke nama kanonik yang sama dengan
     * EnumEkspedisiSeeder (mis. 'SHOpee Express' -> 'Shopee Express').
     *
     * CATATAN: beberapa baris di sumber asli (M7, N1-N6) punya data
     * tambahan di kolom kanan tabel utama yang maknanya belum jelas --
     * SENGAJA TIDAK dimasukkan. Perlu konfirmasi user sebelum ditambahkan.
     */
    public function run(): void
    {
        $rows = [
            ['M1', 'yummys mom n babe', 'TIKTOK', 'J&T Express'],
            ['M2', 'yummys mom n babe', 'SHOPEE', 'Shopee Express'],
            ['M3', 'yummys mom n babe', 'TIKTOK', 'Ninja Xpress'],
            ['M4', 'yummys mom n babe', 'CRM', 'J&T Express'],
            ['M5', 'yummys mom n babe', 'TIKTOK', 'J&T Cargo'],
            ['M6', 'yummys mom n babe', 'TOKOPEDIA', 'Shopee Express'],
            ['M7', 'yummys mom n babe', 'LAZADA', 'Lazada Express'],
            ['M8', 'yummys mom n babe', 'LAZADA', 'Ninja Xpress'],
            ['M9', 'yummys mom n babe', 'SHOPEE', 'Indopaket'],
            ['M10', 'yummys mom n babe', 'SHOPEE', 'JNE'],
            ['N1', 'yummys baby natural skincare', 'TIKTOK', 'J&T Express'],
            ['N2', 'yummys baby natural skincare', 'SHOPEE', 'Shopee Express'],
            ['N3', 'yummys baby natural skincare', 'TIKTOK', 'Ninja Xpress'],
            ['N4', 'yummys baby natural skincare', 'TIKTOK', 'J&T Cargo'],
            ['N5', 'yummys baby natural skincare', 'CRM', 'J&T Express'],
            ['N6', 'yummys baby natural skincare', 'TOKOPEDIA', 'Shopee Express'],
            ['N7', 'yummys baby natural skincare', 'LAZADA', 'Lazada Express'],
            ['N8', 'yummys baby natural skincare', 'SHOPEE', 'Indopaket'],
            ['N9', 'yummys baby natural skincare', 'SHOPEE', 'JNE'],
            ['O1', 'yummys baby official store', 'SHOPEE', 'Shopee Express'],
            ['O2', 'yummys baby official store', 'LAZADA', 'Ninja Xpress'],
            ['O3', 'yummys baby official store', 'SHOPEE', 'POS Aja'],
            ['B1', 'skincare bumil busui', 'TIKTOK', 'J&T Express'],
            ['B2', 'skincare bumil busui', 'SHOPEE', 'Shopee Express'],
            ['B3', 'skincare bumil busui', 'TIKTOK', 'Ninja Xpress'],
            ['B4', 'skincare bumil busui', 'CRM', 'J&T Express'],
            ['B5', 'skincare bumil busui', 'TIKTOK', 'J&T Cargo'],
            ['B6', 'skincare bumil busui', 'TOKOPEDIA', 'Shopee Express'],
            ['B7', 'skincare bumil busui', 'LAZADA', 'Lazada Express'],
            ['H1', 'haibuna official', 'SHOPEE', 'Shopee Express'],
            ['H2', 'haibuna official', 'LAZADA', 'Ninja Xpress'],
            ['H3', 'haibuna official', 'TIKTOK', 'J&T Express'],
            ['H4', 'haibuna official', 'SHOPEE', 'Indopaket'],
            ['H5', 'haibuna official', 'SHOPEE', 'JNE'],
            ['E1', 'ADMIN HAIBUNA', 'TIKTOK', 'J&T Express'],
            ['G1', 'HAIBUNA SKINCARE', 'LAZADA', 'J&T Express'],
            ['A1', 'almom official', 'TIKTOK', 'J&T Express'],
            ['A2', 'almom official', 'SHOPEE', 'Shopee Express'],
            ['A3', 'almom official', 'TIKTOK', 'Shopee Express'],
            ['A4', 'almom official', 'TIKTOK', 'JNE'],
            ['W1', 'Beautee Haven', 'TIKTOK', 'J&T Express'],
            ['W2', 'Beautee Haven', 'SHOPEE', 'Shopee Express'],
            ['W3', 'Beautee Haven', 'TIKTOK', 'Ninja Xpress'],
            ['W4', 'Beautee Haven', 'CRM', 'J&T Express'],
            ['W5', 'Beautee Haven', 'TIKTOK', 'J&T Cargo'],
            ['W6', 'Beautee Haven', 'TOKOPEDIA', 'Shopee Express'],
            ['W7', 'Beautee Haven', 'LAZADA', 'Lazada Express'],
            ['Q1', 'apotek natura herbalife', 'SHOPEE', 'Shopee Express'],
            ['Q2', 'apotek natura herbalife', 'TIKTOK', 'Ninja Xpress'],
            ['Y1', 'yummys motherlacto indonesia', 'SHOPEE', 'Shopee Express'],
            ['Y2', 'yummys motherlacto indonesia', 'SHOPEE', 'Ninja Xpress'],
            ['Y3', 'yummys motherlacto indonesia', 'SHOPEE', 'JNE'],
            ['Z1', 'blinkberry.idn', 'TIKTOK', 'J&T Express'],
            ['Z2', 'blinkberry.idn', 'SHOPEE', 'Shopee Express'],
            ['I1', 'lookafit', 'TIKTOK', 'J&T Express'],
            ['C1', 'yummys almond', 'TIKTOK', 'J&T Express'],
            ['D1', 'a healthy bites', 'TIKTOK', 'J&T Express'],
            ['S1', 'yummys mom n babe', 'TIKTOK', 'SiCepat'],
            ['F1', 'yumms mom n babe', 'TIKTOK', 'GTL'],
            ['F2', 'SERENEMOTHEROODCO', 'SHOPEE', 'Shopee Express'],
            ['F3', 'YUMMYS', 'TIKTOK', 'J&T Express'],
            ['F4', 'ALMOMSTOREJOGJA', 'SHOPEE', 'Shopee Express'],
            ['F5', 'ALMONDE STORE', 'SHOPEE', 'Shopee Express'],
        ];

        foreach ($rows as $row) {
            [$kode, $brand, $platform, $ekspedisi] = $row;

            $brandId = $brand ? DB::table('enum_brand')->where('nama', $brand)->value('id') : null;
            $platformId = $platform ? DB::table('enum_platform')->where('nama', $platform)->value('id') : null;
            $ekspedisiId = $ekspedisi ? DB::table('enum_ekspedisi')->where('nama', $ekspedisi)->value('id') : null;

            if (!$brandId || !$platformId || !$ekspedisiId) {
                Log::warning("TabelKodeSeeder: lookup gagal untuk kode {$kode}", [
                    'brand' => $brand, 'platform' => $platform, 'ekspedisi' => $ekspedisi,
                ]);
                continue;
            }

            DB::table('tabel_kode')->updateOrInsert(
                ['brand_id' => $brandId, 'platform_id' => $platformId, 'ekspedisi_id' => $ekspedisiId],
                [
                    'brand_id' => $brandId,
                    'platform_id' => $platformId,
                    'ekspedisi_id' => $ekspedisiId,
                    'kode_toko' => $kode,
                    'keterangan' => null,
                    'is_active' => true,
                ]
            );
        }
    }
}