const test = require('node:test');
const assert = require('node:assert/strict');
const Seed = require('../src/card-seed.js');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('createSeededRng is deterministic for the same seed and differs across seeds', () => {
  const r1 = Seed.createSeededRng('ABYSS-DAILY-2026-12-07');
  const r2 = Seed.createSeededRng('ABYSS-DAILY-2026-12-07');
  const r3 = Seed.createSeededRng('ABYSS-DAILY-2026-12-08');
  const seq1 = Array.from({ length: 12 }, () => r1());
  const seq2 = Array.from({ length: 12 }, () => r2());
  const seq3 = Array.from({ length: 12 }, () => r3());
  assert.deepEqual(seq1, seq2);
  assert.notDeepEqual(seq1, seq3);
  for (const v of seq1) {
    assert.ok(v >= 0 && v < 1);
  }
  assert.equal(r1.getCalls(), 12);
});

test('createSeededRng skipCalls resumes the exact PRNG sequence after reload', () => {
  const full = Seed.createSeededRng('ABYSS-DAILY-2026-12-07');
  const firstPart = Array.from({ length: 7 }, () => full());
  assert.equal(firstPart.length, 7);
  const expectedRest = Array.from({ length: 8 }, () => full());

  const resumed = Seed.createSeededRng('ABYSS-DAILY-2026-12-07', 7);
  const actualRest = Array.from({ length: 8 }, () => resumed());
  assert.deepEqual(actualRest, expectedRest);
  assert.equal(resumed.getCalls(), 15);
});

test('getDailyChallengeSpec produces stable dateKey, seedId, and valid character', () => {
  const date = new Date(2026, 11, 7, 12, 0, 0);
  const spec = Seed.getDailyChallengeSpec(date);
  assert.equal(spec.dateKey, '2026-12-07');
  assert.equal(spec.seedId, 'ABYSS-DAILY-2026-12-07');
  assert.ok(['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx'].includes(spec.recommendedCharId));
  assert.match(spec.shortCode, /^#\d{4}$/);
});

test('saveDailyRecord persists best record and never overwrites a stronger clear with a weaker run', () => {
  const storage = createMemoryStorage();
  const r1 = Seed.saveDailyRecord('2026-12-07', {
    characterId: 'noah', victory: false, trueClear: false, maxAct: 3, snappedCount: 1, totalBattles: 12,
  }, storage);
  assert.equal(r1.ok, true);
  assert.equal(r1.isBest, true);
  assert.equal(Seed.loadDailyRecords(storage)['2026-12-07'].maxAct, 3);

  const r2 = Seed.saveDailyRecord('2026-12-07', {
    characterId: 'auris', victory: true, trueClear: true, maxAct: 6, snappedCount: 4, totalBattles: 28,
  }, storage);
  assert.equal(r2.ok, true);
  assert.equal(r2.isBest, true);
  assert.equal(Seed.loadDailyRecords(storage)['2026-12-07'].trueClear, true);

  const r3 = Seed.saveDailyRecord('2026-12-07', {
    characterId: 'noah', victory: false, trueClear: false, maxAct: 2, snappedCount: 0, totalBattles: 6,
  }, storage);
  assert.equal(r3.isBest, false);
  assert.equal(Seed.loadDailyRecords(storage)['2026-12-07'].trueClear, true);
  assert.equal(Seed.loadDailyRecords(storage)['2026-12-07'].characterId, 'auris');
});
