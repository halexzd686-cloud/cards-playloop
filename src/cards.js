(function () {
  'use strict';

  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const key of Object.keys(value)) {
        deepFreeze(value[key]);
      }
    }
    return value;
  }

  const ARCHETYPES = deepFreeze({
    overload: {
      id: 'overload',
      name: '过载电磁',
      color: '#ffd166',
      icon: '⚡',
    },
    siege: {
      id: 'siege',
      name: '聚焦爆破',
      color: '#ff6b6b',
      icon: '🔥',
    },
    sonar: {
      id: 'sonar',
      name: '声呐护盾',
      color: '#4cc9f0',
      icon: '❄️',
    },
    abyss: {
      id: 'abyss',
      name: '深渊禁忌',
      color: '#b388ff',
      icon: '🟣',
    },
    utility: {
      id: 'utility',
      name: '通用辅助',
      color: '#9aa5b1',
      icon: '🔧',
    },
  });

  const CARDS = deepFreeze({
    pulse_shot: {
      id: 'pulse_shot',
      name: '脉冲射击',
      archetype: 'overload',
      type: 'attack',
      rarity: 'starter',
      cost: 1,
      target: 'enemy',
      vfx: 'pulse',
      exhaust: false,
      desc: '造成 6 点伤害。',
      effects: [
        { kind: 'damage', value: 6 },
      ],
      upgraded: {
        name: '脉冲射击+',
        cost: 1,
        desc: '造成 9 点伤害。',
        effects: [
          { kind: 'damage', value: 9 },
        ],
      },
    },
    nano_shield: {
      id: 'nano_shield',
      name: '纳米护盾',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'starter',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '获得 6 点护盾。',
      effects: [
        { kind: 'shield', value: 6 },
      ],
      upgraded: {
        name: '纳米护盾+',
        cost: 1,
        desc: '获得 9 点护盾。',
        effects: [
          { kind: 'shield', value: 9 },
        ],
      },
    },
    sonar_ping: {
      id: 'sonar_ping',
      name: '声呐探测',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'starter',
      cost: 1,
      target: 'enemy',
      vfx: 'sonar',
      exhaust: false,
      desc: '施加 2 层易伤，抽 1 张牌。',
      effects: [
        { kind: 'apply_vulnerable', value: 2 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '声呐探测+',
        cost: 1,
        desc: '施加 3 层易伤，抽 1 张牌。',
        effects: [
          { kind: 'apply_vulnerable', value: 3 },
          { kind: 'draw', value: 1 },
        ],
      },
    },
    torpedo_salvo: {
      id: 'torpedo_salvo',
      name: '高爆鱼雷',
      archetype: 'siege',
      type: 'attack',
      rarity: 'starter',
      cost: 2,
      target: 'enemy',
      vfx: 'torpedo',
      exhaust: false,
      desc: '造成 14 点伤害。',
      effects: [
        { kind: 'damage', value: 14 },
      ],
      upgraded: {
        name: '高爆鱼雷+',
        cost: 2,
        desc: '造成 19 点伤害。',
        effects: [
          { kind: 'damage', value: 19 },
        ],
      },
    },
    arc_chain: {
      id: 'arc_chain',
      name: '连锁电弧',
      archetype: 'overload',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'all',
      vfx: 'emp',
      exhaust: false,
      desc: '对所有敌人造成 5 点伤害，抽 1 张牌。',
      effects: [
        { kind: 'damage_all', value: 5 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '连锁电弧+',
        cost: 1,
        desc: '对所有敌人造成 8 点伤害，抽 1 张牌。',
        effects: [
          { kind: 'damage_all', value: 8 },
          { kind: 'draw', value: 1 },
        ],
      },
    },
    rapid_gatling: {
      id: 'rapid_gatling',
      name: '三联加特林',
      archetype: 'overload',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'pulse',
      exhaust: false,
      desc: '造成 3 点伤害 3 次。',
      effects: [
        { kind: 'multi_damage', value: 3, hits: 3 },
      ],
      upgraded: {
        name: '三联加特林+',
        cost: 1,
        desc: '造成 4 点伤害 3 次。',
        effects: [
          { kind: 'multi_damage', value: 4, hits: 3 },
        ],
      },
    },
    overclock_surge: {
      id: 'overclock_surge',
      name: '超频充能',
      archetype: 'overload',
      type: 'skill',
      rarity: 'common',
      cost: 0,
      target: 'self',
      vfx: 'emp',
      exhaust: true,
      desc: '获得 1 点电力，抽 1 张牌。消耗。',
      effects: [
        { kind: 'gain_power', value: 1 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '超频充能+',
        cost: 0,
        desc: '获得 2 点电力，抽 1 张牌。消耗。',
        effects: [
          { kind: 'gain_power', value: 2 },
          { kind: 'draw', value: 1 },
        ],
      },
    },
    combo_discharge: {
      id: 'combo_discharge',
      name: '过载泄流',
      archetype: 'overload',
      type: 'attack',
      rarity: 'rare',
      cost: 1,
      target: 'enemy',
      vfx: 'emp',
      exhaust: false,
      desc: '造成 6 点伤害，本回合每打出 1 张牌 +3 伤害。',
      effects: [
        { kind: 'combo_damage', base: 6, perCard: 3 },
      ],
      upgraded: {
        name: '过载泄流+',
        cost: 1,
        desc: '造成 8 点伤害，本回合每打出 1 张牌 +4 伤害。',
        effects: [
          { kind: 'combo_damage', base: 8, perCard: 4 },
        ],
      },
    },
    emp_storm: {
      id: 'emp_storm',
      name: '雷暴矩阵',
      archetype: 'overload',
      type: 'attack',
      rarity: 'rare',
      cost: 2,
      target: 'all',
      vfx: 'emp',
      exhaust: false,
      desc: '对所有敌人造成 11 点伤害，施加 2 层虚弱。',
      effects: [
        { kind: 'damage_all', value: 11 },
        { kind: 'apply_weak', value: 2 },
      ],
      upgraded: {
        name: '雷暴矩阵+',
        cost: 2,
        desc: '对所有敌人造成 15 点伤害，施加 2 层虚弱。',
        effects: [
          { kind: 'damage_all', value: 15 },
          { kind: 'apply_weak', value: 2 },
        ],
      },
    },
    prism_laser: {
      id: 'prism_laser',
      name: '棱镜激光',
      archetype: 'siege',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'laser',
      exhaust: false,
      desc: '造成 9 点伤害。',
      effects: [
        { kind: 'damage', value: 9 },
      ],
      upgraded: {
        name: '棱镜激光+',
        cost: 1,
        desc: '造成 13 点伤害。',
        effects: [
          { kind: 'damage', value: 13 },
        ],
      },
    },
    acid_spray: {
      id: 'acid_spray',
      name: '强酸喷射',
      archetype: 'siege',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'acid',
      exhaust: false,
      desc: '造成 4 点伤害，施加 4 层腐蚀。',
      effects: [
        { kind: 'damage', value: 4 },
        { kind: 'apply_burn', value: 4 },
      ],
      upgraded: {
        name: '强酸喷射+',
        cost: 1,
        desc: '造成 6 点伤害，施加 6 层腐蚀。',
        effects: [
          { kind: 'damage', value: 6 },
          { kind: 'apply_burn', value: 6 },
        ],
      },
    },
    heavy_railgun: {
      id: 'heavy_railgun',
      name: '攻城轨道炮',
      archetype: 'siege',
      type: 'attack',
      rarity: 'common',
      cost: 2,
      target: 'enemy',
      vfx: 'torpedo',
      exhaust: false,
      desc: '造成 18 点伤害。',
      effects: [
        { kind: 'damage', value: 18 },
      ],
      upgraded: {
        name: '攻城轨道炮+',
        cost: 2,
        desc: '造成 24 点伤害。',
        effects: [
          { kind: 'damage', value: 24 },
        ],
      },
    },
    corrosive_bomb: {
      id: 'corrosive_bomb',
      name: '腐蚀深水弹',
      archetype: 'siege',
      type: 'attack',
      rarity: 'rare',
      cost: 2,
      target: 'all',
      vfx: 'acid',
      exhaust: false,
      desc: '对所有敌人造成 8 点伤害，施加 5 层腐蚀和 1 层易伤。',
      effects: [
        { kind: 'damage_all', value: 8 },
        { kind: 'apply_burn', value: 5 },
        { kind: 'apply_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '腐蚀深水弹+',
        cost: 2,
        desc: '对所有敌人造成 11 点伤害，施加 7 层腐蚀和 2 层易伤。',
        effects: [
          { kind: 'damage_all', value: 11 },
          { kind: 'apply_burn', value: 7 },
          { kind: 'apply_vulnerable', value: 2 },
        ],
      },
    },
    orbital_strike: {
      id: 'orbital_strike',
      name: '轨道离子打击',
      archetype: 'siege',
      type: 'attack',
      rarity: 'rare',
      cost: 3,
      target: 'all',
      vfx: 'laser',
      exhaust: false,
      desc: '对所有敌人造成 24 点伤害。',
      effects: [
        { kind: 'damage_all', value: 24 },
      ],
      upgraded: {
        name: '轨道离子打击+',
        cost: 3,
        desc: '对所有敌人造成 32 点伤害。',
        effects: [
          { kind: 'damage_all', value: 32 },
        ],
      },
    },
    cryo_barrier: {
      id: 'cryo_barrier',
      name: '极寒护障',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'self',
      vfx: 'sonar',
      exhaust: false,
      desc: '获得 8 点护盾，净化 10 点腐化。',
      effects: [
        { kind: 'shield', value: 8 },
        { kind: 'purify', value: 10 },
      ],
      upgraded: {
        name: '极寒护障+',
        cost: 1,
        desc: '获得 11 点护盾，净化 15 点腐化。',
        effects: [
          { kind: 'shield', value: 11 },
          { kind: 'purify', value: 15 },
        ],
      },
    },
    frost_wave: {
      id: 'frost_wave',
      name: '冰霜冲击',
      archetype: 'sonar',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'all',
      vfx: 'sonar',
      exhaust: false,
      desc: '对所有敌人造成 4 点伤害，施加 2 层虚弱。',
      effects: [
        { kind: 'damage_all', value: 4 },
        { kind: 'apply_weak', value: 2 },
      ],
      upgraded: {
        name: '冰霜冲击+',
        cost: 1,
        desc: '对所有敌人造成 7 点伤害，施加 2 层虚弱。',
        effects: [
          { kind: 'damage_all', value: 7 },
          { kind: 'apply_weak', value: 2 },
        ],
      },
    },
    aegis_wall: {
      id: 'aegis_wall',
      name: '深海铁壁',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'common',
      cost: 2,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '获得 15 点护盾。',
      effects: [
        { kind: 'shield', value: 15 },
      ],
      upgraded: {
        name: '深海铁壁+',
        cost: 2,
        desc: '获得 20 点护盾。',
        effects: [
          { kind: 'shield', value: 20 },
        ],
      },
    },
    shield_ram: {
      id: 'shield_ram',
      name: '护盾撞击',
      archetype: 'sonar',
      type: 'attack',
      rarity: 'rare',
      cost: 1,
      target: 'enemy',
      vfx: 'shield',
      exhaust: false,
      desc: '造成等同于当前护盾的伤害。',
      effects: [
        { kind: 'shield_slam', mult: 1.0 },
      ],
      upgraded: {
        name: '护盾撞击+',
        cost: 1,
        desc: '造成等同于当前护盾 1.4 倍的伤害。',
        effects: [
          { kind: 'shield_slam', mult: 1.4 },
        ],
      },
    },
    nano_repair: {
      id: 'nano_repair',
      name: '纳米抢修',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'rare',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: true,
      desc: '恢复 8 点生命，获得 5 点护盾。消耗。',
      effects: [
        { kind: 'heal', value: 8 },
        { kind: 'shield', value: 5 },
      ],
      upgraded: {
        name: '纳米抢修+',
        cost: 1,
        desc: '恢复 12 点生命，获得 7 点护盾。消耗。',
        effects: [
          { kind: 'heal', value: 12 },
          { kind: 'shield', value: 7 },
        ],
      },
    },
    abyss_whisper: {
      id: 'abyss_whisper',
      name: '深渊低语',
      archetype: 'abyss',
      type: 'skill',
      rarity: 'common',
      cost: 0,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '抽 2 张牌，腐化 +15。',
      effects: [
        { kind: 'draw', value: 2 },
        { kind: 'add_corruption', value: 15 },
      ],
      upgraded: {
        name: '深渊低语+',
        cost: 0,
        desc: '抽 3 张牌，腐化 +15。',
        effects: [
          { kind: 'draw', value: 3 },
          { kind: 'add_corruption', value: 15 },
        ],
      },
    },
    void_lance: {
      id: 'void_lance',
      name: '虚空贯刺',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'abyss',
      exhaust: false,
      desc: '造成 13 点伤害，腐化 +15。',
      effects: [
        { kind: 'damage', value: 13 },
        { kind: 'add_corruption', value: 15 },
      ],
      upgraded: {
        name: '虚空贯刺+',
        cost: 1,
        desc: '造成 18 点伤害，腐化 +15。',
        effects: [
          { kind: 'damage', value: 18 },
          { kind: 'add_corruption', value: 15 },
        ],
      },
    },
    gravity_crush: {
      id: 'gravity_crush',
      name: '黑洞坍缩',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'rare',
      cost: 2,
      target: 'all',
      vfx: 'gravity',
      exhaust: false,
      desc: '对所有敌人造成 16 点伤害，施加 2 层易伤，腐化 +20。',
      effects: [
        { kind: 'damage_all', value: 16 },
        { kind: 'apply_vulnerable', value: 2 },
        { kind: 'add_corruption', value: 20 },
      ],
      upgraded: {
        name: '黑洞坍缩+',
        cost: 2,
        desc: '对所有敌人造成 22 点伤害，施加 2 层易伤，腐化 +20。',
        effects: [
          { kind: 'damage_all', value: 22 },
          { kind: 'apply_vulnerable', value: 2 },
          { kind: 'add_corruption', value: 20 },
        ],
      },
    },
    purify_beam: {
      id: 'purify_beam',
      name: '净化射线',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'sonar',
      exhaust: false,
      desc: '造成 7 点伤害，净化 20 点腐化。',
      effects: [
        { kind: 'damage', value: 7 },
        { kind: 'purify', value: 20 },
      ],
      upgraded: {
        name: '净化射线+',
        cost: 1,
        desc: '造成 10 点伤害，净化 25 点腐化。',
        effects: [
          { kind: 'damage', value: 10 },
          { kind: 'purify', value: 25 },
        ],
      },
    },
    abyss_nova: {
      id: 'abyss_nova',
      name: '深渊超新星',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'rare',
      cost: 2,
      target: 'all',
      vfx: 'abyss',
      exhaust: true,
      desc: '对所有敌人造成 26 点伤害，腐化 +30。消耗。',
      effects: [
        { kind: 'damage_all', value: 26 },
        { kind: 'add_corruption', value: 30 },
      ],
      upgraded: {
        name: '深渊超新星+',
        cost: 2,
        desc: '对所有敌人造成 34 点伤害，腐化 +25。消耗。',
        effects: [
          { kind: 'damage_all', value: 34 },
          { kind: 'add_corruption', value: 25 },
        ],
      },
    },
  });

  const CARD_ORDER = Object.freeze(Object.keys(CARDS));
  const STARTER_DECK = Object.freeze([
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

  function getCardDef(id, upgraded = false) {
    const card = typeof id === 'string' && Object.hasOwn(CARDS, id) ? CARDS[id] : null;
    if (!card) return null;

    if (upgraded !== true) return card;

    return deepFreeze({
      ...card,
      name: card.upgraded.name,
      cost: card.upgraded.cost,
      desc: card.upgraded.desc,
      effects: card.upgraded.effects,
    });
  }

  function drawRewardChoices(count = 3, rng = Math.random, excludeIds = []) {
    const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const pool = CARD_ORDER.filter((id) => CARDS[id].rarity !== 'starter' && !excluded.has(id));
    const safeCount = Number.isFinite(count) ? count : 3;
    const n = Math.max(0, Math.min(pool.length, Math.floor(safeCount)));
    const shuffled = pool.slice();
    const random = typeof rng === 'function' ? rng : Math.random;

    for (let i = shuffled.length - 1; i > 0; i--) {
      const sample = random();
      const raw = Number.isFinite(sample) ? sample : 0;
      const clamped = Math.max(0, Math.min(raw, 1 - Number.EPSILON));
      const j = Math.floor(clamped * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    return shuffled.slice(0, n);
  }

  const API = {
    ARCHETYPES,
    CARDS,
    CARD_ORDER,
    STARTER_DECK,
    getCardDef,
    drawRewardChoices,
  };

  globalThis.AbyssCards = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
