const { randomUUID } = require('crypto');
const db = require('../config/db');
const {
  getPaymentMode,
  getServerKey,
  createSnapTransaction,
  getTransactionStatus,
  isValidNotificationSignature
} = require('../services/midtransService');

const getPaymentConfig = (req, res) => {
  try {
    return res.json({
      success: true,
      data: { mode: getPaymentMode() }
    });
  } catch (error) {
    console.error('[Payment Config Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Konfigurasi mode pembayaran tidak valid.' });
  }
};

const createMidtransCheckout = async (req, res) => {
  let connection;
  let transactionId;
  let payment;
  let mode;
  const isProduction = () => mode === 'midtrans-production';
  try {
    mode = getPaymentMode();
    if (mode === 'demo') {
      return res.status(409).json({ success: false, message: 'Integrasi Midtrans tidak sedang diaktifkan.' });
    }
    getServerKey();
    const layananId = req.params.id;
    const { role, id: userId } = req.user;
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [orders] = await connection.query(
      `SELECT l.id, l.user_id, l.total_biaya, l.status_pembayaran, l.id_transaksi_pembayaran,
              u.nama, u.email, u.no_telepon
       FROM layanan l JOIN users u ON u.id = l.user_id
       WHERE l.id = ? FOR UPDATE`,
      [layananId]
    );
    if (!orders.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }
    const order = orders[0];
    if (role !== 'admin' && role !== 'kurir' && Number(order.user_id) !== Number(userId)) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'Akses ditolak.' });
    }
    if (mode === 'midtrans-production' &&
        (role !== 'pelanggan' || Number(order.user_id) !== Number(userId))) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'Checkout produksi hanya dapat dimulai oleh pemilik pesanan.' });
    }
    if (order.status_pembayaran === 'lunas') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'Tagihan sudah lunas.' });
    }

    const [pendingRows] = await connection.query(
      `SELECT id, id_transaksi, metode_pembayaran, nominal, gateway_redirect_url
       FROM pembayaran
       WHERE layanan_id = ? AND status_pembayaran = 'menunggu_pembayaran'
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [layananId]
    );
    const pending = pendingRows[0];
    const amount = Number(order.total_biaya);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: 'Nominal tagihan belum valid. Admin harus menetapkan biaya sebelum pembayaran dibuat.'
      });
    }

    const transactionPrefix = isProduction() ? 'MIDTRANS-PRD-' : 'MIDTRANS-SBX-';
    const gatewayMethod = 'qris';
    if (pending?.id_transaksi.startsWith(transactionPrefix)) {
      if (Number(pending.nominal) !== amount) {
        await connection.rollback();
        return res.status(409).json({ success: false, message: 'Nominal tagihan berubah. Hubungi admin sebelum membuat pembayaran baru.' });
      }
      if (pending.gateway_redirect_url) {
        await connection.commit();
        return res.json({
          success: true,
          message: 'Checkout Midtrans masih aktif.',
          data: {
            mode,
            transaction_id: pending.id_transaksi,
            redirect_url: pending.gateway_redirect_url,
            status_pembayaran: 'menunggu_pembayaran'
          }
        });
      }
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: 'Checkout Midtrans sedang diproses atau perlu diperiksa. Coba lagi beberapa saat.'
      });
    }

    if (pending) {
      await connection.query(
        "UPDATE pembayaran SET status_pembayaran = 'batal' WHERE id = ?",
        [pending.id]
      );
    }

    transactionId = `${transactionPrefix}${layananId}-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const [insertResult] = await connection.query(
      `INSERT INTO pembayaran
        (layanan_id, id_transaksi, metode_pembayaran, nominal, status_pembayaran, gateway_redirect_url)
       VALUES (?, ?, ?, ?, 'menunggu_pembayaran', NULL)`,
      [layananId, transactionId, gatewayMethod, amount]
    );
    payment = { id: insertResult.insertId, transactionId, amount };
    await connection.query(
      `UPDATE layanan
       SET total_biaya = ?, metode_pembayaran = ?,
           id_transaksi_pembayaran = ?, status_pembayaran = 'menunggu_pembayaran'
       WHERE id = ?`,
      [amount, gatewayMethod, transactionId, layananId]
    );
    await connection.commit();

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const checkout = await createSnapTransaction({
      orderId: transactionId,
      grossAmount: amount,
      customerDetails: {
        first_name: order.nama || 'Pelanggan',
        email: order.email || undefined,
        phone: order.no_telepon || undefined
      },
      finishUrl: `${frontendUrl}/pembayaran/${layananId}/konfirmasi`
    });

    await db.query(
      'UPDATE pembayaran SET gateway_redirect_url = ? WHERE id = ? AND status_pembayaran = ?',
      [checkout.redirectUrl, payment.id, 'menunggu_pembayaran']
    );
    return res.json({
      success: true,
      message: isProduction()
        ? 'Checkout QRIS Midtrans siap.'
        : 'Checkout QRIS Midtrans Sandbox siap. Gunakan data uji dari dashboard Midtrans.',
      data: {
        mode,
        transaction_id: transactionId,
        redirect_url: checkout.redirectUrl,
        status_pembayaran: 'menunggu_pembayaran'
      }
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Midtrans Checkout Rollback Error]:', rollbackError.message);
      }
    }
    if (payment?.id) {
      try {
        await db.query(
          "UPDATE pembayaran SET status_pembayaran = 'batal' WHERE id = ? AND gateway_redirect_url IS NULL",
          [payment.id]
        );
        await db.query(
          `UPDATE layanan SET status_pembayaran = 'belum_bayar', id_transaksi_pembayaran = NULL
           WHERE id = ? AND id_transaksi_pembayaran = ?`,
          [req.params.id, payment.transactionId]
        );
      } catch (cleanupError) {
        console.error('[Midtrans Checkout Cleanup Error]:', cleanupError.message);
      }
    }
    console.error('[Midtrans Checkout Error]:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Gagal menyiapkan checkout Midtrans. Periksa konfigurasi dan coba lagi.'
    });
  } finally {
    connection?.release();
  }
};

