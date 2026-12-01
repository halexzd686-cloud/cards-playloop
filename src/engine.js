(function () {
  'use strict';

  const CORE_HP = 100;
  const CORE_RADIUS = 36;
  const POWER = 6;
  const DISTANCE_TO_SLOT = 96;
  const SLOT_COUNT = 3;
  const REPLAY_HOURS = 8;
  const STAGES = { hook: 3000, deploy: 20000, replay: 10000, battle: 30000 };
  const SONAR_PULSE = { durationMs: 3000, slow: 0.60 };

  const MODULES = {
    armor: { cost: 2, maxHp: 40, heal: 20, upgrade: { cost: 1, maxHp: 20 } },
    turret: { cost: 3, dps: 12, range: 160, upgrade: { cost: 1, dps: 6 } },
    sonar: { cost: 2, slow: 0.25, upgrade: { cost: 1, slow: 0.35 } },
  };

  const ENEMIES = {
    small: { speed: 28, hp: 10, damage: 8 },
    medium: { speed: 22, hp: 40, damage: 15 },
    giant: { speed: 14, hp: 120, damage: 40 },
  };
  const damageByKind = Object.fromEntries(
    Object.entries(ENEMIES).map(([kind, { damage }]) => [kind, damage]),
  );
  const WAVES = [
    { n: 1, atMs: 0, spawn: [{ kind: 'small', count: 8 }], dmg: damageByKind },
    { n: 2, atMs: 10000, spawn: [{ kind: 'small', count: 10 }, { kind: 'medium', count: 1 }], dmg: damageByKind },
    { n: 3, atMs: 20000, spawn: [{ kind: 'giant', count: 1 }, { kind: 'small', count: 6 }], dmg: damageByKind },
  ];

  function deployCost(list) {
    return list.reduce((sum, { type, upgraded }) => {
      const module = MODULES[type];
      return sum + module.cost + (upgraded ? module.upgrade.cost : 0);
    }, 0);
  }

  function canDeploy(power, list) {
    const occupied = new Set();
    for (const { type, slot } of list) {
      if (!Object.hasOwn(MODULES, type)) return { ok: false, reason: 'unknown' };
      if (slot == null) continue;
      if (occupied.has(slot)) return { ok: false, reason: 'occupied' };
      occupied.add(slot);
    }
    if (deployCost(list) > power) return { ok: false, reason: 'no_power' };
    return { ok: true };
  }

  function waveDamage(waveIndex) {
    const wave = WAVES[waveIndex];
    return wave.spawn.reduce((damage, { kind, count }) => damage + wave.dmg[kind] * count, 0);
  }

  function computeCollected({ kills, powerLeft }) {
    return kills * 30 + powerLeft * 100;
  }

  function judgePromise(hook, { held, hpLeft, collected, giantKilled }) {
    switch (hook) {
      case 'fear':
        if (!held) return { kept: true, reason: '核心失守' };
        if (hpLeft < 60) return { kept: true, reason: '核心低于 60 完整度' };
        return { kept: false, reason: '核心守住，完整度达到 60' };
      case 'gain':
        return collected >= 2400
          ? { kept: true, reason: '采集量达到 2400' }
          : { kept: false, reason: '采集量低于 2400' };
      case 'curious':
        return giantKilled
          ? { kept: true, reason: '巨型生物已击杀' }
          : { kept: false, reason: '巨型生物未被击杀' };
      default:
        throw new RangeError(`Unknown hook: ${hook}`);
    }
  }

  const API = {
    CORE_HP, CORE_RADIUS, POWER, MODULES, WAVES, ENEMIES, STAGES, SONAR_PULSE,
    DISTANCE_TO_SLOT, SLOT_COUNT, REPLAY_HOURS,
    deployCost, canDeploy, waveDamage, computeCollected, judgePromise,
  };
  globalThis.PlayloopEngine = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
