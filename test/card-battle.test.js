'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const Battle = require('../src/card-battle.js');

const { ENEMY_TEMPLATES, createEncounter, createBattleState, canPlayCard, playCard, endPlayerTurn } = Battle;
const fixedRng = () => 0.99;

function seededRng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function makeBattle(deck = [], options = {}) {
  return createBattleState({ deck, enemies: [{ id: 'target', hp: 100 }], rng: fixedRng, ...options });
}

function card(target, effects, overrides = {}) {
  return { target, effects, cost: 1, vfx: 'pulse', exhaust: false, ...overrides };
}

const damage = value => ({ kind: 'damage', value });
const strike = card('enemy', [damage(10)]);

function play(state, cardId, catalog, targetId = 'target', rng = fixedRng) {
  const index = state.hand.findIndex(entry => entry.id === cardId);
  const result = playCard(state, index, targetId, catalog, rng);
  assert.equal(result.ok, true, result.reason);
  assert.equal(result.vfxEvents, result.state.vfxEvents);
  return result.state;
}

test('exports the same API to CommonJS and the browser without loading the catalog or DOM', () => {
  assert.equal(globalThis.AbyssCardBattle, Battle);
  const context = {};
  const source = readFileSync(join(__dirname, '../src/card-battle.js'), 'utf8');
  runInNewContext(source, context);
  assert.deepEqual(Object.keys(context.AbyssCardBattle), Object.keys(Battle));

  const browser = context.AbyssCardBattle;
  const state = browser.createBattleState({ deck: ['strike'], enemies: [{ id: 'target', hp: 20 }] });
  assert.equal(browser.canPlayCard(state, 0, 'target'), false);
  context.AbyssCards = { getCardDef: () => strike };
  assert.equal(browser.canPlayCard(state, 0, 'target'), true);
  assert.equal(browser.playCard(state, 0, 'target').state.enemies[0].hp, 10);
});

test('includes all eight normal enemies and both bosses with real sprites and valid intent cycles', () => {
  const expected = {
    crab: ['深海甲壳兽', 'crab.png'], jelly: ['电弧水母', 'jelly.png'], eel: ['高压电鳗', 'eel.svg'],
    aegis: ['护盾守卫', 'aegis.svg'], splitter: ['分裂母体', 'splitter.svg'], jammer: ['脉冲干扰鳐', 'jammer.svg'],
    phantom: ['幽灵潜行体', 'phantom.svg'], giant: ['重甲巨兽', 'giant.png'],
    boss_leviathan: ['深渊利维坦', 'boss-leviathan.svg'], boss_siren: ['深海塞壬', 'boss-siren.svg'],
  };
  const intentFields = {
    attack: ['value'], multi_attack: ['value', 'hits'], defend: ['value'],
    attack_defend: ['attack', 'defend'], corrupt: ['attack', 'corruption'],
  };
  const kinds = new Set();
  assert.deepEqual(Object.keys(ENEMY_TEMPLATES).sort(), Object.keys(expected).sort());
  for (const [id, [name, filename]] of Object.entries(expected)) {
    const template = ENEMY_TEMPLATES[id];
    assert.equal(template.name, name);
    assert.equal(template.sprite, `art/sprite/${filename}`);
    assert.ok(existsSync(join(__dirname, '../public', template.sprite)));
    assert.ok(template.hp > 0);
    assert.ok(template.intents.length >= 2);
    for (const { kind, ...values } of template.intents) {
      kinds.add(kind);
      assert.deepEqual(Object.keys(values).sort(), [...intentFields[kind]].sort());
      assert.ok(Object.values(values).every(value => Number.isInteger(value) && value > 0));
    }
  }
  assert.deepEqual([...kinds].sort(), Object.keys(intentFields).sort());
});

