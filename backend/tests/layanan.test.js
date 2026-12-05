/**
 * Unit Test: Manajemen Layanan & Validasi Status + Foto + Notifikasi
 * 
 * User Story #1:
 * "Sebagai pelanggan, saya ingin mengajukan permintaan layanan perbaikan
 *  kacamata dengan memilih jenis layanan, menyertakan foto kerusakan,
 *  dan mendapatkan notifikasi otomatis setiap kali status berubah."
 * 
 * Acceptance Criteria:
 * AC-1: Jenis layanan tersedia 3 pilihan: perbaikan, penggantian_lensa, perbaikan_dan_lensa.
 * AC-2: Status layanan memiliki 6 alur valid state machine.
 * AC-3: Pembuatan layanan ditolak jika field wajib kosong atau jenis_layanan tidak valid (HTTP 400).
 * AC-4: Perubahan status ditolak jika status kosong atau tidak valid (HTTP 400).
 * AC-5: Notifikasi WhatsApp Mock terkirim dengan format benar dan status uppercase.
 * AC-6: Foto base64 tersimpan ke disk dan URL path dikembalikan dengan benar.
 * AC-7: Metode pembayaran mencakup QRIS, VA Bank, e-Wallet, dan COD.
 */

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/db');

const {
  VALID_STATUSES, VALID_JENIS_LAYANAN, VALID_METODE_PEMBAYARAN,
  COURIER_POOL, autoAssignCourier,
  geocodeJakartaTangerangAddress, geocodeSurabayaAddress, calculateDistanceKm, findNearestRandomCourier,
  saveBase64Image, sendEmailNotification, sendWANotification, createLayanan, updateStatusLayanan,
  getAllLayanan, getLayananById
} = require('../controllers/layananController');

after(async () => {
  try {
    await db.end();
  } catch (err) {}
});

