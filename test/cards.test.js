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
const EXPECTED_ARCHETYPE_COUNTS = { overload: 10, siege: 10, sonar: 10, abyss: 10, utility: 12 };

const VALID_TYPES = new Set(['attack', 'skill', 'power']);
const VALID_RARITIES = new Set(['starter', 'common', 'uncommon', 'rare']);
const VALID_TARGETS = new Set(['enemy', 'all', 'self']);
const VALID_VFX = new Set(['pulse', 'laser', 'emp', 'torpedo', 'acid', 'gravity', 'sonar', 'shield', 'abyss']);
const VALID_ULT_VFX = new Set([
  'supernova', 'blackhole', 'depth_barrage', 'emp_storm', 'railgun_pierce', 'purify_cataclysm',
  'noah_sonar_array', 'noah_orbital_barrage', 'noah_overclock_blitz',
  'heph_turret_matrix', 'heph_anvil_drop', 'heph_fortress_nova',
  'selene_plague_burst', 'selene_crimson_tide', 'selene_alchemy_devour',
  'auris_quantum_storm', 'auris_phase_cataclysm', 'auris_void_execute',
]);
const STATUS_CARD_IDS = ['status_overheat', 'status_siren_echo', 'status_jam'];
const VALID_STATUS_PILES = new Set(['discard', 'hand']);
const VALID_EFFECT_KINDS = new Set([
  'damage',
  'damage_all',
  'multi_damage',
  'combo_damage',
  'damage_per_card_played',
  'damage_per_dice_used',
  'blood_leech',
  'execute_below_hp',
  'detonate_burn',
  'double_burn',
  'devour_status_cards',
  'phase_invert',
  'gain_rerolls',
  'refresh_dice',
  'trigger_all_dice',
  'shield_slam',
  'shield_burst_all',
  'shield',
  'shield_per_card_played',
  'shield_per_turret',
  'double_shield',
  'gain_turrets',
  'turret_salvo',
  'gain_thorns',
  'draw',
  'gain_power',
  'apply_vulnerable',
  'apply_weak',
  'apply_burn',
  'heal',
  'add_corruption',
  'set_corruption',
  'purify',
  'consume_corruption_damage_all',
  'purify_to_shield',
  'damage_if_resonant',
  'shield_if_pure',
  'self_damage',
  'self_vulnerable',
  'self_weak',
  'lose_shield',
  'add_status_card',
]);

const ORIGINAL_CARD_IDS = [
  'pulse_shot',
  'nano_shield',
  'sonar_ping',
  'torpedo_salvo',
  'arc_chain',
  'rapid_gatling',
  'overclock_surge',
  'combo_discharge',
  'emp_storm',
  'prism_laser',
  'acid_spray',
  'heavy_railgun',
  'corrosive_bomb',
  'orbital_strike',
  'cryo_barrier',
  'frost_wave',
  'aegis_wall',
  'shield_ram',
  'nano_repair',
  'abyss_whisper',
  'void_lance',
  'gravity_crush',
  'purify_beam',
  'abyss_nova',
];

