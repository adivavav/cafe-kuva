<?php

namespace App\Http\Controllers;

use App\Services\OrderPricing;
use App\Services\TableAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class OrderController extends Controller
{
    public function store(Request $request, TableAccess $tables, OrderPricing $pricing): array
    {
        $online = $request->boolean('online');
        $member = $request->user()?->role === 'member' ? $request->user()->id : null;

        return $this->saveOrder($request, $online ? 0 : $tables->verify($request), $online ? 'web' : 'qr', $pricing, $member);
    }

    public function storeAtCounter(Request $request, OrderPricing $pricing, StaffController $payments): array
    {
        $data = $request->validate(['member_id' => 'nullable|integer|exists:member_accounts,user_id', 'channel' => 'nullable|in:counter,grab,gofood,shopeefood', 'external_ref' => 'nullable|required_if:channel,grab,gofood,shopeefood|string|max:100']);
        $source = $data['channel'] ?? 'counter';

        return DB::transaction(function () use ($request, $pricing, $payments, $data, $source) {
            $order = $this->saveOrder($request, 0, $source, $pricing, $data['member_id'] ?? null,
                $source === 'counter' ? null : $data['external_ref']);
            $payments->pay($request, $order['id']);

            return $payments->receipt($order['id']) + ['member_id' => $data['member_id'] ?? null];
        }, 3);
    }

    private function saveOrder(Request $request, int $desk, string $source, OrderPricing $pricing, ?int $member = null, ?string $external = null): array
    {
        $data = $request->validate([
            'key' => 'required|uuid',
            'items' => 'required|array|list|min:1|max:30',
            'items.*.id' => 'required|integer|min:0',
            'items.*.qty' => 'required|integer|between:1,20',
            'items.*.note' => 'nullable|string|max:160',
            'items.*.options' => 'required|array|min:1|max:5',
            'total' => 'required|integer',
        ]);
        ['lines' => $lines,'total' => $total] = $pricing->calculate($data['items']);
        abort_if($total !== (int) $data['total'], 422, 'Harga berubah. Muat ulang menu.');
        $key = $data['key'];
        $food = collect($data['items'])->contains(fn ($item) => (int) $item['id'] >= 6);
        $items = json_encode($lines, JSON_THROW_ON_ERROR);

        return DB::transaction(function () use ($desk, $source, $member, $external, $key, $items, $total, $lines, $food) {
            if ($desk) {
                abort_unless(DB::table('cafe_tables')->where('id', $desk)->where('state', 'open')->exists(), 409, 'Meja tidak tersedia.');
            }
            DB::table('orders')->insertOrIgnore([
                'request_key' => $key, 'receipt' => Str::random(40), 'desk' => $desk, 'source' => $source,
                'member_id' => $member, 'external_ref' => $external, 'items' => $items, 'total' => $total, 'created_at' => now(),
                'food_order' => $food,
                'status' => 'Menunggu pembayaran',
            ]);
            $order = DB::table('orders')->where('request_key', $key)->first();
            abort_unless($order, 409, 'Referensi pesanan sudah terdaftar.');
            abort_if((int) $order->desk !== $desk || $order->source !== $source || $order->member_id != $member || $order->external_ref !== $external || json_decode($order->items, true) != $lines, 409, 'Kode pesanan sudah digunakan.');

            return ['id' => $order->id, 'receipt' => $order->receipt, 'status' => $order->status, 'total' => $order->total, 'food_order' => (bool) $order->food_order, 'paid_at' => $order->paid_at];
        }, 3);
    }

    public function status(Request $request): array
    {
        $data = $request->validate(['receipt' => 'required|string|size:40']);

        return (array) DB::table('orders')->where('receipt', $data['receipt'])->firstOrFail(['id', 'status', 'total', 'paid_at', 'pager_number']);
    }
}
