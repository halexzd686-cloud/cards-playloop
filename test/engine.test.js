'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../src/engine.js');

test('browser global and CommonJS export expose the same AbyssEngine API', () => {
  assert.equal(globalThis.AbyssEngine, Engine);
  assert.equal(Engine.MAX_LEVEL, 6);
  assert.equal(Engine.BRANCH_LEVEL, 6);
  assert.equal(Engine.BASE_SLOTS, 3);
  assert.equal(Engine.MAX_BASE_TIER, 3);
  assert.equal(Engine.MAX_SLOTS, 13);
  assert.equal(Engine.BASE_POWER, 6);
  assert.equal(Engine.MAX_POWER, 24);
  assert.equal(Engine.POWER_STEP, 2);
  assert.equal(Engine.TECH_MAX_LEVEL, 5);
  assert.deepEqual(Engine.DEFAULT_TECH, { firepower: 0, salvage: 0, hull: 0 });
  assert.equal(Object.isFrozen(Engine.DEFAULT_TECH), true);
});

test('targeting priorities expose frozen identifiers and labels and validate exact strings', () => {
  const priorities = ['nearest', 'strongest', 'shielded', 'jammer'];
  assert.deepEqual(Engine.TARGET_PRIORITIES, priorities);
  assert.deepEqual(Engine.TARGET_PRIORITY_LABELS, { nearest: '最近', strongest: '高血', shielded: '破盾', jammer: '反干扰' });
  assert.ok(Object.isFrozen(Engine.TARGET_PRIORITIES));
  assert.ok(Object.isFrozen(Engine.TARGET_PRIORITY_LABELS));

  for (const priority of priorities) assert.equal(Engine.isValidPriority(priority), true);
  for (const priority of [undefined, null, 1, ['nearest'], 'Nearest', 'constructor']) {
    assert.equal(Engine.isValidPriority(priority), false);
  }
});

test('sortTargets and selectTarget use the requested priority and break ties by radius', () => {
  const aegis = { radius: 100, hp: 50, shield: 40 };
  const boss = { radius: 80, hp: 80, shield: 40, jamCount: 3 };
  const jammer = { radius: 60, hp: 70, shield: 20, jamTargets: 1 };
  const bulwark = { radius: 40, hp: 100, shield: 0, jamCount: 0 };
  const eel = { radius: 20, hp: 10, shield: -5, jamTargets: -1 };
  const jellyfish = { radius: 30, hp: 14 };
  const candidates = Object.freeze([aegis, boss, jammer, bulwark, jellyfish, eel]);

  for (const [priority, expected] of [
    ['nearest', [eel, jellyfish, bulwark, jammer, boss, aegis]],
    ['strongest', [boss, bulwark, jammer, aegis, jellyfish, eel]],
    ['shielded', [boss, aegis, jammer, eel, jellyfish, bulwark]],
    ['jammer', [jammer, boss, eel, jellyfish, bulwark, aegis]],
  ]) {
    const sorted = Engine.sortTargets(candidates, priority);
    assert.notEqual(sorted, candidates);
    assert.deepEqual(sorted, expected, priority);
    assert.equal(Engine.selectTarget(candidates, priority), expected[0], priority);
  }
  assert.deepEqual(candidates, [aegis, boss, jammer, bulwark, jellyfish, eel]);
});

test('targeting defaults to nearest and accepts empty or non-array candidate input', () => {
  const nearer = { radius: 10 };
  const farther = { radius: 20 };
  const candidates = [farther, nearer];
  assert.deepEqual(Engine.sortTargets(candidates), [nearer, farther]);
  assert.equal(Engine.selectTarget(candidates), nearer);
  for (const priority of ['unknown', ['jammer'], null]) {
    assert.deepEqual(Engine.sortTargets(candidates, priority), [nearer, farther]);
    assert.equal(Engine.selectTarget(candidates, priority), nearer);
  }

  const empty = [];
  for (const invalid of [empty, undefined, null, { 0: nearer, length: 1 }, 'targets']) {
    const sorted = Engine.sortTargets(invalid);
    assert.deepEqual(sorted, []);
    assert.notEqual(sorted, invalid);
    assert.equal(Engine.selectTarget(invalid), null);
  }
});

test('moduleUpgradeCost uses the steeper cost curve for each module', () => {
  const costCurves = {
    turret: [50, 100, 185, 340, 620],
    sonar: [45, 90, 165, 300, 540],
    armor: [40, 80, 150, 270, 490],
  };

  for (const [type, costs] of Object.entries(costCurves)) {
    assert.deepEqual(Engine.MODULES[type].upgradeCosts, costs);
    assert.deepEqual(costs.map((_, index) => Engine.moduleUpgradeCost(type, index + 1)), costs);
  }
  for (const level of [0, 1.5, '2', 6, NaN]) {
    assert.equal(Engine.moduleUpgradeCost('turret', level), null);
  }
  assert.equal(Engine.moduleUpgradeCost('constructor', 1), null);
});

test('moduleRefundScrap returns 70% of total invested scrap', () => {
  assert.equal(Engine.REFUND_RATE, 0.7);
  assert.equal(Engine.moduleInvestedScrap('turret', 1), 35);
  assert.equal(Engine.moduleRefundScrap('turret', 1), 25);
  assert.equal(Engine.moduleInvestedScrap('turret', 3), 185);
  assert.equal(Engine.moduleRefundScrap('turret', 3), 130);
  assert.equal(Engine.moduleInvestedScrap('turret', 6), 1330);
  assert.equal(Engine.moduleRefundScrap('turret', 6), 931);
  assert.equal(Engine.moduleInvestedScrap('sonar', 6), 1170);
  assert.equal(Engine.moduleRefundScrap('sonar', 6), 819);
  assert.equal(Engine.moduleInvestedScrap('armor', 6), 1055);
  assert.equal(Engine.moduleRefundScrap('armor', 6), 739);
});

