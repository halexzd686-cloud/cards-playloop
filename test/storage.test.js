'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Storage = require('../src/storage.js');
const Expedition = require('../src/expedition.js');

const DEFAULT_TOWER_STATS = { priority: 'nearest', totalDamage: 0, kills: 0 };

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('saveState and loadState round-trip outpost expansion and tech', () => {
  const mem = memoryStorage();
  const initial = Storage.createDefaultState(1000);
  initial.scrap = 320;
  initial.wave = 7;
  initial.bestWave = 9;
  initial.baseTier = 3;
  initial.maxSlots = 13;
  initial.maxPower = 24;
  initial.tech = { firepower: 1, salvage: 2, hull: 3 };
  initial.hp = 280;
  initial.loadout[0] = { type: 'turret', slot: 0, level: 4 };
  initial.loadout[12] = { type: 'sonar', slot: 12, level: 6, branch: 'beacon' };

  const saved = Storage.saveState(initial, mem, 5000);
  assert.equal(saved.ok, true);
  assert.equal(Storage.SCHEMA_VERSION, 7);
  assert.deepEqual(saved.state, {
    ...initial,
    version: 7,
    savedAt: 5000,
    loadout: [
      { ...initial.loadout[0], branch: null, ...DEFAULT_TOWER_STATS },
      ...Array(11).fill(null),
      { ...initial.loadout[12], ...DEFAULT_TOWER_STATS },
    ],
  });

  const loaded = Storage.loadState(mem, 9000);
  assert.deepEqual(loaded, { found: true, state: saved.state });
});

test('Storage V7 round-trips unlocked modules and a pending chest', () => {
  const mem = memoryStorage();
  const initial = Storage.createDefaultState(1000);
  initial.unlockedModules.push('laser', 'harvester');
  initial.loadout[0] = { type: 'laser', slot: 0, level: 6, branch: 'prism', ...DEFAULT_TOWER_STATS };
  initial.pendingChest = { stage: 10, choices: ['torpedo', 'acid'] };

  const saved = Storage.saveState(initial, mem, 5000);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state, {
    ...initial,
    savedAt: 5000,
    pendingChest: { ...initial.pendingChest, rerollsLeft: 0 },
  });
  assert.deepEqual(Storage.loadState(mem, 9000), { found: true, state: saved.state });
});

test('Storage V7 round-trips each run difficulty', () => {
  assert.equal(Storage.createDefaultState(1000).difficulty, 'standard');
  for (const difficulty of ['standard', 'abyss', 'nightmare']) {
    const mem = memoryStorage();
    const saved = Storage.saveState({ difficulty }, mem, 5000);
    assert.equal(saved.ok, true);
    assert.equal(saved.state.difficulty, difficulty);
    assert.deepEqual(Storage.loadState(mem, 9000), { found: true, state: saved.state });
  }
});

test('Storage V7 round-trips an expedition with an active encounter and keeps it playable', () => {
  const mem = memoryStorage();
  const initial = Expedition.createExpeditionState(() => 0.1);
  const first = Expedition.enterNode(initial, 'a1-r0-c0');
  const { state } = Expedition.completeActiveNode(first.state);
  const [nextId] = Expedition.getSelectableNodeIds(state);
  const { state: expedition } = Expedition.enterNode({
    ...state,
    relics: ['sample-relic'],
    seenEvents: ['sample-event'],
  }, nextId);

  const saved = Storage.saveState({ expedition: { ...expedition, extra: 'discard' } }, mem, 5000);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state.expedition, expedition);
  assert.notEqual(saved.state.expedition.completedNodes, expedition.completedNodes);

  const loaded = Storage.loadState(mem, 9000);
  assert.deepEqual(loaded, { found: true, state: saved.state });
  assert.deepEqual(JSON.parse(Storage.exportSaveJson(loaded.state)).expedition, expedition);
  const resumed = Expedition.completeActiveNode(loaded.state.expedition);
  assert.equal(resumed.ok, true);
  assert.deepEqual(resumed.state.completedNodes, [first.node.id, nextId]);
});

test('loadState migrates a V6 save to V7 while preserving existing progress', () => {
  const mem = memoryStorage();
  const legacy = {
    ...Storage.createDefaultState(1000),
    version: 6,
    difficulty: 'nightmare',
    scrap: 340,
    wave: 20,
    bestWave: 22,
    unlockedModules: ['turret', 'sonar', 'armor', 'laser'],
    pendingChest: { stage: 2, choices: ['torpedo'], rerollsLeft: 3 },
  };
  delete legacy.expedition;
  mem.setItem(Storage.SAVE_KEY, JSON.stringify(legacy));

  assert.deepEqual(Storage.loadState(mem, 2000), {
    found: true,
    state: { ...legacy, version: 7, expedition: null },
  });
});

