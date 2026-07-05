<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * CreateTabelKodeRequest - Validates creating a new tabel_kode entry.
 *
 * @see TabelKodeController
 */
class CreateTabelKodeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        // TODO: Auth check — Atasan role required
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'brand_id' => ['required', 'integer', 'exists:enum_brand,id'],
            'platform_id' => ['required', 'integer', 'exists:enum_platform,id'],
            'ekspedisi_id' => ['required', 'integer', 'exists:enum_ekspedisi,id'],
            'kode_toko' => [
                'required',
                'string',
                'max:20',
                'unique:tabel_kode,kode_toko',
            ],
            'keterangan' => ['nullable', 'string', 'max:500'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'kode_toko.unique' => 'Kode toko sudah digunakan untuk kombinasi brand/platform/ekspedisi lain.',
            'brand_id.exists' => 'Brand tidak ditemukan.',
            'platform_id.exists' => 'Platform tidak ditemukan.',
            'ekspedisi_id.exists' => 'Ekspedisi tidak ditemukan.',
        ];
    }
}
