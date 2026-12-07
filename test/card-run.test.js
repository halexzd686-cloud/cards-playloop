'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const Cards = require('../src/cards.js');
const Battle = require('../src/card-battle.js');
const CardRun = require('../src/card-run.js');
const Characters = require('../src/card-characters.js');

const {
  ACTS, NODE_TYPES, createRunMap, createRunState, getAvailableNodeIds, selectMapNode,
  advanceToNextAct, getBattleWreckageReward, applyEliteBonusUpgrade, getRemovalPrice, createShopInventory, buyShopCard,
  buyShopHeal, buyShopRemoveCard, RUN_EVENTS, drawRunEvent, resolveRunEventChoice,
  WELD_SIGILS, getWeldSigilFromCard, applyRestHeal, applyRestUpgrade, applyRestWeld, resolveCardWithWeld,
} = CardRun;

const first = () => 0;
const last = () => 0.999999;

function seededRng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function assertDeepFrozen(value) {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value));
    Object.values(value).forEach(assertDeepFrozen);
  }
}

function makeRun(options = {}) {
  return createRunState({
    deck: Cards.STARTER_DECK.map(id => ({ id })), rng: first, ...options,
  });
}

const marketIds = ['market_anchor', 'market_ink', 'market_cell'];
const rewardIds = ['combo_discharge', 'arc_chain'];
const marketDefs = freeze({
  market_anchor: { id: 'market_anchor', price: 85 },
  market_ink: { id: 'market_ink' },
  market_cell: { id: 'market_cell', price: 70 },
});
const cardsApi = {
  getCardDef: (id, upgraded) => marketDefs[id] ?? Cards.getCardDef(id, upgraded),
  drawShopChoices: count => marketIds.slice(0, count),
  drawRewardChoices: count => rewardIds.slice(0, count),
};