test('encounters scale by act and type and select bosses from their own pool', () => {
  const first = () => 0;
  const [combat] = createEncounter(undefined, undefined, first);
  const [elite] = createEncounter(1, 'elite', first);
  const [boss] = createEncounter(1, 'boss', first);
  assert.equal(combat.templateId, 'crab');
  assert.equal(elite.templateId, 'crab');
  assert.equal(boss.templateId, 'boss_leviathan');
  assert.equal(createEncounter(1, 'boss', fixedRng)[0].templateId, 'boss_siren');
  assert.ok(combat.hp < elite.hp && elite.hp < boss.hp);
  assert.ok(combat.intent.value < elite.intent.value && elite.intent.value < boss.intent.attack);

  for (const type of ['combat', 'elite', 'boss']) {
    for (let act = 2; act <= 4; act++) {
      const [previous] = createEncounter(act - 1, type, first);
      const [current] = createEncounter(act, type, first);
      assert.ok(current.hp > previous.hp);
      assert.ok((current.intent.attack ?? current.intent.value) > (previous.intent.attack ?? previous.intent.value));
      assert.equal(current.hp, current.maxHp);
      assert.equal(current.intent, current.intents[0]);
    }
  }
  const [jelly] = createEncounter(4, 'elite', () => 0.2);
  assert.equal(jelly.intent.kind, 'multi_attack');
  assert.equal(jelly.intent.hits, ENEMY_TEMPLATES.jelly.intents[0].hits);
  assert.ok(jelly.intent.value > ENEMY_TEMPLATES.jelly.intents[0].value);
  assert.equal(boss.intent.defend, ENEMY_TEMPLATES.boss_leviathan.intents[0].defend);
});

test('encounters are reproducible and repeated templates have independent instances and unique IDs', () => {
  assert.deepEqual(createEncounter(4, 'combat', seededRng(42)), createEncounter(4, 'combat', seededRng(42)));
  const enemies = createEncounter(4, 'combat', () => 0);
  assert.ok(enemies.length > 1);
  assert.equal(new Set(enemies.map(enemy => enemy.id)).size, enemies.length);
  enemies[0].intent.value = 0;
  assert.ok(enemies[1].intent.value > 0);
  assert.ok(ENEMY_TEMPLATES.crab.intents[0].value > 0);
});

test('battle starts on turn one with a five-card hand, unique instances and a telegraphed intent', () => {
  const enemy = { id: 'crab', hp: 24, intents: [{ kind: 'attack', value: 6 }] };
  const deck = ['strike', { uid: 'card-1', id: 'strike', upgraded: true },
    { uid: 'card-1', id: 'strike' }, { id: 'shield' }, 'draw', 'repair'];
  const state = makeBattle(deepFreeze(deck), { enemies: deepFreeze([enemy]) });
  assert.equal(state.turn, 1);
  assert.equal(state.phase, 'player');
  assert.deepEqual(state.player, {
    hp: 80, maxHp: 80, shield: 0, power: 3, maxPower: 3, corruption: 0, cardsPlayedThisTurn: 0,
  });
  assert.deepEqual(state.enemies[0].intent, enemy.intents[0]);
  assert.notEqual(state.enemies[0].intent, enemy.intents[0]);
  assert.equal(state.hand.length, 5);
  assert.equal(state.drawPile.length, 1);
  const cards = [...state.hand, ...state.drawPile];
  assert.equal(new Set(cards.map(entry => entry.uid)).size, deck.length);
  assert.deepEqual(cards.filter(entry => entry.upgraded), [{ uid: 'card-1', id: 'strike', upgraded: true }]);
  assert.deepEqual([state.discardPile, state.exhaustPile, state.vfxEvents], [[], [], []]);
});

test('initial shuffle is deterministic and respects custom player stats and draw count', () => {
  const deck = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const options = { hp: 22, maxHp: 47, maxPower: 5, drawPerTurn: 2 };
  const start = seed => makeBattle(deck, { ...options, rng: seededRng(seed) });
  const state = start(42);
  assert.deepEqual(state, start(42));
  assert.notDeepEqual(state.hand, start(73).hand);
  assert.equal(state.hand.length, 2);
  assert.equal(state.player.hp, 22);
  assert.equal(state.player.maxHp, 47);
  assert.equal(state.player.power, 5);
  assert.equal(makeBattle([], { maxHp: 30 }).player.hp, 30);
});

