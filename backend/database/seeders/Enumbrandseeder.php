<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class EnumBrandSeeder extends Seeder
{
    /**
     * Sumber data: sheet "KODE " pada "OCR Retur CRM - NEW 2026.xlsx" -- 17 brand
     * asli perusahaan (DIKONFIRMASI user).
     *
     * Catatan tentang pemutakhiran 2026-07-10 (merge HAIBUNA & ALMOM):
     * - "ADMIN HAIBUNA", "HAIBUNA SKINCARE" digabung ke "haibuna official" (id=12)
     * - "ALMOMSTOREJOGJA" digabung ke "almom official" (id=9)
     * - "yumms mom n babe" (typo) digabung ke "yummys mom n babe" (id=19)
     * - Enum_brand sekarang berisi 17 baris (dari 21).
     *
     * Match berdasarkan `slug` (bukan `nama`) supaya idempotent:
     * Jika ada baris duplikat di masa depan dengan slug sama, updateOrInsert
     * akan memperbarui baris yang ada, bukan membuat baris baru.
     */
    public function run(): void
    {
        $brands = [
            // id=3  -- standalone
            ['ALMONDE STORE',               'almonde-store',               null],
            // id=4  -- standalone
            ['Beautee Haven',               'beautee-haven',               null],
            // id=6  -- standalone
            ['SERENEMOTHEROODCO',           'serenemotheroodco',           null],
            // id=7  -- standalone
            ['YUMMYS',                      'yummys',                      null],
            // id=8  -- standalone
            ['a healthy bites',              'a-healthy-bites',             null],
            // id=9  -- CANONICAL: almom official (ALMOMSTOREJOGJA/id=2 merged into this)
            ['almom official',               'almom-official',              null],
            // id=10 -- standalone
            ['apotek natura herbalife',       'apotek-natura-herbalife',     null],
            // id=11 -- standalone
            ['blinkberry.idn',              'blinkberry-idn',              null],
            // id=12 -- CANONICAL: haibuna official (ADMIN HAIBUNA/id=1 & HAIBUNA SKINCARE/id=5 merged into this)
            ['haibuna official',             'haibuna-official',            null],
            // id=13 -- standalone
            ['lookafit',                    'lookafit',                    null],
            // id=14 -- standalone
            ['skincare bumil busui',         'skincare-bumil-busui',        null],
            // id=16 -- standalone
            ['yummys almond',               'yummys-almond',               null],
            // id=17 -- standalone
            ['yummys baby natural skincare', 'yummys-baby-natural-skincare', null],
            // id=18 -- standalone
            ['yummys baby official store',   'yummys-baby-official-store',  null],
            // id=19 -- CANONICAL: yummys mom n babe (yumms typo/id=15 merged into this)
            ['yummys mom n babe',            'yummys-mom-n-babe',           null],
            // id=20 -- standalone
            ['yummys motherlacto indonesia', 'yummys-motherlacto-indonesia', null],
            // id=21 -- placeholder (bukan dari spreadsheet)
            ['Belum Dikategorikan',          'belum-dikategorikan',        'placeholder'],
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