test('sanitizeState clears invalid expedition snapshots and defaults malformed progress fields', () => {
  const map = { nodes: [] };
  for (const expedition of [null, 1, [], {}, { act: 0, map }, { act: 5, map },
    { act: 2.5, map }, { act: '2', map }, { act: 2 }, { act: 2, map: { nodes: {} } }]) {
    assert.equal(Storage.sanitizeState({ expedition }).expedition, null);
  }
  const expedition = {
    act: 4, map, currentNodeId: 1, activeNodeId: {}, completedNodes: null, relics: 'relic', seenEvents: {}, victory: 'true',
  };
  assert.deepEqual(Storage.sanitizeState({ expedition }).expedition, {
    act: 4, map, currentNodeId: null, activeNodeId: null, completedNodes: [], relics: [], seenEvents: [], victory: false,
  });
  assert.equal(Storage.sanitizeState({ expedition: { ...expedition, victory: true } }).expedition.victory, true);
});

test('sanitizeState defaults invalid difficulties to standard', () => {
  for (const difficulty of ['unknown', 'Abyss', ['abyss'], 1, null, undefined]) {
    assert.equal(Storage.sanitizeState({ difficulty }, 2000).difficulty, 'standard');
  }
});

test('loadState migrates a V5 save with a pending chest and no difficulty', () => {
  const mem = memoryStorage();
  const pendingChest = { stage: 2, choices: ['torpedo'] };
  mem.setItem(Storage.SAVE_KEY, JSON.stringify({ version: 5, wave: 20, pendingChest }));

  const { found, state } = Storage.loadState(mem, 2000);
  assert.equal(found, true);
  assert.equal(state.version, 7);
  assert.equal(state.difficulty, 'standard');
  assert.equal(state.wave, 20);
  assert.deepEqual(state.pendingChest, { ...pendingChest, rerollsLeft: 0 });
});

test('Storage V7 round-trips a pending chest with sanitized rerolls', () => {
  for (const [rawRerolls, expectedRerolls] of [
    [3, 3], [-1, 0], [99, 5], [2.9, 2], ['3', 0], [Infinity, 0], [undefined, 0],
  ]) {
    const mem = memoryStorage();
    const pendingChest = { stage: 1, choices: ['torpedo'] };
    if (rawRerolls !== undefined) pendingChest.rerollsLeft = rawRerolls;

    const saved = Storage.saveState({ pendingChest }, mem, 5000);
    assert.equal(saved.ok, true);
    assert.deepEqual(saved.state.pendingChest, { ...pendingChest, rerollsLeft: expectedRerolls });
    assert.deepEqual(Storage.loadState(mem, 9000), { found: true, state: saved.state });
  }
});

test('saveState and loadState round-trip targeting priority, damage, and kills per tower', () => {
  const mem = memoryStorage();
  const initial = Storage.createDefaultState(1000);
  initial.loadout[0] = { type: 'turret', slot: 0, level: 6, branch: 'heavy', priority: 'strongest', totalDamage: 125.5, kills: 7 };
  initial.loadout[1] = { type: 'turret', slot: 1, level: 4, branch: null, priority: 'shielded', totalDamage: 41.2, kills: 0 };
  initial.loadout[2] = { type: 'turret', slot: 2, level: 1, branch: null, priority: 'jammer', totalDamage: 16, kills: 2 };

  const expected = [
    { ...initial.loadout[0], totalDamage: 126 },
    { ...initial.loadout[1], totalDamage: 41 },
    initial.loadout[2],
  ];
  const saved = Storage.saveState(initial, mem, 5000);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state.loadout, expected);
  assert.deepEqual(Storage.loadState(mem, 9000), { found: true, state: saved.state });
});

test('sanitizeState defaults invalid targeting priorities and tower stats', () => {
  const tower = { type: 'turret', slot: 0, level: 1, branch: null };
  for (const [priority, totalDamage, kills] of [
    ['unknown', -1, -1],
    [['nearest'], '10', '2'],
    [null, Infinity, 1.5],
    [undefined, NaN, Infinity],
  ]) {
    const raw = { loadout: [{ ...tower, priority, totalDamage, kills }] };
    assert.deepEqual(Storage.sanitizeState(raw).loadout[0], { ...tower, ...DEFAULT_TOWER_STATS });
  }
});

