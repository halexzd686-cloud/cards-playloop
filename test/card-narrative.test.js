'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const Narrative = require('../src/card-narrative.js');
const Cards = require('../src/cards.js');
const Relics = require('../src/card-relics.js');

const {
  ARCHIVE_STORAGE_KEY, createNarrativeRunState, ensureRunNarrative, drawActDecree,
  recordBattleOutcome, recordNodeVisit, sacrificeCardForDecree, unlockNextBlackBox,
  getFinalDecisionChoices, resolveEnding, getDefaultArchive, sanitizeArchive,
  loadNarrativeArchive, saveNarrativeArchive, recordUnlockedBlackBox, recordUnlockedEnding,
  recordDecreeArchiveStat,
} = Narrative;

const ENDING_IDS = ['truth_return', 'abyss_assimilation', 'machine_ascension', 'silent_vigil'];
const BLACK_BOX_IDS = ['abyss_01', 'abyss_02', 'abyss_03', 'abyss_04', 'abyss_05', 'abyss_06'];
const DATA = {
  DECREES: {},
  BLACK_BOX_LOGS: BLACK_BOX_IDS.map((id, index) => ({
    id, code: `ABYSS-0${index + 1}`, act: [1, 1, 2, 2, 3, 4][index],
  })),
  ENDINGS: Object.fromEntries(ENDING_IDS.map(id => [id, { id }])),
};
const source = readFileSync(require.resolve('../src/card-narrative.js'), 'utf8');
const victory = { won: true, nodeType: 'combat', endCorruption: 49, turns: 4, hpLost: 0 };
const zero = () => 0;

function makeRun(overrides = {}) {
  return {
    act: 1, characterId: 'noah', relicIds: ['relic_noah_compass'], hp: 62, maxHp: 80, wreckage: 30,
    deck: [0, 1, 2, 3, 6, 7].map(index => ({ uid: `run_${index}`, id: 'pulse_shot', upgraded: false, welded: null })),
    pendingNextBattleBuffs: { shield: 4, corruption: 6 },
    ...overrides,
  };
}

function makeDecree(objectiveType, overrides = {}) {
  return {
    id: `test_${objectiveType}`, acts: [1], deadlineBattles: 3, objectiveType, targetValue: 1,
    reward: {}, penalty: {}, ...overrides,
  };
}

function catalog(...decrees) {
  return { ...DATA, DECREES: Object.fromEntries(decrees.map(decree => [decree.id, decree])) };
}

function startDecree(objectiveType, definition = {}, initial = makeRun()) {
  const def = makeDecree(objectiveType, definition);
  const dataApi = catalog(def);
  const result = drawActDecree(initial, zero, dataApi);
  assert.equal(result.ok, true);
  return { def, run: result.run, opts: { rng: zero, dataApi } };
}

function storageWith(raw = null) {
  return {
    getItem(key) {
      assert.equal(key, ARCHIVE_STORAGE_KEY);
      return raw;
    },
    setItem(key, value) {
      assert.equal(key, ARCHIVE_STORAGE_KEY);
      raw = value;
    },
  };
}

test('exports the same API as a browser global and CommonJS module', () => {
  const context = {};
  runInNewContext(source, context);
  assert.equal(globalThis.AbyssCardNarrative, Narrative);
  assert.deepEqual(Object.keys(context.AbyssCardNarrative), Object.keys(Narrative));
  assert.equal(ARCHIVE_STORAGE_KEY, 'abyss_card_v85_narrative_archive_v1');
});

test('initializes independent run state and upgrades runs created before the narrative engine', () => {
  const original = Object.freeze(makeRun());
  const upgraded = ensureRunNarrative(original);
  const second = createNarrativeRunState();
  assert.deepEqual(upgraded.narrative, {
    activeDecree: null, decreeHistory: [], snappedCount: 0, defiedCount: 0,
    activeCurses: [], boons: { maxPowerDelta: 0, drawPerTurnDelta: 0 }, pendingCleanseDecree: null,
    unlockedBlackBoxIdsRun: [],
    battleMetrics: {
      totalBattles: 0, highCorruptionBattles: 0, lowCorruptionBattles: 0,
      totalVirtuesTriggered: 0, finalCorruption: 0,
    },
    endingChoice: null,
  });
  assert.equal(original.narrative, undefined);
  assert.equal(upgraded.deck, original.deck);
  assert.equal(ensureRunNarrative(upgraded), upgraded);
  for (const key of ['decreeHistory', 'unlockedBlackBoxIdsRun', 'battleMetrics']) {
    assert.notEqual(upgraded.narrative[key], second[key]);
  }
});

