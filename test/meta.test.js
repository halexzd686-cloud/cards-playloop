'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Meta = require('../src/meta.js');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('browser global and CommonJS export expose the same AbyssMeta API', () => {
  assert.equal(globalThis.AbyssMeta, Meta);
  assert.equal(typeof Meta.isValidDifficulty, 'function');
  assert.equal(typeof Meta.getDifficulty, 'function');
  assert.equal(typeof Meta.computeStageClearCrystals, 'function');
  assert.equal(typeof Meta.computeBreachCrystals, 'function');
  assert.equal(typeof Meta.createDefaultMetaState, 'function');
  assert.equal(typeof Meta.sanitizeMetaState, 'function');
  assert.equal(typeof Meta.loadMetaState, 'function');
  assert.equal(typeof Meta.saveMetaState, 'function');
  assert.equal(typeof Meta.getTalentCost, 'function');
  assert.equal(typeof Meta.canUpgradeTalent, 'function');
  assert.equal(typeof Meta.upgradeTalent, 'function');
  assert.equal(typeof Meta.grantCrystals, 'function');
  assert.equal(typeof Meta.computeTalentBonuses, 'function');
  assert.equal(typeof Meta.markEnemyEncountered, 'function');
});

test('constants match the V5.1 meta contract', () => {
  assert.equal(Meta.META_SAVE_KEY, 'abyss07_meta_v1');
  assert.equal(Meta.META_SCHEMA_VERSION, 1);
  assert.notEqual(Meta.META_SAVE_KEY, 'abyss07_idle_save_v1');
  assert.deepEqual(Meta.DIFFICULTY_ORDER, ['standard', 'abyss', 'nightmare']);
  assert.deepEqual(Meta.TALENT_ORDER, ['startScrap', 'basePower', 'allDamage', 'coreArmor', 'chestReroll']);
  assert.deepEqual(Meta.VALID_BOSS_IDS, ['leviathan', 'siren', 'colossus', 'overlord']);
  assert.deepEqual(Meta.VALID_ENCOUNTER_IDS, [
    'small', 'medium', 'giant', 'eel', 'splitter', 'aegis', 'frostbite',
    'jammer', 'bulwark', 'phantom', 'insulator',
    'boss:leviathan', 'boss:siren', 'boss:colossus', 'boss:overlord',
  ]);
});

test('DIFFICULTIES is a frozen map of three frozen difficulty objects with exact stats', () => {
  assert.equal(Object.isFrozen(Meta.DIFFICULTIES), true);
  assert.deepEqual(Object.keys(Meta.DIFFICULTIES), ['standard', 'abyss', 'nightmare']);

  for (const diff of Object.values(Meta.DIFFICULTIES)) {
    assert.equal(Object.isFrozen(diff), true);
  }

  assert.deepEqual(Meta.DIFFICULTIES.standard, {
    id: 'standard',
    name: '标准',
    badge: '1.0× 结晶',
    desc: '标准深海防卫节奏，适合熟悉防线与塔种配合',
    enemyHpMult: 1,
    enemySpeedMult: 1,
    scrapMult: 1,
    crystalMult: 1,
    color: '#3fe0c4',
  });
  assert.deepEqual(Meta.DIFFICULTIES.abyss, {
    id: 'abyss',
    name: '深渊',
    badge: '1.5× 结晶',
    desc: '敌军血量 +35%、移速 +12%，深渊结晶收益大幅提升',
    enemyHpMult: 1.35,
    enemySpeedMult: 1.12,
    scrapMult: 1.15,
    crystalMult: 1.5,
    color: '#b47cff',
  });
  assert.deepEqual(Meta.DIFFICULTIES.nightmare, {
    id: 'nightmare',
    name: '噩梦',
    badge: '2.2× 结晶',
    desc: '敌军血量 +75%、移速 +22%，极限深海高压挑战',
    enemyHpMult: 1.75,
    enemySpeedMult: 1.22,
    scrapMult: 1.25,
    crystalMult: 2.2,
    color: '#ff5d6c',
  });
});