test('moduleStats applies the base progression through level 5', () => {
  const base = { color: '#2ee6c9', branch: null, branchName: null };
  const turret = { ...base, aoeRadius: 0, aoeDamageRatio: 0, chainTargets: 0, chainDamageRatio: 0, chainRange: 0, armorPenBonus: 0 };
  const sonar = { ...base, freezeIntervalMs: 0, freezeDurationMs: 0, critBonus: 0, critMultiplier: 1, rangeBonus: 0 };
  const armor = { ...base, thornsDamage: 0, thornsKnockback: 0, shieldMax: 0, shieldIntervalMs: 0, scrapBonus: 0 };

  assert.deepEqual(Engine.moduleStats('turret'), { ...turret, fireIntervalMs: 650, damagePerShot: 9, dps: 13.8, range: 185 });
  assert.deepEqual(Engine.moduleStats('turret', 2), { ...turret, fireIntervalMs: 615, damagePerShot: 14.5, dps: 23.6, range: 190 });
  assert.deepEqual(Engine.moduleStats('turret', 5), { ...turret, fireIntervalMs: 510, damagePerShot: 31, dps: 60.8, range: 205 });
  assert.deepEqual(Engine.moduleStats('sonar', 1), { ...sonar, slow: 0.2, vulnerability: 0 });
  assert.deepEqual(Engine.moduleStats('sonar', 5), { ...sonar, slow: 0.48, vulnerability: 0.2 });
  assert.deepEqual(Engine.moduleStats('armor', 1), { ...armor, maxHp: 45, regen: 1.2, damageReduction: 0 });
  assert.equal(Engine.moduleStats('armor', 3).damageReduction, 0);
  assert.equal(Engine.moduleStats('armor', 4).damageReduction, 0.08);
  assert.deepEqual(Engine.moduleStats('armor', 5), { ...armor, maxHp: 185, regen: 4.8, damageReduction: 0.08 });
  assert.equal(Engine.moduleStats('unknown'), null);
});

test('level 6 exposes the stats and labels for all six branches', () => {
  const expectedBranches = {
    turret: {
      plasma: {
        name: '等离子速射塔', color: '#38f0ff', fireIntervalMs: 260, damagePerShot: 22, dps: 84.6, range: 205,
        chainTargets: 2, chainDamageRatio: 0.55, chainRange: 105, aoeRadius: 0, aoeDamageRatio: 0, armorPenBonus: 0,
      },
      heavy: {
        name: '深海巨炮', color: '#ff7b3b', fireIntervalMs: 2200, damagePerShot: 195, dps: 88.6, range: 230,
        chainTargets: 0, chainDamageRatio: 0, chainRange: 0, aoeRadius: 72, aoeDamageRatio: 0.7, armorPenBonus: 0.45,
      },
    },
    sonar: {
      cryo: {
        name: '极寒共鸣塔', color: '#6ce8ff', slow: 0.72, vulnerability: 0.22, freezeIntervalMs: 6000, freezeDurationMs: 1400,
        critBonus: 0, critMultiplier: 1, rangeBonus: 0,
      },
      beacon: {
        name: '战术标记台', color: '#ffc857', slow: 0.42, vulnerability: 0.55, freezeIntervalMs: 0, freezeDurationMs: 0,
        critBonus: 0.25, critMultiplier: 1.75, rangeBonus: 35,
      },
    },
    armor: {
      thorns: {
        name: '电磁反甲壁垒', color: '#b47cff', maxHp: 260, regen: 4.5, damageReduction: 0.35,
        thornsDamage: 55, thornsKnockback: 42, shieldMax: 0, shieldIntervalMs: 0, scrapBonus: 0,
      },
      nano: {
        name: '纳米维修舱', color: '#4ef29b', maxHp: 210, regen: 9.5, damageReduction: 0.12,
        thornsDamage: 0, thornsKnockback: 0, shieldMax: 75, shieldIntervalMs: 12000, scrapBonus: 0.25,
      },
    },
  };

  for (const [type, branches] of Object.entries(expectedBranches)) {
    assert.deepEqual(Engine.getModuleBranches(type).map(({ id }) => id), Object.keys(branches));
    for (const [branch, expected] of Object.entries(branches)) {
      const definition = Engine.MODULES[type].branches[branch];
      const stats = Engine.moduleStats(type, 6, branch);
      assert.equal(Engine.isValidBranch(type, branch), true);
      assert.ok(definition.tag && definition.summary);
      assert.deepEqual(stats, {
        ...expected, id: branch, branch, branchName: expected.name,
        tag: definition.tag, perk: definition.tag, summary: definition.summary,
      });
    }
  }
  assert.deepEqual(Engine.getModuleBranches('unknown'), []);
  assert.equal(Engine.isValidBranch('unknown', 'plasma'), false);
  assert.equal(Engine.isValidBranch('armor', 'heavy'), false);
  assert.equal(Engine.isValidBranch('turret', 'constructor'), false);
  assert.equal(Engine.isValidBranch('turret', ['plasma']), false);
});

test('all 11 module types and 22 unique branches expose stats', () => {
  const baseTypes = ['turret', 'sonar', 'armor'];
  const chestTypes = ['torpedo', 'laser', 'emp', 'drone', 'gravity', 'acid', 'amplifier', 'harvester'];
  const attackTypes = ['turret', 'torpedo', 'laser', 'emp', 'drone', 'gravity', 'acid'];
  assert.deepEqual(Engine.BASE_UNLOCKED_MODULES, baseTypes);
  assert.deepEqual(Engine.CHEST_POOL_MODULES, chestTypes);
  assert.deepEqual(Engine.ATTACKING_MODULE_TYPES, attackTypes);
  assert.ok(Object.isFrozen(Engine.BASE_UNLOCKED_MODULES));
  assert.ok(Object.isFrozen(Engine.CHEST_POOL_MODULES));
  assert.ok(Object.isFrozen(Engine.ATTACKING_MODULE_TYPES));
  assert.deepEqual(Object.keys(Engine.MODULES), [...baseTypes, ...chestTypes]);

  const branchIds = new Set();
  for (const [type, def] of Object.entries(Engine.MODULES)) {
    assert.ok(def.description);
    for (let level = 1; level < Engine.BRANCH_LEVEL; level++) {
      const stats = Engine.moduleStats(type, level);
      assert.equal(stats.branch, null);
      assert.ok(Engine.moduleUpgradeCost(type, level) > 0);
      if (attackTypes.includes(type)) assert.ok(stats.dps > 0);
    }
    const branches = Engine.getModuleBranches(type);
    assert.equal(branches.length, 2);
    for (const branch of branches) {
      branchIds.add(branch.id);
      const stats = Engine.moduleStats(type, Engine.BRANCH_LEVEL, branch.id);
      assert.equal(stats.branch, branch.id);
      assert.equal(stats.branchName, branch.name);
      assert.equal(stats.perk, branch.tag);
      assert.equal(stats.color, branch.color);
      assert.ok(stats.summary);
      if (attackTypes.includes(type)) assert.ok(stats.dps > 0);
    }
  }
  assert.equal(branchIds.size, 22);
});

