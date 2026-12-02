(function () {
  'use strict';

  const engine = typeof module !== 'undefined' && typeof require === 'function'
    ? require('./engine.js')
    : globalThis.AbyssEngine;

  const SAVE_KEY = 'abyss07_idle_save_v1';
  const SCHEMA_VERSION = 7;
  const VALID_DIFFICULTIES = Object.freeze(['standard', 'abyss', 'nightmare']);

  function createDefaultState(now = Date.now()) {
    return {
      version: SCHEMA_VERSION,
      savedAt: now,
      difficulty: 'standard',
      scrap: engine.STARTING_SCRAP,
      wave: 1,
      bestWave: 1,
      totalKills: 0,
      baseTier: 1,
      maxSlots: engine.BASE_SLOTS,
      maxPower: engine.BASE_POWER,
      tech: { ...engine.DEFAULT_TECH },
      speed: 1,
      hp: engine.CORE_HP,
      loadout: Array(engine.BASE_SLOTS).fill(null),
      unlockedModules: [...engine.BASE_UNLOCKED_MODULES],
      pendingChest: null,
      expedition: null,
    };
  }

  function clampInteger(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, Math.floor(value)));
  }

  function sanitizeState(raw, now = Date.now()) {
    const base = createDefaultState(now);
    if (!raw || typeof raw !== 'object') return base;

    const difficulty = VALID_DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : base.difficulty;
    const maxSlots = clampInteger(raw.maxSlots, engine.BASE_SLOTS, engine.MAX_SLOTS);
    const minTier = engine.getMinTierForSlots(maxSlots);
    const baseTier = Number.isInteger(raw.baseTier) && raw.baseTier >= 1 && raw.baseTier <= engine.MAX_BASE_TIER
      ? Math.max(minTier, raw.baseTier)
      : minTier;
    const maxPower = clampInteger(raw.maxPower, engine.BASE_POWER, engine.MAX_POWER);
    const tech = {
      firepower: clampInteger(raw.tech?.firepower, 0, engine.TECH_MAX_LEVEL),
      salvage: clampInteger(raw.tech?.salvage, 0, engine.TECH_MAX_LEVEL),
      hull: clampInteger(raw.tech?.hull, 0, engine.TECH_MAX_LEVEL),
    };

    const unlockedModules = new Set(base.unlockedModules);
    if (Array.isArray(raw.unlockedModules)) {
      for (const type of raw.unlockedModules) {
        if (typeof type === 'string' && Object.hasOwn(engine.MODULES, type)) unlockedModules.add(type);
      }
    }

    const loadout = Array(maxSlots).fill(null);
    if (Array.isArray(raw.loadout)) {
      const seenBranches = new Set();
      for (let i = 0; i < Math.min(maxSlots, raw.loadout.length); i++) {
        const entry = raw.loadout[i];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.type !== 'string' || !Object.hasOwn(engine.MODULES, entry.type)) continue;
        let level = Number.isInteger(entry.level) ? Math.max(1, entry.level) : 1;
        let branch = null;
        if (level === engine.MAX_LEVEL && engine.isValidBranch(entry.type, entry.branch)) {
          const key = `${entry.type}:${entry.branch}`;
          if (seenBranches.has(key)) {
            level = engine.BRANCH_LEVEL - 1;
          } else {
            seenBranches.add(key);
            branch = entry.branch;
          }
        } else if (level >= engine.MAX_LEVEL) {
          level = engine.BRANCH_LEVEL - 1;
        }
        const priority = engine.isValidPriority(entry.priority) ? entry.priority : 'nearest';
        const totalDamage = Number.isFinite(entry.totalDamage) && entry.totalDamage >= 0 ? Math.round(entry.totalDamage) : 0;
        const kills = Number.isInteger(entry.kills) && entry.kills >= 0 ? entry.kills : 0;
        loadout[i] = { type: entry.type, slot: i, level, branch, priority, totalDamage, kills };
        unlockedModules.add(entry.type);
      }
    }

    let pendingChest = null;
    const chest = raw.pendingChest;
    if (chest && typeof chest === 'object' && !Array.isArray(chest) &&
        Number.isInteger(chest.stage) && chest.stage >= 1 && Array.isArray(chest.choices)) {
      const choices = [...new Set(chest.choices.filter((type) =>
        engine.CHEST_POOL_MODULES.includes(type) && !unlockedModules.has(type)
      ))];
      if (choices.length >= 1 && choices.length <= 2) {
        pendingChest = { stage: chest.stage, choices, rerollsLeft: clampInteger(chest.rerollsLeft, 0, 5) };
      }
    }

    let expedition = null;
    const snapshot = raw.expedition;
    if (snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) &&
        Number.isInteger(snapshot.act) && snapshot.act >= 1 && snapshot.act <= 4 &&
        Array.isArray(snapshot.map?.nodes)) {
      expedition = {
        act: snapshot.act,
        map: snapshot.map,
        currentNodeId: typeof snapshot.currentNodeId === 'string' ? snapshot.currentNodeId : null,
        completedNodes: Array.isArray(snapshot.completedNodes) ? [...snapshot.completedNodes] : [],
        activeNodeId: typeof snapshot.activeNodeId === 'string' ? snapshot.activeNodeId : null,
        relics: Array.isArray(snapshot.relics) ? [...snapshot.relics] : [],
        seenEvents: Array.isArray(snapshot.seenEvents) ? [...snapshot.seenEvents] : [],
        victory: snapshot.victory === true,
      };
    }

    const stats = engine.computeLoadoutStats(loadout, maxPower, engine.CORE_HP, tech);
    const wave = Number.isInteger(raw.wave) && raw.wave >= 1 ? raw.wave : 1;
    const bestWave = Number.isInteger(raw.bestWave) && raw.bestWave >= wave ? raw.bestWave : wave;
    const scrap = Number.isFinite(raw.scrap) && raw.scrap >= 0 ? Math.floor(raw.scrap) : base.scrap;
    const totalKills = Number.isInteger(raw.totalKills) && raw.totalKills >= 0 ? raw.totalKills : 0;
    const speed = engine.SPEED_OPTIONS.includes(raw.speed) ? raw.speed : 1;
    const hp = Number.isFinite(raw.hp) && raw.hp > 0 ? Math.min(stats.maxHp, raw.hp) : stats.maxHp;
    const savedAt = Number.isFinite(raw.savedAt) && raw.savedAt > 0 ? raw.savedAt : now;

    return {
      version: SCHEMA_VERSION,
      savedAt,
      difficulty,
      scrap,
      wave,
      bestWave,
      totalKills,
      baseTier,
      maxSlots,
      maxPower,
      tech,
      speed,
      hp,
      loadout,
      unlockedModules: [...unlockedModules],
      pendingChest,
      expedition,
    };
  }

  function saveState(state, storage = globalThis.localStorage, now = Date.now()) {
    const clean = sanitizeState({ ...state, savedAt: now }, now);
    try {
      storage?.setItem(SAVE_KEY, JSON.stringify(clean));
      return { ok: true, state: clean };
    } catch (error) {
      return { ok: false, error: error?.message || 'storage_failed', state: clean };
    }
  }

  function loadState(storage = globalThis.localStorage, now = Date.now()) {
    try {
      const rawText = storage?.getItem(SAVE_KEY);
      if (!rawText) return { found: false, state: createDefaultState(now) };
      const parsed = JSON.parse(rawText);
      return { found: true, state: sanitizeState(parsed, now) };
    } catch {
      return { found: false, state: createDefaultState(now) };
    }
  }

  function clearState(storage = globalThis.localStorage) {
    try {
      storage?.removeItem(SAVE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  function exportSaveJson(state) {
    return JSON.stringify(sanitizeState(state), null, 2);
  }

  const API = {
    SAVE_KEY,
    SCHEMA_VERSION,
    createDefaultState,
    sanitizeState,
    saveState,
    loadState,
    clearState,
    exportSaveJson,
  };

  globalThis.AbyssStorage = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
