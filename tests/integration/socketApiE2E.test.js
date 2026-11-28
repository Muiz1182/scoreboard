process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const ioClient = require('socket.io-client');
const { app, server } = require('../../server/index');
const db = require('../../server/db');
const { initDefaultAdmin } = require('../../server/auth');

let serverInstance;
let serverPort;
let testMatchId;

describe('Integration Tests: API & Socket.IO Real-time End-to-End', () => {
  before(async () => {
    // Pastikan admin user ada di database test
    await initDefaultAdmin();

    await new Promise((resolve) => {
      serverInstance = server.listen(0, '127.0.0.1', () => {
        serverPort = serverInstance.address().port;
        resolve();
      });
    });

    // Buat pertandingan untuk test
    const matchRes = await db.query(
      `INSERT INTO matches (nama, status, state)
       VALUES ($1, 'live', $2)
       RETURNING id`,
      ['E2E Test Match', JSON.stringify({
        scoreA: 0,
        scoreB: 0,
        period: 1,
        periodText: 'Q1',
        clock: { running: false, startedAt: null, remainingMs: 600000, durationMs: 600000 },
        shotClock: { running: false, startedAt: null, remainingSeconds: 24, visible: true },
        foulsA: 0,
        foulsB: 0,
        bonusA: false,
        bonusB: false,
        timeoutsA: 5,
        timeoutsB: 5,
        possession: 'none',
        theme: 'classic',
        visible: true
      })]
    );
    testMatchId = matchRes.rows[0].id;

    await db.query(
      `INSERT INTO teams (match_id, sisi, nama, singkatan, warna)
       VALUES ($1, 'A', 'Garuda Muda', 'GDA', '#dc2626'),
              ($1, 'B', 'Satria Jaya', 'STJ', '#2563eb')`,
      [testMatchId]
    );
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    await db.pool.end();
  });

  it('GET /api/matches harus mengembalikan daftar pertandingan dengan tim', async () => {
    const res = await fetch(`http://127.0.0.1:${serverPort}/api/matches`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
    const found = data.find((m) => m.id === testMatchId);
    assert.ok(found);
    assert.strictEqual(found.nama, 'E2E Test Match');
    assert.strictEqual(found.teams.length, 2);
  });

  it('overlay (klien tanpa login) dapat bergabung ke room dan menerima state:init', async () => {
    const socket = ioClient(`http://127.0.0.1:${serverPort}`);

    await new Promise((resolve, reject) => {
      socket.on('connect', () => {
        socket.emit('join:match', { matchId: testMatchId });
      });

      socket.on('state:init', (data) => {
        try {
          assert.strictEqual(data.matchId, testMatchId);
          assert.strictEqual(data.state.scoreA, 0);
          assert.strictEqual(data.teams.length, 2);
          socket.disconnect();
          resolve();
        } catch (err) {
          socket.disconnect();
          reject(err);
        }
      });

      socket.on('connect_error', reject);
    });
  });

  it('klien tanpa login ditolak saat mencoba mengubah skor (read-only overlay)', async () => {
    const socket = ioClient(`http://127.0.0.1:${serverPort}`);

    await new Promise((resolve, reject) => {
      socket.on('connect', () => {
        socket.emit('action:score', { matchId: testMatchId, sisi: 'A', delta: 2 }, (ack) => {
          try {
            assert.ok(ack && ack.error);
            socket.disconnect();
            resolve();
          } catch (err) {
            socket.disconnect();
            reject(err);
          }
        });
      });
    });
  });

  it('perubahan skor dari operator terautentikasi ter-broadcast ke overlay dalam < 300 ms', async () => {
    // 1. Lakukan login HTTP untuk mendapatkan session cookie
    const loginRes = await fetch(`http://127.0.0.1:${serverPort}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'basket123' })
    });
    assert.strictEqual(loginRes.status, 200);
    const cookieHeader = loginRes.headers.get('set-cookie');
    assert.ok(cookieHeader);

    // Ekstrak cookie connect.sid
    const cookie = cookieHeader.split(';')[0];

    // 2. Hubungkan socket operator dengan session cookie
    const operatorSocket = ioClient(`http://127.0.0.1:${serverPort}`, {
      extraHeaders: {
        cookie: cookie
      }
    });

    // 3. Hubungkan socket overlay (read-only observer)
    const overlaySocket = ioClient(`http://127.0.0.1:${serverPort}`);

    await Promise.all([
      new Promise((res) => operatorSocket.on('connect', res)),
      new Promise((res) => overlaySocket.on('connect', res))
    ]);

    await new Promise((res) => {
      operatorSocket.emit('join:match', { matchId: testMatchId }, res);
    });
    await new Promise((res) => {
      overlaySocket.emit('join:match', { matchId: testMatchId }, res);
    });

    // 4. Operator mengubah skor +3 dan ukur latensi ke overlay
    const startTime = Date.now();

    await new Promise((resolve, reject) => {
      overlaySocket.on('state:changed', (event) => {
        const elapsedMs = Date.now() - startTime;
        try {
          assert.strictEqual(event.state.scoreA, 3);
          assert.ok(elapsedMs < 300, `Broadcast latency (${elapsedMs} ms) melebihi batas 300 ms`);
          operatorSocket.disconnect();
          overlaySocket.disconnect();
          resolve();
        } catch (err) {
          operatorSocket.disconnect();
          overlaySocket.disconnect();
          reject(err);
        }
      });

      operatorSocket.emit('action:score', { matchId: testMatchId, sisi: 'A', delta: 3 });
    });
  });
});
