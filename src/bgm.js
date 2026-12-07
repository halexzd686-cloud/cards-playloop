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

  const TRACK_STYLES = Object.freeze([
    Object.freeze({ id: 'sonar_voyage', name: '深海潜航', tempoMult: 1, transpose: 1 }),
    Object.freeze({ id: 'azure_drift', name: '幽蓝漂流', tempoMult: 1.08, transpose: 1.125 }),
    Object.freeze({ id: 'wreckage_echo', name: '沉船回响', tempoMult: 0.96, transpose: 0.89 }),
    Object.freeze({ id: 'rift_pulse', name: '裂隙脉动', tempoMult: 0.88, transpose: 1.2 }),
  ]);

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
    let trackIndex = 0;

    let ctx;
    let master;
    let filter;
    let compressor;
    let pendingResume;
    let scheduler;
    const voices = new Set();

    function currentTrack() {
      return TRACK_STYLES[trackIndex] || TRACK_STYLES[0];
    }

    function stepMs() {
      const base = boss ? Math.round(profile.stepMs * 0.68) : profile.stepMs;
      return trackIndex === 0 ? base : Math.round(base * currentTrack().tempoMult);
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
        filter.frequency.value = profile.filterHz;
        filter.connect(master);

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
      filter?.disconnect();
      master?.disconnect();
      compressor?.disconnect();
      filter = master = compressor = undefined;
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

    function scheduleStep() {
      if (!playing || !enabled || ctx?.state !== 'running') return;

      const time = ctx.currentTime;
      const step = stepIndex++;
      const seconds = stepMs() / 1000;
      const track = currentTrack();
      const pitchShift = track.transpose;

      if (trackIndex === 1) {
        // Track 1 — Azure Drift: gentle pentatonic arpeggio + warm sine octaves
        if (step % 4 === 0) {
          tone(time, {
            frequency: dronePitch(profile) * pitchShift, duration: seconds * 4.2, attack: seconds * 1.1,
            peak: 0.24, type: 'sine', drone: true,
          });
          tone(time, {
            frequency: dronePitch(profile) * pitchShift * 1.25, duration: seconds * 3.8, attack: seconds * 1.2,
            peak: 0.13, type: 'triangle', drone: false,
          });
        }
        if (boss || step % 2 === 0) {
          const bassRatio = step % 8 < 4 ? 1 : 0.875;
          tone(time, {
            frequency: profile.rootHz * pitchShift * bassRatio,
            duration: seconds * 0.85, attack: 0.04, peak: 0.2, type: 'sine',
          });
        }
        const driftOrder = [0, 2, 3, 4, 3, 2, 1, 2];
        const interval = profile.scale[driftOrder[step % driftOrder.length] % profile.scale.length];
        tone(time, {
          frequency: profile.rootHz * pitchShift * (step % 4 === 3 ? 4 : 2) * interval,
          duration: seconds * 0.95, attack: 0.05, peak: 0.15, type: 'sine',
        });
        return;
      }

      if (trackIndex === 2) {
        // Track 2 — Wreckage Echo: moody syncopated bass + metallic bell harmonics
        if (step % 6 === 0) {
          tone(time, {
            frequency: dronePitch(profile) * pitchShift, duration: seconds * 5.2, attack: seconds * 1.2,
            peak: 0.26, type: 'triangle', drone: true,
          });
        }
        if (boss || step % 3 === 0 || step % 6 === 4) {
          const bMult = step % 6 === 4 ? 0.75 : 1;
          tone(time, {
            frequency: profile.rootHz * pitchShift * bMult, endFrequency: profile.rootHz * pitchShift * bMult * 0.96,
            duration: seconds * 0.55, attack: 0.02, peak: 0.26, type: profile.pulseWave,
          });
        }
        if (step % 3 === 1 || step % 8 === 5) {
          const interval = profile.scale[(step * 2) % profile.scale.length];
          tone(time, {
            frequency: profile.rootHz * pitchShift * 3 * interval,
            duration: seconds * 1.35, attack: 0.015, peak: 0.16, type: 'sine',
          });
          tone(time, {
            frequency: profile.rootHz * pitchShift * 4.5 * interval,
            duration: seconds * 0.85, attack: 0.01, peak: 0.07, type: 'triangle',
          });
        }
        return;
      }

      if (trackIndex === 3) {
        // Track 3 — Rift Pulse: driving sci-fi synth pulse + climbing arpeggio
        if (step % 4 === 0) {
          tone(time, {
            frequency: dronePitch(profile) * pitchShift * 0.5, duration: seconds * 3.6, attack: seconds * 0.5,
            peak: 0.26, type: 'sawtooth', drone: true,
          });
        }
        tone(time, {
          frequency: profile.rootHz * pitchShift * (step % 2 === 0 ? 0.75 : 1),
          endFrequency: profile.rootHz * pitchShift * 0.7,
          duration: seconds * 0.36, attack: 0.012, peak: boss ? 0.28 : 0.2, type: 'triangle',
        });
        if (step % 2 === 1 || boss) {
          const interval = profile.scale[(step + (step % 3)) % profile.scale.length];
          const reg = step % 6 === 5 ? 4 : 2;
          tone(time, {
            frequency: profile.rootHz * pitchShift * reg * interval,
            duration: seconds * 0.45, attack: 0.015, peak: 0.16, type: 'sawtooth',
          });
        }
        return;
      }

      // Track 0 (Default) — Warm Chord Pad (root drone + harmonic fifth companion).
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

    function setTrack(index) {
      const nextIdx = ((Math.trunc(Number(index)) || 0) % TRACK_STYLES.length + TRACK_STYLES.length) % TRACK_STYLES.length;
      const prevStep = stepMs();
      trackIndex = nextIdx;
      stepIndex = 0;
      if (scheduler && prevStep !== stepMs()) {
        stopScheduler();
        startScheduler(false);
      }
      return currentTrack();
    }

    function nextTrack() {
      return setTrack(trackIndex + 1);
    }

    function randomizeTrack(rng = Math.random) {
      const choices = TRACK_STYLES.map((_, i) => i).filter(i => i !== trackIndex);
      const picked = choices[Math.floor((typeof rng === 'function' ? rng() : Math.random()) * choices.length)] ?? 0;
      return setTrack(picked);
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
      getTrack: () => currentTrack(),
      setTrack,
      nextTrack,
      randomizeTrack,
      start,
      stop,
      dispose,
      getState,
    };
  }

  const API = { BGM_ENABLED_KEY, BGM_VOLUME_KEY, DEFAULT_VOLUME, DUCK_FACTOR, ZONE_PROFILES, TRACK_STYLES, getZoneProfile, createBgmEngine };
  globalThis.AbyssBgm = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
