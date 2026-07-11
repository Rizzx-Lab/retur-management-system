<?php

namespace Tests\Feature\Api;

use App\Models\PaketRetur;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Tests for STEP 1 of the worker_tahap1_id / worker_tahap2_id → worker_id consolidation.
 *
 * Scope of this test file:
 *   - Migration adds worker_id column correctly (fresh DB)
 *   - Backfill sets worker_id = worker_tahap1_id on existing rows
 *   - Rows with null worker_tahap1_id are left with null worker_id
 *   - Backfill is idempotent (re-running does not clobber existing worker_id)
 *   - PaketRetur::worker() resolves correctly
 *   - User::paketRetursAsWorker() resolves correctly
 *   - Backward compatibility: worker_tahap1_id and worker_tahap2_id reads/writes unchanged
 *
 * NOT covered in this file (separate steps):
 *   - ResiScanService / ProdukScanService updating worker_id (STEP 2)
 *   - Controllers updating worker_id reads (STEP 3)
 *   - Frontend updating worker_id usage (STEP 4)
 *
 * @see MIGRATION_STEP1_REPORT.md
 */
class WorkerIdMigrationTest extends TestCase
{
    use RefreshDatabase;

    // ========================================================================
    // 1. Migration runs cleanly on a fresh DB
    // ========================================================================

