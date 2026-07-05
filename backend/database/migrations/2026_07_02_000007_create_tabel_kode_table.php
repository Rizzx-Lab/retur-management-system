<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Digitized version of the paper Kode Toko reference table.
     * Per context.md Section 6.3: Brand × Platform × Ekspedisi → Kode Toko
     * Examples from context.md: M1-M10 for "yummys mom n babe", other codes for other brands.
     * This table replaces the manual paper lookup done in the legacy workflow.
     *
     * @see context.md Section 3 - Tahap 1 step 6 (auto-match kode digital)
     * @see context.md Section 6.3 - Tabel Kode reference
     */
    public function up(): void
    {
        Schema::create('tabel_kode', function (Blueprint $table) {
            $table->id();
            $table->foreignId('brand_id')->constrained('enum_brand')->onDelete('restrict');
            $table->foreignId('platform_id')->constrained('enum_platform')->onDelete('restrict');
            $table->foreignId('ekspedisi_id')->constrained('enum_ekspedisi')->onDelete('restrict');
            $table->string('kode_toko', 20)->comment('Store code: M1, M2, B1, B2, N1, N6, etc. per context.md examples');
            $table->text('keterangan')->nullable()->comment('Additional notes about this brand/platform/courier combination');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            // Unique constraint: one code per brand/platform/ekspedisi combination
            $table->unique(['brand_id', 'platform_id', 'ekspedisi_id'], 'tabel_kode_unique');

            // Index for quick lookup during Tahap 1 (context.md Section 3 step 6)
            $table->index(['brand_id', 'platform_id', 'ekspedisi_id']);
        });

        // Seed sample data - context.md mentions M1-M10 for yummys mom n babe
        // This is a representative sample; full data requires digitizing the paper table
        $seedData = [
            // Yummy's Mom n Babe (brand_id assumed 1 from enum_brand seed order)
            ['brand_id' => 1, 'platform_id' => 1, 'ekspedisi_id' => 1, 'kode_toko' => 'M1'],  // Yummy's, Shopee, J&T
            ['brand_id' => 1, 'platform_id' => 1, 'ekspedisi_id' => 2, 'kode_toko' => 'M2'],  // Yummy's, Shopee, Sicepat
            ['brand_id' => 1, 'platform_id' => 1, 'ekspedisi_id' => 3, 'kode_toko' => 'M3'],  // Yummy's, Shopee, JNE
            ['brand_id' => 1, 'platform_id' => 2, 'ekspedisi_id' => 1, 'kode_toko' => 'M4'],  // Yummy's, TikTok, J&T
            ['brand_id' => 1, 'platform_id' => 2, 'ekspedisi_id' => 2, 'kode_toko' => 'M5'],  // Yummy's, TikTok, Sicepat
            ['brand_id' => 1, 'platform_id' => 3, 'ekspedisi_id' => 1, 'kode_toko' => 'M6'],  // Yummy's, Tokopedia, J&T
            ['brand_id' => 1, 'platform_id' => 3, 'ekspedisi_id' => 2, 'kode_toko' => 'M7'],  // Yummy's, Tokopedia, Sicepat
            ['brand_id' => 1, 'platform_id' => 1, 'ekspedisi_id' => 4, 'kode_toko' => 'M8'],  // Yummy's, Shopee, Ninja
            ['brand_id' => 1, 'platform_id' => 2, 'ekspedisi_id' => 4, 'kode_toko' => 'M9'],  // Yummy's, TikTok, Ninja
            ['brand_id' => 1, 'platform_id' => 3, 'ekspedisi_id' => 3, 'kode_toko' => 'M10'], // Yummy's, Tokopedia, JNE

            // Yummy's Baby Natural Skincare (brand_id 2)
            ['brand_id' => 2, 'platform_id' => 1, 'ekspedisi_id' => 1, 'kode_toko' => 'B1'],
            ['brand_id' => 2, 'platform_id' => 1, 'ekspedisi_id' => 2, 'kode_toko' => 'B2'],
            ['brand_id' => 2, 'platform_id' => 2, 'ekspedisi_id' => 1, 'kode_toko' => 'B3'],
            ['brand_id' => 2, 'platform_id' => 2, 'ekspedisi_id' => 2, 'kode_toko' => 'B4'],

            // Haibuna Official (brand_id 4)
            ['brand_id' => 4, 'platform_id' => 1, 'ekspedisi_id' => 1, 'kode_toko' => 'H1'],
            ['brand_id' => 4, 'platform_id' => 1, 'ekspedisi_id' => 2, 'kode_toko' => 'H2'],
            ['brand_id' => 4, 'platform_id' => 2, 'ekspedisi_id' => 1, 'kode_toko' => 'H3'],

            // Beautee Haven (brand_id 6)
            ['brand_id' => 6, 'platform_id' => 1, 'ekspedisi_id' => 1, 'kode_toko' => 'BH1'],
            ['brand_id' => 6, 'platform_id' => 1, 'ekspedisi_id' => 3, 'kode_toko' => 'BH2'],
            ['brand_id' => 6, 'platform_id' => 2, 'ekspedisi_id' => 2, 'kode_toko' => 'BH3'],
        ];

        foreach ($seedData as $row) {
            $row['created_at'] = now();
            $row['updated_at'] = now();
            DB::table('tabel_kode')->insert($row);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tabel_kode');
    }
};
