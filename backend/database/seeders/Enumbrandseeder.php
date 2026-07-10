<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class EnumBrandSeeder extends Seeder
{
    /**
     * Sumber data: sheet "KODE " pada "OCR Retur CRM - NEW 2026.xlsx" -- 20 brand
     * asli perusahaan (DIKONFIRMASI user, bukan brand dummy di migration awal).
     *
     * PENTING - kenapa match-nya pakai `slug`, bukan `nama`:
     * Migration 2026_07_02_000004_create_enum_brand_table.php sempat insert
     * 10 brand PERCOBAAN. Beberapa slug hasil generate dari brand asli
     * (mis. 'yummys baza natural skincare' -> slug 'yummys-baby-natural-skincare')
     * KEBETULAN SAMA dengan slug brand dummy yang beda penulisan huruf besar/
     * kecil ('Yummy's Baby Natural Skincare'). Karena `slug` adalah kolom
     * UNIQUE, insert baru dengan `nama` beda tapi `slug` sama akan GAGAL
     * (1062 Duplicate entry) kalau updateOrInsert mencocokkan berdasarkan
     * `nama`. Makanya seeder ini mencocokkan berdasarkan `slug` -- baris
     * dummy lama otomatis DIPERBARUI (nama dikoreksi ke versi asli), bukan
     * bikin baris baru yang bentrok.
     *
     * TETAP DISARANKAN: hapus blok DB::table('enum_brand')->insert([...])
     * di migration tsb supaya datanya bersih dari awal, seeder ini cuma
     * jaring pengaman kalau migration belum sempat diedit.
     *
     * "Belum Dikategorikan" adalah brand PLACEHOLDER buatan saya (bukan dari
     * spreadsheet) -- dipakai sementara oleh MasterProdukSeeder karena
     * master_produk.brand_id wajib diisi tapi sheet "Harga Satuan" tidak
     * mencantumkan brand per produk (lihat penjelasan sebelumnya -- tidak
     * jadi prioritas karena Tahap 2 pakai scan barcode).
     */
    public function run(): void
    {
        $brands = [
            ['ADMIN HAIBUNA', 'admin-haibuna', null],
            ['ALMOMSTOREJOGJA', 'almomstorejogja', null],
            ['ALMONDE STORE', 'almonde-store', null],
            ['Beautee Haven', 'beautee-haven', null],
            ['HAIBUNA SKINCARE', 'haibuna-skincare', null],
            ['SERENEMOTHEROODCO', 'serenemotheroodco', null],
            ['YUMMYS', 'yummys', null],
            ['a healthy bites', 'a-healthy-bites', null],
            ['almom official', 'almom-official', null],
            ['apotek natura herbalife', 'apotek-natura-herbalife', null],
            ['blinkberry.idn', 'blinkberry-idn', null],
            ['haibuna official', 'haibuna-official', null],
            ['lookafit', 'lookafit', null],
            ['skincare bumil busui', 'skincare-bumil-busui', null],
            ['yumms mom n babe', 'yumms-mom-n-babe', null],
            ['yummys almond', 'yummys-almond', null],
            ['yummys baby natural skincare', 'yummys-baby-natural-skincare', null],
            ['yummys baby official store', 'yummys-baby-official-store', null],
            ['yummys mom n babe', 'yummys-mom-n-babe', null],
            ['yummys motherlacto indonesia', 'yummys-motherlacto-indonesia', null],
            ['Belum Dikategorikan', 'belum-dikategorikan', 'placeholder'],
        ];

        foreach ($brands as $b) {
            [$nama, $slug, $kategori] = $b;

            DB::table('enum_brand')->updateOrInsert(
                ['slug' => $slug],
                ['nama' => $nama, 'slug' => $slug, 'kategori' => $kategori, 'is_active' => true]
            );
        }
    }
}