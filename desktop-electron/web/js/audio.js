(function (global) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let boostOsc = null;
  let boostGain = null;

  function init() {
    try {
      const saved = (global.AndroidBridge && global.AndroidBridge.loadPref)
        ? global.AndroidBridge.loadPref('audio_enabled')
        : localStorage.getItem('sa_audio');
      if (saved === 'false') enabled = false;
    } catch (e) {}
  }

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(val) {
    enabled = !!val;
    if (!enabled) stopBoost();
    try {
      localStorage.setItem('sa_audio', String(enabled));
      if (global.AndroidBridge && global.AndroidBridge.savePref) {
        global.AndroidBridge.savePref('audio_enabled', String(enabled));
      }
    } catch (e) {}
  }

  function toggle() {
    setEnabled(!enabled);
    if (enabled) playClick();
    return enabled;
  }

  function playClick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playEat(isMega) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = isMega ? 'sine' : 'triangle';
    const base = isMega ? 520 : 440 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (isMega ? 1.75 : 1.35), now + (isMega ? 0.14 : 0.07));
    gain.gain.setValueAtTime(isMega ? 0.14 : 0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isMega ? 0.16 : 0.08));
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + (isMega ? 0.17 : 0.09));
  }

  function playKill() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.11, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  function playDeath() {
    const c = ensureContext();
    if (!c) return;
    stopBoost();
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  function startBoost() {
    const c = ensureContext();
    if (!c || boostOsc) return;
    const now = c.currentTime;
    boostOsc = c.createOscillator();
    boostGain = c.createGain();
    boostOsc.type = 'sawtooth';
    boostOsc.frequency.setValueAtTime(95, now);
    boostOsc.frequency.linearRampToValueAtTime(140, now + 0.25);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    boostGain.gain.setValueAtTime(0.001, now);
    boostGain.gain.linearRampToValueAtTime(0.045, now + 0.12);

    boostOsc.connect(filter);
    filter.connect(boostGain);
    boostGain.connect(c.destination);
    boostOsc.start(now);
  }

  function stopBoost() {
    if (!boostOsc || !ctx) {
      boostOsc = null;
      boostGain = null;
      return;
    }
    try {
      const now = ctx.currentTime;
      boostGain.gain.setValueAtTime(boostGain.gain.value, now);
      boostGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      boostOsc.stop(now + 0.09);
    } catch (e) {}
    boostOsc = null;
    boostGain = null;
  }

  global.SoundFX = {
    init,
    isEnabled,
    setEnabled,
    toggle,
    playClick,
    playEat,
    playKill,
    playDeath,
    startBoost,
    stopBoost
  };
})(window);