test('TALENTS is a frozen map of frozen talent objects with frozen cost arrays', () => {
  assert.equal(Object.isFrozen(Meta.TALENTS), true);
  assert.deepEqual(Object.keys(Meta.TALENTS), ['startScrap', 'basePower', 'allDamage', 'coreArmor', 'chestReroll']);

  for (const talent of Object.values(Meta.TALENTS)) {
    assert.equal(Object.isFrozen(talent), true);
    assert.equal(Object.isFrozen(talent.costs), true);
  }

  assert.deepEqual(Meta.TALENTS.startScrap, {
    id: 'startScrap',
    name: '先遣残骸',
    icon: '⚙',
    maxLevel: 5,
    costs: [15, 30, 55, 90, 140],
    perLevel: 45,
    desc: '每级 +45 新局初始残骸',
  });
  assert.deepEqual(Meta.TALENTS.basePower, {
    id: 'basePower',
    name: '深海反应堆',
    icon: '⚡',
    maxLevel: 4,
    costs: [25, 55, 95, 150],
    perLevel: 1,
    desc: '每级 +1 初始电力上限',
  });
  assert.deepEqual(Meta.TALENTS.allDamage, {
    id: 'allDamage',
    name: '深渊共振',
    icon: '⚔',
    maxLevel: 5,
    costs: [20, 45, 80, 125, 185],
    perLevel: 0.06,
    desc: '每级 +6% 全防御塔伤害',
  });
  assert.deepEqual(Meta.TALENTS.coreArmor, {
    id: 'coreArmor',
    name: '钛金核壁',
    icon: '🛡',
    maxLevel: 5,
    costs: [15, 35, 65, 105, 160],
    perLevel: 0.12,
    desc: '每级 +12% 核心生命与自修',
  });
  assert.deepEqual(Meta.TALENTS.chestReroll, {
    id: 'chestReroll',
    name: '补给调度',
    icon: '🎲',
    maxLevel: 3,
    costs: [30, 70, 130],
    perLevel: 1,
    desc: '每级 +1 通关宝箱免费重抽次数',
  });
});

test('VALID_BOSS_IDS and VALID_ENCOUNTER_IDS are frozen ordered arrays', () => {
  assert.equal(Object.isFrozen(Meta.VALID_BOSS_IDS), true);
  assert.equal(Object.isFrozen(Meta.VALID_ENCOUNTER_IDS), true);
});

test('isValidDifficulty accepts only known string difficulty ids', () => {
  assert.equal(Meta.isValidDifficulty('standard'), true);
  assert.equal(Meta.isValidDifficulty('abyss'), true);
  assert.equal(Meta.isValidDifficulty('nightmare'), true);
  assert.equal(Meta.isValidDifficulty('bogus'), false);
  assert.equal(Meta.isValidDifficulty(1), false);
  assert.equal(Meta.isValidDifficulty(null), false);
  assert.equal(Meta.isValidDifficulty(undefined), false);
  assert.equal(Meta.isValidDifficulty({ id: 'standard' }), false);
});

test('getDifficulty returns the matching difficulty or falls back to standard', () => {
  assert.equal(Meta.getDifficulty('standard'), Meta.DIFFICULTIES.standard);
  assert.equal(Meta.getDifficulty('abyss'), Meta.DIFFICULTIES.abyss);
  assert.equal(Meta.getDifficulty('nightmare'), Meta.DIFFICULTIES.nightmare);
  assert.equal(Meta.getDifficulty('bogus'), Meta.DIFFICULTIES.standard);
  assert.equal(Meta.getDifficulty(undefined), Meta.DIFFICULTIES.standard);
});

