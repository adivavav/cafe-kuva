<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MerchantImageTest extends TestCase
{
    use RefreshDatabase;

    public function test_cloud_image_is_private_and_survives_local_storage_reset(): void
    {
        config(['cafe.qris_database' => true]);
        Storage::fake('local');
        $url = '/api/staff/qris';
        $this->getJson($url)->assertUnauthorized();
        $cashier = User::factory()->create(['role' => 'cashier']);
        $this->actingAs($cashier)->getJson($url)->assertNotFound();
        $this->postJson($url, [])->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->postJson($url, ['image' => UploadedFile::fake()->create('text.png', 1, 'text/plain')])->assertUnprocessable();
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
        for ($i = 0; $i < 2; $i++) {
            $this->postJson($url, ['image' => UploadedFile::fake()->createWithContent('test.png', $png)])->assertOk();
        }
        $this->assertDatabaseCount('merchant_images', 1);
        Storage::disk('local')->assertMissing('merchant-qris.png');
        Storage::fake('local');
        $this->actingAs($cashier)->get($url)->assertOk()->assertHeader('Content-Type', 'image/png')->assertContent($png);
    }
}
