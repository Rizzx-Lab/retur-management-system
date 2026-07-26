<?php

namespace App\Providers;

use App\Models\PaketRetur;
use App\Observers\PaketReturObserver;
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
        // Register PaketRetur observer for event-driven Sheets sync
        PaketRetur::observe(PaketReturObserver::class);
    }
}
