(function () {
  'use strict';

  const ZONES = Object.freeze([
    Object.freeze({
      id: 'shallow',
      name: '浅海前哨',
      depth: '200m',
      minWave: 1,
      maxWave: 10,
      accent: '#3fe0c4',
      tint: 'rgba(6, 26, 38, 0.25)',
      modifierLabel: '标准海域 · 无异常词条',
      enemyHpMult: 1,
      enemySpeedMult: 1,
      scrapMult: 1,
    }),
    Object.freeze({
      id: 'twilight',
      name: '暮光暗流',
      depth: '1000m',
      minWave: 11,
      maxWave: 20,
      accent: '#5aa9ff',
      tint: 'rgba(10, 24, 64, 0.42)',
      modifierLabel: '暗流涌动 · 敌速 +12% · 残骸 +15%',
      enemyHpMult: 1.08,
      enemySpeedMult: 1.12,
      scrapMult: 1.15,
    }),
    Object.freeze({
      id: 'midnight',
      name: '午夜高压带',
      depth: '3000m',
      minWave: 21,
      maxWave: 30,
      accent: '#b47cff',
      tint: 'rgba(30, 12, 56, 0.48)',
      modifierLabel: '深海高压 · 敌血 +20% · 残骸 +30%',
      enemyHpMult: 1.2,
      enemySpeedMult: 1.15,
      scrapMult: 1.3,
    }),
    Object.freeze({
      id: 'abyss',
      name: '深渊海沟',
      depth: '6000m',
      minWave: 31,
      maxWave: Infinity,
      accent: '#ff6b4a',
      tint: 'rgba(44, 10, 18, 0.50)',
      modifierLabel: '终极深渊 · 敌血 +35% · 敌速 +20% · 残骸 +50%',
      enemyHpMult: 1.35,
      enemySpeedMult: 1.2,
      scrapMult: 1.5,
    }),
  ]);

  const SKILLS = Object.freeze({
    sonar: Object.freeze({
      id: 'sonar',
      name: '声呐脉冲',
      key: '1',
      cooldownMs: 14000,
      durationMs: 4000,
      slow: 0.65,
      description: '全图减速 65%，持续 4 秒',
    }),
    orbital: Object.freeze({
      id: 'orbital',
      name: '轨道轰炸',
      key: '2',
      cooldownMs: 28000,
      durationMs: 0,
      description: '全图离子打击，重创所有敌军',
    }),
    overdrive: Object.freeze({
      id: 'overdrive',
      name: '超载协议',
      key: '3',
      cooldownMs: 24000,
      durationMs: 6000,
      fireRateMult: 2,
      description: '全体炮塔射速翻倍，持续 6 秒',
    }),
  });

  function getZoneForWave(wave) {
    const w = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));

    for (const zone of ZONES) {
      if (w >= zone.minWave && w <= zone.maxWave) return zone;
    }

    return ZONES[ZONES.length - 1];
  }

  function isZoneTransition(prevWave, nextWave) {
    const prevZone = getZoneForWave(prevWave);
    const nextZone = getZoneForWave(nextWave);

    if (nextWave > prevWave && prevZone.id !== nextZone.id) return nextZone;
    return null;
  }

  function computeOrbitalDamage({ maxHp, isBoss = false, wave = 1 }) {
    const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
    const safeMaxHp = Math.max(1, Number.isFinite(maxHp) ? maxHp : 1);

    if (isBoss) {
      return Math.max(1, Math.round(safeMaxHp * 0.22 + 90 + safeWave * 16));
    }

    return Math.max(1, Math.round(safeMaxHp * 0.42 + 120 + safeWave * 24));
  }

  function createSkillManager() {
    const activeUntil = {};
    const cooldownUntil = {};

    function reset() {
      for (const id of Object.keys(SKILLS)) {
        activeUntil[id] = -Infinity;
        cooldownUntil[id] = -Infinity;
      }
    }

    reset();

    function canUse(id, simTimeMs) {
      return Object.hasOwn(SKILLS, id) && simTimeMs >= cooldownUntil[id];
    }

    function trigger(id, simTimeMs) {
      if (!canUse(id, simTimeMs)) {
        return {
          ok: false,
          reason: Object.hasOwn(SKILLS, id) ? 'cooldown' : 'unknown',
        };
      }

      const skill = SKILLS[id];
      activeUntil[id] = skill.durationMs > 0 ? simTimeMs + skill.durationMs : -Infinity;
      cooldownUntil[id] = simTimeMs + skill.cooldownMs;

      return {
        ok: true,
        skill,
        activeUntil: activeUntil[id],
        cooldownUntil: cooldownUntil[id],
      };
    }

    function getStatus(id, simTimeMs) {
      if (!Object.hasOwn(SKILLS, id)) return null;

      const activeLeftMs = Math.max(0, (activeUntil[id] ?? -Infinity) - simTimeMs);
      const cooldownLeftMs = Math.max(0, (cooldownUntil[id] ?? -Infinity) - simTimeMs);

      return {
        id,
        ready: cooldownLeftMs <= 0,
        active: activeLeftMs > 0,
        activeLeftMs,
        cooldownLeftMs,
      };
    }

    function isSonarActive(simTimeMs) {
      return getStatus('sonar', simTimeMs).active;
    }

    function isOverdriveActive(simTimeMs) {
      return getStatus('overdrive', simTimeMs).active;
    }

    return {
      canUse,
      trigger,
      getStatus,
      isSonarActive,
      isOverdriveActive,
      reset,
    };
  }

  const API = { ZONES, SKILLS, getZoneForWave, isZoneTransition, computeOrbitalDamage, createSkillManager };

  globalThis.AbyssZones = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
