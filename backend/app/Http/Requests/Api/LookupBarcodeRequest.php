<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * LookupBarcodeRequest - Validates barcode lookup request.
 *
 * Takes a barcode string and returns matching product details from master_produk,
 * or a "not found" response (not an error) so the frontend can offer manual entry.
 *
 * @see context.md Section 7 - Barcode scan produk (client-side via ZXing/html5-qrcode)
 */
class LookupBarcodeRequest extends FormRequest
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
            'barcode' => ['required', 'string', 'min:1', 'max:100'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'barcode.required' => 'Barcode harus diisi.',
            'barcode.min' => 'Barcode tidak valid.',
        ];
    }
}