describe('Pengujian Fitur 1: Manajemen & Validasi Layanan (Service Management)', () => {
  it('mencoba ulang inisialisasi database setelah timeout sementara', async () => {
    const originalGetConnection = db.getConnection;
    const originalConsoleError = console.error;
    const originalNow = Date.now;
    let now = 1000;
    let connectionAttempts = 0;
    Date.now = () => now;
    console.error = () => {};
    db.getConnection = async () => {
      connectionAttempts += 1;
      if (connectionAttempts === 1) {
        const error = new Error('Temporary database timeout');
        error.code = 'ETIMEDOUT';
        throw error;
      }

      return {
        async query() {
          return [[], []];
        },
        release() {}
      };
    };

    try {
      const firstAttempt = await db.initialize();
      assert.equal(firstAttempt.ready, false);
      assert.equal(firstAttempt.error.code, 'ETIMEDOUT');

      const cooldownAttempt = await db.initialize();
      assert.equal(cooldownAttempt.ready, false);
      assert.equal(connectionAttempts, 1);

      now += 5001;
      const retryAttempt = await db.initialize();
      assert.equal(retryAttempt.ready, true);
      assert.equal(connectionAttempts, 2);
    } finally {
      db.getConnection = originalGetConnection;
      console.error = originalConsoleError;
      Date.now = originalNow;
    }
  });
  it('migrasi tracking_status memperbesar kolom agar dapat menyimpan teks status kurir', async () => {
    let executedQuery = '';
    await db.ensureTrackingStatusCapacity({
      async query(sql) {
        executedQuery = sql;
      }
    });
    assert.equal(executedQuery, 'ALTER TABLE layanan MODIFY COLUMN tracking_status VARCHAR(1000) DEFAULT NULL');
  });
  it('Harus memiliki seluruh jenis layanan yang didukung sistem (termasuk perbaikan_dan_lensa)', () => {
    assert.ok(Array.isArray(VALID_JENIS_LAYANAN));
    assert.strictEqual(VALID_JENIS_LAYANAN.includes('perbaikan'), true);
    assert.strictEqual(VALID_JENIS_LAYANAN.includes('penggantian_lensa'), true);
    assert.strictEqual(VALID_JENIS_LAYANAN.includes('perbaikan_dan_lensa'), true);
    assert.strictEqual(VALID_JENIS_LAYANAN.length, 3);
  });
  it('Harus memiliki 6 alur status layanan yang valid', () => {
    assert.deepStrictEqual(VALID_STATUSES, ['pengajuan','dijadwalkan','diambil','diproses','selesai','diantar']);
  });
  it('createLayanan harus menolak jika field wajib kosong (HTTP 400)', async () => {
    let statusCode = null, jsonResponse = null;
    const req = { user: { id: 1, role: 'pelanggan' }, body: {} };
    const res = { status(code) { statusCode = code; return this; }, json(data) { jsonResponse = data; return this; } };
    await createLayanan(req, res);
    assert.strictEqual(statusCode, 400);
    assert.strictEqual(jsonResponse.success, false);
    assert.match(jsonResponse.message, /wajib diisi/i);
  });
  it('createLayanan harus menolak jika jenis_layanan tidak valid (HTTP 400)', async () => {
    let statusCode = null, jsonResponse = null;
    const req = { user: { id: 1, role: 'pelanggan' }, body: { jenis_layanan: 'palsu', keluhan: 'Test', alamat: 'Test', tanggal_jemput: '2026-10-15', jam_jemput: '10:00' } };
    const res = { status(code) { statusCode = code; return this; }, json(data) { jsonResponse = data; return this; } };
    await createLayanan(req, res);
    assert.strictEqual(statusCode, 400);
    assert.match(jsonResponse.message, /Jenis layanan tidak valid/i);
  });
  it('getAllLayanan memberi nomor pesanan global sebelum memfilter pesanan pelanggan', async () => {
    const originalQuery = db.query;
    let executedQuery = '';
    let statusCode = null;
    let jsonResponse = null;
    db.query = async (sql, params) => {
      executedQuery = sql;
      assert.deepStrictEqual(params, [42]);
      return [[{ id: 90002, nomor_pesanan: 1 }]];
    };

    try {
      await getAllLayanan(
        { user: { role: 'pelanggan', id: 42 }, query: {} },
        {
          status(code) {
            statusCode = code;
            return this;
          },
          json(data) {
            jsonResponse = data;
            return this;
          }
        }
      );

      assert.strictEqual(statusCode, 200);
      assert.strictEqual(jsonResponse.data[0].id, 90002);
      assert.strictEqual(jsonResponse.data[0].nomor_pesanan, 1);
      assert.match(executedQuery, /ROW_NUMBER\(\) OVER \(ORDER BY id ASC\) AS nomor_pesanan/);
      assert.match(executedQuery, /l\.user_id = \?/);
    } finally {
      db.query = originalQuery;
    }
  });
  it('getLayananById mengembalikan nomor pesanan tampilan tanpa mengubah ID internal', async () => {
    const originalQuery = db.query;
    db.query = async (sql, params) => {
      if (sql.includes('FROM riwayat_status_layanan')) return [[]];
      assert.deepStrictEqual(params, ['90002']);
      return [[{
        id: 90002,
        nomor_pesanan: 1,
        user_id: 42,
        status: 'pengajuan',
        kurir_lat: null,
        kurir_lng: null
      }]];
    };

    let statusCode = null;
    let jsonResponse = null;
    try {
      await getLayananById(
        { params: { id: '90002' }, user: { role: 'pelanggan', id: 42 } },
        {
          status(code) {
            statusCode = code;
            return this;
          },
          json(data) {
            jsonResponse = data;
            return this;
          }
        }
      );

      assert.strictEqual(statusCode, 200);
      assert.strictEqual(jsonResponse.data.id, 90002);
      assert.strictEqual(jsonResponse.data.nomor_pesanan, 1);
    } finally {
      db.query = originalQuery;
    }
  });
  it('createLayanan harus mengembalikan konflik slot penuh dan melepas koneksi satu kali', async () => {
    const originalGetConnection = db.getConnection;
    const originalFetch = global.fetch;
    let statusCode = null;
    let jsonResponse = null;
    let releaseCount = 0;

    db.getConnection = async () => ({
      async beginTransaction() {},
      async query() {
        return [[{ count: 2 }]];
      },
      async rollback() {},
      release() {
        releaseCount += 1;
      }
    });
    global.fetch = async () => {
      throw new Error('Network disabled for test');
    };

    try {
      const req = {
        user: { id: 1, nama: 'Pelanggan' },
        body: {
          jenis_layanan: 'perbaikan',
          keluhan: 'Frame patah',
          alamat: 'Menteng, Jakarta Pusat',
          tanggal_jemput: '2026-12-06',
          jam_jemput: '10:00'
        }
      };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(data) {
          jsonResponse = data;
          return this;
        }
      };

      await createLayanan(req, res);

      assert.strictEqual(statusCode, 409);
      assert.strictEqual(jsonResponse.conflict, true);
      assert.ok(jsonResponse.alternativeSlots.length > 0);
      assert.strictEqual(releaseCount, 1);
    } finally {
      db.getConnection = originalGetConnection;
      global.fetch = originalFetch;
    }
  });
  it('createLayanan harus menyimpan pengajuan valid beserta detail dan riwayat', async () => {
    const originalGetConnection = db.getConnection;
    const originalFetch = global.fetch;
    const queries = [];
    let statusCode = null;
    let jsonResponse = null;
    let commitCount = 0;
    let releaseCount = 0;

    db.getConnection = async () => ({
      async beginTransaction() {},
      async query(sql, params) {
        queries.push({ sql, params });
        if (sql.includes('SELECT COUNT(*)')) return [[{ count: 0 }]];
        if (sql.includes('INSERT INTO layanan')) return [{ insertId: 321 }];
        if (sql.includes('INSERT INTO detail_layanan')) return [{ insertId: 654 }];
        return [{}];
      },
      async commit() {
        commitCount += 1;
      },
      async rollback() {},
      release() {
        releaseCount += 1;
      }
    });
    global.fetch = async () => {
      throw new Error('Network disabled for test');
    };

    try {
      const req = {
        user: { id: 1, nama: 'Pelanggan' },
        body: {
          jenis_layanan: 'perbaikan',
          jenis_kacamata: 'Bridges Eyewear',
          keluhan: 'Frame rusak',
          detail_perbaikan: 'R-1.50, Cyl-2.00',
          alamat: 'Menteng, Jakarta Pusat',
          tanggal_jemput: '2026-12-06',
          jam_jemput: '10:00'
        }
      };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(data) {
          jsonResponse = data;
          return this;
        }
      };

      await createLayanan(req, res);

      assert.strictEqual(statusCode, 201);
      assert.strictEqual(jsonResponse.success, true);
      assert.strictEqual(jsonResponse.data.id, 321);
      assert.strictEqual(jsonResponse.data.detail_layanan.id, 654);
      assert.ok(queries.some(({ sql }) => sql.includes('INSERT INTO riwayat_status_layanan')));
      const serviceInsert = queries.find(({ sql }) => sql.includes('INSERT INTO layanan'));
      assert.ok(serviceInsert.params.at(-1).length > 100, 'tracking_status test value should exceed the old VARCHAR(100) limit');
      assert.strictEqual(commitCount, 1);
      assert.strictEqual(releaseCount, 1);
    } finally {
      db.getConnection = originalGetConnection;
      global.fetch = originalFetch;
    }
  });
  it('createLayanan mempertahankan error database asli jika rollback juga gagal', async () => {
    const originalGetConnection = db.getConnection;
    const originalFetch = global.fetch;
    const originalConsoleError = console.error;
    let statusCode = null;
    let jsonResponse = null;
    let releaseCount = 0;

    db.getConnection = async () => ({
      async beginTransaction() {},
      async query() {
        throw new Error('Unknown column in database');
      },
      async rollback() {
        throw new Error('Rollback connection lost');
      },
      release() {
        releaseCount += 1;
      }
    });
    global.fetch = async () => {
      throw new Error('Network disabled for test');
    };
    console.error = () => {};

    try {
      const req = {
        user: { id: 1, nama: 'Pelanggan' },
        body: {
          jenis_layanan: 'perbaikan',
          keluhan: 'Frame patah',
          alamat: 'Menteng, Jakarta Pusat',
          tanggal_jemput: '2026-12-06',
          jam_jemput: '10:00'
        }
      };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(data) {
          jsonResponse = data;
          return this;
        }
      };

      await createLayanan(req, res);

      assert.strictEqual(statusCode, 500);
      assert.strictEqual(jsonResponse.error, 'Unknown column in database');
      assert.strictEqual(releaseCount, 1);
    } finally {
      db.getConnection = originalGetConnection;
      global.fetch = originalFetch;
      console.error = originalConsoleError;
    }
  });
  it('updateStatusLayanan harus menolak jika status kosong (HTTP 400)', async () => {
    let statusCode = null, jsonResponse = null;
    const req = { params: { id: 10 }, body: {} };
    const res = { status(code) { statusCode = code; return this; }, json(data) { jsonResponse = data; return this; } };
    await updateStatusLayanan(req, res);
    assert.strictEqual(statusCode, 400);
    assert.match(jsonResponse.message, /Status baru wajib disertakan/i);
  });
  it('updateStatusLayanan harus menolak jika status baru tidak valid (HTTP 400)', async () => {
    let statusCode = null, jsonResponse = null;
    const req = { params: { id: 10 }, body: { status: 'x' } };
    const res = { status(code) { statusCode = code; return this; }, json(data) { jsonResponse = data; return this; } };
    await updateStatusLayanan(req, res);
    assert.strictEqual(statusCode, 400);
    assert.match(jsonResponse.message, /Status tidak valid/i);
  });
});

