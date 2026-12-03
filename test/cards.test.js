'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Cards = require('../src/cards.js');

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const ARCHETYPE_IDS = ['overload', 'siege', 'sonar', 'abyss', 'utility'];

const EXPECTED_CARDS = [
  {
    id: 'pulse_shot',
    name: '脉冲射击',
    archetype: 'overload',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    target: 'enemy',
    vfx: 'pulse',
    exhaust: false,
    effects: [{ kind: 'damage', value: 6 }],
    upgraded: { name: '脉冲射击+', cost: 1, effects: [{ kind: 'damage', value: 9 }] },
  },
  {
    id: 'nano_shield',
    name: '纳米护盾',
    archetype: 'sonar',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    target: 'self',
    vfx: 'shield',
    exhaust: false,
    effects: [{ kind: 'shield', value: 6 }],
    upgraded: { name: '纳米护盾+', cost: 1, effects: [{ kind: 'shield', value: 9 }] },
  },
  {
    id: 'sonar_ping',
    name: '声呐探测',
    archetype: 'sonar',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    target: 'enemy',
    vfx: 'sonar',
    exhaust: false,
    effects: [
      { kind: 'apply_vulnerable', value: 2 },
      { kind: 'draw', value: 1 },
    ],
    upgraded: {
      name: '声呐探测+',
      cost: 1,
      effects: [
        { kind: 'apply_vulnerable', value: 3 },
        { kind: 'draw', value: 1 },
      ],
    },
  },
  {
    id: 'torpedo_salvo',
    name: '高爆鱼雷',
    archetype: 'siege',
    type: 'attack',
    rarity: 'starter',
    cost: 2,
    target: 'enemy',
    vfx: 'torpedo',
    exhaust: false,
    effects: [{ kind: 'damage', value: 14 }],
    upgraded: { name: '高爆鱼雷+', cost: 2, effects: [{ kind: 'damage', value: 19 }] },
  },
  {
    id: 'arc_chain',
    name: '连锁电弧',
    archetype: 'overload',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all',
    vfx: 'emp',
    exhaust: false,
    effects: [
      { kind: 'damage_all', value: 5 },
      { kind: 'draw', value: 1 },
    ],
    upgraded: {
      name: '连锁电弧+',
      cost: 1,
      effects: [
        { kind: 'damage_all', value: 8 },
        { kind: 'draw', value: 1 },
      ],
    },
  },
  {
    id: 'rapid_gatling',
    name: '三联加特林',
    archetype: 'overload',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    vfx: 'pulse',
    exhaust: false,
    effects: [{ kind: 'multi_damage', value: 3, hits: 3 }],
    upgraded: { name: '三联加特林+', cost: 1, effects: [{ kind: 'multi_damage', value: 4, hits: 3 }] },
  },
  {
    id: 'overclock_surge',
    name: '超频充能',
    archetype: 'overload',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    target: 'self',
    vfx: 'emp',
    exhaust: true,
    effects: [
      { kind: 'gain_power', value: 1 },
      { kind: 'draw', value: 1 },
    ],
    upgraded: {
      name: '超频充能+',
      cost: 0,
      effects: [
        { kind: 'gain_power', value: 2 },
        { kind: 'draw', value: 1 },
      ],
    },
  },
  {
    id: 'combo_discharge',
    name: '过载泄流',
    archetype: 'overload',
    type: 'attack',
    rarity: 'rare',
    cost: 1,
    target: 'enemy',
    vfx: 'emp',
    exhaust: false,
    effects: [{ kind: 'combo_damage', base: 6, perCard: 3 }],
    upgraded: { name: '过载泄流+', cost: 1, effects: [{ kind: 'combo_damage', base: 8, perCard: 4 }] },
  },
  {
    id: 'emp_storm',
    name: '雷暴矩阵',
    archetype: 'overload',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all',
    vfx: 'emp',
    exhaust: false,
    effects: [
      { kind: 'damage_all', value: 11 },
      { kind: 'apply_weak', value: 2 },
    ],
    upgraded: {
      name: '雷暴矩阵+',
      cost: 2,
      effects: [
        { kind: 'damage_all', value: 15 },
        { kind: 'apply_weak', value: 2 },
      ],
    },
  },
  {
    id: 'prism_laser',
    name: '棱镜激光',
    archetype: 'siege',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    vfx: 'laser',
    exhaust: false,
    effects: [{ kind: 'damage', value: 9 }],
    upgraded: { name: '棱镜激光+', cost: 1, effects: [{ kind: 'damage', value: 13 }] },
  },
  {
    id: 'acid_spray',
    name: '强酸喷射',
    archetype: 'siege',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    vfx: 'acid',
    exhaust: false,
    effects: [
      { kind: 'damage', value: 4 },
      { kind: 'apply_burn', value: 4 },
    ],
    upgraded: {
      name: '强酸喷射+',
      cost: 1,
      effects: [
        { kind: 'damage', value: 6 },
        { kind: 'apply_burn', value: 6 },
      ],
    },
  },
  {
    id: 'heavy_railgun',
    name: '攻城轨道炮',
    archetype: 'siege',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    vfx: 'torpedo',
    exhaust: false,
    effects: [{ kind: 'damage', value: 18 }],
    upgraded: { name: '攻城轨道炮+', cost: 2, effects: [{ kind: 'damage', value: 24 }] },
  },
  {
    id: 'corrosive_bomb',
    name: '腐蚀深水弹',
    archetype: 'siege',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all',
    vfx: 'acid',
    exhaust: false,
    effects: [
      { kind: 'damage_all', value: 8 },
      { kind: 'apply_burn', value: 5 },
      { kind: 'apply_vulnerable', value: 1 },
    ],
    upgraded: {
      name: '腐蚀深水弹+',
      cost: 2,
      effects: [
        { kind: 'damage_all', value: 11 },
        { kind: 'apply_burn', value: 7 },
        { kind: 'apply_vulnerable', value: 2 },
      ],
    },
  },
  {
    id: 'orbital_strike',
    name: '轨道离子打击',
    archetype: 'siege',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    target: 'all',
    vfx: 'laser',
    exhaust: false,
    effects: [{ kind: 'damage_all', value: 24 }],
    upgraded: { name: '轨道离子打击+', cost: 3, effects: [{ kind: 'damage_all', value: 32 }] },
  },
  {
    id: 'cryo_barrier',
    name: '极寒护障',
    archetype: 'sonar',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    vfx: 'sonar',
    exhaust: false,
    effects: [
      { kind: 'shield', value: 8 },
      { kind: 'purify', value: 10 },
    ],
    upgraded: {
      name: '极寒护障+',
      cost: 1,
      effects: [
        { kind: 'shield', value: 11 },
        { kind: 'purify', value: 15 },
      ],
    },
  },
  {
    id: 'frost_wave',
    name: '冰霜冲击',
    archetype: 'sonar',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all',
    vfx: 'sonar',
    exhaust: false,
    effects: [
      { kind: 'damage_all', value: 4 },
      { kind: 'apply_weak', value: 2 },
    ],
    upgraded: {
      name: '冰霜冲击+',
      cost: 1,
      effects: [
        { kind: 'damage_all', value: 7 },
        { kind: 'apply_weak', value: 2 },
      ],
    },
  },
  {
    id: 'aegis_wall',
    name: '深海铁壁',
    archetype: 'sonar',
    type: 'skill',
    rarity: 'common',
    cost: 2,
    target: 'self',
    vfx: 'shield',
    exhaust: false,
    effects: [{ kind: 'shield', value: 15 }],
    upgraded: { name: '深海铁壁+', cost: 2, effects: [{ kind: 'shield', value: 20 }] },
  },
  {
    id: 'shield_ram',
    name: '护盾撞击',
    archetype: 'sonar',
    type: 'attack',
    rarity: 'rare',
    cost: 1,
    target: 'enemy',
    vfx: 'shield',
    exhaust: false,
    effects: [{ kind: 'shield_slam', mult: 1.0 }],
    upgraded: { name: '护盾撞击+', cost: 1, effects: [{ kind: 'shield_slam', mult: 1.4 }] },
  },
  {
    id: 'nano_repair',
    name: '纳米抢修',
    archetype: 'sonar',
    type: 'skill',
    rarity: 'rare',
    cost: 1,
    target: 'self',
    vfx: 'shield',
    exhaust: true,
    effects: [
      { kind: 'heal', value: 8 },
      { kind: 'shield', value: 5 },
    ],
    upgraded: {
      name: '纳米抢修+',
      cost: 1,
      effects: [
        { kind: 'heal', value: 12 },
        { kind: 'shield', value: 7 },
      ],
    },
  },
  {
    id: 'abyss_whisper',
    name: '深渊低语',
    archetype: 'abyss',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    target: 'self',
    vfx: 'abyss',
    exhaust: false,
    effects: [
      { kind: 'draw', value: 2 },
      { kind: 'add_corruption', value: 15 },
    ],
    upgraded: {
      name: '深渊低语+',
      cost: 0,
      effects: [
        { kind: 'draw', value: 3 },
        { kind: 'add_corruption', value: 15 },
      ],
    },
  },
  {
    id: 'void_lance',
    name: '虚空贯刺',
    archetype: 'abyss',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    vfx: 'abyss',
    exhaust: false,
    effects: [
      { kind: 'damage', value: 13 },
      { kind: 'add_corruption', value: 15 },
    ],
    upgraded: {
      name: '虚空贯刺+',
      cost: 1,
      effects: [
        { kind: 'damage', value: 18 },
        { kind: 'add_corruption', value: 15 },
      ],
    },
  },
  {
    id: 'gravity_crush',
    name: '黑洞坍缩',
    archetype: 'abyss',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all',
    vfx: 'gravity',
    exhaust: false,
    effects: [
      { kind: 'damage_all', value: 16 },
      { kind: 'apply_vulnerable', value: 2 },
      { kind: 'add_corruption', value: 20 },
    ],
    upgraded: {
      name: '黑洞坍缩+',
      cost: 2,
      effects: [
        { kind: 'damage_all', value: 22 },
        { kind: 'apply_vulnerable', value: 2 },
        { kind: 'add_corruption', value: 20 },
      ],
    },
  },
  {
    id: 'purify_beam',
    name: '净化射线',
    archetype: 'abyss',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    vfx: 'sonar',
    exhaust: false,
    effects: [
      { kind: 'damage', value: 7 },
      { kind: 'purify', value: 20 },
    ],
    upgraded: {
      name: '净化射线+',
      cost: 1,
      effects: [
        { kind: 'damage', value: 10 },
        { kind: 'purify', value: 25 },
      ],
    },
  },
  {
    id: 'abyss_nova',
    name: '深渊超新星',
    archetype: 'abyss',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all',
    vfx: 'abyss',
    exhaust: true,
    effects: [
      { kind: 'damage_all', value: 26 },
      { kind: 'add_corruption', value: 30 },
    ],
    upgraded: {
      name: '深渊超新星+',
      cost: 2,
      effects: [
        { kind: 'damage_all', value: 34 },
        { kind: 'add_corruption', value: 25 },
      ],
    },
  },
];

