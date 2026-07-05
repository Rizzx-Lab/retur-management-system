<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Enum lookup table for Jenis Shipping types.
     * Per context.md Section 6.3: values must be standardized (not free text).
     * Legacy data had inconsistencies: "ECO" vs "Eco", phone numbers in wrong fields.
     *
     * @see context.md Section 6.1 - Jenis Shipping is a dropdown, not free text
     */
    public function up(): void
    {
        Schema::create('enum_jenis_shipping', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 50)->unique()->comment('Standardized shipping type: ECO, REG, EZ, STD, etc.');
            $table->string('deskripsi')->nullable();
            $table->timestamps();
        });

        // Seed data
        DB::table('enum_jenis_shipping')->insert([
            ['nama' => 'ECO', 'deskripsi' => 'Economy', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'REG', 'deskripsi' => 'Regular', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'EZ', 'deskripsi' => 'Easy', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'STD', 'deskripsi' => 'Standard', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Halu', 'deskripsi' => 'Halu (Tokopedia)', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Same Day', 'deskripsi' => 'Same Day Delivery', 'created_at' => now(), 'updated_at' => now()],
            ['nama' => 'Instant', 'deskripsi' => 'Instant Delivery', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enum_jenis_shipping');
    }
};
