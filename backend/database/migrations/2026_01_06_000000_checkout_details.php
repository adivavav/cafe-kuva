<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('food_order')->default(false);
            $table->unsignedInteger('cash_received')->nullable();
            $table->unsignedSmallInteger('pager_number')->nullable();
            $table->unsignedSmallInteger('pager_slot')->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['pager_slot']);
            $table->dropColumn(['food_order', 'cash_received', 'pager_number', 'pager_slot']);
        });
    }
};
