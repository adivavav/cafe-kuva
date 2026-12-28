<?php

namespace Tests\Acceptance;

use App\Models\User;
use App\Services\TableAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class OrderPolicyTest extends TestCase
{
    use RefreshDatabase;

    private function submitQr(): int
    {
        config(['cafe.qr' => 'fixture']);
        $this->travelTo(now()->setTime(10, 0));
        $id = DB::table('ingredients')->insertGetId(['name' => 'Kentang', 'unit' => 'g', 'stock' => 400]);
        DB::table('recipes')->insert(['ingredient_id' => $id, 'product_id' => 6, 'amount' => 100]);
        $this->actingAs(User::factory()->create(['role' => 'owner']));
        $this->postJson('/api/owner/price', ['ingredient_id' => $id, 'price' => 20000, 'quantity' => 1000, 'minimum' => 100])->assertOk();
        auth()->forgetGuards();

        return $this->postJson('/api/orders', ['table' => 1, 'token' => app(TableAccess::class)->token(1), 'total' => 18000, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]]])->assertOk()->json('id');
    }

    public function test_unpaid_qr_should_keep_stock_and_stay_out_of_kitchen(): void
    {
        $id = $this->submitQr();
        $this->assertDatabaseHas('orders', ['id' => $id, 'paid_at' => null]);
        $this->actingAs(User::factory()->create(['role' => 'kitchen']));
        $orders = $this->getJson('/api/kitchen')->assertOk()->json('orders');
        $this->assertSame(['stock' => 400, 'queued' => false], ['stock' => (int) DB::table('ingredients')->value('stock'), 'queued' => in_array($id, array_column($orders, 'id'), true)]);
    }

    public function test_void_next_day_books_cost_once_on_void_date(): void
    {
        $id = $this->submitQr();
        $day = now('Asia/Jakarta')->toDateString();
        $this->actingAs(User::factory()->create(['role' => 'owner']));
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson("/api/staff/orders/$id/payment", ['method' => 'card', 'confirmed' => true, 'total' => 18000])->assertOk();
        $this->postJson("/api/staff/orders/$id/handover")->assertOk();
        $this->patchJson("/api/staff/$id", ['status' => 'Diterima'])->assertOk();
        $this->travel(1)->days();
        $next = now('Asia/Jakarta')->toDateString();
        $this->postJson("/api/staff/orders/$id/void", ['reason' => 'Uji beda hari'])->assertOk();
        $this->getJson("/api/owner/report?from=$day&to=$day")->assertJsonPath('profit', 0);
        $this->getJson("/api/owner/report?from=$next&to=$next")->assertJsonPath('profit', -2000);
        $this->getJson("/api/owner/report?from=$day&to=$next")->assertJsonPath('profit', -2000);
    }

    public function test_void_after_completion_should_preserve_consumed_cost_in_profit(): void
    {
        $id = $this->submitQr();
        $day = now('Asia/Jakarta')->toDateString();
        $url = "/api/owner/report?from=$day&to=$day";
        $this->actingAs(User::factory()->create(['role' => 'owner']));
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson("/api/staff/orders/$id/payment", ['method' => 'cash', 'cash_received' => 18000, 'total' => 18000])->assertOk();
        $this->getJson('/api/kitchen')->assertJsonCount(0, 'orders');
        $this->postJson("/api/staff/orders/$id/handover")->assertOk();
        foreach (['Diterima', 'Diracik', 'Siap'] as $status) {
            $this->patchJson("/api/staff/$id", ['status' => $status])->assertOk();
        }
        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'Selesai']);
        $this->getJson($url)->assertOk()->assertJsonPath('profit', 16000);
        DB::table('ingredient_prices')->update(['price' => 35000]);
        $this->postJson("/api/staff/orders/$id/void", ['reason' => 'Uji pembatalan setelah selesai'])->assertOk();
        $this->assertDatabaseHas('ingredients', ['stock' => 300]);
        $this->getJson($url)->assertOk()->assertJsonPath('net', 0)->assertJsonPath('profit', -2000)
            ->assertJsonPath('wasteTotal', 2000)->assertJsonCount(1, 'waste');
        $this->postJson("/api/staff/orders/$id/void", ['reason' => 'Uji ulang'])->assertNotFound();
        $this->getJson($url)->assertJsonPath('profit', -2000);
    }
}
