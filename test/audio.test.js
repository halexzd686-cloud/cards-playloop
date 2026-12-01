'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Audio = require('../src/audio.js');

const SOUND_CALLS = [
  ['playUiClick'],
  ['playPlace'],
  ['playUpgrade'],
  ['playUpgrade', 5],
  ['playEvolve', 'plasma'],
  ['playSell'],
  ['playShoot'],
  ['playShoot', 'plasma'],
  ['playShoot', 'heavy'],
  ['playExplosion'],
  ['playKill'],
  ['playKill', 'medium'],
  ['playKill', 'giant'],
  ['playCoreHit'],
  ['playSonar'],
  ['playFreeze'],
  ['playThorns'],
  ['playWaveStart'],
  ['playWaveStart', true],
  ['playPause'],
  ['playCountdown', 3],
  ['playCountdown', 2],
  ['playCountdown', 1],
  ['playCountdown', 0],
];

function mockStorage(initialValue) {
  const values = new Map([[Audio.MUTE_KEY, initialValue]]);
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function mockParam() {
  return {
    value: 1,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
  };
}

function mockNode(properties = {}) {
  return {
    ...properties,
    outputs: [],
    connect(node) { this.outputs.push(node); },
    disconnect() { this.outputs.length = 0; },
  };
}

function mockSource(properties) {
  return mockNode({
    ...properties,
    start(time) { this.startedAt = time; },
    stop(time) { this.stoppedAt = time; },
  });
}

class MockAudioContext {
  state = 'running';
  currentTime = 2;
  sampleRate = 8000;
  destination = mockNode();
  gains = [];
  oscillators = [];
  bufferSources = [];
  filters = [];
  resumeCalls = 0;

  resume() {
    this.resumeCalls += 1;
    this.state = 'running';
    return Promise.resolve();
  }

  createGain() {
    const node = mockNode({ gain: mockParam() });
    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor() {
    this.compressor = mockNode();
    return this.compressor;
  }

  createOscillator() {
    const node = mockSource({ frequency: mockParam() });
    this.oscillators.push(node);
    return node;
  }

  createBuffer(channels, length) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }

  createBufferSource() {
    const node = mockSource();
    this.bufferSources.push(node);
    return node;
  }

  createBiquadFilter() {
    const node = mockNode({ frequency: mockParam() });
    this.filters.push(node);
    return node;
  }
}

function setup({ Context = MockAudioContext, storage = mockStorage(), nowFn } = {}) {
  const contexts = [];
  class AudioContextClass extends Context {
    constructor() {
      super();
      contexts.push(this);
    }
  }
  const engine = Audio.createAudioEngine({ AudioContextClass, storage, nowFn });
  return { engine, contexts, storage };
}

test('browser global and CommonJS export expose the same AbyssAudio API', () => {
  assert.equal(globalThis.AbyssAudio, Audio);
  assert.equal(Audio.MUTE_KEY, 'abyss07_audio_muted_v1');
});

test('audio methods are safe if Web Audio is missing or context construction fails', () => {
  class BrokenContext {
    constructor() { throw new Error('Web Audio unavailable'); }
  }

  for (const AudioContextClass of [null, BrokenContext]) {
    const engine = Audio.createAudioEngine({ AudioContextClass, storage: mockStorage() });
    assert.equal(engine.unlock(), false);
    for (const [name, ...args] of SOUND_CALLS) {
      assert.doesNotThrow(() => engine[name](...args), name);
    }
  }
});

test('reads and persists mute state through setMuted and toggleMute', () => {
  const { engine, storage } = setup({ storage: mockStorage('1') });
  assert.equal(engine.isMuted(), true);
  assert.equal(engine.toggleMute(), false);
  assert.equal(storage.getItem(Audio.MUTE_KEY), '0');
  assert.equal(engine.setMuted(1), true);
  assert.equal(engine.isMuted(), true);
  assert.equal(storage.getItem(Audio.MUTE_KEY), '1');
  assert.equal(setup({ storage }).engine.isMuted(), true);
  assert.equal(engine.setMuted(false), false);
  assert.equal(storage.getItem(Audio.MUTE_KEY), '0');
});

test('defaults to audible and updates in-memory mute state if storage throws', () => {
  const { engine } = setup({
    storage: {
      getItem() { throw new Error('Read denied'); },
      setItem() { throw new Error('Write denied'); },
    },
  });
  assert.equal(engine.isMuted(), false);
  assert.equal(engine.setMuted(true), true);
  assert.equal(engine.isMuted(), true);
  assert.equal(engine.toggleMute(), false);
});

test('muted playback creates no nodes and changing mute updates the live master gain', () => {
  const { engine, contexts } = setup({ storage: mockStorage('1') });
  for (const [name, ...args] of SOUND_CALLS) engine[name](...args);
  assert.equal(contexts.length, 0);

  assert.equal(engine.unlock(), true);
  const [context] = contexts;
  const [master] = context.gains;
  assert.equal(master.gain.value, 0);
  for (const [name, ...args] of SOUND_CALLS) engine[name](...args);
  assert.equal(context.gains.length, 1);
  assert.equal(context.oscillators.length, 0);
  assert.equal(context.bufferSources.length, 0);
  assert.equal(context.filters.length, 0);

  assert.equal(engine.setMuted(false), false);
  assert.equal(master.gain.value, 0.32);
  engine.playUiClick();
  assert.equal(context.oscillators.length, 1);
  assert.equal(engine.setMuted(true), true);
  assert.equal(master.gain.value, 0);
});

test('unlock and first playback both resume a suspended context', () => {
  class SuspendedContext extends MockAudioContext {
    state = 'suspended';
  }

  const { engine, contexts } = setup({ Context: SuspendedContext });
  assert.equal(contexts.length, 0);
  assert.equal(engine.unlock(), true);
  assert.equal(contexts[0].resumeCalls, 1);
  assert.equal(engine.unlock(), true);
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].resumeCalls, 1);

  const lazy = setup({ Context: SuspendedContext });
  lazy.engine.playUiClick();
  assert.equal(lazy.contexts[0].resumeCalls, 1);
  assert.equal(lazy.contexts[0].oscillators.length, 1);
});