test('boundary RNG samples still select valid enemies and preserve every card', () => {
  assert.equal(createEncounter(1, 'combat', () => 1)[0].templateId, 'giant');
  assert.equal(createEncounter(1, 'combat', () => -1)[0].templateId, 'crab');
  const deck = ['a', 'b', 'c'];
  for (const sample of [-1, 1, NaN]) {
    const state = makeBattle(deck, { rng: () => sample });
    assert.deepEqual(state.hand.map(entry => entry.id).sort(), deck);
  }
});

test('empty decks are playable and already resolved battles start in their terminal phase', () => {
  const empty = makeBattle();
  assert.deepEqual(empty.hand, []);
  assert.equal(endPlayerTurn(empty).turn, 2);
  assert.equal(endPlayerTurn(empty).phase, 'player');
  assert.equal(makeBattle([], { enemies: [] }).phase, 'victory');
  assert.equal(makeBattle([], { hp: 0 }).phase, 'defeat');
});

test('rejects invalid plays without changing gameplay state or retaining stale events', () => {
  const state = makeBattle(['unknown', 'expensive', 'strike'], {
    enemies: [{ id: 'target', hp: 20 }, { id: 'dead', hp: 0 }],
  });
  state.vfxEvents.push({ kind: 'stale' });
  const frozen = deepFreeze(state);
  const catalog = { strike, expensive: { ...strike, cost: 4 } };
  const rejected = [
    [-1, 'target', 'invalid-card'], [3, 'target', 'invalid-card'], ['0', 'target', 'invalid-card'],
    [2, 'target', 'unknown-card'], [1, 'target', 'insufficient-power'], [0, undefined, 'invalid-target'],
    [0, 'dead', 'invalid-target'], [0, 'missing', 'invalid-target'],
  ];
  for (const [index, targetId, reason] of rejected) {
    assert.equal(canPlayCard(frozen, index, targetId, catalog), false);
    const result = playCard(frozen, index, targetId, catalog);
    assert.deepEqual(result, { ok: false, reason, state: { ...frozen, vfxEvents: [] }, vfxEvents: [] });
    assert.equal(result.state.vfxEvents, result.vfxEvents);
  }
  assert.deepEqual(frozen.vfxEvents, [{ kind: 'stale' }]);
  assert.equal(canPlayCard(frozen, 0, 'target', catalog), true);
});

test('resolves upgrades through an injected function or through catalog overrides', () => {
  const state = makeBattle([{ id: 'strike', upgraded: true }], { maxPower: 1 });
  const upgraded = { cost: 0, effects: [damage(17)] };
  const def = deepFreeze({ ...strike, cost: 2, upgraded });
  const lookup = (id, isUpgraded) => {
    assert.equal(id, 'strike');
    assert.equal(isUpgraded, true);
    return { ...def, ...upgraded };
  };
  assert.equal(canPlayCard(state, 0, 'target', lookup), true);
  const next = play(state, 'strike', lookup);
  assert.equal(next.player.power, 1);
  assert.equal(next.enemies[0].hp, 83);
  assert.deepEqual(play(state, 'strike', { CARDS: { strike: def } }), next);
  assert.equal(canPlayCard(makeBattle(['strike'], { maxPower: 1 }), 0, 'target', { strike: def }), false);
});

test('play pays the exact cost and logs shield absorption, break and kill without mutating input', () => {
  const state = makeBattle(['strike', 'strike', 'strike'], {
    enemies: [{ id: 'target', hp: 10, shield: 12 }],
  });
  state.vfxEvents.push({ kind: 'stale' });
  deepFreeze(state);
  const first = play(state, 'strike', { strike });
  assert.equal(first.player.power, 2);
  assert.equal(first.player.cardsPlayedThisTurn, 1);
  assert.equal(first.enemies[0].shield, 2);
  assert.equal(first.enemies[0].hp, 10);
  assert.deepEqual(first.discardPile, [state.hand[0]]);
  assert.deepEqual(first.vfxEvents, [
    { kind: 'hit', vfx: 'pulse', targetId: 'target', amount: 10, shieldBroken: false, killed: false },
  ]);
  const second = play(first, 'strike', { strike });
  assert.equal(second.enemies[0].hp, 2);
  assert.deepEqual(second.vfxEvents, [
    { kind: 'hit', vfx: 'pulse', targetId: 'target', amount: 10, shieldBroken: true, killed: false },
  ]);
  const third = play(second, 'strike', { strike });
  assert.equal(third.player.power, 0);
  assert.equal(third.enemies[0].hp, 0);
  assert.deepEqual(third.vfxEvents, [
    { kind: 'hit', vfx: 'pulse', targetId: 'target', amount: 10, shieldBroken: false, killed: true },
  ]);
  assert.equal(third.phase, 'victory');
});

