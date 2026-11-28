const db = require('./db');

/**
 * State default untuk pertandingan baru
 */
function getDefaultScoreboardState() {
  return {
    scoreA: 0,
    scoreB: 0,
    period: 1, // 1: Q1, 2: Q2, 3: Q3, 4: Q4, 5: OT1, 6: OT2, dst.
    periodText: 'Q1',
    clock: {
      running: false,
      startedAt: null,
      remainingMs: 600000, // 10 menit default (600.000 ms)
      durationMs: 600000
    },
    shotClock: {
      running: false,
      startedAt: null,
      remainingSeconds: 24,
      durationSeconds: 24,
      visible: true
    },
    foulsA: 0,
    foulsB: 0,
    bonusA: false,
    bonusB: false,
    timeoutsA: 5,
    timeoutsB: 5,
    possession: 'none', // 'A', 'B', atau 'none'
    theme: 'classic', // 'classic', 'modern-dark', 'minimal'
    visible: true, // kontrol visibilitas overlay
    position: 'top', // 'top' (atas) atau 'bottom' (bawah)
    swapSides: false, // tukar posisi sisi lapangan A <-> B (halftime)
    matchStatus: 'live', // 'scheduled', 'live', 'halftime', 'final'
    introGraphic: {
      visible: false,
      mode: 'matchup', // 'matchup' (Card Tengah) atau 'lowerthird' (Bilah Bawah)
      title: 'MATCH PREVIEW',
      subtitle: '',
      venue: ''
    },
    finalGraphic: {
      visible: false,
      title: 'FINAL SCORE',
      subtitle: 'HASIL AKHIR PERTANDINGAN',
      venue: ''
    },
    playerSpotlight: {
      visible: false,
      player: null // { id, nama, nomor, teamNama, teamSisi, fouls, points }
    }
  };
}

/**
 * Format nama periode berdasarkan nomor
 */
function getPeriodLabel(periodNumber) {
  if (periodNumber <= 0) return 'Q1';
  if (periodNumber <= 4) return `Q${periodNumber}`;
  const otNum = periodNumber - 4;
  return otNum === 1 ? 'OT' : `OT${otNum}`;
}

/**
 * Hitung sisa waktu game clock saat ini (ms)
 */
function calculateCurrentClockMs(clock, now = Date.now()) {
  if (!clock) return 0;
  if (!clock.running || !clock.startedAt) {
    return Math.max(0, clock.remainingMs || 0);
  }
  const elapsed = now - clock.startedAt;
  return Math.max(0, (clock.remainingMs || 0) - elapsed);
}

/**
 * Hitung sisa shot clock saat ini (detik)
 */
function calculateCurrentShotClockSec(shotClock, now = Date.now()) {
  if (!shotClock) return 24;
  if (!shotClock.running || !shotClock.startedAt) {
    return Math.max(0, shotClock.remainingSeconds || 0);
  }
  const elapsedSec = (now - shotClock.startedAt) / 1000;
  const remaining = (shotClock.remainingSeconds || 0) - elapsedSec;
  return Math.max(0, Math.ceil(remaining));
}

/**
 * Membekukan clock saat jeda/pause atau perubahan state
 */
function snapshotClock(clock, now = Date.now()) {
  if (!clock.running || !clock.startedAt) {
    return { ...clock, running: false, startedAt: null };
  }
  const currentRemaining = calculateCurrentClockMs(clock, now);
  return {
    ...clock,
    running: false,
    startedAt: null,
    remainingMs: currentRemaining
  };
}

function snapshotShotClock(shotClock, now = Date.now()) {
  if (!shotClock.running || !shotClock.startedAt) {
    return { ...shotClock, running: false, startedAt: null };
  }
  const currentSec = calculateCurrentShotClockSec(shotClock, now);
  return {
    ...shotClock,
    running: false,
    startedAt: null,
    remainingSeconds: currentSec
  };
}