describe('Pengujian Fitur 2: Notifikasi Otomatis (Email & WhatsApp Mock)', () => {
  it('sendEmailNotification menghasilkan pratinjau demo tanpa mengirim email', async () => {
    const originalLog = console.log;
    console.log = () => {};
    try {
      const result = await sendEmailNotification('budi@example.com', 'Budi', 'selesai');
      assert.deepStrictEqual(result, {
        channel: 'email',
        mode: 'demo',
        sent: false,
        preview: 'Halo Budi, Pengerjaan kacamata telah selesai. Status saat ini: SELESAI.'
      });
    } finally {
      console.log = originalLog;
    }
  });

  it('sendWANotification menghasilkan pratinjau demo tanpa mengirim WhatsApp', async () => {
    const originalLog = console.log;
    console.log = () => {};
    try {
      const result = await sendWANotification('081234567890', 'Budi', 'selesai');
      assert.deepStrictEqual(result, {
        channel: 'whatsapp',
        mode: 'demo',
        sent: false,
        preview: 'Halo Budi, Pengerjaan kacamata telah selesai. Status saat ini: SELESAI.'
      });
    } finally {
      console.log = originalLog;
    }
  });

  it('pratinjau notifikasi tetap tersedia jika nomor kontak tidak ada', async () => {
    const originalLog = console.log;
    console.log = () => {};
    try {
      const result = await sendWANotification(null, 'Ani', 'diantar');
      assert.strictEqual(result.sent, false);
      assert.match(result.preview, /DIANTAR/);
    } finally {
      console.log = originalLog;
    }
  });
});

