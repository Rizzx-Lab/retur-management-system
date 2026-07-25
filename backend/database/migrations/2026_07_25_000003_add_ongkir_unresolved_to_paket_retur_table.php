<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds ongkir_unresolved flag to paket_retur.
     *
     * When true: kota_pelanggan could not be matched to any row in
     * master_harga_ongkir_kota after prefix-stripping. The shipping cost
     * is unknown and needs admin follow-up.
     *
     * When false (default): ongkir was resolved normally, OR kota_pelanggan
     * was null at scan time (meaning no customer city was determined at all).
     *
     * The flag is set at persist/correct time when resolveOngkir() returns
     * null AND kota_pelanggan is not null. It is NOT recalculated during
     * recomputeTotals() — once flagged, the unresolved state is preserved.
     *
     * @see ResiScanService::resolveOngkir()
     * @see ResiScanService::persist()
     * @see ResiScanService::correct()
     */
    public function up(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->boolean('ongkir_unresolved')
                ->default(false)
                ->after('ongkir_kerugian')
                ->comment('True when kota_pelanggan did not match master_harga_ongkir_kota. Shipping cost is unknown — needs admin follow-up.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->dropColumn('ongkir_unresolved');
        });
    }
};
