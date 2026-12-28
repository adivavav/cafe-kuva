<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('owner_checks', function (Blueprint $t) {
            $t->id();
            $t->date('day');
            $t->string('method');
            $t->bigInteger('actual');
            $t->string('note');
            $t->foreignId('actor_id')->constrained('users');
            $t->unique(['day', 'method']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('owner_checks');
    }
};
