(function () {
  'use strict';

  const engine = typeof module !== 'undefined' && typeof require === 'function'
    ? require('./engine.js')
    : globalThis.AbyssEngine;

  const MIN_OFFLINE_SECONDS = 15;
  const MAX_OFFLINE_SECONDS = 8 * 3600;
  const OFFLINE_EFFICIENCY = 0.65;

  function computeOfflineReport({ elapsedMs, wave = 1, totalDps = 0 }) {
    const rawSec = Math.max(0, Math.floor((elapsedMs || 0) / 1000));
    const elapsedSec = Math.min(MAX_OFFLINE_SECONDS, rawSec);
    if (elapsedSec < MIN_OFFLINE_SECONDS || totalDps <= 0) {
      return {
        eligible: false,
        elapsedSec,
        kills: 0,
        scrap: 0,
        wavesSimulated: 0,
        efficiency: OFFLINE_EFFICIENCY,
      };
    }

    const waveDef = engine.generateWave(wave);
    let totalWaveHp = 0;
    let totalWaveScrap = waveDef.clearBonus;
    let totalWaveCount = 0;
    for (const group of waveDef.spawn) {
      totalWaveHp += group.hp * group.count;
      totalWaveScrap += group.scrap * group.count;
      totalWaveCount += group.count;
    }

    const avgEnemyHp = Math.max(1, totalWaveHp / Math.max(1, totalWaveCount));
    const avgScrapPerKill = totalWaveScrap / Math.max(1, totalWaveCount);
    const effectiveDps = totalDps * OFFLINE_EFFICIENCY;
    const kills = Math.max(1, Math.floor((effectiveDps * elapsedSec) / avgEnemyHp));
    const scrap = Math.max(1, Math.round(kills * avgScrapPerKill));
    const wavesSimulated = Math.max(1, Math.floor(kills / Math.max(1, totalWaveCount)));

    return {
      eligible: true,
      elapsedSec,
      kills,
      scrap,
      wavesSimulated,
      efficiency: OFFLINE_EFFICIENCY,
    };
  }

  function formatDuration(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    if (hours > 0) return `${hours} 小时 ${minutes} 分`;
    if (minutes > 0) return `${minutes} 分 ${rem} 秒`;
    return `${rem} 秒`;
  }

  const API = {
    MIN_OFFLINE_SECONDS,
    MAX_OFFLINE_SECONDS,
    OFFLINE_EFFICIENCY,
    computeOfflineReport,
    formatDuration,
  };

  globalThis.AbyssProgression = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
