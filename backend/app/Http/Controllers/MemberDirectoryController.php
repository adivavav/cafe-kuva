<?php

namespace App\Http\Controllers;

use App\Services\MemberPhone;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class MemberDirectoryController extends Controller
{
    public function search(Request $request): array
    {
        $data = $request->validate(['query' => 'nullable|string|max:100', 'page' => 'nullable|integer|min:1|max:10000']);
        $term = trim($data['query'] ?? '');
        $members = DB::table('member_accounts')->join('users', 'member_accounts.user_id', '=', 'users.id')
            ->where('users.role', 'member')
            ->select('users.id', 'users.name', 'users.phone', 'member_accounts.points', 'member_accounts.balance');
        if ($term !== '') {
            $pattern = '%'.strtr($term, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $numeric = preg_match('/^\+?[\d\s()-]+$/D', $term);
            $digits = preg_replace('/\D/', '', $term);
            $members->where(function ($query) use ($pattern, $numeric, $digits, $term) {
                $query->whereRaw("users.name LIKE ? ESCAPE '!'", [$pattern]);
                if ($numeric && $digits !== '') {
                    $query->orWhere('users.phone', 'like', '%'.$digits.'%')
                        ->orWhere('users.phone', 'like', MemberPhone::digits($term).'%');
                }
            });
        }

        return $members->orderBy('users.name')->orderBy('users.id')->paginate(20, page: $data['page'] ?? 1)->toArray();
    }

    public function linkPhone(Request $request, int $id): array
    {
        $data = $request->validate(['phone' => 'required|string|max:32']);
        $phone = MemberPhone::normalize($data['phone']);
        try {
            DB::transaction(function () use ($request, $id, $phone) {
                $updated = DB::table('users')->where(['id' => $id, 'role' => 'member'])->whereNull('phone')->update(['phone' => $phone]);
                abort_unless($updated, 409, 'Akun sudah memiliki nomor HP atau tidak ditemukan.');
                OperationsController::audit($request, 'member.phone_linked', (string) $id);
            });
        } catch (UniqueConstraintViolationException) {
            abort(422, 'Nomor HP sudah terdaftar.');
        }

        return ['ok' => true];
    }
}
