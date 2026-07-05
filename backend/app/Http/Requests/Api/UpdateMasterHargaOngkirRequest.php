<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * UpdateMasterHargaOngkirRequest - Validates updating a harga ongkir entry.
 *
 * All fields are optional — only provided fields are validated.
 * @see MasterHargaOngkirController
 */
class UpdateMasterHargaOngkirRequest extends FormRequest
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
            'kota' => ['sometimes', 'string', 'max:255'],
            'harga_ongkir' => ['sometimes', 'numeric', 'min:0'],
            'zona' => ['sometimes', 'nullable', 'string', 'max:100'],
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
            'harga_ongkir.numeric' => 'Harga ongkir harus berupa angka.',
        ];
    }
}
