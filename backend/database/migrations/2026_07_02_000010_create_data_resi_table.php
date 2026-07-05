<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Tahap 1 output - data extracted/scanned from the shipping receipt.
     * Per context.md Section 6.1: includes all fields from OCR + manual review.
     *
     * Key design decisions:
     * - confidence_scores stored as JSON per field for UI highlighting
     * - brand/platform/ekspedisi stored as FKs for consistency and kode lookup
     * - ocr_text_raw stored as backup/reference (context.md Section 6.1)
     *
     * @see context.md Section 3 - Tahap 1 steps 1-8
     * @see context.md Section 6.1 - Struktur Data Tahap 1
     */
    public function up(): void
    {
        Schema::create('data_resi', function (Blueprint $table) {
            $table->id();
            $table->uuid('paket_retur_id')->unique()->comment('Links to paket_retur.id - one resi per package');
            $table->foreign('paket_retur_id')->references('id')->on('paket_retur')->onDelete('cascade');

            // Core OCR fields
            $table->foreignId('jenis_shipping_id')->nullable()->constrained('enum_jenis_shipping')->onDelete('set null');
            $table->string('kode_transit', 100)->nullable()->index()->comment('e.g. 500-GSK02-03A per context.md examples');
            $table->string('nomor_resi', 100)->index()->comment('Barcode + OCR text from the receipt');
            $table->string('nama_pelanggan', 300)->comment('⚠️ Sender/customer name, NOT store name (per context.md Section 2)');
            $table->string('alamat_kota', 200)->index()->comment('City-level only, no street/RT/RW detail (per context.md Section 2)');

            // OCR raw text backup (per context.md Section 6.1)
            $table->longText('ocr_text_raw')->nullable()->comment('Raw AI Vision output for reference');

            // Package contents photo
            $table->string('foto_isi_paket_path')->nullable()->comment('Path to the package contents photo taken by worker');

            // Confidence scores per field (JSON) - context.md Section 6.1 & Section 3 step 5
            // Format: {"jenis_shipping": 0.95, "kode_transit": 0.88, "nomor_resi": 0.99, ...}
            $table->json('confidence_scores')->nullable()->comment('Per-field AI confidence scores for UI highlighting');

            // Auto-detected values for Kode Toko lookup
            $table->foreignId('brand_id')->nullable()->constrained('enum_brand')->onDelete('set null');
            $table->foreignId('platform_id')->nullable()->constrained('enum_platform')->onDelete('set null');
            $table->foreignId('ekspedisi_id')->nullable()->constrained('enum_ekspedisi')->onDelete('set null');

            // Flag: indicates if any field has low confidence (set programmatically)
            $table->boolean('has_low_confidence')->default(false)->comment('True if any confidence_scores value < threshold');

            $table->timestamps();

            // Composite index for OCR search
            $table->index(['nomor_resi', 'kode_transit']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('data_resi');
    }
};
