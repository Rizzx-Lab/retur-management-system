<?php

namespace Tests\Feature\Api;

use Tests\TestCase;
use App\Models\PaketRetur;
use App\Models\DataResi;
use App\Models\EnumJenisShipping;
use App\Models\EnumBrand;
use App\Models\EnumPlatform;
use App\Models\EnumEkspedisi;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

/**
 * WorkerRecentApiTest — Tests for worker Recent Data & Daily Stats endpoints.
 *
 * Endpoints tested:
 *   GET /api/resi/recent
 *   GET /api/resi/daily-stats?date=YYYY-MM-DD
 *   DELETE /api/resi/{paketId}
 *
 * Test cases (per prompt requirements):
 *   T1:  recent — only returns entries under 24h old
 *   T2:  recent — entry exactly at 24h boundary is excluded
 *   T3:  recent — entry older than 24h is excluded
 *   T4:  recent — empty list when no recent entries (not an error)
 *   T5:  recent — returns entries in newest-first order
 *   T6:  daily-stats — correct grouping per hour
 *   T7:  daily-stats — correct total count for the day
 *   T8:  daily-stats — invalid/malformed date handled gracefully (no crash)
 *   T9:  daily-stats — date with zero entries returns valid empty response
 *   T10: delete — existing ID returns { success: true }
 *   T11: delete — deleted entry no longer appears in recent
 *   T12: delete — non-existent ID returns { success: false, message }
 */
class WorkerRecentApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Authenticate as a worker so requests to /api/resi/* pass auth:sanctum
        $user = User::factory()->create([
            'role' => User::ROLE_WORKER_TAHAP1,
            'is_active' => true,
        ]);
        $this->actingAs($user, 'sanctum');
    }

    /** Build the expected empty-buckets array (matching controller's emptyHourlyBuckets). */
    private function emptyBuckets(): array
    {
        $buckets = [];
        for ($h = 0; $h <= 23; $h++) {
            $buckets[] = ['hour' => $h, 'count' => 0, 'entries' => []];
        }
        return $buckets;
    }

    /**
     * Helper: create a completed paket with DataResi.
     * Creates fresh enum records per call — safe with RefreshDatabase (fresh per test).
     */
    private function createPaket(array $tanggal): PaketRetur
    {
        $jenisShipping = EnumJenisShipping::factory()->create();
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();

        $paket = PaketRetur::create([
            'tanggal' => $tanggal['tanggal'],
            'status' => PaketRetur::STATUS_TAHAP1_COMPLETED,
        ]);

        DataResi::create([
            'paket_retur_id' => $paket->id,
            'jenis_shipping_id' => $jenisShipping->id,
            'kode_transit' => 'JT-TEST-001',
            'nomor_resi' => 'JT123456789',
            'nama_pelanggan' => 'Siti Nurhaliza',
            'alamat_kota' => 'Jakarta Selatan',
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'confidence_scores' => [
                'jenis_shipping' => 0.95,
                'kode_transit' => 0.88,
                'nomor_resi' => 0.99,
                'nama_pelanggan' => 0.90,
                'alamat_kota' => 0.85,
            ],
            'has_low_confidence' => false,
        ]);

        return $paket;
    }

    // =======================================================================
    // T1: recent — only returns entries under 24h old
    // =======================================================================
    public function test_recent_returns_entries_within_24h(): void
    {
        // Paket from 1 hour ago — should appear
        $recent = $this->createPaket(['tanggal' => now()->subHour()->toDateTimeString()]);

        $response = $this->getJson('/api/resi/recent');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total' => 1,
            ])
            ->assertJsonPath('entries.0.paket_retur_id', $recent->id)
            ->assertJsonPath('entries.0.nomor_resi', 'JT123456789');
    }

    // =======================================================================
    // T2: recent — entry exactly at or past the 24h boundary is excluded
    // =======================================================================
    public function test_recent_excludes_entries_at_or_past_24h_boundary(): void
    {
        // Paket created exactly 24h ago — boundary case (should be excluded)
        $this->createPaket(['tanggal' => now()->subHours(24)->toDateTimeString()]);

        // Paket from 25h ago — older than 24h (should be excluded)
        $this->createPaket(['tanggal' => now()->subHours(25)->toDateTimeString()]);

        $response = $this->getJson('/api/resi/recent');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total' => 0,
            ])
            ->assertJsonPath('entries', []);
    }

    // =======================================================================
    // T3: recent — entry older than 24h is excluded (newer entries still appear)
    // =======================================================================
    public function test_recent_excludes_older_than_24h(): void
    {
        // New: 1h ago → included
        $newPaket = $this->createPaket(['tanggal' => now()->subHour()->toDateTimeString()]);

        // Old: 3 days ago → excluded
        $this->createPaket(['tanggal' => now()->subDays(3)->toDateTimeString()]);

        $response = $this->getJson('/api/resi/recent');

        $response->assertStatus(200)
            ->assertJson(['success' => true, 'total' => 1])
            ->assertJsonPath('entries.0.paket_retur_id', $newPaket->id);
    }

    // =======================================================================
    // T4: recent — empty list when no recent entries (not an error)
    // =======================================================================
    public function test_recent_returns_empty_list_when_no_entries(): void
    {
        // Create nothing — database is empty

        $response = $this->getJson('/api/resi/recent');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total' => 0,
                'entries' => [],
            ]);
    }

    // =======================================================================
    // T5: recent — returns entries in newest-first order
    // =======================================================================
    public function test_recent_returns_newest_first(): void
    {
        $oldest = $this->createPaket(['tanggal' => now()->subHours(3)->toDateTimeString()]);
        $newest = $this->createPaket(['tanggal' => now()->subHour()->toDateTimeString()]);
        $middle = $this->createPaket(['tanggal' => now()->subHours(2)->toDateTimeString()]);

        $response = $this->getJson('/api/resi/recent');

        $response->assertStatus(200)
            ->assertJson(['success' => true, 'total' => 3])
            ->assertJsonPath('entries.0.paket_retur_id', $newest->id)
            ->assertJsonPath('entries.1.paket_retur_id', $middle->id)
            ->assertJsonPath('entries.2.paket_retur_id', $oldest->id);
    }

    // =======================================================================
    // T6: daily-stats — correct grouping per hour (in Asia/Jakarta / WIB timezone)
    // =======================================================================
    public function test_daily_stats_groups_by_hour(): void
    {
        $today = now()->format('Y-m-d');

        // Entries are stored as UTC in the database (app timezone is UTC).
        // To store a time that represents 9:15 WIB, we need to store 02:15 UTC (9:15 - 7).
        // Carbon interprets date strings as the app timezone (UTC), so we construct
        // the correct UTC time explicitly by subtracting 7 hours from the desired WIB time.
        $wibBase = now()->setTimezone('Asia/Jakarta');

        // Entry at 09:15 WIB → store as 02:15 UTC
        $this->createPaket([
            'tanggal' => $wibBase->copy()->setTime(9, 15)->setTimezone('UTC')->toDateTimeString(),
        ]);

        // Entry at 09:45 WIB → store as 02:45 UTC
        $this->createPaket([
            'tanggal' => $wibBase->copy()->setTime(9, 45)->setTimezone('UTC')->toDateTimeString(),
        ]);

        // Entry at 14:30 WIB → store as 07:30 UTC
        $this->createPaket([
            'tanggal' => $wibBase->copy()->setTime(14, 30)->setTimezone('UTC')->toDateTimeString(),
        ]);

        $response = $this->getJson("/api/resi/daily-stats?date={$today}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'date' => $today,
                'total' => 3,
            ]);

        // Find the hour-9 bucket
        $buckets = $response->json('buckets');
        $hour9 = collect($buckets)->firstWhere('hour', 9);
        $hour14 = collect($buckets)->firstWhere('hour', 14);

        $this->assertEquals(9, $hour9['hour']);
        $this->assertEquals(2, $hour9['count']);
        $this->assertCount(2, $hour9['entries']);

        $this->assertEquals(14, $hour14['hour']);
        $this->assertEquals(1, $hour14['count']);
        $this->assertCount(1, $hour14['entries']);
    }

    // =======================================================================
    // T7: daily-stats — correct total count for the day
    // =======================================================================
    public function test_daily_stats_correct_total_count(): void
    {
        $today = now()->format('Y-m-d');

        // Entries stored as UTC to represent the correct WIB times.
        // To store 8:00 WIB → store 1:00 UTC (8 - 7)
        // To store 10:00 WIB → store 3:00 UTC (10 - 7)
        // To store 15:00 WIB → store 8:00 UTC (15 - 7)
        $wibBase = now()->setTimezone('Asia/Jakarta');

        $this->createPaket(['tanggal' => $wibBase->copy()->setTime(8, 0)->setTimezone('UTC')->toDateTimeString()]);
        $this->createPaket(['tanggal' => $wibBase->copy()->setTime(10, 0)->setTimezone('UTC')->toDateTimeString()]);
        $this->createPaket(['tanggal' => $wibBase->copy()->setTime(15, 0)->setTimezone('UTC')->toDateTimeString()]);

        $response = $this->getJson("/api/resi/daily-stats?date={$today}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total' => 3,
            ]);
    }

    // =======================================================================
    // T8: daily-stats — invalid/malformed date handled gracefully (no crash)
    // =======================================================================
    public function test_daily_stats_handles_invalid_date(): void
    {
        // Completely malformed
        $response = $this->getJson('/api/resi/daily-stats?date=not-a-date');
        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'total' => 0,
                'buckets' => $this->emptyBuckets(),
            ]);

        // Missing
        $response2 = $this->getJson('/api/resi/daily-stats');
        $response2->assertStatus(200)
            ->assertJson(['success' => true]);

        // Wrong format (DD-MM-YYYY instead of YYYY-MM-DD)
        $response3 = $this->getJson('/api/resi/daily-stats?date=04-07-2026');
        $response3->assertStatus(200)
            ->assertJson(['success' => true, 'total' => 0]);
    }

    // =======================================================================
    // T9: daily-stats — date with zero entries returns valid empty response
    // =======================================================================
    public function test_daily_stats_empty_date_returns_valid_response(): void
    {
        // A date in the past with no entries
        $response = $this->getJson('/api/resi/daily-stats?date=2020-01-01');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'date' => '2020-01-01',
                'total' => 0,
            ]);

        $buckets = $response->json('buckets');
        $this->assertCount(24, $buckets); // All 24 hours present
        foreach ($buckets as $bucket) {
            $this->assertEquals(0, $bucket['count']);
            $this->assertEquals([], $bucket['entries']);
        }
    }

    // =======================================================================
    // T10: delete — existing ID returns { success: true }
    // =======================================================================
    public function test_delete_existing_paket_returns_success(): void
    {
        $paket = $this->createPaket(['tanggal' => now()->subHour()->toDateTimeString()]);

        $response = $this->deleteJson("/api/resi/{$paket->id}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Paket berhasil dihapus.',
            ]);
    }

    // =======================================================================
    // T11: delete — deleted entry no longer appears in recent
    // =======================================================================
    public function test_deleted_paket_not_in_recent(): void
    {
        $paket = $this->createPaket(['tanggal' => now()->subHour()->toDateTimeString()]);

        // Confirm it appears in recent
        $before = $this->getJson('/api/resi/recent');
        $before->assertJsonPath('total', 1);

        // Delete it
        $this->deleteJson("/api/resi/{$paket->id}")->assertStatus(200);

        // Confirm it no longer appears
        $after = $this->getJson('/api/resi/recent');
        $after->assertJson(['success' => true, 'total' => 0])
            ->assertJsonPath('entries', []);
    }

    // =======================================================================
    // T12: delete — non-existent ID returns { success: false, message }
    //         without a server error (not a raw 404)
    // =======================================================================
    public function test_delete_nonexistent_returns_graceful_failure(): void
    {
        $response = $this->deleteJson('/api/resi/nonexistent-uuid-12345');

        $response->assertStatus(200) // NOT 404 — graceful JSON response
            ->assertJson([
                'success' => false,
                'message' => 'Paket tidak ditemukan.',
            ]);
    }
}