test('new tower DPS reflects level scaling, salvos, beams, and acid damage', () => {
  const expectedDps = {
    torpedo: [16, 63.3, 115.6, 100],
    laser: [15.5, 50, 77.8, 172.5],
    emp: [12.7, 48.9, 59.1, 53.8],
    drone: [16.3, 66, 95.5, 61.1],
    gravity: [6.9, 26.5, 46.7, 31.1],
    acid: [12.1, 45.5, 54.5, 72.8],
  };
  for (const [type, expected] of Object.entries(expectedDps)) {
    const baseDps = [1, 5].map((level) => Engine.moduleStats(type, level).dps);
    const branchDps = Engine.getModuleBranches(type).map(({ id }) => Engine.moduleStats(type, 6, id).dps);
    assert.deepEqual([...baseDps, ...branchDps], expected, type);
  }
});

test('branch availability counts only matching level 6 towers and can exclude a slot', () => {
  const cryo = { type: 'sonar', slot: 4, level: 6, branch: 'cryo' };
  const beacon = { type: 'sonar', level: 5, branch: 'beacon' };
  const loadout = [null, cryo, beacon, { ...beacon, type: 'turret', level: 6 }];

  assert.equal(Engine.isBranchTaken(null, 'sonar', 'cryo'), false);
  assert.equal(Engine.isBranchTaken(loadout, 'turret', 'beacon'), false);
  assert.equal(Engine.isBranchTaken(loadout, 'sonar', 'cryo'), true);
  assert.equal(Engine.isBranchTaken(loadout, 'sonar', 'cryo', 1), false);
  assert.equal(Engine.isBranchTaken(loadout, 'sonar', 'cryo', 4), false);
  assert.equal(Engine.isBranchTaken(loadout, 'sonar', 'beacon'), false);

  const [cryoDef, beaconDef] = Engine.getModuleBranches('sonar');
  assert.deepEqual(Engine.getBranchAvailability('sonar', loadout), [
    { ...cryoDef, taken: true },
    { ...beaconDef, taken: false },
  ]);
  assert.deepEqual(Engine.getBranchAvailability('sonar', loadout, 4), Engine.getBranchAvailability('sonar'));
  assert.deepEqual(Engine.getBranchAvailability('unknown', loadout), []);
  assert.equal(Engine.hasAllBranchesTaken('unknown', loadout), false);
  assert.equal(Engine.hasAllBranchesTaken('sonar'), false);
  assert.equal(Engine.hasAllBranchesTaken('sonar', loadout), false);

  loadout[2] = { ...beacon, level: 6 };
  assert.equal(Engine.hasAllBranchesTaken('sonar', loadout), true);
  assert.equal(Engine.hasAllBranchesTaken('sonar', loadout, 2), false);
});

test('moduleStats falls back to level 5 for missing or invalid level 6 branches', () => {
  for (const type of Object.keys(Engine.MODULES)) {
    const level5 = Engine.moduleStats(type, 5);
    assert.deepEqual(Engine.moduleStats(type, 6), level5);
    assert.deepEqual(Engine.moduleStats(type, 6, 'corrupted'), level5);
    const [branch] = Engine.getModuleBranches(type);
    assert.deepEqual(Engine.moduleStats(type, 5, branch.id), level5);
  }
});

test('upgrading requires a branch at level 5 and locks the choice at level 6', () => {
  const level4 = { type: 'turret', slot: 1, level: 4 };
  const level5 = { ...level4, level: 5, branch: null };
  const branched = { ...level5, level: 6, branch: 'plasma' };

  assert.equal(Engine.needsBranchChoice(level5), true);
  assert.equal(Engine.needsBranchChoice({ ...level4, level: 5 }), true);
  for (const entry of [null, level4, branched, { type: 'unknown', level: 5 }]) {
    assert.equal(Engine.needsBranchChoice(entry), false);
  }

  assert.deepEqual(Engine.canUpgradeModule(null, 1000), { ok: false, reason: 'invalid_module' });
  assert.deepEqual(Engine.canUpgradeModule({ ...level5, type: 'unknown' }, 1000), { ok: false, reason: 'invalid_module' });
  assert.deepEqual(Engine.canUpgradeModule({ ...level5, level: 4.5 }, 1000), { ok: false, reason: 'invalid_module' });
  assert.deepEqual(Engine.canUpgradeModule(level4, 1000, 'plasma'), { ok: false, reason: 'branch_too_early' });
  assert.deepEqual(Engine.canUpgradeModule(level5, 1000), { ok: false, reason: 'branch_required', requiresBranch: true });
  assert.deepEqual(Engine.canUpgradeModule(level5, 1000, 'beacon'), { ok: false, reason: 'invalid_branch' });
  assert.deepEqual(Engine.canUpgradeModule(level5, 619, 'plasma'), { ok: false, reason: 'no_scrap', cost: 620 });
  assert.deepEqual(Engine.canUpgradeModule({ ...level5, branch: 'plasma' }, 1000, 'heavy'), { ok: false, reason: 'branch_locked' });
  assert.deepEqual(Engine.canUpgradeModule(branched, 1000), { ok: false, reason: 'max_level' });
  assert.deepEqual(Engine.applyUpgrade(branched, 1000, 'heavy'), { ok: false, reason: 'max_level' });
});

