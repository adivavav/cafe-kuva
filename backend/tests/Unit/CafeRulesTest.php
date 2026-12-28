<?php

namespace Tests\Unit;

use App\Services\MemberPhone;
use App\Services\OrderPricing;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

final class CafeRulesTest extends TestCase
{
    public function test_every_catalog_item_and_option_has_consistent_pricing(): void
    {
        $pricing = new OrderPricing;
        $menu = config('menu.menu');
        $options = config('menu.custom');
        $this->assertSame(array_keys($menu), array_keys($options));
        foreach ($menu as $id => [$name,$base]) {
            $defaults = array_map(fn ($group) => array_key_first($group), $options[$id]);
            foreach ($options[$id] as $field => $group) {
                foreach ($group as $value => $extra) {
                    $choice = array_replace($defaults, [$field => (string) $value]);
                    $sum = $base;
                    foreach ($choice as $key => $selected) {
                        $sum += $options[$id][$key][$selected];
                    }
                    $result = $pricing->calculate([['id' => $id, 'options' => $choice, 'qty' => 2, 'note' => '  Coba  ']]);
                    $this->assertSame(2 * $sum, $result['total'], $name);
                    $this->assertSame('Coba', $result['lines'][0]['note']);
                    $this->assertSame($name, $result['lines'][0]['name']);
                }
            }
        }
    }

    public function test_local_phone_formats_point_to_same_member(): void
    {
        foreach (['0812 3456 7890', '81234567890', '+62 812-3456-7890'] as $phone) {
            $this->assertSame('6281234567890', MemberPhone::normalize($phone));
        }
        $this->expectException(ValidationException::class);
        MemberPhone::normalize('0812');
    }
}
