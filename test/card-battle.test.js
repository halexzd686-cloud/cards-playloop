'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const Battle = require('../src/card-battle.js');

const {
  ENEMY_TEMPLATES, ELITE_TEMPLATES, BOSS_TEMPLATES, createEncounter, createBattleState, canPlayCard, playCard, endPlayerTurn,
  getEffectiveCardCost, VIRTUE_NODES, activateVirtue, DICE_CATALOG, playDie, rerollDie,
} = Battle;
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

function encounterEnemy(templateId) {
  const isBoss = templateId.startsWith('boss_');
  const pool = Object.keys(ENEMY_TEMPLATES).filter(id => id.startsWith('boss_') === isBoss);
  return createEncounter(1, isBoss ? 'boss' : 'combat', () => (pool.indexOf(templateId) + 0.5) / pool.length)[0];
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
  context.AbyssCards.getCardDef = () => ({ endTurnSelfDamage: 4 });
  assert.equal(browser.endPlayerTurn(state, fixedRng).player.hp, 76);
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
    charge: ['value'], heavy_attack: ['value'],
  };
  const traits = {
    crab: 'carapace', jelly: 'bio_toxin', eel: 'shock_leak', aegis: 'thorns', splitter: 'mitosis',
    jammer: 'signal_jam', phantom: 'phase_shift', giant: 'abyss_charge',
    boss_leviathan: 'leviathan_maw', boss_siren: 'siren_chorus',
  };
  const kinds = new Set();
  assert.deepEqual(Object.keys(ENEMY_TEMPLATES).sort(), Object.keys(expected).sort());
  for (const [id, [name, filename]] of Object.entries(expected)) {
    const template = ENEMY_TEMPLATES[id];
    assert.equal(template.name, name);
    assert.equal(template.sprite, `art/sprite/${filename}`);
    assert.ok(existsSync(join(__dirname, '../public', template.sprite)));
    assert.ok(template.hp > 0);
    assert.equal(template.trait.id, traits[id]);
    assert.ok(template.trait.name && template.trait.icon && template.trait.desc);
    const { trait, phase, hasSplit, charged, isBoss } = encounterEnemy(id);
    assert.deepEqual(trait, template.trait);
    assert.notEqual(trait, template.trait);
    assert.deepEqual([phase, hasSplit, charged, isBoss], [1, false, false, id.startsWith('boss_')]);
    assert.ok(template.intents.length >= 2);
    for (const { kind, ...values } of template.intents) {
      kinds.add(kind);
      assert.deepEqual(Object.keys(values).sort(), [...intentFields[kind]].sort());
      if (kind === 'charge') assert.equal(values.value, 0);
      else assert.ok(Object.values(values).every(value => Number.isInteger(value) && value > 0));
    }
  }
  assert.deepEqual([...kinds].sort(), Object.keys(intentFields).sort());
});

test('normal encounters use the HP, attack and enemy count for each act', () => {
  const [combat] = createEncounter(undefined, undefined, () => 0);
  assert.equal(combat.templateId, 'crab');

  const normalTemplates = Object.entries(ENEMY_TEMPLATES).filter(([, template]) => !template.isBoss);
  for (const [act, count, hpScale, damageScale] of [
    [1, 1, 1, 1], [2, 2, 1.45, 1.25], [3, 2, 2.05, 1.5], [4, 3, 2.65, 1.75], [5, 3, 3.25, 2.0],
  ]) {
    for (const [index, [id, template]] of normalTemplates.entries()) {
      const enemies = createEncounter(act, 'combat', () => (index + 0.5) / normalTemplates.length);
      assert.equal(enemies.length, count);
      const hp = Math.round(template.hp * hpScale);
      for (const enemy of enemies) {
        assert.deepEqual([enemy.templateId, enemy.act, enemy.hp, enemy.maxHp], [id, act, hp, hp]);
        assert.equal(enemy.intent, enemy.intents[0]);
        const expectedIntents = template.intents.map(intent => {
          if (intent.kind === 'defend') return intent;
          const field = 'attack' in intent ? 'attack' : 'value';
          return { ...intent, [field]: Math.round(intent[field] * damageScale) };
        });
        assert.deepEqual(enemy.intents, expectedIntents);
      }
    }
  }
});

test('encounter armor applies to each enemy and survives battle initialization', () => {
  for (const [act, combat, elite, boss] of [
    [1, 0, 0, 0], [2, 0, 0, 0], [3, 6, 16, 30], [4, 10, 22, 36], [5, 12, 26, 44],
  ]) {
    for (const [type, shield] of Object.entries({ combat, elite, boss })) {
      const enemies = createEncounter(act, type, fixedRng);
      const state = makeBattle([], { enemies });
      for (const [index, enemy] of enemies.entries()) {
        assert.deepEqual([enemy.act, enemy.shield, state.enemies[index].shield], [act, shield, shield]);
      }
    }
  }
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
    vulnerable: 0, weak: 0, rerolls: 1, turrets: 0, thorns: 0,
    virtues: {
      pure_prism: { ready: true, usedThisTurn: 0 },
      resonant_surge: { ready: false, usedThisTurn: 0 },
      critical_nova: { ready: false, usedThisTurn: 0 },
    },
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

test('turret deployment caps stacks at twelve and shield scales with the capped count', () => {
  const deploy = card('self', [{ kind: 'gain_turrets', value: 7 }, { kind: 'shield_per_turret', value: 2 }]);
  const start = makeBattle(['deploy', 'deploy']);
  delete start.player.turrets;
  const first = play(deepFreeze(start), 'deploy', { deploy });
  const second = play(deepFreeze(first), 'deploy', { deploy });
  assert.deepEqual([first.player.turrets, first.player.shield], [7, 14]);
  assert.deepEqual(first.vfxEvents, [{ kind: 'turret_deploy', amount: 7, total: 7 }]);
  assert.deepEqual([second.player.turrets, second.player.shield], [12, 38]);
  assert.deepEqual(second.vfxEvents, [{ kind: 'turret_deploy', amount: 7, total: 12 }]);
});

test('salvo keeps its target through armor and retargets living enemies after a kill', () => {
  const start = makeBattle(['salvo'], { enemies: [
    { id: 'target', hp: 4, shield: 3 }, { id: 'reserve', hp: 10 }, { id: 'fallback', hp: 10 },
  ] });
  start.player.turrets = 3;
  const salvo = card('enemy', [{ kind: 'turret_salvo' }]);
  let rolls = 0;
  const next = play(deepFreeze(start), 'salvo', { salvo }, 'target', () => {
    rolls++;
    return 0.99;
  });
  assert.equal(rolls, 1);
  assert.equal(next.player.turrets, 3);
  assert.deepEqual(next.enemies.map(({ hp, shield }) => [hp, shield]), [[0, 0], [10, 0], [6, 0]]);
  assert.deepEqual(next.vfxEvents.map(event => event.targetId ?? event.kind), ['target', 'target', 'fallback', 'turret_fire']);
  assert.deepEqual(next.vfxEvents.at(-1), { kind: 'turret_fire', shots: 3, damage: 4 });
});

test('salvo without an enemy target rolls each shot and reports only the shots fired', () => {
  const start = makeBattle(['salvo'], { enemies: [{ id: 'left', hp: 5 }, { id: 'right', hp: 5 }] });
  const salvo = card('all', [{ kind: 'turret_salvo', value: 5 }, { kind: 'shield_per_turret', value: 2 }]);
  const empty = play(start, 'salvo', { salvo });
  assert.equal(empty.player.shield, 0);
  assert.deepEqual(empty.vfxEvents, []);

  start.player.turrets = 4;
  const samples = [0.99, 0];
  const next = play(start, 'salvo', { salvo }, null, () => samples.shift());
  assert.deepEqual(samples, []);
  assert.equal(next.phase, 'victory');
  assert.deepEqual(next.vfxEvents, [
    { kind: 'hit', vfx: 'laser', targetId: 'right', amount: 5, shieldBroken: false, killed: true },
    { kind: 'hit', vfx: 'laser', targetId: 'left', amount: 5, shieldBroken: false, killed: true },
    { kind: 'turret_fire', shots: 2, damage: 5 },
  ]);
});

test('salvo respects the boss phase transition and the shield it grants between shots', () => {
  const boss = encounterEnemy('boss_leviathan');
  const start = makeBattle(['salvo'], { enemies: [{ ...boss, hp: 55 }] });
  start.player.turrets = 2;
  const salvo = card('enemy', [{ kind: 'turret_salvo', value: 10 }]);
  const next = play(start, 'salvo', { salvo }, boss.id);
  const [enemy] = next.enemies;
  assert.deepEqual([enemy.phase, enemy.hp, enemy.shield], [2, Math.floor(boss.maxHp / 2), 6]);
  assert.deepEqual(next.vfxEvents.map(({ kind }) => kind), ['hit', 'boss_phase2', 'hit', 'turret_fire']);
});

test('automatic turrets fire after hand status effects and before surviving enemies act', () => {
  const intent = { kind: 'attack', value: 7 };
  const start = makeBattle(['deploy', 'hazard'], { enemies: [
    { id: 'attacker', hp: 10, intent, shield: 2 }, { id: 'fragile', hp: 3, intent },
  ] });
  const deploy = card('self', [{ kind: 'gain_turrets', value: 2 }]);
  const ready = play(start, 'deploy', { deploy });
  const next = endPlayerTurn(deepFreeze(ready), fixedRng, id => id === 'hazard' ? { endTurnSelfDamage: 1 } : null);
  assert.equal(next.turn, 2);
  assert.equal(next.player.hp, 72);
  assert.equal(next.player.turrets, 2);
  assert.deepEqual(next.enemies.map(({ hp, shield }) => [hp, shield]), [[9, 0], [0, 0]]);
  assert.deepEqual(next.vfxEvents, [
    { kind: 'status_trigger', cardId: 'hazard', effect: 'damage', amount: 1 },
    { kind: 'hit', vfx: 'laser', targetId: 'fragile', amount: 3, shieldBroken: false, killed: true },
    { kind: 'hit', vfx: 'laser', targetId: 'attacker', amount: 3, shieldBroken: true, killed: false },
    { kind: 'turret_fire', shots: 2, damage: 3, auto: true },
    { kind: 'enemy_action', enemyId: 'attacker', intentKind: 'attack', amount: 7 },
  ]);
  const final = endPlayerTurn(next, fixedRng);
  assert.equal(final.enemies[0].hp, 3);
});

test('automatic turrets stop once all enemies die and discard the hand before victory', () => {
  const start = makeBattle(['strike'], { enemies: [{ id: 'target', hp: 3, intent: { kind: 'attack', value: 7 } }] });
  start.player.turrets = 3;
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.phase, 'victory');
  assert.equal(next.player.hp, 80);
  assert.deepEqual(next.hand, []);
  assert.deepEqual(next.discardPile, start.hand);
  assert.deepEqual(next.vfxEvents.map(({ kind }) => kind), ['hit', 'turret_fire']);
  assert.deepEqual(next.vfxEvents.at(-1), { kind: 'turret_fire', shots: 1, damage: 3, auto: true });
});

test('thorns stack and counter positive attacks once per action through player and enemy shield', () => {
  const start = makeBattle(['barbs', 'barbs'], { enemies: [
    { id: 'multi', hp: 20, shield: 3, intent: { kind: 'multi_attack', value: 2, hits: 3 } },
    { id: 'fragile', hp: 2, intent: { kind: 'attack', value: 2 } },
    { id: 'defender', hp: 20, intent: { kind: 'defend', value: 4 } },
    { id: 'harmless', hp: 20, intent: { kind: 'attack', value: 0 } },
  ] });
  delete start.player.thorns;
  const barbs = card('self', [{ kind: 'gain_thorns', value: 2 }, { kind: 'shield', value: 4 }]);
  const first = play(deepFreeze(start), 'barbs', { barbs });
  const ready = play(deepFreeze(first), 'barbs', { barbs });
  assert.deepEqual(first.vfxEvents, [{ kind: 'thorns_gain', amount: 2, total: 2 }]);
  assert.deepEqual(ready.vfxEvents, [{ kind: 'thorns_gain', amount: 2, total: 4 }]);
  const next = endPlayerTurn(deepFreeze(ready), fixedRng);
  assert.deepEqual([next.player.hp, next.player.thorns], [80, 4]);
  assert.deepEqual(next.enemies.map(({ hp, shield }) => [hp, shield]), [[19, 0], [0, 0], [20, 4], [20, 0]]);
  assert.deepEqual(next.vfxEvents.filter(({ kind }) => kind === 'player_thorns'), [
    { kind: 'player_thorns', enemyId: 'multi', amount: 4 }, { kind: 'player_thorns', enemyId: 'fragile', amount: 4 },
  ]);
  assert.deepEqual(next.vfxEvents.filter(({ kind }) => kind === 'hit').map(({ vfx }) => vfx), ['pulse', 'pulse']);
});

test('thorns skip an attacker already killed by the barbed hull relic', () => {
  const start = makeBattle([], { relicIds: ['relic_barbed_hull'], enemies: [
    { id: 'target', hp: 3, intent: { kind: 'attack', value: 2 } },
  ] });
  start.player.thorns = 4;
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.phase, 'victory');
  assert.equal(next.player.hp, 78);
  assert.equal(next.vfxEvents.some(({ kind }) => kind === 'player_thorns'), false);
});

test('double shield supports uncapped growth and explicit caps including zero', () => {
  const start = makeBattle(['grow', 'limit', 'clear']);
  start.player.shield = 250;
  const catalog = {
    grow: card('self', [{ kind: 'double_shield' }]),
    limit: card('self', [{ kind: 'double_shield', cap: 600 }]),
    clear: card('self', [{ kind: 'double_shield', cap: 0 }]),
  };
  const grown = play(deepFreeze(start), 'grow', catalog);
  const limited = play(grown, 'limit', catalog);
  const cleared = play(limited, 'clear', catalog);
  assert.deepEqual([grown.player.shield, limited.player.shield, cleared.player.shield], [500, 600, 0]);
});

test('per-card damage and shield count the current play and reset their scaling next turn', () => {
  const start = makeBattle(['guard', 'focus', 'sweep'], { enemies: [
    { id: 'target', hp: 100, shield: 2, vulnerable: 1 }, { id: 'other', hp: 100 }, { id: 'dead', hp: 0 },
  ] });
  const catalog = {
    guard: card('self', [{ kind: 'shield_per_card_played', base: 4, perCard: 5 }], { cost: 0 }),
    focus: card('enemy', [{ kind: 'damage_per_card_played', base: 2, perCard: 4 }]),
    sweep: card('all', [{ kind: 'damage_per_card_played' }, { kind: 'shield_per_card_played' }]),
  };
  const guarded = play(start, 'guard', catalog);
  const focused = play(guarded, 'focus', catalog);
  const swept = play(focused, 'sweep', catalog);
  assert.equal(guarded.player.shield, 9);
  assert.deepEqual(focused.enemies.map(({ hp }) => hp), [87, 100, 0]);
  assert.deepEqual(swept.enemies.map(({ hp }) => hp), [73, 91, 0]);
  assert.equal(swept.player.shield, 15);
  assert.deepEqual(swept.vfxEvents.map(({ targetId }) => targetId), ['target', 'other']);

  const next = endPlayerTurn(swept, fixedRng);
  const sweptAgain = play(next, 'sweep', catalog);
  assert.equal(sweptAgain.player.cardsPlayedThisTurn, 1);
  assert.equal(sweptAgain.player.shield, 2);
  assert.deepEqual(sweptAgain.enemies.map(({ hp }) => hp), [70, 88, 0]);
});