test('applyUpgrade returns a new module and deducts the cost only on success', () => {
  const original = Object.freeze({ type: 'turret', slot: 1, level: 4 });
  const level5 = { ...original, level: 5, branch: null };
  const level6 = { ...level5, level: 6, branch: 'heavy' };

  assert.deepEqual(Engine.applyUpgrade(original, 340), { ok: true, module: level5, scrap: 0, cost: 340 });
  assert.deepEqual(Engine.canUpgradeModule(level5, 620, 'heavy'), { ok: true, cost: 620, nextLevel: 6, branch: 'heavy' });
  assert.deepEqual(Engine.applyUpgrade(Object.freeze(level5), 700, 'heavy'), { ok: true, module: level6, scrap: 80, cost: 620 });
  assert.deepEqual(Engine.applyUpgrade(level5, 700), { ok: false, reason: 'branch_required', requiresBranch: true });
});

test('a level 5 sonar can evolve into the free branch when cryo is taken', () => {
  const level5 = Object.freeze({ type: 'sonar', slot: 1, level: 5, branch: null });
  const cryo = Object.freeze({ ...level5, slot: 0, level: 6, branch: 'cryo' });
  const loadout = Object.freeze([cryo, level5]);
  const cost = Engine.moduleUpgradeCost('sonar', 5);

  assert.deepEqual(Engine.canUpgradeModule(level5, cost, null, loadout), { ok: false, reason: 'branch_required', requiresBranch: true });
  assert.deepEqual(Engine.canUpgradeModule(level5, cost, 'heavy', loadout), { ok: false, reason: 'invalid_branch' });
  assert.deepEqual(Engine.canUpgradeModule(level5, 0, 'cryo', loadout), { ok: false, reason: 'branch_taken', branch: 'cryo' });
  assert.deepEqual(Engine.applyUpgrade(level5, cost, 'cryo', loadout), { ok: false, reason: 'branch_taken', branch: 'cryo' });
  assert.deepEqual(Engine.canUpgradeModule(level5, 0, 'beacon', loadout), { ok: false, reason: 'no_scrap', cost });
  assert.deepEqual(Engine.applyUpgrade(level5, cost, 'beacon', loadout), {
    ok: true, module: { ...level5, level: 6, branch: 'beacon' }, scrap: 0, cost,
  });
  assert.deepEqual(Engine.canUpgradeModule({ ...level5, slot: 0 }, cost, 'cryo', loadout), {
    ok: true, cost, nextLevel: 6, branch: 'cryo',
  });
});

test('a level 5 sonar stays capped until one of its occupied branches is freed', () => {
  const level5 = { type: 'sonar', slot: 2, level: 5, branch: null };
  const cryo = { ...level5, slot: 0, level: 6, branch: 'cryo' };
  const beacon = { ...cryo, slot: 1, branch: 'beacon' };
  const loadout = [cryo, beacon, level5];
  const cost = Engine.moduleUpgradeCost('sonar', 5);
  const blocked = { ok: false, reason: 'all_branches_taken' };

  assert.deepEqual(Engine.canUpgradeModule(level5, 0, null, loadout), blocked);
  assert.deepEqual(Engine.canUpgradeModule(level5, cost, 'heavy', loadout), blocked);
  assert.deepEqual(Engine.applyUpgrade(level5, cost, 'cryo', loadout), blocked);

  loadout[0] = null;
  assert.deepEqual(Engine.applyUpgrade(level5, cost, 'cryo', loadout), {
    ok: true, module: { ...level5, level: 6, branch: 'cryo' }, scrap: 0, cost,
  });
});

test('base tier determines ring capacity and unlocked slots determine the minimum tier', () => {
  assert.deepEqual(Engine.RING_SLOT_COUNTS, [3, 4, 6]);
  assert.equal(Object.isFrozen(Engine.RING_SLOT_COUNTS), true);
  assert.deepEqual([0, 1, 2, 3, 4].map(Engine.getSlotCapacityForTier), [3, 3, 7, 13, 13]);
  assert.deepEqual([3, 4, 7, 8, 13].map(Engine.getMinTierForSlots), [1, 2, 2, 3, 3]);
});

test('slot indices select the frozen tactical bonuses for their rings', () => {
  assert.deepEqual(Engine.RING_BONUSES, [
    { ring: 0, name: '内环 · 核卫', rangeMult: 1, damageMult: 1, auraRadius: 135 },
    { ring: 1, name: '中环 · 枢纽', rangeMult: 1.05, damageMult: 1, auraRadius: 175 },
    { ring: 2, name: '外环 · 截击', rangeMult: 1.15, damageMult: 1.06, auraRadius: 150 },
  ]);
  assert.equal(Object.isFrozen(Engine.RING_BONUSES), true);
  assert.ok(Engine.RING_BONUSES.every(Object.isFrozen));
  for (const [ring, slots] of [
    [0, [-Infinity, -1, 0, 1, 2, NaN, undefined, null, '7']],
    [1, [3, 4, 5, 6]],
    [2, [7, 8, 9, 10, 11, 12, 13, Infinity]],
  ]) {
    for (const slot of slots) {
      assert.equal(Engine.getRingForSlot(slot), ring);
      assert.equal(Engine.getRingBonusForSlot(slot), Engine.RING_BONUSES[ring]);
    }
  }
});

