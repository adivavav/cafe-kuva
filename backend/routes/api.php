<?php

use App\Http\Controllers\MemberDirectoryController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\OwnerController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\QrisController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\ShiftController;
use App\Http\Controllers\StaffController;
use App\Http\Middleware\RequireStaff;
use Illuminate\Support\Facades\Route;

Route::post('menu', MenuController::class);
Route::post('status', [OrderController::class, 'status'])->middleware('throttle:120,1');

Route::middleware(['web', 'auth.session'])->group(function () {
    Route::get('session', [SessionController::class, 'show'])->middleware('throttle:120,1');
    Route::post('session/login', [SessionController::class, 'login'])->middleware('throttle:8,1,cafe-login:');
    Route::post('session/register', [SessionController::class, 'register'])->middleware('throttle:6,1,cafe-register:');
    Route::post('session/password', [SessionController::class, 'password'])->middleware('throttle:6,1');
    Route::post('session/logout', [SessionController::class, 'logout']);
    Route::middleware(['throttle:60,1', RequireStaff::class.':owner'])->prefix('owner')->group(function () {
        Route::get('report', [OwnerController::class, 'report']);
        Route::post('check', [OwnerController::class, 'check']);
        Route::post('cost', [OwnerController::class, 'cost']);
        Route::post('price', [OwnerController::class, 'price']);
        Route::post('expense', [OwnerController::class, 'expense']);
    });
    Route::get('member', [OperationsController::class, 'member']);
    Route::post('orders', [OrderController::class, 'store'])->middleware('throttle:60,1');

    Route::middleware(['throttle:180,1', RequireStaff::class.':owner,admin,cashier,kitchen'])->group(function () {
        Route::get('kitchen', [StaffController::class, 'kitchen']);
        Route::patch('staff/{id}', [StaffController::class, 'advance'])->whereNumber('id');
    });
    Route::middleware(['throttle:180,1', RequireStaff::class.':owner,admin,cashier'])->group(function () {
        Route::get('staff/qris', QrisController::class);
        Route::get('staff/shift', [ShiftController::class, 'index']);
        Route::post('staff/shift', [ShiftController::class, 'open']);
        Route::post('staff/shift/{id}/close', [ShiftController::class, 'close'])->whereNumber('id');
        Route::get('staff/orders/{id}/receipt', [StaffController::class, 'receipt'])->whereNumber('id');
        Route::get('staff', [StaffController::class, 'index']);
        Route::post('staff/orders', [OrderController::class, 'storeAtCounter']);
        Route::post('staff/orders/{id}/payment', [StaffController::class, 'pay'])->whereNumber('id');
        Route::post('staff/orders/{id}/handover', [StaffController::class, 'handReceipt'])->whereNumber('id');
        Route::post('staff/orders/{id}/cancel', [StaffController::class, 'cancel'])->whereNumber('id');
        Route::get('operations', [OperationsController::class, 'index']);
        Route::post('operations/table/{id}', [OperationsController::class, 'table'])->whereNumber('id');
        Route::post('staff/members/search', [MemberDirectoryController::class, 'search'])->middleware('throttle:90,1,cafe-member-search:');
        Route::post('staff/members', [SessionController::class, 'registerAtCounter'])->middleware('throttle:12,1,cafe-register-counter:');
        Route::post('operations/deposit/{id}', [OperationsController::class, 'deposit'])->whereNumber('id');
        Route::post('operations/cash', [OperationsController::class, 'cash']);
    });
    Route::middleware(['throttle:120,1', RequireStaff::class.':owner,admin'])->group(function () {
        Route::get('staff/overview', [ShiftController::class, 'overview']);
        Route::post('staff/qris', [QrisController::class, 'upload']);
        Route::post('staff/orders/{id}/void', [StaffController::class, 'void'])->whereNumber('id');
        Route::post('operations/ingredient', [OperationsController::class, 'ingredient']);
        Route::post('operations/stock', [OperationsController::class, 'stock']);
        Route::post('operations/recipe', [OperationsController::class, 'recipe']);
        Route::patch('staff/members/{id}/phone', [MemberDirectoryController::class, 'linkPhone'])->whereNumber('id');
        Route::post('operations/user', [OperationsController::class, 'user']);
    });
});