test('set corruption rounds and clamps values while arming the Noah virtues it crosses', () => {
  for (const [previous, value, expected, armed] of [
    [23, -4, 0, ['pure_prism']],
    [23, 0.49, 0, ['pure_prism']],
    [0, 49.49, 49, []],
    [49, 49.5, 50, ['resonant_surge']],
    [50, 79.5, 80, ['critical_nova']],
    [0, 120, 95, ['resonant_surge', 'critical_nova']],
    [95, 50, 50, []],
    [80, 80, 80, []],
  ]) {
    const start = makeBattle(['precision']);
    start.player.corruption = previous;
    for (const virtue of Object.values(start.player.virtues)) virtue.ready = false;
    const precision = card('self', [{ kind: 'set_corruption', value }]);
    const next = play(deepFreeze(start), 'precision', { precision });
    assert.equal(next.player.corruption, expected);
    assert.equal(next.player.hp, 80);
    assert.deepEqual(next.vfxEvents, armed.map(virtueId => ({ kind: 'virtue_armed', virtueId })));
    assert.deepEqual(Object.keys(next.player.virtues).filter(id => next.player.virtues[id].ready), armed);
  }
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
  assert.deepEqual(next.vfxEvents.map(event => event.amount ?? event.virtueId),
    [20, 20, 'resonant_surge', 14, 41, 'critical_nova', 41, 30]);
});

