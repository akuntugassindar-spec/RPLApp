/**

 * Server Utama - Sistem Informasi Layanan Antar-Jemput Kacamata

 * Framework: Express.js

 * Database: MySQL2

 */



const express = require('express');

const cors = require('cors');

const dotenv = require('dotenv');



// Muat variabel lingkungan

const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });



// Inisialisasi koneksi database
const db = require('./config/db');
db.ready = db.initialize();



// Import rute-rute aplikasi

const authRoutes = require('./routes/authRoutes');

const layananRoutes = require('./routes/layananRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

const detailLayananRoutes = require('./routes/detailLayananRoutes');



// Buat instance aplikasi Express

const app = express();



// Konfigurasi Middleware Global

// BUG-05 Fix: CORS origin dinamis untuk domain produksi Vercel, preview, dan localhost
const allowedOrigins = [
  'https://optikexpress.vercel.app',
  'https://optikexpress-sindar.vercel.app',
  'https://rplapp.vercel.app',
  'http://localhost:3000',
  'http://localhost:5000'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
}));



app.use(express.json({ limit: '50mb' })); // Parser payload JSON (limit dinaikkan untuk upload foto Base64)

app.use(express.urlencoded({ extended: true, limit: '50mb' })); // Parser form-data / x-www-form-urlencoded



// Sajikan folder uploads foto kacamata & resep secara statis

const staticUploadsDir = process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, 'uploads');

app.use('/uploads', express.static(staticUploadsDir));



// Rute Pengecekan Status Server (Health Check)

app.get('/', (req, res) => {

  res.status(200).json({

    success: true,

    message: 'Selamat Datang di API Sistem Informasi Layanan Antar-Jemput Kacamata',

    version: '1.0.0',

    endpoints: {

      auth: '/api/auth',

      layanan: '/api/layanan',

      detail_layanan: '/api/detail-layanan'

    }

  });

});



app.get('/api/health', (req, res) => {

  res.status(200).json({

    status: 'UP',

    service: 'OptikExpress API',

    version: '1.1.0',

    environment: process.env.NODE_ENV || 'development',

    uptimeSeconds: Math.floor(process.uptime()),

    timestamp: new Date().toISOString()

  });

});

app.use('/api', async (req, res, next) => {
  try {
    const initialization = await db.initialize();
    if (!initialization.ready) {
      const error = initialization.error;
      console.error('[Database Readiness Error]:', error.code || error.message);
      return res.status(503).json({
        success: false,
        message: 'Layanan sementara tidak tersedia karena database belum siap.',
        errorCode: typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
          ? error.code
          : 'DATABASE_INITIALIZATION_FAILED'
      });
    }
    next();
  } catch (error) {
    console.error('[Database Readiness Error]:', error.code || error.message);
    res.status(503).json({
      success: false,
      message: 'Layanan sementara tidak tersedia karena database belum siap.',
      errorCode: typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
        ? error.code
        : 'DATABASE_INITIALIZATION_FAILED'
    });
  }
});


// Pendaftaran Endpoint Rute API

app.use('/api/auth', authRoutes);

app.use('/api/payments', paymentRoutes);

app.use('/api/layanan', layananRoutes);

// Kompatibilitas rute admin: /api/admin/layanan dan /api/admin/layanan/:id
app.use('/api/admin/layanan', layananRoutes);

app.use('/api/detail-layanan', detailLayananRoutes);



// ============================================================



// Production: Sajikan Frontend React Build dari Express



// ============================================================



if (process.env.NODE_ENV === 'production') {



  const frontendBuildPath = path.join(__dirname, '..', 'frontend', 'build');



  app.use(express.static(frontendBuildPath));







  // React Router catch-all: kembalikan index.html untuk rute non-API



  app.get('*', (req, res, next) => {



    if (req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/uploads/')) {



      return next(); // Biarkan rute API/uploads ditangani handler berikutnya



    }



    res.sendFile(path.join(frontendBuildPath, 'index.html'));



  });



}







// Handler untuk Rute 404 (Tidak Ditemukan)

app.use((req, res, next) => {

  res.status(404).json({

    success: false,

    message: `Rute '${req.method} ${req.originalUrl}' tidak ditemukan pada server ini.`

  });

});



// Handler Penanganan Error Global (Internal Server Error)

app.use((err, req, res, next) => {

  console.error('[Unhandled Server Error]:', err.stack || err.message);

  res.status(err.status || 500).json({

    success: false,

    message: err.message || 'Terjadi kesalahan internal pada server.',

    error: process.env.NODE_ENV === 'development' ? err.stack : undefined

  });

});



// Jalankan Server pada Port yang Ditentukan

const PORT = process.env.PORT || 5000;

const HOST = process.env.HOST || '0.0.0.0';



const server = app.listen(PORT, HOST, () => {

  console.log('====================================================');

  console.log(` Server Layanan Kacamata berjalan aktif`);

  console.log(` URL: http://localhost:${PORT}`);

  console.log(` Mode: ${process.env.NODE_ENV || 'development'}`);

  console.log('====================================================');

});



server.on('error', (err) => {

  if (err.code === 'EADDRINUSE') {

    console.error(`\n[Server Error]: Port ${PORT} sedang digunakan oleh proses lain (EADDRINUSE).\n`);

    process.exit(1);

  } else {

    console.error('[Server Error]:', err);

    process.exit(1);

  }

});



module.exports = app;
