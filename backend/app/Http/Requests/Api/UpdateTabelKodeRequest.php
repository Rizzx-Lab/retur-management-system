<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * UpdateTabelKodeRequest - Validates updating a tabel_kode entry.
 *
 * All fields are optional — only provided fields are validated.
 * @see TabelKodeController
 */
class UpdateTabelKodeRequest extends FormRequest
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
        $kodeId = $this->route('tabelKode');

        return [
            'brand_id' => ['sometimes', 'integer', 'exists:enum_brand,id'],
            'platform_id' => ['sometimes', 'integer', 'exists:enum_platform,id'],
            'ekspedisi_id' => ['sometimes', 'integer', 'exists:enum_ekspedisi,id'],
            'kode_toko' => [
                'sometimes',
                'string',
                'max:20',
                Rule::unique('tabel_kode', 'kode_toko')->ignore($kodeId),
            ],
            'keterangan' => ['sometimes', 'nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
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
            'kode_toko.unique' => 'Kode toko sudah digunakan.',
            'brand_id.exists' => 'Brand tidak ditemukan.',
            'platform_id.exists' => 'Platform tidak ditemukan.',
            'ekspedisi_id.exists' => 'Ekspedisi tidak ditemukan.',
        ];
    }
}
