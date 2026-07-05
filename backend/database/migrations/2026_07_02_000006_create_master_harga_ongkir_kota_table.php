<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * City shipping cost reference table.
     * ⚠️ UNCONFIRMED: Per context.md Section 8 item #4, whether ongkir
     * is included in kerugian calculation is not yet confirmed.
     * This table is created but NOT automatically used in totals.
     * Only include if Section 8 #4 is confirmed by user.
     *
     * @see context.md Section 8 item #4 - ongkir component not confirmed
     */
    public function up(): void
    {
        Schema::create('master_harga_ongkir_kota', function (Blueprint $table) {
            $table->id();
            $table->string('kota', 200)->unique()->index()->comment('City name (matches alamat_kota from data_resi)');
            $table->decimal('harga_ongkir', 12, 2)->default(0)->comment('Shipping cost to/from this city');
            $table->string('zona')->nullable()->comment('Shipping zone grouping: Jabodetabek, Jawa, Sumatera, etc.');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Seed sample cities - common Indonesian cities
        $cities = [
            ['kota' => 'Jakarta Selatan', 'zona' => 'Jabodetabek', 'harga_ongkir' => 12000],
            ['kota' => 'Jakarta Pusat', 'zona' => 'Jabodetabek', 'harga_ongkir' => 12000],
            ['kota' => 'Jakarta Barat', 'zona' => 'Jabodetabek', 'harga_ongkir' => 12000],
            ['kota' => 'Jakarta Timur', 'zona' => 'Jabodetabek', 'harga_ongkir' => 12000],
            ['kota' => 'Jakarta Utara', 'zona' => 'Jabodetabek', 'harga_ongkir' => 12000],
            ['kota' => 'Tangerang', 'zona' => 'Jabodetabek', 'harga_ongkir' => 11000],
            ['kota' => 'Bekasi', 'zona' => 'Jabodetabek', 'harga_ongkir' => 13000],
            ['kota' => 'Depok', 'zona' => 'Jabodetabek', 'harga_ongkir' => 13000],
            ['kota' => 'Bogor', 'zona' => 'Jabodetabek', 'harga_ongkir' => 14000],
            ['kota' => 'Surabaya', 'zona' => 'Jawa', 'harga_ongkir' => 18000],
            ['kota' => 'Bandung', 'zona' => 'Jawa', 'harga_ongkir' => 15000],
            ['kota' => 'Semarang', 'zona' => 'Jawa', 'harga_ongkir' => 16000],
            ['kota' => 'Yogyakarta', 'zona' => 'Jawa', 'harga_ongkir' => 17000],
            ['kota' => 'Malang', 'zona' => 'Jawa', 'harga_ongkir' => 18000],
            ['kota' => 'Medan', 'zona' => 'Sumatera', 'harga_ongkir' => 25000],
            ['kota' => 'Palembang', 'zona' => 'Sumatera', 'harga_ongkir' => 23000],
            ['kota' => 'Makassar', 'zona' => 'Sulawesi', 'harga_ongkir' => 28000],
            ['kota' => 'Denpasar', 'zona' => 'Bali', 'harga_ongkir' => 25000],
            ['kota' => 'Samarinda', 'zona' => 'Kalimantan', 'harga_ongkir' => 30000],
            ['kota' => 'Pontianak', 'zona' => 'Kalimantan', 'harga_ongkir' => 27000],
        ];

        foreach ($cities as $city) {
            $city['created_at'] = now();
            $city['updated_at'] = now();
            DB::table('master_harga_ongkir_kota')->insert($city);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('master_harga_ongkir_kota');
    }
};
