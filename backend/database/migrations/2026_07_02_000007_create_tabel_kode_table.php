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
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tabel_kode');
    }
};
