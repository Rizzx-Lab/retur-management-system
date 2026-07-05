<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * TambahProdukRequest - Validates adding a product line to a paket_retur.
 *
 * Accepts either:
 *   - barcode-matched: master_produk_id + qty (barcode already looked up)
 *   - manual input: nama_produk + harga_satuan + qty (no master_produk match)
 *
 * @see context.md Section 3 - Tahap 2 step 3: "Fallback: input manual jika barcode tidak terbaca"
 */
class TambahProdukRequest extends FormRequest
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
            // Barcode-matched path (master_produk_id provided)
            'master_produk_id' => ['nullable', 'integer', 'exists:master_produk,id'],

            // Manual input path (no master_produk_id)
            'nama_produk'     => ['required_without:master_produk_id', 'nullable', 'string', 'max:255'],
            'barcode_manual'  => ['nullable', 'string', 'max:100'],
            'brand_manual'    => ['nullable', 'string', 'max:255'],
            'harga_satuan'    => ['required_without:master_produk_id', 'nullable', 'numeric', 'min:0'],

            // Common fields
            'qty'   => ['required', 'integer', 'min:1', 'max:9999'],
            'catatan' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $hasMasterProduk = $this->filled('master_produk_id');
            $hasManual = $this->filled('nama_produk') && $this->filled('harga_satuan');

            if (!$hasMasterProduk && !$hasManual) {
                $validator->errors()->add(
                    'master_produk_id',
                    'Harus memilih produk dari barcode scan atau mengisi input manual.'
                );
            }

            if ($hasMasterProduk && $hasManual) {
                $validator->errors()->add(
                    'master_produk_id',
                    'Pilih salah satu: scan barcode atau input manual. Tidak boleh keduanya.'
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
            'qty.required'         => 'Jumlah (qty) harus diisi.',
            'qty.min'             => 'Jumlah minimal 1.',
            'harga_satuan.numeric' => 'Harga satuan harus berupa angka.',
            'master_produk_id.exists' => 'Produk tidak ditemukan dalam master data.',
        ];
    }
}
