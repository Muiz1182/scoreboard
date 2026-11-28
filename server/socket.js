const {
  snapshotClock,
  snapshotShotClock,
  mutateMatchState,
  undoLastAction,
  getActionHistory,
  getPeriodLabel
} = require('./stateManager');
const db = require('./db');

// Cache memori untuk state pertandingan yang sedang aktif
const matchMemoryCache = new Map();

async function getCachedOrFetchMatch(matchId) {
  if (matchMemoryCache.has(matchId)) {
    return matchMemoryCache.get(matchId);
  }

  const matchRes = await db.query(
    'SELECT id, nama, status, state, event_logo_path, sponsor_path, sponsor_type, sub_text FROM matches WHERE id = $1',
    [matchId]
  );
  if (matchRes.rows.length === 0) return null;

  const teamsRes = await db.query(
    'SELECT id, sisi, nama, singkatan, warna, logo_path FROM teams WHERE match_id = $1 ORDER BY sisi',
    [matchId]
  );

  const playersRes = await db.query(`
    SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, t.warna as team_warna, t.logo_path as team_logo,
           p.nomor_punggung, p.nama, p.posisi, p.is_starter, p.fouls, p.points
    FROM players p
    JOIN teams t ON p.team_id = t.id
    WHERE t.match_id = $1
    ORDER BY t.sisi, p.is_starter DESC, p.nomor_punggung ASC
  `, [matchId]);

  const data = {
    matchId,
    nama: matchRes.rows[0].nama,
    status: matchRes.rows[0].status,
    state: matchRes.rows[0].state,
    eventLogoPath: matchRes.rows[0].event_logo_path,
    sponsorPath: matchRes.rows[0].sponsor_path,
    sponsorType: matchRes.rows[0].sponsor_type || 'image',
    subText: matchRes.rows[0].sub_text || 'FINAL • JAKARTA',
    teams: teamsRes.rows,
    players: playersRes.rows
  };

  matchMemoryCache.set(matchId, data);
  return data;
}

function updateCache(matchId, updatedData) {
  const current = matchMemoryCache.get(matchId) || {};
  matchMemoryCache.set(matchId, { ...current, ...updatedData });
}

