'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Bgm = require('../src/bgm.js');

const { BGM_ENABLED_KEY, BGM_VOLUME_KEY, DEFAULT_VOLUME, DUCK_FACTOR } = Bgm;
const SFX_MUTE_KEY = 'abyss07_audio_muted_v1';

function mockStorage(entries = []) {
  const values = new Map(entries);
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function loadInBrowser(browser = {}) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/bgm.js'), 'utf8'), browser);
  return browser.AbyssBgm;
}

function mockParam() {
  return {
    value: 1,
    events: [],
    setValueAtTime(value, time) { this.events.push(['set', value, time]); },
    exponentialRampToValueAtTime(value, time) { this.events.push(['ramp', value, time]); },
    setTargetAtTime(value, time, constant) { this.events.push(['target', value, time, constant]); },
    cancelScheduledValues(time) { this.events.push(['cancel', time]); },
  };
}

function mockNode(properties = {}) {
  return {
    ...properties,
    outputs: [],
    disconnects: 0,
    connect(node) { this.outputs.push(node); },
    disconnect() {
      this.disconnects += 1;
      this.outputs.length = 0;
    },
  };
}

class MockAudioContext {
  state = 'running';
  currentTime = 2;
  destination = mockNode();
  gains = [];
  filters = [];
  oscillators = [];
  closeCalls = 0;

  createGain() {
    const node = mockNode({ gain: mockParam() });
    this.gains.push(node);
    return node;
  }

  createBiquadFilter() {
    const node = mockNode({ frequency: mockParam() });
    this.filters.push(node);
    return node;
  }

  createDynamicsCompressor() {
    this.compressor = mockNode();
    return this.compressor;
  }

  createOscillator() {
    const node = mockNode({
      frequency: mockParam(),
      start(time) { this.startedAt = time; },
      stop(time) { this.stoppedAt = time; },
    });
    this.oscillators.push(node);
    return node;
  }

  close() {
    this.closeCalls += 1;
    this.state = 'closed';
    return Promise.resolve();
  }
}

function setup({ Context = MockAudioContext, storage = mockStorage() } = {}) {
  const contexts = [];
  const timers = new Map();
  const cleared = [];
  let nextHandle = 0;
  let AudioContextClass = null;
  if (Context) {
    AudioContextClass = class extends Context {
      constructor() {
        super();
        contexts.push(this);
      }
    };
  }

  const engine = Bgm.createBgmEngine({
    AudioContextClass,
    storage,
    setIntervalFn(callback, delay) {
      const handle = nextHandle++;
      timers.set(handle, { callback, delay });
      return handle;
    },
    clearIntervalFn(handle) {
      assert.ok(timers.delete(handle), 'the cleared timer must have been active');
      cleared.push(handle);
    },
  });

  function tick() {
    assert.equal(timers.size, 1);
    const [{ callback, delay }] = timers.values();
    const context = contexts.at(-1);
    if (context.state === 'running') context.currentTime += delay / 1000;
    callback();
  }

  return { engine, storage, contexts, timers, cleared, tick };
}

test('exports the API through CommonJS and the browser global with frozen zone profiles', () => {
  assert.equal(globalThis.AbyssBgm, Bgm);
  assert.deepEqual(Object.keys(loadInBrowser()), Object.keys(Bgm));

  assert.equal(BGM_ENABLED_KEY, 'abyss07_bgm_enabled_v1');
  assert.equal(BGM_VOLUME_KEY, 'abyss07_bgm_volume_v1');
  assert.equal(DEFAULT_VOLUME, 0.58);
  assert.equal(DUCK_FACTOR, 0.35);

  const expected = {
    shallow: [110, [1, 1.125, 1.25, 1.5, 1.667], 760, 1250, 'triangle', 'triangle', 'calm'],
    twilight: [98, [1, 1.125, 1.2, 1.5, 1.6], 660, 1050, 'triangle', 'sine', 'mysterious'],
    midnight: [82.41, [1, 1.067, 1.2, 1.414, 1.5], 560, 880, 'sawtooth', 'sawtooth', 'tense'],
    abyss: [65.41, [1, 1.067, 1.2, 1.333, 1.5], 480, 740, 'sawtooth', 'sawtooth', 'ominous'],
  };
  assert.ok(Object.isFrozen(Bgm.ZONE_PROFILES));
  for (const [id, [rootHz, scale, stepMs, filterHz, padWave, pulseWave, depthFeel]] of Object.entries(expected)) {
    const profile = Bgm.getZoneProfile(id);
    assert.equal(profile, Bgm.ZONE_PROFILES[id]);
    assert.deepEqual(profile, { id, rootHz, scale, stepMs, filterHz, padWave, pulseWave, depthFeel });
    assert.ok(Object.isFrozen(profile));
    assert.ok(Object.isFrozen(profile.scale));
  }
  for (const invalid of [undefined, null, [], 'unknown', 'constructor', '__proto__']) {
    assert.equal(Bgm.getZoneProfile(invalid), Bgm.ZONE_PROFILES.shallow);
  }
});

