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

        // Seed data - known brands per context.md Section 6.3
        DB::table('enum_brand')->insert([
            ['nama' => "Yummy's Mom n Babe", 'slug' => 'yummys-mom-n-babe', 'kategori' => 'mom', 'created_at' => now(), 'updated_at' => now()],
            ["nama" => "Yummy's Baby Natural Skincare", 'slug' => 'yummys-baby-natural-skincare', 'kategori' => 'baby', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Skincare Bumil Busui', 'slug' => 'skincare-bumil-busui', 'kategori' => 'skincare', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Haibuna Official', 'slug' => 'haibuna-official', 'kategori' => 'skincare', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Almom Official', 'slug' => 'almom-official', 'kategori' => 'mom', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Beautee Haven', 'slug' => 'beautee-haven', 'kategori' => 'skincare', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Purebaby', 'slug' => 'purebaby', 'kategori' => 'baby', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Momy Mate', 'slug' => 'momy-mate', 'kategori' => 'mom', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Lovia Skincare', 'slug' => 'lovia-skincare', 'kategori' => 'skincare', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Bumil Care', 'slug' => 'bumil-care', 'kategori' => 'mom', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enum_brand');
    }
};
