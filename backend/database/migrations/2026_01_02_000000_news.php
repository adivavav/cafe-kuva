<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
public function up():void{Schema::create('subscribers',function(Blueprint $t){$t->string('email')->primary();$t->timestamp('created_at');});}
public function down():void{Schema::dropIfExists('subscribers');}
};