test('computeStageClearCrystals applies the difficulty multiplier', () => {
  assert.equal(Meta.computeStageClearCrystals(1), 16);
  assert.equal(Meta.computeStageClearCrystals(10), 70);
  assert.equal(Meta.computeStageClearCrystals(11), 76);
  assert.equal(Meta.computeStageClearCrystals(1, 'abyss'), 24);
  assert.equal(Meta.computeStageClearCrystals(10, 'abyss'), 105);
  assert.equal(Meta.computeStageClearCrystals(1, 'nightmare'), 35);
  assert.equal(Meta.computeStageClearCrystals(10, 'nightmare'), 154);
});

test('computeStageClearCrystals sanitizes invalid stages and difficulty ids', () => {
  assert.equal(Meta.computeStageClearCrystals(0), 16);
  assert.equal(Meta.computeStageClearCrystals(-5), 16);
  assert.equal(Meta.computeStageClearCrystals(NaN), 16);
  assert.equal(Meta.computeStageClearCrystals(Infinity), 16);
  assert.equal(Meta.computeStageClearCrystals(undefined), 16);
  assert.equal(Meta.computeStageClearCrystals(10.9), 70);
  assert.equal(Meta.computeStageClearCrystals(1, 'bogus'), 16);
});

test('computeBreachCrystals returns 0 for weak breaches', () => {
  assert.equal(Meta.computeBreachCrystals(1, 0), 0);
  assert.equal(Meta.computeBreachCrystals(1, 4), 0);
  assert.equal(Meta.computeBreachCrystals(0, 0), 0);
  assert.equal(Meta.computeBreachCrystals(NaN, NaN), 0);
  assert.equal(Meta.computeBreachCrystals(1, 4, 'nightmare'), 0);
});

test('computeBreachCrystals applies wave/kill base and difficulty multipliers', () => {
  assert.equal(Meta.computeBreachCrystals(2, 0), 3);
  assert.equal(Meta.computeBreachCrystals(1, 5), 1);
  assert.equal(Meta.computeBreachCrystals(5, 35), 8);
  assert.equal(Meta.computeBreachCrystals(10, 70), 17);
  assert.equal(Meta.computeBreachCrystals(NaN, 100), 3);
  assert.equal(Meta.computeBreachCrystals(10, 70, 'abyss'), 26);
  assert.equal(Meta.computeBreachCrystals(10, 70, 'nightmare'), 37);
  assert.equal(Meta.computeBreachCrystals(10, 70, 'bogus'), 17);
});

test('createDefaultMetaState returns the full default shape', () => {
  assert.deepEqual(Meta.createDefaultMetaState(1234), {
    version: 1,
    updatedAt: 1234,
    crystals: 0,
    totalCrystalsEarned: 0,
    talents: { startScrap: 0, basePower: 0, allDamage: 0, coreArmor: 0, chestReroll: 0 },
    achievements: {},
    career: {
      bestWave: 1,
      bestWaveByDifficulty: { standard: 1, abyss: 1, nightmare: 1 },
      totalKills: 0,
      bossesDefeated: [],
      encounteredEnemies: [],
      stagesCleared: 0,
      difficultiesCleared: [],
      maxTierReached: 1,
      hasEvolvedLv6: false,
    },
  });
});

test('sanitizeMetaState recovers from null and non-objects', () => {
  for (const raw of [null, undefined, 0, 'x', true, NaN]) {
    assert.deepEqual(Meta.sanitizeMetaState(raw, 3000), Meta.createDefaultMetaState(3000));
  }
});

test('sanitizeMetaState clamps crystals and totalCrystalsEarned', () => {
  const floored = Meta.sanitizeMetaState({ crystals: 12.9, totalCrystalsEarned: 5 }, 2000);
  assert.equal(floored.crystals, 12);
  assert.equal(floored.totalCrystalsEarned, 12);

  const negative = Meta.sanitizeMetaState({ crystals: -5, totalCrystalsEarned: -1 }, 2000);
  assert.equal(negative.crystals, 0);
  assert.equal(negative.totalCrystalsEarned, 0);

  const earnedHigher = Meta.sanitizeMetaState({ crystals: 30, totalCrystalsEarned: 40 }, 2000);
  assert.equal(earnedHigher.crystals, 30);
  assert.equal(earnedHigher.totalCrystalsEarned, 40);
});