const ORIGINAL_CARDS = [
  {
    id: 'pulse_shot', name: '脉冲射击', archetype: 'overload', type: 'attack', rarity: 'starter',
    cost: 1, target: 'enemy', vfx: 'pulse', exhaust: false, desc: '造成 6 点伤害。',
    effects: [{ kind: 'damage', value: 6 }],
    upgraded: { name: '脉冲射击+', cost: 1, desc: '造成 9 点伤害。', effects: [{ kind: 'damage', value: 9 }] },
  },
  {
    id: 'nano_shield', name: '纳米护盾', archetype: 'sonar', type: 'skill', rarity: 'starter',
    cost: 1, target: 'self', vfx: 'shield', exhaust: false, desc: '获得 6 点护盾。',
    effects: [{ kind: 'shield', value: 6 }],
    upgraded: { name: '纳米护盾+', cost: 1, desc: '获得 9 点护盾。', effects: [{ kind: 'shield', value: 9 }] },
  },
  {
    id: 'sonar_ping', name: '声呐探测', archetype: 'sonar', type: 'skill', rarity: 'starter',
    cost: 1, target: 'enemy', vfx: 'sonar', exhaust: false, desc: '施加 2 层易伤，抽 1 张牌。',
    effects: [{ kind: 'apply_vulnerable', value: 2 }, { kind: 'draw', value: 1 }],
    upgraded: {
      name: '声呐探测+', cost: 1, desc: '施加 3 层易伤，抽 1 张牌。',
      effects: [{ kind: 'apply_vulnerable', value: 3 }, { kind: 'draw', value: 1 }],
    },
  },
  {
    id: 'torpedo_salvo', name: '高爆鱼雷', archetype: 'siege', type: 'attack', rarity: 'starter',
    cost: 2, target: 'enemy', vfx: 'torpedo', exhaust: false, desc: '造成 14 点伤害。',
    effects: [{ kind: 'damage', value: 14 }],
    upgraded: { name: '高爆鱼雷+', cost: 2, desc: '造成 19 点伤害。', effects: [{ kind: 'damage', value: 19 }] },
  },
  {
    id: 'arc_chain', name: '连锁电弧', archetype: 'overload', type: 'attack', rarity: 'common',
    cost: 1, target: 'all', vfx: 'emp', exhaust: false, desc: '对所有敌人造成 5 点伤害，抽 1 张牌。',
    effects: [{ kind: 'damage_all', value: 5 }, { kind: 'draw', value: 1 }],
    upgraded: {
      name: '连锁电弧+', cost: 1, desc: '对所有敌人造成 8 点伤害，抽 1 张牌。',
      effects: [{ kind: 'damage_all', value: 8 }, { kind: 'draw', value: 1 }],
    },
  },
  {
    id: 'rapid_gatling', name: '三联加特林', archetype: 'overload', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'pulse', exhaust: false, desc: '造成 3 点伤害 3 次。',
    effects: [{ kind: 'multi_damage', value: 3, hits: 3 }],
    upgraded: { name: '三联加特林+', cost: 1, desc: '造成 4 点伤害 3 次。', effects: [{ kind: 'multi_damage', value: 4, hits: 3 }] },
  },
  {
    id: 'overclock_surge', name: '超频充能', archetype: 'overload', type: 'skill', rarity: 'common',
    cost: 0, target: 'self', vfx: 'emp', exhaust: true, desc: '获得 1 点电力，抽 1 张牌。消耗。',
    effects: [{ kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 }],
    upgraded: {
      name: '超频充能+', cost: 0, desc: '获得 2 点电力，抽 1 张牌。消耗。',
      effects: [{ kind: 'gain_power', value: 2 }, { kind: 'draw', value: 1 }],
    },
  },
  {
    id: 'combo_discharge', name: '过载泄流', archetype: 'overload', type: 'attack', rarity: 'rare',
    cost: 1, target: 'enemy', vfx: 'emp', exhaust: false, desc: '造成 6 点伤害，本回合每打出 1 张牌 +3 伤害。',
    effects: [{ kind: 'combo_damage', base: 6, perCard: 3 }],
    upgraded: { name: '过载泄流+', cost: 1, desc: '造成 8 点伤害，本回合每打出 1 张牌 +4 伤害。', effects: [{ kind: 'combo_damage', base: 8, perCard: 4 }] },
  },
  {
    id: 'emp_storm', name: '电磁风暴', archetype: 'overload', type: 'attack', rarity: 'rare',
    cost: 2, target: 'all', vfx: 'emp', ultVfx: 'emp_storm', exhaust: false,
    desc: '对所有敌人造成 13 点伤害，施加 2 层虚弱，自身获得 1 层虚弱。',
    effects: [{ kind: 'damage_all', value: 13 }, { kind: 'apply_weak', value: 2 }, { kind: 'self_weak', value: 1 }],
    upgraded: {
      name: '电磁风暴+', cost: 2, desc: '对所有敌人造成 17 点伤害，施加 2 层虚弱，自身获得 1 层虚弱。',
      effects: [{ kind: 'damage_all', value: 17 }, { kind: 'apply_weak', value: 2 }, { kind: 'self_weak', value: 1 }],
    },
  },
  {
    id: 'prism_laser', name: '棱镜激光', archetype: 'siege', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'laser', ultVfx: 'railgun_pierce', exhaust: false, desc: '造成 9 点伤害。',
    effects: [{ kind: 'damage', value: 9 }],
    upgraded: { name: '棱镜激光+', cost: 1, desc: '造成 13 点伤害。', effects: [{ kind: 'damage', value: 13 }] },
  },
  {
    id: 'acid_spray', name: '强酸喷射', archetype: 'siege', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'acid', exhaust: false, desc: '造成 4 点伤害，施加 4 层灼烧。',
    effects: [{ kind: 'damage', value: 4 }, { kind: 'apply_burn', value: 4 }],
    upgraded: {
      name: '强酸喷射+', cost: 1, desc: '造成 6 点伤害，施加 6 层灼烧。',
      effects: [{ kind: 'damage', value: 6 }, { kind: 'apply_burn', value: 6 }],
    },
  },
  {
    id: 'heavy_railgun', name: '攻城轨道炮', archetype: 'siege', type: 'attack', rarity: 'common',
    cost: 2, target: 'enemy', vfx: 'torpedo', ultVfx: 'railgun_pierce', exhaust: false,
    desc: '造成 20 点伤害，自身获得 1 层易伤。',
    effects: [{ kind: 'damage', value: 20 }, { kind: 'self_vulnerable', value: 1 }],
    upgraded: {
      name: '攻城轨道炮+', cost: 2, desc: '造成 26 点伤害，自身获得 1 层易伤。',
      effects: [{ kind: 'damage', value: 26 }, { kind: 'self_vulnerable', value: 1 }],
    },
  },
  {
    id: 'corrosive_bomb', name: '腐蚀深水弹', archetype: 'siege', type: 'attack', rarity: 'rare',
    cost: 2, target: 'all', vfx: 'acid', exhaust: false, desc: '对所有敌人造成 8 点伤害，施加 5 层灼烧和 1 层易伤。',
    effects: [{ kind: 'damage_all', value: 8 }, { kind: 'apply_burn', value: 5 }, { kind: 'apply_vulnerable', value: 1 }],
    upgraded: {
      name: '腐蚀深水弹+', cost: 2, desc: '对所有敌人造成 11 点伤害，施加 7 层灼烧和 2 层易伤。',
      effects: [{ kind: 'damage_all', value: 11 }, { kind: 'apply_burn', value: 7 }, { kind: 'apply_vulnerable', value: 2 }],
    },
  },
  {
    id: 'orbital_strike', name: '轨道离子打击', archetype: 'siege', type: 'attack', rarity: 'rare',
    cost: 3, target: 'all', vfx: 'laser', ultVfx: 'depth_barrage', exhaust: false,
    desc: '对所有敌人造成 28 点伤害，无视护盾自损 4 HP。',
    effects: [{ kind: 'damage_all', value: 28 }, { kind: 'self_damage', value: 4 }],
    upgraded: {
      name: '轨道离子打击+', cost: 3, desc: '对所有敌人造成 36 点伤害，无视护盾自损 4 HP。',
      effects: [{ kind: 'damage_all', value: 36 }, { kind: 'self_damage', value: 4 }],
    },
  },
  {
    id: 'cryo_barrier', name: '极寒护障', archetype: 'sonar', type: 'skill', rarity: 'common',
    cost: 1, target: 'self', vfx: 'sonar', exhaust: false, desc: '获得 8 点护盾，净化 10 点腐化。',
    effects: [{ kind: 'shield', value: 8 }, { kind: 'purify', value: 10 }],
    upgraded: {
      name: '极寒护障+', cost: 1, desc: '获得 11 点护盾，净化 15 点腐化。',
      effects: [{ kind: 'shield', value: 11 }, { kind: 'purify', value: 15 }],
    },
  },
  {
    id: 'frost_wave', name: '冰霜冲击', archetype: 'sonar', type: 'attack', rarity: 'common',
    cost: 1, target: 'all', vfx: 'sonar', exhaust: false, desc: '对所有敌人造成 4 点伤害，施加 2 层虚弱。',
    effects: [{ kind: 'damage_all', value: 4 }, { kind: 'apply_weak', value: 2 }],
    upgraded: {
      name: '冰霜冲击+', cost: 1, desc: '对所有敌人造成 7 点伤害，施加 2 层虚弱。',
      effects: [{ kind: 'damage_all', value: 7 }, { kind: 'apply_weak', value: 2 }],
    },
  },
  {
    id: 'aegis_wall', name: '深海铁壁', archetype: 'sonar', type: 'skill', rarity: 'common',
    cost: 2, target: 'self', vfx: 'shield', exhaust: false, desc: '获得 15 点护盾。',
    effects: [{ kind: 'shield', value: 15 }],
    upgraded: { name: '深海铁壁+', cost: 2, desc: '获得 20 点护盾。', effects: [{ kind: 'shield', value: 20 }] },
  },
  {
    id: 'shield_ram', name: '护盾撞击', archetype: 'sonar', type: 'attack', rarity: 'rare',
    cost: 1, target: 'enemy', vfx: 'shield', exhaust: false, desc: '造成等同于当前护盾的伤害。',
    effects: [{ kind: 'shield_slam', mult: 1.0 }],
    upgraded: { name: '护盾撞击+', cost: 1, desc: '造成等同于当前护盾 1.4 倍的伤害。', effects: [{ kind: 'shield_slam', mult: 1.4 }] },
  },
  {
    id: 'nano_repair', name: '纳米抢修', archetype: 'sonar', type: 'skill', rarity: 'rare',
    cost: 1, target: 'self', vfx: 'shield', exhaust: true, desc: '恢复 8 点生命，获得 5 点护盾。消耗。',
    effects: [{ kind: 'heal', value: 8 }, { kind: 'shield', value: 5 }],
    upgraded: {
      name: '纳米抢修+', cost: 1, desc: '恢复 12 点生命，获得 7 点护盾。消耗。',
      effects: [{ kind: 'heal', value: 12 }, { kind: 'shield', value: 7 }],
    },
  },
  {
    id: 'abyss_whisper', name: '深海低频', archetype: 'abyss', type: 'skill', rarity: 'common',
    cost: 0, target: 'self', vfx: 'abyss', exhaust: false, desc: '抽 2 张牌，腐化 +15。',
    effects: [{ kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 15 }],
    upgraded: {
      name: '深海低频+', cost: 0, desc: '抽 3 张牌，腐化 +15。',
      effects: [{ kind: 'draw', value: 3 }, { kind: 'add_corruption', value: 15 }],
    },
  },
  {
    id: 'void_lance', name: '穿甲光矛', archetype: 'abyss', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'abyss', exhaust: false, desc: '造成 13 点伤害，腐化 +15。',
    effects: [{ kind: 'damage', value: 13 }, { kind: 'add_corruption', value: 15 }],
    upgraded: {
      name: '穿甲光矛+', cost: 1, desc: '造成 18 点伤害，腐化 +15。',
      effects: [{ kind: 'damage', value: 18 }, { kind: 'add_corruption', value: 15 }],
    },
  },
  {
    id: 'gravity_crush', name: '高压坍缩', archetype: 'abyss', type: 'attack', rarity: 'rare',
    cost: 2, target: 'all', vfx: 'gravity', ultVfx: 'blackhole', exhaust: false, desc: '对所有敌人造成 16 点伤害，施加 2 层易伤，腐化 +20。',
    effects: [{ kind: 'damage_all', value: 16 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'add_corruption', value: 20 }],
    upgraded: {
      name: '高压坍缩+', cost: 2, desc: '对所有敌人造成 22 点伤害，施加 2 层易伤，腐化 +20。',
      effects: [{ kind: 'damage_all', value: 22 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'add_corruption', value: 20 }],
    },
  },
  {
    id: 'purify_beam', name: '净化射线', archetype: 'abyss', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'sonar', exhaust: false, desc: '造成 7 点伤害，净化 20 点腐化。',
    effects: [{ kind: 'damage', value: 7 }, { kind: 'purify', value: 20 }],
    upgraded: {
      name: '净化射线+', cost: 1, desc: '造成 10 点伤害，净化 25 点腐化。',
      effects: [{ kind: 'damage', value: 10 }, { kind: 'purify', value: 25 }],
    },
  },
  {
    id: 'abyss_nova', name: '过载新星', archetype: 'abyss', type: 'attack', rarity: 'rare',
    cost: 2, target: 'all', vfx: 'abyss', ultVfx: 'supernova', exhaust: true,
    desc: '对所有敌人造成 30 点伤害，腐化 +30，无视护盾自损 5 HP。消耗。',
    effects: [{ kind: 'damage_all', value: 30 }, { kind: 'add_corruption', value: 30 }, { kind: 'self_damage', value: 5 }],
    upgraded: {
      name: '过载新星+', cost: 2, desc: '对所有敌人造成 38 点伤害，腐化 +25，无视护盾自损 5 HP。消耗。',
      effects: [{ kind: 'damage_all', value: 38 }, { kind: 'add_corruption', value: 25 }, { kind: 'self_damage', value: 5 }],
    },
  },
];

