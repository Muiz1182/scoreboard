const fs = require('fs');
const path = require('path');
const db = require('./db');

async function runMigrations() {
  const isConnected = await db.testConnection(5, 1000);
  if (!isConnected) {
    throw new Error('Tidak dapat terhubung ke database PostgreSQL setelah beberapa percobaan.');
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Buat tabel tracking migrasi jika belum ada
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    const migrationsDir = path.join(__dirname, '..', 'migrations');
    if (!fs.existsSync(migrationsDir)) {
      await client.query('COMMIT');
      return;
    }

    const files = fs.readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    const { rows: executedRows } = await client.query('SELECT name FROM schema_migrations');
    const executedSet = new Set(executedRows.map((r) => r.name));

    for (const file of files) {
      if (!executedSet.has(file)) {
        console.log(`[MIGRASI] Menjalankan: ${file}`);
        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        console.log(`[MIGRASI] Berhasil: ${file}`);
      }
    }

    await client.query('COMMIT');
    console.log('[MIGRASI] Semua migrasi selesai diperiksa dan up-to-date.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[MIGRASI] Gagal menjalankan migrasi:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = {
  runMigrations
};
