const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/engine.js');
const { MODULES, POWER, WAVES, ENEMIES, deployCost, canDeploy, waveDamage, computeCollected, judgePromise } = engine;

test('CommonJS and the browser global use the same engine API', () => {
  assert.equal(globalThis.PlayloopEngine, engine);
});

test('deployment sums an empty loadout, mixed modules and an upgrade', () => {
  assert.equal(deployCost([]), 0);
  assert.equal(
    deployCost([{ type: 'armor', upgraded: true }, { type: 'turret' }]),
    MODULES.armor.cost + MODULES.armor.upgrade.cost + MODULES.turret.cost,
  );
  assert.equal(deployCost([{ type: 'sonar' }, { type: 'sonar' }]), 2 * MODULES.sonar.cost);
});

test('deployment rejects duplicate slots, overspending and unknown modules', () => {
  const loadout = [{ type: 'armor', slot: 0, upgraded: true }, { type: 'turret', slot: 1 }];
  assert.deepEqual(canDeploy(POWER, loadout), { ok: true });
  assert.deepEqual(canDeploy(POWER - 1, loadout), { ok: false, reason: 'no_power' });
  assert.deepEqual(canDeploy(POWER, [loadout[0], { type: 'sonar', slot: 0 }]), { ok: false, reason: 'occupied' });
  assert.deepEqual(canDeploy(POWER, [{ type: 'toString' }]), { ok: false, reason: 'unknown' });
});

test('wave damage equals every enemy in the wave hitting the core once', () => {
  const expected = WAVES.map(({ spawn }) => spawn
    .flatMap(({ kind, count }) => Array(count).fill(ENEMIES[kind].damage))
    .reduce((a, b) => a + b, 0));
  assert.deepEqual(WAVES.map((_, index) => waveDamage(index)), expected);
});

test('collection pays per kill and per unspent power', () => {
  assert.equal(computeCollected({ kills: 0, powerLeft: 0 }), 0);
  assert.equal(computeCollected({ kills: 3, powerLeft: 2 }), 290);
});

const result = { held: true, hpLeft: 60, kills: 0, collected: 0, giantKilled: false };

test('fear is kept on a loss or below 60 HP', () => {
  assert.equal(judgePromise('fear', { ...result, held: false }).kept, true);
  assert.equal(judgePromise('fear', { ...result, hpLeft: 59 }).kept, true);
  assert.equal(judgePromise('fear', result).kept, false);
});

test('gain uses the collected amount at the 2400 boundary', () => {
  assert.equal(judgePromise('gain', { ...result, collected: 2399 }).kept, false);
  assert.equal(judgePromise('gain', { ...result, collected: 2400 }).kept, true);
});

test('curious follows the giant kill flag', () => {
  assert.equal(judgePromise('curious', result).kept, false);
  assert.equal(judgePromise('curious', { ...result, giantKilled: true }).kept, true);
});
