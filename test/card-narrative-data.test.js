'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const Narrative = require('../src/card-narrative-data.js');

const {
  DECREE_TIERS,
  DECREE_CURSES,
  DECREE_CURSE_IDS,
  DECREE_OBJECTIVE_TYPES,
  DECREES,
  DECREE_IDS,
  BLACK_BOX_LOGS,
  BLACK_BOX_IDS,
  ENDINGS,
  ENDING_ORDER,
  getDecreeDef,
  getDecreeCurseDef,
  getDecreesForAct,
  getBlackBoxLog,
  getEndingDef,
} = Narrative;

const DECREE_CATEGORIES = ['hunt', 'protocol', 'sacrifice'];
const DECREE_STATUS_IDS = ['status_overheat', 'status_siren_echo', 'status_jam'];
const ALL_ACTS = [1, 2, 3, 4, 5, 6];

const DECREE_KEYS = [
  'acts', 'category', 'deadlineBattles', 'desc', 'flavor', 'icon', 'id', 'name',
  'objectiveType', 'penalty', 'penaltyDesc', 'reward', 'rewardDesc', 'targetValue', 'tier', 'turnLimit',
].sort();
const REWARD_KEYS = [
  'blackBoxSignal', 'drawPerTurnDelta', 'heal', 'maxHp', 'maxPowerDelta', 'rareCard', 'relic', 'upgradedRareCard', 'wreckage',
].sort();
const PENALTY_KEYS = ['curseId', 'hp', 'markDefied', 'nextCorruption', 'statusCardId', 'wreckage'].sort();
const BLACK_BOX_KEYS = [
  'act', 'code', 'depth', 'frequency', 'id', 'speaker', 'summary', 'title', 'transcript', 'unlockHint',
].sort();
const ENDING_KEYS = [
  'accent', 'choiceHint', 'choiceLabel', 'code', 'epilogue', 'hiddenBossFlavor', 'hiddenBossTitle', 'icon', 'id', 'name',
  'quote', 'subtitle', 'trueEpilogue', 'unlockConditionHint',
].sort();

const ENDING_SPECS = {
  truth_return: { code: 'ENDING-A', name: '真相归航', icon: '🌅', accent: '#38bdf8' },
  abyss_assimilation: { code: 'ENDING-B', name: '深渊同化', icon: '🌀', accent: '#c084fc' },
  machine_ascension: { code: 'ENDING-C', name: '机械飞升', icon: '⚙️', accent: '#f59e0b' },
  silent_vigil: { code: 'ENDING-D', name: '沉默守望', icon: '⚓', accent: '#34d399' },
};

function assertDeepFrozen(value) {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value), `expected frozen value: ${JSON.stringify(value)}`);
    Object.values(value).forEach(assertDeepFrozen);
  }
}