test('area attacks hit every living enemy and apply ordered status effects only to survivors', () => {
  const state = makeBattle(['wave'], {
    enemies: [{ id: 'left', hp: 5 }, { id: 'right', hp: 20 }, { id: 'dead', hp: 0 }],
  });
  const wave = card('all', [{ kind: 'damage_all', value: 5 }, { kind: 'apply_weak', value: 2 },
    { kind: 'apply_vulnerable', value: 1 }, { kind: 'apply_burn', value: 3 }], { vfx: 'sonar' });
  assert.equal(canPlayCard(state, 0, null, { wave }), true);
  const next = play(state, 'wave', { wave }, null);
  assert.deepEqual(next.enemies.map(({ hp, weak, vulnerable, burn }) => [hp, weak, vulnerable, burn]),
    [[0, 0, 0, 0], [15, 2, 1, 3], [0, 0, 0, 0]]);
  assert.deepEqual(next.vfxEvents.map(event => [event.targetId, event.vfx, event.killed]),
    [['left', 'sonar', true], ['right', 'sonar', false]]);
  assert.equal(next.phase, 'player');
});

test('multi-damage emits individual hits and stops when its target dies', () => {
  const state = makeBattle(['burst'], { enemies: [{ id: 'target', hp: 4, shield: 2 }] });
  const burst = card('enemy', [{ kind: 'multi_damage', value: 3, hits: 3 }]);
  const next = play(state, 'burst', { burst });
  assert.deepEqual(next.vfxEvents.map(event => [event.amount, event.shieldBroken, event.killed]),
    [[3, true, false], [3, false, true]]);
  assert.equal(next.phase, 'victory');
});

test('single-target statuses stack and resolve before later effects on the same card', () => {
  const state = makeBattle(['mark', 'mark'], { enemies: [{ id: 'target', hp: 100 }, { id: 'other', hp: 100 }] });
  const mark = card('enemy', [{ kind: 'apply_vulnerable', value: 2 }, { kind: 'apply_weak', value: 1 },
    { kind: 'apply_burn', value: 3 }, damage(10)]);
  const first = play(state, 'mark', { mark });
  const second = play(first, 'mark', { mark });
  assert.equal(first.vfxEvents[0].amount, 15);
  assert.equal(second.vfxEvents[0].amount, 15);
  assert.deepEqual(second.enemies.map(({ hp, weak, vulnerable, burn }) => [hp, weak, vulnerable, burn]),
    [[70, 2, 4, 6], [100, 0, 0, 0]]);
});

test('combo damage includes the current card and shield slam uses rounded shield without spending it', () => {
  const state = makeBattle(['combo', 'block', 'combo', 'ram']);
  const catalog = {
    combo: card('enemy', [{ kind: 'combo_damage', base: 4, perCard: 3 }]),
    block: card('self', [{ kind: 'shield', value: 8 }], { cost: 0 }),
    ram: card('enemy', [{ kind: 'shield_slam', mult: 1.4 }]),
  };
  const first = play(state, 'combo', catalog);
  const blocked = play(first, 'block', catalog, null);
  const second = play(blocked, 'combo', catalog);
  const final = play(second, 'ram', catalog);
  assert.equal(first.vfxEvents[0].amount, 7);
  assert.equal(second.vfxEvents[0].amount, 13);
  assert.equal(final.vfxEvents[0].amount, 11);
  assert.equal(final.player.shield, 8);
  assert.equal(final.player.cardsPlayedThisTurn, 4);
});