test('sanitizeMetaState clamps talent levels to their max', () => {
  const cleaned = Meta.sanitizeMetaState({
    talents: { startScrap: 99, basePower: -1, allDamage: 2.9, coreArmor: '3', chestReroll: 4 },
  }, 2000);

  assert.deepEqual(cleaned.talents, {
    startScrap: 5,
    basePower: 0,
    allDamage: 2,
    coreArmor: 0,
    chestReroll: 3,
  });
});

test('sanitizeMetaState cleans achievements and ignores prototype keys', () => {
  const raw = JSON.parse(
    '{"firstKill": 2000.9, "secondKill": 4000, "__proto__": 999, "constructor": 999, "prototype": 999, "badNeg": -1, "badZero": 0, "": 500}',
  );
  const cleaned = Meta.sanitizeMetaState({ achievements: raw }, 2000);
  assert.deepEqual(cleaned.achievements, { firstKill: 2000, secondKill: 4000 });
});

test('sanitizeMetaState sanitizes career fields', () => {
  const cleaned = Meta.sanitizeMetaState({
    career: {
      bestWave: 0,
      bestWaveByDifficulty: { standard: 0, abyss: -3, nightmare: 42.7 },
      totalKills: -5,
      bossesDefeated: ['leviathan', 'leviathan', 'bogus', 'siren', 42],
      encounteredEnemies: ['small', 'small', 'bogus', 'eel', 42, 'boss:leviathan'],
      stagesCleared: -1,
      difficultiesCleared: ['abyss', 'bogus', 'abyss', 'nightmare'],
      maxTierReached: 99,
      hasEvolvedLv6: 1,
    },
  }, 2000);

  assert.deepEqual(cleaned.career, {
    bestWave: 42,
    bestWaveByDifficulty: { standard: 1, abyss: 1, nightmare: 42 },
    totalKills: 0,
    bossesDefeated: ['leviathan', 'siren'],
    encounteredEnemies: ['small', 'eel', 'boss:leviathan'],
    stagesCleared: 0,
    difficultiesCleared: ['abyss', 'nightmare'],
    maxTierReached: 3,
    hasEvolvedLv6: true,
  });
});

test('sanitizeMetaState bestWave is at least the best difficulty wave', () => {
  const fromBest = Meta.sanitizeMetaState({
    career: { bestWave: 50, bestWaveByDifficulty: { standard: 1, abyss: 1, nightmare: 1 } },
  }, 2000);
  assert.equal(fromBest.career.bestWave, 50);

  const fromDifficulty = Meta.sanitizeMetaState({
    career: { bestWave: 1, bestWaveByDifficulty: { standard: 2, abyss: 5, nightmare: 9 } },
  }, 2000);
  assert.equal(fromDifficulty.career.bestWave, 9);
});

test('sanitizeMetaState clamps maxTierReached to 1..3', () => {
  assert.equal(Meta.sanitizeMetaState({ career: { maxTierReached: 0 } }).career.maxTierReached, 1);
  assert.equal(Meta.sanitizeMetaState({ career: { maxTierReached: 2.5 } }).career.maxTierReached, 2);
  assert.equal(Meta.sanitizeMetaState({ career: { maxTierReached: 99 } }).career.maxTierReached, 3);
});

test('saveMetaState and loadMetaState round-trip a meta state', () => {
  const mem = memoryStorage();
  const initial = Meta.createDefaultMetaState(1000);
  initial.crystals = 123;
  initial.totalCrystalsEarned = 456;
  initial.talents.startScrap = 2;
  initial.talents.chestReroll = 1;
  initial.achievements.firstKill = 1500;
  initial.career.bestWave = 24;
  initial.career.bestWaveByDifficulty.nightmare = 18;
  initial.career.totalKills = 700;
  initial.career.bossesDefeated = ['leviathan', 'siren'];
  initial.career.encounteredEnemies = ['small', 'eel', 'boss:leviathan'];
  initial.career.stagesCleared = 6;
  initial.career.difficultiesCleared = ['abyss'];
  initial.career.maxTierReached = 2;
  initial.career.hasEvolvedLv6 = true;

  const saved = Meta.saveMetaState(initial, mem, 5000);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state, { ...initial, version: 1, updatedAt: 5000 });

  const loaded = Meta.loadMetaState(mem, 9000);
  assert.deepEqual(loaded, { found: true, state: saved.state });
});

