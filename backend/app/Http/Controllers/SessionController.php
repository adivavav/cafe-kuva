<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\MemberPhone;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

final class SessionController extends Controller
{
    public function show(Request $request): array
    {
        return ['user' => $request->user()?->only('id', 'name', 'phone', 'role'), 'csrf' => csrf_token()];
    }

    public function login(Request $request): array
    {
        $input = $request->validate([
            'email' => 'required_without:phone|prohibits:phone|email|max:254',
            'phone' => 'required_without:email|prohibits:email|string|max:32',
            'password' => 'required|string|max:128',
        ]);
        $credentials = isset($input['phone'])
            ? ['phone' => MemberPhone::normalize($input['phone']), 'role' => 'member']
            : ['email' => strtolower($input['email']), fn ($query) => $query->whereIn('role', ['owner', 'admin', 'cashier', 'kitchen'])];
        abort_unless(Auth::attempt($credentials + ['password' => $input['password']]), 422, 'Identitas atau kata sandi salah.');
        $request->session()->regenerate();

        return $this->show($request);
    }

    public function register(Request $request): array
    {
        $user = $this->createMember($request);
        Auth::login($user);
        $request->session()->regenerate();

        return $this->show($request);
    }

    public function registerAtCounter(Request $request): array
    {
        $member = DB::transaction(function () use ($request) {
            $member = $this->createMember($request, atCounter: true);
            OperationsController::audit($request, 'member.created', (string) $member->id);

            return $member;
        });

        return ['member' => $member->only('id', 'name', 'phone') + ['points' => 0, 'balance' => 0]];
    }

    private function createMember(Request $request, bool $atCounter = false): User
    {
        $rules = ['name' => 'required|string|max:100', 'phone' => 'required|string|max:32'];
        if (! $atCounter) {
            $rules['password'] = ['required', 'string', 'max:72', Password::min(12)];
        }
        $data = $request->validate($rules);
        // Counter enrollment creates a loyalty record without issuing login credentials.
        $password = $atCounter ? Str::random(64) : $data['password'];
        abort_if(strlen($password) > 72, 422, 'Kata sandi terlalu panjang.');
        $phone = MemberPhone::normalize($data['phone']);
        try {
            return DB::transaction(function () use ($data, $phone, $password) {
                $user = new User(['name' => $data['name'], 'email' => Str::uuid().'@member.invalid', 'password' => $password]);
                $user->phone = $phone;
                $user->role = 'member';
                $user->save();
                DB::table('member_accounts')->insert(['user_id' => $user->id]);

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            abort(422, 'Nomor HP sudah terdaftar. Pilih akun member yang sudah ada.');
        }
    }

    public function password(Request $request): array
    {
        abort_unless($request->user(), 401);
        $data = $request->validate(['current' => 'required|string|current_password', 'password' => ['required', 'string', 'max:72', Password::min(12)]]);
        abort_if(strlen($data['password']) > 72, 422, 'Kata sandi terlalu panjang.');
        $request->user()->update(['password' => $data['password']]);
        Auth::logoutOtherDevices($data['password']);
        $request->session()->regenerate();

        return $this->show($request);
    }

    public function logout(Request $request): array
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->show($request);
    }
}