const handleMidtransNotification = async (req, res) => {
  const notification = req.body;
  let connection;
  try {
    const mode = getPaymentMode();
    if (mode === 'demo') return res.status(404).json({ success: false, message: 'Endpoint notifikasi pembayaran tidak aktif.' });
    const serverKey = getServerKey();
    if (!isValidNotificationSignature(notification, serverKey)) {
      return res.status(401).json({ success: false, message: 'Signature notifikasi tidak valid.' });
    }

    const status = await getTransactionStatus(notification.order_id, mode);
    if (status.order_id !== notification.order_id ||
        Number(status.gross_amount) !== Number(notification.gross_amount) ||
        status.currency !== 'IDR') {
      return res.status(400).json({ success: false, message: 'Detail transaksi dari Midtrans tidak cocok.' });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT p.id, p.layanan_id, p.nominal, p.status_pembayaran, l.id_transaksi_pembayaran
       FROM pembayaran p JOIN layanan l ON l.id = p.layanan_id
       WHERE p.id_transaksi = ? FOR UPDATE`,
      [status.order_id]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    }

    const payment = rows[0];
    if (Number(payment.nominal) !== Number(status.gross_amount)) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Nominal transaksi tidak cocok.' });
    }

    let paymentStatus = null;
    if (status.transaction_status === 'settlement' ||
        (status.transaction_status === 'capture' && status.fraud_status === 'accept')) {
      paymentStatus = 'lunas';
    } else if (status.transaction_status === 'expire') {
      paymentStatus = 'kedaluwarsa';
    } else if (['cancel', 'deny'].includes(status.transaction_status)) {
      paymentStatus = 'batal';
    } else if (status.transaction_status === 'pending') {
      paymentStatus = 'menunggu_pembayaran';
    }

    if (paymentStatus) {
      await connection.query(
        `UPDATE pembayaran
         SET status_pembayaran = ?,
             waktu_pembayaran = CASE WHEN ? = 'lunas' THEN CURRENT_TIMESTAMP ELSE waktu_pembayaran END
         WHERE id = ?`,
        [paymentStatus, paymentStatus, payment.id]
      );
      if (payment.id_transaksi_pembayaran === status.order_id) {
        await connection.query(
          'UPDATE layanan SET status_pembayaran = ? WHERE id = ? AND id_transaksi_pembayaran = ?',
          [paymentStatus === 'lunas' ? 'lunas' : paymentStatus === 'menunggu_pembayaran' ? 'menunggu_pembayaran' : 'belum_bayar', payment.layanan_id, status.order_id]
        );
      }
    }

    await connection.commit();
    return res.status(200).json({ success: true });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Midtrans Notification Rollback Error]:', rollbackError.message);
      }
    }
    console.error('[Midtrans Notification Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Notifikasi pembayaran belum dapat diproses.' });
  } finally {
    connection?.release();
  }
};

module.exports = {
  getPaymentConfig,
  createMidtransCheckout,
  handleMidtransNotification
};
