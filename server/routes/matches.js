const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { getDefaultScoreboardState, getActionHistory } = require('../stateManager');
const { requireAuth } = require('../auth');
const { matchMemoryCache } = require('../socket');

const router = express.Router();

// Setup direktori uploads
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Fungsi pembantu untuk menghapus file fisik di disk secara permanen
function deleteLocalFile(fileWebPath) {
  if (!fileWebPath || typeof fileWebPath !== 'string') return;
  try {
    const filename = path.basename(fileWebPath);
    const fullPath = path.join(uploadsDir, filename);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      console.log(`[FILE PERMANENTLY DELETED] ${filename}`);
    }
  } catch (err) {
    console.error(`[DELETE FILE ERROR] ${fileWebPath}:`, err.message);
  }
}

// Konfigurasi Multer untuk logo tim
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `logo-${req.params.id}-${req.params.sisi}-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format file tidak didukung. Harap unggah format JPG, PNG, atau WEBP.'));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter
});

// Konfigurasi Multer khusus Sponsor (mendukung Gambar & Video MP4/WebM)
const sponsorStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `sponsor-${req.params.id}-${uniqueSuffix}${ext}`);
  }
});

const sponsorFileFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm'
  ];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format file tidak didukung. Harap unggah MP4, WebM, PNG, JPG, WEBP, atau GIF.'));
  }
};

const uploadSponsor = multer({
  storage: sponsorStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: sponsorFileFilter
});

/**
 * GET /api/matches
 * Mendapatkan daftar semua pertandingan
 */
router.get('/', async (req, res) => {
  try {
    const matchesRes = await db.query(`
      SELECT m.id, m.nama, m.status, m.state, m.event_logo_path, m.sponsor_path, m.sponsor_type, m.sub_text, m.created_at, m.updated_at,
             json_agg(
               json_build_object(
                 'id', t.id,
                 'sisi', t.sisi,
                 'nama', t.nama,
                 'singkatan', t.singkatan,
                 'warna', t.warna,
                 'logo_path', t.logo_path
               ) ORDER BY t.sisi
             ) as teams
      FROM matches m
      LEFT JOIN teams t ON m.id = t.match_id
      GROUP BY m.id
      ORDER BY m.created_at DESC
    `);

    res.json(matchesRes.rows);
  } catch (err) {
    console.error('[GET MATCHES ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil daftar pertandingan.' });
  }
});

/**
 * POST /api/matches
 * Membuat pertandingan baru beserta Tim A dan Tim B
 */
router.post('/', requireAuth, async (req, res) => {
  const { nama, teamA, teamB, periodDurationMinutes, subText, status } = req.body;

  if (!nama || typeof nama !== 'string' || nama.trim().length === 0) {
    return res.status(400).json({ error: 'Nama pertandingan wajib diisi.' });
  }

  const validStatuses = ['scheduled', 'live', 'halftime', 'final'];
  const matchStatus = (status && validStatuses.includes(status)) ? status : 'live';

  const durationMin = parseInt(periodDurationMinutes, 10) || 10;
  const durationMs = Math.max(1, Math.min(60, durationMin)) * 60 * 1000;

  const defaultState = getDefaultScoreboardState();
  defaultState.clock.durationMs = durationMs;
  defaultState.clock.remainingMs = durationMs;
  defaultState.matchStatus = matchStatus;

  const matchSubText = (typeof subText === 'string' && subText.trim().length > 0)
    ? subText.trim()
    : nama.trim();

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // 1. Insert ke matches
    const matchRes = await client.query(
      `INSERT INTO matches (nama, status, state, sub_text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nama, status, state, sub_text, created_at`,
      [nama.trim(), matchStatus, JSON.stringify(defaultState), matchSubText]
    );
    const newMatch = matchRes.rows[0];

    // 2. Insert Tim A
    const tAName = teamA?.nama?.trim() || 'Tim Tuan Rumah';
    const tAShort = teamA?.singkatan?.trim().toUpperCase().substring(0, 5) || 'HOME';
    const tAColor = teamA?.warna || '#dc2626';

    const teamARes = await client.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna)
       VALUES ($1, 'A', $2, $3, $4)
       RETURNING id, sisi, nama, singkatan, warna, logo_path`,
      [newMatch.id, tAName, tAShort, tAColor]
    );

    // 3. Insert Tim B
    const tBName = teamB?.nama?.trim() || 'Tim Tamu';
    const tBShort = teamB?.singkatan?.trim().toUpperCase().substring(0, 5) || 'AWAY';
    const tBColor = teamB?.warna || '#2563eb';

    const teamBRes = await client.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna)
       VALUES ($1, 'B', $2, $3, $4)
       RETURNING id, sisi, nama, singkatan, warna, logo_path`,
      [newMatch.id, tBName, tBShort, tBColor]
    );

    await client.query('COMMIT');

    newMatch.teams = [teamARes.rows[0], teamBRes.rows[0]];
    res.status(201).json(newMatch);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[POST MATCH ERROR]', err);
    res.status(500).json({ error: 'Gagal membuat pertandingan baru.' });
  } finally {
    client.release();
  }
});

/**
 * GET /api/matches/:id
 * Mendapatkan detail pertandingan, tim, state, dan riwayat aksi
 */
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const matchRes = await db.query(
      'SELECT id, nama, status, state, event_logo_path, sponsor_path, sponsor_type, sub_text, created_at, updated_at FROM matches WHERE id = $1',
      [id]
    );

    if (matchRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
    }

    const match = matchRes.rows[0];

    const teamsRes = await db.query(
      'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
      [id]
    );
    match.teams = teamsRes.rows;

    const actionHistory = await getActionHistory(id, 20);
    match.history = actionHistory;

    res.json(match);
  } catch (err) {
    console.error('[GET MATCH DETAIL ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil data pertandingan.' });
  }
});

/**
 * POST /api/matches/:id/sponsor
 * Unggah video atau gambar logo sponsor
 */
router.post('/:id/sponsor', requireAuth, (req, res) => {
  uploadSponsor.single('sponsor')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'File logo/video sponsor belum dipilih.' });
    }

    const { id } = req.params;
    const sponsorPath = `/uploads/${req.file.filename}`;
    const isVideo = req.file.mimetype.startsWith('video/');
    const sponsorType = isVideo ? 'video' : 'image';

    try {
      // Hapus file sponsor lama jika ada
      const prevMatch = await db.query('SELECT sponsor_path FROM matches WHERE id = $1', [id]);
      if (prevMatch.rows.length > 0 && prevMatch.rows[0].sponsor_path) {
        deleteLocalFile(prevMatch.rows[0].sponsor_path);
      }

      const updateRes = await db.query(
        'UPDATE matches SET sponsor_path = $1, sponsor_type = $2, updated_at = NOW() WHERE id = $3 RETURNING id, nama, sponsor_path, sponsor_type',
        [sponsorPath, sponsorType, id]
      );

      if (updateRes.rows.length === 0) {
        return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
      }

      if (matchMemoryCache && matchMemoryCache.has(id)) {
        matchMemoryCache.get(id).sponsorPath = sponsorPath;
        matchMemoryCache.get(id).sponsorType = sponsorType;
      }

      const io = req.app.get('io');
      if (io) {
        io.to(`match:${id}`).emit('match:sponsor_updated', {
          matchId: id,
          sponsorPath,
          sponsorType
        });
      }

      res.json({
        message: 'Sponsor berhasil diunggah.',
        sponsorPath,
        sponsorType
      });
    } catch (dbErr) {
      console.error('[UPLOAD SPONSOR ERROR]', dbErr);
      res.status(500).json({ error: 'Gagal menyimpan data sponsor di database.' });
    }
  });
});

/**
 * DELETE /api/matches/:id/sponsor
 * Menghapus sponsor secara permanen dari server dan database
 */
router.delete('/:id/sponsor', requireAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const prevMatch = await db.query('SELECT sponsor_path FROM matches WHERE id = $1', [id]);
    if (prevMatch.rows.length === 0) {
      return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
    }

    if (prevMatch.rows[0].sponsor_path) {
      deleteLocalFile(prevMatch.rows[0].sponsor_path);
    }

    await db.query(
      "UPDATE matches SET sponsor_path = NULL, sponsor_type = 'image', updated_at = NOW() WHERE id = $1",
      [id]
    );

    if (matchMemoryCache && matchMemoryCache.has(id)) {
      matchMemoryCache.get(id).sponsorPath = null;
      matchMemoryCache.get(id).sponsorType = 'image';
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('match:sponsor_updated', {
        matchId: id,
        sponsorPath: null,
        sponsorType: 'image'
      });
    }

    res.json({ message: 'Sponsor berhasil dihapus permanen.' });
  } catch (err) {
    console.error('[DELETE SPONSOR ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus sponsor.' });
  }
});

/**
 * POST /api/matches/:id/subtext
 * Mengubah teks sub-bar (contoh: "FINAL • JAKARTA")
 */
router.post('/:id/subtext', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { subText } = req.body;

  try {
    const textVal = typeof subText === 'string' ? subText.trim() : 'FINAL • JAKARTA';
    const updateRes = await db.query(
      'UPDATE matches SET sub_text = $1, updated_at = NOW() WHERE id = $2 RETURNING id, sub_text',
      [textVal, id]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
    }

    if (matchMemoryCache && matchMemoryCache.has(id)) {
      matchMemoryCache.get(id).subText = textVal;
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('match:subtext_updated', {
        matchId: id,
        subText: textVal
      });
    }

    res.json({ message: 'Teks sub-bar berhasil diperbarui.', subText: textVal });
  } catch (err) {
    console.error('[UPDATE SUBTEXT ERROR]', err);
    res.status(500).json({ error: 'Gagal mengubah teks sub-bar.' });
  }
});

/**
 * PATCH /api/matches/:id/status
 * Mengubah status siklus pertandingan (scheduled, live, halftime, final)
 */
router.patch('/:id/status', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['scheduled', 'live', 'halftime', 'final'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({
      error: `Status tidak valid. Pilihan: ${validStatuses.join(', ')}.`
    });
  }

  try {
    const existing = await db.query('SELECT id, status, state FROM matches WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
    }

    const currentState = existing.rows[0].state || {};
    currentState.matchStatus = status;

    // Jika beralih ke halftime atau final, otomatis bekukan (pause) timer pertandingan
    if (['halftime', 'final'].includes(status) && currentState.clock && currentState.clock.running) {
      const now = Date.now();
      const elapsed = now - currentState.clock.startedAt;
      currentState.clock.running = false;
      currentState.clock.startedAt = null;
      currentState.clock.remainingMs = Math.max(0, currentState.clock.remainingMs - elapsed);
    }

    const updateRes = await db.query(
      `UPDATE matches
       SET status = $1, state = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, nama, status, state, updated_at`,
      [status, JSON.stringify(currentState), id]
    );

    const updatedMatch = updateRes.rows[0];

    // Sinkronkan ke memory cache server
    if (matchMemoryCache && matchMemoryCache.has(id)) {
      const cached = matchMemoryCache.get(id);
      cached.status = status;
      cached.state = currentState;
    }

    // Broadcast ke semua koneksi socket (overlay, control panel, list)
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('match:status_changed', {
        matchId: id,
        status,
        state: currentState
      });
      io.to(`match:${id}`).emit('state:changed', {
        matchId: id,
        state: currentState,
        actionType: `status_${status}`
      });
    }

    res.json({
      message: `Status pertandingan berhasil diubah menjadi ${status}.`,
      status,
      state: currentState
    });
  } catch (err) {
    console.error('[UPDATE MATCH STATUS ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui status pertandingan.' });
  }
});

/**
 * POST /api/matches/:id/event-logo
 * Unggah logo event / turnamen
 */
router.post('/:id/event-logo', requireAuth, (req, res) => {
  upload.single('event_logo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'File logo event belum dipilih.' });
    }

    const { id } = req.params;
    const logoPath = `/uploads/${req.file.filename}`;

    try {
      const updateRes = await db.query(
        'UPDATE matches SET event_logo_path = $1, updated_at = NOW() WHERE id = $2 RETURNING id, nama, event_logo_path',
        [logoPath, id]
      );

      if (updateRes.rows.length === 0) {
        return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
      }

      const io = req.app.get('io');
      if (io) {
        io.to(`match:${id}`).emit('match:meta_updated', {
          matchId: id,
          nama: updateRes.rows[0].nama,
          eventLogoPath: logoPath
        });
      }

      res.json({
        message: 'Logo event berhasil diunggah.',
        eventLogoPath: logoPath
      });
    } catch (dbErr) {
      console.error('[UPLOAD EVENT LOGO ERROR]', dbErr);
      res.status(500).json({ error: 'Gagal menyimpan path logo event di database.' });
    }
  });
});

/**
 * DELETE /api/matches/:id
 * Menghapus pertandingan beserta semua file logo & sponsor secara permanen
 */
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Ambil file logo tim & sponsor yang terkait untuk dihapus permanen dari disk
    const matchFiles = await db.query('SELECT sponsor_path, event_logo_path FROM matches WHERE id = $1', [id]);
    const teamFiles = await db.query('SELECT logo_path FROM teams WHERE match_id = $1', [id]);

    if (matchFiles.rows.length === 0) {
      return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
    }

    const { sponsor_path, event_logo_path } = matchFiles.rows[0];
    deleteLocalFile(sponsor_path);
    deleteLocalFile(event_logo_path);

    for (const t of teamFiles.rows) {
      deleteLocalFile(t.logo_path);
    }

    // 2. Hapus dari database (CASCADE akan membersihkan teams & action_logs)
    await db.query('DELETE FROM matches WHERE id = $1', [id]);

    if (matchMemoryCache && matchMemoryCache.has(id)) {
      matchMemoryCache.delete(id);
    }

    res.json({ message: 'Pertandingan dan semua file terkait berhasil dihapus permanen.' });
  } catch (err) {
    console.error('[DELETE MATCH ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus pertandingan.' });
  }
});

/**
 * POST /api/matches/:id/teams/:sisi
 * Memperbarui info tim (nama, singkatan, warna)
 */
router.post('/:id/teams/:sisi', requireAuth, async (req, res) => {
  const { id, sisi } = req.params;
  const { nama, singkatan, warna } = req.body;

  if (sisi !== 'A' && sisi !== 'B') {
    return res.status(400).json({ error: 'Sisi tim harus A atau B.' });
  }

  try {
    const updates = [];
    const values = [id, sisi];
    let counter = 3;

    if (nama && typeof nama === 'string') {
      updates.push(`nama = $${counter++}`);
      values.push(nama.trim());
    }
    if (singkatan && typeof singkatan === 'string') {
      updates.push(`singkatan = $${counter++}`);
      values.push(singkatan.trim().toUpperCase().substring(0, 5));
    }
    if (warna && typeof warna === 'string') {
      updates.push(`warna = $${counter++}`);
      values.push(warna.trim());
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Tidak ada data tim yang diubah.' });
    }

    const queryStr = `
      UPDATE teams
      SET ${updates.join(', ')}
      WHERE match_id = $1 AND sisi = $2
      RETURNING id, match_id, sisi, nama, singkatan, warna, logo_path
    `;

    const result = await db.query(queryStr, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tim tidak ditemukan.' });
    }

    // Ambil semua tim untuk broadcast Socket.IO
    const allTeams = await db.query(
      'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
      [id]
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('teams:updated', allTeams.rows);
    }

    res.json({ message: 'Data tim berhasil diperbarui.', team: result.rows[0], teams: allTeams.rows });
  } catch (err) {
    console.error('[UPDATE TEAM ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui data tim.' });
  }
});

/**
 * POST /api/matches/:id/teams/:sisi/logo
 * Unggah logo tim
 */
router.post('/:id/teams/:sisi/logo', requireAuth, (req, res) => {
  upload.single('logo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'File logo belum dipilih.' });
    }

    const { id, sisi } = req.params;
    if (sisi !== 'A' && sisi !== 'B') {
      return res.status(400).json({ error: 'Sisi tim harus A atau B.' });
    }

    const logoPath = `/uploads/${req.file.filename}`;

    try {
      // Hapus logo lama jika ada
      const prevTeam = await db.query(
        'SELECT logo_path FROM teams WHERE match_id = $1 AND sisi = $2',
        [id, sisi]
      );
      if (prevTeam.rows.length > 0 && prevTeam.rows[0].logo_path) {
        deleteLocalFile(prevTeam.rows[0].logo_path);
      }

      const updateRes = await db.query(
        'UPDATE teams SET logo_path = $1 WHERE match_id = $2 AND sisi = $3 RETURNING id, sisi, nama, singkatan, warna, logo_path',
        [logoPath, id, sisi]
      );

      if (updateRes.rows.length === 0) {
        return res.status(404).json({ error: 'Tim tidak ditemukan.' });
      }

      const allTeams = await db.query(
        'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
        [id]
      );

      const io = req.app.get('io');
      if (io) {
        io.to(`match:${id}`).emit('teams:updated', allTeams.rows);
      }

      res.json({
        message: 'Logo tim berhasil diunggah.',
        logoPath,
        teams: allTeams.rows
      });
    } catch (dbErr) {
      console.error('[UPLOAD LOGO DB ERROR]', dbErr);
      res.status(500).json({ error: 'Gagal menyimpan path logo di database.' });
    }
  });
});

/**
 * DELETE /api/matches/:id/teams/:sisi/logo
 * Menghapus logo tim secara permanen dari server dan database
 */
router.delete('/:id/teams/:sisi/logo', requireAuth, async (req, res) => {
  const { id, sisi } = req.params;
  if (sisi !== 'A' && sisi !== 'B') {
    return res.status(400).json({ error: 'Sisi tim harus A atau B.' });
  }

  try {
    const prevTeam = await db.query(
      'SELECT logo_path FROM teams WHERE match_id = $1 AND sisi = $2',
      [id, sisi]
    );

    if (prevTeam.rows.length === 0) {
      return res.status(404).json({ error: 'Tim tidak ditemukan.' });
    }

    if (prevTeam.rows[0].logo_path) {
      deleteLocalFile(prevTeam.rows[0].logo_path);
    }

    await db.query(
      'UPDATE teams SET logo_path = NULL WHERE match_id = $1 AND sisi = $2',
      [id, sisi]
    );

    const allTeams = await db.query(
      'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
      [id]
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('teams:updated', allTeams.rows);
    }

    res.json({
      message: 'Logo tim berhasil dihapus permanen.',
      teams: allTeams.rows
    });
  } catch (err) {
    console.error('[DELETE LOGO ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus logo tim.' });
  }
});

/**
 * ============================================================
 * ROSTER PEMAIN & STATISTIK INDIVIDU (CRUD & FOUL TRACKING)
 * ============================================================
 */

// Helper untuk mengambil seluruh pemain di pertandingan
async function getAllMatchPlayers(matchId) {
  const res = await db.query(`
    SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, t.warna as team_warna, t.logo_path as team_logo,
           p.nomor_punggung, p.nama, p.posisi, p.is_starter, p.fouls, p.points
    FROM players p
    JOIN teams t ON p.team_id = t.id
    WHERE t.match_id = $1
    ORDER BY t.sisi, p.is_starter DESC, p.nomor_punggung ASC
  `, [matchId]);
  return res.rows;
}

// GET /api/matches/:id/players
router.get('/:id/players', async (req, res) => {
  try {
    const players = await getAllMatchPlayers(req.params.id);
    res.json(players);
  } catch (err) {
    console.error('[GET PLAYERS ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil data roster pemain.' });
  }
});

// POST /api/matches/:id/teams/:sisi/players
router.post('/:id/teams/:sisi/players', requireAuth, async (req, res) => {
  const { id, sisi } = req.params;
  const { nomor_punggung, nama, posisi, is_starter } = req.body;

  if (!nomor_punggung || !nama) {
    return res.status(400).json({ error: 'Nomor punggung dan nama pemain wajib diisi.' });
  }

  try {
    const teamRes = await db.query('SELECT id FROM teams WHERE match_id = $1 AND sisi = $2', [id, sisi]);
    if (teamRes.rows.length === 0) {
      return res.status(404).json({ error: 'Tim tidak ditemukan.' });
    }
    const teamId = teamRes.rows[0].id;

    const insertRes = await db.query(`
      INSERT INTO players (team_id, nomor_punggung, nama, posisi, is_starter)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, team_id, nomor_punggung, nama, posisi, is_starter, fouls, points
    `, [teamId, String(nomor_punggung).trim(), String(nama).trim(), String(posisi || '').trim().toUpperCase(), Boolean(is_starter)]);

    matchMemoryCache.delete(id);

    const allPlayers = await getAllMatchPlayers(id);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('players:updated', allPlayers);
    }

    res.status(201).json({ player: insertRes.rows[0], players: allPlayers });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: `Pemain dengan nomor punggung #${nomor_punggung} sudah ada di tim ini.` });
    }
    console.error('[ADD PLAYER ERROR]', err);
    res.status(500).json({ error: 'Gagal menambahkan pemain.' });
  }
});