test('base expansions unlock ring capacity and slots are purchased individually', () => {
  const baseCosts = [450, 1400];
  const slotCosts = [180, 260, 360, 480, 620, 780, 960, 1180, 1420, 1700];
  assert.deepEqual(Engine.OUTPOST_UPGRADES.base.costs, baseCosts);
  assert.deepEqual(Engine.OUTPOST_UPGRADES.slots.costs, slotCosts);

  const turret = Object.freeze({ type: 'turret', level: 1, slot: 0 });
  let state = Object.freeze({
    baseTier: 1,
    maxSlots: 3,
    loadout: Object.freeze([turret, null, null]),
    scrap: [...baseCosts, ...slotCosts].reduce((total, cost) => total + cost, 0),
  });

  for (const [tier, baseCost, capacity] of [[2, 450, 7], [3, 1400, 13]]) {
    const blocked = {
      ok: false, reason: 'need_base_expansion', cost: slotCosts[state.maxSlots - 3], requiredTier: tier,
    };
    assert.equal(Engine.getOutpostUpgradeCost(state, 'slots'), blocked.cost);
    assert.deepEqual(Engine.canPurchaseOutpostUpgrade({ ...state, scrap: 0 }, 'slots'), blocked);
    assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, 'slots'), blocked);
    assert.deepEqual(Engine.applyOutpostUpgrade(state, 'slots'), blocked);

    assert.equal(Engine.getOutpostUpgradeCost(state, 'base'), baseCost);
    const expansion = Engine.applyOutpostUpgrade(state, 'base');
    assert.deepEqual(expansion, {
      ok: true, cost: baseCost, state: { ...state, baseTier: tier, scrap: state.scrap - baseCost },
    });
    state = Object.freeze(expansion.state);

    while (state.maxSlots < capacity) {
      const cost = slotCosts[state.maxSlots - 3];
      assert.equal(Engine.getOutpostUpgradeCost(state, 'slots'), cost);
      assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, 'slots'), { ok: true, cost });
      const upgrade = Engine.applyOutpostUpgrade(state, 'slots');
      assert.deepEqual(upgrade, {
        ok: true,
        cost,
        state: { ...state, maxSlots: state.maxSlots + 1, scrap: state.scrap - cost, loadout: [...state.loadout, null] },
      });
      assert.notEqual(upgrade.state.loadout, state.loadout);
      Object.freeze(upgrade.state.loadout);
      state = Object.freeze(upgrade.state);
    }
  }

  assert.equal(state.scrap, 0);
  for (const kind of ['base', 'slots']) {
    assert.equal(Engine.getOutpostUpgradeCost(state, kind), null);
    assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, kind), { ok: false, reason: 'maxed' });
    assert.deepEqual(Engine.applyOutpostUpgrade(state, kind), { ok: false, reason: 'maxed' });
  }
});

test('outpost upgrades charge each tier and stop at the power and tech caps', () => {
  const costsByKind = {
    power: [160, 340, 560, 820, 1120, 1480, 1900, 2400, 3000],
    firepower: [140, 290, 540, 920, 1450],
    salvage: [120, 260, 480, 840, 1320],
    hull: [110, 240, 450, 780, 1240],
  };
  for (const [kind, costs] of Object.entries(costsByKind)) {
    assert.deepEqual(Engine.OUTPOST_UPGRADES[kind].costs, costs);
    let state = { scrap: costs.reduce((total, cost) => total + cost, 0) };
    for (const [index, cost] of costs.entries()) {
      Object.freeze(state);
      assert.equal(Engine.getOutpostUpgradeCost(state, kind), cost);
      assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, kind), { ok: true, cost });
      const upgrade = Engine.applyOutpostUpgrade(state, kind);
      assert.equal(upgrade.ok, true);
      assert.equal(upgrade.cost, cost);
      const next = upgrade.state;
      assert.notEqual(next, state);
      assert.equal(next.scrap, state.scrap - cost);
      const level = index + 1;
      if (kind === 'power') {
        assert.equal(next.maxPower, 6 + 2 * level);
      } else {
        assert.notEqual(next.tech, state.tech);
        assert.deepEqual(next.tech, { ...Engine.DEFAULT_TECH, [kind]: level });
        Object.freeze(next.tech);
      }
      state = next;
    }
    assert.equal(state.scrap, 0);
    assert.equal(Engine.getOutpostUpgradeCost(state, kind), null);
    assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, kind), { ok: false, reason: 'maxed' });
    assert.deepEqual(Engine.applyOutpostUpgrade(state, kind), { ok: false, reason: 'maxed' });
  }
});

test('outpost upgrade checks reject unknown kinds and insufficient scrap', () => {
  const state = Object.freeze({ scrap: 159 });
  assert.equal(Engine.getOutpostUpgradeCost(state, 'constructor'), null);
  assert.deepEqual(Engine.canPurchaseOutpostUpgrade(state, 'constructor'), { ok: false, reason: 'unknown' });
  assert.deepEqual(Engine.applyOutpostUpgrade(state, 'power'), { ok: false, reason: 'no_scrap', cost: 160 });

  const oddPower = { scrap: 3000, maxPower: 23 };
  assert.deepEqual(Engine.applyOutpostUpgrade(oddPower, 'power'), {
    ok: true, cost: 3000, state: { scrap: 0, maxPower: 24 },
  });
});

test('computeLoadoutStats aggregates power, HP, regen, slow, and vulnerability-boosted DPS', () => {
  const loadout = [
    { type: 'turret', slot: 0 },
    { type: 'sonar', slot: 1, level: 5 },
    { type: 'armor', slot: 2, level: 1 },
  ];
  assert.deepEqual(Engine.computeLoadoutStats(loadout), {
    powerUsed: 5, powerLeft: 1, maxHp: 165, regen: 1.6, passiveSlow: 0.48, vulnerability: 0.2,
    damageReduction: 0, totalDps: 16.6, firepowerMult: 1, critChance: 0, critMultiplier: 1, rangeBonus: 0,
    freezeIntervalMs: 0, freezeDurationMs: 0, thornsDamage: 0, thornsKnockback: 0,
    shieldMax: 0, shieldIntervalMs: 0, scrapBonus: 0,
    auraDamageBonus: 0, auraFireRateBonus: 0, scrapPerSec: 0, waveBonusScrap: 0,
  });
});

