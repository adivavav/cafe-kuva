<?php

namespace App\Http\Controllers;

use App\Services\CashierShift;
use App\Services\Inventory;
use App\Services\TableAccess;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class StaffController extends Controller
{
    private const NEXT = ['Diterima' => 'Diracik', 'Diracik' => 'Siap', 'Siap' => 'Selesai'];

    public function index(TableAccess $tables): array
    {
        return ['tables' => $tables->tokens(),
            'qris_available' => QrisController::available(),
            'active_shift_id' => DB::table('cashier_shifts')->where('open_slot', 1)->value('id'),
            'orders' => DB::table('orders')->whereNotIn('status', ['Batal', 'Void'])->where(fn ($query) => $query->where('status', '<>', 'Selesai')->orWhereNull('paid_at'))
                ->orderBy('id')->get(['id', 'desk', 'status', 'items', 'total', 'source', 'payment_method', 'paid_at', 'external_ref', 'member_id', 'food_order', 'pager_number'])];
    }

    public function kitchen(): array
    {
        return ['orders' => DB::table('orders')->whereNotNull('paid_at')->whereIn('status', ['Diterima', 'Diracik', 'Siap'])
            ->select(['id', 'desk', 'status', 'source', 'items', 'pager_number'])
            ->selectRaw("COALESCE(receipt_handed_at, paid_at, created_at) AS queued_at")
            ->orderBy('queued_at')->orderBy('id')->get()];
    }

    public function receipt(int $id): array
    {
        return (array) DB::table('orders')->where('id', $id)->firstOrFail([
            'id', 'desk', 'source', 'items', 'total', 'status', 'created_at', 'paid_at', 'payment_method',
            'receipt', 'cash_received', 'pager_number', 'food_order',
        ]) + ['qris_available' => QrisController::available()];
    }

    public function pay(Request $request, int $id): array
    {
        $data = $request->validate([
            'method' => 'required|in:cash,qris,card,deposit', 'total' => 'required|integer|min:0',
            'cash_received' => 'nullable|integer|between:0,1000000000',
            'pager_number' => 'nullable|integer|between:1,999',
            'confirmed' => 'nullable|boolean',
        ]);

        try {
            return DB::transaction(function () use ($request, $id, $data) {
                $order = DB::table('orders')->where('id', $id)->firstOrFail();
                abort_if(in_array($order->status, ['Batal', 'Void'], true) || (int) $order->total !== (int) $data['total'], 409, 'Pembayaran tidak dapat dicatat.');
                if ($order->paid_at) {
                    abort_unless($order->payment_method === $data['method'], 409, 'Pembayaran sudah tercatat.');

                    return ['ok' => true];
                }

                $checkout = $order->status === 'Menunggu pembayaran';
                $cash = $data['method'] === 'cash' ? ($data['cash_received'] ?? null) : null;
                if (($checkout && $data['method'] === 'cash') || $cash !== null) {
                    abort_unless($cash !== null && (int) $cash >= (int) $order->total, 422, 'Uang tunai yang diterima kurang dari total.');
                }
                if ($checkout && in_array($data['method'], ['qris', 'card'], true)) {
                    abort_unless(! empty($data['confirmed']), 422, 'Konfirmasi pembayaran dari penyedia atau terminal terlebih dahulu.');
                    if ($data['method'] === 'qris') {
                        abort_unless(QrisController::available(), 422, 'Unggah QRIS merchant terlebih dahulu.');
                    }
                }
                $pager = $checkout && $order->food_order ? ($data['pager_number'] ?? null) : null;
                $updated = DB::table('orders')->where('id', $id)->whereNull('paid_at')->where('status', $order->status)->update([
                    'stock_applied' => true, 'payment_method' => $data['method'], 'paid_at' => now(), 'cash_received' => $cash,
                    'pager_number' => $pager, 'pager_slot' => $pager,
                    'status' => $checkout ? 'Menunggu nota' : $order->status,
                ]);
                abort_unless($updated, 409, 'Pesanan sudah berubah. Muat ulang halaman.');
                if (! $order->stock_applied && $checkout) {
                    $items = json_decode($order->items, true, flags: JSON_THROW_ON_ERROR);
                    abort_if(collect($items)->contains(fn ($line) => ! isset($line['id'])), 409, 'Pesanan lama perlu dibuat ulang.');
                    Inventory::consume($id, $items);
                }
                if ($updated && $data['method'] === 'deposit') {
                    abort_unless($order->member_id, 422, 'Pilih member untuk membayar dengan deposit.');
                }
                if ($updated && $order->member_id) {
                    $cost = $data['method'] === 'deposit' ? (int) $order->total : 0;
                    $points = intdiv($order->total, 10000);
                    abort_unless(DB::table('member_accounts')->where('user_id', $order->member_id)->where('balance', '>=', $cost)
                        ->incrementEach(['balance' => -$cost, 'points' => $points]), 409, 'Saldo deposit tidak cukup.');
                    DB::table('member_ledger')->insert(['user_id' => $order->member_id, 'balance_delta' => -$cost, 'points_delta' => $points, 'action' => 'sale', 'order_id' => $id, 'created_at' => now()]);
                }
                if ($updated) {
                    CashierShift::record($request->user()->id, 'sale', $data['method'], (int) $order->total);
                    OperationsController::audit($request, 'payment', (string) $id, $data['method']);
                }

                return ['ok' => true];
            }, 3);
        } catch (UniqueConstraintViolationException $error) {
            throw_if(empty($data['pager_number']), $error);
            abort(409, 'Pager sedang digunakan. Pilih nomor lain.');
        }
    }

    public function handReceipt(Request $request, int $id): array
    {
        return DB::transaction(function () use ($request, $id) {
            $order = DB::table('orders')->where('id', $id)->firstOrFail();
            abort_if(in_array($order->status, ['Batal', 'Void'], true) || ! $order->paid_at, 409, 'Pesanan belum dapat diserahkan.');
            if ($order->receipt_handed_at) {
                return ['status' => $order->status];
            }
            $next = ! $order->food_order ? 'Selesai' : 'Diterima';
            $updated = DB::table('orders')->where('id', $id)->where('status', 'Menunggu nota')->whereNotNull('paid_at')
                ->update(['receipt_handed_at' => now(), 'status' => $next]);
            abort_unless($updated, 409, 'Status pesanan sudah berubah.');
            OperationsController::audit($request, 'receipt.handed', (string) $id);

            return ['status' => $next];
        }, 3);
    }

    public function cancel(Request $r, int $id): array
    {
        return $this->reverse($r, $id, false);
    }

    public function void(Request $r, int $id): array
    {
        return $this->reverse($r, $id, true);
    }

    private function reverse(Request $r, int $id, bool $paid): array
    {
        $data = $r->validate(['reason' => 'required|string|max:250']);

        return DB::transaction(function () use ($r, $id, $paid, $data) {
            $query = DB::table('orders')->where('id', $id)->whereNotIn('status', ['Batal', 'Void']);
            $order = (clone $query)->firstOrFail();
            if ($paid) {
                $query->whereNotNull('paid_at');
            } else {
                $query->whereNull('paid_at');
            }
            abort_unless($query->where('status', $order->status)->update(['status' => $paid ? 'Void' : 'Batal', 'pager_slot' => null]), 409, 'Pesanan sudah berubah.');
            if (in_array($order->status, ['Diterima', 'Menunggu pembayaran', 'Menunggu nota'], true)) {
                foreach (DB::table('stock_movements')->where(['order_id' => $id, 'kind' => 'order'])->get() as $move) {
                    Inventory::move($move->ingredient_id, -$move->amount, 'return', $r->user()->id, $id, $data['reason']);
                }
            } elseif (in_array($order->status, ['Diracik', 'Siap', 'Selesai'], true)) {
                foreach (DB::table('stock_movements')->where(['order_id' => $id, 'kind' => 'order'])->get() as $move) {
                    DB::table('stock_movements')->insert([
                        'ingredient_id' => $move->ingredient_id, 'amount' => $move->amount,
                        'kind' => 'order_waste', 'order_id' => $id, 'actor_id' => $r->user()->id,
                        'note' => $data['reason'], 'created_at' => now(),
                    ]);
                }
                // Retain the original cost even after ingredient price changes.
                $cost = DB::table('owner_costs')->where(['kind' => 'order', 'reference' => $id])->value('amount');
                DB::table('owner_costs')->insert(['kind' => 'order_waste', 'reference' => $id, 'amount' => $cost]);
            }
            if ($paid && $order->member_id) {
                $sale = DB::table('member_ledger')->where(['order_id' => $id, 'action' => 'sale'])->first();
                if ($sale) {
                    $adjust = ['balance_delta' => -$sale->balance_delta, 'points_delta' => -$sale->points_delta];
                    DB::table('member_accounts')->where('user_id', $order->member_id)->incrementEach(['balance' => $adjust['balance_delta'], 'points' => $adjust['points_delta']]);
                    DB::table('member_ledger')->insert($adjust + ['user_id' => $order->member_id, 'action' => 'void', 'order_id' => $id, 'created_at' => now()]);
                }
            }
            if ($paid) {
                CashierShift::record($r->user()->id, 'refund', $order->payment_method, -(int) $order->total);
            }
            OperationsController::audit($r, $paid ? 'order.void' : 'order.cancel', (string) $id, $data['reason']);

            return ['ok' => true];
        }, 3);
    }

    public function advance(Request $request, int $id): array
    {
        $status = $request->validate(['status' => 'required|string'])['status'];
        abort_unless(isset(self::NEXT[$status]), 409);

        return DB::transaction(function () use ($request, $id, $status) {
            $changes = ['status' => self::NEXT[$status]];
            if ($status === 'Siap') {
                $changes['pager_slot'] = null;
            }
            abort_unless(DB::table('orders')->where(compact('id', 'status'))->whereNotNull('paid_at')->update($changes), 409);
            OperationsController::audit($request, 'order.status', (string) $id, self::NEXT[$status]);

            return ['ok' => true];
        }, 3);
    }
}
