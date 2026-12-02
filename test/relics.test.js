'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Relics = require('../src/relics.js');

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const DEFAULT_BONUSES = Object.freeze({
  sonarArmorShred: 0,
  outerFireRateBonus: 0,
  cryoShellFreezeMs: 0,
  scrapBonus: 0,
  powerBonus: 0,
  coreHpMult: 1,
  coreRegenMult: 1,
  critChanceBonus: 0,
  critMultBonus: 0,
  skillCooldownMult: 1,
  rangeMult: 1,
  detectRadiusMult: 1,
  overclockCostMult: 1,
  overclockDurationBonusMs: 0,
  thornsBonus: 0,
  crystalMult: 1,
});

const RELIC_BONUS_OVERRIDES = Object.freeze({
  sonar_shred: Object.freeze({ sonarArmorShred: 0.25 }),
  outer_overclock: Object.freeze({ outerFireRateBonus: 0.22 }),
  cryo_shells: Object.freeze({ cryoShellFreezeMs: 1200 }),
  salvage_magnet: Object.freeze({ scrapBonus: 0.25 }),
  reactor_core: Object.freeze({ powerBonus: 2 }),
  hull_nanites: Object.freeze({ coreHpMult: 1.25, coreRegenMult: 2 }),
  crit_lens: Object.freeze({ critChanceBonus: 0.14, critMultBonus: 0.4 }),
  orbital_capacitor: Object.freeze({ skillCooldownMult: 0.72 }),
  stealth_radar: Object.freeze({ rangeMult: 1.12, detectRadiusMult: 1.4 }),
  overclock_battery: Object.freeze({ overclockCostMult: 0.65, overclockDurationBonusMs: 5000 }),
  thorns_hull: Object.freeze({ thornsBonus: 65 }),
  crystal_extractor: Object.freeze({ crystalMult: 1.35 }),
});

function expectedBonuses(ids) {
  const result = { ...DEFAULT_BONUSES };
  for (const id of ids) {
    Object.assign(result, RELIC_BONUS_OVERRIDES[id]);
  }
  return result;
}

test('browser global and CommonJS export expose the same AbyssRelics API', () => {
  assert.equal(globalThis.AbyssRelics, Relics);
  assert.equal(typeof Relics.isValidRelic, 'function');
  assert.equal(typeof Relics.getRelic, 'function');
  assert.equal(typeof Relics.computeRelicBonuses, 'function');
  assert.equal(typeof Relics.drawRelicChoices, 'function');
  assert.equal(typeof Relics.getEvent, 'function');
  assert.equal(typeof Relics.drawEvent, 'function');
});

test('RELICS is a frozen map of 12 frozen relic objects', () => {
  assert.equal(Object.isFrozen(Relics.RELICS), true);
  assert.equal(Object.keys(Relics.RELICS).length, 12);

  for (const [id, relic] of Object.entries(Relics.RELICS)) {
    assert.equal(Object.isFrozen(relic), true);
    assert.equal(relic.id, id);
    assert.equal(typeof relic.name, 'string');
    assert.equal(typeof relic.icon, 'string');
    assert.equal(typeof relic.desc, 'string');
    assert.ok(['common', 'rare', 'boss'].includes(relic.rarity), `${id} has valid rarity`);
  }
});

