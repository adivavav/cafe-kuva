<?php

namespace App\Http\Controllers;

use App\Services\TableAccess;
use Illuminate\Http\Request;

final class MenuController extends Controller
{
    public function __invoke(Request $request, TableAccess $tables): array
    {
        $table = $request->has('table') ? $tables->verify($request) : null;

        return config('menu') + compact('table');
    }
}
