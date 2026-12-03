# 🔍 Pertemuan 13 — Project Review, Finding & Fixing Bug, dan Small Feature

> **Mata Kuliah:** Rekayasa Perangkat Lunak (RPL)  
> **Proyek:** OptikExpress — Sistem Informasi Layanan Antar-Jemput Kacamata  
> **Tanggal:** Desember 2026

---

## 1. 📋 Project Review & Permasalahan yang Ditemukan

Setelah melakukan peninjauan menyeluruh (*code review*) pada repositori **OptikExpress** (`backend/` dan `frontend/`), arsitektur dasar dan 200 unit test sebelumnya berjalan dengan baik. Namun ditemukan beberapa celah pada validasi input registrasi dan keterbatasan informasi pada endpoint pemantauan kesehatan server (*health check*).

---

## 2. 🐛 Finding Bug

### **BUG-P13-01: Inkonsistensi Normalisasi Email & Celah Validasi Password pada Registrasi (`register`)**

- **Lokasi:** `backend/controllers/authController.js` (fungsi `register`)
- **Deskripsi Masalah:**
  1. Pada fungsi `login()`, input email dinormalisasi menggunakan `.toLowerCase().trim()`, sedangkan pada fungsi `register()`, email tidak dinormalisasi. Akibatnya, pengguna yang mendaftar dengan huruf kapital atau spasi berlebih (misal `User@Gmail.com`) dapat menyebabkan inkonsistensi data dan berpotensi melewati pengecekan duplikasi email.
  2. Fungsi `register()` belum memvalidasi panjang minimal password (6 karakter) maupun menolak password yang hanya berisi spasi kosong, padahal standar keamanan aplikasi mensyaratkan minimal 6 karakter.

---

## 3. 🛠️ Fixing Bug

- **Perbaikan yang Dilakukan (`backend/controllers/authController.js`):**
  1. Menambahkan normalisasi `const normalizedEmail = String(email).trim().toLowerCase();` sebelum validasi regex, pengecekan duplikat di database, dan penyimpanan ke tabel `users`.
  2. Menambahkan validasi panjang minimal password (`String(password).trim().length < 6`) yang mengembalikan HTTP `400 Bad Request` dengan pesan jelas.
  3. Menambahkan pembersihan spasi pada `nama.trim()` saat menyimpan data pengguna baru.
- **Verifikasi Pengujian (`backend/tests/p13_review_and_fix.test.js`):**
  - Menambahkan skenario unit test baru untuk memastikan password < 6 karakter ditolak, password hanya spasi ditolak, dan format email tidak valid setelah di-trim ditolak.
  - Seluruh **204 unit tests** di 17 suites lulus **100% (0 failed)**.

---

## 4. ✨ Add Small Feature

### **FEAT-P13-01: Peningkatan Endpoint Health Check API (`GET /api/health`)**

- **Lokasi:** `backend/server.js`
- **Deskripsi Fitur:**
  Memperkaya respons endpoint `GET /api/health` yang sebelumnya hanya mengembalikan `status` dan `timestamp`, kini menyertakan:
  - `service`: `'OptikExpress API'`
  - `version`: `'1.1.0'`
  - `environment`: `process.env.NODE_ENV || 'development'`
  - `uptimeSeconds`: lama waktu server aktif dalam detik (`Math.floor(process.uptime())`)
- **Manfaat:** Memudahkan pemantauan operasional server (*monitoring*), verifikasi versi rilis setelah deployment CI/CD, dan pengecekan *uptime* secara cepat.

---

## 5. ✅ Ringkasan Verifikasi Akhir

| Pemeriksaan | Hasil |
| :--- | :--- |
| **Backend Unit Tests (`npm test`)** | **204 / 204 Lulus (17 suites, 0 failed)** |
| **Frontend Production Build (`npm run build`)** | **Compiled successfully** |
| **CI/CD GitHub Actions** | **Lolos & Terverifikasi** |
