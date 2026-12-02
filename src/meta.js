(function () {
  'use strict';

  const META_SAVE_KEY = 'abyss07_meta_v1';
  const META_SCHEMA_VERSION = 1;

  const DIFFICULTY_ORDER = Object.freeze(['standard', 'abyss', 'nightmare']);

  const DIFFICULTIES = Object.freeze({
    standard: Object.freeze({
      id: 'standard',
      name: '标准',
      badge: '1.0× 结晶',
      desc: '标准深海防卫节奏，适合熟悉防线与塔种配合',
      enemyHpMult: 1,
      enemySpeedMult: 1,
      scrapMult: 1,
      crystalMult: 1,
      color: '#3fe0c4',
    }),
    abyss: Object.freeze({
      id: 'abyss',
      name: '深渊',
      badge: '1.5× 结晶',
      desc: '敌军血量 +35%、移速 +12%，深渊结晶收益大幅提升',
      enemyHpMult: 1.35,
      enemySpeedMult: 1.12,
      scrapMult: 1.15,
      crystalMult: 1.5,
      color: '#b47cff',
    }),
    nightmare: Object.freeze({
      id: 'nightmare',
      name: '噩梦',
      badge: '2.2× 结晶',
      desc: '敌军血量 +75%、移速 +22%，极限深海高压挑战',
      enemyHpMult: 1.75,
      enemySpeedMult: 1.22,
      scrapMult: 1.25,
      crystalMult: 2.2,
      color: '#ff5d6c',
    }),
  });

  const TALENT_ORDER = Object.freeze(['startScrap', 'basePower', 'allDamage', 'coreArmor', 'chestReroll']);

  const TALENTS = Object.freeze({
    startScrap: Object.freeze({
      id: 'startScrap',
      name: '先遣残骸',
      icon: '⚙',
      maxLevel: 5,
      costs: Object.freeze([15, 30, 55, 90, 140]),
      perLevel: 45,
      desc: '每级 +45 新局初始残骸',
    }),
    basePower: Object.freeze({
      id: 'basePower',
      name: '深海反应堆',
      icon: '⚡',
      maxLevel: 4,
      costs: Object.freeze([25, 55, 95, 150]),
      perLevel: 1,
      desc: '每级 +1 初始电力上限',
    }),
    allDamage: Object.freeze({
      id: 'allDamage',
      name: '深渊共振',
      icon: '⚔',
      maxLevel: 5,
      costs: Object.freeze([20, 45, 80, 125, 185]),
      perLevel: 0.06,
      desc: '每级 +6% 全防御塔伤害',
    }),
    coreArmor: Object.freeze({
      id: 'coreArmor',
      name: '钛金核壁',
      icon: '🛡',
      maxLevel: 5,
      costs: Object.freeze([15, 35, 65, 105, 160]),
      perLevel: 0.12,
      desc: '每级 +12% 核心生命与自修',
    }),
    chestReroll: Object.freeze({
      id: 'chestReroll',
      name: '补给调度',
      icon: '🎲',
      maxLevel: 3,
      costs: Object.freeze([30, 70, 130]),
      perLevel: 1,
      desc: '每级 +1 通关宝箱免费重抽次数',
    }),
  });

  const VALID_BOSS_IDS = Object.freeze(['leviathan', 'siren', 'colossus', 'overlord']);

  const VALID_ENCOUNTER_IDS = Object.freeze(['small', 'medium', 'giant', 'eel', 'splitter', 'aegis', 'frostbite', 'jammer', 'bulwark', 'phantom', 'insulator', 'boss:leviathan', 'boss:siren', 'boss:colossus', 'boss:overlord']);

  function isValidDifficulty(id) {
    return typeof id === 'string' && Object.hasOwn(DIFFICULTIES, id);
  }

  function getDifficulty(id) {
    return isValidDifficulty(id) ? DIFFICULTIES[id] : DIFFICULTIES.standard;
  }

  function computeStageClearCrystals(stage, difficultyId = 'standard') {
    const safeStage = Math.max(1, Math.floor(Number.isFinite(stage) ? stage : 1));
    const diff = getDifficulty(difficultyId);
    return Math.max(1, Math.round((10 + safeStage * 6) * diff.crystalMult));
  }

  function computeBreachCrystals(wave, kills, difficultyId = 'standard') {
    const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    const safeKills = Math.max(0, Math.floor(Number.isFinite(kills) ? kills : 0));

    if (safeWave < 2 && safeKills < 5) return 0;

    const diff = getDifficulty(difficultyId);
    const base = Math.floor(safeWave * 1.5) + Math.floor(safeKills / 35);
    return Math.max(1, Math.round(base * diff.crystalMult));
  }

  function createDefaultMetaState(now = Date.now()) {
    return {
      version: META_SCHEMA_VERSION,
      updatedAt: now,
      crystals: 0,
      totalCrystalsEarned: 0,
      talents: {
        startScrap: 0,
        basePower: 0,
        allDamage: 0,
        coreArmor: 0,
        chestReroll: 0,
      },
      achievements: {},
      career: {
        bestWave: 1,
        bestWaveByDifficulty: { standard: 1, abyss: 1, nightmare: 1 },
        totalKills: 0,
        bossesDefeated: [],
        encounteredEnemies: [],
        stagesCleared: 0,
        difficultiesCleared: [],
        maxTierReached: 1,
        hasEvolvedLv6: false,
      },
    };
  }

  function clampInteger(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, Math.floor(value)));
  }

  function sanitizeTalentLevels(rawTalents) {
    const talents = {};
    for (const id of TALENT_ORDER) {
      const value = rawTalents && typeof rawTalents === 'object' ? rawTalents[id] : undefined;
      talents[id] = clampInteger(value, 0, TALENTS[id].maxLevel);
    }
    return talents;
  }

  function dedupeFilter(value, allowed) {
    const allowedSet = new Set(allowed);
    const seen = new Set();
    const result = [];

    if (Array.isArray(value)) {
      for (const item of value) {
        if (allowedSet.has(item) && !seen.has(item)) {
          seen.add(item);
          result.push(item);
        }
      }
    }

    return result;
  }

  function sanitizeMetaState(raw, now = Date.now()) {
    const base = createDefaultMetaState(now);
    if (!raw || typeof raw !== 'object') return base;

    const crystals = Math.max(0, Number.isFinite(raw.crystals) ? Math.floor(raw.crystals) : 0);
    const earned = Math.max(0, Number.isFinite(raw.totalCrystalsEarned) ? Math.floor(raw.totalCrystalsEarned) : 0);
    const totalCrystalsEarned = Math.max(crystals, earned);

    const talents = sanitizeTalentLevels(raw.talents);

    const achievements = {};
    if (raw.achievements && typeof raw.achievements === 'object') {
      for (const key of Object.keys(raw.achievements)) {
        if (key === '' || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        const value = raw.achievements[key];
        if (Number.isFinite(value) && value > 0) achievements[key] = Math.floor(value);
      }
    }

    const careerRaw = raw.career && typeof raw.career === 'object' ? raw.career : {};
    const bestWaveByDifficulty = {};
    for (const id of DIFFICULTY_ORDER) {
      const value = careerRaw.bestWaveByDifficulty && typeof careerRaw.bestWaveByDifficulty === 'object'
        ? careerRaw.bestWaveByDifficulty[id]
        : undefined;
      bestWaveByDifficulty[id] = clampInteger(value, 1, Infinity);
    }

    const rawBestWave = clampInteger(careerRaw.bestWave, 1, Infinity);
    const bestWave = Math.max(rawBestWave, ...Object.values(bestWaveByDifficulty));

    const totalKills = Math.max(0, Number.isFinite(careerRaw.totalKills) ? Math.floor(careerRaw.totalKills) : 0);
    const bossesDefeated = dedupeFilter(careerRaw.bossesDefeated, VALID_BOSS_IDS);
    const encounteredEnemies = dedupeFilter(careerRaw.encounteredEnemies, VALID_ENCOUNTER_IDS);
    const stagesCleared = Math.max(0, Number.isFinite(careerRaw.stagesCleared) ? Math.floor(careerRaw.stagesCleared) : 0);
    const difficultiesCleared = dedupeFilter(careerRaw.difficultiesCleared, DIFFICULTY_ORDER);
    const maxTierReached = clampInteger(careerRaw.maxTierReached, 1, 3);
    const hasEvolvedLv6 = Boolean(careerRaw.hasEvolvedLv6);
    const updatedAt = Number.isFinite(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : now;

    return {
      version: META_SCHEMA_VERSION,
      updatedAt,
      crystals,
      totalCrystalsEarned,
      talents,
      achievements,
      career: {
        bestWave,
        bestWaveByDifficulty,
        totalKills,
        bossesDefeated,
        encounteredEnemies,
        stagesCleared,
        difficultiesCleared,
        maxTierReached,
        hasEvolvedLv6,
      },
    };
  }

  function loadMetaState(storage = globalThis.localStorage, now = Date.now()) {
    try {
      const rawText = storage?.getItem(META_SAVE_KEY);
      if (!rawText) return { found: false, state: createDefaultMetaState(now) };
      const parsed = JSON.parse(rawText);
      return { found: true, state: sanitizeMetaState(parsed, now) };
    } catch {
      return { found: false, state: createDefaultMetaState(now) };
    }
  }

  function saveMetaState(metaState, storage = globalThis.localStorage, now = Date.now()) {
    const clean = sanitizeMetaState({ ...metaState, updatedAt: now }, now);
    try {
      storage?.setItem(META_SAVE_KEY, JSON.stringify(clean));
      return { ok: true, state: clean };
    } catch (error) {
      return { ok: false, error: error?.message || 'storage_failed', state: clean };
    }
  }

  function getTalentCost(talentId, currentLevel) {
    if (typeof talentId !== 'string' || !Object.hasOwn(TALENTS, talentId)) return null;
    if (!Number.isInteger(currentLevel)) return null;
    if (currentLevel < 0 || currentLevel >= TALENTS[talentId].maxLevel) return null;
    return TALENTS[talentId].costs[currentLevel];
  }

  function talentLevel(metaState, talentId) {
    const value = metaState && metaState.talents && typeof metaState.talents === 'object'
      ? metaState.talents[talentId]
      : undefined;
    return clampInteger(value, 0, TALENTS[talentId].maxLevel);
  }

  function crystalBalance(metaState) {
    return metaState && Number.isFinite(metaState.crystals) ? Math.max(0, Math.floor(metaState.crystals)) : 0;
  }

  function canUpgradeTalent(metaState, talentId) {
    if (typeof talentId !== 'string' || !Object.hasOwn(TALENTS, talentId)) {
      return { ok: false, reason: 'unknown_talent' };
    }

    const currentLevel = talentLevel(metaState, talentId);
    const maxLevel = TALENTS[talentId].maxLevel;

    if (currentLevel >= maxLevel) return { ok: false, reason: 'max_level' };

    const cost = TALENTS[talentId].costs[currentLevel];
    if (crystalBalance(metaState) < cost) return { ok: false, reason: 'insufficient_crystals' };

    return { ok: true, cost, nextLevel: currentLevel + 1 };
  }

  function upgradeTalent(metaState, talentId, now = Date.now()) {
    const clean = sanitizeMetaState(metaState, now);
    const check = canUpgradeTalent(clean, talentId);

    if (!check.ok) {
      return { ok: false, reason: check.reason, state: clean };
    }

    const next = {
      ...clean,
      updatedAt: now,
      crystals: clean.crystals - check.cost,
      talents: { ...clean.talents, [talentId]: check.nextLevel },
    };

    return { ok: true, talentId, cost: check.cost, level: check.nextLevel, state: next };
  }

  function grantCrystals(metaState, amount, now = Date.now()) {
    const clean = sanitizeMetaState(metaState, now);
    const gained = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));

    const next = {
      ...clean,
      updatedAt: now,
      crystals: clean.crystals + gained,
      totalCrystalsEarned: clean.totalCrystalsEarned + gained,
    };

    return { ok: gained > 0, gained, state: next };
  }

  function computeTalentBonuses(talents) {
    const lvl = sanitizeTalentLevels(talents);

    return {
      startScrapBonus: lvl.startScrap * 45,
      basePowerBonus: lvl.basePower * 1,
      damageMult: Number((1 + lvl.allDamage * 0.06).toFixed(4)),
      coreHpMult: Number((1 + lvl.coreArmor * 0.12).toFixed(4)),
      coreRegenMult: Number((1 + lvl.coreArmor * 0.12).toFixed(4)),
      chestRerolls: lvl.chestReroll,
    };
  }

  function markEnemyEncountered(metaState, enemyKey, now = Date.now()) {
    const clean = sanitizeMetaState(metaState, now);

    if (!VALID_ENCOUNTER_IDS.includes(enemyKey)) {
      return { ok: false, isNew: false, state: clean };
    }

    if (clean.career.encounteredEnemies.includes(enemyKey)) {
      return { ok: true, isNew: false, state: clean };
    }

    return {
      ok: true,
      isNew: true,
      state: {
        ...clean,
        updatedAt: now,
        career: {
          ...clean.career,
          encounteredEnemies: [...clean.career.encounteredEnemies, enemyKey],
        },
      },
    };
  }

  const API = {
    META_SAVE_KEY,
    META_SCHEMA_VERSION,
    DIFFICULTY_ORDER,
    DIFFICULTIES,
    TALENT_ORDER,
    TALENTS,
    VALID_BOSS_IDS,
    VALID_ENCOUNTER_IDS,
    isValidDifficulty,
    getDifficulty,
    computeStageClearCrystals,
    computeBreachCrystals,
    createDefaultMetaState,
    sanitizeMetaState,
    loadMetaState,
    saveMetaState,
    getTalentCost,
    canUpgradeTalent,
    upgradeTalent,
    grantCrystals,
    computeTalentBonuses,
    markEnemyEncountered,
  };

  globalThis.AbyssMeta = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
