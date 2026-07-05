<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Tahap 2 output - scanned products from the return package.
     * Per context.md Section 6.2: links to paket_retur, product references,
     * quantity, unit price snapshot, computed kerugian per line.
     *
     * Key design decisions:
     * - harga_satuan_snapshot: price at time of return (may differ from master_produk.harga_satuan)
     * - kerugian_per_baris: qty × harga_satuan_snapshot
     * - ⚠️ total_kerugian on paket_retur does NOT auto-include ongkir (Section 8 #4 unconfirmed)
     *
     * @see context.md Section 3 - Tahap 2 steps 1-4
     * @see context.md Section 6.2 - Struktur Data Tahap 2
     * @see context.md Section 8 item #4 - ongkir component UNCONFIRMED
     */
    public function up(): void
    {
        Schema::create('data_produk', function (Blueprint $table) {
            $table->id();
            $table->uuid('paket_retur_id')->comment('Links to paket_retur.id');
            $table->foreign('paket_retur_id')->references('id')->on('paket_retur')->onDelete('cascade');

            // Product reference (barcode lookup or manual)
            $table->foreignId('master_produk_id')->nullable()->constrained('master_produk')->onDelete('set null');
            $table->boolean('is_manual_input')->default(false)->comment('True if barcode not found, worker entered manually');

            // Snapshot of product info at time of return
            $table->string('nama_produk_snapshot', 500)->comment('Product name snapshot (from master or manual entry)');
            $table->string('barcode_snapshot', 50)->nullable()->comment('Barcode at time of scan');
            $table->string('brand_snapshot', 200)->nullable()->comment('Brand name at time of scan');

            // Quantity and pricing
            $table->integer('qty')->default(1)->comment('Quantity of this product in the return package');
            $table->decimal('harga_satuan_snapshot', 12, 2)->default(0)->comment('Unit price at time of return');

            // Computed kerugian for this line
            $table->decimal('kerugian_per_baris', 14, 2)->default(0)->comment('qty × harga_satuan_snapshot');

            // Notes from worker
            $table->text('catatan')->nullable()->comment('Worker notes, e.g. "barcode unreadable"');

            $table->timestamps();

            // Indexes for common queries
            $table->index('paket_retur_id');
            $table->index(['paket_retur_id', 'id']); // For ordering items within a package
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('data_produk');
    }
};