test('meta persistence is isolated from the run save key', () => {
  const mem = memoryStorage();
  mem.setItem('abyss07_idle_save_v1', 'run-save');

  assert.equal(Meta.loadMetaState(mem, 1000).found, false);

  const saved = Meta.saveMetaState(Meta.createDefaultMetaState(1000), mem, 2000);
  assert.equal(saved.ok, true);
  assert.equal(mem.getItem('abyss07_idle_save_v1'), 'run-save');
  assert.equal(mem.getItem(Meta.META_SAVE_KEY) !== null, true);
});

test('loadMetaState returns defaults when missing or broken', () => {
  const empty = memoryStorage();
  assert.deepEqual(Meta.loadMetaState(empty, 3000), {
    found: false,
    state: Meta.createDefaultMetaState(3000),
  });

  const broken = memoryStorage();
  broken.setItem(Meta.META_SAVE_KEY, '{bad json');
  const res = Meta.loadMetaState(broken, 3000);
  assert.equal(res.found, false);
  assert.deepEqual(res.state, Meta.createDefaultMetaState(3000));
});

test('saveMetaState and loadMetaState handle failing storage', () => {
  const throwing = {
    setItem() { throw new Error('quota'); },
    getItem() { throw new Error('blocked'); },
  };

  const saved = Meta.saveMetaState(Meta.createDefaultMetaState(1000), throwing, 2000);
  assert.equal(saved.ok, false);
  assert.equal(saved.error, 'quota');
  assert.deepEqual(saved.state, Meta.createDefaultMetaState(2000));

  assert.deepEqual(Meta.loadMetaState(throwing, 3000), {
    found: false,
    state: Meta.createDefaultMetaState(3000),
  });
});

test('getTalentCost bounds and validates inputs', () => {
  assert.equal(Meta.getTalentCost('startScrap', 0), 15);
  assert.equal(Meta.getTalentCost('startScrap', 4), 140);
  assert.equal(Meta.getTalentCost('chestReroll', 2), 130);
  assert.equal(Meta.getTalentCost('chestReroll', 0), 30);
  assert.equal(Meta.getTalentCost('basePower', 3), 150);
  assert.equal(Meta.getTalentCost('startScrap', 5), null);
  assert.equal(Meta.getTalentCost('chestReroll', 3), null);
  assert.equal(Meta.getTalentCost('bogus', 0), null);
  assert.equal(Meta.getTalentCost('startScrap', -1), null);
  assert.equal(Meta.getTalentCost('startScrap', 1.5), null);
  assert.equal(Meta.getTalentCost('startScrap', '0'), null);
  assert.equal(Meta.getTalentCost(null, 0), null);
});

test('canUpgradeTalent reports unknown/max/insufficient/ok', () => {
  assert.deepEqual(Meta.canUpgradeTalent(Meta.createDefaultMetaState(1000), 'bogus'), {
    ok: false,
    reason: 'unknown_talent',
  });

  const broke = Meta.createDefaultMetaState(1000);
  assert.deepEqual(Meta.canUpgradeTalent(broke, 'startScrap'), {
    ok: false,
    reason: 'insufficient_crystals',
  });

  const maxed = Meta.createDefaultMetaState(1000);
  maxed.crystals = 9999;
  maxed.talents.chestReroll = 3;
  assert.deepEqual(Meta.canUpgradeTalent(maxed, 'chestReroll'), {
    ok: false,
    reason: 'max_level',
  });

  const rich = Meta.createDefaultMetaState(1000);
  rich.crystals = 20;
  assert.deepEqual(Meta.canUpgradeTalent(rich, 'startScrap'), {
    ok: true,
    cost: 15,
    nextLevel: 1,
  });

  assert.equal(Meta.canUpgradeTalent(rich, 'chestReroll').reason, 'insufficient_crystals');
});

