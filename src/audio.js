(function () {
  'use strict';

  const MUTE_KEY = 'abyss07_audio_muted_v1';
  const MASTER_GAIN = 0.32;
  const SILENCE = 0.0001;
  const COMBAT_GAPS = { shoot: 55, explosion: 80, kill: 60, thorns: 120 };
  const EVOLVE_ROOTS = new Map([
    ['plasma', 220], ['heavy', 110], ['cryo', 261.63],
    ['beacon', 196], ['thorns', 146.83], ['nano', 164.81],
  ]);

  function createAudioEngine({
    storage,
    AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext || null,
    nowFn = () => globalThis.performance?.now?.() ?? Date.now(),
  } = {}) {
    let muted = false;
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      muted = storage?.getItem(MUTE_KEY) === '1';
    } catch {
      // Audio stays available when storage is denied.
    }

    let ctx;
    let master;
    let noiseBuffer;
    let pendingResume;
    let suspendedSoundTime;
    const lastPlayed = new Map();

    function setMuted(flag) {
      muted = Boolean(flag);
      if (master) master.gain.value = muted ? 0 : MASTER_GAIN;
      try {
        storage?.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // The in-memory setting still takes effect.
      }
      return muted;
    }

    function ensureContext() {
      if (ctx || !AudioContextClass) return ctx;

      try {
        const context = new AudioContextClass();
        const gain = context.createGain();
        gain.gain.value = muted ? 0 : MASTER_GAIN;

        let output = context.destination;
        try {
          const compressor = context.createDynamicsCompressor?.();
          if (compressor) {
            compressor.connect(output);
            output = compressor;
          }
        } catch {
          // The master gain also works as the final output stage.
        }

        gain.connect(output);
        master = gain;
        ctx = context;
      } catch {
        // Context creation can fail when Web Audio is unavailable.
      }
      return ctx;
    }

    function resumeContext() {
      if (ctx.state !== 'suspended') return;
      try {
        const resume = ctx.resume?.();
        if (resume) {
          pendingResume = resume;
          const clearPending = () => {
            if (pendingResume === resume) pendingResume = undefined;
          };
          resume.then(clearPending, clearPending);
        }
      } catch {
        // A later unlock can retry when a user gesture is available.
      }
    }

    function unlock() {
      if (!ensureContext()) return false;
      resumeContext();
      return true;
    }

    function play(render, key) {
      if (muted) return;
      const now = key ? nowFn() : 0;
      if (key && now - (lastPlayed.get(key) ?? -Infinity) < COMBAT_GAPS[key]) return;
      if (!ensureContext()) return;
      if (!pendingResume) resumeContext();
      const time = ctx.currentTime;

      if (ctx.state === 'suspended') {
        // Avoid piling sounds onto the same instant while the audio clock is stopped.
        if (suspendedSoundTime === time) return;
        suspendedSoundTime = time;
      } else {
        suspendedSoundTime = undefined;
      }

      render(time);
      if (key) lastPlayed.set(key, now);
    }

    function envelope(source, time, duration, peak, attack, filter) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(SILENCE, time);
      gain.gain.exponentialRampToValueAtTime(peak, time + attack);
      gain.gain.exponentialRampToValueAtTime(SILENCE, time + duration);
      if (filter) {
        source.connect(filter);
        filter.connect(gain);
      } else {
        source.connect(gain);
      }
      gain.connect(master);
      source.onended = () => {
        source.disconnect();
        filter?.disconnect();
        gain.disconnect();
      };
      source.start(time);
      source.stop(time + duration);
    }

    function sweep(param, from, to, time, duration) {
      param.setValueAtTime(from, time);
      if (to !== from) param.exponentialRampToValueAtTime(to, time + duration);
    }

    function tone(time, { from, to = from, duration, peak, type = 'sine', attack = 0.005 }) {
      const oscillator = ctx.createOscillator();
      oscillator.type = type;
      sweep(oscillator.frequency, from, to, time, duration);
      envelope(oscillator, time, duration, peak, attack);
    }

    function noise(time, { from, to, duration, peak, type = 'bandpass' }) {
      if (!ctx.createBuffer || !ctx.createBufferSource || !ctx.createBiquadFilter) return;
      if (!noiseBuffer) {
        noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.26), ctx.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      sweep(filter.frequency, from, to, time, duration);
      envelope(source, time, duration, peak, 0.003, filter);
    }

    function playUiClick() {
      play(time => {
        tone(time, { from: 1580, to: 520, duration: 0.04, peak: 0.15, type: 'triangle', attack: 0.001 });
      });
    }

    function playPlace() {
      play(time => {
        tone(time, { from: 190, to: 64, duration: 0.11, peak: 0.42, type: 'triangle' });
        tone(time, { from: 980, to: 630, duration: 0.045, peak: 0.12, type: 'square', attack: 0.002 });
      });
    }

    function playUpgrade(level = 2) {
      const root = 440 * 2 ** ((Math.min(5, Math.max(2, level)) - 2) / 6);
      play(time => {
        tone(time, { from: root, duration: 0.14, peak: 0.22, type: 'triangle' });
        tone(time + 0.075, { from: root * 1.5, duration: 0.22, peak: 0.24, type: 'triangle' });
      });
    }

    function playEvolve(branchId) {
      const root = EVOLVE_ROOTS.get(branchId) ?? 174.61;
      play(time => {
        tone(time, { from: root / 4, to: root / 2, duration: 0.52, peak: 0.35, attack: 0.14 });
        tone(time + 0.03, { from: root, duration: 0.49, peak: 0.21, type: 'triangle', attack: 0.075 });
        tone(time + 0.06, { from: root * 1.5, duration: 0.46, peak: 0.16, type: 'triangle', attack: 0.075 });
        tone(time + 0.09, { from: root * 2, duration: 0.43, peak: 0.14, attack: 0.085 });
      });
    }

    function playSell() {
      play(time => {
        tone(time, { from: 1020, to: 720, duration: 0.075, peak: 0.18, type: 'triangle' });
        tone(time + 0.05, { from: 430, to: 190, duration: 0.09, peak: 0.23, type: 'square' });
      });
    }

    function playShoot(branch = null) {
      play(time => {
        if (branch === 'plasma') {
          tone(time, { from: 2440, to: 610, duration: 0.055, peak: 0.17, type: 'sawtooth', attack: 0.002 });
        } else if (branch === 'heavy') {
          tone(time, { from: 130, to: 40, duration: 0.22, peak: 0.43, type: 'triangle' });
          noise(time, { from: 500, to: 110, duration: 0.12, peak: 0.28, type: 'lowpass' });
        } else {
          tone(time, { from: 780, to: 210, duration: 0.075, peak: 0.22, type: 'triangle' });
        }
      }, 'shoot');
    }

    function playExplosion() {
      play(time => {
        noise(time, { from: 920, to: 155, duration: 0.26, peak: 0.47, type: 'lowpass' });
        tone(time, { from: 94, to: 36, duration: 0.25, peak: 0.39 });
      }, 'explosion');
    }

    function playKill(kind = 'small') {
      play(time => {
        if (kind === 'giant') {
          tone(time, { from: 112, to: 44, duration: 0.26, peak: 0.34, type: 'triangle' });
          tone(time, { from: 222, to: 88, duration: 0.19, peak: 0.12 });
        } else if (kind === 'medium') {
          noise(time, { from: 1200, to: 350, duration: 0.09, peak: 0.28 });
          tone(time, { from: 255, to: 92, duration: 0.11, peak: 0.27, type: 'triangle' });
        } else {
          tone(time, { from: 465, to: 170, duration: 0.055, peak: 0.20, attack: 0.002 });
        }
      }, 'kill');
    }

    function playCoreHit() {
      play(time => {
        tone(time, { from: 125, to: 42, duration: 0.22, peak: 0.48, type: 'triangle', attack: 0.003 });
        noise(time, { from: 690, to: 130, duration: 0.15, peak: 0.35, type: 'lowpass' });
        tone(time + 0.07, { from: 530, to: 465, duration: 0.15, peak: 0.16, type: 'square' });
      });
    }

    function playSonar() {
      play(time => {
        tone(time, { from: 1320, duration: 0.46, peak: 0.35, attack: 0.012 });
        tone(time + 0.18, { from: 1320, duration: 0.39, peak: 0.095, attack: 0.016 });
        tone(time + 0.34, { from: 1320, duration: 0.41, peak: 0.035, attack: 0.024 });
      });
    }

    function playFreeze() {
      play(time => {
        tone(time, { from: 980, to: 2440, duration: 0.32, peak: 0.20, attack: 0.03 });
        tone(time + 0.035, { from: 1470, to: 3650, duration: 0.275, peak: 0.11, type: 'triangle', attack: 0.04 });
      });
    }

    function playThorns() {
      play(time => {
        noise(time, { from: 3400, to: 790, duration: 0.14, peak: 0.31 });
        tone(time, { from: 1660, to: 250, duration: 0.12, peak: 0.19, type: 'sawtooth', attack: 0.002 });
      }, 'thorns');
    }

    function playWaveStart(isBoss = false) {
      play(time => {
        if (isBoss) {
          tone(time, { from: 98, to: 110, duration: 0.62, peak: 0.38, type: 'triangle', attack: 0.15 });
          tone(time + 0.07, { from: 147, to: 165, duration: 0.55, peak: 0.24, type: 'sawtooth', attack: 0.17 });
        } else {
          tone(time, { from: 580, duration: 0.13, peak: 0.22, type: 'triangle' });
          tone(time + 0.105, { from: 870, duration: 0.19, peak: 0.24, type: 'triangle' });
        }
      });
    }

    function playPause() {
      play(time => {
        tone(time, { from: 570, duration: 0.065, peak: 0.13, attack: 0.008 });
        tone(time + 0.055, { from: 380, duration: 0.075, peak: 0.12, attack: 0.008 });
      });
    }

    function playCountdown(seconds) {
      if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3) return;
      play(time => {
        if (seconds === 0) {
          tone(time, { from: 1040, duration: 0.13, peak: 0.21, type: 'triangle' });
          tone(time + 0.055, { from: 1560, duration: 0.18, peak: 0.22, type: 'triangle' });
        } else {
          tone(time, { from: 760, duration: 0.075, peak: 0.20, type: 'triangle', attack: 0.002 });
        }
      });
    }

    return {
      isMuted: () => muted,
      setMuted,
      toggleMute: () => setMuted(!muted),
      unlock,
      playUiClick,
      playPlace,
      playUpgrade,
      playEvolve,
      playSell,
      playShoot,
      playExplosion,
      playKill,
      playCoreHit,
      playSonar,
      playFreeze,
      playThorns,
      playWaveStart,
      playPause,
      playCountdown,
    };
  }

  const API = { MUTE_KEY, createAudioEngine };
  globalThis.AbyssAudio = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