test('restores and persists independent BGM settings with clamped numeric volume', () => {
  const { engine, storage } = setup({
    storage: mockStorage([[BGM_ENABLED_KEY, '0'], [BGM_VOLUME_KEY, '0.6'], [SFX_MUTE_KEY, '1']]),
  });
  assert.deepEqual(engine.getState(), {
    enabled: false, volume: 0.6, zoneId: 'shallow', boss: false, ducked: false, playing: false, stepMs: 760,
  });
  assert.equal(engine.isEnabled(), false);
  assert.equal(engine.getVolume(), 0.6);
  assert.equal(engine.toggleEnabled(), true);
  assert.equal(storage.getItem(BGM_ENABLED_KEY), '1');
  assert.equal(engine.setVolume(2), 1);
  assert.equal(engine.setVolume(-1), 0);
  assert.equal(storage.getItem(BGM_VOLUME_KEY), '0');
  assert.equal(engine.setVolume(0.45), 0.45);
  for (const invalid of [NaN, Infinity, -Infinity, '0.7', null]) {
    assert.equal(engine.setVolume(invalid), 0.45);
    assert.equal(storage.getItem(BGM_VOLUME_KEY), '0.45');
  }
  assert.equal(engine.setEnabled(false), false);
  assert.equal(storage.getItem(BGM_ENABLED_KEY), '0');
  assert.equal(storage.getItem(SFX_MUTE_KEY), '1');
  const restored = setup({ storage }).engine;
  assert.equal(restored.isEnabled(), false);
  assert.equal(restored.getVolume(), 0.45);

  for (const [stored, volume] of [['-2', 0], ['2', 1], ['junk', DEFAULT_VOLUME], ['Infinity', DEFAULT_VOLUME]]) {
    const loaded = setup({ storage: mockStorage([[BGM_VOLUME_KEY, stored], [SFX_MUTE_KEY, '1']]) }).engine;
    assert.equal(loaded.getVolume(), volume);
    assert.equal(loaded.isEnabled(), true);
  }
});

test('uses in-memory settings when storage is missing or denies access', () => {
  const denied = {
    getItem() { throw new Error('Read denied'); },
    setItem() { throw new Error('Write denied'); },
  };
  for (const storage of [null, denied]) {
    const { engine } = setup({ storage });
    assert.equal(engine.isEnabled(), true);
    assert.equal(engine.getVolume(), DEFAULT_VOLUME);
    assert.equal(engine.setEnabled(false), false);
    assert.equal(engine.setVolume(0.8), 0.8);
    assert.equal(engine.getVolume(), 0.8);
  }

  const engine = loadInBrowser({
    get localStorage() { throw new Error('Storage access denied'); },
  }).createBgmEngine();
  assert.equal(engine.getVolume(), DEFAULT_VOLUME);
  assert.equal(engine.start(), false);
});

test('uses browser storage, timers and the prefixed audio context by default', () => {
  let context;
  let active = false;
  const storage = mockStorage([[BGM_VOLUME_KEY, '0.55']]);
  const engine = loadInBrowser({
    localStorage: storage,
    webkitAudioContext: class extends MockAudioContext {
      constructor() {
        super();
        context = this;
      }
    },
    setInterval(_callback, delay) {
      assert.equal(delay, 760);
      active = true;
      return 0;
    },
    clearInterval(handle) {
      assert.equal(handle, 0);
      active = false;
    },
  }).createBgmEngine();

  assert.equal(engine.start(), true);
  assert.equal(context.gains[0].gain.value, 0.55);
  assert.equal(active, true);
  engine.setEnabled(false);
  assert.equal(active, false);
  assert.equal(storage.getItem(BGM_ENABLED_KEY), '0');
  engine.dispose();
  assert.equal(context.closeCalls, 1);
});