test('RELICS catalog matches the expected order and metadata', () => {
  const expected = [
    ['sonar_shred', '声呐破甲仪', '📡', 'common'],
    ['outer_overclock', '外环加速线圈', '⚡', 'rare'],
    ['cryo_shells', '液氮弹头', '❄️', 'rare'],
    ['salvage_magnet', '磁力打捞网', '🧲', 'common'],
    ['reactor_core', '微型核电芯', '🔋', 'common'],
    ['hull_nanites', '纳米修补蜂群', '🛡', 'common'],
    ['crit_lens', '深渊聚焦镜', '🎯', 'rare'],
    ['orbital_capacitor', '轨道电容器', '☄️', 'boss'],
    ['stealth_radar', '全域反隐雷达', '👁️', 'rare'],
    ['overclock_battery', '过载电容', '🔥', 'rare'],
    ['thorns_hull', '高压反击装甲', '✴️', 'common'],
    ['crystal_extractor', '结晶萃取器', '💎', 'boss'],
  ];

  assert.deepEqual(Relics.RELIC_ORDER, expected.map(([id]) => id));

  for (const [id, name, icon, rarity] of expected) {
    const relic = Relics.RELICS[id];
    assert.equal(relic.id, id);
    assert.equal(relic.name, name);
    assert.equal(relic.icon, icon);
    assert.equal(relic.rarity, rarity);
  }
});

test('RELIC_ORDER is frozen, has 12 unique ids, and matches RELICS keys', () => {
  assert.equal(Object.isFrozen(Relics.RELIC_ORDER), true);
  assert.equal(Relics.RELIC_ORDER.length, 12);
  assert.equal(new Set(Relics.RELIC_ORDER).size, 12);
  assert.deepEqual(Relics.RELIC_ORDER, Object.keys(Relics.RELICS));
});

test('isValidRelic accepts every catalog id and rejects everything else', () => {
  for (const id of Relics.RELIC_ORDER) {
    assert.equal(Relics.isValidRelic(id), true, id);
  }

  assert.equal(Relics.isValidRelic(''), false);
  assert.equal(Relics.isValidRelic('missing'), false);
  assert.equal(Relics.isValidRelic('SONAR_SHRED'), false);
  assert.equal(Relics.isValidRelic(undefined), false);
  assert.equal(Relics.isValidRelic(null), false);
  assert.equal(Relics.isValidRelic(42), false);
  assert.equal(Relics.isValidRelic({}), false);
  assert.equal(Relics.isValidRelic([]), false);
});

test('getRelic returns the frozen catalog object or null', () => {
  for (const id of Relics.RELIC_ORDER) {
    assert.equal(Relics.getRelic(id), Relics.RELICS[id]);
    assert.equal(Object.isFrozen(Relics.getRelic(id)), true);
  }

  assert.equal(Relics.getRelic('missing'), null);
  assert.equal(Relics.getRelic(''), null);
  assert.equal(Relics.getRelic(undefined), null);
  assert.equal(Relics.getRelic(null), null);
  assert.equal(Relics.getRelic(42), null);
});

test('computeRelicBonuses returns all-default bonuses for empty or invalid inputs', () => {
  assert.deepEqual(Relics.computeRelicBonuses([]), DEFAULT_BONUSES);
  assert.deepEqual(Relics.computeRelicBonuses(null), DEFAULT_BONUSES);
  assert.deepEqual(Relics.computeRelicBonuses(undefined), DEFAULT_BONUSES);
  assert.deepEqual(Relics.computeRelicBonuses('sonar_shred'), DEFAULT_BONUSES);
  assert.deepEqual(Relics.computeRelicBonuses(['not_a_relic']), DEFAULT_BONUSES);
});

test('computeRelicBonuses maps each relic to its expected aggregate values', () => {
  for (const id of Relics.RELIC_ORDER) {
    assert.deepEqual(Relics.computeRelicBonuses([id]), expectedBonuses([id]), id);
  }
});

test('computeRelicBonuses deduplicates, filters invalid ids, and combines relics', () => {
  const input = [
    'sonar_shred',
    'hull_nanites',
    'hull_nanites',
    'not_a_relic',
    null,
    'crystal_extractor',
  ];
  const inputSnapshot = input.slice();

  assert.deepEqual(
    Relics.computeRelicBonuses(input),
    expectedBonuses(['sonar_shred', 'hull_nanites', 'crystal_extractor']),
  );
  assert.deepEqual(input, inputSnapshot);
});

