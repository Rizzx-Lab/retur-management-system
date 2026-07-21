<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * Change logo_url column from varchar(255) to varchar(2000) to support
     * longer URLs like Google UserContent URLs.
     */
    public function up(): void
    {
        Schema::table('enum_ekspedisi', function (Blueprint $table) {
            $table->string('logo_url', 2000)->nullable()->change();
        });

        // Also update enum_platform if it has the same issue
        Schema::table('enum_platform', function (Blueprint $table) {
            if (Schema::hasColumn('enum_platform', 'logo_url')) {
                $table->string('logo_url', 2000)->nullable()->change();
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('enum_ekspedisi', function (Blueprint $table) {
            $table->string('logo_url', 255)->nullable()->change();
        });

        Schema::table('enum_platform', function (Blueprint $table) {
            if (Schema::hasColumn('enum_platform', 'logo_url')) {
                $table->string('logo_url', 255)->nullable()->change();
            }
        });
    }
};
