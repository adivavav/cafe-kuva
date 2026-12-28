<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cashier_shifts', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('open_slot')->nullable()->unique();
            $table->foreignId('opened_by')->constrained('users');
            $table->foreignId('closed_by')->nullable()->constrained('users');
            $table->unsignedInteger('opening_cash');
            $table->unsignedInteger('counted_cash')->nullable();
            $table->json('summary')->nullable();
            $table->timestamp('opened_at');
            $table->timestamp('closed_at')->nullable();
        });
        Schema::create('shift_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shift_id')->constrained('cashier_shifts');
            $table->foreignId('actor_id')->constrained('users');
            $table->string('kind');
            $table->string('method');
            $table->integer('amount');
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shift_entries');
        Schema::dropIfExists('cashier_shifts');
    }
};
