<?php

namespace App\Providers;

use App\Models\DataProduk;
use App\Models\DataResi;
use App\Models\EnumBrand;
use App\Models\EnumEkspedisi;
use App\Models\EnumJenisShipping;
use App\Models\EnumPlatform;
use App\Models\PaketRetur;
use App\Models\TabelKode;
use App\Models\User;
use App\Observers\DataProdukObserver;
use App\Observers\DataResiObserver;
use App\Observers\EnumBrandObserver;
use App\Observers\EnumEkspedisiObserver;
use App\Observers\EnumJenisShippingObserver;
use App\Observers\EnumPlatformObserver;
use App\Observers\PaketReturObserver;
use App\Observers\TabelKodeObserver;
use App\Observers\UserObserver;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // PaketRetur observer: dispatches Sheets sync jobs when PaketRetur is updated
        PaketRetur::observe(PaketReturObserver::class);

        // Lookup table observers: touch PaketRetur.updated_at when relevant fields change
        // This makes PaketRetur records eligible for resync via SheetsSyncOrchestrator
        DataProduk::observe(DataProdukObserver::class);
        DataResi::observe(DataResiObserver::class);
        EnumBrand::observe(EnumBrandObserver::class);
        EnumEkspedisi::observe(EnumEkspedisiObserver::class);
        EnumJenisShipping::observe(EnumJenisShippingObserver::class);
        EnumPlatform::observe(EnumPlatformObserver::class);
        TabelKode::observe(TabelKodeObserver::class);
        User::observe(UserObserver::class);
    }
}
