<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class ScanResiRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // Auth will be added in later prompt
    }

    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        return [
            'image' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,webp,heic,heif',
                'max:10240', // 10MB max
            ],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'image.required' => 'Foto resi diperlukan.',
            'image.file' => 'File yang diupload harus berupa gambar.',
            'image.mimes' => 'Format gambar harus JPEG, PNG, WebP, atau HEIC.',
            'image.max' => 'Ukuran gambar maksimal 10MB.',
        ];
    }
}