const NEW_CARDS = [
  {
    id: 'resonance_arc', name: '谐振电弧', archetype: 'overload', type: 'attack', rarity: 'uncommon',
    cost: 1, resonantCost: 0, target: 'enemy', vfx: 'emp', exhaust: false,
    desc: '腐化≥50 时造成 14 点伤害，否则造成 8 点伤害；腐化≥50 时费用为 0。',
    effects: [{ kind: 'damage_if_resonant', base: 8, resonant: 14 }],
    upgraded: {
      name: '谐振电弧+', cost: 1, resonantCost: 0,
      desc: '腐化≥50 时造成 18 点伤害，否则造成 10 点伤害；腐化≥50 时费用为 0。',
      effects: [{ kind: 'damage_if_resonant', base: 10, resonant: 18 }],
    },
  },
  {
    id: 'overload_vent', name: '泄压电弧', archetype: 'overload', type: 'attack', rarity: 'uncommon',
    cost: 2, target: 'all', vfx: 'emp', exhaust: true,
    desc: '对所有敌人造成 4 点伤害，然后清空腐化，每 10 点腐化造成 7 点群体伤害。消耗。',
    effects: [{ kind: 'damage_all', value: 4 }, { kind: 'consume_corruption_damage_all', perTen: 7 }],
    upgraded: {
      name: '泄压电弧+', cost: 2,
      desc: '对所有敌人造成 6 点伤害，然后清空腐化，每 10 点腐化造成 9 点群体伤害。消耗。',
      effects: [{ kind: 'damage_all', value: 6 }, { kind: 'consume_corruption_damage_all', perTen: 9 }],
    },
  },
  {
    id: 'static_ground', name: '静电接地', archetype: 'overload', type: 'skill', rarity: 'common',
    cost: 1, target: 'self', vfx: 'emp', exhaust: false,
    desc: '净化 20 点腐化，获得 1 点电力。',
    effects: [{ kind: 'purify', value: 20 }, { kind: 'gain_power', value: 1 }],
    upgraded: {
      name: '静电接地+', cost: 1, desc: '净化 30 点腐化，获得 1 点电力。',
      effects: [{ kind: 'purify', value: 30 }, { kind: 'gain_power', value: 1 }],
    },
  },
  {
    id: 'plasma_overdrive', name: '等离子超载', archetype: 'overload', type: 'power', rarity: 'rare',
    cost: 3, target: 'self', vfx: 'pulse', ultVfx: 'emp_storm', exhaust: false,
    desc: '获得 3 点电力，抽 2 张牌，腐化 +25，并塞入 1 张「反应堆过热」。',
    effects: [
      { kind: 'gain_power', value: 3 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 25 },
      { kind: 'add_status_card', cardId: 'status_overheat', pile: 'discard', count: 1 },
    ],
    upgraded: {
      name: '等离子超载+', cost: 3, desc: '获得 4 点电力，抽 2 张牌，腐化 +20，并塞入 1 张「反应堆过热」。',
      effects: [
        { kind: 'gain_power', value: 4 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 20 },
        { kind: 'add_status_card', cardId: 'status_overheat', pile: 'discard', count: 1 },
      ],
    },
  },
  {
    id: 'resonant_shell', name: '谐振穿甲弹', archetype: 'siege', type: 'attack', rarity: 'uncommon',
    cost: 2, resonantCost: 1, target: 'enemy', vfx: 'torpedo', exhaust: false,
    desc: '腐化≥50 时造成 26 点伤害，否则造成 15 点伤害；腐化≥50 时费用为 1。',
    effects: [{ kind: 'damage_if_resonant', base: 15, resonant: 26 }],
    upgraded: {
      name: '谐振穿甲弹+', cost: 2, resonantCost: 1,
      desc: '腐化≥50 时造成 32 点伤害，否则造成 19 点伤害；腐化≥50 时费用为 1。',
      effects: [{ kind: 'damage_if_resonant', base: 19, resonant: 32 }],
    },
  },
  {
    id: 'cataclysm_bomb', name: '重型深水弹', archetype: 'siege', type: 'attack', rarity: 'rare',
    cost: 3, target: 'all', vfx: 'gravity', ultVfx: 'depth_barrage', exhaust: true,
    desc: '对所有敌人造成 11 点伤害，然后清空腐化，每 10 点腐化造成 5 点群体伤害；自身获得 1 层易伤。消耗。',
    effects: [
      { kind: 'damage_all', value: 11 }, { kind: 'consume_corruption_damage_all', perTen: 5 },
      { kind: 'self_vulnerable', value: 1 },
    ],
    upgraded: {
      name: '重型深水弹+', cost: 3,
      desc: '对所有敌人造成 14 点伤害，然后清空腐化，每 10 点腐化造成 7 点群体伤害；自身获得 1 层易伤。消耗。',
      effects: [
        { kind: 'damage_all', value: 14 }, { kind: 'consume_corruption_damage_all', perTen: 7 },
        { kind: 'self_vulnerable', value: 1 },
      ],
    },
  },
  {
    id: 'purge_shell', name: '净化破片弹', archetype: 'siege', type: 'attack', rarity: 'common',
    cost: 1, target: 'enemy', vfx: 'laser', exhaust: false,
    desc: '造成 8 点伤害，净化 15 点腐化。',
    effects: [{ kind: 'damage', value: 8 }, { kind: 'purify', value: 15 }],
    upgraded: {
      name: '净化破片弹+', cost: 1, desc: '造成 11 点伤害，净化 20 点腐化。',
      effects: [{ kind: 'damage', value: 11 }, { kind: 'purify', value: 20 }],
    },
  },
  {
    id: 'siege_protocol', name: '攻城协议', archetype: 'siege', type: 'power', rarity: 'rare',
    cost: 2, target: 'self', vfx: 'laser', exhaust: false,
    desc: '获得 2 点电力，抽 2 张牌，自身获得 1 层虚弱。',
    effects: [{ kind: 'gain_power', value: 2 }, { kind: 'draw', value: 2 }, { kind: 'self_weak', value: 1 }],
    upgraded: {
      name: '攻城协议+', cost: 2, desc: '获得 3 点电力，抽 2 张牌，自身获得 1 层虚弱。',
      effects: [{ kind: 'gain_power', value: 3 }, { kind: 'draw', value: 2 }, { kind: 'self_weak', value: 1 }],
    },
  },
  {
    id: 'echo_purifier', name: '回声净化', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
    cost: 1, target: 'self', vfx: 'sonar', ultVfx: 'purify_cataclysm', exhaust: false,
    desc: '净化最多 30 点腐化，每净化 10 点获得 5 点护盾。',
    effects: [{ kind: 'purify_to_shield', purify: 30, shieldPerTen: 5 }],
    upgraded: {
      name: '回声净化+', cost: 1, desc: '净化最多 40 点腐化，每净化 10 点获得 7 点护盾。',
      effects: [{ kind: 'purify_to_shield', purify: 40, shieldPerTen: 7 }],
    },
  },
  {
    id: 'harmonic_aegis', name: '谐波护壁', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
    cost: 1, target: 'self', vfx: 'shield', exhaust: false,
    desc: '腐化<50 时获得 12 点护盾，否则获得 6 点护盾。',
    effects: [{ kind: 'shield_if_pure', base: 6, pure: 12 }],
    upgraded: {
      name: '谐波护壁+', cost: 1, desc: '腐化<50 时获得 16 点护盾，否则获得 8 点护盾。',
      effects: [{ kind: 'shield_if_pure', base: 8, pure: 16 }],
    },
  },
  {
    id: 'sonar_resonance', name: '声呐共鸣', archetype: 'sonar', type: 'skill', rarity: 'rare',
    cost: 2, resonantCost: 1, target: 'self', vfx: 'sonar', exhaust: false,
    desc: '获得 10 点护盾，抽 1 张牌，腐化 +15；腐化≥50 时费用为 1。',
    effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 15 }],
    upgraded: {
      name: '声呐共鸣+', cost: 2, resonantCost: 1,
      desc: '获得 14 点护盾，抽 1 张牌，腐化 +15；腐化≥50 时费用为 1。',
      effects: [{ kind: 'shield', value: 14 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 15 }],
    },
  },
  {
    id: 'abyss_harvest', name: '强效汲取', archetype: 'abyss', type: 'attack', rarity: 'uncommon',
    cost: 2, target: 'all', vfx: 'abyss', exhaust: false,
    desc: '清空腐化，每 10 点腐化造成 8 点群体伤害；自身获得 1 层易伤。',
    effects: [{ kind: 'consume_corruption_damage_all', perTen: 8 }, { kind: 'self_vulnerable', value: 1 }],
    upgraded: {
      name: '强效汲取+', cost: 2, desc: '清空腐化，每 10 点腐化造成 12 点群体伤害；自身获得 1 层易伤。',
      effects: [{ kind: 'consume_corruption_damage_all', perTen: 12 }, { kind: 'self_vulnerable', value: 1 }],
    },
  },
  {
    id: 'resonant_rift', name: '谐振裂隙', archetype: 'abyss', type: 'attack', rarity: 'rare',
    cost: 1, resonantCost: 0, target: 'enemy', vfx: 'abyss', exhaust: false,
    desc: '腐化≥50 时造成 20 点伤害，否则造成 10 点伤害；腐化≥50 时费用为 0。',
    effects: [{ kind: 'damage_if_resonant', base: 10, resonant: 20 }],
    upgraded: {
      name: '谐振裂隙+', cost: 1, resonantCost: 0,
      desc: '腐化≥50 时造成 26 点伤害，否则造成 13 点伤害；腐化≥50 时费用为 0。',
      effects: [{ kind: 'damage_if_resonant', base: 13, resonant: 26 }],
    },
  },
  {
    id: 'purification_pact', name: '净化契约', archetype: 'abyss', type: 'skill', rarity: 'common',
    cost: 1, target: 'self', vfx: 'abyss', exhaust: false,
    desc: '净化 30 点腐化，恢复 6 点生命。',
    effects: [{ kind: 'purify', value: 30 }, { kind: 'heal', value: 6 }],
    upgraded: {
      name: '净化契约+', cost: 1, desc: '净化 40 点腐化，恢复 8 点生命。',
      effects: [{ kind: 'purify', value: 40 }, { kind: 'heal', value: 8 }],
    },
  },
  {
    id: 'forbidden_knowledge', name: '密档解码', archetype: 'abyss', type: 'power', rarity: 'rare',
    cost: 2, target: 'self', vfx: 'abyss', exhaust: false,
    desc: '抽 3 张牌，腐化 +25，并塞入 1 张「塞壬幻音」。',
    effects: [
      { kind: 'draw', value: 3 }, { kind: 'add_corruption', value: 25 },
      { kind: 'add_status_card', cardId: 'status_siren_echo', pile: 'discard', count: 1 },
    ],
    upgraded: {
      name: '密档解码+', cost: 2, desc: '抽 4 张牌，腐化 +25，并塞入 1 张「塞壬幻音」。',
      effects: [
        { kind: 'draw', value: 4 }, { kind: 'add_corruption', value: 25 },
        { kind: 'add_status_card', cardId: 'status_siren_echo', pile: 'discard', count: 1 },
      ],
    },
  },
  {
    id: 'abyssal_conduit', name: '深潜导管', archetype: 'abyss', type: 'skill', rarity: 'uncommon',
    cost: 0, target: 'self', vfx: 'abyss', exhaust: true,
    desc: '获得 2 点电力，腐化 +20。消耗。',
    effects: [{ kind: 'gain_power', value: 2 }, { kind: 'add_corruption', value: 20 }],
    upgraded: {
      name: '深潜导管+', cost: 0, desc: '获得 3 点电力，腐化 +15。消耗。',
      effects: [{ kind: 'gain_power', value: 3 }, { kind: 'add_corruption', value: 15 }],
    },
  },
  {
    id: 'emergency_purge', name: '紧急净化', archetype: 'utility', type: 'skill', rarity: 'common',
    cost: 1, target: 'self', vfx: 'shield', exhaust: true,
    desc: '净化 40 点腐化，获得 5 点护盾。消耗。',
    effects: [{ kind: 'purify', value: 40 }, { kind: 'shield', value: 5 }],
    upgraded: {
      name: '紧急净化+', cost: 1, desc: '净化 50 点腐化，获得 8 点护盾。消耗。',
      effects: [{ kind: 'purify', value: 50 }, { kind: 'shield', value: 8 }],
    },
  },
  {
    id: 'reactor_boost', name: '反应堆增压', archetype: 'utility', type: 'power', rarity: 'uncommon',
    cost: 2, target: 'self', vfx: 'emp', exhaust: false,
    desc: '获得 2 点电力，腐化 +10。',
    effects: [{ kind: 'gain_power', value: 2 }, { kind: 'add_corruption', value: 10 }],
    upgraded: {
      name: '反应堆增压+', cost: 2, desc: '获得 3 点电力，腐化 +10。',
      effects: [{ kind: 'gain_power', value: 3 }, { kind: 'add_corruption', value: 10 }],
    },
  },
  {
    id: 'sonar_decoy', name: '声呐诱饵', archetype: 'utility', type: 'skill', rarity: 'common',
    cost: 1, target: 'all', vfx: 'sonar', exhaust: false,
    desc: '对所有敌人施加 2 层虚弱。',
    effects: [{ kind: 'apply_weak', value: 2 }],
    upgraded: {
      name: '声呐诱饵+', cost: 1, desc: '对所有敌人施加 3 层虚弱。',
      effects: [{ kind: 'apply_weak', value: 3 }],
    },
  },
  {
    id: 'repair_drone', name: '维修无人机', archetype: 'utility', type: 'skill', rarity: 'uncommon',
    cost: 1, target: 'self', vfx: 'shield', exhaust: false,
    desc: '恢复 10 点生命。',
    effects: [{ kind: 'heal', value: 10 }],
    upgraded: {
      name: '维修无人机+', cost: 1, desc: '恢复 14 点生命。',
      effects: [{ kind: 'heal', value: 14 }],
    },
  },
  {
    id: 'energy_siphon', name: '能量虹吸', archetype: 'utility', type: 'attack', rarity: 'uncommon',
    cost: 1, target: 'enemy', vfx: 'emp', exhaust: false,
    desc: '造成 6 点伤害，获得 1 点电力。',
    effects: [{ kind: 'damage', value: 6 }, { kind: 'gain_power', value: 1 }],
    upgraded: {
      name: '能量虹吸+', cost: 1, desc: '造成 9 点伤害，获得 1 点电力。',
      effects: [{ kind: 'damage', value: 9 }, { kind: 'gain_power', value: 1 }],
    },
  },
  {
    id: 'purification_array', name: '净化阵列', archetype: 'utility', type: 'power', rarity: 'rare',
    cost: 2, target: 'self', vfx: 'sonar', ultVfx: 'purify_cataclysm', exhaust: false,
    desc: '净化最多 50 点腐化，每净化 10 点获得 5 点护盾。',
    effects: [{ kind: 'purify_to_shield', purify: 50, shieldPerTen: 5 }],
    upgraded: {
      name: '净化阵列+', cost: 2, desc: '净化最多 60 点腐化，每净化 10 点获得 7 点护盾。',
      effects: [{ kind: 'purify_to_shield', purify: 60, shieldPerTen: 7 }],
    },
  },
  {
    id: 'emergency_flare', name: '应急信标', archetype: 'utility', type: 'skill', rarity: 'common',
    cost: 1, target: 'self', vfx: 'laser', exhaust: true,
    desc: '抽 2 张牌，恢复 4 点生命。消耗。',
    effects: [{ kind: 'draw', value: 2 }, { kind: 'heal', value: 4 }],
    upgraded: {
      name: '应急信标+', cost: 1, desc: '抽 3 张牌，恢复 5 点生命。消耗。',
      effects: [{ kind: 'draw', value: 3 }, { kind: 'heal', value: 5 }],
    },
  },
  {
    id: 'deep_cycle', name: '深度循环', archetype: 'utility', type: 'skill', rarity: 'uncommon',
    cost: 1, target: 'self', vfx: 'shield', exhaust: false,
    desc: '腐化<50 时获得 10 点护盾，否则获得 5 点护盾。',
    effects: [{ kind: 'shield_if_pure', base: 5, pure: 10 }],
    upgraded: {
      name: '深度循环+', cost: 1, desc: '腐化<50 时获得 14 点护盾，否则获得 7 点护盾。',
      effects: [{ kind: 'shield_if_pure', base: 7, pure: 14 }],
    },
  },
  {
    id: 'tactical_salvo', name: '战术齐射', archetype: 'utility', type: 'attack', rarity: 'uncommon',
    cost: 2, target: 'all', vfx: 'torpedo', exhaust: false,
    desc: '对所有敌人造成 7 点伤害，施加 1 层易伤。',
    effects: [{ kind: 'damage_all', value: 7 }, { kind: 'apply_vulnerable', value: 1 }],
    upgraded: {
      name: '战术齐射+', cost: 2, desc: '对所有敌人造成 10 点伤害，施加 1 层易伤。',
      effects: [{ kind: 'damage_all', value: 10 }, { kind: 'apply_vulnerable', value: 1 }],
    },
  },
  {
    id: 'corruption_protocol', name: '腐化协议', archetype: 'utility', type: 'power', rarity: 'rare',
    cost: 1, resonantCost: 0, target: 'self', vfx: 'abyss', exhaust: false,
    desc: '腐化 +25，抽 3 张牌，并塞入 1 张「信号干扰」到手牌；腐化≥50 时费用为 0。',
    effects: [
      { kind: 'add_corruption', value: 25 }, { kind: 'draw', value: 3 },
      { kind: 'add_status_card', cardId: 'status_jam', pile: 'hand', count: 1 },
    ],
    upgraded: {
      name: '腐化协议+', cost: 1, resonantCost: 0,
      desc: '腐化 +20，抽 4 张牌，并塞入 1 张「信号干扰」到手牌；腐化≥50 时费用为 0。',
      effects: [
        { kind: 'add_corruption', value: 20 }, { kind: 'draw', value: 4 },
        { kind: 'add_status_card', cardId: 'status_jam', pile: 'hand', count: 1 },
      ],
    },
  },
  {
    id: 'last_resort', name: '最后手段', archetype: 'utility', type: 'skill', rarity: 'rare',
    cost: 0, target: 'self', vfx: 'emp', exhaust: true,
    desc: '获得 3 点电力，腐化 +30；清除全部护盾并无视护盾自损 6 HP。消耗。',
    effects: [
      { kind: 'gain_power', value: 3 }, { kind: 'add_corruption', value: 30 },
      { kind: 'lose_shield' }, { kind: 'self_damage', value: 6 },
    ],
    upgraded: {
      name: '最后手段+', cost: 0, desc: '获得 4 点电力，腐化 +25；清除全部护盾并无视护盾自损 6 HP。消耗。',
      effects: [
        { kind: 'gain_power', value: 4 }, { kind: 'add_corruption', value: 25 },
        { kind: 'lose_shield' }, { kind: 'self_damage', value: 6 },
      ],
    },
  },
  {
    id: 'stabilizer', name: '稳定器', archetype: 'utility', type: 'skill', rarity: 'uncommon',
    cost: 1, target: 'self', vfx: 'sonar', exhaust: false,
    desc: '净化 25 点腐化，抽 1 张牌。',
    effects: [{ kind: 'purify', value: 25 }, { kind: 'draw', value: 1 }],
    upgraded: {
      name: '稳定器+', cost: 1, desc: '净化 35 点腐化，抽 1 张牌。',
      effects: [{ kind: 'purify', value: 35 }, { kind: 'draw', value: 1 }],
    },
  },
];

