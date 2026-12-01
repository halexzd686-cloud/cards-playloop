'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Chest = require('../src/chest.js');

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('browser global and CommonJS export expose the same AbyssChest API', () => {
  assert.equal(globalThis.AbyssChest, Chest);
  assert.equal(Chest.WAVES_PER_STAGE, 10);
  assert.equal(typeof Chest.getStageNumber, 'function');
  assert.equal(typeof Chest.getWaveInStage, 'function');
  assert.equal(typeof Chest.isStageClearWave, 'function');
  assert.equal(typeof Chest.getLockedPool, 'function');
  assert.equal(typeof Chest.drawChestChoices, 'function');
  assert.equal(typeof Chest.applyChestChoice, 'function');
});

test('getStageNumber maps waves into 10-wave stages', () => {
  const expected = {
    1: 1,
    9: 1,
    10: 1,
    11: 2,
    20: 2,
    21: 3,
    30: 3,
    0: 1,
    NaN: 1,
  };

  for (const [waveText, stage] of Object.entries(expected)) {
    assert.equal(Chest.getStageNumber(Number(waveText)), stage, `wave ${waveText}`);
  }
});

test('getWaveInStage maps waves to their 1..10 position inside the stage', () => {
  const expected = {
    1: 1,
    9: 9,
    10: 10,
    11: 1,
    20: 10,
    21: 1,
    30: 10,
    0: 1,
    NaN: 1,
  };

  for (const [waveText, position] of Object.entries(expected)) {
    assert.equal(Chest.getWaveInStage(Number(waveText)), position, `wave ${waveText}`);
  }
});

test('isStageClearWave is true only for integer multiples of 10 at or above 10', () => {
  assert.equal(Chest.isStageClearWave(1), false);
  assert.equal(Chest.isStageClearWave(9), false);
  assert.equal(Chest.isStageClearWave(10), true);
  assert.equal(Chest.isStageClearWave(11), false);
  assert.equal(Chest.isStageClearWave(20), true);
  assert.equal(Chest.isStageClearWave(21), false);
  assert.equal(Chest.isStageClearWave(30), true);
  assert.equal(Chest.isStageClearWave(0), false);
  assert.equal(Chest.isStageClearWave(NaN), false);
  assert.equal(Chest.isStageClearWave(10.5), false);
  assert.equal(Chest.isStageClearWave(-10), false);
});

test('getLockedPool excludes unlocked items and deduplicates', () => {
  const allPool = ['turret', 'sonar', 'armor', 'turret', 'drone', 'sonar'];

  assert.deepEqual(Chest.getLockedPool(allPool, ['sonar']), ['turret', 'armor', 'drone']);
  assert.deepEqual(Chest.getLockedPool(allPool, ['turret', 'sonar', 'armor', 'drone']), []);
  assert.deepEqual(Chest.getLockedPool(allPool, []), ['turret', 'sonar', 'armor', 'drone']);
  assert.deepEqual(Chest.getLockedPool(allPool, null), ['turret', 'sonar', 'armor', 'drone']);
  assert.deepEqual(Chest.getLockedPool(allPool, 'sonar'), ['turret', 'sonar', 'armor', 'drone']);
});

test('getLockedPool returns an empty array for a non-array pool', () => {
  assert.deepEqual(Chest.getLockedPool(null, ['sonar']), []);
  assert.deepEqual(Chest.getLockedPool(undefined, []), []);
  assert.deepEqual(Chest.getLockedPool('turret', []), []);
  assert.deepEqual(Chest.getLockedPool({ 0: 'turret' }, []), []);
});