test('starts lazily once, applies immediate gain changes and ducks smoothly', () => {
  const { engine, contexts, timers, cleared } = setup({ storage: mockStorage([[BGM_ENABLED_KEY, '0']]) });
  assert.equal(engine.start(), false);
  assert.equal(engine.getState().playing, true);
  assert.equal(contexts.length, 0);
  assert.equal(timers.size, 0);

  assert.equal(engine.setEnabled(true), true);
  const [context] = contexts;
  const [master] = context.gains;
  const [filter] = context.filters;
  assert.equal(master.gain.value, DEFAULT_VOLUME);
  assert.equal(filter.type, 'lowpass');
  assert.deepEqual(filter.outputs, [master]);
  assert.deepEqual(master.outputs, [context.compressor]);
  assert.deepEqual(context.compressor.outputs, [context.destination]);
  assert.equal(context.oscillators.length, 4);
  assert.equal(engine.start(), true);
  assert.equal(contexts.length, 1);
  assert.equal(timers.size, 1);
  assert.equal(context.oscillators.length, 4);

  assert.equal(engine.setVolume(0.5), 0.5);
  assert.equal(master.gain.value, 0.5);
  assert.equal(engine.setDucked(1), true);
  const [kind, value, time, constant] = master.gain.events.at(-1);
  assert.deepEqual([kind, value, time], ['target', 0.5 * DUCK_FACTOR, context.currentTime]);
  assert.ok(constant > 0);
  assert.equal(engine.setVolume(0.8), 0.8);
  assert.equal(master.gain.value, 0.8 * DUCK_FACTOR);

  assert.equal(engine.toggleEnabled(), false);
  assert.equal(master.gain.value, 0);
  assert.deepEqual(cleared, [0]);
  assert.equal(timers.size, 0);
  assert.ok(context.oscillators.every(source => source.stoppedAt === context.currentTime));
  assert.equal(engine.toggleEnabled(), true);
  assert.equal(master.gain.value, 0.8 * DUCK_FACTOR);
  assert.equal(timers.size, 1);
  assert.equal(engine.setDucked(false), false);
  assert.deepEqual(master.gain.events.at(-1).slice(0, 2), ['target', 0.8]);
  engine.dispose();
});

test('retimes for depth and boss changes, glides the live drone, and ignores stale timers', () => {
  const { engine, contexts, timers, cleared, tick } = setup();
  engine.start();
  const [context] = contexts;
  const [filter] = context.filters;
  const [drone] = context.oscillators;
  const firstTimer = timers.get(0);

  for (const zoneId of ['twilight', 'midnight', 'abyss']) {
    engine.setMood({ zoneId });
    const profile = Bgm.getZoneProfile(zoneId);
    assert.equal(timers.size, 1);
    assert.equal([...timers.values()][0].delay, profile.stepMs);
    assert.equal(engine.getState().zoneId, zoneId);
    assert.deepEqual(filter.frequency.events.at(-1).slice(0, 2), ['target', profile.filterHz]);
    const pitch = zoneId === 'abyss' ? profile.rootHz * 0.5 : profile.rootHz;
    assert.deepEqual(drone.frequency.events.at(-1).slice(0, 2), ['target', pitch]);
  }

  firstTimer.callback();
  assert.equal(context.oscillators.length, 4);
  engine.setMood({ boss: true });
  assert.deepEqual(cleared, [0, 1, 2, 3]);
  const bossDelay = Math.round(480 * 0.68);
  assert.equal(timers.get(4).delay, bossDelay);
  assert.equal(engine.getState().stepMs, bossDelay);
  engine.setMood();
  engine.setMood({ zoneId: 'abyss', boss: true });
  assert.equal(timers.size, 1);
  assert.equal(timers.get(4).delay, bossDelay);
  tick();
  assert.equal(context.oscillators.length, 6);
  assert.equal(context.oscillators.at(-2).type, 'sawtooth');
  assert.equal(context.oscillators.at(-1).type, 'triangle');

  engine.setMood({ boss: false, zoneId: 'invalid' });
  assert.equal(engine.getState().zoneId, 'shallow');
  assert.equal(timers.get(5).delay, 760);
  engine.dispose();
});

