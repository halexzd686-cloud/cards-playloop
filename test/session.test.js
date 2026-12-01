const test = require('node:test');
const assert = require('node:assert/strict');
const sessionAPI = require('../src/session.js');

function withStorage(t, get) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

test('session exports the contracted envelope and timed events', (t) => {
  const writes = new Map();
  withStorage(t, () => ({
    setItem: (key, value) => writes.set(key, value),
  }));
  let now = 51;
  t.mock.method(performance, 'now', () => now);

  const session = sessionAPI.createSession({ variant: 'fear' });
  now = 60;
  session.record('session_start', { w: 390, h: 844, dpr: 2, ua_class: 'mobile', reduced_motion: false });
  now = 76;
  session.record('hook_shown', { kind: 'fear', promise_ms: 3000 });
  const exported = session.exportSession();
  const [start, hook] = exported.events;

  assert.deepEqual(Object.keys(exported).sort(), ['events', 'exported_at', 'variant', 'version']);
  assert.equal(exported.version, 1);
  assert.equal(exported.variant, 'fear');
  assert.equal(new Date(exported.exported_at).toISOString(), exported.exported_at);
  assert.match(start.sid, /^[a-f0-9-]{36}$/);
  assert.equal(start.e, 'session_start');
  assert.equal(start.t, 0);
  assert.deepEqual(hook, {
    sid: start.sid, t: 16, e: 'hook_shown', v: 'fear', p: { kind: 'fear', promise_ms: 3000 },
  });
  assert.deepEqual(JSON.parse(writes.get(`playloop:${start.sid}`)), exported.events);
});

test('unavailable storage and a failed write leave exportable events in memory', (t) => {
  t.mock.method(console, 'warn', () => {});
  let reads = 0;
  let getStorage = () => { throw new Error('denied'); };
  withStorage(t, () => {
    reads += 1;
    return getStorage();
  });
  const session = sessionAPI.createSession({ variant: 'gain' });
  assert.doesNotThrow(() => session.record('session_start', {}));
  assert.doesNotThrow(() => session.record('congruence', { score: 3 }));
  assert.equal(session.exportSession().events.length, 2);
  assert.equal(reads, 1);

  getStorage = () => ({
    setItem: () => { throw new Error('quota exceeded'); },
  });
  const another = sessionAPI.createSession({ variant: 'curious' });
  another.record('result', { giant_killed: true });
  assert.deepEqual(another.exportSession().events.map(({ e, v }) => [e, v]), [['result', 'curious']]);
  assert.equal(session.exportSession().events.length, 2);
});
