<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TableAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class PosTest extends TestCase
{
    use RefreshDatabase;

    public function test_qr_order_syncs_to_staff_customer_and_owner_without_double_counting(): void
    {
        config(['cafe.qr' => 'test-qr-key']);
        $this->travelTo(now()->setTime(10, 0));
        $day = now('Asia/Jakarta')->toDateString();
        $report = "/api/owner/report?from=$day&to=$day";
        $qr = ['table' => 1, 'token' => app(TableAccess::class)->token(1)];
        $menu = $this->postJson('/api/menu', $qr)->assertOk()->json('menu');
        $price = $menu[6][1];
        $order = $this->postJson('/api/orders', $qr + [
            'total' => $price, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]],
        ])->assertOk()->json();
        $id = $order['id'];
        $receipt = ['receipt' => $order['receipt']];
        foreach (['owner', 'cashier', 'kitchen', 'admin'] as $role) {
            $users[$role] = User::factory()->create(['role' => $role]);
        }
        $this->actingAs($users['cashier'])->postJson('/api/menu')->assertJsonPath('menu', $menu);
        $this->getJson('/api/staff')->assertOk()->assertJsonPath('orders.0.id', $id)
            ->assertJsonPath('orders.0.total', $price)->assertJsonPath('orders.0.paid_at', null);
        $this->actingAs($users['owner'])->getJson($report)->assertOk()->assertJsonPath('net', 0);
        $this->actingAs($users['cashier'])->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        for ($i = 0; $i < 2; $i++) {
            $this->postJson("/api/staff/orders/$id/payment", ['method' => 'cash', 'total' => $price, 'cash_received' => $price])->assertOk();
        }
        $this->getJson('/api/kitchen')->assertJsonCount(0, 'orders');
        $this->postJson("/api/staff/orders/$id/handover")->assertOk();
        $this->actingAs($users['kitchen'])->getJson('/api/kitchen')->assertJsonPath('orders.0.id', $id);
        foreach (['Diterima' => 'Diracik', 'Diracik' => 'Siap', 'Siap' => 'Selesai'] as $before => $after) {
            $this->patchJson("/api/staff/$id", ['status' => $before])->assertOk();
            $this->postJson('/api/status', $receipt)->assertJsonPath('status', $after)->assertJsonPath('total', $price);
        }
        $this->actingAs($users['owner'])->getJson($report)->assertOk()->assertJsonPath('net', $price)
            ->assertJsonPath('count', 1)->assertJsonPath('orders.0.id', $id)->assertJsonPath('orders.0.status', 'Selesai')
            ->assertJsonPath('checks.0.expected', $price);
        $this->actingAs($users['admin'])->postJson("/api/staff/orders/$id/void", ['reason' => 'Uji sinkronisasi'])->assertOk();
        $this->actingAs($users['owner'])->getJson($report)->assertJsonPath('net', 0)->assertJsonPath('void', $price)
            ->assertJsonPath('wasteMissing', 1)->assertJsonPath('profit', null);
        $this->postJson('/api/status', $receipt)->assertJsonPath('status', 'Void');
    }

    public function test_owner_report_is_private_and_preserves_costs(): void
    {
        $url = '/api/owner/report?from='.now('Asia/Jakarta')->toDateString().'&to='.now('Asia/Jakarta')->toDateString();
        $this->getJson($url)->assertUnauthorized();
        $owner = User::factory()->create();
        foreach (['member', 'cashier', 'admin', 'kitchen'] as $role) {
            $owner->role = $role;
            $owner->save();
            $this->actingAs($owner)->getJson($url)->assertForbidden();
            $this->postJson('/api/owner/price')->assertForbidden();
        }
        $owner->role = 'owner';
        $owner->save();
        $this->actingAs($owner);
        $id = DB::table('ingredients')->insertGetId(['name' => 'Kentang', 'unit' => 'g', 'stock' => 400]);
        DB::table('recipes')->insert(['ingredient_id' => $id, 'product_id' => 6, 'amount' => 100]);
        $price = ['ingredient_id' => $id, 'price' => 20000, 'quantity' => 1000, 'minimum' => 100];
        $this->postJson('/api/owner/price', $price)->assertOk();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson('/api/staff/orders', ['total' => 18000, 'key' => (string) Str::uuid(), 'table' => 1, 'method' => 'cash', 'cash_received' => 20000,
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]]])->assertOk();
        $this->postJson('/api/operations/stock', ['ingredient_id' => $id, 'amount' => 10, 'kind' => 'waste', 'note' => 'Rusak'])->assertOk();
        $expense = ['request_id' => (string) Str::uuid(), 'amount' => 5000, 'day' => now('Asia/Jakarta')->toDateString(), 'note' => 'Biaya', 'category' => 'Air'];
        $this->postJson('/api/owner/expense', $expense)->assertOk();
        $this->postJson('/api/owner/expense', $expense)->assertOk();
        $this->postJson('/api/owner/price', ['price' => 25000] + $price)->assertOk();
        $this->postJson('/api/owner/check', ['day' => $expense['day'], 'method' => 'cash', 'actual' => 17000, 'note' => 'Cek'])->assertOk();
        $this->postJson('/api/owner/cost', ['id' => DB::table('orders')->value('id'), 'amount' => 1, 'note' => 'Uji'])->assertConflict();
        DB::table('owner_costs')->where('kind', 'order')->update(['amount' => null]);
        $this->getJson($url)->assertJsonPath('profit', null);
        $this->postJson('/api/owner/cost', ['id' => DB::table('orders')->value('id'), 'amount' => 2000, 'note' => 'Uji'])->assertOk();
        $this->getJson($url)->assertOk()->assertJsonPath('checks.0.expected', 18000)->assertJsonPath('checks.0.actual', 17000)->assertJsonPath('net', 18000)->assertJsonPath('cost', 2000)->assertJsonPath('wasteTotal', 200)->assertJsonPath('profit', 10800);
    }

    public function test_counter_checkout_creates_nothing_before_payment_and_releases_on_receipt_handover(): void
    {
        config(['cafe.qr' => 'test-qr-key']);
        $admin = User::factory()->create();
        $admin->role = 'admin';
        $admin->save();
        $ingredient = DB::table('ingredients')->insertGetId(['name' => 'Kentang', 'unit' => 'g', 'stock' => 400]);
        DB::table('recipes')->insert(['product_id' => 6, 'ingredient_id' => $ingredient, 'amount' => 100]);
        $draft = [
            'table' => 1, 'total' => 18000, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original'], 'note' => 'Saus terpisah']],
        ];
        $this->postJson('/api/staff/orders', $draft)->assertUnauthorized();
        $this->actingAs($admin);
        $this->postJson('/api/staff/orders', $draft)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseHas('ingredients', ['id' => $ingredient, 'stock' => 400]);

        $tender = ['method' => 'cash', 'cash_received' => 20000];
        $this->postJson('/api/staff/orders', $draft + $tender)->assertConflict();
        $this->assertDatabaseCount('orders', 0);
        $shift = $this->postJson('/api/staff/shift', ['opening_cash' => 50000])->assertOk()->json('active.id');
        $this->postJson('/api/staff/shift', ['opening_cash' => 50000])->assertConflict();
        $order = $this->postJson('/api/staff/orders', $draft + $tender)->assertOk()->assertJsonPath('status', 'Menunggu nota')
            ->assertJsonPath('cash_received', 20000)->json();
        $this->postJson('/api/staff/orders', $draft + $tender)->assertOk()->assertJsonPath('id', $order['id']);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('shift_entries', 1);
        $this->getJson('/api/staff/overview')->assertOk()->assertJsonPath('entries.0.total', 18000)
            ->assertJsonPath('products.0.qty', 1)->assertJsonPath('products.0.id', 6);
        $this->getJson('/api/kitchen')->assertJsonCount(0, 'orders');

        $qr = $this->postJson('/api/orders', array_replace($draft, ['key' => (string) Str::uuid(), 'token' => app(TableAccess::class)->token(1)]))
            ->assertOk()->assertJsonPath('status', 'Menunggu pembayaran')->json();
        $this->getJson('/api/kitchen')->assertJsonCount(0, 'orders');
        $this->postJson('/api/staff/orders/'.$qr['id'].'/handover')->assertConflict();
        $this->postJson('/api/staff/orders/'.$order['id'].'/handover')->assertOk()->assertJsonPath('status', 'Diterima');
        $this->postJson('/api/staff/orders/'.$order['id'].'/handover')->assertOk()->assertJsonPath('status', 'Diterima');
        $this->assertDatabaseCount('activity', 3);
        $this->getJson('/api/kitchen')->assertJsonCount(1, 'orders')->assertJsonPath('orders.0.id', $order['id']);
        $this->postJson('/api/staff/orders/'.$order['id'].'/void', ['reason' => 'Uji void'])->assertOk();
        $this->getJson('/api/staff/overview')->assertJsonCount(0, 'products')->assertJsonCount(2, 'entries');
        $this->assertDatabaseHas('ingredients', ['id' => $ingredient, 'stock' => 400]);
        $result = $this->postJson('/api/staff/shift/'.$shift.'/close', ['counted_cash' => 50000])->assertOk()->json('history.0.summary');
        $this->assertSame(50000, json_decode($result, true)['expected_cash']);
    }

    public function test_member_deposit_loyalty_and_web_pickup(): void
    {
        $signup = $this->postJson('/api/session/register', ['name' => 'Member', 'phone' => '081234567890', 'password' => 'A-demo-password!'])->assertOk();
        $id = $signup->json('user.id');
        $this->getJson('/api/member')->assertJsonPath('account.balance', 0);
        $pickup = $this->postJson('/api/orders', [
            'online' => true, 'total' => 18000, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]],
        ])->assertOk()->json('id');
        $this->getJson('/api/member')->assertJsonPath('orders.0.id', $pickup);
        $admin = User::factory()->create();
        $admin->role = 'admin';
        $admin->save();
        $member = User::findOrFail($id);
        $this->postJson('/api/session/logout')->assertOk();
        $this->actingAs($admin);
        $this->postJson('/api/staff/orders/'.$pickup.'/payment', ['method' => 'deposit', 'total' => 18000])->assertConflict();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson('/api/operations/deposit/'.$id, ['amount' => 30000, 'method' => 'cash'])->assertOk();
        $this->postJson('/api/staff/orders/'.$pickup.'/payment', ['method' => 'deposit', 'total' => 18000])->assertOk();
        $this->postJson('/api/staff/members/search', ['query' => '+62 812-3456-7890'])->assertOk()
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.points', 1)->assertJsonMissingPath('data.0.email');
        $this->postJson('/api/session/logout')->assertOk();
        $this->actingAs($member);
        $this->getJson('/api/member')->assertJsonPath('account.balance', 12000)->assertJsonPath('account.points', 1);
        $this->postJson('/api/session/logout')->assertOk();
        $this->actingAs($admin);
        $this->postJson('/api/staff/orders/'.$pickup.'/void', ['reason' => 'Uji void deposit'])->assertOk();
        $this->postJson('/api/session/logout')->assertOk();
        $this->actingAs($member);
        $this->getJson('/api/member')->assertJsonPath('account.balance', 30000)->assertJsonPath('account.points', 0);
    }

    public function test_pager_remains_reserved_from_payment_until_pickup(): void
    {
        Storage::fake('local');
        $staff = User::factory()->create();
        $staff->role = 'admin';
        $staff->save();
        $this->actingAs($staff);
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $draft = ['key' => (string) Str::uuid(), 'total' => 18000, 'items' => [
            ['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']],
        ]];
        $path = '/api/staff/orders';
        $this->postJson($path, $draft + ['method' => 'cash', 'cash_received' => 1000])->assertUnprocessable();
        $this->postJson($path, $draft + ['method' => 'qris', 'confirmed' => true])->assertUnprocessable();
        $this->postJson($path, $draft + ['method' => 'card', 'confirmed' => false])->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
        $first = $this->postJson($path, $draft + ['method' => 'card', 'confirmed' => true, 'pager_number' => 3])->assertOk()->json();
        $second = array_replace($draft, ['key' => (string) Str::uuid()]) + ['method' => 'cash', 'cash_received' => 18000, 'pager_number' => 3];
        $this->postJson($path, $second)->assertConflict();
        $this->assertDatabaseCount('orders', 1);
        $this->postJson($path.'/'.$first['id'].'/handover')->assertOk();
        $this->getJson('/api/kitchen')->assertJsonPath('orders.0.pager_number', 3);
        foreach (['Diterima', 'Diracik'] as $status) {
            $this->patchJson('/api/staff/'.$first['id'], compact('status'))->assertOk();
        }
        $this->postJson($path, $second)->assertConflict();
        $this->patchJson('/api/staff/'.$first['id'], ['status' => 'Siap'])->assertOk();
        $this->postJson($path, $second)->assertOk();
    }

    public function test_cashier_enrolls_member_without_replacing_staff_session(): void
    {
        $account = ['name' => 'Member baru', 'phone' => '081355566677'];
        $this->postJson('/api/staff/members', $account)->assertUnauthorized();
        $cashier = User::factory()->create();
        $cashier->role = 'cashier';
        $cashier->save();
        $this->actingAs($cashier);
        $id = $this->postJson('/api/staff/members', $account)->assertOk()->json('member.id');
        $this->getJson('/api/session')->assertJsonPath('user.id', $cashier->id);
        $this->assertDatabaseHas('users', ['id' => $id, 'role' => 'member', 'phone' => '6281355566677']);
        $this->postJson('/api/staff/members/search', ['query' => 'Member baru'])->assertJsonPath('data.0.id', $id);
        $this->assertDatabaseHas('member_accounts', ['user_id' => $id, 'balance' => 0]);
        $this->postJson('/api/staff/members', $account)->assertUnprocessable();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson('/api/staff/orders', [
            'method' => 'cash', 'cash_received' => 18000,
            'table' => 3, 'member_id' => $id, 'total' => 18000, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]],
        ])->assertOk();
        $this->assertDatabaseHas('orders', ['member_id' => $id, 'desk' => 0]);
        $this->postJson('/api/session/logout')->assertOk();
        $this->postJson('/api/session/login', ['phone' => '+62 813-5556-6677'])->assertUnprocessable();
        $this->postJson('/api/session/login', ['phone' => '+62 813-5556-6677', 'password' => 'valid-member-passphrase'])->assertUnprocessable();
        $this->getJson('/api/session')->assertJsonPath('user', null);
        $this->postJson('/api/staff/members/search', ['query' => 'Member'])->assertUnauthorized();
    }

    public function test_counter_drinks_complete_on_payment_but_mixed_orders_go_to_kitchen(): void
    {
        $staff = User::factory()->create();
        $staff->role = 'cashier';
        $staff->save();
        $this->actingAs($staff);
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();

        $drink = ['id' => 0, 'qty' => 1, 'options' => ['Ukuran' => 'S', 'Susu' => 'Full cream', 'Es' => 'Normal', 'Gula' => '100%', 'Ekstra' => 'Tanpa']];
        $food = ['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']];
        $make = fn ($items, $total) => $this->postJson('/api/staff/orders', [
            'key' => (string) Str::uuid(), 'total' => $total, 'items' => $items, 'method' => 'cash', 'cash_received' => $total,
        ])->assertOk()->assertJsonPath('status', 'Menunggu nota')->json();
        $only = $make([$drink], 35000);
        $mixed = $make([$drink, $food], 53000);
        $this->getJson('/api/kitchen')->assertJsonCount(0, 'orders');
        $this->postJson('/api/staff/orders/'.$only['id'].'/handover')->assertOk();
        $this->postJson('/api/staff/orders/'.$mixed['id'].'/handover')->assertOk();
        $this->postJson('/api/status', ['receipt' => $only['receipt']])->assertJsonPath('status', 'Selesai');
        $this->getJson('/api/kitchen')->assertJsonCount(1, 'orders')->assertJsonPath('orders.0.id', $mixed['id'])
            ->assertJsonPath('orders.0.status','Diterima');
    }
}
