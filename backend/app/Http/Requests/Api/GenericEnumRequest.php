<?php

namespace App\Http\Requests\Api;

/**
 * GenericEnumRequest - Validates enum CRUD operations.
 *
 * Used for brand, platform, ekspedisi, jenis_shipping enums.
 * Each enum controller handles its own model and validation rules.
 *
 * @see EnumController
 */
class GenericEnumRequest
{
    // This is a marker class. Actual validation is handled inline in EnumController
    // to keep the controller pattern consistent with existing code.
}
