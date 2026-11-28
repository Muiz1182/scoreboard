const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const qrcodeTerminal = require('qrcode-terminal');

const config = require('./config');
const db = require('./db');
const { runMigrations } = require('./migrate');
const { sessionMiddleware, initDefaultAdmin, requireAuth } = require('./auth');
const authRoutes = require('./routes/auth');
const matchRoutes = require('./routes/matches');
const { setupSocketIO } = require('./socket');

const app = express();
const server = http.createServer(app);

// Inisialisasi Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
app.set('io', io);

// Setup Socket.IO logic
setupSocketIO(io, sessionMiddleware);

// Middleware Keamanan Helmet (dengan CSP yang mengizinkan WebSocket dan script lokal)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:', 'http:', 'https:']
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

// Rate limiter untuk rute autentikasi (mencegah brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 30,
  message: { error: 'Terlalu banyak percobaan masuk. Silakan coba lagi nanti.' },
  standardHeaders: true,
  legacyHeaders: false
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMiddleware);

// Static assets
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use('/public', express.static(path.join(__dirname, '..', 'public')));

// Serve obs-websocket-js untuk browser di halaman /setup
app.use(
  '/vendor/obs-ws.global.js',
  express.static(path.join(__dirname, '..', 'node_modules', 'obs-websocket-js', 'dist', 'obs-ws.global.js'))
);

// Rute API
app.use('/api/auth', authLimiter, authRoutes);
app.use('/auth', authLimiter, authRoutes);
app.use('/api/matches', matchRoutes);

// Rute Halaman Web
app.get('/', (req, res) => {
  res.redirect('/matches');
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login', 'index.html'));
});

app.get('/matches', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'matches', 'index.html'));
});

app.get('/control/:id', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'control', 'index.html'));
});

// Overlay bersifat read-only untuk Browser Source OBS (tanpa cache agar selalu mutakhir)
app.get('/overlay/:id', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(__dirname, '..', 'public', 'overlay', 'index.html'));
});

app.get('/setup', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'setup', 'index.html'));
});

// Deteksi IP Lokal untuk terminal & QR code
function getLocalIpAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses.length > 0 ? addresses : ['127.0.0.1'];
}

// Handler Error Server
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[ERROR] Port ${config.port} sedang digunakan oleh aplikasi lain.`);
    console.error(`Ganti port di file .env (misal PORT=3001) atau hentikan proses yang memakai port ${config.port}.\n`);
  } else {
    console.error('\n[ERROR SERVER]', err.message);
  }
  process.exit(1);
});

// Startup Server
async function startServer() {
  console.log('='.repeat(65));
  console.log('   BASKET SCOREBOARD LIVE - SERVER BROADCAST');
  console.log('='.repeat(65));

  try {
    // 1. Cek & jalankan migrasi database
    console.log('[DATABASE] Memeriksa koneksi dan menjalankan migrasi skema...');
    await runMigrations();

    // 2. Inisialisasi admin
    await initDefaultAdmin();

    // 3. Listen server
    server.listen(config.port, '0.0.0.0', () => {
      const localIps = getLocalIpAddresses();
      const primaryIp = localIps[0];
      const controlUrl = `http://${primaryIp}:${config.port}/matches`;
      const obsOverlayExample = `http://localhost:${config.port}/overlay/<ID_PERTANDINGAN>`;
      const obsSetupUrl = `http://localhost:${config.port}/setup`;

      console.log('\n[SERVER AKTIF]');
      console.log(`- Local OBS Overlay : http://localhost:${config.port}/overlay/:matchId`);
      console.log(`- Setup OBS Studio  : ${obsSetupUrl}`);
      console.log(`- Operator HP/Laptop: ${controlUrl}`);
      if (localIps.length > 1) {
        console.log(`- Pilihan IP Lain   : ${localIps.map((ip) => `http://${ip}:${config.port}`).join(', ')}`);
      }
      console.log('\n[PINDAI QR DARI HP OPERATOR UNTUK MEMBUKA PANEL]:');
      qrcodeTerminal.generate(controlUrl, { small: true });
      console.log('='.repeat(65) + '\n');
    });
  } catch (err) {
    console.error('[STARTUP GAGAL] Tidak dapat memulai server:', err.message);
    console.error('Pastikan PostgreSQL berjalan dan konfigurasi DATABASE_URL di .env sudah benar.');
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server };
