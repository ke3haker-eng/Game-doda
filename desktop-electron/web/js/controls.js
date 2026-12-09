(function (global) {
  'use strict';

  const STORAGE_KEY = 'sa_controls_layout_v1';

  const DEFAULT_LAYOUT = {
    joystick: { xPct: 14, yPct: 76, scale: 1.0 },
    boost: { xPct: 86, yPct: 76, scale: 1.0 },
    hud: { xPct: 50, yPct: 8, scale: 1.0 }
  };

  let layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  let customizerActive = false;
  let selectedId = 'joystick';

  const inputState = {
    angle: 0,
    hasAngle: false,
    boosting: false,
    mouseActive: false,
    keys: {}
  };

  let joyEl, knobEl, boostEl, hudEl;
  let joyTouchId = null;
  let boostTouchId = null;

  function loadLayout() {
    try {
      let raw = null;
      if (global.AndroidBridge && global.AndroidBridge.loadPref) {
        raw = global.AndroidBridge.loadPref(STORAGE_KEY);
      }
      if (!raw) {
        raw = localStorage.getItem(STORAGE_KEY);
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const k of Object.keys(DEFAULT_LAYOUT)) {
          if (parsed[k]) {
            layout[k] = {
              xPct: clamp(Number(parsed[k].xPct) || DEFAULT_LAYOUT[k].xPct, 5, 95),
              yPct: clamp(Number(parsed[k].yPct) || DEFAULT_LAYOUT[k].yPct, 5, 95),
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
    const map = { joystick: joyEl, boost: boostEl, hud: hudEl };
    for (const [id, el] of Object.entries(map)) {
      if (!el || !layout[id]) continue;
      el.style.left = layout[id].xPct + '%';
      el.style.top = layout[id].yPct + '%';
      el.style.transform = `translate(-50%, -50%) scale(${layout[id].scale})`;
    }
  }

  function init(elements) {
    joyEl = elements.joystick;
    knobEl = elements.joystickKnob;
    boostEl = elements.boost;
    hudEl = elements.hud;

    loadLayout();
    bindGameplayInputs();
    bindCustomizerDrag();
  }

  function bindGameplayInputs() {
    // Joystick Touch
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

    // Boost Touch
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

      // Mouse click on boost button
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

    // Desktop Mouse Steering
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

    // Keyboard WASD / Arrows + Space
    window.addEventListener('keydown', (e) => {
      inputState.keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        inputState.boosting = true;
      }
      updateAngleFromKeys();
    });

    window.addEventListener('keyup', (e) => {
      inputState.keys[e.code] = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        inputState.boosting = false;
      }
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
      { id: 'hud', el: hudEl }
    ];

    items.forEach(({ id, el }) => {
      if (!el) return;
      let dragging = false;

      const startDrag = (clientX, clientY) => {
        if (!customizerActive) return;
        dragging = true;
        selectedId = id;
        updateCustomizerUI();
      };

      const moveDrag = (clientX, clientY) => {
        if (!customizerActive || !dragging) return;
        layout[id].xPct = clamp((clientX / window.innerWidth) * 100, 6, 94);
        layout[id].yPct = clamp((clientY / window.innerHeight) * 100, 6, 94);
        applyLayout();
      };

      const endDrag = () => {
        if (dragging) {
          dragging = false;
          saveLayout();
        }
      };

      el.addEventListener('mousedown', (e) => {
        if (!customizerActive) return;
        e.preventDefault();
        e.stopPropagation();
        startDrag(e.clientX, e.clientY);
      });
      window.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
      window.addEventListener('mouseup', endDrag);

      el.addEventListener('touchstart', (e) => {
        if (!customizerActive) return;
        e.preventDefault();
        e.stopPropagation();
        const t = e.touches[0];
        startDrag(t.clientX, t.clientY);
      }, { passive: false });
      window.addEventListener('touchmove', (e) => {
        if (!customizerActive || !dragging) return;
        const t = e.touches[0];
        moveDrag(t.clientX, t.clientY);
      }, { passive: false });
      window.addEventListener('touchend', endDrag);
    });
  }

  function setCustomizerActive(active) {
    customizerActive = !!active;
    [joyEl, boostEl, hudEl].forEach(el => {
      if (el) el.classList.toggle('customizing', customizerActive);
    });
    if (customizerActive) {
      updateCustomizerUI();
    } else {
      saveLayout();
    }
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
      { id: 'hud', el: hudEl }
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
        hud: global.I18N.t('ctrlHud')
      };
      nameEl.textContent = mapName[selectedId] || selectedId;
    }
    if (slider && layout[selectedId]) {
      slider.value = layout[selectedId].scale.toFixed(2);
    }
    if (valEl && layout[selectedId]) {
      valEl.textContent = layout[selectedId].scale.toFixed(2) + 'x';
    }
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
