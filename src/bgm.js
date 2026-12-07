(function () {
  'use strict';

  const BGM_ENABLED_KEY = 'abyss07_bgm_enabled_v1';
  const BGM_VOLUME_KEY = 'abyss07_bgm_volume_v1';
  const DEFAULT_VOLUME = 0.58;
  const DUCK_FACTOR = 0.35;
  const SILENCE = 0.0001;

  const ZONE_PROFILES = Object.freeze({
    shallow: Object.freeze({
      id: 'shallow', rootHz: 110, scale: Object.freeze([1, 1.125, 1.25, 1.5, 1.667]),
      stepMs: 760, filterHz: 1250, padWave: 'triangle', pulseWave: 'triangle', depthFeel: 'calm',
    }),
    twilight: Object.freeze({
      id: 'twilight', rootHz: 98, scale: Object.freeze([1, 1.125, 1.2, 1.5, 1.6]),
      stepMs: 660, filterHz: 1050, padWave: 'triangle', pulseWave: 'sine', depthFeel: 'mysterious',
    }),
    midnight: Object.freeze({
      id: 'midnight', rootHz: 82.41, scale: Object.freeze([1, 1.067, 1.2, 1.414, 1.5]),
      stepMs: 560, filterHz: 880, padWave: 'sawtooth', pulseWave: 'sawtooth', depthFeel: 'tense',
    }),
    abyss: Object.freeze({
      id: 'abyss', rootHz: 65.41, scale: Object.freeze([1, 1.067, 1.2, 1.333, 1.5]),
      stepMs: 480, filterHz: 740, padWave: 'sawtooth', pulseWave: 'sawtooth', depthFeel: 'ominous',
    }),
  });

  // V9.2 Hollow Deep-Sea Ambient Profiles by Dive Depth (Acts 1–6)
  // Designed for serene, cavernous underwater silence & sparse harmonic resonance (zero harsh buzzing).
  const DEPTH_PROFILES = Object.freeze({
    1: Object.freeze({
      act: 1, name: '浅海前哨 · 200m', rootHz: 110, filterHz: 920, stepMs: 1150,
      scale: Object.freeze([1, 1.125, 1.25, 1.5, 1.667]), // warm major pentatonic
      droneWave: 'sine', pingWave: 'sine', echoFeedback: 0.36, echoWet: 0.42,
      pingChanceStep: 3, // sparse droplets
    }),
    2: Object.freeze({
      act: 2, name: '暮光暗流 · 1000m', rootHz: 92.5, filterHz: 720, stepMs: 1220,
      scale: Object.freeze([1, 1.125, 1.2, 1.5, 1.6]), // melancholic minor pentatonic
      droneWave: 'sine', pingWave: 'triangle', echoFeedback: 0.42, echoWet: 0.48,
      pingChanceStep: 4,
    }),
    3: Object.freeze({
      act: 3, name: '午夜海沟 · 2500m', rootHz: 73.42, filterHz: 520, stepMs: 1320,
      scale: Object.freeze([1, 1.067, 1.2, 1.333, 1.5]), // dark phrygian stillness
      droneWave: 'sine', pingWave: 'sine', echoFeedback: 0.48, echoWet: 0.54,
      pingChanceStep: 5,
    }),
    4: Object.freeze({
      act: 4, name: '极渊禁区 · 4000m', rootHz: 61.74, filterHz: 440, stepMs: 1400,
      scale: Object.freeze([1, 1.067, 1.2, 1.414, 1.5]), // cavernous hollow tritone
      droneWave: 'sine', pingWave: 'sine', echoFeedback: 0.52, echoWet: 0.58,
      pingChanceStep: 5,
    }),
    5: Object.freeze({
      act: 5, name: '深渊母巢 · 6000m', rootHz: 55.0, filterHz: 400, stepMs: 1440,
      scale: Object.freeze([1, 1.067, 1.2, 1.414, 1.5]), // deep abyssal void
      droneWave: 'sine', pingWave: 'sine', echoFeedback: 0.55, echoWet: 0.62,
      pingChanceStep: 6,
    }),
    6: Object.freeze({
      act: 6, name: '终局裂隙 · ∞m', rootHz: 49.0, filterHz: 380, stepMs: 1480,
      scale: Object.freeze([1, 1.059, 1.189, 1.414, 1.498]), // solemn singularity
      droneWave: 'sine', pingWave: 'sine', echoFeedback: 0.58, echoWet: 0.65,
      pingChanceStep: 6,
    }),
  });

  function getDepthProfile(act) {
    const key = Math.min(6, Math.max(1, Math.trunc(Number(act)) || 1));
    return DEPTH_PROFILES[key] || DEPTH_PROFILES[1];
  }

  function getZoneProfile(zoneId) {
    return typeof zoneId === 'string' && Object.hasOwn(ZONE_PROFILES, zoneId)
      ? ZONE_PROFILES[zoneId]
      : ZONE_PROFILES.shallow;
  }

  function clampVolume(volume) {
    return Math.min(1, Math.max(0, volume));
  }

  function dronePitch(profile) {
    return profile.id === 'abyss' ? profile.rootHz * 0.5 : profile.rootHz;
  }

  function closeContext(context) {
    try {
      Promise.resolve(context?.close?.()).catch(() => {});
    } catch {
      // Closing audio is best effort when the browser has already shut it down.
    }
  }

  function createBgmEngine({
    storage,
    ambientMode = false,
    AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext || null,
    setIntervalFn = (callback, delay) => globalThis.setInterval(callback, delay),
    clearIntervalFn = handle => globalThis.clearInterval(handle),
  } = {}) {
    try {
      if (storage === undefined) storage = globalThis.localStorage;
    } catch {
      // The browser can deny access to localStorage itself.
    }

    function readSetting(key) {
      try {
        return storage?.getItem(key);
      } catch {
        return undefined;
      }
    }

    function saveSetting(key, value) {
      try {
        storage?.setItem(key, value);
      } catch {
        // The in-memory setting still takes effect.
      }
    }

    let enabled = readSetting(BGM_ENABLED_KEY) !== '0';
    const storedVolume = Number.parseFloat(readSetting(BGM_VOLUME_KEY));
    let volume = Number.isFinite(storedVolume) ? clampVolume(storedVolume) : DEFAULT_VOLUME;
    let profile = ZONE_PROFILES.shallow;
    let boss = false;
    let ducked = false;
    let playing = false;
    let stepIndex = 0;
    let depthProfile = DEPTH_PROFILES[1];

    let ctx;
    let master;
    let filter;
    let echoDelay;
    let echoFilter;
    let echoFeedback;
    let echoWet;
    let compressor;
    let pendingResume;
    let scheduler;
    const voices = new Set();

    function stepMs() {
      if (ambientMode) return depthProfile.stepMs;
      return boss ? Math.round(profile.stepMs * 0.68) : profile.stepMs;
    }

    function masterLevel() {
      return enabled ? volume * (ducked ? DUCK_FACTOR : 1) : 0;
    }

    function updateParam(param, value, timeConstant) {
      const time = ctx.currentTime;
      param.cancelScheduledValues?.(time);
      if (timeConstant && param.setTargetAtTime) {
        param.setTargetAtTime(value, time, timeConstant);
      } else {
        param.value = value;
      }
    }

    function ensureContext() {
      if (ctx || !AudioContextClass) return ctx;

      let context;
      try {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = masterLevel();
        filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = ambientMode ? depthProfile.filterHz : profile.filterHz;
        filter.connect(master);

        // Cavernous underwater echo-reverb feedback loop for ambientMode
        if (ambientMode && typeof context.createDelay === 'function') {
          try {
            echoDelay = context.createDelay(1.5);
            echoDelay.delayTime.value = 0.44;
            echoFilter = context.createBiquadFilter();
            echoFilter.type = 'lowpass';
            echoFilter.frequency.value = 600;
            echoFeedback = context.createGain();
            echoFeedback.gain.value = depthProfile.echoFeedback;
            echoWet = context.createGain();
            echoWet.gain.value = depthProfile.echoWet;
            filter.connect(echoDelay);
            echoDelay.connect(echoFilter);
            echoFilter.connect(echoFeedback);
            echoFeedback.connect(echoDelay);
            echoFilter.connect(echoWet);
            echoWet.connect(master);
          } catch {
            echoDelay = echoFilter = echoFeedback = echoWet = undefined;
          }
        }

        let output = context.destination;
        try {
          compressor = context.createDynamicsCompressor?.();
          if (compressor) {
            compressor.connect(output);
            output = compressor;
          }
        } catch {
          compressor?.disconnect();
          compressor = undefined;
        }

        master.connect(output);
        ctx = context;
      } catch {
        disconnectGraph();
        closeContext(context);
      }
      return ctx;
    }

    function disconnectGraph() {
      echoDelay?.disconnect();
      echoFilter?.disconnect();
      echoFeedback?.disconnect();
      echoWet?.disconnect();
      filter?.disconnect();
      master?.disconnect();
      compressor?.disconnect();
      echoDelay = echoFilter = echoFeedback = echoWet = filter = master = compressor = undefined;
    }

    function resumeContext() {
      if (ctx.state !== 'suspended' || pendingResume) return;
      try {
        const resume = ctx.resume?.();
        if (resume) {
          pendingResume = resume;
          const clearPending = () => {
            if (pendingResume === resume) pendingResume = undefined;
          };
          Promise.resolve(resume).then(clearPending, clearPending);
        }
      } catch {
        // A later start can retry after a user gesture.
      }
    }

    function disconnectVoice(voice) {
      if (!voices.delete(voice)) return;
      voice.source.onended = null;
      voice.source.disconnect();
      voice.gain.disconnect();
    }

    function stopVoices() {
      for (const voice of voices) {
        disconnectVoice(voice);
        voice.source.stop(ctx.currentTime);
      }
    }

    function tone(time, { frequency, endFrequency, duration, attack, peak, type, drone = false }) {
      const source = ctx.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(frequency, time);
      if (endFrequency !== undefined) {
        source.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(SILENCE, time);
      gain.gain.exponentialRampToValueAtTime(peak, time + attack);
      gain.gain.exponentialRampToValueAtTime(SILENCE, time + duration);
      source.connect(gain);
      gain.connect(filter);

      const voice = { source, gain, drone };
      voices.add(voice);
      source.onended = () => disconnectVoice(voice);
      source.start(time);
      source.stop(time + duration);
    }

    function scheduleAmbientStep() {
      const time = ctx.currentTime;
      const step = stepIndex++;
      const seconds = stepMs() / 1000;
      const dp = depthProfile;

      // Layer 1 — Slow Breathing Abyssal Drone (every 8 steps, long 9s+ fade in/out, ultra-smooth sine)
      if (step % 8 === 0) {
        const subMult = dp.act >= 3 ? 0.5 : 1;
        tone(time, {
          frequency: dp.rootHz * subMult,
          duration: seconds * 8.4, attack: seconds * 2.8,
          peak: 0.22, type: dp.droneWave, drone: true,
        });
        // Hollow fifth or minor-sixth ghost overtone (very soft)
        const harm = dp.act >= 4 ? 1.498 : 1.5;
        tone(time, {
          frequency: dp.rootHz * harm,
          duration: seconds * 7.6, attack: seconds * 3.2,
          peak: 0.085, type: 'sine', drone: false,
        });
      }

      // Layer 2 — Sparse Isolated Underwater Droplet / Distant Sonar Resonance (generous silence between notes!)
      const gap = dp.pingChanceStep;
      if (step % gap === 1) {
        const noteIdx = Math.floor(step / gap) % dp.scale.length;
        const interval = dp.scale[(noteIdx * 2) % dp.scale.length];
        // Shallow: clear higher droplet (3x); Deep: cavernous mid-low echo (2x)
        const register = dp.act <= 2 ? (step % 2 === 0 ? 3 : 2) : (dp.act >= 5 && step % 12 === 1 ? 4 : 2);
        tone(time, {
          frequency: dp.rootHz * register * interval,
          duration: seconds * 2.4, attack: seconds * 0.22,
          peak: dp.act >= 4 ? 0.09 : 0.11, type: dp.pingWave,
        });
      }

      // Layer 3 — Distant Hull Resonance / Whale-like Glide (Act 2+, very rare: once every 12 steps)
      if (dp.act >= 2 && step % 12 === 6) {
        tone(time, {
          frequency: dp.rootHz * 1.2, endFrequency: dp.rootHz * 1.0,
          duration: seconds * 3.6, attack: seconds * 1.2,
          peak: 0.11, type: 'sine',
        });
      }

      // Layer 4 — Boss / Act 6 Solemn Slow Heartbeat Sub-Pulse (never fast or noisy!)
      if (boss || dp.act === 6) {
        if (step % 4 === 0) {
          tone(time, {
            frequency: dp.rootHz * 0.5, endFrequency: dp.rootHz * 0.42,
            duration: seconds * 0.85, attack: 0.04,
            peak: boss ? 0.22 : 0.14, type: 'sine',
          });
        } else if (boss && step % 4 === 1) {
          // Soft second heartbeat ("lub-dub ... silence ... silence")
          tone(time, {
            frequency: dp.rootHz * 0.46, endFrequency: dp.rootHz * 0.38,
            duration: seconds * 0.65, attack: 0.05,
            peak: 0.13, type: 'sine',
          });
        }
      }
    }

    function scheduleStep() {
      if (!playing || !enabled || ctx?.state !== 'running') return;
      if (ambientMode) {
        scheduleAmbientStep();
        return;
      }

      const time = ctx.currentTime;
      const step = stepIndex++;
      const seconds = stepMs() / 1000;

      // Layer 1 — Warm Chord Pad (root drone + harmonic fifth companion).
      if (step % 4 === 0) {
        tone(time, {
          frequency: dronePitch(profile), duration: seconds * 3.8, attack: seconds * 0.9,
          peak: 0.28, type: profile.padWave, drone: true,
        });
        tone(time, {
          frequency: dronePitch(profile) * 1.5, duration: seconds * 3.6, attack: seconds * 1.1,
          peak: 0.14, type: 'sine', drone: false,
        });
      }

      // Layer 2 — Rhythmic Deep Bassline.
      if (boss) {
        tone(time, {
          frequency: profile.rootHz * 0.5, endFrequency: profile.rootHz * 0.42,
          duration: seconds * 0.48, attack: 0.015, peak: 0.30, type: profile.pulseWave,
        });
      } else if (step % 2 === 0) {
        tone(time, {
          frequency: profile.rootHz * (step % 4 === 0 ? 1 : 0.75),
          duration: seconds * 0.65, attack: 0.02, peak: 0.24, type: 'triangle',
        });
      }

      // Layer 3 — Bioluminescent Sonar Arpeggio.
      if (boss || step % 2 === 0 || step % 4 === 3) {
        const interval = profile.scale[(step + Math.floor(step / 4)) % profile.scale.length];
        const register = step % 8 === 6 ? 3 : 2;
        tone(time, {
          frequency: profile.rootHz * register * interval, duration: seconds * 0.75,
          attack: 0.025, peak: 0.18, type: 'triangle',
        });
      }
    }

    function stopScheduler() {
      if (!scheduler) return;
      const { handle } = scheduler;
      scheduler = undefined;
      clearIntervalFn(handle);
    }

    function startScheduler(playNow) {
      if (scheduler) return;
      const timer = {};
      scheduler = timer;
      timer.handle = setIntervalFn(() => {
        if (scheduler === timer) scheduleStep();
      }, stepMs());
      if (playNow) scheduleStep();
    }

    function setEnabled(flag) {
      enabled = Boolean(flag);
      saveSetting(BGM_ENABLED_KEY, enabled ? '1' : '0');
      if (master) updateParam(master.gain, masterLevel());
      if (!enabled) {
        stopScheduler();
        stopVoices();
      } else if (playing) {
        start();
      }
      return enabled;
    }

    function setVolume(value) {
      if (!Number.isFinite(value)) return volume;
      volume = clampVolume(value);
      saveSetting(BGM_VOLUME_KEY, String(volume));
      if (master) updateParam(master.gain, masterLevel());
      return volume;
    }

    function setDucked(flag) {
      ducked = Boolean(flag);
      if (master) updateParam(master.gain, masterLevel(), 0.06);
      return ducked;
    }

    function setMood({ zoneId, boss: bossFlag } = {}) {
      const previousStep = stepMs();
      const previousProfile = profile;
      if (zoneId !== undefined) profile = getZoneProfile(zoneId);
      if (bossFlag !== undefined) boss = Boolean(bossFlag);

      if (filter && profile !== previousProfile) {
        updateParam(filter.frequency, profile.filterHz, 0.2);
        for (const voice of voices) {
          if (voice.drone) updateParam(voice.source.frequency, dronePitch(profile), 0.2);
        }
      }
      if (scheduler && previousStep !== stepMs()) {
        stopScheduler();
        startScheduler(false);
      }
    }

    function start() {
      playing = true;
      if (!enabled || !ensureContext()) return false;
      updateParam(master.gain, masterLevel());
      resumeContext();
      startScheduler(true);
      return true;
    }

    function stop() {
      playing = false;
      stopScheduler();
      if (master) updateParam(master.gain, 0);
      stopVoices();
      stepIndex = 0;
    }

    function dispose() {
      stop();
      const context = ctx;
      ctx = pendingResume = undefined;
      disconnectGraph();
      closeContext(context);
    }

    function setDepth(act, { boss: bossFlag, zoneId } = {}) {
      const prevStep = stepMs();
      const prevDepth = depthProfile;
      depthProfile = getDepthProfile(act);
      if (zoneId !== undefined) profile = getZoneProfile(zoneId);
      if (bossFlag !== undefined) boss = Boolean(bossFlag);

      if (ambientMode && ctx && depthProfile !== prevDepth) {
        if (filter) updateParam(filter.frequency, depthProfile.filterHz, 0.5);
        if (echoFeedback) updateParam(echoFeedback.gain, depthProfile.echoFeedback, 0.5);
        if (echoWet) updateParam(echoWet.gain, depthProfile.echoWet, 0.5);
        const subMult = depthProfile.act >= 3 ? 0.5 : 1;
        for (const voice of voices) {
          if (voice.drone) updateParam(voice.source.frequency, depthProfile.rootHz * subMult, 0.6);
        }
      }
      if (scheduler && prevStep !== stepMs()) {
        stopScheduler();
        startScheduler(false);
      }
      return depthProfile;
    }

    function getState() {
      return { enabled, volume, zoneId: profile.id, boss, ducked, playing, stepMs: stepMs() };
    }

    return {
      isEnabled: () => enabled,
      setEnabled,
      toggleEnabled: () => setEnabled(!enabled),
      getVolume: () => volume,
      setVolume,
      setDucked,
      setMood,
      setDepth,
      getDepth: () => depthProfile,
      start,
      stop,
      dispose,
      getState,
    };
  }

  const API = { BGM_ENABLED_KEY, BGM_VOLUME_KEY, DEFAULT_VOLUME, DUCK_FACTOR, ZONE_PROFILES, DEPTH_PROFILES, getZoneProfile, getDepthProfile, createBgmEngine };
  globalThis.AbyssBgm = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
