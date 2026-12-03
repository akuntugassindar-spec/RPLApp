const crypto = require('crypto');

const MIDTRANS_ENDPOINTS = {
  'midtrans-sandbox': {
    api: 'https://api.sandbox.midtrans.com',
    snap: 'https://app.sandbox.midtrans.com'
  },
  'midtrans-production': {
    api: 'https://api.midtrans.com',
    snap: 'https://app.midtrans.com'
  }
};

const getPaymentMode = () => {
  const mode = process.env.PAYMENT_MODE || 'demo';
  if (!['demo', 'midtrans-sandbox', 'midtrans-production'].includes(mode)) {
    throw new Error('PAYMENT_MODE must be "demo", "midtrans-sandbox", or "midtrans-production".');
  }
  if (mode === 'midtrans-production') {
    if (process.env.NODE_ENV !== 'production' || process.env.PAYMENT_ENABLE_LIVE !== 'true') {
      throw new Error('Production payments require NODE_ENV=production and PAYMENT_ENABLE_LIVE=true.');
    }
    const frontendUrl = process.env.FRONTEND_URL || '';
    if (!/^https:\/\//i.test(frontendUrl) || /localhost|127\.0\.0\.1/i.test(frontendUrl)) {
      throw new Error('Production payments require a public HTTPS FRONTEND_URL.');
    }
  }
  return mode;
};

const getServerKey = () => {
  const mode = getPaymentMode();
  const serverKey = mode === 'midtrans-production'
    ? process.env.MIDTRANS_PRODUCTION_SERVER_KEY
    : process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    const variable = mode === 'midtrans-production'
      ? 'MIDTRANS_PRODUCTION_SERVER_KEY'
      : 'MIDTRANS_SERVER_KEY';
    throw new Error(`${variable} is required when PAYMENT_MODE=${mode}.`);
  }
  return serverKey;
};

const midtransRequest = async (url, options = {}, serverKey = getServerKey()) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(body?.status_message || `Midtrans returned HTTP ${response.status}.`);
      error.statusCode = response.status;
      throw error;
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
};

const createSnapTransaction = async ({ orderId, grossAmount, customerDetails, finishUrl }) => {
  const mode = getPaymentMode();
  if (mode === 'demo') {
    throw new Error('Midtrans checkout is unavailable while PAYMENT_MODE=demo.');
  }
  const endpoints = MIDTRANS_ENDPOINTS[mode];
  const response = await midtransRequest(`${endpoints.snap}/snap/v1/transactions`, {
    method: 'POST',
    body: JSON.stringify({
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount
      },
      customer_details: customerDetails,
      callbacks: { finish: finishUrl },
      enabled_payments: ['qris', 'bank_transfer', 'gopay', 'shopeepay']
    })
  });
  if (!response?.token || !response?.redirect_url) {
    throw new Error('Midtrans did not return a valid Snap checkout URL.');
  }
  return { token: response.token, redirectUrl: response.redirect_url };
};

const getTransactionStatus = (orderId, mode = getPaymentMode()) => {
  const endpoints = MIDTRANS_ENDPOINTS[mode];
  if (!endpoints) throw new Error(`Unsupported Midtrans payment mode: ${mode}`);
  return midtransRequest(`${endpoints.api}/v2/${encodeURIComponent(orderId)}/status`);
};

const isValidNotificationSignature = (notification, serverKey) => {
  if (!serverKey || !notification?.order_id || !notification?.status_code || !notification?.gross_amount || !notification?.signature_key) {
    return false;
  }
  const expected = crypto
    .createHash('sha512')
    .update(`${notification.order_id}${notification.status_code}${notification.gross_amount}${serverKey}`)
    .digest();
  let actual;
  try {
    actual = Buffer.from(notification.signature_key, 'hex');
  } catch {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

module.exports = {
  getPaymentMode,
  getServerKey,
  createSnapTransaction,
  getTransactionStatus,
  isValidNotificationSignature
};
