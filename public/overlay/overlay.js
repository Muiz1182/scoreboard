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
    shotClockDisplay: document.getElementById('shot-clock-display'),

    // Grafis Intro Sebelum Pertandingan (Matchup Card & Lower Third)
    introContainer: document.getElementById('intro-graphic-container'),
    introCardMode: document.getElementById('intro-card-mode'),
    introLtMode: document.getElementById('intro-lowerthird-mode'),
    introCardTitle: document.getElementById('intro-card-title'),
    introCardSubtitle: document.getElementById('intro-card-subtitle'),
    introCardVenue: document.getElementById('intro-card-venue'),
    introLtTitle: document.getElementById('intro-lt-title'),
    introLtVenue: document.getElementById('intro-lt-venue'),

    // Matchup Tim Elements
    introTeamAName: document.getElementById('intro-team-a-name'),
    introTeamALogo: document.getElementById('intro-team-a-logo'),
    introTeamAFallback: document.getElementById('intro-team-a-fallback'),
    introTeamBName: document.getElementById('intro-team-b-name'),
    introTeamBLogo: document.getElementById('intro-team-b-logo'),
    introTeamBFallback: document.getElementById('intro-team-b-fallback'),

    introLtAName: document.getElementById('intro-lt-a-name'),
    introLtALogo: document.getElementById('intro-lt-a-logo'),
    introLtAFallback: document.getElementById('intro-lt-a-fallback'),
    introLtBName: document.getElementById('intro-lt-b-name'),
    introLtBLogo: document.getElementById('intro-lt-b-logo'),
    introLtBFallback: document.getElementById('intro-lt-b-fallback'),

    // Spotlight Pemain (Individual Fouls & Stats)
    spotlightBox: document.getElementById('player-spotlight-box'),
    spotlightTeamBar: document.getElementById('spotlight-team-bar'),
    spotlightTeamLogo: document.getElementById('spotlight-team-logo'),
    spotlightTeamFallback: document.getElementById('spotlight-team-fallback'),
    spotlightPlayerNumber: document.getElementById('spotlight-player-number'),
    spotlightPlayerName: document.getElementById('spotlight-player-name'),
    spotlightPlayerPos: document.getElementById('spotlight-player-pos'),
    spotlightTeamName: document.getElementById('spotlight-team-name'),
    spotlightFoulDots: document.getElementById('spotlight-foul-dots'),
    spotlightFoulBadge: document.getElementById('spotlight-foul-badge'),
    spotlightPlayerPoints: document.getElementById('spotlight-player-points'),

    // Grafis Card Skor Akhir Pertandingan (Final Score Center Card)
    finalContainer: document.getElementById('final-graphic-container'),
    finalCardTitle: document.getElementById('final-card-title'),
    finalCardSubtitle: document.getElementById('final-card-subtitle'),
    finalCardVenue: document.getElementById('final-card-venue'),

    finalColA: document.getElementById('final-col-a'),
    finalTeamAName: document.getElementById('final-team-a-name'),
    finalTeamALogo: document.getElementById('final-team-a-logo'),
    finalTeamAFallback: document.getElementById('final-team-a-fallback'),
    finalTeamAScore: document.getElementById('final-team-a-score'),
    finalTeamAMeta: document.getElementById('final-team-a-meta'),
    finalWinnerA: document.getElementById('final-winner-a'),

    finalColB: document.getElementById('final-col-b'),
    finalTeamBName: document.getElementById('final-team-b-name'),
    finalTeamBLogo: document.getElementById('final-team-b-logo'),
    finalTeamBFallback: document.getElementById('final-team-b-fallback'),
    finalTeamBScore: document.getElementById('final-team-b-score'),
    finalTeamBMeta: document.getElementById('final-team-b-meta'),
    finalWinnerB: document.getElementById('final-winner-b')
  };

  let currentClockState = { running: false, startedAt: null, remainingMs: 600000 };
  let currentShotClockState = { running: false, startedAt: null, remainingSeconds: 24, visible: true };

  let currentMatchStatus = 'live';
  let currentBaseSubText = 'FINAL • JAKARTA';

  let previousScoreA = 0;
  let previousScoreB = 0;

  function updateSubTextDisplay() {
    if (!els.eventSubText) return;
    const base = currentBaseSubText || 'FINAL • JAKARTA';
    if (currentMatchStatus === 'halftime') {
      els.eventSubText.textContent = `HALF-TIME • ${base}`;
    } else if (currentMatchStatus === 'final') {
      els.eventSubText.textContent = `FINAL SCORE • ${base}`;
    } else {
      els.eventSubText.textContent = base;
    }
  }

  function applyMatchStatus(status) {
    if (!status) return;
    currentMatchStatus = status;
    updateSubTextDisplay();
  }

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

    // 1. Game Clock & Status
    if (currentMatchStatus === 'final') {
      els.gameClock.textContent = 'FINAL';
      els.gameClock.classList.add('is-final');
      els.periodDisplay.textContent = 'END';
      if (els.shotClockDisplay) els.shotClockDisplay.style.display = 'none';
    } else {
      els.gameClock.classList.remove('is-final');
      if (currentMatchStatus === 'halftime') {
        els.periodDisplay.textContent = 'HT';
      }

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
      const nameA = teamA.nama || teamA.singkatan || 'TIM A';
      const shortA = (teamA.singkatan || teamA.nama || 'A').substring(0, 3);

      els.teamAName.textContent = nameA;
      els.teamAFallback.textContent = shortA;

      if (els.introTeamAName) els.introTeamAName.textContent = nameA;
      if (els.introLtAName) els.introLtAName.textContent = nameA;
      if (els.introTeamAFallback) els.introTeamAFallback.textContent = shortA;
      if (els.introLtAFallback) els.introLtAFallback.textContent = shortA;
      if (els.finalTeamAName) els.finalTeamAName.textContent = nameA;
      if (els.finalTeamAFallback) els.finalTeamAFallback.textContent = shortA;

      if (teamA.logo_path) {
        els.teamALogo.src = teamA.logo_path;
        els.teamALogo.style.display = 'block';
        els.teamAFallback.style.display = 'none';

        if (els.introTeamALogo) {
          els.introTeamALogo.src = teamA.logo_path;
          els.introTeamALogo.style.display = 'block';
          if (els.introTeamAFallback) els.introTeamAFallback.style.display = 'none';
        }
        if (els.introLtALogo) {
          els.introLtALogo.src = teamA.logo_path;
          els.introLtALogo.style.display = 'block';
          if (els.introLtAFallback) els.introLtAFallback.style.display = 'none';
        }
        if (els.finalTeamALogo) {
          els.finalTeamALogo.src = teamA.logo_path;
          els.finalTeamALogo.style.display = 'block';
          if (els.finalTeamAFallback) els.finalTeamAFallback.style.display = 'none';
        }
      } else {
        els.teamALogo.style.display = 'none';
        els.teamAFallback.style.display = 'flex';

        if (els.introTeamALogo) els.introTeamALogo.style.display = 'none';
        if (els.introTeamAFallback) els.introTeamAFallback.style.display = 'flex';
        if (els.introLtALogo) els.introLtALogo.style.display = 'none';
        if (els.introLtAFallback) els.introLtAFallback.style.display = 'flex';
        if (els.finalTeamALogo) els.finalTeamALogo.style.display = 'none';
        if (els.finalTeamAFallback) els.finalTeamAFallback.style.display = 'flex';
      }
    }

    if (teamB) {
      const nameB = teamB.nama || teamB.singkatan || 'TIM B';
      const shortB = (teamB.singkatan || teamB.nama || 'B').substring(0, 3);

      els.teamBName.textContent = nameB;
      els.teamBFallback.textContent = shortB;

      if (els.introTeamBName) els.introTeamBName.textContent = nameB;
      if (els.introLtBName) els.introLtBName.textContent = nameB;
      if (els.introTeamBFallback) els.introTeamBFallback.textContent = shortB;
      if (els.introLtBFallback) els.introLtBFallback.textContent = shortB;
      if (els.finalTeamBName) els.finalTeamBName.textContent = nameB;
      if (els.finalTeamBFallback) els.finalTeamBFallback.textContent = shortB;

      if (teamB.logo_path) {
        els.teamBLogo.src = teamB.logo_path;
        els.teamBLogo.style.display = 'block';
        els.teamBFallback.style.display = 'none';

        if (els.introTeamBLogo) {
          els.introTeamBLogo.src = teamB.logo_path;
          els.introTeamBLogo.style.display = 'block';
          if (els.introTeamBFallback) els.introTeamBFallback.style.display = 'none';
        }
        if (els.introLtBLogo) {
          els.introLtBLogo.src = teamB.logo_path;
          els.introLtBLogo.style.display = 'block';
          if (els.introLtBFallback) els.introLtBFallback.style.display = 'none';
        }
        if (els.finalTeamBLogo) {
          els.finalTeamBLogo.src = teamB.logo_path;
          els.finalTeamBLogo.style.display = 'block';
          if (els.finalTeamBFallback) els.finalTeamBFallback.style.display = 'none';
        }
      } else {
        els.teamBLogo.style.display = 'none';
        els.teamBFallback.style.display = 'flex';

        if (els.introTeamBLogo) els.introTeamBLogo.style.display = 'none';
        if (els.introTeamBFallback) els.introTeamBFallback.style.display = 'flex';
        if (els.introLtBLogo) els.introLtBLogo.style.display = 'none';
        if (els.introLtBFallback) els.introLtBFallback.style.display = 'flex';
        if (els.finalTeamBLogo) els.finalTeamBLogo.style.display = 'none';
        if (els.finalTeamBFallback) els.finalTeamBFallback.style.display = 'flex';
      }
    }
  }

  function applyState(state) {
    if (!state) return;

    // Posisi Scoreboard (Atas ⬆ / Bawah ⬇)
    // Prioritas utama: state.position dari database & operator console secara real-time
    const activePos = state.position || paramPos || 'top';
    if (activePos === 'bottom') {
      container.classList.remove('pos-top');
      container.classList.add('pos-bottom');
    } else {
      container.classList.remove('pos-bottom');
      container.classList.add('pos-top');
    }

    // Grafis Intro Pertandingan (Matchup Card / Lower Third)
    if (state.introGraphic && state.introGraphic.visible) {
      if (els.introContainer) els.introContainer.classList.remove('is-hidden');
      const mode = state.introGraphic.mode || 'matchup';
      if (mode === 'lowerthird') {
        if (els.introCardMode) els.introCardMode.style.display = 'none';
        if (els.introLtMode) els.introLtMode.style.display = 'flex';
      } else {
        if (els.introCardMode) els.introCardMode.style.display = 'flex';
        if (els.introLtMode) els.introLtMode.style.display = 'none';
      }

      const titleText = state.introGraphic.title || 'MATCH PREVIEW';
      if (els.introCardTitle) els.introCardTitle.textContent = titleText;
      if (els.introLtTitle) els.introLtTitle.textContent = titleText;

      if (state.introGraphic.subtitle) {
        if (els.introCardSubtitle) {
          els.introCardSubtitle.style.display = 'block';
          els.introCardSubtitle.textContent = state.introGraphic.subtitle;
        }
      } else if (els.introCardSubtitle) {
        els.introCardSubtitle.style.display = 'none';
      }

      const venueText = state.introGraphic.venue || 'SIARAN LANGSUNG';
      if (els.introCardVenue) els.introCardVenue.textContent = venueText;
      if (els.introLtVenue) els.introLtVenue.textContent = venueText;
    } else {
      if (els.introContainer) els.introContainer.classList.add('is-hidden');
    }

    // Grafis Card Skor Akhir Pertandingan (Final Score Center Card)
    if (state.finalGraphic && state.finalGraphic.visible) {
      if (els.finalContainer) els.finalContainer.classList.remove('is-hidden');
      if (els.finalCardTitle) els.finalCardTitle.textContent = state.finalGraphic.title || 'FINAL SCORE';
      if (els.finalCardSubtitle) els.finalCardSubtitle.textContent = state.finalGraphic.subtitle || 'HASIL AKHIR PERTANDINGAN';
      if (els.finalCardVenue) els.finalCardVenue.textContent = state.finalGraphic.venue || 'SIARAN LANGSUNG PERTANDINGAN';

      const scA = state.scoreA || 0;
      const scB = state.scoreB || 0;
      if (els.finalTeamAScore) els.finalTeamAScore.textContent = scA;
      if (els.finalTeamBScore) els.finalTeamBScore.textContent = scB;
      if (els.finalTeamAMeta) els.finalTeamAMeta.textContent = `FOULS: ${state.foulsA || 0}`;
      if (els.finalTeamBMeta) els.finalTeamBMeta.textContent = `FOULS: ${state.foulsB || 0}`;

      if (scA > scB) {
        if (els.finalWinnerA) els.finalWinnerA.style.display = 'inline-flex';
        if (els.finalColA) els.finalColA.classList.add('is-winner');
        if (els.finalWinnerB) els.finalWinnerB.style.display = 'none';
        if (els.finalColB) els.finalColB.classList.remove('is-winner');
      } else if (scB > scA) {
        if (els.finalWinnerB) els.finalWinnerB.style.display = 'inline-flex';
        if (els.finalColB) els.finalColB.classList.add('is-winner');
        if (els.finalWinnerA) els.finalWinnerA.style.display = 'none';
        if (els.finalColA) els.finalColA.classList.remove('is-winner');
      } else {
        if (els.finalWinnerA) els.finalWinnerA.style.display = 'none';
        if (els.finalColA) els.finalColA.classList.remove('is-winner');
        if (els.finalWinnerB) els.finalWinnerB.style.display = 'none';
        if (els.finalColB) els.finalColB.classList.remove('is-winner');
      }
    } else {
      if (els.finalContainer) els.finalContainer.classList.add('is-hidden');
    }

    // Visibilitas Scoreboard Utama
    const isOverlayCenterActive = (state.introGraphic && state.introGraphic.visible && state.introGraphic.mode === 'matchup') ||
                                  (state.finalGraphic && state.finalGraphic.visible);

    if (state.visible === false || isOverlayCenterActive) {
      scoreboardRoot.classList.add('is-hidden');
    } else {
      scoreboardRoot.classList.remove('is-hidden');
    }

    // Spotlight Pemain (Individual Fouls & Stats)
    if (state.playerSpotlight && state.playerSpotlight.visible && state.playerSpotlight.player) {
      const pl = state.playerSpotlight.player;
      if (els.spotlightBox) els.spotlightBox.classList.remove('is-hidden');
      if (els.spotlightTeamBar) els.spotlightTeamBar.style.backgroundColor = pl.team_warna || '#dc2626';

      if (pl.team_logo) {
        if (els.spotlightTeamLogo) {
          els.spotlightTeamLogo.src = pl.team_logo;
          els.spotlightTeamLogo.style.display = 'block';
        }
        if (els.spotlightTeamFallback) els.spotlightTeamFallback.style.display = 'none';
      } else {
        if (els.spotlightTeamLogo) els.spotlightTeamLogo.style.display = 'none';
        if (els.spotlightTeamFallback) {
          els.spotlightTeamFallback.textContent = (pl.team_singkatan || pl.team_nama || 'T').substring(0, 3);
          els.spotlightTeamFallback.style.display = 'flex';
        }
      }

      if (els.spotlightPlayerNumber) els.spotlightPlayerNumber.textContent = pl.nomor_punggung;
      if (els.spotlightPlayerName) els.spotlightPlayerName.textContent = pl.nama;
      if (els.spotlightPlayerPos) {
        if (pl.posisi) {
          els.spotlightPlayerPos.textContent = pl.posisi;
          els.spotlightPlayerPos.style.display = 'inline-block';
        } else {
          els.spotlightPlayerPos.style.display = 'none';
        }
      }
      if (els.spotlightTeamName) els.spotlightTeamName.textContent = pl.team_nama || '';

      const fouls = Math.max(0, Math.min(5, pl.fouls || 0));
      if (els.spotlightFoulDots) {
        const dots = els.spotlightFoulDots.querySelectorAll('.foul-dot');
        dots.forEach((dot, idx) => {
          const num = idx + 1;
          dot.className = 'foul-dot';
          if (num <= fouls) {
            dot.classList.add('active');
            if (fouls === 4) dot.classList.add('warning');
            if (fouls >= 5) dot.classList.add('danger');
          }
        });
      }

      if (els.spotlightFoulBadge) {
        els.spotlightFoulBadge.className = 'spotlight-foul-badge';
        if (fouls >= 5) {
          els.spotlightFoulBadge.textContent = 'FOUL OUT (5)';
          els.spotlightFoulBadge.classList.add('danger');
        } else if (fouls === 4) {
          els.spotlightFoulBadge.textContent = '4 FOULS (FOUL TROUBLE)';
          els.spotlightFoulBadge.classList.add('warning');
        } else {
          els.spotlightFoulBadge.textContent = `${fouls} FOULS`;
        }
      }

      if (els.spotlightPlayerPoints) {
        els.spotlightPlayerPoints.textContent = pl.points || 0;
      }
    } else {
      if (els.spotlightBox) els.spotlightBox.classList.add('is-hidden');
    }

    if (state.visible === false && (!state.introGraphic || !state.introGraphic.visible)) {
      scoreboardRoot.classList.add('is-hidden');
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
    if (currentMatchStatus === 'final') {
      els.periodDisplay.textContent = 'END';
    } else if (currentMatchStatus === 'halftime') {
      els.periodDisplay.textContent = 'HT';
    } else {
      els.periodDisplay.textContent = state.periodText || `Q${state.period || 1}`;
    }

    // Status Pertandingan jika ada di state
    if (state.matchStatus) {
      applyMatchStatus(state.matchStatus);
    }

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
    if (data.subText) {
      currentBaseSubText = data.subText;
      updateSubTextDisplay();
    }
    if (data.status) applyMatchStatus(data.status);
    if (data.teams) applyTeams(data.teams);
    if (data.state) applyState(data.state);
  });

  socket.on('state:changed', (data) => {
    if (data.state) applyState(data.state);
  });

  socket.on('match:status_changed', (data) => {
    if (data.status) applyMatchStatus(data.status);
    if (data.state) applyState(data.state);
  });

  socket.on('teams:updated', (teams) => {
    applyTeams(teams);
  });

  socket.on('match:sponsor_updated', (data) => {
    applySponsor(data.sponsorPath, data.sponsorType);
  });

  socket.on('match:subtext_updated', (data) => {
    if (data.subText) {
      currentBaseSubText = data.subText;
      updateSubTextDisplay();
    }
  });

  // Segarkan Halaman Overlay secara otomatis saat operator menekan tombol refresh dari console
  socket.on('overlay:reload', () => {
    window.location.reload(true);
  });

  requestAnimationFrame(clockRenderLoop);
})();
