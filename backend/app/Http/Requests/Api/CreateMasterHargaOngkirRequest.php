<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

/**
 * CreateMasterHargaOngkirRequest - Validates creating a new harga ongkir entry.
 *
 * @see MasterHargaOngkirController
 */
class CreateMasterHargaOngkirRequest extends FormRequest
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
            'kota' => ['required', 'string', 'max:255'],
            'harga_ongkir' => ['required', 'numeric', 'min:0'],
            'zona' => ['nullable', 'string', 'max:100'],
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
            'kota.required' => 'Nama kota harus diisi.',
            'harga_ongkir.numeric' => 'Harga ongkir harus berupa angka.',
        ];
    }
}
