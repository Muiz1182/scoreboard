(() => {
  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const matchId = pathParts[1];

  const urlParams = new URLSearchParams(window.location.search);
  const paramPos = urlParams.get('pos');
  const paramScale = parseFloat(urlParams.get('scale'));
  const paramDebug = urlParams.get('debug');

  const container = document.getElementById('overlay-container');
  const scoreboardRoot = document.getElementById('scoreboard-root');
  const connectionPill = document.getElementById('connection-pill');
  const connectionText = document.getElementById('connection-text');

  if (paramPos === 'bottom') {
    container.classList.remove('pos-top');
    container.classList.add('pos-bottom');
  } else if (paramPos === 'top') {
    container.classList.remove('pos-bottom');
    container.classList.add('pos-top');
  }

  if (!isNaN(paramScale) && paramScale >= 0.5 && paramScale <= 2.5) {
    container.style.transform = `scale(${paramScale})`;
  }

  const els = {
    // Sponsor Video / Image
    sponsorVideo: document.getElementById('sponsor-video'),
    sponsorImg: document.getElementById('sponsor-img'),
    sponsorFallback: document.getElementById('sponsor-fallback'),

    // Tim A
    teamAName: document.getElementById('team-a-name'),
    teamAScore: document.getElementById('team-a-score'),
    teamALogo: document.getElementById('team-a-logo'),
    teamAFallback: document.getElementById('team-a-fallback'),
    teamAFouls: document.getElementById('team-a-fouls'),
    teamABonus: document.getElementById('team-a-bonus'),

    // Tim B
    teamBName: document.getElementById('team-b-name'),
    teamBScore: document.getElementById('team-b-score'),
    teamBLogo: document.getElementById('team-b-logo'),
    teamBFallback: document.getElementById('team-b-fallback'),
    teamBFouls: document.getElementById('team-b-fouls'),
    teamBBonus: document.getElementById('team-b-bonus'),

    // Sub-Center Ribbon
    eventSubText: document.getElementById('event-sub-text'),

    // Clock & Period Box
    gameClock: document.getElementById('game-clock'),
    periodDisplay: document.getElementById('period-display'),
    shotClockDisplay: document.getElementById('shot-clock-display')
  };

  let currentClockState = { running: false, startedAt: null, remainingMs: 600000 };
  let currentShotClockState = { running: false, startedAt: null, remainingSeconds: 24, visible: true };

  let previousScoreA = 0;
  let previousScoreB = 0;

  function formatGameClock(ms) {
    const totalSeconds = Math.max(0, ms) / 1000;
    if (totalSeconds < 60) {
      const secs = Math.floor(totalSeconds);
      const tenths = Math.floor((totalSeconds - secs) * 10);
      return `${secs.toString().padStart(2, '0')}.${tenths}`;
    }
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function clockRenderLoop() {
    const now = Date.now();

    // 1. Game Clock
    if (currentClockState.running && currentClockState.startedAt) {
      const elapsed = now - currentClockState.startedAt;
      const currentMs = Math.max(0, currentClockState.remainingMs - elapsed);
      els.gameClock.textContent = formatGameClock(currentMs);
    } else {
      els.gameClock.textContent = formatGameClock(currentClockState.remainingMs || 0);
    }

    // 2. Shot Clock
    if (currentShotClockState.visible !== false) {
      els.shotClockDisplay.style.display = 'inline-block';
      let currentSec = currentShotClockState.remainingSeconds || 0;
      if (currentShotClockState.running && currentShotClockState.startedAt) {
        const elapsedSec = (now - currentShotClockState.startedAt) / 1000;
        currentSec = Math.max(0, Math.ceil((currentShotClockState.remainingSeconds || 0) - elapsedSec));
      }
      els.shotClockDisplay.textContent = currentSec.toString();
    } else {
      els.shotClockDisplay.style.display = 'none';
    }

    requestAnimationFrame(clockRenderLoop);
  }

  function applySponsor(sponsorPath, sponsorType) {
    if (!sponsorPath) {
      els.sponsorVideo.style.display = 'none';
      els.sponsorImg.style.display = 'none';
      els.sponsorFallback.style.display = 'flex';
      return;
    }

    els.sponsorFallback.style.display = 'none';

    if (sponsorType === 'video') {
      els.sponsorImg.style.display = 'none';
      els.sponsorVideo.src = sponsorPath;
      els.sponsorVideo.style.display = 'block';
      els.sponsorVideo.play().catch(() => {});
    } else {
      els.sponsorVideo.style.display = 'none';
      els.sponsorImg.src = sponsorPath;
      els.sponsorImg.style.display = 'block';
    }
  }

  function applyTeams(teams) {
    if (!Array.isArray(teams)) return;

    const teamA = teams.find((t) => t.sisi === 'A') || teams[0];
    const teamB = teams.find((t) => t.sisi === 'B') || teams[1];

    if (teamA) {
      els.teamAName.textContent = teamA.nama || teamA.singkatan;
      els.teamAFallback.textContent = (teamA.singkatan || teamA.nama || 'A').substring(0, 3);

      if (teamA.logo_path) {
        els.teamALogo.src = teamA.logo_path;
        els.teamALogo.style.display = 'block';
        els.teamAFallback.style.display = 'none';
      } else {
        els.teamALogo.style.display = 'none';
        els.teamAFallback.style.display = 'flex';
      }
    }

    if (teamB) {
      els.teamBName.textContent = teamB.nama || teamB.singkatan;
      els.teamBFallback.textContent = (teamB.singkatan || teamB.nama || 'B').substring(0, 3);

      if (teamB.logo_path) {
        els.teamBLogo.src = teamB.logo_path;
        els.teamBLogo.style.display = 'block';
        els.teamBFallback.style.display = 'none';
      } else {
        els.teamBLogo.style.display = 'none';
        els.teamBFallback.style.display = 'flex';
      }
    }
  }

  function applyState(state) {
    if (!state) return;

    if (state.visible === false) {
      scoreboardRoot.classList.add('is-hidden');
    } else {
      scoreboardRoot.classList.remove('is-hidden');
    }

    // Tukar Sisi Lapangan (Halftime Swap Sides)
    const centerModule = document.getElementById('center-two-tier');
    if (centerModule) {
      if (state.swapSides) {
        centerModule.classList.add('sides-swapped');
      } else {
        centerModule.classList.remove('sides-swapped');
      }
    }

    // Skor & Animasi Denyut
    const newScoreA = state.scoreA || 0;
    const newScoreB = state.scoreB || 0;

    if (newScoreA !== previousScoreA) {
      els.teamAScore.textContent = newScoreA;
      els.teamAScore.classList.remove('score-bump');
      void els.teamAScore.offsetWidth;
      els.teamAScore.classList.add('score-bump');
      previousScoreA = newScoreA;
    } else {
      els.teamAScore.textContent = newScoreA;
    }

    if (newScoreB !== previousScoreB) {
      els.teamBScore.textContent = newScoreB;
      els.teamBScore.classList.remove('score-bump');
      void els.teamBScore.offsetWidth;
      els.teamBScore.classList.add('score-bump');
      previousScoreB = newScoreB;
    } else {
      els.teamBScore.textContent = newScoreB;
    }

    // Periode
    els.periodDisplay.textContent = state.periodText || `Q${state.period || 1}`;

    // Fouls & Bonus
    els.teamAFouls.textContent = state.foulsA || 0;
    els.teamBFouls.textContent = state.foulsB || 0;

    if (state.bonusA) els.teamABonus.classList.add('active');
    else els.teamABonus.classList.remove('active');

    if (state.bonusB) els.teamBBonus.classList.add('active');
    else els.teamBBonus.classList.remove('active');

    // Clocks
    if (state.clock) {
      currentClockState = {
        running: state.clock.running,
        startedAt: state.clock.startedAt,
        remainingMs: state.clock.remainingMs
      };
    }

    if (state.shotClock) {
      currentShotClockState = {
        running: state.shotClock.running,
        startedAt: state.shotClock.startedAt,
        remainingSeconds: state.shotClock.remainingSeconds,
        visible: state.shotClock.visible !== false
      };
    }
  }

  if (!matchId) {
    if (connectionPill) {
      connectionPill.style.display = 'flex';
      connectionText.textContent = 'URL Salah: Masukkan ID Pertandingan';
    }
    return;
  }

  const socket = io({
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000
  });

  socket.on('connect', () => {
    if (connectionPill) connectionPill.style.display = 'none';

    socket.emit('join:match', { matchId }, (response) => {
      if (response && response.error && connectionPill && paramDebug !== '0') {
        connectionPill.style.display = 'flex';
        connectionText.textContent = response.error;
      }
    });
  });

  socket.on('disconnect', () => {
    if (connectionPill && paramDebug !== '0') {
      connectionPill.style.display = 'flex';
      connectionText.textContent = 'Menyambung Ulang...';
    }
  });

  socket.on('state:init', (data) => {
    if (data.sponsorPath) applySponsor(data.sponsorPath, data.sponsorType);
    if (data.subText) els.eventSubText.textContent = data.subText;
    if (data.teams) applyTeams(data.teams);
    if (data.state) applyState(data.state);
  });

  socket.on('state:changed', (data) => {
    if (data.state) applyState(data.state);
  });

  socket.on('teams:updated', (teams) => {
    applyTeams(teams);
  });

  socket.on('match:sponsor_updated', (data) => {
    applySponsor(data.sponsorPath, data.sponsorType);
  });

  socket.on('match:subtext_updated', (data) => {
    if (data.subText) els.eventSubText.textContent = data.subText;
  });

  requestAnimationFrame(clockRenderLoop);
})();