test('backlash triggers at 100, bypasses shields and immediately removes the attack bonus', () => {
  const state = makeBattle(['abyss']);
  const abyss = card('enemy', [{ kind: 'shield', value: 30 }, { kind: 'add_corruption', value: 99 }, damage(20),
    { kind: 'add_corruption', value: 1 }, damage(20)]);
  const next = play(state, 'abyss', { abyss });
  assert.equal(next.player.hp, 68);
  assert.equal(next.player.shield, 30);
  assert.equal(next.player.corruption, 30);
  assert.deepEqual(next.vfxEvents.map(({ kind, amount, virtueId }) => [kind, amount ?? virtueId]), [
    ['virtue_armed', 'resonant_surge'], ['virtue_armed', 'critical_nova'], ['hit', 27], ['backlash', 12], ['hit', 20],
  ]);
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
    vulnerable: 0, weak: 0, rerolls: 1, turrets: 0, thorns: 0,
    virtues: ready.player.virtues,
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

test('effective cost floors and clamps prices and only uses finite resonant costs at 50 or higher', () => {
  const state = corruption => ({ player: { corruption } });
  const def = { cost: 3.9, resonantCost: 1.9 };
  assert.equal(getEffectiveCardCost(undefined, def), 3);
  assert.equal(getEffectiveCardCost(state(49), def), 3);
  assert.equal(getEffectiveCardCost(state(50), def), 1);
  assert.equal(getEffectiveCardCost(state(99), { ...def, resonantCost: -0.5 }), 0);
  for (const resonantCost of [Infinity, -Infinity, NaN, '1', null, undefined]) {
    assert.equal(getEffectiveCardCost(state(50), { ...def, resonantCost }), 3);
  }
  assert.equal(getEffectiveCardCost(state(0), { cost: -3 }), 0);
  assert.equal(getEffectiveCardCost(), 0);
});

test('card validation and payment use the cost before any of the card effects resolve', () => {
  const catalog = {
    charge: card('self', [{ kind: 'add_corruption', value: 50 }], { cost: 0 }),
    discharge: card('self', [{ kind: 'purify', value: 50 }], { cost: 3, resonantCost: 2.9 }),
  };
  const start = makeBattle(['discharge', 'charge'], { maxPower: 2 });
  assert.equal(canPlayCard(start, 1, null, catalog), false);
  assert.equal(playCard(start, 1, null, catalog).reason, 'insufficient-power');
  const charged = play(start, 'charge', catalog);
  assert.equal(canPlayCard(charged, 0, null, catalog), true);
  const discharged = play(deepFreeze(charged), 'discharge', catalog);
  assert.equal(discharged.player.corruption, 0);
  assert.equal(discharged.player.power, 0);
});

test('consuming corruption hits all living enemies using pre-consumption resonance', () => {
  const burst = card('all', [{ kind: 'consume_corruption_damage_all', perTen: 3 },
    { kind: 'damage_all', value: 4 }], { vfx: 'abyss' });
  const start = makeBattle(['burst'], { enemies: [
    { id: 'guard', hp: 50, shield: 5, vulnerable: 1 },
    { id: 'other', hp: 20 },
    { id: 'dead', hp: 0 },
  ] });
  start.player.corruption = 59;
  start.player.virtues.pure_prism.ready = false;
  const end = play(deepFreeze(start), 'burst', { burst });
  assert.equal(end.player.corruption, 0);
  assert.equal(end.player.virtues.pure_prism.ready, true);
  assert.deepEqual(end.enemies.map(({ hp }) => hp), [19, 0, 0]);
  assert.deepEqual(end.vfxEvents, [
    { kind: 'hit', vfx: 'abyss', targetId: 'guard', amount: 30, shieldBroken: true, killed: false },
    { kind: 'hit', vfx: 'abyss', targetId: 'other', amount: 20, shieldBroken: false, killed: true },
    { kind: 'virtue_armed', virtueId: 'pure_prism' },
    { kind: 'hit', vfx: 'abyss', targetId: 'guard', amount: 6, shieldBroken: false, killed: false },
  ]);
});

test('consuming corruption below resonance uses unboosted damage and skips zero-damage hits', () => {
  const burst = card('all', [{ kind: 'consume_corruption_damage_all', perTen: 3 }]);
  for (const [corruption, hitAmounts] of [[0, []], [9, []], [49, [12]]]) {
    const start = makeBattle(['burst']);
    start.player.corruption = corruption;
    const end = play(start, 'burst', { burst });
    assert.equal(end.player.corruption, 0);
    assert.deepEqual(end.vfxEvents.filter(({ kind }) => kind === 'hit').map(({ amount }) => amount), hitAmounts);
    assert.equal(end.vfxEvents.some(({ kind }) => kind === 'virtue_armed'), corruption > 0);
  }
});

test('purify-to-shield awards shield per full ten actually purified and can arm Pure Prism', () => {
  const cleanse = card('self', [{ kind: 'purify_to_shield', purify: 30, shieldPerTen: 4 }]);
  for (const [corruption, remaining, gained] of [[37, 7, 12], [19, 0, 4], [9, 0, 0], [0, 0, 0]]) {
    const start = makeBattle(['cleanse']);
    Object.assign(start.player, { corruption, shield: 2 });
    start.player.virtues.pure_prism.ready = corruption === 0;
    const end = play(deepFreeze(start), 'cleanse', { cleanse });
    assert.equal(end.player.corruption, remaining);
    assert.equal(end.player.shield, 2 + gained);
    assert.equal(end.player.virtues.pure_prism.ready, remaining === 0);
    assert.deepEqual(end.vfxEvents, corruption > 0 && remaining === 0
      ? [{ kind: 'virtue_armed', virtueId: 'pure_prism' }] : []);
  }
});

test('conditional damage and shield select values at resolution on both sides of 50', () => {
  const conditionalDamage = { kind: 'damage_if_resonant', base: 5, resonant: 12 };
  const conditionalShield = { kind: 'shield_if_pure', base: 2, pure: 7 };
  const shift = card('enemy', [conditionalDamage, conditionalShield, { kind: 'add_corruption', value: 1 },
    conditionalDamage, conditionalShield]);
  const start = makeBattle(['shift'], { enemies: [
    { id: 'target', hp: 100, vulnerable: 1 }, { id: 'other', hp: 100 },
  ] });
  start.player.corruption = 49;
  const end = play(start, 'shift', { shift });
  assert.equal(end.player.shield, 9);
  assert.deepEqual(end.enemies.map(({ hp }) => hp), [68, 100]);
  assert.deepEqual(end.vfxEvents.map(({ kind, amount }) => [kind, amount]), [
    ['hit', 8], ['virtue_armed', undefined], ['hit', 24],
  ]);
});

test('virtue catalog exposes the three frozen nodes in order', () => {
  assert.deepEqual(VIRTUE_NODES, [
    { id: 'pure_prism', name: '纯净棱镜', threshold: 0, icon: '💎',
      desc: '侵蚀归 0% 时充能：免费获得 10 点护盾并抽 1 张牌' },
    { id: 'resonant_surge', name: '深渊放电', threshold: 50, icon: '⚡',
      desc: '跨过 50% 侵蚀线时充能：免费对全体造成 10 点伤害并回复 1 点电力' },
    { id: 'critical_nova', name: '禁忌超载', threshold: 80, icon: '🟣',
      desc: '跨过 80% 临界线时充能：免费对全体造成 18 点伤害并抽 2 张牌，自身侵蚀 +10%' },
  ]);
  assert.ok(Object.isFrozen(VIRTUE_NODES));
  assert.ok(VIRTUE_NODES.every(Object.isFrozen));
});

test('Pure Prism is free, uses the activation RNG to draw, and rejects unready or invalid activations', () => {
  const start = makeBattle(['a', 'b'], { maxPower: 0 });
  start.discardPile = start.hand;
  start.hand = [];
  start.vfxEvents.push({ kind: 'stale' });
  const result = activateVirtue(deepFreeze(start), 'pure_prism', () => 0);
  assert.equal(result.ok, true);
  assert.equal(result.state.player.shield, 10);
  assert.equal(result.state.player.power, 0);
  assert.equal(result.state.player.cardsPlayedThisTurn, 0);
  assert.deepEqual(result.state.hand.map(({ id }) => id), ['b']);
  assert.deepEqual(result.state.player.virtues.pure_prism, { ready: false, usedThisTurn: 1 });
  assert.equal(result.vfxEvents, result.state.vfxEvents);
  assert.deepEqual(result.vfxEvents, [{ kind: 'virtue_triggered', virtueId: 'pure_prism' }]);
  for (const [state, id] of [
    [result.state, 'pure_prism'], [start, 'resonant_surge'], [start, 'unknown'], [start, 'constructor'],
    [{ ...start, phase: 'defeat' }, 'pure_prism'],
  ]) {
    const rejected = activateVirtue(state, id);
    assert.deepEqual(rejected, { ok: false, state: { ...state, vfxEvents: [] }, vfxEvents: [] });
  }
  assert.deepEqual(start.player.virtues.pure_prism, { ready: true, usedThisTurn: 0 });
  assert.deepEqual(start.vfxEvents, [{ kind: 'stale' }]);
});

test('each virtue can arm and activate twice but a third crossing cannot charge it until the next turn', () => {
  for (const [id, initialCorruption, fall, rise] of [
    ['pure_prism', 0, 1, 1],
    ['resonant_surge', 50, 1, 1],
    ['critical_nova', 80, 11, 1],
  ]) {
    const down = { kind: 'purify', value: fall };
    const up = { kind: 'add_corruption', value: rise };
    const catalog = {
      setup: card('self', [{ ...up, value: initialCorruption }], { cost: 0 }),
      cross: card('self', id === 'pure_prism' ? [up, down] : [down, up], { cost: 0 }),
    };
    const start = makeBattle(['setup', 'cross', 'cross'], { enemies: [{ id: 'target', hp: 200 }] });
    let state = play(start, 'setup', catalog);
    for (let use = 1; use <= 2; use++) {
      const result = activateVirtue(deepFreeze(state), id);
      assert.equal(result.ok, true, id);
      assert.deepEqual(result.state.player.virtues[id], { ready: false, usedThisTurn: use });
      state = play(result.state, 'cross', catalog);
      assert.deepEqual(state.player.virtues[id], { ready: use === 1, usedThisTurn: use });
      assert.deepEqual(state.vfxEvents, use === 1 ? [{ kind: 'virtue_armed', virtueId: id }] : []);
    }
    assert.equal(activateVirtue(state, id).ok, false);
    const nextTurn = endPlayerTurn(state, fixedRng);
    assert.deepEqual(nextTurn.player.virtues[id], { ready: true, usedThisTurn: 0 });
  }
});

test('Resonant Surge hits living enemies and grants power even when it wins the battle', () => {
  const charge = card('self', [{ kind: 'add_corruption', value: 50 }], { cost: 0 });
  const start = makeBattle(['charge'], { maxPower: 0, enemies: [
    { id: 'left', hp: 14 }, { id: 'right', hp: 12, shield: 4, vulnerable: 1 }, { id: 'dead', hp: 0 },
  ] });
  const charged = play(start, 'charge', { charge });
  assert.deepEqual(charged.vfxEvents, [{ kind: 'virtue_armed', virtueId: 'resonant_surge' }]);
  const result = activateVirtue(deepFreeze(charged), 'resonant_surge');
  assert.equal(result.ok, true);
  assert.equal(result.state.player.power, 1);
  assert.equal(result.state.player.cardsPlayedThisTurn, 1);
  assert.equal(result.state.phase, 'victory');
  assert.deepEqual(result.vfxEvents, [
    { kind: 'hit', vfx: 'abyss', targetId: 'left', amount: 14, shieldBroken: false, killed: true },
    { kind: 'hit', vfx: 'abyss', targetId: 'right', amount: 20, shieldBroken: true, killed: true },
    { kind: 'virtue_triggered', virtueId: 'resonant_surge' },
  ]);
});

test('Critical Nova draws two, re-arms on its own threshold crossing, and loses to fatal backlash', () => {
  const setup = card('self', [{ kind: 'add_corruption', value: 80 }, { kind: 'purify', value: 10 },
    { kind: 'shield', value: 25 }], { cost: 0 });
  const rise = card('self', [{ kind: 'add_corruption', value: 10 }], { cost: 0 });
  const start = makeBattle(['reserve', 'reserve', 'rise', 'setup'], {
    hp: 12, maxPower: 0, drawPerTurn: 1, enemies: [{ id: 'target', hp: 48 }],
  });
  const charged = play(start, 'setup', { setup });
  assert.equal(charged.player.corruption, 70);
  assert.deepEqual(charged.vfxEvents, [
    { kind: 'virtue_armed', virtueId: 'resonant_surge' }, { kind: 'virtue_armed', virtueId: 'critical_nova' },
  ]);
  const first = activateVirtue(deepFreeze(charged), 'critical_nova', fixedRng);
  assert.equal(first.ok, true);
  assert.deepEqual(first.state.hand.map(({ id }) => id), ['rise', 'reserve']);
  assert.equal(first.state.player.corruption, 80);
  assert.equal(first.state.enemies[0].hp, 24);
  assert.deepEqual(first.state.player.virtues.critical_nova, { ready: true, usedThisTurn: 1 });
  assert.deepEqual(first.vfxEvents.slice(1), [
    { kind: 'virtue_armed', virtueId: 'critical_nova' }, { kind: 'virtue_triggered', virtueId: 'critical_nova' },
  ]);
  const nearBacklash = play(first.state, 'rise', { rise });
  const second = activateVirtue(deepFreeze(nearBacklash), 'critical_nova', fixedRng);
  assert.equal(second.ok, true);
  assert.equal(second.state.player.corruption, 30);
  assert.equal(second.state.player.shield, 25);
  assert.equal(second.state.player.hp, 0);
  assert.equal(second.state.enemies[0].hp, 0);
  assert.equal(second.state.phase, 'defeat');
  assert.deepEqual(second.state.player.virtues.critical_nova, { ready: false, usedThisTurn: 2 });
  assert.deepEqual(second.vfxEvents, [
    { kind: 'hit', vfx: 'abyss', targetId: 'target', amount: 24, shieldBroken: false, killed: true },
    { kind: 'backlash', amount: 12 },
    { kind: 'virtue_triggered', virtueId: 'critical_nova' },
  ]);
});

test('turn start checks each threshold after enemy corruption and resets all virtue use counts', () => {
  for (const [corruption, readyIds] of [
    [0, ['pure_prism']], [49, []], [50, ['resonant_surge']], [79, ['resonant_surge']],
    [80, ['resonant_surge', 'critical_nova']],
  ]) {
    const start = makeBattle([], { enemies: [{ hp: 100, intent: { kind: 'corrupt', attack: 0, corruption } }] });
    for (const node of Object.values(start.player.virtues)) Object.assign(node, { ready: false, usedThisTurn: 2 });
    const end = endPlayerTurn(deepFreeze(start), fixedRng);
    assert.equal(end.player.corruption, corruption);
    assert.deepEqual(end.player.virtues, Object.fromEntries(VIRTUE_NODES.map(({ id }) => [
      id, { ready: readyIds.includes(id), usedThisTurn: 0 },
    ])));
    assert.deepEqual(end.vfxEvents.map(({ kind }) => kind), ['enemy_action']);
  }
});

test('dice catalog contains both dice with ordered faces and frozen metadata and effects', () => {
  assert.deepEqual(Object.keys(DICE_CATALOG), ['prism_die', 'abyss_die']);
  assert.ok(Object.isFrozen(DICE_CATALOG));
  const expected = {
    prism_die: ['净海棱镜骰', '#54e8ff', [
      ['purify_15', '净化 -15%', '✨', 'sonar'],
      ['shield_6', '护盾 +6', '🛡️', 'shield'],
      ['purify_shield', '净化-10% · 盾+4', '💠', 'shield'],
      ['draw_1', '抽 1 牌', '🃏', 'sonar'],
      ['heal_4', '修复 +4 HP', '💚', 'shield'],
      ['corrupt_10_power', '侵蚀+10% · 电力+1', '⚡', 'abyss'],
    ]],
    abyss_die: ['深渊过载骰', '#c084fc', [
      ['corrupt_15_dmg_8', '全体8伤 · 侵蚀+15%', '🟣', 'abyss'],
      ['corrupt_20_power', '电力+1 · 侵蚀+20%', '⚡', 'abyss'],
      ['vuln_all_1', '全体易伤1 · 侵蚀+10%', '🎯', 'sonar'],
      ['dmg_10_corrupt_10', '全体6伤 · 侵蚀+10%', '💥', 'pulse'],
      ['purify_10_dmg_5', '净化-10% · 全体5伤', '❄️', 'sonar'],
      ['corrupt_25_draw_2', '抽2牌 · 侵蚀+25%', '👁️', 'abyss'],
    ]],
  };
  for (const [id, die] of Object.entries(DICE_CATALOG)) {
    assert.equal(die.id, id);
    const faces = die.faces.map(face => {
      assert.ok(Object.isFrozen(face) && Object.isFrozen(face.effects) && face.effects.every(Object.isFrozen));
      return [face.id, face.label, face.icon, face.vfx];
    });
    assert.deepEqual([die.name, die.color, faces], expected[id]);
    assert.ok(Object.isFrozen(die) && Object.isFrozen(die.faces));
  }
});

test('both dice roll after deck shuffles and refresh with new IDs and a reroll at turn start', () => {
  const initialRolls = [0.99, 0.99, 0.99, 0.17, 0.84];
  const start = makeBattle(['a', 'b', 'c', 'd'], { drawPerTurn: 3, rng: () => initialRolls.shift() });
  assert.deepEqual(initialRolls, []);
  assert.deepEqual(start.hand.map(({ id }) => id), ['d', 'c', 'b']);
  assert.deepEqual(start.dice, [
    { instanceId: 'die_t1_0', dieId: 'prism_die', faceIndex: 1, face: DICE_CATALOG.prism_die.faces[1], used: false },
    { instanceId: 'die_t1_1', dieId: 'abyss_die', faceIndex: 5, face: DICE_CATALOG.abyss_die.faces[5], used: false },
  ]);
  assert.equal(start.player.rerolls, 1);

  const rolled = rerollDie(start, 'die_t1_1', () => 0);
  const used = playDie(rolled.state, 'die_t1_0');
  assert.equal(used.ok, true);
  assert.equal(used.state.player.rerolls, 0);
  assert.equal(used.state.dice[0].used, true);
  const turnRolls = [0, 0, 0.51, 0.34];
  const next = endPlayerTurn(deepFreeze(used.state), () => turnRolls.shift());
  assert.deepEqual(turnRolls, []);
  assert.deepEqual(next.hand.map(({ id }) => id), ['a', 'd', 'b']);
  assert.deepEqual(next.dice, [
    { instanceId: 'die_t2_0', dieId: 'prism_die', faceIndex: 3, face: DICE_CATALOG.prism_die.faces[3], used: false },
    { instanceId: 'die_t2_1', dieId: 'abyss_die', faceIndex: 2, face: DICE_CATALOG.abyss_die.faces[2], used: false },
  ]);
  assert.equal(next.player.rerolls, 1);
  assert.equal(playDie(next, 'die_t1_0').ok, false);
  assert.equal(rerollDie(next, 'die_t1_1').ok, false);
});

test('all dice faces apply their effects for free without counting as cards', () => {
  // Each face starts at 45 corruption, 78 HP, and zero power.
  const prismOutcomes = [
    { corruption: 30 },
    { shield: 6 },
    { corruption: 35, shield: 4 },
    { drawn: 1 },
    { hp: 80 },
    { corruption: 55, power: 1, armed: ['resonant_surge'] },
  ];
  const abyssOutcomes = [
    { corruption: 60, hits: [8, 12], armed: ['resonant_surge'] },
    { corruption: 65, power: 1, armed: ['resonant_surge'] },
    { corruption: 55, vulnerable: [1, 2, 0], armed: ['resonant_surge'] },
    { corruption: 55, hits: [6, 9], armed: ['resonant_surge'] },
    { corruption: 35, hits: [5, 8] },
    { corruption: 70, drawn: 2, armed: ['resonant_surge'] },
  ];
  for (const [dieIndex, outcomes] of [prismOutcomes, abyssOutcomes].entries()) {
    for (const [faceIndex, {
      corruption = 45, shield = 0, drawn = 0, hp = 78, power = 0, hits = [], vulnerable = [0, 1, 0], armed = [],
    }] of outcomes.entries()) {
      const start = makeBattle(['a', 'b'], {
        maxPower: 0, hp: 78, drawPerTurn: 0, rng: () => (faceIndex + 0.5) / 6,
        enemies: [{ id: 'left', hp: 100 }, { id: 'right', hp: 100, vulnerable: 1 }, { id: 'dead', hp: 0 }],
      });
      start.player.corruption = 45;
      start.vfxEvents = [{ kind: 'stale' }];
      const die = start.dice[dieIndex];
      const result = playDie(deepFreeze(start), die.instanceId, fixedRng);
      assert.equal(result.ok, true, die.face.id);
      const { player, dice, hand, enemies } = result.state;
      assert.deepEqual([player.corruption, player.shield, player.hp, player.power, hand.length],
        [corruption, shield, hp, power, drawn], die.face.id);
      assert.equal(player.cardsPlayedThisTurn, 0);
      assert.equal(player.rerolls, 1);
      assert.deepEqual(dice[dieIndex], { ...die, used: true });
      assert.equal(dice[1 - dieIndex].used, false);
      assert.equal(die.used, false);
      assert.equal(result.vfxEvents, result.state.vfxEvents);
      assert.deepEqual(enemies.map(enemy => enemy.vulnerable), vulnerable);
      assert.deepEqual(enemies.map(enemy => enemy.hp), [100 - (hits[0] ?? 0), 100 - (hits[1] ?? 0), 0]);
      assert.deepEqual(result.vfxEvents, [
        ...hits.map((amount, index) => ({
          kind: 'hit', vfx: die.face.vfx, targetId: enemies[index].id, amount, shieldBroken: false, killed: false,
        })),
        ...armed.map(virtueId => ({ kind: 'virtue_armed', virtueId })),
      ]);
      assert.equal(result.state.player.virtues.resonant_surge.ready, armed.length > 0);
    }
  }
});

test('playing both dice can purify to zero and use the supplied RNG for a discard reshuffle', () => {
  const rolls = [0.99, 0.99, 0.4, 0.99];
  const start = makeBattle(['a', 'b', 'c'], { rng: () => rolls.shift() });
  start.player.corruption = 10;
  start.player.virtues.pure_prism.ready = false;
  start.discardPile = start.hand;
  start.hand = [];
  const purified = playDie(deepFreeze(start), 'die_t1_0');
  assert.equal(purified.state.player.corruption, 0);
  assert.equal(purified.state.player.shield, 4);
  assert.equal(purified.state.player.virtues.pure_prism.ready, true);
  assert.deepEqual(purified.vfxEvents, [{ kind: 'virtue_armed', virtueId: 'pure_prism' }]);

  const drawn = playDie(purified.state, 'die_t1_1', () => 0);
  assert.equal(drawn.state.player.corruption, 25);
  assert.deepEqual(drawn.state.hand.map(({ id }) => id), ['c', 'a']);
  assert.deepEqual(drawn.state.dice.map(({ used }) => used), [true, true]);
  for (const id of ['die_t1_0', 'die_t1_1', 'unknown']) {
    assert.deepEqual(playDie(drawn.state, id), { ok: false, state: { ...drawn.state, vfxEvents: [] }, vfxEvents: [] });
  }
});

test('dice check critical crossing, terminal victory and fatal backlash with normal hit events', () => {
  for (const [corruption, hp, phase, nextCorruption, amount, extraEvents] of [
    [40, 12, 'victory', 55, 8, [{ kind: 'virtue_armed', virtueId: 'resonant_surge' }]],
    [70, 12, 'victory', 85, 11, [{ kind: 'virtue_armed', virtueId: 'critical_nova' }]],
    [85, 12, 'defeat', 30, 11, [{ kind: 'backlash', amount: 12 }]],
  ]) {
    const start = makeBattle([], { hp, rng: () => 0, enemies: [{ id: 'target', hp: 6, shield: 2 }] });
    Object.assign(start.player, { corruption, shield: 20 });
    const result = playDie(deepFreeze(start), 'die_t1_1');
    assert.equal(result.ok, true);
    assert.equal(result.state.phase, phase);
    assert.equal(result.state.player.corruption, nextCorruption);
    assert.equal(result.state.player.shield, 20);
    assert.deepEqual(result.vfxEvents, [
      { kind: 'hit', vfx: 'abyss', targetId: 'target', amount, shieldBroken: true, killed: true },
      ...extraEvents,
    ]);
    assert.equal(playDie(result.state, 'die_t1_0').ok, false);
    assert.equal(rerollDie(result.state, 'die_t1_0').ok, false);
  }
});

test('rerolls select a different face immutably and reject used, missing, or out-of-budget dice', () => {
  const first = deepFreeze(makeBattle([], { rng: () => 0 }));
  const rerolled = rerollDie(first, 'die_t1_0', () => 0);
  assert.equal(rerolled.ok, true);
  assert.equal(rerolled.state.player.rerolls, 0);
  assert.equal(first.player.rerolls, 1);
  assert.equal(first.dice[0].faceIndex, 0);
  assert.deepEqual(rerolled.state.dice[0], { ...first.dice[0], faceIndex: 1, face: DICE_CATALOG.prism_die.faces[1] });
  assert.deepEqual(rerolled.state.dice[1], first.dice[1]);
  const last = deepFreeze(makeBattle());
  assert.equal(rerollDie(last, 'die_t1_1', fixedRng).state.dice[1].faceIndex, 4);
  const used = playDie(first, 'die_t1_0').state;
  for (const [state, id] of [[used, 'die_t1_0'], [first, 'missing'], [rerolled.state, 'die_t1_1']]) {
    assert.deepEqual(rerollDie(state, id, () => assert.fail('rejected reroll consumed RNG')), { ok: false, state });
  }
});

test('player weakness applies to cards, dice and virtues alongside resonance and enemy vulnerability', () => {
  const start = makeBattle(['strike'], {
    rng: () => 0, enemies: [{ id: 'target', hp: 100, vulnerable: 1 }],
  });
  Object.assign(start.player, { weak: 2, corruption: 50 });
  start.player.virtues.resonant_surge.ready = true;

  const afterCard = play(deepFreeze(start), 'strike', { strike });
  const afterDie = playDie(afterCard, afterCard.dice[1].instanceId).state;
  const afterVirtue = activateVirtue(afterDie, 'resonant_surge').state;
  assert.deepEqual([afterCard, afterDie, afterVirtue].map(state => state.vfxEvents[0].amount), [15, 12, 15]);
  assert.equal(afterVirtue.enemies[0].hp, 58);
});

test('self-debuffs stack, affect every enemy attack this turn and expire at the end of enemy turns', () => {
  const risk = card('self', [
    { kind: 'self_vulnerable', value: 1 }, { kind: 'self_weak', value: 2 },
    { kind: 'self_vulnerable', value: 1 }, { kind: 'self_weak', value: 1 },
  ]);
  const start = makeBattle(['risk'], { enemies: [
    { hp: 20, intent: { kind: 'attack', value: 5 } },
    { hp: 20, intent: { kind: 'multi_attack', value: 3, hits: 2 } },
    { hp: 20, intent: { kind: 'defend', value: 4 } },
  ] });
  const played = play(start, 'risk', { risk });
  assert.deepEqual([played.player.vulnerable, played.player.weak], [2, 3]);

  const first = endPlayerTurn(deepFreeze(played), fixedRng);
  assert.deepEqual(first.vfxEvents.map(({ amount }) => amount), [8, 10, 4]);
  assert.equal(first.player.hp, 62);
  assert.deepEqual([first.player.vulnerable, first.player.weak], [1, 2]);
  const second = endPlayerTurn(first, fixedRng);
  assert.equal(second.player.hp, 44);
  const third = endPlayerTurn(second, fixedRng);
  assert.equal(third.player.hp, 33);
  assert.deepEqual([third.player.vulnerable, third.player.weak], [0, 0]);
});

test('self-damage bypasses shield and can be fatal; lose_shield removes the entire shield', () => {
  const start = makeBattle(['risk', 'drop', 'fatal'], { hp: 9 });
  start.player.shield = 20;
  const catalog = {
    risk: card('self', [{ kind: 'self_damage', value: 4 }]),
    drop: card('self', [{ kind: 'lose_shield' }]),
    fatal: card('self', [{ kind: 'shield', value: 8 }, { kind: 'self_damage', value: 10 }]),
  };
  const hurt = play(deepFreeze(start), 'risk', catalog);
  assert.deepEqual([hurt.player.hp, hurt.player.shield], [5, 20]);
  assert.deepEqual(hurt.vfxEvents, [{ kind: 'self_damage', amount: 4 }]);
  const dropped = play(hurt, 'drop', catalog);
  assert.equal(dropped.player.shield, 0);
  const defeated = play(dropped, 'fatal', catalog);
  assert.deepEqual([defeated.player.hp, defeated.player.shield, defeated.phase], [0, 8, 'defeat']);
  assert.deepEqual(defeated.vfxEvents, [{ kind: 'self_damage', amount: 10 }]);
});

test('status generation appends unique unupgraded cards to hand or discard', () => {
  const start = makeBattle([{ id: 'risk', uid: 'status-1' }, { id: 'kept', uid: 'status-2' }]);
  const risk = card('self', [
    { kind: 'add_status_card', cardId: 'status_jam', pile: 'hand', count: 2 },
    { kind: 'add_status_card', cardId: 'status_siren_echo', count: 0 },
  ]);
  const next = play(deepFreeze(start), 'risk', { risk });
  assert.deepEqual(next.hand.map(({ id }) => id), ['kept', 'status_jam', 'status_jam']);
  assert.deepEqual(next.discardPile.map(({ id }) => id), ['status_siren_echo', 'risk']);
  const cards = [...next.hand, ...next.discardPile];
  assert.equal(new Set(cards.map(({ uid }) => uid)).size, cards.length);
  assert.ok(cards.filter(({ id }) => id.startsWith('status_')).every(({ upgraded }) => upgraded === false));
  assert.deepEqual(next.vfxEvents, [
    { kind: 'status_added', cardId: 'status_jam', count: 2 },
    { kind: 'status_added', cardId: 'status_siren_echo', count: 1 },
  ]);
});

test('held statuses trigger before discard and enemy attacks and can cause backlash', () => {
  const enemy = { id: 'target', hp: 20, intent: { kind: 'attack', value: 5 } };
  const start = makeBattle(['unknown', { id: 'status_siren_echo', upgraded: true }], { enemies: [enemy] });
  start.drawPerTurn = 0;
  Object.assign(start.player, { shield: 10, corruption: 95 });
  const lookup = (id, upgraded) => id === 'status_siren_echo' && upgraded
    ? { endTurnSelfDamage: 4, endTurnCorruption: 5 } : null;
  const next = endPlayerTurn(deepFreeze(start), fixedRng, lookup);
  assert.deepEqual([next.player.hp, next.player.corruption], [64, 30]);
  assert.deepEqual(next.hand, []);
  assert.deepEqual(next.discardPile, start.hand);
  assert.deepEqual(next.vfxEvents, [
    { kind: 'status_trigger', cardId: 'status_siren_echo', effect: 'damage', amount: 4 },
    { kind: 'backlash', amount: 12 },
    { kind: 'status_trigger', cardId: 'status_siren_echo', effect: 'corruption', amount: 5 },
    { kind: 'enemy_action', enemyId: 'target', intentKind: 'attack', amount: 5 },
  ]);

  const lethal = makeBattle(['status_siren_echo'], { hp: 4, enemies: [enemy] });
  lethal.player.shield = 50;
  const defeated = endPlayerTurn(lethal, fixedRng, () => ({ endTurnSelfDamage: 4 }));
  assert.deepEqual([defeated.player.hp, defeated.player.shield, defeated.phase, defeated.turn], [0, 50, 'defeat', 1]);
  assert.deepEqual(defeated.vfxEvents, [
    { kind: 'status_trigger', cardId: 'status_siren_echo', effect: 'damage', amount: 4 },
  ]);
});

test('carapace forms after an action at zero shield and preserves existing shield amounts', () => {
  const crab = encounterEnemy('crab');
  const plainCrab = { ...crab, id: 'plain', trait: undefined };
  const guard = { ...crab, id: 'guard', intentIndex: 1 };
  const next = endPlayerTurn(makeBattle([], { enemies: [crab, plainCrab, guard] }), fixedRng);
  assert.deepEqual(next.enemies.map(({ shield }) => shield), [3, 0, 4]);
  assert.equal(endPlayerTurn(next, fixedRng).enemies[0].shield, 7);
});

test('thorns use the shield before each hit and deal a fixed three damage into player shield', () => {
  const aegis = { ...encounterEnemy('aegis'), shield: 5 };
  const burst = card('enemy', [damage(0), { kind: 'multi_damage', value: 3, hits: 3 }]);
  const start = makeBattle(['burst'], { enemies: [aegis] });
  Object.assign(start.player, { shield: 4, vulnerable: 1 });
  const next = play(deepFreeze(start), 'burst', { burst }, aegis.id);
  assert.deepEqual([next.player.hp, next.player.shield, next.enemies[0].hp], [78, 0, aegis.hp - 4]);
  assert.deepEqual(next.vfxEvents.map(({ kind, amount }) => [kind, amount]), [
    ['hit', 0], ['hit', 3], ['thorns', 3], ['hit', 3], ['thorns', 3], ['hit', 3],
  ]);
  assert.deepEqual(next.vfxEvents[3], { kind: 'hit', vfx: 'pulse', targetId: aegis.id, amount: 3,
    shieldBroken: true, killed: false });
  assert.deepEqual(next.vfxEvents[4], { kind: 'thorns', enemyId: aegis.id, amount: 3 });
});

test('bio toxin applies once per damaging intent through shield and can cause backlash', () => {
  const jelly = encounterEnemy('jelly');
  const dormant = { ...jelly, id: 'dormant', intents: [{ kind: 'attack', value: 0 }] };
  const start = makeBattle([], { enemies: [jelly, dormant] });
  start.player.shield = 10;
  const first = endPlayerTurn(start, fixedRng);
  assert.deepEqual([first.player.hp, first.player.corruption], [80, 8]);

  first.player.corruption = 92;
  const second = endPlayerTurn(first, fixedRng);
  assert.deepEqual([second.player.hp, second.player.corruption], [61, 30]);
  assert.ok(second.vfxEvents.some(event => event.kind === 'backlash' && event.amount === 12));
});

test('shock leak inserts one status per attack and signal jam inserts one even when defending', () => {
  const eel = { ...encounterEnemy('eel'), intentIndex: 1 };
  const jammer = { ...encounterEnemy('jammer'), intents: [{ kind: 'defend', value: 4 }] };
  const idleEel = { ...eel, id: 'idle', intents: jammer.intents, intentIndex: 0 };
  const start = makeBattle([], { drawPerTurn: 0, enemies: [eel, jammer, idleEel] });
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.player.hp, 71);
  assert.deepEqual(next.vfxEvents.filter(({ kind }) => kind === 'status_added'), Array.from({ length: 2 }, () =>
    ({ kind: 'status_added', cardId: 'status_jam', count: 1 })));
  assert.deepEqual(next.discardPile.map(({ id, upgraded }) => [id, upgraded]), [
    ['status_jam', false], ['status_jam', false],
  ]);
  const later = endPlayerTurn(next, fixedRng);
  assert.equal(later.discardPile.length, 4);
  assert.equal(new Set(later.discardPile.map(({ uid }) => uid)).size, 4);
});

test('mitosis spawns one same-HP larva at half health and the triggering area hit resolves once', () => {
  const splitter = encounterEnemy('splitter');
  const wave = card('all', [{ kind: 'damage_all', value: 13 }]);
  const start = makeBattle(['wave', 'strike', 'strike'], { enemies: [splitter] });
  const next = play(deepFreeze(start), 'wave', { wave });
  const [mother, child] = next.enemies;
  assert.deepEqual([mother.hp, mother.hasSplit, child.hp, child.maxHp, child.hasSplit], [13, true, 13, 13, true]);
  assert.deepEqual([child.id, child.name, child.templateId, child.sprite, child.intents], [
    splitter.id + '_split', splitter.name + '·幼体', splitter.templateId, splitter.sprite, splitter.intents,
  ]);
  assert.deepEqual(next.vfxEvents.map(({ kind }) => kind), ['hit', 'enemy_split']);
  assert.deepEqual(next.vfxEvents[1], { kind: 'enemy_split', enemyId: mother.id, childId: child.id });
  const motherHit = play(next, 'strike', { strike }, mother.id);
  const larvaHit = play(motherHit, 'strike', { strike }, child.id);
  assert.deepEqual(larvaHit.enemies.map(({ hp }) => hp), [3, 3]);
  assert.equal(larvaHit.vfxEvents.some(({ kind }) => kind === 'enemy_split'), false);
});

test('mitosis respects the four living enemy cap and skips lethal hits', () => {
  const splitter = { ...encounterEnemy('splitter'), id: 'target' };
  const wave = card('enemy', [damage(13)]);
  const others = [{ hp: 20 }, { hp: 20 }, { hp: 20 }];
  for (const [count, hp, expectedLength] of [[3, 26, 4], [2, 26, 4], [0, 13, 1]]) {
    const start = makeBattle(['wave'], { enemies: [{ ...splitter, hp }, ...others.slice(0, count)] });
    const next = play(start, 'wave', { wave });
    assert.equal(next.enemies.length, expectedLength);
    assert.equal(next.enemies[0].hasSplit, count === 2);
  }
});

test('phase shift reduces and rounds damage on odd turns and takes full damage on even turns', () => {
  const phantom = { ...encounterEnemy('phantom'), intentIndex: 1 };
  const start = makeBattle(['strike'], { enemies: [phantom] });
  const catalog = { strike: card('enemy', [damage(8)]) };
  const odd = play(start, 'strike', catalog, phantom.id);
  assert.equal(odd.vfxEvents[0].amount, 5);
  const even = play(endPlayerTurn(odd, fixedRng), 'strike', catalog, phantom.id);
  assert.equal(even.vfxEvents[0].amount, 8);
  assert.equal(even.enemies[0].hp, phantom.hp - 13);
});

test('giant telegraphs a harmless charge followed by its heavy attack', () => {
  const giant = encounterEnemy('giant');
  const intentIndex = giant.intents.findIndex(({ kind }) => kind === 'charge');
  const start = makeBattle([], { enemies: [{ ...giant, intentIndex }] });
  const charge = endPlayerTurn(start, fixedRng);
  assert.deepEqual(charge.vfxEvents, [{ kind: 'enemy_action', enemyId: giant.id, intentKind: 'charge', amount: 0 }]);
  assert.equal(charge.player.hp, 80);
  assert.deepEqual(charge.enemies[0].intent, { kind: 'heavy_attack', value: 24 });
  const heavy = endPlayerTurn(charge, fixedRng);
  assert.deepEqual(heavy.vfxEvents, [
    { kind: 'enemy_action', enemyId: giant.id, intentKind: 'heavy_attack', amount: 24 },
  ]);
  assert.equal(heavy.player.hp, 56);
});

test('Leviathan changes phase at half health and shield break interrupts its tidal maw', () => {
  const boss = encounterEnemy('boss_leviathan');
  const start = makeBattle(['poke', 'breaker'], {
    enemies: [{ ...boss, hp: Math.floor(boss.maxHp / 2) + 2, vulnerable: 2, weak: 2, intentIndex: 2 }],
  });
  const catalog = { poke: card('enemy', [damage(1)]), breaker: card('enemy', [damage(36)]) };
  const phase2 = play(deepFreeze(start), 'poke', catalog, boss.id);
  const enemy = phase2.enemies[0];
  assert.deepEqual([enemy.hp, enemy.phase, enemy.shield, enemy.vulnerable, enemy.weak, enemy.intentIndex],
    [Math.floor(boss.maxHp / 2), 2, 16, 0, 0, 0]);
  assert.deepEqual(enemy.intents, [
    { kind: 'boss_charge', defend: 20 },
    { kind: 'boss_tidal_maw', value: 28, stunnedValue: 10 },
    { kind: 'attack_defend', attack: 16, defend: 10 },
  ]);
  assert.equal(enemy.intent, enemy.intents[0]);
  assert.deepEqual(phase2.vfxEvents[1], {
    kind: 'boss_phase2', enemyId: boss.id, templateId: boss.templateId, name: boss.name,
  });

  const charged = endPlayerTurn(phase2, fixedRng);
  assert.equal(charged.enemies[0].shield, 36);
  assert.deepEqual(charged.vfxEvents, [
    { kind: 'enemy_action', enemyId: boss.id, intentKind: 'boss_charge', amount: 0 },
  ]);
  const full = endPlayerTurn(deepFreeze(charged), fixedRng);
  assert.equal(full.player.hp, 52);
  assert.deepEqual(full.vfxEvents, [
    { kind: 'enemy_action', enemyId: boss.id, intentKind: 'boss_tidal_maw', amount: 28 },
  ]);

  const broken = play(charged, 'breaker', catalog, boss.id);
  assert.equal(broken.enemies[0].shield, 0);
  assert.deepEqual(broken.vfxEvents.map(({ kind, shieldBroken }) => [kind, shieldBroken]), [['hit', true]]);
  const interrupted = endPlayerTurn(broken, fixedRng);
  assert.equal(interrupted.player.hp, 70);
  assert.deepEqual(interrupted.vfxEvents, [
    { kind: 'boss_interrupted', enemyId: boss.id },
    { kind: 'enemy_action', enemyId: boss.id, intentKind: 'boss_interrupted', amount: 10 },
  ]);
  assert.equal(interrupted.enemies[0].intent.kind, 'attack_defend');
});

test('Siren transitions from burn, applies chorus backlash and keeps adding echoes as the cycle repeats', () => {
  const boss = encounterEnemy('boss_siren');
  const start = makeBattle([], {
    drawPerTurn: 0, enemies: [{ ...boss, hp: Math.floor(boss.maxHp / 2) + 1, burn: 1, weak: 2 }],
  });
  start.player.corruption = 78;
  const first = endPlayerTurn(deepFreeze(start), fixedRng);
  const enemy = first.enemies[0];
  assert.deepEqual([enemy.phase, enemy.shield, enemy.weak, enemy.intentIndex], [2, 12, 0, 1]);
  assert.deepEqual(enemy.intents, [
    { kind: 'boss_siren_song', attack: 12, corruption: 22, statusCardId: 'status_siren_echo' },
    { kind: 'multi_attack', value: 7, hits: 3 },
    { kind: 'corrupt', attack: 10, corruption: 20 },
  ]);
  assert.deepEqual([first.player.hp, first.player.corruption], [56, 30]);
  assert.deepEqual(first.vfxEvents.slice(1), [
    { kind: 'boss_phase2', enemyId: boss.id, templateId: boss.templateId, name: boss.name },
    { kind: 'enemy_action', enemyId: boss.id, intentKind: 'boss_siren_song', amount: 12 },
    { kind: 'backlash', amount: 12 },
    { kind: 'status_added', cardId: 'status_siren_echo', count: 1 },
  ]);
  const multi = endPlayerTurn(first, fixedRng);
  const corrupt = endPlayerTurn(multi, fixedRng);
  const chorus = endPlayerTurn(corrupt, fixedRng);
  assert.deepEqual([multi, corrupt, chorus].map(state => state.vfxEvents[0].amount), [21, 10, 12]);
  assert.equal(chorus.player.corruption, 72);
  assert.deepEqual(chorus.discardPile.map(({ id }) => id), ['status_siren_echo', 'status_siren_echo']);
  assert.notEqual(chorus.discardPile[0].uid, chorus.discardPile[1].uid);
});

test('only phase-one bosses with a second intent cycle are protected from lethal hits', () => {
  const boss = { ...encounterEnemy('boss_leviathan'), id: 'target' };
  const customIntents = [{ kind: 'attack', value: 1 }];
  for (const enemy of [
    { ...boss, isBoss: undefined, intents: customIntents },
    { ...boss, phase2Intents: undefined, intents: customIntents },
    { ...boss, phase: 2 },
  ]) {
    const next = play(makeBattle(['strike'], { enemies: [{ ...enemy, hp: 10 }] }), 'strike', { strike });
    assert.equal(next.enemies[0].phase, enemy.phase);
    assert.equal(next.enemies[0].shield, 0);
    assert.deepEqual(next.enemies[0].intents, enemy.intents);
    assert.deepEqual(next.vfxEvents.map(({ kind }) => kind), ['hit']);
    assert.equal(next.vfxEvents[0].killed, true);
    assert.equal(next.phase, 'victory');
  }
});

test('a lethal hit on any phase-one boss stops at half HP and the next hit can kill', () => {
  const finish = card('enemy', [damage(1000)]);
  for (const [act, threshold, phase2Shield] of [[1, 52, 16], [2, 77, 12], [3, 145, 0], [4, 180, 24], [5, 220, 0]]) {
    const [boss] = createEncounter(act, 'boss', () => 0);
    const start = makeBattle(['finish', 'finish'], { enemies: [boss] });
    const crossing = play(deepFreeze(start), 'finish', { finish }, boss.id);
    const [enemy] = crossing.enemies;
    assert.deepEqual([enemy.hp, enemy.phase, enemy.shield, crossing.phase], [threshold, 2, phase2Shield, 'player']);
    assert.equal(enemy.intent, enemy.phase2Intents[0]);
    assert.equal(crossing.vfxEvents[0].kind, 'hit');
    assert.equal(crossing.vfxEvents.at(-1).kind, 'boss_phase2');
    const lethal = play(crossing, 'finish', { finish }, boss.id);
    assert.deepEqual([lethal.enemies[0].hp, lethal.phase, lethal.vfxEvents[0].killed], [0, 'victory', true]);
  }

  const boss = { ...encounterEnemy('boss_leviathan'), maxHp: 1, hp: 1 };
  const crossing = play(makeBattle(['finish'], { enemies: [boss] }), 'finish', { finish }, boss.id);
  assert.deepEqual([crossing.enemies[0].hp, crossing.enemies[0].phase], [1, 2]);
});

test('each act has two exclusive elite encounters with fixed stats and usable sprites', () => {
  const acts = [
    [0, ['furnace_crab', 82, 'aegis'], ['volt_matriarch', 78, 'eel']],
    [2, ['bone_swarm', 128, 'jelly'], ['void_eye', 136, 'phantom']],
    [3, ['dreadnought', 185, 'giant'], ['twin_wraiths', 115, 'splitter']],
    [4, ['abyss_weaver', 255, 'jammer'], ['void_maw', 275, 'crab']],
    [5, ['abyss_weaver', 255, 'jammer'], ['void_maw', 275, 'crab']],
    [6, ['abyss_arbiter', 295, 'giant'], ['singularity_hive', 315, 'jammer']],
  ];
  assert.equal(Object.keys(ELITE_TEMPLATES).length, 10);
  for (const [act, first, second] of acts) {
    for (const [roll, [suffix, hp, sprite]] of [[0, first], [0.99, second]]) {
      const id = `elite_${suffix}`;
      const template = ELITE_TEMPLATES[id];
      const encounter = createEncounter(act, 'elite', () => roll);
      assert.equal(template.hp, hp);
      assert.equal(template.sprite, `art/sprite/enemy-${sprite}.png`);
      assert.equal(encounter.length, suffix === 'twin_wraiths' ? 2 : 1);
      for (const enemy of encounter) {
        assert.deepEqual([enemy.templateId, enemy.isElite, enemy.isBoss, enemy.hp, enemy.maxHp], [id, true, false, hp, hp]);
        assert.deepEqual(enemy.intents, template.intents);
        assert.equal(enemy.intent, enemy.intents[0]);
        assert.ok(existsSync(join(__dirname, '../public', enemy.sprite)));
      }
    }
    for (let index = 0; index < 8; index++) {
      const encounter = createEncounter(act, 'combat', () => index / 8, 'elite_furnace_crab');
      assert.ok(encounter.every(enemy => !enemy.isElite && !enemy.isBoss &&
        (act === 6 ? Battle.HIDDEN_ENEMY_TEMPLATES[enemy.templateId] : ENEMY_TEMPLATES[enemy.templateId])));
    }
  }
});

test('bosses have fixed stats and a valid forced boss ID overrides the act default', () => {
  for (const [act, id, hp, sprite] of [
    [1, 'boss_leviathan', 105, 'leviathan.svg'], [2, 'boss_siren', 155, 'siren.svg'],
    [3, 'boss_titan', 290, 'leviathan.png'], [4, 'boss_warden', 360, 'leviathan.png'],
    [5, 'boss_abyss_zero', 440, 'siren.png'],
  ]) {
    const template = BOSS_TEMPLATES[id];
    const rng = act === 1 ? () => 0 : () => assert.fail('fixed boss consumed RNG');
    const [boss] = createEncounter(act, 'boss', rng);
    assert.equal(template.hp, hp);
    assert.equal(template.isBoss, true);
    assert.equal(template.sprite, `art/sprite/boss-${sprite}`);
    assert.ok(existsSync(join(__dirname, '../public', boss.sprite)));
    assert.deepEqual([boss.templateId, boss.isBoss, boss.hp, boss.maxHp, boss.phase], [id, true, hp, hp, 1]);
    assert.deepEqual(boss.intents, template.intents);
    assert.deepEqual(boss.phase2Intents, template.phase2Intents);
    const [forced] = createEncounter(1, 'boss', fixedRng, id);
    assert.deepEqual([forced.templateId, forced.hp, forced.intents], [id, hp, template.intents]);
    assert.equal(createEncounter(act, 'boss', rng, 'elite_furnace_crab')[0].templateId, id);
  }
  const [forced] = createEncounter(4, 'boss', fixedRng, 'boss_leviathan');
  assert.deepEqual([forced.templateId, forced.hp, forced.shield], ['boss_leviathan', 105, 36]);
  assert.equal(createEncounter(1, 'boss', fixedRng)[0].templateId, 'boss_siren');
});

test('furnace shell adds overheat when acting and explodes on shield break to stun the next action', () => {
  const [crab] = createEncounter(1, 'elite', () => 0);
  const start = makeBattle([], { enemies: [crab], drawPerTurn: 0 });
  const guarded = endPlayerTurn(start, fixedRng);
  const charged = endPlayerTurn(guarded, fixedRng);
  assert.deepEqual([guarded.enemies[0].shield, charged.enemies[0].shield, charged.player.hp], [12, 28, 70]);
  assert.deepEqual(charged.discardPile.map(({ id }) => id), ['status_overheat', 'status_overheat']);

  const ready = makeBattle(['strike', 'breaker'], { enemies: charged.enemies, drawPerTurn: 2, hp: 70 });
  const catalog = { strike, breaker: card('enemy', [damage(18)]) };
  const partial = play(ready, 'strike', catalog, crab.id);
  assert.deepEqual([partial.enemies[0].hp, partial.enemies[0].shield, partial.enemies[0].stunned], [82, 18, false]);
  const broken = play(deepFreeze(partial), 'breaker', catalog, crab.id);
  assert.deepEqual([broken.enemies[0].hp, broken.enemies[0].shield, broken.enemies[0].stunned], [68, 0, true]);
  assert.deepEqual(broken.vfxEvents[1], { kind: 'elite_trigger', enemyId: crab.id, label: '💥 外壳爆裂 -14 & 眩晕!' });
  broken.drawPerTurn = 0;
  const skipped = endPlayerTurn(broken, fixedRng);
  assert.deepEqual(skipped.vfxEvents, [{ kind: 'enemy_action', enemyId: crab.id, intentKind: 'stunned', amount: 0 }]);
  assert.deepEqual([skipped.player.hp, skipped.enemies[0].stunned], [70, false]);
  assert.equal(endPlayerTurn(skipped, fixedRng).enemies[0].shield, 16);

  const lethal = makeBattle(['strike'], { enemies: [{ ...crab, hp: 14, shield: 10 }] });
  const finished = play(lethal, 'strike', { strike }, crab.id);
  assert.equal(finished.vfxEvents[0].killed, true);
  assert.equal(finished.phase, 'victory');
});

test('volt film retaliates against card hits and loses one stack per successful virtue or die', () => {
  const [eel] = createEncounter(1, 'elite', fixedRng);
  const start = makeBattle(['strike', 'strike', 'strike'], { enemies: [eel], rng: () => 0 });
  start.player.shield = 1;
  const struck = play(start, 'strike', { strike }, eel.id);
  assert.deepEqual([struck.enemies[0].filmStacks, struck.player.hp, struck.player.shield], [2, 79, 0]);
  assert.deepEqual(struck.vfxEvents[1], { kind: 'thorns', enemyId: eel.id, amount: 2 });
  assert.equal(activateVirtue(struck, 'critical_nova').state.enemies[0].filmStacks, 2);
  assert.equal(playDie(struck, 'missing').state.enemies[0].filmStacks, 2);

  const trigger = { kind: 'elite_trigger', enemyId: eel.id, label: '⚡ 护膜震碎 · 易伤+2!' };
  const virtue = activateVirtue(deepFreeze(struck), 'pure_prism');
  assert.ok(virtue.ok);
  assert.deepEqual([virtue.state.enemies[0].filmStacks, virtue.state.enemies[0].vulnerable], [1, 2]);
  assert.deepEqual(virtue.vfxEvents, [trigger, { kind: 'virtue_triggered', virtueId: 'pure_prism' }]);

  const again = play(virtue.state, 'strike', { strike }, eel.id);
  assert.equal(again.player.shield, 8);
  const die = playDie(again, again.dice[1].instanceId);
  assert.ok(die.ok);
  assert.deepEqual(die.vfxEvents, [
    { kind: 'hit', vfx: 'abyss', targetId: eel.id, amount: 12, shieldBroken: false, killed: false }, trigger,
  ]);
  assert.deepEqual([die.state.enemies[0].filmStacks, die.state.enemies[0].vulnerable, die.state.player.shield], [0, 4, 8]);
  const unprotected = play(die.state, 'strike', { strike }, eel.id);
  assert.equal(unprotected.vfxEvents.some(event => event.kind === 'thorns'), false);
  assert.equal(playDie(unprotected, unprotected.dice[0].instanceId).state.enemies[0].vulnerable, 4);
});

test('bone swarm regenerates and permanently boosts attacks after turns with only single-target damage', () => {
  const [swarm] = createEncounter(2, 'elite', () => 0);
  const start = makeBattle(['strike'], { enemies: [{ ...swarm, hp: 124 }] });
  const struck = play(start, 'strike', { strike }, swarm.id);
  const first = endPlayerTurn(struck, fixedRng);
  assert.deepEqual([first.enemies[0].hp, first.enemies[0].bonusAttack, first.player.hp], [124, 3, 64]);
  assert.deepEqual(first.vfxEvents[0], { kind: 'elite_trigger', enemyId: swarm.id, label: '🦴 再生 +10 HP & 攻击+3!' });
  const second = endPlayerTurn(first, fixedRng);
  assert.deepEqual([second.enemies[0].hp, second.enemies[0].bonusAttack, second.player.hp], [128, 6, 45]);
});

test('card, virtue and die area hits suppress bone swarm regeneration for one turn even through shield', () => {
  const [swarm] = createEncounter(2, 'elite', () => 0);
  const catalogFor = effect => ({ wave: card('all', [effect]) });
  for (const hit of [
    state => play(state, 'wave', catalogFor({ kind: 'damage_all', value: 6 })),
    state => play(state, 'wave', catalogFor({ kind: 'consume_corruption_damage_all', perTen: 2 })),
    state => activateVirtue(state, 'resonant_surge').state,
    state => playDie(state, state.dice[1].instanceId).state,
  ]) {
    const start = makeBattle(['wave'], { enemies: [{ ...swarm, hp: 80, shield: 30, bonusAttack: 3 }], rng: () => 0 });
    start.player.corruption = 20;
    start.player.virtues.resonant_surge.ready = true;
    const struck = hit(deepFreeze(start));
    assert.equal(struck.enemies[0].hitByAoeThisTurn, true);
    assert.equal(struck.enemies[0].hp, 80);
    const first = endPlayerTurn(struck, fixedRng);
    assert.deepEqual([first.enemies[0].hp, first.enemies[0].bonusAttack, first.enemies[0].hitByAoeThisTurn], [80, 3, false]);
    assert.equal(first.vfxEvents.some(event => event.kind === 'elite_trigger'), false);
    const second = endPlayerTurn(first, fixedRng);
    assert.deepEqual([second.enemies[0].hp, second.enemies[0].bonusAttack], [90, 6]);
  }
});

test('void eye attacks raise corruption and it takes an extra 40 percent damage at resonance', () => {
  const [eye] = createEncounter(2, 'elite', fixedRng);
  const start = makeBattle(['strike'], { enemies: [eye] });
  const first = endPlayerTurn(start, fixedRng);
  const second = endPlayerTurn(first, fixedRng);
  assert.deepEqual([first.player.hp, first.player.corruption, second.player.hp, second.player.corruption], [69, 20, 61, 44]);
  for (const [corruption, amount] of [[49, 10], [50, 20]]) {
    start.player.corruption = corruption;
    const hit = play(start, 'strike', { strike }, eye.id);
    assert.equal(hit.vfxEvents[0].amount, amount);
    assert.equal(hit.enemies[0].hp, 136 - amount);
  }
});

test('dreadnought charges twice, then reduces beam damage for weak, vulnerable and burn stacks', () => {
  const [sub] = createEncounter(3, 'elite', () => 0);
  const start = makeBattle([], { enemies: [sub] });
  const first = endPlayerTurn(start, fixedRng);
  const charged = endPlayerTurn(first, fixedRng);
  assert.deepEqual([first.enemies[0].shield, charged.enemies[0].shield, charged.player.hp], [30, 44, 80]);
  for (const [vulnerable, weak, burn, playerVulnerable, amount] of [[0, 0, 0, 0, 32], [1, 1, 2, 1, 18], [7, 1, 0, 0, 6]]) {
    const ready = { ...charged, enemies: [{ ...charged.enemies[0], vulnerable, weak, burn }],
      player: { ...charged.player, vulnerable: playerVulnerable } };
    const fired = endPlayerTurn(deepFreeze(ready), fixedRng);
    assert.deepEqual(fired.vfxEvents.at(-1), { kind: 'enemy_action', enemyId: sub.id, intentKind: 'heavy_attack', amount });
    assert.equal(fired.player.hp, 80 - amount);
    assert.equal(fired.enemies[0].burn, 0);
  }
});

test('either twin wraith revives its partner at 40 percent after acting, while a double kill wins', () => {
  const twins = createEncounter(3, 'elite', fixedRng);
  assert.deepEqual(twins.map(enemy => enemy.name), ['噬魂双子·左', '噬魂双子·右']);
  assert.notEqual(twins[0].id, twins[1].id);
  assert.notEqual(twins[0].intent, twins[1].intent);
  const catalog = { execution: card('enemy', [damage(131)]), wave: card('all', [{ kind: 'damage_all', value: 131 }]) };
  const start = deepFreeze(makeBattle(['execution', 'wave'], { enemies: twins }));
  for (const [dead, survivor] of [[0, 1], [1, 0]]) {
    const killed = play(start, 'execution', catalog, twins[dead].id);
    const revived = endPlayerTurn(killed, fixedRng);
    assert.equal(revived.enemies[dead].hp, 46);
    assert.deepEqual(revived.vfxEvents, [
      { kind: 'enemy_action', enemyId: twins[survivor].id, intentKind: 'attack', amount: 10 },
      { kind: 'elite_revive', enemyId: twins[survivor].id, targetId: twins[dead].id },
    ]);
  }
  const won = play(start, 'wave', catalog);
  assert.equal(won.phase, 'victory');
  assert.deepEqual(endPlayerTurn(won, fixedRng).enemies.map(enemy => enemy.hp), [0, 0]);
});

test('abyss weaver adds one echo and 22 corruption on either intent', () => {
  const [weaver] = createEncounter(4, 'elite', () => 0);
  const start = makeBattle([], { enemies: [weaver], drawPerTurn: 0 });
  const first = endPlayerTurn(start, fixedRng);
  assert.deepEqual(first.vfxEvents, [
    { kind: 'enemy_action', enemyId: weaver.id, intentKind: 'boss_siren_song', amount: 14 },
    { kind: 'status_added', cardId: 'status_siren_echo', count: 1 },
  ]);
  assert.equal(first.player.corruption, 22);
  const second = endPlayerTurn(first, fixedRng);
  assert.deepEqual([second.player.hp, second.player.corruption, second.enemies[0].shield], [50, 44, 36]);
  assert.deepEqual(second.discardPile.map(({ id }) => id), ['status_siren_echo', 'status_siren_echo']);
});

test('void maw halves odd shield before its attack and emits no devour event at zero shield', () => {
  const [maw] = createEncounter(4, 'elite', fixedRng);
  const start = makeBattle([], { enemies: [maw] });
  const bare = endPlayerTurn(start, fixedRng);
  assert.equal(bare.player.hp, 60);
  assert.equal(bare.vfxEvents.length, 1);
  start.player.shield = 21;
  const guarded = endPlayerTurn(start, fixedRng);
  assert.equal(guarded.player.hp, 70);
  assert.deepEqual(guarded.vfxEvents, [
    { kind: 'elite_trigger', enemyId: maw.id, label: '🦷 吞噬护盾!' },
    { kind: 'enemy_action', enemyId: maw.id, intentKind: 'heavy_attack', amount: 20 },
  ]);
});

test('Titan enters meltdown at half health, takes 25 percent more damage and adds overheat in its barrage', () => {
  const [titan] = createEncounter(3, 'boss', fixedRng);
  const start = makeBattle(['strike', 'strike'], { enemies: [{ ...titan, hp: 156, shield: 0 }] });
  const aboveHalf = play(start, 'strike', { strike }, titan.id);
  assert.deepEqual([aboveHalf.enemies[0].hp, aboveHalf.enemies[0].phase], [146, 1]);
  const crossing = play(aboveHalf, 'strike', { strike: card('enemy', [damage(1)]) }, titan.id);
  assert.deepEqual([crossing.enemies[0].hp, crossing.enemies[0].phase, crossing.vfxEvents[0].amount], [145, 2, 1]);
  assert.equal(crossing.vfxEvents[1].kind, 'boss_phase2');
  const attack = play(makeBattle(['strike'], { enemies: crossing.enemies }), 'strike', { strike }, titan.id);
  assert.equal(attack.enemies[0].hp, 132);
  assert.equal(attack.vfxEvents[0].amount, 13);
  attack.drawPerTurn = 0;
  const barrage = endPlayerTurn(attack, fixedRng);
  assert.deepEqual(barrage.vfxEvents, [
    { kind: 'enemy_action', enemyId: titan.id, intentKind: 'titan_overheat_barrage', amount: 18 },
    { kind: 'status_added', cardId: 'status_overheat', count: 1 },
  ]);
  assert.equal(barrage.discardPile.at(-1).id, 'status_overheat');
  const heavy = endPlayerTurn(barrage, fixedRng);
  assert.equal(heavy.player.hp, 36);
  assert.equal(heavy.enemies[0].intent.kind, 'titan_overheat_barrage');
  assert.equal(heavy.enemies[0].bonusAttack, 2);
});

test('late bosses gain two attack after every even enemy turn', () => {
  const cases = [
    [createEncounter(3, 'boss')[0], true],
    [createEncounter(4, 'boss')[0], true],
    [createEncounter(4, 'boss', fixedRng, 'boss_leviathan')[0], true],
    [{ ...createEncounter(3, 'boss')[0], act: undefined }, true],
    [{ ...createEncounter(4, 'boss')[0], act: undefined }, true],
    [createEncounter(1, 'boss', () => 0)[0], false],
    [createEncounter(2, 'boss')[0], false],
    [createEncounter(4, 'combat', () => 0)[0], false],
  ];
  for (const [enemy, escalates] of cases) {
    const intents = [{ kind: 'attack', value: 10 }];
    const start = makeBattle([], { enemies: [{ ...enemy, intents }] });
    let state = deepFreeze(start);
    for (const [turn, amount, bonus, enrages] of [[1, 10, 0, false], [2, 10, 2, true],
      [3, 12, 2, false], [4, 12, 4, true], [5, 14, 4, false]]) {
      assert.equal(state.turn, turn);
      state = endPlayerTurn(state, fixedRng);
      const expected = [{ kind: 'enemy_action', enemyId: enemy.id, intentKind: 'attack', amount: escalates ? amount : 10 }];
      if (escalates && enrages) {
        expected.push({ kind: 'elite_trigger', enemyId: enemy.id, label: '🔥 深海狂压 · 攻击+2!' });
      }
      assert.deepEqual(state.vfxEvents, expected);
      assert.equal(state.enemies[0].bonusAttack ?? 0, escalates ? bonus : 0);
    }
  }
});

test('a boss killed by a counterattack on an even turn does not escalate', () => {
  const [boss] = createEncounter(3, 'boss');
  const enemy = { ...boss, intents: boss.phase2Intents, phase: 2, hp: 4, shield: 0 };
  const start = makeBattle([], { characterId: 'hephaestus', enemies: [enemy] });
  start.turn = 2;
  start.player.shield = 20;
  const next = endPlayerTurn(start, fixedRng);
  assert.equal(next.phase, 'victory');
  assert.equal(next.enemies[0].bonusAttack, undefined);
  assert.equal(next.vfxEvents.some(event => event.kind === 'elite_trigger'), false);
});

test('Abyss Zero takes true damage on a virtue activation and can transition or die through shield', () => {
  const [zero] = createEncounter(5, 'boss', fixedRng);
  const start = makeBattle(['breaker'], { enemies: [{ ...zero, hp: 230, shield: 20 }] });
  const die = playDie(start, start.dice[0].instanceId);
  assert.equal(die.state.enemies[0].hp, 230);
  const virtue = activateVirtue(deepFreeze(start), 'pure_prism');
  assert.deepEqual([virtue.state.enemies[0].hp, virtue.state.enemies[0].shield, virtue.state.enemies[0].phase], [220, 20, 2]);
  assert.equal(virtue.state.player.shield, 10);
  assert.deepEqual(virtue.vfxEvents[0], { kind: 'hit', vfx: 'sonar', targetId: zero.id, amount: 15,
    shieldBroken: false, killed: false });
  assert.equal(virtue.vfxEvents[1].kind, 'boss_phase2');

  const song = endPlayerTurn(virtue.state, fixedRng);
  assert.equal(song.player.corruption, 24);
  assert.ok(song.hand.some(({ id }) => id === 'status_siren_echo'));
  const charged = endPlayerTurn(song, fixedRng);
  assert.equal(charged.enemies[0].shield, 44);
  const broken = play(charged, 'breaker', { breaker: card('enemy', [damage(44)]) }, zero.id);
  const interrupted = endPlayerTurn(broken, fixedRng);
  assert.deepEqual(interrupted.vfxEvents.find(event => event.kind === 'enemy_action'),
    { kind: 'enemy_action', enemyId: zero.id, intentKind: 'boss_interrupted', amount: 14 });

  const lowHp = { ...zero, hp: 15, shield: 100 };
  const gated = activateVirtue(makeBattle([], { enemies: [lowHp] }), 'pure_prism');
  assert.deepEqual([gated.state.enemies[0].hp, gated.state.enemies[0].phase, gated.vfxEvents[0].killed], [220, 2, false]);
  const lethal = activateVirtue(makeBattle([], { enemies: [{ ...lowHp, phase: 2 }] }), 'pure_prism');
  assert.deepEqual([lethal.state.phase, lethal.state.enemies[0].shield, lethal.vfxEvents[0].killed], ['victory', 100, true]);

  const surge = makeBattle([], { enemies: [zero] });
  surge.player.corruption = 50;
  surge.player.virtues.resonant_surge.ready = true;
  const combined = activateVirtue(surge, 'resonant_surge');
  assert.deepEqual(combined.vfxEvents.filter(event => event.kind === 'hit').map(({ vfx, amount }) => [vfx, amount]),
    [['abyss', 14], ['sonar', 15]]);
});

test('Hephaestus keeps 30 percent of remaining shield at the start of a later turn', () => {
  const start = makeBattle([], { characterId: 'hephaestus', drawPerTurn: 0 });
  assert.equal(start.player.shield, 0);
  start.player.shield = 30;
  const next = endPlayerTurn(deepFreeze(start), fixedRng);
  assert.equal(next.player.shield, 9);
  assert.ok(next.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'bastion_turret' &&
    event.label === '🛡️ 堡垒护盾保留' && event.amount === 9));
});

