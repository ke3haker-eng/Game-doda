(function (global) {
  'use strict';

  const ARENA_RADIUS = 1650;
  const PELLET_TARGET_COUNT = 320;
  const BASE_SPEED = 175;
  const BOOST_SPEED = 310;
  const SEG_SPACING = 11.5;

  const SKINS = [
    {
      id: 'neon',
      nameKey: 'skinNeon',
      preview: 'linear-gradient(135deg, #00e5ff, #ff007f)',
      fn: (i, t) => i % 4 === 0 ? [1.0, 0.12, 0.55] : [0.0, 0.88, 1.0]
    },
    {
      id: 'dragon',
      nameKey: 'skinDragon',
      preview: 'linear-gradient(135deg, #ff3d00, #ffd600)',
      fn: (i) => i % 3 === 0 ? [1.0, 0.78, 0.08] : [0.95, 0.22, 0.05]
    },
    {
      id: 'tiger',
      nameKey: 'skinTiger',
      preview: 'linear-gradient(135deg, #ff8f00, #212121)',
      fn: (i) => i % 3 === 0 ? [0.14, 0.14, 0.16] : [1.0, 0.56, 0.05]
    },
    {
      id: 'rainbow',
      nameKey: 'skinRainbow',
      preview: 'linear-gradient(135deg, #ff1744, #ffea00, #00e676, #2979ff, #d500f9)',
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
    {
      id: 'mech',
      nameKey: 'skinMech',
      preview: 'linear-gradient(135deg, #b0bec5, #2962ff)',
      fn: (i) => i % 5 === 0 ? [0.18, 0.55, 1.0] : [0.76, 0.82, 0.88]
    },
    {
      id: 'royal',
      nameKey: 'skinRoyal',
      preview: 'linear-gradient(135deg, #ffd54f, #00897b)',
      fn: (i) => i % 4 === 0 ? [0.0, 0.68, 0.58] : [1.0, 0.82, 0.22]
    },
    {
      id: 'frost',
      nameKey: 'skinFrost',
      preview: 'linear-gradient(135deg, #80deea, #ffffff)',
      fn: (i) => i % 2 === 0 ? [0.55, 0.92, 1.0] : [0.95, 0.98, 1.0]
    },
    {
      id: 'viper',
      nameKey: 'skinViper',
      preview: 'linear-gradient(135deg, #6200ea, #76ff03)',
      fn: (i) => i % 4 === 0 ? [0.48, 1.0, 0.08] : [0.42, 0.12, 0.88]
    }
  ];

  const BOT_NAMES = [
    'ApexViper', 'NovaStrike', 'ShadowFang', 'CyberWyrm', 'VoltSerpent',
    'KobraX', 'Orion', 'TitanScale', 'BlazeCoil', 'FrostBite',
    'Mirage', 'Phantom', 'Zephyr', 'Draco', 'Vortex',
    'Falcon', 'Nebula', 'Pulse', 'Raptor', 'Zenith',
    'Scorpion', 'Atlas', 'Mamba', 'Hyperion'
  ];

  const PELLET_COLORS = [
    [0.0, 0.92, 1.0],
    [1.0, 0.25, 0.55],
    [0.25, 1.0, 0.45],
    [1.0, 0.84, 0.12],
    [0.72, 0.35, 1.0],
    [1.0, 0.5, 0.12]
  ];

  class Snake {
    constructor(opts) {
      this.id = opts.id;
      this.name = opts.name;
      this.skinId = opts.skinId || 'neon';
      this.skin = SKINS.find(s => s.id === this.skinId) || SKINS[0];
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

      const initLen = Math.max(12, Math.floor(this.score / 10));
      this.segments = [];
      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);
      for (let i = 0; i < initLen; i++) {
        this.segments.push({
          x: opts.x - cosA * i * SEG_SPACING,
          z: opts.z - sinA * i * SEG_SPACING
        });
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
  let running = false;
  let paused = false;
  let lastTime = 0;
  let darkMode = true;
  let selectedSkin = 'neon';
  let botCount = 14;
  let difficulty = 'normal';
  let bestScore = 0;

  let snakes = [];
  let pellets = [];
  let particles = [];
  let playerId = 'local_player';
  let leaderId = null;
  let netSyncTimer = 0;
  let uiUpdateTimer = 0;

  function loadPrefs() {
    try {
      const savedBest = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('best_score')
        : localStorage.getItem('sa_best_score');
      if (savedBest) bestScore = parseInt(savedBest, 10) || 0;

      const savedTheme = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('theme')
        : localStorage.getItem('sa_theme');
      if (savedTheme === 'light') darkMode = false;

      const savedName = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('player_name')
        : localStorage.getItem('sa_player_name');
      const nameInput = document.getElementById('playerNameInput');
      if (nameInput && savedName) nameInput.value = savedName;

      const savedSkin = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('skin')
        : localStorage.getItem('sa_skin');
      if (savedSkin && SKINS.some(s => s.id === savedSkin)) {
        selectedSkin = savedSkin;
      }
    } catch (e) {}
  }

  function savePref(k, v) {
    try {
      localStorage.setItem('sa_' + k, String(v));
      if (global.AndroidBridge && global.AndroidBridge.savePref) {
        global.AndroidBridge.savePref(k, String(v));
      }
    } catch (e) {}
  }

  function applyTheme() {
    document.body.classList.toggle('light-theme', !darkMode);
    if (engine) engine.setDarkMode(darkMode);
    const themeLabel = document.getElementById('themeBtnLabel');
    if (themeLabel && global.I18N) {
      themeLabel.setAttribute('data-i18n', darkMode ? 'themeDark' : 'themeLight');
      themeLabel.textContent = global.I18N.t(darkMode ? 'themeDark' : 'themeLight');
    }
  }

  function spawnPellet(x, z, value, color) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * (ARENA_RADIUS - 45);
    const px = x !== undefined ? x : Math.cos(angle) * dist;
    const pz = z !== undefined ? z : Math.sin(angle) * dist;
    const val = value || (Math.random() < 0.1 ? 25 : 10);
    const col = color || PELLET_COLORS[Math.floor(Math.random() * PELLET_COLORS.length)];
    pellets.push({
      x: px,
      z: pz,
      value: val,
      radius: val > 18 ? 9.5 : 5.5,
      color: col,
      phase: Math.random() * Math.PI * 2
    });
  }

  function spawnParticles(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 260) particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      particles.push({
        x, y, z,
        vx: Math.cos(ang) * spd,
        vy: 30 + Math.random() * 90,
        vz: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 4.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function findSafeSpawn() {
    for (let attempt = 0; attempt < 25; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (ARENA_RADIUS * 0.72);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      let safe = true;
      for (const s of snakes) {
        if (!s.alive) continue;
        for (let i = 0; i < s.segments.length; i += 3) {
          if (Math.hypot(s.segments[i].x - x, s.segments[i].z - z) < 160) {
            safe = false;
            break;
          }
        }
        if (!safe) break;
      }
      if (safe) return { x, z };
    }
    return { x: (Math.random() - 0.5) * 600, z: (Math.random() - 0.5) * 600 };
  }

  function spawnBot(idx) {
    const pos = findSafeSpawn();
    const name = BOT_NAMES[idx % BOT_NAMES.length];
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)].id;
    const startScore = 80 + Math.floor(Math.random() * 240);
    return new Snake({
      id: 'bot_' + idx + '_' + Math.random().toString(36).slice(2, 5),
      name,
      skinId: skin,
      isBot: true,
      x: pos.x,
      z: pos.z,
      score: startScore
    });
  }

  function startSoloMatch() {
    global.Network.setSolo();
    playerId = 'local_player';
    initWorld(false);
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function startHostMatch() {
    playerId = global.Network.getMyId();
    initWorld(true);
    global.Network.broadcastMatchStart({ arenaRadius: ARENA_RADIUS });
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function startClientMatch() {
    playerId = global.Network.getMyId();
    snakes = [];
    pellets = [];
    particles = [];
    showScreen('gameScreen');
    running = true;
    paused = false;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function initWorld(includePeers) {
    snakes = [];
    pellets = [];
    particles = [];

    const playerName = getPlayerName();
    savePref('player_name', playerName);
    savePref('skin', selectedSkin);

    const pPos = findSafeSpawn();
    snakes.push(new Snake({
      id: playerId,
      name: playerName,
      skinId: selectedSkin,
      isBot: false,
      x: pPos.x,
      z: pPos.z,
      score: 120
    }));

    if (includePeers) {
      const peers = global.Network.getConnectedPeers();
      peers.forEach(p => {
        const pos = findSafeSpawn();
        snakes.push(new Snake({
          id: p.id,
          name: p.name,
          skinId: p.skin || 'neon',
          isBot: false,
          isRemote: true,
          x: pos.x,
          z: pos.z,
          score: 120
        }));
      });
    }

    for (let i = 0; i < botCount; i++) {
      snakes.push(spawnBot(i));
    }

    for (let i = 0; i < PELLET_TARGET_COUNT; i++) {
      spawnPellet();
    }
  }

  function getPlayerName() {
    const el = document.getElementById('playerNameInput');
    const val = el ? el.value.trim() : '';
    return val || (global.I18N.getLang() === 'ar' ? 'بطل_الساحة' : 'ApexPlayer');
  }

  function updateBotAI(bot, dt) {
    bot.aiTimer -= dt;
    const head = bot.segments[0];
    const distCenter = Math.hypot(head.x, head.z);

    // 1. Arena boundary avoidance
    if (distCenter > ARENA_RADIUS - 190) {
      bot.targetAngle = Math.atan2(-head.z, -head.x);
      bot.boosting = false;
      return;
    }

    // 2. Danger avoidance (scan nearby enemy segments)
    let dangerX = 0, dangerZ = 0, dangerFound = false;
    const scanDist = difficulty === 'hard' ? 185 : (difficulty === 'normal' ? 140 : 95);

    for (let i = 0; i < snakes.length; i++) {
      const other = snakes[i];
      if (!other.alive || other.id === bot.id) continue;
      for (let j = 0; j < other.segments.length; j += 2) {
        const seg = other.segments[j];
        const dx = seg.x - head.x;
        const dz = seg.z - head.z;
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

    // 3. Seek nearest high-value pellet
    if (bot.aiTimer <= 0) {
      bot.aiTimer = 0.22 + Math.random() * 0.25;
      let bestP = null;
      let bestScore = -Infinity;
      for (let i = 0; i < pellets.length; i += 2) {
        const p = pellets[i];
        const d = Math.hypot(p.x - head.x, p.z - head.z);
        if (d > 420) continue;
        const score = (p.value * 8) - d;
        if (score > bestScore) {
          bestScore = score;
          bestP = p;
        }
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
      // Send local input to host
      if (global.Controls.inputState.hasAngle) {
        global.Network.sendInput(global.Controls.inputState.angle, global.Controls.inputState.boosting);
      }
      // Update particles locally for smoothness
      updateParticles(dt);
      return;
    }

    // Authoritative simulation (Solo or Host)
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;

      if (s.id === playerId) {
        if (global.Controls.inputState.hasAngle) {
          s.targetAngle = global.Controls.inputState.angle;
        }
        s.boosting = global.Controls.inputState.boosting && s.score > 130;
      } else if (s.isBot) {
        updateBotAI(s, dt);
      }

      // Smooth angular turn
      let diff = s.targetAngle - s.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = Math.max(2.6, 5.4 - s.radius * 0.08);
      const maxTurn = turnRate * dt;
      if (Math.abs(diff) <= maxTurn) {
        s.angle = s.targetAngle;
      } else {
        s.angle += Math.sign(diff) * maxTurn;
      }

      const canBoost = s.boosting && s.score > 130;
      if (s.id === playerId) {
        if (canBoost) global.SoundFX.startBoost();
        else global.SoundFX.stopBoost();
      }

      const speed = canBoost ? BOOST_SPEED : BASE_SPEED;
      const head = s.segments[0];
      const nx = head.x + Math.cos(s.angle) * speed * dt;
      const nz = head.z + Math.sin(s.angle) * speed * dt;

      // Boost cost & trail pellet
      if (canBoost) {
        s.score = Math.max(100, s.score - 24 * dt);
        s.boostDropAccum += dt;
        if (s.boostDropAccum > 0.22) {
          s.boostDropAccum = 0;
          const tail = s.segments[s.segments.length - 1];
          spawnPellet(tail.x, tail.z, 8, s.getSegmentColor(0, 0));
          spawnParticles(tail.x, 8, tail.z, s.getSegmentColor(0, 0), 2);
        }
      }

      // Move head & pull segments along path
      head.x = nx;
      head.z = nz;
      for (let k = 1; k < s.segments.length; k++) {
        const prev = s.segments[k - 1];
        const curr = s.segments[k];
        const dx = prev.x - curr.x;
        const dz = prev.z - curr.z;
        const d = Math.hypot(dx, dz);
        if (d > SEG_SPACING) {
          const move = d - SEG_SPACING;
          curr.x += (dx / d) * move;
          curr.z += (dz / d) * move;
        }
      }

      // Adjust segment count to match score
      const desiredLen = s.getDesiredLength();
      while (s.segments.length < desiredLen) {
        const last = s.segments[s.segments.length - 1];
        s.segments.push({ x: last.x, z: last.z });
      }
      while (s.segments.length > desiredLen && s.segments.length > 10) {
        s.segments.pop();
      }
      s.updateRadius();

      // Eat pellets
      const eatDist = s.radius + 14;
      for (let pIdx = pellets.length - 1; pIdx >= 0; pIdx--) {
        const p = pellets[pIdx];
        if (Math.hypot(p.x - head.x, p.z - head.z) < eatDist) {
          s.score += p.value;
          if (s.id === playerId) {
            global.SoundFX.playEat(p.value >= 20);
          }
          spawnParticles(p.x, 10, p.z, p.color, 4);
          pellets.splice(pIdx, 1);
        }
      }
    }

    // Replenish pellets
    while (pellets.length < PELLET_TARGET_COUNT) {
      spawnPellet();
    }

    // Collisions (Wall & Snake-vs-Snake)
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;
      const head = s.segments[0];

      // Wall collision
      if (Math.hypot(head.x, head.z) > ARENA_RADIUS - s.radius * 0.4) {
        killSnake(s, null, true);
        continue;
      }

      // Enemy body collision
      for (let j = 0; j < snakes.length; j++) {
        if (i === j) continue;
        const other = snakes[j];
        if (!other.alive) continue;
        const hitDist = s.radius * 0.72 + other.radius * 0.78;
        let hit = false;
        for (let segIdx = 0; segIdx < other.segments.length; segIdx++) {
          const seg = other.segments[segIdx];
          if (Math.hypot(head.x - seg.x, head.z - seg.z) < hitDist) {
            hit = true;
            break;
          }
        }
        if (hit) {
          killSnake(s, other, false);
          break;
        }
      }
    }

    // Respawn dead bots
    for (let i = 0; i < snakes.length; i++) {
      if (!snakes[i].alive && snakes[i].isBot) {
        snakes[i] = spawnBot(i);
      }
    }

    // Determine Leader
    let top = null;
    for (const s of snakes) {
      if (s.alive && (!top || s.score > top.score)) top = s;
    }
    leaderId = top ? top.id : null;

    updateParticles(dt);

    // Broadcast state if Host
    if (role === 'host') {
      netSyncTimer += dt;
      if (netSyncTimer >= 0.05) {
        netSyncTimer = 0;
        broadcastWorldState();
      }
    }
  }

  function killSnake(victim, killer, hitWall) {
    victim.alive = false;
    const head = victim.segments[0];
    spawnParticles(head.x, 15, head.z, victim.getSegmentColor(0, 0), 18);

    // Drop glowing mega orbs along body
    for (let i = 0; i < victim.segments.length; i += 2) {
      const seg = victim.segments[i];
      spawnPellet(
        seg.x + (Math.random() - 0.5) * 14,
        seg.z + (Math.random() - 0.5) * 14,
        28,
        victim.getSegmentColor(i, 0)
      );
    }

    if (killer) {
      killer.kills += 1;
      killer.score += 50;
      if (killer.id === playerId) {
        global.SoundFX.playKill();
      }
      addKillFeed(killer.name, victim.name);
    }

    if (victim.id === playerId) {
      global.SoundFX.playDeath();
      const finalScore = Math.floor(victim.score);
      if (finalScore > bestScore) {
        bestScore = finalScore;
        savePref('best_score', bestScore);
      }
      showGameOver(finalScore, killer ? killer.name : null, hitWall);
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 180 * dt;
      if (p.y < 2) p.y = 2;
    }
  }

  function broadcastWorldState() {
    const compactSnakes = snakes.filter(s => s.alive).map(s => ({
      id: s.id,
      name: s.name,
      skinId: s.skinId,
      score: Math.floor(s.score),
      kills: s.kills,
      angle: Number(s.angle.toFixed(2)),
      radius: Number(s.radius.toFixed(1)),
      boosting: s.boosting,
      segs: s.segments.map(seg => [Math.round(seg.x), Math.round(seg.z)])
    }));
    const compactPellets = pellets.slice(0, 200).map(p => [
      Math.round(p.x), Math.round(p.z), p.value, p.color
    ]);
    global.Network.broadcastState({
      snakes: compactSnakes,
      pellets: compactPellets,
      leaderId
    });
  }

  function applyRemoteWorldState(msg) {
    if (!msg.snakes) return;
    const prevPlayer = snakes.find(s => s.id === playerId);
    const wasAlive = prevPlayer ? prevPlayer.alive : true;

    snakes = msg.snakes.map(rs => {
      const s = new Snake({
        id: rs.id,
        name: rs.name,
        skinId: rs.skinId,
        x: rs.segs[0][0],
        z: rs.segs[0][1],
        score: rs.score,
        angle: rs.angle
      });
      s.kills = rs.kills || 0;
      s.boosting = !!rs.boosting;
      s.radius = rs.radius || 14;
      s.segments = rs.segs.map(pt => ({ x: pt[0], z: pt[1] }));
      return s;
    });

    if (msg.pellets) {
      pellets = msg.pellets.map(rp => ({
        x: rp[0],
        z: rp[1],
        value: rp[2],
        radius: rp[2] > 18 ? 9.5 : 5.5,
        color: rp[3],
        phase: (rp[0] + rp[1]) * 0.01
      }));
    }
    leaderId = msg.leaderId;

    const nowPlayer = snakes.find(s => s.id === playerId);
    if (wasAlive && !nowPlayer && running) {
      global.SoundFX.playDeath();
      showGameOver(prevPlayer ? Math.floor(prevPlayer.score) : 0, null, false);
    }
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!paused) {
      stepSimulation(dt);
    }

    const player = snakes.find(s => s.id === playerId && s.alive);
    if (player) {
      const head = player.segments[0];
      const zoom = 0.85 + Math.min(1.15, (player.radius - 11.5) * 0.065);
      engine.updateCamera(head.x, head.z, zoom, dt);
    } else if (snakes.length > 0 && snakes[0].alive) {
      const h = snakes[0].segments[0];
      engine.updateCamera(h.x, h.z, 1.15, dt);
    }

    engine.render({
      arenaRadius: ARENA_RADIUS,
      snakes,
      pellets,
      particles,
      playerId,
      leaderId
    }, dt);

    uiUpdateTimer += dt;
    if (uiUpdateTimer >= 0.12) {
      uiUpdateTimer = 0;
      updateHUD();
      drawMinimap();
    }

    requestAnimationFrame(loop);
  }

  function updateHUD() {
    const player = snakes.find(s => s.id === playerId);
    const sorted = [...snakes].filter(s => s.alive).sort((a, b) => b.score - a.score);
    const rankIdx = sorted.findIndex(s => s.id === playerId);

    const scoreEl = document.getElementById('hudScoreVal');
    const lenEl = document.getElementById('hudLengthVal');
    const killsEl = document.getElementById('hudKillsVal');
    const rankEl = document.getElementById('hudRankVal');

    if (scoreEl) scoreEl.textContent = player ? Math.floor(player.score) : '0';
    if (lenEl) lenEl.textContent = player ? player.segments.length : '0';
    if (killsEl) killsEl.textContent = player ? player.kills : '0';
    if (rankEl) rankEl.textContent = rankIdx >= 0 ? `#${rankIdx + 1}` : '-';

    const lbList = document.getElementById('leaderboardList');
    if (lbList) {
      const top = sorted.slice(0, 8);
      lbList.innerHTML = top.map((s, idx) => {
        const isMe = s.id === playerId;
        return `<div class="lb-row ${isMe ? 'lb-me' : ''}">
          <span class="lb-rank">${idx + 1}.</span>
          <span class="lb-name">${escapeHtml(s.name)}</span>
          <span class="lb-score">${Math.floor(s.score)}</span>
        </div>`;
      }).join('');
    }
  }

  function drawMinimap() {
    const canvas = document.getElementById('minimapCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const r = w / 2 - 4;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = darkMode ? 'rgba(8, 14, 28, 0.72)' : 'rgba(240, 248, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (const s of snakes) {
      if (!s.alive) continue;
      const head = s.segments[0];
      const mx = cx + (head.x / ARENA_RADIUS) * r;
      const mz = cy + (head.z / ARENA_RADIUS) * r;
      ctx.beginPath();
      ctx.arc(mx, mz, s.id === playerId ? 3.8 : (s.id === leaderId ? 3.2 : 2.0), 0, Math.PI * 2);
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
    setTimeout(() => {
      item.remove();
    }, 2800);
  }

  function showGameOver(score, killerName, hitWall) {
    const modal = document.getElementById('gameOverModal');
    if (!modal) return;
    document.getElementById('goFinalScore').textContent = score;
    document.getElementById('goBestScore').textContent = Math.max(score, bestScore);
    const reasonEl = document.getElementById('goReason');
    if (hitWall) {
      reasonEl.textContent = global.I18N.t('hitWall');
    } else if (killerName) {
      reasonEl.textContent = `${global.I18N.t('killedBy')}: ${killerName}`;
    } else {
      reasonEl.textContent = '';
    }
    modal.classList.remove('hidden');
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(id);
    if (target) target.classList.remove('hidden');
    const goModal = document.getElementById('gameOverModal');
    if (goModal) goModal.classList.add('hidden');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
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
      });
    });
  }

  function bindUI() {
    // Logo long-press for hidden native settings
    const logo = document.getElementById('brandLogo');
    if (logo) {
      let pressTimer = null;
      const startPress = () => {
        pressTimer = setTimeout(() => {
          if (global.AndroidBridge && global.AndroidBridge.openNativeSettings) {
            global.AndroidBridge.openNativeSettings();
          }
        }, 1400);
      };
      const cancelPress = () => {
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      };
      logo.addEventListener('mousedown', startPress);
      logo.addEventListener('mouseup', cancelPress);
      logo.addEventListener('mouseleave', cancelPress);
      logo.addEventListener('touchstart', startPress, { passive: true });
      logo.addEventListener('touchend', cancelPress);
    }

    // Language & Theme & Sound
    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      global.I18N.toggleLanguage();
      renderSkinSelector();
    });

    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      darkMode = !darkMode;
      savePref('theme', darkMode ? 'dark' : 'light');
      applyTheme();
    });

    const audioBtn = document.getElementById('audioToggleBtn');
    const syncAudioLabel = () => {
      const lbl = document.getElementById('audioBtnLabel');
      if (lbl) {
        const key = global.SoundFX.isEnabled() ? 'soundOn' : 'soundOff';
        lbl.setAttribute('data-i18n', key);
        lbl.textContent = global.I18N.t(key);
      }
    };
    syncAudioLabel();
    audioBtn?.addEventListener('click', () => {
      global.SoundFX.toggle();
      syncAudioLabel();
    });

    // Bot count & difficulty
    const botSlider = document.getElementById('botCountSlider');
    const botVal = document.getElementById('botCountVal');
    botSlider?.addEventListener('input', () => {
      botCount = parseInt(botSlider.value, 10) || 14;
      if (botVal) botVal.textContent = botCount;
    });

    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        global.SoundFX.playClick();
        difficulty = btn.getAttribute('data-diff');
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Main Menu Actions
    document.getElementById('playSoloBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      startSoloMatch();
    });

    document.getElementById('openHostBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      showScreen('hostScreen');
      const ips = global.Network.getHostIps();
      document.getElementById('hostIpText').textContent = ips[0] + ':8765';
    });

    document.getElementById('openJoinBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      showScreen('joinScreen');
    });

    // Controls Customizer
    document.getElementById('openCustomizerBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      initWorld(false);
      showScreen('gameScreen');
      global.Controls.setCustomizerActive(true);
      document.getElementById('customizerPanel').classList.remove('hidden');
      running = true;
      paused = true;
      lastTime = performance.now();
      requestAnimationFrame(loop);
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
      running = false;
      showScreen('menuScreen');
    });

    // Host Screen
    document.getElementById('startServerBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      const ok = global.Network.startHostServer();
      const statusEl = document.getElementById('hostServerStatus');
      if (ok) {
        statusEl.textContent = global.I18N.t('serverRunning');
        statusEl.classList.add('status-ok');
        const ips = global.Network.getHostIps();
        document.getElementById('hostIpText').textContent = ips[0] + ':8765';
        document.getElementById('launchHostMatchBtn').disabled = false;
      }
    });

    document.getElementById('copyIpBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      const ip = document.getElementById('hostIpText').textContent;
      if (global.AndroidBridge && global.AndroidBridge.copyToClipboard) {
        global.AndroidBridge.copyToClipboard(ip);
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(ip).catch(() => {});
      }
      const btn = document.getElementById('copyIpBtn');
      const old = btn.textContent;
      btn.textContent = global.I18N.t('copied');
      setTimeout(() => { btn.textContent = old; }, 1400);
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

    // Join Screen
    document.getElementById('scanLanBtn')?.addEventListener('click', async () => {
      global.SoundFX.playClick();
      const status = document.getElementById('joinStatusText');
      const list = document.getElementById('discoveredServersList');
      status.textContent = global.I18N.t('scanning');
      list.innerHTML = '';
      const servers = await global.Network.discoverServers();
      if (servers.length === 0) {
        status.textContent = global.I18N.t('noServerFound');
      } else {
        status.textContent = global.I18N.t('serverFound');
        list.innerHTML = servers.map(ip => `
          <button class="server-found-btn" data-ip="${ip}" type="button">
            <span>${ip}:8765</span>
            <span>${global.I18N.t('connectBtn')}</span>
          </button>
        `).join('');
        list.querySelectorAll('.server-found-btn').forEach(b => {
          b.addEventListener('click', () => connectToIp(b.getAttribute('data-ip')));
        });
      }
    });

    document.getElementById('manualConnectBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      const ip = document.getElementById('manualIpInput').value.trim();
      if (ip) connectToIp(ip);
    });

    document.getElementById('joinBackBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      showScreen('menuScreen');
    });

    // Game Over & In-Game Exit
    document.getElementById('playAgainBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      if (global.Network.getRole() === 'client') {
        global.Network.sendRespawn(getPlayerName(), selectedSkin);
        document.getElementById('gameOverModal').classList.add('hidden');
      } else if (global.Network.getRole() === 'host') {
        startHostMatch();
      } else {
        startSoloMatch();
      }
    });

    document.getElementById('goMenuBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      running = false;
      global.SoundFX.stopBoost();
      global.Network.stopHostServer();
      showScreen('menuScreen');
    });

    document.getElementById('exitMatchBtn')?.addEventListener('click', () => {
      global.SoundFX.playClick();
      running = false;
      global.SoundFX.stopBoost();
      global.Network.stopHostServer();
      showScreen('menuScreen');
    });

    // Network callbacks
    global.Network.setCallbacks({
      onPeersChanged: (peers) => {
        const list = document.getElementById('hostPeersList');
        if (list) {
          list.innerHTML = peers.map(p => `<div class="peer-chip">${escapeHtml(p.name)}</div>`).join('');
        }
      },
      onRemoteInput: (msg) => {
        const s = snakes.find(x => x.id === msg.id);
        if (s && s.alive) {
          s.targetAngle = msg.angle;
          s.boosting = !!msg.boosting;
        }
      },
      onRemoteRespawn: (msg) => {
        const idx = snakes.findIndex(x => x.id === msg.id);
        const pos = findSafeSpawn();
        const fresh = new Snake({
          id: msg.id,
          name: msg.name || 'Player',
          skinId: msg.skin || 'neon',
          isRemote: true,
          x: pos.x,
          z: pos.z,
          score: 120
        });
        if (idx >= 0) snakes[idx] = fresh;
        else snakes.push(fresh);
      },
      onMatchStart: () => {
        startClientMatch();
      },
      onWorldState: (msg) => {
        applyRemoteWorldState(msg);
      }
    });
  }

  async function connectToIp(ip) {
    const status = document.getElementById('joinStatusText');
    status.textContent = global.I18N.t('connecting');
    try {
      await global.Network.joinServer(ip, getPlayerName(), selectedSkin);
      status.textContent = global.I18N.t('connectedWait');
    } catch (e) {
      status.textContent = global.I18N.t('noServerFound');
    }
  }

  function bootstrap() {
    global.I18N.loadLanguage();
    global.SoundFX.init();
    loadPrefs();

    const glCanvas = document.getElementById('glCanvas');
    const labelCanvas = document.getElementById('labelCanvas');
    engine = new global.Engine3D(glCanvas, labelCanvas);

    global.Controls.init({
      joystick: document.getElementById('touchJoystick'),
      joystickKnob: document.getElementById('touchJoystickKnob'),
      boost: document.getElementById('touchBoostBtn'),
      hud: document.getElementById('topHudBar')
    });

    applyTheme();
    renderSkinSelector();
    bindUI();
    showScreen('menuScreen');
  }

  window.addEventListener('DOMContentLoaded', bootstrap);
})(window);
