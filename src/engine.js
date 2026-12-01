(function () {
  'use strict';

  const CORE_HP = 120;
  const CORE_RADIUS = 36;
  const BASE_POWER = 6;
  const MAX_POWER = 24;
  const POWER_STEP = 2;
  const DISTANCE_TO_SLOT = 96;
  const BASE_SLOTS = 3;
  const RING_SLOT_COUNTS = Object.freeze([3, 4, 6]);
  const MAX_BASE_TIER = 3;
  const MAX_SLOTS = 13;
  const TECH_MAX_LEVEL = 5;
  const DEFAULT_TECH = Object.freeze({ firepower: 0, salvage: 0, hull: 0 });
  const MAX_LEVEL = 6;
  const BRANCH_LEVEL = 6;
  const STARTING_SCRAP = 60;
  const REFUND_RATE = 0.7;
  const SPEED_OPTIONS = [1, 2, 4];
  const SONAR_PULSE = { durationMs: 4000, cooldownMs: 14000, slow: 0.65 };

  const OUTPOST_UPGRADES = {
    base: {
      id: 'base', name: '基地扩建', detail: '扩建外环甲板，解锁更多可建槽位区域',
      costs: [450, 1400], max: MAX_BASE_TIER,
    },
    slots: {
      id: 'slots', name: '开辟槽位', detail: '在已扩建的甲板区域新增 1 个防御槽位',
      costs: [180, 260, 360, 480, 620, 780, 960, 1180, 1420, 1700], max: MAX_SLOTS,
    },
    power: {
      id: 'power', name: '反应堆扩容', detail: '电力上限 +2 ⚡',
      costs: [160, 340, 560, 820, 1120, 1480, 1900, 2400, 3000], step: POWER_STEP, max: MAX_POWER,
    },
    firepower: {
      id: 'firepower', name: '武器超频科技', detail: '全体炮塔伤害 +10%',
      costs: [140, 290, 540, 920, 1450], perLevel: 0.10, max: TECH_MAX_LEVEL,
    },
    salvage: {
      id: 'salvage', name: '残骸精炼科技', detail: '击杀与波次残骸 +12%',
      costs: [120, 260, 480, 840, 1320], perLevel: 0.12, max: TECH_MAX_LEVEL,
    },
    hull: {
      id: 'hull', name: '钛合金龙骨', detail: '核心最大生命 +60',
      costs: [110, 240, 450, 780, 1240], perLevel: 60, max: TECH_MAX_LEVEL,
    },
  };

  const MODULES = {
    turret: {
      name: '脉冲炮塔',
      detail: '自动攻击',
      powerCost: 2,
      buildScrap: 35,
      upgradeCosts: [50, 100, 185, 340, 620],
      branches: {
        plasma: {
          id: 'plasma',
          name: '等离子速射塔',
          tag: '高频连射 · 电弧弹射',
          color: '#38f0ff',
          summary: '攻速大幅提升，命中后电弧弹射 2 个邻近目标，专克群怪',
          fireIntervalMs: 260,
          damagePerShot: 22,
          range: 205,
          chainTargets: 2,
          chainDamageRatio: 0.55,
          chainRange: 105,
          aoeRadius: 0,
          aoeDamageRatio: 0,
          armorPenBonus: 0,
        },
        heavy: {
          id: 'heavy',
          name: '深海巨炮',
          tag: '重炮慢射 · 范围破甲',
          color: '#ff7b3b',
          summary: '射速大幅降低，单发核爆重击附带大范围溅射与重甲破甲',
          fireIntervalMs: 2200,
          damagePerShot: 195,
          range: 230,
          aoeRadius: 72,
          aoeDamageRatio: 0.7,
          armorPenBonus: 0.45,
          chainTargets: 0,
          chainDamageRatio: 0,
          chainRange: 0,
        },
      },
    },
    sonar: {
      name: '声呐阵列',
      detail: '减速易伤',
      powerCost: 2,
      buildScrap: 30,
      upgradeCosts: [45, 90, 165, 300, 540],
      branches: {
        cryo: {
          id: 'cryo',
          name: '极寒共鸣塔',
          tag: '极致减速 · 周期冰冻',
          color: '#6ce8ff',
          summary: '减速上限跃升至 72%，每 6 秒释放极寒脉冲冻结全场敌群 1.4 秒',
          slow: 0.72,
          vulnerability: 0.22,
          freezeIntervalMs: 6000,
          freezeDurationMs: 1400,
          critBonus: 0,
          critMultiplier: 1,
          rangeBonus: 0,
        },
        beacon: {
          id: 'beacon',
          name: '战术标记台',
          tag: '极限易伤 · 暴击光环',
          color: '#ffc857',
          summary: '敌方易伤飙升至 +55%，赋予全体炮塔 +25% 暴击率与 +35 射程',
          slow: 0.42,
          vulnerability: 0.55,
          critBonus: 0.25,
          critMultiplier: 1.75,
          rangeBonus: 35,
          freezeIntervalMs: 0,
          freezeDurationMs: 0,
        },
      },
    },
    armor: {
      name: '装甲板',
      detail: '加固自修',
      powerCost: 1,
      buildScrap: 25,
      upgradeCosts: [40, 80, 150, 270, 490],
      branches: {
        thorns: {
          id: 'thorns',
          name: '电磁反甲壁垒',
          tag: '重甲减伤 · 高压反伤',
          color: '#b47cff',
          summary: '核心减伤 35%，受击时释放高压电弧反伤并震退近身敌群',
          maxHp: 260,
          regen: 4.5,
          damageReduction: 0.35,
          thornsDamage: 55,
          thornsKnockback: 42,
          shieldMax: 0,
          shieldIntervalMs: 0,
          scrapBonus: 0,
        },
        nano: {
          id: 'nano',
          name: '纳米维修舱',
          tag: '超速自修 · 周期护盾',
          color: '#4ef29b',
          summary: '极速自修，每 12 秒生成 75 点临时护盾并提升 25% 残骸掉落',
          maxHp: 210,
          regen: 9.5,
          damageReduction: 0.12,
          shieldMax: 75,
          shieldIntervalMs: 12000,
          scrapBonus: 0.25,
          thornsDamage: 0,
          thornsKnockback: 0,
        },
      },
    },
  };

  const ENEMIES = {
    small: { name: '发光水母', baseHp: 14, speed: 28, damage: 7, scrap: 8 },
    medium: { name: '装甲蟹', baseHp: 52, speed: 21, damage: 14, scrap: 24 },
    giant: { name: '深渊巨兽', baseHp: 180, speed: 14, damage: 32, scrap: 90 },
    eel: { name: '电鳗潜行者', baseHp: 11, speed: 44, damage: 9, scrap: 12, trait: 'fast' },
    splitter: { name: '分裂母体', baseHp: 68, speed: 19, damage: 16, scrap: 30, trait: 'split', splitCount: 2 },
    aegis: { name: '深海盾卫', baseHp: 85, baseShield: 55, speed: 17, damage: 18, scrap: 38, trait: 'shield' },
  };

  function isValidBranch(type, branch) {
    return typeof branch === 'string' && Object.hasOwn(MODULES, type) && Object.hasOwn(MODULES[type].branches, branch);
  }

  function getModuleBranches(type) {
    return Object.hasOwn(MODULES, type) ? Object.values(MODULES[type].branches) : [];
  }

  function isBranchTaken(loadout, type, branch, excludeSlot = null) {
    if (!Array.isArray(loadout) || !isValidBranch(type, branch)) return false;
    return loadout.some((item, index) => {
      if (!item || (excludeSlot !== null && (index === excludeSlot || item.slot === excludeSlot))) return false;
      return item.type === type && item.level === MAX_LEVEL && item.branch === branch;
    });
  }

  function getBranchAvailability(type, loadout = null, excludeSlot = null) {
    return getModuleBranches(type).map((branchDef) => ({
      ...branchDef,
      taken: isBranchTaken(loadout, type, branchDef.id, excludeSlot),
    }));
  }

  function hasAllBranchesTaken(type, loadout = null, excludeSlot = null) {
    const branches = getBranchAvailability(type, loadout, excludeSlot);
    return branches.length > 0 && branches.every(({ taken }) => taken);
  }

  function needsBranchChoice(moduleEntry) {
    return Boolean(moduleEntry && Object.hasOwn(MODULES, moduleEntry.type) &&
      moduleEntry.level === BRANCH_LEVEL - 1 && !moduleEntry.branch);
  }

  function moduleUpgradeCost(type, currentLevel) {
    if (!Object.hasOwn(MODULES, type) || !Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel >= MAX_LEVEL) {
      return null;
    }
    return MODULES[type].upgradeCosts[currentLevel - 1];
  }

  function moduleInvestedScrap(type, level) {
    if (!Object.hasOwn(MODULES, type)) return 0;
    const def = MODULES[type];
    let total = def.buildScrap;
    for (let lv = 1; lv < Math.min(level, MAX_LEVEL); lv++) {
      total += moduleUpgradeCost(type, lv);
    }
    return total;
  }

  function moduleRefundScrap(type, level) {
    return Math.round(moduleInvestedScrap(type, level) * REFUND_RATE);
  }

  function damagePerSecond(damagePerShot, fireIntervalMs) {
    return Math.round((damagePerShot / (fireIntervalMs / 1000)) * 10) / 10;
  }

  function moduleStats(type, level = 1, branch = null) {
    if (!Object.hasOwn(MODULES, type)) return null;
    if (level === MAX_LEVEL && isValidBranch(type, branch)) {
      const branchDef = MODULES[type].branches[branch];
      const stats = { ...branchDef, branch, branchName: branchDef.name, perk: branchDef.tag };
      if (type === 'turret') stats.dps = damagePerSecond(stats.damagePerShot, stats.fireIntervalMs);
      return stats;
    }

    const lv = Math.max(1, Math.min(BRANCH_LEVEL - 1, Math.floor(level)));
    const base = { color: '#2ee6c9', branch: null, branchName: null };
    if (type === 'turret') {
      const fireIntervalMs = 650 - (lv - 1) * 35;
      const damagePerShot = Math.round((9 + (lv - 1) * 5.5) * 10) / 10;
      return {
        ...base,
        fireIntervalMs,
        damagePerShot,
        dps: damagePerSecond(damagePerShot, fireIntervalMs),
        range: 185 + (lv - 1) * 5,
        aoeRadius: 0,
        aoeDamageRatio: 0,
        chainTargets: 0,
        chainDamageRatio: 0,
        chainRange: 0,
        armorPenBonus: 0,
      };
    }
    if (type === 'sonar') {
      return {
        ...base,
        slow: Math.min(0.55, Math.round((0.20 + (lv - 1) * 0.07) * 100) / 100),
        vulnerability: Math.round(((lv - 1) * 0.05) * 100) / 100,
        freezeIntervalMs: 0,
        freezeDurationMs: 0,
        critBonus: 0,
        critMultiplier: 1,
        rangeBonus: 0,
      };
    }
    return {
      ...base,
      maxHp: 45 + (lv - 1) * 35,
      regen: Math.round((1.2 + (lv - 1) * 0.9) * 10) / 10,
      damageReduction: lv >= 4 ? 0.08 : 0,
      thornsDamage: 0,
      thornsKnockback: 0,
      shieldMax: 0,
      shieldIntervalMs: 0,
      scrapBonus: 0,
    };
  }

  function canUpgradeModule(moduleEntry, scrap, branch = null, loadout = null) {
    if (!moduleEntry || !Object.hasOwn(MODULES, moduleEntry.type) ||
        !Number.isInteger(moduleEntry.level) || moduleEntry.level < 1) {
      return { ok: false, reason: 'invalid_module' };
    }
    const { type, level } = moduleEntry;
    if (level >= MAX_LEVEL) return { ok: false, reason: 'max_level' };
    if (moduleEntry.branch) return { ok: false, reason: 'branch_locked' };
    if (level === BRANCH_LEVEL - 1) {
      const hasLoadout = Array.isArray(loadout);
      const excludeSlot = hasLoadout && Number.isInteger(moduleEntry.slot) ? moduleEntry.slot : null;
      if (hasLoadout && hasAllBranchesTaken(type, loadout, excludeSlot)) {
        return { ok: false, reason: 'all_branches_taken' };
      }
      if (branch === null) return { ok: false, reason: 'branch_required', requiresBranch: true };
      if (!isValidBranch(type, branch)) return { ok: false, reason: 'invalid_branch' };
      if (hasLoadout && isBranchTaken(loadout, type, branch, excludeSlot)) {
        return { ok: false, reason: 'branch_taken', branch };
      }
    } else if (branch !== null) {
      return { ok: false, reason: 'branch_too_early' };
    }

    const cost = moduleUpgradeCost(type, level);
    if (!(scrap >= cost)) return { ok: false, reason: 'no_scrap', cost };
    return { ok: true, cost, nextLevel: level + 1, branch };
  }

  function applyUpgrade(moduleEntry, scrap, branch = null, loadout = null) {
    const result = canUpgradeModule(moduleEntry, scrap, branch, loadout);
    if (!result.ok) return result;

    const { cost, nextLevel, branch: chosenBranch } = result;
    return {
      ok: true,
      module: { ...moduleEntry, level: nextLevel, branch: chosenBranch },
      scrap: scrap - cost,
      cost,
    };
  }

  function getSlotCapacityForTier(baseTier) {
    const tier = Number.isFinite(baseTier) ? Math.floor(baseTier) : 1;
    const clampedTier = Math.min(MAX_BASE_TIER, Math.max(1, tier));
    return RING_SLOT_COUNTS.slice(0, clampedTier).reduce((total, count) => total + count, 0);
  }

  function getMinTierForSlots(slotCount) {
    if (slotCount <= BASE_SLOTS) return 1;
    if (slotCount <= getSlotCapacityForTier(2)) return 2;
    return MAX_BASE_TIER;
  }

  function getOutpostUpgradeCost(state, kind) {
    if (kind === 'base') {
      const tier = state.baseTier ?? 1;
      return tier < MAX_BASE_TIER ? OUTPOST_UPGRADES.base.costs[tier - 1] ?? null : null;
    }
    if (kind === 'slots') {
      const maxSlots = state.maxSlots ?? BASE_SLOTS;
      const index = maxSlots - BASE_SLOTS;
      return maxSlots < MAX_SLOTS ? OUTPOST_UPGRADES.slots.costs[index] ?? null : null;
    }
    if (kind === 'power') {
      const maxPower = state.maxPower ?? BASE_POWER;
      const index = Math.floor((maxPower - BASE_POWER) / POWER_STEP);
      return maxPower < MAX_POWER ? OUTPOST_UPGRADES.power.costs[index] ?? null : null;
    }
    if (Object.hasOwn(DEFAULT_TECH, kind)) {
      const level = state.tech?.[kind] ?? 0;
      return level < TECH_MAX_LEVEL ? OUTPOST_UPGRADES[kind].costs[level] ?? null : null;
    }
    return null;
  }

  function canPurchaseOutpostUpgrade(state, kind) {
    if (!Object.hasOwn(OUTPOST_UPGRADES, kind)) return { ok: false, reason: 'unknown' };
    const cost = getOutpostUpgradeCost(state, kind);
    if (cost === null) return { ok: false, reason: 'maxed' };
    if (kind === 'slots') {
      const tier = state.baseTier ?? 1;
      const capacity = getSlotCapacityForTier(tier);
      const slots = state.maxSlots ?? BASE_SLOTS;
      if (slots >= capacity) return { ok: false, reason: 'need_base_expansion', cost, requiredTier: tier + 1 };
    }
    if (!(state.scrap >= cost)) return { ok: false, reason: 'no_scrap', cost };
    return { ok: true, cost };
  }

  function applyOutpostUpgrade(state, kind) {
    const check = canPurchaseOutpostUpgrade(state, kind);
    if (!check.ok) return check;

    const { cost } = check;
    const next = { ...state, scrap: state.scrap - cost };
    if (kind === 'base') {
      next.baseTier = (state.baseTier ?? 1) + 1;
    } else if (kind === 'slots') {
      const currentSlots = state.maxSlots ?? BASE_SLOTS;
      next.maxSlots = currentSlots + 1;
      next.loadout = Array.from({ length: currentSlots }, (_, slot) => state.loadout?.[slot] ?? null);
      next.loadout.push(null);
    } else if (kind === 'power') {
      next.maxPower = Math.min(MAX_POWER, (state.maxPower ?? BASE_POWER) + POWER_STEP);
    } else {
      next.tech = { ...DEFAULT_TECH, ...state.tech, [kind]: (state.tech?.[kind] ?? 0) + 1 };
    }
    return { ok: true, cost, state: next };
  }

  function computeLoadoutStats(loadout, maxPower = BASE_POWER, baseHp = CORE_HP, tech = null) {
    const hullBonus = (tech?.hull ?? 0) * OUTPOST_UPGRADES.hull.perLevel;
    const firepowerMult = Math.round((1 + (tech?.firepower ?? 0) * OUTPOST_UPGRADES.firepower.perLevel) * 100) / 100;
    const salvageBonus = (tech?.salvage ?? 0) * OUTPOST_UPGRADES.salvage.perLevel;
    let powerUsed = 0;
    let maxHp = baseHp + hullBonus;
    let regen = 0.4; // Base core micro-repair so idle play stabilizes between waves
    let passiveSlow = 0;
    let vulnerability = 0;
    let damageReduction = 0;
    let totalDps = 0;
    let critChance = 0;
    let critMultiplier = 1;
    let rangeBonus = 0;
    let freezeIntervalMs = 0;
    let freezeDurationMs = 0;
    let thornsDamage = 0;
    let thornsKnockback = 0;
    let shieldMax = 0;
    let shieldIntervalMs = 0;
    let scrapBonus = 0;

    for (const item of loadout) {
      if (!item || !Object.hasOwn(MODULES, item.type)) continue;
      const def = MODULES[item.type];
      const stats = moduleStats(item.type, item.level ?? 1, item.branch ?? null);
      powerUsed += def.powerCost;
      if (item.type === 'turret') {
        totalDps += stats.dps;
      } else if (item.type === 'sonar') {
        passiveSlow = Math.max(passiveSlow, stats.slow);
        vulnerability = Math.max(vulnerability, stats.vulnerability);
        critChance = Math.max(critChance, stats.critBonus);
        critMultiplier = Math.max(critMultiplier, stats.critMultiplier);
        rangeBonus = Math.max(rangeBonus, stats.rangeBonus);
        if (stats.freezeIntervalMs > 0 && (freezeIntervalMs === 0 || stats.freezeIntervalMs < freezeIntervalMs)) {
          freezeIntervalMs = stats.freezeIntervalMs;
        }
        freezeDurationMs = Math.max(freezeDurationMs, stats.freezeDurationMs);
      } else if (item.type === 'armor') {
        maxHp += stats.maxHp;
        regen += stats.regen;
        damageReduction += stats.damageReduction;
        thornsDamage += stats.thornsDamage;
        thornsKnockback = Math.max(thornsKnockback, stats.thornsKnockback);
        shieldMax += stats.shieldMax;
        if (stats.shieldIntervalMs > 0 && (shieldIntervalMs === 0 || stats.shieldIntervalMs < shieldIntervalMs)) {
          shieldIntervalMs = stats.shieldIntervalMs;
        }
        scrapBonus += stats.scrapBonus;
      }
    }

    critChance = Math.min(0.5, critChance);
    const critDpsMultiplier = 1 + critChance * (critMultiplier - 1);
    const effectiveDps = Math.round(totalDps * firepowerMult * (1 + vulnerability) * critDpsMultiplier * 10) / 10;
    return {
      powerUsed,
      powerLeft: maxPower - powerUsed,
      maxHp,
      regen: Math.round(regen * 10) / 10,
      passiveSlow,
      vulnerability,
      damageReduction: Math.min(0.65, damageReduction),
      totalDps: effectiveDps,
      firepowerMult,
      critChance,
      critMultiplier,
      rangeBonus,
      freezeIntervalMs,
      freezeDurationMs,
      thornsDamage,
      thornsKnockback,
      shieldMax,
      shieldIntervalMs,
      scrapBonus: Math.round(Math.min(1.2, scrapBonus + salvageBonus) * 100) / 100,
    };
  }

  function canPlaceModule(loadout, { type, slot, scrap, maxSlots = BASE_SLOTS, maxPower = BASE_POWER, originSlot = null }) {
    if (!Object.hasOwn(MODULES, type)) return { ok: false, reason: 'unknown' };
    if (slot == null || slot < 0 || slot >= maxSlots) return { ok: false, reason: 'out_of_bounds' };
    if (slot === originSlot) return { ok: false, reason: 'same_slot' };
    if (loadout[slot]) return { ok: false, reason: 'occupied' };
    if (originSlot !== null) return { ok: true }; // Moving an existing module costs 0 power & 0 scrap
    const def = MODULES[type];
    const stats = computeLoadoutStats(loadout, maxPower);
    if (stats.powerLeft < def.powerCost) return { ok: false, reason: 'no_power' };
    if (scrap < def.buildScrap) return { ok: false, reason: 'no_scrap' };
    return { ok: true };
  }

  function generateWave(waveNumber) {
    const wave = Math.max(1, Math.floor(waveNumber));
    const tier = Math.floor((wave - 1) / 10);
    const isBoss = wave % 10 === 0;
    const isMiniBoss = !isBoss && wave % 5 === 0;
    const hpScale = 1 + (wave - 1) * 0.18 + tier * 0.45;
    const dmgScale = 1 + (wave - 1) * 0.08;
    const scrapScale = 1 + (wave - 1) * 0.14 + tier * 0.25;

    const makeGroup = (kind, count, extraHpMult = 1, extraScrapMult = 1) => {
      const base = ENEMIES[kind];
      return {
        kind,
        count,
        hp: Math.round(base.baseHp * hpScale * extraHpMult),
        speed: base.speed,
        damage: Math.round(base.damage * dmgScale),
        scrap: Math.max(1, Math.round(base.scrap * scrapScale * extraScrapMult)),
      };
    };

    const spawn = [];
    const smallCount = Math.min(18, 5 + Math.floor(wave * 1.1));
    spawn.push(makeGroup('small', smallCount));

    if (wave >= 3) {
      const medCount = Math.min(8, 1 + Math.floor((wave - 2) / 2));
      spawn.push(makeGroup('medium', medCount));
    }
    if (wave >= 4) {
      const eelCount = Math.min(10, 2 + Math.floor((wave - 4) / 2));
      spawn.push(makeGroup('eel', eelCount));
    }
    if (wave >= 6) {
      const splitterCount = Math.min(5, 1 + Math.floor((wave - 6) / 3));
      spawn.push(makeGroup('splitter', splitterCount));
    }
    if (wave >= 8) {
      const aegisCount = Math.min(5, 1 + Math.floor((wave - 8) / 3));
      const shield = Math.round(ENEMIES.aegis.baseShield * hpScale);
      spawn.push({ ...makeGroup('aegis', aegisCount), shield });
    }
    if (isMiniBoss) {
      spawn.push(makeGroup('giant', 1, 1.0, 1.2));
    }
    if (isBoss) {
      const boss = makeGroup('giant', 1, 1.85, 2.5);
      const bossTitle = wave >= 30 ? '深渊主宰' : wave >= 20 ? '午夜巨兽' : '深渊利维坦';
      spawn.push({
        ...boss,
        isBossUnit: true,
        bossTitle,
        shield: Math.round(boss.hp * 0.35),
        bossAbilities: ['summon', 'shield_enrage'],
      });
    }

    const clearBonus = Math.round((18 + wave * 6) * (isBoss ? 2.5 : 1));
    return { wave, isBoss, isMiniBoss, clearBonus, spawn };
  }

  const API = {
    CORE_HP,
    CORE_RADIUS,
    BASE_POWER,
    MAX_POWER,
    POWER_STEP,
    DISTANCE_TO_SLOT,
    BASE_SLOTS,
    RING_SLOT_COUNTS,
    MAX_BASE_TIER,
    MAX_SLOTS,
    TECH_MAX_LEVEL,
    DEFAULT_TECH,
    MAX_LEVEL,
    BRANCH_LEVEL,
    STARTING_SCRAP,
    REFUND_RATE,
    SPEED_OPTIONS,
    SONAR_PULSE,
    OUTPOST_UPGRADES,
    MODULES,
    ENEMIES,
    isValidBranch,
    getModuleBranches,
    isBranchTaken,
    getBranchAvailability,
    hasAllBranchesTaken,
    needsBranchChoice,
    moduleUpgradeCost,
    moduleInvestedScrap,
    moduleRefundScrap,
    moduleStats,
    canUpgradeModule,
    applyUpgrade,
    getSlotCapacityForTier,
    getMinTierForSlots,
    getOutpostUpgradeCost,
    canPurchaseOutpostUpgrade,
    applyOutpostUpgrade,
    computeLoadoutStats,
    canPlaceModule,
    generateWave,
  };

  globalThis.AbyssEngine = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
