<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

final class MemberPhone
{
    public static function digits(string $input): string
    {
        $digits = preg_replace('/\D/', '', $input);
        if (str_starts_with($digits, '0')) return '62'.substr($digits, 1);
        if (str_starts_with($digits, '8')) return '62'.$digits;
        return $digits;
    }

    public static function normalize(string $input): string
    {
        $digits = self::digits($input);
        if (! preg_match('/^\+?[\d\s()-]+$/D', $input) || ! preg_match('/^628[1-9]\d{7,10}$/D', $digits)) {
            throw ValidationException::withMessages(['phone' => 'Masukkan nomor HP Indonesia yang valid.']);
        }
        return $digits;
    }
}
