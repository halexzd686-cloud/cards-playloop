(function () {
  'use strict';

  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) deepFreeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const STORAGE_KEY = 'abyss_card_characters_v1';

  const CHARACTER_ORDER = deepFreeze(['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx']);

  const CHARACTER_DICE = deepFreeze({
    prism_die: {
      id: 'prism_die', name: '净海棱镜骰', color: '#54e8ff', faces: [
        { id: 'purify_15', label: '净化 -15%', icon: '✨', vfx: 'sonar', effects: [{ kind: 'purify', value: 15 }] },
        { id: 'shield_6', label: '护盾 +6', icon: '🛡️', vfx: 'shield', effects: [{ kind: 'shield', value: 6 }] },
        { id: 'purify_shield', label: '净化-10% · 盾+4', icon: '💠', vfx: 'shield', effects: [
          { kind: 'purify', value: 10 }, { kind: 'shield', value: 4 },
        ] },
        { id: 'draw_1', label: '抽 1 牌', icon: '🃏', vfx: 'sonar', effects: [{ kind: 'draw', value: 1 }] },
        { id: 'heal_4', label: '修复 +4 HP', icon: '💚', vfx: 'shield', effects: [{ kind: 'heal', value: 4 }] },
        { id: 'corrupt_10_power', label: '侵蚀+10% · 电力+1', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'add_corruption', value: 10 }, { kind: 'gain_power', value: 1 },
        ] },
      ],
    },
    abyss_die: {
      id: 'abyss_die', name: '深渊过载骰', color: '#c084fc', faces: [
        { id: 'corrupt_15_dmg_8', label: '全体8伤 · 侵蚀+15%', icon: '🟣', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 8 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'corrupt_20_power', label: '电力+1 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'vuln_all_1', label: '全体易伤1 · 侵蚀+10%', icon: '🎯', vfx: 'sonar', effects: [
          { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'dmg_10_corrupt_10', label: '全体6伤 · 侵蚀+10%', icon: '💥', vfx: 'pulse', effects: [
          { kind: 'damage_all', value: 6 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'purify_10_dmg_5', label: '净化-10% · 全体5伤', icon: '❄️', vfx: 'sonar', effects: [
          { kind: 'purify', value: 10 }, { kind: 'damage_all', value: 5 },
        ] },
        { id: 'corrupt_25_draw_2', label: '抽2牌 · 侵蚀+25%', icon: '👁️', vfx: 'abyss', effects: [
          { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 25 },
        ] },
      ],
    },
    forge_die: {
      id: 'forge_die', name: '装甲锻造骰', color: '#f59e0b', faces: [
        { id: 'forge_shield_8', label: '护盾 +8', icon: '🛡️', vfx: 'shield', effects: [{ kind: 'shield', value: 8 }] },
        { id: 'forge_purify_shield', label: '净化-10% · 盾+5', icon: '💠', vfx: 'shield', effects: [
          { kind: 'purify', value: 10 }, { kind: 'shield', value: 5 },
        ] },
        { id: 'forge_barrage_shield', label: '全体4伤 · 盾+6', icon: '🔧', vfx: 'pulse', effects: [
          { kind: 'damage_all', value: 4 }, { kind: 'shield', value: 6 },
        ] },
        { id: 'forge_draw_shield', label: '抽1牌 · 盾+4', icon: '🃏', vfx: 'sonar', effects: [
          { kind: 'draw', value: 1 }, { kind: 'shield', value: 4 },
        ] },
        { id: 'forge_salvo', label: '全体6伤 · 盾+4', icon: '🚀', vfx: 'torpedo', effects: [
          { kind: 'damage_all', value: 6 }, { kind: 'shield', value: 4 },
        ] },
        { id: 'forge_overclock', label: '电力+1 · 侵蚀+15%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 15 },
        ] },
      ],
    },
    sentry_die: {
      id: 'sentry_die', name: '哨卫充能骰', color: '#fb923c', faces: [
        { id: 'sentry_salvo', label: '浮游炮全体9伤 · 侵蚀+10%', icon: '🔫', vfx: 'laser', effects: [
          { kind: 'damage_all', value: 9 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'sentry_shield_10', label: '护盾+10 · 侵蚀+15%', icon: '🛡️', vfx: 'shield', effects: [
          { kind: 'shield', value: 10 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'sentry_vuln_shield', label: '全体易伤1 · 盾+5', icon: '🎯', vfx: 'sonar', effects: [
          { kind: 'apply_vulnerable', value: 1 }, { kind: 'shield', value: 5 },
        ] },
        { id: 'sentry_power', label: '电力+1 · 盾+5 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'shield', value: 5 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'sentry_draw', label: '抽2牌 · 侵蚀+20%', icon: '👁️', vfx: 'abyss', effects: [
          { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'sentry_purify_dmg', label: '净化-10% · 全体6伤', icon: '❄️', vfx: 'sonar', effects: [
          { kind: 'purify', value: 10 }, { kind: 'damage_all', value: 6 },
        ] },
      ],
    },
    extract_die: {
      id: 'extract_die', name: '活体萃取骰', color: '#10b981', faces: [
        { id: 'extract_heal_purify', label: '修复+6HP · 净化-10%', icon: '💚', vfx: 'shield', effects: [
          { kind: 'heal', value: 6 }, { kind: 'purify', value: 10 },
        ] },
        { id: 'extract_blood_draw', label: '自损3HP · 抽2牌', icon: '🩸', vfx: 'abyss', effects: [
          { kind: 'self_damage', value: 3 }, { kind: 'draw', value: 2 },
        ] },
        { id: 'extract_shield_heal', label: '护盾+5 · 修复+4HP', icon: '🧬', vfx: 'shield', effects: [
          { kind: 'shield', value: 5 }, { kind: 'heal', value: 4 },
        ] },
        { id: 'extract_purify_heal', label: '净化-15% · 修复+4HP', icon: '✨', vfx: 'sonar', effects: [
          { kind: 'purify', value: 15 }, { kind: 'heal', value: 4 },
        ] },
        { id: 'extract_burn_heal', label: '全体4灼烧 · 修复+3HP', icon: '☣️', vfx: 'acid', effects: [
          { kind: 'apply_burn', value: 4 }, { kind: 'heal', value: 3 },
        ] },
        { id: 'extract_blood_power', label: '自损4HP · 电力+1 · 抽1牌', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'self_damage', value: 4 }, { kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 },
        ] },
      ],
    },
    venom_die: {
      id: 'venom_die', name: '剧毒催化骰', color: '#f43f5e', faces: [
        { id: 'venom_burn_6', label: '全体6灼烧 · 侵蚀+15%', icon: '☣️', vfx: 'acid', effects: [
          { kind: 'apply_burn', value: 6 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'venom_dmg_burn', label: '全体7伤 · 全体4灼烧 · 侵蚀+15%', icon: '🧪', vfx: 'acid', effects: [
          { kind: 'damage_all', value: 7 }, { kind: 'apply_burn', value: 4 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'venom_debuff', label: '全体虚弱1 · 易伤1 · 侵蚀+15%', icon: '🕸️', vfx: 'abyss', effects: [
          { kind: 'apply_weak', value: 1 }, { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'venom_draw', label: '抽2牌 · 侵蚀+20%', icon: '🃏', vfx: 'abyss', effects: [
          { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'venom_siphon', label: '修复+5HP · 侵蚀+15%', icon: '🩸', vfx: 'abyss', effects: [
          { kind: 'heal', value: 5 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'venom_burst', label: '全体10伤 · 侵蚀+25%', icon: '💥', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 10 }, { kind: 'add_corruption', value: 25 },
        ] },
      ],
    },
    quantum_alpha_die: {
      id: 'quantum_alpha_die', name: '量子α骰', color: '#a855f7', faces: [
        { id: 'qa_purify_20', label: '净化-20%', icon: '✨', vfx: 'sonar', effects: [{ kind: 'purify', value: 20 }] },
        { id: 'qa_corrupt_power', label: '电力+1 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'qa_invert_draw', label: '相位反转 · 抽1牌', icon: '🌀', vfx: 'gravity', effects: [
          { kind: 'phase_invert' }, { kind: 'draw', value: 1 },
        ] },
        { id: 'qa_shield_purify', label: '护盾+7 · 净化-10%', icon: '🛡️', vfx: 'shield', effects: [
          { kind: 'shield', value: 7 }, { kind: 'purify', value: 10 },
        ] },
        { id: 'qa_dmg_corrupt', label: '全体8伤 · 侵蚀+10%', icon: '🟣', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 8 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'qa_draw_2', label: '抽2牌', icon: '🃏', vfx: 'sonar', effects: [{ kind: 'draw', value: 2 }] },
      ],
    },
    quantum_beta_die: {
      id: 'quantum_beta_die', name: '量子β骰', color: '#c084fc', faces: [
        { id: 'qb_dmg_10', label: '全体10伤 · 侵蚀+15%', icon: '💥', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 10 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'qb_vuln_2', label: '全体易伤2 · 侵蚀+10%', icon: '🎯', vfx: 'sonar', effects: [
          { kind: 'apply_vulnerable', value: 2 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'qb_invert_shield', label: '相位反转 · 护盾+8', icon: '🌀', vfx: 'gravity', effects: [
          { kind: 'phase_invert' }, { kind: 'shield', value: 8 },
        ] },
        { id: 'qb_power_draw', label: '电力+1 · 抽1牌 · 侵蚀+15%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'qb_purify_dmg', label: '净化-15% · 全体6伤', icon: '❄️', vfx: 'sonar', effects: [
          { kind: 'purify', value: 15 }, { kind: 'damage_all', value: 6 },
        ] },
        { id: 'qb_shield_10', label: '护盾+10', icon: '🛡️', vfx: 'shield', effects: [{ kind: 'shield', value: 10 }] },
      ],
    },
    quantum_omega_die: {
      id: 'quantum_omega_die', name: '量子Ω骰', color: '#facc15', faces: [
        { id: 'qo_invert_dmg', label: '相位反转 · 全体10伤', icon: '🌌', vfx: 'gravity', effects: [
          { kind: 'phase_invert' }, { kind: 'damage_all', value: 10 },
        ] },
        { id: 'qo_power_draw', label: '电力+1 · 抽2牌 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'qo_purify_heal', label: '净化-25% · 修复+5HP', icon: '💎', vfx: 'sonar', effects: [
          { kind: 'purify', value: 25 }, { kind: 'heal', value: 5 },
        ] },
        { id: 'qo_dmg_14', label: '全体14伤 · 侵蚀+20%', icon: '☄️', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 14 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'qo_shield_draw', label: '护盾+12 · 抽1牌', icon: '🛡️', vfx: 'shield', effects: [
          { kind: 'shield', value: 12 }, { kind: 'draw', value: 1 },
        ] },
        { id: 'qo_burn_vuln', label: '全体5灼烧 · 易伤1 · 侵蚀+10%', icon: '☣️', vfx: 'acid', effects: [
          { kind: 'apply_burn', value: 5 }, { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 10 },
        ] },
      ],
    },
    rose_lock_die: {
      id: 'rose_lock_die', name: '玫瑰锁定骰', color: '#f472b6', faces: [
        { id: 'rl_vuln_corrupt', label: '全体易伤1 · 侵蚀+10%', icon: '🎯', vfx: 'sonar', effects: [
          { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'rl_purify_10_shield', label: '净化-10% · 盾+6', icon: '🌸', vfx: 'shield', effects: [
          { kind: 'purify', value: 10 }, { kind: 'shield', value: 6 },
        ] },
        { id: 'rl_dmg_8_draw', label: '全体6伤 · 抽1牌', icon: '📡', vfx: 'sonar', effects: [
          { kind: 'damage_all', value: 6 }, { kind: 'draw', value: 1 },
        ] },
        { id: 'rl_corrupt_10_power', label: '电力+1 · 侵蚀+10%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'rl_weak_shield', label: '全体虚弱1 · 盾+5', icon: '🪷', vfx: 'shield', effects: [
          { kind: 'apply_weak', value: 1 }, { kind: 'shield', value: 5 },
        ] },
        { id: 'rl_set_55_draw', label: '侵蚀校准55% · 抽1牌', icon: '💠', vfx: 'sonar', effects: [
          { kind: 'set_corruption', value: 55 }, { kind: 'draw', value: 1 },
        ] },
      ],
    },
    lavender_torp_die: {
      id: 'lavender_torp_die', name: '薰衣草鱼雷骰', color: '#c4b5fd', faces: [
        { id: 'lt_torp_10', label: '全体10伤 · 侵蚀+10%', icon: '🚀', vfx: 'torpedo', effects: [
          { kind: 'damage_all', value: 10 }, { kind: 'add_corruption', value: 10 },
        ] },
        { id: 'lt_torp_purify', label: '全体8伤 · 净化-15%', icon: '💜', vfx: 'sonar', effects: [
          { kind: 'damage_all', value: 8 }, { kind: 'purify', value: 15 },
        ] },
        { id: 'lt_shield_10', label: '护盾+10 · 抽1牌', icon: '🛡️', vfx: 'shield', effects: [
          { kind: 'shield', value: 10 }, { kind: 'draw', value: 1 },
        ] },
        { id: 'lt_vuln_dmg', label: '全体7伤 · 易伤1', icon: '🎯', vfx: 'laser', effects: [
          { kind: 'damage_all', value: 7 }, { kind: 'apply_vulnerable', value: 1 },
        ] },
        { id: 'lt_power_draw', label: '电力+1 · 抽1牌 · 侵蚀+15%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 15 },
        ] },
        { id: 'lt_heal_purify', label: '修复+4HP · 净化-10%', icon: '✨', vfx: 'shield', effects: [
          { kind: 'heal', value: 4 }, { kind: 'purify', value: 10 },
        ] },
      ],
    },
    yang_white_die: {
      id: 'yang_white_die', name: '纯阳净海骰', color: '#f8fafc', faces: [
        { id: 'yw_purify_30', label: '净化-30% · 盾+8', icon: '⚪', vfx: 'shield', effects: [
          { kind: 'purify', value: 30 }, { kind: 'shield', value: 8 },
        ] },
        { id: 'yw_heal_6', label: '修复+6HP · 净化-15%', icon: '🤍', vfx: 'shield', effects: [
          { kind: 'heal', value: 6 }, { kind: 'purify', value: 15 },
        ] },
        { id: 'yw_draw_2', label: '抽2牌 · 净化-20%', icon: '☯️', vfx: 'sonar', effects: [
          { kind: 'draw', value: 2 }, { kind: 'purify', value: 20 },
        ] },
        { id: 'yw_shield_12', label: '护盾+12', icon: '🛡️', vfx: 'shield', effects: [
          { kind: 'shield', value: 12 },
        ] },
        { id: 'yw_power_purify', label: '电力+1 · 净化-25%', icon: '⚡', vfx: 'sonar', effects: [
          { kind: 'gain_power', value: 1 }, { kind: 'purify', value: 25 },
        ] },
        { id: 'yw_invert_shield', label: '相位反转 · 盾+8', icon: '🌀', vfx: 'gravity', effects: [
          { kind: 'phase_invert' }, { kind: 'shield', value: 8 },
        ] },
      ],
    },
    yin_black_die: {
      id: 'yin_black_die', name: '太阴奇点骰', color: '#94a3b8', faces: [
        { id: 'yb_corrupt_30_dmg', label: '全体12伤 · 侵蚀+30%', icon: '⚫', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 12 }, { kind: 'add_corruption', value: 30 },
        ] },
        { id: 'yb_corrupt_35_pow', label: '电力+2 · 侵蚀+35%', icon: '⚡', vfx: 'abyss', effects: [
          { kind: 'gain_power', value: 2 }, { kind: 'add_corruption', value: 35 },
        ] },
        { id: 'yb_vuln_corrupt', label: '全体易伤2 · 侵蚀+25%', icon: '🎯', vfx: 'abyss', effects: [
          { kind: 'apply_vulnerable', value: 2 }, { kind: 'add_corruption', value: 25 },
        ] },
        { id: 'yb_draw_corrupt', label: '抽2牌 · 侵蚀+30%', icon: '👁️', vfx: 'abyss', effects: [
          { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 30 },
        ] },
        { id: 'yb_dmg_15', label: '全体15伤 · 侵蚀+20%', icon: '💥', vfx: 'abyss', effects: [
          { kind: 'damage_all', value: 15 }, { kind: 'add_corruption', value: 20 },
        ] },
        { id: 'yb_invert_dmg', label: '相位反转 · 全体10伤', icon: '☯️', vfx: 'gravity', effects: [
          { kind: 'phase_invert' }, { kind: 'damage_all', value: 10 },
        ] },
      ],
    },
  });

  const CHARACTERS = deepFreeze({
    noah: {
      id: 'noah',
      name: '诺亚',
      title: '领航员',
      codename: 'NAVIGATOR-07',
      difficulty: 2,
      difficultyLabel: '★★☆☆☆',
      archetypeTag: '领航员',
      summary: '青金涂装轻型深潜导航机甲；标准净海骰 + 深渊骰与 3 节点，平衡入门领航员。',
      sprite: 'art/sprite/char-noah.png',
      theme: { accent: '#54e8ff', glow: '#7ff3ff', resonanceAccent: '#c084fc', badgeBg: '#0b2430' },
      maxHp: 80,
      maxPower: 3,
      rerollsPerTurn: 1,
      resonanceThreshold: 50,
      resonanceDamageMult: 1.35,
      starterRelicId: 'relic_noah_compass',
      passive: {
        id: 'balanced_nav', name: '均衡导航', icon: '🧭',
        desc: '标准净海/深渊双骰与 3 节点，四平八稳的入门领航员。',
      },
      starterDeck: [
        'pulse_shot', 'pulse_shot', 'pulse_shot',
        'nano_shield', 'nano_shield', 'nano_shield',
        'sonar_ping', 'noah_quick_ping', 'noah_resonance_lock', 'noah_sonar_pulse_wave',
      ],
      diceIds: ['prism_die', 'abyss_die'],
      virtues: [
        {
          id: 'pure_prism', name: '纯净棱镜', threshold: 0, icon: '💎', vfx: 'shield',
          desc: '侵蚀归 0% 时充能：免费获得 10 点护盾并抽 1 张牌',
          effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 1 }],
        },
        {
          id: 'resonant_surge', name: '深渊放电', threshold: 50, icon: '⚡', vfx: 'abyss',
          desc: '跨过 50% 侵蚀线时充能：免费对全体造成 10 点伤害并回复 1 点电力',
          effects: [{ kind: 'damage_all', value: 10 }, { kind: 'gain_power', value: 1 }],
        },
        {
          id: 'critical_nova', name: '禁忌超载', threshold: 80, icon: '🟣', vfx: 'abyss',
          desc: '跨过 80% 临界线时充能：免费对全体造成 18 点伤害并抽 2 张牌，自身侵蚀 +10%',
          effects: [
            { kind: 'damage_all', value: 18 }, { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 10 },
          ],
        },
      ],
      unlock: {
        defaultUnlocked: false,
        requiresClearOf: 'selene',
        hint: '使用【潜渊医 · 塞勒涅】通关全部 5 大海域解锁',
      },
    },
    hephaestus: {
      id: 'hephaestus',
      name: '赫菲斯',
      title: '铸盾师',
      codename: 'FORGEMASTER-07',
      difficulty: 3,
      difficultyLabel: '★★★☆☆',
      archetypeTag: '铸盾师',
      summary: '重装钛金工程机甲 + 环绕浮游微型炮台；护盾回合末保留 30%，靠反伤/炮台齐射/爆盾核爆制胜。',
      sprite: 'art/sprite/char-hephaestus.png',
      theme: { accent: '#f59e0b', glow: '#fbbf24', resonanceAccent: '#fb923c', badgeBg: '#3a2508' },
      maxHp: 90,
      maxPower: 3,
      rerollsPerTurn: 1,
      resonanceThreshold: 50,
      resonanceDamageMult: 1.35,
      starterRelicId: 'relic_hephaestus_anvil',
      passive: {
        id: 'bastion_turret', name: '堡垒炮台', icon: '🔧',
        desc: '回合开始保留 30% 护盾；持有护盾受击时反击 4 点伤害。',
      },
      starterDeck: [
        'nano_shield', 'nano_shield', 'nano_shield',
        'pulse_shot', 'pulse_shot', 'aegis_wall', 'shield_ram',
        'heph_deploy_turret', 'heph_turret_salvo', 'heph_spike_plating',
      ],
      diceIds: ['forge_die', 'sentry_die'],
      virtues: [
        {
          id: 'aegis_bastion', name: '铁壁铸造', threshold: 0, icon: '🛡️', vfx: 'shield',
          desc: '侵蚀归 0% 时充能：获得 14 点护盾并抽 1 张牌',
          effects: [{ kind: 'shield', value: 14 }, { kind: 'draw', value: 1 }],
        },
        {
          id: 'turret_barrage', name: '浮游齐射', threshold: 50, icon: '🔫', vfx: 'laser',
          desc: '跨过 50% 侵蚀线时充能：对全体造成 12 点伤害并获得 8 点护盾',
          effects: [{ kind: 'damage_all', value: 12 }, { kind: 'shield', value: 8 }],
        },
        {
          id: 'shield_overdrive', name: '爆盾核爆', threshold: 80, icon: '💥', vfx: 'torpedo',
          desc: '跨过 80% 临界线时充能：引爆护盾对全体造成至少 14 点伤害，回复 1 点电力，自身侵蚀 +10%',
          effects: [
            { kind: 'shield_burst_all', minDamage: 14 },
            { kind: 'gain_power', value: 1 },
            { kind: 'add_corruption', value: 10 },
          ],
        },
      ],
      unlock: {
        defaultUnlocked: false,
        requiresClearOf: 'noah',
        hint: '使用【领航员 · 诺亚】通关全部 5 大海域解锁',
      },
    },
    selene: {
      id: 'selene',
      name: '塞勒涅',
      title: '潜渊医',
      codename: 'BLOODTIDE-07',
      difficulty: 1,
      difficultyLabel: '★☆☆☆☆',
      archetypeTag: '潜渊医',
      summary: '暗红/翡翠生化深潜外骨骼 + 悬浮萃取仪；70% 侵蚀触发“血脉狂潮”，卖血控线/毒蚀负面转化型。',
      sprite: 'art/sprite/char-selene.png',
      theme: { accent: '#10b981', glow: '#34d399', resonanceAccent: '#f43f5e', badgeBg: '#0b2f26' },
      maxHp: 72,
      maxPower: 3,
      rerollsPerTurn: 1,
      resonanceThreshold: 70,
      resonanceDamageMult: 1.6,
      starterRelicId: 'relic_selene_vial',
      passive: {
        id: 'blood_tide', name: '血脉狂潮', icon: '🩸',
        desc: '70% 侵蚀时攻击伤害 +60% 但每回合末 -4 HP；自损/状态牌效果额外对全体施加 3 灼烧。',
      },
      starterDeck: [
        'pulse_shot', 'pulse_shot', 'nano_shield', 'nano_shield',
        'acid_spray', 'selene_venom_dart', 'selene_toxin_surge',
        'selene_blood_let', 'selene_taint_brew', 'selene_alchemy_devour',
      ],
      diceIds: ['extract_die', 'venom_die'],
      virtues: [
        {
          id: 'bio_suture', name: '活体缝合', threshold: 0, icon: '💚', vfx: 'shield',
          desc: '侵蚀归 0% 时充能：修复 8 点生命并抽 1 张牌',
          effects: [{ kind: 'heal', value: 8 }, { kind: 'draw', value: 1 }],
        },
        {
          id: 'toxin_bloom', name: '毒囊绽放', threshold: 50, icon: '☣️', vfx: 'acid',
          desc: '跨过 50% 侵蚀线时充能：对全体施加 6 点灼烧并造成 8 点伤害',
          effects: [{ kind: 'apply_burn', value: 6 }, { kind: 'damage_all', value: 8 }],
        },
        {
          id: 'crimson_surge', name: '血脉暴走', threshold: 80, icon: '🩸', vfx: 'abyss',
          desc: '跨过 80% 临界线时充能：修复 6 点生命，回复 1 点电力，对全体造成 16 点伤害，自身侵蚀 +10%',
          effects: [
            { kind: 'heal', value: 6 }, { kind: 'gain_power', value: 1 },
            { kind: 'damage_all', value: 16 }, { kind: 'add_corruption', value: 10 },
          ],
        },
      ],
      unlock: { defaultUnlocked: true, requiresClearOf: null, hint: '默认解锁 · 吸血续航毒蚀入门干员' },
    },
    auris: {
      id: 'auris',
      name: '奥瑞斯',
      title: '观测者',
      codename: 'QUANTUM-07',
      difficulty: 5,
      difficultyLabel: '★★★★★',
      archetypeTag: '观测者',
      summary: '紫金悬浮量子先知机甲 + 环绕三颗发光几何多面体骰；3 颗量子骰与相位反转，规则改写大师。',
      sprite: 'art/sprite/char-auris.png',
      theme: { accent: '#a855f7', glow: '#c084fc', resonanceAccent: '#facc15', badgeBg: '#2a1250' },
      maxHp: 68,
      maxPower: 3,
      rerollsPerTurn: 2,
      resonanceThreshold: 50,
      resonanceDamageMult: 1.35,
      starterRelicId: 'relic_auris_astrolabe',
      passive: {
        id: 'quantum_observer', name: '量子观测者', icon: '🌀',
        desc: '拥有 3 颗量子骰与每回合 2 次重投；相位反转可把侵蚀度镜像为 0⇄95。',
      },
      starterDeck: [
        'pulse_shot', 'pulse_shot', 'nano_shield', 'nano_shield',
        'auris_phase_flick', 'auris_mirror_shift', 'auris_dice_recast',
        'auris_quantum_cascade', 'auris_void_slice', 'deep_cycle',
      ],
      diceIds: ['quantum_alpha_die', 'quantum_beta_die', 'quantum_omega_die'],
      virtues: [
        {
          id: 'zero_collapse', name: '零点坍缩', threshold: 0, icon: '💎', vfx: 'sonar',
          desc: '侵蚀归 0% 时充能：抽 2 张牌并获得 8 点护盾',
          effects: [{ kind: 'draw', value: 2 }, { kind: 'shield', value: 8 }],
        },
        {
          id: 'phase_flip', name: '相位跃迁', threshold: 50, icon: '🌀', vfx: 'gravity',
          desc: '跨过 50% 侵蚀线时充能：相位反转侵蚀度，回复 1 点电力并对全体造成 10 点伤害',
          effects: [
            { kind: 'phase_invert' }, { kind: 'gain_power', value: 1 }, { kind: 'damage_all', value: 10 },
          ],
        },
        {
          id: 'singularity_nova', name: '奇点坍缩', threshold: 80, icon: '🌌', vfx: 'abyss',
          desc: '跨过 80% 临界线时充能：对全体造成 22 点伤害并净化 30% 侵蚀',
          effects: [{ kind: 'damage_all', value: 22 }, { kind: 'purify', value: 30 }],
        },
      ],
      unlock: {
        defaultUnlocked: false,
        requiresClearOf: 'vela',
        hint: '使用【声呐猎手 · 维拉】通关全部 5 大海域解锁',
      },
    },
    vela: {
      id: 'vela',
      name: '维拉',
      title: '声呐猎手',
      codename: 'SONAR-HUNTER-07',
      difficulty: 4,
      difficultyLabel: '★★★★☆',
      archetypeTag: '声呐猎手',
      summary: '玫瑰粉与薰衣草紫流线双翼猎潜艇；擅长将侵蚀精准锁在 40%–75% 黄金压差区，触发声呐回响追击与高费二重弹幕。',
      sprite: 'art/sprite/char-noah.png',
      theme: { accent: '#f472b6', glow: '#f9a8d4', resonanceAccent: '#c4b5fd', badgeBg: '#2e1036' },
      maxHp: 76,
      maxPower: 3,
      rerollsPerTurn: 1,
      resonanceThreshold: 40,
      resonanceDamageMult: 1.4,
      starterRelicId: 'relic_vela_prism_locket',
      passive: {
        id: 'sonar_echo', name: '声呐回响', icon: '🌸',
        desc: '在 40%–75% 黄金压差区打出攻击牌额外追伤 +4；每回合首张 ≥2 费攻击牌追加 6 点穿甲回响弹幕。',
      },
      starterDeck: [
        'pulse_shot', 'pulse_shot', 'nano_shield', 'nano_shield',
        'vela_rose_ping', 'vela_rose_ping', 'vela_lavender_trim',
        'vela_twin_dart', 'vela_echo_torpedo', 'vela_petal_screen',
      ],
      diceIds: ['rose_lock_die', 'lavender_torp_die'],
      virtues: [
        {
          id: 'petal_calm', name: '花瓣静默', threshold: 0, icon: '🌸', vfx: 'shield',
          desc: '侵蚀归 0% 时充能：获得 10 点护盾，抽 1 张牌，并将侵蚀直接推进 +40%',
          effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 1 }, { kind: 'add_corruption', value: 40 }],
        },
        {
          id: 'lavender_echo', name: '薰衣草回响', threshold: 50, icon: '📡', vfx: 'sonar',
          desc: '跨过 50% 侵蚀线时充能：对全体造成 11 点伤害，施加 1 层易伤并回复 1 点电力',
          effects: [{ kind: 'damage_all', value: 11 }, { kind: 'apply_vulnerable', value: 1 }, { kind: 'gain_power', value: 1 }],
        },
        {
          id: 'rose_barrage', name: '玫瑰鱼雷齐射', threshold: 80, icon: '🚀', vfx: 'torpedo',
          desc: '跨过 80% 临界线时充能：对全体造成 20 点伤害并净化 25% 侵蚀（拉回黄金压差区）',
          effects: [{ kind: 'damage_all', value: 20 }, { kind: 'purify', value: 25 }],
        },
      ],
      unlock: {
        defaultUnlocked: false,
        requiresClearOf: 'hephaestus',
        hint: '使用【铸盾师 · 赫菲斯】通关全部 5 大海域解锁',
      },
    },
    nyx: {
      id: 'nyx',
      name: '尼克斯',
      title: '奇点代行者',
      codename: 'TAIJI-OMEGA-07',
      difficulty: 6,
      difficultyLabel: '★★★★★★',
      archetypeTag: '奇点大师',
      summary: '极简黑白太极双星环深潜核心；直接改写 100% 炸炉反噬法则，在纯阳归元与太阴焚炉之间反复重置全节点的终极大师。',
      sprite: 'art/sprite/char-auris.png',
      theme: { accent: '#f8fafc', glow: '#cbd5e1', resonanceAccent: '#94a3b8', badgeBg: '#0b0f17' },
      maxHp: 66,
      maxPower: 3,
      rerollsPerTurn: 2,
      resonanceThreshold: 50,
      resonanceDamageMult: 1.5,
      starterRelicId: 'relic_nyx_taiji_core',
      passive: {
        id: 'taiji_overload', name: '阴阳反噬炉', icon: '☯️',
        desc: '撞破 100% 侵蚀时反噬减至 -5 HP，反获 10 护盾 + 全体 12 伤，并立即重置全部 3 个节点技能充能！',
      },
      starterDeck: [
        'pulse_shot', 'pulse_shot', 'nano_shield', 'nano_shield',
        'nyx_yin_strike', 'nyx_yin_strike', 'nyx_yang_ward',
        'nyx_taiji_push', 'nyx_furnace_spark', 'nyx_polar_flip',
      ],
      diceIds: ['yang_white_die', 'yin_black_die'],
      virtues: [
        {
          id: 'taiji_yang', name: '纯阳归元', threshold: 0, icon: '⚪', vfx: 'shield',
          desc: '侵蚀归 0% 时充能：获得 12 点护盾，修复 5 HP 并抽 1 张牌',
          effects: [{ kind: 'shield', value: 12 }, { kind: 'heal', value: 5 }, { kind: 'draw', value: 1 }],
        },
        {
          id: 'taiji_balance', name: '两仪生克', threshold: 50, icon: '☯️', vfx: 'gravity',
          desc: '跨过 50% 侵蚀线时充能：对全体造成 12 点伤害，回复 1 点电力并抽 1 张牌',
          effects: [{ kind: 'damage_all', value: 12 }, { kind: 'gain_power', value: 1 }, { kind: 'draw', value: 1 }],
        },
        {
          id: 'taiji_yin', name: '太阴焚炉', threshold: 80, icon: '⚫', vfx: 'abyss',
          desc: '跨过 80% 临界线时充能：对全体造成 20 点伤害，自身侵蚀 +25%（主动引爆阴阳反噬炉）',
          effects: [{ kind: 'damage_all', value: 20 }, { kind: 'add_corruption', value: 25 }],
        },
      ],
      unlock: {
        defaultUnlocked: false,
        requiresClearOf: 'auris',
        hint: '使用【观测者 · 奥瑞斯】通关全部 5 大海域解锁',
      },
    },
  });

  function getCharacterDef(id) {
    return Object.hasOwn(CHARACTERS, id) ? CHARACTERS[id] : null;
  }

  function resolveCharacterDef(id) {
    return getCharacterDef(id) || CHARACTERS.noah;
  }

  function getDieDef(dieId) {
    return Object.hasOwn(CHARACTER_DICE, dieId) ? CHARACTER_DICE[dieId] : null;
  }

  function getDefaultProgress() {
    return {
      unlockedIds: ['selene'],
      clearedIds: [],
      runsByCharacter: {},
      victoriesByCharacter: {},
      unlockAllPreview: false,
    };
  }

  function isValidCharacterId(id) {
    return Object.hasOwn(CHARACTERS, id);
  }

  function sanitizeCountMap(value) {
    const result = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
    for (const [id, count] of Object.entries(value)) {
      if (!isValidCharacterId(id)) continue;
      const number = Number(count);
      result[id] = Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
    }
    return result;
  }

  function sanitizeProgress(raw) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const unlockedIds = Array.isArray(source.unlockedIds)
      ? [...new Set(source.unlockedIds.filter(isValidCharacterId))]
      : [];
    const clearedIds = Array.isArray(source.clearedIds)
      ? [...new Set(source.clearedIds.filter(isValidCharacterId))]
      : [];

    if (!unlockedIds.includes('selene')) unlockedIds.unshift('selene');

    const progress = {
      unlockedIds,
      clearedIds,
      runsByCharacter: sanitizeCountMap(source.runsByCharacter),
      victoriesByCharacter: sanitizeCountMap(source.victoriesByCharacter),
      unlockAllPreview: Boolean(source.unlockAllPreview),
    };

    for (const characterId of CHARACTER_ORDER) {
      const requiresClearOf = CHARACTERS[characterId].unlock?.requiresClearOf;
      if (requiresClearOf && clearedIds.includes(requiresClearOf) && !progress.unlockedIds.includes(characterId)) {
        progress.unlockedIds.push(characterId);
      }
    }
    return progress;
  }

  function loadCharacterProgress(storage = globalThis.localStorage) {
    try {
      if (!storage || typeof storage.getItem !== 'function') return getDefaultProgress();
      const raw = storage.getItem(STORAGE_KEY);
      if (raw == null) return getDefaultProgress();
      return sanitizeProgress(JSON.parse(raw));
    } catch {
      return getDefaultProgress();
    }
  }

  function saveCharacterProgress(progress, storage = globalThis.localStorage) {
    const sanitized = sanitizeProgress(progress);
    try {
      if (!storage || typeof storage.setItem !== 'function') return { ok: false, progress: sanitized };
      storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      return { ok: true, progress: sanitized };
    } catch {
      return { ok: false, progress: sanitized };
    }
  }

  function isCharacterUnlocked(characterId, progress) {
    if (characterId === 'selene') return true;
    if (!isValidCharacterId(characterId)) return false;
    const sanitized = sanitizeProgress(progress);
    if (sanitized.unlockAllPreview) return true;
    if (sanitized.unlockedIds.includes(characterId)) return true;
    const requiresClearOf = CHARACTERS[characterId].unlock?.requiresClearOf;
    return Boolean(requiresClearOf && sanitized.clearedIds.includes(requiresClearOf));
  }

  function recordCharacterVictory(characterId, storage = globalThis.localStorage) {
    if (!isValidCharacterId(characterId)) {
      return { ok: false, progress: loadCharacterProgress(storage), newlyUnlockedIds: [] };
    }
    const progress = loadCharacterProgress(storage);
    if (!progress.clearedIds.includes(characterId)) progress.clearedIds.push(characterId);
    progress.victoriesByCharacter[characterId] = (progress.victoriesByCharacter[characterId] || 0) + 1;

    const newlyUnlockedIds = [];
    for (const candidate of CHARACTER_ORDER) {
      if (CHARACTERS[candidate].unlock?.requiresClearOf === characterId && !progress.unlockedIds.includes(candidate)) {
        progress.unlockedIds.push(candidate);
        newlyUnlockedIds.push(candidate);
      }
    }

    const saved = saveCharacterProgress(progress, storage);
    return { ok: saved.ok, progress: saved.progress, newlyUnlockedIds };
  }

  function setUnlockAllPreview(enabled, storage = globalThis.localStorage) {
    const progress = loadCharacterProgress(storage);
    progress.unlockAllPreview = Boolean(enabled);
    const saved = saveCharacterProgress(progress, storage);
    return { ok: saved.ok, progress: saved.progress };
  }

  const API = {
    CHARACTER_ORDER,
    CHARACTER_DICE,
    CHARACTERS,
    STORAGE_KEY,
    getCharacterDef,
    resolveCharacterDef,
    getDieDef,
    getDefaultProgress,
    sanitizeProgress,
    loadCharacterProgress,
    saveCharacterProgress,
    isCharacterUnlocked,
    recordCharacterVictory,
    setUnlockAllPreview,
  };

  globalThis.AbyssCardCharacters = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