test('each zone schedules the three-layer pad, bassline and sonar arpeggio on the expected steps', () => {
  function assertEnvelope(source, peak, attackSeconds, durationSeconds) {
    const [gain] = source.outputs;
    const [onset, attack, release] = gain.gain.events;
    assert.equal(onset[0], 'set');
    assert.ok(onset[1] > 0);
    assert.equal(attack[0], 'ramp');
    assert.equal(attack[1], peak);
    assert.ok(Math.abs(attack[2] - (source.startedAt + attackSeconds)) < 1e-9);
    assert.equal(release[0], 'ramp');
    assert.equal(release[1], onset[1]);
    assert.ok(Math.abs(source.stoppedAt - source.startedAt - durationSeconds) < 1e-9);
    assert.ok(Math.abs(release[2] - source.stoppedAt) < 1e-9);
  }

  for (const profile of Object.values(Bgm.ZONE_PROFILES)) {
    const { engine, contexts, tick } = setup();
    engine.setMood({ zoneId: profile.id });
    engine.start();
    const [context] = contexts;
    assert.equal(context.filters[0].frequency.value, profile.filterHz);

    const seconds = profile.stepMs / 1000;
    const pitch = profile.id === 'abyss' ? profile.rootHz * 0.5 : profile.rootHz;

    const [pad, fifth, bass, pluck] = context.oscillators;
    assert.equal(pad.type, profile.padWave);
    assert.deepEqual(pad.frequency.events, [['set', pitch, pad.startedAt]]);
    assertEnvelope(pad, 0.28, seconds * 0.9, seconds * 3.8);

    assert.equal(fifth.type, 'sine');
    assert.deepEqual(fifth.frequency.events, [['set', pitch * 1.5, fifth.startedAt]]);
    assertEnvelope(fifth, 0.14, seconds * 1.1, seconds * 3.6);

    assert.equal(bass.type, 'triangle');
    assert.deepEqual(bass.frequency.events, [['set', profile.rootHz, bass.startedAt]]);
    assertEnvelope(bass, 0.24, 0.02, seconds * 0.65);

    assert.equal(pluck.type, 'triangle');
    assert.equal(pluck.frequency.events[0][1], profile.rootHz * 2);
    assertEnvelope(pluck, 0.18, 0.025, seconds * 0.75);

    for (const expected of [4, 6, 7, 11, 11, 13]) {
      tick();
      assert.equal(context.oscillators.length, expected);
    }
    assert.equal(context.oscillators[4].frequency.events[0][1], profile.rootHz * 0.75);
    assert.equal(context.oscillators[5].frequency.events[0][1], profile.rootHz * 2 * profile.scale[2]);
    assert.equal(context.oscillators[6].frequency.events[0][1], profile.rootHz * 2 * profile.scale[3]);
    assert.equal(context.oscillators[12].frequency.events[0][1], profile.rootHz * 3 * profile.scale[2]);

    for (const source of context.oscillators) {
      const [gain] = source.outputs;
      assert.deepEqual(gain.outputs, context.filters);
      assert.ok(Number.isFinite(source.startedAt));
      assert.ok(Number.isFinite(source.stoppedAt) && source.stoppedAt > source.startedAt);
      const [onset, attack, release] = gain.gain.events;
      assert.equal(onset[0], 'set');
      assert.ok(onset[1] > 0);
      assert.ok(attack[1] > onset[1]);
      assert.ok(onset[2] < attack[2] && attack[2] < release[2]);
      assert.deepEqual(release, ['ramp', onset[1], source.stoppedAt]);

      source.onended();
      assert.deepEqual(source.outputs, []);
      assert.deepEqual(gain.outputs, []);
    }
    engine.dispose();
    assert.ok(context.oscillators.every(source => source.disconnects === 1));
  }
});

