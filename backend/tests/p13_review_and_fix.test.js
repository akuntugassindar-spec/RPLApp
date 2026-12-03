const test = require('node:test');
const assert = require('node:assert/strict');
const { register } = require('../controllers/authController');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
  return res;
}

test('Pertemuan 13: Finding & Fixing Bug + Small Feature', async (t) => {
  await t.test('BUG-P13-01 Fix: register() menolak password kurang dari 6 karakter (HTTP 400)', async () => {
    const req = {
      body: {
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        password: '123'
      }
    };
    const res = createMockRes();
    await register(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /6 karakter/i);
  });

  await t.test('BUG-P13-01 Fix: register() menolak password hanya spasi kosong (HTTP 400)', async () => {
    const req = {
      body: {
        nama: 'Budi Santoso',
        email: 'budi@example.com',
        password: '      '
      }
    };
    const res = createMockRes();
    await register(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });

  await t.test('BUG-P13-01 Fix: register() menolak format email tidak valid setelah di-trim (HTTP 400)', async () => {
    const req = {
      body: {
        nama: 'Budi Santoso',
        email: '   bukan-email-valid   ',
        password: 'password123'
      }
    };
    const res = createMockRes();
    await register(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /Format email tidak valid/i);
  });
});
