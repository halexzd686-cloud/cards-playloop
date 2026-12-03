(function () {
  'use strict';

  const ENEMY_TEMPLATES = {
    crab: {
      name: '深海甲壳兽', sprite: 'art/sprite/crab.png', hp: 24,
      intents: [{ kind: 'attack', value: 6 }, { kind: 'attack_defend', attack: 4, defend: 4 }],
    },
    jelly: {
      name: '电弧水母', sprite: 'art/sprite/jelly.png', hp: 20,
      intents: [{ kind: 'multi_attack', value: 3, hits: 2 }, { kind: 'attack', value: 7 }],
    },
    eel: {
      name: '高压电鳗', sprite: 'art/sprite/eel.svg', hp: 23,
      intents: [{ kind: 'attack', value: 7 }, { kind: 'multi_attack', value: 3, hits: 3 }],
    },
    aegis: {
      name: '护盾守卫', sprite: 'art/sprite/aegis.svg', hp: 28,
      intents: [{ kind: 'defend', value: 8 }, { kind: 'attack_defend', attack: 6, defend: 4 }],
    },
    splitter: {
      name: '分裂母体', sprite: 'art/sprite/splitter.svg', hp: 26,
      intents: [{ kind: 'attack', value: 5 }, { kind: 'multi_attack', value: 2, hits: 3 }],
    },
    jammer: {
      name: '脉冲干扰鳐', sprite: 'art/sprite/jammer.svg', hp: 24,
      intents: [{ kind: 'corrupt', attack: 5, corruption: 12 }, { kind: 'attack', value: 7 }],
    },
    phantom: {
      name: '幽灵潜行体', sprite: 'art/sprite/phantom.svg', hp: 22,
      intents: [{ kind: 'attack_defend', attack: 5, defend: 5 }, { kind: 'attack', value: 8 }],
    },
    giant: {
      name: '重甲巨兽', sprite: 'art/sprite/giant.png', hp: 34,
      intents: [{ kind: 'defend', value: 6 }, { kind: 'attack', value: 11 }],
    },
    boss_leviathan: {
      name: '深渊利维坦', sprite: 'art/sprite/boss-leviathan.svg', hp: 78,
      intents: [
        { kind: 'attack_defend', attack: 10, defend: 7 },
        { kind: 'multi_attack', value: 5, hits: 3 },
        { kind: 'attack', value: 16 },
      ],
    },
    boss_siren: {
      name: '深海塞壬', sprite: 'art/sprite/boss-siren.svg', hp: 68,
      intents: [
        { kind: 'corrupt', attack: 8, corruption: 20 },
        { kind: 'attack_defend', attack: 10, defend: 6 },
        { kind: 'multi_attack', value: 4, hits: 3 },
      ],
    },
  };
  for (const template of Object.values(ENEMY_TEMPLATES)) {
    template.intents.forEach(Object.freeze);
    Object.freeze(template.intents);
    Object.freeze(template);
  }
  Object.freeze(ENEMY_TEMPLATES);

  const RESONANCE_THRESHOLD = 50;
  const MAX_VIRTUE_USES = 2;
  const VIRTUE_NODES = Object.freeze([
    Object.freeze({
      id: 'pure_prism', name: '纯净棱镜', threshold: 0, icon: '💎',
      desc: '侵蚀归 0% 时充能：免费获得 10 点护盾并抽 1 张牌',
    }),
    Object.freeze({
      id: 'resonant_surge', name: '深渊放电', threshold: RESONANCE_THRESHOLD, icon: '⚡',
      desc: '跨过 50% 侵蚀线时充能：免费对全体造成 10 点伤害并回复 1 点电力',
    }),
    Object.freeze({
      id: 'critical_nova', name: '禁忌超载', threshold: 80, icon: '🟣',
      desc: '跨过 80% 临界线时充能：免费对全体造成 18 点伤害并抽 2 张牌，自身侵蚀 +10%',
    }),
  ]);
  const VIRTUE_EFFECTS = {
    pure_prism: { effects: [{ kind: 'shield', value: 10 }, { kind: 'draw', value: 1 }] },
    resonant_surge: {
      vfx: 'abyss', effects: [{ kind: 'damage_all', value: 10 }, { kind: 'gain_power', value: 1 }],
    },
    critical_nova: {
      vfx: 'abyss', effects: [{ kind: 'damage_all', value: 18 }, { kind: 'draw', value: 2 },
        { kind: 'add_corruption', value: 10 }],
    },
  };

  const DICE_CATALOG = {
    prism_die: { id: 'prism_die', name: '净海棱镜骰', color: '#54e8ff', faces: [
      { id: 'purify_15', label: '净化 -15%', icon: '✨', vfx: 'sonar', effects: [{ kind: 'purify', value: 15 }] },
      { id: 'shield_6', label: '护盾 +6', icon: '🛡️', vfx: 'shield', effects: [{ kind: 'shield', value: 6 }] },
      { id: 'purify_shield', label: '净化-10% · 盾+4', icon: '💠', vfx: 'shield', effects: [
        { kind: 'purify', value: 10 }, { kind: 'shield', value: 4 },
      ] },
      { id: 'draw_1', label: '抽 1 牌', icon: '🃏', vfx: 'sonar', effects: [{ kind: 'draw', value: 1 }] },
      { id: 'heal_4', label: '修复 +4 HP', icon: '💚', vfx: 'shield', effects: [{ kind: 'heal', value: 4 }] },
      { id: 'corrupt_10_power', label: '侵蚀+10% · 电力+1', icon: '⚡', vfx: 'abyss', effects: [
        { kind: 'add_corruption', value: 10 }, { kind: 'gain_power', value: 1 },
      ] },
    ] },
    abyss_die: { id: 'abyss_die', name: '深渊过载骰', color: '#c084fc', faces: [
      { id: 'corrupt_15_dmg_8', label: '全体8伤 · 侵蚀+15%', icon: '🟣', vfx: 'abyss', effects: [
        { kind: 'damage_all', value: 8 }, { kind: 'add_corruption', value: 15 },
      ] },
      { id: 'corrupt_20_power', label: '电力+1 · 侵蚀+20%', icon: '⚡', vfx: 'abyss', effects: [
        { kind: 'gain_power', value: 1 }, { kind: 'add_corruption', value: 20 },
      ] },
      { id: 'vuln_all_1', label: '全体易伤1 · 侵蚀+10%', icon: '🎯', vfx: 'sonar', effects: [
        { kind: 'apply_vulnerable', value: 1 }, { kind: 'add_corruption', value: 10 },
      ] },
      { id: 'dmg_10_corrupt_10', label: '全体6伤 · 侵蚀+10%', icon: '💥', vfx: 'pulse', effects: [
        { kind: 'damage_all', value: 6 }, { kind: 'add_corruption', value: 10 },
      ] },
      { id: 'purify_10_dmg_5', label: '净化-10% · 全体5伤', icon: '❄️', vfx: 'sonar', effects: [
        { kind: 'purify', value: 10 }, { kind: 'damage_all', value: 5 },
      ] },
      { id: 'corrupt_25_draw_2', label: '抽2牌 · 侵蚀+25%', icon: '👁️', vfx: 'abyss', effects: [
        { kind: 'draw', value: 2 }, { kind: 'add_corruption', value: 25 },
      ] },
    ] },
  };
  for (const die of Object.values(DICE_CATALOG)) {
    for (const face of die.faces) {
      face.effects.forEach(Object.freeze);
      Object.freeze(face.effects);
      Object.freeze(face);
    }
    Object.freeze(die.faces);
    Object.freeze(die);
  }
  Object.freeze(DICE_CATALOG);

  const BOSS_IDS = ['boss_leviathan', 'boss_siren'];
  const ENEMY_IDS = Object.keys(ENEMY_TEMPLATES).filter(id => !BOSS_IDS.includes(id));
  const ENCOUNTER_SCALES = new Map([
    ['combat', { hp: 1, damage: 1 }],
    ['elite', { hp: 1.35, damage: 1.2 }],
    ['boss', { hp: 1.15, damage: 1.1 }],
  ]);

  function randomIndex(length, rng) {
    const sample = rng();
    const index = Number.isFinite(sample) ? Math.floor(sample * length) : 0;
    return Math.max(0, Math.min(length - 1, index));
  }

  function createEncounter(act = 1, type = 'combat', rng = Math.random) {
    const stage = Math.min(4, Math.max(1, Math.trunc(act) || 1));
    const pool = type === 'boss' ? BOSS_IDS : ENEMY_IDS;
    const count = type === 'combat' ? [1, 2, 2, 3][stage - 1] : 1;
    const scale = ENCOUNTER_SCALES.get(type) ?? ENCOUNTER_SCALES.get('combat');
    const hpScale = (1 + 0.22 * (stage - 1)) * scale.hp;
    const damageScale = (1 + 0.15 * (stage - 1)) * scale.damage;
    const scaleDamage = value => Math.round(value * damageScale);

    return Array.from({ length: count }, (_, index) => {
      const templateId = pool[randomIndex(pool.length, rng)];
      const template = ENEMY_TEMPLATES[templateId];
      const hp = Math.round(template.hp * hpScale);
      const intents = template.intents.map(intent => {
        if ('attack' in intent) return { ...intent, attack: scaleDamage(intent.attack) };
        if (intent.kind === 'defend') return { ...intent };
        return { ...intent, value: scaleDamage(intent.value) };
      });
      return {
        id: `${templateId}-${index + 1}`, templateId, name: template.name, sprite: template.sprite,
        hp, maxHp: hp, shield: 0, vulnerable: 0, weak: 0, burn: 0,
        intents, intentIndex: 0, intent: intents[0],
      };
    });
  }

  function normalizeDeck(deck) {
    const reservedUids = new Set(deck.map(card => card?.uid));
    const usedUids = new Set();
    let nextUid = 1;
    return deck.map(entry => {
      const card = typeof entry === 'string' ? { id: entry } : entry;
      let uid = card.uid;
      if (uid == null || usedUids.has(uid)) {
        do {
          uid = `card-${nextUid++}`;
        } while (reservedUids.has(uid));
      }
      usedUids.add(uid);
      return { uid, id: card.id, upgraded: card.upgraded === true };
    });
  }

  function shuffle(cards, rng) {
    for (let index = cards.length - 1; index > 0; index--) {
      const other = randomIndex(index + 1, rng);
      [cards[index], cards[other]] = [cards[other], cards[index]];
    }
  }

  function drawCards(state, count, rng) {
    for (let index = 0; index < count; index++) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = state.discardPile;
        state.discardPile = [];
        shuffle(state.drawPile, rng);
      }
      state.hand.push(state.drawPile.pop());
    }
  }

  function startPlayerTurn(state, rng) {
    const player = state.player;
    player.shield = 0;
    player.power = player.maxPower;
    player.cardsPlayedThisTurn = 0;
    player.virtues = Object.fromEntries(VIRTUE_NODES.map(({ id, threshold }) => {
      const meetsThreshold = threshold === 0 ? player.corruption === 0 : player.corruption >= threshold;
      return [id, { ready: player.virtues?.[id]?.ready === true || meetsThreshold, usedThisTurn: 0 }];
    }));
    player.rerolls = 1;
    drawCards(state, state.drawPerTurn, rng);
    // Keep dice rolls after any shuffle needed to draw the turn's hand.
    state.dice = Object.values(DICE_CATALOG).map(({ id, faces }, index) => {
      const faceIndex = randomIndex(faces.length, rng);
      return { instanceId: `die_t${state.turn}_${index}`, dieId: id, faceIndex, face: faces[faceIndex], used: false };
    });
  }

  function updatePhase(state) {
    if (state.player.hp <= 0) state.phase = 'defeat';
    else if (state.enemies.every(enemy => enemy.hp <= 0)) state.phase = 'victory';
  }

  function createBattleState({
    deck = [], enemies = [], maxHp = 80, hp = 80, maxPower = 3, drawPerTurn = 5, rng = Math.random,
  } = {}) {
    const drawPile = normalizeDeck(deck);
    shuffle(drawPile, rng);
    const state = {
      player: {
        hp: Math.max(0, Math.min(hp, maxHp)), maxHp, shield: 0, power: maxPower, maxPower,
        corruption: 0, cardsPlayedThisTurn: 0,
      },
      enemies: enemies.map((enemy, index) => {
        const intents = (enemy.intents ?? (enemy.intent ? [enemy.intent] : [])).map(intent => ({ ...intent }));
        const intentIndex = intents.length ? (enemy.intentIndex ?? 0) % intents.length : 0;
        return {
          id: `enemy-${index + 1}`, maxHp: enemy.hp, shield: 0, vulnerable: 0, weak: 0, burn: 0,
          ...enemy, intents, intentIndex, intent: intents[intentIndex] ?? null,
        };
      }),
      phase: 'player', turn: 1, drawPerTurn,
      drawPile, hand: [], discardPile: [], exhaustPile: [], vfxEvents: [],
    };
    startPlayerTurn(state, rng);
    updatePhase(state);
    return state;
  }

  function copyForAction(state) {
    const virtues = Object.fromEntries(VIRTUE_NODES.map(({ id }) => [
      id, { ready: false, usedThisTurn: 0, ...state.player.virtues?.[id] },
    ]));
    return {
      ...state,
      player: { ...state.player, virtues },
      enemies: state.enemies.map(enemy => ({ ...enemy })),
      hand: [...state.hand],
      drawPile: [...state.drawPile],
      discardPile: [...state.discardPile],
      exhaustPile: [...state.exhaustPile],
      vfxEvents: [],
    };
  }

  function resolveCard(card, catalog = globalThis.AbyssCards) {
    if (typeof catalog === 'function') return catalog(card.id, card.upgraded);
    if (typeof catalog?.getCardDef === 'function') return catalog.getCardDef(card.id, card.upgraded);
    const cards = catalog?.CARDS ?? catalog;
    if (!cards || !Object.hasOwn(cards, card.id)) return null;
    const def = cards[card.id];
    return card.upgraded && def?.upgraded ? { ...def, ...def.upgraded } : def;
  }

  function getEffectiveCardCost(state, def) {
    if (state?.player?.corruption >= RESONANCE_THRESHOLD && Number.isFinite(def?.resonantCost)) {
      return Math.max(0, Math.floor(def.resonantCost));
    }
    return Math.max(0, Math.floor(def?.cost || 0));
  }

  function validatePlay(state, handIndex, targetEnemyId, catalog) {
    if (state.phase !== 'player') return { reason: 'battle-ended' };
    const card = Number.isInteger(handIndex) ? state.hand[handIndex] : null;
    if (!card) return { reason: 'invalid-card' };
    const def = resolveCard(card, catalog);
    if (!def) return { reason: 'unknown-card' };
    const cost = getEffectiveCardCost(state, def);
    if (state.player.power < cost) return { reason: 'insufficient-power' };
    if (def.target === 'enemy') {
      const targetIndex = state.enemies.findIndex(enemy => enemy.id === targetEnemyId && enemy.hp > 0);
      if (targetIndex === -1) return { reason: 'invalid-target' };
      return { def, cost, targetIndex };
    }
    return { def, cost };
  }

  function canPlayCard(state, handIndex, targetEnemyId, getCardDef) {
    return !validatePlay(state, handIndex, targetEnemyId, getCardDef).reason;
  }

  function takeDamage(target, amount) {
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  }

  function hitEnemy(state, enemy, amount, vfx) {
    const hadShield = enemy.shield > 0;
    takeDamage(enemy, amount);
    state.vfxEvents.push({
      kind: 'hit', vfx, targetId: enemy.id, amount,
      shieldBroken: hadShield && enemy.shield === 0, killed: enemy.hp === 0,
    });
  }

  function attackEnemy(state, enemy, base, vfx,
    resonant = state.player.corruption >= RESONANCE_THRESHOLD && state.player.corruption < 100) {
    if (!enemy || enemy.hp <= 0) return;
    const corruptionMult = resonant ? 1.35 : 1;
    const vulnerableMult = enemy.vulnerable > 0 ? 1.5 : 1;
    hitEnemy(state, enemy, Math.round(base * corruptionMult * vulnerableMult), vfx);
  }

  function addCorruption(state, amount) {
    const player = state.player;
    player.corruption += amount;
    if (player.corruption >= 100) {
      const damage = 12;
      player.hp = Math.max(0, player.hp - damage);
      player.corruption = 30;
      state.vfxEvents.push({ kind: 'backlash', amount: damage });
    }
  }

  function armVirtues(state, previousCorruption) {
    const { corruption, virtues } = state.player;
    if (previousCorruption === corruption) return;
    for (const { id, threshold } of VIRTUE_NODES) {
      const crossed = threshold === 0 ? previousCorruption > 0 && corruption === 0
        : previousCorruption < threshold && corruption >= threshold;
      if (crossed && virtues[id].usedThisTurn < MAX_VIRTUE_USES) {
        virtues[id].ready = true;
        state.vfxEvents.push({ kind: 'virtue_armed', virtueId: id });
      }
    }
  }

  function applyEffect(state, effect, def, target, rng) {
    const player = state.player;
    const { value } = effect;
    const previousCorruption = player.corruption;
    switch (effect.kind) {
      case 'damage':
        attackEnemy(state, target, value, def.vfx);
        break;
      case 'damage_all':
        for (const enemy of state.enemies) attackEnemy(state, enemy, value, def.vfx);
        break;
      case 'consume_corruption_damage_all': {
        player.corruption = 0;
        const damage = Math.floor(previousCorruption / 10) * effect.perTen;
        if (damage > 0) {
          for (const enemy of state.enemies) {
            attackEnemy(state, enemy, damage, def.vfx, previousCorruption >= RESONANCE_THRESHOLD);
          }
        }
        break;
      }
      case 'damage_if_resonant':
        attackEnemy(state, target, player.corruption >= RESONANCE_THRESHOLD ? effect.resonant : effect.base, def.vfx);
        break;
      case 'multi_damage':
        for (let hit = 0; hit < effect.hits && target?.hp > 0; hit++) {
          attackEnemy(state, target, value, def.vfx);
        }
        break;
      case 'combo_damage':
        attackEnemy(state, target, effect.base + effect.perCard * player.cardsPlayedThisTurn, def.vfx);
        break;
      case 'shield_slam':
        attackEnemy(state, target, Math.round(player.shield * effect.mult), def.vfx);
        break;
      case 'shield':
        player.shield += value;
        break;
      case 'shield_if_pure':
        player.shield += player.corruption < RESONANCE_THRESHOLD ? effect.pure : effect.base;
        break;
      case 'purify_to_shield': {
        const actual = Math.min(player.corruption, effect.purify);
        player.corruption -= actual;
        player.shield += Math.floor(actual / 10) * effect.shieldPerTen;
        break;
      }
      case 'draw':
        drawCards(state, value, rng);
        break;
      case 'gain_power':
        player.power += value;
        break;
      case 'heal':
        player.hp = Math.min(player.maxHp, player.hp + value);
        break;
      case 'apply_vulnerable':
      case 'apply_weak':
      case 'apply_burn': {
        const status = effect.kind.slice('apply_'.length);
        const targets = def.target === 'all' ? state.enemies : target ? [target] : [];
        for (const enemy of targets) {
          if (enemy.hp > 0) enemy[status] += value;
        }
        break;
      }
      case 'add_corruption':
        addCorruption(state, value);
        break;
      case 'purify':
        player.corruption = Math.max(0, player.corruption - value);
        break;
    }
    armVirtues(state, previousCorruption);
  }

  function applyEffects(state, def, target, rng) {
    for (const effect of def.effects) applyEffect(state, effect, def, target, rng);
  }

  function rejectAction(state) {
    const vfxEvents = [];
    return { ok: false, state: { ...state, vfxEvents }, vfxEvents };
  }

  function playCard(state, handIndex, targetEnemyId, getCardDef, rng = Math.random) {
    const { def, cost, targetIndex, reason } = validatePlay(state, handIndex, targetEnemyId, getCardDef);
    if (reason) {
      const vfxEvents = [];
      return { ok: false, reason, state: { ...state, vfxEvents }, vfxEvents };
    }

    const next = copyForAction(state);
    const [card] = next.hand.splice(handIndex, 1);
    const target = next.enemies[targetIndex];
    next.player.power -= cost;
    next.player.cardsPlayedThisTurn++;
    applyEffects(next, def, target, rng);
    (def.exhaust ? next.exhaustPile : next.discardPile).push(card);
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function activateVirtue(state, virtueId, rng = Math.random) {
    if (state.phase !== 'player' || !Object.hasOwn(VIRTUE_EFFECTS, virtueId)) return rejectAction(state);
    const virtue = state.player.virtues?.[virtueId];
    if (!virtue?.ready || virtue.usedThisTurn >= MAX_VIRTUE_USES) return rejectAction(state);

    const next = copyForAction(state);
    next.player.virtues[virtueId].ready = false;
    next.player.virtues[virtueId].usedThisTurn++;
    applyEffects(next, VIRTUE_EFFECTS[virtueId], undefined, rng);
    next.vfxEvents.push({ kind: 'virtue_triggered', virtueId });
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function findUnusedDie(state, instanceId) {
    return state.dice?.findIndex(die => die.instanceId === instanceId && !die.used) ?? -1;
  }

  function playDie(state, dieInstanceId, rng = Math.random) {
    if (state.phase !== 'player') return rejectAction(state);
    const dieIndex = findUnusedDie(state, dieInstanceId);
    if (dieIndex === -1) return rejectAction(state);

    const next = copyForAction(state);
    const die = state.dice[dieIndex];
    next.dice = [...state.dice];
    next.dice[dieIndex] = { ...die, used: true };
    applyEffects(next, { ...die.face, target: 'all' }, undefined, rng);
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
  }

  function rerollDie(state, dieInstanceId, rng = Math.random) {
    if (state.phase !== 'player' || !(state.player.rerolls > 0)) return { ok: false, state };
    const dieIndex = findUnusedDie(state, dieInstanceId);
    if (dieIndex === -1) return { ok: false, state };

    const die = state.dice[dieIndex];
    const faces = DICE_CATALOG[die.dieId].faces;
    const roll = randomIndex(faces.length - 1, rng);
    const faceIndex = roll < die.faceIndex ? roll : roll + 1;
    const dice = [...state.dice];
    dice[dieIndex] = { ...die, faceIndex, face: faces[faceIndex] };
    return { ok: true, state: { ...state, player: { ...state.player, rerolls: state.player.rerolls - 1 }, dice } };
  }

  function actEnemy(state, enemy) {
    const intent = enemy.intent;
    if (!intent) return;
    const damage = value => Math.round(value * (enemy.weak > 0 ? 0.75 : 1));
    let amount;
    switch (intent.kind) {
      case 'attack':
        amount = damage(intent.value);
        break;
      case 'multi_attack':
        amount = damage(intent.value) * intent.hits;
        break;
      case 'defend':
        amount = intent.value;
        enemy.shield += amount;
        break;
      case 'attack_defend':
        amount = damage(intent.attack);
        enemy.shield += intent.defend;
        break;
      case 'corrupt':
        amount = damage(intent.attack);
        break;
      default:
        return;
    }

    if (intent.kind !== 'defend') takeDamage(state.player, amount);
    state.vfxEvents.push({ kind: 'enemy_action', enemyId: enemy.id, intentKind: intent.kind, amount });
    if (intent.kind === 'corrupt') addCorruption(state, intent.corruption);
  }

  function endPlayerTurn(state, rng = Math.random) {
    if (state.phase !== 'player') return { ...state, vfxEvents: [] };

    const next = copyForAction(state);
    next.discardPile.push(...next.hand);
    next.hand = [];

    for (const enemy of next.enemies) {
      if (enemy.hp <= 0) continue;
      if (enemy.burn > 0) {
        hitEnemy(next, enemy, enemy.burn, 'acid');
        enemy.burn = 0;
        if (enemy.hp <= 0) continue;
      }
      actEnemy(next, enemy);
      enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
      enemy.weak = Math.max(0, enemy.weak - 1);
      if (enemy.intents.length > 0) {
        enemy.intentIndex = (enemy.intentIndex + 1) % enemy.intents.length;
        enemy.intent = enemy.intents[enemy.intentIndex];
      }
      if (next.player.hp <= 0) break;
    }

    updatePhase(next);
    if (next.phase === 'player') {
      next.turn++;
      startPlayerTurn(next, rng);
    }
    return next;
  }

  const API = {
    ENEMY_TEMPLATES, createEncounter, createBattleState, canPlayCard, playCard, endPlayerTurn,
    getEffectiveCardCost, VIRTUE_NODES, activateVirtue, DICE_CATALOG, playDie, rerollDie,
  };
  globalThis.AbyssCardBattle = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
