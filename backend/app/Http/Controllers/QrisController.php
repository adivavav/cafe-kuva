<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

final class QrisController extends Controller
{
    private const IMAGE = 'merchant-qris.png';

    public static function available(): bool
    {
        return Storage::disk('local')->exists(self::IMAGE);
    }

    public function __invoke(): Response
    {
        abort_unless(self::available(), 404);

        return Storage::disk('local')->response(self::IMAGE, 'merchant-qris.png', [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function upload(Request $request): array
    {
        $request->validate(['image' => 'required|image|mimes:png|max:2048|dimensions:max_width=2400,max_height=2400']);
        $file = $request->file('image');
        abort_unless($file->getMimeType() === 'image/png', 422);
        abort_unless($file->storeAs('', self::IMAGE, 'local'), 500, 'Gambar QRIS gagal disimpan.');
        OperationsController::audit($request, 'qris.updated', 'merchant');

        return ['ok' => true, 'qris_available' => true];
    }
}