const VALID_ARCHETYPES = new Set(ARCHETYPE_IDS);
const VALID_TYPES = new Set(['attack', 'skill', 'power']);
const VALID_RARITIES = new Set(['starter', 'common', 'rare']);
const VALID_TARGETS = new Set(['enemy', 'all', 'self']);
const VALID_VFX = new Set(['pulse', 'laser', 'emp', 'torpedo', 'acid', 'gravity', 'sonar', 'shield', 'abyss']);
const VALID_EFFECT_KINDS = new Set([
  'damage',
  'damage_all',
  'multi_damage',
  'combo_damage',
  'shield_slam',
  'shield',
  'draw',
  'gain_power',
  'apply_vulnerable',
  'apply_weak',
  'apply_burn',
  'heal',
  'add_corruption',
  'purify',
]);

test('browser global and CommonJS export expose the same AbyssCards API', () => {
  assert.equal(globalThis.AbyssCards, Cards);
  assert.equal(typeof Cards.getCardDef, 'function');
  assert.equal(typeof Cards.drawRewardChoices, 'function');
});

test('ARCHETYPES is a frozen map of the five required archetypes', () => {
  assert.equal(Object.isFrozen(Cards.ARCHETYPES), true);
  assert.deepEqual(Object.keys(Cards.ARCHETYPES), ARCHETYPE_IDS);

  for (const id of ARCHETYPE_IDS) {
    const archetype = Cards.ARCHETYPES[id];
    assert.equal(Object.isFrozen(archetype), true);
    assert.equal(archetype.id, id);
    assert.equal(typeof archetype.name, 'string');
    assert.equal(typeof archetype.color, 'string');
    assert.equal(typeof archetype.icon, 'string');
  }
});