test('boss drives every step with the sub-bass pulse and sonar arpeggio', () => {
  const { engine, contexts, tick } = setup();
  const profile = Bgm.ZONE_PROFILES.midnight;
  engine.setMood({ zoneId: profile.id, boss: true });
  engine.start();
  const [context] = contexts;

  for (const expected of [4, 6, 8, 10, 14]) {
    assert.equal(context.oscillators.length, expected);
    const pulse = context.oscillators.at(-2);
    assert.equal(pulse.type, profile.pulseWave);
    assert.deepEqual(pulse.frequency.events, [
      ['set', profile.rootHz * 0.5, pulse.startedAt],
      ['ramp', profile.rootHz * 0.42, pulse.stoppedAt],
    ]);
    assert.ok(pulse.stoppedAt - pulse.startedAt < engine.getState().stepMs / 1000);
    if (expected !== 14) tick();
  }
  engine.dispose();
});

test('suspended audio schedules no backlog and a later start can retry a failed resume', async () => {
  class SuspendedContext extends MockAudioContext {
    state = 'suspended';
    resumeCalls = 0;

    resume() {
      this.resumeCalls += 1;
      if (this.resumeCalls === 1) throw new Error('Autoplay denied');
      if (this.resumeCalls === 2) return Promise.reject(new Error('Still denied'));
      this.state = 'running';
      return Promise.resolve();
    }
  }

  const { engine, contexts, timers, tick } = setup({ Context: SuspendedContext });
  assert.equal(engine.start(), true);
  const [context] = contexts;
  tick();
  tick();
  assert.equal(context.oscillators.length, 0);
  assert.equal(engine.start(), true);
  assert.equal(engine.start(), true);
  assert.equal(context.resumeCalls, 2);
  await Promise.resolve();
  assert.equal(engine.start(), true);
  assert.equal(context.resumeCalls, 3);
  assert.equal(timers.size, 1);
  tick();
  assert.equal(context.oscillators.length, 4);
  assert.ok(context.oscillators.every(source => source.startedAt === context.currentTime));
  engine.dispose();
});

test('stop releases active voices and dispose disconnects and closes the reusable graph', async () => {
  class NoCompressorContext extends MockAudioContext {
    createDynamicsCompressor() { throw new Error('Compressor unavailable'); }
    close() {
      super.close();
      return Promise.reject(new Error('Context already closed'));
    }
  }

  const { engine, contexts, timers, tick } = setup({ Context: NoCompressorContext });
  engine.start();
  tick();
  tick();
  const [context] = contexts;
  const [master, ...voiceGains] = context.gains;
  const [filter] = context.filters;
  assert.deepEqual(master.outputs, [context.destination]);

  engine.stop();
  engine.stop();
  assert.equal(engine.getState().playing, false);
  assert.equal(timers.size, 0);
  assert.equal(master.gain.value, 0);
  assert.equal(context.closeCalls, 0);
  for (const source of context.oscillators) {
    assert.equal(source.stoppedAt, context.currentTime);
    assert.equal(source.onended, null);
    assert.equal(source.disconnects, 1);
  }
  assert.ok(voiceGains.every(gain => gain.disconnects === 1));

  engine.start();
  assert.equal(contexts.length, 1);
  assert.equal(master.gain.value, DEFAULT_VOLUME);
  assert.equal(context.oscillators.length, 10);
  engine.dispose();
  engine.dispose();
  await Promise.resolve();
  assert.equal(timers.size, 0);
  assert.equal(context.closeCalls, 1);
  assert.equal(master.disconnects, 1);
  assert.equal(filter.disconnects, 1);
  assert.equal(engine.start(), true);
  assert.equal(contexts.length, 2);
  engine.dispose();
});

test('missing audio or failed construction stays safe and failed graph setup is released', () => {
  class BrokenConstructor {
    constructor() { throw new Error('Web Audio unavailable'); }
  }

  class BrokenGraph extends MockAudioContext {
    createBiquadFilter() { throw new Error('Filter unavailable'); }
  }

  for (const Context of [null, BrokenConstructor, BrokenGraph]) {
    const { engine, timers, contexts } = setup({ Context });
    assert.equal(engine.start(), false);
    assert.equal(engine.getState().playing, true);
    assert.equal(timers.size, 0);
    engine.setMood({ zoneId: 'midnight', boss: true });
    engine.setDucked(true);
    engine.stop();
    engine.dispose();
    if (Context === BrokenGraph) {
      assert.equal(contexts[0].gains[0].disconnects, 1);
      assert.equal(contexts[0].closeCalls, 1);
    }
  }
});
