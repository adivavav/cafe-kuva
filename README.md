# Cafe Kuva

![Portofolio Cafe Kuva dengan dashboard pemilik, kasir dan menu digital pelanggan](./Web-Development-Kuva-HD.jpg)

**Cafe Kuva** menghubungkan pesanan pelanggan, kasir, dapur, dan laporan pemilik dalam satu aplikasi web. Pelanggan memindai QR di meja, memilih menu lewat ponsel, lalu membayar di kasir. Staf bisa menerima pesanan langsung dari konter.

Poster menggunakan tangkapan layar aplikasi dengan data transaksi simulasi.

[Buka menu Cafe Kuva](https://cafe-kuva.vercel.app/) · [Panel staf](https://cafe-kuva.vercel.app/staf) · [Dashboard pemilik](https://cafe-kuva.vercel.app/owner)

Proyek ini digunakan untuk demonstrasi pribadi. Akses staf dan pemilik memerlukan akun. Hindari memasukkan data pribadi atau melakukan pembayaran sungguhan.

## Tampilan dan fitur

| Pengguna | Halaman | Yang bisa dilakukan |
| --- | --- | --- |
| Pelanggan | `/` | Menelusuri 15 menu dalam lima kategori, melihat perubahan topping, menyesuaikan pesanan, dan memantau status dalam bahasa Indonesia atau Inggris. |
| Kasir | `/staf` | Membuka shift, memasukkan pesanan, mencari member lewat nama atau nomor HP, mencatat pembayaran, dan mencetak struk. |
| Dapur | `/kitchen` | Melihat antrean, memperbarui tahap persiapan, dan menandai pesanan yang sudah diambil. |
| Admin | `/staf` | Mengatur QR meja, resep, stok, bahan terbuang, kas, akun staf, dan riwayat aktivitas. |
| Pemilik | `/owner` | Memantau penjualan, menu terlaris, biaya, dan estimasi laba per periode. Laporan bisa diunduh sebagai Excel atau CSV, serta dicetak ke PDF. |

## Alur transaksi

1. Pesanan QR muncul di antrean kasir dengan status **Menunggu pembayaran**. Stok belum berkurang dan dapur belum menerima pesanan. Untuk pesanan langsung, kasir memilih produk di **Pesanan baru**.
2. Setelah pembayaran dikonfirmasi, sistem mencatat transaksi dan mengurangi stok sesuai resep dasar. Jika stok tidak cukup, pencatatan pembayaran dibatalkan. Poin member bertambah satu untuk setiap Rp10.000 pada transaksi lunas.
3. Kasir menyerahkan struk dan memilih **Nota diserahkan**. Pesanan minuman saja langsung selesai. Pesanan yang berisi makanan masuk dapur. Pelanggan dapat mengambilnya di konter saat siap.
4. Void sebelum produksi mengembalikan stok. Setelah produksi dimulai, biaya bahan yang sudah terpakai tetap masuk laporan. Jika HPP belum lengkap, aplikasi menunda perhitungan laba.

## Teknologi

- [Frontend](./frontend) memakai Next.js, React, JSX, TypeScript, Tailwind CSS, dan GSAP.
- [Backend](./backend) memakai Laravel dan SQLite untuk pengembangan lokal. Next.js meneruskan permintaan `/api` ke Laravel.
- [Katalog menu](./backend/config/menu.php) memuat produk, harga, dan opsi. Urutan ID produk terhubung dengan aset di [frontend/public](./frontend/public).

## Menjalankan proyek secara lokal

Siapkan Git, PHP 8.4 dengan ekstensi PDO SQLite, Composer, Node.js 22 LTS, dan npm. Perintah PowerShell berikut ditujukan untuk instalasi baru.

### 1. Siapkan Laravel dan akun lokal

```powershell
git clone https://github.com/adivavav/cafe-kuva.git
Set-Location cafe-kuva/backend
composer install
Copy-Item .env.example .env
New-Item -ItemType File database/database.sqlite
php artisan key:generate
php -r "echo 'QR_KEY='.bin2hex(random_bytes(32)).PHP_EOL;" | Add-Content .env -Encoding ascii
php artisan migrate
php artisan cafe:staff admin@example.test --role=admin
php artisan cafe:staff owner@example.test --role=owner
php -S 127.0.0.1:8321 -t public
```

Setiap perintah pembuatan akun meminta kata sandi tersendiri. Simpan kunci dan kata sandi secara privat. Jangan menimpa `.env` atau mengganti kunci instalasi aktif karena kode QR yang sudah dicetak bisa menjadi tidak berlaku.

### 2. Jalankan Next.js

Buka terminal kedua dari folder utama `cafe-kuva`.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Buka [menu](http://127.0.0.1:3216/), [panel staf](http://127.0.0.1:3216/staf), atau [dashboard pemilik](http://127.0.0.1:3216/owner). Untuk mencoba alur pelanggan, masuk sebagai admin, buka **Shift kasir**, masukkan modal awal, lalu pilih **QR meja** dan buka salah satu kode. Isi stok dan resep di **Operasional** untuk mencoba pengurangan bahan.

## Pengujian

Dari folder utama proyek, jalankan tes Laravel dengan database SQLite sementara. Untuk pengujian antarmuka, jalankan kedua server lokal dan siapkan Google Chrome. Skrip browser memakai data simulasi untuk sesi dan transaksi.

```powershell
Set-Location backend
php artisan test
Set-Location ../frontend
node tests/menu-mobile-flow.cjs
node tests/one-flow-ui.cjs
node tests/staff-clarity.cjs
node tests/owner-flow.cjs
```

## Batas integrasi dan penerapan

- QRIS statis dan kartu EDC memerlukan konfirmasi kasir dari aplikasi merchant atau terminal. Pengembalian dana eksternal dilakukan melalui penyedia pembayaran.
- GrabFood, GoFood, dan ShopeeFood tersedia sebagai sumber pesanan yang dicatat manual. Staf memanggil pager fisik melalui pemancarnya.
- Untuk pemakaian dari HP pelanggan, gunakan domain HTTPS yang dapat dijangkau perangkat. Cetak QR dari domain final. Alamat lokal hanya berlaku di perangkat yang menjalankan server.
- Gunakan server PHP produksi dengan document root `backend/public`, `APP_ENV=production`, dan `APP_DEBUG=false`. Jalankan build Next.js sebelum memulai layanan produksi. Jangan membuka server pengembangan ke internet.
