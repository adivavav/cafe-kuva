<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class OwnerController extends Controller
{
    public function check(Request $request): array
    {
        $data = $request->validate([
            'day' => 'required|date_format:Y-m-d|before_or_equal:'.now('Asia/Jakarta')->toDateString(),
            'method' => 'required|in:cash,qris,card', 'actual' => 'required|integer|between:-100000000000,100000000000',
            'note' => 'required|string|max:120',
        ]);
        DB::transaction(function () use ($request, $data) {
            DB::table('owner_checks')->upsert([$data + ['actor_id' => $request->user()->id]], ['day', 'method']);
            OperationsController::audit($request, 'payment.checked', $data['day'].' '.$data['method'], (string) $data['actual']);
        });

        return ['ok' => true];
    }

    public function cost(Request $request): array
    {
        $data = $request->validate(['id' => 'required|integer', 'amount' => 'required|integer|between:1,1000000000', 'note' => 'required|string|max:120']);
        DB::transaction(function () use ($data, $request) {
            $order = DB::table('orders')->where('id', $data['id'])->whereNotNull('paid_at')->whereNotIn('status', ['Void', 'Batal'])->lockForUpdate()->firstOrFail();
            $key = ['reference' => $order->id, 'kind' => 'order'];
            DB::table('owner_costs')->insertOrIgnore($key);
            abort_unless(DB::table('owner_costs')->where($key)->whereNull('amount')->update(['amount' => $data['amount']]), 409, 'HPP sudah dicatat.');
            OperationsController::audit($request, 'cost.recorded', (string) $order->id, $data['note']);
        });

        return ['ok' => true];
    }

    public function price(Request $request): array
    {
        $data = $request->validate([
            'ingredient_id' => 'required|integer|exists:ingredients,id',
            'price' => 'required|integer|between:1,100000000',
            'quantity' => 'required|integer|between:1,1000000',
            'minimum' => 'required|integer|between:0,1000000',
        ]);
        DB::transaction(function () use ($data, $request) {
            DB::table('ingredient_prices')->upsert([$data], ['ingredient_id']);
            OperationsController::audit($request, 'price.updated', (string) $data['ingredient_id']);
        });

        return ['ok' => true];
    }

    public function expense(Request $request): array
    {
        $data = $request->validate([
            'request_id' => 'required|uuid', 'day' => 'required|date_format:Y-m-d|before_or_equal:'.now('Asia/Jakarta')->toDateString(),
            'category' => 'required|in:Gaji,Sewa,Listrik,Air,Internet,Perawatan,Pajak,Lainnya',
            'amount' => 'required|integer|between:1,1000000000', 'note' => 'required|string|max:180',
        ]);
        DB::transaction(function () use ($request, $data) {
            if (DB::table('owner_expenses')->insertOrIgnore($data + ['actor_id' => $request->user()->id])) {
                OperationsController::audit($request, 'expense.created', $data['category']);
            }
        });

        return ['ok' => true];
    }

    public function report(Request $request)
    {
        $dates = $request->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from']);
        $start = CarbonImmutable::parse($dates['from'], 'Asia/Jakarta');
        $end = CarbonImmutable::parse($dates['to'], 'Asia/Jakarta')->addDay();
        $days = (int) $start->diffInDays($end);
        abort_if($days > 366, 422, 'Pilih maksimal 366 hari.');
        $from = $start->utc();
        $until = $end->utc();
        $range = fn ($query, $key = 'created_at') => $query->where($key, '>=', $from)->where($key, '<', $until);
        $local = fn ($date) => CarbonImmutable::parse($date, 'UTC')->setTimezone('Asia/Jakarta')->format('Y-m-d H:i');
        $previous = (int) DB::table('orders')->where('paid_at', '>=', $from->subDays($days))->where('paid_at', '<', $from)
            ->whereNotIn('status', ['Void', 'Batal'])->sum('total');
        $orders = $range(DB::table('orders as o'), 'paid_at')->leftJoin('owner_costs as c', fn ($j) => $j->on('c.reference', '=', 'o.id')->where('c.kind', 'order'))
            ->select('o.id', 'o.status', 'o.items', 'o.paid_at', 'o.total', 'o.payment_method', 'o.source', 'c.amount')->orderByDesc('paid_at')->get();
        $daily = [];
        for ($day = $start; $day < $end; $day = $day->addDay()) {
            $daily[$day->toDateString()] = 0;
        }
        $products = array_fill_keys(array_column(config('menu.menu'), 0), 0);
        $hours = array_fill(0, 24, 0);
        $gross = $void = $net = $count = $missing = $cost = 0;
        foreach ($orders as $order) {
            $order->paid_at = $local($order->paid_at);
            $items = json_decode($order->items, true, 512, JSON_THROW_ON_ERROR);
            unset($order->items);
            $gross += $order->total;
            if (in_array($order->status, ['Void', 'Batal'], true)) {
                $void += $order->total;

                continue;
            }
            $count++;
            $net += $order->total;
            $cost += $order->amount ?? 0;
            $missing += (int) is_null($order->amount);
            $daily[substr($order->paid_at, 0, 10)] += $order->total;
            $hours[(int) substr($order->paid_at, 11, 2)]++;
            foreach ($items as $item) {
                $products[$item['name']] = ($products[$item['name']] ?? 0) + $item['qty'];
            }
        }
        arsort($products);
        $expenses = DB::table('owner_expenses')->whereBetween('day', [$dates['from'], $dates['to']])->orderByDesc('day')->get(['day', 'category', 'note', 'amount']);
        $ledger = $range(DB::table('shift_entries'))->selectRaw('kind, method, COUNT(*) as qty, SUM(amount) as total')->groupBy('kind', 'method')->get();
        $checks = [];
        foreach ($range(DB::table('shift_entries'))->whereIn('method', ['cash', 'qris', 'card'])->whereIn('kind', ['sale', 'refund'])->select(['created_at', 'method', 'amount'])->cursor() as $entry) {
            $day = substr($local($entry->created_at), 0, 10);
            $key = $day.' '.$entry->method;
            $checks[$key] ??= ['day' => $day, 'method' => $entry->method, 'expected' => 0, 'actual' => null, 'note' => null];
            $checks[$key]['expected'] += $entry->amount;
        }
        foreach (DB::table('owner_checks')->whereBetween('day', [$dates['from'], $dates['to']])->get() as $row) {
            $key = $row->day.' '.$row->method;
            $checks[$key] = ['day' => $row->day, 'method' => $row->method, 'expected' => $checks[$key]['expected'] ?? 0, 'actual' => $row->actual, 'note' => $row->note];
        }
        krsort($checks);
        $checks = array_values($checks);
        $cashiers = $range(DB::table('shift_entries as e'), 'e.created_at')->join('users as u', 'u.id', '=', 'e.actor_id')
            ->whereIn('kind', ['sale', 'refund'])->groupBy('u.id', 'u.name', 'kind')->selectRaw('u.name, kind, COUNT(*) as qty, SUM(amount) as total')->get();
        $shifts = $range(DB::table('cashier_shifts'), 'closed_at')->latest('id')->get(['id', 'closed_at', 'counted_cash', 'summary']);
        foreach ($shifts as $shift) {
            $summary = json_decode($shift->summary, true);
            $shift->closed_at = $local($shift->closed_at);
            $shift->expected = $summary['expected_cash'];
            $shift->difference = $summary['difference'];
            unset($shift->summary);
        }
        $activity = $range(DB::table('activity as a'), 'a.created_at')->leftJoin('users as u', 'u.id', '=', 'a.actor_id')
            ->latest('a.id')->get(['a.created_at', 'u.name', 'a.action', 'a.subject', 'a.reason']);
        foreach ($activity as $row) {
            $row->created_at = $local($row->created_at);
        }
        $ingredients = DB::table('ingredients as i')->leftJoin('ingredient_prices as p', 'i.id', '=', 'p.ingredient_id')
            ->orderBy('i.name')->get(['i.id', 'i.name', 'i.unit', 'i.stock', 'p.price', 'p.quantity', 'p.minimum'])->keyBy('id');
        $recipes = DB::table('recipes')->get()->groupBy('product_id');
        $menu = [];
        foreach (config('menu.menu') as $id => $product) {
            $value = 0;
            foreach ($recipes->get($id, []) as $recipe) {
                $i = $ingredients[$recipe->ingredient_id];
                if (! $i->quantity) {
                    $value = null;
                    break;
                }
                $value += $i->price * $recipe->amount / $i->quantity;
            }
            $menu[] = ['name' => $product[0], 'cost' => $recipes->has($id) && $value !== null ? round($value) : null];
        }
        $ingredients = $ingredients->values();
        $waste = $range(DB::table('stock_movements as s'), 's.created_at')->where('s.kind', 'waste')
            ->leftJoin('owner_costs as c', fn ($j) => $j->on('c.reference', '=', 's.id')->where('c.kind', 'waste'))
            ->get(['s.kind', 's.id as ref', 'c.amount as cost', 's.note']);
        // One cost per reversal, even when no recipe generated ingredient movements.
        $reversals = $activity->whereIn('action', ['order.void', 'order.cancel'])->keyBy('subject');
        $consumed = DB::table('owner_costs')->where('kind', 'order_waste')
            ->whereIntegerInRaw('reference', $reversals->keys()->all())
            ->get(['kind', 'reference as ref', 'amount as cost']);
        foreach ($consumed as $row) {
            $row->note = $reversals[$row->ref]->reason;
            $waste->push($row);
        }
        $wasteMissing = $waste->whereNull('cost')->count();
        $wasteTotal = $waste->sum('cost');
        $overhead = $expenses->sum('amount');
        $profit = $missing || $wasteMissing ? null : $net - $cost - $wasteTotal - $overhead;

        return response()->json(compact('checks','dates','previous','gross','void','net','count','cost','missing','overhead','wasteMissing','wasteTotal','profit',
            'daily','hours','products','orders','expenses','ledger','cashiers','shifts','activity','ingredients','menu','waste'))
            ->header('Cache-Control','private, no-store');
    }
}
