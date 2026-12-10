(function (global) {
  'use strict';

  const STORAGE_KEY = 'sa_controls_layout_v2';

  const DEFAULT_LAYOUT = {
    joystick:    { xPct: 14, yPct: 74, scale: 1.0 },
    boost:       { xPct: 86, yPct: 74, scale: 1.0 },
    hud:         { xPct: 50, yPct: 8,  scale: 1.0 },
    leaderboard: { xPct: 87, yPct: 24, scale: 1.0 },
    minimap:     { xPct: 10, yPct: 20, scale: 1.0 }
  };

  let layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  let customizerActive = false;
  let selectedId = 'joystick';
  let activeDrag = null; // { id, offsetX, offsetY, touchId }

  const inputState = {
    angle: 0,
    hasAngle: false,
    boosting: false,
    mouseActive: false,
    keys: {}
  };

  let joyEl, knobEl, boostEl, hudEl, lbEl, mapEl;
  let joyTouchId = null;
  let boostTouchId = null;

  function loadLayout() {
    try {
      let raw = null;
      if (global.AndroidBridge && global.AndroidBridge.loadPref) {
        raw = global.AndroidBridge.loadPref(STORAGE_KEY);
      }
      if (!raw) raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const k of Object.keys(DEFAULT_LAYOUT)) {
          if (parsed[k]) {
            layout[k] = {
              xPct: clamp(Number(parsed[k].xPct) || DEFAULT_LAYOUT[k].xPct, 4, 96),
              yPct: clamp(Number(parsed[k].yPct) || DEFAULT_LAYOUT[k].yPct, 4, 96),
              scale: clamp(Number(parsed[k].scale) || 1.0, 0.6, 1.8)
            };
          }
        }
      }
    } catch (e) {}
    applyLayout();
  }

  function saveLayout() {
    try {
      const json = JSON.stringify(layout);
      localStorage.setItem(STORAGE_KEY, json);
      if (global.AndroidBridge && global.AndroidBridge.savePref) {
        global.AndroidBridge.savePref(STORAGE_KEY, json);
      }
    } catch (e) {}
  }

  function resetLayout() {
    layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
    applyLayout();
    saveLayout();
    updateCustomizerUI();
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function applyLayout() {
    const map = {
      joystick: joyEl,
      boost: boostEl,
      hud: hudEl,
      leaderboard: lbEl,
      minimap: mapEl
    };
    for (const [id, el] of Object.entries(map)) {
      if (!el || !layout[id]) continue;
      el.style.left = layout[id].xPct + '%';
      el.style.top = layout[id].yPct + '%';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = `translate(-50%, -50%) scale(${layout[id].scale})`;
    }
  }

  function init(elements) {
    joyEl = elements.joystick;
    knobEl = elements.joystickKnob;
    boostEl = elements.boost;
    hudEl = elements.hud;
    lbEl = elements.leaderboard;
    mapEl = elements.minimap;

    loadLayout();
    bindGameplayInputs();
    bindCustomizerDrag();
  }

  function bindGameplayInputs() {
    if (joyEl) {
      joyEl.addEventListener('touchstart', (e) => {
        if (customizerActive) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoystickFromPoint(t.clientX, t.clientY);
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (customizerActive || joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === joyTouchId) {
            updateJoystickFromPoint(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        if (joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === joyTouchId) {
            joyTouchId = null;
            if (knobEl) knobEl.style.transform = 'translate(-50%, -50%)';
            break;
          }
        }
      };
      window.addEventListener('touchend', endJoy);
      window.addEventListener('touchcancel', endJoy);
    }

    if (boostEl) {
      boostEl.addEventListener('touchstart', (e) => {
        if (customizerActive) return;
        e.preventDefault();
        boostTouchId = e.changedTouches[0].identifier;
        inputState.boosting = true;
        boostEl.classList.add('active');
      }, { passive: false });

      const endBoost = (e) => {
        if (boostTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === boostTouchId) {
            boostTouchId = null;
            inputState.boosting = false;
            boostEl.classList.remove('active');
            break;
          }
        }
      };
      window.addEventListener('touchend', endBoost);
      window.addEventListener('touchcancel', endBoost);

      boostEl.addEventListener('mousedown', (e) => {
        if (customizerActive) return;
        e.stopPropagation();
        inputState.boosting = true;
        boostEl.classList.add('active');
      });
      window.addEventListener('mouseup', () => {
        if (!customizerActive && boostTouchId === null) {
          inputState.boosting = false;
          if (boostEl) boostEl.classList.remove('active');
        }
      });
    }

    const canvasArea = document.getElementById('gameCanvasWrap');
    if (canvasArea) {
      canvasArea.addEventListener('mousemove', (e) => {
        if (customizerActive) return;
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        if (Math.hypot(dx, dy) > 12) {
          inputState.angle = Math.atan2(dy, dx);
          inputState.hasAngle = true;
          inputState.mouseActive = true;
        }
      });

      canvasArea.addEventListener('mousedown', (e) => {
        if (customizerActive || e.button !== 0) return;
        inputState.boosting = true;
      });
    }

    window.addEventListener('keydown', (e) => {
      inputState.keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft') inputState.boosting = true;
      updateAngleFromKeys();
    });

    window.addEventListener('keyup', (e) => {
      inputState.keys[e.code] = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft') inputState.boosting = false;
      updateAngleFromKeys();
    });
  }

  function updateAngleFromKeys() {
    let kx = 0, ky = 0;
    if (inputState.keys['KeyW'] || inputState.keys['ArrowUp']) ky -= 1;
    if (inputState.keys['KeyS'] || inputState.keys['ArrowDown']) ky += 1;
    if (inputState.keys['KeyA'] || inputState.keys['ArrowLeft']) kx -= 1;
    if (inputState.keys['KeyD'] || inputState.keys['ArrowRight']) kx += 1;
    if (kx !== 0 || ky !== 0) {
      inputState.angle = Math.atan2(ky, kx);
      inputState.hasAngle = true;
    }
  }

  function updateJoystickFromPoint(px, py) {
    if (!joyEl) return;
    const rect = joyEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = px - cx;
    const dy = py - cy;
    const maxDist = rect.width * 0.38;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      inputState.angle = Math.atan2(dy, dx);
      inputState.hasAngle = true;
    }
    const clamped = Math.min(dist, maxDist);
    const ang = Math.atan2(dy, dx);
    if (knobEl) {
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    }
  }

  function bindCustomizerDrag() {
    const items = [
      { id: 'joystick', el: joyEl },
      { id: 'boost', el: boostEl },
      { id: 'hud', el: hudEl },
      { id: 'leaderboard', el: lbEl },
      { id: 'minimap', el: mapEl }
    ];

    const startDrag = (id, el, clientX, clientY, touchId) => {
      if (!customizerActive) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      activeDrag = {
        id,
        offsetX: clientX - centerX,
        offsetY: clientY - centerY,
        touchId: touchId !== undefined ? touchId : null
      };
      selectedId = id;
      updateCustomizerUI();
    };

    const moveDrag = (clientX, clientY) => {
      if (!customizerActive || !activeDrag) return;
      const targetX = clientX - activeDrag.offsetX;
      const targetY = clientY - activeDrag.offsetY;
      layout[activeDrag.id].xPct = clamp((targetX / window.innerWidth) * 100, 4, 96);
      layout[activeDrag.id].yPct = clamp((targetY / window.innerHeight) * 100, 4, 96);
      applyLayout();
    };

    const endDrag = () => {
      if (activeDrag) {
        activeDrag = null;
        saveLayout();
      }
    };

    items.forEach(({ id, el }) => {
      if (!el) return;

      el.addEventListener('mousedown', (e) => {
        if (!customizerActive) return;
        e.preventDefault();
        e.stopPropagation();
        startDrag(id, el, e.clientX, e.clientY, null);
      });

      el.addEventListener('touchstart', (e) => {
        if (!customizerActive) return;
        e.preventDefault();
        e.stopPropagation();
        const t = e.changedTouches[0];
        if (t) startDrag(id, el, t.clientX, t.clientY, t.identifier);
      }, { passive: false });
    });

    window.addEventListener('mousemove', (e) => {
      if (!customizerActive || !activeDrag || activeDrag.touchId !== null) return;
      moveDrag(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (activeDrag && activeDrag.touchId === null) endDrag();
    });

    window.addEventListener('touchmove', (e) => {
      if (!customizerActive || !activeDrag || activeDrag.touchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeDrag.touchId) {
          e.preventDefault();
          moveDrag(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const onTouchFinish = (e) => {
      if (!activeDrag || activeDrag.touchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeDrag.touchId) {
          endDrag();
          break;
        }
      }
    };
    window.addEventListener('touchend', onTouchFinish);
    window.addEventListener('touchcancel', onTouchFinish);
  }

  function setCustomizerActive(active) {
    customizerActive = !!active;
    activeDrag = null;
    [joyEl, boostEl, hudEl, lbEl, mapEl].forEach(el => {
      if (el) el.classList.toggle('customizing', customizerActive);
    });
    if (customizerActive) updateCustomizerUI();
    else saveLayout();
  }

  function setSelectedScale(scaleVal) {
    if (!layout[selectedId]) return;
    layout[selectedId].scale = clamp(Number(scaleVal), 0.6, 1.8);
    applyLayout();
    saveLayout();
    updateCustomizerUI();
  }

  function updateCustomizerUI() {
    [
      { id: 'joystick', el: joyEl },
      { id: 'boost', el: boostEl },
      { id: 'hud', el: hudEl },
      { id: 'leaderboard', el: lbEl },
      { id: 'minimap', el: mapEl }
    ].forEach(({ id, el }) => {
      if (el) el.classList.toggle('selected-ctrl', customizerActive && id === selectedId);
    });

    const nameEl = document.getElementById('customizerSelectedName');
    const slider = document.getElementById('controlScaleSlider');
    const valEl = document.getElementById('controlScaleVal');
    if (nameEl && global.I18N) {
      const mapName = {
        joystick: global.I18N.t('ctrlJoystick'),
        boost: global.I18N.t('ctrlBoost'),
        hud: global.I18N.t('ctrlHud'),
        leaderboard: global.I18N.t('ctrlLeaderboard'),
        minimap: global.I18N.t('ctrlMinimap')
      };
      nameEl.textContent = mapName[selectedId] || selectedId;
    }
    if (slider && layout[selectedId]) slider.value = layout[selectedId].scale.toFixed(2);
    if (valEl && layout[selectedId]) valEl.textContent = layout[selectedId].scale.toFixed(2) + 'x';
  }

  global.Controls = {
    init,
    inputState,
    setCustomizerActive,
    setSelectedScale,
    resetLayout,
    saveLayout
  };
})(window);
