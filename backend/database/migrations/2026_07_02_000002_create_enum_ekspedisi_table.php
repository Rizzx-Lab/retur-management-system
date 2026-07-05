<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Enum lookup table for Ekspedisi (Courier/Shipping Services).
     * Per context.md Section 6.3 & Section 5: supported couriers include
     * J&T, Sicepat, JNE, Ninja, Lazada Express, and others.
     * Legacy data had inconsistencies: "jne" vs "JNE", "indopaket" vs "INDOpaket".
     *
     * @see context.md Section 5 - Karakteristik Format Resi
     */
    public function up(): void
    {
        Schema::create('enum_ekspedisi', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 100)->unique()->comment('Standardized courier name: J&T, Sicepat, JNE, Ninja, etc.');
            $table->string('logo_url')->nullable();
            $table->string('tipe_format')->default('unknown')->comment('structured|minim_structure|unknown - affects OCR strategy');
            $table->text('catatan_ocr')->nullable()->comment('Notes for AI Vision OCR strategy per courier type');
            $table->timestamps();
        });

        // Seed data - context.md Section 5 confirms these couriers need support
        DB::table('enum_ekspedisi')->insert([
            [
                'nama' => 'J&T Express',
                'tipe_format' => 'minim_structure',
                'catatan_ocr' => 'No explicit platform header, brand mixed in address paragraph, free-text product names, high OCR noise.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'nama' => 'SiCepat',
                'tipe_format' => 'structured',
                'catatan_ocr' => 'Clear header with platform, ekspedisi, service type. Explicit "Dari/Ke" labels, Product table, "DATA RETUR" section ready.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'nama' => 'JNE',
                'tipe_format' => 'structured',
                'catatan_ocr' => 'Semi-structured, usually has clear labels.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'nama' => 'Ninja Express',
                'tipe_format' => 'minim_structure',
                'catatan_ocr' => 'Minimal structure, similar to J&T.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'nama' => 'Lazada Express',
                'tipe_format' => 'structured',
                'catatan_ocr' => 'Lazada platform header, structured layout.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'nama' => 'J&T Cargo',
                'tipe_format' => 'minim_structure',
                'catatan_ocr' => 'Similar to J&T Express, cargo variant.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enum_ekspedisi');
    }
};