test('CARDS is a frozen map of 24 deeply frozen card objects', () => {
  assert.equal(Object.isFrozen(Cards.CARDS), true);
  assert.equal(Object.keys(Cards.CARDS).length, 24);

  for (const [id, card] of Object.entries(Cards.CARDS)) {
    assert.equal(Object.isFrozen(card), true, id);
    assert.equal(card.id, id);
    assert.equal(typeof card.name, 'string');
    assert.ok(VALID_ARCHETYPES.has(card.archetype), `${id} archetype`);
    assert.ok(VALID_TYPES.has(card.type), `${id} type`);
    assert.ok(VALID_RARITIES.has(card.rarity), `${id} rarity`);
    assert.equal(Number.isInteger(card.cost), true, `${id} cost integer`);
    assert.ok(card.cost >= 0 && card.cost <= 3, `${id} cost range`);
    assert.ok(VALID_TARGETS.has(card.target), `${id} target`);
    assert.ok(VALID_VFX.has(card.vfx), `${id} vfx`);
    assert.equal(typeof card.exhaust, 'boolean', `${id} exhaust`);
    assert.equal(typeof card.desc, 'string', `${id} desc`);

    assert.equal(Array.isArray(card.effects), true, `${id} effects array`);
    assert.equal(Object.isFrozen(card.effects), true, `${id} effects frozen`);
    assert.ok(card.effects.length >= 1, `${id} has effects`);

    for (const effect of card.effects) {
      assert.equal(Object.isFrozen(effect), true, `${id} effect frozen`);
      assert.ok(VALID_EFFECT_KINDS.has(effect.kind), `${id} effect kind ${effect.kind}`);
    }

    assert.equal(Object.isFrozen(card.upgraded), true, `${id} upgraded frozen`);
    assert.equal(typeof card.upgraded.name, 'string', `${id} upgraded name`);
    assert.equal(Number.isInteger(card.upgraded.cost), true, `${id} upgraded cost integer`);
    assert.equal(typeof card.upgraded.desc, 'string', `${id} upgraded desc`);
    assert.equal(Array.isArray(card.upgraded.effects), true, `${id} upgraded effects array`);
    assert.equal(Object.isFrozen(card.upgraded.effects), true, `${id} upgraded effects frozen`);
  }
});