test('runs standalone with all ten objectives, six logs, and four endings', () => {
  const context = {};
  runInNewContext(source, context);
  const api = context.AbyssCardNarrative;
  const objectives = Array.from({ length: 10 }, (_, index) => {
    const result = api.drawActDecree(makeRun({ act: 4 }), () => index / 10);
    assert.ok(result.ok);
    assert.equal(result.run.narrative.activeDecree.battlesLeft, 3);
    return result.decree.objectiveType;
  });
  assert.deepEqual(objectives, [
    'kill_elite', 'win_low_corruption', 'win_high_corruption', 'win_mid_corruption', 'win_fast', 'win_no_damage',
    'win_no_dice', 'sacrifice_rare_card', 'visit_shop_or_event', 'trigger_virtue',
  ]);
  assert.deepEqual(Array.from(api.getFinalDecisionChoices(makeRun()), choice => choice.ending.id), ENDING_IDS);
  let { run, archive } = { run: makeRun(), archive: api.getDefaultArchive() };
  const logs = [];
  for (let i = 0; i < 6; i++) {
    const result = api.unlockNextBlackBox(run, archive);
    logs.push(result.unlockedLog.id);
    ({ run, archive } = result);
  }
  assert.deepEqual(logs, BLACK_BOX_IDS);
  assert.equal(api.unlockNextBlackBox(run, archive).unlockedLog, null);
});

test('resolves explicit, late-loaded browser, and CommonJS catalogs in order', () => {
  const local = makeDecree('win_fast', { id: 'commonjs' });
  const browser = makeDecree('win_fast', { id: 'browser' });
  const explicit = makeDecree('win_fast', { id: 'explicit' });
  let requireCalls = 0;
  const context = {
    module: { exports: {} },
    require(path) {
      requireCalls++;
      assert.equal(path, './card-narrative-data.js');
      return catalog(local);
    },
  };
  runInNewContext(source, context);
  const api = context.module.exports;
  assert.equal(api.drawActDecree(makeRun(), zero).decree, local);
  context.AbyssCardNarrativeData = catalog(browser);
  assert.equal(api.drawActDecree(makeRun(), zero).decree, browser);
  assert.equal(api.drawActDecree(makeRun(), zero, catalog(explicit)).decree, explicit);
  assert.equal(requireCalls, 1);
  context.AbyssCardNarrativeData = undefined;
  context.require = () => { throw new Error('catalog missing'); };
  assert.equal(api.drawActDecree(makeRun(), zero).decree.objectiveType, 'kill_elite');
});

test('draws only eligible decrees and prefers an unused decree across acts', () => {
  const first = makeDecree('kill_elite', { acts: [1, 2, 3] });
  const second = makeDecree('win_fast', { acts: [2, 3], targetValue: 2, deadlineBattles: 4 });
  const other = makeDecree('win_no_damage', { acts: [4] });
  const dataApi = catalog(first, other, second);
  const draw = drawActDecree(makeRun({ act: 2, narrative: {
    ...createNarrativeRunState(), decreeHistory: [{ id: first.id, act: 1, outcome: 'defied' }],
  } }), zero, dataApi);
  assert.equal(draw.decree, second);
  assert.deepEqual(draw.run.narrative.activeDecree, {
    id: second.id, act: 2, tier: 'bronze', battlesLeft: 4, maxBattles: 4, progress: 0, targetValue: 2, status: 'active',
  });
  assert.equal(draw.run.narrative.decreeHistory.length, 1);
  assert.deepEqual(drawActDecree(draw.run, zero, dataApi), { ok: false, run: draw.run, decree: null });
});

test('reuses eligible decrees when exhausted and guards against second draws after resolving the act', () => {
  const first = makeDecree('kill_elite', { acts: [1, 2, 3] });
  const second = makeDecree('win_fast', { acts: [2, 3] });
  const dataApi = catalog(first, second);
  const run = makeRun({ act: 3, narrative: {
    ...createNarrativeRunState(),
    decreeHistory: [{ id: first.id, act: 1, outcome: 'snapped' }, { id: second.id, act: 2, outcome: 'defied' }],
  } });
  assert.equal(drawActDecree(run, () => 1, dataApi).decree, second);
  assert.equal(drawActDecree(run, () => NaN, dataApi).decree, first);
  assert.equal(drawActDecree({ ...run, act: 2 }, zero, dataApi).ok, false);
  assert.equal(drawActDecree({ ...run, act: 4 }, zero, dataApi).ok, false);
});

for (const [objective, misses, hits] of [
  ['kill_elite', { nodeType: 'boss' }, { nodeType: 'elite' }],
  ['win_low_corruption', { endCorruption: 40 }, { endCorruption: 39 }],
  ['win_high_corruption', { endCorruption: 69 }, { endCorruption: 70 }],
  ['win_mid_corruption', { endCorruption: 30 }, { endCorruption: 55 }],
  ['win_fast', { turns: 5 }, { turns: 4 }],
  ['win_no_damage', { hpLost: 1 }, { hpLost: 0 }],
  ['win_no_dice', { diceUsed: 1 }, { diceUsed: 0 }],
]) {
  test(`${objective} evaluates the right battle condition and can snap on the deadline`, () => {
    const { def, run, opts } = startDecree(objective, { deadlineBattles: 2 });
    const first = recordBattleOutcome(run, { ...victory, ...misses }, opts);
    assert.deepEqual(first.decreeEvent, {
      type: 'progress', decreeId: def.id, tier: 'bronze', progress: 0, targetValue: 1, battlesLeft: 1,
      gainedRelicId: null, gainedCardId: null, reward: null, penalty: null,
      appliedCurseId: null, canCleanseCurse: false, awaitingCleanseChoice: false,
    });
    const second = recordBattleOutcome(first.run, { ...victory, ...hits }, opts);
    assert.equal(second.decreeEvent.type, 'snapped');
    assert.equal(second.decreeEvent.progress, 1);
    assert.equal(second.decreeEvent.battlesLeft, 1);
    assert.equal(second.run.narrative.activeDecree, null);
    assert.equal(second.run.narrative.snappedCount, 1);
    assert.equal(second.run.narrative.defiedCount, 0);
    assert.deepEqual(second.run.narrative.decreeHistory, [{ id: def.id, act: 1, outcome: 'snapped' }]);
    assert.equal(run.narrative.activeDecree.battlesLeft, 2);
    assert.deepEqual(run.narrative.decreeHistory, []);
  });
}