function setupSocketIO(io, sessionMiddleware) {
  // Hubungkan session express ke Socket.IO handshake
  io.use((socket, next) => {
    sessionMiddleware(socket.request, {}, next);
  });

  io.on('connection', (socket) => {
    const session = socket.request.session;
    const isAuthenticated = Boolean(session && session.userId);

    // Klien bergabung ke room pertandingan
    socket.on('join:match', async ({ matchId }, callback) => {
      if (!matchId) {
        if (callback) callback({ error: 'matchId diperlukan.' });
        return;
      }

      socket.join(`match:${matchId}`);

      try {
        const matchData = await getCachedOrFetchMatch(matchId);
        if (!matchData) {
          if (callback) callback({ error: 'Pertandingan tidak ditemukan.' });
          return;
        }

        const history = await getActionHistory(matchId, 20);

        socket.emit('state:init', {
          ...matchData,
          history,
          isOperator: isAuthenticated
        });

        if (callback) callback({ success: true });
      } catch (err) {
        console.error('[SOCKET JOIN ERROR]', err);
        if (callback) callback({ error: 'Gagal memuat data pertandingan.' });
      }
    });

    // Helper untuk memvalidasi operator terautentikasi
    const ensureAuth = (cb) => {
      if (!isAuthenticated) {
        socket.emit('error:unauthorized', {
          message: 'Aksi ditolak: Anda harus login sebagai operator untuk mengubah skor.'
        });
        if (cb) cb({ error: 'Tidak memiliki hak akses.' });
        return false;
      }
      return true;
    };

    // Helper umum eksekusi aksi mutasi state
    const handleMutation = async (matchId, actionType, mutateFn, payload, cb) => {
      if (!ensureAuth(cb)) return;

      try {
        const result = await mutateMatchState(matchId, actionType, mutateFn, payload);
        updateCache(matchId, { state: result.state, teams: result.teams });

        // Ambil riwayat terbaru
        const history = await getActionHistory(matchId, 20);

        // Broadcast ke semua klien di room pertandingan (overlay & operator)
        io.to(`match:${matchId}`).emit('state:changed', {
          matchId,
          state: result.state,
          actionType,
          history
        });

        if (cb) cb({ success: true, state: result.state });
      } catch (err) {
        console.error(`[MUTATION ERROR: ${actionType}]`, err);
        if (cb) cb({ error: err.message || 'Gagal mengubah state.' });
      }
    };

    // 1. Aksi Skor (+1, +2, +3, -1)
    socket.on('action:score', ({ matchId, sisi, delta }, cb) => {
      if (!['A', 'B'].includes(sisi) || ![-1, 1, 2, 3].includes(delta)) {
        if (cb) cb({ error: 'Parameter skor tidak valid.' });
        return;
      }

      handleMutation(
        matchId,
        `score_${sisi}_${delta > 0 ? '+' + delta : delta}`,
        (state) => {
          const key = sisi === 'A' ? 'scoreA' : 'scoreB';
          const current = state[key] || 0;
          state[key] = Math.max(0, current + delta);
          return state;
        },
        { sisi, delta },
        cb
      );
    });

    // 2. Aksi Game Clock
    socket.on('action:clock', ({ matchId, type, value }, cb) => {
      if (!ensureAuth(cb)) return;

      handleMutation(
        matchId,
        `clock_${type}`,
        (state) => {
          const now = Date.now();
          if (!state.clock) {
            state.clock = { running: false, startedAt: null, remainingMs: 600000, durationMs: 600000 };
          }

          if (type === 'start') {
            if (!state.clock.running && state.clock.remainingMs > 0) {
              state.clock.running = true;
              state.clock.startedAt = now;
            }
          } else if (type === 'pause') {
            state.clock = snapshotClock(state.clock, now);
          } else if (type === 'reset') {
            state.clock.running = false;
            state.clock.startedAt = null;
            state.clock.remainingMs = state.clock.durationMs || 600000;
          } else if (type === 'set') {
            const ms = parseInt(value, 10);
            if (!isNaN(ms) && ms >= 0) {
              state.clock.running = false;
              state.clock.startedAt = null;
              state.clock.remainingMs = ms;
            }
          } else if (type === 'duration') {
            const ms = parseInt(value, 10);
            if (!isNaN(ms) && ms > 0) {
              state.clock.durationMs = ms;
              if (!state.clock.running) {
                state.clock.remainingMs = ms;
              }
            }
          }
          return state;
        },
        { type, value },
        cb
      );
    });

    // 3. Aksi Shot Clock
    socket.on('action:shotclock', ({ matchId, type, seconds }, cb) => {
      if (!ensureAuth(cb)) return;

      handleMutation(
        matchId,
        `shotclock_${type}`,
        (state) => {
          const now = Date.now();
          if (!state.shotClock) {
            state.shotClock = { running: false, startedAt: null, remainingSeconds: 24, durationSeconds: 24, visible: true };
          }

          if (type === 'start') {
            if (!state.shotClock.running && state.shotClock.remainingSeconds > 0) {
              state.shotClock.running = true;
              state.shotClock.startedAt = now;
            }
          } else if (type === 'pause' || type === 'stop') {
            state.shotClock = snapshotShotClock(state.shotClock, now);
          } else if (type === 'reset24') {
            state.shotClock.running = false;
            state.shotClock.startedAt = null;
            state.shotClock.remainingSeconds = 24;
            state.shotClock.durationSeconds = 24;
          } else if (type === 'reset14') {
            state.shotClock.running = false;
            state.shotClock.startedAt = null;
            state.shotClock.remainingSeconds = 14;
            state.shotClock.durationSeconds = 14;
          } else if (type === 'toggleVisible') {
            state.shotClock.visible = !state.shotClock.visible;
          }
          return state;
        },
        { type, seconds },
        cb
      );
    });

    // 4. Aksi Periode (Quarter / Overtime)
    socket.on('action:period', ({ matchId, type, value }, cb) => {
      if (!ensureAuth(cb)) return;

      handleMutation(
        matchId,
        `period_${type}`,
        (state) => {
          const now = Date.now();
          state.clock = snapshotClock(state.clock, now);
          state.shotClock = snapshotShotClock(state.shotClock, now);

          let newPeriod = state.period || 1;
          if (type === 'next') {
            newPeriod += 1;
          } else if (type === 'prev') {
            newPeriod = Math.max(1, newPeriod - 1);
          } else if (type === 'set') {
            const p = parseInt(value, 10);
            if (!isNaN(p) && p >= 1) newPeriod = p;
          }

          state.period = newPeriod;
          state.periodText = getPeriodLabel(newPeriod);

          // Reset foul tim per periode & reset bonus
          state.foulsA = 0;
          state.foulsB = 0;
          state.bonusA = false;
          state.bonusB = false;

          // Reset game clock ke durasi periode
          state.clock.remainingMs = state.clock.durationMs || 600000;
          state.clock.running = false;
          state.clock.startedAt = null;

          // Reset shot clock ke 24s
          state.shotClock.remainingSeconds = 24;
          state.shotClock.running = false;
          state.shotClock.startedAt = null;

          // Penyesuaian kuota timeout standar FIBA:
          // Babak 1 (Q1-Q2): 2 timeout, Babak 2 (Q3-Q4): 3 timeout, Overtime: 1 timeout
          if (newPeriod === 3) {
            state.timeoutsA = 3;
            state.timeoutsB = 3;
          } else if (newPeriod >= 5) {
            state.timeoutsA = 1;
            state.timeoutsB = 1;
          }

          return state;
        },
        { type, value },
        cb
      );
    });

    // 5. Aksi Team Fouls & Bonus Otomatis
    socket.on('action:foul', ({ matchId, sisi, delta }, cb) => {
      if (!['A', 'B'].includes(sisi) || ![-1, 1].includes(delta)) {
        if (cb) cb({ error: 'Parameter foul tidak valid.' });
        return;
      }

      handleMutation(
        matchId,
        `foul_${sisi}_${delta > 0 ? '+1' : '-1'}`,
        (state) => {
          const key = sisi === 'A' ? 'foulsA' : 'foulsB';
          const bonusKey = sisi === 'A' ? 'bonusA' : 'bonusB';
          const current = state[key] || 0;
          const nextVal = Math.max(0, current + delta);
          state[key] = nextVal;
          // Aturan basket FIBA/NBA: Foul tim >= 5 masuk masa BONUS
          state[bonusKey] = nextVal >= 5;
          return state;
        },
        { sisi, delta },
        cb
      );
    });

    // 6. Aksi Timeout
    socket.on('action:timeout', ({ matchId, sisi, delta }, cb) => {
      if (!['A', 'B'].includes(sisi) || ![-1, 1].includes(delta)) {
        if (cb) cb({ error: 'Parameter timeout tidak valid.' });
        return;
      }

      handleMutation(
        matchId,
        `timeout_${sisi}_${delta > 0 ? '+1' : '-1'}`,
        (state) => {
          const key = sisi === 'A' ? 'timeoutsA' : 'timeoutsB';
          const current = state[key] !== undefined ? state[key] : 5;
          state[key] = Math.max(0, current + delta);
          return state;
        },
        { sisi, delta },
        cb
      );
    });

    // 7. Aksi Possession Arrow
    socket.on('action:possession', ({ matchId, possession }, cb) => {
      if (!['A', 'B', 'none'].includes(possession)) {
        if (cb) cb({ error: 'Nilai possession harus A, B, atau none.' });
        return;
      }

      handleMutation(
        matchId,
        `possession_${possession}`,
        (state) => {
          state.possession = possession;
          return state;
        },
        { possession },
        cb
      );
    });

    // 7b. Aksi Tukar Sisi Lapangan (Swap Sides A <-> B)
    socket.on('action:swapsides', ({ matchId }, cb) => {
      handleMutation(
        matchId,
        'swap_sides',
        (state) => {
          state.swapSides = !state.swapSides;
          return state;
        },
        null,
        cb
      );
    });

    // 7c. Aksi Reset Timeout Standar FIBA (Q1-Q2: 2, Q3-Q4: 3, OT: 1)
    socket.on('action:reset_timeouts_fiba', ({ matchId }, cb) => {
      handleMutation(
        matchId,
        'reset_timeouts_fiba',
        (state) => {
          const p = state.period || 1;
          let quota = 2;
          if (p >= 5) quota = 1;
          else if (p >= 3) quota = 3;
          state.timeoutsA = quota;
          state.timeoutsB = quota;
          return state;
        },
        null,
        cb
      );
    });

    // 8. Tampil / Sembunyikan Scoreboard
    socket.on('action:visibility', ({ matchId, visible }, cb) => {
      handleMutation(
        matchId,
        `visibility_${visible ? 'show' : 'hide'}`,
        (state) => {
          state.visible = Boolean(visible);
          return state;
        },
        { visible: Boolean(visible) },
        cb
      );
    });

    // 9. Ganti Tema Overlay
    socket.on('action:theme', ({ matchId, theme }, cb) => {
      if (!['classic', 'modern-dark', 'minimal'].includes(theme)) {
        if (cb) cb({ error: 'Tema tidak dikenali.' });
        return;
      }

      handleMutation(
        matchId,
        `theme_${theme}`,
        (state) => {
          state.theme = theme;
          return state;
        },
        { theme },
        cb
      );
    });

    // 9a. Ganti Posisi Scoreboard (Atas / Bawah)
    socket.on('action:position', ({ matchId, position }, cb) => {
      if (!['top', 'bottom'].includes(position)) {
        if (cb) cb({ error: 'Posisi scoreboard harus top atau bottom.' });
        return;
      }

      handleMutation(
        matchId,
        `position_${position}`,
        (state) => {
          state.position = position;
          return state;
        },
        { position },
        cb
      );
    });

    // 9b. Aksi Grafis Intro Sebelum Pertandingan (Matchup Card Preview / Lower Third)
    socket.on('action:intro_graphic', ({ matchId, visible, mode, title, subtitle, venue }, cb) => {
      handleMutation(
        matchId,
        'intro_graphic',
        (state) => {
          if (!state.introGraphic) {
            state.introGraphic = { visible: false, mode: 'matchup', title: 'MATCH PREVIEW', subtitle: '', venue: '' };
          }
          if (visible !== undefined) state.introGraphic.visible = Boolean(visible);
          if (mode && ['matchup', 'lowerthird'].includes(mode)) state.introGraphic.mode = mode;
          if (title !== undefined) state.introGraphic.title = String(title).trim();
          if (subtitle !== undefined) state.introGraphic.subtitle = String(subtitle).trim();
          if (venue !== undefined) state.introGraphic.venue = String(venue).trim();
          return state;
        },
        { visible, mode, title, subtitle, venue },
        cb
      );
    });

    // 9b-2. Aksi Grafis Card Skor Akhir Pertandingan (Final Score Center Card)
    socket.on('action:final_graphic', ({ matchId, visible, title, subtitle, venue }, cb) => {
      handleMutation(
        matchId,
        'final_graphic',
        (state) => {
          if (!state.finalGraphic) {
            state.finalGraphic = { visible: false, title: 'FINAL SCORE', subtitle: 'HASIL AKHIR PERTANDINGAN', venue: '' };
          }
          if (visible !== undefined) state.finalGraphic.visible = Boolean(visible);
          if (title !== undefined) state.finalGraphic.title = String(title).trim();
          if (subtitle !== undefined) state.finalGraphic.subtitle = String(subtitle).trim();
          if (venue !== undefined) state.finalGraphic.venue = String(venue).trim();
          return state;
        },
        { visible, title, subtitle, venue },
        cb
      );
    });

    // 9b-3. Aksi Segarkan / Reload Tampilan Overlay OBS dari Jauh
    socket.on('action:reload_overlay', ({ matchId }, cb) => {
      if (!ensureAuth(cb)) return;
      io.to(`match:${matchId}`).emit('overlay:reload');
      if (cb) cb({ success: true });
    });

    // 9c. Aksi Foul Pemain Individu
    socket.on('action:player_foul', async ({ matchId, playerId, delta, syncTeam = true }, cb) => {
      if (!ensureAuth(cb)) return;
      if (!playerId || ![-1, 1].includes(delta)) {
        if (cb) cb({ error: 'Parameter foul pemain tidak valid.' });
        return;
      }

      try {
        const playerRes = await db.query(
          `SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, p.nomor_punggung, p.nama, p.fouls
           FROM players p
           JOIN teams t ON p.team_id = t.id
           WHERE p.id = $1`,
          [playerId]
        );
        if (playerRes.rows.length === 0) {
          if (cb) cb({ error: 'Pemain tidak ditemukan.' });
          return;
        }

        const p = playerRes.rows[0];
        const newFouls = Math.max(0, Math.min(5, p.fouls + delta));

        await db.query('UPDATE players SET fouls = $1 WHERE id = $2', [newFouls, playerId]);

        // Jika syncTeam dan delta > 0, mutasikan foul tim
        if (syncTeam && delta > 0) {
          await handleMutation(
            matchId,
            `player_foul_${p.sisi}_#${p.nomor_punggung}`,
            (state) => {
              if (p.sisi === 'A') {
                state.foulsA = Math.max(0, (state.foulsA || 0) + delta);
                state.bonusA = state.foulsA >= 5;
              } else {
                state.foulsB = Math.max(0, (state.foulsB || 0) + delta);
                state.bonusB = state.foulsB >= 5;
              }
              return state;
            },
            { playerId, nomor: p.nomor_punggung, fouls: newFouls }
          );
        }

        const allPlayersRes = await db.query(`
          SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, t.warna as team_warna, t.logo_path as team_logo,
                 p.nomor_punggung, p.nama, p.posisi, p.is_starter, p.fouls, p.points
          FROM players p
          JOIN teams t ON p.team_id = t.id
          WHERE t.match_id = $1
          ORDER BY t.sisi, p.is_starter DESC, p.nomor_punggung ASC
        `, [matchId]);

        io.to(`match:${matchId}`).emit('players:updated', allPlayersRes.rows);

        if (cb) cb({ success: true, fouls: newFouls, isFoulOut: newFouls >= 5 });
      } catch (err) {
        console.error('[PLAYER FOUL ERROR]', err);
        if (cb) cb({ error: 'Gagal memperbarui foul pemain.' });
      }
    });

    // 9d. Aksi Poin Pemain Individu
    socket.on('action:player_points', async ({ matchId, playerId, delta, syncTeam = true }, cb) => {
      if (!ensureAuth(cb)) return;
      if (!playerId || ![-1, 1, 2, 3].includes(delta)) {
        if (cb) cb({ error: 'Parameter poin pemain tidak valid.' });
        return;
      }

      try {
        const playerRes = await db.query(
          `SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, p.nomor_punggung, p.nama, p.points
           FROM players p
           JOIN teams t ON p.team_id = t.id
           WHERE p.id = $1`,
          [playerId]
        );
        if (playerRes.rows.length === 0) {
          if (cb) cb({ error: 'Pemain tidak ditemukan.' });
          return;
        }

        const p = playerRes.rows[0];
        const newPoints = Math.max(0, p.points + delta);

        await db.query('UPDATE players SET points = $1 WHERE id = $2', [newPoints, playerId]);

        if (syncTeam && delta !== 0) {
          await handleMutation(
            matchId,
            `player_score_${p.sisi}_#${p.nomor_punggung}_+${delta}`,
            (state) => {
              if (p.sisi === 'A') {
                state.scoreA = Math.max(0, (state.scoreA || 0) + delta);
              } else {
                state.scoreB = Math.max(0, (state.scoreB || 0) + delta);
              }
              return state;
            },
            { playerId, nomor: p.nomor_punggung, points: newPoints }
          );
        }

        const allPlayersRes = await db.query(`
          SELECT p.id, p.team_id, t.sisi, t.nama as team_nama, t.warna as team_warna, t.logo_path as team_logo,
                 p.nomor_punggung, p.nama, p.posisi, p.is_starter, p.fouls, p.points
          FROM players p
          JOIN teams t ON p.team_id = t.id
          WHERE t.match_id = $1
          ORDER BY t.sisi, p.is_starter DESC, p.nomor_punggung ASC
        `, [matchId]);

        io.to(`match:${matchId}`).emit('players:updated', allPlayersRes.rows);

        if (cb) cb({ success: true, points: newPoints });
      } catch (err) {
        console.error('[PLAYER POINTS ERROR]', err);
        if (cb) cb({ error: 'Gagal memperbarui poin pemain.' });
      }
    });

    // 9e. Aksi Spotlight Pemain ke Layar Siaran
    socket.on('action:player_spotlight', async ({ matchId, playerId, visible }, cb) => {
      if (!ensureAuth(cb)) return;

      try {
        let playerInfo = null;
        if (visible && playerId) {
          const pRes = await db.query(`
            SELECT p.id, p.nomor_punggung, p.nama, p.posisi, p.fouls, p.points,
                   t.sisi, t.nama as team_nama, t.singkatan as team_singkatan, t.warna as team_warna, t.logo_path as team_logo
            FROM players p
            JOIN teams t ON p.team_id = t.id
            WHERE p.id = $1
          `, [playerId]);
          if (pRes.rows.length > 0) {
            playerInfo = pRes.rows[0];
          }
        }

        handleMutation(
          matchId,
          visible ? 'player_spotlight_on' : 'player_spotlight_off',
          (state) => {
            state.playerSpotlight = {
              visible: Boolean(visible && playerInfo),
              player: playerInfo
            };
            return state;
          },
          { playerId, visible },
          cb
        );
      } catch (err) {
        console.error('[PLAYER SPOTLIGHT ERROR]', err);
        if (cb) cb({ error: 'Gagal mengubah spotlight pemain.' });
      }
    });

    // 9f. Aksi Status Pertandingan (scheduled, live, halftime, final)
    socket.on('action:match_status', async ({ matchId, status }, cb) => {
      if (!ensureAuth(cb)) return;

      const validStatuses = ['scheduled', 'live', 'halftime', 'final'];
      if (!status || !validStatuses.includes(status)) {
        if (cb) cb({ error: `Status tidak valid. Pilihan: ${validStatuses.join(', ')}.` });
        return;
      }

      try {
        const result = await mutateMatchState(
          matchId,
          `status_${status}`,
          (state) => {
            state.matchStatus = status;
            // Jika beralih ke halftime atau final, otomatis bekukan (pause) clock pertandingan
            if (['halftime', 'final'].includes(status) && state.clock && state.clock.running) {
              const now = Date.now();
              const elapsed = now - state.clock.startedAt;
              state.clock.running = false;
              state.clock.startedAt = null;
              state.clock.remainingMs = Math.max(0, state.clock.remainingMs - elapsed);
            }
            return state;
          },
          { status }
        );

        // Update status di database matches
        await db.query(
          'UPDATE matches SET status = $1, updated_at = NOW() WHERE id = $2',
          [status, matchId]
        );

        // Update memory cache
        updateCache(matchId, { status, state: result.state, teams: result.teams });

        const history = await getActionHistory(matchId, 20);

        io.to(`match:${matchId}`).emit('match:status_changed', {
          matchId,
          status,
          state: result.state
        });

        io.to(`match:${matchId}`).emit('state:changed', {
          matchId,
          state: result.state,
          actionType: `status_${status}`,
          history
        });

        if (cb) cb({ success: true, status, state: result.state });
      } catch (err) {
        console.error('[MATCH STATUS ERROR]', err);
        if (cb) cb({ error: err.message || 'Gagal mengubah status pertandingan.' });
      }
    });

    // 10. Undo Aksi Terakhir
    socket.on('action:undo', async ({ matchId }, cb) => {
      if (!ensureAuth(cb)) return;

      try {
        const result = await undoLastAction(matchId);
        if (!result) {
          if (cb) cb({ error: 'Tidak ada aksi yang dapat di-undo.' });
          return;
        }

        updateCache(matchId, { state: result.state, teams: result.teams });
        const history = await getActionHistory(matchId, 20);

        io.to(`match:${matchId}`).emit('state:changed', {
          matchId,
          state: result.state,
          actionType: 'undo',
          undoneAction: result.undoneAction,
          history
        });

        if (cb) cb({ success: true, state: result.state });
      } catch (err) {
        console.error('[UNDO ERROR]', err);
        if (cb) cb({ error: 'Gagal melakukan undo.' });
      }
    });

    // 11. Reset Pertandingan
    socket.on('action:reset', ({ matchId }, cb) => {
      if (!ensureAuth(cb)) return;

      handleMutation(
        matchId,
        'reset_match',
        (state) => {
          const fresh = getDefaultScoreboardState();
          // Pertahankan durasi default dan tema yang sedang dipilih
          fresh.clock.durationMs = state.clock?.durationMs || 600000;
          fresh.clock.remainingMs = fresh.clock.durationMs;
          fresh.theme = state.theme || 'classic';
          return fresh;
        },
        null,
        cb
      );
    });
  });
}

module.exports = {
  setupSocketIO,
  matchMemoryCache
};