test('exports the same standalone engine to CommonJS and the browser', () => {
  assert.equal(globalThis.AbyssCardRun, CardRun);
  const context = {};
  runInNewContext(readFileSync(join(__dirname, '../src/card-run.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.AbyssCardRun).sort(), [
    'ACTIVE_RUN_STORAGE_KEY', 'ACTS', 'HIDDEN_ACT_NUMBER', 'NODE_TYPES', 'REGULAR_ACT_COUNT', 'RUN_EVENTS', 'WELD_SIGILS', 'addRunRelic', 'advanceToNextAct',
    'applyEliteBonusUpgrade', 'applyPostBattleRelicHeal', 'applyRestHeal',
    'applyRestUpgrade', 'applyRestWeld', 'buyShopCard', 'buyShopHeal', 'buyShopRelic', 'buyShopRemoveCard',
    'clearActiveRun', 'createRunMap', 'createRunState', 'createShopInventory', 'drawEliteRelicReward', 'drawRunEvent', 'enterHiddenAct',
    'getAvailableNodeIds', 'getBattleWreckageReward', 'getRemovalPrice', 'getWeldSigilFromCard',
    'loadActiveRun', 'resolveCardWithWeld', 'resolveRunEventChoice', 'saveActiveRun', 'selectMapNode',
  ]);
  assert.equal(context.AbyssCardRun.createRunMap(1, first).length, 28);
  assert.equal(context.AbyssCardRun.createRunMap(6, first).length, 16);
});

test('defines frozen metadata for five regular acts plus hidden act 6 and node types', () => {
  assert.deepEqual(ACTS, [
    { act: 1, name: '浅海前哨', depth: '200m → 1000m', zone: 'shallow', bossTemplateId: 'boss_leviathan', isHidden: false },
    { act: 2, name: '暮光暗流', depth: '1000m → 2500m', zone: 'twilight', bossTemplateId: 'boss_siren', isHidden: false },
    { act: 3, name: '午夜海沟', depth: '2500m → 4500m', zone: 'midnight', bossTemplateId: 'boss_titan', isHidden: false },
    { act: 4, name: '沉没反应堆', depth: '4500m → 6500m', zone: 'reactor', bossTemplateId: 'boss_warden', isHidden: false },
    { act: 5, name: '绝对深渊', depth: '6500m → 9000m', zone: 'abyss', bossTemplateId: 'boss_abyss_zero', isHidden: false },
    { act: 6, name: '终局裂隙 · 里深渊', depth: '∞ · 奇点深渊', zone: 'hidden_abyss', bossTemplateId: 'boss_abyss_omega', isHidden: true },
  ]);
  assertDeepFrozen(ACTS);
  assertDeepFrozen(NODE_TYPES);
  assert.ok(ACTS.every(act => Battle.BOSS_TEMPLATES[act.bossTemplateId]));
  assert.deepEqual(Object.keys(NODE_TYPES).sort(), ['boss', 'combat', 'elite', 'event', 'rest', 'shop']);
  for (const [id, type] of Object.entries(NODE_TYPES)) {
    assert.deepEqual(Object.keys(type).sort(), ['desc', 'icon', 'id', 'name']);
    assert.equal(type.id, id);
    assert.ok(type.name && type.icon && type.desc);
  }
});

function assertValidMap(map, act) {
  const isHidden = act === CardRun.HIDDEN_ACT_NUMBER;
  const restCol = isHidden ? 4 : 8;
  const totalCols = restCol + 2;
  const expectedLen = (restCol + 1) * 3 + 1;
  assert.equal(map.length, expectedLen);
  const byId = new Map(map.map(node => [node.id, node]));
  assert.equal(byId.size, map.length);
  const columns = Array.from({ length: totalCols }, (_, col) => map.filter(node => node.col === col));
  for (const [col, nodes] of columns.entries()) {
    assert.deepEqual(nodes.map(node => node.row).sort(), col === restCol + 1 ? [1] : [0, 1, 2]);
  }
  assert.ok(columns[0].every(node => node.type === 'combat'));
  const middleTypes = columns.slice(1, restCol).flat().map(node => node.type);
  assert.ok(!middleTypes.includes('boss'));
  if (isHidden) {
    assert.ok(middleTypes.filter(type => type === 'elite').length >= 3);
    assert.ok(middleTypes.includes('shop'));
  } else {
    for (const type of ['shop', 'rest', 'event']) assert.ok(middleTypes.includes(type), type);
    assert.ok(middleTypes.filter(type => type === 'elite').length >= 2);
  }
  assert.ok(columns[restCol].every(node => node.type === 'rest'));

  const [boss] = columns[restCol + 1];
  assert.equal(boss.type, 'boss');
  assert.deepEqual(boss.nextIds, []);
  for (const node of map) {
    assert.deepEqual(Object.keys(node).sort(), ['act', 'col', 'id', 'nextIds', 'row', 'type', 'visited']);
    assert.equal(node.id, `a${act}_c${node.col}_r${node.row}`);
    assert.equal(node.act, act);
    assert.equal(node.visited, false);
    assert.ok(Object.hasOwn(NODE_TYPES, node.type));
    if (node.col < restCol) assert.ok(node.nextIds.length >= 1 && node.nextIds.length <= 2);
    if (node.col === restCol) assert.deepEqual(node.nextIds, [boss.id]);
    assert.equal(new Set(node.nextIds).size, node.nextIds.length);
    for (const id of node.nextIds) {
      const next = byId.get(id);
      assert.ok(next, id);
      assert.equal(next.col, node.col + 1);
      assert.ok(Math.abs(next.row - node.row) <= 1);
      if (!isHidden && (node.type === 'shop' || node.type === 'rest')) assert.notEqual(next.type, node.type);
    }
    if (node.col > 0) {
      assert.ok(columns[node.col - 1].some(prev => prev.nextIds.includes(node.id)), node.id);
    }
  }
}

test('maps are seeded branching DAGs with full coverage and separated shops and rest stops', () => {
  for (const { act } of ACTS) {
    for (let seed = 0; seed < 100; seed++) assertValidMap(createRunMap(act, seededRng(seed)), act);
    for (const rng of [first, last, () => 1, () => NaN]) assertValidMap(createRunMap(act, rng), act);
  }
  const map = createRunMap(1, seededRng(82));
  assert.deepEqual(map, createRunMap(1, seededRng(82)));
  assert.notDeepEqual(map, createRunMap(1, seededRng(83)));
  assert.ok(map.some(node => node.nextIds.length === 2));
  assert.ok(map.some(node => node.col < 6 && node.nextIds.length === 1));
  assert.equal(createRunMap()[0].act, 1);
});

test('creates run instances with exact defaults and preserves existing upgrades and welds', () => {
  const deck = freeze([
    { id: 'pulse_shot', uid: 'old', upgraded: 1, welded: WELD_SIGILS.shield },
    { id: 'pulse_shot', upgraded: 0, welded: false },
  ]);
  const run = createRunState({ deck, rng: first });
  assert.deepEqual(run, {
    act: 1, characterId: 'noah', relicIds: ['relic_noah_compass'], mode: 'standard', seed: null, dailyDateKey: null, rngCalls: 0,
    hp: 80, maxHp: 80, wreckage: 60, removalCount: 0,
    deck: [
      { uid: 'run_0', id: 'pulse_shot', upgraded: true, welded: WELD_SIGILS.shield },
      { uid: 'run_1', id: 'pulse_shot', upgraded: false, welded: null },
    ],
    map: createRunMap(1, first), currentNodeId: null, completedNodeIds: [],
    seenEventIds: [], pendingNextBattleBuffs: { shield: 0, corruption: 0 }, hiddenEndingRoute: null, status: 'map',
  });
  assert.notEqual(run.deck[0], deck[0]);
  const custom = makeRun({ act: 2, hp: 32, maxHp: 100, wreckage: 0 });
  assert.deepEqual([custom.act, custom.hp, custom.maxHp, custom.wreckage], [2, 32, 100, 0]);
  assertValidMap(custom.map, 2);
});

test('selects only available nodes, tracks a path to the boss and leaves old runs intact', () => {
  const initial = freeze(makeRun());
  const startIds = ['a1_c0_r0', 'a1_c0_r1', 'a1_c0_r2'];
  assert.deepEqual(getAvailableNodeIds(initial), startIds);
  for (const invalid of ['unknown', 'a1_c1_r0', 'a2_c0_r0', 'a1_c7_r1']) {
    assert.deepEqual(selectMapNode(initial, invalid), { ok: false, run: initial, node: null });
  }
  const chosenIds = [];
  let run = initial;
  for (let col = 0; col < 10; col++) {
    const [id] = getAvailableNodeIds(run);
    const original = run;
    const result = selectMapNode(run, id);
    assert.equal(result.ok, true);
    assert.equal(result.node.col, col);
    if (col === 8) assert.equal(result.node.type, 'rest');
    assert.equal(result.node.visited, true);
    assert.equal(original.map.find(node => node.id === id).visited, false);
    run = freeze(result.run);
    chosenIds.push(id);
    assert.equal(run.currentNodeId, id);
    assert.deepEqual(run.completedNodeIds, chosenIds);
    assert.equal(run.map.find(node => node.id === id), result.node);
    assert.deepEqual(getAvailableNodeIds(run), result.node.nextIds);
    assert.equal(selectMapNode(run, id).ok, false);
  }
  assert.equal(run.currentNodeId, 'a1_c9_r1');
  assert.deepEqual(getAvailableNodeIds(run), []);
  assert.equal(run.map.filter(node => node.visited).length, 10);
  assert.deepEqual(initial.completedNodeIds, []);

  const started = selectMapNode(initial, startIds[0]).run;
  const [visited, other] = getAvailableNodeIds(started);
  const map = started.map.map(node => node.id === visited ? { ...node, visited: true } : node);
  const visitedRun = freeze({ ...started, map });
  assert.deepEqual(getAvailableNodeIds(visitedRun), [other]);
  assert.equal(selectMapNode(visitedRun, visited).ok, false);
});

test('advances through all five regular acts and enters hidden act 6 on demand', () => {
  let run = {
    ...makeRun({ maxHp: 82, wreckage: 113 }),
    seenEventIds: ['sunken_armory'], pendingNextBattleBuffs: { shield: 12, corruption: 15 },
    removalCount: 2,
  };
  for (const [act, hp, healedHp] of [[2, 44, 73], [3, 80, 82], [4, 20, 49], [5, 30, 59]]) {
    const [startId] = getAvailableNodeIds(run);
    const previous = freeze(selectMapNode({ ...run, hp }, startId).run);
    assert.equal(previous.currentNodeId, startId);
    run = advanceToNextAct(previous, last);
    assert.deepEqual(run, {
      ...previous, act, hp: healedHp, map: createRunMap(act, last), currentNodeId: null, completedNodeIds: [],
    });
    assert.deepEqual(getAvailableNodeIds(run), [0, 1, 2].map(row => `a${act}_c0_r${row}`));
  }
  const noRoll = () => assert.fail('The final act should consume no RNG');
  assert.equal(advanceToNextAct(run, noRoll), run);
  const hidden = CardRun.enterHiddenAct({ ...run, hp: 20 }, 'truth_return', last);
  assert.equal(hidden.act, 6);
  assert.equal(hidden.hiddenEndingRoute, 'truth_return');
  assert.equal(hidden.hp, 61);
  assertValidMap(hidden.map, 6);
});

test('awards deterministic integer wreckage within both inclusive battle ranges', () => {
  for (const [type, min, max] of [['combat', 28, 38], ['elite', 60, 78]]) {
    assert.equal(getBattleWreckageReward(type, first), min);
    assert.equal(getBattleWreckageReward(type, last), max);
    assert.equal(getBattleWreckageReward(type, () => 1), max);
    assert.equal(getBattleWreckageReward(type, () => 0.5), min + Math.floor((max - min + 1) / 2));
  }
  const noRoll = () => assert.fail('fixed rewards should consume no RNG');
  assert.equal(getBattleWreckageReward('boss', noRoll), 95);
  assert.equal(getBattleWreckageReward('event', noRoll), 0);
});

test('elite rewards upgrade one random eligible card and identify its exact instance', () => {
  const run = freeze(makeRun({ deck: [
    { id: 'pulse_shot', upgraded: true },
    { id: 'pulse_shot', welded: WELD_SIGILS.shield },
    { id: 'nano_shield' },
  ] }));
  for (const [rng, index] of [[first, 1], [last, 2]]) {
    const card = run.deck[index];
    assert.deepEqual(applyEliteBonusUpgrade(run, rng), {
      ok: true,
      run: { ...run, deck: run.deck.map(entry => entry === card ? { ...entry, upgraded: true } : entry) },
      upgradedCardUid: card.uid,
      upgradedCardId: card.id,
    });
  }
  const exhausted = freeze(applyEliteBonusUpgrade(applyEliteBonusUpgrade(run, first).run, first).run);
  const empty = freeze({ ...run, deck: [] });
  for (const state of [exhausted, empty]) {
    const result = applyEliteBonusUpgrade(state, () => assert.fail('No eligible cards to roll for'));
    assert.deepEqual(result, { ok: false, run: state, upgradedCardUid: null, upgradedCardId: null });
    assert.equal(result.run, state);
  }
});

test('stocks three Black Market cards and two standard cards with prices and fresh service flags', () => {
  const calls = [];
  const run = freeze({ ...makeRun(), removalCount: 2 });
  const inventory = createShopInventory(run, {
    ...cardsApi,
    drawShopChoices(count, rng) {
      calls.push(['shop', count, rng]);
      return marketIds;
    },
    drawRewardChoices(count, rng) {
      calls.push(['reward', count, rng]);
      return rewardIds;
    },
  }, first);
  assert.deepEqual(calls, [['shop', 3, first], ['reward', 2, first]]);
  assert.deepEqual(inventory.cards, [
    { id: marketIds[0], price: 85, originalPrice: 85, isBlackMarket: true, sold: false },
    { id: marketIds[1], price: 65, originalPrice: 65, isBlackMarket: true, sold: false },
    { id: marketIds[2], price: 70, originalPrice: 70, isBlackMarket: true, sold: false },
    { id: rewardIds[0], price: 60, originalPrice: 60, isBlackMarket: false, sold: false },
    { id: rewardIds[1], price: 45, originalPrice: 45, isBlackMarket: false, sold: false },
  ]);
  assert.equal(inventory.relics.length, 2);
  assert.deepEqual(
    {
      healPrice: inventory.healPrice,
      originalHealPrice: inventory.originalHealPrice,
      healAmount: inventory.healAmount,
      healSold: inventory.healSold,
      removalPrice: inventory.removalPrice,
      originalRemovalPrice: inventory.originalRemovalPrice,
      removalSold: inventory.removalSold,
    },
    {
      healPrice: 35,
      originalHealPrice: 35,
      healAmount: 20,
      healSold: false,
      removalPrice: 100,
      originalRemovalPrice: 100,
      removalSold: false,
    }
  );
  assert.equal(getRemovalPrice({}), 50);
  assert.equal(getRemovalPrice(makeRun()), 50);
});

test('buys each card at most once and generates distinct deck UIDs after a removal', () => {
  const run = freeze(makeRun({ wreckage: 220 }));
  const shop = freeze(createShopInventory(run, cardsApi, first));
  const removed = buyShopRemoveCard(run, shop, 'run_1');
  assert.equal(removed.ok, true);
  const bought = buyShopCard(freeze(removed.run), freeze(removed.shop), 0);
  assert.equal(bought.ok, true);
  assert.equal(bought.run.wreckage, 85);
  const added = bought.run.deck.at(-1);
  assert.deepEqual({ ...added, uid: null }, { uid: null, id: marketIds[0], upgraded: false, welded: null });
  assert.ok(!run.deck.some(card => card.uid === added.uid));
  assert.equal(bought.shop.cards[0].sold, true);
  assert.equal(bought.shop.cards[1].sold, false);
  assert.equal(shop.cards[0].sold, false);
  assert.equal(bought.shop.removalSold, true);
  assert.deepEqual(buyShopCard(bought.run, bought.shop, 0), { ok: false, run: bought.run, shop: bought.shop });
  const standard = buyShopCard(freeze(bought.run), freeze(bought.shop), 4);
  assert.equal(standard.ok, true);
  assert.equal(standard.run.wreckage, 40);
  assert.equal(standard.run.deck.at(-1).id, rewardIds[1]);
  assert.equal(new Set(standard.run.deck.map(card => card.uid)).size, standard.run.deck.length);
  const exact = buyShopCard({ ...run, wreckage: 45 }, shop, 4);
  assert.equal(exact.ok, true);
  assert.equal(exact.run.wreckage, 0);
  for (const index of [-1, 5, 0.5, '0']) assert.deepEqual(buyShopCard(run, shop, index), { ok: false, run, shop });
  const short = freeze({ ...run, wreckage: 84 });
  assert.deepEqual(buyShopCard(short, shop, 0), { ok: false, run: short, shop });
});

test('buys one heal, caps HP, and rejects insufficient wreckage', () => {
  const run = freeze(makeRun({ hp: 75, wreckage: 35 }));
  const shop = freeze(createShopInventory(run, cardsApi));
  const healed = buyShopHeal(run, shop);
  assert.deepEqual(healed, {
    ok: true, run: { ...run, hp: 80, wreckage: 0 }, shop: { ...shop, healSold: true },
  });
  assert.equal(buyShopHeal({ ...run, hp: 31, wreckage: 100 }, shop).run.hp, 51);
  assert.equal(buyShopHeal({ ...healed.run, wreckage: 100 }, healed.shop).ok, false);
  assert.equal(buyShopHeal({ ...run, wreckage: 34 }, shop).ok, false);
});

test('removes one exact instance, raises subsequent prices and protects a five-card deck', () => {
  const run = freeze(makeRun({ wreckage: 200 }));
  const shop = freeze(createShopInventory(run, cardsApi));
  const removal = buyShopRemoveCard(run, shop, 'run_1');
  assert.deepEqual(removal, {
    ok: true, run: { ...run, wreckage: 150, removalCount: 1, deck: run.deck.filter(card => card.uid !== 'run_1') },
    shop: { ...shop, removalSold: true },
  });
  assert.equal(removal.run.deck[0].id, 'pulse_shot');
  const nextShop = freeze(createShopInventory(removal.run, cardsApi));
  assert.equal(nextShop.removalPrice, 75);
  const six = freeze({ ...removal.run, deck: removal.run.deck.slice(0, 6), wreckage: 75 });
  const second = buyShopRemoveCard(six, nextShop, six.deck[0].uid);
  assert.equal(second.ok, true);
  assert.equal(second.run.deck.length, 5);
  assert.equal(second.run.wreckage, 0);
  assert.equal(second.run.removalCount, 2);
  assert.equal(getRemovalPrice(second.run), 100);
  for (const [state, inventory, uid] of [
    [removal.run, removal.shop, 'run_0'], [{ ...run, wreckage: 49 }, shop, 'run_0'],
    [run, shop, 'missing'], [{ ...second.run, wreckage: 200 }, nextShop, second.run.deck[0].uid],
  ]) {
    assert.deepEqual(buyShopRemoveCard(state, inventory, uid), { ok: false, run: state, shop: inventory });
  }
});

test('defines eight frozen Chinese events and draws only unseen events until exhausted', () => {
  assertDeepFrozen(RUN_EVENTS);
  assert.equal(new Set(RUN_EVENTS.map(event => event.id)).size, 8);
  for (const event of RUN_EVENTS) {
    assert.deepEqual(Object.keys(event).sort(), ['choices', 'desc', 'icon', 'id', 'title']);
    assert.match(event.title, /\p{Script=Han}/u);
    assert.match(event.desc, /\p{Script=Han}/u);
    assert.ok(event.icon);
    assert.ok(event.choices.length >= 2 && event.choices.length <= 3);
    assert.equal(new Set(event.choices.map(choice => choice.id)).size, event.choices.length);
    for (const choice of event.choices) {
      assert.deepEqual(Object.keys(choice).sort(), ['effect', 'hint', 'id', 'label']);
      assert.match(choice.label, /\p{Script=Han}/u);
      assert.match(choice.hint, /\p{Script=Han}/u);
    }
  }
  const run = freeze(makeRun());
  assert.equal(drawRunEvent(run, first), RUN_EVENTS[0]);
  assert.equal(drawRunEvent(run, last), RUN_EVENTS.at(-1));
  const seen = [];
  while (seen.length < RUN_EVENTS.length) {
    const event = drawRunEvent(freeze({ ...run, seenEventIds: [...seen] }), first);
    assert.equal(event, RUN_EVENTS[seen.length]);
    seen.push(event.id);
  }
  assert.equal(drawRunEvent({ ...run, seenEventIds: seen }, () => assert.fail('no unseen events')), null);
});

const eventCases = [
  ['sunken_armory', 'breach', { hp: 32, gained: rewardIds[0] }],
  ['sunken_armory', 'salvage', { wreckage: 130 }],
  ['black_box_fragment', 'decode', { upgrade: 'run_9' }],
  ['black_box_fragment', 'sell', { wreckage: 135 }],
  ['runaway_reactor', 'drain', { wreckage: 150, corruption: 18 }],
  ['runaway_reactor', 'vent', { hp: 52 }],
  ['drifting_buoy', 'calibrate', { shield: 16 }],
  ['drifting_buoy', 'salvage', { wreckage: 120 }],
  ['octopus_merchant', 'trade', { wreckage: 60, gained: marketIds[0] }],
  ['octopus_merchant', 'leave', {}],
  ['coral_altar', 'offer', { hp: 50, remove: 'run_9' }],
  ['coral_altar', 'collect', { wreckage: 115 }],
  ['cold_submarine', 'repair', { hp: 62 }],
  ['cold_submarine', 'recover', { gained: rewardIds[0] }],
  ['void_whisper_rift', 'listen', { corruption: 23, gained: marketIds[0] }],
  ['void_whisper_rift', 'seal', { hp: 35, shield: 22 }],
  ['void_whisper_rift', 'leave', {}],
];

test('all event choices apply their advertised outcomes to immutable run snapshots', () => {
  assert.equal(eventCases.length, RUN_EVENTS.reduce((sum, event) => sum + event.choices.length, 0));
  for (const [eventId, choiceId, expected] of eventCases) {
    const run = freeze({
      ...makeRun({ hp: 40, wreckage: 100 }), seenEventIds: ['old_event'],
      pendingNextBattleBuffs: { shield: 4, corruption: 3 },
    });
    const result = resolveRunEventChoice(run, eventId, choiceId, cardsApi, last);
    assert.equal(result.ok, true, `${eventId}/${choiceId}`);
    assert.match(result.resultText, /\p{Script=Han}/u);
    assert.equal(result.gainedCardId, expected.gained ?? null);
    let deck = run.deck;
    if (expected.gained) {
      deck = [...deck, { id: expected.gained, uid: 'run_10', upgraded: false, welded: null }];
    } else if (expected.upgrade) {
      deck = deck.map(card => card.uid === expected.upgrade ? { ...card, upgraded: true } : card);
    } else if (expected.remove) {
      deck = deck.filter(card => card.uid !== expected.remove);
    }
    assert.deepEqual(result.run, {
      ...run, deck,
      hp: expected.hp ?? 40, wreckage: expected.wreckage ?? 100,
      pendingNextBattleBuffs: { shield: expected.shield ?? 4, corruption: expected.corruption ?? 3 },
      seenEventIds: ['old_event', eventId],
    }, `${eventId}/${choiceId}`);
    assert.equal(resolveRunEventChoice(result.run, eventId, choiceId, cardsApi, last).ok, false);
  }
});

test('event card gains use the seeded catalog pools and health stays within bounds', () => {
  const calls = [];
  const catalog = {
    drawRewardChoices(count, rng) {
      calls.push(['reward', count, rng]);
      return Cards.drawRewardChoices(count, rng);
    },
    drawShopChoices(count, rng) {
      calls.push(['shop', count, rng]);
      return marketIds.slice(0, count);
    },
  };
  const rng = seededRng(20);
  const run = freeze(makeRun({ hp: 3, wreckage: 40 }));
  const standard = resolveRunEventChoice(run, 'sunken_armory', 'breach', catalog, rng);
  assert.equal(standard.run.hp, 0);
  assert.equal(standard.gainedCardId, Cards.drawRewardChoices(1, seededRng(20))[0]);
  const market = resolveRunEventChoice(run, 'octopus_merchant', 'trade', catalog, rng);
  assert.equal(market.run.wreckage, 0);
  assert.equal(market.gainedCardId, marketIds[0]);
  assert.deepEqual(calls, [['reward', 1, rng], ['shop', 1, rng]]);
  const repair = resolveRunEventChoice({ ...run, hp: 78 }, 'cold_submarine', 'repair', catalog, rng);
  assert.equal(repair.run.hp, 80);
});

test('rejected event choices leave resources, deck, and event history unchanged', () => {
  const run = freeze(makeRun({ wreckage: 39 }));
  for (const [state, event, choice, catalog] of [
    [run, 'missing', 'breach', cardsApi],
    [run, 'sunken_armory', 'missing', cardsApi],
    [run, 'octopus_merchant', 'trade', cardsApi],
    [run, 'sunken_armory', 'breach', { drawRewardChoices: () => [] }],
    [run, 'void_whisper_rift', 'listen', { drawShopChoices: () => [] }],
    [freeze({ ...run, deck: run.deck.slice(0, 5) }), 'coral_altar', 'offer', cardsApi],
    [freeze({ ...run, deck: run.deck.map(card => ({ ...card, upgraded: true })) }),
      'black_box_fragment', 'decode', cardsApi],
  ]) {
    const result = resolveRunEventChoice(state, event, choice, catalog, first);
    assert.equal(result.ok, false);
    assert.equal(result.run, state);
    assert.ok(result.resultText);
    assert.equal(result.gainedCardId, null);
  }
});

test('rest heals a rounded 30% of maximum HP and upgrades a single exact instance', () => {
  const run = freeze(makeRun({ hp: 35, maxHp: 82 }));
  assert.deepEqual(applyRestHeal(run), { ...run, hp: 60 });
  assert.equal(applyRestHeal(freeze({ ...run, hp: 81 })).hp, 82);
  const upgraded = applyRestUpgrade(run, 'run_1');
  assert.equal(upgraded.ok, true);
  assert.deepEqual(upgraded.run.deck[1], { ...run.deck[1], upgraded: true });
  assert.equal(upgraded.run.deck[0], run.deck[0]);
  assert.equal(run.deck[1].upgraded, false);
  assert.deepEqual(applyRestUpgrade(upgraded.run, 'run_1'), { ok: false, run: upgraded.run });
  assert.deepEqual(applyRestUpgrade(run, 'missing'), { ok: false, run });
});

test('weld sigils are frozen and selected by the sacrifice card’s first effect', () => {
  assertDeepFrozen(WELD_SIGILS);
  for (const [kind, id, label, effectKind, value] of [
    ['shield', 'weld_shield', '+5 🛡️', 'shield', 5],
    ['draw', 'weld_draw', '+抽1牌', 'draw', 1],
    ['purify', 'weld_purify', '净化15%', 'purify', 15],
    ['add_corruption', 'weld_corrupt', '侵蚀+15%', 'add_corruption', 15],
    ['apply_vulnerable', 'weld_vuln', '易伤+1', 'apply_vulnerable', 1],
    ['heal', 'weld_heal', '+4 HP', 'heal', 4],
    ['damage', 'weld_dmg', '附伤+4', 'damage_all', 4],
  ]) {
    const sigil = getWeldSigilFromCard({ effects: [{ kind }, { kind: 'shield' }] });
    assert.equal(sigil, WELD_SIGILS[kind]);
    assert.deepEqual(sigil, { id, label, effect: { kind: effectKind, value } });
  }
  assert.equal(getWeldSigilFromCard(Cards.getCardDef('arc_chain')), WELD_SIGILS.damage);
  assert.equal(getWeldSigilFromCard(null), WELD_SIGILS.damage);
  assert.equal(getWeldSigilFromCard({ effects: [] }), WELD_SIGILS.damage);
});

test('welding consumes one card and applies only the sigil to the upgraded target definition', () => {
  const run = freeze(applyRestUpgrade(makeRun(), 'run_0').run);
  const result = applyRestWeld(run, 'run_4', 'run_0', Cards);
  assert.equal(result.ok, true);
  const [target] = result.run.deck;
  assert.deepEqual(target, { ...run.deck[0], welded: WELD_SIGILS.shield });
  assert.deepEqual(result.run.deck.slice(1), run.deck.slice(1).filter(card => card.uid !== 'run_4'));
  assert.equal(result.run.removalCount, 0);
  assert.equal(run.deck.length, 10);
  assert.equal(run.deck[0].welded, null);
  const def = Cards.getCardDef(target.id, true);
  const resolved = resolveCardWithWeld(target, Cards);
  assert.deepEqual(resolved, {
    ...def, effects: [{ kind: 'damage', value: 9 }, { kind: 'shield', value: 5 }],
    desc: `${def.desc} [焊:+5 🛡️]`,
  });
  assert.deepEqual(resolveCardWithWeld(target, Cards), resolved);
  assert.deepEqual(def.effects, [{ kind: 'damage', value: 9 }]);
  assert.equal(resolveCardWithWeld(run.deck[1], Cards), Cards.getCardDef('pulse_shot'));
  assert.equal(resolveCardWithWeld({ id: 'missing', welded: WELD_SIGILS.shield }, Cards), null);
  const battle = Battle.createBattleState({
    deck: [target], enemies: [{ id: 'enemy', hp: 20 }], rng: first,
  });
  const played = Battle.playCard(battle, 0, 'enemy', () => resolveCardWithWeld(target, Cards), first);
  assert.equal(played.ok, true);
  assert.equal(played.state.enemies[0].hp, 11);
  assert.equal(played.state.player.shield, 5);
});

test('welding uses the upgraded sacrifice definition and rejects invalid targets and sacrifices', () => {
  const run = freeze(applyRestUpgrade(makeRun(), 'run_4').run);
  const lookup = {
    getCardDef(id, upgraded) {
      assert.equal(id, 'nano_shield');
      assert.equal(upgraded, true);
      return { effects: [{ kind: 'draw' }] };
    },
  };
  const welded = applyRestWeld(run, 'run_4', 'run_0', lookup);
  assert.equal(welded.run.deck[0].welded, WELD_SIGILS.draw);
  const six = freeze({ ...run, deck: run.deck.slice(0, 6) });
  assert.equal(applyRestWeld(six, 'run_4', 'run_0', Cards).run.deck.length, 5);
  for (const [state, sacrifice, target, catalog] of [
    [run, 'run_0', 'run_0', Cards], [run, 'missing', 'run_0', Cards],
    [run, 'run_4', 'missing', Cards], [freeze(welded.run), 'run_5', 'run_0', Cards],
    [freeze({ ...run, deck: run.deck.slice(0, 5) }), 'run_4', 'run_0', Cards],
    [run, 'run_4', 'run_0', { getCardDef: () => null }],
  ]) {
    assert.deepEqual(applyRestWeld(state, sacrifice, target, catalog), { ok: false, run: state });
  }
});

test('createRunState applies character defaults for maxHp, hp and starter deck', () => {
  for (const characterId of ['noah', 'hephaestus', 'selene', 'auris']) {
    const charDef = Characters.resolveCharacterDef(characterId);
    const run = createRunState({ characterId, rng: first });
    assert.equal(run.characterId, characterId);
    assert.equal(run.maxHp, charDef.maxHp);
    assert.equal(run.hp, charDef.maxHp);
    assert.deepEqual(run.deck.map(card => card.id), charDef.starterDeck);
    assert.ok(run.deck.every(card => card.uid.startsWith('run_') && card.upgraded === false && card.welded === null));
  }
  const custom = createRunState({ characterId: 'selene', hp: 40, maxHp: 100, rng: first });
  assert.deepEqual([custom.characterId, custom.hp, custom.maxHp], ['selene', 40, 100]);
});

test('createRunState stays backward compatible when characterId is omitted', () => {
  const deck = freeze([{ id: 'pulse_shot', upgraded: 1 }]);
  const run = createRunState({ deck, hp: 80, maxHp: 80, rng: first });
  assert.equal(run.characterId, 'noah');
  assert.deepEqual([run.hp, run.maxHp], [80, 80]);
  assert.deepEqual(run.deck.map(card => card.id), ['pulse_shot']);
  assert.deepEqual(run.deck[0], { uid: 'run_0', id: 'pulse_shot', upgraded: true, welded: null });
});

test('V8.6 mid-run auto-save round-trips valid runs, preserves daily seed state, and rejects terminal runs', () => {
  const storeMap = new Map();
  const storage = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => { storeMap.set(k, String(v)); },
    removeItem: (k) => { storeMap.delete(k); },
  };
  const run = createRunState({
    characterId: 'auris',
    act: 2,
    hp: 54,
    maxHp: 68,
    wreckage: 145,
    mode: 'daily',
    seed: 'ABYSS-DAILY-2026-12-07',
    dailyDateKey: '2026-12-07',
  });
  assert.equal(AbyssCardRun.saveActiveRun(run, storage, 42), true);
  const loaded = AbyssCardRun.loadActiveRun(storage);
  assert.ok(loaded);
  assert.equal(loaded.run.characterId, 'auris');
  assert.equal(loaded.run.act, 2);
  assert.equal(loaded.run.hp, 54);
  assert.equal(loaded.run.mode, 'daily');
  assert.equal(loaded.run.seed, 'ABYSS-DAILY-2026-12-07');
  assert.equal(loaded.run.rngCalls, 42);

  assert.equal(AbyssCardRun.saveActiveRun({ ...run, hp: 0 }, storage), false);
  assert.equal(AbyssCardRun.saveActiveRun({ ...run, status: 'victory' }, storage), false);
  assert.equal(AbyssCardRun.clearActiveRun(storage), true);
  assert.equal(AbyssCardRun.loadActiveRun(storage), null);
});
