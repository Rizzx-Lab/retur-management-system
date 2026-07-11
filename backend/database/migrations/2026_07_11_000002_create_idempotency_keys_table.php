<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Idempotency keys table for safe request retry support (STEP 2 - Backend).
     *
     * Design:
     * - key: unique idempotency key (e.g., UUID provided by client)
     * - endpoint: which endpoint this key is for (e.g., 'resi.scan', 'resi.manual', 'produk.tambah')
     * - paket_retur_id: the paket this key created (if applicable)
     * - response_body: JSON-encoded original response to return on duplicate
     * - response_status: HTTP status code of original response
     * - created_by: worker_id who made the original request
     * - created_at: when the key was first used
     *
     * Keys expire after 24 hours to prevent unbounded table growth.
     * The 24-hour window is generous enough for offline/auto-sync retries
     * while keeping storage bounded.
     */
    public function up(): void
    {
        Schema::create('idempotency_keys', function (Blueprint $table) {
            $table->id();
            $table->string('key', 64)->unique(); // Unique constraint on the key
            $table->string('endpoint', 50); // e.g., 'resi.scan', 'resi.manual', 'produk.tambah'
            $table->string('paket_retur_id', 36)->nullable()->index(); // Nullable - not all endpoints create pakets
            $table->json('response_body'); // Original response JSON
            $table->unsignedSmallInteger('response_status'); // Original HTTP status code
            $table->foreignId('created_by')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamp('created_at')->useCurrent();

            // Index for cleanup job (delete keys older than 24 hours)
            $table->index(['endpoint', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('idempotency_keys');
    }
};