const EXPECTED_CARDS = ORIGINAL_CARDS.concat(NEW_CARDS);

function assertPositiveNumber(value, label) {
  assert.equal(typeof value, 'number', label);
  assert.equal(Number.isFinite(value), true, label);
  assert.ok(value > 0, `${label} must be positive`);
}

function assertNonNegativeNumber(value, label) {
  assert.equal(typeof value, 'number', label);
  assert.equal(Number.isFinite(value), true, label);
  assert.ok(value >= 0, `${label} must be >= 0`);
}

function assertPositiveInteger(value, label) {
  assert.equal(Number.isInteger(value), true, label);
  assert.ok(value > 0, `${label} must be positive`);
}

function assertEffectValid(effect, label) {
  assert.equal(Object.isFrozen(effect), true, `${label} frozen`);
  assert.ok(VALID_EFFECT_KINDS.has(effect.kind), `${label} kind ${effect.kind}`);

  switch (effect.kind) {
    case 'damage':
    case 'damage_all':
      assertPositiveNumber(effect.value, `${label} value`);
      break;
    case 'multi_damage':
      assertPositiveNumber(effect.value, `${label} value`);
      assertPositiveInteger(effect.hits, `${label} hits`);
      break;
    case 'combo_damage':
      assertNonNegativeNumber(effect.base, `${label} base`);
      assertPositiveNumber(effect.perCard, `${label} perCard`);
      break;
    case 'shield_slam':
      assertPositiveNumber(effect.mult, `${label} mult`);
      break;
    case 'shield':
    case 'heal':
    case 'draw':
    case 'gain_power':
    case 'add_corruption':
    case 'purify':
    case 'apply_vulnerable':
    case 'apply_weak':
    case 'apply_burn':
      assertPositiveInteger(effect.value, `${label} value`);
      break;
    case 'consume_corruption_damage_all':
      assertPositiveNumber(effect.perTen, `${label} perTen`);
      break;
    case 'purify_to_shield':
      assertPositiveNumber(effect.purify, `${label} purify`);
      assertPositiveNumber(effect.shieldPerTen, `${label} shieldPerTen`);
      break;
    case 'damage_if_resonant':
      assertNonNegativeNumber(effect.base, `${label} base`);
      assertPositiveNumber(effect.resonant, `${label} resonant`);
      assert.ok(effect.resonant > effect.base, `${label} resonant must exceed base`);
      break;
    case 'shield_if_pure':
      assertNonNegativeNumber(effect.base, `${label} base`);
      assertPositiveNumber(effect.pure, `${label} pure`);
      assert.ok(effect.pure > effect.base, `${label} pure must exceed base`);
      break;
    case 'self_damage':
    case 'self_vulnerable':
    case 'self_weak':
      assertPositiveInteger(effect.value, `${label} value`);
      break;
    case 'lose_shield':
      break;
    case 'add_status_card':
      assert.ok(STATUS_CARD_IDS.includes(effect.cardId), `${label} cardId ${effect.cardId}`);
      assert.ok(VALID_STATUS_PILES.has(effect.pile), `${label} pile ${effect.pile}`);
      assert.equal(effect.count, 1, `${label} count`);
      break;
  }
}