test('upgradeTalent deducts crystals and increments level without mutation', () => {
  const initial = Meta.createDefaultMetaState(1000);
  initial.crystals = 100;
  const snapshot = JSON.stringify(initial);

  const result = Meta.upgradeTalent(initial, 'startScrap', 5000);
  assert.equal(result.ok, true);
  assert.equal(result.talentId, 'startScrap');
  assert.equal(result.cost, 15);
  assert.equal(result.level, 1);
  assert.equal(result.state.crystals, 85);
  assert.equal(result.state.talents.startScrap, 1);
  assert.equal(result.state.updatedAt, 5000);

  assert.equal(initial.crystals, 100);
  assert.equal(initial.talents.startScrap, 0);
  assert.equal(JSON.stringify(initial), snapshot);
});

test('upgradeTalent reaches max level and then rejects', () => {
  let state = Meta.createDefaultMetaState(1000);
  state = Meta.grantCrystals(state, 1000, 1000).state;

  const upgrade = (id) => {
    const res = Meta.upgradeTalent(state, id, 2000);
    state = res.state;
    return res;
  };

  assert.equal(upgrade('chestReroll').level, 1);
  assert.equal(upgrade('chestReroll').level, 2);
  assert.equal(upgrade('chestReroll').level, 3);

  const rejected = upgrade('chestReroll');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'max_level');
  assert.equal(rejected.state.talents.chestReroll, 3);
});

test('upgradeTalent returns a sanitized state on failure', () => {
  const maxed = Meta.upgradeTalent({ crystals: 999, talents: { startScrap: 99 } }, 'startScrap', 3000);
  assert.equal(maxed.ok, false);
  assert.equal(maxed.reason, 'max_level');
  assert.equal(maxed.state.talents.startScrap, 5);
  assert.equal(maxed.state.crystals, 999);

  const unknown = Meta.upgradeTalent(Meta.createDefaultMetaState(1000), 'bogus', 3000);
  assert.equal(unknown.ok, false);
  assert.equal(unknown.reason, 'unknown_talent');
  assert.deepEqual(unknown.state, Meta.createDefaultMetaState(1000));
});

test('grantCrystals floors amounts and tracks lifetime earnings', () => {
  const initial = Meta.createDefaultMetaState(1000);
  const snapshot = JSON.stringify(initial);

  const result = Meta.grantCrystals(initial, 50, 5000);
  assert.equal(result.ok, true);
  assert.equal(result.gained, 50);
  assert.equal(result.state.crystals, 50);
  assert.equal(result.state.totalCrystalsEarned, 50);
  assert.equal(result.state.updatedAt, 5000);

  assert.equal(initial.crystals, 0);
  assert.equal(initial.totalCrystalsEarned, 0);
  assert.equal(JSON.stringify(initial), snapshot);

  const second = Meta.grantCrystals(result.state, 3.7, 6000);
  assert.equal(second.gained, 3);
  assert.equal(second.state.crystals, 53);
  assert.equal(second.state.totalCrystalsEarned, 53);
});

test('grantCrystals ignores invalid or non-positive amounts', () => {
  const state = Meta.createDefaultMetaState(1000);
  state.crystals = 10;
  state.totalCrystalsEarned = 20;

  for (const amount of [0, -5, NaN, Infinity, undefined]) {
    const res = Meta.grantCrystals(state, amount, 2000);
    assert.equal(res.ok, false);
    assert.equal(res.gained, 0);
    assert.equal(res.state.crystals, 10);
    assert.equal(res.state.totalCrystalsEarned, 20);
  }
});

