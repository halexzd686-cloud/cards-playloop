(function () {
  'use strict';

  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) deepFreeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const CARD_RELICS = deepFreeze({
    // ===== 4 Character Starter Relics (exclusive, never in generic drop/shop pool) =====
    relic_noah_compass: {
      id: 'relic_noah_compass',
      name: '深潜声呐罗盘',
      icon: '🧭',
      rarity: 'starter',
      owner: 'noah',
      price: 0,
      accent: '#54e8ff',
      desc: '每场战斗首回合额外抽 1 张牌，并获得 4 点护盾。',
      trigger: 'battle_start',
    },
    relic_hephaestus_anvil: {
      id: 'relic_hephaestus_anvil',
      name: '钛金锻造核心',
      icon: '🔨',
      rarity: 'starter',
      owner: 'hephaestus',
      price: 0,
      accent: '#f59e0b',
      desc: '每场战斗开始获得 8 点护盾；每回合结束若持有护盾，对随机敌人造成 3 点炮台伤害。',
      trigger: 'battle_start_and_turn_end',
    },
    relic_selene_vial: {
      id: 'relic_selene_vial',
      name: '活体萃取安瓿',
      icon: '🧪',
      rarity: 'starter',
      owner: 'selene',
      price: 0,
      accent: '#10b981',
      desc: '每场战斗胜利后修复 5 点生命；每战首次自损生命时，对全体敌人施加 3 层灼烧。',
      trigger: 'victory_and_self_damage',
    },
    relic_auris_astrolabe: {
      id: 'relic_auris_astrolabe',
      name: '量子星盘怀表',
      icon: '🕰️',
      rarity: 'starter',
      owner: 'auris',
      price: 0,
      accent: '#a855f7',
      desc: '每场战斗首回合协议骰重投 +1；每回合首颗投出的协议骰额外获得 4 点护盾。',
      trigger: 'battle_start_and_first_die',
    },
    relic_vela_prism_locket: {
      id: 'relic_vela_prism_locket',
      name: '玫瑰声呐棱镜',
      icon: '🌸',
      rarity: 'starter',
      owner: 'vela',
      price: 0,
      accent: '#f472b6',
      desc: '每场战斗开始获得 6 点护盾并使初始侵蚀度定位至 40%（直入黄金压差区）；每回合首张在 40%–75% 打出的攻击牌额外抽 1 张牌。',
      trigger: 'battle_start_and_echo_window',
    },
    relic_nyx_taiji_core: {
      id: 'relic_nyx_taiji_core',
      name: '太极奇点印',
      icon: '☯️',
      rarity: 'starter',
      owner: 'nyx',
      price: 0,
      accent: '#f8fafc',
      desc: '每场战斗开始获得 6 点护盾；每次触发 100% 阴阳反噬炉时额外抽 1 张牌并获得 6 点护盾。',
      trigger: 'battle_start_and_backlash',
    },

    // ===== 20 Generic Deep-Sea Relics (Elite drop & Black Market relic shelf) =====
    relic_titanium_plating: {
      id: 'relic_titanium_plating',
      name: '钛合金外板',
      icon: '🛡️',
      rarity: 'common',
      owner: 'shared',
      price: 75,
      accent: '#38bdf8',
      desc: '每场战斗开始获得 10 点护盾。',
      trigger: 'battle_start',
    },
    relic_capacitor_bank: {
      id: 'relic_capacitor_bank',
      name: '备用电容组',
      icon: '🔋',
      rarity: 'rare',
      owner: 'shared',
      price: 120,
      accent: '#facc15',
      desc: '每场战斗第 1 回合额外获得 +1 点电力。',
      trigger: 'battle_start',
    },
    relic_abyssal_lens: {
      id: 'relic_abyssal_lens',
      name: '深渊折射镜',
      icon: '🔮',
      rarity: 'uncommon',
      owner: 'shared',
      price: 95,
      accent: '#c084fc',
      desc: '所有攻击牌造成的每次伤害 +2。',
      trigger: 'passive_attack',
    },
    relic_purifier_filter: {
      id: 'relic_purifier_filter',
      name: '净海滤芯',
      icon: '💧',
      rarity: 'common',
      owner: 'shared',
      price: 70,
      accent: '#67e8f9',
      desc: '每回合开始自动净化 5% 侵蚀。',
      trigger: 'turn_start',
    },
    relic_thermal_vent: {
      id: 'relic_thermal_vent',
      name: '热液喷口',
      icon: '🌋',
      rarity: 'common',
      owner: 'shared',
      price: 75,
      accent: '#fb923c',
      desc: '每场战斗开始对全体敌人施加 3 层灼烧。',
      trigger: 'battle_start',
    },
    relic_sonar_amplifier: {
      id: 'relic_sonar_amplifier',
      name: '声呐增幅器',
      icon: '📡',
      rarity: 'uncommon',
      owner: 'shared',
      price: 90,
      accent: '#38bdf8',
      desc: '每场战斗开始对全体敌人施加 1 层易伤。',
      trigger: 'battle_start',
    },
    relic_salvage_hook: {
      id: 'relic_salvage_hook',
      name: '深海打捞爪',
      icon: '🪝',
      rarity: 'common',
      owner: 'shared',
      price: 70,
      accent: '#fbbf24',
      desc: '战斗胜利获得的深海残骸 +25%。',
      trigger: 'post_battle',
    },
    relic_repair_nanites: {
      id: 'relic_repair_nanites',
      name: '维修纳米群',
      icon: '🧬',
      rarity: 'uncommon',
      owner: 'shared',
      price: 95,
      accent: '#34d399',
      desc: '每场战斗胜利后修复 6 点生命。',
      trigger: 'post_battle',
    },
    relic_emergency_beacon: {
      id: 'relic_emergency_beacon',
      name: '紧急浮标',
      icon: '🚨',
      rarity: 'rare',
      owner: 'shared',
      price: 110,
      accent: '#f43f5e',
      desc: '每战首次生命跌至 50% 及以下时，立即获得 18 点护盾。',
      trigger: 'low_hp',
    },
    relic_overclock_coil: {
      id: 'relic_overclock_coil',
      name: '超频线圈',
      icon: '⚡',
      rarity: 'uncommon',
      owner: 'shared',
      price: 95,
      accent: '#fde047',
      desc: '每回合打出的第 3 张牌额外抽 1 张牌。',
      trigger: 'third_card',
    },
    relic_cryo_core: {
      id: 'relic_cryo_core',
      name: '低温护盾核',
      icon: '❄️',
      rarity: 'common',
      owner: 'shared',
      price: 75,
      accent: '#7dd3fc',
      desc: '每回合结束时若护盾为 0，获得 4 点护盾。',
      trigger: 'turn_end',
    },
    relic_void_battery: {
      id: 'relic_void_battery',
      name: '虚空蓄电池',
      icon: '🟣',
      rarity: 'rare',
      owner: 'shared',
      price: 125,
      accent: '#a855f7',
      desc: '每回合开始侵蚀 +10%，并额外获得 +1 点电力。',
      trigger: 'turn_start',
    },
    relic_pressure_valve: {
      id: 'relic_pressure_valve',
      name: '泄压安全阀',
      icon: '⚙️',
      rarity: 'uncommon',
      owner: 'shared',
      price: 90,
      accent: '#f97316',
      desc: '触发深渊反噬(100%)时反噬自伤减半(-6 HP)，并对全体敌人造成 12 点反震伤害。',
      trigger: 'backlash',
    },
    relic_loaded_prism: {
      id: 'relic_loaded_prism',
      name: '灌铅棱镜骰',
      icon: '🎲',
      rarity: 'common',
      owner: 'shared',
      price: 75,
      accent: '#60a5fa',
      desc: '每回合协议骰免费重投次数 +1。',
      trigger: 'turn_start',
    },
    relic_crimson_coral: {
      id: 'relic_crimson_coral',
      name: '猩红珊瑚簇',
      icon: '🪸',
      rarity: 'uncommon',
      owner: 'shared',
      price: 90,
      accent: '#fb7185',
      desc: '拾取时最大生命永久 +10，并立即恢复 10 点生命。',
      trigger: 'on_pickup',
    },
    relic_barbed_hull: {
      id: 'relic_barbed_hull',
      name: '倒刺装甲壳',
      icon: '🐡',
      rarity: 'common',
      owner: 'shared',
      price: 75,
      accent: '#f59e0b',
      desc: '每次受到敌人攻击时，反击攻击者 3 点伤害。',
      trigger: 'on_hit',
    },
    relic_echo_chamber: {
      id: 'relic_echo_chamber',
      name: '回声共振腔',
      icon: '🔔',
      rarity: 'rare',
      owner: 'shared',
      price: 115,
      accent: '#22d3ee',
      desc: '每次激活顶部免费节点技能时，额外获得 6 点护盾并抽 1 张牌。',
      trigger: 'virtue_trigger',
    },
    relic_toxic_gland: {
      id: 'relic_toxic_gland',
      name: '深渊毒腺',
      icon: '☣️',
      rarity: 'uncommon',
      owner: 'shared',
      price: 90,
      accent: '#84cc16',
      desc: '敌人每回合结算灼烧伤害时，额外承受 +2 点伤害。',
      trigger: 'burn_tick',
    },
    relic_smuggler_badge: {
      id: 'relic_smuggler_badge',
      name: '黑市通行证',
      icon: '🏷️',
      rarity: 'common',
      owner: 'shared',
      price: 65,
      accent: '#fbbf24',
      desc: '黑市商店所有商品（卡牌、遗物、服务）永久 8 折优惠。',
      trigger: 'shop_discount',
    },
    relic_abyss_heart: {
      id: 'relic_abyss_heart',
      name: '深渊之心',
      icon: '🖤',
      rarity: 'rare',
      owner: 'shared',
      price: 120,
      accent: '#d946ef',
      desc: '回合开始时若侵蚀 ≥50%，额外抽 1 张牌。',
      trigger: 'turn_start',
    },
  });

  const RELIC_ORDER = deepFreeze(Object.keys(CARD_RELICS));
  const STARTER_RELIC_IDS = deepFreeze(
    RELIC_ORDER.filter((id) => CARD_RELICS[id].rarity === 'starter')
  );
  const GENERIC_RELIC_ORDER = deepFreeze(
    RELIC_ORDER.filter((id) => CARD_RELICS[id].rarity !== 'starter')
  );

  const CHARACTER_STARTER_RELIC = deepFreeze({
    selene: 'relic_selene_vial',
    noah: 'relic_noah_compass',
    hephaestus: 'relic_hephaestus_anvil',
    vela: 'relic_vela_prism_locket',
    auris: 'relic_auris_astrolabe',
    nyx: 'relic_nyx_taiji_core',
  });

  function getRelicDef(id) {
    return typeof id === 'string' && Object.hasOwn(CARD_RELICS, id) ? CARD_RELICS[id] : null;
  }

  function getStarterRelicId(characterId) {
    return Object.hasOwn(CHARACTER_STARTER_RELIC, characterId)
      ? CHARACTER_STARTER_RELIC[characterId]
      : CHARACTER_STARTER_RELIC.noah;
  }

  function hasRelic(relicIds, relicId) {
    return Array.isArray(relicIds) && relicIds.includes(relicId);
  }

  function drawRelicChoices(count = 1, rng = Math.random, ownedIds = []) {
    const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
    const pool = GENERIC_RELIC_ORDER.filter((id) => !owned.has(id));
    const safeCount = Number.isFinite(count) ? count : 1;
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

  function getShopRelicPrice(relicId, ownedRelicIds = []) {
    const def = getRelicDef(relicId);
    if (!def) return 0;
    const base = def.price || 85;
    return hasRelic(ownedRelicIds, 'relic_smuggler_badge') ? Math.round(base * 0.8) : base;
  }

  function getPostBattleHealBonus(relicIds = []) {
    let heal = 0;
    if (hasRelic(relicIds, 'relic_selene_vial')) heal += 5;
    if (hasRelic(relicIds, 'relic_repair_nanites')) heal += 6;
    return heal;
  }

  const API = {
    CARD_RELICS,
    RELIC_ORDER,
    STARTER_RELIC_IDS,
    GENERIC_RELIC_ORDER,
    CHARACTER_STARTER_RELIC,
    getRelicDef,
    getStarterRelicId,
    hasRelic,
    drawRelicChoices,
    getShopRelicPrice,
    getPostBattleHealBonus,
  };

  globalThis.AbyssCardRelics = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
