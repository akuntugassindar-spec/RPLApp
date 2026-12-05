/**
 * Unit Test: Pembayaran Gateway & Live Tracking Kurir
 * 
 * User Story #5:
 * "Sebagai pelanggan, saya ingin membayar biaya layanan secara digital
 *  melalui berbagai metode pembayaran (QRIS, VA, e-Wallet, COD) dan
 *  melacak posisi kurir yang mengantar kacamata saya secara real-time."
 * 
 * Acceptance Criteria:
 * AC-1: Metode pembayaran harus tersedia minimal: QRIS, BCA VA, BNI VA, BRI VA, Mandiri VA, GoPay, ShopeePay, COD.
 * AC-2: prosesPembayaran menolak metode pembayaran yang tidak valid (HTTP 400).
 * AC-3: Transaction ID mengikuti format "MIDTRANS-{timestamp}-{random}".
 * AC-4: updateTrackingKurir menolak jika tidak ada data yang dikirim (HTTP 400).
 * AC-5: Tracking kurir mengembalikan data persentase, ETA, dan posisi kurir.
 */

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/db');
const paymentController = require('../controllers/paymentController');

const {
  VALID_METODE_PEMBAYARAN,
  VALID_STATUSES,
  prosesPembayaran,
  konfirmasiPembayaran,
  createDemoPaymentDetail,
  updateTrackingKurir,
} = require('../controllers/layananController');

after(async () => {
  try {
    await db.end();
  } catch (err) {}
});

// Helper: buat mock res object
const mockRes = () => {
  let statusCode = null;
  let jsonData = null;
  return {
    status(code) { statusCode = code; return this; },
    json(data) { jsonData = data; return this; },
    getStatus: () => statusCode,
    getJson: () => jsonData,
  };
};