test('accumulates victory progress, metrics, and multiple virtues without mutating prior runs', () => {
  const { run, opts } = startDecree('trigger_virtue', { targetValue: 3 });
  const lost = recordBattleOutcome(run, { won: false, endCorruption: 53, virtuesTriggered: 2 }, opts);
  assert.equal(lost.decreeEvent, null);
  assert.equal(lost.run.narrative.activeDecree, run.narrative.activeDecree);
  const progress = recordBattleOutcome(lost.run, { ...victory, virtuesTriggered: '2' }, opts);
  assert.equal(progress.decreeEvent.progress, 2);
  const negative = recordBattleOutcome(progress.run, { ...victory, virtuesTriggered: -3 }, opts);
  assert.equal(negative.decreeEvent.progress, 2);
  const snapped = recordBattleOutcome(negative.run, { ...victory, endCorruption: 50, virtuesTriggered: 2 }, opts);
  assert.equal(snapped.decreeEvent.type, 'snapped');
  assert.equal(snapped.decreeEvent.progress, 4);
  assert.deepEqual(snapped.run.narrative.battleMetrics, {
    totalBattles: 4, highCorruptionBattles: 2, lowCorruptionBattles: 2, totalVirtuesTriggered: 6, finalCorruption: 50,
  });
  assert.equal(lost.run.narrative.battleMetrics.totalBattles, 1);
  assert.equal(run.narrative.battleMetrics.totalBattles, 0);
  assert.equal(recordBattleOutcome(snapped.run, victory, opts).decreeEvent, null);
});

test('updates metrics without a decree and preserves final corruption when no new reading is supplied', () => {
  const original = makeRun();
  const first = recordBattleOutcome(original, { ...victory, endCorruption: 50, virtuesTriggered: 'invalid' });
  const second = recordBattleOutcome(first.run, { won: false });
  assert.equal(original.narrative, undefined);
  assert.equal(second.decreeEvent, null);
  assert.deepEqual(second.run.narrative.battleMetrics, {
    totalBattles: 2, highCorruptionBattles: 1, lowCorruptionBattles: 0, totalVirtuesTriggered: 0, finalCorruption: 50,
  });
});

test('a stale decree ID leaves the decree intact while recording battle metrics', () => {
  const { run } = startDecree('kill_elite');
  const outcome = recordBattleOutcome(run, { ...victory, nodeType: 'elite' }, { dataApi: DATA });
  assert.equal(outcome.decreeEvent, null);
  assert.equal(outcome.run.narrative.activeDecree, run.narrative.activeDecree);
  assert.equal(outcome.run.narrative.battleMetrics.totalBattles, 1);
});

test('snap rewards heal, grow HP, add unowned relics, and prefer a rare class reward', () => {
  const reward = { wreckage: 35, maxHp: 5, heal: 99, relic: true, rareCard: true, blackBoxSignal: true };
  const { run, def, opts } = startDecree('win_no_damage', { reward });
  const original = structuredClone(run);
  const relicsApi = {
    drawRelicChoices(count, rng, owned) {
      assert.equal(count, 1);
      assert.equal(rng, opts.rng);
      assert.deepEqual(owned, ['relic_noah_compass']);
      return ['relic_crimson_coral'];
    },
  };
  const cardsApi = {
    drawRewardChoices(count, rng, excluded, options) {
      assert.ok(count >= 2);
      assert.equal(rng, opts.rng);
      assert.deepEqual(excluded, []);
      assert.deepEqual(options, { characterId: 'noah' });
      return ['common_reward', 'rare_reward'];
    },
    getCardDef(id) { return { rarity: id === 'rare_reward' ? 'rare' : 'common' }; },
  };
  const result = recordBattleOutcome(run, victory, { ...opts, relicsApi, cardsApi });
  assert.deepEqual(run, original);
  assert.equal(result.run.wreckage, 65);
  assert.equal(result.run.maxHp, 95);
  assert.equal(result.run.hp, 95);
  assert.deepEqual(result.run.relicIds, ['relic_noah_compass', 'relic_crimson_coral']);
  assert.deepEqual(result.run.deck.at(-1), { uid: 'run_8', id: 'rare_reward', upgraded: false, welded: null });
  assert.deepEqual(result.decreeEvent, {
    type: 'snapped', decreeId: def.id, tier: 'bronze', progress: 1, targetValue: 1, battlesLeft: 3,
    gainedRelicId: 'relic_crimson_coral', gainedCardId: 'rare_reward', reward, penalty: null,
    appliedCurseId: null, canCleanseCurse: false, awaitingCleanseChoice: false,
  });
});