function assertCardMatchesSpec(spec) {
  const card = Cards.CARDS[spec.id];
  assert.ok(card, `${spec.id} exists`);

  assert.equal(card.id, spec.id, `${spec.id} id`);
  assert.equal(card.name, spec.name, `${spec.id} name`);
  assert.equal(card.archetype, spec.archetype, `${spec.id} archetype`);
  assert.equal(card.type, spec.type, `${spec.id} type`);
  assert.equal(card.rarity, spec.rarity, `${spec.id} rarity`);
  assert.equal(card.cost, spec.cost, `${spec.id} cost`);
  assert.equal(card.target, spec.target, `${spec.id} target`);
  assert.equal(card.vfx, spec.vfx, `${spec.id} vfx`);
  if (Object.hasOwn(spec, 'ultVfx')) {
    assert.equal(card.ultVfx, spec.ultVfx, `${spec.id} ultVfx`);
  } else {
    assert.equal(Object.hasOwn(card, 'ultVfx'), false, `${spec.id} should not have ultVfx`);
  }
  assert.equal(card.exhaust, spec.exhaust, `${spec.id} exhaust`);
  assert.equal(card.desc, spec.desc, `${spec.id} desc`);
  assert.deepEqual(card.effects, spec.effects, `${spec.id} effects`);

  if (Object.hasOwn(spec, 'resonantCost')) {
    assert.equal(card.resonantCost, spec.resonantCost, `${spec.id} resonantCost`);
  } else {
    assert.equal(Object.hasOwn(card, 'resonantCost'), false, `${spec.id} should not have resonantCost`);
  }

  assert.equal(card.upgraded.name, spec.upgraded.name, `${spec.id} upgraded name`);
  assert.equal(card.upgraded.cost, spec.upgraded.cost, `${spec.id} upgraded cost`);
  assert.equal(card.upgraded.desc, spec.upgraded.desc, `${spec.id} upgraded desc`);
  assert.deepEqual(card.upgraded.effects, spec.upgraded.effects, `${spec.id} upgraded effects`);

  if (Object.hasOwn(spec.upgraded, 'resonantCost')) {
    assert.equal(card.upgraded.resonantCost, spec.upgraded.resonantCost, `${spec.id} upgraded resonantCost`);
  } else {
    assert.equal(Object.hasOwn(card.upgraded, 'resonantCost'), false, `${spec.id} upgraded should not have resonantCost`);
  }
}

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

test('CARDS is a frozen map of 222 deeply frozen card objects across all 6 classes', () => {
  assert.equal(Object.isFrozen(Cards.CARDS), true);
  assert.equal(Object.keys(Cards.CARDS).length, 222);

  for (const [id, card] of Object.entries(Cards.CARDS)) {
    assert.equal(Object.isFrozen(card), true, id);
    assert.equal(card.id, id);
    assert.equal(typeof card.name, 'string', `${id} name`);
    assert.ok(card.name.length > 0, `${id} name non-empty`);
    assert.ok(VALID_TYPES.has(card.type), `${id} type`);
    assert.ok(VALID_RARITIES.has(card.rarity), `${id} rarity`);
    assert.equal(Number.isInteger(card.cost), true, `${id} cost integer`);
    assert.ok(card.cost >= 0 && card.cost <= 3, `${id} cost range`);
    assert.ok(VALID_TARGETS.has(card.target), `${id} target`);
    assert.ok(VALID_VFX.has(card.vfx), `${id} vfx`);
    assert.equal(typeof card.exhaust, 'boolean', `${id} exhaust`);
    assert.equal(typeof card.desc, 'string', `${id} desc`);
    assert.ok(card.desc.length > 0, `${id} desc non-empty`);

    assert.equal(Array.isArray(card.effects), true, `${id} effects array`);
    assert.equal(Object.isFrozen(card.effects), true, `${id} effects frozen`);
    assert.ok(card.effects.length >= 1, `${id} has effects`);
    for (const effect of card.effects) {
      assertEffectValid(effect, `${id} base`);
    }

    if (Object.hasOwn(card, 'resonantCost')) {
      assert.equal(Number.isInteger(card.resonantCost), true, `${id} resonantCost integer`);
      assert.ok(card.resonantCost >= 0, `${id} resonantCost >= 0`);
    }

    assert.equal(Object.isFrozen(card.upgraded), true, `${id} upgraded frozen`);
    assert.equal(typeof card.upgraded.name, 'string', `${id} upgraded name`);
    assert.equal(Number.isInteger(card.upgraded.cost), true, `${id} upgraded cost integer`);
    assert.ok(card.upgraded.cost >= 0 && card.upgraded.cost <= 3, `${id} upgraded cost range`);
    assert.equal(typeof card.upgraded.desc, 'string', `${id} upgraded desc`);
    assert.equal(Array.isArray(card.upgraded.effects), true, `${id} upgraded effects array`);
    assert.equal(Object.isFrozen(card.upgraded.effects), true, `${id} upgraded effects frozen`);
    assert.ok(card.upgraded.effects.length >= 1, `${id} upgraded has effects`);
    for (const effect of card.upgraded.effects) {
      assertEffectValid(effect, `${id} upgraded`);
    }

    if (Object.hasOwn(card.upgraded, 'resonantCost')) {
      assert.equal(Number.isInteger(card.upgraded.resonantCost), true, `${id} upgraded resonantCost integer`);
      assert.ok(card.upgraded.resonantCost >= 0, `${id} upgraded resonantCost >= 0`);
    }
  }
});

