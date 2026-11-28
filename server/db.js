const { Pool } = require('pg');
const config = require('./config');

const isTest = process.env.NODE_ENV === 'test';
const connectionString = isTest ? config.databaseUrlTest : config.databaseUrl;

const pool = new Pool({
  connectionString,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on('error', (err) => {
  console.error('[DATABASE] Error tak terduga pada client pool PostgreSQL:', err.message);
});

async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  if (process.env.DEBUG_SQL === '1') {
    console.log('[SQL]', { text, duration: `${duration}ms`, rows: res.rowCount });
  }
  return res;
}

async function getClient() {
  return await pool.connect();
}

async function testConnection(maxRetries = 5, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      return true;
    } catch (err) {
      console.warn(`[DATABASE] Percobaan koneksi ${attempt}/${maxRetries} gagal: ${err.message}`);
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  return false;
}

module.exports = {
  pool,
  query,
  getClient,
  testConnection
};