test('resume failures are safe and suspended playback cannot build a backlog', async () => {
  class BlockedContext extends MockAudioContext {
    state = 'suspended';

    resume() {
      this.resumeCalls += 1;
      if (this.resumeCalls === 1) throw new Error('Autoplay denied');
      if (this.resumeCalls === 2) return Promise.reject(new Error('Still blocked'));
      return super.resume();
    }
  }

  const { engine, contexts } = setup({ Context: BlockedContext });
  assert.equal(engine.unlock(), true);
  engine.playUiClick();
  engine.playPlace();
  assert.equal(contexts[0].resumeCalls, 2);
  assert.equal(contexts[0].oscillators.length, 1);
  await Promise.resolve();
  assert.equal(engine.unlock(), true);
  engine.playUiClick();
  assert.equal(contexts[0].state, 'running');
  assert.equal(contexts[0].oscillators.length, 2);
});

test('routes master gain through a compressor when available and directly to output otherwise', () => {
  class ContextWithoutCompressor extends MockAudioContext {
    createDynamicsCompressor = undefined;
  }

  const withCompressor = setup();
  withCompressor.engine.unlock();
  const [compressed] = withCompressor.contexts;
  assert.deepEqual(compressed.gains[0].outputs, [compressed.compressor]);
  assert.deepEqual(compressed.compressor.outputs, [compressed.destination]);

  const withoutCompressor = setup({ Context: ContextWithoutCompressor });
  withoutCompressor.engine.playPlace();
  const [direct] = withoutCompressor.contexts;
  assert.deepEqual(direct.gains[0].outputs, [direct.destination]);
  assert.equal(direct.gains[0].gain.value, 0.32);
});

test('every sound and its variants schedule finite voices through the master gain', () => {
  for (const [name, ...args] of SOUND_CALLS) {
    const { engine, contexts } = setup();
    engine[name](...args);
    const [context] = contexts;
    assert.ok(context.oscillators.length > 0, name);
    const [master, ...voiceGains] = context.gains;
    const voices = [...context.oscillators, ...context.bufferSources];
    assert.equal(voiceGains.length, voices.length, name);
    for (const gain of voiceGains) assert.deepEqual(gain.outputs, [master], name);
    for (const voice of voices) {
      assert.ok(voice.startedAt >= context.currentTime, name);
      assert.ok(Number.isFinite(voice.stoppedAt) && voice.stoppedAt > voice.startedAt, name);
    }
    for (const source of context.bufferSources) {
      assert.equal(source.outputs.length, 1, name);
      assert.ok(context.filters.includes(source.outputs[0]), name);
    }
    if (name === 'playExplosion') assert.equal(context.bufferSources.length, 1);
  }
});

test('combat sounds throttle independently and share their gap across variants', () => {
  let now = 0;
  const { engine, contexts } = setup({ nowFn: () => now });
  engine.playShoot();
  const [context] = contexts;
  assert.equal(context.oscillators.length, 1);
  engine.playKill();
  assert.equal(context.oscillators.length, 2);
  engine.playExplosion();
  assert.equal(context.oscillators.length, 3);
  engine.playThorns();
  assert.equal(context.oscillators.length, 4);
  assert.equal(context.bufferSources.length, 2);

  const attempts = [
    [55, () => engine.playShoot('plasma'), 0],
    [60, () => engine.playKill('medium'), 1],
    [80, () => engine.playExplosion(), 1],
    [120, () => engine.playThorns(), 1],
  ];
  for (const [gap, play, addedSources] of attempts) {
    const { length: oscillators } = context.oscillators;
    const { length: sources } = context.bufferSources;
    now = gap - 1;
    play();
    assert.equal(context.oscillators.length, oscillators);
    assert.equal(context.bufferSources.length, sources);
    now = gap;
    play();
    assert.equal(context.oscillators.length, oscillators + 1);
    assert.equal(context.bufferSources.length, sources + addedSources);
  }
});
