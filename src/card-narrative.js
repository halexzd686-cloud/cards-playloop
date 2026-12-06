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

  const FALLBACK_DATA = deepFreeze({
    DECREES: Object.fromEntries([
      ['kill_elite', 1, '斩首敕令', 'hunt', '⚔️', '赢得 1 场精英战斗。'],
      ['win_low_corruption', 2, '净化敕令', 'protocol', '🛡️', '赢得 2 场低于 50% 侵蚀的战斗。'],
      ['win_high_corruption', 2, '深潜敕令', 'protocol', '🌀', '赢得 2 场达到 50% 侵蚀的战斗。'],
      ['win_fast', 2, '速决敕令', 'hunt', '⚡', '在 4 回合内赢得战斗，完成 2 次。'],
      ['win_no_damage', 1, '无伤敕令', 'hunt', '🔰', '赢得 1 场未损失生命的战斗。'],
      ['sacrifice_rare_card', 1, '献祭敕令', 'sacrifice', '🔥', '献祭 1 张卡牌。'],
      ['visit_shop_or_event', 2, '探查敕令', 'protocol', '📡', '访问黑市或事件节点共 2 次。'],
      ['trigger_virtue', 3, '美德敕令', 'protocol', '✦', '在赢得的战斗中累计触发 3 次美德。'],
    ].map(([objectiveType, targetValue, name, category, icon, desc]) => {
      const id = `decree_${objectiveType}`;
      return [id, {
        id, name, category, icon, acts: [1, 2, 3, 4], deadlineBattles: 3, objectiveType, targetValue,
        flavor: '深海指挥部正在监听。', desc,
        rewardDesc: '获得 40 残骸，回复 8 HP，接收一道黑匣信号。',
        penaltyDesc: '失去 10 HP 和 20 残骸，下场战斗增加 15% 侵蚀。',
        reward: { wreckage: 40, relic: false, rareCard: false, heal: 8, maxHp: 0, blackBoxSignal: true },
        penalty: { hp: -10, wreckage: -20, nextCorruption: 15, statusCardId: null, markDefied: true },
      }];
    })),
    BLACK_BOX_LOGS: [
      [1, '初次回波', '声呐在关闭后仍收到了回应。'],
      [1, '失踪航标', '第二支潜队循着第一支潜队的信号失踪。'],
      [2, '深海脉搏', '分析员在侵蚀曲线中识别出同一个脉搏。'],
      [2, '指挥密令', '指挥部要求各潜队在限期内上报观测结果。'],
      [3, '零号档案', '先遣队将海床下的意识命名为 ABYSS-00。'],
      [4, '最后频道', 'ABYSS-06 把选择留给了下一艘潜艇。'],
    ].map(([act, title, summary], index) => {
      const serial = `0${index + 1}`;
      return {
        id: `abyss_${serial}`, code: `ABYSS-${serial}`, title, act,
        depth: ['200–1000m', '1000–3000m', '3000–6000m', '6000m+'][act - 1],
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
        epilogue: [choiceHint], quote: choiceHint,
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
    return run?.narrative ? run : { ...run, narrative: createNarrativeRunState() };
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
      id: decree.id, act, battlesLeft: decree.deadlineBattles, maxBattles: decree.deadlineBattles,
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

  function appendCard(run, id) {
    const deck = run.deck ?? [];
    const usedUids = new Set(deck.map(card => card.uid));
    let index = deck.length;
    while (usedUids.has(`run_${index}`)) index++;
    return { ...run, deck: [...deck, { uid: `run_${index}`, id, upgraded: false, welded: null }] };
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
    // The real card API can expose its whole class pool. Adapters can supply a few choices.
    const count = cardsApi.getCardDef ? (cardsApi.getRewardPool?.(options)?.length ?? 3) : 1;
    const choices = cardsApi.drawRewardChoices(count, rng, [], options);
    return choices.find(id => cardsApi.getCardDef?.(id)?.rarity === 'rare') ?? choices[0] ?? null;
  }

  function applyDecreeReward(run, reward, { cardsApi, relicsApi, rng = Math.random }) {
    const maxHpBonus = reward.maxHp || 0;
    const maxHp = run.maxHp + maxHpBonus;
    let nextRun = {
      ...run, maxHp, hp: Math.min(maxHp, run.hp + maxHpBonus + (reward.heal || 0)),
      wreckage: run.wreckage + (reward.wreckage || 0),
    };
    let gainedRelicId = null;
    if (reward.relic && relicsApi?.drawRelicChoices) {
      const owned = run.relicIds ?? [];
      const [relicId] = relicsApi.drawRelicChoices(1, rng, owned);
      if (relicId && !owned.includes(relicId)) {
        nextRun = addRewardRelic(nextRun, relicId);
        gainedRelicId = relicId;
      }
    }
    const gainedCardId = reward.rareCard && cardsApi?.drawRewardChoices
      ? drawRewardCard(nextRun, cardsApi, rng) : null;
    if (gainedCardId) nextRun = appendCard(nextRun, gainedCardId);
    return { run: nextRun, gainedRelicId, gainedCardId };
  }

  function applyDecreePenalty(run, penalty, cardsApi) {
    const buffs = run.pendingNextBattleBuffs ?? { shield: 0, corruption: 0 };
    const nextRun = {
      ...run,
      hp: Math.max(1, run.hp + (penalty.hp || 0)),
      wreckage: Math.max(0, run.wreckage + (penalty.wreckage || 0)),
      pendingNextBattleBuffs: { ...buffs, corruption: (buffs.corruption || 0) + (penalty.nextCorruption || 0) },
    };
    const statusId = penalty.statusCardId;
    if (!statusId || (cardsApi && !cardsApi.getCardDef?.(statusId))) return nextRun;
    return appendCard(nextRun, statusId);
  }

  function advanceDecree(run, def, amount, battlesSpent, opts) {
    const { narrative } = run;
    const active = narrative.activeDecree;
    const { id, act, targetValue } = active;
    const progress = active.progress + amount;
    const snapped = progress >= targetValue;
    const battlesLeft = snapped ? active.battlesLeft : Math.max(0, active.battlesLeft - battlesSpent);
    const decreeEvent = {
      type: 'progress', decreeId: id, progress, targetValue, battlesLeft,
      gainedRelicId: null, gainedCardId: null, reward: null, penalty: null,
    };
    if (snapped) {
      const reward = def.reward ?? {};
      const result = applyDecreeReward(run, reward, opts);
      run = result.run;
      Object.assign(decreeEvent, { type: 'snapped', reward, gainedRelicId: result.gainedRelicId, gainedCardId: result.gainedCardId });
    } else if (battlesLeft === 0) {
      const penalty = def.penalty ?? {};
      run = applyDecreePenalty(run, penalty, opts.cardsApi);
      Object.assign(decreeEvent, { type: 'defied', penalty });
    } else {
      const activeDecree = { ...active, progress, battlesLeft };
      return { run: { ...run, narrative: { ...narrative, activeDecree } }, decreeEvent };
    }

    const outcome = decreeEvent.type;
    const counter = outcome === 'snapped' ? 'snappedCount' : 'defiedCount';
    return {
      run: { ...run, narrative: {
        ...narrative,
        activeDecree: null,
        [counter]: narrative[counter] + 1,
        decreeHistory: [...narrative.decreeHistory, { id, act, outcome }],
      } },
      decreeEvent,
    };
  }

  function battleProgress(objectiveType, summary, virtues) {
    switch (objectiveType) {
      case 'kill_elite': return Number(summary.nodeType === 'elite');
      case 'win_low_corruption': return Number(summary.endCorruption < 50);
      case 'win_high_corruption': return Number(summary.endCorruption >= 50);
      case 'win_fast': return Number(summary.turns <= 4);
      case 'win_no_damage': return Number(summary.hpLost === 0);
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
    return advanceDecree(nextRun, def, battleProgress(def.objectiveType, battleSummary, virtues), 1, opts);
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
    archive.unlockedEndings[endingId] = {
      count: (previous?.count ?? 0) + 1,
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
    recordBattleOutcome, recordNodeVisit, sacrificeCardForDecree, unlockNextBlackBox,
    getFinalDecisionChoices, resolveEnding, getDefaultArchive, sanitizeArchive,
    loadNarrativeArchive, saveNarrativeArchive, recordUnlockedBlackBox, recordUnlockedEnding,
    recordDecreeArchiveStat,
  };
  globalThis.AbyssCardNarrative = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
