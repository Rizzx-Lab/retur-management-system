<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DataResi extends Model
{
    use HasFactory;

    protected $table = 'data_resi';

    protected $fillable = [
        'paket_retur_id',
        'jenis_shipping_id',
        'kode_transit',
        'nomor_resi',
        // DEPRECATED legacy fields — kept for backward compat
        'nama_pelanggan',
        'alamat_kota',
        // New split sender/recipient fields (raw OCR, for audit)
        'nama_pengirim',
        'kota_pengirim',
        'nama_penerima',
        'kota_penerima',
        // Resolved customer city (downstream read target)
        'kota_pelanggan',
        // Resolved customer name (the non-store side of the label)
        'nama_pelanggan_resolved',
        // Other fields
        'ocr_text_raw',
        'foto_isi_paket_path',
        'confidence_scores',
        'brand_id',
        'platform_id',
        'ekspedisi_id',
        'has_low_confidence',
    ];

    protected $casts = [
        'confidence_scores' => 'array',
        'has_low_confidence' => 'boolean',
    ];

    /**
     * Low confidence threshold for UI highlighting.
     * Fields below this value should be flagged for worker review.
     */
    public const CONFIDENCE_THRESHOLD = 0.7;

    /**
     * Get the parent paket_retur.
     */
    public function paketRetur(): BelongsTo
    {
        return $this->belongsTo(PaketRetur::class, 'paket_retur_id');
    }

    /**
     * Get the shipping type.
     */
    public function jenisShipping(): BelongsTo
    {
        return $this->belongsTo(EnumJenisShipping::class, 'jenis_shipping_id');
    }

    /**
     * Get the ekspedisi.
     */
    public function ekspedisi(): BelongsTo
    {
        return $this->belongsTo(EnumEkspedisi::class, 'ekspedisi_id');
    }

    /**
     * Get the brand.
     */
    public function brand(): BelongsTo
    {
        return $this->belongsTo(EnumBrand::class, 'brand_id');
    }

    /**
     * Get the platform.
     */
    public function platform(): BelongsTo
    {
        return $this->belongsTo(EnumPlatform::class, 'platform_id');
    }

    /**
     * Get confidence score for a specific field.
     */
    public function getConfidenceFor(string $field): ?float
    {
        $scores = $this->confidence_scores ?? [];
        return $scores[$field] ?? null;
    }

    /**
     * Check if any field has low confidence.
     * Updates has_low_confidence flag if needed.
     */
    public function checkLowConfidence(): bool
    {
        $scores = $this->confidence_scores ?? [];
        foreach ($scores as $field => $score) {
            if (is_numeric($score) && $score < self::CONFIDENCE_THRESHOLD) {
                $this->has_low_confidence = true;
                return true;
            }
        }
        $this->has_low_confidence = false;
        return false;
    }

    /**
     * Scope: records with low confidence needing review.
     */
    public function scopeNeedsReview($query)
    {
        return $query->where('has_low_confidence', true);
    }
}
