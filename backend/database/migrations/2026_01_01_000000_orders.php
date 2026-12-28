<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up():void{
 Schema::create('orders',function(Blueprint $t){
 $t->id(); $t->uuid('request_key')->unique(); $t->string('receipt')->unique();
 $t->integer('desk'); $t->json('items'); $t->integer('total');
 $t->string('status')->default('Diterima'); $t->timestamp('created_at');
 });
 }
 public function down():void{Schema::dropIfExists('orders');}
};