describe('Pengujian Fitur 3: Unggah Foto Kacamata & Resep Optik', () => {
  it('saveBase64Image harus mengembalikan null jika input kosong (fitur bersifat opsional)', () => {
    assert.strictEqual(saveBase64Image(null, 'test'), null);
    assert.strictEqual(saveBase64Image('', 'test'), null);
    assert.strictEqual(saveBase64Image(undefined, 'test'), null);
  });
  it('saveBase64Image harus mempertahankan URL existing', () => {
    assert.strictEqual(saveBase64Image('/uploads/sample.jpg', 'test'), '/uploads/sample.jpg');
  });
  it('saveBase64Image harus menyimpan base64 valid ke disk server /uploads/', () => {
    const b64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const r = saveBase64Image(b64, 'test-unit');
    assert.ok(typeof r === 'string'); assert.ok(r.startsWith('/uploads/')); assert.ok(r.endsWith('.png'));
  });
  it('saveBase64Image harus menolak jika format bukan gambar atau ukuran melebihi 5 MB', () => {
    const textFile = 'data:text/plain;base64,SGVsbG8gV29ybGQ=';
    assert.strictEqual(saveBase64Image(textFile, 'test'), null);
    const hugeBuffer = Buffer.alloc(5.2 * 1024 * 1024, 'a').toString('base64');
    const hugeImage = `data:image/jpeg;base64,${hugeBuffer}`;
    assert.strictEqual(saveBase64Image(hugeImage, 'test'), null);
  });
});

