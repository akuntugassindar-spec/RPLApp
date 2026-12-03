# OptikExpress - Sistem Informasi Layanan Antar-Jemput Kacamata

**OptikExpress** adalah aplikasi web layanan perbaikan dan penggantian lensa kacamata terintegrasi berbasis antar-jemput yang dirancang untuk mempermudah masyarakat merawat alat bantu penglihatan tanpa harus datang langsung ke toko optik fisik. Sistem ini menjembatani alur operasional antara pelanggan, teknisi laboratorium optik, dan armada kurir logistik lapangan secara terpusat.

---

## 🌐 Tautan Live Web & Repositori Proyek

Seluruh tautan resmi telah dikelompokkan pada folder khusus [link web/](link%20web/README.md):

| Kategori | Tautan Proyek | Keterangan |
| :--- | :--- | :--- |
| **Live Web App (Vercel)** | [https://optikexpress.vercel.app/](https://optikexpress.vercel.app/) | Aplikasi Web OptikExpress Live Production |
| **GitHub Repository** | [https://github.com/akuntugassindar-spec/RPLApp](https://github.com/akuntugassindar-spec/RPLApp) | Repositori Resmi Proyek `akuntugassindar-spec/RPLApp` |
| **GitHub Pages CI/CD Demo** | [https://akuntugassindar-spec.github.io/RPLApp/](https://akuntugassindar-spec.github.io/RPLApp/) | Deployment Live Otomatis GitHub Actions (PPT 1) |
| **Folder Tautan Khusus** | [📁 Buka Folder `link web/`](link%20web/README.md) | Berisi daftar lengkap seluruh tautan web & branch |

### Tautan Cabang Tugas Pertemuan 11:
- [Branch `p11_ci_cd`](https://github.com/akuntugassindar-spec/RPLApp/tree/p11_ci_cd) *(Praktik CI/CD 10 Langkah - PPT 1)*
- [Branch `p11_perbaikan-dan-verifikasi-proyek`](https://github.com/akuntugassindar-spec/RPLApp/tree/p11_perbaikan-dan-verifikasi-proyek) *(Perbaikan yang Terbukti & Verifikasi - PPT 2)*
- [Branch `v1.0_dev`](https://github.com/akuntugassindar-spec/RPLApp/tree/v1.0_dev) *(Development & Testing 200 UT)*
- [Branch `v1.1`](https://github.com/akuntugassindar-spec/RPLApp/tree/v1.1) *(Release Versi 1.1)*
- [Branch `V1.1`](https://github.com/akuntugassindar-spec/RPLApp/tree/V1.1) *(Alias Release V1.1)*
- [Branch `v1.0`](https://github.com/akuntugassindar-spec/RPLApp/tree/v1.0) *(Baseline Version 1.0)*

---


## Tech Stack

- **Backend:** Node.js v24 LTS (Express.js, `mysql2/promise`, BCrypt, JWT), MySQL 8.0 / MariaDB
- **Frontend:** React.js 18 (SPA, React Router v6, Axios, Leaflet OpenStreetMap, HTML Google Maps Embed)
- **Arsitektur:** Decoupled Monorepo, RESTful API, 3-Role RBAC, State Machine 6 Tahapan, Anti-IDOR Security
- **Pengujian Otomatis:** Node.js Native Test Runner (`node:test`, `node:assert/strict`) — 214 passing unit tests (100% lulus di 18 test suites)

---

## Prerequisites

Sebelum mulai, pastikan hal berikut sudah terpenuhi:

| Kebutuhan | Keterangan |
| :--- | :--- |
| **Docker Desktop** | Windows / macOS / Linux. Untuk Windows disarankan mengaktifkan backend **WSL 2**. |
| **Docker Compose v2** | Sudah termasuk di Docker Desktop. Cek dengan `docker compose version`. |
| **Node.js & npm** | Node.js v24.22.1 LTS atau minimal 18.x. Cek dengan `node -v` dan `npm -v`. |
| **MySQL / MariaDB** | Melalui Docker (port `3306`) atau instalasi lokal (XAMPP / Laragon). |
| **Port bebas** | Port `3000`, `5000`, dan `3306` tidak dipakai aplikasi lain. |
| **Koneksi internet** | Diperlukan saat build pertama (download image + dependency). |

> **Catatan untuk pengguna Windows:** seluruh perintah di panduan ini dijalankan di **PowerShell** atau **Git Bash**. Kalau memakai CMD, perintah `cp` diganti `copy`.

---

## Quick Start (Docker) - Cara Termudah & Disarankan

Cara ini **tidak perlu** mengonfigurasi database MySQL atau Node.js secara manual. Semua service sudah dibungkus di dalam Docker Compose.

### 1. Kloning Repositori & Masuk ke Folder Project (Fresh Clone)

```bash
git clone https://github.com/akuntugassindar-spec/RPLApp.git
cd RPLApp
```

### 2. Buat File `.env`

File `.env` menyimpan konfigurasi database dan keamanan. Template-nya sudah tersedia di `backend/.env.example`.

```bash
cp backend/.env.example backend/.env
```

Lalu buka `backend/.env` dan isi nilainya:

```dotenv
# Server
PORT=5000

# MySQL
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=db_kacamata
DB_PORT=3306

# Keamanan Backend
JWT_SECRET=super_secret_jwt_kacamata_key_2026_universitas_rpl
JWT_EXPIRES_IN=24h
```

**Generate `JWT_SECRET`** (wajib, minimal 32 karakter):

```bash
# Linux / macOS / Git Bash
openssl rand -base64 32
```

```powershell
# Windows PowerShell
$b = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
[Convert]::ToBase64String($b)
```

Copy hasilnya ke baris `JWT_SECRET=` pada file `backend/.env`.

> **Penting:** jangan pakai `echo "JWT_SECRET=..." > .env`. Tanda `>` akan **menimpa seluruh isi** `.env`. Kalau mau menambah lewat terminal, pakai `>>` (append) atau edit manual dengan text editor.

### 3. Build & Run

```bash
# Build semua image + start containers di background
docker compose up --build -d
```

> **Build pertama memakan waktu 2–5 menit** (download image MySQL & Node, `npm install`). Ini normal. Build berikutnya jauh lebih cepat karena cache.

### 4. Verifikasi Semua Service Jalan

Tunggu ±20 detik setelah build selesai, lalu cek:

```bash
docker compose ps
```

Semua service harus berstatus **`Up`** (dan `db` harus **`Up (healthy)`**):

```
NAME                SERVICE    STATUS
kacamata-mysql      db         Up (healthy)   0.0.0.0:3306->3306/tcp
kacamata-backend    backend    Up             0.0.0.0:5000->5000/tcp
kacamata-frontend   frontend   Up             0.0.0.0:3000->80/tcp
```

Cek health endpoint backend:

```bash
curl http://localhost:5000/api/health
```

Harus membalas:

```json
{ "status": "UP", "timestamp": "2026-10-25T..." }
```

> Kalau ada service yang **`Exit`** atau **`Restarting`**, cek log-nya: `docker compose logs backend` (atau ganti `backend` dengan nama service lain).

### 5. Menjalankan Unit Test

Unit test dijalankan terpisah dari proses start aplikasi menggunakan Node.js Native Test Runner (`node:test`).

```bash
# Backend - dari dalam container (tidak perlu install Node.js di mesin lokal)
docker compose exec backend npm test

# Backend - alternatif lokal (dengan Node.js terpasang)
cd backend && npm test
```

**Yang diharapkan saat suite lulus:**

Seluruh 18 test suites dan 214 test cases mencetak status centang hijau dan rekap passing:

```
ℹ tests 214
ℹ suites 18
ℹ pass 214
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

> Kegagalan pengujian ditandai baris `FAIL` dan exit code bukan nol.

### 6. Akses Aplikasi & Login

Buka browser:

```
http://localhost:3000
```

Saat pertama kali dijalankan, backend **otomatis membuat tabel database relasional 3NF (`schema.sql`)** dan **otomatis mengisi akun demo (auto-seed)**. Jadi kamu bisa langsung login tanpa setup database manual.

**Akun demo yang tersedia** — kata sandi berbeda menurut peran:

| Email | Role | Password | Deskripsi Akses |
| :--- | :--- | :--- | :--- |
| `admin@optik.com` | `admin` | `admin123` | Administrator Optik (Manajemen pesanan, penetapan biaya, & penugasan kurir) |
| `pelanggan@gmail.com` | `pelanggan` | `password123` | Pelanggan Utama (Pemesanan layanan, upload resep, melihat lokasi tersimpan/simulasi kurir, & simulasi pembayaran) |
| `bahrul@gmail.com` | `pelanggan` | `password123` | Pelanggan Demo (Riwayat servis kacamata frame patah) |
| `kurir@gmail.com` | `kurir` | `kurir123` | Kurir Logistik Lapangan (Operasional jemput/antar, kirim snapshot GPS atas tindakan kurir, & simulasi kasir) |

> Gunakan akun `admin@optik.com` untuk akses panel admin, `kurir@gmail.com` untuk akses dashboard kurir, dan `pelanggan@gmail.com` untuk mencoba alur pelanggan.

### 7. Stop & Cleanup

```bash
# Stop semua service (data database TETAP tersimpan di Docker Volume)
docker compose down

# Stop + hapus volume (data DB dan akun akan di-seed ulang saat start berikutnya)
docker compose down -v
```

---

## Troubleshooting

| Masalah | Penyebab | Solusi |
| :--- | :--- | :--- |
| `port is already allocated` | Port 3000/5000/3306 dipakai proses lain (misal Apache/MySQL XAMPP) | Matikan aplikasi lokal tersebut, atau sesuaikan pemetaan port kiri di `docker-compose.yml`. |
| `[Database Error] Gagal terhubung ke MySQL` | Service MySQL belum siap menerima koneksi saat backend menyala | Tunggu 10–15 detik hingga MySQL melewati status health check, atau jalankan `docker compose restart backend`. |
| `JWT_SECRET not set` | File `backend/.env` belum dibuat atau masih kosong | Salin dari `backend/.env.example` dan jalankan script generator `JWT_SECRET`. |
| Container backend `Restarting` terus | Kredensial database di `.env` berbeda dengan konfigurasi container | Samakan `DB_USER=root`, `DB_PASSWORD=root`, dan `DB_HOST=db` pada environment Docker Compose. |
| Halaman blank / `Failed to fetch` | Frontend belum selesai mengunduh dependencies atau proxy backend belum terhubung | Cek log frontend dengan `docker compose logs -f frontend`. |
| Perubahan kode tidak muncul | Cache browser atau container masih memakai image lama | Jalankan `docker compose up --build -d` untuk rebuild container. |
| Tidak bisa login dengan akun demo | Database belum ter-seed secara sempurna | Jalankan `docker compose down -v && docker compose up --build -d`. |

---

## Struktur Project

```
RPLApp/
├── backend/                        # Server RESTful API Node.js & Express.js
│   ├── config/                     # Konfigurasi koneksi MySQL pool (db.js)
│   ├── controllers/                # Logika bisnis (auth, layanan, detail, tracking)
│   ├── database/                   # DDL skema 6 tabel 3NF dan seed data (schema.sql)
│   ├── middleware/                 # Middleware JWT token & otorisasi RBAC 3 role
│   ├── routes/                     # Definisi endpoint API Express
│   ├── tests/                      # 214 unit tests (Native Node.js Test Runner)
│   ├── uploads/                    # Media fisik kacamata & foto resep dokter
│   ├── utils/                      # Helper QRIS Bank Indonesia (EMVCo/CRC16) & Geocoding
│   ├── Dockerfile                  # Container backend Node.js
│   ├── package.json
│   └── server.js                   # Entry point Express.js
├── frontend/                       # Client Single Page Application React.js 18
│   ├── public/                     # Template HTML, favicon, & manifest.json
│   ├── src/
│   │   ├── api/                    # Konfigurasi Axios HTTP Client & interceptor token
│   │   ├── components/             # LiveMapKurir, Navbar, SuccessOverlay, LiveMapTracker
│   │   ├── context/                # AuthContext (state sesi login global)
│   │   ├── pages/                  # Halaman aplikasi per modul domain bisnis:
│   │   │   ├── admin/              # Panel Admin, detail verifikasi, & penetapan biaya
│   │   │   ├── detail_layanan/     # Detail teknis lensa & lokasi tersimpan/simulasi kurir
│   │   │   ├── kurir/              # Dashboard kurir, kirim lokasi GPS, simulasi COD/QRIS
│   │   │   ├── layanan/            # Form buat permohonan & daftar layanan
│   │   │   ├── pembayaran/         # Simulasi pembayaran (QRIS, VA, e-Wallet, COD)
│   │   │   ├── riwayat_status_layanan/ # Audit trail kronologis status pesanan
│   │   │   └── user/               # Dashboard ringkasan pelanggan
│   │   ├── utils/                  # PrivateRoute untuk proteksi akses halaman per role
│   │   ├── App.css                 # Desain antarmuka responsif tanpa dependensi CSS eksternal
│   │   └── App.js                  # Routing utama React Router v6
│   ├── Dockerfile                  # Multi-stage container React (Nginx Alpine)
│   └── package.json
├── docs/                           # Dokumentasi teknis proyek, PRD, dan pedoman coding
│   ├── Agent.md                    # Aturan coding agent, larangan, & alur kerja
│   ├── Coding_Style.md             # Standar penulisan kode, konvensi, & ERD 6 tabel 3NF
│   ├── Design_UI.md                # Panduan desain antarmuka & tata warna
│   ├── DevLog.md                   # Catatan harian kronologis pengerjaan fitur
│   ├── ide_proyek.md               # Analisis masalah, sasaran, & batasan solusi
│   ├── Logging.md                  # Konvensi pencatatan dev log
│   ├── Pertemuan10_Issue_Tracking.md   # Dokumentasi issue tracking P10
│   ├── Pertemuan11_CI_CD_Panduan.md    # Dokumentasi CI/CD P11
│   ├── Pertemuan11_Perbaikan_dan_Verifikasi_Proyek.md # Dokumentasi perbaikan P11
│   ├── Pertemuan12_Arsitektur_Code_Folder.md # 📐 Arsitektur code folder P12
│   ├── OptikExpress (PRD).docx     # Product Requirement Document (format DOCX)
│   ├── OptikExpress (PRD).md       # Product Requirement Document (format Markdown)
│   └── OptikExpress (PRD).pdf      # Product Requirement Document (format PDF)
├── checklist_mvp.md                # Checklist seluruh fitur MVP & status pengujian unit test
├── docker-compose.yml              # Orkestrasi 3 service (MySQL + Backend + Frontend)
├── HowToRun.md                     # Panduan operasional menjalankan aplikasi (Docker & Lokal)
└── README.md                       # Dokumentasi utama proyek
```

---

## Quick Start (Local) - Tanpa Docker

Untuk kebutuhan pengembangan lokal (*development*) dengan fitur *Hot-Module Replacement* (HMR). **Lewati bagian ini jika Anda sudah berhasil menjalankan aplikasi dengan Docker.**

### 1. Kebutuhan Perangkat Lunak

- **Node.js:** Versi 18 LTS atau 20+ ([Unduh Node.js](https://nodejs.org/))
- **MySQL / MariaDB:** Melalui XAMPP, Laragon, atau MySQL Server standalone ([Unduh XAMPP](https://www.apachefriends.org/))
- **Git:** Untuk manajemen source code ([Unduh Git](https://git-scm.com/))

Verifikasi instalasi di terminal:

```bash
node -v      # Pastikan minimal v18.x
npm -v       # Pastikan minimal v9.x
mysql --version
```

### 2. Konfigurasi Database MySQL

1. Pastikan layanan MySQL di XAMPP / Laragon telah aktif (status: **Running** di port `3306`).
2. Buka antarmuka manajemen database (phpMyAdmin di `http://localhost/phpmyadmin` atau terminal MySQL).
3. Buat database baru bernama `db_kacamata`:

   ```sql
   CREATE DATABASE db_kacamata CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. Impor skema dan seed data resmi dari berkas [`backend/database/schema.sql`](backend/database/schema.sql):

   ```bash
   mysql -u root -p db_kacamata < backend/database/schema.sql
   ```

   *(Jika MySQL Anda tidak memiliki password, cukup tekan tombol Enter saat diminta password).*

### 3. Setup Backend

```bash
cd backend
npm install
```

Salin berkas template environment:

```bash
cp .env.example .env
```

Buka berkas `backend/.env` dan pastikan konfigurasi sesuai dengan lingkungan lokal Anda:

```dotenv
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=db_kacamata
DB_PORT=3306
JWT_SECRET=super_secret_jwt_kacamata_key_2026_universitas_rpl
JWT_EXPIRES_IN=24h
```

Jalankan server backend:

```bash
npm run dev
```

Server backend akan berjalan di `http://localhost:5000`.

### 4. Setup Frontend

Buka jendela terminal baru:

```bash
cd frontend
npm install
npm start
```

Aplikasi frontend akan terbuka secara otomatis di peramban pada alamat `http://localhost:3000`.

### 5. Menghentikan Layanan

Tekan kombinasi tombol `Ctrl + C` pada masing-masing terminal untuk menghentikan server Node.js dan React.

---

## Security Notes

- Berkas `.env` **TIDAK di-commit** ke repositori publik (terlindungi oleh berkas `.gitignore`).
- Berkas `.env.example` hanya berfungsi sebagai template acuan dengan nilai placeholder.
- Kunci rahasia `JWT_SECRET` harus dibuat acak dengan panjang minimal 32 karakter untuk mencegah serangan *brute-force token*.
- Seluruh kata sandi pengguna dienkripsi searah menggunakan pustaka **BCrypt** dengan *salt rounds* minimal 10.
- Proteksi terhadap kerentanan **IDOR (Insecure Direct Object References)** diterapkan secara ketat pada setiap controller layanan, memastikan pelanggan hanya dapat mengakses dan memodifikasi data milik sendiri.
- Proteksi terhadap serangan **SQL Injection** diterapkan melalui *parameterized query binding* pustaka `mysql2/promise`.

---

## Dokumen Lengkap

### Dokumen Produk & Ide

| File | Deskripsi |
| :--- | :--- |
| [`docs/ide_proyek.md`](docs/ide_proyek.md) | Analisis latar belakang masalah, sasaran produk, batasan solusi, dan nilai tambah |
| [`docs/OptikExpress (PRD).md`](<docs/OptikExpress%20(PRD).md>) | Product Requirement Document (PRD) komprehensif dalam format Markdown |
| [`docs/OptikExpress (PRD).pdf`](<docs/OptikExpress%20(PRD).pdf>) | PRD resmi dalam format PDF siap cetak |
| [`docs/OptikExpress (PRD).docx`](<docs/OptikExpress%20(PRD).docx>) | PRD resmi dalam format Microsoft Word |
| [`checklist_mvp.md`](checklist_mvp.md) | Checklist pemenuhan seluruh kriteria MVP beserta bukti hasil unit testing |
| [`HowToRun.md`](HowToRun.md) | Petunjuk komprehensif menjalankan aplikasi di berbagai sistem operasi |

### Dokumen Panduan Pengembangan

| File | Deskripsi |
| :--- | :--- |
| [`docs/Agent.md`](docs/Agent.md) | Panduan perilaku AI coding agent, aturan utama, alur kerja modular, dan larangan khusus |
| [`docs/Coding_Style.md`](docs/Coding_Style.md) | Standar gaya penulisan kode Backend (Express) & Frontend (React), konvensi REST API, dan ERD 6 tabel 3NF |
| [`docs/Design_UI.md`](docs/Design_UI.md) | Panduan tata letak antarmuka, palet warna, tipografi, dan komponen visual UI |
| [`docs/Logging.md`](docs/Logging.md) | Standar pencatatan dev log dan konvensi commit Git |
| [`docs/DevLog.md`](docs/DevLog.md) | Dev log kronologis riwayat pengembangan fitur, perbaikan bug, dan pengujian |

---

## Masalah yang Diselesaikan

1. **Hambatan Akses Fisik ke Toko Optik:** Pelanggan dengan kesibukan tinggi atau keterbatasan mobilitas kerap menunda perbaikan kacamata karena enggan mengantre di gerai fisik.
2. **Ketiadaan Transparansi & Pelacakan Kurir Real-Time:** Penjemputan konvensional minim transparansi lokasi dan kepastian waktu tiba kurir di lokasi penjemputan.
3. **Ketidakpastian Biaya & Estimasi Pengerjaan:** Konsumen kerap khawatir akan potensi lonjakan biaya perbaikan kacamata tanpa konfirmasi harga di awal.
4. **Pencatatan Riwayat Servis yang Tercecer:** Kartu resep optik kertas rawan hilang, menyulitkan konsumen mengetahui ukuran silinder atau minus kacamata terdahulu.

---

## Target Pengguna (3 Role RBAC)

| Peran | Tanggung Jawab Utama | Akses Sistem |
| :--- | :--- | :--- |
| `pelanggan` | Pengajuan servis perbaikan/ganti lensa, unggah resep optik, melihat lokasi kurir tersimpan/simulasi, dan simulasi pelunasan. | Dashboard Pelanggan, Form Buat Layanan, Tracking, & Halaman Simulasi Pembayaran. |
| `admin` | Verifikasi pengajuan, evaluasi kerusakan kacamata di laboratorium, penetapan rincian biaya resmi, penugasan kurir logistik, dan manajemen pesanan. | Panel Admin Optik, Manajemen Data Layanan, Pengaturan Biaya & Status, Penugasan Kurir. |
| `kurir` | Melaksanakan penjemputan/pengantaran, mengirim snapshot lokasi GPS perangkat melalui tindakan manual, dan menjalankan simulasi pembayaran COD/QRIS. | Dashboard Kurir Logistik, pengiriman snapshot koordinat, simulasi kasir. |

---

## Fitur Inti

Status fitur menjelaskan cakupan aktual kode; label **[Parsial/Mode Demo]** berarti ada bagian yang hanya simulasi atau belum terintegrasi dengan layanan eksternal.

1. **[Ada] Autentikasi & RBAC Multi-Role** — Otentikasi sesi berbasis JWT token dengan 3 peran otorisasi terisolasi (`pelanggan`, `admin`, `kurir`).
2. **[Ada] Pengajuan Layanan Antar-Jemput Kacamata** — Formulir permohonan dinamis mencakup jenis servis (perbaikan frame, penggantian lensa, kombinasi), model frame, tanggal & jam jemput, serta alamat penjemputan.
3. **[Ada] Unggah Foto Fisik Kacamata & Resep Optik (Opsional)** — Penyimpanan media berbasis disk server (`/uploads/`) dan database cloud (`MEDIUMTEXT`) dengan validasi tipe file gambar (JPG, PNG, WEBP), batasan ukuran maksimal 5 MB, serta modal pratinjau interaktif Lightbox Zoom. Fitur ini bersifat opsional (pelanggan dapat melampirkan foto kacamata rusak / resep dokter atau mengajukan layanan tanpa mengunggah foto).
4. **[Ada] Siklus Status Layanan 6 Tahapan (State Machine)** — Alur status deterministik dan terkontrol: `pengajuan` → `dijadwalkan` → `diambil` → `diproses` → `diantar` → `selesai`.
5. **[Parsial/Mode Demo] Lokasi Kurir & Simulasi Perjalanan** — Kurir dapat mengirim satu snapshot koordinat dari geolokasi browser secara manual. Jika izin/lokasi tidak tersedia, aplikasi memakai koordinat contoh. Halaman pelanggan menampilkan lokasi tersimpan dan simulasi visual; bukan pelacakan GPS kontinu atau jaminan akurasi/radius. Peta bergantung pada data penyedia peta yang tersedia.
6. **[Parsial/Mode Demo] Pembayaran Multi-Metode** — Default tetap simulasi lokal tanpa uang riil. Integrasi checkout Midtrans Sandbox tersedia secara opsional melalui `PAYMENT_MODE=midtrans-sandbox`; status lunas hanya diperbarui setelah webhook tervalidasi. Integrasi produksi belum diaktifkan.
7. **[Parsial/Mode Demo] Dasbor Operasional Kurir & Kasir** — Antarmuka kurir untuk melihat tugas, memperbarui status, dan mengirim snapshot lokasi saat diminta. Jika geolokasi ditolak, fallback lokasi bersifat contoh/demo. Pelunasan COD/QRIS hanya memperbarui data demo.
8. **[Ada] Manajemen Armada Kurir** — Master data armada kurir internal optik dengan plat nomor B resmi wilayah Jakarta & Tangerang (`B 4589 AB`, `B 3120 TNG`, `B 6742 BSD`).
9. **[Ada] Audit Trail & Riwayat Status Layanan** — Setiap pengajuan dan transisi status yang sah disimpan secara transaksional, termasuk status sebelum/sesudah, waktu, aktor, dan catatan.
10. **[Mode Demo] Pratinjau Notifikasi Email & WhatsApp** — Sistem membentuk pratinjau pesan untuk kedua kanal dengan penanda `sent: false`. Tidak ada email atau pesan WhatsApp yang dikirim; konfigurasi SMTP tidak mengubah perilaku ini.

### Uji Integrasi Pembayaran Midtrans Sandbox (Opsional)

Mode pembayaran tetap **demo** secara default. Integrasi Sandbox dapat diuji dengan akun merchant. Dukungan kode untuk endpoint produksi tersedia tetapi sengaja dikunci dan belum siap diaktifkan sebelum checklist pra-rilis di bawah terpenuhi.

1. Buat akun merchant Midtrans dan ambil **Server Key Sandbox** dari dashboard sandbox. Jangan gunakan Client Key/Server Key produksi.
2. Buat file `.env` di root project (sejajar dengan `docker-compose.yml`) dengan isi:
   ```env
   PAYMENT_MODE=midtrans-sandbox
   MIDTRANS_SERVER_KEY=SB-Mid-server-...
   FRONTEND_URL=http://localhost:3000
   ```
   Simpan Server Key hanya di `.env` lokal atau secret manager. Jangan commit atau kirimkan key ke chat.
3. Jika menjalankan aplikasi di Docker, expose backend lokal ke internet dengan tunnel HTTPS (misalnya ngrok), lalu daftarkan URL notifikasi di dashboard Midtrans Sandbox:
   ```text
   https://<alamat-tunnel>/api/payments/midtrans/notification
   ```
   Tunnel harus tetap berjalan ketika tes pembayaran dilakukan. Tanpa URL webhook yang dapat dijangkau Midtrans, pembayaran browser dapat kembali ke aplikasi tetapi status belum akan terkonfirmasi.
4. Rebuild backend agar konfigurasi terbaca:
   ```powershell
   docker compose up --build -d backend
   docker compose logs --tail=80 backend
   ```
   Buka halaman pembayaran pelanggan, lalu klik **Lanjutkan ke Checkout Sandbox**. Selesaikan transaksi menggunakan instruksi/data uji yang disediakan dashboard Midtrans Sandbox.
5. Setelah kembali ke aplikasi, status berubah menjadi lunas hanya jika notifikasi memiliki signature valid, statusnya diverifikasi ulang ke API Midtrans Sandbox, dan nominal/order cocok. Endpoint konfirmasi demo manual ditolak saat mode sandbox aktif.

Mode Sandbox tidak memindahkan uang sungguhan. **Jangan aktifkan transaksi produksi dahulu.** Aktivasi live membutuhkan semua hal berikut yang harus dilakukan pemilik usaha:

- Akun merchant Midtrans telah lolos verifikasi dan diizinkan menerima transaksi produksi.
- Domain aplikasi milik Anda, HTTPS aktif, privacy/refund/terms dan rincian usaha sudah siap.
- Sandbox telah lulus uji checkout, webhook, transaksi batal/kedaluwarsa, pengembalian, dan rekonsiliasi.
- Siapkan environment produksi terpisah. Gunakan secret manager platform hosting; jangan simpan key produksi dalam repo atau bagikan lewat chat:
  ```env
  NODE_ENV=production
  PAYMENT_MODE=midtrans-production
  PAYMENT_ENABLE_LIVE=true
  MIDTRANS_PRODUCTION_SERVER_KEY=<simpan di secret manager>
  FRONTEND_URL=https://<domain-aplikasi-anda>
  ```
- Daftarkan webhook **produksi** `https://<domain-api-anda>/api/payments/midtrans/notification` pada dashboard Midtrans produksi.
- Siapkan hosting publik dan database produksi dengan kredensial non-default, backup/pemantauan, CORS dan firewall yang dibatasi, serta HTTPS. Compose lokal saat ini untuk development dan tidak boleh dipakai begitu saja sebagai deployment produksi.

Jika salah satu prasyarat belum siap, biarkan `PAYMENT_MODE=demo`. Pemilik project harus mengurus verifikasi akun merchant dan konfigurasi infrastrukturnya sendiri; kode tidak dapat membuat atau menyetujui akun/identitas bisnis atas nama pemilik. Pembayaran produksi belum diaktifkan atau diverifikasi.

---

## Keamanan

- **Autentikasi Aman:** Berbasis JSON Web Token (JWT) yang disimpan di sesi client dan diverifikasi pada setiap request API.
- **Role-Based Access Control (RBAC):** Pembatasan hak akses rute endpoint melalui middleware terpisah (`authMiddleware`, `adminAuthMiddleware`, `staffAuth`).
- **Mitigasi IDOR / BOLA:** Verifikasi kepemilikan data pada setiap operasi pembacaan, pembaruan, dan pelunasan pesanan; pelanggan tidak dapat mengakses pesanan milik pelanggan lain.
- **Enkripsi Kata Sandi:** Menggunakan hashing satu arah **BCrypt** dengan *salt rounds* 10 untuk menjaga keamanan akun pengguna.
- **Integritas Database Relasional:** Struktur 6 tabel ternormalisasi 3NF dengan constraint *Foreign Key* dan relasi `ON DELETE CASCADE`.
- **Sanitasi SQL Injection:** Perlindungan menyeluruh menggunakan prepared statement dan parameter binding pada pustaka `mysql2/promise`.

---

---

## Panduan Instalasi Ulang & Akses Paket Demo (Fresh Clone Repo, Build, Deploy)

Panduan ini disusun untuk skenario instalasi ulang bersih (*fresh clone*) dari repositori GitHub, baik menggunakan Docker Compose maupun instalasi lokal (Node.js & MySQL):

### 1. Fresh Clone & Pull Request Workflow
```bash
# 1. Kloning repositori bersih
git clone https://github.com/akuntugassindar-spec/RPLApp.git
cd RPLApp

# 2. Sinkronisasi cabang utama (main)
git checkout main
git pull origin main

# (Opsional) Untuk kolaborasi fitur via Pull Request:
# git checkout -b fitur/nama-fitur
# git commit -m "feat: deskripsi fitur"
# git push origin fitur/nama-fitur
```

### 2. Instalasi Dependensi Bersih (Clean Install)
```bash
# Backend
npm --prefix backend install

# Frontend
npm --prefix frontend install
```

### 3. Eksekusi Unit Test (Verifikasi 100% Lulus)
```bash
npm --prefix backend test
```
*Ekspektasi Hasil saat ini:* 18 test suites, 214 unit tests **100% LULUS (0 FAILED)**.

### 4. Build Produksi Frontend
```bash
npm --prefix frontend run build
```
*Ekspektasi Hasil:* `Compiled successfully` tanpa warning/error, menghasilkan bundel statis optimal di `frontend/build/`.

### 5. Menjalankan Server & Deployment

#### Opsi A: Menggunakan Docker Compose (Sangat Disarankan)
```bash
# Setup environment
cp backend/.env.example backend/.env

# Build dan deploy seluruh kontainer
docker compose up --build -d

# Cek status kontainer
docker compose ps
```

#### Opsi B: Menggunakan Node.js & MySQL Lokal (XAMPP / Laragon)
1. Nyalakan service MySQL di XAMPP / Laragon.
2. Buat database `db_kacamata` (skema tabel `backend/database/schema.sql` dan akun demo akan di-seed otomatis saat backend start).
3. Jalankan backend:
   ```bash
   npm --prefix backend start
   # Server aktif di http://localhost:5000
   ```
4. Jalankan frontend:
   ```bash
   npm --prefix frontend start
   # Aplikasi terbuka di http://localhost:3000
   ```

### 6. Akses Aplikasi & Paket Demo Siap Uji

* **URL Frontend:** [http://localhost:3000](http://localhost:3000)
* **Health Check API:** [http://localhost:5000/api/health](http://localhost:5000/api/health)
* **Kredensial Akun Demo (Password: `password123`):**
  - **Administrator:** `admin@optik.com` (Kelola pesanan, assign kurir, update biaya servis).
  - **Pelanggan Utama:** `pelanggan@gmail.com` atau `bahrul@gmail.com` (Pesan layanan, lihat lokasi tersimpan/simulasi kurir, dan uji simulasi pembayaran).
  - **Kurir Lapangan:** `kurir@gmail.com` (Kelola tugas, kirim snapshot lokasi perangkat jika diizinkan, dan uji simulasi COD/QRIS).

---

## Audit Keamanan, Contoh Log Aman, & Analisis Error Runtime

### 1. Hasil Uji Keamanan & Audit Dependensi
* **Audit Dependensi (`npm audit`):**
  - Backend: **0 vulnerabilities** (100% bersih dari kerentanan, 126 paket terverifikasi aman).
  - Frontend: 33 dev vulnerabilities terisolasi pada internal tooling `react-scripts` v5 tanpa dampak ke runtime produksi.
* **Autentikasi & Otorisasi RBAC 3-Role:** Token JWT tervalidasi dengan secret dinamis dan masa berlaku 24 jam. Endpoint admin dan kurir terlindungi middleware ganda.
* **Anti-IDOR:** Pembatasan akses horizontal memastikan pengguna hanya dapat mengakses data servis miliknya sendiri.
* **SQL Injection Prevention:** 100% query database menggunakan parameter binding (`?`) pada `mysql2/promise`.
* **Enkripsi Kata Sandi:** Hashing kata sandi satu arah menggunakan BCrypt dengan 10 salt rounds.

### 2. Contoh Format Log (Ilustrasi, Bukan Bukti Transaksi)
Baris berikut hanya contoh format dokumentasi, bukan log hasil pengujian atau bukti transaksi nyata. Data GPS/transaksi adalah data contoh:
```text
[2026-10-29T14:40:12.102Z] [AUTH_SUCCESS] User ID: 2 | Email: bahrul@gmail.com | Role: pelanggan | Client-IP: 127.0.0.1
[2026-10-29T14:41:05.412Z] [ORDER_CREATED] Layanan ID #4 created | User ID: 2 | Jenis: perbaikan_dan_lensa | Pickup: BSD Tangerang
[2026-10-29T14:42:18.890Z] [KURIR_ASSIGN] Layanan ID #4 assigned to Kurir ID #1 (Bambang Wijaya - Armada: B 3120 TNG)
[contoh] [COURIER_LOCATION] Layanan #4 | snapshot lokasi perangkat atau koordinat fallback demo
[contoh] [NOTIFICATION_PREVIEW] Kanal: WhatsApp | Status: dibuat sebagai pratinjau | Terkirim: false
[contoh] [PAYMENT_DEMO] Layanan #4 | Referensi: DEMO-... | Status: simulasi, bukan pembayaran riil
```

### 3. Matriks Penyebab Error Runtime & Tindakan Perbaikannya

| Kategori Error | Log Error Khas | Penyebab Utama | Tindakan Perbaikan |
| :--- | :--- | :--- | :--- |
| **Database Connection** | `[Database Error] Gagal terhubung ke database MySQL: connect ECONNREFUSED 127.0.0.1:3306` | Service MySQL belum berjalan atau port 3306 terblokir. | Jalankan MySQL di XAMPP / `docker compose up -d db`. Sesuaikan kredensial di `backend/.env`. |
| **Leaflet Runtime (`_leaflet_pos`)** | `TypeError: Cannot read properties of undefined (reading '_leaflet_pos')` | Instansiasi ulang `L.map()` berulang pada elemen DOM atau animasi pan/zoom belum selesai saat marker bergerak. | Pisahkan inisialisasi peta sekali-pakai via `useRef`, perbarui posisi kurir dengan `marker.setLatLng()` dan `panTo({ animate: false })`, pasang safe patch `_getMapPanePos`. |
| **Percobaan IDOR** | `[SECURITY_WARN] IDOR attempt blocked: User ID 2 attempted unauthorized access to Layanan ID 1 - HTTP 403 Forbidden` | Parameter ID di URL dimodifikasi untuk mengakses pesanan user lain. | Verifikasi kepemilikan data di controller (`req.user.role !== 'admin' && layanan.user_id !== req.user.id`). |
| **JWT Kadaluarsa** | `[AUTH_FAIL] Token verification failed: TokenExpiredError: jwt expired` | Sesi token melebihi 24 jam atau secret key berubah. | Intersep status HTTP 401 di frontend, bersihkan `localStorage`, dan arahkan otomatis ke `/login`. |

---

---

## 📐 Arsitektur Code Folder (Pertemuan 12)

Proyek OptikExpress menggunakan arsitektur **Decoupled Monorepo** dengan pemisahan tegas antara backend (Node.js MVC) dan frontend (React Component-Based):

```
RPLApp/
├── backend/           → 🔧 API Server (Express.js + MySQL2 — Pola MVC)
│   ├── config/        →   Konfigurasi koneksi database
│   ├── controllers/   →   Business logic layer
│   ├── middleware/     →   JWT Auth & RBAC middleware
│   ├── routes/        →   Definisi endpoint API
│   ├── database/      →   Skema SQL (DDL)
│   ├── utils/         →   Helper functions
│   ├── tests/         →   214 unit tests
│   └── server.js      →   Entry point
├── frontend/          → 🎨 Client SPA (React 18 + Router v6)
│   └── src/
│       ├── components/→   Komponen global reusable
│       ├── pages/     →   Halaman per domain bisnis (admin/, kurir/, layanan/, dll.)
│       ├── utils/     →   API client & route guard
│       └── App.js     →   Root router
├── cicd-demo/         → 🧪 Demo CI/CD (GitHub Pages)
├── docs/              → 📚 Dokumentasi lengkap per pertemuan
└── .github/workflows/ → ⚙️ 2 CI/CD pipeline (test + deploy)
```

📄 **Dokumentasi lengkap:** [`docs/Pertemuan12_Arsitektur_Code_Folder.md`](docs/Pertemuan12_Arsitektur_Code_Folder.md)

---

## Bukti Praktik CI/CD & Pengujian Regresi 200 Unit Tests (Pertemuan 11)

Dokumentasi lengkap dan artefak tangkapan layar pengujian otomatis pada runner **Windows (`windows-latest`)** dan **Windows PowerShell**:

* 📘 **Panduan Praktik CI/CD 10 Langkah (PPT 1):** [`docs/Pertemuan11_CI_CD_Panduan.md`](docs/Pertemuan11_CI_CD_Panduan.md) | Branch: [`p11_ci_cd`](https://github.com/akuntugassindar-spec/RPLApp/tree/p11_ci_cd)
* 🛠️ **Laporan Perbaikan & Verifikasi Proyek (PPT 2):** [`docs/Pertemuan11_Perbaikan_dan_Verifikasi_Proyek.md`](docs/Pertemuan11_Perbaikan_dan_Verifikasi_Proyek.md) | Branch: [`p11_perbaikan-dan-verifikasi-proyek`](https://github.com/akuntugassindar-spec/RPLApp/tree/p11_perbaikan-dan-verifikasi-proyek)

### 1. Bukti Pengujian Unit Gagal (Run Merah) vs Lolos (Run Hijau)

#### A. Simulasi Uji Gagal Terkontrol (Red Run - Exit Code 1)
Simulasi pembuktian bahwa pipeline CI/CD mendeteksi kegagalan regresi, membatalkan auto-build, dan memblokir deployment otomatis ke produksi:
```powershell
# Dijalankan di Windows PowerShell
cd backend
npm run test:fail
```
![Tangkapan Layar Uji Unit Gagal Red Run](docs/screenshots/01_p11_unit_test_failed_red.png)

> ⚠️ **Efek Run Gagal:** Pengujian mengembalikan kode keluar 1, auto-build dibatalkan, dan rilis ke server produksi diblokir untuk mencegah kerusakan sistem aktif.

#### B. Bukti Historis Pengujian 200 Unit Tests Lolos
Tangkapan layar berikut mendokumentasikan hasil pada saat suite berisi 200 test. Suite saat ini memiliki 214 test pada 18 test suites:
```powershell
# Dijalankan di Windows PowerShell
cd backend
npm test
```
![Tangkapan Layar Seluruh 200 Unit Tests Lolos Hijau](docs/screenshots/02_p11_unit_test_passed_green.png)

> ✅ **Hasil historis:** 200 tes lulus pada saat bukti ini diambil. Verifikasi terbaru dicatat pada bagian Target Keberhasilan.

### 2. Bukti Pipeline CI/CD GitHub Actions di Windows Runner (`windows-latest`)
Workflow GitHub Actions menjalankan pengujian otomatis di atas runner Windows Server dan menerbitkan situs ke GitHub Pages:
![Pipeline GitHub Actions Windows Runner](docs/screenshots/03_p11_github_actions_windows_pipeline.png)

#### Bukti Tangkapan Layar Status CI/CD Mahasiswa (Error & Lolos):
- **Tangkapan Layar Error CI/CD:**
![Screenshot Error CI/CD](Screenshot%20error%20ci_cd.png)

- **Tangkapan Layar Error dan Lolos CI/CD (Centang Hijau):**
![Screenshot Error dan Lolos CI/CD](Screenshot%20error%20dan%20lolos%20ci_cd.png)

### 3. Bukti Perbaikan Bug P11: Penanganan Bentrok Jadwal & Recovery Isian
Formulir pengajuan servis otomatis mendeteksi bentrok kuota kurir, menjelaskan alasan bentrok, menyajikan tombol rekomendasi jam alternatif, dan mempertahankan data isian serta foto pelanggan:
![Tangkapan Layar UI Resolusi Bentrok Jadwal P11](docs/screenshots/04_p11_conflict_resolution_ui.png)

## Target Keberhasilan

Target berikut adalah sasaran, bukan klaim hasil terukur. Pengukuran performa formal belum dijalankan:

- Waktu respon pencarian data layanan: target **< 100 ms** — **belum diukur** dengan benchmark.
- Akurasi pemantauan rute kurir lapangan: target **radius < 500 meter** — **belum diverifikasi** menggunakan pengukuran GPS lapangan.
- Kecepatan pembayaran: target **< 3 detik** — **belum dapat diverifikasi** karena payment gateway masih mode demo.
- Kualitas kode: **214/214 tes backend otomatis lulus** dan frontend production build berhasil. Koneksi backend ke MySQL serta tabel transaksi/audit telah diverifikasi di Docker. Checkout Midtrans Sandbox belum diuji end-to-end karena Server Key sandbox dan webhook HTTPS publik belum dikonfigurasi.
- Rilis dan otomasi CI/CD adalah **fitur tambahan di luar target awal**, bukan kriteria penerimaan inti.
- Responsivitas mobile & desktop belum memiliki hasil audit aksesibilitas formal.
