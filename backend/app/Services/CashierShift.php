<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class CashierShift
{
    // Called inside the same transaction as the money movement.
    public static function record(int $actor, string $kind, string $method, int $amount): void
    {
        $id = self::lockOpen();
        DB::table('shift_entries')->insert([
            'shift_id' => $id, 'actor_id' => $actor, 'kind' => $kind,
            'method' => $method, 'amount' => $amount, 'created_at' => now(),
        ]);
    }

    public static function lockOpen(): int
    {
        // Acquire the write lock before reading totals, including on SQLite.
        DB::table('cashier_shifts')->where('open_slot', 1)->update(['open_slot' => 1]);
        $id = DB::table('cashier_shifts')->where('open_slot', 1)->value('id');
        abort_unless($id, 409, 'Buka shift kasir sebelum mencatat transaksi.');

        return (int) $id;
    }
}
