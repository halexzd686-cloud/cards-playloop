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
      ultVfx: 'emp_storm',
      exhaust: false,
      desc: '对所有敌人造成 13 点伤害，施加 2 层虚弱，自身获得 1 层虚弱。',
      effects: [
        { kind: 'damage_all', value: 13 },
        { kind: 'apply_weak', value: 2 },
        { kind: 'self_weak', value: 1 },
      ],
      upgraded: {
        name: '雷暴矩阵+',
        cost: 2,
        desc: '对所有敌人造成 17 点伤害，施加 2 层虚弱，自身获得 1 层虚弱。',
        effects: [
          { kind: 'damage_all', value: 17 },
          { kind: 'apply_weak', value: 2 },
          { kind: 'self_weak', value: 1 },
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
      ultVfx: 'railgun_pierce',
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
      ultVfx: 'railgun_pierce',
      exhaust: false,
      desc: '造成 20 点伤害，自身获得 1 层易伤。',
      effects: [
        { kind: 'damage', value: 20 },
        { kind: 'self_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '攻城轨道炮+',
        cost: 2,
        desc: '造成 26 点伤害，自身获得 1 层易伤。',
        effects: [
          { kind: 'damage', value: 26 },
          { kind: 'self_vulnerable', value: 1 },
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
      ultVfx: 'depth_barrage',
      exhaust: false,
      desc: '对所有敌人造成 28 点伤害，无视护盾自损 4 HP。',
      effects: [
        { kind: 'damage_all', value: 28 },
        { kind: 'self_damage', value: 4 },
      ],
      upgraded: {
        name: '轨道离子打击+',
        cost: 3,
        desc: '对所有敌人造成 36 点伤害，无视护盾自损 4 HP。',
        effects: [
          { kind: 'damage_all', value: 36 },
          { kind: 'self_damage', value: 4 },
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
      ultVfx: 'blackhole',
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
      ultVfx: 'supernova',
      exhaust: true,
      desc: '对所有敌人造成 30 点伤害，腐化 +30，无视护盾自损 5 HP。消耗。',
      effects: [
        { kind: 'damage_all', value: 30 },
        { kind: 'add_corruption', value: 30 },
        { kind: 'self_damage', value: 5 },
      ],
      upgraded: {
        name: '深渊超新星+',
        cost: 2,
        desc: '对所有敌人造成 38 点伤害，腐化 +25，无视护盾自损 5 HP。消耗。',
        effects: [
          { kind: 'damage_all', value: 38 },
          { kind: 'add_corruption', value: 25 },
          { kind: 'self_damage', value: 5 },
        ],
      },
    },
    resonance_arc: {
      id: 'resonance_arc',
      name: '谐振电弧',
      archetype: 'overload',
      type: 'attack',
      rarity: 'uncommon',
      cost: 1,
      resonantCost: 0,
      target: 'enemy',
      vfx: 'emp',
      exhaust: false,
      desc: '腐化≥50 时造成 14 点伤害，否则造成 8 点伤害；腐化≥50 时费用为 0。',
      effects: [
        { kind: 'damage_if_resonant', base: 8, resonant: 14 },
      ],
      upgraded: {
        name: '谐振电弧+',
        cost: 1,
        resonantCost: 0,
        desc: '腐化≥50 时造成 18 点伤害，否则造成 10 点伤害；腐化≥50 时费用为 0。',
        effects: [
          { kind: 'damage_if_resonant', base: 10, resonant: 18 },
        ],
      },
    },
    overload_vent: {
      id: 'overload_vent',
      name: '泄压电弧',
      archetype: 'overload',
      type: 'attack',
      rarity: 'uncommon',
      cost: 2,
      target: 'all',
      vfx: 'emp',
      exhaust: true,
      desc: '对所有敌人造成 4 点伤害，然后清空腐化，每 10 点腐化造成 7 点群体伤害。消耗。',
      effects: [
        { kind: 'damage_all', value: 4 },
        { kind: 'consume_corruption_damage_all', perTen: 7 },
      ],
      upgraded: {
        name: '泄压电弧+',
        cost: 2,
        desc: '对所有敌人造成 6 点伤害，然后清空腐化，每 10 点腐化造成 9 点群体伤害。消耗。',
        effects: [
          { kind: 'damage_all', value: 6 },
          { kind: 'consume_corruption_damage_all', perTen: 9 },
        ],
      },
    },
    static_ground: {
      id: 'static_ground',
      name: '静电接地',
      archetype: 'overload',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'self',
      vfx: 'emp',
      exhaust: false,
      desc: '净化 20 点腐化，获得 1 点电力。',
      effects: [
        { kind: 'purify', value: 20 },
        { kind: 'gain_power', value: 1 },
      ],
      upgraded: {
        name: '静电接地+',
        cost: 1,
        desc: '净化 30 点腐化，获得 1 点电力。',
        effects: [
          { kind: 'purify', value: 30 },
          { kind: 'gain_power', value: 1 },
        ],
      },
    },
    plasma_overdrive: {
      id: 'plasma_overdrive',
      name: '等离子超载',
      archetype: 'overload',
      type: 'power',
      rarity: 'rare',
      cost: 3,
      target: 'self',
      vfx: 'pulse',
      ultVfx: 'emp_storm',
      exhaust: false,
      desc: '获得 3 点电力，抽 2 张牌，腐化 +25，并塞入 1 张「反应堆过热」。',
      effects: [
        { kind: 'gain_power', value: 3 },
        { kind: 'draw', value: 2 },
        { kind: 'add_corruption', value: 25 },
        { kind: 'add_status_card', cardId: 'status_overheat', pile: 'discard', count: 1 },
      ],
      upgraded: {
        name: '等离子超载+',
        cost: 3,
        desc: '获得 4 点电力，抽 2 张牌，腐化 +20，并塞入 1 张「反应堆过热」。',
        effects: [
          { kind: 'gain_power', value: 4 },
          { kind: 'draw', value: 2 },
          { kind: 'add_corruption', value: 20 },
          { kind: 'add_status_card', cardId: 'status_overheat', pile: 'discard', count: 1 },
        ],
      },
    },
    resonant_shell: {
      id: 'resonant_shell',
      name: '谐振穿甲弹',
      archetype: 'siege',
      type: 'attack',
      rarity: 'uncommon',
      cost: 2,
      resonantCost: 1,
      target: 'enemy',
      vfx: 'torpedo',
      exhaust: false,
      desc: '腐化≥50 时造成 26 点伤害，否则造成 15 点伤害；腐化≥50 时费用为 1。',
      effects: [
        { kind: 'damage_if_resonant', base: 15, resonant: 26 },
      ],
      upgraded: {
        name: '谐振穿甲弹+',
        cost: 2,
        resonantCost: 1,
        desc: '腐化≥50 时造成 32 点伤害，否则造成 19 点伤害；腐化≥50 时费用为 1。',
        effects: [
          { kind: 'damage_if_resonant', base: 19, resonant: 32 },
        ],
      },
    },
    cataclysm_bomb: {
      id: 'cataclysm_bomb',
      name: '灾变深水炸弹',
      archetype: 'siege',
      type: 'attack',
      rarity: 'rare',
      cost: 3,
      target: 'all',
      vfx: 'gravity',
      ultVfx: 'depth_barrage',
      exhaust: true,
      desc: '对所有敌人造成 11 点伤害，然后清空腐化，每 10 点腐化造成 5 点群体伤害；自身获得 1 层易伤。消耗。',
      effects: [
        { kind: 'damage_all', value: 11 },
        { kind: 'consume_corruption_damage_all', perTen: 5 },
        { kind: 'self_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '灾变深水炸弹+',
        cost: 3,
        desc: '对所有敌人造成 14 点伤害，然后清空腐化，每 10 点腐化造成 7 点群体伤害；自身获得 1 层易伤。消耗。',
        effects: [
          { kind: 'damage_all', value: 14 },
          { kind: 'consume_corruption_damage_all', perTen: 7 },
          { kind: 'self_vulnerable', value: 1 },
        ],
      },
    },
    purge_shell: {
      id: 'purge_shell',
      name: '净化破片弹',
      archetype: 'siege',
      type: 'attack',
      rarity: 'common',
      cost: 1,
      target: 'enemy',
      vfx: 'laser',
      exhaust: false,
      desc: '造成 8 点伤害，净化 15 点腐化。',
      effects: [
        { kind: 'damage', value: 8 },
        { kind: 'purify', value: 15 },
      ],
      upgraded: {
        name: '净化破片弹+',
        cost: 1,
        desc: '造成 11 点伤害，净化 20 点腐化。',
        effects: [
          { kind: 'damage', value: 11 },
          { kind: 'purify', value: 20 },
        ],
      },
    },
    siege_protocol: {
      id: 'siege_protocol',
      name: '攻城协议',
      archetype: 'siege',
      type: 'power',
      rarity: 'rare',
      cost: 2,
      target: 'self',
      vfx: 'laser',
      exhaust: false,
      desc: '获得 2 点电力，抽 2 张牌，自身获得 1 层虚弱。',
      effects: [
        { kind: 'gain_power', value: 2 },
        { kind: 'draw', value: 2 },
        { kind: 'self_weak', value: 1 },
      ],
      upgraded: {
        name: '攻城协议+',
        cost: 2,
        desc: '获得 3 点电力，抽 2 张牌，自身获得 1 层虚弱。',
        effects: [
          { kind: 'gain_power', value: 3 },
          { kind: 'draw', value: 2 },
          { kind: 'self_weak', value: 1 },
        ],
      },
    },
    echo_purifier: {
      id: 'echo_purifier',
      name: '回声净化',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'uncommon',
      cost: 1,
      target: 'self',
      vfx: 'sonar',
      ultVfx: 'purify_cataclysm',
      exhaust: false,
      desc: '净化最多 30 点腐化，每净化 10 点获得 5 点护盾。',
      effects: [
        { kind: 'purify_to_shield', purify: 30, shieldPerTen: 5 },
      ],
      upgraded: {
        name: '回声净化+',
        cost: 1,
        desc: '净化最多 40 点腐化，每净化 10 点获得 7 点护盾。',
        effects: [
          { kind: 'purify_to_shield', purify: 40, shieldPerTen: 7 },
        ],
      },
    },
    harmonic_aegis: {
      id: 'harmonic_aegis',
      name: '谐波护壁',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'uncommon',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '腐化<50 时获得 12 点护盾，否则获得 6 点护盾。',
      effects: [
        { kind: 'shield_if_pure', base: 6, pure: 12 },
      ],
      upgraded: {
        name: '谐波护壁+',
        cost: 1,
        desc: '腐化<50 时获得 16 点护盾，否则获得 8 点护盾。',
        effects: [
          { kind: 'shield_if_pure', base: 8, pure: 16 },
        ],
      },
    },
    sonar_resonance: {
      id: 'sonar_resonance',
      name: '声呐共鸣',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'rare',
      cost: 2,
      resonantCost: 1,
      target: 'self',
      vfx: 'sonar',
      exhaust: false,
      desc: '获得 10 点护盾，抽 1 张牌，腐化 +15；腐化≥50 时费用为 1。',
      effects: [
        { kind: 'shield', value: 10 },
        { kind: 'draw', value: 1 },
        { kind: 'add_corruption', value: 15 },
      ],
      upgraded: {
        name: '声呐共鸣+',
        cost: 2,
        resonantCost: 1,
        desc: '获得 14 点护盾，抽 1 张牌，腐化 +15；腐化≥50 时费用为 1。',
        effects: [
          { kind: 'shield', value: 14 },
          { kind: 'draw', value: 1 },
          { kind: 'add_corruption', value: 15 },
        ],
      },
    },
    abyss_harvest: {
      id: 'abyss_harvest',
      name: '深渊收割',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'uncommon',
      cost: 2,
      target: 'all',
      vfx: 'abyss',
      exhaust: false,
      desc: '清空腐化，每 10 点腐化造成 8 点群体伤害；自身获得 1 层易伤。',
      effects: [
        { kind: 'consume_corruption_damage_all', perTen: 8 },
        { kind: 'self_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '深渊收割+',
        cost: 2,
        desc: '清空腐化，每 10 点腐化造成 12 点群体伤害；自身获得 1 层易伤。',
        effects: [
          { kind: 'consume_corruption_damage_all', perTen: 12 },
          { kind: 'self_vulnerable', value: 1 },
        ],
      },
    },
    resonant_rift: {
      id: 'resonant_rift',
      name: '谐振裂隙',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'rare',
      cost: 1,
      resonantCost: 0,
      target: 'enemy',
      vfx: 'abyss',
      exhaust: false,
      desc: '腐化≥50 时造成 20 点伤害，否则造成 10 点伤害；腐化≥50 时费用为 0。',
      effects: [
        { kind: 'damage_if_resonant', base: 10, resonant: 20 },
      ],
      upgraded: {
        name: '谐振裂隙+',
        cost: 1,
        resonantCost: 0,
        desc: '腐化≥50 时造成 26 点伤害，否则造成 13 点伤害；腐化≥50 时费用为 0。',
        effects: [
          { kind: 'damage_if_resonant', base: 13, resonant: 26 },
        ],
      },
    },
    purification_pact: {
      id: 'purification_pact',
      name: '净化契约',
      archetype: 'abyss',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '净化 30 点腐化，恢复 6 点生命。',
      effects: [
        { kind: 'purify', value: 30 },
        { kind: 'heal', value: 6 },
      ],
      upgraded: {
        name: '净化契约+',
        cost: 1,
        desc: '净化 40 点腐化，恢复 8 点生命。',
        effects: [
          { kind: 'purify', value: 40 },
          { kind: 'heal', value: 8 },
        ],
      },
    },
    forbidden_knowledge: {
      id: 'forbidden_knowledge',
      name: '禁忌知识',
      archetype: 'abyss',
      type: 'power',
      rarity: 'rare',
      cost: 2,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '抽 3 张牌，腐化 +25，并塞入 1 张「塞壬幻音」。',
      effects: [
        { kind: 'draw', value: 3 },
        { kind: 'add_corruption', value: 25 },
        { kind: 'add_status_card', cardId: 'status_siren_echo', pile: 'discard', count: 1 },
      ],
      upgraded: {
        name: '禁忌知识+',
        cost: 2,
        desc: '抽 4 张牌，腐化 +25，并塞入 1 张「塞壬幻音」。',
        effects: [
          { kind: 'draw', value: 4 },
          { kind: 'add_corruption', value: 25 },
          { kind: 'add_status_card', cardId: 'status_siren_echo', pile: 'discard', count: 1 },
        ],
      },
    },
    abyssal_conduit: {
      id: 'abyssal_conduit',
      name: '深渊导管',
      archetype: 'abyss',
      type: 'skill',
      rarity: 'uncommon',
      cost: 0,
      target: 'self',
      vfx: 'abyss',
      exhaust: true,
      desc: '获得 2 点电力，腐化 +20。消耗。',
      effects: [
        { kind: 'gain_power', value: 2 },
        { kind: 'add_corruption', value: 20 },
      ],
      upgraded: {
        name: '深渊导管+',
        cost: 0,
        desc: '获得 3 点电力，腐化 +15。消耗。',
        effects: [
          { kind: 'gain_power', value: 3 },
          { kind: 'add_corruption', value: 15 },
        ],
      },
    },
    emergency_purge: {
      id: 'emergency_purge',
      name: '紧急净化',
      archetype: 'utility',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: true,
      desc: '净化 40 点腐化，获得 5 点护盾。消耗。',
      effects: [
        { kind: 'purify', value: 40 },
        { kind: 'shield', value: 5 },
      ],
      upgraded: {
        name: '紧急净化+',
        cost: 1,
        desc: '净化 50 点腐化，获得 8 点护盾。消耗。',
        effects: [
          { kind: 'purify', value: 50 },
          { kind: 'shield', value: 8 },
        ],
      },
    },
    reactor_boost: {
      id: 'reactor_boost',
      name: '反应堆增压',
      archetype: 'utility',
      type: 'power',
      rarity: 'uncommon',
      cost: 2,
      target: 'self',
      vfx: 'emp',
      exhaust: false,
      desc: '获得 2 点电力，腐化 +10。',
      effects: [
        { kind: 'gain_power', value: 2 },
        { kind: 'add_corruption', value: 10 },
      ],
      upgraded: {
        name: '反应堆增压+',
        cost: 2,
        desc: '获得 3 点电力，腐化 +10。',
        effects: [
          { kind: 'gain_power', value: 3 },
          { kind: 'add_corruption', value: 10 },
        ],
      },
    },
    sonar_decoy: {
      id: 'sonar_decoy',
      name: '声呐诱饵',
      archetype: 'utility',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'all',
      vfx: 'sonar',
      exhaust: false,
      desc: '对所有敌人施加 2 层虚弱。',
      effects: [
        { kind: 'apply_weak', value: 2 },
      ],
      upgraded: {
        name: '声呐诱饵+',
        cost: 1,
        desc: '对所有敌人施加 3 层虚弱。',
        effects: [
          { kind: 'apply_weak', value: 3 },
        ],
      },
    },
    repair_drone: {
      id: 'repair_drone',
      name: '维修无人机',
      archetype: 'utility',
      type: 'skill',
      rarity: 'uncommon',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '恢复 10 点生命。',
      effects: [
        { kind: 'heal', value: 10 },
      ],
      upgraded: {
        name: '维修无人机+',
        cost: 1,
        desc: '恢复 14 点生命。',
        effects: [
          { kind: 'heal', value: 14 },
        ],
      },
    },
    energy_siphon: {
      id: 'energy_siphon',
      name: '能量虹吸',
      archetype: 'utility',
      type: 'attack',
      rarity: 'uncommon',
      cost: 1,
      target: 'enemy',
      vfx: 'emp',
      exhaust: false,
      desc: '造成 6 点伤害，获得 1 点电力。',
      effects: [
        { kind: 'damage', value: 6 },
        { kind: 'gain_power', value: 1 },
      ],
      upgraded: {
        name: '能量虹吸+',
        cost: 1,
        desc: '造成 9 点伤害，获得 1 点电力。',
        effects: [
          { kind: 'damage', value: 9 },
          { kind: 'gain_power', value: 1 },
        ],
      },
    },
    purification_array: {
      id: 'purification_array',
      name: '净化阵列',
      archetype: 'utility',
      type: 'power',
      rarity: 'rare',
      cost: 2,
      target: 'self',
      vfx: 'sonar',
      ultVfx: 'purify_cataclysm',
      exhaust: false,
      desc: '净化最多 50 点腐化，每净化 10 点获得 5 点护盾。',
      effects: [
        { kind: 'purify_to_shield', purify: 50, shieldPerTen: 5 },
      ],
      upgraded: {
        name: '净化阵列+',
        cost: 2,
        desc: '净化最多 60 点腐化，每净化 10 点获得 7 点护盾。',
        effects: [
          { kind: 'purify_to_shield', purify: 60, shieldPerTen: 7 },
        ],
      },
    },
    emergency_flare: {
      id: 'emergency_flare',
      name: '应急信标',
      archetype: 'utility',
      type: 'skill',
      rarity: 'common',
      cost: 1,
      target: 'self',
      vfx: 'laser',
      exhaust: true,
      desc: '抽 2 张牌，恢复 4 点生命。消耗。',
      effects: [
        { kind: 'draw', value: 2 },
        { kind: 'heal', value: 4 },
      ],
      upgraded: {
        name: '应急信标+',
        cost: 1,
        desc: '抽 3 张牌，恢复 5 点生命。消耗。',
        effects: [
          { kind: 'draw', value: 3 },
          { kind: 'heal', value: 5 },
        ],
      },
    },
    deep_cycle: {
      id: 'deep_cycle',
      name: '深度循环',
      archetype: 'utility',
      type: 'skill',
      rarity: 'uncommon',
      cost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '腐化<50 时获得 10 点护盾，否则获得 5 点护盾。',
      effects: [
        { kind: 'shield_if_pure', base: 5, pure: 10 },
      ],
      upgraded: {
        name: '深度循环+',
        cost: 1,
        desc: '腐化<50 时获得 14 点护盾，否则获得 7 点护盾。',
        effects: [
          { kind: 'shield_if_pure', base: 7, pure: 14 },
        ],
      },
    },
    tactical_salvo: {
      id: 'tactical_salvo',
      name: '战术齐射',
      archetype: 'utility',
      type: 'attack',
      rarity: 'uncommon',
      cost: 2,
      target: 'all',
      vfx: 'torpedo',
      exhaust: false,
      desc: '对所有敌人造成 7 点伤害，施加 1 层易伤。',
      effects: [
        { kind: 'damage_all', value: 7 },
        { kind: 'apply_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '战术齐射+',
        cost: 2,
        desc: '对所有敌人造成 10 点伤害，施加 1 层易伤。',
        effects: [
          { kind: 'damage_all', value: 10 },
          { kind: 'apply_vulnerable', value: 1 },
        ],
      },
    },
    corruption_protocol: {
      id: 'corruption_protocol',
      name: '腐化协议',
      archetype: 'utility',
      type: 'power',
      rarity: 'rare',
      cost: 1,
      resonantCost: 0,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '腐化 +25，抽 3 张牌，并塞入 1 张「信号干扰」到手牌；腐化≥50 时费用为 0。',
      effects: [
        { kind: 'add_corruption', value: 25 },
        { kind: 'draw', value: 3 },
        { kind: 'add_status_card', cardId: 'status_jam', pile: 'hand', count: 1 },
      ],
      upgraded: {
        name: '腐化协议+',
        cost: 1,
        resonantCost: 0,
        desc: '腐化 +20，抽 4 张牌，并塞入 1 张「信号干扰」到手牌；腐化≥50 时费用为 0。',
        effects: [
          { kind: 'add_corruption', value: 20 },
          { kind: 'draw', value: 4 },
          { kind: 'add_status_card', cardId: 'status_jam', pile: 'hand', count: 1 },
        ],
      },
    },
    last_resort: {
      id: 'last_resort',
      name: '最后手段',
      archetype: 'utility',
      type: 'skill',
      rarity: 'rare',
      cost: 0,
      target: 'self',
      vfx: 'emp',
      exhaust: true,
      desc: '获得 3 点电力，腐化 +30；清除全部护盾并无视护盾自损 6 HP。消耗。',
      effects: [
        { kind: 'gain_power', value: 3 },
        { kind: 'add_corruption', value: 30 },
        { kind: 'lose_shield' },
        { kind: 'self_damage', value: 6 },
      ],
      upgraded: {
        name: '最后手段+',
        cost: 0,
        desc: '获得 4 点电力，腐化 +25；清除全部护盾并无视护盾自损 6 HP。消耗。',
        effects: [
          { kind: 'gain_power', value: 4 },
          { kind: 'add_corruption', value: 25 },
          { kind: 'lose_shield' },
          { kind: 'self_damage', value: 6 },
        ],
      },
    },
    stabilizer: {
      id: 'stabilizer',
      name: '稳定器',
      archetype: 'utility',
      type: 'skill',
      rarity: 'uncommon',
      cost: 1,
      target: 'self',
      vfx: 'sonar',
      exhaust: false,
      desc: '净化 25 点腐化，抽 1 张牌。',
      effects: [
        { kind: 'purify', value: 25 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '稳定器+',
        cost: 1,
        desc: '净化 35 点腐化，抽 1 张牌。',
        effects: [
          { kind: 'purify', value: 35 },
          { kind: 'draw', value: 1 },
        ],
      },
    },

    // ===== V8.4.5b: Noah Exclusive Class Cards (+23 => 36 total for Noah) =====
    noah_quick_ping: {
      id: 'noah_quick_ping', name: '极速脉冲', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'common',
      cost: 0, target: 'enemy', vfx: 'pulse', exhaust: false,
      desc: '造成 4 点伤害，抽 1 张牌。',
      effects: [{ kind: 'damage', value: 4 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '极速脉冲+', cost: 0, desc: '造成 6 点伤害，抽 1 张牌。', effects: [{ kind: 'damage', value: 6 }, { kind: 'draw', value: 1 }] },
    },
    noah_chain_bolt: {
      id: 'noah_chain_bolt', name: '连环电掣', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'emp', exhaust: false,
      desc: '造成 5 + 本回合已出牌数×3 点伤害。',
      effects: [{ kind: 'damage_per_card_played', base: 5, perCard: 3 }],
      upgraded: { name: '连环电掣+', cost: 1, desc: '造成 7 + 本回合已出牌数×4 点伤害。', effects: [{ kind: 'damage_per_card_played', base: 7, perCard: 4 }] },
    },
    noah_combo_shield: {
      id: 'noah_combo_shield', name: '动能偏导盾', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 4 + 本回合已出牌数×2 点护盾。',
      effects: [{ kind: 'shield_per_card_played', base: 4, perCard: 2 }],
      upgraded: { name: '动能偏导盾+', cost: 1, desc: '获得 6 + 本回合已出牌数×3 点护盾。', effects: [{ kind: 'shield_per_card_played', base: 6, perCard: 3 }] },
    },
    noah_turbo_relay: {
      id: 'noah_turbo_relay', name: '涡轮中继', owner: 'noah', archetype: 'overload', type: 'skill', rarity: 'uncommon',
      cost: 0, target: 'self', vfx: 'emp', exhaust: true,
      desc: '获得 1 点电力，抽 1 张牌，侵蚀 +10%。消耗。',
      effects: [{ kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 10 }],
      upgraded: { name: '涡轮中继+', cost: 0, desc: '获得 2 点电力，抽 1 张牌，侵蚀 +10%。消耗。', effects: [{ kind: 'gain_power', value: 2 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 10 }] },
    },
    noah_flurry_torpedo: {
      id: 'noah_flurry_torpedo', name: '连发微鱼雷', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'torpedo', exhaust: false,
      desc: '造成 3 点伤害 3 次，抽 1 张牌。',
      effects: [{ kind: 'multi_damage', value: 3, hits: 3 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '连发微鱼雷+', cost: 1, desc: '造成 4 点伤害 3 次，抽 1 张牌。', effects: [{ kind: 'multi_damage', value: 4, hits: 3 }, { kind: 'draw', value: 1 }] },
    },
    noah_kinetic_surge: {
      id: 'noah_kinetic_surge', name: '超频节拍', owner: 'noah', archetype: 'overload', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'sonar', exhaust: false,
      desc: '抽 2 张牌，获得 4 点护盾。',
      effects: [{ kind: 'draw', value: 2 }, { kind: 'shield', value: 4 }],
      upgraded: { name: '超频节拍+', cost: 1, desc: '抽 3 张牌，获得 6 点护盾。', effects: [{ kind: 'draw', value: 3 }, { kind: 'shield', value: 6 }] },
    },
    noah_spark_dash: {
      id: 'noah_spark_dash', name: '电弧突进', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'common',
      cost: 0, target: 'enemy', vfx: 'pulse', exhaust: false,
      desc: '造成 5 点伤害，侵蚀 +10%。',
      effects: [{ kind: 'damage', value: 5 }, { kind: 'add_corruption', value: 10 }],
      upgraded: { name: '电弧突进+', cost: 0, desc: '造成 8 点伤害，侵蚀 +10%。', effects: [{ kind: 'damage', value: 8 }, { kind: 'add_corruption', value: 10 }] },
    },
    noah_overclock_blitz: {
      id: 'noah_overclock_blitz', name: '超频连击风暴', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'rare',
      cost: 2, target: 'all', vfx: 'emp', ultVfx: 'noah_overclock_blitz', exhaust: false,
      desc: '对全体造成 6 + 本回合已出牌数×4 点伤害，回复 1 点电力。',
      effects: [{ kind: 'damage_per_card_played', base: 6, perCard: 4 }, { kind: 'gain_power', value: 1 }],
      upgraded: { name: '超频连击风暴+', cost: 2, desc: '对全体造成 8 + 本回合已出牌数×5 点伤害，回复 1 点电力。', effects: [{ kind: 'damage_per_card_played', base: 8, perCard: 5 }, { kind: 'gain_power', value: 1 }] },
    },
    noah_zero_calibration: {
      id: 'noah_zero_calibration', name: '零点校准', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'sonar', exhaust: false,
      desc: '将侵蚀度精确归零（可触发 0% 节点），获得 6 点护盾。',
      effects: [{ kind: 'set_corruption', value: 0 }, { kind: 'shield', value: 6 }],
      upgraded: { name: '零点校准+', cost: 0, desc: '将侵蚀度精确归零（可触发 0% 节点），获得 8 点护盾。', effects: [{ kind: 'set_corruption', value: 0 }, { kind: 'shield', value: 8 }] },
    },
    noah_resonance_lock: {
      id: 'noah_resonance_lock', name: '共鸣锁线', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'sonar', exhaust: false,
      desc: '将侵蚀度精确调至 50%（可触发 50% 节点），抽 1 张牌。',
      effects: [{ kind: 'set_corruption', value: 50 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '共鸣锁线+', cost: 0, desc: '将侵蚀度精确调至 50%（可触发 50% 节点），抽 1 张牌。', effects: [{ kind: 'set_corruption', value: 50 }, { kind: 'draw', value: 1 }] },
    },
    noah_critical_dive: {
      id: 'noah_critical_dive', name: '临界俯冲', owner: 'noah', archetype: 'abyss', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'all', vfx: 'sonar', ultVfx: 'noah_sonar_array', exhaust: false,
      desc: '将侵蚀度精确推至 80%（可触发 80% 节点），全体施加 2 易伤，抽 1 张牌。',
      effects: [{ kind: 'set_corruption', value: 80 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '临界俯冲+', cost: 0, desc: '将侵蚀度精确推至 80%（可触发 80% 节点），全体施加 2 易伤，抽 2 张牌。', effects: [{ kind: 'set_corruption', value: 80 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'draw', value: 2 }] },
    },
    noah_sonar_echo: {
      id: 'noah_sonar_echo', name: '声呐回波', owner: 'noah', archetype: 'sonar', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'sonar', exhaust: false,
      desc: '造成 7 点伤害，净化 15% 侵蚀，施加 1 层易伤。',
      effects: [{ kind: 'damage', value: 7 }, { kind: 'purify', value: 15 }, { kind: 'apply_vulnerable', value: 1 }],
      upgraded: { name: '声呐回波+', cost: 1, desc: '造成 10 点伤害，净化 20% 侵蚀，施加 1 层易伤。', effects: [{ kind: 'damage', value: 10 }, { kind: 'purify', value: 20 }, { kind: 'apply_vulnerable', value: 1 }] },
    },
    noah_depth_radar: {
      id: 'noah_depth_radar', name: '全海声呐阵列', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'rare',
      cost: 2, target: 'all', vfx: 'sonar', ultVfx: 'noah_sonar_array', exhaust: false,
      desc: '对全体施加 2 层易伤与 2 层虚弱，抽 2 张牌，净化 15% 侵蚀。',
      effects: [{ kind: 'apply_vulnerable', value: 2 }, { kind: 'apply_weak', value: 2 }, { kind: 'draw', value: 2 }, { kind: 'purify', value: 15 }],
      upgraded: { name: '全海声呐阵列+', cost: 2, desc: '对全体施加 3 层易伤与 2 层虚弱，抽 3 张牌，净化 20% 侵蚀。', effects: [{ kind: 'apply_vulnerable', value: 3 }, { kind: 'apply_weak', value: 2 }, { kind: 'draw', value: 3 }, { kind: 'purify', value: 20 }] },
    },
    noah_phase_tuner: {
      id: 'noah_phase_tuner', name: '频段调谐', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 0, target: 'self', vfx: 'shield', exhaust: false,
      desc: '净化 10% 侵蚀，获得 5 点护盾。',
      effects: [{ kind: 'purify', value: 10 }, { kind: 'shield', value: 5 }],
      upgraded: { name: '频段调谐+', cost: 0, desc: '净化 15% 侵蚀，获得 8 点护盾。', effects: [{ kind: 'purify', value: 15 }, { kind: 'shield', value: 8 }] },
    },
    noah_abyss_probe: {
      id: 'noah_abyss_probe', name: '深渊探针', owner: 'noah', archetype: 'abyss', type: 'attack', rarity: 'common',
      cost: 1, target: 'all', vfx: 'sonar', exhaust: false,
      desc: '对全体造成 6 点伤害，侵蚀 +20%，抽 1 张牌。',
      effects: [{ kind: 'damage_all', value: 6 }, { kind: 'add_corruption', value: 20 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '深渊探针+', cost: 1, desc: '对全体造成 9 点伤害，侵蚀 +20%，抽 1 张牌。', effects: [{ kind: 'damage_all', value: 9 }, { kind: 'add_corruption', value: 20 }, { kind: 'draw', value: 1 }] },
    },
    noah_harmonic_shield: {
      id: 'noah_harmonic_shield', name: '谐振力场', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '若侵蚀 <50% 获得 12 护盾，否则获得 6 护盾并抽 1 牌。',
      effects: [{ kind: 'shield_if_pure', base: 6, pure: 12 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '谐振力场+', cost: 1, desc: '若侵蚀 <50% 获得 16 护盾，否则获得 9 护盾并抽 1 牌。', effects: [{ kind: 'shield_if_pure', base: 9, pure: 16 }, { kind: 'draw', value: 1 }] },
    },
    noah_rail_capacitor: {
      id: 'noah_rail_capacitor', name: '轨道电容', owner: 'noah', archetype: 'overload', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'emp', exhaust: false,
      desc: '侵蚀 +25%，获得 2 点电力。',
      effects: [{ kind: 'add_corruption', value: 25 }, { kind: 'gain_power', value: 2 }],
      upgraded: { name: '轨道电容+', cost: 1, desc: '侵蚀 +20%，获得 2 点电力，抽 1 张牌。', effects: [{ kind: 'add_corruption', value: 20 }, { kind: 'gain_power', value: 2 }, { kind: 'draw', value: 1 }] },
    },
    noah_resonant_lance: {
      id: 'noah_resonant_lance', name: '共鸣长矛', owner: 'noah', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 2, resonantCost: 1, target: 'enemy', vfx: 'laser', exhaust: false,
      desc: '造成 14 点伤害（侵蚀≥50% 造成 24 点且费用为 1）。',
      effects: [{ kind: 'damage_if_resonant', base: 14, resonant: 24 }],
      upgraded: { name: '共鸣长矛+', cost: 2, resonantCost: 1, desc: '造成 18 点伤害（侵蚀≥50% 造成 30 点且费用为 1）。', effects: [{ kind: 'damage_if_resonant', base: 18, resonant: 30 }] },
    },
    noah_nautilus_broadside: {
      id: 'noah_nautilus_broadside', name: '鹦鹉螺侧舷齐射', owner: 'noah', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 2, resonantCost: 1, target: 'all', vfx: 'torpedo', exhaust: false,
      desc: '对全体造成 12 点伤害并施加 1 层易伤；侵蚀≥50% 费用为 1。',
      effects: [{ kind: 'damage_all', value: 12 }, { kind: 'apply_vulnerable', value: 1 }],
      upgraded: { name: '鹦鹉螺侧舷齐射+', cost: 2, resonantCost: 1, desc: '对全体造成 16 点伤害并施加 2 层易伤；侵蚀≥50% 费用为 1。', effects: [{ kind: 'damage_all', value: 16 }, { kind: 'apply_vulnerable', value: 2 }] },
    },
    noah_ion_torpedo: {
      id: 'noah_ion_torpedo', name: '离子重鱼雷', owner: 'noah', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 2, target: 'enemy', vfx: 'torpedo', exhaust: false,
      desc: '造成 16 点伤害，施加 2 层虚弱。',
      effects: [{ kind: 'damage', value: 16 }, { kind: 'apply_weak', value: 2 }],
      upgraded: { name: '离子重鱼雷+', cost: 2, desc: '造成 22 点伤害，施加 2 层虚弱。', effects: [{ kind: 'damage', value: 22 }, { kind: 'apply_weak', value: 2 }] },
    },
    noah_orbital_barrage: {
      id: 'noah_orbital_barrage', name: '鹦鹉螺轨道齐射', owner: 'noah', archetype: 'siege', type: 'attack', rarity: 'rare',
      cost: 3, resonantCost: 2, target: 'all', vfx: 'laser', ultVfx: 'noah_orbital_barrage', exhaust: true,
      desc: '对全体造成 22 点伤害，施加 2 层易伤，净化 20% 侵蚀；共鸣态 2 费。消耗。',
      effects: [{ kind: 'damage_all', value: 22 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'purify', value: 20 }],
      upgraded: { name: '鹦鹉螺轨道齐射+', cost: 3, resonantCost: 2, desc: '对全体造成 28 点伤害，施加 3 层易伤，净化 30% 侵蚀；共鸣态 2 费。消耗。', effects: [{ kind: 'damage_all', value: 28 }, { kind: 'apply_vulnerable', value: 3 }, { kind: 'purify', value: 30 }] },
    },
    noah_pressure_discharge: {
      id: 'noah_pressure_discharge', name: '深海泄压炮', owner: 'noah', archetype: 'overload', type: 'attack', rarity: 'rare',
      cost: 2, target: 'all', vfx: 'emp', ultVfx: 'noah_overclock_blitz', exhaust: false,
      desc: '对全体造成 8 点伤害，清空侵蚀，每 10% 侵蚀额外造成 6 点群体伤害。',
      effects: [{ kind: 'damage_all', value: 8 }, { kind: 'consume_corruption_damage_all', perTen: 6 }],
      upgraded: { name: '深海泄压炮+', cost: 2, desc: '对全体造成 12 点伤害，清空侵蚀，每 10% 侵蚀额外造成 8 点群体伤害。', effects: [{ kind: 'damage_all', value: 12 }, { kind: 'consume_corruption_damage_all', perTen: 8 }] },
    },
    noah_nav_overdrive: {
      id: 'noah_nav_overdrive', name: '领航超频协议', owner: 'noah', archetype: 'overload', type: 'power', rarity: 'rare',
      cost: 1, target: 'self', vfx: 'emp', exhaust: true,
      desc: '获得 2 点电力，抽 2 张牌，侵蚀 +15%。消耗。',
      effects: [{ kind: 'gain_power', value: 2 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 15 }],
      upgraded: { name: '领航超频协议+', cost: 0, desc: '获得 2 点电力，抽 2 张牌，侵蚀 +10%。消耗。', effects: [{ kind: 'gain_power', value: 2 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 10 }] },
    },
    noah_sonar_pulse_wave: {
      id: 'noah_sonar_pulse_wave', name: '声呐震荡波', owner: 'noah', archetype: 'sonar', type: 'attack', rarity: 'common',
      cost: 1, target: 'all', vfx: 'sonar', exhaust: false,
      desc: '对全体造成 6 点伤害，净化 10% 侵蚀，获得 4 点护盾。',
      effects: [{ kind: 'damage_all', value: 6 }, { kind: 'purify', value: 10 }, { kind: 'shield', value: 4 }],
      upgraded: { name: '声呐震荡波+', cost: 1, desc: '对全体造成 9 点伤害，净化 15% 侵蚀，获得 6 点护盾。', effects: [{ kind: 'damage_all', value: 9 }, { kind: 'purify', value: 15 }, { kind: 'shield', value: 6 }] },
    },
    noah_submerge_feint: {
      id: 'noah_submerge_feint', name: '潜航机动', owner: 'noah', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 7 点护盾，抽 1 张牌，净化 10% 侵蚀。',
      effects: [{ kind: 'shield', value: 7 }, { kind: 'draw', value: 1 }, { kind: 'purify', value: 10 }],
      upgraded: { name: '潜航机动+', cost: 1, desc: '获得 10 点护盾，抽 2 张牌，净化 15% 侵蚀。', effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 2 }, { kind: 'purify', value: 15 }] },
    },

    // ===== V8.4.5b: Hephaestus Exclusive Class Cards (+24 => 36 total for Hephaestus) =====
    heph_deploy_turret: {
      id: 'heph_deploy_turret', name: '部署微型炮台', owner: 'hephaestus', archetype: 'siege', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '部署 1 座浮游炮台（回合末自动齐射），获得 4 点护盾。',
      effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'shield', value: 4 }],
      upgraded: { name: '部署微型炮台+', cost: 1, desc: '部署 1 座浮游炮台（回合末自动齐射），获得 7 点护盾。', effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'shield', value: 7 }] },
    },
    heph_twin_drones: {
      id: 'heph_twin_drones', name: '双联炮台舱', owner: 'hephaestus', archetype: 'siege', type: 'skill', rarity: 'uncommon',
      cost: 2, target: 'self', vfx: 'shield', exhaust: false,
      desc: '部署 2 座浮游炮台，获得 6 点护盾。',
      effects: [{ kind: 'gain_turrets', value: 2 }, { kind: 'shield', value: 6 }],
      upgraded: { name: '双联炮台舱+', cost: 2, desc: '部署 2 座浮游炮台，获得 10 点护盾。', effects: [{ kind: 'gain_turrets', value: 2 }, { kind: 'shield', value: 10 }] },
    },
    heph_turret_salvo: {
      id: 'heph_turret_salvo', name: '炮台集火指令', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'laser', exhaust: false,
      desc: '令所有浮游炮台立即集火目标（每座造成 5 点伤害）。',
      effects: [{ kind: 'turret_salvo', value: 5 }],
      upgraded: { name: '炮台集火指令+', cost: 1, desc: '令所有浮游炮台立即集火目标（每座造成 7 点伤害）。', effects: [{ kind: 'turret_salvo', value: 7 }] },
    },
    heph_turret_barrier: {
      id: 'heph_turret_barrier', name: '炮台联防矩阵', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 4 点护盾，每座浮游炮台额外提供 4 点护盾。',
      effects: [{ kind: 'shield', value: 4 }, { kind: 'shield_per_turret', value: 4 }],
      upgraded: { name: '炮台联防矩阵+', cost: 1, desc: '获得 6 点护盾，每座浮游炮台额外提供 6 点护盾。', effects: [{ kind: 'shield', value: 6 }, { kind: 'shield_per_turret', value: 6 }] },
    },
    heph_overclock_turrets: {
      id: 'heph_overclock_turrets', name: '炮台超频装填', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 1, target: 'all', vfx: 'laser', exhaust: false,
      desc: '部署 1 座浮游炮台，并立即触发全体炮台齐射（每座 4 伤）。',
      effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'turret_salvo', value: 4 }],
      upgraded: { name: '炮台超频装填+', cost: 1, desc: '部署 1 座浮游炮台，并立即触发全体炮台齐射（每座 6 伤）。', effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'turret_salvo', value: 6 }] },
    },
    heph_turret_matrix: {
      id: 'heph_turret_matrix', name: '浮游炮台矩阵', owner: 'hephaestus', archetype: 'siege', type: 'power', rarity: 'rare',
      cost: 3, target: 'all', vfx: 'laser', ultVfx: 'heph_turret_matrix', exhaust: true,
      desc: '部署 3 座浮游炮台，获得 12 点护盾，立即齐射（每座 5 伤）。消耗。',
      effects: [{ kind: 'gain_turrets', value: 3 }, { kind: 'shield', value: 12 }, { kind: 'turret_salvo', value: 5 }],
      upgraded: { name: '浮游炮台矩阵+', cost: 2, desc: '部署 3 座浮游炮台，获得 16 点护盾，立即齐射（每座 6 伤）。消耗。', effects: [{ kind: 'gain_turrets', value: 3 }, { kind: 'shield', value: 16 }, { kind: 'turret_salvo', value: 6 }] },
    },
    heph_scrap_turret: {
      id: 'heph_scrap_turret', name: '残骸拼装炮', owner: 'hephaestus', archetype: 'siege', type: 'skill', rarity: 'common',
      cost: 0, target: 'self', vfx: 'shield', exhaust: false,
      desc: '部署 1 座浮游炮台，侵蚀 +15%。',
      effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'add_corruption', value: 15 }],
      upgraded: { name: '残骸拼装炮+', cost: 0, desc: '部署 1 座浮游炮台，获得 4 护盾，侵蚀 +10%。', effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'shield', value: 4 }, { kind: 'add_corruption', value: 10 }] },
    },
    heph_focus_fire: {
      id: 'heph_focus_fire', name: '火控校准', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 1, target: 'enemy', vfx: 'laser', exhaust: false,
      desc: '施加 2 层易伤，令所有浮游炮台集火目标（每座 4 伤）。',
      effects: [{ kind: 'apply_vulnerable', value: 2 }, { kind: 'turret_salvo', value: 4 }],
      upgraded: { name: '火控校准+', cost: 1, desc: '施加 3 层易伤，令所有浮游炮台集火目标（每座 6 伤）。', effects: [{ kind: 'apply_vulnerable', value: 3 }, { kind: 'turret_salvo', value: 6 }] },
    },
    heph_drone_repair: {
      id: 'heph_drone_repair', name: '工程无人机维护', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'shield', exhaust: true,
      desc: '修复 4 点生命，每座浮游炮台提供 3 点护盾。消耗。',
      effects: [{ kind: 'heal', value: 4 }, { kind: 'shield_per_turret', value: 3 }],
      upgraded: { name: '工程无人机维护+', cost: 1, desc: '修复 6 点生命，每座浮游炮台提供 5 点护盾。消耗。', effects: [{ kind: 'heal', value: 6 }, { kind: 'shield_per_turret', value: 5 }] },
    },
    heph_titanium_plate: {
      id: 'heph_titanium_plate', name: '钛金重甲板', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 10 点护盾。',
      effects: [{ kind: 'shield', value: 10 }],
      upgraded: { name: '钛金重甲板+', cost: 1, desc: '获得 14 点护盾。', effects: [{ kind: 'shield', value: 14 }] },
    },
    heph_fortress_lock: {
      id: 'heph_fortress_lock', name: '堡垒倍增协议', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'rare',
      cost: 2, target: 'self', vfx: 'shield', ultVfx: 'heph_fortress_nova', exhaust: true,
      desc: '将当前护盾值翻倍。消耗。',
      effects: [{ kind: 'double_shield' }],
      upgraded: { name: '堡垒倍增协议+', cost: 1, desc: '将当前护盾值翻倍。消耗。', effects: [{ kind: 'double_shield' }] },
    },
    heph_anvil_slam: {
      id: 'heph_anvil_slam', name: '铁砧重击', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 2, target: 'enemy', vfx: 'torpedo', exhaust: false,
      desc: '获得 8 点护盾，随后造成等同于当前护盾值的伤害。',
      effects: [{ kind: 'shield', value: 8 }, { kind: 'shield_slam', mult: 1 }],
      upgraded: { name: '铁砧重击+', cost: 2, desc: '获得 12 点护盾，随后造成等同于当前护盾值的伤害。', effects: [{ kind: 'shield', value: 12 }, { kind: 'shield_slam', mult: 1 }] },
    },
    heph_fortress_nova: {
      id: 'heph_fortress_nova', name: '堡垒护盾核爆', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'rare',
      cost: 2, target: 'all', vfx: 'torpedo', ultVfx: 'heph_fortress_nova', exhaust: false,
      desc: '对全体造成等同于当前护盾值的伤害（保底 16 伤），随后获得 10 点护盾。',
      effects: [{ kind: 'shield_burst_all', minDamage: 16 }, { kind: 'shield', value: 10 }],
      upgraded: { name: '堡垒护盾核爆+', cost: 2, desc: '对全体造成等同于当前护盾值的伤害（保底 22 伤），随后获得 14 点护盾。', effects: [{ kind: 'shield_burst_all', minDamage: 22 }, { kind: 'shield', value: 14 }] },
    },
    heph_bulkhead_seal: {
      id: 'heph_bulkhead_seal', name: '隔舱封锁', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 8 点护盾，净化 10% 侵蚀。',
      effects: [{ kind: 'shield', value: 8 }, { kind: 'purify', value: 10 }],
      upgraded: { name: '隔舱封锁+', cost: 1, desc: '获得 12 点护盾，净化 15% 侵蚀。', effects: [{ kind: 'shield', value: 12 }, { kind: 'purify', value: 15 }] },
    },
    heph_molten_armor: {
      id: 'heph_molten_armor', name: '熔岩锻甲', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 2, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 16 点护盾，侵蚀 +15%。',
      effects: [{ kind: 'shield', value: 16 }, { kind: 'add_corruption', value: 15 }],
      upgraded: { name: '熔岩锻甲+', cost: 2, desc: '获得 22 点护盾，侵蚀 +15%。', effects: [{ kind: 'shield', value: 22 }, { kind: 'add_corruption', value: 15 }] },
    },
    heph_anvil_drop: {
      id: 'heph_anvil_drop', name: '深海铁砧空投', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'rare',
      cost: 3, resonantCost: 2, target: 'all', vfx: 'torpedo', ultVfx: 'heph_anvil_drop', exhaust: false,
      desc: '对全体造成 20 点伤害，施加 2 层虚弱，获得 14 点护盾；共鸣态 2 费。',
      effects: [{ kind: 'damage_all', value: 20 }, { kind: 'apply_weak', value: 2 }, { kind: 'shield', value: 14 }],
      upgraded: { name: '深海铁砧空投+', cost: 3, resonantCost: 2, desc: '对全体造成 26 点伤害，施加 3 层虚弱，获得 18 点护盾；共鸣态 2 费。', effects: [{ kind: 'damage_all', value: 26 }, { kind: 'apply_weak', value: 3 }, { kind: 'shield', value: 18 }] },
    },
    heph_shield_vent: {
      id: 'heph_shield_vent', name: '护盾泄压', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 0, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 5 点护盾，抽 1 张牌。',
      effects: [{ kind: 'shield', value: 5 }, { kind: 'draw', value: 1 }],
      upgraded: { name: '护盾泄压+', cost: 0, desc: '获得 8 点护盾，抽 1 张牌。', effects: [{ kind: 'shield', value: 8 }, { kind: 'draw', value: 1 }] },
    },
    heph_spike_plating: {
      id: 'heph_spike_plating', name: '倒刺装甲', owner: 'hephaestus', archetype: 'sonar', type: 'power', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 3 层铁壁反刺（受击反伤）与 5 点护盾。',
      effects: [{ kind: 'gain_thorns', value: 3 }, { kind: 'shield', value: 5 }],
      upgraded: { name: '倒刺装甲+', cost: 1, desc: '获得 5 层铁壁反刺（受击反伤）与 7 点护盾。', effects: [{ kind: 'gain_thorns', value: 5 }, { kind: 'shield', value: 7 }] },
    },
    heph_reactive_hull: {
      id: 'heph_reactive_hull', name: '反应装甲壳', owner: 'hephaestus', archetype: 'sonar', type: 'power', rarity: 'uncommon',
      cost: 2, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 5 层铁壁反刺与 10 点护盾。',
      effects: [{ kind: 'gain_thorns', value: 5 }, { kind: 'shield', value: 10 }],
      upgraded: { name: '反应装甲壳+', cost: 2, desc: '获得 7 层铁壁反刺与 14 点护盾。', effects: [{ kind: 'gain_thorns', value: 7 }, { kind: 'shield', value: 14 }] },
    },
    heph_thorn_bash: {
      id: 'heph_thorn_bash', name: '棘刺冲撞', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'pulse', exhaust: false,
      desc: '造成 7 点伤害，获得 2 层铁壁反刺与 5 点护盾。',
      effects: [{ kind: 'damage', value: 7 }, { kind: 'gain_thorns', value: 2 }, { kind: 'shield', value: 5 }],
      upgraded: { name: '棘刺冲撞+', cost: 1, desc: '造成 10 点伤害，获得 3 层铁壁反刺与 7 点护盾。', effects: [{ kind: 'damage', value: 10 }, { kind: 'gain_thorns', value: 3 }, { kind: 'shield', value: 7 }] },
    },
    heph_magnetic_taunt: {
      id: 'heph_magnetic_taunt', name: '磁力嘲讽', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'all', vfx: 'sonar', exhaust: false,
      desc: '对全体施加 2 层虚弱，获得 8 点护盾与 2 层铁壁反刺。',
      effects: [{ kind: 'apply_weak', value: 2 }, { kind: 'shield', value: 8 }, { kind: 'gain_thorns', value: 2 }],
      upgraded: { name: '磁力嘲讽+', cost: 1, desc: '对全体施加 3 层虚弱，获得 11 点护盾与 3 层铁壁反刺。', effects: [{ kind: 'apply_weak', value: 3 }, { kind: 'shield', value: 11 }, { kind: 'gain_thorns', value: 3 }] },
    },
    heph_furnace_counter: {
      id: 'heph_furnace_counter', name: '熔炉反震', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 1, target: 'all', vfx: 'acid', exhaust: false,
      desc: '对全体造成 6 点伤害并施加 4 层灼烧，获得 2 层铁壁反刺。',
      effects: [{ kind: 'damage_all', value: 6 }, { kind: 'apply_burn', value: 4 }, { kind: 'gain_thorns', value: 2 }],
      upgraded: { name: '熔炉反震+', cost: 1, desc: '对全体造成 9 点伤害并施加 6 层灼烧，获得 3 层铁壁反刺。', effects: [{ kind: 'damage_all', value: 9 }, { kind: 'apply_burn', value: 6 }, { kind: 'gain_thorns', value: 3 }] },
    },
    heph_iron_citadel: {
      id: 'heph_iron_citadel', name: '钢铁要塞', owner: 'hephaestus', archetype: 'sonar', type: 'power', rarity: 'rare',
      cost: 3, target: 'self', vfx: 'shield', ultVfx: 'heph_fortress_nova', exhaust: true,
      desc: '获得 20 点护盾与 6 层铁壁反刺，部署 1 座浮游炮台。消耗。',
      effects: [{ kind: 'shield', value: 20 }, { kind: 'gain_thorns', value: 6 }, { kind: 'gain_turrets', value: 1 }],
      upgraded: { name: '钢铁要塞+', cost: 2, desc: '获得 24 点护盾与 8 层铁壁反刺，部署 1 座浮游炮台。消耗。', effects: [{ kind: 'shield', value: 24 }, { kind: 'gain_thorns', value: 8 }, { kind: 'gain_turrets', value: 1 }] },
    },
    heph_forge_hammer: {
      id: 'heph_forge_hammer', name: '重型锻锤', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'uncommon',
      cost: 2, target: 'enemy', vfx: 'torpedo', exhaust: false,
      desc: '造成 15 点伤害，施加 2 层易伤，获得 6 点护盾。',
      effects: [{ kind: 'damage', value: 15 }, { kind: 'apply_vulnerable', value: 2 }, { kind: 'shield', value: 6 }],
      upgraded: { name: '重型锻锤+', cost: 2, desc: '造成 20 点伤害，施加 3 层易伤，获得 9 点护盾。', effects: [{ kind: 'damage', value: 20 }, { kind: 'apply_vulnerable', value: 3 }, { kind: 'shield', value: 9 }] },
    },
    heph_auto_loader: {
      id: 'heph_auto_loader', name: '炮台自动装弹机', owner: 'hephaestus', archetype: 'siege', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '部署 1 座浮游炮台，抽 2 张牌。',
      effects: [{ kind: 'gain_turrets', value: 1 }, { kind: 'draw', value: 2 }],
      upgraded: { name: '炮台自动装弹机+', cost: 1, desc: '部署 2 座浮游炮台，抽 2 张牌。', effects: [{ kind: 'gain_turrets', value: 2 }, { kind: 'draw', value: 2 }] },
    },
    heph_slag_shot: {
      id: 'heph_slag_shot', name: '熔渣散射炮', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'common',
      cost: 1, target: 'enemy', vfx: 'acid', exhaust: false,
      desc: '造成 8 点伤害，施加 4 层灼烧，获得 4 点护盾。',
      effects: [{ kind: 'damage', value: 8 }, { kind: 'apply_burn', value: 4 }, { kind: 'shield', value: 4 }],
      upgraded: { name: '熔渣散射炮+', cost: 1, desc: '造成 11 点伤害，施加 6 层灼烧，获得 6 点护盾。', effects: [{ kind: 'damage', value: 11 }, { kind: 'apply_burn', value: 6 }, { kind: 'shield', value: 6 }] },
    },
    heph_bastion_protocol: {
      id: 'heph_bastion_protocol', name: '深渊堡垒协议', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'uncommon',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '若侵蚀 <50% 获得 14 护盾，否则获得 8 护盾并部署 1 座炮台。',
      effects: [{ kind: 'shield_if_pure', base: 8, pure: 14 }, { kind: 'gain_turrets', value: 1 }],
      upgraded: { name: '深渊堡垒协议+', cost: 1, desc: '若侵蚀 <50% 获得 18 护盾，否则获得 12 护盾并部署 1 座炮台。', effects: [{ kind: 'shield_if_pure', base: 12, pure: 18 }, { kind: 'gain_turrets', value: 1 }] },
    },
    heph_steel_brace: {
      id: 'heph_steel_brace', name: '液压支撑架', owner: 'hephaestus', archetype: 'sonar', type: 'skill', rarity: 'common',
      cost: 1, target: 'self', vfx: 'shield', exhaust: false,
      desc: '获得 8 点护盾，获得 1 点电力，侵蚀 +10%。',
      effects: [{ kind: 'shield', value: 8 }, { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 10 }],
      upgraded: { name: '液压支撑架+', cost: 1, desc: '获得 12 点护盾，获得 1 点电力，侵蚀 +10%。', effects: [{ kind: 'shield', value: 12 }, { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 10 }] },
    },
    heph_turret_overload: {
      id: 'heph_turret_overload', name: '炮台过载轰炸', owner: 'hephaestus', archetype: 'siege', type: 'attack', rarity: 'rare',
      cost: 2, target: 'all', vfx: 'laser', ultVfx: 'heph_turret_matrix', exhaust: false,
      desc: '令所有浮游炮台连续齐射两次（每座 4 伤），侵蚀 +15%。',
      effects: [{ kind: 'turret_salvo', value: 4 }, { kind: 'turret_salvo', value: 4 }, { kind: 'add_corruption', value: 15 }],
      upgraded: { name: '炮台过载轰炸+', cost: 2, desc: '令所有浮游炮台连续齐射两次（每座 6 伤），侵蚀 +15%。', effects: [{ kind: 'turret_salvo', value: 6 }, { kind: 'turret_salvo', value: 6 }, { kind: 'add_corruption', value: 15 }] },
    },
  });

  const STATUS_CARDS = deepFreeze({
    status_overheat: {
      id: 'status_overheat',
      name: '反应堆过热',
      archetype: 'utility',
      type: 'status',
      rarity: 'status',
      cost: 1,
      target: 'self',
      vfx: 'acid',
      exhaust: true,
      endTurnSelfDamage: 4,
      desc: '回合结束若仍在手牌，核心自损 4 HP（无视护盾）。打出以排热并消耗。',
      effects: [],
      upgraded: {
        name: '反应堆过热',
        cost: 1,
        desc: '回合结束若仍在手牌，核心自损 4 HP（无视护盾）。打出以排热并消耗。',
        effects: [],
      },
    },
    status_siren_echo: {
      id: 'status_siren_echo',
      name: '塞壬幻音',
      archetype: 'abyss',
      type: 'status',
      rarity: 'status',
      cost: 1,
      target: 'self',
      vfx: 'abyss',
      exhaust: true,
      endTurnCorruption: 10,
      desc: '回合结束若仍在手牌，深渊侵蚀 +10%。打出以驱散并消耗。',
      effects: [],
      upgraded: {
        name: '塞壬幻音',
        cost: 1,
        desc: '回合结束若仍在手牌，深渊侵蚀 +10%。打出以驱散并消耗。',
        effects: [],
      },
    },
    status_jam: {
      id: 'status_jam',
      name: '信号干扰',
      archetype: 'sonar',
      type: 'status',
      rarity: 'status',
      cost: 0,
      target: 'self',
      vfx: 'sonar',
      exhaust: true,
      desc: '占用手牌抽牌位。0 费打出以清除并消耗。',
      effects: [],
      upgraded: {
        name: '信号干扰',
        cost: 0,
        desc: '占用手牌抽牌位。0 费打出以清除并消耗。',
        effects: [],
      },
    },
  });

  const BLACK_MARKET_CARDS = deepFreeze({
    bm_pressure_lock: {
      id: 'bm_pressure_lock',
      name: '稳压锁止阀',
      archetype: 'utility',
      type: 'skill',
      rarity: 'shop',
      price: 55,
      cost: 0,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '净化 15% 侵蚀，获得 5 点护盾，抽 1 张牌。',
      effects: [
        { kind: 'purify', value: 15 },
        { kind: 'shield', value: 5 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '稳压锁止阀+',
        cost: 0,
        desc: '净化 20% 侵蚀，获得 7 点护盾，抽 1 张牌。',
        effects: [
          { kind: 'purify', value: 20 },
          { kind: 'shield', value: 7 },
          { kind: 'draw', value: 1 },
        ],
      },
    },
    bm_mirror_module: {
      id: 'bm_mirror_module',
      name: '协议镜像仪',
      archetype: 'sonar',
      type: 'skill',
      rarity: 'shop',
      price: 70,
      cost: 1,
      resonantCost: 0,
      target: 'self',
      vfx: 'shield',
      exhaust: false,
      desc: '抽 2 张牌，获得 4 点护盾。共鸣态 0 费。',
      effects: [
        { kind: 'draw', value: 2 },
        { kind: 'shield', value: 4 },
      ],
      upgraded: {
        name: '协议镜像仪+',
        cost: 1,
        resonantCost: 0,
        desc: '抽 3 张牌，获得 6 点护盾。共鸣态 0 费。',
        effects: [
          { kind: 'draw', value: 3 },
          { kind: 'shield', value: 6 },
        ],
      },
    },
    bm_reverse_siphon: {
      id: 'bm_reverse_siphon',
      name: '逆向虹吸',
      archetype: 'abyss',
      type: 'skill',
      rarity: 'shop',
      price: 65,
      cost: 1,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '净化最多 30% 侵蚀，每净化 10% 获得 6 点护盾，恢复 4 点生命。',
      effects: [
        { kind: 'purify_to_shield', purify: 30, shieldPerTen: 6 },
        { kind: 'heal', value: 4 },
      ],
      upgraded: {
        name: '逆向虹吸+',
        cost: 1,
        desc: '净化最多 40% 侵蚀，每净化 10% 获得 8 点护盾，恢复 6 点生命。',
        effects: [
          { kind: 'purify_to_shield', purify: 40, shieldPerTen: 8 },
          { kind: 'heal', value: 6 },
        ],
      },
    },
    bm_phase_calibrator: {
      id: 'bm_phase_calibrator',
      name: '双相校准仪',
      archetype: 'utility',
      type: 'attack',
      rarity: 'shop',
      price: 60,
      cost: 1,
      target: 'enemy',
      vfx: 'laser',
      exhaust: false,
      desc: '造成 8 点伤害（共鸣态 14 点）；获得 5 点护盾（纯净态 11 点）。',
      effects: [
        { kind: 'damage_if_resonant', base: 8, resonant: 14 },
        { kind: 'shield_if_pure', base: 5, pure: 11 },
      ],
      upgraded: {
        name: '双相校准仪+',
        cost: 1,
        desc: '造成 10 点伤害（共鸣态 18 点）；获得 7 点护盾（纯净态 14 点）。',
        effects: [
          { kind: 'damage_if_resonant', base: 10, resonant: 18 },
          { kind: 'shield_if_pure', base: 7, pure: 14 },
        ],
      },
    },
    bm_wreck_overclock: {
      id: 'bm_wreck_overclock',
      name: '黑市超频器',
      archetype: 'overload',
      type: 'skill',
      rarity: 'shop',
      price: 60,
      cost: 0,
      target: 'self',
      vfx: 'emp',
      exhaust: true,
      desc: '回复 2 点电力，抽 2 张牌，自身获得 1 层易伤。消耗。',
      effects: [
        { kind: 'gain_power', value: 2 },
        { kind: 'draw', value: 2 },
        { kind: 'self_vulnerable', value: 1 },
      ],
      upgraded: {
        name: '黑市超频器+',
        cost: 0,
        desc: '回复 2 点电力，抽 3 张牌，自身获得 1 层易伤。消耗。',
        effects: [
          { kind: 'gain_power', value: 2 },
          { kind: 'draw', value: 3 },
          { kind: 'self_vulnerable', value: 1 },
        ],
      },
    },
    bm_abyss_condenser: {
      id: 'bm_abyss_condenser',
      name: '深渊冷凝器',
      archetype: 'abyss',
      type: 'attack',
      rarity: 'shop',
      price: 75,
      cost: 1,
      target: 'all',
      vfx: 'abyss',
      exhaust: false,
      desc: '清空全部侵蚀，每 10% 对全体敌人造成 6 点伤害，获得 8 点护盾。',
      effects: [
        { kind: 'consume_corruption_damage_all', perTen: 6 },
        { kind: 'shield', value: 8 },
      ],
      upgraded: {
        name: '深渊冷凝器+',
        cost: 1,
        desc: '清空全部侵蚀，每 10% 对全体敌人造成 8 点伤害，获得 11 点护盾。',
        effects: [
          { kind: 'consume_corruption_damage_all', perTen: 8 },
          { kind: 'shield', value: 11 },
        ],
      },
    },
    bm_nano_welder: {
      id: 'bm_nano_welder',
      name: '战场焊枪',
      archetype: 'siege',
      type: 'skill',
      rarity: 'shop',
      price: 65,
      cost: 1,
      target: 'all',
      vfx: 'shield',
      exhaust: false,
      desc: '获得 7 点护盾，对全体敌人施加 1 层虚弱，抽 1 张牌。',
      effects: [
        { kind: 'shield', value: 7 },
        { kind: 'apply_weak', value: 1 },
        { kind: 'draw', value: 1 },
      ],
      upgraded: {
        name: '战场焊枪+',
        cost: 1,
        desc: '获得 10 点护盾，对全体敌人施加 2 层虚弱，抽 1 张牌。',
        effects: [
          { kind: 'shield', value: 10 },
          { kind: 'apply_weak', value: 2 },
          { kind: 'draw', value: 1 },
        ],
      },
    },
    bm_sonar_prism: {
      id: 'bm_sonar_prism',
      name: '黑市声呐棱镜',
      archetype: 'sonar',
      type: 'attack',
      rarity: 'shop',
      price: 70,
      cost: 1,
      target: 'all',
      vfx: 'sonar',
      exhaust: false,
      desc: '对全体敌人造成 6 点伤害，施加 2 层易伤，净化 10% 侵蚀。',
      effects: [
        { kind: 'damage_all', value: 6 },
        { kind: 'apply_vulnerable', value: 2 },
        { kind: 'purify', value: 10 },
      ],
      upgraded: {
        name: '黑市声呐棱镜+',
        cost: 1,
        desc: '对全体敌人造成 8 点伤害，施加 2 层易伤，净化 15% 侵蚀。',
        effects: [
          { kind: 'damage_all', value: 8 },
          { kind: 'apply_vulnerable', value: 2 },
          { kind: 'purify', value: 15 },
        ],
      },
    },
    bm_void_capacitor: {
      id: 'bm_void_capacitor',
      name: '虚空电容',
      archetype: 'overload',
      type: 'skill',
      rarity: 'shop',
      price: 65,
      cost: 0,
      target: 'self',
      vfx: 'abyss',
      exhaust: false,
      desc: '侵蚀 +20%，回复 1 点电力，核心自损 3 HP。',
      effects: [
        { kind: 'add_corruption', value: 20 },
        { kind: 'gain_power', value: 1 },
        { kind: 'self_damage', value: 3 },
      ],
      upgraded: {
        name: '虚空电容+',
        cost: 0,
        desc: '侵蚀 +20%，回复 2 点电力，核心自损 3 HP。',
        effects: [
          { kind: 'add_corruption', value: 20 },
          { kind: 'gain_power', value: 2 },
          { kind: 'self_damage', value: 3 },
        ],
      },
    },
    bm_emergency_hull: {
      id: 'bm_emergency_hull',
      name: '应急钛合金板',
      archetype: 'siege',
      type: 'skill',
      rarity: 'shop',
      price: 75,
      cost: 2,
      resonantCost: 1,
      target: 'self',
      vfx: 'shield',
      exhaust: true,
      desc: '获得 18 点护盾，恢复 8 点生命，净化 15% 侵蚀。消耗。',
      effects: [
        { kind: 'shield', value: 18 },
        { kind: 'heal', value: 8 },
        { kind: 'purify', value: 15 },
      ],
      upgraded: {
        name: '应急钛合金板+',
        cost: 2,
        resonantCost: 1,
        desc: '获得 24 点护盾，恢复 12 点生命，净化 20% 侵蚀。消耗。',
        effects: [
          { kind: 'shield', value: 24 },
          { kind: 'heal', value: 12 },
          { kind: 'purify', value: 20 },
        ],
      },
    },
  });

  const BLACK_MARKET_ORDER = deepFreeze(Object.keys(BLACK_MARKET_CARDS));
  const CARD_ORDER = deepFreeze(Object.keys(CARDS));
  const CARD_OWNERS = deepFreeze({
    noah: { id: 'noah', name: '领航员 · 诺亚', color: '#54e8ff', icon: '🧭' },
    hephaestus: { id: 'hephaestus', name: '铸盾师 · 赫菲斯', color: '#f59e0b', icon: '🔧' },
    selene: { id: 'selene', name: '潜渊医 · 塞勒涅', color: '#10b981', icon: '🩸' },
    auris: { id: 'auris', name: '观测者 · 奥瑞斯', color: '#a855f7', icon: '🌀' },
    shared: { id: 'shared', name: '深潜通用', color: '#94a3b8', icon: '⚓' },
    colorless: { id: 'colorless', name: '黑市无色', color: '#fbbf24', icon: '🏷️' },
    status: { id: 'status', name: '负面状态', color: '#f43f5e', icon: '⚠️' },
  });

  // V8.4.5a class-pool ownership map for the baseline 52-card catalog.
  // Cards without an explicit card.owner fall back here so existing card objects remain unchanged.
  const CARD_OWNER_MAP = deepFreeze({
    // Noah (overload + sonar/orbital hybrid)
    arc_chain: 'noah',
    rapid_gatling: 'noah',
    overclock_surge: 'noah',
    combo_discharge: 'noah',
    emp_storm: 'noah',
    volt_jolt: 'noah',
    surge_capacitor: 'noah',
    overload_vent: 'noah',
    static_ground: 'noah',
    plasma_overdrive: 'noah',
    prism_laser: 'noah',
    heavy_railgun: 'noah',
    orbital_strike: 'noah',
    // Hephaestus (bastion shield + siege cannon)
    cryo_barrier: 'hephaestus',
    frost_wave: 'hephaestus',
    aegis_wall: 'hephaestus',
    shield_ram: 'hephaestus',
    aegis_pulse: 'hephaestus',
    bulwark_lock: 'hephaestus',
    resonant_shell: 'hephaestus',
    cataclysm_bomb: 'hephaestus',
    purge_shell: 'hephaestus',
    siege_mortar: 'hephaestus',
    thermite_barrage: 'hephaestus',
    depth_charge: 'hephaestus',
    // Selene (venom/burn + bloodtide/heal + abyss siphon)
    acid_spray: 'selene',
    corrosive_bomb: 'selene',
    nano_repair: 'selene',
    abyss_whisper: 'selene',
    abyss_harvest: 'selene',
    blood_contract: 'selene',
    dark_mend: 'selene',
    tainted_surge: 'selene',
    // Auris (phase/resonance + purify/cycle + quantum void)
    void_lance: 'auris',
    gravity_crush: 'auris',
    purify_beam: 'auris',
    abyss_nova: 'auris',
    resonance_arc: 'auris',
    echo_purifier: 'auris',
    deep_cycle: 'auris',
    void_rift: 'auris',
    abyssal_tide: 'auris',
    purify_nova: 'auris',
    sonar_sweep: 'auris',
    crystal_barrier: 'auris',
    // Shared utility & starter core cards remain accessible across all 4 classes
    pulse_shot: 'shared',
    nano_shield: 'shared',
    sonar_ping: 'shared',
    torpedo_salvo: 'shared',
    tactical_salvo: 'shared',
    hull_patch: 'shared',
    energy_cell: 'shared',
    flux_vent: 'shared',
    sonar_lock: 'shared',
    abyss_siphon: 'shared',
    emergency_vent: 'shared',
    deep_scan: 'shared',
    pressure_equalize: 'shared',
    overdrive_core: 'shared',
    tactical_reload: 'shared',
    void_anchor: 'shared',
  });

  const STARTER_DECK = deepFreeze([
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

  function getCardOwner(cardOrId) {
    const id = typeof cardOrId === 'string' ? cardOrId : cardOrId?.id;
    const def = typeof cardOrId === 'object' && cardOrId ? cardOrId : getCardDef(id);
    if (!def) return null;
    if (typeof def.owner === 'string' && Object.hasOwn(CARD_OWNERS, def.owner)) {
      return def.owner;
    }
    if (Object.hasOwn(BLACK_MARKET_CARDS, def.id)) return 'colorless';
    if (Object.hasOwn(STATUS_CARDS, def.id)) return 'status';
    if (Object.hasOwn(CARD_OWNER_MAP, def.id)) return CARD_OWNER_MAP[def.id];
    return 'shared';
  }

  function getRewardPool(options = null) {
    const owner = options && typeof options === 'object'
      ? (options.owner || options.characterId || null)
      : (typeof options === 'string' ? options : null);
    const strict = Boolean(options && typeof options === 'object' && options.strict);
    if (!owner || !Object.hasOwn(CARD_OWNERS, owner)) {
      return CARD_ORDER.filter((id) => CARDS[id].rarity !== 'starter');
    }
    const ownOnly = CARD_ORDER.filter((id) => CARDS[id].rarity !== 'starter' && getCardOwner(id) === owner);
    // Once a class has a full bespoke pool (>=24 cards), reward choices are 100% pure class cards!
    const includeShared = !strict && !(options && typeof options === 'object' && options.includeShared === false) && ownOnly.length < 24;
    if (!includeShared) return ownOnly;
    return CARD_ORDER.filter((id) => {
      if (CARDS[id].rarity === 'starter') return false;
      const cardOwner = getCardOwner(id);
      return cardOwner === owner || cardOwner === 'shared';
    });
  }

  function getCardDef(id, upgraded = false) {
    let card = null;
    if (typeof id === 'string') {
      if (Object.hasOwn(CARDS, id)) {
        card = CARDS[id];
      } else if (Object.hasOwn(STATUS_CARDS, id)) {
        card = STATUS_CARDS[id];
      } else if (Object.hasOwn(BLACK_MARKET_CARDS, id)) {
        card = BLACK_MARKET_CARDS[id];
      }
    }
    if (!card) return null;

    if (upgraded !== true) return card;

    return deepFreeze({
      ...card,
      name: card.upgraded.name,
      cost: card.upgraded.cost,
      desc: card.upgraded.desc,
      effects: card.upgraded.effects,
      ...(Object.hasOwn(card.upgraded, 'resonantCost') ? { resonantCost: card.upgraded.resonantCost } : {}),
    });
  }

  function drawRewardChoices(count = 3, rng = Math.random, excludeIds = [], options = null) {
    const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const pool = getRewardPool(options).filter((id) => !excluded.has(id));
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

  function drawShopChoices(count = 3, rng = Math.random, excludeIds = []) {
    const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const pool = BLACK_MARKET_ORDER.filter((id) => !excluded.has(id));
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
    STATUS_CARDS,
    BLACK_MARKET_CARDS,
    BLACK_MARKET_ORDER,
    CARD_ORDER,
    CARD_OWNERS,
    CARD_OWNER_MAP,
    STARTER_DECK,
    getCardOwner,
    getRewardPool,
    getCardDef,
    drawRewardChoices,
    drawShopChoices,
  };

  globalThis.AbyssCards = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
