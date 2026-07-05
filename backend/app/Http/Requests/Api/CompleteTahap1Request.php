<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class CompleteTahap1Request extends FormRequest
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
            'foto_isi_paket' => [
                'nullable',
                'file',
                'mimes:jpg,jpeg,png,webp,heic,heif',
                'max:10240', // 10MB
            ],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'foto_isi_paket.file' => 'File yang diupload harus berupa gambar.',
            'foto_isi_paket.mimes' => 'Format gambar harus JPEG, PNG, WebP, atau HEIC.',
            'foto_isi_paket.max' => 'Ukuran gambar maksimal 10MB.',
        ];
    }
}
