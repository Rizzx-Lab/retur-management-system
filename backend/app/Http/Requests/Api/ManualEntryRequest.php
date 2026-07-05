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
            'jenis_shipping' => ['required', 'string', 'max:50'],
            'kode_transit'  => ['nullable', 'string', 'max:50'],
            'nomor_resi'    => ['required', 'string', 'max:100'],
            'nama_pelanggan'=> ['required', 'string', 'max:255'],
            'alamat_kota'   => ['nullable', 'string', 'max:255'],
            'brand'         => ['nullable', 'string', 'max:100'],
            'platform'      => ['nullable', 'string', 'max:100'],
            'ekspedisi'     => ['nullable', 'string', 'max:100'],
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
            'nama_pelanggan.required' => 'Nama pelanggan harus diisi.',
        ];
    }
}
