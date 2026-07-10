<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Enum lookup table for Product Brands.
     * Per context.md Section 6.3: brands include Yummy's Mom n Babe,
     * Yummy's Baby Natural Skincare, Skincare Bumil Busui, Haibuna Official,
     * Almom Official, Beautee Haven, and others from the paper reference table.
     *
     * @see context.md Section 6.3 - Tabel Kode reference
     */
    public function up(): void
    {
        Schema::create('enum_brand', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 200)->unique()->comment('Brand name as written on products');
            $table->string('slug', 100)->unique()->comment('URL-safe identifier');
            $table->string('kategori')->nullable()->comment('e.g. skincare, mom, baby');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enum_brand');
    }
};
