'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../src/engine.js');

test('browser global and CommonJS export expose the same AbyssEngine API', () => {
  assert.equal(globalThis.AbyssEngine, Engine);
  assert.equal(Engine.MAX_LEVEL, 10);
});

test('moduleUpgradeCost scales monotonically and stops at MAX_LEVEL', () => {
  const lv1 = Engine.moduleUpgradeCost('turret', 1);
  const lv2 = Engine.moduleUpgradeCost('turret', 2);
  const lv9 = Engine.moduleUpgradeCost('turret', 9);
  assert.ok(lv1 > 0 && lv2 > lv1 && lv9 > lv2);
  assert.equal(Engine.moduleUpgradeCost('turret', 10), null);
  assert.equal(Engine.moduleUpgradeCost('unknown', 1), null);
});

test('moduleRefundScrap returns 70% of total invested scrap', () => {
  const investedLv1 = Engine.MODULES.turret.buildScrap;
  assert.equal(Engine.moduleRefundScrap('turret', 1), Math.round(investedLv1 * 0.7));

  const investedLv3 = investedLv1 + Engine.moduleUpgradeCost('turret', 1) + Engine.moduleUpgradeCost('turret', 2);
  assert.equal(Engine.moduleRefundScrap('turret', 3), Math.round(investedLv3 * 0.7));
});

test('moduleStats applies Lv.5 and Lv.10 tier perks', () => {
  const t1 = Engine.moduleStats('turret', 1);
  const t5 = Engine.moduleStats('turret', 5);
  const t10 = Engine.moduleStats('turret', 10);
  assert.equal(t1.perk, null);
  assert.ok(t5.perk && t5.dps > t1.dps * 2);
  assert.ok(t10.perk && t10.dps > t5.dps);

  const s5 = Engine.moduleStats('sonar', 5);
  assert.equal(s5.vulnerability, 0.2);

  const a10 = Engine.moduleStats('armor', 10);
  assert.equal(a10.damageReduction, 0.2);
});

test('computeLoadoutStats aggregates power, HP, regen, slow, and vulnerability-boosted DPS', () => {
  const loadout = [
    { type: 'turret', slot: 0, level: 1 },
    { type: 'sonar', slot: 1, level: 5 },
    { type: 'armor', slot: 2, level: 1 },
  ];
  const stats = Engine.computeLoadoutStats(loadout, 6, 120);
  assert.equal(stats.powerUsed, 5);
  assert.equal(stats.powerLeft, 1);
  assert.equal(stats.maxHp, 165);
  assert.ok(stats.regen > 1);
  assert.equal(stats.vulnerability, 0.2);
  assert.equal(stats.totalDps, Math.round(14 * 1.2 * 10) / 10);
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
