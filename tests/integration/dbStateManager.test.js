process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const db = require('../../server/db');
const { runMigrations } = require('../../server/migrate');
const {
  getDefaultScoreboardState,
  mutateMatchState,
  undoLastAction,
  getActionHistory
} = require('../../server/stateManager');

describe('Integration Tests: PostgreSQL Database & State Manager', () => {
  before(async () => {
    // Pastikan database test siap dan migrasi dijalankan
    await runMigrations();
  });

  after(async () => {
    await db.pool.end();
  });

  it('harus dapat membuat pertandingan dan tim di database test', async () => {
    const defaultState = getDefaultScoreboardState();
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state)
       VALUES ($1, 'live', $2)
       RETURNING id, nama, state`,
      ['Test Pertandingan A', JSON.stringify(defaultState)]
    );

    const matchId = matchRes.rows[0].id;
    assert.ok(matchId);

    await db.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna)
       VALUES ($1, 'A', 'Tim Alpha', 'ALP', '#dc2626'),
              ($1, 'B', 'Tim Beta', 'BET', '#2563eb')`,
      [matchId]
    );

    const teamsRes = await db.query(
      'SELECT id, sisi, nama, singkatan FROM teams WHERE match_id = $1 ORDER BY sisi',
      [matchId]
    );

    assert.strictEqual(teamsRes.rows.length, 2);
    assert.strictEqual(teamsRes.rows[0].sisi, 'A');
    assert.strictEqual(teamsRes.rows[1].sisi, 'B');
  });

  it('harus memutasi state secara atomik dan mencatat riwayat ke action_logs', async () => {
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state)
       VALUES ($1, 'live', $2)
       RETURNING id`,
      ['Test Mutasi & Log', JSON.stringify(getDefaultScoreboardState())]
    );
    const matchId = matchRes.rows[0].id;

    // Tambah skor Tim A +3
    const res1 = await mutateMatchState(
      matchId,
      'score_A_+3',
      (state) => {
        state.scoreA = (state.scoreA || 0) + 3;
        return state;
      },
      { sisi: 'A', delta: 3 }
    );

    assert.strictEqual(res1.state.scoreA, 3);

    // Periksa action_logs
    const history1 = await getActionHistory(matchId, 10);
    assert.strictEqual(history1.length, 1);
    assert.strictEqual(history1[0].tipe_aksi, 'score_A_+3');

    // Tambah skor Tim B +2
    const res2 = await mutateMatchState(
      matchId,
      'score_B_+2',
      (state) => {
        state.scoreB = (state.scoreB || 0) + 2;
        return state;
      },
      { sisi: 'B', delta: 2 }
    );

    assert.strictEqual(res2.state.scoreB, 2);
    assert.strictEqual(res2.state.scoreA, 3);

    const history2 = await getActionHistory(matchId, 10);
    assert.strictEqual(history2.length, 2);
  });

  it('harus dapat melakukan Undo aksi terakhir dan mengembalikan state sebelumnya', async () => {
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state)
       VALUES ($1, 'live', $2)
       RETURNING id`,
      ['Test Undo', JSON.stringify(getDefaultScoreboardState())]
    );
    const matchId = matchRes.rows[0].id;

    // Aksi 1: Skor A +2 (Skor A jadi 2)
    await mutateMatchState(matchId, 'score_A_+2', (s) => { s.scoreA = 2; return s; });
    // Aksi 2: Skor A +3 (Skor A jadi 5)
    await mutateMatchState(matchId, 'score_A_+3', (s) => { s.scoreA = 5; return s; });

    // Lakukan Undo aksi terakhir
    const undoRes = await undoLastAction(matchId);
    assert.ok(undoRes);
    assert.strictEqual(undoRes.undoneAction, 'score_A_+3');
    assert.strictEqual(undoRes.state.scoreA, 2); // Kembali ke skor sebelum aksi +3

    // Verifikasi di database
    const checkDb = await db.query('SELECT state FROM matches WHERE id = $1', [matchId]);
    assert.strictEqual(checkDb.rows[0].state.scoreA, 2);

    // Undo sekali lagi
    const undoRes2 = await undoLastAction(matchId);
    assert.ok(undoRes2);
    assert.strictEqual(undoRes2.undoneAction, 'score_A_+2');
    assert.strictEqual(undoRes2.state.scoreA, 0); // Kembali ke awal

    // Undo saat riwayat kosong
    const undoRes3 = await undoLastAction(matchId);
    assert.strictEqual(undoRes3, null);
  });

  it('menjamin konkurensi: dua operator menekan tombol bersamaan tidak menyebabkan data hilang', async () => {
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state)
       VALUES ($1, 'live', $2)
       RETURNING id`,
      ['Test Konkurensi', JSON.stringify(getDefaultScoreboardState())]
    );
    const matchId = matchRes.rows[0].id;

    // Simulasi 10 mutasi bersamaan secara paralel (misal operator 1 dan 2 menekan tombol serempak)
    const promises = [];
    for (let i = 0; i < 10; i++) {
      promises.push(
        mutateMatchState(
          matchId,
          `score_A_+1_${i}`,
          (state) => {
            state.scoreA = (state.scoreA || 0) + 1;
            return state;
          },
          { delta: 1 }
        )
      );
    }

    await Promise.all(promises);

    const finalRes = await db.query('SELECT state FROM matches WHERE id = $1', [matchId]);
    assert.strictEqual(finalRes.rows[0].state.scoreA, 10); // Harus tepat 10 tanpa race condition
  });

  it('multi-pertandingan terisolasi penuh: perubahan di Match 1 tidak mempengaruhi Match 2', async () => {
    const m1 = await db.query(
      `INSERT INTO matches (nama, status, state) VALUES ($1, 'live', $2) RETURNING id`,
      ['Pertandingan 1', JSON.stringify(getDefaultScoreboardState())]
    );
    const m2 = await db.query(
      `INSERT INTO matches (nama, status, state) VALUES ($1, 'live', $2) RETURNING id`,
      ['Pertandingan 2', JSON.stringify(getDefaultScoreboardState())]
    );

    const id1 = m1.rows[0].id;
    const id2 = m2.rows[0].id;

    // Update Match 1
    await mutateMatchState(id1, 'score_A_+3', (s) => { s.scoreA = 3; return s; });

    // Update Match 2
    await mutateMatchState(id2, 'score_A_+2', (s) => { s.scoreA = 2; return s; });

    const check1 = await db.query('SELECT state FROM matches WHERE id = $1', [id1]);
    const check2 = await db.query('SELECT state FROM matches WHERE id = $1', [id2]);

    assert.strictEqual(check1.rows[0].state.scoreA, 3);
    assert.strictEqual(check2.rows[0].state.scoreA, 2);
  });

  it('harus dapat menambah pemain ke roster dan melacak foul individu serta batasan 0-5', async () => {
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state) VALUES ($1, 'live', $2) RETURNING id`,
      ['Match Test Roster', JSON.stringify(getDefaultScoreboardState())]
    );
    const matchId = matchRes.rows[0].id;

    const teamRes = await db.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan) VALUES ($1, 'A', 'Roster Team', 'RST') RETURNING id`,
      [matchId]
    );
    const teamId = teamRes.rows[0].id;

    // Tambah Pemain
    const pRes = await db.query(
      `INSERT INTO players (team_id, nomor_punggung, nama, posisi, is_starter)
       VALUES ($1, '7', 'Andi Pratama', 'PG', true)
       RETURNING id, nomor_punggung, nama, fouls, points`,
      [teamId]
    );
    const player = pRes.rows[0];
    assert.strictEqual(player.nomor_punggung, '7');
    assert.strictEqual(player.fouls, 0);

    // Update Foul ke 4 (Foul Trouble)
    await db.query('UPDATE players SET fouls = 4 WHERE id = $1', [player.id]);
    const checkFoul4 = await db.query('SELECT fouls FROM players WHERE id = $1', [player.id]);
    assert.strictEqual(checkFoul4.rows[0].fouls, 4);

    // Update Foul ke 5 (Foul Out)
    await db.query('UPDATE players SET fouls = 5 WHERE id = $1', [player.id]);
    const checkFoul5 = await db.query('SELECT fouls FROM players WHERE id = $1', [player.id]);
    assert.strictEqual(checkFoul5.rows[0].fouls, 5);

    // Hapus pertandingan harus meng-cascade delete pemain
    await db.query('DELETE FROM matches WHERE id = $1', [matchId]);
    const checkCascade = await db.query('SELECT id FROM players WHERE id = $1', [player.id]);
    assert.strictEqual(checkCascade.rows.length, 0);
  });

  it('harus dapat mengelola siklus status pertandingan (scheduled, live, halftime, final)', async () => {
    const defaultState = getDefaultScoreboardState();
    defaultState.matchStatus = 'scheduled';
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state) VALUES ($1, 'scheduled', $2) RETURNING id, status, state`,
      ['Match Status Lifecycle Test', JSON.stringify(defaultState)]
    );
    const matchId = matchRes.rows[0].id;
    assert.strictEqual(matchRes.rows[0].status, 'scheduled');
    assert.strictEqual(matchRes.rows[0].state.matchStatus, 'scheduled');

    // 1. Transisi ke live
    const resLive = await mutateMatchState(
      matchId,
      'status_live',
      (state) => {
        state.matchStatus = 'live';
        return state;
      },
      { status: 'live' }
    );
    await db.query('UPDATE matches SET status = $1 WHERE id = $2', ['live', matchId]);
    assert.strictEqual(resLive.state.matchStatus, 'live');

    // 2. Transisi ke halftime
    const resHalftime = await mutateMatchState(
      matchId,
      'status_halftime',
      (state) => {
        state.matchStatus = 'halftime';
        return state;
      },
      { status: 'halftime' }
    );
    await db.query('UPDATE matches SET status = $1 WHERE id = $2', ['halftime', matchId]);
    assert.strictEqual(resHalftime.state.matchStatus, 'halftime');

    // 3. Transisi ke final
    const resFinal = await mutateMatchState(
      matchId,
      'status_final',
      (state) => {
        state.matchStatus = 'final';
        return state;
      },
      { status: 'final' }
    );
    await db.query('UPDATE matches SET status = $1 WHERE id = $2', ['final', matchId]);
    assert.strictEqual(resFinal.state.matchStatus, 'final');

    const finalDb = await db.query('SELECT status, state FROM matches WHERE id = $1', [matchId]);
    assert.strictEqual(finalDb.rows[0].status, 'final');
    assert.strictEqual(finalDb.rows[0].state.matchStatus, 'final');

    await db.query('DELETE FROM matches WHERE id = $1', [matchId]);
  });
});
