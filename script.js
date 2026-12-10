(() => {
  "use strict";

  // ============================================================================
  // 1. DEFINISI FORMAL DFA (Q, Sigma, delta, q0, F)
  // ============================================================================
  const DFA_STATES = Object.freeze({
    S0: "S0", // Menu: Pemain dapat memilih lagu
    S1: "S1", // Playing: Musik diputar
    S2: "S2", // Paused: Musik dijeda sementara
    S3: "S3", // Game Over: Musik dihentikan
  });

  const DFA_INPUTS = Object.freeze({
    START: "START",
    PAUSE: "PAUSE",
    RESUME: "RESUME",
    COLLISION: "COLLISION",
    RESTART: "RESTART",
    MENU: "MENU",
  });

  const DFA_STATE_META = Object.freeze({
    [DFA_STATES.S0]: { label: "MENU", musicRule: "Pilih Lagu" },
    [DFA_STATES.S1]: { label: "PLAYING", musicRule: "Musik Diputar" },
    [DFA_STATES.S2]: { label: "PAUSED", musicRule: "Musik Dijeda" },
    [DFA_STATES.S3]: { label: "GAME OVER", musicRule: "Musik Dihentikan" },
  });

  const TRANSITION_TABLE = Object.freeze({
    [DFA_STATES.S0]: {
      [DFA_INPUTS.START]: DFA_STATES.S1,
    },
    [DFA_STATES.S1]: {
      [DFA_INPUTS.PAUSE]: DFA_STATES.S2,
      [DFA_INPUTS.COLLISION]: DFA_STATES.S3,
      [DFA_INPUTS.RESTART]: DFA_STATES.S1,
      [DFA_INPUTS.MENU]: DFA_STATES.S0,
    },
    [DFA_STATES.S2]: {
      [DFA_INPUTS.RESUME]: DFA_STATES.S1,
      [DFA_INPUTS.RESTART]: DFA_STATES.S1,
      [DFA_INPUTS.MENU]: DFA_STATES.S0,
    },
    [DFA_STATES.S3]: {
      [DFA_INPUTS.RESTART]: DFA_STATES.S1,
      [DFA_INPUTS.MENU]: DFA_STATES.S0,
    },
  });

  let currentDFAState = DFA_STATES.S0;

  function transitionDFA(inputSymbol) {
    const allowed = TRANSITION_TABLE[currentDFAState];
    if (!allowed || !(inputSymbol in allowed)) {
      return false;
    }
    const prevState = currentDFAState;
    const nextState = allowed[inputSymbol];
    currentDFAState = nextState;
    handleDFAStateTransition(prevState, nextState, inputSymbol);
    return true;
  }

  // ============================================================================
  // 2. DATA PLAYLIST & ELEMEN AUDIO TUNGGAL
  // ============================================================================
  const BUILTIN_TRACKS = [
    {
      id: "retro-8bit",
      title: "Pixel Quest Overdrive",
      artist: "Arcade Synth Lab",
      theme: "Retro 8-bit",
      src: "assets/audio/retro-8bit.wav",
      isCustom: false,
    },
    {
      id: "arcade",
      title: "Neon Coin Rush",
      artist: "BitCabinet Audio",
      theme: "Arcade",
      src: "assets/audio/arcade.wav",
      isCustom: false,
    },
    {
      id: "chiptune",
      title: "Starlight Chip Hop",
      artist: "Chiptune Collective",
      theme: "Chiptune",
      src: "assets/audio/chiptune.wav",
      isCustom: false,
    },
    {
      id: "electronic",
      title: "Cyber Grid Runner",
      artist: "SynthWave Studio",
      theme: "Electronic",
      src: "assets/audio/electronic.wav",
      isCustom: false,
    },
    {
      id: "relaxing",
      title: "Starry Savepoint",
      artist: "Lo-Bit Serenity",
      theme: "Relaxing Game Music",
      src: "assets/audio/relaxing.wav",
      isCustom: false,
    },
  ];

  const tracks = [...BUILTIN_TRACKS];
  const uploadedObjectUrls = [];

  const audioEl = document.getElementById("game-audio");

  const musicState = {
    selectedIndex: 0,
    musicEnabled: true,
    volume: 0.75,
    lastNonZeroVolume: 0.75,
    loadedTrackId: null,
    isPlaying: false,
    playRequestId: 0,
  };

  // ============================================================================
  // 3. REFERENSI DOM
  // ============================================================================
  const dom = {
    dfaPill: document.getElementById("dfa-pill"),
    dfaCode: document.getElementById("dfa-code"),
    dfaLabel: document.getElementById("dfa-label"),
    dfaMusicRule: document.getElementById("dfa-music-rule"),
    dfaStateNodes: Array.from(document.querySelectorAll("[data-state-card]")),
    dfaLogList: document.getElementById("dfa-log-list"),
    dfaLogCount: document.getElementById("dfa-log-count"),
    btnClearDfaLog: document.getElementById("btn-clear-dfa-log"),

    screenMenu: document.getElementById("screen-menu"),
    screenGame: document.getElementById("screen-game"),
    overlayPaused: document.getElementById("overlay-paused"),
    overlayGameOver: document.getElementById("overlay-gameover"),

    btnStartGame: document.getElementById("btn-start-game"),
    btnPauseResume: document.getElementById("btn-pause-resume"),
    btnBackMenu: document.getElementById("btn-back-menu"),
    btnResumeGame: document.getElementById("btn-resume-game"),
    btnRestartFromPause: document.getElementById("btn-restart-from-pause"),
    btnMenuFromPause: document.getElementById("btn-menu-from-pause"),
    btnRestartGame: document.getElementById("btn-restart-game"),
    btnMenuFromGameOver: document.getElementById("btn-menu-from-gameover"),
    speedBtns: Array.from(document.querySelectorAll(".speed-btn")),

    hudScore: document.getElementById("hud-score"),
    hudBest: document.getElementById("hud-best"),
    hudLength: document.getElementById("hud-length"),
    menuHighscore: document.getElementById("menu-highscore"),
    finalScore: document.getElementById("final-score"),
    canvas: document.getElementById("snake-canvas"),
    dpadBtns: Array.from(document.querySelectorAll(".dpad-btn")),

    // Music Icons (Header, Menu, Gameplay)
    btnHeaderMusicIcon: document.getElementById("btn-header-music-icon"),
    headerMiniEq: document.getElementById("header-mini-eq"),
    headerTrackShort: document.getElementById("header-track-short"),
    btnMenuMusicShortcut: document.getElementById("btn-menu-music-shortcut"),
    btnGameMusicIcon: document.getElementById("btn-game-music-icon"),
    gameHudSong: document.getElementById("game-hud-song"),

    // Music Player Panel
    musicPlayerPanel: document.getElementById("music-player-panel"),
    playerLed: document.getElementById("player-led"),
    btnMusicToggle: document.getElementById("btn-music-toggle"),
    musicToggleText: document.getElementById("music-toggle-text"),
    nowPlayingScreen: document.getElementById("now-playing-screen"),
    cassetteIcon: document.getElementById("cassette-icon"),
    nowTheme: document.getElementById("now-theme"),
    playbackBadge: document.getElementById("playback-badge"),
    nowTitle: document.getElementById("now-title"),
    nowArtist: document.getElementById("now-artist"),
    eqVisualizer: document.getElementById("eq-visualizer"),
    timeCurrent: document.getElementById("time-current"),
    timeDuration: document.getElementById("time-duration"),
    progressBarBg: document.getElementById("progress-bar-bg"),
    progressBarFill: document.getElementById("progress-bar-fill"),

    btnPrevTrack: document.getElementById("btn-prev-track"),
    btnPlayTrack: document.getElementById("btn-play-track"),
    btnPauseTrack: document.getElementById("btn-pause-track"),
    btnNextTrack: document.getElementById("btn-next-track"),

    btnMuteIcon: document.getElementById("btn-mute-icon"),
    volumeSlider: document.getElementById("volume-slider"),
    volumeValue: document.getElementById("volume-value"),

    trackCount: document.getElementById("track-count"),
    uploadMusicInput: document.getElementById("upload-music-input"),
    trackList: document.getElementById("track-list"),
    playerFootnote: document.getElementById("player-footnote"),
  };

  // ============================================================================
  // 4. KONTROLER MUSIC PLAYER (SINGLE AUDIO INSTANCE)
  // ============================================================================
  function getCurrentTrack() {
    return tracks[musicState.selectedIndex] || tracks[0];
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function ensureTrackLoaded(track, resetTime = false) {
    if (!track) return;
    const needsLoad = musicState.loadedTrackId !== track.id;
    if (needsLoad) {
      // Hentikan pemutaran sebelumnya agar tidak pernah memutar dua lagu bersamaan
      audioEl.pause();
      audioEl.src = track.src;
      audioEl.currentTime = 0;
      audioEl.load();
      musicState.loadedTrackId = track.id;
    } else if (resetTime) {
      audioEl.currentTime = 0;
    }
    audioEl.volume = musicState.musicEnabled ? musicState.volume : 0;
  }

  async function playAudio({ resetTime = false } = {}) {
    const track = getCurrentTrack();
    if (!track) return;

    if (!musicState.musicEnabled) {
      musicState.isPlaying = false;
      updateMusicUI();
      return;
    }

    const reqId = ++musicState.playRequestId;
    ensureTrackLoaded(track, resetTime);

    try {
      audioEl.volume = musicState.volume;
      await audioEl.play();
      if (reqId !== musicState.playRequestId) {
        // Permintaan usang karena sudah berganti lagu / berhenti
        return;
      }
      musicState.isPlaying = true;
    } catch (err) {
      if (reqId === musicState.playRequestId) {
        musicState.isPlaying = !audioEl.paused;
      }
    }
    updateMusicUI();
  }

  function pauseAudio() {
    musicState.playRequestId++;
    audioEl.pause();
    musicState.isPlaying = false;
    updateMusicUI();
  }

  function stopAudio() {
    musicState.playRequestId++;
    audioEl.pause();
    if (audioEl.readyState > 0 || musicState.loadedTrackId !== null) {
      try {
        audioEl.currentTime = 0;
      } catch (_) {
        // Abaikan jika metadata belum dimuat
      }
    }
    musicState.isPlaying = false;
    updateMusicUI();
  }

  function selectTrack(index, { forcePlay = false } = {}) {
    if (index < 0 || index >= tracks.length) return;
    const wasPlaying = musicState.isPlaying || !audioEl.paused;

    musicState.selectedIndex = index;
    const track = getCurrentTrack();

    // Selalu hentikan track lama terlebih dahulu agar tidak pernah bertumpuk
    musicState.playRequestId++;
    audioEl.pause();
    musicState.isPlaying = false;
    ensureTrackLoaded(track, true);

    // Aturan penentuan play otomatis saat ganti lagu:
    // - Di S1 (Playing): langsung putar lagu baru jika Music ON
    // - Di S0/S2/S3: putar jika forcePlay=true atau sebelumnya sedang preview-play
    const shouldAutoPlay =
      musicState.musicEnabled &&
      (forcePlay || currentDFAState === DFA_STATES.S1 || wasPlaying);

    renderTrackList();
    updateMusicUI();

    if (shouldAutoPlay) {
      playAudio({ resetTime: true });
    }
  }

  function nextTrack() {
    const nextIdx = (musicState.selectedIndex + 1) % tracks.length;
    selectTrack(nextIdx);
  }

  function prevTrack() {
    const prevIdx = (musicState.selectedIndex - 1 + tracks.length) % tracks.length;
    selectTrack(prevIdx);
  }

  function setMusicEnabled(enabled) {
    musicState.musicEnabled = Boolean(enabled);
    if (!musicState.musicEnabled) {
      pauseAudio();
    } else {
      audioEl.volume = musicState.volume;
      if (currentDFAState === DFA_STATES.S1) {
        playAudio({ resetTime: false });
      }
    }
    updateMusicUI();
  }

  function setVolumePercent(percent) {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    musicState.volume = clamped / 100;
    if (clamped > 0) {
      musicState.lastNonZeroVolume = musicState.volume;
    }
    audioEl.volume = musicState.musicEnabled ? musicState.volume : 0;
    dom.volumeSlider.value = String(clamped);
    dom.volumeValue.textContent = `${clamped}%`;
    updateVolumeIcon(clamped);
  }

  function toggleMuteVolume() {
    if (musicState.volume > 0) {
      setVolumePercent(0);
    } else {
      const restore = Math.round((musicState.lastNonZeroVolume || 0.75) * 100);
      setVolumePercent(restore);
    }
  }

  function updateVolumeIcon(percent) {
    if (!musicState.musicEnabled || percent === 0) {
      dom.btnMuteIcon.textContent = "🔇";
    } else if (percent < 45) {
      dom.btnMuteIcon.textContent = "🔉";
    } else {
      dom.btnMuteIcon.textContent = "🔊";
    }
  }

  function parseUploadedFilename(filename) {
    const cleanName = filename.replace(/\.[^/.]+$/, "").trim() || "Custom Track";
    const parts = cleanName.split(" - ");
    if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
      return {
        artist: parts[0].trim(),
        title: parts.slice(1).join(" - ").trim(),
      };
    }
    return {
      artist: "Uploaded Audio",
      title: cleanName,
    };
  }

  function handleMusicUpload(fileList) {
    if (!fileList || fileList.length === 0) return;
    let firstAddedIndex = -1;

    Array.from(fileList).forEach((file) => {
      const isAudio =
        file.type.startsWith("audio/") ||
        /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(file.name);
      if (!isAudio) return;

      const objectUrl = URL.createObjectURL(file);
      uploadedObjectUrls.push(objectUrl);

      const { title, artist } = parseUploadedFilename(file.name);
      const newTrack = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        artist,
        theme: "Upload",
        src: objectUrl,
        isCustom: true,
      };
      tracks.push(newTrack);
      if (firstAddedIndex === -1) {
        firstAddedIndex = tracks.length - 1;
      }
    });

    if (firstAddedIndex !== -1) {
      dom.playerFootnote.textContent = `Lagu baru berhasil ditambahkan ke playlist!`;
      selectTrack(firstAddedIndex, {
        forcePlay: currentDFAState === DFA_STATES.S0 || currentDFAState === DFA_STATES.S1,
      });
    }
  }

  function renderTrackList() {
    dom.trackCount.textContent = String(tracks.length);
    dom.trackList.innerHTML = "";

    tracks.forEach((track, index) => {
      const li = document.createElement("li");
      li.className = "track-item";
      if (index === musicState.selectedIndex) {
        li.classList.add("selected");
      }
      li.setAttribute("role", "button");
      li.setAttribute("tabindex", "0");
      li.setAttribute("aria-label", `Pilih lagu ${track.title}`);

      const numSpan = document.createElement("span");
      numSpan.className = "track-num";
      numSpan.textContent =
        index === musicState.selectedIndex && musicState.isPlaying ? "▶" : String(index + 1);

      const infoDiv = document.createElement("div");
      infoDiv.className = "track-info";

      const titleDiv = document.createElement("div");
      titleDiv.className = "track-item-title";
      titleDiv.textContent = track.title;

      const artistDiv = document.createElement("div");
      artistDiv.className = "track-item-artist";
      artistDiv.textContent = track.artist || "Original Instrumental";

      infoDiv.appendChild(titleDiv);
      infoDiv.appendChild(artistDiv);

      const themePill = document.createElement("span");
      themePill.className = `track-theme-pill${track.isCustom ? " custom" : ""}`;
      themePill.textContent = track.theme;

      li.appendChild(numSpan);
      li.appendChild(infoDiv);
      li.appendChild(themePill);

      const chooseTrack = () => {
        // Di Menu (S0), klik lagu langsung preview-play agar pemain bisa langsung dengar
        selectTrack(index, { forcePlay: currentDFAState === DFA_STATES.S0 });
        li.blur();
      };

      li.addEventListener("click", chooseTrack);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          chooseTrack();
        }
      });

      dom.trackList.appendChild(li);
    });
  }

  function updateMusicUI() {
    const track = getCurrentTrack();
    const activePlaying = musicState.musicEnabled && musicState.isPlaying;

    // Now Playing info
    dom.nowTitle.textContent = track.title;
    dom.nowArtist.textContent = track.artist || "Original Instrumental";
    dom.nowTheme.textContent = track.theme.toUpperCase();
    dom.headerTrackShort.textContent = musicState.musicEnabled ? track.title : "Music Off";
    dom.gameHudSong.textContent = musicState.musicEnabled ? track.title : "Music Off";

    // Playback badge
    dom.playbackBadge.className = "playback-badge";
    if (!musicState.musicEnabled) {
      dom.playbackBadge.textContent = "OFF";
      dom.playbackBadge.classList.add("off");
    } else if (activePlaying) {
      dom.playbackBadge.textContent = "PLAYING";
      dom.playbackBadge.classList.add("playing");
    } else if (currentDFAState === DFA_STATES.S2) {
      dom.playbackBadge.textContent = "PAUSED";
      dom.playbackBadge.classList.add("paused");
    } else if (currentDFAState === DFA_STATES.S3) {
      dom.playbackBadge.textContent = "STOPPED";
      dom.playbackBadge.classList.add("stopped");
    } else {
      dom.playbackBadge.textContent = audioEl.currentTime > 0 ? "PAUSED" : "READY";
      if (audioEl.currentTime > 0) dom.playbackBadge.classList.add("paused");
    }

    // Power On/Off button & LED
    dom.btnMusicToggle.classList.toggle("is-on", musicState.musicEnabled);
    dom.btnMusicToggle.setAttribute("aria-pressed", String(musicState.musicEnabled));
    dom.musicToggleText.textContent = musicState.musicEnabled ? "MUSIC ON" : "MUSIC OFF";
    dom.playerLed.classList.toggle("off", !musicState.musicEnabled);

    // Play / Pause buttons active visual
    dom.btnPlayTrack.classList.toggle("is-active", activePlaying);
    dom.btnPauseTrack.classList.toggle("is-active", !activePlaying && musicState.musicEnabled);

    // Animations when music plays
    dom.nowPlayingScreen.classList.toggle("is-playing", activePlaying);
    dom.cassetteIcon.classList.toggle("active", activePlaying);
    dom.eqVisualizer.classList.toggle("active", activePlaying);
    dom.headerMiniEq.classList.toggle("active", activePlaying);

    dom.btnHeaderMusicIcon.classList.toggle("is-playing", activePlaying);
    dom.btnHeaderMusicIcon.classList.toggle("is-muted", !musicState.musicEnabled);

    dom.btnMenuMusicShortcut.classList.toggle("is-playing", activePlaying);

    dom.btnGameMusicIcon.classList.toggle("is-playing", activePlaying);
    dom.btnGameMusicIcon.classList.toggle("is-muted", !musicState.musicEnabled);

    updateVolumeIcon(Math.round(musicState.volume * 100));
    renderTrackList();
  }

  function updateProgressUI() {
    const dur = audioEl.duration;
    const cur = audioEl.currentTime || 0;
    dom.timeCurrent.textContent = formatTime(cur);
    if (Number.isFinite(dur) && dur > 0) {
      dom.timeDuration.textContent = formatTime(dur);
      const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
      dom.progressBarFill.style.width = `${pct}%`;
    } else {
      dom.timeDuration.textContent = "0:00";
      dom.progressBarFill.style.width = "0%";
    }
  }

  function highlightMusicPanel() {
    dom.musicPlayerPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    dom.musicPlayerPanel.classList.remove("highlight-pulse");
    // Trigger reflow untuk mengulang animasi pulse
    void dom.musicPlayerPanel.offsetWidth;
    dom.musicPlayerPanel.classList.add("highlight-pulse");
    setTimeout(() => {
      dom.musicPlayerPanel.classList.remove("highlight-pulse");
    }, 900);
  }

  // ============================================================================
  // 5. INTEGRASI DFA -> LAYAR, LOG TRANSISI & MUSIK
  // ============================================================================
  const MAX_DFA_LOGS = 40;
  const dfaLogs = [];

  function getClockStamp() {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }

  function appendTransitionLog(formulaText, targetState, detailText) {
    dfaLogs.unshift({
      time: getClockStamp(),
      formula: formulaText,
      targetState,
      detail: detailText,
    });
    if (dfaLogs.length > MAX_DFA_LOGS) {
      dfaLogs.length = MAX_DFA_LOGS;
    }
    renderTransitionLog();
  }

  function renderTransitionLog() {
    if (!dom.dfaLogList || !dom.dfaLogCount) return;
    dom.dfaLogCount.textContent = String(dfaLogs.length);
    dom.dfaLogList.innerHTML = "";

    if (dfaLogs.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.className = "dfa-log-empty";
      emptyLi.textContent = "Belum ada log transisi. Mulai atau jeda game untuk melihat transisi DFA.";
      dom.dfaLogList.appendChild(emptyLi);
      return;
    }

    dfaLogs.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "dfa-log-item";

      const timeSpan = document.createElement("span");
      timeSpan.className = "dfa-log-time";
      timeSpan.textContent = entry.time;

      const formulaSpan = document.createElement("span");
      formulaSpan.className = `dfa-log-formula state-${entry.targetState}`;
      formulaSpan.textContent = entry.formula;

      const detailSpan = document.createElement("span");
      detailSpan.className = "dfa-log-detail";
      detailSpan.textContent = entry.detail;
      detailSpan.title = entry.detail;

      li.appendChild(timeSpan);
      li.appendChild(formulaSpan);
      li.appendChild(detailSpan);
      dom.dfaLogList.appendChild(li);
    });
  }

  function clearTransitionLog() {
    dfaLogs.length = 0;
    renderTransitionLog();
  }

  function updateDFABadges() {
    const meta = DFA_STATE_META[currentDFAState];
    dom.dfaPill.setAttribute("data-state", currentDFAState);
    dom.dfaCode.textContent = currentDFAState;
    dom.dfaLabel.textContent = meta.label;
    dom.dfaMusicRule.textContent = meta.musicRule;

    dom.dfaStateNodes.forEach((node) => {
      node.classList.toggle("active", node.dataset.stateCard === currentDFAState);
    });
  }

  function handleDFAStateTransition(prevState, nextState, inputSymbol) {
    updateDFABadges();

    const isMenu = nextState === DFA_STATES.S0;
    dom.screenMenu.classList.toggle("active", isMenu);
    dom.screenGame.classList.toggle("active", !isMenu);

    dom.overlayPaused.classList.toggle("hidden", nextState !== DFA_STATES.S2);
    dom.overlayGameOver.classList.toggle("hidden", nextState !== DFA_STATES.S3);

    if (nextState === DFA_STATES.S1) {
      dom.btnPauseResume.textContent = "⏸ PAUSE";
      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
    } else if (nextState === DFA_STATES.S2) {
      dom.btnPauseResume.textContent = "▶ RESUME";
    }

    // Sinkronisasi Audio berdasarkan State DFA
    if (nextState === DFA_STATES.S0) {
      // Kembali ke menu dari game/pause/gameover -> hentikan musik permainan, tetap siap memilih lagu
      stopAudio();
    } else if (nextState === DFA_STATES.S1) {
      if (inputSymbol === DFA_INPUTS.RESUME) {
        // S2 -> S1 (Resume): lanjutkan lagu yang sama dari posisi terakhir (atau lagu baru jika user menggantinya saat pause)
        if (musicState.musicEnabled) {
          playAudio({ resetTime: false });
        }
      } else if (inputSymbol === DFA_INPUTS.START) {
        // S0 -> S1 (Start): jika user sudah preview lagu yang sama di Menu, lanjutkan mulus; jika belum, mulai dari awal
        if (musicState.musicEnabled) {
          const alreadyPreviewing =
            musicState.isPlaying &&
            !audioEl.paused &&
            musicState.loadedTrackId === getCurrentTrack().id;
          if (!alreadyPreviewing) {
            playAudio({ resetTime: true });
          } else {
            updateMusicUI();
          }
        }
      } else if (inputSymbol === DFA_INPUTS.RESTART) {
        // S2/S3 -> S1 (Restart): putar musik dari awal
        if (musicState.musicEnabled) {
          playAudio({ resetTime: true });
        }
      }
    } else if (nextState === DFA_STATES.S2) {
      // S1 -> S2 (Paused): jeda sementara tanpa reset posisi
      pauseAudio();
    } else if (nextState === DFA_STATES.S3) {
      // S1 -> S3 (Game Over): hentikan musik & reset ke 0:00
      stopAudio();
    }

    // Catat transisi DFA ke Log Transisi beserta status musik terkini
    const track = getCurrentTrack();
    let musicNote = "";
    if (!musicState.musicEnabled) {
      musicNote = `Music OFF (${track.title})`;
    } else if (nextState === DFA_STATES.S0) {
      musicNote = `Kembali ke Menu — pilih lagu (${track.title})`;
    } else if (nextState === DFA_STATES.S1) {
      musicNote =
        inputSymbol === DFA_INPUTS.RESUME
          ? `Musik dilanjutkan: ${track.title}`
          : `Musik diputar: ${track.title}`;
    } else if (nextState === DFA_STATES.S2) {
      musicNote = `Musik dijeda (${formatTime(audioEl.currentTime || 0)}) — ${track.title}`;
    } else if (nextState === DFA_STATES.S3) {
      musicNote = `Musik dihentikan (Game Over) — ${track.title}`;
    }

    appendTransitionLog(
      `δ(${prevState}, ${inputSymbol}) → ${nextState}`,
      nextState,
      musicNote
    );
  }

  // ============================================================================
  // 6. ENGINE GAME SNAKE (TERISOLASI DARI AUDIO)
  // ============================================================================
  const GRID_SIZE = 20;
  const CELL_SIZE = dom.canvas.width / GRID_SIZE;
  const HIGH_SCORE_KEY = "snake_dfa_arcade_highscore_v1";

  const DIRS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 },
  };

  const ctx = dom.canvas.getContext("2d");

  const game = {
    snake: [],
    dir: DIRS.RIGHT,
    dirQueue: [],
    food: { x: 14, y: 10 },
    score: 0,
    highScore: Number(localStorage.getItem(HIGH_SCORE_KEY) || 0),
    baseStepMs: 110,
    lastFrameTime: 0,
    accumulator: 0,
    particles: [],
  };

  function spawnFood() {
    const occupied = new Set(game.snake.map((seg) => `${seg.x},${seg.y}`));
    const freeCells = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }
    if (freeCells.length === 0) return { x: 0, y: 0 };
    return freeCells[Math.floor(Math.random() * freeCells.length)];
  }

  function resetBoard() {
    game.snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    game.dir = DIRS.RIGHT;
    game.dirQueue = [];
    game.score = 0;
    game.accumulator = 0;
    game.lastFrameTime = performance.now();
    game.particles = [];
    game.food = spawnFood();
    updateScoreHUD();
    renderBoard(game.lastFrameTime);
  }

  function updateScoreHUD() {
    dom.hudScore.textContent = String(game.score).padStart(4, "0");
    dom.hudBest.textContent = String(game.highScore).padStart(4, "0");
    dom.menuHighscore.textContent = String(game.highScore).padStart(4, "0");
    dom.hudLength.textContent = String(game.snake.length).padStart(2, "0");
  }

  function isOpposite(a, b) {
    return a.x + b.x === 0 && a.y + b.y === 0;
  }

  function enqueueDirection(nextDir) {
    if (currentDFAState !== DFA_STATES.S1) return;
    const referenceDir =
      game.dirQueue.length > 0 ? game.dirQueue[game.dirQueue.length - 1] : game.dir;
    if (isOpposite(nextDir, referenceDir) || (nextDir.x === referenceDir.x && nextDir.y === referenceDir.y)) {
      return;
    }
    if (game.dirQueue.length < 2) {
      game.dirQueue.push(nextDir);
    }
  }

  function emitEatParticles(cellX, cellY) {
    const cx = (cellX + 0.5) * CELL_SIZE;
    const cy = (cellY + 0.5) * CELL_SIZE;
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      game.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * 1.9,
        vy: Math.sin(angle) * 1.9,
        life: 1,
      });
    }
  }

  function stepSnake() {
    if (game.dirQueue.length > 0) {
      game.dir = game.dirQueue.shift();
    }

    const head = game.snake[0];
    const nextHead = { x: head.x + game.dir.x, y: head.y + game.dir.y };

    // Cek tabrakan dinding
    if (
      nextHead.x < 0 ||
      nextHead.x >= GRID_SIZE ||
      nextHead.y < 0 ||
      nextHead.y >= GRID_SIZE
    ) {
      triggerGameOver();
      return;
    }

    const willEat = nextHead.x === game.food.x && nextHead.y === game.food.y;
    const bodyToCheck = willEat ? game.snake : game.snake.slice(0, -1);

    // Cek tabrakan tubuh sendiri
    if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
      triggerGameOver();
      return;
    }

    game.snake.unshift(nextHead);

    if (willEat) {
      game.score += 10;
      if (game.score > game.highScore) {
        game.highScore = game.score;
        localStorage.setItem(HIGH_SCORE_KEY, String(game.highScore));
      }
      emitEatParticles(game.food.x, game.food.y);
      game.food = spawnFood();
      updateScoreHUD();
    } else {
      game.snake.pop();
    }
  }

  function triggerGameOver() {
    dom.finalScore.textContent = String(game.score);
    transitionDFA(DFA_INPUTS.COLLISION);
  }

  function getCurrentStepInterval() {
    const speedBonus = Math.min(28, Math.floor(game.score / 25));
    return Math.max(55, game.baseStepMs - speedBonus);
  }

  function renderBoard(now) {
    const w = dom.canvas.width;
    const h = dom.canvas.height;

    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, w, h);

    // Grid retro halus
    ctx.strokeStyle = "rgba(42, 55, 99, 0.35)";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = i * CELL_SIZE;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(w, pos);
      ctx.stroke();
    }

    // Makanan (Apple Neon Pink berdenyut)
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
    const fx = (game.food.x + 0.5) * CELL_SIZE;
    const fy = (game.food.y + 0.5) * CELL_SIZE;
    const fRadius = CELL_SIZE * (0.34 + pulse * 0.07);

    ctx.save();
    ctx.shadowColor = "#ff2a85";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ff2a85";
    ctx.beginPath();
    ctx.arc(fx, fy, fRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffc2dc";
    ctx.beginPath();
    ctx.arc(fx - fRadius * 0.28, fy - fRadius * 0.28, fRadius * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Partikel makan
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.06;
      if (p.life <= 0) {
        game.particles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(0, 245, 212, ${p.life})`;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // Ular
    game.snake.forEach((seg, idx) => {
      const pad = idx === 0 ? 2 : 3;
      const sx = seg.x * CELL_SIZE + pad;
      const sy = seg.y * CELL_SIZE + pad;
      const size = CELL_SIZE - pad * 2;

      ctx.save();
      if (idx === 0) {
        ctx.fillStyle = "#8cff66";
        ctx.shadowColor = "#39ff14";
        ctx.shadowBlur = 12;
      } else {
        const shade = Math.max(120, 245 - idx * 6);
        ctx.fillStyle = `rgb(30, ${shade}, 55)`;
      }
      ctx.beginPath();
      ctx.roundRect(sx, sy, size, size, 5);
      ctx.fill();
      ctx.restore();

      // Mata di kepala ular
      if (idx === 0) {
        ctx.fillStyle = "#041103";
        const cx = seg.x * CELL_SIZE + CELL_SIZE / 2;
        const cy = seg.y * CELL_SIZE + CELL_SIZE / 2;
        const eyeOffsetX = game.dir.x !== 0 ? game.dir.x * 4 : 4;
        const eyeOffsetY = game.dir.y !== 0 ? game.dir.y * 4 : 4;
        if (game.dir.x !== 0) {
          ctx.fillRect(cx + eyeOffsetX - 1.5, cy - 5, 3, 3);
          ctx.fillRect(cx + eyeOffsetX - 1.5, cy + 2, 3, 3);
        } else {
          ctx.fillRect(cx - 5, cy + eyeOffsetY - 1.5, 3, 3);
          ctx.fillRect(cx + 2, cy + eyeOffsetY - 1.5, 3, 3);
        }
      }
    });
  }

  function gameLoop(now) {
    const dt = Math.min(100, now - game.lastFrameTime);
    game.lastFrameTime = now;

    if (currentDFAState === DFA_STATES.S1) {
      game.accumulator += dt;
      const stepMs = getCurrentStepInterval();
      while (game.accumulator >= stepMs && currentDFAState === DFA_STATES.S1) {
        game.accumulator -= stepMs;
        stepSnake();
      }
    }

    if (currentDFAState !== DFA_STATES.S0) {
      renderBoard(now);
    }
    requestAnimationFrame(gameLoop);
  }

  // ============================================================================
  // 7. AKSI PERMAINAN
  // ============================================================================
  function startGame() {
    resetBoard();
    transitionDFA(DFA_INPUTS.START);
  }

  function pauseGame() {
    transitionDFA(DFA_INPUTS.PAUSE);
  }

  function resumeGame() {
    game.lastFrameTime = performance.now();
    game.accumulator = 0;
    transitionDFA(DFA_INPUTS.RESUME);
  }

  function restartGame() {
    resetBoard();
    transitionDFA(DFA_INPUTS.RESTART);
  }

  function backToMenu() {
    transitionDFA(DFA_INPUTS.MENU);
  }

  // ============================================================================
  // 8. EVENT LISTENERS
  // ============================================================================
  function bindEvents() {
    // Tombol Permainan
    dom.btnStartGame.addEventListener("click", (e) => {
      e.currentTarget.blur();
      startGame();
    });

    dom.btnPauseResume.addEventListener("click", (e) => {
      e.currentTarget.blur();
      if (currentDFAState === DFA_STATES.S1) pauseGame();
      else if (currentDFAState === DFA_STATES.S2) resumeGame();
    });

    dom.btnResumeGame.addEventListener("click", (e) => {
      e.currentTarget.blur();
      resumeGame();
    });

    dom.btnRestartFromPause.addEventListener("click", (e) => {
      e.currentTarget.blur();
      restartGame();
    });

    dom.btnRestartGame.addEventListener("click", (e) => {
      e.currentTarget.blur();
      restartGame();
    });

    dom.btnBackMenu.addEventListener("click", (e) => {
      e.currentTarget.blur();
      backToMenu();
    });

    dom.btnMenuFromPause.addEventListener("click", (e) => {
      e.currentTarget.blur();
      backToMenu();
    });

    dom.btnMenuFromGameOver.addEventListener("click", (e) => {
      e.currentTarget.blur();
      backToMenu();
    });

    dom.btnClearDfaLog.addEventListener("click", (e) => {
      e.currentTarget.blur();
      clearTransitionLog();
    });

    // Kecepatan ular di Menu
    dom.speedBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        dom.speedBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        game.baseStepMs = Number(btn.dataset.speed) || 110;
        e.currentTarget.blur();
      });
    });

    // D-Pad Sentuh Mobile
    dom.dpadBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const dirKey = btn.dataset.dir;
        if (dirKey && DIRS[dirKey]) enqueueDirection(DIRS[dirKey]);
        e.currentTarget.blur();
      });
    });

    // Ikon Musik pada Header, Menu, & Area Permainan
    dom.btnHeaderMusicIcon.addEventListener("click", (e) => {
      e.currentTarget.blur();
      highlightMusicPanel();
    });

    dom.btnMenuMusicShortcut.addEventListener("click", (e) => {
      e.currentTarget.blur();
      highlightMusicPanel();
    });

    dom.btnGameMusicIcon.addEventListener("click", (e) => {
      e.currentTarget.blur();
      highlightMusicPanel();
    });

    // Kontrol Music Player
    dom.btnMusicToggle.addEventListener("click", (e) => {
      e.currentTarget.blur();
      setMusicEnabled(!musicState.musicEnabled);
    });

    dom.btnPlayTrack.addEventListener("click", (e) => {
      e.currentTarget.blur();
      if (!musicState.musicEnabled) {
        musicState.musicEnabled = true;
      }
      playAudio({ resetTime: false });
    });

    dom.btnPauseTrack.addEventListener("click", (e) => {
      e.currentTarget.blur();
      pauseAudio();
    });

    dom.btnNextTrack.addEventListener("click", (e) => {
      e.currentTarget.blur();
      nextTrack();
    });

    dom.btnPrevTrack.addEventListener("click", (e) => {
      e.currentTarget.blur();
      prevTrack();
    });

    dom.volumeSlider.addEventListener("input", (e) => {
      setVolumePercent(e.target.value);
    });

    dom.volumeSlider.addEventListener("change", (e) => {
      e.target.blur();
    });

    dom.btnMuteIcon.addEventListener("click", (e) => {
      e.currentTarget.blur();
      toggleMuteVolume();
    });

    dom.uploadMusicInput.addEventListener("change", (e) => {
      handleMusicUpload(e.target.files);
      e.target.value = "";
      e.target.blur();
    });

    dom.progressBarBg.addEventListener("click", (e) => {
      const dur = audioEl.duration;
      if (!Number.isFinite(dur) || dur <= 0) return;
      const rect = dom.progressBarBg.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      audioEl.currentTime = ratio * dur;
      updateProgressUI();
    });

    // Sinkronisasi event elemen <audio>
    audioEl.addEventListener("play", () => {
      musicState.isPlaying = true;
      updateMusicUI();
    });

    audioEl.addEventListener("pause", () => {
      musicState.isPlaying = false;
      updateMusicUI();
    });

    audioEl.addEventListener("timeupdate", updateProgressUI);
    audioEl.addEventListener("loadedmetadata", updateProgressUI);

    // Kontrol Keyboard (isolasi penuh agar musik tidak mengganggu gerakan ular)
    window.addEventListener("keydown", (e) => {
      const key = e.key;

      // Shortcut global Music On/Off (M)
      if ((key === "m" || key === "M") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setMusicEnabled(!musicState.musicEnabled);
        return;
      }

      if (currentDFAState === DFA_STATES.S1) {
        if (key === "ArrowUp" || key === "w" || key === "W") {
          e.preventDefault();
          enqueueDirection(DIRS.UP);
        } else if (key === "ArrowDown" || key === "s" || key === "S") {
          e.preventDefault();
          enqueueDirection(DIRS.DOWN);
        } else if (key === "ArrowLeft" || key === "a" || key === "A") {
          e.preventDefault();
          enqueueDirection(DIRS.LEFT);
        } else if (key === "ArrowRight" || key === "d" || key === "D") {
          e.preventDefault();
          enqueueDirection(DIRS.RIGHT);
        } else if (key === "p" || key === "P" || key === " " || key === "Escape") {
          e.preventDefault();
          pauseGame();
        }
      } else if (currentDFAState === DFA_STATES.S2) {
        if (key === "p" || key === "P" || key === " " || key === "Escape") {
          e.preventDefault();
          resumeGame();
        }
      }
    });

    window.addEventListener("beforeunload", () => {
      uploadedObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    });
  }

  // ============================================================================
  // 9. INISIALISASI APLIKASI
  // ============================================================================
  function init() {
    updateDFABadges();
    updateScoreHUD();
    setVolumePercent(75);
    ensureTrackLoaded(getCurrentTrack(), true);
    renderTrackList();
    updateMusicUI();
    appendTransitionLog(
      `q0 = ${currentDFAState}`,
      currentDFAState,
      `Inisialisasi Menu — lagu siap: ${getCurrentTrack().title}`
    );
    bindEvents();
    game.lastFrameTime = performance.now();
    requestAnimationFrame(gameLoop);
  }

  init();
})();
