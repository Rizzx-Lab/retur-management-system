<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds `slug` column to `enum_ekspedisi` for URL-friendly identifiers.
     *
     * The `slug` column is used by:
     *   - DashboardAnalyticsService::getEkspedisiDetail() for display/linking
     *   - Frontend EkspedisiDetailView expects slug in API response
     *
     * Format: slugified version of nama (e.g., "J&T Express" -> "j-and-t-express")
     */
    public function up(): void
    {
        Schema::table('enum_ekspedisi', function (Blueprint $table) {
            $table->string('slug', 100)->nullable()->after('logo_url')->comment('URL-friendly identifier, slugified from nama');
        });

        // Backfill existing rows with slugified nama values
        DB::table('enum_ekspedisi')
            ->whereNull('slug')
            ->orWhere('slug', '')
            ->orderBy('id')
            ->eachById(function ($row) {
                DB::table('enum_ekspedisi')
                    ->where('id', $row->id)
                    ->update(['slug' => Str::slug($row->nama)]);
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('enum_ekspedisi', function (Blueprint $table) {
            $table->dropColumn('slug');
        });
    }
};
