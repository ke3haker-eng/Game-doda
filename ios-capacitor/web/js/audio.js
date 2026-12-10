(function (global) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let boostOsc = null;
  let boostSub = null;
  let boostGain = null;
  let eatCombo = 0;
  let lastEatTime = 0;

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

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
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function isEnabled() { return enabled; }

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
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playEat(isMega) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    if (now - lastEatTime < 0.45) eatCombo = (eatCombo + 1) % PENTATONIC.length;
    else eatCombo = 0;
    lastEatTime = now;

    const baseFreq = PENTATONIC[eatCombo];
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = isMega ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (isMega ? 1.5 : 1.25), now + (isMega ? 0.14 : 0.08));
    gain.gain.setValueAtTime(isMega ? 0.13 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isMega ? 0.16 : 0.09));
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + (isMega ? 0.17 : 0.1));

    if (isMega) {
      const shimmer = c.createOscillator();
      const sGain = c.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(baseFreq * 2.0, now + 0.03);
      sGain.gain.setValueAtTime(0.06, now + 0.03);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      shimmer.connect(sGain);
      sGain.connect(c.destination);
      shimmer.start(now + 0.03);
      shimmer.stop(now + 0.23);
    }
  }

  function playPowerup() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      gain.gain.setValueAtTime(0.09, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.18);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.2);
    });
  }

  function playKill() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.11, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.26);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.28);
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
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.5);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.5);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  function startBoost() {
    const c = ensureContext();
    if (!c || boostOsc) return;
    const now = c.currentTime;
    boostOsc = c.createOscillator();
    boostSub = c.createOscillator();
    boostGain = c.createGain();

    boostOsc.type = 'triangle';
    boostOsc.frequency.setValueAtTime(110, now);
    boostOsc.frequency.linearRampToValueAtTime(165, now + 0.22);

    boostSub.type = 'sine';
    boostSub.frequency.setValueAtTime(55, now);
    boostSub.frequency.linearRampToValueAtTime(82, now + 0.22);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);

    boostGain.gain.setValueAtTime(0.001, now);
    boostGain.gain.linearRampToValueAtTime(0.042, now + 0.12);

    boostOsc.connect(filter);
    boostSub.connect(filter);
    filter.connect(boostGain);
    boostGain.connect(c.destination);
    boostOsc.start(now);
    boostSub.start(now);
  }

  function stopBoost() {
    if (!boostOsc || !ctx) {
      boostOsc = null;
      boostSub = null;
      boostGain = null;
      return;
    }
    try {
      const now = ctx.currentTime;
      boostGain.gain.setValueAtTime(boostGain.gain.value, now);
      boostGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      boostOsc.stop(now + 0.09);
      if (boostSub) boostSub.stop(now + 0.09);
    } catch (e) {}
    boostOsc = null;
    boostSub = null;
    boostGain = null;
  }

  global.SoundFX = {
    init, isEnabled, setEnabled, toggle,
    playClick, playEat, playPowerup, playKill, playDeath,
    startBoost, stopBoost
  };
})(window);
