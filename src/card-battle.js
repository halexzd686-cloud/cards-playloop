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
    drawCards(state, state.drawPerTurn, rng);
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
    return {
      ...state,
      player: { ...state.player },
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

  function validatePlay(state, handIndex, targetEnemyId, catalog) {
    if (state.phase !== 'player') return { reason: 'battle-ended' };
    const card = Number.isInteger(handIndex) ? state.hand[handIndex] : null;
    if (!card) return { reason: 'invalid-card' };
    const def = resolveCard(card, catalog);
    if (!def) return { reason: 'unknown-card' };
    if (state.player.power < def.cost) return { reason: 'insufficient-power' };
    if (def.target === 'enemy') {
      const targetIndex = state.enemies.findIndex(enemy => enemy.id === targetEnemyId && enemy.hp > 0);
      if (targetIndex === -1) return { reason: 'invalid-target' };
      return { def, targetIndex };
    }
    return { def };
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

  function attackEnemy(state, enemy, base, vfx) {
    if (!enemy || enemy.hp <= 0) return;
    const { corruption } = state.player;
    const corruptionMult = corruption >= 50 && corruption < 100 ? 1.35 : 1;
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

  function applyEffect(state, effect, def, target, rng) {
    const player = state.player;
    const { value } = effect;
    switch (effect.kind) {
      case 'damage':
        attackEnemy(state, target, value, def.vfx);
        break;
      case 'damage_all':
        for (const enemy of state.enemies) attackEnemy(state, enemy, value, def.vfx);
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
  }

  function playCard(state, handIndex, targetEnemyId, getCardDef, rng = Math.random) {
    const { def, targetIndex, reason } = validatePlay(state, handIndex, targetEnemyId, getCardDef);
    if (reason) {
      const vfxEvents = [];
      return { ok: false, reason, state: { ...state, vfxEvents }, vfxEvents };
    }

    const next = copyForAction(state);
    const [card] = next.hand.splice(handIndex, 1);
    const target = next.enemies[targetIndex];
    next.player.power -= def.cost;
    next.player.cardsPlayedThisTurn++;
    for (const effect of def.effects) applyEffect(next, effect, def, target, rng);
    (def.exhaust ? next.exhaustPile : next.discardPile).push(card);
    updatePhase(next);
    return { ok: true, state: next, vfxEvents: next.vfxEvents };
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

  const API = { ENEMY_TEMPLATES, createEncounter, createBattleState, canPlayCard, playCard, endPlayerTurn };
  globalThis.AbyssCardBattle = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