test('computeLoadoutStats combines branches and caps stacked armor effects', () => {
  const loadout = [
    { type: 'turret', level: 6, branch: 'plasma' },
    { type: 'turret', level: 6, branch: 'heavy' },
    { type: 'sonar', level: 6, branch: 'cryo' },
    { type: 'sonar', level: 6, branch: 'beacon' },
    { type: 'sonar', level: 6, branch: 'beacon' },
    { type: 'armor', level: 6, branch: 'nano' },
    { type: 'armor', level: 6, branch: 'nano' },
    { type: 'armor', level: 6, branch: 'nano' },
    { type: 'armor', level: 6, branch: 'thorns' },
    { type: 'armor', level: 6, branch: 'thorns' },
    null,
    { type: 'unknown' },
  ];
  const expected = {
    powerUsed: 15, powerLeft: 1, maxHp: 1300, regen: 37.9, passiveSlow: 0.72, vulnerability: 0.55,
    damageReduction: 0.65, totalDps: 318.8, firepowerMult: 1, critChance: 0.25, critMultiplier: 1.75, rangeBonus: 35,
    freezeIntervalMs: 6000, freezeDurationMs: 1400, thornsDamage: 110, thornsKnockback: 42,
    shieldMax: 225, shieldIntervalMs: 12000, scrapBonus: 0.75,
    auraDamageBonus: 0, auraFireRateBonus: 0, scrapPerSec: 0, waveBonusScrap: 0,
  };
  assert.deepEqual(Engine.computeLoadoutStats(loadout, 16, 150), expected);
  assert.deepEqual(Engine.computeLoadoutStats([...loadout].reverse(), 16, 150), expected);
  assert.equal(Engine.computeLoadoutStats(loadout, 16, 150, { salvage: 5 }).scrapBonus, 1.2);
});

test('computeLoadoutStats combines tech bonuses with module stats', () => {
  const loadout = [
    { type: 'turret', level: 1 },
    { type: 'sonar', level: 6, branch: 'beacon' },
    { type: 'armor', level: 6, branch: 'nano' },
  ];
  const stats = Engine.computeLoadoutStats(loadout, 10, 150, { firepower: 2, salvage: 3, hull: 2 });
  assert.equal(stats.firepowerMult, 1.2);
  assert.equal(stats.totalDps, 30.5);
  assert.equal(stats.maxHp, 480);
  assert.equal(stats.scrapBonus, 0.61);
  assert.deepEqual(Engine.computeLoadoutStats(loadout, 10, 150, null), Engine.computeLoadoutStats(loadout, 10, 150));
});

test('computeLoadoutStats combines attacking towers, auras, shields, and economy', () => {
  const loadout = [
    { type: 'turret' },
    { type: 'torpedo', level: 6, branch: 'cluster' },
    { type: 'laser', level: 6, branch: 'prism' },
    { type: 'emp' },
    { type: 'drone', level: 6, branch: 'support' },
    { type: 'gravity' },
    { type: 'acid' },
    { type: 'amplifier', level: 6, branch: 'overclock' },
    { type: 'amplifier', level: 6, branch: 'focus' },
    { type: 'harvester', level: 6, branch: 'miner' },
    { type: 'harvester', level: 6, branch: 'smelter' },
    { type: 'armor', level: 6, branch: 'nano' },
    { type: 'sonar', level: 6, branch: 'beacon' },
  ];
  const stats = Engine.computeLoadoutStats(loadout, 24, Engine.CORE_HP, { firepower: 1, salvage: 2 });
  assert.equal(stats.powerUsed, 20);
  assert.equal(stats.totalDps, 2096.1);
  assert.equal(stats.auraDamageBonus, 0.69);
  assert.equal(stats.auraFireRateBonus, 0.52);
  assert.equal(stats.critChance, 0.25);
  assert.equal(stats.critMultiplier, 1.85);
  assert.equal(stats.shieldMax, 120);
  assert.equal(stats.shieldIntervalMs, 10000);
  assert.equal(stats.scrapBonus, 1.11);
  assert.equal(stats.scrapPerSec, 18.5);
  assert.equal(stats.waveBonusScrap, 140);
  assert.equal(Engine.computeLoadoutStats(loadout.slice(0, -1)).critChance, 0.18);
});

test('computeLoadoutStats caps stacked amplifier auras before applying them', () => {
  const stats = Engine.computeLoadoutStats([
    { type: 'torpedo' },
    { type: 'amplifier', level: 6, branch: 'overclock' },
    { type: 'amplifier', level: 6, branch: 'focus' },
    ...Array(3).fill({ type: 'amplifier', level: 5 }),
  ], 24);
  assert.equal(stats.auraDamageBonus, 1.2);
  assert.equal(stats.auraFireRateBonus, 0.9);
  assert.equal(stats.totalDps, 77.1);
});

test('canPlaceModule enforces scrap, power, slot bounds, and free moves', () => {
  const empty = [null, null, null];
  assert.deepEqual(
    Engine.canPlaceModule(empty, { type: 'turret', slot: 0, scrap: 10, maxSlots: 3, maxPower: 6 }),
    { ok: false, reason: 'no_scrap' },
  );
  assert.deepEqual(
    Engine.canPlaceModule(empty, { type: 'turret', slot: 0, scrap: 50, maxSlots: 3, maxPower: 1 }),
    { ok: false, reason: 'no_power' },
  );
  assert.deepEqual(
    Engine.canPlaceModule(empty, { type: 'turret', slot: 0, scrap: 50, maxSlots: 3, maxPower: 6 }),
    { ok: true },
  );

  // Moving an already placed module costs 0 scrap and 0 power
  const onePlaced = [{ type: 'turret', slot: 0, level: 2 }, null, null];
  assert.deepEqual(
    Engine.canPlaceModule(onePlaced, { type: 'turret', slot: 2, scrap: 0, maxSlots: 3, maxPower: 2, originSlot: 0 }),
    { ok: true },
  );
});