test('drawChestChoices draws 2 distinct locked items and depletes the pool stage by stage', () => {
  const allPool = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const allPoolSnapshot = allPool.slice();
  let unlocked = [];
  const rng = makeRng(42);

  for (let expectedLocked = 8; expectedLocked >= 0; expectedLocked--) {
    const lockedBefore = Chest.getLockedPool(allPool, unlocked);
    assert.equal(lockedBefore.length, expectedLocked);

    const unlockedSnapshot = unlocked.slice();
    const choices = Chest.drawChestChoices(allPool, unlocked, 2, rng);

    assert.equal(choices.length, Math.min(2, expectedLocked));
    assert.equal(new Set(choices).size, choices.length);

    for (const choice of choices) {
      assert.equal(unlocked.includes(choice), false, `choice ${choice} must be locked`);
      assert.equal(allPool.includes(choice), true);
    }

    assert.deepEqual(unlocked, unlockedSnapshot);

    if (choices.length === 0) break;

    const picked = choices[0];
    const result = Chest.applyChestChoice(unlocked, choices, picked);
    assert.equal(result.ok, true);
    unlocked = result.unlockedModules;
  }

  assert.deepEqual(Chest.getLockedPool(allPool, unlocked), []);
  assert.deepEqual(allPool, allPoolSnapshot);
});

test('drawChestChoices is deterministic for the same seeded rng', () => {
  const allPool = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const first = Chest.drawChestChoices(allPool, [], 3, makeRng(7));
  const second = Chest.drawChestChoices(allPool, [], 3, makeRng(7));

  assert.deepEqual(first, second);
  assert.equal(new Set(first).size, 3);
  assert.equal(new Set(second).size, 3);
});

test('drawChestChoices sanitizes count and defaults to 2', () => {
  const allPool = ['a', 'b', 'c', 'd'];

  assert.equal(Chest.drawChestChoices(allPool, [], undefined, makeRng(1)).length, 2);
  assert.equal(Chest.drawChestChoices(allPool, [], NaN, makeRng(1)).length, 2);
  assert.equal(Chest.drawChestChoices(allPool, [], 100, makeRng(1)).length, 4);
  assert.equal(Chest.drawChestChoices(allPool, [], -5, makeRng(1)).length, 0);
});

test('drawChestChoices never mutates allPool or unlockedModules', () => {
  const allPool = ['a', 'a', 'b', 'c'];
  const unlockedModules = ['a'];
  const allPoolSnapshot = allPool.slice();
  const unlockedSnapshot = unlockedModules.slice();

  Chest.drawChestChoices(allPool, unlockedModules, 2, makeRng(9));

  assert.deepEqual(allPool, allPoolSnapshot);
  assert.deepEqual(unlockedModules, unlockedSnapshot);
});

test('applyChestChoice returns a new unlocked array without mutating inputs', () => {
  const unlocked = ['a'];
  const choices = ['b', 'c'];
  const unlockedSnapshot = unlocked.slice();
  const choicesSnapshot = choices.slice();

  const result = Chest.applyChestChoice(unlocked, choices, 'b');

  assert.deepEqual(result, { ok: true, pickedId: 'b', unlockedModules: ['a', 'b'] });
  assert.deepEqual(unlocked, unlockedSnapshot);
  assert.deepEqual(choices, choicesSnapshot);
});

test('applyChestChoice rejects picks not present in choices first', () => {
  assert.deepEqual(Chest.applyChestChoice(['a'], ['b', 'c'], 'a'), {
    ok: false,
    reason: 'not_in_choices',
  });
  assert.deepEqual(Chest.applyChestChoice([], null, 'b'), {
    ok: false,
    reason: 'not_in_choices',
  });
});

test('applyChestChoice rejects already-unlocked picks', () => {
  assert.deepEqual(Chest.applyChestChoice(['a'], ['a', 'b'], 'a'), {
    ok: false,
    reason: 'already_unlocked',
  });
});

test('applyChestChoice treats a non-array unlockedModules as empty', () => {
  assert.deepEqual(Chest.applyChestChoice(null, ['b'], 'b'), {
    ok: true,
    pickedId: 'b',
    unlockedModules: ['b'],
  });
});
