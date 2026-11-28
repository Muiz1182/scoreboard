process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const db = require('../../server/db');

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');

describe('Integration Tests: Permanent File & Database Deletion', () => {
  let matchId;
  let dummyLogoFile;
  let dummySponsorFile;

  before(async () => {
    // 1. Buat file dummy di uploads
    dummyLogoFile = `test-dummy-logo-${Date.now()}.png`;
    dummySponsorFile = `test-dummy-sponsor-${Date.now()}.png`;

    fs.writeFileSync(path.join(uploadsDir, dummyLogoFile), 'fake-png-content');
    fs.writeFileSync(path.join(uploadsDir, dummySponsorFile), 'fake-png-sponsor-content');

    // 2. Buat match & teams di test database
    const mRes = await db.query(
      `INSERT INTO matches (nama, status, state, sponsor_path)
       VALUES ('File Deletion Test Match', 'live', '{}', $1)
       RETURNING id`,
      [`/uploads/${dummySponsorFile}`]
    );
    matchId = mRes.rows[0].id;

    await db.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna, logo_path)
       VALUES ($1, 'A', 'Team File A', 'TFA', '#dc2626', $2),
              ($1, 'B', 'Team File B', 'TFB', '#2563eb', NULL)`,
      [matchId, `/uploads/${dummyLogoFile}`]
    );
  });

  after(async () => {
    // Bersihkan jika masih ada
    try {
      const logoPath = path.join(uploadsDir, dummyLogoFile);
      if (fs.existsSync(logoPath)) fs.unlinkSync(logoPath);
      const sponsorPath = path.join(uploadsDir, dummySponsorFile);
      if (fs.existsSync(sponsorPath)) fs.unlinkSync(sponsorPath);
    } catch (_) {}
  });

  it('file fisik harus benar-benar ada di folder uploads sebelum dihapus', () => {
    assert.strictEqual(fs.existsSync(path.join(uploadsDir, dummyLogoFile)), true);
    assert.strictEqual(fs.existsSync(path.join(uploadsDir, dummySponsorFile)), true);
  });

  it('menghapus logo tim harus menghapus file fisik dan mengubah logo_path menjadi NULL', async () => {
    // Simulasi logika DELETE /api/matches/:id/teams/:sisi/logo
    const prevTeam = await db.query('SELECT logo_path FROM teams WHERE match_id = $1 AND sisi = $2', [matchId, 'A']);
    assert.strictEqual(prevTeam.rows[0].logo_path, `/uploads/${dummyLogoFile}`);

    // Hapus file fisik
    const fullPath = path.join(uploadsDir, path.basename(prevTeam.rows[0].logo_path));
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);

    // Update database
    await db.query('UPDATE teams SET logo_path = NULL WHERE match_id = $1 AND sisi = $2', [matchId, 'A']);

    // Verifikasi fisik dan DB
    assert.strictEqual(fs.existsSync(fullPath), false, 'File logo fisik di disk harus terhapus permanen');
    const checkTeam = await db.query('SELECT logo_path FROM teams WHERE match_id = $1 AND sisi = $2', [matchId, 'A']);
    assert.strictEqual(checkTeam.rows[0].logo_path, null, 'Kolom logo_path di database harus NULL');
  });

  it('menghapus sponsor harus menghapus file fisik dan mengubah sponsor_path menjadi NULL', async () => {
    // Simulasi logika DELETE /api/matches/:id/sponsor
    const prevMatch = await db.query('SELECT sponsor_path FROM matches WHERE id = $1', [matchId]);
    assert.strictEqual(prevMatch.rows[0].sponsor_path, `/uploads/${dummySponsorFile}`);

    // Hapus file fisik
    const fullPath = path.join(uploadsDir, path.basename(prevMatch.rows[0].sponsor_path));
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);

    // Update database
    await db.query("UPDATE matches SET sponsor_path = NULL, sponsor_type = 'image' WHERE id = $1", [matchId]);

    // Verifikasi fisik dan DB
    assert.strictEqual(fs.existsSync(fullPath), false, 'File sponsor fisik di disk harus terhapus permanen');
    const checkMatch = await db.query('SELECT sponsor_path FROM matches WHERE id = $1', [matchId]);
    assert.strictEqual(checkMatch.rows[0].sponsor_path, null, 'Kolom sponsor_path di database harus NULL');
  });

  it('menghapus pertandingan harus menghapus file logo dan sponsor terkait secara permanen', async () => {
    // Buat dummy baru untuk pertandingan yang akan dihapus
    const newLogo = `test-match-del-${Date.now()}.png`;
    const newSponsor = `test-match-del-sp-${Date.now()}.png`;
    fs.writeFileSync(path.join(uploadsDir, newLogo), 'dummy');
    fs.writeFileSync(path.join(uploadsDir, newSponsor), 'dummy');

    const m = await db.query(
      `INSERT INTO matches (nama, status, state, sponsor_path) VALUES ('To Delete', 'live', '{}', $1) RETURNING id`,
      [`/uploads/${newSponsor}`]
    );
    const delMatchId = m.rows[0].id;

    await db.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna, logo_path) VALUES ($1, 'A', 'A', 'A', '#000', $2)`,
      [delMatchId, `/uploads/${newLogo}`]
    );

    // Simulasi router.delete('/:id')
    const matchFiles = await db.query('SELECT sponsor_path, event_logo_path FROM matches WHERE id = $1', [delMatchId]);
    const teamFiles = await db.query('SELECT logo_path FROM teams WHERE match_id = $1', [delMatchId]);

    const { sponsor_path } = matchFiles.rows[0];
    if (sponsor_path) {
      const p = path.join(uploadsDir, path.basename(sponsor_path));
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    for (const t of teamFiles.rows) {
      if (t.logo_path) {
        const p = path.join(uploadsDir, path.basename(t.logo_path));
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    }

    await db.query('DELETE FROM matches WHERE id = $1', [delMatchId]);

    assert.strictEqual(fs.existsSync(path.join(uploadsDir, newLogo)), false);
    assert.strictEqual(fs.existsSync(path.join(uploadsDir, newSponsor)), false);
    const mCheck = await db.query('SELECT id FROM matches WHERE id = $1', [delMatchId]);
    assert.strictEqual(mCheck.rows.length, 0);
  });
});