test('canPlaceModule checks the optional unlock list for new placements', () => {
  const empty = [null, null, null];
  const options = { type: 'torpedo', slot: 1, scrap: 45 };
  assert.deepEqual(Engine.canPlaceModule(empty, { ...options, unlockedModules: Engine.BASE_UNLOCKED_MODULES }), {
    ok: false, reason: 'locked',
  });
  assert.deepEqual(Engine.canPlaceModule(empty, { ...options, unlockedModules: ['torpedo'] }), { ok: true });
  assert.deepEqual(Engine.canPlaceModule(empty, options), { ok: true });

  const placed = [{ type: 'torpedo', slot: 0 }, null, null];
  assert.deepEqual(Engine.canPlaceModule(placed, {
    ...options, scrap: 0, originSlot: 0, unlockedModules: Engine.BASE_UNLOCKED_MODULES,
  }), { ok: true });
});

test('generateWave scales HP and scrap and marks every 5th/10th wave as elite/boss', () => {
  const w1 = Engine.generateWave(1);
  const w5 = Engine.generateWave(5);
  const w10 = Engine.generateWave(10);

  assert.equal(w1.isBoss, false);
  assert.equal(w1.spawn.length, 1);
  assert.equal(w5.isMiniBoss, true);
  assert.equal(w10.isBoss, true);
  assert.ok(w10.clearBonus > w1.clearBonus * 3);
  assert.ok(w10.spawn.some((g) => g.kind === 'giant'));
});

test('getWaveScrapDecay floors wave numbers and applies the four economy tiers', () => {
  for (const [decay, waves] of [
    [1, [-3, 0, 1, 10, 10.9, NaN, Infinity, undefined, '40']],
    [0.72, [11, 20, 20.9]],
    [0.50, [21, 30, 30.9]],
    [0.35, [31, 50]],
  ]) {
    for (const wave of waves) assert.equal(Engine.getWaveScrapDecay(wave), decay);
  }
});

test('generateWave applies economy decay to enemy scrap and wave clear bonuses', () => {
  for (const [wave, smallScrap, clearBonus] of [
    [1, 8, 20], [10, 12, 123], [11, 9, 43], [20, 11, 152],
    [21, 8, 50], [30, 10, 150], [31, 7, 49],
  ]) {
    const waveDef = Engine.generateWave(wave);
    assert.equal(waveDef.spawn.find((group) => group.kind === 'small').scrap, smallScrap);
    assert.equal(waveDef.clearBonus, clearBonus);
  }
  assert.equal(Engine.generateWave(5).spawn.find((group) => group.kind === 'giant').scrap, 130);
  assert.equal(Engine.generateWave(10).spawn.find((group) => group.kind === 'giant').scrap, 326);
});

test('generateWave provides a deterministic incoming sector angle within one turn', () => {
  const fullTurn = Math.PI * 2;
  assert.equal(Engine.generateWave(1).sectorAngle, 0);
  assert.equal(Engine.generateWave(2).sectorAngle, 0.61803398875 * fullTurn);
  assert.ok(Math.abs(Engine.generateWave(3).sectorAngle - 0.2360679775 * fullTurn) < 1e-12);
  for (const wave of [3, 10, 31, 50]) {
    const { sectorAngle } = Engine.generateWave(wave);
    assert.ok(sectorAngle >= 0 && sectorAngle < fullTurn);
    assert.equal(Engine.generateWave(wave + 0.9).sectorAngle, sectorAngle);
  }
});

test('Overclock uses the configured duration, rate and crit bonus and scales its cost by wave', () => {
  assert.equal(Engine.OVERCLOCK_DURATION_MS, 15000);
  assert.equal(Engine.OVERCLOCK_RATE_MULT, 1.75);
  assert.equal(Engine.OVERCLOCK_CRIT_BONUS, 0.25);
  for (const wave of [-2, 0, 1, NaN, Infinity, undefined, '10']) {
    assert.equal(Engine.getOverclockCost(wave), 168);
  }
  assert.equal(Engine.getOverclockCost(10.9), 240);
  assert.equal(Engine.getOverclockCost(40), 480);
});

test('computeEarlyCallBonus scales by wave decay and the remaining fraction of the wait', () => {
  assert.equal(Engine.computeEarlyCallBonus(1, 1600), 15);
  for (const [wave, bonus] of [[1, 8], [15, 21], [21, 19], [31, 18]]) {
    assert.equal(Engine.computeEarlyCallBonus(wave, 800), bonus);
  }
  assert.equal(Engine.computeEarlyCallBonus(15.9, 250, 1000), 10);
  assert.equal(Engine.computeEarlyCallBonus(15, 2000), 41);
  assert.equal(Engine.computeEarlyCallBonus(15, 1), 1);
  assert.equal(Engine.computeEarlyCallBonus(NaN, 1600), 15);
  for (const totalWaitMs of [0, -1, NaN, Infinity]) {
    assert.equal(Engine.computeEarlyCallBonus(15, 800, totalWaitMs), 21);
  }
  for (const remainingMs of [-1, 0, NaN, Infinity, undefined]) {
    assert.equal(Engine.computeEarlyCallBonus(15, remainingMs), 0);
  }
});

test('generateWave introduces eels, splitters and aegis units at their unlock waves', () => {
  const groupAt = (wave, kind) => Engine.generateWave(wave).spawn.find((group) => group.kind === kind);
  for (const [kind, firstWave, firstCount, nextWave, maxCount] of [
    ['eel', 4, 2, 6, 10],
    ['splitter', 6, 1, 9, 5],
    ['aegis', 8, 1, 11, 5],
  ]) {
    assert.equal(groupAt(firstWave - 1, kind), undefined);
    assert.equal(groupAt(firstWave, kind).count, firstCount);
    assert.equal(groupAt(nextWave, kind).count, firstCount + 1);
    assert.equal(groupAt(50, kind).count, maxCount);
  }
  assert.equal(groupAt(4, 'eel').speed, 44);
  assert.equal(Engine.ENEMIES.splitter.trait, 'split');
  assert.equal(Engine.ENEMIES.splitter.splitCount, 2);
  assert.equal(groupAt(8, 'aegis').shield, 124);
});

