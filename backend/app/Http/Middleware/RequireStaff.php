<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class RequireStaff
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        abort_unless($request->user(), 401);
        abort_unless(in_array($request->user()->role, $roles ?: ['admin', 'cashier', 'kitchen'], true), 403);

        return $next($request);
    }
}