test('Hephaestus counterattacks a shielded hit for 4 and skips it when unshielded', () => {
  const enemy = { id: 'target', hp: 100, intent: { kind: 'attack', value: 10 } };
  const guarded = makeBattle([], { characterId: 'hephaestus', enemies: [enemy], drawPerTurn: 0 });
  guarded.player.shield = 20;
  const after = endPlayerTurn(deepFreeze(guarded), fixedRng);
  assert.equal(after.enemies[0].hp, 96);
  assert.equal(after.player.hp, 90);
  assert.equal(after.player.shield, 3);
  assert.ok(after.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'bastion_turret' &&
    event.enemyId === 'target' && event.label === '🔫 浮游炮反击 -4!'));

  const bare = makeBattle([], { characterId: 'hephaestus', enemies: [enemy], drawPerTurn: 0 });
  bare.player.shield = 0;
  const untouched = endPlayerTurn(deepFreeze(bare), fixedRng);
  assert.equal(untouched.enemies[0].hp, 100);
  assert.equal(untouched.player.hp, 80);
  assert.equal(untouched.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'bastion_turret' && event.label === '🔫 浮游炮反击 -4!'), false);
});

test('Hephaestus rolls forge and sentry dice and can reroll one per turn', () => {
  const start = makeBattle([], { characterId: 'hephaestus' });
  assert.deepEqual(start.dice.map(die => die.dieId), ['forge_die', 'sentry_die']);
  assert.equal(start.player.rerolls, 1);
  const rerolled = rerollDie(start, start.dice[0].instanceId, () => 0);
  assert.equal(rerolled.ok, true);
  assert.notEqual(rerolled.state.dice[0].faceIndex, start.dice[0].faceIndex);
  assert.equal(rerolled.state.player.rerolls, 0);
  assert.equal(rerolled.state.dice[0].dieId, 'forge_die');
});

