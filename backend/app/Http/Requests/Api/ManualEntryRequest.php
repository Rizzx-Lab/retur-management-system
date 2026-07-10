<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * ManualEntryRequest - Validates fields for manual resi entry.
 *
 * Used when Gemini extraction is unavailable/not configured so workers
 * can still manually create paket records without a photo scan.
 */
class ManualEntryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        return [
            // Core fields
            'jenis_shipping' => ['required', 'string', 'max:50'],
            'kode_transit'  => ['nullable', 'string', 'max:50'],
            'nomor_resi'     => ['required', 'string', 'max:100'],
            // Sender fields (required — worker must identify the label sides)
            'nama_pengirim'  => ['required', 'string', 'max:300'],
            'kota_pengirim'  => ['required', 'string', 'max:200'],
            // Recipient fields (required)
            'nama_penerima'   => ['required', 'string', 'max:300'],
            'kota_penerima'  => ['required', 'string', 'max:200'],
            // Resolved customer city — required if neither sender nor recipient matches
            // a known brand; optional if resolveKotaPelanggan() can determine it automatically
            'kota_pelanggan' => ['nullable', 'string', 'max:200'],
            // Legacy compat (accept as fallback if new fields are not provided)
            'nama_pelanggan' => ['nullable', 'string', 'max:255'],
            'alamat_kota'    => ['nullable', 'string', 'max:255'],
            // Enum lookups
            'brand'          => ['nullable', 'string', 'max:100'],
            'platform'       => ['nullable', 'string', 'max:100'],
            'ekspedisi'      => ['nullable', 'string', 'max:100'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'jenis_shipping.required' => 'Jenis shipping harus dipilih.',
            'nomor_resi.required'     => 'Nomor resi harus diisi.',
            'nama_pengirim.required' => 'Nama pengirim harus diisi (nama di sisi kiri label).',
            'kota_pengirim.required' => 'Kota pengirim harus diisi.',
            'nama_penerima.required' => 'Nama penerima harus diisi (nama di sisi kanan label).',
            'kota_penerima.required' => 'Kota penerima harus diisi.',
        ];
    }
}
