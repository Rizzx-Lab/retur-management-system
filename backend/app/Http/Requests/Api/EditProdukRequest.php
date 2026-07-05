<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * EditProdukRequest - Validates editing a product line on a paket_retur.
 *
 * All fields are optional — worker can update just qty, or just product, or both.
 * To switch from barcode-matched to manual input, provide manual fields.
 * To switch from manual to barcode-matched, provide master_produk_id.
 *
 * @see context.md Section 3 - Tahap 2: editing lines before finalization
 */
class EditProdukRequest extends FormRequest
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
            // Barcode-matched path
            'master_produk_id' => ['nullable', 'integer', 'exists:master_produk,id'],

            // Manual input path
            'nama_produk'    => ['nullable', 'string', 'max:255'],
            'barcode_manual' => ['nullable', 'string', 'max:100'],
            'brand_manual'   => ['nullable', 'string', 'max:255'],
            'harga_satuan'   => ['nullable', 'numeric', 'min:0'],

            // Common fields
            'qty'      => ['nullable', 'integer', 'min:1', 'max:9999'],
            'catatan'  => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $hasMasterProduk = $this->filled('master_produk_id');
            $hasManual = $this->filled('nama_produk') || $this->filled('harga_satuan');

            if ($hasMasterProduk && $hasManual) {
                $validator->errors()->add(
                    'master_produk_id',
                    'Pilih salah satu: scan barcode atau input manual. Tidak boleh keduanya.'
                );
            }

            // At least one field must be provided
            $hasAny = $hasMasterProduk
                || $hasManual
                || $this->filled('qty')
                || $this->filled('catatan');

            if (!$hasAny) {
                $validator->errors()->add(
                    'master_produk_id',
                    'Minimal harus ada satu perubahan (produk, jumlah, atau catatan).'
                );
            }
        });
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'qty.min'                  => 'Jumlah minimal 1.',
            'harga_satuan.numeric'     => 'Harga satuan harus berupa angka.',
            'master_produk_id.exists'  => 'Produk tidak ditemukan dalam master data.',
        ];
    }
}