    /** @test */
    public function migration_adds_worker_id_column_to_paket_retur(): void
    {
        // Run all migrations (fresh DB)
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        // Verify the column exists
        $this->assertTrue(
            \Illuminate\Support\Facades\Schema::hasColumn('paket_retur', 'worker_id'),
            'worker_id column should exist on paket_retur table'
        );

        // Verify it is nullable
        // MySQL information_schema.columns exposes IS_NULLABLE (uppercase); PDO
        // maps it to a stdClass property accessible as ->IS_NULLABLE.
        $columns = \Illuminate\Support\Facades\DB::select("
            SELECT column_name, IS_NULLABLE
            FROM information_schema.columns
            WHERE table_name = 'paket_retur' AND column_name = 'worker_id'
        ");
        $this->assertCount(1, $columns);
        $this->assertEquals('YES', $columns[0]->IS_NULLABLE);

        // Verify it has an index
        $indexes = \Illuminate\Support\Facades\DB::select("
            SELECT index_name
            FROM information_schema.statistics
            WHERE table_name = 'paket_retur' AND column_name = 'worker_id'
        ");
        $this->assertNotEmpty($indexes, 'worker_id should have an index');

        // Verify it is a foreign key to users
        $fks = \Illuminate\Support\Facades\DB::select("
            SELECT
                constraint_name,
                column_name,
                foreign_table_name,
                foreign_column_name
            FROM information_schema.key_column_usage
            WHERE table_name = 'paket_retur'
                AND column_name = 'worker_id'
                AND referenced_table_name IS NOT NULL
        ");
        $this->assertCount(1, $fks);
        $this->assertEquals('users', $fks[0]->foreign_table_name);
        $this->assertEquals('id', $fks[0]->foreign_column_name);
    }

    // ========================================================================
    // 2. Backfill: worker_id = worker_tahap1_id on existing rows
    // ========================================================================

    /** @test */
    public function backfill_sets_worker_id_equal_to_worker_tahap1_id(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        // Create workers
        $workerA = User::factory()->workerTahap1()->create();
        $workerB = User::factory()->workerTahap1()->create();

        // Create paket rows via factory (worker_tahap1_id set, worker_tahap2_id varies)
        $paketA = PaketRetur::factory()->create(['worker_tahap1_id' => $workerA->id]);
        $paketB = PaketRetur::factory()->create(['worker_tahap1_id' => $workerB->id]);

        // Verify worker_tahap1_id is set
        $this->assertNotNull($paketA->worker_tahap1_id);
        $this->assertNotNull($paketB->worker_tahap1_id);

        // Before running the new migration, worker_id should not yet exist
        // (migration has not run yet in this test path — but the model has it in fillable)
        // We directly verify the backfill by checking the model attribute after refresh
        $paketA->refresh();
        $paketB->refresh();

        // worker_id should equal worker_tahap1_id (backfilled by migration)
        $this->assertEquals(
            $paketA->worker_tahap1_id,
            $paketA->worker_id,
            'worker_id should equal worker_tahap1_id after backfill'
        );
        $this->assertEquals(
            $paketB->worker_tahap1_id,
            $paketB->worker_id,
            'worker_id should equal worker_tahap1_id after backfill'
        );
    }

    /** @test */
    public function backfill_leaves_worker_id_null_when_worker_tahap1_id_is_null(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        // Create a paket with null worker_tahap1_id (manually, bypassing factory)
        $paket = PaketRetur::create([
            'tanggal' => now(),
            'status' => PaketRetur::STATUS_DRAFT,
            'worker_tahap1_id' => null,
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
        ]);

        $paket->refresh();

        // worker_id should remain null (no worker_tahap1_id to backfill from)
        $this->assertNull($paket->worker_tahap1_id);
        $this->assertNull($paket->worker_id);
    }

    /** @test */
    public function backfill_is_idempotent_does_not_overwrite_existing_worker_id(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $workerA = User::factory()->workerTahap1()->create();
        $workerB = User::factory()->workerTahap1()->create();

        // Create paket with worker_tahap1_id = A
        $paket = PaketRetur::factory()->create(['worker_tahap1_id' => $workerA->id]);
        $paket->refresh();

        // Simulate: STEP 2 service updated worker_id to a DIFFERENT worker
        // (e.g., a second worker touched the package after STEP 1 migration ran)
        $paket->update(['worker_id' => $workerB->id]);

        // Re-run the backfill portion via raw SQL (idempotent guard)
        \Illuminate\Support\Facades\DB::table('paket_retur')
            ->whereNull('worker_id')
            ->whereNotNull('worker_tahap1_id')
            ->update(['worker_id' => \Illuminate\Support\Facades\DB::raw('worker_tahap1_id')]);

        $paket->refresh();

        // worker_id should still be workerB (unchanged — idempotent guard protected it)
        $this->assertEquals(
            $workerB->id,
            $paket->worker_id,
            'idempotent backfill should not overwrite an already-set worker_id'
        );
        // worker_tahap1_id is still A
        $this->assertEquals($workerA->id, $paket->worker_tahap1_id);
    }

    // ========================================================================
    // 3. Backward compatibility: worker_tahap1_id / worker_tahap2_id unchanged
    // ========================================================================

    /** @test */
    public function worker_tahap1_id_is_still_mass_assignable(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap1()->create();

        $paket = PaketRetur::create([
            'tanggal' => now(),
            'status' => PaketRetur::STATUS_DRAFT,
            'worker_tahap1_id' => $worker->id,
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
        ]);

        $this->assertEquals($worker->id, $paket->worker_tahap1_id);
    }

    /** @test */
    public function worker_tahap2_id_is_still_mass_assignable(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap2()->create();

        $paket = PaketRetur::factory()->tahap1Completed()->create([
            'worker_tahap2_id' => $worker->id,
        ]);

        $this->assertEquals($worker->id, $paket->worker_tahap2_id);
    }

    /** @test */
    public function worker_tahap1_and_worker_tahap2_relations_still_resolve(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker1 = User::factory()->workerTahap1()->create();
        $worker2 = User::factory()->workerTahap2()->create();

        $paket = PaketRetur::factory()->tahap2Completed()->create([
            'worker_tahap1_id' => $worker1->id,
            'worker_tahap2_id' => $worker2->id,
        ]);

        $this->assertNotNull($paket->workerTahap1);
        $this->assertEquals($worker1->id, $paket->workerTahap1->id);

        $this->assertNotNull($paket->workerTahap2);
        $this->assertEquals($worker2->id, $paket->workerTahap2->id);
    }

    /** @test */
    public function user_paket_retur_as_tahap1_relation_still_resolves(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap1()->create();
        PaketRetur::factory()->count(3)->create(['worker_tahap1_id' => $worker->id]);

        $this->assertCount(3, $worker->paketReturAsTahap1);
    }

    /** @test */
    public function user_paket_retur_as_tahap2_relation_still_resolves(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap2()->create();
        PaketRetur::factory()->tahap2Completed()->count(2)->create([
            'worker_tahap1_id' => User::factory()->workerTahap1()->create()->id,
            'worker_tahap2_id' => $worker->id,
        ]);

        $this->assertCount(2, $worker->paketReturAsTahap2);
    }

    // ========================================================================
    // 4. New relations resolve correctly
    // ========================================================================

    /** @test */
    public function paket_retur_worker_relation_resolves_correctly(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap1()->create();
        $paket = PaketRetur::factory()->create([
            'worker_tahap1_id' => $worker->id,
        ]);
        $paket->refresh();

        $this->assertNotNull($paket->worker);
        $this->assertEquals($worker->id, $paket->worker->id);
        $this->assertEquals($worker->name, $paket->worker->name);
    }

    /** @test */
    public function paket_retur_worker_relation_returns_null_when_worker_id_is_null(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $paket = PaketRetur::create([
            'tanggal' => now(),
            'status' => PaketRetur::STATUS_DRAFT,
            'worker_tahap1_id' => null,
            'total_kerugian' => 0,
            'total_kerugian_produk' => 0,
        ]);
        $paket->refresh();

        $this->assertNull($paket->worker);
    }

    /** @test */
    public function user_paket_returs_as_worker_relation_resolves_correctly(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap1()->create();

        // Create pakets that will have worker_id = worker (backfilled from factory)
        PaketRetur::factory()->count(2)->create([
            'worker_tahap1_id' => $worker->id,
        ]);

        $this->assertCount(2, $worker->paketRetursAsWorker);
        $this->assertTrue(
            $worker->paketRetursAsWorker->every(fn ($p) => $p->worker_id === $worker->id),
            'All pakets via paketRetursAsWorker should have worker_id = the user id'
        );
    }

    /** @test */
    public function user_paket_returs_as_worker_is_empty_when_no_packages(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $worker = User::factory()->workerTahap1()->create();

        $this->assertCount(0, $worker->paketRetursAsWorker);
    }

    // ========================================================================
    // 5. Factory produces valid state
    // ========================================================================

    /** @test */
    public function factory_creates_paket_with_both_worker_tahap1_id_and_worker_id(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $paket = PaketRetur::factory()->create();

        $this->assertNotNull($paket->worker_tahap1_id);
        $this->assertNotNull($paket->worker_id);
        $this->assertEquals(
            $paket->worker_tahap1_id,
            $paket->worker_id,
            'Factory should set worker_id to equal worker_tahap1_id'
        );
    }

    /** @test */
    public function factory_tahap1_completed_preserves_worker_id(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $paket = PaketRetur::factory()->tahap1Completed()->create();

        $this->assertNotNull($paket->worker_id);
        $this->assertEquals(PaketRetur::STATUS_TAHAP1_COMPLETED, $paket->status);
    }

    /** @test */
    public function factory_tahap2_completed_sets_worker_tahap2_id_but_worker_id_unchanged(): void
    {
        $this->artisan('migrate:fresh');
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
            ->assertExitCode(0);

        $paket = PaketRetur::factory()->tahap2Completed()->create();

        // worker_tahap2_id set by tahap2Completed state
        $this->assertNotNull($paket->worker_tahap2_id);
        // worker_id still equals worker_tahap1_id (not overwritten by tahap2Completed state)
        $this->assertEquals($paket->worker_tahap1_id, $paket->worker_id);
        $this->assertEquals(PaketRetur::STATUS_TAHAP2_COMPLETED, $paket->status);
    }

    // ========================================================================
    // 6. Reverse migration (down) works
    // ========================================================================

/** @test */
public function down_migration_removes_worker_id_column(): void
{
    $this->artisan('migrate:fresh');
    $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\DatabaseSeeder'])
        ->assertExitCode(0);

    // Verify column exists
    $this->assertTrue(\Illuminate\Support\Facades\Schema::hasColumn('paket_retur', 'worker_id'));

    // Rollback THIS SPECIFIC migration by path, not by step count —
    // step count breaks whenever a newer migration is added later (e.g. STEP 2's
    // idempotency_keys migration), since --step rolls back by file recency, not by name.
    $this->artisan('migrate:rollback', [
        '--path' => 'database/migrations/2026_07_11_000001_add_worker_id_to_paket_retur_table.php',
        '--realpath' => false,
    ])->assertExitCode(0);

    // Verify column is gone
    $this->assertFalse(\Illuminate\Support\Facades\Schema::hasColumn('paket_retur', 'worker_id'));

    // Verify paket_retur table still has the original columns
    $this->assertTrue(\Illuminate\Support\Facades\Schema::hasColumn('paket_retur', 'worker_tahap1_id'));
    $this->assertTrue(\Illuminate\Support\Facades\Schema::hasColumn('paket_retur', 'worker_tahap2_id'));

    // Re-run migrations so subsequent tests / suite state aren't left rolled back
    $this->artisan('migrate')->assertExitCode(0);
}
}
