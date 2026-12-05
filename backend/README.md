# Backend API - Sistem Informasi Layanan Antar-Jemput Kacamata

Backend RESTful API berbasis **Node.js**, **Express.js**, dan **MySQL** untuk aplikasi pelayanan servis dan penggantian lensa kacamata antar-jemput.

---

## 🛠️ Persyaratan Sistem
- **Node.js** (versi >= 24.22.1 Security Release / LTS, atau minimal 18.x)
- **MySQL** / **MariaDB** (melalui XAMPP, Laragon, atau MySQL Server standalone)
- **npm** (versi >= 11.19.1)

---

## 🚀 Panduan Instalasi & Menjalankan Server

### 1. Masuk ke Direktori Backend
```bash
cd backend
```

### 2. Pasang Dependencies
```bash
npm install
```

### 3. Konfigurasi Basis Data (MySQL)
1. Buka phpMyAdmin atau MySQL CLI.
2. Impor berkas SQL dari direktori:
   ```text
   backend/database/schema.sql
   ```
   *Skrip ini akan otomatis membuat basis data `db_kacamata`, tabel `users`, `layanan`, `detail_layanan`, serta akun default admin.*

### 4. Konfigurasi File Environment (.env)
Pastikan berkas `.env` sudah sesuai dengan pengaturan server MySQL lokal Anda:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=db_kacamata
DB_PORT=3306
JWT_SECRET=super_secret_jwt_kacamata_key_2026_universitas
JWT_EXPIRES_IN=24h
```

Untuk deployment Vercel yang memakai TiDB Cloud, set `DB_HOST`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME` di Environment Variables Vercel. Jika `DB_PORT` tidak disetel, backend memakai port TiDB `4000` dan TLS aktif otomatis; `DB_SSL=false` hanya untuk database lain yang memang tidak memakai TLS. Pengembangan lokal tetap memakai port MySQL `3306` secara default.

### 5. Jalankan Server
- **Mode Development (Hot-Reload dengan Nodemon):**
  ```bash
  npm run dev
  ```
- **Mode Produksi:**
  ```bash
  npm start
  ```

Server akan aktif di: `http://localhost:5000`

Endpoint API menunggu koneksi dan inisialisasi skema database selesai sebelum diproses. Jika database tidak tersedia atau migrasi skema gagal, endpoint `/api/*` mengembalikan HTTP 503; periksa koneksi MySQL dan jalankan impor skema sebelum mencoba kembali. Endpoint `/api/health` hanya memeriksa bahwa proses API aktif.

### 6. Pembayaran Midtrans Sandbox (Opsional)

Mode default adalah `PAYMENT_MODE=demo`; konfirmasi demo tidak membuktikan pembayaran nyata. Untuk menguji Midtrans Sandbox, isi environment backend (atau root `.env` jika menggunakan Docker Compose) dengan:

```env
PAYMENT_MODE=midtrans-sandbox
MIDTRANS_SERVER_KEY=SB-Mid-server-...
FRONTEND_URL=http://localhost:3000
```

Gunakan **Server Key Sandbox** dari dashboard Midtrans, jangan pernah mengirim/commit key, dan jangan gunakan key produksi. Dengan Docker, jalankan `docker compose up --build -d backend`. Daftarkan URL webhook HTTPS yang bisa diakses publik pada dashboard Sandbox:

```text
https://<alamat-tunnel>/api/payments/midtrans/notification
```

Endpoint checkout membuat sesi Snap dengan QRIS saja. Status pembayaran hanya diubah oleh webhook yang signature-nya valid dan statusnya telah diperiksa kembali ke Midtrans. Konfirmasi manual demo dinonaktifkan saat mode Sandbox maupun produksi. COD tetap hanya skenario demo; Sandbox bukan transaksi produksi.

Integrasi produksi tersedia melalui checkout QRIS dinamis Midtrans. Aktivasi memerlukan merchant yang sudah disetujui, domain publik HTTPS, webhook produksi di `/api/payments/midtrans/notification`, `NODE_ENV=production`, `PAYMENT_MODE=midtrans-production`, `PAYMENT_ENABLE_LIVE=true`, serta `MIDTRANS_PRODUCTION_SERVER_KEY` yang disimpan di secret manager. Backend membuat QRIS sesuai nominal tagihan dan status lunas hanya diperbarui setelah notifikasi tervalidasi dan status transaksi diperiksa kembali ke Midtrans. Siapkan deployment production yang diamankan (database user non-root, secret JWT kuat, CORS terbatas, TLS, backup, monitoring). Jangan menaruh key produksi di repo atau Docker Compose lokal; uji Sandbox dan tinjau kesiapan operasional sebelum aktivasi.

---

## 🔑 Akun Default untuk Pengujian (3 Role RBAC)

