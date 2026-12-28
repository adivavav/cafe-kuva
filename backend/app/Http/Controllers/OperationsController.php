<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\CashierShift;
use App\Services\Inventory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;

final class OperationsController extends Controller
{
    public static function audit(Request $r, string $action, string $subject, ?string $reason = null): void
    {
        DB::table('activity')->insert(['actor_id' => $r->user()->id, 'action' => $action, 'subject' => $subject, 'reason' => $reason, 'created_at' => now()]);
    }

    public function index(Request $r): array
    {
        $data = [
            'tables' => DB::table('cafe_tables')->orderBy('id')->get(),
            'activeByTable' => DB::table('orders')->where('desk', '>', 0)
                ->whereIn('status', ['Menunggu pembayaran', 'Menunggu nota', 'Diterima', 'Diracik', 'Siap'])
                ->selectRaw('desk, count(*) as total')->groupBy('desk')->pluck('total', 'desk'),
            'cash' => DB::table('cash_movements')->latest('id')->limit(50)->get(),
            'cashTotal' => (int) DB::table('cash_movements')->sum('amount') + (int) DB::table('orders')->where('payment_method', 'cash')->whereNotNull('paid_at')->where('status', '<>', 'Void')->sum('total'),
            'history' => DB::table('orders')->latest('id')->limit(100)->get(['id', 'desk', 'source', 'status', 'total', 'paid_at', 'payment_method', 'external_ref', 'member_id', 'food_order']),
        ];
        if (in_array($r->user()->role, ['owner', 'admin'], true)) {
            $data += ['ingredients' => DB::table('ingredients')->orderBy('name')->get(), 'recipes' => DB::table('recipes')->get(),
                'stock' => DB::table('stock_movements')->latest('id')->limit(60)->get(),
                'activity' => DB::table('activity')->leftJoin('users', 'activity.actor_id', '=', 'users.id')->select('activity.*', 'users.name as actor')->orderByDesc('activity.id')->limit(100)->get(),
                'users' => User::whereIn('role', ['admin', 'cashier', 'kitchen'])->get(['id', 'name', 'email', 'role'])];
        }

        return $data;
    }

    public function table(Request $r, int $id): array
    {
        $data = $r->validate(['label' => 'required|string|max:60', 'state' => 'required|in:open,reserved,closed']);
        DB::transaction(function () use ($r, $id, $data) {
            abort_unless(DB::table('cafe_tables')->where('id', $id)->update($data), 404);
            self::audit($r, 'table.updated', (string) $id, $data['state']);
        });

        return ['ok' => true];
    }

    public function ingredient(Request $r): array
    {
        $data = $r->validate(['name' => 'required|string|max:100|unique:ingredients,name', 'unit' => 'required|in:g,ml,pcs']);

        return ['id' => DB::table('ingredients')->insertGetId($data)];
    }

    public function stock(Request $r): array
    {
        $data = $r->validate(['ingredient_id' => 'required|integer|exists:ingredients,id', 'amount' => 'required|integer|between:1,1000000', 'kind' => 'required|in:restock,waste', 'note' => 'required|string|max:200']);
        DB::transaction(fn () => Inventory::move($data['ingredient_id'], $data['amount'] * ($data['kind'] === 'waste' ? -1 : 1), $data['kind'], $r->user()->id, note: $data['note']));

        return ['ok' => true];
    }

    public function recipe(Request $r): array
    {
        $data = $r->validate(['product_id' => 'required|integer|min:0', 'ingredient_id' => 'required|integer|exists:ingredients,id', 'amount' => 'required|integer|between:0,10000']);
        abort_unless(isset(config('menu.menu')[$data['product_id']]), 422);
        $key = ['product_id' => $data['product_id'], 'ingredient_id' => $data['ingredient_id']];
        DB::transaction(function () use ($r, $key, $data) {
            if ($data['amount'] > 0) {
                DB::table('recipes')->upsert([$key + ['amount' => $data['amount']]], ['product_id', 'ingredient_id'], ['amount']);
            } else {
                DB::table('recipes')->where($key)->delete();
            }
            self::audit($r, 'recipe.updated', implode(':', $key), (string) $data['amount']);
        });

        return ['ok' => true];
    }

    public function cash(Request $r): array
    {
        $data = $r->validate(['kind' => 'required|in:in,out', 'amount' => 'required|integer|between:1,100000000', 'reason' => 'required|string|max:200']);
        DB::transaction(function () use ($r, $data) {
            $amount = $data['amount'] * ($data['kind'] === 'out' ? -1 : 1);
            CashierShift::record($r->user()->id, 'cash_'.$data['kind'], 'cash', $amount);
            DB::table('cash_movements')->insert(['amount' => $amount, 'reason' => $data['reason'], 'actor_id' => $r->user()->id, 'created_at' => now()]);
        }, 3);

        return ['ok' => true];
    }

    public function deposit(Request $r, int $id): array
    {
        $data = $r->validate(['amount' => 'required|integer|between:1,10000000', 'method' => 'required|in:cash,qris,card']);
        DB::transaction(function () use ($r, $id, $data) {
            abort_unless(DB::table('member_accounts')->where('user_id', $id)->increment('balance', $data['amount']), 404);
            DB::table('member_ledger')->insert(['user_id' => $id, 'balance_delta' => $data['amount'], 'action' => 'deposit', 'created_at' => now()]);
            if ($data['method'] === 'cash') {
                DB::table('cash_movements')->insert(['amount' => $data['amount'], 'reason' => "Deposit member #$id", 'actor_id' => $r->user()->id, 'created_at' => now()]);
            }
            CashierShift::record($r->user()->id, 'member_deposit', $data['method'], (int) $data['amount']);
            self::audit($r, 'member.deposit', (string) $id, $data['method']);
        });

        return ['ok' => true];
    }

    public function member(Request $r): array
    {
        abort_unless($r->user()?->role === 'member', 403);
        $id = $r->user()->id;

        return ['account' => DB::table('member_accounts')->where('user_id', $id)->first(),
            'ledger' => DB::table('member_ledger')->where('user_id', $id)->latest('id')->limit(60)->get(),
            'orders' => DB::table('orders')->where('member_id', $id)->latest('id')->limit(60)->get(['id', 'status', 'total', 'paid_at'])];
    }

    public function user(Request $r): array
    {
        $data = $r->validate(['name' => 'required|string|max:100', 'email' => 'required|email|max:254|unique:users,email', 'password' => ['required', 'string', 'max:72', Password::min(12)], 'role' => 'required|in:cashier,kitchen,admin']);
        abort_if(strlen($data['password']) > 72, 422, 'Kata sandi terlalu panjang.');

        return DB::transaction(function () use ($r, $data) {
            $user = new User(['name' => $data['name'], 'email' => strtolower($data['email']), 'password' => $data['password']]);
            $user->role = $data['role'];
            $user->save();
            self::audit($r, 'user.created', (string) $user->id, $user->role);

            return ['id' => $user->id];
        });
    }
}

