<?php

namespace App\Services;

final class OrderPricing
{
    public function calculate(array $items): array
    {
        $catalog = config('menu');
        $lines = [];
        $total = 0;
        foreach ($items as $item) {
            $id = (int) $item['id'];
            abort_unless(isset($catalog['menu'][$id],$catalog['custom'][$id]), 422, 'Menu tidak tersedia.');
            [$name,$price] = $catalog['menu'][$id];
            $choices = $catalog['custom'][$id];
            abort_unless(count($choices) === count($item['options']), 422, 'Pilihan tidak sesuai menu.');
            $options = [];
            foreach ($choices as $label => $prices) {
                $value = $item['options'][$label] ?? null;
                abort_unless(is_string($value) && isset($prices[$value]), 422, 'Pilihan tidak valid.');
                $options[$label] = $value;
                $price += $prices[$value];
            }
            $qty = (int) $item['qty'];
            $total += $qty * $price;
            $line = compact('id', 'name', 'price', 'options', 'qty');
            if (isset($item['note']) && trim($item['note']) !== '') {
                $line['note'] = trim($item['note']);
            }
            $lines[] = $line;
        }

        return compact('lines', 'total');
    }
}