| Peran | Email / Nama | Password / No. WA | Keterangan |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@optik.com` | `admin123` | Hak akses penuh, kelola biaya, teknisi & kurir |
| **Pelanggan 1** | `bahrul@gmail.com` | `password123` | Pelanggan terdaftar dengan riwayat pesanan |
| **Pelanggan 2** | `siti.rahma@gmail.com` | `password123` | Pelanggan dengan pesanan aktif sedang diantar |
| **Kurir Lapangan** | `kurir@gmail.com` | `kurir123` | Petugas kurir logistik antar-jemput & kasir COD/QRIS |

---

## 🗄️ Struktur Basis Data Relasional (`db_kacamata`)

1. `users` — Data akun pengguna & 3 role (`pelanggan`, `admin`, `kurir`).
2. `kurir` — Master armada driver optik internal (nama, no. telepon, plat nomor, kendaraan, status aktif, koordinat GPS).
3. `layanan` — Transaksi layanan servis, status operasional, foto kacamata/resep, total biaya, status pembayaran, dan data penugasan kurir.
4. `detail_layanan` — Rincian teknis kacamata (jenis frame, detail ukuran minus/silinder, catatan pelanggan).
5. `pembayaran` — Pencatatan transaksi demo atau checkout Midtrans Sandbox; tidak ada integrasi produksi.
6. `riwayat_status_layanan` — Audit trail log histori setiap perubahan status dan koordinat kurir.

---

## 📡 Daftar Endpoint API

### 1. Autentikasi (`/api/auth`)
- `POST /api/auth/register` - Mendaftarkan pelanggan baru
  - Body: `{ "nama", "email", "password", "no_telepon" }`
- `POST /api/auth/login` - Masuk dan mendapatkan JWT Token
  - Body: `{ "email", "password" }`
- `GET /api/auth/me` - Mendapatkan data akun yang sedang login *(Header: `Authorization: Bearer <token>`)*

### 2. Layanan Antar-Jemput (`/api/layanan`) *(Perlu Auth)*
- `GET /api/layanan` - Menampilkan daftar layanan (Admin/Kurir melihat semua, Pelanggan melihat miliknya)
- `GET /api/layanan/:id` - Detail spesifik pengajuan layanan
- `POST /api/layanan` - Mengajukan pesanan antar-jemput baru
  - Body: `{ "jenis_layanan", "keluhan", "alamat", "tanggal_jemput", "jam_jemput", "jenis_kacamata", "detail_perbaikan", "keterangan", "foto_kacamata", "foto_resep" }`
- `PUT /api/layanan/:id/status` - Memperbarui status pengerjaan, biaya, & kurir *(Staff Auth: Admin & Kurir)*
  - Transisi wajib berurutan: `pengajuan` → `dijadwalkan` → `diambil` → `diproses` → `diantar` → `selesai`; lompatan ditolak dengan HTTP 409.
  - Transisi status dan catatan audit disimpan dalam satu transaksi. Detail layanan mengembalikan `riwayat_status`.
- `POST /api/layanan/:id/pembayaran` - Mode `demo`: membuat transaksi simulasi; mode Midtrans: membuat checkout QRIS (dinamis untuk produksi).
- `POST /api/layanan/:id/pembayaran/konfirmasi` - Menandai tagihan demo lunas; ditolak pada mode sandbox.
- `GET /api/payments/config` - Mengembalikan mode pembayaran aktif tanpa mengekspos kredensial.
- `POST /api/payments/midtrans/notification` - Webhook publik Midtrans; memvalidasi signature dan memeriksa status transaksi ke Midtrans sebelum memperbarui pembayaran.
- `GET /api/layanan/:id/tracking` - Mengambil lokasi tersimpan dan estimasi demo; bukan aliran GPS langsung/kontinu.
- `PUT /api/layanan/:id/tracking` - Menyimpan snapshot koordinat & status perjalanan yang dikirim staff *(Admin/Kurir)*. Koordinat fallback di UI dapat berupa data contoh.
- `POST /api/layanan/reset-urutan` - Merapikan nomor urut ID pesanan mulai dari #1 *(Khusus Admin)*
- `DELETE /api/layanan/:id` - Membatalkan / menghapus layanan

### 3. Detail Layanan (`/api/detail-layanan`) *(Perlu Auth)*
- `GET /api/detail-layanan/layanan/:layanan_id` - Menampilkan detail kacamata pada layanan
- `GET /api/detail-layanan/:id` - Mengambil detail kacamata berdasarkan ID
- `POST /api/detail-layanan` - Menambahkan detail baru ke layanan
- `PUT /api/detail-layanan/:id` - Memperbarui rincian detail kacamata
- `DELETE /api/detail-layanan/:id` - Menghapus detail kacamata
