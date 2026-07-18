<?php

namespace Tests\Feature\Api;

use App\Models\DataProduk;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\MasterHargaOngkirKota;
use App\Models\MasterProduk;
use App\Models\PaketRetur;
use App\Models\TabelKode;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * DashboardApiTest - Comprehensive tests for all dashboard API endpoints.
 *
 * Covers:
 *   - Dashboard analytics (kerugian trend, platform distribution, top customers, summary)
 *   - Master data CRUD (brand, platform, ekspedisi, jenis_shipping, master_produk, tabel_kode, harga_ongkir)
 *   - User management CRUD
 *   - Deletion safety (block when referenced)
 */
class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    // =====================================================================
    // Dashboard Analytics Tests
    // =====================================================================

    public function test_kerugian_trend_returns_correct_structure(): void
    {
        $paket = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::now('Asia/Jakarta'),
            'total_kerugian' => 150000,
        ]);

        $response = $this->getJson('/api/dashboard/kerugian-trend');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'period',
                'from',
                'to',
                'data',
            ]);
    }

    public function test_kerugian_trend_monthly_aggregates_correctly(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-06-15', 'Asia/Jakarta'));

        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-06-05'),
            'total_kerugian' => 100000,
        ]);
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-06-12'),
            'total_kerugian' => 200000,
        ]);
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_DRAFT,
            'tanggal' => Carbon::parse('2026-06-08'),
            'total_kerugian' => 50000,
        ]);

        $response = $this->getJson('/api/dashboard/kerugian-trend?period=monthly');

        $response->assertStatus(200);
        $data = $response->json('data');

        $juneEntry = collect($data)->firstWhere('period_label', 'Jun 2026');
        $this->assertNotNull($juneEntry, 'June 2026 entry should exist');
        $this->assertEquals(2, $juneEntry['paket_count']);
        $this->assertEquals(300000, $juneEntry['total_kerugian']);

        Carbon::setTestNow();
    }

    public function test_kerugian_trend_respects_date_range(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-06-15', 'Asia/Jakarta'));

        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-06-05'),
            'total_kerugian' => 100000,
        ]);
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'tanggal' => Carbon::parse('2026-04-01'),
            'total_kerugian' => 500000,
        ]);

        $response = $this->getJson('/api/dashboard/kerugian-trend?from=2026-06-01&to=2026-06-30&period=daily');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);

        Carbon::setTestNow();
    }

    public function test_platform_distribution_returns_correct_data(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform1 = EnumPlatform::factory()->create();
        $platform2 = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        $p1 = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_TAHAP2_COMPLETED, 'total_kerugian' => 100000]);
        $p2 = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_TAHAP2_COMPLETED, 'total_kerugian' => 200000]);

        DataResi::factory()->create([
            'paket_retur_id' => $p1->id,
            'platform_id' => $platform1->id,
            'brand_id' => $brand->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $p2->id,
            'platform_id' => $platform2->id,
            'brand_id' => $brand->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/platform-distribution');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [['platform_id', 'platform_nama', 'paket_count', 'total_kerugian']],
                'total_paket',
                'total_kerugian',
            ]);

        $this->assertEquals(2, $response->json('total_paket'));
        $this->assertEquals(300000, $response->json('total_kerugian'));
    }

    public function test_top_customers_returns_correct_ranking(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        for ($i = 0; $i < 3; $i++) {
            $p = PaketRetur::factory()->create([
                'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
                'total_kerugian' => 50000,
            ]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'nama_pelanggan' => 'Siti',
                'platform_id' => $platform->id,
                'brand_id' => $brand->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        $p = PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'total_kerugian' => 80000,
        ]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'nama_pelanggan' => 'Budi',
            'platform_id' => $platform->id,
            'brand_id' => $brand->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->getJson('/api/dashboard/top-customers?limit=5');

        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertEquals('SITI', $data[0]['customer_name']);
        $this->assertEquals(3, $data[0]['return_count']);
        $this->assertEquals('BUDI', $data[1]['customer_name']);
        $this->assertEquals(1, $data[1]['return_count']);
        $this->assertEquals(2, $response->json('total_distinct_customers'));
    }

    public function test_top_customers_trims_and_case_normalizes(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();

        foreach (['Siti ', 'siti', '  Siti'] as $name) {
            $p = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_TAHAP2_COMPLETED]);
            DataResi::factory()->create([
                'paket_retur_id' => $p->id,
                'nama_pelanggan' => $name,
                'platform_id' => $platform->id,
                'brand_id' => $brand->id,
                'ekspedisi_id' => $ekspedisi->id,
                'jenis_shipping_id' => $jenisShipping->id,
            ]);
        }

        $response = $this->getJson('/api/dashboard/top-customers');

        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertEquals('SITI', $data[0]['customer_name']);
        $this->assertEquals(3, $data[0]['return_count']);
    }

    public function test_summary_returns_correct_totals(): void
    {
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'total_kerugian' => 100000,
        ]);
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_TAHAP2_COMPLETED,
            'total_kerugian' => 200000,
        ]);
        PaketRetur::factory()->create([
            'status' => PaketRetur::STATUS_DRAFT,
            'total_kerugian' => 50000,
        ]);

        $response = $this->getJson('/api/dashboard/summary');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'total_paket',
                'total_kerugian',
                'avg_kerugian_per_paket',
                'bulan_ini_paket',
                'bulan_ini_kerugian',
            ]);

        $this->assertEquals(2, $response->json('total_paket'));
        $this->assertEquals(300000, $response->json('total_kerugian'));
        $this->assertEquals(150000, $response->json('avg_kerugian_per_paket'));
    }

    // =====================================================================
    // User Management Tests
    // =====================================================================

    public function test_user_list_returns_paginated_users(): void
    {
        User::factory()->count(5)->create();

        $response = $this->getJson('/api/users');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [['id', 'name', 'email', 'role', 'is_active']],
                'current_page',
                'per_page',
                'total',
            ]);

        $this->assertEquals(5, $response->json('total'));
    }

    public function test_user_list_does_not_return_password(): void
    {
        User::factory()->create(['password' => bcrypt('secret123')]);

        $response = $this->getJson('/api/users');

        $response->assertStatus(200);
        $this->assertArrayNotHasKey('password', $response->json('data.0'));
    }

    public function test_user_create_with_valid_data(): void
    {
        $response = $this->postJson('/api/users', [
            'name' => 'Test Worker',
            'email' => 'test@example.com',
            'password' => 'password123',
            'role' => User::ROLE_WORKER,
            'phone' => '081234567890',
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'message' => 'User berhasil dibuat.',
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'test@example.com',
            'role' => User::ROLE_WORKER,
        ]);
    }

    public function test_user_create_validates_role(): void
    {
        $response = $this->postJson('/api/users', [
            'name' => 'Test',
            'email' => 'test@example.com',
            'password' => 'password123',
            'role' => 'invalid_role',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['role']);
    }

    public function test_user_create_validates_email_unique(): void
    {
        User::factory()->create(['email' => 'existing@example.com']);

        $response = $this->postJson('/api/users', [
            'name' => 'Test',
            'email' => 'existing@example.com',
            'password' => 'password123',
            'role' => User::ROLE_WORKER,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_user_update_works(): void
    {
        $user = User::factory()->create(['name' => 'Old Name', 'role' => User::ROLE_WORKER]);

        $response = $this->patchJson("/api/users/{$user->id}", [
            'name' => 'New Name',
            'role' => User::ROLE_WORKER,
        ]);

        $response->assertStatus(200)
            ->assertJson(['success' => true, 'message' => 'User berhasil diperbarui.']);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'New Name',
            'role' => User::ROLE_WORKER,
        ]);
    }

    public function test_user_update_not_found(): void
    {
        $response = $this->patchJson('/api/users/99999', ['name' => 'Test']);

        $response->assertStatus(404)
            ->assertJson(['success' => false, 'message' => 'User tidak ditemukan.']);
    }

    public function test_user_deactivate_works(): void
    {
        $user = User::factory()->create(['is_active' => true]);

        $response = $this->deleteJson("/api/users/{$user->id}");

        $response->assertStatus(200)
            ->assertJson(['success' => true, 'message' => 'User berhasil dinonaktifkan.']);

        $this->assertDatabaseHas('users', ['id' => $user->id, 'is_active' => false]);
    }

    // =====================================================================
    // Enum CRUD Tests
    // =====================================================================

    public function test_brand_list_excludes_inactive_by_default(): void
    {
        EnumBrand::factory()->create(['nama' => 'Active Brand', 'is_active' => true]);
        EnumBrand::factory()->create(['nama' => 'Inactive Brand', 'is_active' => false]);

        $response = $this->getJson('/api/enums/brand/list');

        $response->assertStatus(200);
        $names = collect($response->json('data'))->pluck('nama')->toArray();
        $this->assertContains('Active Brand', $names);
        $this->assertNotContains('Inactive Brand', $names);
    }

    public function test_brand_list_includes_inactive_when_requested(): void
    {
        EnumBrand::factory()->inactive()->create();

        $response = $this->getJson('/api/enums/brand/list?include_inactive=true');

        $response->assertStatus(200);
        $brands = $response->json('data');
        $inactiveBrand = collect($brands)->firstWhere('is_active', false);
        $this->assertNotNull($inactiveBrand, 'Should have at least one inactive brand');
    }

    public function test_brand_create_works(): void
    {
        $response = $this->postJson('/api/enums/brand', [
            'nama' => 'New Brand',
            'kategori' => 'skincare',
        ]);

        $response->assertStatus(201)
            ->assertJson(['success' => true]);

        $this->assertDatabaseHas('enum_brand', ['nama' => 'New Brand']);
    }

    public function test_brand_create_validates_nama_unique(): void
    {
        EnumBrand::factory()->create(['nama' => 'Existing Brand']);

        $response = $this->postJson('/api/enums/brand', ['nama' => 'Existing Brand']);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['nama']);
    }

    public function test_brand_update_works(): void
    {
        $brand = EnumBrand::factory()->create(['nama' => 'Old Name', 'kategori' => 'mom']);

        $response = $this->patchJson("/api/enums/brand/{$brand->id}", [
            'nama' => 'Updated Name',
            'kategori' => 'skincare',
        ]);

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        $this->assertDatabaseHas('enum_brand', ['id' => $brand->id, 'nama' => 'Updated Name', 'kategori' => 'skincare']);
    }

    public function test_brand_delete_blocked_when_referenced_by_master_produk(): void
    {
        $brand = EnumBrand::factory()->create();
        MasterProduk::factory()->create(['brand_id' => $brand->id]);

        $response = $this->deleteJson("/api/enums/brand/{$brand->id}");

        $response->assertStatus(422)
            ->assertJson(['success' => false]);

        $this->assertStringContainsString('master_produk', $response->json('message'));
    }

    public function test_brand_delete_blocked_when_referenced_by_tabel_kode(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        TabelKode::factory()->create([
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
        ]);

        $response = $this->deleteJson("/api/enums/brand/{$brand->id}");

        $response->assertStatus(422)
            ->assertJson(['success' => false]);

        $this->assertStringContainsString('tabel_kode', $response->json('message'));
    }

    public function test_brand_delete_succeeds_when_not_referenced(): void
    {
        $brand = EnumBrand::factory()->create();

        $response = $this->deleteJson("/api/enums/brand/{$brand->id}");

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        $this->assertDatabaseMissing('enum_brand', ['id' => $brand->id]);
    }

    public function test_platform_create_and_delete(): void
    {
        $response = $this->postJson('/api/enums/platform', [
            'nama' => 'TestPlatformManual',
            'slug' => 'test-platform-manual',
        ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('enum_platform', ['nama' => 'TestPlatformManual']);

        $id = $response->json('data.id');
        $response2 = $this->deleteJson("/api/enums/platform/{$id}");
        $response2->assertStatus(200);
        $this->assertDatabaseMissing('enum_platform', ['id' => $id]);
    }

    public function test_platform_delete_blocked_when_referenced(): void
    {
        $platform = EnumPlatform::factory()->create();
        $brand = EnumBrand::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();
        $p = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'platform_id' => $platform->id,
            'brand_id' => $brand->id,
            'ekspedisi_id' => $ekspedisi->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->deleteJson("/api/enums/platform/{$platform->id}");

        $response->assertStatus(422);
        $this->assertStringContainsString('data_resi', $response->json('message'));
    }

    public function test_ekspedisi_create_and_delete(): void
    {
        $response = $this->postJson('/api/enums/ekspedisi', [
            'nama' => 'TestCourierManual',
            'tipe_format' => 'structured',
        ]);

        $response->assertStatus(201);
        $id = $response->json('data.id');

        $delete = $this->deleteJson("/api/enums/ekspedisi/{$id}");
        $delete->assertStatus(200);
    }

    public function test_ekspedisi_delete_blocked_when_referenced(): void
    {
        $ekspedisi = EnumEkspedisi::factory()->create();
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $jenisShipping = EnumJenisShipping::factory()->create();
        $p = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'ekspedisi_id' => $ekspedisi->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'jenis_shipping_id' => $jenisShipping->id,
        ]);

        $response = $this->deleteJson("/api/enums/ekspedisi/{$ekspedisi->id}");

        $response->assertStatus(422);
    }

    public function test_jenis_shipping_create_and_delete(): void
    {
        $response = $this->postJson('/api/enums/jenis-shipping', [
            'nama' => 'Super Fast',
            'deskripsi' => 'Super fast delivery',
        ]);

        $response->assertStatus(201);
        $id = $response->json('data.id');

        $delete = $this->deleteJson("/api/enums/jenis-shipping/{$id}");
        $delete->assertStatus(200);
    }

    public function test_jenis_shipping_delete_blocked_when_referenced(): void
    {
        $jenisShipping = EnumJenisShipping::factory()->create();
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $p = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        DataResi::factory()->create([
            'paket_retur_id' => $p->id,
            'jenis_shipping_id' => $jenisShipping->id,
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
        ]);

        $response = $this->deleteJson("/api/enums/jenis-shipping/{$jenisShipping->id}");

        $response->assertStatus(422);
    }

    // =====================================================================
    // Master Produk CRUD Tests
    // =====================================================================

    public function test_master_produk_list_paginates(): void
    {
        MasterProduk::factory()->count(5)->create();

        $response = $this->getJson('/api/master/produk');

        $response->assertStatus(200)
            ->assertJsonStructure(['data', 'current_page', 'per_page', 'total']);

        $this->assertEquals(5, $response->json('total'));
    }

    public function test_master_produk_create_works(): void
    {
        $brand = EnumBrand::factory()->create();

        $response = $this->postJson('/api/master/produk', [
            'barcode' => '1234567890123',
            'nama_produk' => 'Test Product',
            'brand_id' => $brand->id,
            'harga_satuan' => 50000,
            'satuan' => 'pcs',
        ]);

        $response->assertStatus(201)
            ->assertJson(['success' => true]);

        $this->assertDatabaseHas('master_produk', ['nama_produk' => 'Test Product']);
    }

    public function test_master_produk_create_validates_brand_exists(): void
    {
        $response = $this->postJson('/api/master/produk', [
            'nama_produk' => 'Test',
            'brand_id' => 9999,
            'harga_satuan' => 50000,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['brand_id']);
    }

    public function test_master_produk_delete_blocked_when_referenced(): void
    {
        $brand = EnumBrand::factory()->create();
        $produk = MasterProduk::factory()->create(['brand_id' => $brand->id]);
        $p = PaketRetur::factory()->create(['status' => PaketRetur::STATUS_DRAFT]);
        DataProduk::factory()->create([
            'paket_retur_id' => $p->id,
            'master_produk_id' => $produk->id,
        ]);

        $response = $this->deleteJson("/api/master/produk/{$produk->id}");

        $response->assertStatus(422);
        $this->assertStringContainsString('tidak dapat dihapus', $response->json('message'));
    }

    public function test_master_produk_delete_succeeds_when_not_referenced(): void
    {
        $brand = EnumBrand::factory()->create();
        $produk = MasterProduk::factory()->create(['brand_id' => $brand->id]);

        $response = $this->deleteJson("/api/master/produk/{$produk->id}");

        $response->assertStatus(200);
        $this->assertDatabaseMissing('master_produk', ['id' => $produk->id]);
    }

    // =====================================================================
    // Master Harga Ongkir CRUD Tests
    // =====================================================================

    public function test_harga_ongkir_crud_works(): void
    {
        $response = $this->postJson('/api/master/harga-ongkir', [
            'kota' => 'Jakarta',
            'harga_ongkir' => 15000,
            'zona' => 'Jabodetabek',
        ]);

        $response->assertStatus(201);
        $id = $response->json('data.id');

        $update = $this->patchJson("/api/master/harga-ongkir/{$id}", [
            'harga_ongkir' => 20000,
        ]);

        $update->assertStatus(200);
        $this->assertDatabaseHas('master_harga_ongkir_kota', ['id' => $id, 'harga_ongkir' => 20000]);

        $delete = $this->deleteJson("/api/master/harga-ongkir/{$id}");
        $delete->assertStatus(200);
        $this->assertDatabaseMissing('master_harga_ongkir_kota', ['id' => $id]);
    }

    // =====================================================================
    // Tabel Kode CRUD Tests
    // =====================================================================

    public function test_tabel_kode_crud_works(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();

        $response = $this->postJson('/api/master/tabel-kode', [
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'kode_toko' => 'M99',
            'keterangan' => 'Kode baru',
        ]);

        $response->assertStatus(201);
        $id = $response->json('data.id');

        $update = $this->patchJson("/api/master/tabel-kode/{$id}", [
            'keterangan' => 'Updated',
        ]);
        $update->assertStatus(200);

        $delete = $this->deleteJson("/api/master/tabel-kode/{$id}");
        $delete->assertStatus(200);
    }

    public function test_tabel_kode_delete_blocked_when_referenced(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        $kode = TabelKode::factory()->create([
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
        ]);

        PaketRetur::factory()->create([
            'tabel_kode_id' => $kode->id,
            'status' => PaketRetur::STATUS_DRAFT,
        ]);

        $response = $this->deleteJson("/api/master/tabel-kode/{$kode->id}");

        $response->assertStatus(422);
        $this->assertStringContainsString('tidak dapat dihapus', $response->json('message'));
    }

    public function test_tabel_kode_validates_kode_toko_unique(): void
    {
        $brand = EnumBrand::factory()->create();
        $platform = EnumPlatform::factory()->create();
        $ekspedisi = EnumEkspedisi::factory()->create();
        TabelKode::factory()->create([
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'kode_toko' => 'M1',
        ]);

        $response = $this->postJson('/api/master/tabel-kode', [
            'brand_id' => $brand->id,
            'platform_id' => $platform->id,
            'ekspedisi_id' => $ekspedisi->id,
            'kode_toko' => 'M1',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['kode_toko']);
    }
}