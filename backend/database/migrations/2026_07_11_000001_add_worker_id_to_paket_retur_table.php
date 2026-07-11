<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * STEP 1 of the worker_tahap1_id / worker_tahap2_id → worker_id consolidation.
     *
     * Adds a nullable `worker_id` column as a single FK to users.
     * This column coexists alongside the existing worker_tahap1_id and worker_tahap2_id
     * columns which are NOT modified or removed in this step (backward compatibility).
     *
     * Backfill: for every existing row, set worker_id = worker_tahap1_id.
     * Rows where worker_tahap1_id is NULL are left with worker_id = NULL.
     * The backfill is idempotent — it only sets worker_id where it is currently NULL,
     * so re-running this migration on an already-migrated database is safe.
     *
     * @see MIGRATION_STEP1_REPORT.md
     */
    public function up(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->foreignId('worker_id')
                ->nullable()
                ->after('worker_tahap2_id')
                ->constrained('users')
                ->onDelete('set null');

            $table->index('worker_id');
        });

        // Backfill worker_id from worker_tahap1_id for all existing rows.
        // Only touches rows where worker_id is NULL (idempotent on re-run).
        DB::table('paket_retur')
            ->whereNull('worker_id')
            ->whereNotNull('worker_tahap1_id')
            ->update(['worker_id' => DB::raw('worker_tahap1_id')]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('paket_retur', function (Blueprint $table) {
            $table->dropForeign(['worker_id']);
            $table->dropIndex(['worker_id']);
            $table->dropColumn('worker_id');
        });
    }
};
