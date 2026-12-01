(function () {
  'use strict';

  const WAVES_PER_STAGE = 10;

  function getStageNumber(wave) {
    const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    return Math.floor((safeWave - 1) / WAVES_PER_STAGE) + 1;
  }

  function getWaveInStage(wave) {
    const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    return ((safeWave - 1) % WAVES_PER_STAGE) + 1;
  }

  function isStageClearWave(wave) {
    return Number.isInteger(wave) && wave >= WAVES_PER_STAGE && wave % WAVES_PER_STAGE === 0;
  }

  function getLockedPool(allPool, unlockedModules) {
    if (!Array.isArray(allPool)) return [];

    const unlockedSet = new Set(Array.isArray(unlockedModules) ? unlockedModules : []);
    const seen = new Set();
    const locked = [];

    for (const id of allPool) {
      if (!unlockedSet.has(id) && !seen.has(id)) {
        seen.add(id);
        locked.push(id);
      }
    }

    return locked;
  }

  function drawChestChoices(allPool, unlockedModules, count = 2, rng = Math.random) {
    const pool = getLockedPool(allPool, unlockedModules);
    const safeCount = Number.isFinite(count) ? count : 2;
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

  function applyChestChoice(unlockedModules, choices, pickedId) {
    if (!Array.isArray(choices) || !choices.includes(pickedId)) {
      return { ok: false, reason: 'not_in_choices' };
    }

    const base = Array.isArray(unlockedModules) ? unlockedModules : [];

    if (base.includes(pickedId)) {
      return { ok: false, reason: 'already_unlocked' };
    }

    return { ok: true, pickedId, unlockedModules: [...base, pickedId] };
  }

  const API = {
    WAVES_PER_STAGE,
    getStageNumber,
    getWaveInStage,
    isStageClearWave,
    getLockedPool,
    drawChestChoices,
    applyChestChoice,
  };

  globalThis.AbyssChest = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
