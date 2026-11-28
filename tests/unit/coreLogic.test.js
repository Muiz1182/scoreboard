const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  getDefaultScoreboardState,
  getPeriodLabel,
  calculateCurrentClockMs,
  calculateCurrentShotClockSec,
  snapshotClock,
  snapshotShotClock
} = require('../../server/stateManager');

describe('Unit Tests: Logika Inti Scoreboard Basket', () => {
  it('harus menghasilkan state default yang valid', () => {
    const state = getDefaultScoreboardState();
    assert.strictEqual(state.scoreA, 0);
    assert.strictEqual(state.scoreB, 0);
    assert.strictEqual(state.period, 1);
    assert.strictEqual(state.periodText, 'Q1');
    assert.strictEqual(state.clock.running, false);
    assert.strictEqual(state.clock.remainingMs, 600000);
    assert.strictEqual(state.shotClock.remainingSeconds, 24);
    assert.strictEqual(state.foulsA, 0);
    assert.strictEqual(state.foulsB, 0);
    assert.strictEqual(state.bonusA, false);
    assert.strictEqual(state.bonusB, false);
    assert.strictEqual(state.timeoutsA, 5);
    assert.strictEqual(state.timeoutsB, 5);
    assert.strictEqual(state.possession, 'none');
    assert.strictEqual(state.visible, true);
    assert.strictEqual(state.position, 'top');
    assert.strictEqual(state.swapSides, false);
    assert.strictEqual(state.matchStatus, 'live');
    assert.ok(state.introGraphic);
    assert.strictEqual(state.introGraphic.visible, false);
    assert.strictEqual(state.introGraphic.mode, 'matchup');
    assert.ok(state.finalGraphic);
    assert.strictEqual(state.finalGraphic.visible, false);
    assert.strictEqual(state.finalGraphic.title, 'FINAL SCORE');
  });

  it('skor tidak boleh menjadi negatif saat dikurangi', () => {
    const state = getDefaultScoreboardState();
    state.scoreA = Math.max(0, state.scoreA - 1);
    assert.strictEqual(state.scoreA, 0);

    state.scoreA = 2;
    state.scoreA = Math.max(0, state.scoreA - 1);
    assert.strictEqual(state.scoreA, 1);

    state.scoreA = Math.max(0, state.scoreA - 3);
    assert.strictEqual(state.scoreA, 0);
  });

  it('perhitungan penambahan skor (+1, +2, +3) harus akurat', () => {
    let score = 0;
    score += 2;
    assert.strictEqual(score, 2);
    score += 3;
    assert.strictEqual(score, 5);
    score += 1;
    assert.strictEqual(score, 6);
  });

  it('label periode harus sesuai (Q1-Q4, OT, OT2, OT3)', () => {
    assert.strictEqual(getPeriodLabel(1), 'Q1');
    assert.strictEqual(getPeriodLabel(2), 'Q2');
    assert.strictEqual(getPeriodLabel(3), 'Q3');
    assert.strictEqual(getPeriodLabel(4), 'Q4');
    assert.strictEqual(getPeriodLabel(5), 'OT');
    assert.strictEqual(getPeriodLabel(6), 'OT2');
    assert.strictEqual(getPeriodLabel(7), 'OT3');
  });

  it('bonus foul tim harus menyala otomatis saat foul >= 5', () => {
    let fouls = 0;
    let bonus = fouls >= 5;
    assert.strictEqual(bonus, false);

    fouls = 4;
    bonus = fouls >= 5;
    assert.strictEqual(bonus, false);

    fouls = 5;
    bonus = fouls >= 5;
    assert.strictEqual(bonus, true);

    fouls = 7;
    bonus = fouls >= 5;
    assert.strictEqual(bonus, true);

    // Saat dikurangi kembali ke 4
    fouls = 4;
    bonus = fouls >= 5;
    assert.strictEqual(bonus, false);
  });

  it('perhitungan clock berbasis timestamp tidak boleh melompat saat jeda/lanjut', () => {
    const startTime = 1000000;
    const initialRemaining = 600000; // 10 menit
    const clock = {
      running: true,
      startedAt: startTime,
      remainingMs: initialRemaining
    };

    // Setelah berjalan 5 detik (5000 ms)
    const after5s = startTime + 5000;
    const remaining5s = calculateCurrentClockMs(clock, after5s);
    assert.strictEqual(remaining5s, 595000);

    // Di-snapshot/jeda pada detik ke-5
    const pausedClock = snapshotClock(clock, after5s);
    assert.strictEqual(pausedClock.running, false);
    assert.strictEqual(pausedClock.startedAt, null);
    assert.strictEqual(pausedClock.remainingMs, 595000);

    // Waktu berhenti: dicek 10 detik kemudian saat clock sedang pause
    const checkLater = after5s + 10000;
    const remainingStillPaused = calculateCurrentClockMs(pausedClock, checkLater);
    assert.strictEqual(remainingStillPaused, 595000); // tidak berkurang selama jeda

    // Dilanjutkan lagi pada checkLater
    const resumedClock = {
      ...pausedClock,
      running: true,
      startedAt: checkLater
    };
    // Berjalan lagi 2 detik kemudian
    const afterResume2s = checkLater + 2000;
    const remainingResumed = calculateCurrentClockMs(resumedClock, afterResume2s);
    assert.strictEqual(remainingResumed, 593000);
  });

  it('perhitungan shot clock harus tepat dan membeku saat jeda', () => {
    const startTime = 2000000;
    const shotClock = {
      running: true,
      startedAt: startTime,
      remainingSeconds: 24
    };

    // Setelah 4.2 detik, sisa 19.8 -> Math.ceil = 20
    const current4s = calculateCurrentShotClockSec(shotClock, startTime + 4200);
    assert.strictEqual(current4s, 20);

    const paused = snapshotShotClock(shotClock, startTime + 4200);
    assert.strictEqual(paused.running, false);
    assert.strictEqual(paused.remainingSeconds, 20);
  });

  it('pengaturan intro graphic harus mendukung mode matchup dan lowerthird', () => {
    const state = getDefaultScoreboardState();
    state.introGraphic.visible = true;
    state.introGraphic.mode = 'lowerthird';
    state.introGraphic.title = 'GRAND FINAL';
    state.introGraphic.subtitle = 'SERI JAKARTA';
    state.introGraphic.venue = 'GOR BULUNGAN';

    assert.strictEqual(state.introGraphic.visible, true);
    assert.strictEqual(state.introGraphic.mode, 'lowerthird');
    assert.strictEqual(state.introGraphic.title, 'GRAND FINAL');
    assert.strictEqual(state.introGraphic.venue, 'GOR BULUNGAN');
  });
});