test('uses actual card and relic APIs for a class-specific rare reward', () => {
  const { run, opts } = startDecree('win_fast', { reward: { rareCard: true, relic: true } }, makeRun({ characterId: 'selene' }));
  const result = recordBattleOutcome(run, victory, { ...opts, cardsApi: Cards, relicsApi: Relics });
  assert.equal(Cards.getCardDef(result.decreeEvent.gainedCardId).rarity, 'rare');
  assert.equal(Cards.getCardOwner(result.decreeEvent.gainedCardId), 'selene');
  assert.ok(Relics.getRelicDef(result.decreeEvent.gainedRelicId));
  assert.ok(result.run.relicIds.includes(result.decreeEvent.gainedRelicId));
});

test('falls back to the drawn card and ignores owned relics or unavailable optional reward APIs', () => {
  const { run, opts } = startDecree('win_fast', { reward: { rareCard: true, relic: true, maxHp: 4, heal: 7 } });
  const result = recordBattleOutcome(run, victory, {
    ...opts,
    relicsApi: { drawRelicChoices: () => ['relic_noah_compass'] },
    cardsApi: { drawRewardChoices: () => ['common_reward'], getCardDef: () => ({ rarity: 'common' }) },
  });
  assert.equal(result.decreeEvent.gainedCardId, 'common_reward');
  assert.equal(result.decreeEvent.gainedRelicId, null);
  assert.equal(result.run.relicIds, run.relicIds);
  assert.equal(result.run.maxHp, 84);
  assert.equal(result.run.hp, 73);
  const absent = recordBattleOutcome(run, victory, opts);
  assert.equal(absent.decreeEvent.gainedCardId, null);
  assert.equal(absent.decreeEvent.gainedRelicId, null);
  assert.equal(absent.run.deck, run.deck);
  const noLookup = recordBattleOutcome(run, victory, { ...opts, cardsApi: {
    drawRewardChoices(count) { assert.equal(count, 1); return ['any_reward']; },
  } });
  assert.equal(noLookup.decreeEvent.gainedCardId, 'any_reward');
});

test('defiance clamps HP and wreckage, preserves buffs, and adds a recognized status card', () => {
  const penalty = { hp: -15, wreckage: -50, nextCorruption: 22, statusCardId: 'status_jam', markDefied: true };
  const { run, def, opts } = startDecree('kill_elite', { deadlineBattles: 2, penalty }, makeRun({ hp: 4 }));
  const first = recordBattleOutcome(run, victory, opts);
  const snapshot = structuredClone(first.run);
  const outcome = recordBattleOutcome(first.run, victory, { ...opts, cardsApi: Cards });
  assert.deepEqual(first.run, snapshot);
  assert.equal(outcome.run.hp, 1);
  assert.equal(outcome.run.wreckage, 0);
  assert.deepEqual(outcome.run.pendingNextBattleBuffs, { shield: 4, corruption: 28 });
  assert.deepEqual(outcome.run.deck.at(-1), { uid: 'run_8', id: 'status_jam', upgraded: false, welded: null });
  assert.equal(outcome.run.narrative.activeDecree, null);
  assert.equal(outcome.run.narrative.snappedCount, 0);
  assert.equal(outcome.run.narrative.defiedCount, 1);
  assert.deepEqual(outcome.run.narrative.decreeHistory, [{ id: def.id, act: 1, outcome: 'defied' }]);
  assert.deepEqual(outcome.decreeEvent, {
    type: 'defied', decreeId: def.id, tier: 'bronze', progress: 0, targetValue: 1, battlesLeft: 0,
    gainedRelicId: null, gainedCardId: null, reward: null, penalty,
    appliedCurseId: null, canCleanseCurse: false, awaitingCleanseChoice: false,
  });
  assert.equal(recordBattleOutcome(outcome.run, victory, opts).run.narrative.defiedCount, 1);
});

test('defiance skips unknown status IDs with a card catalog and permits them in standalone mode', () => {
  const { run, opts } = startDecree('kill_elite', {
    deadlineBattles: 1, penalty: { statusCardId: 'test_status', nextCorruption: 15 },
  }, makeRun({ pendingNextBattleBuffs: undefined }));
  const unavailable = recordBattleOutcome(run, victory, { ...opts, cardsApi: Cards });
  assert.equal(unavailable.run.deck, run.deck);
  const standalone = recordBattleOutcome(run, victory, opts);
  assert.equal(standalone.run.deck.at(-1).id, 'test_status');
  assert.deepEqual(standalone.run.pendingNextBattleBuffs, { shield: 0, corruption: 15 });
});

