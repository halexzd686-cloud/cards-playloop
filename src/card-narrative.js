(function () {
  'use strict';

  const ARCHIVE_STORAGE_KEY = 'abyss_card_v85_narrative_archive_v1';
  const ENDING_ORDER = ['truth_return', 'abyss_assimilation', 'machine_ascension', 'silent_vigil'];
  const ENDING_REQUIREMENTS = [
    '折断至少 2 道敕令，或打捞 3 份黑匣且低侵蚀战斗不少于高侵蚀战斗。',
    '违抗至少 1 道敕令，或以至少 50% 侵蚀结束战斗，或高侵蚀战斗不少于低侵蚀战斗且至少有 1 场。',
    '拥有至少 4 件遗物，或至少 4 张已焊接或升级的卡牌。',
    '始终可以留在海底守望。',
  ];

  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) deepFreeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const FALLBACK_CURSES = deepFreeze({
    curse_card_cap: { id: 'curse_card_cap', name: '反应堆限流', icon: '⏳', desc: '每回合最多打出 3 张牌。', effects: { maxCardsPerTurn: 3 } },
    curse_power_drain: { id: 'curse_power_drain', name: '能源核心破损', icon: '⚡', desc: '最大电力上限 -1。', effects: { maxPowerDelta: -1 } },
    curse_dice_jam: { id: 'curse_dice_jam', name: '量子信号静默', icon: '🎲', desc: '协议骰数量 -1。', effects: { diceCountDelta: -1 } },
    curse_hand_shrink: { id: 'curse_hand_shrink', name: '舱室过载', icon: '🃏', desc: '每回合抽牌 -1。', effects: { drawPerTurnDelta: -1 } },
    curse_shield_fracture: { id: 'curse_shield_fracture', name: '装甲脆化', icon: '🛡️', desc: '护盾效能 -30%。', effects: { shieldMultiplier: 0.7 } },
    curse_abyss_brand: { id: 'curse_abyss_brand', name: '深渊烙印', icon: '☣️', desc: '开局 +25% 侵蚀。', effects: { startCorruptionBonus: 25 } },
  });

  const FALLBACK_DATA = deepFreeze({
    DECREE_CURSES: FALLBACK_CURSES,
    DECREES: Object.fromEntries([
      ['kill_elite', 1, '斩首敕令', 'bronze', 'hunt', '⚔️', '赢得 1 场精英战斗。'],
      ['win_low_corruption', 2, '净化敕令', 'bronze', 'protocol', '🛡️', '赢得 2 场低于 40% 侵蚀的战斗。'],
      ['win_high_corruption', 2, '深潜敕令', 'silver', 'protocol', '🌀', '赢得 2 场达到 70% 侵蚀的战斗。'],
      ['win_mid_corruption', 2, '平衡敕令', 'silver', 'protocol', '⚖️', '赢得 2 场侵蚀在 45%-65% 的战斗。'],
      ['win_fast', 2, '速决敕令', 'silver', 'hunt', '⚡', '在 3 回合内赢得战斗，完成 2 次。'],
      ['win_no_damage', 1, '无伤敕令', 'silver', 'hunt', '🔰', '赢得 1 场未损失生命的战斗。'],
      ['win_no_dice', 2, '静默敕令', 'bronze', 'protocol', '🎲', '不使用协议骰赢得 2 场战斗。'],
      ['sacrifice_rare_card', 1, '献祭敕令', 'silver', 'sacrifice', '🔥', '献祭 1 张稀有卡牌。'],
      ['visit_shop_or_event', 2, '探查敕令', 'bronze', 'protocol', '📡', '访问黑市或事件节点共 2 次。'],
      ['trigger_virtue', 3, '美德敕令', 'bronze', 'protocol', '✦', '在赢得的战斗中累计触发 3 次节点技能。'],
    ].map(([objectiveType, targetValue, name, tier, category, icon, desc]) => {
      const id = `decree_${objectiveType}`;
      return [id, {
        id, name, tier, category, icon, acts: [1, 2, 3, 4, 5, 6], deadlineBattles: 3, objectiveType, targetValue,
        turnLimit: objectiveType === 'win_fast' ? 3 : null,
        flavor: '深海指挥部正在监听。', desc,
        rewardDesc: '获得 60 残骸，回复 8 HP，接收一道黑匣信号。',
        penaltyDesc: '失去 10 HP 和 20 残骸，并永久烙印【深渊烙印】。',
        reward: { wreckage: 60, relic: false, rareCard: false, upgradedRareCard: false, heal: 8, maxHp: 0, blackBoxSignal: true, maxPowerDelta: 0, drawPerTurnDelta: 0 },
        penalty: { hp: -10, wreckage: -20, nextCorruption: 15, statusCardId: null, curseId: 'curse_abyss_brand', markDefied: true },
      }];
    })),
    BLACK_BOX_LOGS: [
      [1, '初次回波', '声呐在关闭后仍收到了回应。'],
      [1, '失踪航标', '第二支潜队循着第一支潜队的信号失踪。'],
      [2, '深海脉搏', '分析员在侵蚀曲线中识别出同一个脉搏。'],
      [3, '指挥密令', '指挥部要求各潜队在限期内上报观测结果。'],
      [4, '零号档案', '先遣队将海床下的意识命名为 ABYSS-00。'],
      [5, '最后频道', 'ABYSS-06 把选择留给了下一艘潜艇。'],
    ].map(([act, title, summary], index) => {
      const serial = `0${index + 1}`;
      return {
        id: `abyss_${serial}`, code: `ABYSS-${serial}`, title, act,
        depth: ['200–1000m', '1000–2500m', '2500–4500m', '4500–6500m', '6500m+'][Math.min(4, act - 1)],
        speaker: `ABYSS-${serial}`, frequency: `${42 + index}.0 kHz`, summary,
        transcript: [summary], unlockHint: '追踪黑匣信号。',
      };
    }),
    ENDINGS: Object.fromEntries([
      ['真相归航', '🌅', '#38bdf8', '把海底的记录带回地表。'],
      ['深渊同化', '🌀', '#c084fc', '回应海床下的意识。'],
      ['机械飞升', '⚙️', '#f59e0b', '将潜艇改造为新的栖身之所。'],
      ['沉默守望', '⚓', '#34d399', '留在深海，守住最后的频道。'],
    ].map(([name, icon, accent, choiceHint], index) => {
      const id = ENDING_ORDER[index];
      return [id, {
        id, code: `ENDING-${'ABCD'[index]}`, name, subtitle: choiceHint, icon, accent,
        choiceLabel: name, choiceHint, unlockConditionHint: ENDING_REQUIREMENTS[index],
        epilogue: [choiceHint], trueEpilogue: [choiceHint], quote: choiceHint,
      }];
    })),
  });

  function resolveData(dataApi) {
    if (dataApi) return dataApi;
    if (globalThis.AbyssCardNarrativeData) return globalThis.AbyssCardNarrativeData;
    if (typeof require === 'function') {
      try { return require('./card-narrative-data.js'); } catch { /* Catalog is optional. */ }
    }
    return FALLBACK_DATA;
  }

  function createNarrativeRunState() {
    return {
      activeDecree: null,
      decreeHistory: [],
      snappedCount: 0,
      defiedCount: 0,
      activeCurses: [],
      boons: {
        maxPowerDelta: 0,
        drawPerTurnDelta: 0,
      },
      pendingCleanseDecree: null,
      unlockedBlackBoxIdsRun: [],
      battleMetrics: {
        totalBattles: 0,
        highCorruptionBattles: 0,
        lowCorruptionBattles: 0,
        totalVirtuesTriggered: 0,
        finalCorruption: 0,
      },
      endingChoice: null,
    };
  }

  function ensureRunNarrative(run) {
    if (!run?.narrative) return { ...run, narrative: createNarrativeRunState() };
    const n = run.narrative;
    if (Array.isArray(n.activeCurses) && n.boons && 'pendingCleanseDecree' in n) return run;
    return {
      ...run,
      narrative: {
        ...createNarrativeRunState(),
        ...n,
        activeCurses: Array.isArray(n.activeCurses) ? [...n.activeCurses] : [],
        boons: {
          maxPowerDelta: Number(n.boons?.maxPowerDelta) || 0,
          drawPerTurnDelta: Number(n.boons?.drawPerTurnDelta) || 0,
        },
        pendingCleanseDecree: n.pendingCleanseDecree ?? null,
      },
    };
  }

  function isHighTierDecree(def) {
    return def?.tier === 'silver' || def?.tier === 'crimson';
  }

  function drawActDecree(run, rng = Math.random, dataApi) {
    run = ensureRunNarrative(run);
    const { act, narrative } = run;
    const { activeDecree, decreeHistory } = narrative;
    const unavailable = { ok: false, run, decree: null };
    if (activeDecree?.act === act || decreeHistory.some(entry => entry.act === act)) return unavailable;

    const eligible = Object.values(resolveData(dataApi).DECREES).filter(decree => decree.acts.includes(act));
    if (!eligible.length) return unavailable;
    const seen = new Set(decreeHistory.map(entry => entry.id));
    const unseen = eligible.filter(decree => !seen.has(decree.id));
    const pool = unseen.length ? unseen : eligible;
    const sample = rng();
    const index = Number.isFinite(sample) ? Math.floor(sample * pool.length) : 0;
    const decree = pool[Math.max(0, Math.min(pool.length - 1, index))];
    const nextDecree = {
      id: decree.id, act, tier: decree.tier || 'bronze',
      battlesLeft: decree.deadlineBattles, maxBattles: decree.deadlineBattles,
      progress: 0, targetValue: decree.targetValue, status: 'active',
    };
    return { ok: true, run: { ...run, narrative: { ...narrative, activeDecree: nextDecree } }, decree };
  }

  function pickOneFromPool(pool, rng) {
    if (!pool.length) return null;
    const sample = rng();
    const index = Number.isFinite(sample) ? Math.floor(sample * pool.length) : 0;
    return pool[Math.max(0, Math.min(pool.length - 1, index))];
  }

  function drawActDecreeChoices(run, count = 2, rng = Math.random, dataApi) {
    run = ensureRunNarrative(run);
    const { act, narrative } = run;
    const { activeDecree, decreeHistory } = narrative;
    if (activeDecree?.act === act || decreeHistory.some(entry => entry.act === act)) {
      return { ok: false, run, choices: [] };
    }
    const eligible = Object.values(resolveData(dataApi).DECREES).filter(decree => decree.acts.includes(act));
    if (!eligible.length) return { ok: false, run, choices: [] };
    const seen = new Set(decreeHistory.map(entry => entry.id));
    const unseen = eligible.filter(decree => !seen.has(decree.id));
    const targetCount = Math.max(1, Math.min(eligible.length, Math.floor(Number(count) || 2)));
    const primaryPool = unseen.length >= targetCount ? unseen : eligible;

    const picked = [];
    if (targetCount === 2) {
      const bronzes = primaryPool.filter(d => (d.tier || 'bronze') === 'bronze');
      const silvers = primaryPool.filter(d => d.tier === 'silver');
      const crimsons = primaryPool.filter(d => d.tier === 'crimson');
      const highTier = [...silvers, ...crimsons];
      if (bronzes.length && highTier.length) {
        picked.push(pickOneFromPool(bronzes, rng));
        picked.push(pickOneFromPool(highTier, rng));
      } else if (silvers.length && crimsons.length) {
        picked.push(pickOneFromPool(silvers, rng));
        picked.push(pickOneFromPool(crimsons, rng));
      }
    }

    const remaining = primaryPool.filter(d => !picked.some(p => p && p.id === d.id));
    while (picked.length < targetCount && remaining.length) {
      const chosen = pickOneFromPool(remaining, rng);
      picked.push(chosen);
      const idx = remaining.indexOf(chosen);
      if (idx >= 0) remaining.splice(idx, 1);
    }

    return { ok: picked.length > 0, run, choices: picked.filter(Boolean) };
  }

  function acceptActDecree(run, decreeId, dataApi) {
    run = ensureRunNarrative(run);
    const { act, narrative } = run;
    const { activeDecree, decreeHistory } = narrative;
    if (activeDecree?.act === act || decreeHistory.some(entry => entry.act === act)) {
      return { ok: false, run, decree: null };
    }
    const { DECREES } = resolveData(dataApi);
    const decree = Object.hasOwn(DECREES, decreeId) ? DECREES[decreeId] : null;
    if (!decree) return { ok: false, run, decree: null };
    const nextDecree = {
      id: decree.id, act, tier: decree.tier || 'bronze',
      battlesLeft: decree.deadlineBattles, maxBattles: decree.deadlineBattles,
      progress: 0, targetValue: decree.targetValue, status: 'active',
    };
    return { ok: true, run: { ...run, narrative: { ...narrative, activeDecree: nextDecree } }, decree };
  }

  function getActiveDecreeDef(run, dataApi) {
    const active = run.narrative.activeDecree;
    if (active?.status !== 'active') return null;
    const { DECREES } = resolveData(dataApi);
    return Object.hasOwn(DECREES, active.id) ? DECREES[active.id] : null;
  }

  function appendCard(run, id, upgraded = false) {
    const deck = run.deck ?? [];
    const usedUids = new Set(deck.map(card => card.uid));
    let index = deck.length;
    while (usedUids.has(`run_${index}`)) index++;
    return { ...run, deck: [...deck, { uid: `run_${index}`, id, upgraded: Boolean(upgraded), welded: null }] };
  }

  function addRewardRelic(run, relicId) {
    const addRunRelic = globalThis.AbyssCardRun?.addRunRelic;
    if (addRunRelic) return addRunRelic(run, relicId).run;
    const relicIds = [...(run.relicIds ?? []), relicId];
    if (relicId !== 'relic_crimson_coral') return { ...run, relicIds };
    const maxHp = run.maxHp + 10;
    return { ...run, relicIds, maxHp, hp: Math.min(maxHp, run.hp + 10) };
  }

  function drawRewardCard(run, cardsApi, rng) {
    const options = { characterId: run.characterId };
    const count = cardsApi.getCardDef ? (cardsApi.getRewardPool?.(options)?.length ?? 3) : 1;
    const choices = cardsApi.drawRewardChoices(count, rng, [], options);
    return choices.find(id => cardsApi.getCardDef?.(id)?.rarity === 'rare') ?? choices[0] ?? null;
  }

  function applyDecreeReward(run, reward, { cardsApi, relicsApi, rng = Math.random } = {}) {
    run = ensureRunNarrative(run);
    const maxHpBonus = reward.maxHp || 0;
    const maxHp = run.maxHp + maxHpBonus;
    const boons = run.narrative.boons;
    const nextBoons = {
      maxPowerDelta: (boons.maxPowerDelta || 0) + (reward.maxPowerDelta || 0),
      drawPerTurnDelta: (boons.drawPerTurnDelta || 0) + (reward.drawPerTurnDelta || 0),
    };
    let nextRun = {
      ...run,
      maxHp,
      hp: Math.min(maxHp, run.hp + maxHpBonus + (reward.heal || 0)),
      wreckage: run.wreckage + (reward.wreckage || 0),
      narrative: { ...run.narrative, boons: nextBoons },
    };
    let gainedRelicId = null;
    if (reward.relic && relicsApi?.drawRelicChoices) {
      const owned = nextRun.relicIds ?? [];
      const [relicId] = relicsApi.drawRelicChoices(1, rng, owned);
      if (relicId && !owned.includes(relicId)) {
        nextRun = addRewardRelic(nextRun, relicId);
        gainedRelicId = relicId;
      }
    }
    const gainedCardId = reward.rareCard && cardsApi?.drawRewardChoices
      ? drawRewardCard(nextRun, cardsApi, rng) : null;
    if (gainedCardId) nextRun = appendCard(nextRun, gainedCardId, Boolean(reward.upgradedRareCard));
    return { run: nextRun, gainedRelicId, gainedCardId };
  }

  function applyDecreePenalty(run, penalty, cardsApi, dataApi) {
    run = ensureRunNarrative(run);
    const buffs = run.pendingNextBattleBuffs ?? { shield: 0, corruption: 0 };
    const curseCatalog = resolveData(dataApi).DECREE_CURSES || FALLBACK_CURSES;
    const curseId = penalty.curseId && Object.hasOwn(curseCatalog, penalty.curseId) ? penalty.curseId : null;
    const existingCurses = run.narrative.activeCurses ?? [];
    const activeCurses = curseId && !existingCurses.includes(curseId)
      ? [...existingCurses, curseId]
      : existingCurses;

    let nextRun = {
      ...run,
      hp: Math.max(1, run.hp + (penalty.hp || 0)),
      wreckage: Math.max(0, run.wreckage + (penalty.wreckage || 0)),
      pendingNextBattleBuffs: { ...buffs, corruption: (buffs.corruption || 0) + (penalty.nextCorruption || 0) },
      narrative: { ...run.narrative, activeCurses },
    };
    const statusId = penalty.statusCardId;
    if (!statusId || (cardsApi && !cardsApi.getCardDef?.(statusId))) return { run: nextRun, appliedCurseId: curseId };
    nextRun = appendCard(nextRun, statusId);
    return { run: nextRun, appliedCurseId: curseId };
  }

  function advanceDecree(run, def, amount, battlesSpent, opts = {}) {
    const { narrative } = run;
    const active = narrative.activeDecree;
    const { id, act, targetValue } = active;
    const progress = active.progress + amount;
    const snapped = progress >= targetValue;
    const battlesLeft = snapped ? active.battlesLeft : Math.max(0, active.battlesLeft - battlesSpent);
    const canCleanseCurse = snapped && isHighTierDecree(def) && (narrative.activeCurses?.length ?? 0) > 0;
    const decreeEvent = {
      type: 'progress', decreeId: id, tier: def.tier || 'bronze',
      progress, targetValue, battlesLeft,
      gainedRelicId: null, gainedCardId: null, reward: null, penalty: null,
      appliedCurseId: null, canCleanseCurse: false, awaitingCleanseChoice: false,
    };

    if (snapped) {
      const reward = def.reward ?? {};
      if (canCleanseCurse && opts.deferRewardOnCleanseOption) {
        Object.assign(decreeEvent, {
          type: 'snapped', reward, canCleanseCurse: true, awaitingCleanseChoice: true,
        });
        return {
          run: {
            ...run,
            narrative: {
              ...narrative,
              activeDecree: null,
              snappedCount: narrative.snappedCount + 1,
              pendingCleanseDecree: { id, act, tier: def.tier || 'silver', reward },
              decreeHistory: [...narrative.decreeHistory, { id, act, outcome: 'snapped' }],
            },
          },
          decreeEvent,
        };
      }
      const result = applyDecreeReward(run, reward, opts);
      run = result.run;
      Object.assign(decreeEvent, {
        type: 'snapped', reward, canCleanseCurse,
        gainedRelicId: result.gainedRelicId, gainedCardId: result.gainedCardId,
      });
    } else if (battlesLeft === 0) {
      const penalty = def.penalty ?? {};
      const pRes = applyDecreePenalty(run, penalty, opts.cardsApi, opts.dataApi);
      run = pRes.run;
      Object.assign(decreeEvent, { type: 'defied', penalty, appliedCurseId: pRes.appliedCurseId });
    } else {
      const activeDecree = { ...active, progress, battlesLeft };
      return { run: { ...run, narrative: { ...narrative, activeDecree } }, decreeEvent };
    }

    const outcome = decreeEvent.type;
    const counter = outcome === 'snapped' ? 'snappedCount' : 'defiedCount';
    return {
      run: {
        ...run,
        narrative: {
          ...run.narrative,
          activeDecree: null,
          [counter]: run.narrative[counter] + 1,
          decreeHistory: [...run.narrative.decreeHistory, { id, act, outcome }],
        },
      },
      decreeEvent,
    };
  }

  function resolvePendingCleanseChoice(run, choice, opts = {}) {
    run = ensureRunNarrative(run);
    const pending = run.narrative.pendingCleanseDecree;
    if (!pending) return { ok: false, run, cleansedCurseId: null, gainedRelicId: null, gainedCardId: null };
    const mode = choice?.mode === 'cleanse' ? 'cleanse' : 'reward';
    if (mode === 'cleanse') {
      const curseId = choice?.curseId;
      if (!curseId || !run.narrative.activeCurses.includes(curseId)) {
        return { ok: false, run, cleansedCurseId: null, gainedRelicId: null, gainedCardId: null };
      }
      const nextCurses = run.narrative.activeCurses.filter(id => id !== curseId);
      return {
        ok: true,
        run: {
          ...run,
          narrative: {
            ...run.narrative,
            activeCurses: nextCurses,
            pendingCleanseDecree: null,
          },
        },
        cleansedCurseId: curseId,
        gainedRelicId: null,
        gainedCardId: null,
      };
    }
    const rewardRes = applyDecreeReward(run, pending.reward ?? {}, opts);
    return {
      ok: true,
      run: {
        ...rewardRes.run,
        narrative: { ...rewardRes.run.narrative, pendingCleanseDecree: null },
      },
      cleansedCurseId: null,
      gainedRelicId: rewardRes.gainedRelicId,
      gainedCardId: rewardRes.gainedCardId,
    };
  }

  function cleanseDecreeCurse(run, curseId) {
    run = ensureRunNarrative(run);
    if (!curseId || !run.narrative.activeCurses.includes(curseId)) return { ok: false, run, cleansedCurseId: null };
    return {
      ok: true,
      run: {
        ...run,
        narrative: {
          ...run.narrative,
          activeCurses: run.narrative.activeCurses.filter(id => id !== curseId),
          pendingCleanseDecree: null,
        },
      },
      cleansedCurseId: curseId,
    };
  }

  function settleUnfinishedDecreeOnActEnd(run, opts = {}) {
    run = ensureRunNarrative(run);
    const def = getActiveDecreeDef(run, opts.dataApi);
    if (!def) return { run, decreeEvent: null };
    const remaining = run.narrative.activeDecree.battlesLeft;
    return advanceDecree(run, def, 0, Math.max(1, remaining), opts);
  }

  function getRunNarrativeBattleModifiers(run, dataApi) {
    const { narrative } = ensureRunNarrative(run || {});
    const curseCatalog = resolveData(dataApi).DECREE_CURSES || FALLBACK_CURSES;
    const mods = {
      maxPowerDelta: Number(narrative.boons?.maxPowerDelta) || 0,
      drawPerTurnDelta: Number(narrative.boons?.drawPerTurnDelta) || 0,
      diceCountDelta: 0,
      maxCardsPerTurn: null,
      shieldMultiplier: 1,
      startCorruptionBonus: 0,
    };
    for (const curseId of narrative.activeCurses ?? []) {
      const def = Object.hasOwn(curseCatalog, curseId) ? curseCatalog[curseId] : null;
      const eff = def?.effects;
      if (!eff) continue;
      if (eff.maxPowerDelta) mods.maxPowerDelta += eff.maxPowerDelta;
      if (eff.drawPerTurnDelta) mods.drawPerTurnDelta += eff.drawPerTurnDelta;
      if (eff.diceCountDelta) mods.diceCountDelta += eff.diceCountDelta;
      if (eff.maxCardsPerTurn) {
        mods.maxCardsPerTurn = mods.maxCardsPerTurn == null
          ? eff.maxCardsPerTurn
          : Math.min(mods.maxCardsPerTurn, eff.maxCardsPerTurn);
      }
      if (eff.shieldMultiplier) mods.shieldMultiplier *= eff.shieldMultiplier;
      if (eff.startCorruptionBonus) mods.startCorruptionBonus += eff.startCorruptionBonus;
    }
    return mods;
  }

  function battleProgress(def, summary, virtues) {
    switch (def.objectiveType) {
      case 'kill_elite': return Number(summary.nodeType === 'elite');
      case 'win_low_corruption': return Number(summary.endCorruption < (def.corruptionMax ?? 40));
      case 'win_high_corruption': return Number(summary.endCorruption >= (def.corruptionMin ?? 70));
      case 'win_mid_corruption': return Number(summary.endCorruption >= 45 && summary.endCorruption <= 65);
      case 'win_fast': return Number(summary.turns <= (def.turnLimit ?? 4));
      case 'win_no_damage': return Number(summary.hpLost === 0);
      case 'win_no_dice': return Number((summary.diceUsed || 0) === 0);
      case 'trigger_virtue': return virtues;
      default: return 0;
    }
  }

  function recordBattleOutcome(run, battleSummary, opts = {}) {
    run = ensureRunNarrative(run);
    const { narrative } = run;
    const { battleMetrics } = narrative;
    const { endCorruption } = battleSummary;
    const hasCorruption = Number.isFinite(endCorruption);
    const virtues = Math.max(0, Number(battleSummary.virtuesTriggered) || 0);
    const metrics = {
      totalBattles: battleMetrics.totalBattles + 1,
      highCorruptionBattles: battleMetrics.highCorruptionBattles + Number(hasCorruption && endCorruption >= 50),
      lowCorruptionBattles: battleMetrics.lowCorruptionBattles + Number(hasCorruption && endCorruption < 50),
      totalVirtuesTriggered: battleMetrics.totalVirtuesTriggered + virtues,
      finalCorruption: hasCorruption ? endCorruption : battleMetrics.finalCorruption,
    };
    const nextRun = { ...run, narrative: { ...narrative, battleMetrics: metrics } };
    const def = battleSummary.won && getActiveDecreeDef(nextRun, opts.dataApi);
    if (!def) return { run: nextRun, decreeEvent: null };
    return advanceDecree(nextRun, def, battleProgress(def, battleSummary, virtues), 1, opts);
  }

  function recordNodeVisit(run, nodeType, opts = {}) {
    run = ensureRunNarrative(run);
    const def = getActiveDecreeDef(run, opts.dataApi);
    if (def?.objectiveType !== 'visit_shop_or_event' || (nodeType !== 'shop' && nodeType !== 'event')) {
      return { run, decreeEvent: null };
    }
    return advanceDecree(run, def, 1, 0, opts);
  }

  function sacrificeCardForDecree(run, cardUid, opts = {}) {
    run = ensureRunNarrative(run);
    const rejected = { ok: false, run, decreeEvent: null, sacrificedCardId: null };
    const def = getActiveDecreeDef(run, opts.dataApi);
    if (def?.objectiveType !== 'sacrifice_rare_card' || !(run.deck?.length > 5)) return rejected;
    const card = run.deck.find(entry => entry.uid === cardUid);
    if (!card) return rejected;
    if (opts.cardsApi?.getCardDef) {
      const cDef = opts.cardsApi.getCardDef(card.id, card.upgraded);
      if (!cDef || cDef.rarity !== 'rare') return rejected;
    }
    const result = advanceDecree(run, def, 1, 0, opts);
    const deck = result.run.deck.filter(entry => entry !== card);
    return { ok: true, run: { ...result.run, deck }, decreeEvent: result.decreeEvent, sacrificedCardId: card.id };
  }

  function unlockNextBlackBox(run, archive, opts = {}) {
    const { act = run?.act || 1, storage, dataApi } = opts;
    const data = resolveData(dataApi);
    run = ensureRunNarrative(run);
    archive = sanitizeArchive(archive, data);
    const locked = data.BLACK_BOX_LOGS.filter(log => !archive.unlockedBlackBoxIds.includes(log.id));
    const unlockedLog = locked.find(log => log.act <= act) ?? locked[0] ?? null;
    if (!unlockedLog) return { run, archive, unlockedLog };

    const unlockedBlackBoxIdsRun = [...new Set([...run.narrative.unlockedBlackBoxIdsRun, unlockedLog.id])];
    return {
      run: { ...run, narrative: { ...run.narrative, unlockedBlackBoxIdsRun } },
      archive: recordUnlockedBlackBox(archive, unlockedLog.id, storage, data).archive,
      unlockedLog,
    };
  }

  function getFinalDecisionChoices(run, archive, dataApi) {
    const data = resolveData(dataApi);
    const { narrative } = ensureRunNarrative(run);
    const { lowCorruptionBattles, highCorruptionBattles, finalCorruption } = narrative.battleMetrics;
    const archivedIds = Array.isArray(archive?.unlockedBlackBoxIds) ? archive.unlockedBlackBoxIds : [];
    const blackBoxIds = new Set([...archivedIds, ...narrative.unlockedBlackBoxIdsRun]);
    const totalBlackBoxes = data.BLACK_BOX_LOGS.filter(log => blackBoxIds.has(log.id)).length;
    const weldedOrUpgradedCount = run?.deck?.filter(card => card.welded || card.upgraded).length ?? 0;
    const unlockedChoices = [
      narrative.snappedCount >= 2 || (lowCorruptionBattles >= highCorruptionBattles && totalBlackBoxes >= 3),
      narrative.defiedCount >= 1 || finalCorruption >= 50 || highCorruptionBattles >= Math.max(1, lowCorruptionBattles),
      (run?.relicIds?.length ?? 0) >= 4 || weldedOrUpgradedCount >= 4,
      true,
    ];
    const recommendedIndex = unlockedChoices.indexOf(true);
    return ENDING_ORDER.map((id, index) => ({
      id, ending: data.ENDINGS[id], unlocked: unlockedChoices[index],
      recommended: index === recommendedIndex, reason: ENDING_REQUIREMENTS[index],
    }));
  }

  function resolveEnding(run, choiceId, archive, dataApi) {
    run = ensureRunNarrative(run);
    const choices = getFinalDecisionChoices(run, archive, dataApi);
    const choice = choices.find(entry => entry.id === choiceId && entry.unlocked)
      ?? choices.find(entry => entry.recommended);
    return {
      endingId: choice.id, ending: choice.ending,
      run: { ...run, narrative: { ...run.narrative, endingChoice: choice.id } },
    };
  }

  function getDefaultArchive() {
    return { unlockedBlackBoxIds: [], unlockedEndings: {}, totalSnapped: 0, totalDefied: 0 };
  }

  function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function sanitizeCount(value) {
    const count = typeof value === 'number' || typeof value === 'string' ? Number(value) : 0;
    return Number.isFinite(count) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(count))) : 0;
  }

  function sanitizeCharacterId(value) {
    return typeof value === 'string' ? value.trim() || null : null;
  }

  function sanitizeArchive(raw, dataApi) {
    const archive = getDefaultArchive();
    if (!isRecord(raw)) return archive;
    const data = resolveData(dataApi);
    const knownLogIds = new Set(data.BLACK_BOX_LOGS.map(log => log.id));
    if (Array.isArray(raw.unlockedBlackBoxIds)) {
      archive.unlockedBlackBoxIds = [...new Set(raw.unlockedBlackBoxIds.filter(id => knownLogIds.has(id)))];
    }
    if (isRecord(raw.unlockedEndings)) {
      for (const id of ENDING_ORDER) {
        if (!Object.hasOwn(data.ENDINGS, id) || !Object.hasOwn(raw.unlockedEndings, id)) continue;
        const entry = raw.unlockedEndings[id];
        if (!isRecord(entry)) continue;
        const count = sanitizeCount(entry.count);
        if (count === 0) continue;
        archive.unlockedEndings[id] = {
          count,
          trueClear: Boolean(entry.trueClear),
          trueClearCount: sanitizeCount(entry.trueClearCount),
          firstCharacterId: sanitizeCharacterId(entry.firstCharacterId),
          lastCharacterId: sanitizeCharacterId(entry.lastCharacterId),
          lastUnlockedAt: sanitizeCount(entry.lastUnlockedAt),
        };
      }
    }
    archive.totalSnapped = sanitizeCount(raw.totalSnapped);
    archive.totalDefied = sanitizeCount(raw.totalDefied);
    return archive;
  }

  function loadNarrativeArchive(storage, dataApi) {
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      const raw = storage?.getItem(ARCHIVE_STORAGE_KEY);
      return raw == null ? getDefaultArchive() : sanitizeArchive(JSON.parse(raw), dataApi);
    } catch {
      return getDefaultArchive();
    }
  }

  function saveNarrativeArchive(archive, storage, dataApi) {
    const sanitized = sanitizeArchive(archive, dataApi);
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      if (typeof storage?.setItem !== 'function') return { ok: false, archive: sanitized };
      storage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(sanitized));
      return { ok: true, archive: sanitized };
    } catch {
      return { ok: false, archive: sanitized };
    }
  }

  function recordUnlockedBlackBox(archive, logId, storage, dataApi) {
    const data = resolveData(dataApi);
    archive = sanitizeArchive(archive, data);
    if (!data.BLACK_BOX_LOGS.some(log => log.id === logId)) return { ok: false, archive };
    if (!archive.unlockedBlackBoxIds.includes(logId)) archive.unlockedBlackBoxIds.push(logId);
    return saveNarrativeArchive(archive, storage, data);
  }

  function recordUnlockedEnding(archive, endingId, meta, storage, dataApi) {
    const data = resolveData(dataApi);
    archive = sanitizeArchive(archive, data);
    if (!ENDING_ORDER.includes(endingId) || !Object.hasOwn(data.ENDINGS, endingId)) return { ok: false, archive };
    const previous = archive.unlockedEndings[endingId];
    const characterId = sanitizeCharacterId(meta?.characterId);
    const isTrue = Boolean(meta?.trueClear);
    archive.unlockedEndings[endingId] = {
      count: (previous?.count ?? 0) + 1,
      trueClear: Boolean(previous?.trueClear || isTrue),
      trueClearCount: (previous?.trueClearCount ?? 0) + (isTrue ? 1 : 0),
      firstCharacterId: previous ? previous.firstCharacterId : characterId,
      lastCharacterId: characterId,
      lastUnlockedAt: sanitizeCount(meta?.unlockedAt ?? meta?.lastUnlockedAt ?? meta?.now) || Date.now(),
    };
    return saveNarrativeArchive(archive, storage, data);
  }

  function recordDecreeArchiveStat(archive, outcome, storage, dataApi) {
    const data = resolveData(dataApi);
    archive = sanitizeArchive(archive, data);
    if (outcome === 'snapped') archive.totalSnapped++;
    else if (outcome === 'defied') archive.totalDefied++;
    else return { ok: false, archive };
    return saveNarrativeArchive(archive, storage, data);
  }

  const API = {
    ARCHIVE_STORAGE_KEY, createNarrativeRunState, ensureRunNarrative, drawActDecree,
    drawActDecreeChoices, acceptActDecree,
    recordBattleOutcome, recordNodeVisit, sacrificeCardForDecree,
    resolvePendingCleanseChoice, cleanseDecreeCurse, settleUnfinishedDecreeOnActEnd,
    getRunNarrativeBattleModifiers, unlockNextBlackBox,
    getFinalDecisionChoices, resolveEnding, getDefaultArchive, sanitizeArchive,
    loadNarrativeArchive, saveNarrativeArchive, recordUnlockedBlackBox, recordUnlockedEnding,
    recordDecreeArchiveStat,
  };
  globalThis.AbyssCardNarrative = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
