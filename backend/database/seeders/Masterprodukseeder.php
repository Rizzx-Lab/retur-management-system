<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class MasterProdukSeeder extends Seeder
{
    /**
     * Sumber: sheet "Harga satuan", BARIS 2-93 PERSIS (92 baris) --
     * katalog produk asli perusahaan.
     *
     * KOREKSI PENTING dari 2 versi sebelumnya:
     * Sheet "Harga satuan" TERNYATA berisi 2 tabel berbeda yang sempat
     * saya gabungkan jadi satu secara keliru:
     *   - Baris 2-93   = katalog 92 produk asli (DIKONFIRMASI user)
     *   - Baris 94-154 = kosong (pemisah)
     *   - Baris 155-195 = tabel PAKET/BUNDLE PROMO (produk beda konsep,
     *     ada harga diskon beli-2/3/4-sekaligus) -- SENGAJA TIDAK
     *     dimasukkan ke seeder ini karena bukan bagian dari 92 produk,
     *     dan skema master_produk saat ini belum punya tempat untuk
     *     aturan bundle/diskon kuantitas. Kalau nanti kamu butuh fitur
     *     paket promo ini, kasih tau -- perlu tabel terpisah.
     *
     * DUPLIKAT NAMA (dikonfirmasi user, SENGAJA dibiarkan 2 baris terpisah):
     * 'cookies choco delight' muncul 2x di sumber asli (baris 25 dengan
     * harga Rp30.000, baris 86 tanpa harga/0). Karena `master_produk`
     * tidak punya unique constraint di `nama_produk` (cuma `barcode`),
     * kedua baris ini disimpan sebagai 2 row terpisah dengan ID beda,
     * BUKAN digabung/ditimpa. Method run() di bawah pakai logic khusus
     * (hitung baris yang sudah ada per nama) supaya tetap aman dijalankan
     * berkali-kali tanpa baris dobel terus bertambah tiap re-seed.
     *
     * GAP: barcode tetap NULL untuk semua produk -- sheet sumber sama
     * sekali tidak punya data barcode. Tahap 2 (scan barcode) tidak akan
     * bisa mencocokkan produk apapun sampai barcode diisi manual via CRUD
     * atau ada sumber data barcode terpisah.
     *
     * 13 produk masih harga Rp0 di data asli (mis. 'SC Kuki Matcha',
     * 'TS Cologne', 'FIBER ORI', dll) -- ini gap di spreadsheet asli,
     * bukan bug ekstraksi. Perlu diisi manual lewat CRUD atau tunggu data
     * dari tim.
     */
    public function run(): void
    {
        $placeholderBrandId = DB::table('enum_brand')
            ->where('nama', 'Belum Dikategorikan')
            ->value('id');

        $produk = [
            ['Almom Mamamor', 58000],
            ['Almom matcha', 43290],
            ['Almom coklat stroberi', 43290],
            ['Almom taro', 43290],
            ['Almom mokka karamel', 43290],
            ['Almom kukis & krim', 43290],
            ['Almom coklat hazel', 43290],
            ['Almom Plain', 46620],
            ['Almom Sachet', 10000],
            ['Almonde coklat', 50000],
            ['Almonde stroberi', 50000],
            ['Almonde teh hijau', 50000],
            ['Almonde taro', 50000],
            ['Almonde karamel', 50000],
            ['Almonde Pure Sweet', 57720],
            ['Almonde Sachet', 11000],
            ['SC Kuki Matcha', 0],
            ['SC Kuki Butter', 0],
            ['SC Kuki Cocoa', 0],
            ['SC Almom matcha', 0],
            ['SC Almom Hazel', 0],
            ['SC Almom Taro', 0],
            ['SC Almom Kukis', 0],
            ['cookies choco delight', 30000],
            ['SC Almom Chocoberry', 0],
            ['TS Cologne', 0],
            ['Pouch Pink', 5000],
            ['Pouch Hijau', 5000],
            ['Roll Essential', 0],
            ['Lemom lemon', 49950],
            ['Lemom leci', 49950],
            ['Kukimond matcha', 33300],
            ['Kukimond coklat', 33300],
            ['Kukimond original', 33300],
            ['Amondeu spicy garlic', 22200],
            ['Amondeu brownsugar', 22200],
            ['Amondeu butter milk', 22200],
            ['Chickin pop', 22200],
            ['Madu sahaja', 88800],
            ['Madu Almonde', 88000],
            ['Forukol', 33300],
            ['YC 60 Kapsul', 208680],
            ['YC 30 Kapsul', 119880],
            ['Stretchmask Serum', 78000],
            ['SM Cream', 62000],
            ['SM Serum', 76590],
            ['Hair Shampo', 42000],
            ['Serum Expert', 56000],
            ['Essential Oil', 26000],
            ['Sweet Cologne', 24000],
            ['Calming Cream', 45000],
            ['Face Soothing', 45000],
            ['Skin Rescue', 45000],
            ['Diaperash Cream', 45000],
            ['Parfum Sweet and Spicy', 55200],
            ['Parfum Fruity Floral', 55200],
            ['Parfum Bold and Sexy', 55200],
            ['Parfum Misterius and Premium', 55200],
            ['WD Face Cleanser', 54900],
            ['WD Serum', 58500],
            ['WD Toner', 54000],
            ['WD Day Cream', 54000],
            ['WD Night Cream', 58500],
            ['AC Face Cleanser', 54900],
            ['AC Toner', 54000],
            ['AC Serum', 58500],
            ['AC Day Cream', 54000],
            ['AC Night Cream', 58500],
            ['Uv Protect', 58608],
            ['Eye Cream', 74260],
            ['Clay mask HB', 40293],
            ['Gingseng Shampo HB', 60442],
            ['Gingseng Tonic HB', 57600],
            ['Hair Elixir', 60200],
            ['Almond Roasted SH', 16900],
            ['Almond Roasted CD', 16900],
            ['Almonde Roasted BS', 16900],
            ['Toothpaste YB', 35000],
            ['almonde less sugar', 50000],
            ['Lovely Cologne', 24000],
            ['Lips serum natural peach', 30000],
            ['Lips serum pink blush', 30000],
            ['Tumblr Fancy', 0],
            ['cookies ori', 30000],
            ['cookies choco delight', 0],
            ['cookies green tea', 30000],
            ['Nipple Cream', 30000],
            ['Happines Cologne', 24000],
            ['Hand Cleansing', 34850],
            ['Lips serum natural peach meliuk', 30000],
            ['Lips serum pink blush meliuk', 30000],
            ['FIBER ORI', 0],
        ];

        // Hitung berapa kali tiap nama SEHARUSNYA muncul (biasanya 1x,
        // kecuali 'cookies choco delight' yang memang 2x di data asli).
        $expectedCounts = [];
        foreach ($produk as $p) {
            $expectedCounts[$p[0]] = ($expectedCounts[$p[0]] ?? 0) + 1;
        }

        $insertedThisRun = [];
        foreach ($produk as $p) {
            [$nama, $harga] = $p;

            $alreadyInDb = DB::table('master_produk')->where('nama_produk', $nama)->count();
            $plannedSoFar = $insertedThisRun[$nama] ?? 0;

            // Skip kalau jumlah baris dengan nama ini di DB (ditambah yang
            // sudah direncanakan insert di loop ini) sudah mencukupi --
            // supaya seeder idempotent walau nama_produk tidak unique.
            if (($alreadyInDb + $plannedSoFar) >= $expectedCounts[$nama]) {
                continue;
            }

            DB::table('master_produk')->insert([
                'nama_produk' => $nama,
                'harga_satuan' => $harga,
                'barcode' => null,
                'brand_id' => $placeholderBrandId,
                'satuan' => 'pcs',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $insertedThisRun[$nama] = $plannedSoFar + 1;
        }
    }
}