<?php
namespace Tests\Feature\Api;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\MasterProduk;
use App\Models\EnumBrand;

class DebugSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_check_seeded_data(): void
    {
        $brandCount = EnumBrand::count();
        $produkCount = MasterProduk::count();
        $b1 = MasterProduk::where('barcode', '8998123450001')->first();

        $this->assertGreaterThan(0, $brandCount, "No brands found");
        $this->assertGreaterThan(0, $produkCount, "No products found");
        $this->assertNotNull($b1, "Barcode 8998123450001 not found");
    }
}
