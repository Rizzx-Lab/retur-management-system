<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * UpdateMasterProdukRequest - Validates updating a master_produk entry.
 *
 * All fields are optional — only provided fields are validated.
 * @see MasterProdukController
 */
class UpdateMasterProdukRequest extends FormRequest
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
        $produkId = $this->route('masterProduk');

        return [
            'barcode' => [
                'sometimes',
                'nullable',
                'string',
                'max:50',
                Rule::unique('master_produk', 'barcode')->ignore($produkId),
            ],
            'nama_produk' => ['sometimes', 'string', 'max:500'],
            'brand_id' => ['sometimes', 'integer', 'exists:enum_brand,id'],
            'harga_satuan' => ['sometimes', 'numeric', 'min:0'],
            'satuan' => ['sometimes', 'nullable', 'string', 'max:20'],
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
            'barcode.unique' => 'Barcode sudah digunakan oleh produk lain.',
            'brand_id.exists' => 'Brand tidak ditemukan.',
            'harga_satuan.numeric' => 'Harga satuan harus berupa angka.',
        ];
    }
}
