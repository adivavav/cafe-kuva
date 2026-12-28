<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class Inventory
{
    public static function move(int $id, int $amount, string $kind, ?int $actor = null, ?int $order = null, ?string $note = null): void
    {
        $query = DB::table('ingredients')->where('id', $id);
        if ($amount < 0) {
            $query->where('stock', '>=', -$amount);
        }
        abort_unless($query->increment('stock', $amount), 409, 'Stok tidak cukup atau bahan tidak ditemukan.');
        $movement = DB::table('stock_movements')->insertGetId(['ingredient_id' => $id, 'amount' => $amount, 'kind' => $kind, 'actor_id' => $actor, 'order_id' => $order, 'note' => $note, 'created_at' => now()]);
        if ($kind === 'waste') {
            self::snapshot('waste', $movement, [$id => abs($amount)]);
        }
    }

    public static function snapshot(string $kind, int $reference, array $usage): void
    {
        $prices = DB::table('ingredient_prices')->whereIn('ingredient_id', array_keys($usage))->get();
        $cost = $prices->sum(fn ($row) => $usage[$row->ingredient_id] * $row->price / $row->quantity);
        DB::table('owner_costs')->insert(compact('kind', 'reference') + [
            'amount' => $usage && count($usage) === $prices->count() ? round($cost) : null,
        ]);
    }

    public static function consume(int $order, array $items): void
    {
        $usage = [];
        $complete = true;
        foreach ($items as $item) {
            $recipes = DB::table('recipes')->where('product_id', $item['id'])->get();
            if ($recipes->isEmpty()) {
                $complete = false;
            }
            foreach ($recipes as $recipe) {
                $usage[$recipe->ingredient_id] = ($usage[$recipe->ingredient_id] ?? 0) + $recipe->amount * $item['qty'];
            }
        }
        ksort($usage);
        self::snapshot('order', $order, $complete ? $usage : []);
        foreach ($usage as $id => $amount) {
            self::move($id, -$amount, 'order', order: $order);
        }
    }
}
