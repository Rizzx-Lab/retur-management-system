<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * CreateMasterProdukRequest - Validates creating a new master_produk entry.
 *
 * @see MasterProdukController
 */
class CreateMasterProdukRequest extends FormRequest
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
            'barcode' => ['nullable', 'string', 'max:50', 'unique:master_produk,barcode'],
            'nama_produk' => ['required', 'string', 'max:500'],
            'brand_id' => ['required', 'integer', 'exists:enum_brand,id'],
            'harga_satuan' => ['required', 'numeric', 'min:0'],
            'satuan' => ['nullable', 'string', 'max:20'],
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
            'barcode.unique' => 'Barcode sudah digunakan oleh produk lain.',
            'brand_id.exists' => 'Brand tidak ditemukan.',
            'harga_satuan.numeric' => 'Harga satuan harus berupa angka.',
        ];
    }
}
