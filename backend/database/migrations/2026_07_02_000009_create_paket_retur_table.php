<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Central entity linking Tahap 1 (data_resi) and Tahap 2 (data_produk).
     * Per context.md Section 3 step 8/9: ID unik per paket retur generated
     * at Tahap 1 save, used as the link to Tahap 2.
     *
     * Status values:
     * - draft: Tahap 1 not yet completed
     * - tahap1_completed: Resi data saved, awaiting Tahap 2
     * - tahap2_completed: Both stages done, ready for sync
     * - synced: Synced to Google Sheets
     *
     * @see context.md Section 3 - Tahapan Baru
     */
    public function up(): void
    {
        Schema::create('paket_retur', function (Blueprint $table) {
            $table->uuid('id')->primary()->comment('Unique ID per paket retur, generated at Tahap 1 save');
            $table->dateTime('tanggal')->comment('Date/time the package was registered');
            $table->string('status', 30)->default('draft')->comment('draft | tahap1_completed | tahap2_completed | synced');

            // Link to Tahap 1 worker (who scanned the resi)
            $table->foreignId('worker_tahap1_id')->nullable()->constrained('users')->onDelete('set null');
            $table->dateTime('tahap1_completed_at')->nullable()->comment('When Tahap 1 was completed');

            // Link to Tahap 2 worker (who scanned products)
            $table->foreignId('worker_tahap2_id')->nullable()->constrained('users')->onDelete('set null');
            $table->dateTime('tahap2_completed_at')->nullable()->comment('When Tahap 2 was completed');

            // Kode Toko lookup result (Brand × Platform × Ekspedisi → Kode)
            $table->foreignId('tabel_kode_id')->nullable()->constrained('tabel_kode')->onDelete('set null');

            // Aggregated kerugian (computed from data_produk lines + possibly ongkir)
            $table->decimal('total_kerugian', 14, 2)->default(0)->comment('⚠️ UNCONFIRMED: includes ongkir only if Section 8 #4 confirmed');
            $table->decimal('total_kerugian_produk', 14, 2)->default(0)->comment('Sum of kerugian_per_baris from data_produk only (excludes ongkir)');

            // Sheets sync tracking
            $table->string('sheets_row_id')->nullable()->comment('Row ID in Google Sheets after sync');
            $table->dateTime('synced_at')->nullable();

            $table->timestamps();

            // Indexes for common queries
            $table->index('status');
            $table->index('tanggal');
            $table->index(['status', 'tanggal']); // For dashboard filtering
            $table->index('worker_tahap1_id');
            $table->index('worker_tahap2_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('paket_retur');
    }
};
