<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Product catalog / master data table.
     * Per context.md Section 6.3: includes barcode, name, brand, unit price.
     * Barcode scanning (Tahap 2) looks up products by barcode here.
     * Fallback: manual input if barcode not found (damaged/illegible packaging).
     *
     * @see context.md Section 3 - Tahap 2 step 1-3 (barcode scan & lookup)
     */
    public function up(): void
    {
        Schema::create('master_produk', function (Blueprint $table) {
            $table->id();
            $table->string('barcode', 50)->nullable()->unique()->index()->comment('EAN-13, UPC, or QR code; nullable for manual-only products');
            $table->string('nama_produk', 500)->comment('Product name as registered in catalog');
            $table->foreignId('brand_id')->constrained('enum_brand')->onDelete('restrict');
            $table->decimal('harga_satuan', 12, 2)->default(0)->comment('Unit price snapshot at time of creation; stored in data_produk at retur time');
            $table->string('satuan', 20)->default('pcs')->comment('Unit: pcs, box, pack, etc.');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            // Index for barcode lookup (Tahap 2 step 1)
            $table->index(['brand_id', 'is_active']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('master_produk');
    }
};
