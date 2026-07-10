<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds split sender/recipient fields to replace the ambiguous single
     * alamat_kota field, plus the resolved kota_pelanggan field.
     *
     * Schema change:
     *   - ADD: nama_pengirim   (raw sender name from OCR, for audit)
     *   - ADD: kota_pengirim  (raw sender city from OCR, for audit)
     *   - ADD: nama_penerima  (raw recipient name from OCR, for audit)
     *   - ADD: kota_penerima  (raw recipient city from OCR, for audit)
     *   - ADD: kota_pelanggan (resolved customer city — which side holds the
     *                            customer depends on which physical label was scanned,
     *                            resolved by matching nama_pengirim/nama_penerima
     *                            against enum_brand)
     *
     * OLD fields (kept for backward compat during transition):
     *   - nama_pelanggan  — DEPRECATED, kept so existing records don't break
     *   - alamat_kota      — DEPRECATED, kept so existing records don't break
     *
     * DOWNSTREAM rule: all new code reads kota_pelanggan for ongkir lookup.
     * Sheets export column J updated to use kota_pelanggan.
     */
    public function up(): void
    {
        Schema::table('data_resi', function (Blueprint $table) {
            // Raw OCR fields — stored for audit/debug, not used in business logic
            $table->string('nama_pengirim', 300)
                ->nullable()
                ->comment('Sender name as printed on the label (raw OCR)');
            $table->string('kota_pengirim', 200)
                ->nullable()
                ->index()
                ->comment('Sender city as printed on the label (raw OCR)');

            $table->string('nama_penerima', 300)
                ->nullable()
                ->comment('Recipient name as printed on the label (raw OCR)');
            $table->string('kota_penerima', 200)
                ->nullable()
                ->index()
                ->comment('Recipient city as printed on the label (raw OCR)');

            // Resolved customer city — the side (sender or recipient) that
            // represents the returning customer, determined by brand matching.
            // This is the field all downstream logic (ongkir, dashboard, Sheets)
            // should read going forward.
            $table->string('kota_pelanggan', 200)
                ->nullable()
                ->index()
                ->comment('Resolved customer city: if sender is our brand -> recipient city, else sender city');

            // Add named indexes for the new fields
            $table->index('kota_pelanggan', 'data_resi_kota_pelanggan_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('data_resi', function (Blueprint $table) {
            $table->dropIndex('data_resi_kota_pelanggan_idx');
            $table->dropColumn([
                'nama_pengirim',
                'kota_pengirim',
                'nama_penerima',
                'kota_penerima',
                'kota_pelanggan',
            ]);
        });
    }
};