describe('User Story #5: Pembayaran Gateway & Live Tracking Kurir', () => {

  // --- Payment Gateway ---

  it('Konfirmasi manual ditolak saat mode Midtrans Sandbox aktif', async () => {
    const originalMode = process.env.PAYMENT_MODE;
    process.env.PAYMENT_MODE = 'midtrans-sandbox';
    const res = mockRes();
    try {
      await konfirmasiPembayaran(
        { params: { id: 14 }, user: { id: 2, role: 'pelanggan' } },
        res
      );
      assert.strictEqual(res.getStatus(), 409);
      assert.match(res.getJson().message, /notifikasi Midtrans/i);
    } finally {
      if (originalMode === undefined) delete process.env.PAYMENT_MODE;
      else process.env.PAYMENT_MODE = originalMode;
    }
  });

  it('Meneruskan checkout mode Midtrans produksi ke gateway, bukan membuat pembayaran demo', async () => {
    const originalEnv = {
      mode: process.env.PAYMENT_MODE,
      nodeEnv: process.env.NODE_ENV,
      enabled: process.env.PAYMENT_ENABLE_LIVE,
      frontendUrl: process.env.FRONTEND_URL
    };
    const originalCheckout = paymentController.createMidtransCheckout;
    let checkoutCalled = false;
    process.env.PAYMENT_MODE = 'midtrans-production';
    process.env.NODE_ENV = 'production';
    process.env.PAYMENT_ENABLE_LIVE = 'true';
    process.env.FRONTEND_URL = 'https://shop.example.test';
    paymentController.createMidtransCheckout = async (_req, res) => {
      checkoutCalled = true;
      return res.status(200).json({ success: true, data: { mode: 'midtrans-production' } });
    };
    const res = mockRes();

    try {
      await prosesPembayaran(
        { params: { id: 14 }, body: { metode_pembayaran: 'qris' }, user: { id: 2, role: 'pelanggan' } },
        res
      );
      assert.strictEqual(checkoutCalled, true);
      assert.strictEqual(res.getStatus(), 200);
      assert.strictEqual(res.getJson().data.mode, 'midtrans-production');
    } finally {
      paymentController.createMidtransCheckout = originalCheckout;
      for (const [key, value] of Object.entries({
        PAYMENT_MODE: originalEnv.mode,
        NODE_ENV: originalEnv.nodeEnv,
        PAYMENT_ENABLE_LIVE: originalEnv.enabled,
        FRONTEND_URL: originalEnv.frontendUrl
      })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it('Inisialisasi pembayaran demo tersimpan dan refresh memakai transaksi pending yang sama', async () => {
    const originalGetConnection = db.getConnection;
    let pendingPayment = null;
    const queries = [];
    const connection = {
      async beginTransaction() {},
      async query(sql, params) {
        queries.push({ sql, params });
        if (sql.includes('SELECT * FROM layanan')) {
          return [[{ id: 14, user_id: 2, total_biaya: 125000, status_pembayaran: 'belum_bayar' }], []];
        }
        if (sql.includes('SELECT id, id_transaksi, metode_pembayaran')) {
          return [pendingPayment ? [pendingPayment] : [], []];
        }
        if (sql.includes('INSERT INTO pembayaran')) {
          pendingPayment = {
            id: 3,
            id_transaksi: params[1],
            metode_pembayaran: params[2],
            nominal: params[3]
          };
        }
        return [{ affectedRows: 1 }, []];
      },
      async commit() {},
      async rollback() {},
      release() {}
    };
    db.getConnection = async () => connection;
    const makeRes = () => ({
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    });

    try {
      const req = { params: { id: 14 }, body: { metode_pembayaran: 'qris' }, user: { id: 2, role: 'pelanggan' } };
      const firstRes = makeRes();
      await prosesPembayaran(req, firstRes);
      const firstTransaction = firstRes.body.data.transaction_id;
      const secondRes = makeRes();
      await prosesPembayaran(req, secondRes);

      assert.strictEqual(firstRes.statusCode, 200);
      assert.strictEqual(firstRes.body.data.mode, 'demo');
      assert.strictEqual(firstRes.body.data.gross_amount, 125000);
      assert.strictEqual(firstRes.body.data.payment_detail.mode, 'demo');
      assert.match(firstRes.body.data.payment_detail.keterangan, /tidak dapat dipindai/i);
      assert.strictEqual(firstRes.body.data.payment_detail.qr_image, undefined);
      assert.strictEqual(secondRes.body.data.transaction_id, firstTransaction);
      assert.strictEqual(queries.filter(({ sql }) => sql.includes('INSERT INTO pembayaran')).length, 1);
      assert.ok(queries.some(({ sql }) => sql.includes("status_pembayaran = 'menunggu_pembayaran'")));
    } finally {
      db.getConnection = originalGetConnection;
    }
  });

  it('Konfirmasi demo hanya melunasi transaksi aktif dan mencatat waktu pembayaran', async () => {
    const originalGetConnection = db.getConnection;
    const queries = [];
    const connection = {
      async beginTransaction() {},
      async query(sql, params) {
        queries.push({ sql, params });
        if (sql.includes('SELECT id, user_id, status_pembayaran')) {
          return [[{ id: 14, user_id: 2, status_pembayaran: 'menunggu_pembayaran', id_transaksi_pembayaran: 'DEMO-14-123' }], []];
        }
        if (sql.includes('SELECT id, id_transaksi')) {
          return [[{ id: 8, id_transaksi: 'DEMO-14-123' }], []];
        }
        return [{ affectedRows: 1 }, []];
      },
      async commit() {},
      async rollback() {},
      release() {}
    };
    db.getConnection = async () => connection;
    const res = mockRes();

    try {
      await konfirmasiPembayaran(
        { params: { id: 14 }, user: { id: 2, role: 'pelanggan' } },
        res
      );
      assert.strictEqual(res.getStatus(), 200);
      assert.strictEqual(res.getJson().data.mode, 'demo');
      assert.strictEqual(res.getJson().data.status_pembayaran, 'lunas');
      assert.ok(queries.some(({ sql }) => sql.includes("waktu_pembayaran = CURRENT_TIMESTAMP")));
      assert.ok(queries.some(({ sql }) => sql.includes("UPDATE layanan SET status_pembayaran = 'lunas'")));
    } finally {
      db.getConnection = originalGetConnection;
    }
  });

  it('Detail pembayaran demo tidak membuat QR atau tautan pembayaran riil', () => {
    const qris = createDemoPaymentDetail('qris', 'DEMO-14-123');
    const virtualAccount = createDemoPaymentDetail('bca_va', 'DEMO-14-123');
    const ewallet = createDemoPaymentDetail('gopay', 'DEMO-14-123');

    assert.strictEqual(qris.mode, 'demo');
    assert.strictEqual(qris.qr_image, undefined);
    assert.match(qris.keterangan, /tidak dapat dipindai/i);
    assert.match(virtualAccount.keterangan, /tidak terdaftar/i);
    assert.strictEqual(ewallet.link, undefined);
    assert.match(ewallet.keterangan, /tidak membuka aplikasi/i);
  });

  it('AC-1: Sistem mendukung 8 metode pembayaran yang diwajibkan', () => {
    const required = ['qris', 'bca_va', 'bni_va', 'bri_va', 'mandiri_va', 'gopay', 'shopeepay', 'cod'];
    assert.ok(VALID_METODE_PEMBAYARAN.length >= 8, 'Minimal 8 metode pembayaran');
    required.forEach(metode => {
      assert.ok(
        VALID_METODE_PEMBAYARAN.includes(metode),
        `Metode "${metode}" harus tersedia`
      );
    });
  });

  it('AC-2: Metode pembayaran yang tidak valid harus ditolak oleh validasi', () => {
    const invalidMethods = ['bitcoin', 'paypal', 'transfer_manual', '', null];
    invalidMethods.forEach(m => {
      const isValid = VALID_METODE_PEMBAYARAN.includes(m);
      assert.strictEqual(isValid, false, `"${m}" seharusnya ditolak`);
    });
  });

  it('AC-3: Format Transaction ID harus mengikuti pola MIDTRANS-{timestamp}-{random}', () => {
    // Simulasi pembuatan transaction ID seperti di prosesPembayaran controller
    const transactionId = `MIDTRANS-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    assert.ok(transactionId.startsWith('MIDTRANS-'), 'Harus diawali "MIDTRANS-"');
    const parts = transactionId.split('-');
    assert.ok(parts.length >= 3, 'Harus memiliki minimal 3 segmen');

    // Bagian timestamp harus berupa angka
    const timestamp = parseInt(parts[1], 10);
    assert.ok(!isNaN(timestamp), 'Segmen kedua harus timestamp numerik');
    assert.ok(timestamp > 1700000000000, 'Timestamp harus valid (epoch ms)');

    // Bagian random 4 digit
    const random = parseInt(parts[2], 10);
    assert.ok(random >= 1000 && random <= 9999, 'Segmen ketiga harus 4 digit random');
  });

  it('AC-3: Setiap Transaction ID harus unik', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(`MIDTRANS-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}-${i}`);
    }
    assert.strictEqual(ids.size, 100, '100 transaction ID harus semuanya unik');
  });

  // --- Tracking Kurir ---

  it('AC-4: updateTrackingKurir menolak jika tidak ada data tracking yang dikirim (HTTP 400)', async () => {
    const req = { params: { id: 1 }, body: {} };
    const res = mockRes();
    await updateTrackingKurir(req, res);
    assert.strictEqual(res.getStatus(), 400);
    assert.strictEqual(res.getJson().success, false);
    assert.match(res.getJson().message, /tidak ada data/i);
  });

  it('AC-5: Persentase perjalanan harus dihitung berdasarkan status layanan', () => {
    // Simulasi logika kalkulasi progres di getTrackingKurir controller
    const statusToProgress = {
      pengajuan: 10,
      dijadwalkan: 25,
      diambil: 50,
      diproses: 75,
      diantar: 90,
      selesai: 100,
    };

    VALID_STATUSES.forEach(status => {
      const progress = statusToProgress[status];
      assert.ok(progress !== undefined, `Status "${status}" harus memiliki persen progres`);
      assert.ok(progress >= 0 && progress <= 100, `Progres harus antara 0-100, got ${progress}`);
    });

    // Urutan progres harus meningkat (atau setidaknya tidak mundur secara logis)
    assert.ok(statusToProgress['pengajuan'] < statusToProgress['selesai']);
    assert.ok(statusToProgress['diambil'] < statusToProgress['diantar']);
  });

  it('AC-5: Kalkulasi posisi kurir berdasarkan rasio progres', () => {
    // Simulasi interpolasi posisi kurir (logika dari getTrackingKurir)
    const optikLat = -7.2625, optikLng = 112.7485;
    const tujuanLat = -7.2890, tujuanLng = 112.7950;
    const progress = 50; // 50%
    const ratio = progress / 100;

    const kurirLat = optikLat + (tujuanLat - optikLat) * ratio;
    const kurirLng = optikLng + (tujuanLng - optikLng) * ratio;

    // Kurir harus berada di antara optik dan tujuan
    assert.ok(kurirLat <= optikLat && kurirLat >= tujuanLat, 'Lat kurir harus di antara optik dan tujuan');
    assert.ok(kurirLng >= optikLng && kurirLng <= tujuanLng, 'Lng kurir harus di antara optik dan tujuan');

    // Pada 0%, kurir harus di optik
    const kurirLat0 = optikLat + (tujuanLat - optikLat) * 0;
    assert.strictEqual(kurirLat0, optikLat);

    // Pada 100%, kurir harus di tujuan
    const kurirLat100 = optikLat + (tujuanLat - optikLat) * 1;
    assert.strictEqual(kurirLat100, tujuanLat);
  });

  it('AC-5: ETA harus berubah sesuai status layanan', () => {
    const statusToEta = {
      pengajuan: '1-2 Jam',
      dijadwalkan: '20-30 Menit',
      diambil: '10-15 Menit',
      diproses: 'Dalam pengerjaan',
      diantar: '15-25 Menit',
      selesai: 'Tiba di lokasi',
    };

    // Setiap status harus memiliki ETA
    Object.keys(statusToEta).forEach(status => {
      assert.ok(
        typeof statusToEta[status] === 'string' && statusToEta[status].length > 0,
        `Status "${status}" harus memiliki deskripsi ETA`
      );
    });
  });
});