test('self effects can raise power above its turn baseline and clamp healing and purification', () => {
  const state = makeBattle(['charge', 'cleanse'], { maxHp: 50, hp: 48 });
  const catalog = {
    charge: card('self', [{ kind: 'gain_power', value: 2 }, { kind: 'add_corruption', value: 9 }]),
    cleanse: card('self', [{ kind: 'heal', value: 10 }, { kind: 'purify', value: 20 }]),
  };
  const first = play(state, 'charge', catalog, null);
  assert.equal(first.player.power, 4);
  assert.equal(first.player.corruption, 9);
  const second = play(first, 'cleanse', catalog, null);
  assert.equal(second.player.hp, 50);
  assert.equal(second.player.corruption, 0);
});

test('draw uses the remaining draw pile before reshuffling and cannot redraw the resolving card', () => {
  const state = makeBattle(['reserve', 'recycle', 'spent'], { drawPerTurn: 2 });
  const catalog = {
    spent: card('self', []),
    recycle: card('self', [{ kind: 'draw', value: 4 }]),
  };
  const first = play(state, 'spent', catalog, null);
  const second = play(deepFreeze(first), 'recycle', catalog, null);
  assert.deepEqual(second.hand.map(entry => entry.id), ['reserve', 'spent']);
  assert.deepEqual(second.drawPile, []);
  assert.deepEqual(second.discardPile.map(entry => entry.id), ['recycle']);
});

test('a card that reshuffles the discard pile uses the RNG supplied to playCard', () => {
  const catalog = {
    first: card('self', []),
    second: card('self', []),
    draw: card('self', [{ kind: 'draw', value: 2 }]),
  };
  const start = makeBattle(['draw', 'second', 'first']);
  const first = play(start, 'first', catalog);
  const second = play(first, 'second', catalog);
  assert.deepEqual(play(second, 'draw', catalog, null, () => 0).hand.map(entry => entry.id), ['first', 'second']);
  assert.deepEqual(play(second, 'draw', catalog, null, fixedRng).hand.map(entry => entry.id), ['second', 'first']);
});

test('exhausted cards stay out of the draw cycle across turns', () => {
  const state = makeBattle(['normal', 'exhaust']);
  const catalog = { exhaust: card('self', [{ kind: 'draw', value: 1 }], { exhaust: true }) };
  const next = play(state, 'exhaust', catalog, null);
  assert.deepEqual(next.exhaustPile, [state.hand[0]]);
  assert.deepEqual(next.discardPile, []);
  const later = endPlayerTurn(endPlayerTurn(next, fixedRng), fixedRng);
  assert.deepEqual(later.hand.map(entry => entry.id), ['normal']);
  assert.deepEqual(later.exhaustPile, next.exhaustPile);
});

test('corruption boosts at 50, stays boosted at 99 and stacks with vulnerability', () => {
  const state = makeBattle(['test'], { enemies: [{ id: 'target', hp: 200 }] });
  const effects = [damage(20), { kind: 'add_corruption', value: 49 }, damage(20),
    { kind: 'add_corruption', value: 1 }, damage(10), { kind: 'apply_vulnerable', value: 1 }, damage(20),
    { kind: 'add_corruption', value: 49 }, damage(20), { kind: 'purify', value: 50 }, damage(20)];
  const next = play(state, 'test', { test: card('enemy', effects) });
  assert.equal(next.player.corruption, 49);
  assert.equal(next.player.hp, 80);
  assert.deepEqual(next.vfxEvents.map(event => event.amount), [20, 20, 14, 41, 41, 30]);
});

test('backlash triggers at 100, bypasses shields and immediately removes the attack bonus', () => {
  const state = makeBattle(['abyss']);
  const abyss = card('enemy', [{ kind: 'shield', value: 30 }, { kind: 'add_corruption', value: 99 }, damage(20),
    { kind: 'add_corruption', value: 1 }, damage(20)]);
  const next = play(state, 'abyss', { abyss });
  assert.equal(next.player.hp, 68);
  assert.equal(next.player.shield, 30);
  assert.equal(next.player.corruption, 30);
  assert.deepEqual(next.vfxEvents.map(({ kind, amount }) => [kind, amount]),
    [['hit', 27], ['backlash', 12], ['hit', 20]]);
});

