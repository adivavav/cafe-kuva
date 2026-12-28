<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TableAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class CafeWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function loginAs(string $role): void
    {
        $this->actingAs(User::factory()->create(['role' => $role]));
    }

    private function draft(): array
    {
        config(['cafe.qr' => 'fixture']);

        return ['table' => 1, 'token' => app(TableAccess::class)->token(1), 'total' => 18000, 'key' => (string) Str::uuid(),
            'items' => [['id' => 6, 'qty' => 1, 'options' => ['Porsi' => 'Reguler', 'Saus' => 'Tomat', 'Bumbu' => 'Original']]]];
    }

    public function test_role_boundaries_and_private_reports(): void
    {
        $endpoints = [
            '/api/owner/report' => ['owner'],
            '/api/operations' => ['owner', 'admin', 'cashier'],
            '/api/staff' => ['owner', 'admin', 'cashier'],
            '/api/staff/overview' => ['owner', 'admin'],
            '/api/kitchen' => ['owner', 'admin', 'cashier', 'kitchen'],
        ];
        config(['cafe.qr' => 'fixture']);
        foreach ($endpoints as $path => $roles) {
            $this->getJson($path)->assertUnauthorized();
        }
        foreach (['owner', 'admin', 'cashier', 'kitchen', 'member'] as $role) {
            $this->loginAs($role);
            foreach ($endpoints as $path => $roles) {
                $report = $path === '/api/owner/report';
                $response = $this->getJson($path.($report ? '?from=2026-01-01&to=2026-01-01' : ''));
                $allowed = in_array($role, $roles, true);
                $response->assertStatus($allowed ? 200 : 403);
                if ($report && $allowed) {
                    $this->assertStringContainsString('no-store', $response->headers->get('cache-control'));
                }
            }
            if ($role !== 'owner') {
                foreach (['price', 'check', 'cost', 'expense'] as $action) {
                    $this->postJson('/api/owner/'.$action)->assertForbidden();
                }
            }
            if (! in_array($role, ['admin', 'owner'])) {
                foreach (['operations/user', 'operations/recipe', 'operations/stock', 'staff/qris', 'staff/orders/1/void'] as $path) {
                    $this->postJson('/api/'.$path)->assertForbidden();
                }
            }
        }
    }

    public function test_invalid_orders_leave_database_unchanged(): void
    {
        $draft = $this->draft();
        $item = $draft['items'][0];
        foreach ([['qty' => 0], ['qty' => 21], ['note' => str_repeat('a', 161)], ['id' => 999], ['options' => []], ['options' => ['Porsi' => 'Reguler', 'Saus' => 'unknown', 'Bumbu' => 'Original']]] as $change) {
            $this->postJson('/api/orders', ['items' => [$change + $item]] + $draft)->assertUnprocessable();
        }
        foreach ([['items' => []], ['items' => array_fill(0, 31, $item)], ['total' => 17000], ['key' => 'invalid']] as $change) {
            $this->postJson('/api/orders', $change + $draft)->assertUnprocessable();
        }
        $this->postJson('/api/orders', ['table' => 2] + $draft)->assertForbidden();
        DB::table('cafe_tables')->where('id', 1)->update(['state' => 'closed']);
        $this->postJson('/api/orders', $draft)->assertConflict();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('stock_movements', 0);
    }

    public function test_stock_rollback_retry_and_cancel(): void
    {
        $draft = $this->draft();
        foreach (['A', 'B'] as $name) {
            $id = DB::table('ingredients')->insertGetId(['name' => $name, 'unit' => 'g', 'stock' => $name === 'A' ? 200 : 10]);
            DB::table('recipes')->insert(['product_id' => 6, 'ingredient_id' => $id, 'amount' => 100]);
        }
        $order = $this->postJson('/api/orders', $draft)->assertOk()->json('id');
        $this->postJson('/api/orders', $draft)->assertJsonPath('id', $order);
        $other = $this->postJson('/api/orders', $this->draft())->assertOk()->json('id');
        $this->loginAs('admin');
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $pay = ['method' => 'cash', 'cash_received' => 18000, 'total' => 18000];
        $this->postJson("/api/staff/orders/$other/payment", $pay)->assertConflict();
        $this->assertDatabaseHas('orders', ['id' => $other, 'paid_at' => null, 'stock_applied' => false]);
        $this->assertDatabaseCount('owner_costs', 0);
        $this->assertDatabaseCount('stock_movements', 0);
        $this->assertDatabaseHas('ingredients', ['name' => 'A', 'stock' => 200]);
        $this->postJson("/api/staff/orders/$order/cancel", ['reason' => 'Pelanggan batal'])->assertOk();
        $this->assertDatabaseCount('stock_movements', 0);
        $this->assertDatabaseCount('shift_entries', 0);
        DB::table('ingredients')->where('name', 'B')->update(['stock' => 200]);
        for ($i = 0; $i < 2; $i++) {
            $this->postJson("/api/staff/orders/$other/payment", $pay)->assertOk();
        }
        $this->assertDatabaseCount('stock_movements', 2);
        $this->postJson("/api/staff/orders/$other/void", ['reason' => 'Sebelum produksi'])->assertOk();
        // Cancelled orders are excluded from the set of reversible orders.
        $this->postJson("/api/staff/orders/$order/cancel", ['reason' => 'Pelanggan batal'])->assertNotFound();
        $this->assertDatabaseCount('stock_movements', 4);
        $this->assertSame(400, (int) DB::table('ingredients')->sum('stock'));
        $this->assertDatabaseCount('shift_entries', 2);
        $this->assertDatabaseHas('shift_entries', ['kind' => 'sale', 'amount' => 18000]);
        $this->assertDatabaseHas('shift_entries', ['kind' => 'refund', 'amount' => -18000]);
    }

    public function test_counter_payment_failure_has_no_side_effects(): void
    {
        $this->loginAs('cashier');
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $draft = $this->draft();
        foreach ([['method' => 'cash', 'cash_received' => 17999], ['method' => 'qris', 'confirmed' => false], ['method' => 'card', 'confirmed' => false], ['method' => 'deposit']] as $payment) {
            $this->postJson('/api/staff/orders', $draft + $payment)->assertUnprocessable();
        }
        foreach (['orders', 'shift_entries', 'stock_movements', 'owner_costs'] as $table) {
            $this->assertDatabaseCount($table, 0);
        }
    }

    public function test_stale_kitchen_action_does_not_skip_a_stage(): void
    {
        $id = $this->postJson('/api/orders', $this->draft())->assertOk()->json('id');
        $this->loginAs('cashier');
        $this->patchJson("/api/staff/$id", ['status' => 'Diterima'])->assertConflict();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson("/api/staff/orders/$id/payment", ['method' => 'cash', 'cash_received' => 18000, 'total' => 18000])->assertOk();
        $this->patchJson("/api/staff/$id", ['status' => 'Diterima'])->assertConflict();
        $this->postJson("/api/staff/orders/$id/handover")->assertOk();
        $this->loginAs('kitchen');
        $this->patchJson("/api/staff/$id", ['status' => 'Diterima'])->assertOk();
        $this->patchJson("/api/staff/$id", ['status' => 'Diterima'])->assertConflict();
        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'Diracik']);
        $this->assertSame(1, DB::table('activity')->where('action', 'order.status')->count());
    }

    public function test_staff_session_exposes_only_profile_fields_and_logout_ends_access(): void
    {
        $staff = User::factory()->create(['role' => 'cashier', 'password' => 'Local-test-only-4829']);
        $this->postJson('/api/session/login', ['email' => $staff->email, 'password' => 'Local-test-only-4829'])
            ->assertOk()->assertJsonPath('user.role', 'cashier')
            ->assertJsonMissingPath('user.password')->assertJsonMissingPath('user.remember_token');
        $this->getJson('/api/staff/shift')->assertOk();
        $this->postJson('/api/session/logout')->assertOk();
        $this->getJson('/api/staff/shift')->assertUnauthorized();
    }

    public function test_report_boundaries_and_wib_midnight(): void
    {
        $this->loginAs('owner');
        $this->getJson('/api/owner/report?from=2026-01-02&to=2026-01-01')->assertUnprocessable();
        $this->getJson('/api/owner/report?from=2026-01-01&to=2027-01-02')->assertUnprocessable();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        foreach (['2026-05-01 16:59:59', '2026-05-01 17:00:00'] as $stamp) {
            $this->travelTo(Carbon::parse($stamp, 'UTC'));
            $this->postJson('/api/staff/orders', $this->draft() + ['method' => 'cash', 'cash_received' => 18000])->assertOk();
        }
        foreach (['2026-05-01', '2026-05-02'] as $date) {
            $this->getJson("/api/owner/report?from=$date&to=$date")->assertOk()->assertJsonPath('net', 18000)->assertJsonPath('count', 1)->assertJsonPath('profit', null);
        }
    }

    public function test_session_write_requires_csrf_when_web_middleware_is_active(): void
    {
        // Enable the CSRF check normally skipped by PHPUnit, retaining the test DB.
        $environment = $this->app['env'];
        try {
            $this->app['env'] = 'integration';
            $this->postJson('/api/session/logout')->assertStatus(419);
            $this->withSession(['_token' => 'local-form-token'])
                ->withHeader('X-CSRF-TOKEN', 'local-form-token')
                ->postJson('/api/session/logout')->assertOk();
        } finally {
            $this->app['env'] = $environment;
        }
    }

    public function test_qris_requires_an_image_at_counter(): void
    {
        Storage::fake('local');
        $this->loginAs('admin');
        $this->postJson('/api/staff/qris', ['image' => UploadedFile::fake()->create('notes.txt', 1, 'text/plain')])->assertUnprocessable();
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $draft = $this->draft() + ['method' => 'qris', 'confirmed' => true];
        $this->postJson('/api/staff/orders', $draft)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('shift_entries', 0);
        Storage::disk('local')->assertMissing('merchant-qris.png');
    }

    public function test_cash_reconciliation_keeps_non_cash_sales_out_of_drawer(): void
    {
        $this->loginAs('cashier');
        $id = $this->postJson('/api/staff/shift', ['opening_cash' => 50000])->assertOk()->json('active.id');
        $this->postJson('/api/operations/cash', ['kind' => 'in', 'amount' => 15000, 'reason' => 'Tambahan'])->assertOk();
        $this->postJson('/api/operations/cash', ['kind' => 'out', 'amount' => 5000, 'reason' => 'Pengeluaran'])->assertOk();
        $this->postJson('/api/staff/orders', $this->draft() + ['method' => 'card', 'confirmed' => true])->assertOk();
        $this->postJson('/api/staff/orders', $this->draft() + ['method' => 'cash', 'cash_received' => 20000])->assertOk();
        $closed = $this->postJson("/api/staff/shift/$id/close", ['counted_cash' => 77000])->assertOk();
        $summary = json_decode($closed->json('history.0.summary'), true);
        $this->assertSame(78000, $summary['expected_cash']);
        $this->assertSame(-1000, $summary['difference']);
        $this->postJson("/api/staff/shift/$id/close", ['counted_cash' => 77000])->assertConflict();
        $this->assertDatabaseCount('shift_entries', 4);
    }

    public function test_member_balance_failure_rolls_back_sale(): void
    {
        $this->loginAs('cashier');
        $member = $this->postJson('/api/staff/members', ['name' => 'QA', 'phone' => '081234567890'])->assertOk()->json('member.id');
        $this->postJson('/api/staff/shift', ['opening_cash' => 0])->assertOk();
        $this->postJson('/api/staff/orders', $this->draft() + ['member_id' => $member, 'method' => 'deposit'])->assertConflict();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('member_ledger', 0);
        $this->assertDatabaseCount('shift_entries', 0);
        $this->assertDatabaseHas('member_accounts', ['user_id' => $member, 'balance' => 0, 'points' => 0]);
    }
}