describe('Pengujian Fitur 4: Integrasi Payment Gateway (Metode & Simulasi Midtrans)', () => {
  it('VALID_METODE_PEMBAYARAN harus mencakup QRIS, VA, e-Wallet, dan COD', () => {
    assert.ok(Array.isArray(VALID_METODE_PEMBAYARAN));
    ['qris','bca_va','bni_va','bri_va','mandiri_va','gopay','shopeepay','cod'].forEach(m => assert.ok(VALID_METODE_PEMBAYARAN.includes(m), `Missing: ${m}`));
  });
});

describe('Pengujian Fitur 5: Penugasan Kurir Cerdas (Auto-Assign like Gojek/Grab)', () => {
  it('COURIER_POOL harus menyediakan armada kurir internal optik', () => {
    assert.ok(Array.isArray(COURIER_POOL));
    assert.ok(COURIER_POOL.length >= 3);
    COURIER_POOL.forEach(k => {
      assert.ok(k.nama && typeof k.nama === 'string');
      assert.ok(k.telepon && typeof k.telepon === 'string');
      assert.ok(k.kendaraan && typeof k.kendaraan === 'string');
    });
  });

  it('autoAssignCourier harus menugaskan kurir secara deterministik dan merata', () => {
    const kurir1 = autoAssignCourier(1);
    const kurir2 = autoAssignCourier(2);
    const kurir3 = autoAssignCourier(3);
    assert.ok(kurir1 && kurir1.nama);
    assert.ok(kurir2 && kurir2.nama);
    assert.ok(kurir3 && kurir3.nama);
    // Round-robin cycle
    assert.strictEqual(autoAssignCourier(1).nama, kurir1.nama);
    assert.strictEqual(autoAssignCourier(4).nama, kurir1.nama);
  });
});

describe('Pengujian Fitur 6: Alokasi Kurir Terdekat Secara Acak Sesuai Alamat Penjemputan (Foto 2)', () => {
  it('geocodeSurabayaAddress harus memetakan kata kunci wilayah Surabaya ke koordinat yang sesuai', () => {
    const geoSukolilo = geocodeSurabayaAddress('Jl. Keputih Tegal No. 20, Sukolilo, Surabaya');
    assert.strictEqual(geoSukolilo.lat, -7.2890);
    assert.strictEqual(geoSukolilo.lng, 112.7950);
    assert.match(geoSukolilo.wilayah, /Sukolilo/i);

    const geoRungkut = geocodeSurabayaAddress('Rungkut Madya No. 1, Surabaya');
    assert.strictEqual(geoRungkut.lat, -7.3180);
    assert.strictEqual(geoRungkut.lng, 112.7800);
    assert.match(geoRungkut.wilayah, /Rungkut/i);

    const geoGubeng = geocodeSurabayaAddress('Jl. Raya Gubeng No. 15, Surabaya');
    assert.strictEqual(geoGubeng.lat, -7.2750);
    assert.strictEqual(geoGubeng.lng, 112.7530);
    assert.match(geoGubeng.wilayah, /Gubeng/i);
  });

  it('calculateDistanceKm harus menghitung jarak Haversine antar koordinat dengan presisi', () => {
    const distZero = calculateDistanceKm(-7.2625, 112.7485, -7.2625, 112.7485);
    assert.strictEqual(distZero, 0);

    const distOptikKeSukolilo = calculateDistanceKm(-7.2625, 112.7485, -7.2890, 112.7950);
    assert.ok(distOptikKeSukolilo >= 4 && distOptikKeSukolilo <= 8, `Distance: ${distOptikKeSukolilo}`);
  });

  it('findNearestRandomCourier harus mengalokasikan kurir acak yang berjarak sangat dekat (< 1.5 km) dari alamat jemput (Foto 2)', () => {
    const destLat = -7.2890;
    const destLng = 112.7950;
    const allocation = findNearestRandomCourier(destLat, destLng, 'Sukolilo');

    assert.ok(allocation.kurir && allocation.kurir.nama);
    assert.ok(typeof allocation.kurirLat === 'number');
    assert.ok(typeof allocation.kurirLng === 'number');
    assert.ok(allocation.jarakKm < 1.5, `Jarak kurir ke pelanggan (${allocation.jarakKm} km) harus kurang dari 1.5 km`);
    assert.ok(allocation.jarakKm > 0, `Jarak kurir harus lebih dari 0 km`);
    assert.match(allocation.trackingStatus, /Kurir terdekat/i);
  });

  it('resetLayananAutoIncrement harus terdefinisi sebagai fungsi controller', () => {
    const { resetLayananAutoIncrement } = require('../controllers/layananController');
    assert.strictEqual(typeof resetLayananAutoIncrement, 'function');
  });
});




