<?php

namespace Database\Seeders;

use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\MasterHargaOngkirKota;
use App\Models\MasterProduk;
use App\Models\TabelKode;
use Illuminate\Database\Seeder;

class MasterDataSeeder extends Seeder
{
    /**
     * Seed master data with realistic product catalog.
     * Based on context.md Section 6.3 brand examples.
     *
     * Brands seeded from migration:
     * 1 = "Yummy's Mom n Babe"
     * 2 = "Yummy's Baby Natural Skincare"
     * 3 = "Skincare Bumil Busui"
     * 4 = "Haibuna Official"
     * 5 = "Almom Official"
     * 6 = "Beautee Haven"
     */
    public function run(): void
    {
        $this->seedProducts();
        $this->seedOngkirCities();
    }

    /**
     * Seed realistic products for each brand.
     * Products use sample data; real data requires digitization from physical records.
     */
    protected function seedProducts(): void
    {
        // Yummy's Mom n Babe (brand_id = 1) - skincare for pregnant/breastfeeding mothers
        $yummysProducts = [
            ['barcode' => '8998123450001', 'nama_produk' => 'Yummy\'s Mom Body Butter 200ml', 'brand_id' => 1, 'harga_satuan' => 85000],
            ['barcode' => '8998123450002', 'nama_produk' => 'Yummy\'s Mom Stretch Cream 150ml', 'brand_id' => 1, 'harga_satuan' => 95000],
            ['barcode' => '8998123450003', 'nama_produk' => 'Yummy\'s Mom Nipple Balm 30ml', 'brand_id' => 1, 'harga_satuan' => 45000],
            ['barcode' => '8998123450004', 'nama_produk' => 'Yummy\'s Mom Belly Oil 100ml', 'brand_id' => 1, 'harga_satuan' => 75000],
            ['barcode' => '8998123450005', 'nama_produk' => 'Yummy\'s Mom Breast Pad Premium 10pcs', 'brand_id' => 1, 'harga_satuan' => 55000],
            ['barcode' => '8998123450006', 'nama_produk' => 'Yummy\'s Mom Facial Wash', 'brand_id' => 1, 'harga_satuan' => 65000],
            ['barcode' => '8998123450007', 'nama_produk' => 'Yummy\'s Mom Moisturizing Lotion 300ml', 'brand_id' => 1, 'harga_satuan' => 72000],
            ['barcode' => '8998123450008', 'nama_produk' => 'Yummy\'s Mom Hair Treatment', 'brand_id' => 1, 'harga_satuan' => 58000],
        ];

        // Yummy's Baby Natural Skincare (brand_id = 2)
        $babyProducts = [
            ['barcode' => '8998123460001', 'nama_produk' => 'Baby Massage Oil Lavender 100ml', 'brand_id' => 2, 'harga_satuan' => 48000],
            ['barcode' => '8998123460002', 'nama_produk' => 'Baby Powder Natural 150g', 'brand_id' => 2, 'harga_satuan' => 35000],
            ['barcode' => '8998123460003', 'nama_produk' => 'Baby Lotion Calming 200ml', 'brand_id' => 2, 'harga_satuan' => 55000],
            ['barcode' => '8998123460004', 'nama_produk' => 'Baby Shampoo Tear Free 200ml', 'brand_id' => 2, 'harga_satuan' => 42000],
            ['barcode' => '8998123460005', 'nama_produk' => 'Baby Diaper Rash Cream 50g', 'brand_id' => 2, 'harga_satuan' => 38000],
        ];

        // Haibuna Official (brand_id = 4)
        $haibunaProducts = [
            ['barcode' => '8998123470001', 'nama_produk' => 'Haibuna Brightening Serum', 'brand_id' => 4, 'harga_satuan' => 125000],
            ['barcode' => '8998123470002', 'nama_produk' => 'Haibuna Acne Spot Treatment', 'brand_id' => 4, 'harga_satuan' => 85000],
            ['barcode' => '8998123470003', 'nama_produk' => 'Haibuna UV Defense SPF 50', 'brand_id' => 4, 'harga_satuan' => 95000],
            ['barcode' => '8998123470004', 'nama_produk' => 'Haibuna Night Cream 50g', 'brand_id' => 4, 'harga_satuan' => 145000],
        ];

        // Beautee Haven (brand_id = 6)
        $beauteeProducts = [
            ['barcode' => '8998123480001', 'nama_produk' => 'Beautee Haven Glow Serum 30ml', 'brand_id' => 6, 'harga_satuan' => 110000],
            ['barcode' => '8998123480002', 'nama_produk' => 'Beautee Haven Lip Tint', 'brand_id' => 6, 'harga_satuan' => 55000],
            ['barcode' => '8998123480003', 'nama_produk' => 'Beautee Haven Cushion Foundation', 'brand_id' => 6, 'harga_satuan' => 135000],
        ];

        // Almom Official (brand_id = 5)
        $almomProducts = [
            ['barcode' => '8998123490001', 'nama_produk' => 'Almom Nursing Bra Maternity', 'brand_id' => 5, 'harga_satuan' => 95000],
            ['barcode' => '8998123490002', 'nama_produk' => 'Almom Maternity Pad 10pcs', 'brand_id' => 5, 'harga_satuan' => 48000],
            ['barcode' => '8998123490003', 'nama_produk' => 'Almom Belly Band Support', 'brand_id' => 5, 'harga_satuan' => 72000],
        ];

        $allProducts = array_merge($yummysProducts, $babyProducts, $haibunaProducts, $beauteeProducts, $almomProducts);

        foreach ($allProducts as $product) {
            MasterProduk::create(array_merge($product, [
                'satuan' => 'pcs',
                'is_active' => true,
            ]));
        }
    }

    /**
     * Seed ongkir cities.
     * Already seeded in migration, this method adds more if needed.
     */
    protected function seedOngkirCities(): void
    {
        // Additional cities - migration already seeded common cities
        $additionalCities = [
            ['kota' => 'Solo', 'zona' => 'Jawa', 'harga_ongkir' => 17000],
            ['kota' => 'Sidoarjo', 'zona' => 'Jawa', 'harga_ongkir' => 17500],
            ['kota' => 'Gresik', 'zona' => 'Jawa', 'harga_ongkir' => 18000],
            ['kota' => 'Pekanbaru', 'zona' => 'Sumatera', 'harga_ongkir' => 24000],
            ['kota' => 'Bandar Lampung', 'zona' => 'Sumatera', 'harga_ongkir' => 22000],
            ['kota' => 'Manado', 'zona' => 'Sulawesi', 'harga_ongkir' => 29000],
            ['kota' => 'Yogyakarta', 'zona' => 'Jawa', 'harga_ongkir' => 16500], // Already exists but price may vary
        ];

        foreach ($additionalCities as $city) {
            MasterHargaOngkirKota::updateOrCreate(
                ['kota' => $city['kota']],
                array_merge($city, ['is_active' => true])
            );
        }
    }
}
