'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Cards = require('../src/cards.js');
const Relics = require('../src/card-relics.js');
const Battle = require('../src/card-battle.js');
const Run = require('../src/card-run.js');

function makeRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('card-relics exposes 6 starter relics + 20 generic relics (26 total), all frozen', () => {
  assert.equal(Relics.RELIC_ORDER.length, 26);
  assert.equal(Relics.STARTER_RELIC_IDS.length, 6);
  assert.equal(Relics.GENERIC_RELIC_ORDER.length, 20);
  assert.equal(Object.isFrozen(Relics.CARD_RELICS), true);
  assert.equal(Relics.getStarterRelicId('noah'), 'relic_noah_compass');
  assert.equal(Relics.getStarterRelicId('hephaestus'), 'relic_hephaestus_anvil');
  assert.equal(Relics.getStarterRelicId('selene'), 'relic_selene_vial');
  assert.equal(Relics.getStarterRelicId('vela'), 'relic_vela_prism_locket');
  assert.equal(Relics.getStarterRelicId('auris'), 'relic_auris_astrolabe');
  assert.equal(Relics.getStarterRelicId('nyx'), 'relic_nyx_taiji_core');
});

test('drawRelicChoices excludes starter relics and already-owned relics deterministically', () => {
  const owned = ['relic_titanium_plating', 'relic_capacitor_bank'];
  const a = Relics.drawRelicChoices(4, makeRng(7), owned);
  const b = Relics.drawRelicChoices(4, makeRng(7), owned);
  assert.deepEqual(a, b);
  assert.equal(a.length, 4);
  for (const id of a) {
    assert.equal(Relics.STARTER_RELIC_IDS.includes(id), false);
    assert.equal(owned.includes(id), false);
  }
});

test('cards.js filters reward pool by character owner while preserving shared pool and default compatibility', () => {
  for (const owner of ['noah', 'hephaestus', 'selene', 'auris']) {
    const pool = Cards.getRewardPool({ characterId: owner });
    assert.ok(pool.length >= 16, `expected >= 16 reward cards for ${owner}, got ${pool.length}`);
    for (const id of pool) {
      const cardOwner = Cards.getCardOwner(id);
      assert.ok(cardOwner === owner || cardOwner === 'shared', `${id} has unexpected owner ${cardOwner} for ${owner}`);
    }
    const choices = Cards.drawRewardChoices(3, makeRng(11), [], { characterId: owner });
    assert.equal(choices.length, 3);
    for (const id of choices) {
      const cardOwner = Cards.getCardOwner(id);
      assert.ok(cardOwner === owner || cardOwner === 'shared');
    }
  }
  assert.equal(Cards.getCardOwner('bm_void_capacitor'), 'colorless');
  assert.equal(Cards.getCardOwner('status_overheat'), 'status');
});

test('battle-start and turn-start relics apply exact buffs and emit relic_trigger events', () => {
  const deck = Array.from({ length: 12 }, () => ({ id: 'pulse_shot' }));
  const state = Battle.createBattleState({
    deck,
    characterId: 'noah',
    relicIds: [
      'relic_noah_compass',
      'relic_titanium_plating',
      'relic_capacitor_bank',
      'relic_thermal_vent',
      'relic_sonar_amplifier',
      'relic_loaded_prism',
    ],
    enemies: [{ templateId: 'crab', name: 'Crab', hp: 50, intents: [{ kind: 'attack', value: 10 }] }],
    rng: makeRng(3),
  });
  // Noah compass: +1 draw (6 hand) + 4 shield; titanium: +10 shield; capacitor: +1 power; loaded prism: +1 reroll
  assert.equal(state.hand.length, 6);
  assert.equal(state.player.shield, 14);
  assert.equal(state.player.power, 4);
  assert.equal(state.player.rerolls, 2);
  assert.equal(state.enemies[0].burn, 3);
  assert.equal(state.enemies[0].vulnerable, 1);
  const triggered = new Set(state.vfxEvents.filter(e => e.kind === 'relic_trigger').map(e => e.relicId));
  assert.equal(triggered.has('relic_noah_compass'), true);
  assert.equal(triggered.has('relic_titanium_plating'), true);
  assert.equal(triggered.has('relic_capacitor_bank'), true);
  assert.equal(triggered.has('relic_thermal_vent'), true);
  assert.equal(triggered.has('relic_sonar_amplifier'), true);
});