test('Hephaestus Shield Overdrive bursts shield into area damage without clearing it', () => {
  const start = makeBattle([], {
    characterId: 'hephaestus',
    enemies: [{ id: 'left', hp: 100 }, { id: 'right', hp: 100 }, { id: 'dead', hp: 0 }],
  });
  start.player.shield = 20;
  start.player.corruption = 20;
  start.player.virtues.shield_overdrive.ready = true;
  const result = activateVirtue(deepFreeze(start), 'shield_overdrive');
  assert.equal(result.ok, true);
  assert.deepEqual(result.state.enemies.map(enemy => enemy.hp), [80, 80, 0]);
  assert.equal(result.state.player.shield, 20);
  assert.ok(result.vfxEvents.some(event => event.kind === 'hit' && event.amount === 20));
});

test('Selene resonance starts at 70 percent and multiplies attack damage by 1.6', () => {
  const catalog = { strike };
  const start = makeBattle(['strike'], { characterId: 'selene' });
  start.player.corruption = 55;
  const low = play(start, 'strike', catalog);
  assert.equal(low.enemies[0].hp, 90);

  const high = makeBattle(['strike'], { characterId: 'selene' });
  high.player.corruption = 70;
  const boosted = play(high, 'strike', catalog);
  assert.equal(boosted.enemies[0].hp, 84);
});