test('baseline 52 cards preserve 10/10/10/10/12 archetype distribution and all 4 classes reach 36 class cards each', () => {
  const baselineCounts = { overload: 0, siege: 0, sonar: 0, abyss: 0, utility: 0 };
  for (const id of Cards.CARD_ORDER.slice(0, 52)) {
    baselineCounts[Cards.CARDS[id].archetype] += 1;
  }
  assert.deepEqual(baselineCounts, EXPECTED_ARCHETYPE_COUNTS);

  for (const owner of ['noah', 'hephaestus', 'selene', 'auris']) {
    const ownedCards = Cards.CARD_ORDER.filter((id) => Cards.getCardOwner(id) === owner);
    assert.equal(ownedCards.length, 36, `expected 36 ${owner} cards, got ${ownedCards.length}`);
  }
});

test('CARD_ORDER is frozen, has 222 unique ids, and matches CARDS keys', () => {
  assert.equal(Object.isFrozen(Cards.CARD_ORDER), true);
  assert.equal(Cards.CARD_ORDER.length, 222);
  assert.equal(new Set(Cards.CARD_ORDER).size, 222);
  assert.deepEqual(Cards.CARD_ORDER, Object.keys(Cards.CARDS));
});

test('the original 24 V8.1 card ids remain intact and in their original order', () => {
  assert.deepEqual(Cards.CARD_ORDER.slice(0, 24), ORIGINAL_CARD_IDS);
  for (const id of ORIGINAL_CARD_IDS) {
    assert.equal(Object.hasOwn(Cards.CARDS, id), true, `${id} still present`);
  }
});

test('every card matches its required metadata, base effects, and upgraded effects', () => {
  assert.equal(EXPECTED_CARDS.length, 52);
  for (const expected of EXPECTED_CARDS) {
    assertCardMatchesSpec(expected);
  }
});

test('the four new V8.2 effect kinds are present with exact field names', () => {
  const kindsUsed = new Set();
  for (const id of Cards.CARD_ORDER) {
    for (const effect of Cards.CARDS[id].effects) kindsUsed.add(effect.kind);
    for (const effect of Cards.CARDS[id].upgraded.effects) kindsUsed.add(effect.kind);
  }
  assert.ok(kindsUsed.has('consume_corruption_damage_all'));
  assert.ok(kindsUsed.has('purify_to_shield'));
  assert.ok(kindsUsed.has('damage_if_resonant'));
  assert.ok(kindsUsed.has('shield_if_pure'));

  // Exact field-name shape checks.
  for (const id of ['overload_vent', 'cataclysm_bomb', 'abyss_harvest']) {
    const effect = Cards.CARDS[id].effects.find((entry) => entry.kind === 'consume_corruption_damage_all');
    assert.ok(effect, `${id} has consume_corruption_damage_all`);
    assert.ok(Object.hasOwn(effect, 'perTen'), `${id} perTen field`);
  }
  for (const id of ['echo_purifier', 'purification_array']) {
    const effect = Cards.CARDS[id].effects.find((entry) => entry.kind === 'purify_to_shield');
    assert.ok(effect, `${id} has purify_to_shield`);
    assert.ok(Object.hasOwn(effect, 'purify'), `${id} purify field`);
    assert.ok(Object.hasOwn(effect, 'shieldPerTen'), `${id} shieldPerTen field`);
  }
  for (const id of ['resonance_arc', 'resonant_shell', 'resonant_rift']) {
    const effect = Cards.CARDS[id].effects.find((entry) => entry.kind === 'damage_if_resonant');
    assert.ok(effect, `${id} has damage_if_resonant`);
    assert.ok(Object.hasOwn(effect, 'base'), `${id} base field`);
    assert.ok(Object.hasOwn(effect, 'resonant'), `${id} resonant field`);
  }
  for (const id of ['harmonic_aegis', 'deep_cycle']) {
    const effect = Cards.CARDS[id].effects.find((entry) => entry.kind === 'shield_if_pure');
    assert.ok(effect, `${id} has shield_if_pure`);
    assert.ok(Object.hasOwn(effect, 'base'), `${id} base field`);
    assert.ok(Object.hasOwn(effect, 'pure'), `${id} pure field`);
  }
});

test('resonantCost appears on at least 5 cards across archetypes', () => {
  const resonantIds = Cards.CARD_ORDER.filter((id) => Object.hasOwn(Cards.CARDS[id], 'resonantCost'));
  assert.ok(resonantIds.length >= 5, `expected >= 5 resonant cards, got ${resonantIds.length}`);

  const resonantArchetypes = new Set(resonantIds.map((id) => Cards.CARDS[id].archetype));
  assert.ok(resonantArchetypes.size >= 2, 'resonantCost should span multiple archetypes');

  for (const id of resonantIds) {
    const card = Cards.CARDS[id];
    assert.equal(Number.isInteger(card.resonantCost), true, `${id} resonantCost integer`);
    assert.ok(card.resonantCost >= 0, `${id} resonantCost >= 0`);
    assert.ok(card.resonantCost <= 3, `${id} resonantCost <= 3`);
  }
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

test('getCardDef preserves/overrides resonantCost on upgraded definitions', () => {
  for (const id of Cards.CARD_ORDER) {
    const base = Cards.CARDS[id];
    const upgraded = Cards.getCardDef(id, true);

    if (Object.hasOwn(base.upgraded, 'resonantCost')) {
      assert.equal(upgraded.resonantCost, base.upgraded.resonantCost, `${id} upgraded resonantCost override`);
    } else if (Object.hasOwn(base, 'resonantCost')) {
      assert.equal(upgraded.resonantCost, base.resonantCost, `${id} base resonantCost preserved`);
    } else {
      assert.equal(Object.hasOwn(upgraded, 'resonantCost'), false, `${id} no resonantCost`);
    }
  }

  assert.equal(Cards.getCardDef('resonance_arc', true).resonantCost, 0);
  assert.equal(Cards.getCardDef('resonant_shell', true).resonantCost, 1);
  assert.equal(Cards.getCardDef('sonar_resonance', true).resonantCost, 1);
  assert.equal(Cards.getCardDef('resonant_rift', true).resonantCost, 0);
  assert.equal(Cards.getCardDef('corruption_protocol', true).resonantCost, 0);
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
  assert.equal(Cards.drawRewardChoices(300, makeRng(1)).length, 218);
});

test('drawRewardChoices depletes to empty when every non-starter card is excluded', () => {
  const nonStarters = Cards.CARD_ORDER.filter((id) => Cards.CARDS[id].rarity !== 'starter');

  assert.equal(nonStarters.length, 218);
  assert.deepEqual(Cards.drawRewardChoices(3, makeRng(5), nonStarters), []);
});

test('drawRewardChoices treats non-array excludeIds as empty', () => {
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), null).length, 3);
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), undefined).length, 3);
  assert.equal(Cards.drawRewardChoices(3, makeRng(3), 'arc_chain').length, 3);
});

test('STATUS_CARDS is frozen, exported, and contains exactly the three status cards', () => {
  assert.equal(Object.isFrozen(Cards.STATUS_CARDS), true);
  assert.deepEqual(Object.keys(Cards.STATUS_CARDS).sort(), ['status_jam', 'status_overheat', 'status_siren_echo']);

  for (const id of STATUS_CARD_IDS) {
    const card = Cards.STATUS_CARDS[id];
    assert.equal(Object.isFrozen(card), true, `${id} frozen`);
    assert.equal(card.id, id, `${id} id`);
    assert.equal(card.type, 'status', `${id} type`);
    assert.equal(card.rarity, 'status', `${id} rarity`);
    assert.equal(card.exhaust, true, `${id} exhaust`);
    assert.equal(card.cost >= 0, true, `${id} cost`);
    assert.equal(Array.isArray(card.effects), true, `${id} effects array`);
    assert.deepEqual(card.effects, [], `${id} effects empty`);
    assert.equal(Object.isFrozen(card.upgraded), true, `${id} upgraded frozen`);
    assert.deepEqual(card.upgraded.effects, [], `${id} upgraded effects empty`);
  }

  assert.equal(Cards.STATUS_CARDS.status_overheat.endTurnSelfDamage, 4);
  assert.equal(Cards.STATUS_CARDS.status_siren_echo.endTurnCorruption, 10);
  assert.equal(Cards.STATUS_CARDS.status_jam.cost, 0);
  assert.equal(
    Cards.STATUS_CARDS.status_jam.desc,
    '占用手牌抽牌位。0 费打出以清除并消耗。'
  );
});