test('shop and event visits advance the proper objective without using a battle', () => {
  const { run, opts } = startDecree('visit_shop_or_event', { targetValue: 2, reward: { wreckage: 20 } });
  assert.deepEqual(recordNodeVisit(run, 'rest', opts), { run, decreeEvent: null });
  const fight = recordBattleOutcome(run, victory, opts);
  assert.equal(fight.decreeEvent.progress, 0);
  const shop = recordNodeVisit(fight.run, 'shop', opts);
  assert.equal(shop.decreeEvent.type, 'progress');
  assert.equal(shop.decreeEvent.battlesLeft, 2);
  assert.equal(shop.decreeEvent.progress, 1);
  const event = recordNodeVisit(shop.run, 'event', opts);
  assert.equal(event.decreeEvent.type, 'snapped');
  assert.equal(event.run.wreckage, 50);
  assert.equal(event.run.narrative.battleMetrics.totalBattles, 1);
  assert.equal(recordNodeVisit(event.run, 'shop', opts).decreeEvent, null);
  const other = startDecree('win_fast');
  assert.equal(recordNodeVisit(other.run, 'shop', other.opts).decreeEvent, null);
});

test('a sacrifice removes only the selected card and can snap a decree out of battle', () => {
  const { run, opts } = startDecree('sacrifice_rare_card', { reward: { heal: 5 } });
  const result = sacrificeCardForDecree(run, 'run_1', opts);
  assert.equal(result.ok, true);
  assert.equal(result.sacrificedCardId, 'pulse_shot');
  assert.equal(result.decreeEvent.type, 'snapped');
  assert.equal(result.decreeEvent.battlesLeft, 3);
  assert.equal(result.run.hp, 67);
  assert.equal(result.run.deck.length, 5);
  assert.ok(!result.run.deck.some(card => card.uid === 'run_1'));
  assert.equal(run.deck.length, 6);
  assert.equal(run.narrative.activeDecree.progress, 0);
});

test('a sacrifice reward does not reuse the sacrificed card UID', () => {
  const initial = makeRun();
  initial.deck = initial.deck.map((card, index) => ({ ...card, uid: `run_${index}` }));
  const { run, opts } = startDecree('sacrifice_rare_card', { reward: { rareCard: true } }, initial);
  const result = sacrificeCardForDecree(run, 'run_5', { ...opts, cardsApi: {
    drawRewardChoices: () => ['rare_reward'],
  } });
  assert.equal(result.decreeEvent.type, 'snapped');
  assert.ok(!result.run.deck.some(card => card.uid === 'run_5'));
  assert.deepEqual(result.run.deck.at(-1), { uid: 'run_6', id: 'rare_reward', upgraded: false, welded: null });
});

test('a partial sacrifice can progress and rejects removal at five cards or with an unknown UID', () => {
  const { run, opts } = startDecree('sacrifice_rare_card', { targetValue: 2 });
  const invalid = sacrificeCardForDecree(run, 'bad_uid', opts);
  assert.deepEqual(invalid, { ok: false, run, decreeEvent: null, sacrificedCardId: null });
  const partial = sacrificeCardForDecree(run, 'run_0', opts);
  assert.equal(partial.decreeEvent.type, 'progress');
  assert.equal(partial.decreeEvent.progress, 1);
  assert.equal(partial.decreeEvent.battlesLeft, 3);
  assert.equal(sacrificeCardForDecree(partial.run, 'run_1', opts).ok, false);
  const other = startDecree('kill_elite');
  assert.equal(sacrificeCardForDecree(other.run, 'run_0', other.opts).ok, false);
  assert.equal(sacrificeCardForDecree(makeRun(), 'run_0', opts).ok, false);
});

test('black box salvage progresses across runs and prefers the first act-eligible locked log', () => {
  const storage = storageWith();
  const original = getDefaultArchive();
  const dataApi = { ...DATA, BLACK_BOX_LOGS: [DATA.BLACK_BOX_LOGS[5], ...DATA.BLACK_BOX_LOGS.slice(0, 5)] };
  const opts = { storage, dataApi };
  const first = unlockNextBlackBox(makeRun(), original, opts);
  assert.equal(first.unlockedLog.id, 'abyss_01');
  assert.deepEqual(first.run.narrative.unlockedBlackBoxIdsRun, ['abyss_01']);
  assert.deepEqual(original.unlockedBlackBoxIds, []);
  const second = unlockNextBlackBox(makeRun(), loadNarrativeArchive(storage, dataApi), opts);
  assert.equal(second.unlockedLog.id, 'abyss_02');
  assert.deepEqual(second.run.narrative.unlockedBlackBoxIdsRun, ['abyss_02']);
  assert.deepEqual(second.archive.unlockedBlackBoxIds, ['abyss_01', 'abyss_02']);
  const fallback = unlockNextBlackBox(second.run, second.archive, opts);
  assert.equal(fallback.unlockedLog.id, 'abyss_06');
  const actOverride = unlockNextBlackBox(second.run, second.archive, { ...opts, act: 3 });
  assert.equal(actOverride.unlockedLog.id, 'abyss_03');
});

test('salvage returns a no-op once all six logs are archived', () => {
  const run = ensureRunNarrative(makeRun());
  const archive = { ...getDefaultArchive(), unlockedBlackBoxIds: BLACK_BOX_IDS.slice() };
  const outcome = unlockNextBlackBox(run, archive, { dataApi: DATA, storage: null });
  assert.deepEqual(outcome, { run, archive, unlockedLog: null });
  assert.equal(outcome.run, run);
});

