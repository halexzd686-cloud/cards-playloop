'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const Achievements = require('../src/achievements.js');
const { ACHIEVEMENTS, ACHIEVEMENT_ORDER, getAchievement, getUnlockedCount, evaluateAchievements } = Achievements;

const MILESTONES = [
  ['first_evolve', 15, 'build'],
  ['fortress_tier3', 20, 'build'],
  ['boss_leviathan', 15, 'boss'],
  ['boss_siren', 20, 'boss'],
  ['boss_colossus', 25, 'boss'],
  ['boss_overlord', 35, 'boss'],
  ['slayer_100', 10, 'combat'],
  ['slayer_1000', 25, 'combat'],
  ['stage_clear_1', 12, 'progress'],
  ['wave_30', 25, 'progress'],
  ['clear_abyss', 40, 'challenge'],
  ['clear_nightmare', 60, 'challenge'],
];

test('the module exposes its API as a browser global and a CommonJS export', () => {
  assert.equal(globalThis.AbyssAchievements, Achievements);
  const browser = {};
  const source = readFileSync(require.resolve('../src/achievements.js'), 'utf8');
  runInNewContext(source, browser);
  assert.deepEqual(Object.keys(browser.AbyssAchievements), Object.keys(Achievements));
  assert.equal(browser.AbyssAchievements.getAchievement('first_evolve').name, '终极形态');
});

test('the achievement catalog is frozen and exposes the expected order and rewards', () => {
  assert.equal(Object.isFrozen(ACHIEVEMENTS), true);
  assert.equal(Object.isFrozen(ACHIEVEMENT_ORDER), true);
  assert.deepEqual(ACHIEVEMENT_ORDER, MILESTONES.map(([id]) => id));
  assert.deepEqual(Object.keys(ACHIEVEMENTS), ACHIEVEMENT_ORDER);
  for (const [id, reward, category] of MILESTONES) {
    const achievement = getAchievement(id);
    assert.equal(achievement, ACHIEVEMENTS[id]);
    assert.equal(Object.isFrozen(achievement), true);
    assert.equal(achievement.id, id);
    assert.equal(achievement.reward, reward);
    assert.equal(achievement.category, category);
    for (const key of ['name', 'icon', 'desc']) assert.match(achievement[key], /\S/u);
  }
  for (const invalid of ['unknown', 'constructor', '__proto__', ['first_evolve'], null]) {
    assert.equal(getAchievement(invalid), null);
  }
});

test('getUnlockedCount counts known IDs with positive, finite timestamps', () => {
  const achievements = Object.assign(Object.create({ first_evolve: 1000 }), {
    fortress_tier3: 0,
    boss_leviathan: Infinity,
    boss_siren: -1,
    boss_colossus: 1000,
    boss_overlord: '1000',
    slayer_100: 2000,
    custom: 1000,
  });
  assert.equal(getUnlockedCount(achievements), 2);
  assert.equal(getUnlockedCount(), 0);
});

test('career milestones unlock in catalog order and award crystals only once', () => {
  const career = Object.freeze({
    hasEvolvedLv6: true,
    maxTierReached: 3,
    bossesDefeated: Object.freeze(['overlord', 'colossus', 'siren', 'leviathan']),
    totalKills: 1000,
    stagesCleared: 4,
    bestWave: 40,
    difficultiesCleared: Object.freeze(['nightmare', 'abyss']),
  });
  const achievements = Object.freeze({ wave_30: 1000 });
  const meta = Object.freeze({ career, achievements, crystals: 42, totalCrystalsEarned: 60 });
  const expectedIds = ACHIEVEMENT_ORDER.filter((id) => id !== 'wave_30');

  const result = evaluateAchievements(meta, {}, 2000);
  assert.deepEqual(result.newlyUnlocked, expectedIds.map(getAchievement));
  assert.equal(result.rewardCrystals, 277);
  assert.equal(result.nextMetaState.crystals, 319);
  assert.equal(result.nextMetaState.totalCrystalsEarned, 337);
  assert.equal(result.nextMetaState.career, career);
  assert.notEqual(result.nextMetaState.achievements, achievements);
  assert.deepEqual(result.nextMetaState.achievements, {
    ...Object.fromEntries(expectedIds.map((id) => [id, 2000])),
    wave_30: 1000,
  });

  const repeat = evaluateAchievements(result.nextMetaState, {}, 3000);
  assert.deepEqual(repeat, { newlyUnlocked: [], rewardCrystals: 0, nextMetaState: result.nextMetaState });
  assert.notEqual(repeat.nextMetaState, result.nextMetaState);
  assert.equal(repeat.nextMetaState.achievements, result.nextMetaState.achievements);
});

test('current run milestones combine with career records', () => {
  const meta = Object.freeze({ career: Object.freeze({
    bossesDefeated: Object.freeze(['siren']),
    difficultiesCleared: Object.freeze(['abyss']),
  }) });
  const context = Object.freeze({
    hasEvolvedLv6: true,
    baseTier: 3,
    defeatedBossId: 'leviathan',
    runKills: 1000,
    clearedStage: 1,
    wave: 30,
    clearedDifficulty: 'nightmare',
  });
  const result = evaluateAchievements(meta, context, 2000);
  const expectedIds = ACHIEVEMENT_ORDER.filter((id) => id !== 'boss_colossus' && id !== 'boss_overlord');
  assert.deepEqual(result.newlyUnlocked, expectedIds.map(getAchievement));
  assert.equal(result.rewardCrystals, 242);
  assert.equal(result.nextMetaState.crystals, 242);
  assert.equal(result.nextMetaState.totalCrystalsEarned, 242);
  assert.equal(getUnlockedCount(result.nextMetaState.achievements), expectedIds.length);
});

test('kills use the higher of the two counts and progress requires reaching each threshold', () => {
  const meta = { career: { totalKills: 70, bestWave: 29, maxTierReached: 2 } };
  const context = { runKills: 99, wave: 29, baseTier: 2, clearedStage: 0, clearedDifficulty: 'standard' };
  assert.deepEqual(evaluateAchievements(meta, context, 2000), {
    newlyUnlocked: [], rewardCrystals: 0, nextMetaState: meta,
  });
  assert.deepEqual(evaluateAchievements(meta, { ...context, runKills: 100 }, 2000).newlyUnlocked, [
    ACHIEVEMENTS.slayer_100,
  ]);
});

test('evaluation accepts missing state and context fields', () => {
  assert.deepEqual(evaluateAchievements(), { newlyUnlocked: [], rewardCrystals: 0, nextMetaState: {} });
  const meta = { career: null, achievements: null, crystals: 0 };
  const result = evaluateAchievements(meta, null, 2000);
  assert.deepEqual(result, { newlyUnlocked: [], rewardCrystals: 0, nextMetaState: meta });
  assert.notEqual(result.nextMetaState, meta);
});