test('markEnemyEncountered records new valid enemies immutably', () => {
  const initial = Meta.createDefaultMetaState(1000);
  const snapshot = JSON.stringify(initial);

  const result = Meta.markEnemyEncountered(initial, 'eel', 5000);
  assert.equal(result.ok, true);
  assert.equal(result.isNew, true);
  assert.equal(result.state.updatedAt, 5000);
  assert.deepEqual(result.state.career.encounteredEnemies, ['eel']);

  assert.equal(initial.career.encounteredEnemies.length, 0);
  assert.equal(JSON.stringify(initial), snapshot);

  const second = Meta.markEnemyEncountered(result.state, 'boss:leviathan', 6000);
  assert.equal(second.ok, true);
  assert.equal(second.isNew, true);
  assert.deepEqual(second.state.career.encounteredEnemies, ['eel', 'boss:leviathan']);
  assert.equal(second.state.updatedAt, 6000);
});

test('markEnemyEncountered dedupes existing enemies and rejects unknown keys', () => {
  const state = Meta.createDefaultMetaState(1000);
  state.career.encounteredEnemies = ['small', 'medium'];
  state.updatedAt = 1000;

  const existing = Meta.markEnemyEncountered(state, 'small', 5000);
  assert.equal(existing.ok, true);
  assert.equal(existing.isNew, false);
  assert.equal(existing.state.updatedAt, 1000);
  assert.deepEqual(existing.state.career.encounteredEnemies, ['small', 'medium']);

  for (const key of ['bogus', 'boss:bogus', null, undefined, 42, {}]) {
    const res = Meta.markEnemyEncountered(state, key, 5000);
    assert.equal(res.ok, false);
    assert.equal(res.isNew, false);
    assert.deepEqual(res.state.career.encounteredEnemies, ['small', 'medium']);
  }
});

test('markEnemyEncountered sanitizes raw encounteredEnemies before appending', () => {
  const result = Meta.markEnemyEncountered({
    career: { encounteredEnemies: ['small', 'small', 'bogus', 'eel', 42] },
  }, 'boss:siren', 5000);

  assert.equal(result.ok, true);
  assert.equal(result.isNew, true);
  assert.deepEqual(result.state.career.encounteredEnemies, ['small', 'eel', 'boss:siren']);
  assert.equal(result.state.updatedAt, 5000);
});

test('computeTalentBonuses sanitizes partial levels', () => {
  assert.deepEqual(Meta.computeTalentBonuses(null), {
    startScrapBonus: 0,
    basePowerBonus: 0,
    damageMult: 1,
    coreHpMult: 1,
    coreRegenMult: 1,
    chestRerolls: 0,
  });

  assert.deepEqual(Meta.computeTalentBonuses({}), {
    startScrapBonus: 0,
    basePowerBonus: 0,
    damageMult: 1,
    coreHpMult: 1,
    coreRegenMult: 1,
    chestRerolls: 0,
  });

  assert.deepEqual(Meta.computeTalentBonuses({ startScrap: 99, allDamage: -2, chestReroll: 1.9 }), {
    startScrapBonus: 225,
    basePowerBonus: 0,
    damageMult: 1,
    coreHpMult: 1,
    coreRegenMult: 1,
    chestRerolls: 1,
  });
});

test('computeTalentBonuses computes full bonuses', () => {
  assert.deepEqual(Meta.computeTalentBonuses({
    startScrap: 5,
    basePower: 4,
    allDamage: 5,
    coreArmor: 5,
    chestReroll: 3,
  }), {
    startScrapBonus: 225,
    basePowerBonus: 4,
    damageMult: 1.3,
    coreHpMult: 1.6,
    coreRegenMult: 1.6,
    chestRerolls: 3,
  });

  assert.equal(Meta.computeTalentBonuses({ allDamage: 3 }).damageMult, 1.18);
  assert.equal(Meta.computeTalentBonuses({ coreArmor: 2 }).coreHpMult, 1.24);
});