function runForEnding({ metrics = {}, story = {}, run = {} } = {}) {
  const narrative = createNarrativeRunState();
  return makeRun({ ...run, narrative: { ...narrative, ...story, battleMetrics: { ...narrative.battleMetrics, ...metrics } } });
}

for (const [label, run, ids, recommended] of [
  ['baseline', makeRun(), ['silent_vigil'], 'silent_vigil'],
  ['two snapped decrees', runForEnding({ story: { snappedCount: 2 } }), ['truth_return', 'silent_vigil'], 'truth_return'],
  ['defied decree', runForEnding({ story: { defiedCount: 1 } }), ['abyss_assimilation', 'silent_vigil'], 'abyss_assimilation'],
  ['50% final corruption', runForEnding({ metrics: { finalCorruption: 50, lowCorruptionBattles: 2 } }), ['abyss_assimilation', 'silent_vigil'], 'abyss_assimilation'],
  ['nonzero high-corruption tie', runForEnding({ metrics: { highCorruptionBattles: 1, lowCorruptionBattles: 1 } }), ['abyss_assimilation', 'silent_vigil'], 'abyss_assimilation'],
  ['four relics', makeRun({ relicIds: ['a', 'b', 'c', 'd'] }), ['machine_ascension', 'silent_vigil'], 'machine_ascension'],
  ['four distinct enhanced cards', makeRun({ deck: [{ upgraded: true }, { welded: {} }, { upgraded: true, welded: {} }, { welded: {} }] }), ['machine_ascension', 'silent_vigil'], 'machine_ascension'],
  ['three distinct enhanced cards', makeRun({ deck: [{ upgraded: true, welded: {} }, { upgraded: true }, { welded: {} }] }), ['silent_vigil'], 'silent_vigil'],
  ['assimilation and machine together', runForEnding({ story: { defiedCount: 1 }, run: { relicIds: ['a', 'b', 'c', 'd'] } }), ['abyss_assimilation', 'machine_ascension', 'silent_vigil'], 'abyss_assimilation'],
  ['all endings', runForEnding({ story: { snappedCount: 2, defiedCount: 1 }, run: { relicIds: ['a', 'b', 'c', 'd'] } }), ENDING_IDS, 'truth_return'],
]) {
  test(`ending availability and recommendation for ${label}`, () => {
    const choices = getFinalDecisionChoices(run, getDefaultArchive(), DATA);
    assert.deepEqual(choices.map(choice => choice.id), ENDING_IDS);
    assert.deepEqual(choices.filter(choice => choice.unlocked).map(choice => choice.id), ids);
    assert.deepEqual(choices.filter(choice => choice.recommended).map(choice => choice.id), [recommended]);
    for (const choice of choices) {
      assert.equal(choice.ending, DATA.ENDINGS[choice.id]);
      assert.ok(choice.reason.length > 0);
    }
  });
}

test('truth return requires three distinct valid black boxes and at least as many low-corruption battles', () => {
  const archive = { unlockedBlackBoxIds: ['abyss_01', 'abyss_01', 'unknown', 'abyss_02'] };
  const run = runForEnding({ metrics: { lowCorruptionBattles: 1, highCorruptionBattles: 1 }, story: {
    unlockedBlackBoxIdsRun: ['abyss_02', 'abyss_03'],
  } });
  assert.equal(getFinalDecisionChoices(run, archive, DATA)[0].recommended, true);
  assert.equal(getFinalDecisionChoices(makeRun(), archive, DATA)[0].unlocked, false);
  assert.equal(getFinalDecisionChoices(runForEnding({ metrics: { highCorruptionBattles: 1 } }), {
    unlockedBlackBoxIds: BLACK_BOX_IDS,
  }, DATA)[0].unlocked, false);
});

test('resolution honors any unlocked selection and falls back to the recommendation otherwise', () => {
  const run = runForEnding({ story: { snappedCount: 2 } });
  const archive = getDefaultArchive();
  const selected = resolveEnding(run, 'silent_vigil', archive, DATA);
  assert.equal(selected.endingId, 'silent_vigil');
  assert.equal(selected.ending, DATA.ENDINGS.silent_vigil);
  assert.equal(selected.run.narrative.endingChoice, 'silent_vigil');
  assert.equal(run.narrative.endingChoice, null);
  assert.equal(resolveEnding(run, 'machine_ascension', archive, DATA).endingId, 'truth_return');
  assert.equal(resolveEnding(run, 'unknown', archive, DATA).endingId, 'truth_return');
  assert.equal(resolveEnding(makeRun(), null, archive, DATA).endingId, 'silent_vigil');
});