test('stage enemies define their exact stats and mechanical traits', () => {
  assert.deepEqual(Engine.ENEMIES.phantom, {
    name: '幽灵潜行体', baseHp: 38, speed: 31, damage: 13, scrap: 24,
    trait: 'stealth', stealth: true,
  });
  assert.deepEqual(Engine.ENEMIES.frostbite, {
    name: '冰霜潜伏者', baseHp: 64, speed: 26, damage: 15, scrap: 34, trait: 'immune_freeze', immuneFreeze: true,
  });
  assert.deepEqual(Engine.ENEMIES.jammer, {
    name: '脉冲干扰鳐', baseHp: 78, speed: 22, damage: 14, scrap: 42, trait: 'jammer',
    jamTargets: 1, jamDurationMs: 2600, jamIntervalMs: 5500,
  });
  assert.deepEqual(Engine.ENEMIES.insulator, {
    name: '绝缘水母', baseHp: 96, speed: 20, damage: 17, scrap: 36,
    trait: 'immune_energy', immuneEnergy: true,
  });
  assert.deepEqual(Engine.ENERGY_MODULE_TYPES, ['laser', 'emp']);
  assert.equal(Object.isFrozen(Engine.ENERGY_MODULE_TYPES), true);
  assert.deepEqual(Engine.ENEMIES.bulwark, {
    name: '重甲深渊壳', baseHp: 135, speed: 14, damage: 24, scrap: 54, trait: 'armor_resist',
    armorResist: 0.45, immuneFreeze: true,
  });
});

test('generateWave unlocks stage enemies with mechanical traits and capped counts', () => {
  const groupAt = (wave, kind) => Engine.generateWave(wave).spawn.find((group) => group.kind === kind);
  for (const [kind, firstWave, firstCount, step, maxCount] of [
    ['phantom', 7, 2, 3, 6],
    ['frostbite', 11, 2, 3, 6],
    ['jammer', 12, 1, 4, 4],
    ['insulator', 14, 1, 3, 5],
    ['bulwark', 21, 1, 3, 5],
  ]) {
    assert.equal(groupAt(firstWave - 1, kind), undefined);
    assert.equal(groupAt(firstWave, kind).count, firstCount);
    assert.equal(groupAt(firstWave + step - 1, kind).count, firstCount);
    assert.equal(groupAt(firstWave + step, kind).count, firstCount + 1);
    assert.equal(groupAt(50, kind).count, maxCount);
  }
  assert.equal(groupAt(7, 'phantom').stealth, true);
  assert.equal(groupAt(11, 'frostbite').immuneFreeze, true);
  const jammer = groupAt(12, 'jammer');
  assert.equal(jammer.jamTargets, 1);
  assert.equal(jammer.jamDurationMs, 2600);
  assert.equal(jammer.jamIntervalMs, 5500);
  assert.equal(groupAt(14, 'insulator').immuneEnergy, true);
  const bulwark = groupAt(21, 'bulwark');
  assert.equal(bulwark.armorResist, 0.45);
  assert.equal(bulwark.immuneFreeze, true);
});

test('getBossProfileForWave returns the four frozen stage boss profiles', () => {
  assert.equal(Object.isFrozen(Engine.BOSS_PROFILES), true);
  assert.deepEqual(Engine.BOSS_PROFILES, {
    leviathan: {
      id: 'leviathan', stage: 1, title: '深渊利维坦', sprite: 'boss-leviathan.svg',
      shieldRatio: 0.35, immuneFreeze: false, armorResist: 0,
      abilities: ['summon', 'shield_enrage'], jamCount: 0, jamDurationMs: 0,
    },
    siren: {
      id: 'siren', stage: 2, title: '电弧海妖', sprite: 'boss-siren.svg',
      shieldRatio: 0.45, immuneFreeze: false, armorResist: 0.15,
      abilities: ['jam_towers', 'summon_eels'], jamCount: 3, jamDurationMs: 3200,
    },
    colossus: {
      id: 'colossus', stage: 3, title: '高压巨像', sprite: 'boss-colossus.svg',
      shieldRatio: 0.40, immuneFreeze: true, armorResist: 0.40,
      abilities: ['armor_shell', 'shield_enrage'], jamCount: 0, jamDurationMs: 0,
    },
    overlord: {
      id: 'overlord', stage: 4, title: '深渊主宰', sprite: 'boss-overlord.svg',
      shieldRatio: 0.55, immuneFreeze: true, armorResist: 0.30,
      abilities: ['jam_towers', 'summon', 'shield_enrage'], jamCount: 3, jamDurationMs: 3500,
    },
  });

  for (const [id, waves] of [
    ['leviathan', [-5, 1, 10, 10.9]],
    ['siren', [11, 20]],
    ['colossus', [21, 30]],
    ['overlord', [31, 40, 41, 50]],
  ]) {
    for (const wave of waves) {
      assert.equal(Engine.getBossProfileForWave(wave), Engine.BOSS_PROFILES[id], `wave ${wave}`);
    }
  }
});

test('generateWave gives bosses titles, scaled shields and abilities', () => {
  const giantAt = (wave) => Engine.generateWave(wave).spawn.find((group) => group.kind === 'giant');
  assert.equal(giantAt(5).isBossUnit, undefined);
  for (const [wave, id] of [[10, 'leviathan'], [20, 'siren'], [30, 'colossus'], [40, 'overlord'], [50, 'overlord']]) {
    const profile = Engine.BOSS_PROFILES[id];
    const boss = giantAt(wave);
    assert.equal(boss.isBossUnit, true);
    assert.equal(boss.count, 1);
    assert.equal(boss.bossId, id);
    assert.equal(boss.bossTitle, profile.title);
    assert.equal(boss.bossSprite, profile.sprite);
    assert.equal(boss.shield, Math.round(boss.hp * profile.shieldRatio));
    assert.equal(boss.immuneFreeze, profile.immuneFreeze);
    assert.equal(boss.armorResist, profile.armorResist);
    assert.deepEqual(boss.bossAbilities, profile.abilities);
    assert.notEqual(boss.bossAbilities, profile.abilities);
    assert.equal(boss.jamCount, profile.jamCount);
    assert.equal(boss.jamDurationMs, profile.jamDurationMs);
  }
  assert.equal(giantAt(10).shield, 305);
});
