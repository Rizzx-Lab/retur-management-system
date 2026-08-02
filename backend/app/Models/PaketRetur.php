<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PaketRetur extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'paket_retur';

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'tanggal',
        'status',
        'worker_tahap1_id',
        'tahap1_completed_at',
        'worker_tahap2_id',
        'tahap2_completed_at',
        'worker_id',
        'tabel_kode_id',
        'total_kerugian',
        'total_kerugian_produk',
        'ongkir_kerugian',
        'ongkir_unresolved',
        'sheets_row_id',
        'synced_at',
    ];

    protected $casts = [
        'tanggal' => 'datetime',
        'tahap1_completed_at' => 'datetime',
        'tahap2_completed_at' => 'datetime',
        'total_kerugian' => 'decimal:2',
        'total_kerugian_produk' => 'decimal:2',
        'ongkir_kerugian' => 'decimal:2',
        'ongkir_unresolved' => 'boolean',
        'synced_at' => 'datetime',
    ];

    /**
     * Valid status values.
     */
    public const STATUS_DRAFT = 'draft';
    public const STATUS_TAHAP1_COMPLETED = 'tahap1_completed';
    public const STATUS_TAHAP2_COMPLETED = 'tahap2_completed';
    public const STATUS_SYNCED = 'synced';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_TAHAP1_COMPLETED,
        self::STATUS_TAHAP2_COMPLETED,
        self::STATUS_SYNCED,
    ];

    /**
     * Get the Tahap 1 worker.
     */
    public function workerTahap1(): BelongsTo
    {
        return $this->belongsTo(User::class, 'worker_tahap1_id');
    }

    /**
     * Get the Tahap 2 worker.
     */
    public function workerTahap2(): BelongsTo
    {
        return $this->belongsTo(User::class, 'worker_tahap2_id');
    }

    /**
     * Get the primary worker assigned to this package.
     *
     * Populated by the migration backfill: worker_id = worker_tahap1_id for
     * existing rows. For new packages, this will be set in STEP 2 (services
     * update) of the consolidation work. Coexists alongside worker_tahap1_id
     * and worker_tahap2_id for backward compatibility.
     */
    public function worker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'worker_id');
    }

    /**
     * Get the matched kode toko.
     */
    public function tabelKode(): BelongsTo
    {
        return $this->belongsTo(TabelKode::class, 'tabel_kode_id');
    }

    /**
     * Get the resi data (Tahap 1).
     */
    public function dataResi(): HasOne
    {
        return $this->hasOne(DataResi::class, 'paket_retur_id');
    }

    /**
     * Get the product data (Tahap 2).
     */
    public function dataProduk(): HasMany
    {
        return $this->hasMany(DataProduk::class, 'paket_retur_id');
    }

    /**
     * Recompute total_kerugian from ongkir only.
     *
     * total_kerugian = COALESCE(ongkir_kerugian, 0)
     *
     * Product losses (total_kerugian_produk) are tracked separately and are NOT
     * included in total_kerugian. See total_kerugian_produk for the product-only sum.
     *
     * ongkir_kerugian is set by ResiScanService::resolveOngkir() when
     * kota_pelanggan is resolved or changed, and stored independently for audit.
     *
     * NOTE: ongkir_unresolved is NOT recalculated here — it is set only at
     * persist/correct time and preserved as an audit trail. Once flagged,
     * the unresolved state is permanent unless manually cleared by an admin.
     */
    public function recomputeTotals(): void
    {
        $totalProduk = $this->dataProduk()->sum('kerugian_per_baris');
        $this->total_kerugian_produk = $totalProduk;
        $this->total_kerugian = $this->ongkir_kerugian ?? 0;
        $this->save();
    }

    /**
     * Scope: filter by status.
     */
    public function scopeStatus($query, string $status)
    {
        return $query->where('status', $status);
    }

    /**
     * Scope: packages awaiting Tahap 2.
     */
    public function scopeAwaitingTahap2($query)
    {
        return $query->where('status', self::STATUS_TAHAP1_COMPLETED);
    }

    /**
     * Scope: completed packages.
     */
    public function scopeCompleted($query)
    {
        return $query->where('status', self::STATUS_TAHAP2_COMPLETED);
    }

    /**
     * Scope: packages with unresolved ongkir (kota didn't match master table).
     */
    public function scopeWithUnresolvedOngkir($query)
    {
        return $query->where('ongkir_unresolved', true);
    }
}
