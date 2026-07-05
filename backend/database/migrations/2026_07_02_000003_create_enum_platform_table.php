<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Enum lookup table for Marketplace Platforms.
     * Per context.md Section 6.1: brand/platform/ekspedisi auto-detected
     * from resi and used for Kode Toko lookup.
     *
     * @see context.md Section 3 - Tahap 1 step 6 (auto-match to Kode Toko)
     */
    public function up(): void
    {
        Schema::create('enum_platform', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 100)->unique()->comment('Platform name: Shopee, TikTok, Tokopedia, etc.');
            $table->string('logo_url')->nullable();
            $table->string('slug', 50)->unique()->comment('URL-safe identifier: shopee, tiktok, tokopedia');
            $table->timestamps();
        });

        // Seed data - known platforms per context.md Section 6.3
        DB::table('enum_platform')->insert([
            ['nama' => 'Shopee', 'slug' => 'shopee', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'TikTok', 'slug' => 'tiktok', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Tokopedia', 'slug' => 'tokopedia', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Lazada', 'slug' => 'lazada', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Blibli', 'slug' => 'blibli', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Bukalapak', 'slug' => 'bukalapak', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Tiktok Shop', 'slug' => 'tiktok-shop', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enum_platform');
    }
};