test('archive sanitization removes invalid IDs and unsafe entries and normalizes metadata and counts', () => {
  const raw = {
    unlockedBlackBoxIds: ['abyss_02', 'abyss_01', 'abyss_02', 'constructor', null],
    unlockedEndings: {
      ['__proto__']: { count: 9 }, constructor: { count: 3 }, invented: { count: 4 },
      truth_return: { count: '2.9', firstCharacterId: ' noah ', lastCharacterId: 'selene', lastUnlockedAt: '100' },
      silent_vigil: { count: 1, firstCharacterId: {}, lastCharacterId: '', lastUnlockedAt: -40 },
      machine_ascension: { count: -1 }, abyss_assimilation: [],
    },
    totalSnapped: '10.8', totalDefied: Infinity, extraneous: true,
  };
  assert.deepEqual(sanitizeArchive(raw, DATA), {
    unlockedBlackBoxIds: ['abyss_02', 'abyss_01'],
    unlockedEndings: {
      truth_return: { count: 2, trueClear: false, trueClearCount: 0, firstCharacterId: 'noah', lastCharacterId: 'selene', lastUnlockedAt: 100 },
      silent_vigil: { count: 1, trueClear: false, trueClearCount: 0, firstCharacterId: null, lastCharacterId: null, lastUnlockedAt: 0 },
    },
    totalSnapped: 10, totalDefied: 0,
  });
  assert.deepEqual(sanitizeArchive([], DATA), getDefaultArchive());
  assert.deepEqual(sanitizeArchive(null, DATA), getDefaultArchive());
  assert.notEqual(getDefaultArchive().unlockedEndings, getDefaultArchive().unlockedEndings);
});

test('archive record helpers persist deduplicated logs, ending counts, and decree totals across runs', () => {
  const storage = storageWith();
  const initial = getDefaultArchive();
  const first = recordUnlockedBlackBox(initial, 'abyss_01', storage, DATA);
  assert.equal(first.ok, true);
  const duplicate = recordUnlockedBlackBox(first.archive, 'abyss_01', storage, DATA);
  assert.deepEqual(duplicate.archive.unlockedBlackBoxIds, ['abyss_01']);
  const firstEnding = recordUnlockedEnding(duplicate.archive, 'truth_return', { characterId: 'noah', unlockedAt: 100 }, storage, DATA);
  const secondEnding = recordUnlockedEnding(loadNarrativeArchive(storage, DATA), 'truth_return', {
    characterId: 'selene', unlockedAt: 200,
  }, storage, DATA);
  assert.equal(secondEnding.ok, true);
  assert.deepEqual(secondEnding.archive.unlockedEndings.truth_return, {
    count: 2, trueClear: false, trueClearCount: 0, firstCharacterId: 'noah', lastCharacterId: 'selene', lastUnlockedAt: 200,
  });
  assert.equal(firstEnding.archive.unlockedEndings.truth_return.count, 1);
  const snapped = recordDecreeArchiveStat(secondEnding.archive, 'snapped', storage, DATA);
  const defied = recordDecreeArchiveStat(snapped.archive, 'defied', storage, DATA);
  assert.deepEqual(loadNarrativeArchive(storage, DATA), defied.archive);
  assert.equal(defied.archive.totalSnapped, 1);
  assert.equal(defied.archive.totalDefied, 1);
  assert.equal(snapped.archive.totalDefied, 0);
  assert.deepEqual(initial, getDefaultArchive());
  for (const rejected of [
    recordUnlockedBlackBox(initial, 'invalid', storage, DATA),
    recordUnlockedEnding(initial, '__proto__', {}, storage, DATA),
    recordDecreeArchiveStat(initial, 'progress', storage, DATA),
  ]) {
    assert.deepEqual(rejected, { ok: false, archive: initial });
  }
  assert.deepEqual(loadNarrativeArchive(storage, DATA), defied.archive);
});

test('storage helpers tolerate missing, malformed, and inaccessible storage', () => {
  const broken = {
    getItem() { throw new Error('unavailable'); },
    setItem() { throw new Error('full'); },
  };
  const defaults = getDefaultArchive();
  for (const storage of [null, {}, broken, storageWith('{'), storageWith('[]')]) {
    assert.deepEqual(loadNarrativeArchive(storage, DATA), defaults);
  }
  const raw = { unlockedBlackBoxIds: ['abyss_01', 'invalid'], totalSnapped: '2' };
  const archive = { ...defaults, unlockedBlackBoxIds: ['abyss_01'], totalSnapped: 2 };
  for (const storage of [null, {}, broken]) {
    assert.deepEqual(saveNarrativeArchive(raw, storage, DATA), { ok: false, archive });
  }
  const result = unlockNextBlackBox(makeRun(), defaults, { storage: broken, dataApi: DATA });
  assert.deepEqual(result.archive.unlockedBlackBoxIds, ['abyss_01']);
  const recovered = storageWith();
  assert.deepEqual(recordUnlockedBlackBox(result.archive, 'abyss_01', recovered, DATA), {
    ok: true, archive: result.archive,
  });
  const context = { AbyssCardNarrativeData: DATA };
  Object.defineProperty(context, 'localStorage', { get() { throw new Error('denied'); } });
  runInNewContext(source, context);
  assert.equal(JSON.stringify(context.AbyssCardNarrative.loadNarrativeArchive()), JSON.stringify(defaults));
  assert.equal(context.AbyssCardNarrative.saveNarrativeArchive(raw).ok, false);
});

