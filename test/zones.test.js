'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Zones = require('../src/zones.js');

test('browser global and CommonJS export expose the same AbyssZones API', () => {
  assert.equal(globalThis.AbyssZones, Zones);
  assert.equal(typeof Zones.getZoneForWave, 'function');
  assert.equal(typeof Zones.isZoneTransition, 'function');
  assert.equal(typeof Zones.computeOrbitalDamage, 'function');
  assert.equal(typeof Zones.createSkillManager, 'function');
});

test('ZONES is a frozen ordered array of four frozen zone objects', () => {
  assert.equal(Object.isFrozen(Zones.ZONES), true);
  assert.deepEqual(
    Zones.ZONES.map((z) => z.id),
    ['shallow', 'twilight', 'midnight', 'abyss'],
  );
  for (const zone of Zones.ZONES) {
    assert.equal(Object.isFrozen(zone), true);
  }
  assert.equal(Zones.ZONES[0].minWave, 1);
  assert.equal(Zones.ZONES[0].maxWave, 10);
  assert.equal(Zones.ZONES[1].minWave, 11);
  assert.equal(Zones.ZONES[2].maxWave, 30);
  assert.equal(Zones.ZONES[3].maxWave, Infinity);
});

test('SKILLS is a frozen map of three frozen skill objects', () => {
  assert.equal(Object.isFrozen(Zones.SKILLS), true);
  assert.deepEqual(Object.keys(Zones.SKILLS).sort(), ['orbital', 'overdrive', 'sonar']);
  for (const skill of Object.values(Zones.SKILLS)) {
    assert.equal(Object.isFrozen(skill), true);
  }
  assert.equal(Zones.SKILLS.sonar.cooldownMs, 14000);
  assert.equal(Zones.SKILLS.orbital.durationMs, 0);
  assert.equal(Zones.SKILLS.overdrive.fireRateMult, 2);
});

test('getZoneForWave maps wave boundaries to the correct zones', () => {
  assert.equal(Zones.getZoneForWave(1).id, 'shallow');
  assert.equal(Zones.getZoneForWave(10).id, 'shallow');
  assert.equal(Zones.getZoneForWave(11).id, 'twilight');
  assert.equal(Zones.getZoneForWave(20).id, 'twilight');
  assert.equal(Zones.getZoneForWave(21).id, 'midnight');
  assert.equal(Zones.getZoneForWave(30).id, 'midnight');
  assert.equal(Zones.getZoneForWave(31).id, 'abyss');
  assert.equal(Zones.getZoneForWave(99).id, 'abyss');
});

test('getZoneForWave floors valid waves and defaults invalid/non-positive waves to 1', () => {
  assert.equal(Zones.getZoneForWave(10.9).id, 'shallow');
  assert.equal(Zones.getZoneForWave(11).id, 'twilight');
  assert.equal(Zones.getZoneForWave(0).id, 'shallow');
  assert.equal(Zones.getZoneForWave(-5).id, 'shallow');
  assert.equal(Zones.getZoneForWave(NaN).id, 'shallow');
  assert.equal(Zones.getZoneForWave(Infinity).id, 'shallow');
  assert.equal(Zones.getZoneForWave(undefined).id, 'shallow');
});

test('isZoneTransition returns the new zone only when moving upward across a boundary', () => {
  assert.equal(Zones.isZoneTransition(10, 11).id, 'twilight');
  assert.equal(Zones.isZoneTransition(20, 21).id, 'midnight');
  assert.equal(Zones.isZoneTransition(30, 31).id, 'abyss');
  assert.equal(Zones.isZoneTransition(5, 6), null);
  assert.equal(Zones.isZoneTransition(11, 10), null);
  assert.equal(Zones.isZoneTransition(10, 10), null);
});

test('computeOrbitalDamage uses different formulas for normal and boss units', () => {
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 100, wave: 1 }), 186);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 100, isBoss: true, wave: 1 }), 128);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 1000, wave: 5 }), 660);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 1000, isBoss: true, wave: 5 }), 390);
});

test('computeOrbitalDamage applies defaults and sanitizes invalid inputs', () => {
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 100 }), 186);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 100, isBoss: true }), 128);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: NaN, wave: NaN }), 144);
  assert.equal(Zones.computeOrbitalDamage({ maxHp: 0, wave: 0 }), 144);
});

test('createSkillManager triggers sonar, enforces cooldown, and reports status', () => {
  const manager = Zones.createSkillManager();

  const result = manager.trigger('sonar', 0);
  assert.equal(result.ok, true);
  assert.equal(result.skill, Zones.SKILLS.sonar);
  assert.equal(result.activeUntil, 4000);
  assert.equal(result.cooldownUntil, 14000);

  assert.deepEqual(manager.trigger('sonar', 0), { ok: false, reason: 'cooldown' });
  assert.equal(manager.canUse('sonar', 13999), false);
  assert.equal(manager.canUse('sonar', 14000), true);

  const status = manager.getStatus('sonar', 1000);
  assert.deepEqual(status, {
    id: 'sonar',
    ready: false,
    active: true,
    activeLeftMs: 3000,
    cooldownLeftMs: 13000,
  });
});

test('createSkillManager active windows expire at the boundary and cooldowns become ready', () => {
  const manager = Zones.createSkillManager();
  manager.trigger('sonar', 0);

  assert.equal(manager.isSonarActive(1000), true);
  assert.equal(manager.isSonarActive(4000), false);
  assert.equal(manager.getStatus('sonar', 4000).active, false);
  assert.equal(manager.getStatus('sonar', 4000).ready, false);
  assert.equal(manager.getStatus('sonar', 13999).ready, false);
  assert.equal(manager.getStatus('sonar', 14000).ready, true);
});

test('createSkillManager handles zero-duration orbital as never active', () => {
  const manager = Zones.createSkillManager();

  const result = manager.trigger('orbital', 0);
  assert.equal(result.ok, true);
  assert.equal(result.activeUntil, -Infinity);
  assert.equal(result.cooldownUntil, 28000);

  assert.equal(manager.getStatus('orbital', 1000).active, false);
  assert.equal(manager.getStatus('orbital', 1000).ready, false);
  assert.equal(manager.canUse('orbital', 28000), true);
});

test('createSkillManager overdrive active window and isOverdriveActive', () => {
  const manager = Zones.createSkillManager();
  manager.trigger('overdrive', 1000);

  assert.equal(manager.isOverdriveActive(2000), true);
  assert.equal(manager.isOverdriveActive(7000), false);
  assert.equal(manager.canUse('overdrive', 25000), true);
});

test('createSkillManager rejects unknown skills and returns null status', () => {
  const manager = Zones.createSkillManager();

  assert.equal(manager.canUse('bogus', 1000), false);
  assert.deepEqual(manager.trigger('bogus', 1000), { ok: false, reason: 'unknown' });
  assert.equal(manager.getStatus('bogus', 1000), null);
});

test('createSkillManager reset() clears all active and cooldown timers', () => {
  const manager = Zones.createSkillManager();
  manager.trigger('sonar', 0);
  manager.trigger('orbital', 0);
  manager.trigger('overdrive', 0);

  manager.reset();

  const sonarStatus = manager.getStatus('sonar', 0);
  assert.equal(sonarStatus.ready, true);
  assert.equal(sonarStatus.active, false);
  assert.equal(sonarStatus.activeLeftMs, 0);
  assert.equal(sonarStatus.cooldownLeftMs, 0);
  assert.equal(manager.canUse('sonar', 0), true);
  assert.equal(manager.canUse('orbital', 0), true);
  assert.equal(manager.canUse('overdrive', 0), true);
});