test('drawRelicChoices draws distinct, not-owned relic ids from RELIC_ORDER', () => {
  const owned = ['sonar_shred', 'outer_overclock', 'cryo_shells'];
  const ownedSnapshot = owned.slice();
  const rng = makeRng(42);

  const choices = Relics.drawRelicChoices(owned, 3, rng);

  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  for (const id of choices) {
    assert.equal(Relics.RELIC_ORDER.includes(id), true);
    assert.equal(owned.includes(id), false);
  }
  assert.deepEqual(owned, ownedSnapshot);
});

test('drawRelicChoices is deterministic for the same seeded rng', () => {
  const first = Relics.drawRelicChoices([], 3, makeRng(7));
  const second = Relics.drawRelicChoices([], 3, makeRng(7));

  assert.deepEqual(first, second);
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3);
});

test('drawRelicChoices sanitizes count and defaults to 3', () => {
  assert.equal(Relics.drawRelicChoices([], undefined, makeRng(1)).length, 3);
  assert.equal(Relics.drawRelicChoices([], NaN, makeRng(1)).length, 3);
  assert.equal(Relics.drawRelicChoices([], 0, makeRng(1)).length, 0);
  assert.equal(Relics.drawRelicChoices([], -5, makeRng(1)).length, 0);
  assert.equal(Relics.drawRelicChoices([], 1.9, makeRng(1)).length, 1);
  assert.equal(Relics.drawRelicChoices([], 100, makeRng(1)).length, 12);
});

test('drawRelicChoices returns only unowned relics and depletes as they are owned', () => {
  const owned = Relics.RELIC_ORDER.slice(0, 9);
  const choices = Relics.drawRelicChoices(owned, 3, makeRng(5));

  assert.equal(choices.length, 3);
  for (const id of choices) {
    assert.equal(owned.includes(id), false);
  }

  assert.deepEqual(Relics.drawRelicChoices(Relics.RELIC_ORDER, 3, makeRng(5)), []);
});

test('drawRelicChoices treats non-array owned as empty', () => {
  assert.equal(Relics.drawRelicChoices(null, 3, makeRng(3)).length, 3);
  assert.equal(Relics.drawRelicChoices(undefined, 3, makeRng(3)).length, 3);
  assert.equal(Relics.drawRelicChoices('sonar_shred', 3, makeRng(3)).length, 3);
});

test('EVENTS is a frozen map of 8 frozen events with frozen choices', () => {
  assert.equal(Object.isFrozen(Relics.EVENTS), true);
  assert.equal(Object.keys(Relics.EVENTS).length, 8);

  for (const [id, event] of Object.entries(Relics.EVENTS)) {
    assert.equal(Object.isFrozen(event), true);
    assert.equal(event.id, id);
    assert.equal(typeof event.title, 'string');
    assert.equal(typeof event.icon, 'string');
    assert.equal(typeof event.story, 'string');
    assert.equal(Array.isArray(event.choices), true);
    assert.equal(Object.isFrozen(event.choices), true);
    assert.ok(event.choices.length >= 2);

    for (const choice of event.choices) {
      assert.equal(Object.isFrozen(choice), true);
      assert.equal(typeof choice.id, 'string');
      assert.equal(typeof choice.label, 'string');
      assert.equal(typeof choice.hint, 'string');
      assert.equal(typeof choice.effect, 'object');
      assert.equal(Object.isFrozen(choice.effect), true);
      assert.equal(typeof choice.effect.kind, 'string');
    }
  }
});

test('EVENT_ORDER is frozen, has 8 unique ids, and matches EVENTS keys', () => {
  assert.equal(Object.isFrozen(Relics.EVENT_ORDER), true);
  assert.equal(Relics.EVENT_ORDER.length, 8);
  assert.equal(new Set(Relics.EVENT_ORDER).size, 8);
  assert.deepEqual(Relics.EVENT_ORDER, Object.keys(Relics.EVENTS));
});