test('fatal backlash defeats the player even if the card also kills the last enemy', () => {
  const state = makeBattle(['abyss'], { hp: 12, enemies: [{ id: 'target', hp: 5 }] });
  const abyss = card('enemy', [damage(5), { kind: 'add_corruption', value: 110 }]);
  const next = play(state, 'abyss', { abyss });
  assert.equal(next.player.hp, 0);
  assert.equal(next.player.corruption, 30);
  assert.equal(next.phase, 'defeat');
  assert.deepEqual(next.vfxEvents.at(-1), { kind: 'backlash', amount: 12 });
});

test('end turn ticks burn before enemy actions and resolves every intent kind in order', () => {
  const state = makeBattle(['block', 'unused'], { enemies: [
    { id: 'dead', hp: 0, burn: 1, intent: { kind: 'attack', value: 100 } },
    { id: 'doomed', hp: 3, burn: 3, intent: { kind: 'attack', value: 100 } },
    { id: 'guard', hp: 20, shield: 6, burn: 4, intent: { kind: 'defend', value: 5 } },
    { id: 'attacker', hp: 20, weak: 2, vulnerable: 2, intent: { kind: 'attack', value: 9 } },
    { id: 'striker', hp: 20, weak: 1, intent: { kind: 'multi_attack', value: 3, hits: 3 } },
    { id: 'hybrid', hp: 20, weak: 1, intent: { kind: 'attack_defend', attack: 8, defend: 4 } },
    { id: 'jammer', hp: 20, weak: 1, intent: { kind: 'corrupt', attack: 5, corruption: 20 } },
  ] });
  const block = card('self', [{ kind: 'shield', value: 10 }, { kind: 'gain_power', value: 5 },
    { kind: 'add_corruption', value: 7 }]);
  const ready = play(state, 'block', { block }, null);
  ready.vfxEvents.push({ kind: 'stale' });
  const end = endPlayerTurn(deepFreeze(ready), fixedRng);
  assert.deepEqual(end.vfxEvents, [
    { kind: 'hit', vfx: 'acid', targetId: 'doomed', amount: 3, shieldBroken: false, killed: true },
    { kind: 'hit', vfx: 'acid', targetId: 'guard', amount: 4, shieldBroken: false, killed: false },
    { kind: 'enemy_action', enemyId: 'guard', intentKind: 'defend', amount: 5 },
    { kind: 'enemy_action', enemyId: 'attacker', intentKind: 'attack', amount: 7 },
    { kind: 'enemy_action', enemyId: 'striker', intentKind: 'multi_attack', amount: 6 },
    { kind: 'enemy_action', enemyId: 'hybrid', intentKind: 'attack_defend', amount: 6 },
    { kind: 'enemy_action', enemyId: 'jammer', intentKind: 'corrupt', amount: 4 },
  ]);
  assert.equal(end.enemies[2].shield, 7);
  assert.equal(end.enemies[2].burn, 0);
  assert.equal(end.enemies[3].weak, 1);
  assert.equal(end.enemies[3].vulnerable, 1);
  assert.equal(end.enemies[4].weak, 0);
  assert.equal(end.enemies[5].shield, 4);
  assert.equal(end.phase, 'player');
  assert.equal(end.turn, 2);
  assert.deepEqual(end.player, {
    hp: 67, maxHp: 80, shield: 0, power: 3, maxPower: 3, corruption: 27, cardsPlayedThisTurn: 0,
  });
  assert.deepEqual(end.hand.map(entry => entry.id), ['unused', 'block']);
  assert.deepEqual(ready.vfxEvents, [{ kind: 'stale' }]);
});

test('end turn uses the injected shuffle when redealing, even with leftover cards in the draw pile', () => {
  const start = deepFreeze(makeBattle(['a', 'b', 'c', 'd'], { drawPerTurn: 3 }));
  const first = endPlayerTurn(start, () => 0);
  const second = endPlayerTurn(start, fixedRng);
  assert.deepEqual(first.hand.map(entry => entry.id), ['a', 'd', 'b']);
  assert.deepEqual(second.hand.map(entry => entry.id), ['a', 'b', 'c']);
  assert.deepEqual(first.discardPile, []);
  assert.deepEqual(first.drawPile.map(entry => entry.id), ['c']);
});

