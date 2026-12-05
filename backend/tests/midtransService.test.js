const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const midtransService = require('../services/midtransService');

describe('Midtrans Sandbox service', () => {
  it('uses demo mode by default and rejects unsupported modes', () => {
    const originalMode = process.env.PAYMENT_MODE;
    delete process.env.PAYMENT_MODE;
    assert.strictEqual(midtransService.getPaymentMode(), 'demo');
    process.env.PAYMENT_MODE = 'production';
    assert.throws(() => midtransService.getPaymentMode(), /PAYMENT_MODE/);
    if (originalMode === undefined) delete process.env.PAYMENT_MODE;
    else process.env.PAYMENT_MODE = originalMode;
  });

  it('refuses production mode without explicit live enablement and public HTTPS URL', () => {
    const original = {
      mode: process.env.PAYMENT_MODE,
      enabled: process.env.PAYMENT_ENABLE_LIVE,
      nodeEnv: process.env.NODE_ENV,
      frontendUrl: process.env.FRONTEND_URL
    };
    process.env.PAYMENT_MODE = 'midtrans-production';
    process.env.PAYMENT_ENABLE_LIVE = 'false';
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://shop.example.test';
    assert.throws(() => midtransService.getPaymentMode(), /PAYMENT_ENABLE_LIVE/);

    process.env.PAYMENT_ENABLE_LIVE = 'true';
    process.env.FRONTEND_URL = 'http://localhost:3000';
    assert.throws(() => midtransService.getPaymentMode(), /public HTTPS/);

    if (original.mode === undefined) delete process.env.PAYMENT_MODE;
    else process.env.PAYMENT_MODE = original.mode;
    if (original.enabled === undefined) delete process.env.PAYMENT_ENABLE_LIVE;
    else process.env.PAYMENT_ENABLE_LIVE = original.enabled;
    if (original.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original.nodeEnv;
    if (original.frontendUrl === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = original.frontendUrl;
  });

  it('validates Midtrans notification signatures and rejects tampering', () => {
    const serverKey = 'sandbox-server-key';
    const notification = {
      order_id: 'MIDTRANS-SBX-1',
      status_code: '200',
      gross_amount: '150000.00'
    };
    notification.signature_key = crypto
      .createHash('sha512')
      .update(`${notification.order_id}${notification.status_code}${notification.gross_amount}${serverKey}`)
      .digest('hex');

    assert.strictEqual(midtransService.isValidNotificationSignature(notification, serverKey), true);
    assert.strictEqual(
      midtransService.isValidNotificationSignature({ ...notification, gross_amount: '1.00' }, serverKey),
      false
    );
    assert.strictEqual(
      midtransService.isValidNotificationSignature({ ...notification, signature_key: 'invalid' }, serverKey),
      false
    );
  });

  it('creates Snap checkout using server-side credentials and sandbox URL', async () => {
    const originalServerKey = process.env.MIDTRANS_SERVER_KEY;
    const originalMode = process.env.PAYMENT_MODE;
    const originalFetch = global.fetch;
    process.env.PAYMENT_MODE = 'midtrans-sandbox';
    process.env.MIDTRANS_SERVER_KEY = 'sandbox-server-key';
    let request;
    global.fetch = async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        async json() {
          return { token: 'snap-token', redirect_url: 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token' };
        }
      };
    };

    try {
      const checkout = await midtransService.createSnapTransaction({
        orderId: 'MIDTRANS-SBX-10-123',
        grossAmount: 150000,
        customerDetails: { first_name: 'Pelanggan', email: 'customer@example.test' },
        finishUrl: 'http://localhost:3000/pembayaran/10/konfirmasi'
      });
      assert.strictEqual(checkout.token, 'snap-token');
      assert.match(request.url, /^https:\/\/app\.sandbox\.midtrans\.com\/snap\/v1\/transactions$/);
      assert.match(request.options.headers.Authorization, /^Basic /);
      const payload = JSON.parse(request.options.body);
      assert.strictEqual(payload.transaction_details.gross_amount, 150000);
      assert.strictEqual(payload.callbacks.finish, 'http://localhost:3000/pembayaran/10/konfirmasi');
      assert.deepStrictEqual(payload.enabled_payments, ['qris']);
    } finally {
      global.fetch = originalFetch;
      if (originalMode === undefined) delete process.env.PAYMENT_MODE;
      else process.env.PAYMENT_MODE = originalMode;
      if (originalServerKey === undefined) delete process.env.MIDTRANS_SERVER_KEY;
      else process.env.MIDTRANS_SERVER_KEY = originalServerKey;
    }
  });

  it('uses production endpoints only with explicit production safeguards', async () => {
    const original = {
      mode: process.env.PAYMENT_MODE,
      enabled: process.env.PAYMENT_ENABLE_LIVE,
      nodeEnv: process.env.NODE_ENV,
      frontendUrl: process.env.FRONTEND_URL,
      serverKey: process.env.MIDTRANS_PRODUCTION_SERVER_KEY
    };
    const originalFetch = global.fetch;
    process.env.PAYMENT_MODE = 'midtrans-production';
    process.env.PAYMENT_ENABLE_LIVE = 'true';
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://shop.example.test';
    process.env.MIDTRANS_PRODUCTION_SERVER_KEY = 'production-server-key';
    let requestUrl;
    let requestBody;
    global.fetch = async (url, options) => {
      requestUrl = url;
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        async json() {
          return { token: 'production-token', redirect_url: 'https://app.midtrans.com/snap/v2/vtweb/production-token' };
        }
      };
    };

    try {
      const checkout = await midtransService.createSnapTransaction({
        orderId: 'MIDTRANS-PRD-10-123',
        grossAmount: 150000,
        customerDetails: { first_name: 'Pelanggan' },
        finishUrl: 'https://shop.example.test/pembayaran/10/konfirmasi'
      });
      assert.strictEqual(checkout.token, 'production-token');
      assert.match(requestUrl, /^https:\/\/app\.midtrans\.com\/snap\/v1\/transactions$/);
      assert.deepStrictEqual(requestBody.enabled_payments, ['qris']);
    } finally {
      global.fetch = originalFetch;
      for (const [key, value] of Object.entries({
        PAYMENT_MODE: original.mode,
        PAYMENT_ENABLE_LIVE: original.enabled,
        NODE_ENV: original.nodeEnv,
        FRONTEND_URL: original.frontendUrl,
        MIDTRANS_PRODUCTION_SERVER_KEY: original.serverKey
      })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