test('CARD_ORDER is frozen, has 24 unique ids, and matches CARDS keys', () => {
  assert.equal(Object.isFrozen(Cards.CARD_ORDER), true);
  assert.equal(Cards.CARD_ORDER.length, 24);
  assert.equal(new Set(Cards.CARD_ORDER).size, 24);
  assert.deepEqual(Cards.CARD_ORDER, Object.keys(Cards.CARDS));
});

test('CARD_ORDER matches the required V8.1 catalog order', () => {
  assert.deepEqual(
    Cards.CARD_ORDER,
    EXPECTED_CARDS.map((card) => card.id),
  );
});

test('STARTER_DECK is the exact frozen V8.1 starter deck', () => {
  assert.equal(Object.isFrozen(Cards.STARTER_DECK), true);
  assert.deepEqual(Cards.STARTER_DECK, [
    'pulse_shot',
    'pulse_shot',
    'pulse_shot',
    'pulse_shot',
    'nano_shield',
    'nano_shield',
    'nano_shield',
    'nano_shield',
    'sonar_ping',
    'torpedo_salvo',
  ]);
});

test('every card matches its required metadata, base effects, and upgraded effects', () => {
  for (const expected of EXPECTED_CARDS) {
    const card = Cards.CARDS[expected.id];

    assert.equal(card.name, expected.name, `${expected.id} name`);
    assert.equal(card.archetype, expected.archetype, `${expected.id} archetype`);
    assert.equal(card.type, expected.type, `${expected.id} type`);
    assert.equal(card.rarity, expected.rarity, `${expected.id} rarity`);
    assert.equal(card.cost, expected.cost, `${expected.id} cost`);
    assert.equal(card.target, expected.target, `${expected.id} target`);
    assert.equal(card.vfx, expected.vfx, `${expected.id} vfx`);
    assert.equal(card.exhaust, expected.exhaust, `${expected.id} exhaust`);
    assert.deepEqual(card.effects, expected.effects, `${expected.id} effects`);
    assert.equal(card.upgraded.name, expected.upgraded.name, `${expected.id} upgraded name`);
    assert.equal(card.upgraded.cost, expected.upgraded.cost, `${expected.id} upgraded cost`);
    assert.deepEqual(card.upgraded.effects, expected.upgraded.effects, `${expected.id} upgraded effects`);
  }
});

test('getCardDef returns the frozen base card for a valid id', () => {
  for (const id of Cards.CARD_ORDER) {
    assert.equal(Cards.getCardDef(id), Cards.CARDS[id]);
    assert.equal(Object.isFrozen(Cards.getCardDef(id)), true);
  }
});