test('loadState migrates a V4 save with the three base modules unlocked and no chest', () => {
  const mem = memoryStorage();
  const loadout = [null, { type: 'armor', slot: 1, level: 6, branch: 'nano' }, null];
  mem.setItem(Storage.SAVE_KEY, JSON.stringify({
    version: 4, wave: 12, scrap: 430, tech: { firepower: 2, salvage: 1, hull: 3 }, loadout,
  }));

  const { found, state } = Storage.loadState(mem, 2000);
  assert.equal(found, true);
  assert.equal(state.version, 7);
  assert.equal(state.wave, 12);
  assert.equal(state.scrap, 430);
  assert.deepEqual(state.tech, { firepower: 2, salvage: 1, hull: 3 });
  assert.deepEqual(state.loadout, [null, { ...loadout[1], ...DEFAULT_TOWER_STATS }, null]);
  assert.deepEqual(state.unlockedModules, ['turret', 'sonar', 'armor']);
  assert.equal(state.pendingChest, null);
});

test('sanitizeState keeps placed towers unlocked and filters duplicate or unavailable chest choices', () => {
  const clean = Storage.sanitizeState({
    unlockedModules: ['laser', 'laser', 'sonar', 'unknown', ['emp']],
    loadout: [{ type: 'acid', level: 6, branch: 'mist' }],
    pendingChest: { stage: 5, choices: ['drone', 'acid', 'laser', 'drone', 'unknown', 'turret', 'gravity'] },
  }, 2000);

  assert.deepEqual(clean.unlockedModules, ['turret', 'sonar', 'armor', 'laser', 'acid']);
  assert.deepEqual(clean.loadout[0], { type: 'acid', slot: 0, level: 6, branch: 'mist', ...DEFAULT_TOWER_STATS });
  assert.deepEqual(clean.pendingChest, { stage: 5, choices: ['drone', 'gravity'], rerollsLeft: 0 });
});

test('sanitizeState clears chests without a valid stage and one or two available choices', () => {
  const invalidChests = [
    5,
    { stage: 0, choices: ['torpedo'] },
    { stage: 1.5, choices: ['torpedo'] },
    { stage: '1', choices: ['torpedo'] },
    { stage: 1, choices: 'torpedo' },
    { stage: 1, choices: ['turret', 'unknown', 'laser'] },
    { stage: 1, choices: ['torpedo', 'drone', 'acid'] },
  ];
  for (const pendingChest of invalidChests) {
    assert.equal(Storage.sanitizeState({ pendingChest, unlockedModules: ['laser'] }).pendingChest, null);
  }
  const oneChoice = Storage.sanitizeState({ pendingChest: { stage: 1, choices: ['torpedo', 'torpedo'] } });
  assert.deepEqual(oneChoice.pendingChest, { stage: 1, choices: ['torpedo'], rerollsLeft: 0 });
});

