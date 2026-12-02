(function () {
  'use strict';

  const RELICS = Object.freeze({
    sonar_shred: Object.freeze({
      id: 'sonar_shred', name: '声呐破甲仪', icon: '📡', rarity: 'common',
      desc: '释放声呐脉冲时，额外削弱全图敌军 25% 护甲',
    }),
    outer_overclock: Object.freeze({
      id: 'outer_overclock', name: '外环加速线圈', icon: '⚡', rarity: 'rare',
      desc: '外环（Tier 3）炮塔射速永久 +22%',
    }),
    cryo_shells: Object.freeze({
      id: 'cryo_shells', name: '液氮弹头', icon: '❄️', rarity: 'rare',
      desc: '重炮与鱼雷命中时附加 1.2s 冰冻',
    }),
    salvage_magnet: Object.freeze({
      id: 'salvage_magnet', name: '磁力打捞网', icon: '🧲', rarity: 'common',
      desc: '所有击杀与波次残骸收益 +25%',
    }),
    reactor_core: Object.freeze({
      id: 'reactor_core', name: '微型核电芯', icon: '🔋', rarity: 'common',
      desc: '电力上限永久 +2⚡',
    }),
    hull_nanites: Object.freeze({
      id: 'hull_nanites', name: '纳米修补蜂群', icon: '🛡', rarity: 'common',
      desc: '核心最大生命 +25%，自修速度翻倍',
    }),
    crit_lens: Object.freeze({
      id: 'crit_lens', name: '深渊聚焦镜', icon: '🎯', rarity: 'rare',
      desc: '全塔暴击率 +14%，暴击倍率 +0.4',
    }),
    orbital_capacitor: Object.freeze({
      id: 'orbital_capacitor', name: '轨道电容器', icon: '☄️', rarity: 'boss',
      desc: '3 项主动技能冷却缩短 28%',
    }),
    stealth_radar: Object.freeze({
      id: 'stealth_radar', name: '全域反隐雷达', icon: '👁️', rarity: 'rare',
      desc: '全塔射程 +12%，声呐反隐扫描范围 +40%',
    }),
    overclock_battery: Object.freeze({
      id: 'overclock_battery', name: '过载电容', icon: '🔥', rarity: 'rare',
      desc: '满级超频费用 -35%，持续时间 +5s',
    }),
    thorns_hull: Object.freeze({
      id: 'thorns_hull', name: '高压反击装甲', icon: '✴️', rarity: 'common',
      desc: '核心受击时释放 65 点范围反伤冲击波',
    }),
    crystal_extractor: Object.freeze({
      id: 'crystal_extractor', name: '结晶萃取器', icon: '💎', rarity: 'boss',
      desc: '精英与关底结算深渊结晶 +35%',
    }),
  });
  const RELIC_ORDER = Object.freeze(Object.keys(RELICS));

  const EVENTS = Object.freeze({
    abyssal_altar: Object.freeze({
      id: 'abyssal_altar',
      title: '深渊改造祭坛',
      icon: '🕯️',
      story: '一座刻满古老声呐符文的深海黑曜石祭坛正在低鸣。它渴望吞噬一座运转中的防御塔，以换取禁忌之力。',
      choices: Object.freeze([
        Object.freeze({
          id: 'sacrifice_relic',
          label: '献祭 1 座已建造防御塔',
          hint: '摧毁随机 1 座塔（需至少有 1 座塔），获得 1 件随机深海遗物',
          effect: Object.freeze({ kind: 'sacrifice_for_relic' }),
        }),
        Object.freeze({
          id: 'sacrifice_upgrade',
          label: '血祭强融（消耗 25% 核心生命）',
          hint: '损失 25% 当前生命，免费将随机 1 座未满级塔直接 +1 级',
          effect: Object.freeze({ kind: 'hp_for_upgrade', hpRatio: 0.25 }),
        }),
        Object.freeze({
          id: 'leave',
          label: '保持静默离开',
          hint: '安全撤离，无事发生',
          effect: Object.freeze({ kind: 'leave' }),
        }),
      ]),
    }),
    sunken_lab: Object.freeze({
      id: 'sunken_lab',
      title: '沉没的旧科考舱',
      icon: '🚢',
      story: '探测到一艘断裂的深海科考潜艇，舱内仍闪烁着残骸与未受损的能源核心，但舱体随时可能坍塌。',
      choices: Object.freeze([
        Object.freeze({
          id: 'salvage',
          label: '强行破拆打捞',
          hint: '获得 +120 残骸，但核心承受 18% 冲击损伤',
          effect: Object.freeze({ kind: 'scrap_for_hp', scrap: 120, hpRatio: 0.18 }),
        }),
        Object.freeze({
          id: 'repair',
          label: '拆取备用装甲板',
          hint: '修复 30% 核心完整度',
          effect: Object.freeze({ kind: 'heal', hpRatio: 0.30 }),
        }),
      ]),
    }),
    unstable_reactor: Object.freeze({
      id: 'unstable_reactor',
      title: '失控的深海反应堆',
      icon: '☢️',
      story: '海底裂缝中裸露着一座仍在过载运转的旧时代反应堆。接驳它的电缆极其危险，但回报惊人。',
      choices: Object.freeze([
        Object.freeze({
          id: 'tap_power',
          label: '强行并网接驳',
          hint: '永久 +2⚡ 电力上限，核心承受 22% 过载损伤',
          effect: Object.freeze({ kind: 'power_for_hp', power: 2, hpRatio: 0.22 }),
        }),
        Object.freeze({
          id: 'harvest_crystal',
          label: '萃取核心结晶',
          hint: '直接获得 +18 深渊结晶',
          effect: Object.freeze({ kind: 'gain_crystals', crystals: 18 }),
        }),
      ]),
    }),
    black_market: Object.freeze({
      id: 'black_market',
      title: '深海走私潜艇',
      icon: '🕶️',
      story: '一艘关闭了应答器的改装潜艇悄然靠泊，对方只收残骸，出售来路不明的军工遗物。',
      choices: Object.freeze([
        Object.freeze({
          id: 'buy_relic',
          label: '支付 ⚙110 购买随机遗物',
          hint: '消耗 110 残骸，获得 1 件未拥有的深海遗物',
          effect: Object.freeze({ kind: 'buy_relic', cost: 110 }),
        }),
        Object.freeze({
          id: 'sell_hp',
          label: '出售备用冷却液',
          hint: '损失 15% 核心生命，换取 +95 残骸',
          effect: Object.freeze({ kind: 'scrap_for_hp', scrap: 95, hpRatio: 0.15 }),
        }),
        Object.freeze({
          id: 'leave',
          label: '礼貌拒绝',
          hint: '保留残骸继续下潜',
          effect: Object.freeze({ kind: 'leave' }),
        }),
      ]),
    }),
    drift_armory: Object.freeze({
      id: 'drift_armory',
      title: '漂流军火补给箱',
      icon: '📦',
      story: '洋流冲来一只密封军用武器箱，箱锁已锈蚀，你可以撬开取走武器蓝图或直接拆解成材料。',
      choices: Object.freeze([
        Object.freeze({
          id: 'open_chest',
          label: '撬开蓝图锁',
          hint: '开启一次新塔补给（若全塔已解锁则改为获得 +100 残骸）',
          effect: Object.freeze({ kind: 'unlock_tower_or_scrap', scrap: 100 }),
        }),
        Object.freeze({
          id: 'scrap_it',
          label: '整箱拆解',
          hint: '稳妥获得 +85 残骸',
          effect: Object.freeze({ kind: 'gain_scrap', scrap: 85 }),
        }),
      ]),
    }),
    thermal_vent: Object.freeze({
      id: 'thermal_vent',
      title: '深海热液喷口',
      icon: '🌋',
      story: '炽热的海底热液柱富含稀有矿脉与高能热源，靠近它既能充能又能采集结晶。',
      choices: Object.freeze([
        Object.freeze({
          id: 'repair_and_scrap',
          label: '热能修复与采矿',
          hint: '回复 25% 核心完整度并获得 +60 残骸',
          effect: Object.freeze({ kind: 'heal_and_scrap', hpRatio: 0.25, scrap: 60 }),
        }),
        Object.freeze({
          id: 'deep_extract',
          label: '深入喷口萃取结晶',
          hint: '获得 +24 深渊结晶，核心承受 20% 高温灼伤',
          effect: Object.freeze({ kind: 'crystals_for_hp', crystals: 24, hpRatio: 0.20 }),
        }),
      ]),
    }),
    ghost_signal: Object.freeze({
      id: 'ghost_signal',
      title: '幽灵求救信标',
      icon: '📡',
      story: '黑暗海沟深处传来一段循环播放的求救频率，不知是幸存前哨还是深渊生物的拟态陷阱。',
      choices: Object.freeze([
        Object.freeze({
          id: 'respond',
          label: '解码信标数据',
          hint: '免费随机强化 1 座未满级防御塔 +1 级（无未满级塔则 +90 残骸）',
          effect: Object.freeze({ kind: 'free_upgrade_or_scrap', scrap: 90 }),
        }),
        Object.freeze({
          id: 'ignore',
          label: '屏蔽频率绕行',
          hint: '回复 20% 核心完整度',
          effect: Object.freeze({ kind: 'heal', hpRatio: 0.20 }),
        }),
      ]),
    }),
    ancient_vault: Object.freeze({
      id: 'ancient_vault',
      title: '深渊遗迹密室',
      icon: '🏛️',
      story: '声呐穿透海底沉积层，发现一座保存完好的史前深海遗迹，中央悬浮着一枚完整的核心插件。',
      choices: Object.freeze([
        Object.freeze({
          id: 'claim_relic',
          label: '取走遗迹插件',
          hint: '获得 1 件随机深海遗物，但核心承受 15% 压差冲击',
          effect: Object.freeze({ kind: 'relic_for_hp', hpRatio: 0.15 }),
        }),
        Object.freeze({
          id: 'study',
          label: '扫描铭文数据',
          hint: '安全获得 +15 深渊结晶与 +50 残骸',
          effect: Object.freeze({ kind: 'crystals_and_scrap', crystals: 15, scrap: 50 }),
        }),
      ]),
    }),
  });
  const EVENT_ORDER = Object.freeze(Object.keys(EVENTS));

  function isValidRelic(id) {
    return typeof id === 'string' && Object.hasOwn(RELICS, id);
  }

  function getRelic(id) {
    return isValidRelic(id) ? RELICS[id] : null;
  }

  function computeRelicBonuses(relicIds) {
    const ids = new Set();

    if (Array.isArray(relicIds)) {
      for (const id of relicIds) {
        if (isValidRelic(id)) ids.add(id);
      }
    }

    const has = (id) => ids.has(id);

    return {
      sonarArmorShred: has('sonar_shred') ? 0.25 : 0,
      outerFireRateBonus: has('outer_overclock') ? 0.22 : 0,
      cryoShellFreezeMs: has('cryo_shells') ? 1200 : 0,
      scrapBonus: has('salvage_magnet') ? 0.25 : 0,
      powerBonus: has('reactor_core') ? 2 : 0,
      coreHpMult: has('hull_nanites') ? 1.25 : 1,
      coreRegenMult: has('hull_nanites') ? 2 : 1,
      critChanceBonus: has('crit_lens') ? 0.14 : 0,
      critMultBonus: has('crit_lens') ? 0.4 : 0,
      skillCooldownMult: has('orbital_capacitor') ? 0.72 : 1,
      rangeMult: has('stealth_radar') ? 1.12 : 1,
      detectRadiusMult: has('stealth_radar') ? 1.4 : 1,
      overclockCostMult: has('overclock_battery') ? 0.65 : 1,
      overclockDurationBonusMs: has('overclock_battery') ? 5000 : 0,
      thornsBonus: has('thorns_hull') ? 65 : 0,
      crystalMult: has('crystal_extractor') ? 1.35 : 1,
    };
  }

  function drawRelicChoices(ownedRelicIds, count = 3, rng = Math.random) {
    const owned = new Set(Array.isArray(ownedRelicIds) ? ownedRelicIds : []);
    const pool = RELIC_ORDER.filter((id) => !owned.has(id));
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

  function getEvent(id) {
    return typeof id === 'string' && Object.hasOwn(EVENTS, id) ? EVENTS[id] : null;
  }

  function drawEvent(seenEventIds = [], rng = Math.random) {
    const seen = new Set(Array.isArray(seenEventIds) ? seenEventIds : []);
    const unseen = EVENT_ORDER.filter((id) => !seen.has(id));
    const pool = unseen.length > 0 ? unseen : EVENT_ORDER;
    const random = typeof rng === 'function' ? rng : Math.random;
    const sample = random();
    const raw = Number.isFinite(sample) ? sample : 0;
    const clamped = Math.max(0, Math.min(raw, 1 - Number.EPSILON));
    const index = Math.floor(clamped * pool.length);

    return EVENTS[pool[index]];
  }

  const API = {
    RELICS,
    RELIC_ORDER,
    EVENTS,
    EVENT_ORDER,
    isValidRelic,
    getRelic,
    computeRelicBonuses,
    drawRelicChoices,
    getEvent,
    drawEvent,
  };

  globalThis.AbyssRelics = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