test('exports the same standalone catalog to CommonJS and the browser', () => {
  assert.equal(globalThis.AbyssCardNarrativeData, Narrative);
  const context = {};
  runInNewContext(readFileSync(join(__dirname, '../src/card-narrative-data.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.AbyssCardNarrativeData).sort(), [
    'BLACK_BOX_IDS', 'BLACK_BOX_LOGS', 'DECREES', 'DECREE_CURSES', 'DECREE_CURSE_IDS', 'DECREE_IDS',
    'DECREE_OBJECTIVE_TYPES', 'DECREE_TIERS', 'ENDINGS', 'ENDING_ORDER',
    'getBlackBoxLog', 'getDecreeCurseDef', 'getDecreeDef', 'getDecreesForAct', 'getEndingDef',
  ]);
});

test('DECREE_OBJECTIVE_TYPES exposes the 10 strict enum values and is deep frozen', () => {
  assert.deepEqual(DECREE_OBJECTIVE_TYPES, [
    'kill_elite',
    'win_low_corruption',
    'win_high_corruption',
    'win_mid_corruption',
    'win_fast',
    'win_no_damage',
    'win_no_dice',
    'sacrifice_rare_card',
    'visit_shop_or_event',
    'trigger_virtue',
  ]);
  assert.equal(new Set(DECREE_OBJECTIVE_TYPES).size, 10);
  assertDeepFrozen(DECREE_OBJECTIVE_TYPES);
  assert.equal(DECREE_CURSE_IDS.length, 6);
  assertDeepFrozen(DECREE_CURSES);
  assertDeepFrozen(DECREE_TIERS);
});

test('DECREES catalog has 15 valid, deep-frozen timed decree definitions with real status cards and curses', () => {
  assert.equal(DECREE_IDS.length, 15);
  assert.deepEqual(DECREE_IDS, Object.keys(DECREES));
  assertDeepFrozen(DECREES);
  assertDeepFrozen(DECREE_IDS);

  for (const [key, decree] of Object.entries(DECREES)) {
    assert.equal(decree.id, key);
    assert.ok(key.startsWith('decree_'), `${key} must use the decree_ prefix`);
    assert.deepEqual(Object.keys(decree).sort(), DECREE_KEYS, `${key} has unexpected shape`);

    assert.ok(typeof decree.name === 'string' && decree.name.length > 0);
    assert.ok(DECREE_CATEGORIES.includes(decree.category), `${key} category`);
    assert.ok(typeof decree.icon === 'string' && decree.icon.length > 0);

    assert.ok(Array.isArray(decree.acts) && decree.acts.length > 0, `${key} acts must be non-empty`);
    assert.equal(new Set(decree.acts).size, decree.acts.length, `${key} acts must be unique`);
    for (const act of decree.acts) assert.ok(ALL_ACTS.includes(act), `${key} act ${act}`);

    assert.ok(Number.isInteger(decree.deadlineBattles));
    assert.ok(decree.deadlineBattles >= 2 && decree.deadlineBattles <= 4, `${key} deadlineBattles`);

    assert.ok(DECREE_OBJECTIVE_TYPES.includes(decree.objectiveType), `${key} objectiveType`);
    assert.ok(Number.isInteger(decree.targetValue) && decree.targetValue > 0, `${key} targetValue`);

    for (const field of ['flavor', 'desc', 'rewardDesc', 'penaltyDesc']) {
      assert.ok(typeof decree[field] === 'string' && decree[field].length > 0, `${key} ${field}`);
    }

    assert.deepEqual(Object.keys(decree.reward).sort(), REWARD_KEYS, `${key} reward shape`);
    assert.ok(Number.isInteger(decree.reward.wreckage) && decree.reward.wreckage >= 0);
    assert.equal(typeof decree.reward.relic, 'boolean');
    assert.equal(typeof decree.reward.rareCard, 'boolean');
    assert.ok(Number.isInteger(decree.reward.heal) && decree.reward.heal >= 0);
    assert.ok(Number.isInteger(decree.reward.maxHp) && decree.reward.maxHp >= 0);
    assert.equal(typeof decree.reward.blackBoxSignal, 'boolean');

    assert.deepEqual(Object.keys(decree.penalty).sort(), PENALTY_KEYS, `${key} penalty shape`);
    assert.ok(Number.isInteger(decree.penalty.hp) && decree.penalty.hp <= 0);
    assert.ok(Number.isInteger(decree.penalty.wreckage) && decree.penalty.wreckage <= 0);
    assert.ok(Number.isInteger(decree.penalty.nextCorruption) && decree.penalty.nextCorruption >= 0);
    assert.ok(
      decree.penalty.statusCardId === null || DECREE_STATUS_IDS.includes(decree.penalty.statusCardId),
      `${key} statusCardId`
    );
    assert.ok(
      decree.penalty.curseId === null || DECREE_CURSE_IDS.includes(decree.penalty.curseId),
      `${key} curseId`
    );
    assert.equal(decree.penalty.markDefied, true);
    assert.ok(Object.hasOwn(DECREE_TIERS, decree.tier), `${key} tier`);
  }
});

test('every act has at least 4 eligible decrees and all 8 objective types are covered', () => {
  for (const act of ALL_ACTS) {
    const eligible = getDecreesForAct(act);
    assert.ok(eligible.length >= 4, `act ${act} only has ${eligible.length} eligible decrees`);
    for (const id of eligible) {
      assert.ok(DECREES[id].acts.includes(act));
    }
  }

  const usedTypes = new Set(DECREE_IDS.map((id) => DECREES[id].objectiveType));
  for (const type of DECREE_OBJECTIVE_TYPES) {
    assert.ok(usedTypes.has(type), `objective type ${type} is not covered`);
  }
});

test('BLACK_BOX_LOGS contains exactly ABYSS-01..06 with a cohesive arc and deep-frozen schema', () => {
  assert.equal(BLACK_BOX_LOGS.length, 6);
  assert.deepEqual(BLACK_BOX_IDS, ['abyss_01', 'abyss_02', 'abyss_03', 'abyss_04', 'abyss_05', 'abyss_06']);
  assertDeepFrozen(BLACK_BOX_LOGS);
  assertDeepFrozen(BLACK_BOX_IDS);

  const expectedCodes = ['ABYSS-01', 'ABYSS-02', 'ABYSS-03', 'ABYSS-04', 'ABYSS-05', 'ABYSS-06'];
  BLACK_BOX_LOGS.forEach((log, index) => {
    assert.deepEqual(Object.keys(log).sort(), BLACK_BOX_KEYS, `${log.id} shape`);
    assert.equal(log.id, `abyss_0${index + 1}`);
    assert.equal(log.code, expectedCodes[index]);
    assert.ok(typeof log.title === 'string' && log.title.length > 0);
    assert.ok(typeof log.depth === 'string' && log.depth.length > 0);
    assert.ok(typeof log.speaker === 'string' && log.speaker.length > 0);
    assert.ok(typeof log.summary === 'string' && log.summary.length > 0);
    assert.ok(typeof log.unlockHint === 'string' && log.unlockHint.length > 0);
    assert.match(log.frequency, /^\d+\.\d kHz$/);
    assert.ok(ALL_ACTS.includes(log.act));
    assert.ok(Array.isArray(log.transcript) && log.transcript.length >= 3 && log.transcript.length <= 4);
    for (const line of log.transcript) {
      assert.ok(typeof line === 'string' && line.length > 0);
    }
  });

  const coveredActs = new Set(BLACK_BOX_LOGS.map((log) => log.act));
  for (const act of [1, 2, 3, 4, 5]) assert.ok(coveredActs.has(act), `black box act ${act} missing`);
  assert.deepEqual(BLACK_BOX_LOGS.map((log) => log.act), [1, 1, 2, 3, 4, 5]);
});

test('ENDINGS exposes exactly 4 fates with matching codes, icons, accents and 3-part epilogues', () => {
  assert.equal(Object.keys(ENDINGS).length, 4);
  assert.deepEqual(ENDING_ORDER, Object.keys(ENDINGS));
  assert.deepEqual(Object.keys(ENDINGS).sort(), [
    'abyss_assimilation', 'machine_ascension', 'silent_vigil', 'truth_return',
  ]);
  assertDeepFrozen(ENDINGS);
  assertDeepFrozen(ENDING_ORDER);

  for (const id of ENDING_ORDER) {
    const ending = ENDINGS[id];
    const spec = ENDING_SPECS[id];
    assert.deepEqual(Object.keys(ending).sort(), ENDING_KEYS, `${id} shape`);
    assert.equal(ending.id, id);
    assert.equal(ending.code, spec.code);
    assert.equal(ending.name, spec.name);
    assert.equal(ending.icon, spec.icon);
    assert.equal(ending.accent, spec.accent);
    assert.ok(typeof ending.subtitle === 'string' && ending.subtitle.length > 0);
    assert.ok(typeof ending.choiceLabel === 'string' && ending.choiceLabel.length > 0);
    assert.ok(typeof ending.choiceHint === 'string' && ending.choiceHint.length > 0);
    assert.ok(typeof ending.unlockConditionHint === 'string' && ending.unlockConditionHint.length > 0);
    assert.ok(typeof ending.quote === 'string' && ending.quote.length > 0);
    assert.ok(Array.isArray(ending.epilogue) && ending.epilogue.length === 3);
    for (const paragraph of ending.epilogue) {
      assert.ok(typeof paragraph === 'string' && paragraph.length > 0);
    }
  }
});

test('getters resolve defs/ids and fall back to null or empty arrays for unknown input', () => {
  assert.equal(getDecreeDef('decree_blood_tithe'), DECREES.decree_blood_tithe);
  assert.equal(getDecreeDef('nope'), null);
  assert.equal(getDecreeDef(null), null);

  assert.deepEqual(getDecreesForAct(1).sort(), DECREE_IDS.filter((id) => DECREES[id].acts.includes(1)).sort());
  assert.ok(getDecreesForAct(1).length >= 4);
  assert.deepEqual(getDecreesForAct(99), []);
  assert.deepEqual(getDecreesForAct('1'), []);

  assert.equal(getBlackBoxLog('abyss_01'), BLACK_BOX_LOGS[0]);
  assert.equal(getBlackBoxLog('ABYSS-06'), BLACK_BOX_LOGS[5]);
  assert.equal(getBlackBoxLog('nope'), null);
  assert.equal(getBlackBoxLog(null), null);

  assert.equal(getDecreeCurseDef('curse_card_cap'), DECREE_CURSES.curse_card_cap);
  assert.equal(getDecreeCurseDef('nope'), null);

  assert.equal(getEndingDef('truth_return'), ENDINGS.truth_return);
  assert.equal(getEndingDef('nope'), null);
  assert.equal(getEndingDef(null), null);
});
