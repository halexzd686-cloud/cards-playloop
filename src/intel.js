(function () {
  'use strict';

  const STAGE_INTEL = Object.freeze([
    Object.freeze({
      stage: 1,
      zoneName: '浅海前哨',
      depth: '200m',
      title: '第 1 关 · 浅海前哨',
      summary: '常规深海异兽来袭，逐步出现高速电鳗、分裂体与持盾单位。',
      threats: Object.freeze([
        Object.freeze({ name: '电鳗潜行者', tag: '高速突袭', counter: '声呐减速 / 无人机追猎' }),
        Object.freeze({ name: '分裂母体', tag: '死亡分裂 ×2', counter: '范围溅射 / 等离子弹射' }),
        Object.freeze({ name: '深海盾卫', tag: '前置护盾', counter: '高爆发 / 电磁破盾' }),
      ]),
      boss: Object.freeze({
        id: 'leviathan',
        name: '深渊利维坦',
        sprite: 'boss-leviathan.svg',
        warning: '60% 血量召唤护卫 · 30% 护盾再生并狂暴',
      }),
    }),
    Object.freeze({
      stage: 2,
      zoneName: '暮光暗流',
      depth: '1000m',
      title: '第 2 关 · 暮光暗流',
      summary: '暗流使敌速 +12%，新增冰冻免疫与干扰瘫痪单位。',
      threats: Object.freeze([
        Object.freeze({ name: '冰霜潜伏者', tag: '免疫冰冻', counter: '极寒冻结无效，改用高输出或引力控场' }),
        Object.freeze({ name: '脉冲干扰鳐', tag: '干扰 1 座塔瘫痪', counter: '多点布防，避免单核心输出被瘫痪' }),
        Object.freeze({ name: '深海盾卫', tag: '高能护盾', counter: '电磁干扰塔双倍破盾' }),
      ]),
      boss: Object.freeze({
        id: 'siren',
        name: '电弧海妖',
        sprite: 'boss-siren.svg',
        warning: '随机干扰 2~3 座防御塔瘫痪 3.2s · 召唤电鳗群',
      }),
    }),
    Object.freeze({
      stage: 3,
      zoneName: '午夜高压带',
      depth: '3000m',
      title: '第 3 关 · 午夜高压带',
      summary: '高压海域敌血 +20%，重甲免控单位正式登场。',
      threats: Object.freeze([
        Object.freeze({ name: '重甲深渊壳', tag: '45% 减伤 · 免疫冰冻', counter: '深海巨炮 / 熔毁激光 / 强酸削甲' }),
        Object.freeze({ name: '脉冲干扰鳐', tag: '干扰瘫痪', counter: '分散火力点，优先集火击杀' }),
        Object.freeze({ name: '冰霜潜伏者', tag: '免疫冰冻', counter: '激光/连射快速清理' }),
      ]),
      boss: Object.freeze({
        id: 'colossus',
        name: '高压巨像',
        sprite: 'boss-colossus.svg',
        warning: '免疫冰冻 · 40% 重甲减伤 · 30% 血量硬壳狂暴',
      }),
    }),
    Object.freeze({
      stage: 4,
      zoneName: '深渊海沟',
      depth: '6000m',
      title: '第 4 关 · 深渊海沟',
      summary: '终极深渊敌血 +35%、敌速 +20%，全机制精英混编突袭。',
      threats: Object.freeze([
        Object.freeze({ name: '重甲深渊壳', tag: '高减伤 · 免冻', counter: '酸液削甲 + 破甲重炮组合' }),
        Object.freeze({ name: '脉冲干扰鳐', tag: '高频瘫痪', counter: '扩建多环多塔分散干扰风险' }),
        Object.freeze({ name: '深海盾卫', tag: '厚盾突进', counter: '电磁破盾 + 引力聚怪' }),
      ]),
      boss: Object.freeze({
        id: 'overlord',
        name: '深渊主宰',
        sprite: 'boss-overlord.svg',
        warning: '免疫冰冻 · 随机瘫痪 3 塔 · 精英召唤 + 护盾狂暴',
      }),
    }),
  ]);

  function getStageIntel(stage) {
    const floored = Math.floor(Number.isFinite(stage) ? stage : 1);
    const safe = Math.max(1, Math.min(floored, STAGE_INTEL.length));
    return STAGE_INTEL[safe - 1];
  }

  function isStageStartWave(wave) {
    return Number.isInteger(wave) && wave >= 1 && (wave - 1) % 10 === 0;
  }

  function shouldShowStageIntel(wave, seenStages) {
    if (!isStageStartWave(wave)) return false;

    const stage = Math.floor((wave - 1) / 10) + 1;
    if (stage > STAGE_INTEL.length) return false;

    const seen = Array.isArray(seenStages) ? seenStages : [];
    return !seen.includes(stage);
  }

  const API = { STAGE_INTEL, getStageIntel, isStageStartWave, shouldShowStageIntel };

  globalThis.AbyssIntel = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
