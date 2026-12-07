(function () {
  'use strict';

  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) deepFreeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const REGULAR_ACT_COUNT = 5;
  const HIDDEN_ACT_NUMBER = 6;

  const ACTS = deepFreeze([
    { act: 1, name: '浅海前哨', depth: '200m → 1000m', zone: 'shallow', bossTemplateId: 'boss_leviathan', isHidden: false },
    { act: 2, name: '暮光暗流', depth: '1000m → 2500m', zone: 'twilight', bossTemplateId: 'boss_siren', isHidden: false },
    { act: 3, name: '午夜海沟', depth: '2500m → 4500m', zone: 'midnight', bossTemplateId: 'boss_titan', isHidden: false },
    { act: 4, name: '沉没反应堆', depth: '4500m → 6500m', zone: 'reactor', bossTemplateId: 'boss_warden', isHidden: false },
    { act: 5, name: '绝对深渊', depth: '6500m → 9000m', zone: 'abyss', bossTemplateId: 'boss_abyss_zero', isHidden: false },
    { act: 6, name: '终局裂隙 · 里深渊', depth: '∞ · 奇点深渊', zone: 'hidden_abyss', bossTemplateId: 'boss_abyss_omega', isHidden: true },
  ]);

  const NODE_TYPES = deepFreeze({
    combat: { id: 'combat', name: '遭遇战', icon: '⚔️', desc: '击退巡游生物，打捞残骸并获取卡牌。' },
    elite: { id: 'elite', name: '精英战', icon: '☠️', desc: '迎战高危深海生物，打捞更多残骸。' },
    event: { id: 'event', name: '未知信号', icon: '❔', desc: '调查异常信号，决定是否承担风险。' },
    shop: { id: 'shop', name: '残骸黑市', icon: '⚓', desc: '用残骸交易卡牌、维修核心或移除卡牌。' },
    rest: { id: 'rest', name: '补给站', icon: '🔧', desc: '维修核心、升级卡牌或在焊接台移植印记。' },
    boss: { id: 'boss', name: '深渊首领', icon: '👑', desc: '击败镇守海沟的巨兽。' },
  });

  const NODE_WEIGHTS = [
    ['combat', 45], ['elite', 15], ['event', 20], ['shop', 10], ['rest', 10],
  ];
  const ROW_MATCHINGS = [[0, 1, 2], [1, 0, 2], [0, 2, 1]];

  function randomIndex(length, rng) {
    const sample = rng();
    const index = Number.isFinite(sample) ? Math.floor(sample * length) : 0;
    return Math.max(0, Math.min(length - 1, index));
  }

  function drawNodeType(adjacentTypes, rng) {
    const candidates = NODE_WEIGHTS.filter(([type]) =>
      (type !== 'shop' && type !== 'rest') || !adjacentTypes.has(type));
    const total = candidates.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = randomIndex(total, rng);
    for (const [type, weight] of candidates) {
      if (roll < weight) return type;
      roll -= weight;
    }
  }

  function createRunMap(act = 1, rng = Math.random) {
    const isHidden = act === HIDDEN_ACT_NUMBER;
    const restCol = isHidden ? 4 : 8;
    const createNode = (col, row, type = null) => ({
      id: `a${act}_c${col}_r${row}`, act, col, row, type, nextIds: [], visited: false,
    });
    const columns = Array.from({ length: restCol + 1 }, (_, col) => {
      const type = col === 0 ? 'combat' : col === restCol ? 'rest' : null;
      return Array.from({ length: 3 }, (_, row) => createNode(col, row, type));
    });
    const boss = createNode(restCol + 1, 1, 'boss');
    columns.push([boss]);

    for (let col = 0; col < restCol; col++) {
      const nextColumn = columns[col + 1];
      // Match all three rows first so the optional branches cannot leave a node unreachable.
      const matching = ROW_MATCHINGS[randomIndex(ROW_MATCHINGS.length, rng)];
      for (const node of columns[col]) {
        const matched = nextColumn[matching[node.row]];
        node.nextIds.push(matched.id);
        if (randomIndex(2, rng) === 0) {
          const branches = nextColumn.filter(next => next !== matched && Math.abs(next.row - node.row) <= 1);
          node.nextIds.push(branches[randomIndex(branches.length, rng)].id);
        }
      }
    }
    for (const node of columns[restCol]) node.nextIds.push(boss.id);

    if (isHidden) {
      // Compact high-pressure hidden abyss gauntlet: guaranteed elites & black market before final rest + True Boss.
      const openNodes = columns.slice(1, restCol).flat();
      for (const type of ['elite', 'elite', 'elite', 'shop', 'event']) {
        if (!openNodes.length) break;
        const [node] = openNodes.splice(randomIndex(openNodes.length, rng), 1);
        node.type = type;
      }
      for (const node of openNodes) {
        node.type = randomIndex(10, rng) < 4 ? 'elite' : 'combat';
      }
      return columns.flat();
    }

    // Reserve the early rest stop before adding the column that leads to mandatory rest stops.
    const openNodes = columns.slice(1, restCol - 1).flat();
    const [rest] = openNodes.splice(randomIndex(openNodes.length, rng), 1);
    rest.type = 'rest';
    openNodes.push(...columns[restCol - 1]);
    for (const type of ['shop', 'event', 'event', 'elite', 'elite']) {
      const [node] = openNodes.splice(randomIndex(openNodes.length, rng), 1);
      node.type = type;
    }
    for (const node of openNodes) {
      const incoming = columns[node.col - 1].filter(prev => prev.nextIds.includes(node.id));
      const outgoing = columns[node.col + 1].filter(next => node.nextIds.includes(next.id));
      const adjacentTypes = new Set([...incoming, ...outgoing].map(neighbor => neighbor.type));
      node.type = drawNodeType(adjacentTypes, rng);
    }
    return columns.flat();
  }

  let characterApi;
  function getCharacterApi() {
    if (characterApi !== undefined) return characterApi;
    if (globalThis.AbyssCardCharacters) characterApi = globalThis.AbyssCardCharacters;
    else if (typeof require === 'function') {
      try { characterApi = require('./card-characters.js'); } catch { characterApi = null; }
    } else characterApi = null;
    return characterApi;
  }

  let relicApi;
  function getRelicApi() {
    if (relicApi !== undefined) return relicApi;
    if (globalThis.AbyssCardRelics) relicApi = globalThis.AbyssCardRelics;
    else if (typeof require === 'function') {
      try { relicApi = require('./card-relics.js'); } catch { relicApi = null; }
    } else relicApi = null;
    return relicApi;
  }

  function resolveRunCharacterDef(characterId) {
    const api = getCharacterApi();
    if (!api) return null;
    if (typeof api.resolveCharacterDef === 'function') return api.resolveCharacterDef(characterId);
    if (typeof api.getCharacterDef === 'function') {
      return api.getCharacterDef(characterId) ?? api.getCharacterDef('noah');
    }
    if (api.CHARACTERS) {
      return Object.hasOwn(api.CHARACTERS, characterId) ? api.CHARACTERS[characterId] : api.CHARACTERS.noah;
    }
    return null;
  }

  function createRunState({ deck, characterId = 'noah', relicIds, hp, maxHp, wreckage = 60, act = 1, rng = Math.random, mode = 'standard', seed = null, dailyDateKey = null }) {
    const charDef = resolveRunCharacterDef(characterId);
    const resolvedCharId = charDef?.id || characterId || 'noah';
    const resolvedMaxHp = maxHp ?? charDef?.maxHp ?? 80;
    const resolvedHp = hp ?? resolvedMaxHp;
    const resolvedDeck = deck ?? (charDef ? charDef.starterDeck.map(id => ({ id })) : []);
    const starterRelicId = charDef?.starterRelicId || getRelicApi()?.getStarterRelicId?.(resolvedCharId) || null;
    const resolvedRelics = Array.isArray(relicIds)
      ? [...new Set(relicIds.filter(Boolean))]
      : (starterRelicId ? [starterRelicId] : []);
    return {
      characterId: resolvedCharId,
      relicIds: resolvedRelics,
      mode: mode === 'daily' ? 'daily' : 'standard',
      seed: seed ? String(seed) : null,
      dailyDateKey: dailyDateKey ? String(dailyDateKey) : null,
      rngCalls: typeof rng?.getCalls === 'function' ? rng.getCalls() : 0,
      act, hp: resolvedHp, maxHp: resolvedMaxHp, wreckage, removalCount: 0,
      deck: resolvedDeck.map((card, index) => ({
        uid: `run_${index}`, id: card.id, upgraded: Boolean(card.upgraded), welded: card.welded || null,
      })),
      map: createRunMap(act, rng),
      currentNodeId: null,
      completedNodeIds: [],
      seenEventIds: [],
      pendingNextBattleBuffs: { shield: 0, corruption: 0 },
      hiddenEndingRoute: null,
      status: 'map',
    };
  }

  function getAvailableNodeIds(run) {
    if (run.currentNodeId === null) return run.map.filter(node => node.col === 0).map(node => node.id);
    const current = run.map.find(node => node.id === run.currentNodeId);
    return current?.nextIds.filter(id => run.map.some(node => node.id === id && !node.visited)) ?? [];
  }

  function selectMapNode(run, nodeId) {
    if (!getAvailableNodeIds(run).includes(nodeId)) return { ok: false, run, node: null };
    const node = { ...run.map.find(entry => entry.id === nodeId), visited: true };
    return {
      ok: true,
      run: {
        ...run,
        map: run.map.map(entry => entry.id === nodeId ? node : entry),
        currentNodeId: nodeId,
        completedNodeIds: [...run.completedNodeIds, nodeId],
      },
      node,
    };
  }

  function changeHp(run, amount) {
    return Math.max(0, Math.min(run.maxHp, run.hp + amount));
  }

  function advanceToNextAct(run, rng = Math.random) {
    if (run.act >= REGULAR_ACT_COUNT) return run;
    const act = run.act + 1;
    return {
      ...run,
      act,
      hp: changeHp(run, Math.round(run.maxHp * 0.35)),
      map: createRunMap(act, rng),
      currentNodeId: null,
      completedNodeIds: [],
    };
  }

  function enterHiddenAct(run, endingRoute = 'silent_vigil', rng = Math.random) {
    const act = HIDDEN_ACT_NUMBER;
    return {
      ...run,
      act,
      hiddenEndingRoute: endingRoute || 'silent_vigil',
      hp: changeHp(run, Math.round(run.maxHp * 0.5)),
      map: createRunMap(act, rng),
      currentNodeId: null,
      completedNodeIds: [],
    };
  }

  function getBattleWreckageReward(nodeType, rng = Math.random, runOrRelics = null) {
    let base = 0;
    switch (nodeType) {
      case 'combat': base = 28 + randomIndex(11, rng); break;
      case 'elite': base = 60 + randomIndex(19, rng); break;
      case 'boss': base = 95; break;
      default: return 0;
    }
    const relicIds = Array.isArray(runOrRelics) ? runOrRelics : runOrRelics?.relicIds;
    if (Array.isArray(relicIds) && relicIds.includes('relic_salvage_hook')) {
      return Math.round(base * 1.25);
    }
    return base;
  }

  function addRunRelic(run, relicId) {
    if (!relicId) return { ok: false, run };
    const existing = Array.isArray(run.relicIds) ? run.relicIds : [];
    if (existing.includes(relicId)) return { ok: false, run };
    const nextRelics = [...existing, relicId];
    let nextMaxHp = run.maxHp;
    let nextHp = run.hp;
    if (relicId === 'relic_crimson_coral') {
      nextMaxHp += 10;
      nextHp = Math.min(nextMaxHp, nextHp + 10);
    }
    return {
      ok: true,
      run: { ...run, relicIds: nextRelics, maxHp: nextMaxHp, hp: nextHp },
    };
  }

  function drawEliteRelicReward(run, relicsApi = getRelicApi(), rng = Math.random) {
    if (!relicsApi || typeof relicsApi.drawRelicChoices !== 'function') return null;
    const owned = Array.isArray(run?.relicIds) ? run.relicIds : [];
    const [picked] = relicsApi.drawRelicChoices(1, rng, owned);
    return picked ?? null;
  }

  function applyPostBattleRelicHeal(run) {
    const relicIds = Array.isArray(run?.relicIds) ? run.relicIds : [];
    const api = getRelicApi();
    const heal = api?.getPostBattleHealBonus ? api.getPostBattleHealBonus(relicIds)
      : (relicIds.includes('relic_selene_vial') ? 5 : 0) + (relicIds.includes('relic_repair_nanites') ? 6 : 0);
    if (heal <= 0) return { healed: 0, run };
    const nextHp = changeHp(run, heal);
    return { healed: nextHp - run.hp, run: { ...run, hp: nextHp } };
  }

  function applyEliteBonusUpgrade(run, rng = Math.random) {
    const candidates = run.deck.filter(card => !card.upgraded);
    if (!candidates.length) return { ok: false, run, upgradedCardUid: null, upgradedCardId: null };
    const card = candidates[randomIndex(candidates.length, rng)];
    return { ...applyRestUpgrade(run, card.uid), upgradedCardUid: card.uid, upgradedCardId: card.id };
  }

  function addCard(deck, id) {
    const usedUids = new Set(deck.map(card => card.uid));
    let index = deck.length;
    while (usedUids.has(`run_${index}`)) index++;
    return [...deck, { uid: `run_${index}`, id, upgraded: false, welded: null }];
  }

  function getRemovalPrice(run) {
    return 50 + (run.removalCount || 0) * 25;
  }

  function applyShopDiscount(price, run) {
    const relicIds = Array.isArray(run?.relicIds) ? run.relicIds : [];
    return relicIds.includes('relic_smuggler_badge') ? Math.round(price * 0.8) : price;
  }

  function createShopInventory(run, cardsApi, rng = Math.random, relicsApi = getRelicApi()) {
    const discounted = (base) => applyShopDiscount(base, run);
    const blackMarket = cardsApi.drawShopChoices(3, rng).map(id => {
      const originalPrice = cardsApi.getCardDef(id).price || 65;
      return {
        id, price: discounted(originalPrice), originalPrice, isBlackMarket: true, sold: false,
      };
    });
    const standard = cardsApi.drawRewardChoices(2, rng, [], { characterId: run?.characterId }).map(id => {
      const originalPrice = cardsApi.getCardDef(id).rarity === 'rare' ? 60 : 45;
      return {
        id, price: discounted(originalPrice), originalPrice, isBlackMarket: false, sold: false,
      };
    });
    const ownedRelics = Array.isArray(run?.relicIds) ? run.relicIds : [];
    const relicIds = relicsApi?.drawRelicChoices ? relicsApi.drawRelicChoices(2, rng, ownedRelics) : [];
    const relics = relicIds.map(id => {
      const def = relicsApi.getRelicDef(id);
      const originalPrice = def?.price || 85;
      return { id, price: discounted(originalPrice), originalPrice, sold: false };
    });
    const rawHealPrice = 35;
    const rawRemovalPrice = getRemovalPrice(run);
    return {
      cards: [...blackMarket, ...standard],
      relics,
      healPrice: discounted(rawHealPrice), originalHealPrice: rawHealPrice, healAmount: 20, healSold: false,
      removalPrice: discounted(rawRemovalPrice), originalRemovalPrice: rawRemovalPrice, removalSold: false,
    };
  }

  function buyShopRelic(run, shop, slotIndex) {
    const relics = Array.isArray(shop?.relics) ? shop.relics : [];
    const slot = Number.isInteger(slotIndex) ? relics[slotIndex] : undefined;
    if (!slot || slot.sold || run.wreckage < slot.price) return { ok: false, run, shop };
    const added = addRunRelic({ ...run, wreckage: run.wreckage - slot.price }, slot.id);
    if (!added.ok) return { ok: false, run, shop };
    const nextRelics = relics.map((entry, idx) => {
      if (idx === slotIndex) return { ...entry, sold: true };
      return slot.id === 'relic_smuggler_badge'
        ? { ...entry, price: applyShopDiscount(entry.originalPrice ?? entry.price, added.run) }
        : entry;
    });
    const nextCards = slot.id === 'relic_smuggler_badge'
      ? (shop.cards || []).map(c => ({ ...c, price: applyShopDiscount(c.originalPrice ?? c.price, added.run) }))
      : shop.cards;
    const nextHealPrice = slot.id === 'relic_smuggler_badge'
      ? applyShopDiscount(shop.originalHealPrice ?? shop.healPrice, added.run)
      : shop.healPrice;
    const nextRemovalPrice = slot.id === 'relic_smuggler_badge'
      ? applyShopDiscount(shop.originalRemovalPrice ?? shop.removalPrice, added.run)
      : shop.removalPrice;
    return {
      ok: true,
      run: added.run,
      shop: { ...shop, cards: nextCards, relics: nextRelics, healPrice: nextHealPrice, removalPrice: nextRemovalPrice },
    };
  }

  function buyShopCard(run, shop, slotIndex) {
    const slot = Number.isInteger(slotIndex) ? shop.cards[slotIndex] : undefined;
    if (!slot || slot.sold || run.wreckage < slot.price) return { ok: false, run, shop };
    const cards = [...shop.cards];
    cards[slotIndex] = { ...slot, sold: true };
    return {
      ok: true,
      run: { ...run, wreckage: run.wreckage - slot.price, deck: addCard(run.deck, slot.id) },
      shop: { ...shop, cards },
    };
  }

  function buyShopHeal(run, shop) {
    if (shop.healSold || run.wreckage < shop.healPrice) return { ok: false, run, shop };
    return {
      ok: true,
      run: { ...run, wreckage: run.wreckage - shop.healPrice, hp: changeHp(run, shop.healAmount) },
      shop: { ...shop, healSold: true },
    };
  }

  function buyShopRemoveCard(run, shop, cardUid) {
    if (shop.removalSold || run.wreckage < shop.removalPrice || run.deck.length <= 5 ||
        !run.deck.some(card => card.uid === cardUid)) return { ok: false, run, shop };
    return {
      ok: true,
      run: {
        ...run,
        wreckage: run.wreckage - shop.removalPrice,
        deck: run.deck.filter(card => card.uid !== cardUid),
        removalCount: (run.removalCount || 0) + 1,
      },
      shop: { ...shop, removalSold: true },
    };
  }

  const RUN_EVENTS = deepFreeze([
    {
      id: 'sunken_armory', title: '沉没军火库', icon: '📦',
      desc: '半截军用平台倒插在泥里。武器柜的指示灯还亮着，舱门却已被水压挤弯。',
      choices: [
        { id: 'breach', label: '切开武器柜', hint: '失去 8 HP，获得一张随机普通奖励卡。',
          effect: { hp: -8, action: 'reward_card', resultText: '切割器震裂了护板。武器柜里还有一张能用的作战卡。' } },
        { id: 'salvage', label: '拆卸外层护板', hint: '获得 30 残骸。',
          effect: { wreckage: 30, resultText: '机械臂拆下了三块完整的耐压护板。' } },
      ],
    },
    {
      id: 'black_box_fragment', title: '深渊黑匣子残片', icon: '💾',
      desc: '黑匣子正在重播一场早已结束的战斗。记录最后几秒时，它接上了一个未知频段。',
      choices: [
        { id: 'decode', label: '导入战斗记录', hint: '随机升级一张未升级的卡牌。',
          effect: { action: 'upgrade', resultText: '复原的战术记录完成了一张卡牌的升级。' } },
        { id: 'sell', label: '回收存储芯片', hint: '获得 35 残骸。',
          effect: { wreckage: 35, resultText: '你在未知信号开始应答之前拆下了存储芯片。' } },
      ],
    },
    {
      id: 'runaway_reactor', title: '失控反应堆', icon: '☢️',
      desc: '冷却管喷出的白雾遮住了反应堆铭牌。机械臂每靠近一步，辐射计的响声就更密一些。',
      choices: [
        { id: 'drain', label: '接驳反应堆', hint: '获得 50 残骸，下场战斗初始侵蚀 +15%。',
          effect: { wreckage: 50, corruption: 15, resultText: '反应堆的合金留了下来，异常读数也进了核心。' } },
        { id: 'vent', label: '转移冷却液', hint: '恢复 12 HP。',
          effect: { hp: 12, resultText: '冷却液流过受损的回路，核心温度降回安全区间。' } },
      ],
    },
    {
      id: 'drifting_buoy', title: '漂流声呐浮标', icon: '📡',
      desc: '浮标拖着断缆在洋流里打转。它的回波能标出附近猎手，也能在接战时扰乱对方的瞄准。',
      choices: [
        { id: 'calibrate', label: '接入预警系统', hint: '下场战斗获得 12 点初始护盾。',
          effect: { shield: 12, resultText: '预警系统已写入交战程序，护盾会提前展开。' } },
        { id: 'salvage', label: '打捞浮标电池', hint: '获得 20 残骸。',
          effect: { wreckage: 20, resultText: '应答灯熄了，打捞篮里多了一块完好的电池。' } },
      ],
    },
    {
      id: 'octopus_merchant', title: '机械章鱼商人', icon: '🐙',
      desc: '八条机械腕从废弃维修坞里伸出。一条递来黑市货单，另一条正用钳口敲着收款盒。',
      choices: [
        { id: 'trade', label: '买下密封货匣', hint: '支付 40 残骸，获得一张随机黑市卡牌。',
          effect: { wreckage: -40, action: 'shop_card', resultText: '章鱼收起废料，货匣上的军用封条随即松开。' } },
        { id: 'leave', label: '关闭交易频道', hint: '继续下潜。',
          effect: { resultText: '机械腕收回了货单，维修坞重新沉入黑暗。' } },
      ],
    },
    {
      id: 'coral_altar', title: '古代珊瑚祭坛', icon: '🪸',
      desc: '长满珊瑚的石环整齐地围着一道裂口。扫描光穿过裂口时，一段卡牌数据从终端上短暂消失。',
      choices: [
        { id: 'offer', label: '送入一段卡牌数据', hint: '随机移除一张卡牌并恢复 10 HP，牌组须超过 5 张。',
          effect: { action: 'remove', hp: 10, resultText: '石环吞下一张卡牌，渗出的矿物封住了核心的裂缝。' } },
        { id: 'collect', label: '采集脱落的珊瑚', hint: '获得 15 残骸。',
          effect: { wreckage: 15, resultText: '你收走了石环边缘的样本，终端上的数据没有变化。' } },
      ],
    },
    {
      id: 'cold_submarine', title: '冰冷潜艇舱室', icon: '🧊',
      desc: '舱门内侧结满了霜。急救柜还通着电，领航员的终端上留有一份未发送的战术档案。',
      choices: [
        { id: 'repair', label: '启动应急修复机', hint: '恢复 22 HP。',
          effect: { hp: 22, resultText: '修复机打出一张旧式纸带，核心的裂纹已经封合。' } },
        { id: 'recover', label: '拷贝战术档案', hint: '获得一张随机普通奖励卡。',
          effect: { action: 'reward_card', resultText: '一张作战卡从冻结的档案里恢复了出来。' } },
      ],
    },
    {
      id: 'void_whisper_rift', title: '虚空低语裂隙', icon: '🌀',
      desc: '海床裂口里传出的声音和你的通讯频率一致。它开始复述刚刚输入、尚未发送的航向指令。',
      choices: [
        { id: 'listen', label: '录下回声', hint: '获得一张随机黑市卡，下场战斗初始侵蚀 +20%。',
          effect: { action: 'shop_card', corruption: 20, resultText: '终端多出一张陌生的卡牌，关闭接收器后回声仍在继续。' } },
        { id: 'seal', label: '撑起隔离场', hint: '失去 5 HP，下场战斗获得 18 点初始护盾。',
          effect: { hp: -5, shield: 18, resultText: '启动隔离场烧坏了一段电路，剩余电荷已转入护盾。' } },
        { id: 'leave', label: '切断天线', hint: '继续下潜。',
          effect: { resultText: '通讯舱安静下来，只剩航向舵的转动声。' } },
      ],
    },
  ]);

  function drawRunEvent(run, rng = Math.random) {
    const unseen = RUN_EVENTS.filter(event => !run.seenEventIds.includes(event.id));
    return unseen.length ? unseen[randomIndex(unseen.length, rng)] : null;
  }

  function resolveRunEventChoice(run, eventId, choiceId, cardsApi, rng = Math.random) {
    const reject = resultText => ({ ok: false, run, resultText, gainedCardId: null });
    const event = RUN_EVENTS.find(entry => entry.id === eventId);
    const choice = event?.choices.find(entry => entry.id === choiceId);
    if (!choice || run.seenEventIds.includes(eventId)) return reject('此事件选项不可用。');

    const { action, hp = 0, wreckage = 0, shield = 0, corruption = 0, resultText } = choice.effect;
    if (run.wreckage + wreckage < 0) return reject('残骸不足。');

    let { deck, pendingNextBattleBuffs } = run;
    let gainedCardId = null;
    switch (action) {
      case 'reward_card':
      case 'shop_card': {
        const drawn = action === 'shop_card' ? cardsApi?.drawShopChoices?.(1, rng) :
          cardsApi?.drawRewardChoices?.(1, rng, [], { characterId: run.characterId });
        gainedCardId = drawn?.[0] ?? null;
        if (!gainedCardId) return reject('没有可获取的卡牌。');
        deck = addCard(deck, gainedCardId);
        break;
      }
      case 'upgrade': {
        const candidates = deck.filter(card => !card.upgraded);
        if (!candidates.length) return reject('没有可升级的卡牌。');
        const card = candidates[randomIndex(candidates.length, rng)];
        deck = applyRestUpgrade(run, card.uid).run.deck;
        break;
      }
      case 'remove': {
        if (deck.length <= 5) return reject('牌组至少须保留 5 张牌。');
        const card = deck[randomIndex(deck.length, rng)];
        deck = deck.filter(entry => entry.uid !== card.uid);
        break;
      }
    }
    if (shield || corruption) {
      pendingNextBattleBuffs = {
        shield: pendingNextBattleBuffs.shield + shield,
        corruption: pendingNextBattleBuffs.corruption + corruption,
      };
    }
    return {
      ok: true,
      run: {
        ...run, deck, pendingNextBattleBuffs,
        hp: changeHp(run, hp),
        wreckage: run.wreckage + wreckage,
        seenEventIds: [...run.seenEventIds, eventId],
      },
      resultText, gainedCardId,
    };
  }

  const WELD_SIGILS = deepFreeze({
    shield: { id: 'weld_shield', label: '+5 🛡️', effect: { kind: 'shield', value: 5 } },
    draw: { id: 'weld_draw', label: '+抽1牌', effect: { kind: 'draw', value: 1 } },
    purify: { id: 'weld_purify', label: '净化15%', effect: { kind: 'purify', value: 15 } },
    add_corruption: { id: 'weld_corrupt', label: '侵蚀+15%', effect: { kind: 'add_corruption', value: 15 } },
    apply_vulnerable: { id: 'weld_vuln', label: '易伤+1', effect: { kind: 'apply_vulnerable', value: 1 } },
    heal: { id: 'weld_heal', label: '+4 HP', effect: { kind: 'heal', value: 4 } },
    damage: { id: 'weld_dmg', label: '附伤+4', effect: { kind: 'damage_all', value: 4 } },
  });

  function getWeldSigilFromCard(def) {
    const kind = def?.effects?.[0]?.kind;
    return Object.hasOwn(WELD_SIGILS, kind) ? WELD_SIGILS[kind] : WELD_SIGILS.damage;
  }

  function applyRestHeal(run) {
    return { ...run, hp: changeHp(run, Math.round(run.maxHp * 0.3)) };
  }

  function applyRestUpgrade(run, cardUid) {
    const card = run.deck.find(entry => entry.uid === cardUid);
    if (!card || card.upgraded) return { ok: false, run };
    const deck = run.deck.map(entry => entry === card ? { ...entry, upgraded: true } : entry);
    return { ok: true, run: { ...run, deck } };
  }

  function applyRestWeld(run, sacrificeUid, targetUid, cardsApi) {
    if (sacrificeUid === targetUid || run.deck.length <= 5) return { ok: false, run };
    const sacrifice = run.deck.find(card => card.uid === sacrificeUid);
    const target = run.deck.find(card => card.uid === targetUid);
    if (!sacrifice || !target || target.welded) return { ok: false, run };
    const def = cardsApi.getCardDef(sacrifice.id, sacrifice.upgraded);
    if (!def) return { ok: false, run };
    const sigil = getWeldSigilFromCard(def);
    const deck = run.deck.filter(card => card !== sacrifice)
      .map(card => card === target ? { ...card, welded: sigil } : card);
    return { ok: true, run: { ...run, deck } };
  }

  function resolveCardWithWeld(cardInst, cardsApi) {
    const def = cardsApi.getCardDef(cardInst.id, cardInst.upgraded);
    if (!def || !cardInst.welded) return def;
    return {
      ...def,
      effects: [...def.effects, cardInst.welded.effect],
      desc: `${def.desc} [焊:${cardInst.welded.label}]`,
    };
  }

  const ACTIVE_RUN_STORAGE_KEY = 'abyss_card_v86_active_run_v1';

  function resolveRunStorage(storage) {
    if (storage) return storage;
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }

  function sanitizeSavedRun(rawRun) {
    if (!rawRun || typeof rawRun !== 'object') return null;
    const act = Number(rawRun.act);
    const hp = Number(rawRun.hp);
    const maxHp = Number(rawRun.maxHp);
    if (!Number.isInteger(act) || act < 1 || act > HIDDEN_ACT_NUMBER) return null;
    if (!Number.isFinite(hp) || hp <= 0 || !Number.isFinite(maxHp) || maxHp <= 0) return null;
    if (!Array.isArray(rawRun.deck) || !rawRun.deck.length) return null;
    if (!Array.isArray(rawRun.map) || !rawRun.map.length) return null;
    if (rawRun.status === 'victory' || rawRun.status === 'defeat') return null;
    return {
      ...rawRun,
      characterId: String(rawRun.characterId || 'noah'),
      relicIds: Array.isArray(rawRun.relicIds) ? [...new Set(rawRun.relicIds.filter(Boolean))] : [],
      mode: rawRun.mode === 'daily' ? 'daily' : 'standard',
      seed: rawRun.seed ? String(rawRun.seed) : null,
      dailyDateKey: rawRun.dailyDateKey ? String(rawRun.dailyDateKey) : null,
      rngCalls: Math.max(0, Math.floor(Number(rawRun.rngCalls) || 0)),
      act,
      hp: Math.min(maxHp, Math.max(1, Math.round(hp))),
      maxHp: Math.round(maxHp),
      wreckage: Math.max(0, Math.round(Number(rawRun.wreckage) || 0)),
      removalCount: Math.max(0, Math.floor(Number(rawRun.removalCount) || 0)),
      completedNodeIds: Array.isArray(rawRun.completedNodeIds) ? [...rawRun.completedNodeIds] : [],
      seenEventIds: Array.isArray(rawRun.seenEventIds) ? [...rawRun.seenEventIds] : [],
      pendingNextBattleBuffs: {
        shield: Math.max(0, Math.round(Number(rawRun.pendingNextBattleBuffs?.shield) || 0)),
        corruption: Math.max(0, Math.round(Number(rawRun.pendingNextBattleBuffs?.corruption) || 0)),
      },
      hiddenEndingRoute: rawRun.hiddenEndingRoute || null,
      status: rawRun.status || 'map',
    };
  }

  function saveActiveRun(run, storage, rngCallsOverride) {
    const store = resolveRunStorage(storage);
    const clean = sanitizeSavedRun(
      rngCallsOverride !== undefined && run ? { ...run, rngCalls: rngCallsOverride } : run
    );
    if (!store || typeof store.setItem !== 'function' || !clean) return false;
    try {
      const payload = { version: 1, savedAt: Date.now(), run: clean };
      store.setItem(ACTIVE_RUN_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function loadActiveRun(storage) {
    const store = resolveRunStorage(storage);
    if (!store || typeof store.getItem !== 'function') return null;
    try {
      const raw = store.getItem(ACTIVE_RUN_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const clean = sanitizeSavedRun(parsed?.run);
      if (!clean) return null;
      return {
        version: Number(parsed?.version) || 1,
        savedAt: Number(parsed?.savedAt) || Date.now(),
        run: clean,
      };
    } catch {
      return null;
    }
  }

  function clearActiveRun(storage) {
    const store = resolveRunStorage(storage);
    if (!store || typeof store.removeItem !== 'function') return false;
    try {
      store.removeItem(ACTIVE_RUN_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  const API = {
    ACTS, REGULAR_ACT_COUNT, HIDDEN_ACT_NUMBER, NODE_TYPES, createRunMap, createRunState, getAvailableNodeIds, selectMapNode,
    advanceToNextAct, enterHiddenAct, getBattleWreckageReward, applyEliteBonusUpgrade, getRemovalPrice, createShopInventory, buyShopCard,
    buyShopRelic, buyShopHeal, buyShopRemoveCard, addRunRelic, drawEliteRelicReward, applyPostBattleRelicHeal,
    RUN_EVENTS, drawRunEvent, resolveRunEventChoice,
    WELD_SIGILS, getWeldSigilFromCard, applyRestHeal, applyRestUpgrade, applyRestWeld, resolveCardWithWeld,
    ACTIVE_RUN_STORAGE_KEY, saveActiveRun, loadActiveRun, clearActiveRun,
  };
  globalThis.AbyssCardRun = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