test('cycles telegraphed intents from the supplied index and expires weak and vulnerable', () => {
  const intents = [{ kind: 'defend', value: 2 }, { kind: 'attack', value: 8 }];
  const start = makeBattle([], { enemies: [{ id: 'target', hp: 10, intents, intentIndex: 1, weak: 1, vulnerable: 1 }] });
  assert.deepEqual(start.enemies[0].intent, intents[1]);
  const first = endPlayerTurn(start, fixedRng);
  assert.equal(first.player.hp, 74);
  assert.equal(first.enemies[0].intentIndex, 0);
  assert.equal(first.enemies[0].weak, 0);
  assert.equal(first.enemies[0].vulnerable, 0);
  const second = endPlayerTurn(first, fixedRng);
  assert.equal(second.player.hp, 74);
  assert.equal(second.enemies[0].shield, 2);
  assert.deepEqual(second.enemies[0].intent, intents[1]);
  const third = endPlayerTurn(second, fixedRng);
  assert.equal(third.player.hp, 66);
  assert.equal(third.enemies[0].shield, 2);
  assert.equal(third.enemies[0].intentIndex, 0);
});

test('remaining player shield expires at the start of the next turn', () => {
  const start = makeBattle(['guard'], { enemies: [{ id: 'target', hp: 10, intent: { kind: 'attack', value: 2 } }] });
  const guard = card('self', [{ kind: 'shield', value: 10 }]);
  const next = endPlayerTurn(play(start, 'guard', { guard }, null), fixedRng);
  assert.equal(next.player.hp, 80);
  assert.equal(next.player.shield, 0);
  assert.equal(endPlayerTurn(next, fixedRng).player.hp, 78);
});

test('enemy corruption can trigger backlash after its shield-absorbed attack', () => {
  const start = makeBattle(['risk'], { hp: 13,
    enemies: [{ id: 'target', hp: 10, intent: { kind: 'corrupt', attack: 5, corruption: 20 } }],
  });
  const risk = card('self', [{ kind: 'shield', value: 10 }, { kind: 'add_corruption', value: 80 }]);
  const next = endPlayerTurn(play(start, 'risk', { risk }, null), fixedRng);
  assert.equal(next.player.hp, 1);
  assert.equal(next.player.corruption, 30);
  assert.deepEqual(next.vfxEvents, [
    { kind: 'enemy_action', enemyId: 'target', intentKind: 'corrupt', amount: 5 },
    { kind: 'backlash', amount: 12 },
  ]);
  assert.equal(next.phase, 'player');
});

test('lethal enemy damage prevents later enemy actions and opening another turn', () => {
  const start = makeBattle(['strike'], { hp: 5, enemies: [
    { id: 'target', hp: 10, intent: { kind: 'attack', value: 5 } },
    { id: 'later', hp: 10, intent: { kind: 'defend', value: 9 } },
  ] });
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.player.hp, 0);
  assert.equal(next.phase, 'defeat');
  assert.equal(next.turn, 1);
  assert.equal(next.enemies[1].shield, 0);
  assert.deepEqual(next.hand, []);
  assert.deepEqual(next.discardPile, start.hand);
  assert.deepEqual(next.vfxEvents, [{ kind: 'enemy_action', enemyId: 'target', intentKind: 'attack', amount: 5 }]);
});

test('lethal burn wins before a final enemy can attack and terminal calls clear visual events only', () => {
  const start = makeBattle(['strike'], { hp: 1, enemies: [
    { id: 'target', hp: 4, shield: 1, burn: 5, intent: { kind: 'attack', value: 10 } },
  ] });
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.phase, 'victory');
  assert.equal(next.turn, 1);
  assert.equal(next.player.hp, 1);
  assert.deepEqual(next.vfxEvents, [
    { kind: 'hit', vfx: 'acid', targetId: 'target', amount: 5, shieldBroken: true, killed: true },
  ]);
  assert.equal(canPlayCard(next, 0, 'target', { strike }), false);
  const rejected = playCard(next, 0, 'target', { strike });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'battle-ended');
  assert.deepEqual(rejected.state, { ...next, vfxEvents: [] });
  assert.deepEqual(endPlayerTurn(next, fixedRng), rejected.state);
});
