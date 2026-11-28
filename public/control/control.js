(() => {
  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const matchId = pathParts[1];

  if (!matchId) {
    alert('ID Pertandingan tidak ditemukan pada URL.');
    window.location.href = '/matches';
    return;
  }

  // Elemen DOM
  const els = {
    matchHeading: document.getElementById('match-heading'),
    socketStatus: document.getElementById('socket-status'),
    socketStatusText: document.getElementById('socket-status-text'),

    // Tim A
    nameTeamA: document.getElementById('name-team-a'),
    shortTeamA: document.getElementById('short-team-a'),
    scoreTeamA: document.getElementById('score-team-a'),
    foulTeamA: document.getElementById('foul-team-a'),
    toTeamA: document.getElementById('to-team-a'),
    bonusTagA: document.getElementById('bonus-tag-a'),
    logoFallbackA: document.getElementById('logo-fallback-a'),
    logoImgA: document.getElementById('logo-img-a'),
    logoPreviewA: document.getElementById('logo-preview-a'),
    btnEditTeamA: document.getElementById('btn-edit-team-a'),

    // Tim B
    nameTeamB: document.getElementById('name-team-b'),
    shortTeamB: document.getElementById('short-team-b'),
    scoreTeamB: document.getElementById('score-team-b'),
    foulTeamB: document.getElementById('foul-team-b'),
    toTeamB: document.getElementById('to-team-b'),
    bonusTagB: document.getElementById('bonus-tag-b'),
    logoFallbackB: document.getElementById('logo-fallback-b'),
    logoImgB: document.getElementById('logo-img-b'),
    logoPreviewB: document.getElementById('logo-preview-b'),
    btnEditTeamB: document.getElementById('btn-edit-team-b'),

    // Clock
    gameClockDisplay: document.getElementById('game-clock-display'),
    btnClockToggle: document.getElementById('btn-clock-toggle'),
    clockToggleIcon: document.getElementById('clock-toggle-icon'),
    clockToggleText: document.getElementById('clock-toggle-text'),
    btnClockSet: document.getElementById('btn-clock-set'),
    btnClockReset: document.getElementById('btn-clock-reset'),

    // Shot Clock
    shotClockDisplay: document.getElementById('shot-clock-display'),
    btnShotToggle: document.getElementById('btn-shot-toggle'),
    btnShot24: document.getElementById('btn-shot-24'),
    btnShot14: document.getElementById('btn-shot-14'),
    btnShotVis: document.getElementById('btn-shot-vis'),

    // Period & Possession
    periodDisplay: document.getElementById('period-display'),
    btnPeriodPrev: document.getElementById('btn-period-prev'),
    btnPeriodNext: document.getElementById('btn-period-next'),
    btnPosA: document.getElementById('btn-pos-a'),
    btnPosNone: document.getElementById('btn-pos-none'),
    btnPosB: document.getElementById('btn-pos-b'),

    // Bar Bawah
    btnUndo: document.getElementById('btn-undo'),
    undoLabel: document.getElementById('undo-label'),
    btnSwapSides: document.getElementById('btn-swap-sides'),
    btnResetToFiba: document.getElementById('btn-reset-to-fiba'),
    viewModeTabs: document.getElementById('view-mode-tabs'),
    scoreboardGrid: document.querySelector('.scoreboard-grid'),
    btnHistory: document.getElementById('btn-history'),
    btnTogglePos: document.getElementById('btn-toggle-pos'),
    btnToggleVis: document.getElementById('btn-toggle-vis'),
    selectTheme: document.getElementById('select-theme'),
    btnResetMatch: document.getElementById('btn-reset-match'),

    // Subtext Console Strip
    consoleSubtextInput: document.getElementById('console-subtext-input'),
    btnSaveSubtextQuick: document.getElementById('btn-save-subtext-quick'),
    subtextStatusFeedback: document.getElementById('subtext-status-feedback'),

    // Grafis Intro Sebelum Pertandingan
    introControlCard: document.getElementById('intro-control-card'),
    introLiveStatus: document.getElementById('intro-live-status'),
    introStatusText: document.getElementById('intro-status-text'),
    introInputTitle: document.getElementById('intro-input-title'),
    introInputSubtitle: document.getElementById('intro-input-subtitle'),
    introInputVenue: document.getElementById('intro-input-venue'),
    btnIntroCard: document.getElementById('btn-intro-card'),
    btnIntroLowerthird: document.getElementById('btn-intro-lowerthird'),
    btnIntroHide: document.getElementById('btn-intro-hide'),
    introFeedbackMsg: document.getElementById('intro-feedback-msg'),

    // Grafis Card Skor Akhir Pertandingan
    finalLiveStatus: document.getElementById('final-live-status'),
    finalStatusText: document.getElementById('final-status-text'),
    finalInputTitle: document.getElementById('final-input-title'),
    finalInputSubtitle: document.getElementById('final-input-subtitle'),
    finalInputVenue: document.getElementById('final-input-venue'),
    btnFinalCardShow: document.getElementById('btn-final-card-show'),
    btnFinalCardHide: document.getElementById('btn-final-card-hide'),
    finalFeedbackMsg: document.getElementById('final-feedback-msg'),

    // Modals
    modalEditTeam: document.getElementById('modal-edit-team'),
    formEditTeam: document.getElementById('form-edit-team'),
    modalTeamTitle: document.getElementById('modal-team-title'),
    editTeamSisi: document.getElementById('edit-team-sisi'),
    editTeamName: document.getElementById('edit-team-name'),
    editTeamShort: document.getElementById('edit-team-short'),
    editTeamColor: document.getElementById('edit-team-color'),
    editTeamLogo: document.getElementById('edit-team-logo'),
    btnCloseTeamModal: document.getElementById('btn-close-team-modal'),
    btnDeleteTeamLogo: document.getElementById('btn-delete-team-logo'),

    btnOpenSponsor: document.getElementById('btn-open-sponsor'),
    modalSponsor: document.getElementById('modal-sponsor'),
    formSponsor: document.getElementById('form-sponsor'),
    inputSponsor: document.getElementById('input-sponsor'),
    btnCloseSponsorModal: document.getElementById('btn-close-sponsor-modal'),
    btnDeleteSponsor: document.getElementById('btn-delete-sponsor'),

    btnOpenSubtext: document.getElementById('btn-open-subtext'),
    modalSubtext: document.getElementById('modal-subtext'),
    formSubtext: document.getElementById('form-subtext'),
    inputSubtext: document.getElementById('input-subtext'),
    btnCloseSubtextModal: document.getElementById('btn-close-subtext-modal'),

    modalSetClock: document.getElementById('modal-set-clock'),
    formSetClock: document.getElementById('form-set-clock'),
    inputClockMmss: document.getElementById('input-clock-mmss'),
    btnCloseClockModal: document.getElementById('btn-close-clock-modal'),

    modalHistory: document.getElementById('modal-history'),
    historyContainer: document.getElementById('history-container'),
    btnCloseHistoryModal: document.getElementById('btn-close-history-modal'),

    // Roster Pemain
    rosterListA: document.getElementById('roster-list-a'),
    rosterListB: document.getElementById('roster-list-b'),
    btnAddPlayerA: document.getElementById('btn-add-player-a'),
    btnAddPlayerB: document.getElementById('btn-add-player-b'),
    modalPlayer: document.getElementById('modal-player'),
    modalPlayerTitle: document.getElementById('modal-player-title'),
    formPlayer: document.getElementById('form-player'),
    inputPlayerId: document.getElementById('input-player-id'),
    inputPlayerTeamSisi: document.getElementById('input-player-team-sisi'),
    inputPlayerNumber: document.getElementById('input-player-number'),
    inputPlayerName: document.getElementById('input-player-name'),
    inputPlayerPos: document.getElementById('input-player-pos'),
    inputPlayerStarter: document.getElementById('input-player-starter'),
    btnClosePlayerModal: document.getElementById('btn-close-player-modal'),
    btnDeletePlayer: document.getElementById('btn-delete-player'),

    // Status Siklus Pertandingan
    statusTabs: document.querySelectorAll('.btn-status-tab'),
    currentStatusChip: document.getElementById('current-status-display'),
    currentStatusText: document.getElementById('current-status-text'),

    // Pratinjau Overlay
    btnPreviewOverlay: document.getElementById('btn-preview-overlay'),
    btnBottomPreview: document.getElementById('btn-bottom-preview')
  };

  // Inisialisasi link tombol pratinjau overlay
  if (els.btnPreviewOverlay) {
    els.btnPreviewOverlay.href = `/overlay/${matchId}`;
  }
  if (els.btnBottomPreview) {
    els.btnBottomPreview.href = `/overlay/${matchId}`;
  }

  // State lokal
  let currentState = null;
  let currentTeams = [];
  let currentPlayers = [];
  let clockState = { running: false, startedAt: null, remainingMs: 600000 };
  let shotClockState = { running: false, startedAt: null, remainingSeconds: 24, visible: true };

  // Helper Update UI Status Pertandingan
  function updateMatchStatusUI(status) {
    const s = status || 'live';
    if (els.currentStatusText) {
      const labels = {
        scheduled: 'SCHEDULED',
        live: 'LIVE',
        halftime: 'HALF-TIME',
        final: 'FINAL'
      };
      els.currentStatusText.textContent = labels[s] || s.toUpperCase();
    }
    if (els.currentStatusChip) {
      els.currentStatusChip.className = `current-status-chip ${s}`;
    }
    if (els.statusTabs) {
      els.statusTabs.forEach(tab => {
        if (tab.getAttribute('data-status') === s) {
          tab.classList.add('active');
        } else {
          tab.classList.remove('active');
        }
      });
    }
  }

  // Socket.IO
  const socket = io({
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000
  });

  socket.on('connect', () => {
    els.socketStatus.querySelector('.status-dot').className = 'status-dot online';
    els.socketStatusText.textContent = 'Server: Terhubung';

    socket.emit('join:match', { matchId }, (res) => {
      if (res && res.error) {
        alert(res.error);
      }
    });
  });

  socket.on('disconnect', () => {
    els.socketStatus.querySelector('.status-dot').className = 'status-dot offline';
    els.socketStatusText.textContent = 'Server: Terputus (Menyambung...)';
  });

  socket.on('error:unauthorized', (data) => {
    alert(data.message || 'Sesi telah berakhir. Silakan login kembali.');
    window.location.href = `/login?redirect=/control/${matchId}`;
  });

  socket.on('state:init', (data) => {
    if (data.nama) els.matchHeading.textContent = data.nama;
    if (els.consoleSubtextInput && data.subText !== undefined) {
      els.consoleSubtextInput.value = data.subText;
    }
    if (els.inputSubtext && data.subText !== undefined) {
      els.inputSubtext.value = data.subText;
    }
    if (data.status || (data.state && data.state.matchStatus)) {
      updateMatchStatusUI(data.status || data.state.matchStatus);
    }
    if (data.teams) renderTeams(data.teams);
    if (data.players) renderRoster(data.players);
    if (data.state) renderState(data.state);
    if (data.history) renderHistory(data.history);
  });

  socket.on('state:changed', (data) => {
    if (data.state) {
      renderState(data.state);
      if (data.state.matchStatus) updateMatchStatusUI(data.state.matchStatus);
    }
    if (data.history) renderHistory(data.history);
  });

  socket.on('match:status_changed', (data) => {
    if (data.status) updateMatchStatusUI(data.status);
    if (data.state) renderState(data.state);
  });

  socket.on('teams:updated', (teams) => {
    renderTeams(teams);
  });

  socket.on('players:updated', (players) => {
    renderRoster(players);
  });

  // Render Data Tim
  function renderTeams(teams) {
    currentTeams = teams;
    const teamA = teams.find(t => t.sisi === 'A') || teams[0];
    const teamB = teams.find(t => t.sisi === 'B') || teams[1];

    if (teamA) {
      els.nameTeamA.textContent = teamA.nama;
      els.shortTeamA.textContent = teamA.singkatan;
      els.logoFallbackA.textContent = (teamA.singkatan || 'A').substring(0, 3);
      els.logoFallbackA.style.backgroundColor = teamA.warna || '#dc2626';

      if (teamA.logo_path) {
        els.logoImgA.src = teamA.logo_path;
        els.logoImgA.style.display = 'block';
        els.logoFallbackA.style.display = 'none';
      } else {
        els.logoImgA.style.display = 'none';
        els.logoFallbackA.style.display = 'flex';
      }
    }

    if (teamB) {
      els.nameTeamB.textContent = teamB.nama;
      els.shortTeamB.textContent = teamB.singkatan;
      els.logoFallbackB.textContent = (teamB.singkatan || 'B').substring(0, 3);
      els.logoFallbackB.style.backgroundColor = teamB.warna || '#2563eb';

      if (teamB.logo_path) {
        els.logoImgB.src = teamB.logo_path;
        els.logoImgB.style.display = 'block';
        els.logoFallbackB.style.display = 'none';
      } else {
        els.logoImgB.style.display = 'none';
        els.logoFallbackB.style.display = 'flex';
      }
    }
  }

  // Render Roster Pemain & Foul Individu
  function renderRoster(players) {
    currentPlayers = players || [];
    const playersA = currentPlayers.filter(p => p.sisi === 'A');
    const playersB = currentPlayers.filter(p => p.sisi === 'B');

    renderTeamRosterList(els.rosterListA, playersA, 'A');
    renderTeamRosterList(els.rosterListB, playersB, 'B');
  }

  function renderTeamRosterList(containerEl, teamPlayers, sisi) {
    if (!containerEl) return;
    if (teamPlayers.length === 0) {
      containerEl.innerHTML = '<div class="roster-empty">Belum ada pemain diinput. Klik "+ Tambah Pemain".</div>';
      return;
    }

    const currentSpotlightId = (currentState && currentState.playerSpotlight && currentState.playerSpotlight.visible && currentState.playerSpotlight.player)
      ? currentState.playerSpotlight.player.id
      : null;

    containerEl.innerHTML = teamPlayers.map(p => {
      const fouls = Math.max(0, Math.min(5, p.fouls || 0));
      const isFoulOut = fouls >= 5;
      const isFoulTrouble = fouls === 4;
      const isSpotlighted = currentSpotlightId === p.id;

      let itemClass = 'roster-item';
      if (isFoulOut) itemClass += ' danger';
      else if (isFoulTrouble) itemClass += ' warning';

      const starterMark = p.is_starter ? '★ ' : '';
      const posText = p.posisi ? `(${p.posisi})` : '';

      return `
        <div class="${itemClass}" data-player-id="${p.id}">
          <div class="player-num-pill" title="${p.is_starter ? 'Pemain Mula (Starter)' : 'Pemain Cadangan'}">
            ${starterMark}#${p.nomor_punggung}
          </div>
          <div class="player-info-cell">
            <span class="player-name-text">${p.nama} ${posText}</span>
            <div class="foul-pills-row">
              <span class="foul-step ${fouls >= 1 ? 'active' : ''}"></span>
              <span class="foul-step ${fouls >= 2 ? 'active' : ''}"></span>
              <span class="foul-step ${fouls >= 3 ? 'active' : ''}"></span>
              <span class="foul-step ${fouls >= 4 ? 'active warning' : ''}"></span>
              <span class="foul-step ${fouls >= 5 ? 'active danger' : ''}"></span>
              <span class="player-sub-text" style="margin-left: 4px;">
                ${isFoulOut ? '⛔ OUT' : (isFoulTrouble ? '⚠ 4F' : `${fouls}F`)} • ${p.points || 0}p
              </span>
            </div>
          </div>
          <div class="player-actions">
            <button class="btn-pfoul btn-pfoul-add btn-player-foul-plus" data-id="${p.id}" title="Tambah 1 Foul (+F)">+F</button>
            <button class="btn-pfoul btn-pfoul-minus btn-player-foul-minus" data-id="${p.id}" title="Kurangi 1 Foul (-F)">-F</button>
            <button class="btn-pspotlight ${isSpotlighted ? 'active' : ''} btn-player-spotlight" data-id="${p.id}" title="${isSpotlighted ? 'Sembunyikan spotlight pemain' : 'Tayangkan spotlight pemain di siaran overlay'}">
              ${isSpotlighted ? '🔴 Tayang' : '👁 Spotlight'}
            </button>
            <button class="btn-pedit btn-player-edit" data-id="${p.id}" title="Ubah data pemain">✎</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Render State Scoreboard
  function renderState(state) {
    currentState = state;
    renderRoster(currentPlayers);

    // Skor
    els.scoreTeamA.textContent = state.scoreA || 0;
    els.scoreTeamB.textContent = state.scoreB || 0;

    // Foul & Bonus
    els.foulTeamA.textContent = state.foulsA || 0;
    els.foulTeamB.textContent = state.foulsB || 0;
    if (state.bonusA) els.bonusTagA.classList.add('active');
    else els.bonusTagA.classList.remove('active');
    if (state.bonusB) els.bonusTagB.classList.add('active');
    else els.bonusTagB.classList.remove('active');

    // Timeout
    els.toTeamA.textContent = state.timeoutsA !== undefined ? state.timeoutsA : 5;
    els.toTeamB.textContent = state.timeoutsB !== undefined ? state.timeoutsB : 5;

    // Periode
    els.periodDisplay.textContent = state.periodText || `Q${state.period || 1}`;

    // Possession
    els.btnPosA.classList.toggle('active', state.possession === 'A');
    els.btnPosNone.classList.toggle('active', state.possession === 'none');
    els.btnPosB.classList.toggle('active', state.possession === 'B');

    // Swap Sides (Tukar Sisi Lapangan A ↔ B)
    if (els.scoreboardGrid) {
      els.scoreboardGrid.classList.toggle('sides-swapped', Boolean(state.swapSides));
    }
    if (els.btnSwapSides) {
      if (state.swapSides) {
        els.btnSwapSides.classList.add('active');
        els.btnSwapSides.textContent = '⇄ Sisi Ditukar (B di Kiri, A di Kanan)';
      } else {
        els.btnSwapSides.classList.remove('active');
        els.btnSwapSides.textContent = '⇄ Tukar Sisi (A ↔ B)';
      }
    }

    // Grafis Intro Sebelum Pertandingan (Matchup Card / Lower Third)
    if (els.introLiveStatus && els.introStatusText) {
      if (state.introGraphic && state.introGraphic.visible) {
        els.introLiveStatus.classList.add('live');
        const modeLabel = state.introGraphic.mode === 'lowerthird' ? 'LOWER THIRD ON-AIR' : 'MATCHUP CARD ON-AIR';
        els.introStatusText.textContent = `🔴 ${modeLabel}`;
      } else {
        els.introLiveStatus.classList.remove('live');
        els.introStatusText.textContent = 'OFF-AIR';
      }
    }

    if (state.introGraphic) {
      if (els.introInputTitle && !els.introInputTitle.matches(':focus') && state.introGraphic.title !== undefined) {
        els.introInputTitle.value = state.introGraphic.title;
      }
      if (els.introInputSubtitle && !els.introInputSubtitle.matches(':focus') && state.introGraphic.subtitle !== undefined) {
        els.introInputSubtitle.value = state.introGraphic.subtitle;
      }
      if (els.introInputVenue && !els.introInputVenue.matches(':focus') && state.introGraphic.venue !== undefined) {
        els.introInputVenue.value = state.introGraphic.venue;
      }
    }

    // Grafis Card Skor Akhir (Final Score Center Card)
    if (els.finalLiveStatus && els.finalStatusText) {
      if (state.finalGraphic && state.finalGraphic.visible) {
        els.finalLiveStatus.classList.add('live');
        els.finalStatusText.textContent = '🔴 FINAL CARD ON-AIR';
      } else {
        els.finalLiveStatus.classList.remove('live');
        els.finalStatusText.textContent = 'OFF-AIR';
      }
    }

    if (state.finalGraphic) {
      if (els.finalInputTitle && !els.finalInputTitle.matches(':focus') && state.finalGraphic.title !== undefined) {
        els.finalInputTitle.value = state.finalGraphic.title;
      }
      if (els.finalInputSubtitle && !els.finalInputSubtitle.matches(':focus') && state.finalGraphic.subtitle !== undefined) {
        els.finalInputSubtitle.value = state.finalGraphic.subtitle;
      }
      if (els.finalInputVenue && !els.finalInputVenue.matches(':focus') && state.finalGraphic.venue !== undefined) {
        els.finalInputVenue.value = state.finalGraphic.venue;
      }
    }

    // Posisi Scoreboard (Atas / Bawah)
    if (els.btnTogglePos) {
      const isBottom = state.position === 'bottom';
      els.btnTogglePos.textContent = isBottom ? 'Posisi: Bawah ⬇' : 'Posisi: Atas ⬆';
      els.btnTogglePos.classList.toggle('active', isBottom);
    }

    // Visibilitas Overlay
    if (state.visible === false) {
      els.btnToggleVis.classList.add('hidden-mode');
      els.btnToggleVis.textContent = 'Scoreboard: Tersembunyi';
    } else {
      els.btnToggleVis.classList.remove('hidden-mode');
      els.btnToggleVis.textContent = 'Scoreboard: Tampil';
    }

    // Tema
    if (state.theme) {
      els.selectTheme.value = state.theme;
    }

    // Status Siklus Pertandingan
    if (state.matchStatus) {
      updateMatchStatusUI(state.matchStatus);
    }

    // Clocks
    if (state.clock) {
      clockState = {
        running: state.clock.running,
        startedAt: state.clock.startedAt,
        remainingMs: state.clock.remainingMs,
        durationMs: state.clock.durationMs
      };
      updateClockToggleButton();
    }

    if (state.shotClock) {
      shotClockState = {
        running: state.shotClock.running,
        startedAt: state.shotClock.startedAt,
        remainingSeconds: state.shotClock.remainingSeconds,
        visible: state.shotClock.visible !== false
      };
      els.btnShotVis.textContent = shotClockState.visible ? 'Shot: Tampil' : 'Shot: Tersembunyi';
    }
  }

  // Format Game Clock (MM:SS atau SS.d jika < 1 menit)
  function formatGameClock(ms) {
    const totalSecs = Math.max(0, ms) / 1000;
    if (totalSecs < 60) {
      const secs = Math.floor(totalSecs);
      const tenths = Math.floor((totalSecs - secs) * 10);
      return `${secs.toString().padStart(2, '0')}.${tenths}`;
    }
    const mins = Math.floor(totalSecs / 60);
    const secs = Math.floor(totalSecs % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function updateClockToggleButton() {
    if (clockState.running) {
      els.btnClockToggle.className = 'btn-clock-toggle running';
      els.clockToggleIcon.textContent = '❚❚';
      els.clockToggleText.textContent = 'Jeda Waktu (Spasi)';
    } else {
      els.btnClockToggle.className = 'btn-clock-toggle paused';
      els.clockToggleIcon.textContent = '▶';
      els.clockToggleText.textContent = 'Mulai Waktu (Spasi)';
    }
  }

  // Render Loop requestAnimationFrame
  function renderLoop() {
    const now = Date.now();

    // 1. Game Clock
    if (clockState.running && clockState.startedAt) {
      const elapsed = now - clockState.startedAt;
      const currentMs = Math.max(0, clockState.remainingMs - elapsed);
      els.gameClockDisplay.textContent = formatGameClock(currentMs);
    } else {
      els.gameClockDisplay.textContent = formatGameClock(clockState.remainingMs || 0);
    }

    // 2. Shot Clock
    let currentSec = shotClockState.remainingSeconds || 0;
    if (shotClockState.running && shotClockState.startedAt) {
      const elapsedSec = (now - shotClockState.startedAt) / 1000;
      currentSec = Math.max(0, Math.ceil((shotClockState.remainingSeconds || 0) - elapsedSec));
    }
    els.shotClockDisplay.textContent = currentSec.toString();

    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  // Render Riwayat Aksi
  function renderHistory(history) {
    if (!Array.isArray(history) || history.length === 0) {
      els.historyContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Belum ada riwayat aksi.</p>';
      els.undoLabel.textContent = 'Undo Aksi';
      return;
    }

    const lastAction = history[0];
    els.undoLabel.textContent = `Undo: ${formatActionName(lastAction.tipe_aksi)}`;

    els.historyContainer.innerHTML = history.map((h) => {
      const timeStr = new Date(h.created_at).toLocaleTimeString('id-ID');
      return `
        <div class="history-item">
          <span class="history-item-action">${formatActionName(h.tipe_aksi)}</span>
          <span class="history-item-time">${timeStr}</span>
        </div>
      `;
    }).join('');
  }

  function formatActionName(type) {
    if (!type) return 'Aksi';
    if (type.startsWith('score_A_')) return `Skor Tim A ${type.replace('score_A_', '')}`;
    if (type.startsWith('score_B_')) return `Skor Tim B ${type.replace('score_B_', '')}`;
    if (type.startsWith('foul_A_')) return `Foul Tim A ${type.replace('foul_A_', '')}`;
    if (type.startsWith('foul_B_')) return `Foul Tim B ${type.replace('foul_B_', '')}`;
    if (type.startsWith('timeout_A_')) return 'Timeout Tim A';
    if (type.startsWith('timeout_B_')) return 'Timeout Tim B';
    if (type.startsWith('clock_')) return `Clock ${type.replace('clock_', '')}`;
    if (type.startsWith('shotclock_')) return `Shot Clock ${type.replace('shotclock_', '')}`;
    if (type.startsWith('period_')) return 'Perubahan Periode';
    if (type.startsWith('possession_')) return `Bola untuk ${type.replace('possession_', '')}`;
    if (type === 'swap_sides') return 'Tukar Sisi Lapangan';
    if (type === 'reset_timeouts_fiba') return 'Reset Timeout Standar FIBA';
    if (type === 'intro_graphic') return 'Grafis Intro Pertandingan';
    if (type.startsWith('player_foul_')) return `Foul Pemain (${type.replace('player_foul_', '')})`;
    if (type.startsWith('player_score_')) return `Poin Pemain (${type.replace('player_score_', '')})`;
    if (type.startsWith('player_spotlight_')) return `Spotlight Pemain (${type.replace('player_spotlight_', '') === 'on' ? 'Aktif' : 'Nonaktif'})`;
    if (type.startsWith('position_')) return `Pindah Posisi Scoreboard (${type.replace('position_', '') === 'bottom' ? 'Bawah' : 'Atas'})`;
    if (type === 'reset_match') return 'Reset Pertandingan';
    return type;
  }

  // ==========================================
  // MODE TAMPILAN OPERATOR (LENGKAP / TIMER / SCORER)
  // ==========================================
  function setViewMode(mode) {
    document.body.classList.remove('mode-timer', 'mode-scorer');
    if (mode === 'timer') document.body.classList.add('mode-timer');
    else if (mode === 'scorer') document.body.classList.add('mode-scorer');

    if (els.viewModeTabs) {
      const tabs = els.viewModeTabs.querySelectorAll('.view-mode-tab');
      tabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.mode === mode);
      });
    }

    const url = new URL(window.location.href);
    if (mode === 'all') url.searchParams.delete('mode');
    else url.searchParams.set('mode', mode);
    window.history.replaceState({}, '', url.toString());
  }

  if (els.viewModeTabs) {
    els.viewModeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.view-mode-tab');
      if (tab && tab.dataset.mode) {
        setViewMode(tab.dataset.mode);
      }
    });
  }

  // Cek parameter ?mode=timer atau ?mode=scorer pada URL
  const initialMode = new URLSearchParams(window.location.search).get('mode');
  if (initialMode && ['timer', 'scorer'].includes(initialMode)) {
    setViewMode(initialMode);
  }

  // Tukar Sisi Lapangan (Halftime Swap Sides)
  if (els.btnSwapSides) {
    els.btnSwapSides.addEventListener('click', () => {
      socket.emit('action:swapsides', { matchId });
    });
  }

  // Reset Timeout Standar FIBA
  if (els.btnResetToFiba) {
    els.btnResetToFiba.addEventListener('click', () => {
      if (confirm('Reset kuota timeout tim sesuai aturan standar babak FIBA saat ini?')) {
        socket.emit('action:reset_timeouts_fiba', { matchId });
      }
    });
  }

  // Grafis Intro Sebelum Pertandingan (Matchup Card & Lower Third)
  function sendIntroGraphic(visible, mode) {
    const title = els.introInputTitle ? els.introInputTitle.value.trim() : '';
    const subtitle = els.introInputSubtitle ? els.introInputSubtitle.value.trim() : '';
    const venue = els.introInputVenue ? els.introInputVenue.value.trim() : '';

    socket.emit('action:intro_graphic', { matchId, visible, mode, title, subtitle, venue }, (res) => {
      if (res && res.error) {
        alert(res.error);
        return;
      }
      if (els.introFeedbackMsg) {
        els.introFeedbackMsg.textContent = visible
          ? `✓ Grafis Intro (${mode === 'lowerthird' ? 'Lower Third' : 'Matchup Card'}) Aktif di Layar!`
          : '✓ Grafis Intro Selesai (Off-Air)';
        els.introFeedbackMsg.style.display = 'inline-block';
        setTimeout(() => { els.introFeedbackMsg.style.display = 'none'; }, 2500);
      }
    });
  }

  if (els.btnIntroCard) {
    els.btnIntroCard.addEventListener('click', () => sendIntroGraphic(true, 'matchup'));
  }
  if (els.btnIntroLowerthird) {
    els.btnIntroLowerthird.addEventListener('click', () => sendIntroGraphic(true, 'lowerthird'));
  }
  if (els.btnIntroHide) {
    els.btnIntroHide.addEventListener('click', () => sendIntroGraphic(false));
  }

  // Grafis Card Skor Akhir (Final Score Center Card)
  function sendFinalGraphic(visible) {
    const title = els.finalInputTitle ? els.finalInputTitle.value.trim() : 'FINAL SCORE';
    const subtitle = els.finalInputSubtitle ? els.finalInputSubtitle.value.trim() : 'HASIL AKHIR PERTANDINGAN';
    const venue = els.finalInputVenue ? els.finalInputVenue.value.trim() : '';

    socket.emit('action:final_graphic', {
      matchId,
      visible,
      title: title || 'FINAL SCORE',
      subtitle: subtitle || 'HASIL AKHIR PERTANDINGAN',
      venue
    }, (res) => {
      if (res && res.error) {
        alert(res.error);
        return;
      }
      if (els.finalFeedbackMsg) {
        els.finalFeedbackMsg.textContent = visible
          ? '✓ Card Skor Akhir Aktif di Layar!'
          : '✓ Card Skor Akhir Selesai (Off-Air)';
        els.finalFeedbackMsg.style.display = 'inline-block';
        setTimeout(() => { els.finalFeedbackMsg.style.display = 'none'; }, 2500);
      }
    });
  }

  if (els.btnFinalCardShow) {
    els.btnFinalCardShow.addEventListener('click', () => sendFinalGraphic(true));
  }
  if (els.btnFinalCardHide) {
    els.btnFinalCardHide.addEventListener('click', () => sendFinalGraphic(false));
  }

  // Tombol Refresh Layar OBS dari Jauh
  const btnReloadObs = document.getElementById('btn-reload-obs');
  if (btnReloadObs) {
    btnReloadObs.addEventListener('click', () => {
      socket.emit('action:reload_overlay', { matchId }, (res) => {
        if (res && res.error) {
          alert('Gagal me-refresh OBS: ' + res.error);
        } else {
          showToast('Sinyal refresh terkirim ke OBS Studio!');
        }
      });
    });
  }

  // ==========================================
  // EVENT LISTENERS TOMBOL KONTROL
  // ==========================================

  // Skor Tim A
  document.getElementById('btn-a-plus1').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'A', delta: 1 }));
  document.getElementById('btn-a-plus2').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'A', delta: 2 }));
  document.getElementById('btn-a-plus3').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'A', delta: 3 }));
  document.getElementById('btn-a-minus1').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'A', delta: -1 }));

  // Skor Tim B
  document.getElementById('btn-b-plus1').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'B', delta: 1 }));
  document.getElementById('btn-b-plus2').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'B', delta: 2 }));
  document.getElementById('btn-b-plus3').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'B', delta: 3 }));
  document.getElementById('btn-b-minus1').addEventListener('click', () => socket.emit('action:score', { matchId, sisi: 'B', delta: -1 }));

  // Foul Tim A & B
  document.getElementById('btn-foul-a-plus').addEventListener('click', () => socket.emit('action:foul', { matchId, sisi: 'A', delta: 1 }));
  document.getElementById('btn-foul-a-minus').addEventListener('click', () => socket.emit('action:foul', { matchId, sisi: 'A', delta: -1 }));
  document.getElementById('btn-foul-b-plus').addEventListener('click', () => socket.emit('action:foul', { matchId, sisi: 'B', delta: 1 }));
  document.getElementById('btn-foul-b-minus').addEventListener('click', () => socket.emit('action:foul', { matchId, sisi: 'B', delta: -1 }));

  // Timeout Tim A & B
  document.getElementById('btn-to-a-minus').addEventListener('click', () => socket.emit('action:timeout', { matchId, sisi: 'A', delta: -1 }));
  document.getElementById('btn-to-a-plus').addEventListener('click', () => socket.emit('action:timeout', { matchId, sisi: 'A', delta: 1 }));
  document.getElementById('btn-to-b-minus').addEventListener('click', () => socket.emit('action:timeout', { matchId, sisi: 'B', delta: -1 }));
  document.getElementById('btn-to-b-plus').addEventListener('click', () => socket.emit('action:timeout', { matchId, sisi: 'B', delta: 1 }));

  // Game Clock
  els.btnClockToggle.addEventListener('click', () => {
    const nextType = clockState.running ? 'pause' : 'start';
    socket.emit('action:clock', { matchId, type: nextType });
  });

  els.btnClockReset.addEventListener('click', () => {
    if (confirm('Reset waktu ke durasi awal periode?')) {
      socket.emit('action:clock', { matchId, type: 'reset' });
    }
  });

  els.btnClockSet.addEventListener('click', () => {
    const currentMs = clockState.remainingMs || 0;
    const totalSecs = Math.floor(currentMs / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    els.inputClockMmss.value = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    els.modalSetClock.style.display = 'flex';
  });

  els.btnCloseClockModal.addEventListener('click', () => {
    els.modalSetClock.style.display = 'none';
  });

  els.formSetClock.addEventListener('submit', (e) => {
    e.preventDefault();
    const parts = els.inputClockMmss.value.split(':');
    if (parts.length === 2) {
      const mins = parseInt(parts[0], 10);
      const secs = parseInt(parts[1], 10);
      if (!isNaN(mins) && !isNaN(secs)) {
        const ms = (mins * 60 + secs) * 1000;
        socket.emit('action:clock', { matchId, type: 'set', value: ms });
        els.modalSetClock.style.display = 'none';
      }
    }
  });

  // Shot Clock
  els.btnShot24.addEventListener('click', () => socket.emit('action:shotclock', { matchId, type: 'reset24' }));
  els.btnShot14.addEventListener('click', () => socket.emit('action:shotclock', { matchId, type: 'reset14' }));
  els.btnShotToggle.addEventListener('click', () => {
    const nextType = shotClockState.running ? 'stop' : 'start';
    socket.emit('action:shotclock', { matchId, type: nextType });
  });
  els.btnShotVis.addEventListener('click', () => socket.emit('action:shotclock', { matchId, type: 'toggleVisible' }));

  // Period
  els.btnPeriodNext.addEventListener('click', () => {
    if (confirm('Lanjut ke periode berikutnya? Foul tim akan di-reset ke 0.')) {
      socket.emit('action:period', { matchId, type: 'next' });
    }
  });
  els.btnPeriodPrev.addEventListener('click', () => {
    if (confirm('Kembali ke periode sebelumnya?')) {
      socket.emit('action:period', { matchId, type: 'prev' });
    }
  });

  // Possession
  els.btnPosA.addEventListener('click', () => socket.emit('action:possession', { matchId, possession: 'A' }));
  els.btnPosNone.addEventListener('click', () => socket.emit('action:possession', { matchId, possession: 'none' }));
  els.btnPosB.addEventListener('click', () => socket.emit('action:possession', { matchId, possession: 'B' }));

  // Undo
  els.btnUndo.addEventListener('click', () => {
    socket.emit('action:undo', { matchId });
  });

  // Riwayat
  els.btnHistory.addEventListener('click', () => {
    els.modalHistory.style.display = 'flex';
  });
  els.btnCloseHistoryModal.addEventListener('click', () => {
    els.modalHistory.style.display = 'none';
  });

  // Visibilitas, Posisi & Tema
  if (els.btnTogglePos) {
    els.btnTogglePos.addEventListener('click', () => {
      const nextPos = (currentState && currentState.position === 'bottom') ? 'top' : 'bottom';
      socket.emit('action:position', { matchId, position: nextPos });
    });
  }

  els.btnToggleVis.addEventListener('click', () => {
    const nextVis = !(currentState && currentState.visible !== false);
    socket.emit('action:visibility', { matchId, visible: nextVis });
  });

  els.selectTheme.addEventListener('change', (e) => {
    socket.emit('action:theme', { matchId, theme: e.target.value });
  });

  // Reset Pertandingan
  els.btnResetMatch.addEventListener('click', () => {
    if (confirm('PERINGATAN: Reset seluruh pertandingan? Skor akan kembali ke 0 dan waktu di-reset. Tindakan ini bisa di-undo jika tidak sengaja.')) {
      socket.emit('action:reset', { matchId });
    }
  });

  // Aksi Cepat Mengubah Teks Pita Bawah Langsung dari Console
  async function applyConsoleSubtext() {
    if (!els.consoleSubtextInput) return;
    const subText = els.consoleSubtextInput.value.trim();
    try {
      const res = await fetch(`/api/matches/${matchId}/subtext`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subText })
      });
      if (res.ok) {
        if (els.subtextStatusFeedback) {
          els.subtextStatusFeedback.textContent = '✓ Tersimpan ke Overlay!';
          els.subtextStatusFeedback.style.display = 'inline-block';
          setTimeout(() => { els.subtextStatusFeedback.style.display = 'none'; }, 2000);
        }
      }
    } catch (e) {
      alert('Gagal mengubah teks pita bawah.');
    }
  }

  if (els.btnSaveSubtextQuick) {
    els.btnSaveSubtextQuick.addEventListener('click', applyConsoleSubtext);
  }
  if (els.consoleSubtextInput) {
    els.consoleSubtextInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyConsoleSubtext();
      }
    });
  }

  // Handler Switcher Status Pertandingan (Scheduled / Live / Half-Time / Final)
  if (els.statusTabs) {
    els.statusTabs.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetStatus = btn.getAttribute('data-status');
        if (!targetStatus) return;

        if (targetStatus === 'halftime' && currentState && !currentState.swapSides) {
          const doSwap = confirm('Status diubah ke Half-Time.\nApakah Anda juga ingin sekaligus Menukar Sisi Lapangan (A ↔ B)?');
          if (doSwap) {
            socket.emit('action:swapsides', { matchId });
          }
        }

        if (targetStatus === 'final' && currentState && (!currentState.finalGraphic || !currentState.finalGraphic.visible)) {
          const doShowFinal = confirm('Status diubah ke Final.\nApakah Anda ingin langsung menayangkan Card Skor Akhir di tengah layar overlay OBS?');
          if (doShowFinal) {
            sendFinalGraphic(true);
          }
        }

        socket.emit('action:match_status', { matchId, status: targetStatus }, (res) => {
          if (res && res.error) {
            alert('Gagal mengubah status: ' + res.error);
          } else {
            updateMatchStatusUI(targetStatus);
          }
        });
      });
    });
  }

  // Sponsor Modal (Video / Gambar)
  if (els.btnOpenSponsor) {
    els.btnOpenSponsor.addEventListener('click', () => {
      if (els.btnDeleteSponsor) els.btnDeleteSponsor.style.display = 'inline-block';
      els.modalSponsor.style.display = 'flex';
    });
  }
  if (els.btnCloseSponsorModal) {
    els.btnCloseSponsorModal.addEventListener('click', () => {
      els.modalSponsor.style.display = 'none';
    });
  }
  if (els.btnDeleteSponsor) {
    els.btnDeleteSponsor.addEventListener('click', async () => {
      if (!confirm('Hapus video/gambar sponsor ini secara permanen dari server dan database?')) return;
      try {
        const res = await fetch(`/api/matches/${matchId}/sponsor`, { method: 'DELETE' });
        if (res.ok) {
          if (els.inputSponsor) els.inputSponsor.value = '';
          els.modalSponsor.style.display = 'none';
          alert('Sponsor berhasil dihapus permanen.');
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal menghapus sponsor.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }
  if (els.formSponsor) {
    els.formSponsor.addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = els.inputSponsor.files[0];
      if (!file) return;

      const formData = new FormData();
      formData.append('sponsor', file);

      try {
        const res = await fetch(`/api/matches/${matchId}/sponsor`, {
          method: 'POST',
          body: formData
        });
        if (res.ok) {
          alert('File sponsor (video/gambar) berhasil diunggah!');
          els.modalSponsor.style.display = 'none';
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal mengunggah sponsor.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }

  // Subtext Modal (FINAL • JAKARTA)
  if (els.btnOpenSubtext) {
    els.btnOpenSubtext.addEventListener('click', () => {
      els.modalSubtext.style.display = 'flex';
    });
  }
  if (els.btnCloseSubtextModal) {
    els.btnCloseSubtextModal.addEventListener('click', () => {
      els.modalSubtext.style.display = 'none';
    });
  }
  if (els.formSubtext) {
    els.formSubtext.addEventListener('submit', async (e) => {
      e.preventDefault();
      const subText = els.inputSubtext.value;

      try {
        const res = await fetch(`/api/matches/${matchId}/subtext`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subText })
        });
        if (res.ok) {
          els.modalSubtext.style.display = 'none';
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal mengubah teks babak.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }

  // Edit Tim Modal & Upload Logo
  function openTeamModal(sisi) {
    const team = currentTeams.find(t => t.sisi === sisi);
    if (!team) return;

    els.editTeamSisi.value = sisi;
    els.modalTeamTitle.textContent = `Pengaturan ${sisi === 'A' ? 'Tim Tuan Rumah' : 'Tim Tamu'} (${sisi})`;
    els.editTeamName.value = team.nama;
    els.editTeamShort.value = team.singkatan;
    els.editTeamColor.value = team.warna || (sisi === 'A' ? '#dc2626' : '#2563eb');
    els.editTeamLogo.value = '';
    
    // Tampilkan tombol Hapus Logo hanya jika tim saat ini sudah punya logo
    if (els.btnDeleteTeamLogo) {
      els.btnDeleteTeamLogo.style.display = team.logo_path ? 'inline-block' : 'none';
    }
    
    els.modalEditTeam.style.display = 'flex';
  }

  if (els.btnDeleteTeamLogo) {
    els.btnDeleteTeamLogo.addEventListener('click', async () => {
      const sisi = els.editTeamSisi.value;
      if (!confirm(`Hapus logo Tim ${sisi} ini secara permanen dari server dan database?`)) return;
      try {
        const res = await fetch(`/api/matches/${matchId}/teams/${sisi}/logo`, { method: 'DELETE' });
        if (res.ok) {
          els.editTeamLogo.value = '';
          els.btnDeleteTeamLogo.style.display = 'none';
          els.modalEditTeam.style.display = 'none';
          alert(`Logo Tim ${sisi} berhasil dihapus permanen.`);
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal menghapus logo tim.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }

  els.btnEditTeamA.addEventListener('click', () => openTeamModal('A'));
  els.logoPreviewA.addEventListener('click', () => openTeamModal('A'));
  els.btnEditTeamB.addEventListener('click', () => openTeamModal('B'));
  els.logoPreviewB.addEventListener('click', () => openTeamModal('B'));

  els.btnCloseTeamModal.addEventListener('click', () => {
    els.modalEditTeam.style.display = 'none';
  });

  els.formEditTeam.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sisi = els.editTeamSisi.value;
    const nama = els.editTeamName.value;
    const singkatan = els.editTeamShort.value;
    const warna = els.editTeamColor.value;

    try {
      // 1. Simpan metadata tim
      const metaRes = await fetch(`/api/matches/${matchId}/teams/${sisi}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama, singkatan, warna })
      });

      if (!metaRes.ok) {
        const err = await metaRes.json();
        alert(err.error || 'Gagal menyimpan perubahan tim.');
        return;
      }

      // 2. Jika ada file logo yang diunggah
      const file = els.editTeamLogo.files[0];
      if (file) {
        const formData = new FormData();
        formData.append('logo', file);
        const logoRes = await fetch(`/api/matches/${matchId}/teams/${sisi}/logo`, {
          method: 'POST',
          body: formData
        });

        if (!logoRes.ok) {
          const err = await logoRes.json();
          alert(err.error || 'Gagal mengunggah logo tim.');
          return;
        }
      }

      els.modalEditTeam.style.display = 'none';
    } catch (err) {
      alert('Gagal menghubungi server.');
    }
  });

  // ==========================================
  // ROSTER PEMAIN & INDIVIDUAL FOUL MANAGEMENT
  // ==========================================
  function setupRosterEventDelegation(listEl) {
    if (!listEl) return;
    listEl.addEventListener('click', (e) => {
      const foulPlusBtn = e.target.closest('.btn-player-foul-plus');
      if (foulPlusBtn) {
        const playerId = foulPlusBtn.dataset.id;
        socket.emit('action:player_foul', { matchId, playerId, delta: 1, syncTeam: true }, (res) => {
          if (res && res.error) alert(res.error);
        });
        return;
      }

      const foulMinusBtn = e.target.closest('.btn-player-foul-minus');
      if (foulMinusBtn) {
        const playerId = foulMinusBtn.dataset.id;
        socket.emit('action:player_foul', { matchId, playerId, delta: -1, syncTeam: false }, (res) => {
          if (res && res.error) alert(res.error);
        });
        return;
      }

      const spotlightBtn = e.target.closest('.btn-player-spotlight');
      if (spotlightBtn) {
        const playerId = spotlightBtn.dataset.id;
        const currentSpotlightId = (currentState && currentState.playerSpotlight && currentState.playerSpotlight.visible && currentState.playerSpotlight.player)
          ? currentState.playerSpotlight.player.id
          : null;
        const nextVis = currentSpotlightId !== playerId;
        socket.emit('action:player_spotlight', { matchId, playerId, visible: nextVis }, (res) => {
          if (res && res.error) alert(res.error);
        });
        return;
      }

      const editBtn = e.target.closest('.btn-player-edit');
      if (editBtn) {
        const playerId = editBtn.dataset.id;
        openPlayerModal('edit', playerId);
        return;
      }
    });
  }

  setupRosterEventDelegation(els.rosterListA);
  setupRosterEventDelegation(els.rosterListB);

  function openPlayerModal(mode, idOrSisi) {
    if (mode === 'add') {
      const sisi = idOrSisi;
      els.inputPlayerId.value = '';
      els.inputPlayerTeamSisi.value = sisi;
      els.modalPlayerTitle.textContent = `Tambah Pemain Baru (Tim ${sisi})`;
      els.inputPlayerNumber.value = '';
      els.inputPlayerName.value = '';
      els.inputPlayerPos.value = '';
      els.inputPlayerStarter.checked = false;
      if (els.btnDeletePlayer) els.btnDeletePlayer.style.display = 'none';
    } else {
      const player = currentPlayers.find(p => p.id === idOrSisi);
      if (!player) return;
      els.inputPlayerId.value = player.id;
      els.inputPlayerTeamSisi.value = player.sisi;
      els.modalPlayerTitle.textContent = `Ubah Data Pemain #${player.nomor_punggung} (Tim ${player.sisi})`;
      els.inputPlayerNumber.value = player.nomor_punggung;
      els.inputPlayerName.value = player.nama;
      els.inputPlayerPos.value = player.posisi || '';
      els.inputPlayerStarter.checked = Boolean(player.is_starter);
      if (els.btnDeletePlayer) els.btnDeletePlayer.style.display = 'inline-block';
    }
    els.modalPlayer.style.display = 'flex';
  }

  if (els.btnAddPlayerA) {
    els.btnAddPlayerA.addEventListener('click', () => openPlayerModal('add', 'A'));
  }
  if (els.btnAddPlayerB) {
    els.btnAddPlayerB.addEventListener('click', () => openPlayerModal('add', 'B'));
  }
  if (els.btnClosePlayerModal) {
    els.btnClosePlayerModal.addEventListener('click', () => {
      els.modalPlayer.style.display = 'none';
    });
  }

  if (els.formPlayer) {
    els.formPlayer.addEventListener('submit', async (e) => {
      e.preventDefault();
      const playerId = els.inputPlayerId.value;
      const sisi = els.inputPlayerTeamSisi.value;
      const nomor_punggung = els.inputPlayerNumber.value.trim();
      const nama = els.inputPlayerName.value.trim();
      const posisi = els.inputPlayerPos.value;
      const is_starter = els.inputPlayerStarter.checked;

      try {
        let res;
        if (playerId) {
          res = await fetch(`/api/matches/${matchId}/players/${playerId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nomor_punggung, nama, posisi, is_starter })
          });
        } else {
          res = await fetch(`/api/matches/${matchId}/teams/${sisi}/players`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nomor_punggung, nama, posisi, is_starter })
          });
        }

        if (res.ok) {
          const data = await res.json();
          if (data.players) renderRoster(data.players);
          els.modalPlayer.style.display = 'none';
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal menyimpan data pemain.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }

  if (els.btnDeletePlayer) {
    els.btnDeletePlayer.addEventListener('click', async () => {
      const playerId = els.inputPlayerId.value;
      if (!playerId) return;
      if (!confirm('Hapus pemain ini dari daftar roster pertandingan secara permanen?')) return;

      try {
        const res = await fetch(`/api/matches/${matchId}/players/${playerId}`, { method: 'DELETE' });
        if (res.ok) {
          const data = await res.json();
          if (data.players) renderRoster(data.players);
          els.modalPlayer.style.display = 'none';
        } else {
          const err = await res.json();
          alert(err.error || 'Gagal menghapus pemain.');
        }
      } catch (err) {
        alert('Gagal menghubungi server.');
      }
    });
  }

  // ==========================================
  // HOTKEY KEYBOARD
  // ==========================================
  window.addEventListener('keydown', (e) => {
    // Abaikan jika user sedang mengetik di input form
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      return;
    }

    // Space: Start / Pause game clock
    if (e.code === 'Space') {
      e.preventDefault();
      const nextType = clockState.running ? 'pause' : 'start';
      socket.emit('action:clock', { matchId, type: nextType });
      return;
    }

    // Z: Undo aksi terakhir
    if (e.key === 'z' || e.key === 'Z') {
      e.preventDefault();
      socket.emit('action:undo', { matchId });
      return;
    }

    // 1, 2, 3 untuk Tim A (atau Tim B jika Shift ditekan)
    if (e.code === 'Digit1') {
      e.preventDefault();
      const sisi = e.shiftKey ? 'B' : 'A';
      socket.emit('action:score', { matchId, sisi, delta: 1 });
    } else if (e.code === 'Digit2') {
      e.preventDefault();
      const sisi = e.shiftKey ? 'B' : 'A';
      socket.emit('action:score', { matchId, sisi, delta: 2 });
    } else if (e.code === 'Digit3') {
      e.preventDefault();
      const sisi = e.shiftKey ? 'B' : 'A';
      socket.emit('action:score', { matchId, sisi, delta: 3 });
    }
  });
})();
