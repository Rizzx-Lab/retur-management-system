<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add nama_pelanggan_resolved column to data_resi.
     *
     * This column stores the properly resolved customer name (the non-store side
     * of the resi label), as opposed to the legacy nama_pelanggan column which
     * is just a copy of nama_pengirim (the store name).
     *
     * Rationale for a new column instead of overwriting:
     * - Preserves backward compatibility (legacy systems rely on nama_pelanggan)
     * - Allows comparison/audit between old and new values
     * - Can be populated incrementally without breaking existing functionality
     */
    public function up(): void
    {
        Schema::table('data_resi', function (Blueprint $table) {
            $table->string('nama_pelanggan_resolved', 300)->nullable()->after('kota_pelanggan');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('data_resi', function (Blueprint $table) {
            $table->dropColumn('nama_pelanggan_resolved');
        });
    }
};
