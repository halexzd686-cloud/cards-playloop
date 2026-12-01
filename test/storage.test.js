'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Storage = require('../src/storage.js');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('saveState and loadState round-trip state safely', () => {
  const mem = memoryStorage();
  const initial = Storage.createDefaultState(1000);
  initial.scrap = 320;
  initial.wave = 7;
  initial.bestWave = 9;
  initial.loadout[0] = { type: 'turret', slot: 0, level: 4 };

  const saved = Storage.saveState(initial, mem, 5000);
  assert.equal(saved.ok, true);

  const loaded = Storage.loadState(mem, 9000);
  assert.equal(loaded.found, true);
  assert.equal(loaded.state.scrap, 320);
  assert.equal(loaded.state.wave, 7);
  assert.equal(loaded.state.bestWave, 9);
  assert.equal(loaded.state.savedAt, 5000);
  assert.deepEqual(loaded.state.loadout[0], { type: 'turret', slot: 0, level: 4 });
});

test('sanitizeState recovers from corrupted or out-of-range fields', () => {
  const cleaned = Storage.sanitizeState({
    scrap: -99,
    wave: 0,
    speed: 99,
    loadout: [{ type: 'unknown', level: 5 }, { type: 'armor', level: 999 }],
  }, 2000);

  assert.equal(cleaned.wave, 1);
  assert.equal(cleaned.speed, 1);
  assert.equal(cleaned.loadout[0], null);
  assert.deepEqual(cleaned.loadout[1], { type: 'armor', slot: 1, level: 10 });
});

test('loadState gracefully handles broken JSON or failing storage', () => {
  const broken = memoryStorage();
  broken.setItem(Storage.SAVE_KEY, '{bad json');
  const res = Storage.loadState(broken, 3000);
  assert.equal(res.found, false);
  assert.equal(res.state.wave, 1);

  const throwing = {
    setItem() { throw new Error('quota'); },
    getItem() { throw new Error('blocked'); },
  };
  assert.equal(Storage.saveState(Storage.createDefaultState(1000), throwing).ok, false);
  assert.equal(Storage.loadState(throwing, 1000).found, false);
});
