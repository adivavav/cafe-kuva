<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->string('role')->default('member'));
        Schema::table('orders', function (Blueprint $t) {
            $t->foreignId('member_id')->nullable()->constrained('users');
            $t->string('external_ref')->nullable();
            $t->unique(['source', 'external_ref']);
            $t->boolean('stock_applied')->default(false);
        });
        Schema::create('cafe_tables', function (Blueprint $t) {
            $t->unsignedInteger('id')->primary();
            $t->string('label');
            $t->string('state')->default('open');
        });
        foreach (range(1, 12) as $id) {
            DB::table('cafe_tables')->insert(['id' => $id, 'label' => "Meja $id"]);
        }
        Schema::create('ingredients', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('unit');
            $t->integer('stock')->default(0);
        });
        Schema::create('recipes', function (Blueprint $t) {
            $t->unsignedInteger('product_id');
            $t->foreignId('ingredient_id')->constrained();
            $t->integer('amount');
            $t->primary(['product_id', 'ingredient_id']);
        });
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('ingredient_id')->constrained();
            $t->integer('amount');
            $t->string('kind');
            $t->string('note')->nullable();
            $t->unsignedBigInteger('order_id')->nullable();
            $t->unsignedBigInteger('actor_id')->nullable();
            $t->timestamp('created_at');
        });
        Schema::create('activity', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('actor_id')->nullable();
            $t->string('action');
            $t->string('subject');
            $t->string('reason')->nullable();
            $t->timestamp('created_at');
        });
        Schema::create('cash_movements', function (Blueprint $t) {
            $t->id();
            $t->integer('amount');
            $t->string('reason');
            $t->unsignedBigInteger('actor_id');
            $t->timestamp('created_at');
        });
        Schema::create('member_accounts', function (Blueprint $t) {
            $t->foreignId('user_id')->primary()->constrained();
            $t->integer('balance')->default(0);
            $t->integer('points')->default(0);
        });
        Schema::create('member_ledger', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->integer('balance_delta')->default(0);
            $t->integer('points_delta')->default(0);
            $t->string('action');
            $t->unsignedBigInteger('order_id')->nullable();
            $t->timestamp('created_at');
        });
    }

    public function down(): void
    {
        foreach (['member_ledger', 'member_accounts', 'cash_movements', 'activity', 'stock_movements', 'recipes', 'ingredients', 'cafe_tables'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('orders', function (Blueprint $t) {
            $t->dropUnique(['source', 'external_ref']);
            $t->dropConstrainedForeignId('member_id');
            $t->dropColumn(['external_ref', 'stock_applied']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('role'));
    }
};
