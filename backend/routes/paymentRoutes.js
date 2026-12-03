const express = require('express');
const paymentController = require('../controllers/paymentController');

const router = express.Router();

router.get('/config', paymentController.getPaymentConfig);
router.post('/midtrans/notification', paymentController.handleMidtransNotification);

module.exports = router;