test('Selene drains 4 HP at 70 percent corruption before enemies act', () => {
  const start = makeBattle([], { characterId: 'selene', drawPerTurn: 0 });
  start.player.corruption = 70;
  const drained = endPlayerTurn(deepFreeze(start), fixedRng);
  assert.equal(drained.player.hp, 68);
  assert.ok(drained.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'blood_tide' &&
    event.amount === 4 && event.label === '🩸 血脉狂潮 -4 HP'));

  const low = makeBattle([], { characterId: 'selene', drawPerTurn: 0 });
  low.player.corruption = 69;
  const kept = endPlayerTurn(deepFreeze(low), fixedRng);
  assert.equal(kept.player.hp, 72);
  assert.equal(kept.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'blood_tide'), false);
});

test('Selene converts self-damage and status cards into 3 burn on every living enemy', () => {
  const risk = card('self', [{ kind: 'self_damage', value: 4 }]);
  const start = makeBattle(['risk'], {
    characterId: 'selene',
    enemies: [{ id: 'a', hp: 20 }, { id: 'b', hp: 20 }, { id: 'dead', hp: 0 }],
  });
  const converted = play(start, 'risk', { risk });
  assert.equal(converted.player.hp, 68);
  assert.deepEqual(converted.enemies.map(enemy => enemy.burn), [3, 3, 0]);
  assert.ok(converted.vfxEvents.some(event =>
    event.kind === 'passive_trigger' && event.passiveId === 'blood_tide' &&
    event.label === '☣️ 毒蚀转化 · 全体+3灼烧'));

  const echo = card('self', [{ kind: 'draw', value: 1 }], { archetype: 'status' });
  const statusStart = makeBattle(['echo'], { characterId: 'selene', enemies: [{ id: 'target', hp: 20 }] });
  const statusConverted = play(statusStart, 'echo', { echo });
  assert.equal(statusConverted.enemies[0].burn, 3);
});

test('Auris rolls three quantum dice and gets two rerolls per turn', () => {
  const start = makeBattle([], { characterId: 'auris' });
  assert.deepEqual(start.dice.map(die => die.dieId), ['quantum_alpha_die', 'quantum_beta_die', 'quantum_omega_die']);
  assert.equal(start.player.rerolls, 2);
  const rerolled = rerollDie(start, start.dice[0].instanceId, () => 0);
  assert.equal(rerolled.state.player.rerolls, 1);
  const rerolledAgain = rerollDie(rerolled.state, rerolled.state.dice[1].instanceId, () => 0.5);
  assert.equal(rerolledAgain.state.player.rerolls, 0);
});

test('Auris phase inversion mirrors corruption and arms both rising thresholds from zero', () => {
  const invert = card('self', [{ kind: 'phase_invert' }]);
  const start = makeBattle(['invert'], { characterId: 'auris' });
  start.player.corruption = 0;
  const mirrored = play(start, 'invert', { invert });
  assert.equal(mirrored.player.corruption, 95);
  assert.deepEqual(mirrored.vfxEvents.filter(event => event.kind === 'phase_invert'),
    [{ kind: 'phase_invert', from: 0, to: 95 }]);
  assert.deepEqual(mirrored.vfxEvents.filter(event => event.kind === 'virtue_armed')
    .map(event => event.virtueId).sort(), ['phase_flip', 'singularity_nova']);
  assert.equal(mirrored.player.virtues.phase_flip.ready, true);
  assert.equal(mirrored.player.virtues.singularity_nova.ready, true);
});

