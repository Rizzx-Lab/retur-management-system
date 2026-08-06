<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class CorrectResiRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // Auth will be added in later prompt
    }

    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        return [
            // Optional: can correct any of these fields
            'jenis_shipping' => ['nullable', 'string', 'max:50'],
            'kode_transit' => ['nullable', 'string', 'max:100'],
            'nomor_resi' => ['nullable', 'string', 'max:100'],
            // New split sender/recipient fields
            'nama_pengirim' => ['nullable', 'string', 'max:300'],
            'kota_pengirim' => ['nullable', 'string', 'max:200'],
            'nama_penerima' => ['nullable', 'string', 'max:300'],
            'kota_penerima' => ['nullable', 'string', 'max:200'],
            // Resolved customer city (worker can override when ambiguous)
            'kota_pelanggan' => ['nullable', 'string', 'max:200'],
            // Resolved customer name — explicit worker override (takes priority over auto-resolution)
            'nama_pelanggan_resolved' => ['nullable', 'string', 'max:300'],
            // Deprecated legacy fields (still accepted for backward compat)
            'nama_pelanggan' => ['nullable', 'string', 'max:300'],
            'alamat_kota' => ['nullable', 'string', 'max:200'],
            // Enum lookups
            'brand' => ['nullable', 'string', 'max:200'],
            'platform' => ['nullable', 'string', 'max:100'],
            'ekspedisi' => ['nullable', 'string', 'max:100'],
            'confidence_scores' => ['nullable', 'array'],
            'confidence_scores.*' => ['numeric', 'min:0', 'max:1'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'confidence_scores.*.numeric' => 'Confidence score harus berupa angka.',
            'confidence_scores.*.min' => 'Confidence score minimal 0.0.',
            'confidence_scores.*.max' => 'Confidence score maksimal 1.0.',
        ];
    }
}
