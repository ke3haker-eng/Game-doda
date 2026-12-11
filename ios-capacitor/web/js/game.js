(function (global) {
  'use strict';

  let baseArenaRadius = 1650;
  let currentArenaRadius = 1650;
  const PELLET_TARGET_COUNT_HIGH = 320;
  const PELLET_TARGET_COUNT_SMOOTH = 180;
  const PELLET_TARGET_COUNT_SMART = 150;
  const PELLET_TARGET_COUNT_LOW = 110;
  const POWERUP_TARGET_COUNT = 10;
  const BASE_SPEED = 175;
  const BOOST_SPEED = 310;
  const HYPER_SPEED = 355;
  const SEG_SPACING = 11.5;

  const GAME_MODES = [
    { id: 'classic', nameKey: 'modeClassic', descKey: 'modeClassicDesc' },
    { id: 'royale', nameKey: 'modeRoyale', descKey: 'modeRoyaleDesc' },
    { id: 'teams', nameKey: 'modeTeams', descKey: 'modeTeamsDesc' },
    { id: 'blitz', nameKey: 'modeBlitz', descKey: 'modeBlitzDesc' },
    { id: 'crown', nameKey: 'modeCrown', descKey: 'modeCrownDesc' },
    { id: 'juggernaut', nameKey: 'modeJuggernaut', descKey: 'modeJuggernautDesc' },
    { id: 'hardcore', nameKey: 'modeHardcore', descKey: 'modeHardcoreDesc' }
  ];

  const EYE_STYLES = [
    { id: 'normal', nameKey: 'eyeNormal', preview: 'radial-gradient(circle, #111 35%, #fff 40%)' },
    { id: 'angry', nameKey: 'eyeAngry', preview: 'linear-gradient(135deg, #ff1744, #fff)' },
    { id: 'laser', nameKey: 'eyeLaser', preview: 'radial-gradient(circle, #ffd54f 30%, #ff1744 65%)' },
    { id: 'cyber', nameKey: 'eyeCyber', preview: 'radial-gradient(circle, #00e5ff 45%, #0a192f 70%)' },
    { id: 'shades', nameKey: 'eyeShades', preview: 'linear-gradient(135deg, #1a1f2c, #000000)' }
  ];

  const TRAIL_STYLES = [
    { id: 'spark', nameKey: 'trailSpark', preview: 'linear-gradient(135deg, #00e5ff, #ff2a7a)', color: null },
    { id: 'fire', nameKey: 'trailFire', preview: 'linear-gradient(135deg, #ff3d00, #ffd600)', color: [1.0, 0.42, 0.08] },
    { id: 'ice', nameKey: 'trailIce', preview: 'linear-gradient(135deg, #80deea, #ffffff)', color: [0.65, 0.94, 1.0] },
    { id: 'star', nameKey: 'trailStar', preview: 'linear-gradient(135deg, #ffd54f, #ffab00)', color: [1.0, 0.86, 0.18] }
  ];

  const THEME_INDEX = { cyber: 0, lava: 1, ice: 2, neon: 3 };

  const SKINS = [
    { id: 'neon', nameKey: 'skinNeon', preview: 'linear-gradient(135deg, #00e5ff, #ff007f)', fn: (i) => i % 4 === 0 ? [1.0, 0.12, 0.55] : [0.0, 0.88, 1.0] },
    { id: 'dragon', nameKey: 'skinDragon', preview: 'linear-gradient(135deg, #ff3d00, #ffd600)', fn: (i) => i % 3 === 0 ? [1.0, 0.78, 0.08] : [0.95, 0.22, 0.05] },
    { id: 'tiger', nameKey: 'skinTiger', preview: 'linear-gradient(135deg, #ff8f00, #212121)', fn: (i) => i % 3 === 0 ? [0.14, 0.14, 0.16] : [1.0, 0.56, 0.05] },
    {
      id: 'rainbow', nameKey: 'skinRainbow', preview: 'linear-gradient(135deg, #ff1744, #ffea00, #00e676, #2979ff, #d500f9)',
      fn: (i, t) => {
        const h = ((i * 0.28 - t * 2.0) % 6 + 6) % 6;
        const x = 1 - Math.abs((h % 2) - 1);
        if (h < 1) return [1, x, 0.1];
        if (h < 2) return [x, 1, 0.1];
        if (h < 3) return [0.1, 1, x];
        if (h < 4) return [0.1, x, 1];
        if (h < 5) return [x, 0.1, 1];
        return [1, 0.1, x];
      }
    },
    { id: 'mech', nameKey: 'skinMech', preview: 'linear-gradient(135deg, #b0bec5, #2962ff)', fn: (i) => i % 5 === 0 ? [0.18, 0.55, 1.0] : [0.76, 0.82, 0.88] },
    { id: 'royal', nameKey: 'skinRoyal', preview: 'linear-gradient(135deg, #ffd54f, #00897b)', fn: (i) => i % 4 === 0 ? [0.0, 0.68, 0.58] : [1.0, 0.82, 0.22] },
    { id: 'frost', nameKey: 'skinFrost', preview: 'linear-gradient(135deg, #80deea, #ffffff)', fn: (i) => i % 2 === 0 ? [0.55, 0.92, 1.0] : [0.95, 0.98, 1.0] },
    { id: 'viper', nameKey: 'skinViper', preview: 'linear-gradient(135deg, #6200ea, #76ff03)', fn: (i) => i % 4 === 0 ? [0.48, 1.0, 0.08] : [0.42, 0.12, 0.88] }
  ];

  const BOT_NAMES = [
    'ApexViper', 'NovaStrike', 'ShadowFang', 'CyberWyrm', 'VoltSerpent',
    'KobraX', 'Orion', 'TitanScale', 'BlazeCoil', 'FrostBite',
    'Mirage', 'Phantom', 'Zephyr', 'Draco', 'Vortex',
    'Falcon', 'Nebula', 'Pulse', 'Raptor', 'Zenith',
    'Scorpion', 'Atlas', 'Mamba', 'Hyperion'
  ];

  const PELLET_COLORS = [
    [0.0, 0.92, 1.0], [1.0, 0.25, 0.55], [0.25, 1.0, 0.45],
    [1.0, 0.84, 0.12], [0.72, 0.35, 1.0], [1.0, 0.5, 0.12]
  ];

  const POWERUP_TYPES = ['speed', 'double', 'magnet', 'ghost', 'frost'];

  class Snake {
    constructor(opts) {
      this.id = opts.id;
      this.name = opts.name;
      this.skinId = opts.skinId || 'neon';
      this.skin = SKINS.find(s => s.id === this.skinId) || SKINS[0];
      this.eyeStyle = opts.eyeStyle || 'normal';
      this.trailStyle = opts.trailStyle || 'spark';
      this.team = opts.team || null;
      this.isBot = !!opts.isBot;
      this.isRemote = !!opts.isRemote;
      this.alive = true;
      this.score = opts.score || 100;
      this.kills = 0;
      this.angle = opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2;
      this.targetAngle = this.angle;
      this.boosting = false;
      this.boostDropAccum = 0;
      this.aiTimer = 0;
      this.aiTurnBias = (Math.random() - 0.5) * 0.4;
      this.buffSpeed = 0;
      this.buffDouble = 0;
      this.buffMagnet = 0;
      this.buffGhost = 0;
      this.buffFrozen = 0;
      this.warpCooldown = 0;
      this.hazardCooldown = 0;
      this.streakCount = 0;
      this.streakTimer = 0;
      this.signalText = '';
      this.signalTimer = 0;
      this.spawnShield = opts.spawnShield !== undefined ? opts.spawnShield : 3.0;
      this.targetSegs = null;
      this.netPos = null;
      this.netAngle = this.angle;
      this.netSpeed = BASE_SPEED;
      this.netAge = 0;
      this.desiredLen = Math.max(12, Math.floor(this.score / 10));

      const initLen = Math.max(12, Math.floor(this.score / 10));
      this.segments = [];
      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);
      for (let i = 0; i < initLen; i++) {
        this.segments.push({ x: opts.x - cosA * i * SEG_SPACING, z: opts.z - sinA * i * SEG_SPACING });
      }
      this.updateRadius();
    }

    updateRadius() {
      this.radius = Math.min(28, 11.5 + Math.sqrt(this.score) * 0.16);
    }

    getDesiredLength() {
      return Math.min(260, Math.max(10, Math.floor(10 + this.score / 12)));
    }

    getSegmentColor(index, time) {
      return this.skin.fn(index, time);
    }
  }

  let engine = null;
  let previewEngine = null;
  let modalPreviewEngine = null;
  let running = false;
  let paused = false;
  let activeLoopId = 0;
  let customizerFromMatch = false;
  let lastTime = 0;
  let previewLastTime = 0;
  let darkMode = true;
  let selectedSkin = 'neon';
  let selectedEye = 'normal';
  let selectedTrail = 'spark';
  let selectedMode = 'classic';
  let selectedArenaSize = 1650;
  let selectedArenaTheme = 'cyber';
  const DEFAULT_ARENA_ITEMS = {
    speed: true, double: true, magnet: true, ghost: true, frost: true,
    boostPads: true, portals: true, hazards: true, vortex: true, goldenCore: true
  };
  let arenaItems = { ...DEFAULT_ARENA_ITEMS };
  let botCount = 12;
  let graphicsMode = 'smart';
  let difficulty = 'normal';
  let bestScore = 0;
  let achievements = { score3k: false, kills10: false, royale: false };

  let snakes = [];
  let pellets = [];
  let powerups = [];
  let particles = [];
  let boostPads = [];
  let portals = [];
  let hazards = [];
  let vortex = null;
  let vortexCooldown = 20;
  let goldenCoreTimer = 18;
  let crownPickup = null;
  let crownHolderId = null;
  let matchTimer = 0;
  let blitzRespawnQueue = [];
  let spectateIdx = 0;
  let isSpectating = false;
  let hasShownEndModal = false;
  let playerId = 'local_player';
  let leaderId = null;
  let netSyncTimer = 0;
  let netSyncTick = 0;
  let clientInputTimer = 0;
  let lastSentAngle = null;
  let lastSentBoost = null;
  let uiUpdateTimer = 0;
  let lbUpdateTimer = 0;
  let joinScanInterval = null;

  function loadPrefs() {
    try {
      const savedBest = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('best_score') : localStorage.getItem('sa_best_score');
      if (savedBest) bestScore = parseInt(savedBest, 10) || 0;

      const savedTheme = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('theme') : localStorage.getItem('sa_theme');
      if (savedTheme === 'light') darkMode = false;

      const savedGfx = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('gfx_mode') : localStorage.getItem('sa_gfx');
      if (savedGfx === 'high' || savedGfx === 'smooth' || savedGfx === 'smart' || savedGfx === 'low') {
        graphicsMode = savedGfx;
      }

      const savedName = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('player_name') : localStorage.getItem('sa_player_name');
      const nameInput = document.getElementById('playerNameInput');
      if (nameInput && savedName) nameInput.value = savedName;

      const savedSkin = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('skin') : localStorage.getItem('sa_skin');
      if (savedSkin && SKINS.some(s => s.id === savedSkin)) selectedSkin = savedSkin;

      const savedEye = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('eye_style') : localStorage.getItem('sa_eye_style');
      if (savedEye && EYE_STYLES.some(e => e.id === savedEye)) selectedEye = savedEye;

      const savedTrail = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('trail_style') : localStorage.getItem('sa_trail_style');
      if (savedTrail && TRAIL_STYLES.some(t => t.id === savedTrail)) selectedTrail = savedTrail;

      const savedMode = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('game_mode') : localStorage.getItem('sa_game_mode');
      if (savedMode && GAME_MODES.some(m => m.id === savedMode)) selectedMode = savedMode;

      const savedSize = parseInt((global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('arena_size') : localStorage.getItem('sa_arena_size'), 10);
      if (savedSize === 1200 || savedSize === 1650 || savedSize === 2300) {
        selectedArenaSize = savedSize;
        baseArenaRadius = savedSize;
        currentArenaRadius = savedSize;
      }

      const savedATheme = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('arena_theme') : localStorage.getItem('sa_arena_theme');
      if (savedATheme && THEME_INDEX[savedATheme] !== undefined) selectedArenaTheme = savedATheme;

      const savedItems = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('arena_items') : localStorage.getItem('sa_arena_items');
      if (savedItems) {
        try {
          const parsed = JSON.parse(savedItems);
          if (parsed && typeof parsed === 'object') {
            for (const k of Object.keys(DEFAULT_ARENA_ITEMS)) {
              if (typeof parsed[k] === 'boolean') arenaItems[k] = parsed[k];
            }
          }
        } catch (err) {}
      }

      const loadBool = (k) => ((global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref(k) : localStorage.getItem('sa_' + k)) === '1';
      achievements.score3k = loadBool('ach_3k');
      achievements.kills10 = loadBool('ach_k10');
      achievements.royale = loadBool('ach_royale');
    } catch (e) {}
  }

  function savePref(k, v) {
    try {
      localStorage.setItem('sa_' + k, String(v));
      if (global.AndroidBridge && global.AndroidBridge.savePref) global.AndroidBridge.savePref(k, String(v));
    } catch (e) {}
  }

  function getPelletTarget() {
    const base = graphicsMode === 'high' ? PELLET_TARGET_COUNT_HIGH
      : (graphicsMode === 'smooth' ? PELLET_TARGET_COUNT_SMOOTH
      : (graphicsMode === 'smart' ? PELLET_TARGET_COUNT_SMART : PELLET_TARGET_COUNT_LOW));
    const mult = baseArenaRadius >= 2200 ? 1.3 : (baseArenaRadius <= 1300 ? 0.75 : 1.0);
    return Math.round(base * mult);
  }

  function getGfxKey(mode) {
    if (mode === 'high') return 'gfxHigh';
    if (mode === 'smooth') return 'gfxSmooth';
    if (mode === 'low') return 'gfxLow';
    return 'gfxSmart';
  }

  function applyGraphicsMode() {
    if (engine) engine.setGraphicsMode(graphicsMode);
    if (previewEngine) previewEngine.setGraphicsMode(graphicsMode);
    if (modalPreviewEngine) modalPreviewEngine.setGraphicsMode(graphicsMode);
    const k = getGfxKey(graphicsMode);
    const lbl = document.getElementById('gfxBtnLabel');
    if (lbl && global.I18N) {
      lbl.setAttribute('data-i18n', k);
      lbl.textContent = global.I18N.t(k);
    }
    const sub = document.getElementById('lobbyGfxSub');
    if (sub && global.I18N) {
      sub.setAttribute('data-i18n', k);
      sub.textContent = global.I18N.t(k);
    }
    document.querySelectorAll('.ig-gfx-btn, .lobby-gfx-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-gfx') === graphicsMode);
    });
  }

  function applyTheme() {
    document.body.classList.toggle('light-theme', !darkMode);
    if (engine) engine.setDarkMode(darkMode);
    if (previewEngine) previewEngine.setDarkMode(darkMode);
    if (modalPreviewEngine) modalPreviewEngine.setDarkMode(darkMode);
    const themeLabel = document.getElementById('themeBtnLabel');
    if (themeLabel && global.I18N) {
      themeLabel.setAttribute('data-i18n', darkMode ? 'themeDark' : 'themeLight');
      themeLabel.textContent = global.I18N.t(darkMode ? 'themeDark' : 'themeLight');
    }
    const igThemeBtn = document.getElementById('igThemeBtn');
    if (igThemeBtn && global.I18N) {
      igThemeBtn.textContent = global.I18N.t(darkMode ? 'themeDark' : 'themeLight');
    }
  }

  function updateLobbySummaries() {
    const bestEl = document.getElementById('lobbyBestScoreVal');
    if (bestEl) bestEl.textContent = bestScore;

    const skinObj = SKINS.find(s => s.id === selectedSkin) || SKINS[0];
    const skinSub = document.getElementById('lobbySkinSub');
    if (skinSub && global.I18N) skinSub.textContent = global.I18N.t(skinObj.nameKey);
    const previewName = document.getElementById('previewSkinName');
    if (previewName && global.I18N) previewName.textContent = global.I18N.t(skinObj.nameKey);
    const modalPreviewName = document.getElementById('modalPreviewSkinName');
    if (modalPreviewName && global.I18N) modalPreviewName.textContent = global.I18N.t(skinObj.nameKey);

    const botsSub = document.getElementById('lobbyBotsSub');
    if (botsSub && global.I18N) {
      const diffKey = difficulty === 'hard' ? 'diffHard' : (difficulty === 'easy' ? 'diffEasy' : 'diffNormal');
      botsSub.textContent = `${botCount} • ${global.I18N.t(diffKey)}`;
    }

    const modeObj = GAME_MODES.find(m => m.id === selectedMode) || GAME_MODES[0];
    const modeSub = document.getElementById('lobbyModeSub');
    if (modeSub && global.I18N) modeSub.textContent = global.I18N.t(modeObj.nameKey);

    const arenaSub = document.getElementById('lobbyArenaSub');
    if (arenaSub && global.I18N) {
      const sKey = selectedArenaSize <= 1300 ? 'sizeSmall' : (selectedArenaSize >= 2200 ? 'sizeLarge' : 'sizeMedium');
      const tKey = 'theme' + selectedArenaTheme.charAt(0).toUpperCase() + selectedArenaTheme.slice(1);
      arenaSub.textContent = `${global.I18N.t(sKey)} • ${global.I18N.t(tKey)}`;
    }

    const badgesRow = document.getElementById('lobbyBadgesRow');
    if (badgesRow && global.I18N) {
      badgesRow.innerHTML = [
        { ok: achievements.score3k, key: 'achScore3k' },
        { ok: achievements.kills10, key: 'achKills10' },
        { ok: achievements.royale, key: 'achRoyale' }
      ].map(b => `<span class="ach-badge ${b.ok ? '' : 'locked'}">${global.I18N.t(b.key)}</span>`).join('');
    }
  }

  function spawnPellet(x, z, value, color) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * (currentArenaRadius - 45);
    const px = x !== undefined ? x : Math.cos(angle) * dist;
    const pz = z !== undefined ? z : Math.sin(angle) * dist;
    const val = value || (Math.random() < 0.12 ? 25 : 10);
    const col = color || PELLET_COLORS[Math.floor(Math.random() * PELLET_COLORS.length)];
    pellets.push({
      x: px, z: pz, value: val,
      radius: val > 18 ? 10.5 : 6.2,
      color: col,
      phase: Math.random() * Math.PI * 2
    });
  }

  function spawnPowerup() {
    const enabled = POWERUP_TYPES.filter(t => arenaItems[t] !== false);
    if (enabled.length === 0) return;
    const angle = Math.random() * Math.PI * 2;
    const dist = (0.15 + Math.random() * 0.72) * currentArenaRadius;
    const type = enabled[Math.floor(Math.random() * enabled.length)];
    powerups.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      type
    });
  }

  function spawnParticles(x, y, z, color, count) {
    if (graphicsMode === 'low') return;
    const cap = graphicsMode === 'smart' ? 120 : 260;
    const n = graphicsMode === 'smart' ? Math.max(1, Math.ceil(count * 0.5)) : count;
    for (let i = 0; i < n; i++) {
      if (particles.length > cap) particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      particles.push({
        x, y, z,
        vx: Math.cos(ang) * spd, vy: 30 + Math.random() * 90, vz: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 4.5, color,
        life: 0.45 + Math.random() * 0.35, maxLife: 0.8
      });
    }
  }

  function findSafeSpawn() {
    for (let attempt = 0; attempt < 30; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (currentArenaRadius * 0.68);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      let safe = true;
      for (const s of snakes) {
        if (!s.alive) continue;
        for (let i = 0; i < s.segments.length; i += 2) {
          if (Math.hypot(s.segments[i].x - x, s.segments[i].z - z) < 300) { safe = false; break; }
        }
        if (!safe) break;
      }
      if (safe) return { x, z };
    }
    return { x: (Math.random() - 0.5) * 550, z: (Math.random() - 0.5) * 550 };
  }

  function spawnBot(idx) {
    const pos = findSafeSpawn();
    const name = BOT_NAMES[idx % BOT_NAMES.length];
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)].id;
    return new Snake({
      id: 'bot_' + idx + '_' + Math.random().toString(36).slice(2, 5),
      name, skinId: skin, isBot: true, x: pos.x, z: pos.z,
      score: 80 + Math.floor(Math.random() * 240),
      spawnShield: 2.0
    });
  }

  function updatePingHudVisibility() {
    const pingStat = document.getElementById('hudPingStat');
    if (!pingStat) return;
    pingStat.classList.toggle('hidden', global.Network.getRole() !== 'client');
  }

  function updatePingDisplay(ms) {
    const valEl = document.getElementById('hudPingVal');
    if (!valEl) return;
    valEl.textContent = ms > 0 ? `${ms}ms` : '-';
    valEl.classList.remove('ping-good', 'ping-mid', 'ping-bad');
    if (ms <= 0 || ms < 60) valEl.classList.add('ping-good');
    else if (ms < 130) valEl.classList.add('ping-mid');
    else valEl.classList.add('ping-bad');
  }

  function startSoloMatch() {
    global.Network.setSolo();
    playerId = 'local_player';
    initWorld(false);
    updatePingHudVisibility();
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    const myLoopId = ++activeLoopId;
    requestAnimationFrame((t) => loop(t, myLoopId));
  }

  function startHostMatch() {
    playerId = global.Network.getMyId();
    initWorld(true);
    updatePingHudVisibility();
    global.Network.broadcastMatchStart({ arenaRadius: currentArenaRadius, baseRadius: baseArenaRadius, mode: selectedMode, theme: selectedArenaTheme, items: arenaItems, forceReset: true });
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    const myLoopId = ++activeLoopId;
    requestAnimationFrame((t) => loop(t, myLoopId));
  }

  function startClientMatch(cfg) {
    playerId = global.Network.getMyId();
    if (cfg) {
      if (cfg.baseRadius) baseArenaRadius = cfg.baseRadius;
      if (cfg.arenaRadius) currentArenaRadius = cfg.arenaRadius;
      if (cfg.mode) selectedMode = cfg.mode;
      if (cfg.theme) selectedArenaTheme = cfg.theme;
      if (cfg.items && typeof cfg.items === 'object') {
        arenaItems = { ...DEFAULT_ARENA_ITEMS, ...cfg.items };
      }
    }
    snakes = []; pellets = []; powerups = []; particles = [];
    initArenaProps();
    isSpectating = false;
    hasShownEndModal = false;
    document.getElementById('spectateBar')?.classList.add('hidden');
    updatePingHudVisibility();
    updateModeHudVisibility();
    updatePingDisplay(global.Network.getPingMs());
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    const myLoopId = ++activeLoopId;
    requestAnimationFrame((t) => loop(t, myLoopId));
  }

  function initArenaProps() {
    boostPads = [];
    portals = [];
    hazards = [];
    vortex = null;
    vortexCooldown = 16;
    goldenCoreTimer = 15;
    crownPickup = null;
    crownHolderId = null;

    const r = baseArenaRadius;
    if (arenaItems.boostPads !== false) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        boostPads.push({ x: Math.cos(a) * r * 0.42, z: Math.sin(a) * r * 0.42 });
      }
    }
    if (arenaItems.portals !== false) {
      portals = [
        { x: r * 0.54, z: 0 },
        { x: -r * 0.54, z: 0 }
      ];
    }
    if (arenaItems.hazards !== false) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.8;
        hazards.push({ x: Math.cos(a) * r * 0.62, z: Math.sin(a) * r * 0.62 });
      }
    }
    if (selectedMode === 'crown') {
      crownPickup = { x: 0, z: 0 };
    }
  }

  function initWorld(includePeers) {
    baseArenaRadius = selectedArenaSize;
    currentArenaRadius = selectedArenaSize;
    snakes = []; pellets = []; powerups = []; particles = [];
    blitzRespawnQueue = [];
    spectateIdx = 0;
    isSpectating = false;
    hasShownEndModal = false;
    document.getElementById('spectateBar')?.classList.add('hidden');
    matchTimer = selectedMode === 'blitz' ? 180 : 0;
    initArenaProps();

    const playerName = getPlayerName();
    savePref('player_name', playerName);
    savePref('skin', selectedSkin);

    let teamCounter = 0;
    const nextTeam = () => selectedMode === 'teams' ? ((teamCounter++ % 2 === 0) ? 'cyan' : 'pink') : null;

    const pPos = findSafeSpawn();
    snakes.push(new Snake({
      id: playerId, name: playerName, skinId: selectedSkin,
      eyeStyle: selectedEye, trailStyle: selectedTrail, team: nextTeam(),
      isBot: false, x: pPos.x, z: pPos.z, score: 120, spawnShield: 3.0
    }));

    if (includePeers) {
      global.Network.getConnectedPeers().forEach(p => {
        const pos = findSafeSpawn();
        snakes.push(new Snake({
          id: p.id, name: p.name, skinId: p.skin || 'neon',
          eyeStyle: p.eye || 'normal', trailStyle: p.trail || 'spark', team: nextTeam(),
          isBot: false, isRemote: true, x: pos.x, z: pos.z, score: 120, spawnShield: 3.0
        }));
      });
    }

    for (let i = 0; i < botCount; i++) {
      const b = spawnBot(i);
      b.team = nextTeam();
      snakes.push(b);
    }

    if (selectedMode === 'juggernaut' && snakes.length > 0) {
      const bossIdx = Math.floor(Math.random() * snakes.length);
      snakes[bossIdx].score = 1400;
      snakes[bossIdx].updateRadius();
    }

    for (let i = 0; i < getPelletTarget(); i++) spawnPellet();
    if (selectedMode !== 'hardcore') {
      for (let i = 0; i < POWERUP_TARGET_COUNT; i++) spawnPowerup();
    }
    updateModeHudVisibility();
  }

  function updateModeHudVisibility() {
    document.getElementById('hudTimerStat')?.classList.toggle('hidden', selectedMode !== 'blitz');
    document.getElementById('hudTeamBar')?.classList.toggle('hidden', selectedMode !== 'teams');
  }

  function getPlayerName() {
    const el = document.getElementById('playerNameInput');
    const val = el ? el.value.trim() : '';
    return val || (global.I18N.getLang() === 'ar' ? 'بطل_الساحة' : 'ApexPlayer');
  }

  function updateBotAI(bot, dt) {
    bot.aiTimer -= dt;
    const head = bot.segments[0];
    if (Math.hypot(head.x, head.z) > currentArenaRadius - 190) {
      bot.targetAngle = Math.atan2(-head.z, -head.x);
      bot.boosting = false;
      return;
    }

    let dangerX = 0, dangerZ = 0, dangerFound = false;
    const scanDist = difficulty === 'hard' ? 185 : (difficulty === 'normal' ? 140 : 95);
    for (let i = 0; i < snakes.length; i++) {
      const other = snakes[i];
      if (!other.alive || other.id === bot.id) continue;
      for (let j = 0; j < other.segments.length; j += 2) {
        const seg = other.segments[j];
        const dx = seg.x - head.x, dz = seg.z - head.z;
        const d = Math.hypot(dx, dz);
        if (d < scanDist) {
          dangerX -= dx / (d + 1);
          dangerZ -= dz / (d + 1);
          dangerFound = true;
        }
      }
    }
    if (dangerFound) {
      bot.targetAngle = Math.atan2(dangerZ, dangerX);
      bot.boosting = difficulty === 'hard' && bot.score > 220;
      return;
    }

    if (bot.aiTimer <= 0) {
      bot.aiTimer = 0.22 + Math.random() * 0.25;
      let bestP = null, bestScore = -Infinity;
      for (let i = 0; i < pellets.length; i += 2) {
        const p = pellets[i];
        const d = Math.hypot(p.x - head.x, p.z - head.z);
        if (d > 420) continue;
        const sc = (p.value * 8) - d;
        if (sc > bestScore) { bestScore = sc; bestP = p; }
      }
      if (bestP) {
        bot.targetAngle = Math.atan2(bestP.z - head.z, bestP.x - head.x);
        bot.boosting = (bestP.value >= 25 && bot.score > 180 && difficulty !== 'easy');
      } else {
        bot.targetAngle += bot.aiTurnBias * 0.6;
        bot.boosting = false;
      }
    }
  }

  function stepSimulation(dt) {
    const role = global.Network.getRole();
    if (role === 'client') {
      clientInputTimer += dt;
      if (global.Controls.inputState.hasAngle && clientInputTimer >= 0.032) {
        const curAng = global.Controls.inputState.angle;
        const curBst = !!global.Controls.inputState.boosting;
        const angChanged = lastSentAngle === null || Math.abs(Math.atan2(Math.sin(curAng - lastSentAngle), Math.cos(curAng - lastSentAngle))) > 0.025;
        if (angChanged || curBst !== lastSentBoost || clientInputTimer >= 0.14) {
          clientInputTimer = 0;
          lastSentAngle = curAng;
          lastSentBoost = curBst;
          global.Network.sendInput(curAng, curBst);
        }
      }

      // Smooth 60fps client-side prediction & dead-reckoning for local-like multiplayer
      for (let i = 0; i < snakes.length; i++) {
        const s = snakes[i];
        if (!s.alive) continue;
        if (s.spawnShield > 0) s.spawnShield = Math.max(0, s.spawnShield - dt);
        if (s.buffSpeed > 0) s.buffSpeed = Math.max(0, s.buffSpeed - dt);
        if (s.buffDouble > 0) s.buffDouble = Math.max(0, s.buffDouble - dt);
        if (s.buffMagnet > 0) s.buffMagnet = Math.max(0, s.buffMagnet - dt);
        if (s.buffGhost > 0) s.buffGhost = Math.max(0, s.buffGhost - dt);
        if (s.buffFrozen > 0) s.buffFrozen = Math.max(0, s.buffFrozen - dt);
        if (s.signalTimer > 0) s.signalTimer = Math.max(0, s.signalTimer - dt);

        if (s.id === playerId) {
          if (global.Controls.inputState.hasAngle) s.targetAngle = global.Controls.inputState.angle;
          s.boosting = selectedMode !== 'hardcore' && global.Controls.inputState.boosting && s.score > 130;
          if (s.boosting || s.buffSpeed > 0) global.SoundFX.startBoost();
          else global.SoundFX.stopBoost();
        }

        let diff = s.targetAngle - s.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = Math.max(selectedMode === 'hardcore' ? 4.0 : 3.2, 5.4 - s.radius * 0.065) * dt;
        s.angle = Math.abs(diff) <= maxTurn ? s.targetAngle : s.angle + Math.sign(diff) * maxTurn;

        const canBoost = selectedMode !== 'hardcore' && s.boosting && s.score > 130;
        let speed = s.buffSpeed > 0 ? HYPER_SPEED : (canBoost ? BOOST_SPEED : BASE_SPEED);
        if (s.buffFrozen > 0) speed *= 0.6;
        const head = s.segments[0];
        head.x += Math.cos(s.angle) * speed * dt;
        head.z += Math.sin(s.angle) * speed * dt;

        if (s.netPos) {
          s.netAge = Math.min(0.16, s.netAge + dt);
          const predX = s.netPos.x + Math.cos(s.netAngle) * s.netSpeed * s.netAge;
          const predZ = s.netPos.z + Math.sin(s.netAngle) * s.netSpeed * s.netAge;
          const dx = predX - head.x;
          const dz = predZ - head.z;
          const err = Math.hypot(dx, dz);
          if (err > 180) {
            head.x = predX;
            head.z = predZ;
          } else if (err > 2.5) {
            const corr = 1 - Math.exp((s.id === playerId ? -7 : -12) * dt);
            head.x += dx * corr;
            head.z += dz * corr;
          }
        }

        for (let k = 1; k < s.segments.length; k++) {
          const prev = s.segments[k - 1];
          const curr = s.segments[k];
          const dx = prev.x - curr.x, dz = prev.z - curr.z;
          const d = Math.hypot(dx, dz);
          if (d > SEG_SPACING) {
            const move = d - SEG_SPACING;
            curr.x += (dx / d) * move;
            curr.z += (dz / d) * move;
          }
        }

        const targetLen = s.desiredLen || s.getDesiredLength();
        while (s.segments.length < targetLen) {
          const last = s.segments[s.segments.length - 1];
          s.segments.push({ x: last.x, z: last.z });
        }
        while (s.segments.length > targetLen && s.segments.length > 10) s.segments.pop();

        if (s.id === playerId) {
          const eatDist = s.radius + 14;
          for (let pIdx = pellets.length - 1; pIdx >= 0; pIdx--) {
            const p = pellets[pIdx];
            if (Math.hypot(head.x - p.x, head.z - p.z) < eatDist) {
              global.SoundFX.playEat(p.value >= 20);
              spawnParticles(p.x, 10, p.z, p.color, 4);
              pellets.splice(pIdx, 1);
            }
          }
        }
      }

      updateParticles(dt);
      return;
    }

    if (selectedMode === 'royale') {
      currentArenaRadius = Math.max(420, currentArenaRadius - 14 * dt);
    }
    if (selectedMode === 'blitz') {
      matchTimer = Math.max(0, matchTimer - dt);
      for (let q = blitzRespawnQueue.length - 1; q >= 0; q--) {
        blitzRespawnQueue[q].t -= dt;
        if (blitzRespawnQueue[q].t <= 0) {
          const item = blitzRespawnQueue.splice(q, 1)[0];
          const pos = findSafeSpawn();
          const fresh = new Snake({
            id: item.id, name: item.name, skinId: item.skinId,
            eyeStyle: item.eyeStyle, trailStyle: item.trailStyle, team: item.team,
            isBot: item.isBot, isRemote: item.isRemote, x: pos.x, z: pos.z, score: 120, spawnShield: 3.0
          });
          fresh.kills = item.kills || 0;
          const idx = snakes.findIndex(x => x.id === item.id);
          if (idx >= 0) snakes[idx] = fresh;
          else snakes.push(fresh);
          if (item.id === playerId) document.getElementById('gameOverModal')?.classList.add('hidden');
        }
      }
      if (matchTimer <= 0) {
        endTimedOrRoyaleMatch('timeUp');
        return;
      }
    }

    if (arenaItems.goldenCore !== false) {
      goldenCoreTimer -= dt;
      if (goldenCoreTimer <= 0) {
        goldenCoreTimer = 24;
        spawnPellet((Math.random() - 0.5) * 140, (Math.random() - 0.5) * 140, 50, [1.0, 0.85, 0.12]);
      }
    }

    if (vortex) {
      vortex.life -= dt;
      for (let pIdx = 0; pIdx < pellets.length; pIdx++) {
        const p = pellets[pIdx];
        const dx = vortex.x - p.x, dz = vortex.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 350 && d > 8) {
          p.x += (dx / d) * 165 * dt;
          p.z += (dz / d) * 165 * dt;
        }
      }
      if (vortex.life <= 0) vortex = null;
    } else if (arenaItems.vortex !== false) {
      vortexCooldown -= dt;
      if (vortexCooldown <= 0) {
        vortexCooldown = 36;
        const a = Math.random() * Math.PI * 2;
        const dist = Math.random() * currentArenaRadius * 0.55;
        vortex = { x: Math.cos(a) * dist, z: Math.sin(a) * dist, life: 8.0 };
      }
    }

    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;

      if (s.spawnShield > 0) s.spawnShield = Math.max(0, s.spawnShield - dt);
      if (s.buffSpeed > 0) s.buffSpeed = Math.max(0, s.buffSpeed - dt);
      if (s.buffDouble > 0) s.buffDouble = Math.max(0, s.buffDouble - dt);
      if (s.buffMagnet > 0) s.buffMagnet = Math.max(0, s.buffMagnet - dt);
      if (s.buffGhost > 0) s.buffGhost = Math.max(0, s.buffGhost - dt);
      if (s.buffFrozen > 0) s.buffFrozen = Math.max(0, s.buffFrozen - dt);
      if (s.warpCooldown > 0) s.warpCooldown = Math.max(0, s.warpCooldown - dt);
      if (s.hazardCooldown > 0) s.hazardCooldown = Math.max(0, s.hazardCooldown - dt);
      if (s.streakTimer > 0) { s.streakTimer -= dt; if (s.streakTimer <= 0) s.streakCount = 0; }
      if (s.signalTimer > 0) s.signalTimer = Math.max(0, s.signalTimer - dt);

      if (selectedMode === 'crown' && crownHolderId === s.id) {
        s.score += 18 * dt;
      }

      if (s.id === playerId) {
        if (global.Controls.inputState.hasAngle) s.targetAngle = global.Controls.inputState.angle;
        s.boosting = selectedMode !== 'hardcore' && global.Controls.inputState.boosting && s.score > 130;
      } else if (s.isBot) {
        updateBotAI(s, dt);
      }

      let diff = s.targetAngle - s.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = Math.max(selectedMode === 'hardcore' ? 4.0 : 3.2, 5.4 - s.radius * 0.065) * dt;
      s.angle = Math.abs(diff) <= maxTurn ? s.targetAngle : s.angle + Math.sign(diff) * maxTurn;

      const canBoost = selectedMode !== 'hardcore' && s.boosting && s.score > 130;
      if (s.id === playerId) {
        if (canBoost || s.buffSpeed > 0) global.SoundFX.startBoost();
        else global.SoundFX.stopBoost();
      }

      let speed = s.buffSpeed > 0 ? HYPER_SPEED : (canBoost ? BOOST_SPEED : BASE_SPEED);
      if (s.buffFrozen > 0) speed *= 0.6;
      const head = s.segments[0];
      head.x += Math.cos(s.angle) * speed * dt;
      head.z += Math.sin(s.angle) * speed * dt;

      if (canBoost && s.buffSpeed <= 0) {
        s.score = Math.max(100, s.score - 24 * dt);
        s.boostDropAccum += dt;
        if (s.boostDropAccum > 0.22) {
          s.boostDropAccum = 0;
          const tail = s.segments[s.segments.length - 1];
          const trObj = TRAIL_STYLES.find(t => t.id === s.trailStyle);
          const trCol = (trObj && trObj.color) ? trObj.color : s.getSegmentColor(0, 0);
          spawnPellet(tail.x, tail.z, 8, trCol);
          if (particles.length < 55) spawnParticles(tail.x, 8, tail.z, trCol, 1);
        }
      }

      for (let k = 1; k < s.segments.length; k++) {
        const prev = s.segments[k - 1];
        const curr = s.segments[k];
        const dx = prev.x - curr.x, dz = prev.z - curr.z;
        const d = Math.hypot(dx, dz);
        if (d > SEG_SPACING) {
          const move = d - SEG_SPACING;
          curr.x += (dx / d) * move;
          curr.z += (dz / d) * move;
        }
      }

      const desiredLen = s.getDesiredLength();
      while (s.segments.length < desiredLen) {
        const last = s.segments[s.segments.length - 1];
        s.segments.push({ x: last.x, z: last.z });
      }
      while (s.segments.length > desiredLen && s.segments.length > 10) s.segments.pop();
      s.updateRadius();

      const magnetRadius = s.buffMagnet > 0 ? 190 : 0;
      const eatDist = s.radius + 14;
      for (let pIdx = pellets.length - 1; pIdx >= 0; pIdx--) {
        const p = pellets[pIdx];
        const dx = head.x - p.x, dz = head.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (magnetRadius > 0 && dist < magnetRadius && dist > 1) {
          p.x += (dx / dist) * 380 * dt;
          p.z += (dz / dist) * 380 * dt;
        }
        if (dist < eatDist) {
          const mult = s.buffDouble > 0 ? 2 : 1;
          s.score += p.value * mult;
          if (s.id === playerId) global.SoundFX.playEat(p.value >= 20);
          spawnParticles(p.x, 10, p.z, p.color, 4);
          pellets.splice(pIdx, 1);
        }
      }

      for (let pwIdx = powerups.length - 1; pwIdx >= 0; pwIdx--) {
        const pw = powerups[pwIdx];
        if (Math.hypot(head.x - pw.x, head.z - pw.z) < s.radius + 20) {
          if (pw.type === 'speed') s.buffSpeed = 8.0;
          else if (pw.type === 'double') s.buffDouble = 10.0;
          else if (pw.type === 'magnet') s.buffMagnet = 8.0;
          else if (pw.type === 'ghost') s.buffGhost = 4.5;
          else if (pw.type === 'frost') {
            for (const other of snakes) {
              if (other.alive && other.id !== s.id && Math.hypot(other.segments[0].x - head.x, other.segments[0].z - head.z) < 340) {
                other.buffFrozen = 3.5;
              }
            }
          }
          if (s.id === playerId) { global.SoundFX.playPowerup(); if (navigator.vibrate) navigator.vibrate(15); }
          spawnParticles(pw.x, 16, pw.z, [1, 0.85, 0.2], 12);
          powerups.splice(pwIdx, 1);
        }
      }

      // Boost Pads
      for (const bp of boostPads) {
        if (Math.hypot(head.x - bp.x, head.z - bp.z) < 36) {
          s.buffSpeed = Math.max(s.buffSpeed, 2.2);
        }
      }

      // Warp Portals
      if (s.warpCooldown <= 0 && portals.length === 2) {
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const p = portals[pIdx];
          if (Math.hypot(head.x - p.x, head.z - p.z) < 34) {
            const dest = portals[1 - pIdx];
            const dx = dest.x - head.x, dz = dest.z - head.z;
            for (const seg of s.segments) { seg.x += dx; seg.z += dz; }
            s.warpCooldown = 2.5;
            s.spawnShield = Math.max(s.spawnShield, 1.0);
            spawnParticles(dest.x, 15, dest.z, [0.2, 0.85, 1.0], 14);
            break;
          }
        }
      }

      // Hazard Orbs
      if (s.hazardCooldown <= 0 && s.spawnShield <= 0) {
        for (const hz of hazards) {
          if (Math.hypot(head.x - hz.x, head.z - hz.z) < s.radius + 17) {
            s.hazardCooldown = 2.5;
            const lost = Math.max(20, Math.floor(s.score * 0.15));
            s.score = Math.max(100, s.score - lost);
            spawnParticles(head.x, 15, head.z, [1.0, 0.15, 0.25], 12);
            if (s.id === playerId && engine) engine.triggerShake(5);
            break;
          }
        }
      }

      // Crown Pickup
      if (selectedMode === 'crown' && crownPickup) {
        if (Math.hypot(head.x - crownPickup.x, head.z - crownPickup.z) < s.radius + 22) {
          crownHolderId = s.id;
          crownPickup = null;
          if (s.id === playerId) global.SoundFX.playPowerup();
        }
      }
    }

    while (pellets.length < getPelletTarget()) spawnPellet();
    if (selectedMode !== 'hardcore') while (powerups.length < POWERUP_TARGET_COUNT) spawnPowerup();

    // Soft Body Repulsion: gently push overlapping body/tail segments apart so trapped tails slide inward
    for (let i = 0; i < snakes.length; i++) {
      const a = snakes[i];
      if (!a.alive || a.spawnShield > 0) continue;
      for (let j = i + 1; j < snakes.length; j++) {
        const b = snakes[j];
        if (!b.alive || b.spawnShield > 0) continue;
        const minSep = (a.radius + b.radius) * 0.78;
        const aWeight = b.score > a.score * 1.25 ? 0.85 : (a.score > b.score * 1.25 ? 0.15 : 0.5);
        const bWeight = 1.0 - aWeight;

        for (let k = 1; k < a.segments.length; k++) {
          const sa = a.segments[k];
          for (let m = 1; m < b.segments.length; m += 2) {
            const sb = b.segments[m];
            const dx = sa.x - sb.x;
            const dz = sa.z - sb.z;
            if (Math.abs(dx) > minSep || Math.abs(dz) > minSep) continue;
            const d = Math.hypot(dx, dz);
            if (d < minSep && d > 0.01) {
              const push = Math.min(4.5, (minSep - d) * 0.45);
              const nx = dx / d, nz = dz / d;
              sa.x += nx * push * aWeight;
              sa.z += nz * push * aWeight;
              sb.x -= nx * push * bWeight;
              sb.z -= nz * push * bWeight;
            }
          }
        }
      }
    }

    // Re-enforce segment spacing after soft push so bodies stay smooth
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;
      for (let k = 1; k < s.segments.length; k++) {
        const prev = s.segments[k - 1];
        const curr = s.segments[k];
        const dx = prev.x - curr.x, dz = prev.z - curr.z;
        const d = Math.hypot(dx, dz);
        if (d > SEG_SPACING) {
          const move = d - SEG_SPACING;
          curr.x += (dx / d) * move;
          curr.z += (dz / d) * move;
        }
      }
    }

    const pendingDeaths = [];
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;
      const head = s.segments[0];
      const distFromCenter = Math.hypot(head.x, head.z);

      if (distFromCenter > currentArenaRadius - s.radius * 0.4) {
        if (s.spawnShield > 0) {
          // Gentle boundary bounce during 3s spawn shield
          const safeR = currentArenaRadius - s.radius * 1.5;
          head.x = (head.x / distFromCenter) * safeR;
          head.z = (head.z / distFromCenter) * safeR;
          s.targetAngle = Math.atan2(-head.z, -head.x);
          s.angle = s.targetAngle;
        } else {
          pendingDeaths.push({ victim: s, killer: null, hitWall: true });
          continue;
        }
      }

      if (s.spawnShield > 0) continue;

      for (let j = 0; j < snakes.length; j++) {
        if (i === j) continue;
        const other = snakes[j];
        if (!other.alive || other.spawnShield > 0 || s.buffGhost > 0 || other.buffGhost > 0) continue;
        if (selectedMode === 'teams' && s.team && other.team && s.team === other.team) continue;

        const oLen = other.segments.length;
        let hitBody = false;
        for (let segIdx = 1; segIdx < oLen; segIdx++) {
          const seg = other.segments[segIdx];
          const taper = segIdx > oLen - 5 ? 0.62 + 0.38 * ((oLen - segIdx) / 5) : 1.0;
          const bodyHitDist = s.radius * 0.58 + (other.radius * taper) * 0.65;
          if (Math.hypot(head.x - seg.x, head.z - seg.z) < bodyHitDist) {
            hitBody = true;
            break;
          }
        }
        if (hitBody) {
          pendingDeaths.push({ victim: s, killer: other, hitWall: false });
          break;
        }

        // Head-to-head check: larger snake wins; equal size favors the snake further ahead
        const oHead = other.segments[0];
        const headDist = Math.hypot(head.x - oHead.x, head.z - oHead.z);
        if (headDist < (s.radius * 0.55 + other.radius * 0.55)) {
          if (s.score < other.score * 0.92) {
            pendingDeaths.push({ victim: s, killer: other, hitWall: false });
            break;
          } else if (Math.abs(s.score - other.score) <= other.score * 0.08) {
            const dx = oHead.x - head.x, dz = oHead.z - head.z;
            const sFwd = Math.cos(s.angle) * dx + Math.sin(s.angle) * dz;
            const oFwd = Math.cos(other.angle) * (-dx) + Math.sin(other.angle) * (-dz);
            if (sFwd > oFwd) {
              pendingDeaths.push({ victim: s, killer: other, hitWall: false });
              break;
            }
          }
        }
      }
    }

    for (const d of pendingDeaths) {
      if (d.victim.alive) killSnake(d.victim, d.killer, d.hitWall);
    }

    for (let i = 0; i < snakes.length; i++) {
      if (!snakes[i].alive && snakes[i].isBot && selectedMode !== 'royale' && selectedMode !== 'blitz') {
        const b = spawnBot(i);
        b.team = snakes[i].team || null;
        snakes[i] = b;
      }
    }

    let top = null;
    let aliveCount = 0;
    for (const s of snakes) {
      if (s.alive) {
        aliveCount++;
        if (!top || s.score > top.score) top = s;
      }
    }
    leaderId = selectedMode === 'crown' && crownHolderId ? crownHolderId : (top ? top.id : null);
    if (selectedMode === 'royale' && snakes.length > 1 && aliveCount <= 1) {
      const winner = snakes.find(s => s.alive);
      if (winner && winner.id === playerId) {
        achievements.royale = true;
        savePref('ach_royale', '1');
        updateLobbySummaries();
      }
      endTimedOrRoyaleMatch('royaleWin');
      return;
    }
    updateParticles(dt);

    if (role === 'host') {
      netSyncTimer += dt;
      if (netSyncTimer >= 0.05) {
        netSyncTimer = 0;
        broadcastWorldState();
      }
    }
  }

  function buildStandings() {
    return [...snakes].sort((a, b) => (b.score - a.score) || (b.kills - a.kills)).map((s, idx) => ({
      rank: idx + 1,
      id: s.id,
      name: s.name,
      score: Math.floor(s.score),
      kills: s.kills || 0,
      len: s.segments.length,
      team: s.team || null
    }));
  }

  function endTimedOrRoyaleMatch(titleKey) {
    paused = true;
    const standings = buildStandings();
    const me = snakes.find(s => s.id === playerId);
    const finalScore = me ? Math.floor(me.score) : 0;
    if (finalScore > bestScore) { bestScore = finalScore; savePref('best_score', bestScore); updateLobbySummaries(); }
    if (global.Network.getRole() === 'host') {
      global.Network.broadcastMatchEnd({ titleKey, standings });
    }
    showGameOver(finalScore, null, false, titleKey, standings);
  }

  function killSnake(victim, killer, hitWall) {
    victim.alive = false;
    const head = victim.segments[0];
    spawnParticles(head.x, 15, head.z, victim.getSegmentColor(0, 0), 18);

    for (let i = 0; i < victim.segments.length; i += 2) {
      const seg = victim.segments[i];
      spawnPellet(seg.x + (Math.random() - 0.5) * 14, seg.z + (Math.random() - 0.5) * 14, 32, victim.getSegmentColor(i, 0));
    }

    if (selectedMode === 'crown' && crownHolderId === victim.id) {
      crownHolderId = null;
      crownPickup = { x: head.x, z: head.z };
    }

    if (killer) {
      killer.kills += 1;
      const juggBonus = (selectedMode === 'juggernaut' && victim.score >= 1200) ? 400 : 0;
      killer.score += (killer.buffDouble > 0 ? 100 : 50) + juggBonus;
      killer.streakCount = (killer.streakCount || 0) + 1;
      killer.streakTimer = 12.0;

      if (killer.id === playerId) {
        global.SoundFX.playKill();
        if (engine) engine.triggerShake(7);
        if (navigator.vibrate) navigator.vibrate(25);
        if (killer.kills >= 10 && !achievements.kills10) {
          achievements.kills10 = true; savePref('ach_k10', '1'); updateLobbySummaries();
        }
        if (killer.streakCount >= 2) {
          addKillFeed(killer.name, `${victim.name} (${killer.streakCount}x)`);
        } else {
          addKillFeed(killer.name, victim.name);
        }
      } else {
        addKillFeed(killer.name, victim.name);
      }
    }

    if (selectedMode === 'blitz') {
      blitzRespawnQueue.push({
        id: victim.id, name: victim.name, skinId: victim.skinId,
        eyeStyle: victim.eyeStyle, trailStyle: victim.trailStyle, team: victim.team,
        isBot: victim.isBot, isRemote: victim.isRemote, kills: victim.kills, t: 1.5
      });
    }

    if (global.Network.getRole() === 'host') {
      global.Network.broadcastKillEvent({
        victimId: victim.id,
        victimName: victim.name,
        victimScore: Math.floor(victim.score),
        killerName: killer ? killer.name : null,
        hitWall: !!hitWall
      });
      broadcastWorldState(true);
    }
    if (victim.id === playerId) {
      global.SoundFX.playDeath();
      if (engine) engine.triggerShake(9);
      if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
      const finalScore = Math.floor(victim.score);
      if (finalScore > bestScore) { bestScore = finalScore; savePref('best_score', bestScore); updateLobbySummaries(); }
      if (finalScore >= 3000 && !achievements.score3k) {
        achievements.score3k = true; savePref('ach_3k', '1'); updateLobbySummaries();
      }
      if (selectedMode !== 'blitz') {
        showGameOver(finalScore, killer ? killer.name : null, hitWall);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= 180 * dt;
      if (p.y < 2) p.y = 2;
    }
  }

  function sampleSegments(segments) {
    const n = segments.length;
    if (n <= 32) return segments.map(seg => [Math.round(seg.x), Math.round(seg.z)]);
    const out = [];
    const step = (n - 1) / 31;
    for (let i = 0; i < 31; i++) {
      const seg = segments[Math.floor(i * step)];
      out.push([Math.round(seg.x), Math.round(seg.z)]);
    }
    const last = segments[n - 1];
    out.push([Math.round(last.x), Math.round(last.z)]);
    return out;
  }

  function broadcastWorldState(forcePellets) {
    netSyncTick++;
    const compactSnakes = snakes.filter(s => s.alive).map(s => ({
      id: s.id, name: s.name, skinId: s.skinId, eye: s.eyeStyle, team: s.team,
      score: Math.floor(s.score), kills: s.kills,
      angle: Number(s.angle.toFixed(2)), radius: Number(s.radius.toFixed(1)),
      boosting: s.boosting, buffSpeed: Number(s.buffSpeed.toFixed(1)),
      buffDouble: Number(s.buffDouble.toFixed(1)), buffMagnet: Number(s.buffMagnet.toFixed(1)),
      buffGhost: Number(s.buffGhost.toFixed(1)), buffFrozen: Number(s.buffFrozen.toFixed(1)),
      sh: Number(s.spawnShield.toFixed(1)), sig: s.signalTimer > 0 ? s.signalText : '',
      len: s.segments.length, segs: sampleSegments(s.segments)
    }));
    const payload = {
      snakes: compactSnakes, leaderId,
      ar: Math.round(currentArenaRadius),
      mt: Math.round(matchTimer),
      vx: vortex ? [Math.round(vortex.x), Math.round(vortex.z)] : null,
      cp: crownPickup ? [Math.round(crownPickup.x), Math.round(crownPickup.z)] : null
    };
    if (forcePellets || netSyncTick % 4 === 1) {
      const megaPellets = pellets.filter(p => p.value >= 20);
      const normalPellets = pellets.filter(p => p.value < 20);
      payload.pellets = megaPellets.concat(normalPellets).slice(0, 220).map(p => [Math.round(p.x), Math.round(p.z), p.value, p.color]);
      payload.powerups = powerups.map(pw => [Math.round(pw.x), Math.round(pw.z), pw.type]);
    }
    global.Network.broadcastState(payload);
  }

  function expandSampledSegs(segs, targetLen) {
    if (!segs || segs.length === 0) return [];
    if (segs.length >= targetLen) return segs.map(pt => ({ x: pt[0], z: pt[1] }));
    const out = [];
    for (let i = 0; i < targetLen; i++) {
      const t = (i / Math.max(1, targetLen - 1)) * (segs.length - 1);
      const idx = Math.floor(t);
      const frac = t - idx;
      const a = segs[idx];
      const b = segs[Math.min(segs.length - 1, idx + 1)];
      out.push({ x: a[0] + (b[0] - a[0]) * frac, z: a[1] + (b[1] - a[1]) * frac });
    }
    return out;
  }

  function applyRemoteWorldState(msg) {
    if (!msg.snakes) return;
    const prevPlayer = snakes.find(s => s.id === playerId);
    const wasAlive = prevPlayer ? prevPlayer.alive : false;

    const existingMap = new Map();
    snakes.forEach(s => existingMap.set(s.id, s));

    const nextSnakes = msg.snakes.map(rs => {
      const existing = existingMap.get(rs.id);
      const rsSpeed = (rs.buffSpeed || 0) > 0 ? HYPER_SPEED : ((rs.boosting && rs.score > 130) ? BOOST_SPEED : BASE_SPEED);
      const rsLen = rs.len || rs.segs.length;
      if (existing) {
        existing.name = rs.name;
        if (existing.skinId !== rs.skinId) {
          existing.skinId = rs.skinId;
          existing.skin = SKINS.find(sk => sk.id === rs.skinId) || SKINS[0];
        }
        existing.score = rs.score;
        existing.kills = rs.kills || 0;
        existing.buffSpeed = rs.buffSpeed || 0;
        existing.buffDouble = rs.buffDouble || 0;
        existing.buffMagnet = rs.buffMagnet || 0;
        existing.buffGhost = rs.buffGhost || 0;
        existing.buffFrozen = rs.buffFrozen || 0;
        existing.eyeStyle = rs.eye || 'normal';
        existing.team = rs.team || null;
        if (rs.sig) { existing.signalText = rs.sig; existing.signalTimer = 1.2; }
        existing.spawnShield = rs.sh || 0;
        existing.radius = rs.radius || 14;
        existing.desiredLen = rsLen;
        existing.netPos = { x: rs.segs[0][0], z: rs.segs[0][1] };
        existing.netAngle = rs.angle;
        existing.netSpeed = rsSpeed;
        existing.netAge = 0;

        if (existing.id !== playerId) {
          existing.boosting = !!rs.boosting;
          existing.targetAngle = rs.angle;
        }
        if (Math.hypot(rs.segs[0][0] - existing.segments[0].x, rs.segs[0][1] - existing.segments[0].z) > 200) {
          existing.segments = expandSampledSegs(rs.segs, rsLen);
          existing.angle = rs.angle;
        }
        return existing;
      }

      const s = new Snake({
        id: rs.id, name: rs.name, skinId: rs.skinId,
        eyeStyle: rs.eye || 'normal', team: rs.team || null,
        x: rs.segs[0][0], z: rs.segs[0][1], score: rs.score, angle: rs.angle,
        spawnShield: rs.sh || 0
      });
      s.buffGhost = rs.buffGhost || 0;
      s.buffFrozen = rs.buffFrozen || 0;
      s.kills = rs.kills || 0;
      s.boosting = !!rs.boosting;
      s.buffSpeed = rs.buffSpeed || 0;
      s.buffDouble = rs.buffDouble || 0;
      s.buffMagnet = rs.buffMagnet || 0;
      s.radius = rs.radius || 14;
      s.desiredLen = rsLen;
      s.netPos = { x: rs.segs[0][0], z: rs.segs[0][1] };
      s.netAngle = rs.angle;
      s.netSpeed = rsSpeed;
      s.netAge = 0;
      s.segments = expandSampledSegs(rs.segs, rsLen);
      return s;
    });

    snakes = nextSnakes;

    if (msg.pellets) {
      pellets = msg.pellets.map(rp => ({
        x: rp[0], z: rp[1], value: rp[2],
        radius: rp[2] > 18 ? 10.5 : 6.2, color: rp[3], phase: (rp[0] + rp[1]) * 0.01
      }));
    }
    if (msg.powerups) {
      powerups = msg.powerups.map(pw => ({ x: pw[0], z: pw[1], type: pw[2] }));
    }
    leaderId = msg.leaderId;
    if (msg.ar) currentArenaRadius = msg.ar;
    if (msg.mt !== undefined) matchTimer = msg.mt;
    vortex = msg.vx ? { x: msg.vx[0], z: msg.vx[1], life: 1 } : null;
    crownPickup = msg.cp ? { x: msg.cp[0], z: msg.cp[1] } : null;

    const nowPlayer = snakes.find(s => s.id === playerId);
    if (wasAlive && !nowPlayer && running) {
      const goModal = document.getElementById('gameOverModal');
      if (goModal && goModal.classList.contains('hidden')) {
        global.SoundFX.playDeath();
        const finalScore = prevPlayer ? Math.floor(prevPlayer.score) : 0;
        if (finalScore > bestScore) { bestScore = finalScore; savePref('best_score', bestScore); updateLobbySummaries(); }
        showGameOver(finalScore, null, false);
      }
    }
  }

  function loop(now, loopId) {
    if (!running || (loopId !== undefined && loopId !== activeLoopId)) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!paused) stepSimulation(dt);

    let wallWarning = 0;
    const player = snakes.find(s => s.id === playerId && s.alive);
    if (player) {
      if (isSpectating) {
        isSpectating = false;
      }
      document.getElementById('spectateBar')?.classList.add('hidden');
      const head = player.segments[0];
      const zoom = 0.85 + Math.min(1.15, (player.radius - 11.5) * 0.065);
      engine.updateCamera(head.x, head.z, zoom, dt);
      const distWall = currentArenaRadius - Math.hypot(head.x, head.z);
      if (distWall < 140) wallWarning = Math.max(0, Math.min(1, (140 - distWall) / 140));
    } else {
      const aliveList = snakes.filter(s => s.alive);
      let spectateName = '-';
      if (aliveList.length > 0) {
        const spectate = aliveList[spectateIdx % aliveList.length];
        spectateName = spectate.name;
        const h = spectate.segments[0];
        engine.updateCamera(h.x, h.z, 1.15, dt);
      }
      const goHidden = document.getElementById('gameOverModal')?.classList.contains('hidden');
      const specBar = document.getElementById('spectateBar');
      if (specBar) {
        const showBar = !!goHidden && (isSpectating || selectedMode !== 'blitz');
        specBar.classList.toggle('hidden', !showBar);
        if (showBar) {
          const nameEl = document.getElementById('spectateTargetName');
          if (nameEl && nameEl.textContent !== spectateName) nameEl.textContent = spectateName;
          const playNowBtn = document.getElementById('spectatePlayNowBtn');
          if (playNowBtn) {
            const hidePlayNow = (selectedMode === 'royale' && !hasShownEndModal);
            playNowBtn.classList.toggle('hidden', hidePlayNow);
          }
        }
      }
    }

    engine.render({
      arenaRadius: currentArenaRadius,
      themeIdx: THEME_INDEX[selectedArenaTheme] || 0,
      snakes, pellets, powerups, particles,
      boostPads, portals, vortex, hazards, crownPickup,
      playerId, leaderId, wallWarning
    }, dt);

    uiUpdateTimer += dt;
    if (uiUpdateTimer >= 0.12) {
      uiUpdateTimer = 0;
      updateHUD();
      drawMinimap();
    }

    lbUpdateTimer += dt;
    if (lbUpdateTimer >= 0.50) {
      lbUpdateTimer = 0;
      updateLeaderboardDOM();
    }
    requestAnimationFrame((t) => loop(t, loopId));
  }

  function previewLoop(now) {
    const menuVisible = !document.getElementById('menuScreen').classList.contains('hidden');
    if (menuVisible) {
      const dt = Math.min(0.05, Math.max(0.001, (now - previewLastTime) / 1000));
      previewLastTime = now;
      const skin = SKINS.find(s => s.id === selectedSkin) || SKINS[0];
      const trObj = TRAIL_STYLES.find(t => t.id === selectedTrail);
      const trCol = (trObj && trObj.color) ? trObj.color : skin.fn(0, now * 0.001);
      if (previewEngine) previewEngine.renderPreview(skin.fn, dt, selectedEye, trCol);
      const skinsModalOpen = !document.getElementById('skinsModal')?.classList.contains('hidden');
      if (skinsModalOpen && modalPreviewEngine) {
        modalPreviewEngine.renderPreview(skin.fn, dt, selectedEye, trCol);
      }
    }
    requestAnimationFrame(previewLoop);
  }

  function updateHUD() {
    const player = snakes.find(s => s.id === playerId);
    const sorted = [...snakes].filter(s => s.alive).sort((a, b) => b.score - a.score);
    const rankIdx = sorted.findIndex(s => s.id === playerId);

    document.getElementById('hudScoreVal').textContent = player ? Math.floor(player.score) : '0';
    document.getElementById('hudLengthVal').textContent = player ? player.segments.length : '0';
    document.getElementById('hudKillsVal').textContent = player ? player.kills : '0';
    document.getElementById('hudRankVal').textContent = rankIdx >= 0 ? `#${rankIdx + 1}` : '-';

    const buffBar = document.getElementById('buffHudBar');
    if (buffBar && player) {
      const chips = [];
      if (player.spawnShield > 0) {
        chips.push(`<span class="buff-chip buff-shield"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>${Math.ceil(player.spawnShield)}s</span>`);
      }
      if (player.buffSpeed > 0) {
        chips.push(`<span class="buff-chip buff-speed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>${Math.ceil(player.buffSpeed)}s</span>`);
      }
      if (player.buffDouble > 0) {
        chips.push(`<span class="buff-chip buff-double"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>2x ${Math.ceil(player.buffDouble)}s</span>`);
      }
      if (player.buffMagnet > 0) {
        chips.push(`<span class="buff-chip buff-magnet"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/></svg>${Math.ceil(player.buffMagnet)}s</span>`);
      }
      if (player.buffGhost > 0) {
        chips.push(`<span class="buff-chip buff-shield">${global.I18N.t('powerGhost')} ${Math.ceil(player.buffGhost)}s</span>`);
      }
      if (player.buffFrozen > 0) {
        chips.push(`<span class="buff-chip buff-speed">${global.I18N.t('powerFrost')} ${Math.ceil(player.buffFrozen)}s</span>`);
      }
      buffBar.innerHTML = chips.join('');
    }

    if (selectedMode === 'blitz') {
      const tEl = document.getElementById('hudTimerVal');
      const sec = Math.max(0, Math.ceil(matchTimer));
      if (tEl) tEl.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    }
    if (selectedMode === 'teams') {
      let cSum = 0, pSum = 0;
      for (const s of snakes) {
        if (!s.alive) continue;
        if (s.team === 'cyan') cSum += Math.floor(s.score);
        else if (s.team === 'pink') pSum += Math.floor(s.score);
      }
      const cEl = document.getElementById('teamCyanVal');
      const pEl = document.getElementById('teamPinkVal');
      if (cEl) cEl.textContent = cSum;
      if (pEl) pEl.textContent = pSum;
    }
  }

  function updateLeaderboardDOM() {
    const lbList = document.getElementById('leaderboardList');
    if (!lbList) return;
    const sorted = [...snakes].filter(s => s.alive).sort((a, b) => b.score - a.score);
    lbList.innerHTML = sorted.slice(0, 8).map((s, idx) => `
      <div class="lb-row ${s.id === playerId ? 'lb-me' : ''}">
        <span class="lb-rank">${idx + 1}.</span>
        <span class="lb-name">${escapeHtml(s.name)}</span>
        <span class="lb-score">${Math.floor(s.score)}</span>
      </div>`).join('');
  }

  function drawMinimap() {
    const canvas = document.getElementById('minimapCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height, r = w / 2 - 4, cx = w / 2, cy = h / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = darkMode ? 'rgba(8, 14, 28, 0.72)' : 'rgba(240, 248, 255, 0.78)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 42, 122, 0.80)'; ctx.lineWidth = 2.0; ctx.stroke();

    for (const s of snakes) {
      if (!s.alive) continue;
      const head = s.segments[0];
      ctx.beginPath();
      ctx.arc(cx + (head.x / Math.max(1, currentArenaRadius)) * r, cy + (head.z / Math.max(1, currentArenaRadius)) * r,
        s.id === playerId ? 3.8 : (s.id === leaderId ? 3.2 : 2.0), 0, Math.PI * 2);
      ctx.fillStyle = s.id === playerId ? '#00e5ff' : (s.id === leaderId ? '#ffd54f' : '#ff4081');
      ctx.fill();
    }
  }

  function addKillFeed(killerName, victimName) {
    const feed = document.getElementById('killFeed');
    if (!feed) return;
    const item = document.createElement('div');
    item.className = 'kill-toast';
    item.textContent = `${killerName} ${global.I18N.t('killEvent')} ${victimName}`;
    feed.appendChild(item);
    setTimeout(() => item.remove(), 2800);
  }

  function showGameOver(score, killerName, hitWall, customTitleKey, customStandings) {
    const modal = document.getElementById('gameOverModal');
    if (!modal) return;
    isSpectating = false;
    if (customTitleKey) hasShownEndModal = true;
    document.getElementById('spectateBar')?.classList.add('hidden');
    const titleEl = document.getElementById('goTitle');
    if (titleEl) {
      titleEl.textContent = global.I18N.t(customTitleKey || 'gameOver');
      titleEl.style.color = customTitleKey === 'royaleWin' ? '#00e676' : 'var(--accent-2)';
    }
    const me = snakes.find(s => s.id === playerId);
    document.getElementById('goFinalScore').textContent = score;
    document.getElementById('goMatchKills').textContent = me ? (me.kills || 0) : 0;
    document.getElementById('goBestScore').textContent = Math.max(score, bestScore);
    const reasonEl = document.getElementById('goReason');
    reasonEl.textContent = hitWall ? global.I18N.t('hitWall') : (killerName ? `${global.I18N.t('killedBy')}: ${killerName}` : '');

    const list = customStandings || buildStandings();
    const mvpRow = document.getElementById('goMvpRow');
    if (mvpRow && list.length > 0) {
      const topHunter = [...list].sort((a, b) => b.kills - a.kills)[0];
      const topLongest = [...list].sort((a, b) => b.len - a.len)[0];
      const chips = [];
      if (topHunter && topHunter.kills > 0) chips.push(`<span class="mvp-chip">${global.I18N.t('mvpHunter')}: ${escapeHtml(topHunter.name)} (${topHunter.kills})</span>`);
      if (topLongest) chips.push(`<span class="mvp-chip">${global.I18N.t('mvpLongest')}: ${escapeHtml(topLongest.name)} (${topLongest.len})</span>`);
      mvpRow.innerHTML = chips.join('');
    }

    const stEl = document.getElementById('goStandingsList');
    if (stEl) {
      stEl.innerHTML = list.slice(0, 12).map(row => `
        <div class="go-standing-row ${row.id === playerId ? 'go-standing-me' : ''}">
          <span>#${row.rank}</span>
          <span>${escapeHtml(row.name)}</span>
          <span style="color: var(--accent);">${row.score}</span>
          <span style="color: #00e676;">${row.kills}K</span>
        </div>
      `).join('');
    }

    const specBtn = document.getElementById('spectateNextBtn');
    if (specBtn) {
      const hasAlive = snakes.some(s => s.alive);
      specBtn.classList.toggle('hidden', !hasAlive || !!customTitleKey);
    }
    const playAgainBtn = document.getElementById('playAgainBtn');
    if (playAgainBtn) {
      const isClient = global.Network.getRole() === 'client';
      const hideRespawn = (selectedMode === 'royale' && !customTitleKey) || (isClient && !!customTitleKey);
      playAgainBtn.classList.toggle('hidden', hideRespawn);
    }
    modal.classList.remove('hidden');
  }

  function showScreen(id) {
    if (joinScanInterval && id !== 'joinScreen') {
      clearInterval(joinScanInterval);
      joinScanInterval = null;
    }
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id)?.classList.remove('hidden');
    document.getElementById('gameOverModal')?.classList.add('hidden');
    document.getElementById('spectateBar')?.classList.add('hidden');
    document.getElementById('disconnectModal')?.classList.add('hidden');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function renderSkinSelector() {
    const grid = document.getElementById('skinGrid');
    if (!grid) return;
    grid.innerHTML = SKINS.map(skin => `
      <button class="skin-card ${skin.id === selectedSkin ? 'selected' : ''}" data-skin="${skin.id}" type="button">
        <span class="skin-swatch" style="background: ${skin.preview};"></span>
        <span class="skin-name" data-i18n="${skin.nameKey}">${global.I18N.t(skin.nameKey)}</span>
      </button>
    `).join('');

    grid.querySelectorAll('.skin-card').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        selectedSkin = btn.getAttribute('data-skin');
        savePref('skin', selectedSkin);
        grid.querySelectorAll('.skin-card').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        updateLobbySummaries();
      });
    });

    const eyeGrid = document.getElementById('eyeGrid');
    if (eyeGrid) {
      eyeGrid.innerHTML = EYE_STYLES.map(ey => `
        <button class="skin-card ${ey.id === selectedEye ? 'selected' : ''}" data-eye="${ey.id}" type="button">
          <span class="skin-swatch" style="background: ${ey.preview};"></span>
          <span class="skin-name">${global.I18N.t(ey.nameKey)}</span>
        </button>
      `).join('');
      eyeGrid.querySelectorAll('.skin-card').forEach(btn => {
        btn.addEventListener('click', () => {
          global.SoundFX.playClick();
          selectedEye = btn.getAttribute('data-eye');
          savePref('eye_style', selectedEye);
          eyeGrid.querySelectorAll('.skin-card').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
    }

    const trailGrid = document.getElementById('trailGrid');
    if (trailGrid) {
      trailGrid.innerHTML = TRAIL_STYLES.map(tr => `
        <button class="skin-card ${tr.id === selectedTrail ? 'selected' : ''}" data-trail="${tr.id}" type="button">
          <span class="skin-swatch" style="background: ${tr.preview};"></span>
          <span class="skin-name">${global.I18N.t(tr.nameKey)}</span>
        </button>
      `).join('');
      trailGrid.querySelectorAll('.skin-card').forEach(btn => {
        btn.addEventListener('click', () => {
          global.SoundFX.playClick();
          selectedTrail = btn.getAttribute('data-trail');
          savePref('trail_style', selectedTrail);
          trailGrid.querySelectorAll('.skin-card').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
    }

    const modesGrid = document.getElementById('modesGrid');
    if (modesGrid) {
      modesGrid.innerHTML = GAME_MODES.map(m => `
        <button class="mode-card ${m.id === selectedMode ? 'active' : ''}" data-mode="${m.id}" type="button">
          <strong>${global.I18N.t(m.nameKey)}</strong>
          <small>${global.I18N.t(m.descKey)}</small>
        </button>
      `).join('');
      modesGrid.querySelectorAll('.mode-card').forEach(btn => {
        btn.addEventListener('click', () => {
          global.SoundFX.playClick();
          selectedMode = btn.getAttribute('data-mode');
          savePref('game_mode', selectedMode);
          modesGrid.querySelectorAll('.mode-card').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          updateLobbySummaries();
        });
      });
    }

    document.querySelectorAll('.arena-size-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.getAttribute('data-size'), 10) === selectedArenaSize);
    });
    document.querySelectorAll('.arena-theme-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-theme') === selectedArenaTheme);
    });
    document.querySelectorAll('.arena-item-toggle').forEach(b => {
      const key = b.getAttribute('data-item');
      b.classList.toggle('active', arenaItems[key] !== false);
    });

    updateLobbySummaries();
  }

  let isConnecting = false;
  async function runAutoLanScan() {
    if (isConnecting) return;
    const status = document.getElementById('joinStatusText');
    const list = document.getElementById('discoveredServersList');
    if (!status || !list) return;
    const rooms = await global.Network.discoverServers();
    if (rooms.length === 0) {
      status.textContent = global.I18N.t('noServerFound');
      list.innerHTML = '';
    } else {
      status.textContent = global.I18N.t('serverFound');
      list.innerHTML = rooms.map(rm => `
        <button class="server-found-btn" data-ip="${rm.ip}" type="button">
          <span class="room-title">${escapeHtml(rm.name)}</span>
          <span class="room-cta">${global.I18N.t('connectBtn')}</span>
        </button>
      `).join('');
      list.querySelectorAll('.server-found-btn').forEach(b => {
        b.addEventListener('click', () => connectToIp(b.getAttribute('data-ip')));
      });
    }
  }

  function bindUI() {
    const logo = document.getElementById('brandLogo');
    if (logo) {
      let pressTimer = null;
      const startPress = () => {
        pressTimer = setTimeout(() => {
          if (global.AndroidBridge && global.AndroidBridge.openNativeSettings) global.AndroidBridge.openNativeSettings();
        }, 1400);
      };
      const cancelPress = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
      logo.addEventListener('mousedown', startPress);
      logo.addEventListener('mouseup', cancelPress);
      logo.addEventListener('mouseleave', cancelPress);
      logo.addEventListener('touchstart', startPress, { passive: true });
      logo.addEventListener('touchend', cancelPress);
    }

    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.I18N.toggleLanguage();
      renderSkinSelector();
      applyGraphicsMode();
      applyTheme();
      updateLobbySummaries();
    });

    document.getElementById('gfxToggleBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      graphicsMode = graphicsMode === 'low' ? 'smart' : (graphicsMode === 'smart' ? 'smooth' : (graphicsMode === 'smooth' ? 'high' : 'low'));
      savePref('gfx_mode', graphicsMode);
      applyGraphicsMode();
    });

    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      darkMode = !darkMode;
      savePref('theme', darkMode ? 'dark' : 'light');
      applyTheme();
      applyGraphicsMode();
    });

    const audioBtn = document.getElementById('audioToggleBtn');
    const syncAudioLabel = () => {
      const lbl = document.getElementById('audioBtnLabel');
      const igAudio = document.getElementById('igAudioBtn');
      const key = global.SoundFX.isEnabled() ? 'soundOn' : 'soundOff';
      if (lbl) {
        lbl.setAttribute('data-i18n', key);
        lbl.textContent = global.I18N.t(key);
      }
      if (igAudio) igAudio.textContent = global.I18N.t(key);
    };
    syncAudioLabel();
    audioBtn?.addEventListener('click', () => { global.SoundFX.toggle(); syncAudioLabel(); });

    // Lobby Modals (Skins, Bots, Graphics)
    document.querySelectorAll('.cust-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        const tab = btn.getAttribute('data-cust-tab');
        document.querySelectorAll('.cust-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        document.getElementById('skinGrid')?.classList.toggle('hidden', tab !== 'skins');
        document.getElementById('eyeGrid')?.classList.toggle('hidden', tab !== 'eyes');
        document.getElementById('trailGrid')?.classList.toggle('hidden', tab !== 'trails');
      });
    });

    document.getElementById('openModesModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('modesModal')?.classList.remove('hidden');
    });
    document.getElementById('closeModesModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('modesModal')?.classList.add('hidden');
    });

    document.getElementById('openArenaModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('arenaModal')?.classList.remove('hidden');
    });
    document.getElementById('closeArenaModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('arenaModal')?.classList.add('hidden');
    });

    document.querySelectorAll('.arena-size-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        selectedArenaSize = parseInt(btn.getAttribute('data-size'), 10) || 1650;
        baseArenaRadius = selectedArenaSize;
        currentArenaRadius = selectedArenaSize;
        savePref('arena_size', selectedArenaSize);
        document.querySelectorAll('.arena-size-btn').forEach(b => b.classList.toggle('active', b === btn));
        updateLobbySummaries();
      });
    });

    document.querySelectorAll('.arena-theme-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        selectedArenaTheme = btn.getAttribute('data-theme') || 'cyber';
        savePref('arena_theme', selectedArenaTheme);
        document.querySelectorAll('.arena-theme-btn').forEach(b => b.classList.toggle('active', b === btn));
        updateLobbySummaries();
      });
    });

    document.querySelectorAll('.arena-item-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        const key = btn.getAttribute('data-item');
        if (!key) return;
        arenaItems[key] = arenaItems[key] === false;
        btn.classList.toggle('active', arenaItems[key]);
        savePref('arena_items', JSON.stringify(arenaItems));
      });
    });

    document.querySelectorAll('#quickSignalsBar .sig-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sig = btn.getAttribute('data-sig');
        const me = snakes.find(s => s.id === playerId && s.alive);
        if (me) { me.signalText = sig; me.signalTimer = 2.0; }
        if (global.Network.getRole() === 'client') global.Network.sendSignal(sig);
      });
    });

    function triggerPlayNowFromSpectate() {
      global.SoundFX.playClick();
      isSpectating = false;
      document.getElementById('spectateBar')?.classList.add('hidden');
      if (global.Network.getRole() === 'client') {
        global.Network.sendRespawn(getPlayerName(), selectedSkin, selectedEye, selectedTrail);
      } else if (global.Network.getRole() === 'host') {
        if (paused) startHostMatch();
        else respawnHostSnake();
      } else {
        startSoloMatch();
      }
    }

    document.getElementById('spectateNextBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      isSpectating = true;
      spectateIdx++;
      document.getElementById('gameOverModal')?.classList.add('hidden');
      document.getElementById('spectateBar')?.classList.remove('hidden');
    });

    document.getElementById('spectateSwitchBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      spectateIdx++;
    });

    document.getElementById('spectatePlayNowBtn')?.addEventListener('click', triggerPlayNowFromSpectate);

    document.getElementById('spectateShowMenuBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      isSpectating = false;
      document.getElementById('spectateBar')?.classList.add('hidden');
      const me = snakes.find(s => s.id === playerId);
      const sc = me ? Math.floor(me.score) : 0;
      showGameOver(sc, null, false);
    });

    document.getElementById('openSkinsModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('skinsModal')?.classList.remove('hidden');
    });
    document.getElementById('closeSkinsModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('skinsModal')?.classList.add('hidden');
    });

    document.getElementById('openBotsModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('botsModal')?.classList.remove('hidden');
    });
    document.getElementById('closeBotsModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('botsModal')?.classList.add('hidden');
      updateLobbySummaries();
    });

    document.getElementById('openGfxModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      applyGraphicsMode();
      document.getElementById('gfxModal')?.classList.remove('hidden');
    });
    document.getElementById('closeGfxModalBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('gfxModal')?.classList.add('hidden');
    });

    document.querySelectorAll('.lobby-gfx-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        graphicsMode = btn.getAttribute('data-gfx');
        savePref('gfx_mode', graphicsMode);
        applyGraphicsMode();
      });
    });

    const botSlider = document.getElementById('botCountSlider');
    const botVal = document.getElementById('botCountVal');
    botSlider?.addEventListener('input', () => {
      const parsedBots = parseInt(botSlider.value, 10);
      botCount = Number.isNaN(parsedBots) ? 12 : parsedBots;
      if (botVal) botVal.textContent = botCount;
      updateLobbySummaries();
    });

    document.querySelectorAll('#botsModal .diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        difficulty = btn.getAttribute('data-diff');
        document.querySelectorAll('#botsModal .diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateLobbySummaries();
      });
    });

    document.getElementById('playSoloBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      startSoloMatch();
    });

    document.getElementById('openHostBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      showScreen('hostScreen');
      const ok = global.Network.startHostServer(getPlayerName());
      const statusEl = document.getElementById('hostServerStatus');
      if (ok && statusEl) {
        statusEl.textContent = global.I18N.t('serverRunning');
        statusEl.classList.add('status-ok');
        document.getElementById('launchHostMatchBtn').disabled = false;
      }
    });

    document.getElementById('openJoinBtn')?.addEventListener('click', () => {
      isConnecting = false;
      document.getElementById('joinScanPanel')?.classList.remove('hidden');
      document.getElementById('clientLobbyPanel')?.classList.add('hidden');
      global.SoundFX.playClick();
      showScreen('joinScreen');
      document.getElementById('joinStatusText').textContent = global.I18N.t('scanning');
      runAutoLanScan();
      joinScanInterval = setInterval(runAutoLanScan, 2500);
    });

    document.getElementById('scanLanBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('joinStatusText').textContent = global.I18N.t('scanning');
      runAutoLanScan();
    });

    document.getElementById('openCustomizerBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      customizerFromMatch = false;
      initWorld(false);
      showScreen('gameScreen');
      global.Controls.setCustomizerActive(true);
      document.getElementById('customizerPanel').classList.remove('hidden');
      running = true; paused = true; lastTime = performance.now();
      const myLoopId = ++activeLoopId;
    requestAnimationFrame((t) => loop(t, myLoopId));
    });

    document.getElementById('controlScaleSlider')?.addEventListener('input', (e) => {
      global.Controls.setSelectedScale(e.target.value);
    });

    document.getElementById('resetLayoutBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.Controls.resetLayout();
    });

    document.getElementById('saveLayoutBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.Controls.setCustomizerActive(false);
      document.getElementById('customizerPanel').classList.add('hidden');
      if (customizerFromMatch) {
        paused = false;
        lastTime = performance.now();
      } else {
        running = false;
        showScreen('menuScreen');
      }
    });

    // In-Game Settings Modal handlers
    document.getElementById('inGameSettingsBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      if (global.Network.getRole() === 'solo') paused = true;
      applyGraphicsMode();
      document.getElementById('igResetMatchBtn')?.classList.toggle('hidden', global.Network.getRole() !== 'host');
      document.getElementById('inGameSettingsModal')?.classList.remove('hidden');
    });

    document.getElementById('igResetMatchBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('inGameSettingsModal')?.classList.add('hidden');
      if (global.Network.getRole() === 'host') startHostMatch();
    });

    document.getElementById('disconnectBackBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('disconnectModal')?.classList.add('hidden');
      running = false;
      global.SoundFX.stopBoost();
      showScreen('menuScreen');
    });

    document.getElementById('igResumeBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('inGameSettingsModal')?.classList.add('hidden');
      paused = false;
      lastTime = performance.now();
    });

    document.getElementById('igCustomizeBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      customizerFromMatch = true;
      document.getElementById('inGameSettingsModal')?.classList.add('hidden');
      if (global.Network.getRole() === 'solo') paused = true;
      global.Controls.setCustomizerActive(true);
      document.getElementById('customizerPanel')?.classList.remove('hidden');
    });

    document.querySelectorAll('.ig-gfx-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        graphicsMode = btn.getAttribute('data-gfx');
        savePref('gfx_mode', graphicsMode);
        applyGraphicsMode();
      });
    });

    document.getElementById('igAudioBtn')?.addEventListener('click', () => {
      global.SoundFX.toggle();
      syncAudioLabel();
    });

    document.getElementById('igThemeBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      darkMode = !darkMode;
      savePref('theme', darkMode ? 'dark' : 'light');
      applyTheme();
    });

    document.getElementById('launchHostMatchBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      startHostMatch();
    });

    document.getElementById('hostBackBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.Network.stopHostServer();
      showScreen('menuScreen');
    });

    document.getElementById('leaveRoomBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.Network.leaveServer();
      isConnecting = false;
      showScreen('menuScreen');
    });

    document.getElementById('joinBackBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      showScreen('menuScreen');
    });

    function respawnHostSnake() {
      const pos = findSafeSpawn();
      const playerName = getPlayerName();
      savePref('player_name', playerName);
      savePref('skin', selectedSkin);
      const prevMe = snakes.find(s => s.id === playerId);
      const fresh = new Snake({
        id: playerId, name: playerName, skinId: selectedSkin,
        eyeStyle: selectedEye, trailStyle: selectedTrail, team: prevMe ? prevMe.team : null,
        isBot: false, x: pos.x, z: pos.z, score: 120, spawnShield: 3.0
      });
      const idx = snakes.findIndex(s => s.id === playerId);
      if (idx >= 0) snakes[idx] = fresh;
      else snakes.push(fresh);
      document.getElementById('gameOverModal')?.classList.add('hidden');
      broadcastWorldState(true);
    }

    document.getElementById('playAgainBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      if (global.Network.getRole() === 'client') {
        global.Network.sendRespawn(getPlayerName(), selectedSkin, selectedEye, selectedTrail);
        document.getElementById('gameOverModal').classList.add('hidden');
      } else if (global.Network.getRole() === 'host') {
        if (paused) startHostMatch();
        else respawnHostSnake();
      } else {
        startSoloMatch();
      }
    });

    function exitToMainMenu() {
      running = false;
      global.SoundFX.stopBoost();
      if (global.Network.getRole() === 'client') {
        global.Network.leaveServer();
        isConnecting = false;
      } else {
        global.Network.stopHostServer();
      }
      showScreen('menuScreen');
    }

    document.getElementById('goMenuBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      exitToMainMenu();
    });

    document.getElementById('exitMatchBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      if (global.Network.getRole() === 'solo') paused = true;
      document.getElementById('exitConfirmModal')?.classList.remove('hidden');
    });

    document.getElementById('exitCancelBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('exitConfirmModal')?.classList.add('hidden');
      paused = false;
      lastTime = performance.now();
    });

    document.getElementById('exitConfirmBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      document.getElementById('exitConfirmModal')?.classList.add('hidden');
      exitToMainMenu();
    });

    global.Network.setCallbacks({
      onPeerJoined: (peer) => {
        if (running && peer) {
          const pos = findSafeSpawn();
          if (!snakes.some(x => x.id === peer.id)) {
            let assignedTeam = null;
            if (selectedMode === 'teams') {
              const cyanCount = snakes.filter(s => s.team === 'cyan').length;
              const pinkCount = snakes.filter(s => s.team === 'pink').length;
              assignedTeam = cyanCount <= pinkCount ? 'cyan' : 'pink';
            }
            snakes.push(new Snake({
              id: peer.id, name: peer.name, skinId: peer.skin || 'neon',
              eyeStyle: peer.eye || 'normal', trailStyle: peer.trail || 'spark',
              team: assignedTeam, isRemote: true, x: pos.x, z: pos.z, score: 120, spawnShield: 3.0
            }));
          }
          global.Network.broadcastMatchStart({ arenaRadius: currentArenaRadius, baseRadius: baseArenaRadius, mode: selectedMode, theme: selectedArenaTheme, items: arenaItems });
          broadcastWorldState(true);
        }
      },
      onPeersChanged: (peers) => {
        const list = document.getElementById('hostPeersList');
        if (!list) return;
        list.innerHTML = peers.map(p => `
          <div class="peer-chip-kick">
            <span>${escapeHtml(p.name)}</span>
            <button class="kick-btn" data-kick="${escapeHtml(p.id)}" type="button" title="Kick">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        `).join('');
        list.querySelectorAll('.kick-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            global.SoundFX.playClick();
            global.Network.kickPlayer(btn.getAttribute('data-kick'));
          });
        });
      },
      onPeerRemoved: (peerId) => {
        snakes = snakes.filter(s => s.id !== peerId);
      },
      onLobbyState: (msg) => {
        const list = document.getElementById('clientLobbyPlayersList');
        if (!list) return;
        const hostChip = `<div class="peer-chip">${escapeHtml(msg.hostName || 'Host')} (${global.I18N.t('hostBadge')})</div>`;
        const peerChips = (msg.peers || []).map(p => `<div class="peer-chip">${escapeHtml(p.name)}</div>`).join('');
        list.innerHTML = hostChip + peerChips;
      },
      onKicked: () => {
        running = false;
        global.SoundFX.stopBoost();
        isConnecting = false;
        showScreen('joinScreen');
        document.getElementById('joinScanPanel')?.classList.remove('hidden');
        document.getElementById('clientLobbyPanel')?.classList.add('hidden');
        document.getElementById('joinStatusText').textContent = global.I18N.t('kickedByHost');
      },
      onRemoteInput: (msg) => {
        const s = snakes.find(x => x.id === msg.id);
        if (s && s.alive) { s.targetAngle = msg.angle; s.boosting = !!msg.boosting; }
      },
      onRemoteRespawn: (msg) => {
        const idx = snakes.findIndex(x => x.id === msg.id);
        const pos = findSafeSpawn();
        const prev = idx >= 0 ? snakes[idx] : null;
        const fresh = new Snake({
          id: msg.id, name: msg.name || 'Player', skinId: msg.skin || 'neon',
          eyeStyle: msg.eye || 'normal', trailStyle: msg.trail || 'spark', team: prev ? prev.team : null,
          isRemote: true, x: pos.x, z: pos.z, score: 120, spawnShield: 3.0
        });
        if (idx >= 0) snakes[idx] = fresh;
        else snakes.push(fresh);
      },
      onMatchStart: (msg) => {
        if (!running || (msg && msg.config && msg.config.forceReset)) startClientMatch(msg ? msg.config : null);
      },
      onMatchEnd: (msg) => {
        paused = true;
        const me = snakes.find(s => s.id === playerId);
        const finalScore = me ? Math.floor(me.score) : 0;
        if (finalScore > bestScore) { bestScore = finalScore; savePref('best_score', bestScore); updateLobbySummaries(); }
        showGameOver(finalScore, null, false, msg.titleKey || 'timeUp', msg.standings || []);
      },
      onRemoteSignal: (msg) => {
        const s = snakes.find(x => x.id === msg.id && x.alive);
        if (s && msg.sig) { s.signalText = String(msg.sig).slice(0, 4); s.signalTimer = 2.0; }
      },
      onKillEvent: (msg) => {
        if (msg.killerName && msg.victimName) addKillFeed(msg.killerName, msg.victimName);
        if (msg.victimId === playerId && running) {
          global.SoundFX.playDeath();
          const finalScore = msg.victimScore || 0;
          if (finalScore > bestScore) { bestScore = finalScore; savePref('best_score', bestScore); updateLobbySummaries(); }
          if (selectedMode !== 'blitz') {
            showGameOver(finalScore, msg.killerName || null, !!msg.hitWall);
          }
        }
      },
      onPingUpdate: (ms) => updatePingDisplay(ms),
      onDisconnected: () => {
        const inJoinLobby = !document.getElementById('joinScreen')?.classList.contains('hidden') &&
          !document.getElementById('clientLobbyPanel')?.classList.contains('hidden');
        if (running || inJoinLobby) {
          running = false;
          global.SoundFX.stopBoost();
          isConnecting = false;
          document.getElementById('gameOverModal')?.classList.add('hidden');
          document.getElementById('inGameSettingsModal')?.classList.add('hidden');
          document.getElementById('exitConfirmModal')?.classList.add('hidden');
          if (!document.getElementById('gameScreen')?.classList.contains('hidden')) {
            document.getElementById('disconnectModal')?.classList.remove('hidden');
          } else {
            showScreen('joinScreen');
            document.getElementById('joinScanPanel')?.classList.remove('hidden');
            document.getElementById('clientLobbyPanel')?.classList.add('hidden');
            document.getElementById('joinStatusText').textContent = global.I18N.t('disconnectTitle');
          }
        }
      },
      onWorldState: (msg) => {
        if (!running && global.Network.getRole() === 'client') startClientMatch();
        applyRemoteWorldState(msg);
      }
    });
  }

  async function connectToIp(ip) {
    isConnecting = true;
    const status = document.getElementById('joinStatusText');
    if (joinScanInterval) { clearInterval(joinScanInterval); joinScanInterval = null; }
    status.textContent = global.I18N.t('connecting');
    try {
      await global.Network.joinServer(ip, getPlayerName(), selectedSkin, selectedEye, selectedTrail);
      document.getElementById('joinScanPanel')?.classList.add('hidden');
      document.getElementById('clientLobbyPanel')?.classList.remove('hidden');
      status.textContent = global.I18N.t('connectedWait');
    } catch (e) {
      isConnecting = false;
      status.textContent = global.I18N.t('noServerFound');
    }
  }

  function bootstrap() {
    global.I18N.loadLanguage();
    global.SoundFX.init();
    loadPrefs();

    engine = new global.Engine3D(document.getElementById('glCanvas'), document.getElementById('labelCanvas'), false);
    const previewCanvas = document.getElementById('previewCanvas');
    if (previewCanvas) {
      previewEngine = new global.Engine3D(previewCanvas, null, true);
    }
    const modalPreviewCanvas = document.getElementById('modalPreviewCanvas');
    if (modalPreviewCanvas) {
      modalPreviewEngine = new global.Engine3D(modalPreviewCanvas, null, true);
    }

    global.Controls.init({
      joystick: document.getElementById('touchJoystick'),
      joystickKnob: document.getElementById('touchJoystickKnob'),
      boost: document.getElementById('touchBoostBtn'),
      hud: document.getElementById('topHudBar'),
      leaderboard: document.querySelector('.leaderboard-panel'),
      minimap: document.querySelector('.minimap-wrap')
    });

    applyTheme();
    applyGraphicsMode();
    renderSkinSelector();
    bindUI();
    updateLobbySummaries();
    showScreen('menuScreen');
    previewLastTime = performance.now();
    requestAnimationFrame(previewLoop);
  }

  window.addEventListener('DOMContentLoaded', bootstrap);
})(window);