test('Auris phase inversion from 80 to 20 crosses no virtue threshold', () => {
  const invert = card('self', [{ kind: 'phase_invert' }]);
  const start = makeBattle(['invert'], { characterId: 'auris' });
  start.player.corruption = 80;
  const inverted = play(start, 'invert', { invert });
  assert.equal(inverted.player.corruption, 20);
  assert.deepEqual(inverted.vfxEvents.filter(event => event.kind === 'phase_invert'),
    [{ kind: 'phase_invert', from: 80, to: 20 }]);
  assert.equal(inverted.vfxEvents.some(event => event.kind === 'virtue_armed'), false);
});

test('Auris Phase Flip virtue inverts corruption, grants power and hits all enemies', () => {
  const start = makeBattle([], { characterId: 'auris', enemies: [{ id: 'target', hp: 50 }] });
  start.player.corruption = 60;
  start.player.virtues.phase_flip.ready = true;
  const result = activateVirtue(deepFreeze(start), 'phase_flip');
  assert.equal(result.ok, true);
  assert.equal(result.state.player.corruption, 40);
  assert.equal(result.state.enemies[0].hp, 40);
  assert.ok(result.vfxEvents.some(event => event.kind === 'phase_invert' &&
    event.from === 60 && event.to === 40));
});

test('burn detonation consumes a single target’s burn and respects shields without attack modifiers', () => {
  const start = makeBattle(['detonate'], {
    enemies: [{ id: 'target', hp: 20, shield: 4, burn: 5, vulnerable: 2 }, { id: 'other', hp: 20, burn: 3 }],
  });
  start.player.corruption = 60;
  start.player.weak = 1;
  const detonate = card('enemy', [{ kind: 'detonate_burn' }]);
  const next = play(deepFreeze(start), 'detonate', { detonate });
  assert.deepEqual(next.enemies.map(({ hp, shield, burn }) => [hp, shield, burn]), [[14, 0, 0], [20, 0, 3]]);
  assert.deepEqual(next.vfxEvents, [
    { kind: 'hit', vfx: 'acid', targetId: 'target', amount: 10, shieldBroken: true, killed: false },
    { kind: 'burn_detonate', enemyId: 'target', amount: 10 },
  ]);
});

test('all-target burn detonation rounds damage, retains burn on request and skips dead or unburned enemies', () => {
  const start = makeBattle(['detonate'], {
    enemies: [
      { id: 'target', hp: 20, burn: 3 }, { id: 'other', hp: 4, burn: 4 },
      { id: 'clean', hp: 20 }, { id: 'dead', hp: 0, burn: 9 },
    ],
  });
  const detonate = card('all', [{ kind: 'detonate_burn', mult: 1.5, keepBurn: true }]);
  const next = play(deepFreeze(start), 'detonate', { detonate });
  assert.deepEqual(next.enemies.map(({ hp, burn }) => [hp, burn]), [[15, 3], [0, 4], [20, 0], [0, 9]]);
  assert.deepEqual(next.vfxEvents.filter(event => event.kind === 'burn_detonate'), [
    { kind: 'burn_detonate', enemyId: 'target', amount: 5 },
    { kind: 'burn_detonate', enemyId: 'other', amount: 6 },
  ]);
});

test('doubling burn respects single and all target modes and only affects living burned enemies', () => {
  const start = makeBattle(['single', 'spread'], {
    enemies: [
      { id: 'target', hp: 20, burn: 2 }, { id: 'other', hp: 20, burn: 3 },
      { id: 'clean', hp: 20 }, { id: 'dead', hp: 0, burn: 4 },
    ],
  });
  const effects = [{ kind: 'double_burn' }];
  const catalog = { single: card('enemy', effects), spread: card('all', effects) };
  const single = play(deepFreeze(start), 'single', catalog);
  const spread = play(deepFreeze(single), 'spread', catalog);
  assert.deepEqual(single.enemies.map(enemy => enemy.burn), [4, 3, 0, 4]);
  assert.deepEqual(spread.enemies.map(enemy => enemy.burn), [8, 6, 0, 4]);
  assert.deepEqual(spread.vfxEvents, []);
});

test('status devour exhausts each matching instance before drawing and scales each reward', () => {
  for (const includeDrawPile of [false, true]) {
    const start = makeBattle(['devour', 'status_burn', 'status_burn', 'normal', { id: 7 }], {
      hp: 75,
      enemies: [
        { id: 'target', hp: 100, shield: 4, trait: { id: 'regen_swarm' } },
        { id: 'dead', hp: 0 },
      ],
    });
    start.drawPile = [{ uid: 'draw-status', id: 'status_ink' }, { uid: 'draw-normal', id: 'drawn' }];
    start.discardPile = [{ uid: 'discard-status', id: 'status_shock' }, { uid: 'discard-normal', id: 'recycled' }];
    start.exhaustPile = [{ uid: 'exhaust-status', id: 'status_old' }];
    start.player.shield = 3;
    const expectedUids = [
      'exhaust-status', ...start.hand.filter(entry => entry.id === 'status_burn').map(entry => entry.uid), 'discard-status',
    ];
    if (includeDrawPile) expectedUids.push('draw-status');
    const count = includeDrawPile ? 4 : 3;
    const devour = card('self', [
      { kind: 'devour_status_cards', includeDrawPile, shieldPer: 2, healPer: 2, damageAllPer: 3, drawPer: 1 },
    ]);
    const next = play(deepFreeze(start), 'devour', { devour });
    assert.deepEqual(next.exhaustPile.map(entry => entry.uid), expectedUids);
    const expectedHand = includeDrawPile ? [7, 'normal', 'drawn', 'recycled']
      : [7, 'normal', 'drawn', 'status_ink', 'recycled'];
    assert.deepEqual(next.hand.map(entry => entry.id), expectedHand);
    assert.deepEqual(next.discardPile.map(entry => entry.id), ['devour']);
    assert.deepEqual(next.drawPile, []);
    assert.deepEqual([next.player.hp, next.player.shield], [80, 3 + 2 * count]);
    assert.deepEqual([next.enemies[0].hp, next.enemies[0].hitByAoeThisTurn], [104 - count * 3, true]);
    assert.deepEqual(next.vfxEvents, [
      { kind: 'hit', vfx: 'acid', targetId: 'target', amount: count * 3, shieldBroken: true, killed: false },
      { kind: 'status_devour', count },
    ]);
  }
});

test('status devour is a safe no-op when no eligible cards are in the selected piles', () => {
  const start = makeBattle(['devour', 'ordinary'], { hp: 50 });
  start.drawPile = [{ uid: 'draw-status', id: 'status_hidden' }];
  start.exhaustPile = [{ uid: 'exhaust-status', id: 'status_old' }];
  const devour = card('self', [{ kind: 'devour_status_cards', shieldPer: 2, healPer: 2, damageAllPer: 3, drawPer: 1 }]);
  const next = play(deepFreeze(start), 'devour', { devour });
  assert.deepEqual([next.player.hp, next.player.shield, next.enemies[0].hp], [50, 0, 100]);
  assert.deepEqual(next.drawPile, start.drawPile);
  assert.deepEqual(next.exhaustPile, start.exhaustPile);
  assert.deepEqual(next.hand.map(entry => entry.id), ['ordinary']);
  assert.deepEqual(next.vfxEvents, []);
});

test('blood leech uses card attack damage and heals independently of damage dealt', () => {
  const start = makeBattle(['leech', 'drain', 'noHeal'], {
    hp: 70, relicIds: ['relic_abyssal_lens'],
    enemies: [
      { id: 'target', hp: 30, shield: 20, vulnerable: 1 },
      { id: 'other', hp: 30, trait: { id: 'regen_swarm' } }, { id: 'dead', hp: 0 },
    ],
  });
  const catalog = {
    noHeal: card('enemy', [{ kind: 'blood_leech', value: 1, heal: 0 }]),
    leech: card('enemy', [{ kind: 'blood_leech', value: 1 }]),
    drain: card('all', [{ kind: 'blood_leech', value: 5, heal: 20 }]),
  };
  const unhealed = play(deepFreeze(start), 'noHeal', catalog);
  assert.equal(unhealed.player.hp, 70);
  const leeched = play(deepFreeze(unhealed), 'leech', catalog);
  assert.deepEqual(leeched.enemies.map(({ hp, shield }) => [hp, shield]), [[30, 10], [30, 0], [0, 0]]);
  assert.equal(leeched.player.hp, 71);
  const drained = play(deepFreeze(leeched), 'drain', catalog);
  assert.equal(drained.player.hp, 80);
  assert.deepEqual(drained.enemies.map(enemy => enemy.hp), [29, 23, 0]);
  assert.equal(drained.enemies[1].hitByAoeThisTurn, true);
});

test('gained rerolls add to the current budget and can be spent through rerollDie', () => {
  const gain = card('self', [{ kind: 'gain_rerolls', value: 3 }]);
  for (const initial of [undefined, 2]) {
    const start = makeBattle(['gain'], { characterId: 'auris' });
    start.player.rerolls = initial;
    const next = play(deepFreeze(start), 'gain', { gain });
    const budget = (initial ?? 0) + 3;
    assert.equal(next.player.rerolls, budget);
    const result = rerollDie(deepFreeze(next), next.dice[0].instanceId, () => 0);
    assert.equal(result.ok, true);
    assert.equal(result.state.player.rerolls, budget - 1);
  }
});

test('dice refresh rerolls only used dice in order, honors zero and capped counts, and leaves the reroll budget intact', () => {
  const { getDieDef } = require('../src/card-characters.js');
  for (const [count, expected] of [[0, 0], [1, 1], [undefined, 2], [4, 2]]) {
    const start = makeBattle(['refresh'], { characterId: 'auris' });
    start.dice[0].used = true;
    start.dice[2].used = true;
    const refresh = card('self', [{ kind: 'refresh_dice', count }]);
    const samples = [0, 0.5];
    let rolls = 0;
    const next = play(deepFreeze(start), 'refresh', { refresh }, undefined, () => samples[rolls++]);
    assert.equal(rolls, expected);
    for (const [order, index] of [0, 2].entries()) {
      const original = start.dice[index];
      const faceIndex = order * 3;
      assert.deepEqual(next.dice[index], order < expected
        ? { ...original, used: false, faceIndex, face: getDieDef(original.dieId).faces[faceIndex] } : original);
    }
    assert.deepEqual(next.dice[1], start.dice[1]);
    assert.equal(next.player.rerolls, start.player.rerolls);
    assert.deepEqual(next.vfxEvents, expected ? [{ kind: 'dice_refresh', count: expected }] : []);
    if (expected > 0) assert.equal(playDie(next, next.dice[0].instanceId).ok, true);
  }
});

test('dice burst applies unused faces in order to all living enemies and arms a crossed virtue once', () => {
  for (const keepUnused of [false, true]) {
    const start = makeBattle(['burst'], {
      characterId: 'auris',
      rng: () => 0.2,
      enemies: [{ id: 'target', hp: 100 }, { id: 'other', hp: 100 }, { id: 'dead', hp: 0 }],
    });
    start.dice[0].used = true;
    start.player.corruption = 45;
    start.discardPile = [{ uid: 'first', id: 'first' }, { uid: 'second', id: 'second' }];
    const burst = card('self', [{ kind: 'trigger_all_dice', keepUnused }]);
    const next = play(deepFreeze(start), 'burst', { burst }, undefined, () => 0);
    assert.deepEqual(next.dice.map(die => die.used), [true, !keepUnused, !keepUnused]);
    assert.deepEqual(next.enemies.map(enemy => enemy.vulnerable), [2, 2, 0]);
    assert.deepEqual(next.hand.map(entry => entry.id), ['first', 'second']);
    assert.deepEqual([next.player.corruption, next.player.power, next.player.cardsPlayedThisTurn], [75, 3, 1]);
    assert.deepEqual(next.vfxEvents, [
      { kind: 'virtue_armed', virtueId: 'phase_flip' }, { kind: 'dice_burst', count: 2 },
    ]);
    assert.equal(next.player.virtues.phase_flip.ready, true);
  }
});

test('dice burst with all dice used is a no-op', () => {
  const start = makeBattle(['burst']);
  start.dice.forEach(die => { die.used = true; });
  const burst = card('self', [{ kind: 'trigger_all_dice' }]);
  const next = play(deepFreeze(start), 'burst', { burst });
  assert.deepEqual(next.dice, start.dice);
  assert.deepEqual(next.vfxEvents, []);
});

test('damage per used die supports default scaling, missing dice and all-target attack modifiers', () => {
  const start = makeBattle(['single', 'wave'], {
    characterId: 'auris', relicIds: ['relic_abyssal_lens'],
    enemies: [{ id: 'target', hp: 100 }, { id: 'other', hp: 100, vulnerable: 1, trait: { id: 'regen_swarm' } }],
  });
  start.dice[0].used = true;
  start.dice[2].used = true;
  const catalog = {
    single: card('enemy', [{ kind: 'damage_per_dice_used' }]),
    wave: card('all', [{ kind: 'damage_per_dice_used', base: 3, perDie: 4 }]),
  };
  const single = play(deepFreeze(start), 'single', catalog);
  assert.deepEqual(single.enemies.map(enemy => enemy.hp), [86, 100]);
  const wave = play(deepFreeze(single), 'wave', catalog);
  assert.deepEqual(wave.enemies.map(enemy => enemy.hp), [73, 80]);
  assert.equal(wave.enemies[1].hitByAoeThisTurn, true);
  const noDice = play(deepFreeze({ ...start, dice: undefined }), 'wave', catalog);
  assert.deepEqual(noDice.enemies.map(enemy => enemy.hp), [95, 92]);
});

test('execution checks post-hit HP against inclusive flat or floored percentage cutoffs', () => {
  for (const [hp, maxHp, shield, cutoff, executed, remainingHp] of [
    [22, 100, 4, {}, true, 0],
    [23, 100, 4, {}, false, 21],
    [33, 103, 4, { percent: 30, threshold: 50 }, false, 31],
    [32, 103, 4, { percent: 30 }, true, 0],
    [26, 100, 4, { threshold: 24 }, true, 0],
    [20, 100, 12, {}, true, 0],
    [3, 100, 0, {}, false, 0],
  ]) {
    const start = makeBattle(['execution'], { enemies: [{ id: 'target', hp, maxHp, shield }] });
    const execution = card('enemy', [{ kind: 'execute_below_hp', value: 6, ...cutoff }]);
    const next = play(deepFreeze(start), 'execution', { execution });
    assert.equal(next.enemies[0].hp, remainingHp);
    assert.equal(next.enemies[0].shield, Math.max(0, shield - 6));
    assert.deepEqual(next.vfxEvents.map(event => event.vfx), executed ? ['pulse', 'abyss'] : ['pulse']);
    assert.equal(next.phase, remainingHp === 0 ? 'victory' : 'player');
  }
});

test('execution’s true damage triggers the phase-two lock on a phase-one boss', () => {
  const boss = encounterEnemy('boss_leviathan');
  const halfHp = Math.floor(boss.maxHp / 2);
  const start = makeBattle(['execution', 'execution'], {
    enemies: [{ ...boss, hp: halfHp + 2, shield: 5 }],
  });
  const execution = card('enemy', [{ kind: 'execute_below_hp', value: 2, threshold: halfHp + 2 }]);
  const phase2 = play(deepFreeze(start), 'execution', { execution }, boss.id);
  assert.deepEqual([phase2.enemies[0].phase, phase2.enemies[0].hp, phase2.enemies[0].shield], [2, halfHp, 19]);
  assert.deepEqual(phase2.vfxEvents.map(event => event.kind), ['hit', 'hit', 'boss_phase2']);
  assert.equal(phase2.vfxEvents[1].killed, false);
  const finished = play(deepFreeze(phase2), 'execution', { execution }, boss.id);
  assert.deepEqual([finished.enemies[0].hp, finished.enemies[0].shield, finished.phase], [0, 17, 'victory']);
});

