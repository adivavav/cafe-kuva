<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('cafe:staff {email} {--role=admin} {--bootstrap}', function () {
    $email = strtolower($this->argument('email'));
    $role = $this->option('role');
    if (! filter_var($email, FILTER_VALIDATE_EMAIL) || ! in_array($role, ['owner', 'admin', 'cashier', 'kitchen'], true) || User::where('email', $email)->exists()) {
        $this->error('Email atau peran tidak valid, atau email sudah digunakan.');

        return 1;
    }
    $bootstrap = $this->option('bootstrap');
    if ($bootstrap && User::whereIn('role', $role === 'owner' ? ['owner'] : ['admin', 'cashier', 'kitchen'])->exists()) {
        $this->error('Akun staf sudah tersedia. Tambahkan staf melalui dashboard atau gunakan mode interaktif.');

        return 1;
    }
    $password = $bootstrap ? Str::random(26) : $this->secret('Kata sandi (minimal 12 karakter)');
    if (! is_string($password) || strlen($password) < 12 || strlen($password) > 72) {
        $this->error('Panjang kata sandi harus 12–72 byte.');

        return 1;
    }
    $user = new User(['name' => ucfirst($role), 'email' => $email, 'password' => $password]);
    $user->role = $role;
    $user->save();
    if ($bootstrap) {
        if ($role === 'owner') {
            Storage::disk('local')->put('initial-owner.txt', 'Email: '.$email.PHP_EOL.'Kata sandi: '.$password.PHP_EOL);
            $this->info('Akun pemilik dibuat. Baca storage/app/private/initial-owner.txt secara lokal.');
            return 0;
        }
        Storage::disk('local')->put('initial-staff.txt', 'Email: '.$email.PHP_EOL.'Kata sandi: '.$password.PHP_EOL);
        $this->info('Akun pertama dibuat. Baca storage/app/private/initial-staff.txt secara lokal.');
    } else {
        $this->info('Akun staf dibuat.');
    }

    return 0;
});