test('status cards are excluded from CARDS, CARD_ORDER, and drawRewardChoices', () => {
  for (const id of STATUS_CARD_IDS) {
    assert.equal(Object.hasOwn(Cards.CARDS, id), false, `${id} not in CARDS`);
    assert.equal(Cards.CARD_ORDER.includes(id), false, `${id} not in CARD_ORDER`);
  }

  for (let i = 0; i < 20; i++) {
    const choices = Cards.drawRewardChoices(52, makeRng(100 + i));
    for (const id of choices) {
      assert.equal(STATUS_CARD_IDS.includes(id), false, 'status card must never be offered');
    }
  }
});

test('getCardDef resolves both CARDS and STATUS_CARDS', () => {
  assert.equal(Cards.getCardDef('status_overheat'), Cards.STATUS_CARDS.status_overheat);
  assert.equal(Cards.getCardDef('status_siren_echo'), Cards.STATUS_CARDS.status_siren_echo);
  assert.equal(Cards.getCardDef('status_jam'), Cards.STATUS_CARDS.status_jam);

  const upgradedOverheat = Cards.getCardDef('status_overheat', true);
  assert.equal(Object.isFrozen(upgradedOverheat), true);
  assert.equal(upgradedOverheat.name, '反应堆过热');
  assert.equal(upgradedOverheat.cost, 1);
  assert.equal(upgradedOverheat.endTurnSelfDamage, 4);
  assert.deepEqual(upgradedOverheat.effects, []);

  assert.equal(Cards.getCardDef('status_siren_echo', true).endTurnCorruption, 10);
  assert.equal(Cards.getCardDef('status_jam', true).cost, 0);
  assert.equal(Cards.getCardDef('pulse_shot'), Cards.CARDS.pulse_shot);
  assert.equal(Cards.getCardDef('missing'), null);
});

test('the five V8.2.5 self-debuff effect kinds are present with exact shapes', () => {
  const kindsUsed = new Set();
  const addStatusEffects = [];

  for (const id of Cards.CARD_ORDER) {
    for (const effects of [Cards.CARDS[id].effects, Cards.CARDS[id].upgraded.effects]) {
      for (const effect of effects) {
        kindsUsed.add(effect.kind);
        if (effect.kind === 'add_status_card') addStatusEffects.push({ id, effect });
      }
    }
  }

  for (const kind of ['self_damage', 'self_vulnerable', 'self_weak', 'lose_shield', 'add_status_card']) {
    assert.ok(kindsUsed.has(kind), `${kind} must be used`);
  }

  assert.equal(Cards.CARDS.abyss_nova.effects.find((e) => e.kind === 'self_damage').value, 5);
  assert.equal(Cards.CARDS.last_resort.effects.find((e) => e.kind === 'self_damage').value, 6);
  assert.equal(Cards.CARDS.cataclysm_bomb.effects.find((e) => e.kind === 'self_vulnerable').value, 1);
  assert.equal(Cards.CARDS.siege_protocol.effects.find((e) => e.kind === 'self_weak').value, 1);

  const loseShield = Cards.CARDS.last_resort.effects.find((e) => e.kind === 'lose_shield');
  assert.ok(loseShield, 'last_resort has lose_shield');
  assert.equal(Object.hasOwn(loseShield, 'value'), false, 'lose_shield has no value');

  assert.ok(addStatusEffects.length >= 3, `expected >= 3 add_status_card effects, got ${addStatusEffects.length}`);
  for (const { id, effect } of addStatusEffects) {
    assert.ok(STATUS_CARD_IDS.includes(effect.cardId), `${id} status cardId ${effect.cardId}`);
    assert.ok(VALID_STATUS_PILES.has(effect.pile), `${id} pile ${effect.pile}`);
    assert.equal(effect.count, 1, `${id} count`);
    assert.equal(Object.hasOwn(Cards.STATUS_CARDS, effect.cardId), true, `${id} status resolves`);
  }
});

test('ultVfx signature tags appear on 30-55 cards and survive getCardDef upgrades', () => {
  const tagged = Cards.CARD_ORDER.filter((id) => Object.hasOwn(Cards.CARDS[id], 'ultVfx'));
  assert.ok(tagged.length >= 30 && tagged.length <= 55, `expected 30-55 ultVfx cards, got ${tagged.length}`);

  for (const id of tagged) {
    const card = Cards.CARDS[id];
    assert.ok(VALID_ULT_VFX.has(card.ultVfx), `${id} ultVfx ${card.ultVfx}`);
    assert.equal(Cards.getCardDef(id).ultVfx, card.ultVfx, `${id} base ultVfx preserved`);
    assert.equal(Cards.getCardDef(id, true).ultVfx, card.ultVfx, `${id} upgraded ultVfx preserved`);
  }

  assert.equal(Cards.CARDS.abyss_nova.ultVfx, 'supernova');
  assert.equal(Cards.CARDS.gravity_crush.ultVfx, 'blackhole');
  assert.equal(Cards.CARDS.cataclysm_bomb.ultVfx, 'depth_barrage');
  assert.equal(Cards.CARDS.emp_storm.ultVfx, 'emp_storm');
  assert.equal(Cards.CARDS.plasma_overdrive.ultVfx, 'emp_storm');
  assert.equal(Cards.CARDS.heavy_railgun.ultVfx, 'railgun_pierce');
  assert.equal(Cards.CARDS.prism_laser.ultVfx, 'railgun_pierce');
  assert.equal(Cards.CARDS.orbital_strike.ultVfx, 'depth_barrage');
  assert.equal(Cards.CARDS.purification_array.ultVfx, 'purify_cataclysm');
  assert.equal(Cards.CARDS.echo_purifier.ultVfx, 'purify_cataclysm');
});

const BLACK_MARKET_IDS = [
  'bm_pressure_lock',
  'bm_mirror_module',
  'bm_reverse_siphon',
  'bm_phase_calibrator',
  'bm_wreck_overclock',
  'bm_abyss_condenser',
  'bm_nano_welder',
  'bm_sonar_prism',
  'bm_void_capacitor',
  'bm_emergency_hull',
  'bm_deep_triage',
  'bm_tactical_brief',
  'bm_pressure_surge',
  'bm_prism_shield',
  'bm_abyss_catalyst',
  'bm_quantum_reroll',
  'bm_scrap_turret_kit',
  'bm_barbed_plating',
  'bm_toxin_grenade',
  'bm_status_shredder',
  'bm_phase_compass',
  'bm_zero_protocol',
  'bm_blood_battery',
  'bm_orbital_beacon',
  'bm_omega_weld_core',
];

const VALID_BLACK_MARKET_TYPES = new Set(['attack', 'skill']);

