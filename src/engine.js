(function () {
  'use strict';

  const CORE_HP = 120;
  const CORE_RADIUS = 36;
  const BASE_POWER = 6;
  const DISTANCE_TO_SLOT = 96;
  const BASE_SLOTS = 3;
  const MAX_LEVEL = 10;
  const STARTING_SCRAP = 60;
  const REFUND_RATE = 0.7;
  const SPEED_OPTIONS = [1, 2, 4];
  const SONAR_PULSE = { durationMs: 4000, cooldownMs: 14000, slow: 0.65 };

  const MODULES = {
    turret: {
      name: '脉冲炮塔',
      detail: '自动攻击',
      powerCost: 2,
      buildScrap: 30,
      upgradeBase: 25,
      upgradeGrowth: 1.48,
      baseDps: 14,
      dpsPerLevel: 7,
      range: 185,
      tier5: '双联穿甲 · 伤害 +40%',
      tier10: '过载光束 · 伤害 +80%',
    },
    sonar: {
      name: '声呐阵列',
      detail: '减速易伤',
      powerCost: 2,
      buildScrap: 25,
      upgradeBase: 20,
      upgradeGrowth: 1.45,
      baseSlow: 0.22,
      slowPerLevel: 0.04,
      maxSlow: 0.65,
      tier5: '深海回响 · 敌方易伤 +20%',
      tier10: '共振压制 · 敌方易伤 +45%',
    },
    armor: {
      name: '装甲板',
      detail: '加固自修',
      powerCost: 1,
      buildScrap: 20,
      upgradeBase: 20,
      upgradeGrowth: 1.42,
      baseMaxHp: 45,
      maxHpPerLevel: 25,
      baseRegen: 1.2,
      regenPerLevel: 0.8,
      tier5: '纳米修复 · 自修速度翻倍',
      tier10: '深渊壁垒 · 受到伤害 -20%',
    },
  };

  const ENEMIES = {
    small: { name: '发光水母', baseHp: 14, speed: 28, damage: 7, scrap: 8 },
    medium: { name: '装甲蟹', baseHp: 52, speed: 21, damage: 14, scrap: 24 },
    giant: { name: '深渊巨兽', baseHp: 180, speed: 14, damage: 32, scrap: 90 },
  };

  function moduleUpgradeCost(type, currentLevel) {
    const def = MODULES[type];
    if (!def || currentLevel < 1 || currentLevel >= MAX_LEVEL) return null;
    return Math.round(def.upgradeBase * Math.pow(def.upgradeGrowth, currentLevel - 1));
  }

  function moduleInvestedScrap(type, level) {
    const def = MODULES[type];
    if (!def) return 0;
    let total = def.buildScrap;
    for (let lv = 1; lv < Math.min(level, MAX_LEVEL); lv++) {
      total += moduleUpgradeCost(type, lv);
    }
    return total;
  }

  function moduleRefundScrap(type, level) {
    return Math.round(moduleInvestedScrap(type, level) * REFUND_RATE);
  }

  function moduleStats(type, level = 1) {
    const def = MODULES[type];
    if (!def) return null;
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
    if (type === 'turret') {
      const mult = lv >= 10 ? 1.8 : lv >= 5 ? 1.4 : 1;
      const dps = Math.round((def.baseDps + (lv - 1) * def.dpsPerLevel) * mult * 10) / 10;
      const perk = lv >= 10 ? def.tier10 : lv >= 5 ? def.tier5 : null;
      return { dps, range: def.range + (lv >= 5 ? 15 : 0), perk };
    }
    if (type === 'sonar') {
      const slow = Math.min(def.maxSlow, Math.round((def.baseSlow + (lv - 1) * def.slowPerLevel) * 100) / 100);
      const vulnerability = lv >= 10 ? 0.45 : lv >= 5 ? 0.2 : 0;
      const perk = lv >= 10 ? def.tier10 : lv >= 5 ? def.tier5 : null;
      return { slow, vulnerability, perk };
    }
    if (type === 'armor') {
      const maxHp = def.baseMaxHp + (lv - 1) * def.maxHpPerLevel;
      const regenMult = lv >= 5 ? 2 : 1;
      const regen = Math.round((def.baseRegen + (lv - 1) * def.regenPerLevel) * regenMult * 10) / 10;
      const damageReduction = lv >= 10 ? 0.2 : 0;
      const perk = lv >= 10 ? def.tier10 : lv >= 5 ? def.tier5 : null;
      return { maxHp, regen, damageReduction, perk };
    }
    return null;
  }

  function computeLoadoutStats(loadout, maxPower = BASE_POWER, baseHp = CORE_HP) {
    let powerUsed = 0;
    let maxHp = baseHp;
    let regen = 0.4; // Base core micro-repair so idle play stabilizes between waves
    let passiveSlow = 0;
    let vulnerability = 0;
    let damageReduction = 0;
    let totalDps = 0;

    for (const item of loadout) {
      if (!item || !Object.hasOwn(MODULES, item.type)) continue;
      const def = MODULES[item.type];
      const stats = moduleStats(item.type, item.level ?? 1);
      powerUsed += def.powerCost;
      if (item.type === 'turret') {
        totalDps += stats.dps;
      } else if (item.type === 'sonar') {
        passiveSlow = Math.max(passiveSlow, stats.slow);
        vulnerability = Math.max(vulnerability, stats.vulnerability);
      } else if (item.type === 'armor') {
        maxHp += stats.maxHp;
        regen += stats.regen;
        damageReduction = Math.min(0.5, damageReduction + stats.damageReduction);
      }
    }

    const effectiveDps = Math.round(totalDps * (1 + vulnerability) * 10) / 10;
    return {
      powerUsed,
      powerLeft: maxPower - powerUsed,
      maxHp,
      regen: Math.round(regen * 10) / 10,
      passiveSlow,
      vulnerability,
      damageReduction,
      totalDps: effectiveDps,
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
    if (isMiniBoss) {
      spawn.push(makeGroup('giant', 1, 1.0, 1.2));
    }
    if (isBoss) {
      spawn.push(makeGroup('giant', 1, 1.85, 2.5));
    }

    const clearBonus = Math.round((18 + wave * 6) * (isBoss ? 2.5 : 1));
    return { wave, isBoss, isMiniBoss, clearBonus, spawn };
  }

  const API = {
    CORE_HP,
    CORE_RADIUS,
    BASE_POWER,
    DISTANCE_TO_SLOT,
    BASE_SLOTS,
    MAX_LEVEL,
    STARTING_SCRAP,
    REFUND_RATE,
    SPEED_OPTIONS,
    SONAR_PULSE,
    MODULES,
    ENEMIES,
    moduleUpgradeCost,
    moduleInvestedScrap,
    moduleRefundScrap,
    moduleStats,
    computeLoadoutStats,
    canPlaceModule,
    generateWave,
  };

  globalThis.AbyssEngine = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