// PUT /api/matches/:id/players/:playerId
router.put('/:id/players/:playerId', requireAuth, async (req, res) => {
  const { id, playerId } = req.params;
  const { nomor_punggung, nama, posisi, is_starter, fouls, points } = req.body;

  try {
    const updateRes = await db.query(`
      UPDATE players
      SET nomor_punggung = COALESCE($1, nomor_punggung),
          nama = COALESCE($2, nama),
          posisi = COALESCE($3, posisi),
          is_starter = COALESCE($4, is_starter),
          fouls = COALESCE($5, fouls),
          points = COALESCE($6, points)
      WHERE id = $7
      RETURNING id, team_id, nomor_punggung, nama, posisi, is_starter, fouls, points
    `, [
      nomor_punggung ? String(nomor_punggung).trim() : null,
      nama ? String(nama).trim() : null,
      posisi !== undefined ? String(posisi).trim().toUpperCase() : null,
      is_starter !== undefined ? Boolean(is_starter) : null,
      fouls !== undefined ? Math.max(0, Math.min(5, parseInt(fouls, 10))) : null,
      points !== undefined ? Math.max(0, parseInt(points, 10)) : null,
      playerId
    ]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
    }

    matchMemoryCache.delete(id);

    const allPlayers = await getAllMatchPlayers(id);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('players:updated', allPlayers);
    }

    res.json({ player: updateRes.rows[0], players: allPlayers });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: `Pemain dengan nomor punggung #${nomor_punggung} sudah terdaftar.` });
    }
    console.error('[UPDATE PLAYER ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui data pemain.' });
  }
});

// DELETE /api/matches/:id/players/:playerId
router.delete('/:id/players/:playerId', requireAuth, async (req, res) => {
  const { id, playerId } = req.params;
  try {
    const delRes = await db.query('DELETE FROM players WHERE id = $1 RETURNING id', [playerId]);
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
    }

    matchMemoryCache.delete(id);

    const allPlayers = await getAllMatchPlayers(id);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${id}`).emit('players:updated', allPlayers);
    }

    res.json({ success: true, message: 'Pemain berhasil dihapus.', players: allPlayers });
  } catch (err) {
    console.error('[DELETE PLAYER ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus pemain.' });
  }
});

module.exports = router;
