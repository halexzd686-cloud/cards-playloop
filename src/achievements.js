(function () {
  'use strict';

  const ACHIEVEMENTS = Object.freeze({
    first_evolve: Object.freeze({
      id: 'first_evolve', name: '终极形态', icon: '⚡',
      desc: '首次将任意防御塔进化至 Lv.6 分支', reward: 15, category: 'build',
    }),
    fortress_tier3: Object.freeze({
      id: 'fortress_tier3', name: '三环钢铁要塞', icon: '🏰',
      desc: '将深渊前哨扩建至 Tier 3 外环甲板', reward: 20, category: 'build',
    }),
    boss_leviathan: Object.freeze({
      id: 'boss_leviathan', name: '利维坦猎手', icon: '🐋',
      desc: '首次击败第 1 关 Boss「深渊利维坦」', reward: 15, category: 'boss',
    }),
    boss_siren: Object.freeze({
      id: 'boss_siren', name: '静电破袭', icon: '🪼',
      desc: '首次击败第 2 关 Boss「电弧海妖」', reward: 20, category: 'boss',
    }),
    boss_colossus: Object.freeze({
      id: 'boss_colossus', name: '破甲重锤', icon: '🦀',
      desc: '首次击败第 3 关 Boss「高压巨像」', reward: 25, category: 'boss',
    }),
    boss_overlord: Object.freeze({
      id: 'boss_overlord', name: '深渊征服者', icon: '👑',
      desc: '首次击败第 4 关 Boss「深渊主宰」', reward: 35, category: 'boss',
    }),
    slayer_100: Object.freeze({
      id: 'slayer_100', name: '深海清道夫', icon: '🎯',
      desc: '单局或生涯累计击杀 100 只深海生物', reward: 10, category: 'combat',
    }),
    slayer_1000: Object.freeze({
      id: 'slayer_1000', name: '千军破浪', icon: '🔥',
      desc: '生涯累计击杀 1,000 只深海生物', reward: 25, category: 'combat',
    }),
    stage_clear_1: Object.freeze({
      id: 'stage_clear_1', name: '初入深海', icon: '🌊',
      desc: '首次通关第 1 关（10 波）', reward: 12, category: 'progress',
    }),
    wave_30: Object.freeze({
      id: 'wave_30', name: '午夜守望者', icon: '🌌',
      desc: '抵达第 30 波（午夜高压带关底）', reward: 25, category: 'progress',
    }),
    clear_abyss: Object.freeze({
      id: 'clear_abyss', name: '深渊行者', icon: '💜',
      desc: '在「深渊」难度通关第 4 关（第 40 波）', reward: 40, category: 'challenge',
    }),
    clear_nightmare: Object.freeze({
      id: 'clear_nightmare', name: '噩梦主宰', icon: '💀',
      desc: '在「噩梦」难度通关第 4 关（第 40 波）', reward: 60, category: 'challenge',
    }),
  });
  const ACHIEVEMENT_ORDER = Object.freeze(Object.keys(ACHIEVEMENTS));

  function getAchievement(id) {
    return typeof id === 'string' && Object.hasOwn(ACHIEVEMENTS, id) ? ACHIEVEMENTS[id] : null;
  }

  function isUnlocked(achievements, id) {
    if (!achievements || !Object.hasOwn(achievements, id)) return false;
    const timestamp = achievements[id];
    return Number.isFinite(timestamp) && timestamp > 0;
  }

  function getUnlockedCount(achievementsMap) {
    return ACHIEVEMENT_ORDER.filter((id) => isUnlocked(achievementsMap, id)).length;
  }

  function evaluateAchievements(metaState, context = {}, now = Date.now()) {
    const career = metaState?.career ?? {};
    const achievements = metaState?.achievements;
    const bosses = new Set(Array.isArray(career.bossesDefeated) ? career.bossesDefeated : []);
    bosses.add(context?.defeatedBossId);
    const difficulties = new Set(Array.isArray(career.difficultiesCleared) ? career.difficultiesCleared : []);
    difficulties.add(context?.clearedDifficulty);

    const kills = Math.max(career.totalKills || 0, context?.runKills || 0);
    const reached = {
      first_evolve: Boolean(career.hasEvolvedLv6 || context?.hasEvolvedLv6),
      fortress_tier3: (career.maxTierReached || 1) >= 3 || (context?.baseTier || 1) >= 3,
      boss_leviathan: bosses.has('leviathan'),
      boss_siren: bosses.has('siren'),
      boss_colossus: bosses.has('colossus'),
      boss_overlord: bosses.has('overlord'),
      slayer_100: kills >= 100,
      slayer_1000: kills >= 1000,
      stage_clear_1: (career.stagesCleared || 0) >= 1 || (context?.clearedStage || 0) >= 1,
      wave_30: Math.max(career.bestWave || 1, context?.wave || 1) >= 30,
      clear_abyss: difficulties.has('abyss'),
      clear_nightmare: difficulties.has('nightmare'),
    };

    const newlyUnlocked = [];
    let rewardCrystals = 0;
    const nextMetaState = { ...metaState };
    for (const id of ACHIEVEMENT_ORDER) {
      if (!reached[id] || isUnlocked(achievements, id)) continue;
      if (newlyUnlocked.length === 0) nextMetaState.achievements = { ...achievements };
      const achievement = ACHIEVEMENTS[id];
      nextMetaState.achievements[id] = now;
      newlyUnlocked.push(achievement);
      rewardCrystals += achievement.reward;
    }

    if (newlyUnlocked.length > 0) {
      nextMetaState.crystals = (metaState?.crystals || 0) + rewardCrystals;
      nextMetaState.totalCrystalsEarned = (metaState?.totalCrystalsEarned || 0) + rewardCrystals;
    }

    return { newlyUnlocked, rewardCrystals, nextMetaState };
  }

  const API = { ACHIEVEMENTS, ACHIEVEMENT_ORDER, getAchievement, getUnlockedCount, evaluateAchievements };

  globalThis.AbyssAchievements = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
