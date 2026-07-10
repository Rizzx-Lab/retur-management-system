<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class TabelKodeSeeder extends Seeder
{
    /**
     * Sumber: sheet "KODE " -- 61 baris, DIKONFIRMASI user sebagai data resmi final.
     *
     * Catatan tentang pemutakhiran 2026-07-10:
     * - Baris "yumms mom n babe" (F1: TIKTOK/GTL) dipindahkan ke brand
     *   "yummys mom n babe" (id=19) -- slug konsisten.
     * - "ADMIN HAIBUNA" (E1) dan "HAIBUNA SKINCARE" (G1) dipindahkan ke
     *   "haibuna official" (id=12).
     * - "ALMOMSTOREJOGJA" (F4) dipindahkan ke "almom official" (id=9).
     * - H3 (haibuna-official/TIKTOK/J&T Express) dan A2 (almom-official/SHOPEE/
     *   Shopee Express) DIHAPUS karena bentrok dengan E1 dan F4 respectively
     *   setelah brand digabung (unique constraint pada brand_id+platform_id+ekspedisi_id).
     * - Total: 61 baris kode (dari 63 originais; H3 dan A2 dihapus).
     *
     * Lookup brand berdasarkan `slug` (bukan `nama`) supaya stabil jika nama
     * brand berubah di masa depan, selama slug tetap sama.
     *
     * Unique constraint tabel: (brand_id, platform_id, ekspedisi_id).
     * Kode_toko sendiri TIDAK unique -- beberapa brand berbeda bisa pakai
     * kode yang sama (mis. F1, F2, F3... adalah kode F-series milik brand berbeda).
     */
    public function run(): void
    {
        $rows = [
            // ── yummys mom n babe ──
            ['M1',  'yummys-mom-n-babe',           'TIKTOK',    'J&T Express'],
            ['M2',  'yummys-mom-n-babe',           'SHOPEE',    'Shopee Express'],
            ['M3',  'yummys-mom-n-babe',           'TIKTOK',    'Ninja Xpress'],
            ['M4',  'yummys-mom-n-babe',           'CRM',       'J&T Express'],
            ['M5',  'yummys-mom-n-babe',           'TIKTOK',    'J&T Cargo'],
            ['M6',  'yummys-mom-n-babe',           'TOKOPEDIA', 'Shopee Express'],
            ['M7',  'yummys-mom-n-babe',           'LAZADA',    'Lazada Express'],
            ['M8',  'yummys-mom-n-babe',           'LAZADA',    'Ninja Xpress'],
            ['M9',  'yummys-mom-n-babe',           'SHOPEE',    'Indopaket'],
            ['M10', 'yummys-mom-n-babe',           'SHOPEE',    'JNE'],
            ['S1',  'yummys-mom-n-babe',           'TIKTOK',    'SiCepat'],
            ['F1',  'yummys-mom-n-babe',           'TIKTOK',    'GTL'],

            // ── yummys baby natural skincare ──
            ['N1',  'yummys-baby-natural-skincare', 'TIKTOK',    'J&T Express'],
            ['N2',  'yummys-baby-natural-skincare', 'SHOPEE',    'Shopee Express'],
            ['N3',  'yummys-baby-natural-skincare', 'TIKTOK',    'Ninja Xpress'],
            ['N4',  'yummys-baby-natural-skincare', 'TIKTOK',    'J&T Cargo'],
            ['N5',  'yummys-baby-natural-skincare', 'CRM',       'J&T Express'],
            ['N6',  'yummys-baby-natural-skincare', 'TOKOPEDIA', 'Shopee Express'],
            ['N7',  'yummys-baby-natural-skincare', 'LAZADA',    'Lazada Express'],
            ['N8',  'yummys-baby-natural-skincare', 'SHOPEE',    'Indopaket'],
            ['N9',  'yummys-baby-natural-skincare', 'SHOPEE',    'JNE'],

            // ── yummys baby official store ──
            ['O1',  'yummys-baby-official-store',   'SHOPEE',    'Shopee Express'],
            ['O2',  'yummys-baby-official-store',   'LAZADA',    'Ninja Xpress'],
            ['O3',  'yummys-baby-official-store',   'SHOPEE',    'POS Aja'],

            // ── skincare bumil busui ──
            ['B1',  'skincare-bumil-busui',         'TIKTOK',    'J&T Express'],
            ['B2',  'skincare-bumil-busui',         'SHOPEE',    'Shopee Express'],
            ['B3',  'skincare-bumil-busui',         'TIKTOK',    'Ninja Xpress'],
            ['B4',  'skincare-bumil-busui',         'CRM',       'J&T Express'],
            ['B5',  'skincare-bumil-busui',         'TIKTOK',    'J&T Cargo'],
            ['B6',  'skincare-bumil-busui',         'TOKOPEDIA', 'Shopee Express'],
            ['B7',  'skincare-bumil-busui',         'LAZADA',    'Lazada Express'],

            // ── haibuna official ── (ADMIN HAIBUNA & HAIBUNA SKINCARE digabung ke sini)
            ['H1',  'haibuna-official',             'SHOPEE',    'Shopee Express'],
            ['H2',  'haibuna-official',             'LAZADA',    'Ninja Xpress'],
            ['H4',  'haibuna-official',             'SHOPEE',    'Indopaket'],
            ['H5',  'haibuna-official',             'SHOPEE',    'JNE'],
            ['E1',  'haibuna-official',             'TIKTOK',    'J&T Express'],
            ['G1',  'haibuna-official',             'LAZADA',    'J&T Express'],

            // ── almom official ── (ALMOMSTOREJOGJA digabung ke sini)
            ['A1',  'almom-official',               'TIKTOK',    'J&T Express'],
            ['A3',  'almom-official',               'TIKTOK',    'Shopee Express'],
            ['A4',  'almom-official',               'TIKTOK',    'JNE'],
            ['F4',  'almom-official',               'SHOPEE',    'Shopee Express'],

            // ── Beautee Haven ──
            ['W1',  'beautee-haven',                'TIKTOK',    'J&T Express'],
            ['W2',  'beautee-haven',                'SHOPEE',    'Shopee Express'],
            ['W3',  'beautee-haven',                'TIKTOK',    'Ninja Xpress'],
            ['W4',  'beautee-haven',                'CRM',       'J&T Express'],
            ['W5',  'beautee-haven',                'TIKTOK',    'J&T Cargo'],
            ['W6',  'beautee-haven',                'TOKOPEDIA', 'Shopee Express'],
            ['W7',  'beautee-haven',                'LAZADA',    'Lazada Express'],

            // ── apotek natura herbalife ──
            ['Q1',  'apotek-natura-herbalife',       'SHOPEE',    'Shopee Express'],
            ['Q2',  'apotek-natura-herbalife',       'TIKTOK',    'Ninja Xpress'],

            // ── yummys motherlacto indonesia ──
            ['Y1',  'yummys-motherlacto-indonesia', 'SHOPEE',    'Shopee Express'],
            ['Y2',  'yummys-motherlacto-indonesia', 'SHOPEE',    'Ninja Xpress'],
            ['Y3',  'yummys-motherlacto-indonesia', 'SHOPEE',    'JNE'],

            // ── blinkberry.idn ──
            ['Z1',  'blinkberry-idn',               'TIKTOK',    'J&T Express'],
            ['Z2',  'blinkberry-idn',               'SHOPEE',    'Shopee Express'],

            // ── lookafit ──
            ['I1',  'lookafit',                     'TIKTOK',    'J&T Express'],

            // ── yummys almond ──
            ['C1',  'yummys-almond',                'TIKTOK',    'J&T Express'],

            // ── a healthy bites ──
            ['D1',  'a-healthy-bites',               'TIKTOK',    'J&T Express'],

            // ── SERENEMOTHEROODCO ──
            ['F2',  'serenemotheroodco',             'SHOPEE',    'Shopee Express'],

            // ── YUMMYS ──
            ['F3',  'yummys',                        'TIKTOK',    'J&T Express'],

            // ── ALMONDE STORE ──
            ['F5',  'almonde-store',                 'SHOPEE',    'Shopee Express'],
        ];

        foreach ($rows as $row) {
            [$kode, $brandSlug, $platform, $ekspedisi] = $row;

            $brandId     = $brandSlug ? DB::table('enum_brand')->where('slug', $brandSlug)->value('id') : null;
            $platformId  = $platform   ? DB::table('enum_platform')->where('nama', $platform)->value('id')   : null;
            $ekspedisiId = $ekspedisi  ? DB::table('enum_ekspedisi')->where('nama', $ekspedisi)->value('id')  : null;

            if (!$brandId || !$platformId || !$ekspedisiId) {
                Log::warning("TabelKodeSeeder: lookup gagal untuk kode {$kode}", [
                    'brand_slug' => $brandSlug,
                    'platform'   => $platform,
                    'ekspedisi'  => $ekspedisi,
                    'resolved'   => "brand_id={$brandId}, platform_id={$platformId}, ekspedisi_id={$ekspedisiId}",
                ]);
                continue;
            }

            DB::table('tabel_kode')->updateOrInsert(
                ['brand_id' => $brandId, 'platform_id' => $platformId, 'ekspedisi_id' => $ekspedisiId],
                [
                    'brand_id'     => $brandId,
                    'platform_id'  => $platformId,
                    'ekspedisi_id' => $ekspedisiId,
                    'kode_toko'    => $kode,
                    'keterangan'   => null,
                    'is_active'    => true,
                ]
            );
        }
    }
}