describe('Pengujian Fitur 7: Google Maps Indonesia & Geocoding Wilayah Jakarta & Tangerang', () => {
  it('geocodeJakartaTangerangAddress harus memetakan kata kunci Jakarta & Tangerang ke koordinat GPS yang sesuai', () => {
    const geoJaksel = geocodeJakartaTangerangAddress('Jl. Jend. Sudirman No. 25, Kebayoran Baru, Jakarta Selatan');
    assert.strictEqual(geoJaksel.lat, -6.2205);
    assert.strictEqual(geoJaksel.lng, 106.8270);
    assert.match(geoJaksel.wilayah, /Jakarta Selatan/i);

    const geoJakpus = geocodeJakartaTangerangAddress('Jl. MH Thamrin No. 1, Menteng, Jakarta Pusat');
    assert.strictEqual(geoJakpus.lat, -6.2088);
    assert.strictEqual(geoJakpus.lng, 106.8456);
    assert.match(geoJakpus.wilayah, /Jakarta Pusat/i);

    const geoTangsel = geocodeJakartaTangerangAddress('Jl. Boulevard BSD Timur, Serpong, Tangerang Selatan');
    assert.strictEqual(geoTangsel.lat, -6.3016);
    assert.strictEqual(geoTangsel.lng, 106.6534);
    assert.match(geoTangsel.wilayah, /Tangerang Selatan/i);

    const geoTangerang = geocodeJakartaTangerangAddress('Karawaci, Kota Tangerang');
    assert.strictEqual(geoTangerang.lat, -6.1783);
    assert.strictEqual(geoTangerang.lng, 106.6319);
    assert.match(geoTangerang.wilayah, /Kota Tangerang/i);
  });

  it('COURIER_POOL armada kurir harus memiliki plat nomor B resmi wilayah Jakarta & Tangerang', () => {
    COURIER_POOL.forEach(k => {
      assert.match(k.kendaraan, /\(B\s+\d+/i, `Kendaraan kurir ${k.nama} harus berplat nomor B (Jakarta & Tangerang)`);
    });
  });

  it('findNearestRandomCourier harus mengalokasikan kurir terdekat (< 1.5 km) di wilayah Jakarta & Tangerang', () => {
    const destLat = -6.2205; // Jakarta Selatan
    const destLng = 106.8270;
    const allocation = findNearestRandomCourier(destLat, destLng, 'Jakarta Selatan');

    assert.ok(allocation.kurir && allocation.kurir.nama);
    assert.ok(typeof allocation.kurirLat === 'number');
    assert.ok(typeof allocation.kurirLng === 'number');
    assert.ok(allocation.jarakKm < 1.5, `Jarak kurir ke titik jemput Jakarta (${allocation.jarakKm} km) harus kurang dari 1.5 km`);
    assert.match(allocation.trackingStatus, /Kurir terdekat/i);
  });
});
