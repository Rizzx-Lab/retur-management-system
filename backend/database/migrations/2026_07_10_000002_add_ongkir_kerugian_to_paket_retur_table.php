<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds ongkir_kerugian (shipping cost as loss) to paket_retur.
     *
     * Context: kota_pelanggan is now resolved at Tahap 1 (ResiScanService).
     * This field stores the matched ongkir value so it is independently auditable
     * alongside total_kerugian_produk (product-only sum from data_produk).
     *
     * Schema:
     *   - ADD: ongkir_kerugian (nullable decimal 12,2)
     *     → NULL = city not matched or kota_pelanggan was null at time of save
     *     → Value = matched harga_ongkir from master_harga_ongkir_kota
     *
     * total_kerugian on paket_retur is updated by PaketRetur::recomputeTotals()
     * to: total_kerugian_produk + COALESCE(ongkir_kerugian, 0)
     *
     * @see ResiScanService::resolveOngkir() — fuzzy city matching
     * @see PaketRetur::recomputeTotals()
     */
    public function up(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->decimal('ongkir_kerugian', 12, 2)
                ->nullable()
                ->default(null)
                ->comment('Shipping cost (kerugian) matched from master_harga_ongkir_kota. NULL = no city match or kota_pelanggan was null.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->dropColumn('ongkir_kerugian');
        });
    }
};