test('loadState migrates legacy level 6 and level 8 modules from the V1 key', () => {
  const mem = memoryStorage();
  mem.setItem('abyss07_idle_save_v1', JSON.stringify({
    version: 1,
    wave: 12,
    bestWave: 14,
    scrap: 800,
    savedAt: 5000,
    loadout: [{ type: 'turret', slot: 2, level: 8 }, null, { type: 'sonar', slot: 0, level: 6 }],
  }));

  const { found, state } = Storage.loadState(mem, 9000);
  assert.equal(found, true);
  assert.equal(state.version, 7);
  assert.equal(state.savedAt, 5000);
  assert.equal(state.wave, 12);
  assert.equal(state.bestWave, 14);
  assert.equal(state.scrap, 800);
  assert.equal(state.baseTier, 1);
  assert.equal(state.maxSlots, 3);
  assert.equal(state.maxPower, 6);
  assert.deepEqual(state.tech, { firepower: 0, salvage: 0, hull: 0 });
  assert.deepEqual(state.loadout, [
    { type: 'turret', slot: 0, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
    null,
    { type: 'sonar', slot: 2, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
  ]);
});

test('loadState migrates V2 outpost limits and preserves branch choices', () => {
  const mem = memoryStorage();
  const turret = { type: 'turret', slot: 5, level: 6, branch: 'plasma' };
  const heavyTurret = { ...turret, slot: 6, branch: 'heavy' };
  mem.setItem(Storage.SAVE_KEY, JSON.stringify({
    version: 2,
    maxSlots: 8,
    maxPower: 14,
    loadout: [null, null, null, null, null, turret, heavyTurret],
  }));

  const { found, state } = Storage.loadState(mem, 9000);
  assert.equal(found, true);
  assert.equal(state.version, 7);
  assert.equal(state.baseTier, 3);
  assert.equal(state.maxSlots, 8);
  assert.equal(state.maxPower, 14);
  assert.deepEqual(state.tech, { firepower: 0, salvage: 0, hull: 0 });
  assert.deepEqual(state.loadout, [
    null, null, null, null, null,
    { ...turret, ...DEFAULT_TOWER_STATS },
    { ...heavyTurret, ...DEFAULT_TOWER_STATS },
    null,
  ]);
});

test('loadState infers tier 2 for a V3 save with five unlocked slots', () => {
  const mem = memoryStorage();
  const loadout = [null, null, null, null, { type: 'sonar', slot: 4, level: 6, branch: 'beacon' }];
  mem.setItem(Storage.SAVE_KEY, JSON.stringify({ version: 3, maxSlots: 5, maxPower: 12, loadout }));

  const { found, state } = Storage.loadState(mem, 9000);
  assert.equal(found, true);
  assert.equal(state.version, 7);
  assert.equal(state.baseTier, 2);
  assert.equal(state.maxSlots, 5);
  assert.equal(state.maxPower, 12);
  assert.deepEqual(state.loadout, [null, null, null, null, { ...loadout[4], ...DEFAULT_TOWER_STATS }]);
});

test('sanitizeState preserves purchased expansions and enforces the minimum tier for unlocked slots', () => {
  assert.equal(Storage.sanitizeState({ baseTier: 3, maxSlots: 3 }).baseTier, 3);
  assert.equal(Storage.sanitizeState({ baseTier: 1, maxSlots: 5 }).baseTier, 2);
  for (const baseTier of [0, 4, 2.5, '3']) {
    assert.equal(Storage.sanitizeState({ baseTier, maxSlots: 5 }).baseTier, 2);
  }

  const capped = Storage.sanitizeState({ baseTier: 2, maxSlots: 99, maxPower: 99 });
  assert.equal(capped.baseTier, 3);
  assert.equal(capped.maxSlots, 13);
  assert.equal(capped.maxPower, 24);
});

test('sanitizeState bounds outpost values and caps HP using hull tech', () => {
  const cleaned = Storage.sanitizeState({
    maxSlots: 1,
    maxPower: 4,
    tech: { firepower: -1, salvage: 2.9, hull: 8, extra: 5 },
    hp: 999,
  }, 2000);

  assert.equal(cleaned.baseTier, 1);
  assert.equal(cleaned.maxSlots, 3);
  assert.equal(cleaned.maxPower, 6);
  assert.deepEqual(cleaned.tech, { firepower: 0, salvage: 2, hull: 5 });
  assert.equal(cleaned.hp, 420);
  const defaults = Storage.createDefaultState(2000);
  assert.equal(defaults.baseTier, 1);
  assert.equal(defaults.maxSlots, 3);
  assert.equal(defaults.maxPower, 6);
  assert.deepEqual(defaults.tech, { firepower: 0, salvage: 0, hull: 0 });
});

test('a valid level 6 branch round-trips and its HP applies during sanitization', () => {
  const mem = memoryStorage();
  const initial = Storage.createDefaultState(1000);
  initial.hp = 380;
  initial.loadout[1] = { type: 'armor', slot: 1, level: 6, branch: 'thorns', ...DEFAULT_TOWER_STATS };

  const saved = Storage.saveState(initial, mem, 5000);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state, { ...initial, savedAt: 5000 });
  assert.deepEqual(Storage.loadState(mem, 9000), { found: true, state: saved.state });
});

test('sanitizeState clears invalid branches and branches assigned before level 6', () => {
  const cleaned = Storage.sanitizeState({
    version: 2,
    maxSlots: 4,
    loadout: [
      { type: 'turret', level: 6, branch: 'corrupted' },
      { type: 'sonar', level: 6, branch: 'plasma' },
      { type: 'armor', level: 4, branch: 'nano' },
      { type: 'turret', level: 7, branch: 'heavy' },
    ],
  }, 2000);

  assert.deepEqual(cleaned.loadout, [
    { type: 'turret', slot: 0, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
    { type: 'sonar', slot: 1, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
    { type: 'armor', slot: 2, level: 4, branch: null, ...DEFAULT_TOWER_STATS },
    { type: 'turret', slot: 3, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
  ]);
});

test('sanitizeState downgrades repeated level 6 branches and preserves distinct branches', () => {
  const cryo = { type: 'sonar', slot: 0, level: 6, branch: 'cryo' };
  const duplicate = { ...cryo, slot: 1 };
  const beacon = { ...cryo, slot: 2, branch: 'beacon' };
  const cleaned = Storage.sanitizeState({ version: 3, loadout: [cryo, duplicate, beacon] }, 2000);

  assert.deepEqual(cleaned.loadout, [
    { ...cryo, ...DEFAULT_TOWER_STATS },
    { ...duplicate, level: 5, branch: null, ...DEFAULT_TOWER_STATS },
    { ...beacon, ...DEFAULT_TOWER_STATS },
  ]);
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
  assert.deepEqual(cleaned.loadout[1], { type: 'armor', slot: 1, level: 5, branch: null, ...DEFAULT_TOWER_STATS });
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