test('BLACK_MARKET_CARDS is a frozen map of exactly 25 deeply frozen shop cards', () => {
  assert.equal(Object.isFrozen(Cards.BLACK_MARKET_CARDS), true);
  assert.deepEqual(Object.keys(Cards.BLACK_MARKET_CARDS).sort(), BLACK_MARKET_IDS.slice().sort());
  assert.equal(Object.keys(Cards.BLACK_MARKET_CARDS).length, 25);

  for (const id of BLACK_MARKET_IDS) {
    const card = Cards.BLACK_MARKET_CARDS[id];
    assert.equal(Object.isFrozen(card), true, `${id} frozen`);
    assert.equal(card.id, id, `${id} id`);
    assert.ok(card.id.startsWith('bm_'), `${id} prefixed bm_`);
    assert.equal(typeof card.name, 'string', `${id} name`);
    assert.ok(card.name.length > 0, `${id} name non-empty`);
    assert.ok(ARCHETYPE_IDS.includes(card.archetype), `${id} archetype`);
    assert.ok(VALID_BLACK_MARKET_TYPES.has(card.type), `${id} type`);
    assert.equal(card.rarity, 'shop', `${id} rarity`);
    assert.equal(Number.isInteger(card.price), true, `${id} price integer`);
    assert.ok(card.price >= 55 && card.price <= 95, `${id} price range 55-95`);
    assert.equal(Number.isInteger(card.cost), true, `${id} cost integer`);
    assert.ok(card.cost >= 0 && card.cost <= 2, `${id} cost range 0-2`);
    assert.ok(VALID_TARGETS.has(card.target), `${id} target`);
    assert.ok(VALID_VFX.has(card.vfx), `${id} vfx`);
    assert.equal(typeof card.exhaust, 'boolean', `${id} exhaust`);
    assert.equal(typeof card.desc, 'string', `${id} desc`);
    assert.ok(card.desc.length > 0, `${id} desc non-empty`);

    assert.equal(Array.isArray(card.effects), true, `${id} effects array`);
    assert.equal(Object.isFrozen(card.effects), true, `${id} effects frozen`);
    assert.ok(card.effects.length >= 1, `${id} has effects`);
    for (const effect of card.effects) {
      assertEffectValid(effect, `${id} base`);
    }

    if (Object.hasOwn(card, 'resonantCost')) {
      assert.equal(Number.isInteger(card.resonantCost), true, `${id} resonantCost integer`);
      assert.ok(card.resonantCost >= 0, `${id} resonantCost >= 0`);
    }

    assert.equal(Object.isFrozen(card.upgraded), true, `${id} upgraded frozen`);
    assert.equal(typeof card.upgraded.name, 'string', `${id} upgraded name`);
    assert.equal(Number.isInteger(card.upgraded.cost), true, `${id} upgraded cost integer`);
    assert.ok(card.upgraded.cost >= 0 && card.upgraded.cost <= 2, `${id} upgraded cost range`);
    assert.equal(typeof card.upgraded.desc, 'string', `${id} upgraded desc`);
    assert.ok(card.upgraded.desc.length > 0, `${id} upgraded desc non-empty`);
    assert.equal(Array.isArray(card.upgraded.effects), true, `${id} upgraded effects array`);
    assert.equal(Object.isFrozen(card.upgraded.effects), true, `${id} upgraded effects frozen`);
    assert.ok(card.upgraded.effects.length >= 1, `${id} upgraded has effects`);
    for (const effect of card.upgraded.effects) {
      assertEffectValid(effect, `${id} upgraded`);
    }

    if (Object.hasOwn(card.upgraded, 'resonantCost')) {
      assert.equal(Number.isInteger(card.upgraded.resonantCost), true, `${id} upgraded resonantCost integer`);
      assert.ok(card.upgraded.resonantCost >= 0, `${id} upgraded resonantCost >= 0`);
    }
  }
});

test('BLACK_MARKET_ORDER is frozen, has 25 unique ids, and matches BLACK_MARKET_CARDS keys', () => {
  assert.equal(Object.isFrozen(Cards.BLACK_MARKET_ORDER), true);
  assert.equal(Cards.BLACK_MARKET_ORDER.length, 25);
  assert.equal(new Set(Cards.BLACK_MARKET_ORDER).size, 25);
  assert.deepEqual(Cards.BLACK_MARKET_ORDER, Object.keys(Cards.BLACK_MARKET_CARDS));
});

test('black market cards are excluded from CARDS, CARD_ORDER, STATUS_CARDS, and drawRewardChoices', () => {
  for (const id of BLACK_MARKET_IDS) {
    assert.equal(Object.hasOwn(Cards.CARDS, id), false, `${id} not in CARDS`);
    assert.equal(Cards.CARD_ORDER.includes(id), false, `${id} not in CARD_ORDER`);
    assert.equal(Object.hasOwn(Cards.STATUS_CARDS, id), false, `${id} not in STATUS_CARDS`);
  }

  for (let i = 0; i < 20; i++) {
    const choices = Cards.drawRewardChoices(48, makeRng(200 + i));
    for (const id of choices) {
      assert.equal(BLACK_MARKET_IDS.includes(id), false, 'black market card must never be offered as reward');
    }
  }
});

test('getCardDef resolves BLACK_MARKET_CARDS including upgraded definitions', () => {
  for (const id of BLACK_MARKET_IDS) {
    const base = Cards.BLACK_MARKET_CARDS[id];
    assert.equal(Cards.getCardDef(id), base, `${id} base resolves`);
    assert.equal(Object.isFrozen(Cards.getCardDef(id)), true, `${id} base frozen`);

    const upgraded = Cards.getCardDef(id, true);
    assert.equal(Object.isFrozen(upgraded), true, `${id} upgraded frozen`);
    assert.equal(upgraded.id, base.id, `${id} upgraded id`);
    assert.equal(upgraded.name, base.upgraded.name, `${id} upgraded name`);
    assert.equal(upgraded.cost, base.upgraded.cost, `${id} upgraded cost`);
    assert.equal(upgraded.desc, base.upgraded.desc, `${id} upgraded desc`);
    assert.deepEqual(upgraded.effects, base.upgraded.effects, `${id} upgraded effects`);
    assert.equal(upgraded.rarity, 'shop', `${id} upgraded rarity preserved`);
    assert.equal(upgraded.price, base.price, `${id} upgraded price preserved`);

    if (Object.hasOwn(base.upgraded, 'resonantCost')) {
      assert.equal(upgraded.resonantCost, base.upgraded.resonantCost, `${id} upgraded resonantCost override`);
    } else if (Object.hasOwn(base, 'resonantCost')) {
      assert.equal(upgraded.resonantCost, base.resonantCost, `${id} base resonantCost preserved`);
    } else {
      assert.equal(Object.hasOwn(upgraded, 'resonantCost'), false, `${id} no resonantCost`);
    }
  }

  assert.equal(Cards.getCardDef('bm_mirror_module', true).resonantCost, 0);
  assert.equal(Cards.getCardDef('bm_emergency_hull', true).resonantCost, 1);
  assert.equal(Cards.getCardDef('bm_pressure_lock', true).resonantCost, undefined);
});

test('drawShopChoices draws distinct black market card ids deterministically', () => {
  const first = Cards.drawShopChoices(3, makeRng(42));
  const second = Cards.drawShopChoices(3, makeRng(42));

  assert.deepEqual(first, second);
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3);

  for (const id of first) {
    assert.equal(Cards.BLACK_MARKET_ORDER.includes(id), true);
    assert.equal(Cards.BLACK_MARKET_CARDS[id].rarity, 'shop');
  }
});

test('drawShopChoices excludes excludeIds and does not mutate the input', () => {
  const excludeIds = ['bm_pressure_lock', 'bm_sonar_prism', 'bm_emergency_hull'];
  const excludeSnapshot = excludeIds.slice();
  const choices = Cards.drawShopChoices(5, makeRng(7), excludeIds);

  assert.equal(choices.length, 5);
  assert.equal(new Set(choices).size, 5);

  for (const id of choices) {
    assert.equal(excludeIds.includes(id), false);
    assert.equal(Cards.BLACK_MARKET_ORDER.includes(id), true);
  }

  assert.deepEqual(excludeIds, excludeSnapshot);
});

test('drawShopChoices sanitizes count and defaults to 3', () => {
  assert.equal(Cards.drawShopChoices(undefined, makeRng(1)).length, 3);
  assert.equal(Cards.drawShopChoices(NaN, makeRng(1)).length, 3);
  assert.equal(Cards.drawShopChoices(0, makeRng(1)).length, 0);
  assert.equal(Cards.drawShopChoices(-5, makeRng(1)).length, 0);
  assert.equal(Cards.drawShopChoices(1.9, makeRng(1)).length, 1);
  assert.equal(Cards.drawShopChoices(100, makeRng(1)).length, Cards.CURATED_BLACK_MARKET_ORDER.length);
});

test('V9.0 curated 2-archetype class pools and black market pool contain valid unique cards', () => {
  assert.equal(Cards.CURATED_BLACK_MARKET_ORDER.length, 12);
  assert.equal(new Set(Cards.CURATED_BLACK_MARKET_ORDER).size, 12);
  for (const id of Cards.CURATED_BLACK_MARKET_ORDER) {
    assert.ok(Cards.BLACK_MARKET_ORDER.includes(id), `unknown curated black market card: ${id}`);
  }
  for (const classId of ['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx']) {
    const pool = Cards.CURATED_CLASS_POOLS[classId];
    assert.equal(pool.length, 20, `${classId} curated pool should have 20 cards`);
    assert.equal(new Set(pool).size, 20, `${classId} curated pool should have unique cards`);
    for (const id of pool) {
      assert.ok(Cards.CARDS[id], `${classId} curated card missing in catalog: ${id}`);
      assert.equal(Cards.getCardOwner(id), classId, `${id} should belong to ${classId}`);
    }
    const rewardPool = Cards.getRewardPool(classId);
    assert.deepEqual(rewardPool, pool);
  }
});

test('drawShopChoices depletes to empty when every black market card is excluded', () => {
  assert.deepEqual(Cards.drawShopChoices(3, makeRng(5), Cards.BLACK_MARKET_ORDER.slice()), []);
});

test('drawShopChoices treats non-array excludeIds as empty', () => {
  assert.equal(Cards.drawShopChoices(3, makeRng(3), null).length, 3);
  assert.equal(Cards.drawShopChoices(3, makeRng(3), undefined).length, 3);
  assert.equal(Cards.drawShopChoices(3, makeRng(3), 'bm_pressure_lock').length, 3);
});
