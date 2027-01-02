<?php

return [
    'qr' => env('QR_KEY', env('APP_KEY')),
    'tables' => 12,
    'qris_database' => env('KUVA_QRIS_DATABASE', false),
];
