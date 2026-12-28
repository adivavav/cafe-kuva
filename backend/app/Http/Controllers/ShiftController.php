<?php

namespace App\Http\Controllers;

use App\Services\CashierShift;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class ShiftController extends Controller
{
    public function overview(): array
    {
        return DB::transaction(function () {
            $shift = DB::table('cashier_shifts')->where('open_slot', 1)->first(['id', 'opened_at']);
            if (! $shift) {
                return ['shift' => null];
            }
            $entries = DB::table('shift_entries')->where('shift_id', $shift->id)
                ->whereIn('kind', ['sale', 'refund'])->groupBy('kind', 'method')
                ->selectRaw('kind, method, SUM(amount) AS total, COUNT(*) AS entries')->get();
            $products = [];
            $ids = array_flip(array_column(config('menu.menu'), 0));
            $orders = DB::table('orders')->where('paid_at', '>=', $shift->opened_at)
                ->whereNotIn('status', ['Void', 'Batal'])->select('items')->cursor();
            foreach ($orders as $order) {
                foreach (json_decode($order->items, true, 512, JSON_THROW_ON_ERROR) as $item) {
                    $name = $item['name'];
                    $products[$name] ??= ['name' => $name, 'id' => $ids[$name] ?? null, 'qty' => 0];
                    $products[$name]['qty'] += $item['qty'];
                }
            }
            return ['shift' => $shift, 'entries' => $entries,
                'products' => collect($products)->sortByDesc('qty')->take(3)->values()];
        });
    }

    public function index(): array
    {
        $fields = ['id', 'opened_at', 'closed_at', 'opening_cash', 'counted_cash', 'summary'];

        return [
            'active' => DB::table('cashier_shifts')->where('open_slot', 1)->first($fields),
            'history' => DB::table('cashier_shifts')->whereNotNull('closed_at')->latest('id')->limit(60)->get($fields),
        ];
    }

    public function open(Request $request): array
    {
        $data = $request->validate(['opening_cash' => 'required|integer|between:0,1000000000']);
        DB::transaction(function () use ($request, $data) {
            $opened = DB::table('cashier_shifts')->insertOrIgnore([
                'open_slot' => 1, 'opened_by' => $request->user()->id,
                'opening_cash' => $data['opening_cash'], 'opened_at' => now(),
            ]);
            abort_unless($opened, 409, 'Shift kasir sudah dibuka.');
            OperationsController::audit($request, 'shift.open', 'register');
        }, 3);

        return $this->index();
    }

    public function close(Request $request, int $id): array
    {
        $data = $request->validate(['counted_cash' => 'required|integer|between:0,1000000000']);
        DB::transaction(function () use ($request, $id, $data) {
            abort_unless(CashierShift::lockOpen() === $id, 409, 'Shift sudah berubah.');
            $shift = DB::table('cashier_shifts')->where('id', $id)->first();
            $totals = DB::table('shift_entries')->where('shift_id', $id)
                ->selectRaw('kind, method, SUM(amount) AS total, COUNT(*) AS entries')
                ->groupBy('kind', 'method')->orderBy('kind')->orderBy('method')->get();
            $expected = $shift->opening_cash + $totals->where('method', 'cash')->sum('total');
            $summary = [
                'expected_cash' => $expected, 'difference' => (int) $data['counted_cash'] - $expected,
                'totals' => $totals,
            ];
            DB::table('cashier_shifts')->where('id', $id)->update([
                'open_slot' => null, 'closed_by' => $request->user()->id, 'closed_at' => now(),
                'counted_cash' => $data['counted_cash'], 'summary' => json_encode($summary, JSON_THROW_ON_ERROR),
            ]);
            OperationsController::audit($request, 'shift.close', (string) $id);
        }, 3);

        return $this->index();
    }
}