test('defying a decree inflicts a permanent curse that aggregates into battle modifiers and can be cleansed by snapping a high-tier decree', () => {
  const NarrativeData = require('../src/card-narrative-data.js');
  const cursedDef = makeDecree('kill_elite', {
    deadlineBattles: 1,
    tier: 'silver',
    penalty: { hp: -10, curseId: 'curse_card_cap', statusCardId: 'status_jam', markDefied: true },
  });
  const silverDef = makeDecree('win_no_damage', {
    id: 'test_silver_cleanse',
    acts: [2],
    deadlineBattles: 2,
    tier: 'silver',
    reward: { wreckage: 120, maxPowerDelta: 1 },
  });
  const dataApi = { ...NarrativeData, DECREES: { [cursedDef.id]: cursedDef, [silverDef.id]: silverDef } };
  const drawn = drawActDecree(makeRun({ act: 1 }), zero, dataApi);
  const defied = recordBattleOutcome(drawn.run, { ...victory, nodeType: 'combat' }, { dataApi, cardsApi: Cards });
  assert.equal(defied.decreeEvent.type, 'defied');
  assert.equal(defied.decreeEvent.appliedCurseId, 'curse_card_cap');
  assert.deepEqual(defied.run.narrative.activeCurses, ['curse_card_cap']);
  assert.equal(Narrative.getRunNarrativeBattleModifiers(defied.run, dataApi).maxCardsPerTurn, 3);

  const act2Run = { ...defied.run, act: 2 };
  const drawn2 = drawActDecree(act2Run, zero, dataApi);
  const snapped = recordBattleOutcome(drawn2.run, victory, { dataApi, deferRewardOnCleanseOption: true });
  assert.equal(snapped.decreeEvent.type, 'snapped');
  assert.equal(snapped.decreeEvent.awaitingCleanseChoice, true);
  assert.ok(snapped.run.narrative.pendingCleanseDecree);

  const cleansed = Narrative.resolvePendingCleanseChoice(snapped.run, { mode: 'cleanse', curseId: 'curse_card_cap' }, { dataApi });
  assert.equal(cleansed.ok, true);
  assert.deepEqual(cleansed.run.narrative.activeCurses, []);
  assert.equal(cleansed.run.narrative.pendingCleanseDecree, null);
  assert.equal(Narrative.getRunNarrativeBattleModifiers(cleansed.run, dataApi).maxCardsPerTurn, null);

  const rewarded = Narrative.resolvePendingCleanseChoice(snapped.run, { mode: 'reward' }, { dataApi });
  assert.equal(rewarded.ok, true);
  assert.equal(rewarded.run.wreckage, snapped.run.wreckage + 120);
  assert.equal(Narrative.getRunNarrativeBattleModifiers(rewarded.run, dataApi).maxPowerDelta, 1);
});

test('sacrificeCardForDecree enforces rare rarity when cardsApi is provided and settles unfinished decrees on act end', () => {
  const { run, opts } = startDecree('sacrifice_rare_card', { deadlineBattles: 3, penalty: { curseId: 'curse_power_drain' } });
  const nonRareReject = sacrificeCardForDecree(run, 'run_0', { ...opts, cardsApi: Cards });
  assert.equal(nonRareReject.ok, false);

  const rareId = Cards.getRewardPool({ characterId: 'noah' }).find(id => Cards.getCardDef(id)?.rarity === 'rare');
  assert.ok(rareId);
  const runWithRare = { ...run, deck: [...run.deck, { uid: 'run_rare', id: rareId, upgraded: false, welded: null }] };
  const accepted = sacrificeCardForDecree(runWithRare, 'run_rare', { ...opts, cardsApi: Cards });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.sacrificedCardId, rareId);

  const settled = Narrative.settleUnfinishedDecreeOnActEnd(run, { ...opts, cardsApi: Cards });
  assert.equal(settled.decreeEvent.type, 'defied');
  assert.equal(settled.run.narrative.activeDecree, null);
  assert.deepEqual(settled.run.narrative.activeCurses, ['curse_power_drain']);
});

test('V8.6 drawActDecreeChoices offers 2 distinct decrees with tier pairing and acceptActDecree activates selection', () => {
  const { drawActDecreeChoices, acceptActDecree } = require('../src/card-narrative.js');
  const fullData = require('../src/card-narrative-data.js');
  const run = ensureRunNarrative(makeRun({ act: 2 }));
  const draft = drawActDecreeChoices(run, 2, () => 0.15, fullData);
  assert.equal(draft.ok, true);
  assert.equal(draft.choices.length, 2);
  assert.notEqual(draft.choices[0].id, draft.choices[1].id);
  const tiers = new Set(draft.choices.map(c => c.tier));
  assert.ok(tiers.size >= 2, 'Act 2 draft should pair a lower-tier and higher-tier decree');

  const picked = draft.choices[1];
  const accepted = acceptActDecree(run, picked.id, fullData);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.run.narrative.activeDecree.id, picked.id);
  assert.equal(accepted.run.narrative.activeDecree.act, 2);
  assert.equal(accepted.run.narrative.activeDecree.status, 'active');

  // Cannot draft or accept again for the same act once active
  assert.equal(drawActDecreeChoices(accepted.run, 2, () => 0.5, fullData).ok, false);
  assert.equal(acceptActDecree(accepted.run, draft.choices[0].id, fullData).ok, false);
  assert.equal(acceptActDecree(run, 'nonexistent_decree', fullData).ok, false);
});
