const bcrypt = require('bcryptjs');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const db = require('./db');
const config = require('./config');

const sessionMiddleware = session({
  store: new pgSession({
    pool: db.pool,
    tableName: 'session',
    createTableIfMissing: false
  }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 hari
    httpOnly: true,
    secure: false, // lokal LAN/HTTP
    sameSite: 'lax'
  }
});

async function initDefaultAdmin() {
  try {
    const existing = await db.query('SELECT id FROM users WHERE username = $1', [config.adminUser]);
    const hash = await bcrypt.hash(config.adminPass, 10);

    if (existing.rows.length === 0) {
      await db.query(
        'INSERT INTO users (username, password_hash) VALUES ($1, $2)',
        [config.adminUser, hash]
      );
      console.log(`[AUTH] Pengguna admin '${config.adminUser}' berhasil dibuat.`);
    } else {
      // Perbarui password hash jika ADMIN_PASS di .env berubah
      await db.query(
        'UPDATE users SET password_hash = $1 WHERE username = $2',
        [hash, config.adminUser]
      );
      console.log(`[AUTH] Pengguna admin '${config.adminUser}' siap digunakan.`);
    }
  } catch (err) {
    console.error('[AUTH] Gagal inisialisasi akun admin:', err.message);
  }
}

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }

  if (req.xhr || req.headers.accept?.includes('application/json') || req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
  }

  const redirectUrl = encodeURIComponent(req.originalUrl || '/matches');
  res.redirect(`/login?redirect=${redirectUrl}`);
}

module.exports = {
  sessionMiddleware,
  initDefaultAdmin,
  requireAuth
};
