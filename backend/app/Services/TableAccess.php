<?php

namespace App\Services;

use Illuminate\Http\Request;

final class TableAccess
{
    public function token(int $number): string
    {
        $key = config('cafe.qr');
        abort_unless(is_string($key) && $key !== '', 503);

        return hash_hmac('sha256', "table:$number", $key);
    }

    public function verify(Request $request): int
    {
        $input = $request->input('table');
        $number = (is_string($input) || is_int($input)) ? filter_var($input, FILTER_VALIDATE_INT) : false;
        $token = $request->input('token');
        abort_unless($number >= 1 && $number <= config('cafe.tables') && is_string($token) &&
          hash_equals($this->token($number), $token), 403, 'QR tidak valid. Pindai ulang kode di meja.');

        return $number;
    }

    public function tokens(): array
    {
        return array_map($this->token(...), range(1, config('cafe.tables')));
    }
}