test('getCardDef resolves upgraded overrides onto the base card without mutating it', () => {
  for (const id of Cards.CARD_ORDER) {
    const base = Cards.CARDS[id];
    const baseSnapshot = JSON.parse(JSON.stringify(base));
    const upgraded = Cards.getCardDef(id, true);

    assert.equal(Object.isFrozen(upgraded), true);
    assert.equal(upgraded.id, base.id);
    assert.equal(upgraded.name, base.upgraded.name);
    assert.equal(upgraded.archetype, base.archetype);
    assert.equal(upgraded.type, base.type);
    assert.equal(upgraded.rarity, base.rarity);
    assert.equal(upgraded.cost, base.upgraded.cost);
    assert.equal(upgraded.target, base.target);
    assert.equal(upgraded.vfx, base.vfx);
    assert.equal(upgraded.exhaust, base.exhaust);
    assert.equal(upgraded.desc, base.upgraded.desc);
    assert.deepEqual(upgraded.effects, base.upgraded.effects);
    assert.deepEqual(JSON.parse(JSON.stringify(base)), baseSnapshot);
  }
});

test('getCardDef only treats upgraded === true as upgraded', () => {
  assert.equal(Cards.getCardDef('pulse_shot', true).name, '脉冲射击+');
  assert.equal(Cards.getCardDef('pulse_shot', false), Cards.CARDS.pulse_shot);
  assert.equal(Cards.getCardDef('pulse_shot', 1), Cards.CARDS.pulse_shot);
  assert.equal(Cards.getCardDef('pulse_shot', 'true'), Cards.CARDS.pulse_shot);
  assert.equal(Cards.getCardDef('pulse_shot', undefined), Cards.CARDS.pulse_shot);
});

test('getCardDef returns null for invalid ids', () => {
  assert.equal(Cards.getCardDef('missing'), null);
  assert.equal(Cards.getCardDef(''), null);
  assert.equal(Cards.getCardDef(undefined), null);
  assert.equal(Cards.getCardDef(null), null);
  assert.equal(Cards.getCardDef(42), null);
  assert.equal(Cards.getCardDef({}), null);
  assert.equal(Cards.getCardDef([]), null);
});

test('drawRewardChoices draws distinct non-starter card ids deterministically', () => {
  const first = Cards.drawRewardChoices(3, makeRng(42));
  const second = Cards.drawRewardChoices(3, makeRng(42));

  assert.deepEqual(first, second);
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3);

  for (const id of first) {
    assert.equal(Cards.CARD_ORDER.includes(id), true);
    assert.notEqual(Cards.CARDS[id].rarity, 'starter');
  }
});

test('drawRewardChoices never returns starter cards', () => {
  const zeroRng = () => 0;
  const choices = Cards.drawRewardChoices(20, zeroRng);

  assert.equal(choices.length, 20);
  assert.equal(new Set(choices).size, 20);

  for (const id of choices) {
    assert.notEqual(Cards.CARDS[id].rarity, 'starter');
  }
});

test('drawRewardChoices excludes excludeIds and does not mutate the input', () => {
  const excludeIds = ['arc_chain', 'prism_laser', 'abyss_whisper'];
  const excludeSnapshot = excludeIds.slice();
  const choices = Cards.drawRewardChoices(5, makeRng(7), excludeIds);

  assert.equal(choices.length, 5);
  assert.equal(new Set(choices).size, 5);

  for (const id of choices) {
    assert.equal(excludeIds.includes(id), false);
    assert.notEqual(Cards.CARDS[id].rarity, 'starter');
  }

  assert.deepEqual(excludeIds, excludeSnapshot);
});

test('drawRewardChoices sanitizes count and defaults to 3', () => {
  assert.equal(Cards.drawRewardChoices(undefined, makeRng(1)).length, 3);
  assert.equal(Cards.drawRewardChoices(NaN, makeRng(1)).length, 3);
  assert.equal(Cards.drawRewardChoices(0, makeRng(1)).length, 0);
  assert.equal(Cards.drawRewardChoices(-5, makeRng(1)).length, 0);
  assert.equal(Cards.drawRewardChoices(1.9, makeRng(1)).length, 1);
  assert.equal(Cards.drawRewardChoices(100, makeRng(1)).length, 20);
});

test('drawRewardChoices depletes to empty when every non-starter card is excluded', () => {
  const nonStarters = Cards.CARD_ORDER.filter((id) => Cards.CARDS[id].rarity !== 'starter');

  assert.equal(nonStarters.length, 20);
  assert.deepEqual(Cards.drawRewardChoices(3, makeRng(5), nonStarters), []);
});

test('drawRewardChoices treats non-array excludeIds as empty', () => {
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), null).length, 3);
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), undefined).length, 3);
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), 'arc_chain').length, 3);
});