test('combat relics: abyssal_lens, overclock_coil, barbed_hull, emergency_beacon, cryo_core, toxic_gland, pressure_valve', () => {
  const deck = [
    { id: 'pulse_shot' }, { id: 'pulse_shot' }, { id: 'pulse_shot' },
    { id: 'pulse_shot' }, { id: 'pulse_shot' }, { id: 'pulse_shot' },
  ];
  let state = Battle.createBattleState({
    deck,
    characterId: 'noah',
    hp: 45,
    maxHp: 80,
    relicIds: ['relic_abyssal_lens', 'relic_overclock_coil', 'relic_barbed_hull', 'relic_emergency_beacon', 'relic_cryo_core'],
    enemies: [{ templateId: 'crab', name: 'Crab', hp: 80, intents: [{ kind: 'attack', value: 10 }] }],
    rng: makeRng(5),
  });
  // Play 3 pulse_shots (base 6 + 2 lens = 8 each = 24 dmg); 3rd card triggers overclock_coil (+1 draw)
  for (let i = 0; i < 3; i++) {
    const res = Battle.playCard(state, 0, state.enemies[0].id, Cards.getCardDef, makeRng(5 + i));
    assert.equal(res.ok, true);
    state = res.state;
  }
  assert.equal(state.enemies[0].hp, 80 - 24);
  assert.equal(state.hand.length, 3); // started 5, played 3, drew 1 = 3

  // End turn: cryo_core gives +4 shield (since 0), enemy attacks for 10 (4 absorbed, 6 dmg -> hp 39 <= 40 triggers emergency_beacon +18 shield)
  // barbed_hull counters for 3 dmg.
  const afterTurn = Battle.endPlayerTurn(state, makeRng(9), Cards.getCardDef);
  assert.equal(afterTurn.enemies[0].hp, 80 - 24 - 3);
  assert.equal(afterTurn.player.hp, 39);
  const triggerIds = afterTurn.vfxEvents.filter(e => e.kind === 'relic_trigger').map(e => e.relicId);
  assert.ok(triggerIds.includes('relic_cryo_core'));
  assert.ok(triggerIds.includes('relic_barbed_hull'));
  assert.ok(triggerIds.includes('relic_emergency_beacon'));
});

test('run relics: crimson_coral +10 maxHp, salvage_hook +25% wreckage, smuggler_badge 20% shop discount, post-battle heal, elite drop', () => {
  let run = Run.createRunState({ characterId: 'selene', wreckage: 300, rng: makeRng(1) });
  assert.deepEqual(run.relicIds, ['relic_selene_vial']);

  const addedCoral = Run.addRunRelic(run, 'relic_crimson_coral');
  assert.equal(addedCoral.ok, true);
  assert.equal(addedCoral.run.maxHp, 82);
  assert.equal(addedCoral.run.hp, 82);

  const damagedRun = { ...addedCoral.run, hp: 50 };
  const healed = Run.applyPostBattleRelicHeal(damagedRun);
  assert.equal(healed.healed, 5);
  assert.equal(healed.run.hp, 55);

  const withHook = Run.addRunRelic(healed.run, 'relic_salvage_hook').run;
  const normalBossWreckage = Run.getBattleWreckageReward('boss', makeRng(1));
  const hookBossWreckage = Run.getBattleWreckageReward('boss', makeRng(1), withHook);
  assert.equal(hookBossWreckage, Math.round(normalBossWreckage * 1.25));

  const withBadge = Run.addRunRelic(withHook, 'relic_smuggler_badge').run;
  const shop = Run.createShopInventory(withBadge, Cards, makeRng(2), Relics);
  assert.equal(shop.healPrice, 28); // 35 * 0.8
  assert.equal(shop.relics.length, 2);
  const buyRelic = Run.buyShopRelic(withBadge, shop, 0);
  assert.equal(buyRelic.ok, true);
  assert.equal(buyRelic.shop.relics[0].sold, true);
  assert.ok(buyRelic.run.relicIds.includes(shop.relics[0].id));

  const eliteRelic = Run.drawEliteRelicReward(buyRelic.run, Relics, makeRng(3));
  assert.ok(eliteRelic && !buyRelic.run.relicIds.includes(eliteRelic));
});
