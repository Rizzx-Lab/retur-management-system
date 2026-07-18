<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Migrate user role strings from worker_tahap1 / worker_tahap2 to 'worker'.
     *
     * This is a pure data migration — no schema changes.
     * The users.role column accepts any string ≤ 30 chars, so no ALTER needed.
     *
     * Run order: this migration should run AFTER any seeders that create
     * worker_tahap1/worker_tahap2 users so that fresh installs are clean.
     * For existing databases it will update stale role values.
     */
    public function up(): void
    {
        // Merge tahap1 and tahap2 into single 'worker' role
        DB::table('users')
            ->whereIn('role', ['worker_tahap1', 'worker_tahap2'])
            ->update(['role' => 'worker']);
    }

    /**
     * Rollback: restore old role strings.
     * Note: this is lossy — we cannot know which users were tahap1 vs tahap2.
     * We restore all workers to worker_tahap1 as the best-effort fallback.
     * Only use for development rollback; do not run in production.
     */
    public function down(): void
    {
        DB::table('users')
            ->where('role', 'worker')
            ->update(['role' => 'worker_tahap1']);
    }
};
