<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds role column to the existing users table.
     * Per context.md Section 4: three roles - Worker Tahap 1, Worker Tahap 2, Atasan.
     * The existing Laravel Breeze/Sanctum setup will be used for auth.
     *
     * @see context.md Section 4 - Peran Pengguna
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 30)->default('worker_tahap1')->after('password')->comment('worker_tahap1 | worker_tahap2 | atasan');
            $table->boolean('is_active')->default(true)->after('role');
            $table->string('phone', 20)->nullable()->after('email');
        });

        // Update existing admin user if any
        DB::table('users')->where('email', 'like', '%admin%')->update([
            'role' => 'atasan',
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'is_active', 'phone']);
        });
    }
};