test('EVENTS catalog matches the expected titles and choice layouts', () => {
  const expected = [
    ['abyssal_altar', '深渊改造祭坛', ['sacrifice_relic', 'sacrifice_upgrade', 'leave']],
    ['sunken_lab', '沉没的旧科考舱', ['salvage', 'repair']],
    ['unstable_reactor', '失控的深海反应堆', ['tap_power', 'harvest_crystal']],
    ['black_market', '深海走私潜艇', ['buy_relic', 'sell_hp', 'leave']],
    ['drift_armory', '漂流军火补给箱', ['open_chest', 'scrap_it']],
    ['thermal_vent', '深海热液喷口', ['repair_and_scrap', 'deep_extract']],
    ['ghost_signal', '幽灵求救信标', ['respond', 'ignore']],
    ['ancient_vault', '深渊遗迹密室', ['claim_relic', 'study']],
  ];

  assert.deepEqual(Relics.EVENT_ORDER, expected.map(([id]) => id));

  for (const [id, title, choiceIds] of expected) {
    const event = Relics.EVENTS[id];
    assert.equal(event.title, title);
    assert.deepEqual(event.choices.map((choice) => choice.id), choiceIds);
  }
});

test('getEvent returns the frozen catalog event or null', () => {
  for (const id of Relics.EVENT_ORDER) {
    assert.equal(Relics.getEvent(id), Relics.EVENTS[id]);
    assert.equal(Object.isFrozen(Relics.getEvent(id)), true);
  }

  assert.equal(Relics.getEvent('missing'), null);
  assert.equal(Relics.getEvent(''), null);
  assert.equal(Relics.getEvent(undefined), null);
  assert.equal(Relics.getEvent(null), null);
  assert.equal(Relics.getEvent(42), null);
});

test('drawEvent returns a frozen event from the catalog', () => {
  const event = Relics.drawEvent([], makeRng(11));

  assert.equal(Relics.EVENT_ORDER.includes(event.id), true);
  assert.equal(Object.isFrozen(event), true);
  assert.equal(event, Relics.EVENTS[event.id]);
});

test('drawEvent is deterministic for the same seeded rng', () => {
  const first = Relics.drawEvent([], makeRng(7));
  const second = Relics.drawEvent([], makeRng(7));

  assert.deepEqual(first, second);
  assert.equal(Relics.EVENT_ORDER.includes(first.id), true);
});

test('drawEvent picks from the unseen pool before falling back to all events', () => {
  const onlyUnseen = Relics.EVENT_ORDER.slice();
  const target = 'sunken_lab';
  const seen = onlyUnseen.filter((id) => id !== target);

  const zeroRng = () => 0;
  assert.equal(Relics.drawEvent(seen, zeroRng).id, target);
});

test('drawEvent falls back to the full pool when every event has been seen', () => {
  const zeroRng = () => 0;
  const event = Relics.drawEvent(Relics.EVENT_ORDER.slice(), zeroRng);

  assert.equal(event, Relics.EVENTS[Relics.EVENT_ORDER[0]]);
});

test('drawEvent treats non-array seenEventIds as empty', () => {
  const zeroRng = () => 0;

  assert.equal(Relics.drawEvent(null, zeroRng), Relics.EVENTS[Relics.EVENT_ORDER[0]]);
  assert.equal(Relics.drawEvent(undefined, zeroRng), Relics.EVENTS[Relics.EVENT_ORDER[0]]);
  assert.equal(Relics.drawEvent('abyssal_altar', zeroRng), Relics.EVENTS[Relics.EVENT_ORDER[0]]);
});

test('drawEvent does not mutate the seenEventIds input', () => {
  const seen = ['abyssal_altar', 'sunken_lab'];
  const snapshot = seen.slice();

  Relics.drawEvent(seen, makeRng(3));

  assert.deepEqual(seen, snapshot);
});