test('applyEffect gates minCorruption and maxCorruption thresholds at resolution', () => {
  const gated = card('self', [
    { kind: 'shield', value: 5, maxCorruption: 50 },
    { kind: 'gain_power', value: 2, minCorruption: 50 },
    { kind: 'add_corruption', value: 1 },
    { kind: 'shield', value: 3, maxCorruption: 50 },
    { kind: 'draw', value: 1, minCorruption: 50 },
  ]);
  const at49 = makeBattle(['filler', 'gated'], { drawPerTurn: 1 });
  at49.player.corruption = 49;
  const end49 = play(deepFreeze(at49), 'gated', { gated });
  assert.equal(end49.player.shield, 5);
  assert.equal(end49.player.power, 2);
  assert.equal(end49.player.corruption, 50);
  assert.deepEqual(end49.hand.map(entry => entry.id), ['filler']);

  const at48 = makeBattle(['filler', 'gated'], { drawPerTurn: 1 });
  at48.player.corruption = 48;
  const end48 = play(deepFreeze(at48), 'gated', { gated });
  assert.equal(end48.player.shield, 8);
  assert.equal(end48.player.power, 2);
  assert.equal(end48.player.corruption, 49);
  assert.deepEqual(end48.hand.map(entry => entry.id), []);
});

test('noah_harmonic_shield and heph_bastion_protocol gate bonus effects at 50 corruption', () => {
  const Cards = require('../src/cards.js');
  for (const [upgraded, lowShield, highShield] of [[false, 12, 6], [true, 16, 9]]) {
    const low = makeBattle(['extra', { id: 'noah_harmonic_shield', upgraded }], { drawPerTurn: 1 });
    low.player.corruption = 49;
    const lowEnd = play(deepFreeze(low), 'noah_harmonic_shield', Cards);
    assert.equal(lowEnd.player.shield, lowShield);
    assert.equal(lowEnd.hand.length, 0);
    assert.equal(lowEnd.drawPile.length, 1);

    const high = makeBattle(['extra', { id: 'noah_harmonic_shield', upgraded }], { drawPerTurn: 1 });
    high.player.corruption = 50;
    const highEnd = play(deepFreeze(high), 'noah_harmonic_shield', Cards);
    assert.equal(highEnd.player.shield, highShield);
    assert.deepEqual(highEnd.hand.map(entry => entry.id), ['extra']);
  }

  for (const [upgraded, lowShield, highShield] of [[false, 14, 8], [true, 18, 12]]) {
    const low = makeBattle([{ id: 'heph_bastion_protocol', upgraded }]);
    low.player.corruption = 49;
    const lowEnd = play(deepFreeze(low), 'heph_bastion_protocol', Cards);
    assert.equal(lowEnd.player.shield, lowShield);
    assert.equal(lowEnd.player.turrets, 0);
    assert.deepEqual(lowEnd.vfxEvents, []);

    const high = makeBattle([{ id: 'heph_bastion_protocol', upgraded }]);
    high.player.corruption = 50;
    const highEnd = play(deepFreeze(high), 'heph_bastion_protocol', Cards);
    assert.equal(highEnd.player.shield, highShield);
    assert.equal(highEnd.player.turrets, 1);
    assert.deepEqual(highEnd.vfxEvents, [{ kind: 'turret_deploy', amount: 1, total: 1 }]);
  }
});

test('auris_paradox_lance gates base draw and phase_invert at 50 while upgraded stays unconditional', () => {
  const Cards = require('../src/cards.js');

  const baseLow = makeBattle(['extra', 'auris_paradox_lance'], { drawPerTurn: 1 });
  baseLow.player.corruption = 49;
  const baseLowEnd = play(deepFreeze(baseLow), 'auris_paradox_lance', Cards);
  assert.equal(baseLowEnd.enemies[0].hp, 88);
  assert.equal(baseLowEnd.player.corruption, 49);
  assert.equal(baseLowEnd.hand.length, 0);
  assert.equal(baseLowEnd.vfxEvents.some(event => event.kind === 'phase_invert'), false);

  const baseHigh = makeBattle(['extra', 'auris_paradox_lance'], { drawPerTurn: 1 });
  baseHigh.player.corruption = 60;
  const baseHighEnd = play(deepFreeze(baseHigh), 'auris_paradox_lance', Cards);
  assert.equal(baseHighEnd.enemies[0].hp, 84);
  assert.equal(baseHighEnd.player.corruption, 40);
  assert.deepEqual(baseHighEnd.hand.map(entry => entry.id), ['extra']);
  assert.equal(baseHighEnd.vfxEvents.some(event => event.kind === 'phase_invert'), true);

  const upLow = makeBattle(['extra', { id: 'auris_paradox_lance', upgraded: true }], { drawPerTurn: 1 });
  upLow.player.corruption = 49;
  const upLowEnd = play(deepFreeze(upLow), 'auris_paradox_lance', Cards);
  assert.equal(upLowEnd.enemies[0].hp, 84);
  assert.equal(upLowEnd.player.corruption, 51);
  assert.deepEqual(upLowEnd.hand.map(entry => entry.id), ['extra']);
  assert.equal(upLowEnd.vfxEvents.some(event => event.kind === 'phase_invert'), true);
});

test('V8.6 narrative battle modifiers enforce card cap, power/draw/dice deltas, shield multiplier, start corruption, and dice tracking', () => {
  const zeroCostShield = card('self', [{ kind: 'shield', value: 10 }], { cost: 0 });
  const state = makeBattle(['c1', 'c2', 'c3', 'c4'], {
    drawPerTurn: 5,
    modifiers: {
      maxPowerDelta: -1,
      drawPerTurnDelta: -1,
      diceCountDelta: -1,
      maxCardsPerTurn: 3,
      shieldMultiplier: 0.7,
      startCorruptionBonus: 25,
    },
  });
  assert.equal(state.player.maxPower, 2);
  assert.equal(state.drawPerTurn, 4);
  assert.equal(state.dice.length, 1);
  assert.equal(state.player.corruption, 25);
  assert.equal(state.diceUsedThisBattle, 0);
  assert.equal(Battle.getEffectiveCardCap(state), 3);

  const catalog = { c1: zeroCostShield, c2: zeroCostShield, c3: zeroCostShield, c4: zeroCostShield };
  let cur = state;
  for (let i = 0; i < 3; i++) {
    const res = playCard(cur, 0, undefined, catalog, fixedRng);
    assert.equal(res.ok, true);
    cur = res.state;
  }
  assert.equal(cur.player.shield, 21); // 3 * round(10 * 0.7) = 21
  const blocked = playCard(cur, 0, undefined, catalog, fixedRng);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'card-limit-reached');

  const dieRes = playDie(cur, cur.dice[0].instanceId, fixedRng);
  assert.equal(dieRes.ok, true);
  assert.equal(dieRes.state.diceUsedThisBattle, 1);
});

test('V8.6 hidden act 6 spawns exclusive hidden enemies, hidden elites, and ending-adapted ABYSS-Ω aspects', () => {
  const hiddenCombat = createEncounter(6, 'combat', seededRng(7));
  assert.equal(hiddenCombat.length, 2);
  assert.ok(hiddenCombat.every(en => Battle.HIDDEN_ENEMY_TEMPLATES[en.templateId] && en.isHidden));

  const hiddenElite = createEncounter(6, 'elite', () => 0);
  assert.equal(hiddenElite[0].templateId, 'elite_abyss_arbiter');
  assert.equal(hiddenElite[0].hp, 295);

  const routes = [
    ['truth_return', 'omega_ark', 60],
    ['abyss_assimilation', 'omega_hive', 35],
    ['machine_ascension', 'omega_mainframe', 50],
    ['silent_vigil', 'omega_vigil', 45],
  ];
  for (const [route, traitId, bonusShield] of routes) {
    const [omega] = createEncounter(6, 'boss', fixedRng, 'boss_abyss_omega', { endingRoute: route });
    assert.equal(omega.templateId, 'boss_abyss_omega');
    assert.equal(omega.endingRoute, route);
    assert.equal(omega.trait.id, traitId);
    assert.equal(omega.shield, bonusShield);
    assert.equal(omega.hp, 560);
  }
});

test('V8.6 Vela sonar_echo passive and starter relic trigger golden-window bonus damage, draw, and high-cost echo barrage', () => {
  const Cards = require('../src/cards.js');
  const enemy = { id: 'e1', templateId: 'crab', name: 'Crab', hp: 80, maxHp: 80, shield: 0, vulnerable: 0, weak: 0, burn: 0, intents: [{ kind: 'attack', value: 6 }], intentIndex: 0, intent: { kind: 'attack', value: 6 } };
  const state = createBattleState({
    characterId: 'vela',
    relicIds: ['relic_vela_prism_locket'],
    deck: ['vela_echo_torpedo', 'vela_rose_ping', 'nano_shield', 'nano_shield', 'nano_shield', 'pulse_shot'],
    enemies: [enemy],
    rng: () => 0.1,
  });
  assert.equal(state.player.shield, 6);
  assert.equal(state.player.corruption, 40);
  const torpIdx = state.hand.findIndex(c => c.id === 'vela_echo_torpedo');
  assert.ok(torpIdx >= 0);
  const res = playCard(state, torpIdx, 'e1', (id, up) => Cards.getCardDef(id, up), () => 0.1);
  assert.equal(res.ok, true);
  assert.ok(res.vfxEvents.some(e => e.kind === 'passive_trigger' && e.passiveId === 'sonar_echo'));
  assert.ok(res.vfxEvents.some(e => e.kind === 'relic_trigger' && e.relicId === 'relic_vela_prism_locket'));
  assert.ok(res.state.enemies[0].hp < 80 - 20);
});

test('V8.6 Nyx taiji_overload passive and starter relic convert 100% backlash into -5 HP, shield, AOE damage, draw, and full virtue reset', () => {
  const Cards = require('../src/cards.js');
  const enemy = { id: 'e1', templateId: 'crab', name: 'Crab', hp: 60, maxHp: 60, shield: 0, vulnerable: 0, weak: 0, burn: 0, intents: [{ kind: 'attack', value: 6 }], intentIndex: 0, intent: { kind: 'attack', value: 6 } };
  const state = createBattleState({
    characterId: 'nyx',
    relicIds: ['relic_nyx_taiji_core'],
    deck: ['nyx_omega_furnace', 'nano_shield', 'nano_shield', 'nano_shield', 'nano_shield', 'pulse_shot'],
    enemies: [enemy],
    hp: 66,
    maxHp: 66,
    rng: () => 0.1,
  });
  assert.equal(state.player.shield, 6);
  const idx = state.hand.findIndex(c => c.id === 'nyx_omega_furnace');
  assert.ok(idx >= 0);
  const res = playCard(state, idx, 'e1', (id, up) => Cards.getCardDef(id, up), () => 0.1);
  assert.equal(res.ok, true);
  assert.equal(res.state.player.hp, 61);
  assert.equal(res.state.player.shield, 22);
  assert.ok(res.vfxEvents.some(e => e.kind === 'passive_trigger' && e.passiveId === 'taiji_overload'));
  for (const node of res.state.virtueNodes) {
    assert.equal(res.state.player.virtues[node.id].ready, true);
  }
});

test('V9.0 Slay-the-Spire reactive elite and boss card-play skills trigger as expected', () => {
  const skillCard = { ...card('self', [{ kind: 'shield', value: 5 }]), type: 'skill', cost: 0 };
  const attackCard = { ...card('enemy', [damage(6)]), type: 'attack', cost: 0 };
  const catalog = { skill: skillCard, atk: attackCard };

  // 1. elite_void_maw gains +3 permanent bonusAttack when player plays a skill card
  const [maw] = createEncounter(5, 'elite', () => 0.9);
  assert.equal(maw.templateId, 'elite_void_maw');
  const mawRes = playCard(makeBattle(['skill'], { enemies: [maw] }), 0, maw.id, id => catalog[id], fixedRng);
  assert.equal(mawRes.ok, true);
  assert.equal(mawRes.state.enemies[0].bonusAttack, 3);
  assert.ok(mawRes.vfxEvents.some(e => e.kind === 'elite_trigger' && e.label.includes('嗜血狂怒')));

  // 2. elite_abyss_weaver triggers web (+6% corruption & +6 shield) every 3rd card played
  const [weaverBase] = createEncounter(5, 'elite', () => 0);
  assert.equal(weaverBase.templateId, 'elite_abyss_weaver');
  const weaver = { ...weaverBase, shield: 0 };
  let wState = makeBattle(['atk', 'atk', 'atk'], { enemies: [weaver] });
  wState = playCard(wState, 0, weaver.id, id => catalog[id], fixedRng).state;
  wState = playCard(wState, 0, weaver.id, id => catalog[id], fixedRng).state;
  assert.equal(wState.player.corruption, 0);
  const wThird = playCard(wState, 0, weaver.id, id => catalog[id], fixedRng);
  assert.equal(wThird.ok, true);
  assert.equal(wThird.state.player.corruption, 6);
  assert.equal(wThird.state.enemies[0].shield, 6);
  assert.ok(wThird.vfxEvents.some(e => e.kind === 'elite_trigger' && e.label.includes('织网反噬')));

  // 3. boss_siren Phase 2 reacts to skill cards with +5% corruption & +4 HP
  const siren = { ...encounterEnemy('boss_siren'), phase: 2, hp: 70 };
  const sirenRes = playCard(makeBattle(['skill'], { enemies: [siren] }), 0, siren.id, id => catalog[id], fixedRng);
  assert.equal(sirenRes.state.player.corruption, 5);
  assert.equal(sirenRes.state.enemies[0].hp, 74);
  assert.ok(sirenRes.vfxEvents.some(e => e.kind === 'elite_trigger' && e.label.includes('塞壬回响')));

  // 4. boss_warden Phase 2 gains +4 shield when player plays an attack card
  const [wardenBase] = createEncounter(4, 'boss', fixedRng, 'boss_warden');
  const warden = { ...wardenBase, phase: 2, shield: 0 };
  const wardenRes = playCard(makeBattle(['atk'], { enemies: [warden] }), 0, warden.id, id => catalog[id], fixedRng);
  assert.equal(wardenRes.state.enemies[0].shield, 4);
  assert.ok(wardenRes.vfxEvents.some(e => e.kind === 'elite_trigger' && e.label.includes('铁律壁垒')));

  // 5. boss_abyss_zero Phase 2 deals 2 Beat-of-Death damage on every card played
  const [zeroBase] = createEncounter(5, 'boss', fixedRng, 'boss_abyss_zero');
  const zero = { ...zeroBase, phase: 2 };
  const zeroRes = playCard(makeBattle(['atk'], { enemies: [zero], hp: 60 }), 0, zero.id, id => catalog[id], fixedRng);
  assert.equal(zeroRes.state.player.hp, 58);
  assert.ok(zeroRes.vfxEvents.some(e => e.kind === 'elite_trigger' && e.label.includes('深渊脉动')));
});