/**
 * Eksekusi mutasi state secara atomik di PostgreSQL dengan SELECT ... FOR UPDATE
 */
async function mutateMatchState(matchId, actionType, mutateFn, payload = null) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const matchRes = await client.query(
      'SELECT id, nama, status, state FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );

    if (matchRes.rows.length === 0) {
      throw new Error(`Pertandingan dengan ID ${matchId} tidak ditemukan.`);
    }

    const currentMatch = matchRes.rows[0];
    // Simpan snapshot state_sebelum murni (deep clone tidak terpengaruh oleh mutateFn)
    const stateSebelum = JSON.parse(JSON.stringify(currentMatch.state));
    const stateToMutate = JSON.parse(JSON.stringify(currentMatch.state));

    // Jalankan fungsi mutasi pada salinan terpisah
    const newState = mutateFn(stateToMutate, payload);

    // Simpan action log jika bukan aksi undo itu sendiri
    if (actionType !== 'undo') {
      await client.query(
        `INSERT INTO action_logs (match_id, tipe_aksi, payload, state_sebelum)
         VALUES ($1, $2, $3, $4)`,
        [matchId, actionType, payload ? JSON.stringify(payload) : null, JSON.stringify(stateSebelum)]
      );
    }

    // Update state di tabel matches
    await client.query(
      `UPDATE matches
       SET state = $1, updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(newState), matchId]
    );

    // Ambil data tim terkini
    const teamsRes = await client.query(
      'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
      [matchId]
    );

    await client.query('COMMIT');

    return {
      matchId,
      nama: currentMatch.nama,
      status: currentMatch.status,
      state: newState,
      teams: teamsRes.rows,
      actionType
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Undo aksi terakhir untuk pertandingan
 */
async function undoLastAction(matchId) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Kunci row pertandingan
    const matchRes = await client.query(
      'SELECT id, nama, status, state FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );

    if (matchRes.rows.length === 0) {
      throw new Error(`Pertandingan dengan ID ${matchId} tidak ditemukan.`);
    }

    // Ambil log aksi terakhir berdasarkan urutan seq terbaru
    const logRes = await client.query(
      `SELECT id, tipe_aksi, state_sebelum
       FROM action_logs
       WHERE match_id = $1
       ORDER BY seq DESC, created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [matchId]
    );

    if (logRes.rows.length === 0) {
      await client.query('COMMIT');
      return null; // Tidak ada aksi yang bisa di-undo
    }

    const lastLog = logRes.rows[0];
    const revertedState = lastLog.state_sebelum;

    // Hapus log yang di-undo
    await client.query('DELETE FROM action_logs WHERE id = $1', [lastLog.id]);

    // Update state ke state sebelum aksi tersebut
    await client.query(
      `UPDATE matches
       SET state = $1, updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(revertedState), matchId]
    );

    // Ambil data tim
    const teamsRes = await client.query(
      'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
      [matchId]
    );

    await client.query('COMMIT');

    return {
      matchId,
      nama: matchRes.rows[0].nama,
      status: matchRes.rows[0].status,
      state: revertedState,
      teams: teamsRes.rows,
      undoneAction: lastLog.tipe_aksi
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Dapatkan riwayat aksi untuk pertandingan (maksimal 20)
 */
async function getActionHistory(matchId, limit = 20) {
  const res = await db.query(
    `SELECT id, tipe_aksi, payload, created_at
     FROM action_logs
     WHERE match_id = $1
     ORDER BY seq DESC, created_at DESC
     LIMIT $2`,
    [matchId, limit]
  );
  return res.rows;
}

module.exports = {
  getDefaultScoreboardState,
  getPeriodLabel,
  calculateCurrentClockMs,
  calculateCurrentShotClockSec,
  snapshotClock,
  snapshotShotClock,
  mutateMatchState,
  undoLastAction,
  getActionHistory
};
