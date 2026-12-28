<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ingredient_prices', function (Blueprint $t) {
            $t->foreignId('ingredient_id')->primary()->constrained();
            $t->unsignedInteger('price');
            $t->unsignedInteger('quantity');
            $t->unsignedInteger('minimum');
        });
        Schema::create('owner_costs', function (Blueprint $t) {
            $t->id();
            $t->string('kind');
            $t->unsignedBigInteger('reference');
            $t->bigInteger('amount')->nullable();
            $t->unique(['kind', 'reference']);
        });
        Schema::create('owner_expenses', function (Blueprint $t) {
            $t->id();
            $t->uuid('request_id')->unique();
            $t->date('day')->index();
            $t->string('category');
            $t->string('note');
            $t->unsignedInteger('amount');
            $t->foreignId('actor_id')->constrained('users');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('owner_expenses');
        Schema::dropIfExists('owner_costs');
        Schema::dropIfExists('ingredient_prices');
    }
};
