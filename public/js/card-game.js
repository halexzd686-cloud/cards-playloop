(function () {
  'use strict';

  const Cards = window.AbyssCards;
  const Relics = window.AbyssCardRelics;
  const Characters = window.AbyssCardCharacters;
  const CharSvg = window.AbyssCharSvg;
  const Battle = window.AbyssCardBattle;
  const Run = window.AbyssCardRun;
  const NarrativeData = window.AbyssCardNarrativeData;
  const Narrative = window.AbyssCardNarrative;
  const SeedMod = window.AbyssCardSeed;
  const ShareCard = window.AbyssShareCard;
  const AudioMod = window.AbyssAudio;
  const BgmMod = window.AbyssBgm;
  const $ = (id) => document.getElementById(id);

  let narrativeArchive = Narrative?.loadNarrativeArchive?.() || null;
  let battleStartHp = 0;
  let battleVirtuesTriggered = 0;
  let pendingRadioLog = null;
  let decreeModalOnClose = null;
  let pendingCleanseEvent = null;
  let radioModalOnClose = null;
  let currentArchiveTab = 'endings';
  let pendingVictoryUnlockNote = '';
  let runRng = Math.random;
  let lastEndSummary = null;
  let lastShareDataUrl = null;

  const TUTORIAL_STORAGE_KEY = 'abyss_card_v86_tutorial_done_v1';
  const PLAYER_EXP_STORAGE_KEY = 'abyss_card_v87_player_exp_v1';
  const COMBAT_SPEED_STORAGE_KEY = 'abyss_card_v87_combat_speed_v1';
  let tutorialStep = 0;
  let tutorialSpotlightEls = [];
  let combatSpeed = (() => {
    try {
      return window.localStorage?.getItem(COMBAT_SPEED_STORAGE_KEY) === '2' ? 2 : 1;
    } catch {
      return 1;
    }
  })();

  function scaleDelay(ms) {
    return Math.max(30, Math.round(ms * (combatSpeed === 2 ? 0.42 : 1.65)));
  }

  function getVfxStep() {
    return combatSpeed === 2 ? 1.95 : 0.58;
  }

  function scaleProjSpeed(baseSpeed) {
    return baseSpeed * getVfxStep();
  }

  function syncSpeedToggleBtn() {
    const btn = $('speed-toggle');
    if (!btn) return;
    btn.textContent = combatSpeed === 2 ? '⏩ 2×' : '⏩ 1×';
    btn.classList.toggle('is-fast', combatSpeed === 2);
  }

  function getPlayerExperience() {
    try {
      const v = window.localStorage?.getItem(PLAYER_EXP_STORAGE_KEY);
      return v === 'novice' || v === 'veteran' ? v : null;
    } catch {
      return null;
    }
  }

  function setPlayerExperience(exp) {
    try {
      window.localStorage?.setItem(PLAYER_EXP_STORAGE_KEY, exp);
    } catch { /* ignore */ }
  }

  function initRunRng(seed = null, skipCalls = 0) {
    if (seed && SeedMod?.createSeededRng) {
      runRng = SeedMod.createSeededRng(seed, skipCalls);
    } else {
      runRng = Math.random;
    }
    return runRng;
  }

  function getRunRng() {
    return typeof runRng === 'function' ? runRng : Math.random;
  }

  function persistActiveRun() {
    if (!run || !Run?.saveActiveRun) return;
    const calls = typeof runRng?.getCalls === 'function' ? runRng.getCalls() : (run.rngCalls || 0);
    run = { ...run, rngCalls: calls };
    Run.saveActiveRun(run, undefined, calls);
  }

  function clearPersistedRun() {
    Run?.clearActiveRun?.();
  }

  function buildCurrentEndSummary({ victory = false, trueClear = false, ending = null } = {}) {
    if (!run) return null;
    const charDef = getActiveCharDef();
    const actMeta = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
    const relicNames = (run.relicIds || [])
      .map((id) => {
        const r = Relics?.getRelicDef?.(id);
        return r ? `${r.icon} ${r.name}` : null;
      })
      .filter(Boolean);
    const curseNames = (run.narrative?.activeCurses || [])
      .map((id) => {
        const c = NarrativeData?.getDecreeCurseDef?.(id);
        return c ? `${c.icon} ${c.name}` : null;
      })
      .filter(Boolean);
    return {
      mode: run.mode || 'standard',
      seed: run.seed || null,
      dailyDateKey: run.dailyDateKey || null,
      victory: Boolean(victory),
      trueClear: Boolean(trueClear),
      endingName: ending?.name || (victory ? '深渊归航' : ''),
      endingQuote: ending?.quote || '',
      charTitle: charDef.title || '领航员',
      charName: charDef.name || '诺亚',
      charCodename: charDef.codename || 'ABYSS-07',
      charSvg: CharSvg?.getCharacterRigSvg ? CharSvg.getCharacterRigSvg(charDef.id, 'lobby') : null,
      act: run.act || 1,
      actName: actMeta.name || '浅海前哨',
      hp: Math.max(0, run.hp || 0),
      maxHp: run.maxHp || 80,
      wreckage: run.wreckage || 0,
      totalBattles: run.narrative?.battleMetrics?.totalBattles || run.completedNodeIds?.length || 0,
      snappedCount: run.narrative?.snappedCount || 0,
      defiedCount: run.narrative?.defiedCount || 0,
      blackBoxRunCount: run.narrative?.unlockedBlackBoxIdsRun?.length || 0,
      relicNames,
      curseNames,
      deckSize: run.deck?.length || 0,
      deckEntries: ShareCard?.summarizeDeck ? ShareCard.summarizeDeck(run.deck, Cards) : [],
    };
  }

  function finalizeEndedRun({ victory = false, trueClear = false, ending = null } = {}) {
    clearPersistedRun();
    if (run?.mode === 'daily' && run.dailyDateKey && SeedMod?.saveDailyRecord) {
      SeedMod.saveDailyRecord(run.dailyDateKey, {
        seedId: run.seed,
        characterId: run.characterId,
        victory,
        trueClear,
        maxAct: run.act || 1,
        snappedCount: run.narrative?.snappedCount || 0,
        defiedCount: run.narrative?.defiedCount || 0,
        totalBattles: run.narrative?.battleMetrics?.totalBattles || 0,
        wreckage: run.wreckage || 0,
        endingId: ending?.id || null,
      });
    }
    lastEndSummary = buildCurrentEndSummary({ victory, trueClear, ending });
  }

  function clearTutorialSpotlights() {
    for (const el of tutorialSpotlightEls) el?.classList?.remove('tutorial-spotlight');
    tutorialSpotlightEls = [];
  }

  function isTutorialDone() {
    try {
      return window.localStorage?.getItem(TUTORIAL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function finishTutorial(markDone = true) {
    tutorialStep = 0;
    clearTutorialSpotlights();
    const coach = $('tutorial-coach');
    if (coach) coach.hidden = true;
    if (markDone) {
      try { window.localStorage?.setItem(TUTORIAL_STORAGE_KEY, '1'); } catch { /* ignore */ }
    }
  }

  function showTutorialStep(step) {
    const coach = $('tutorial-coach');
    if (!coach || !battle || battle.phase !== 'player') {
      finishTutorial(false);
      return;
    }
    tutorialStep = step;
    clearTutorialSpotlights();
    const steps = {
      1: {
        badge: '新手教学 1 / 5 · 电力与出牌',
        title: '消耗左下角「电力」打出战术牌',
        desc: '每回合拥有 3 点电力 ⚡。卡牌左上角数字是费用：攻击牌打怪物，防御/技能牌直接给自己加盾或抽牌。点选或拖到怪物身上即可出牌！',
        hint: '👉 试试打出任意 1 张手牌',
        nextLabel: '下一步 →',
        targets: [$('power-orb'), $('hand-stage')],
      },
      2: {
        badge: '新手教学 2 / 5 · 怪物意图与特性',
        title: '先看怪物头顶「意图」和下方「特性」',
        desc: '怪物头顶显示它下回合要干什么（比如 ⚔️ 攻击 8）；名字下方的特性框写明了它的特殊规则。敌人攻击高时记得先叠护盾再输出！',
        hint: '👉 看懂后点「下一步」',
        nextLabel: '下一步 →',
        targets: [$('enemies-row')],
      },
      3: {
        badge: '新手教学 3 / 5 · 反应堆侵蚀蓄能',
        title: '打牌推动上方「深渊侵蚀」',
        desc: '侵蚀度不是血条，而是你的超频蓄电池！侵蚀越高攻击增伤越猛；但撞破 100% 会触发过载反噬，需要灵活控制。',
        hint: '👉 再打 1 张牌或点「下一步」',
        nextLabel: '下一步 →',
        targets: [$('corrupt-box')],
      },
      4: {
        badge: '新手教学 4 / 5 · 越线白嫖免费节点',
        title: '跨过 0% / 50% / 80% 刻度线点亮免费技能',
        desc: '每当侵蚀度跨过 0% / 50% / 80%，上方对应节点就会发光充能！直接点击释放完全不耗电力，同一回合来回跨线还能反复白嫖！',
        hint: '👉 亮起时点节点释放，或点「下一步」',
        nextLabel: '下一步 →',
        targets: [$('virtue-dock')],
      },
      5: {
        badge: '新手教学 5 / 5 · 协议骰与结束回合',
        title: '用「深海协议骰」控压，打完点结束回合',
        desc: '左侧每回合免费提供协议骰（可重投），专门用来精准拉高或降回侵蚀度。手牌与骰子用完后，点右下角「结束回合」（或按空格）进入敌方回合！',
        hint: '👉 点协议骰或点击「✓ 开始深潜」',
        nextLabel: '✓ 开始深潜',
        targets: [$('dice-tray'), $('end-turn-btn')],
      },
    };
    const cfg = steps[step];
    if (!cfg) {
      finishTutorial(true);
      return;
    }
    $('tutorial-step-badge').textContent = cfg.badge;
    $('tutorial-coach-title').textContent = cfg.title;
    $('tutorial-coach-desc').textContent = cfg.desc;
    $('tutorial-coach-hint').textContent = cfg.hint;
    $('tutorial-next-btn').textContent = cfg.nextLabel;
    for (const el of cfg.targets) {
      if (el) {
        el.classList.add('tutorial-spotlight');
        tutorialSpotlightEls.push(el);
      }
    }
    coach.hidden = false;
  }

  function startTutorialIfFirstBattle() {
    if (getPlayerExperience() === 'veteran') return;
    if (isTutorialDone()) return;
    if (run?.act === 1 && (run?.completedNodeIds?.length || 0) <= 1) {
      setTimeout(() => {
        if (battle && battle.phase === 'player') showTutorialStep(1);
      }, 360);
    }
  }

  function advanceTutorialOnAction(action) {
    if (!tutorialStep) return;
    if (tutorialStep === 1 && action === 'card') showTutorialStep(2);
    else if (tutorialStep === 3 && action === 'card') showTutorialStep(4);
    else if (tutorialStep === 4 && action === 'virtue') showTutorialStep(5);
    else if (tutorialStep === 5 && action === 'die') finishTutorial(true);
  }

  const audio = AudioMod?.createAudioEngine?.() || null;
  const bgm = BgmMod?.createBgmEngine?.({ ambientMode: true }) || null;

  let selectedCharId = 'selene';
  function getActiveCharDef() {
    const id = run?.characterId || selectedCharId || 'noah';
    return Characters?.resolveCharacterDef?.(id) || {
      id: 'noah', name: '诺亚', title: '领航员', sprite: 'art/sprite/char-noah.png',
      maxHp: 80, maxPower: 3, rerollsPerTurn: 1, resonanceThreshold: 50, resonanceDamageMult: 1.35,
      passive: { id: 'balanced_nav', name: '均衡导航', icon: '🧭', desc: '标准净海/深渊双骰与 3 节点' },
      virtues: Battle.VIRTUE_NODES || [],
      diceIds: ['prism_die', 'abyss_die'],
    };
  }

  function applyCharacterTheme(charDef) {
    if (!charDef) return;
    $('deck-app').dataset.character = charDef.id;
    const svgHost = $('player-char-svg-host');
    if (svgHost) {
      svgHost.setAttribute('aria-label', `${charDef.title} · ${charDef.name}`);
      if (CharSvg?.getCharacterRigSvg) {
        svgHost.innerHTML = CharSvg.getCharacterRigSvg(charDef.id, 'stage');
      } else {
        svgHost.innerHTML = `<img class="core-img" src="${charDef.sprite}" alt="${charDef.title} · ${charDef.name}">`;
      }
    }
    const tag = $('player-char-tag');
    if (tag) tag.textContent = `${charDef.title} · ${charDef.name}`;
    const chip = $('player-passive-chip');
    if (chip && charDef.passive) {
      chip.textContent = `${charDef.passive.icon} ${charDef.passive.name}`;
      chip.title = charDef.passive.desc;
    }
    const corruptBox = $('corrupt-box');
    if (corruptBox) {
      const pct = Math.round(((charDef.resonanceDamageMult || 1.35) - 1) * 100);
      corruptBox.title = `侵蚀度 ≥${charDef.resonanceThreshold || 50}% 全攻击伤害 +${pct}%；达到 100% 触发深渊反噬 (-12 HP)`;
    }
  }

  function triggerRigPartAnim(className, durationMs = 650) {
    const rig = $('player-core-rig');
    if (!rig) return;
    rig.classList.remove(className);
    requestAnimationFrame(() => {
      rig.classList.add(className);
      setTimeout(() => rig.classList.remove(className), durationMs);
    });
  }

  let lastRelicBarKey = '';
  function renderRelicBar() {
    const bar = $('relic-bar');
    if (!bar || !Relics) return;
    const owned = Array.isArray(run?.relicIds) ? run.relicIds : [];
    const key = owned.join(',');
    if (key === lastRelicBarKey && bar.childElementCount > 0) return;
    lastRelicBarKey = key;
    bar.replaceChildren();
    const label = document.createElement('span');
    label.className = 'relic-bar-label';
    label.textContent = `🏺 深海遗物 (${owned.length})`;
    bar.append(label);
    for (const id of owned) {
      const def = Relics.getRelicDef(id);
      if (!def) continue;
      const chip = document.createElement('span');
      chip.className = `relic-chip${def.rarity === 'starter' ? ' is-starter' : ''}`;
      chip.dataset.relicId = id;
      chip.style.setProperty('--relic-accent', def.accent || '#54e8ff');
      chip.title = `【${def.name}】${def.rarity === 'starter' ? '（职业初始遗物）' : ''}\n${def.desc}`;
      chip.innerHTML = `<span>${def.icon}</span><span>${def.name}</span>`;
      bar.append(chip);
    }
  }

  function flashRelicChip(relicId, labelText = '') {
    const bar = $('relic-bar');
    const chip = bar?.querySelector(`.relic-chip[data-relic-id="${relicId}"]`);
    if (chip) {
      chip.classList.remove('flashing');
      requestAnimationFrame(() => {
        chip.classList.add('flashing');
        setTimeout(() => chip.classList.remove('flashing'), 820);
      });
    }
    const coreEl = $('player-core-rig');
    if (labelText && coreEl) {
      spawnFloatNum(coreEl, labelText, '#fde047');
    }
  }

  const VFX_ICONS = {
    pulse: '⚡', laser: '🔺', emp: '🌩️', torpedo: '🚀',
    acid: '☣️', gravity: '🌀', sonar: '❄️', shield: '🛡️', abyss: '🟣',
  };

  let run = null;
  let currentNode = null;
  let activeShop = null;
  let activeEvent = null;
  let battle = null;
  let selectedHandIdx = null;
  let dragState = null;

  function resolveCardInst(cardInst) {
    if (!cardInst) return null;
    if (Run?.resolveCardWithWeld) return Run.resolveCardWithWeld(cardInst, Cards);
    return Cards.getCardDef(cardInst.id, cardInst.upgraded);
  }

  // Full-screen Cinematic VFX Canvas
  const enemyVfxEngine = globalThis.AbyssEnemyVfx?.createEngine?.() || null;
  const vfxCanvas = $('vfx-canvas');
  const vfxCtx = vfxCanvas.getContext('2d');
  const activeBeams = [];
  const activeProjectiles = [];
  const activeRings = [];
  const activeSparks = [];
  const activeSlashes = [];
  const activeZones = [];     // acid puddles, gravity vortices, hex forcefields, purify pillars
  const enemyDomMap = new Map();
  let busyTurn = false;

  let vfxStageW = 1280;
  let vfxStageH = 540;
  let cachedCorePos = { x: 220, y: 260 };
  let vfxCanvasDirty = false;

  function fitVfxCanvas() {
    const stage = $('battle-stage');
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    vfxStageW = Math.max(1, rect.width);
    vfxStageH = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    vfxCanvas.width = Math.max(1, Math.round(vfxStageW * dpr));
    vfxCanvas.height = Math.max(1, Math.round(vfxStageH * dpr));
    vfxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const coreEl = $('player-core-rig');
    if (coreEl) {
      const r = coreEl.getBoundingClientRect();
      cachedCorePos = { x: r.left + r.width / 2 - rect.left, y: r.top + r.height / 2 - rect.top };
    }
    vfxCanvasDirty = true;
  }
  window.addEventListener('resize', fitVfxCanvas);
  if (typeof ResizeObserver === 'function' && $('battle-stage')) {
    new ResizeObserver(() => fitVfxCanvas()).observe($('battle-stage'));
  }

  function getCenterInStage(el) {
    const stageRect = $('battle-stage').getBoundingClientRect();
    const bodyEl = el?.classList?.contains('enemy-unit')
      ? (el.querySelector('.enemy-svg-host, .enemy-sprite') || el)
      : el;
    const r = bodyEl.getBoundingClientRect();
    return { x: r.left + r.width / 2 - stageRect.left, y: r.top + r.height / 2 - stageRect.top };
  }

  function spawnFloatNum(el, text, color = '#ffd166') {
    if (!el) return;
    const pos = getCenterInStage(el);
    const node = document.createElement('div');
    node.className = 'float-num';
    node.style.left = `${pos.x + (Math.random() - 0.5) * 24}px`;
    node.style.top = `${pos.y - 24}px`;
    node.style.color = color;
    node.textContent = text;
    $('float-layer').append(node);
    setTimeout(() => node.remove(), 1080);
  }

  let bannerTimer = null;
  function showPhaseBanner(text, variant = 'abyss') {
    const el = $('phase-banner');
    if (!el) return;
    el.textContent = text;
    el.className = `phase-banner${variant === 'purify' ? ' purify' : ''}`;
    el.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { el.hidden = true; }, 1680);
  }

  function triggerShake(heavy = false) {
    const app = $('deck-app');
    const cls = heavy ? 'heavy-shaking' : 'shaking';
    app.classList.remove('shaking', 'heavy-shaking');
    requestAnimationFrame(() => app.classList.add(cls));
  }

  function triggerEdgeFlash(type = 'red') {
    const app = $('deck-app');
    const cls = type === 'purple' ? 'purple-flash' : 'red-flash';
    app.classList.remove('red-flash', 'purple-flash');
    requestAnimationFrame(() => {
      app.classList.add(cls);
      setTimeout(() => app.classList.remove(cls), 500);
    });
  }

  function spawnSparks(x, y, color, count = 18, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 5.2) * speedScale;
      activeSparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.2 + Math.random() * 3.4,
        color,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.011,
      });
    }
  }

  function spawnHexShield(x, y, color = '#62e8ff') {
    activeZones.push({ kind: 'hex_shield', x, y, r: 98, color, alpha: 1, t: 0, dur: 0.96 });
    activeRings.push({ x, y, r: 44, maxR: 155, color, alpha: 0.95, decay: 0.017, width: 4.5 });
    spawnSparks(x, y, color, 24, 0.85);
  }

  function spawnPurifyPillar(x, y) {
    activeZones.push({ kind: 'purify_pillar', x, y, r: 78, color: '#62e8ff', alpha: 1, t: 0, dur: 1.05 });
    spawnSparks(x, y, '#bff8ff', 28, 1.0);
  }

  function spawnHealHelix(x, y) {
    activeZones.push({ kind: 'heal_helix', x, y, r: 78, color: '#4ef29b', alpha: 1, t: 0, dur: 1.1 });
    spawnSparks(x, y, '#6effb8', 24, 0.8);
  }

  function spawnAbyssContract(x, y) {
    activeRings.push({ x, y, r: 290, maxR: 26, color: '#c084fc', alpha: 0.98, decay: 0.018, width: 5.5 });
    activeZones.push({ kind: 'vortex', x, y, r: 102, color: '#c084fc', alpha: 0.98, t: 0, dur: 1.02 });
    triggerEdgeFlash('purple');
  }

  function spawnCoreCharge(x, y, color) {
    activeRings.push({ x, y, r: 76, maxR: 16, color, alpha: 0.92, decay: 0.042, width: 4 });
    spawnSparks(x, y, color, 10, 0.5);
  }

  function triggerImpact(targetEl, tPos, col, ev) {
    if (targetEl) {
      targetEl.classList.remove('hit');
      void targetEl.offsetWidth;
      targetEl.classList.add('hit');
    }
    const isHeavy = ev.vfx === 'torpedo' || ev.vfx === 'laser' || ev.vfx === 'abyss' || ev.amount >= 14;
    activeRings.push({
      x: tPos.x, y: tPos.y,
      r: 12, maxR: isHeavy ? 128 : 80,
      color: col, alpha: 1, decay: 0.017, width: isHeavy ? 5.5 : 3.8,
    });
    if (isHeavy) {
      activeRings.push({
        x: tPos.x, y: tPos.y,
        r: 6, maxR: 84,
        color: '#ffffff', alpha: 0.92, decay: 0.025, width: 3,
      });
    }
    if (ev.vfx === 'acid') {
      activeZones.push({ kind: 'acid', x: tPos.x, y: tPos.y + 42, r: 70, color: '#9dff4a', alpha: 1, t: 0, dur: 1.18 });
    } else if (ev.vfx === 'gravity') {
      activeZones.push({ kind: 'vortex', x: tPos.x, y: tPos.y, r: 90, color: '#9d7bff', alpha: 1, t: 0, dur: 1.18 });
    } else if (ev.vfx === 'abyss') {
      activeSlashes.push({ x: tPos.x, y: tPos.y, color: '#e879f9', size: 84, alpha: 1, decay: 0.017, cross: true });
    }
    spawnSparks(tPos.x, tPos.y, col, isHeavy ? 34 : 20, isHeavy ? 1.2 : 0.95);
    spawnFloatNum(targetEl, `-${ev.amount}`, ev.shieldBroken ? '#62e8ff' : isHeavy ? '#ff8c4c' : '#ffd166');
    triggerShake(isHeavy);
  }

  function emitPlayerCardDeltas(playedDef, prevPlayer, nextPlayer, targetEnemyId) {
    if (!playedDef || !prevPlayer || !nextPlayer) return;
    const coreEl = $('player-core-rig');
    const c = getCenterInStage(coreEl);

    const shieldGain = nextPlayer.shield - prevPlayer.shield;
    const healGain = nextPlayer.hp - prevPlayer.hp;
    const corruptDelta = nextPlayer.corruption - prevPlayer.corruption;
    const hasPowerGain = (playedDef.effects || []).some((ef) => ef.kind === 'gain_power');
    const hasDraw = (playedDef.effects || []).some((ef) => ef.kind === 'draw');
    const hasDebuff = (playedDef.effects || []).some((ef) => ef.kind === 'apply_vulnerable' || ef.kind === 'apply_weak');

    const isNyx = getActiveCharDef().id === 'nyx';
    if (shieldGain > 0) {
      if (isNyx) {
        activeZones.push({ kind: 'taiji_bagua', x: c.x, y: c.y, r: 78, t: 0, dur: 0.9 });
        activeRings.push({ x: c.x, y: c.y, r: 24, maxR: 118, color: '#f8fafc', alpha: 0.88, decay: 0.022, width: 3 });
        spawnFloatNum(coreEl, `+${shieldGain} 🛡️`, '#f8fafc');
      } else {
        spawnHexShield(c.x, c.y, '#62e8ff');
        spawnFloatNum(coreEl, `+${shieldGain} 🛡️`, '#62e8ff');
      }
      audio?.playUpgrade?.();
    }
    if (healGain > 0) {
      if (isNyx) {
        activeZones.push({ kind: 'taiji_bagua', x: c.x, y: c.y, r: 66, t: 0, dur: 0.85 });
        spawnSparks(c.x, c.y, '#f8fafc', 14, 0.65);
        spawnFloatNum(coreEl, `+${healGain} HP`, '#e2e8f0');
      } else {
        spawnHealHelix(c.x, c.y);
        spawnFloatNum(coreEl, `+${healGain} HP`, '#4ef29b');
      }
      audio?.playUpgrade?.();
    }
    if (corruptDelta < 0) {
      if (isNyx) {
        activeZones.push({ kind: 'taiji_bagua', x: c.x, y: c.y, r: 84, t: 0, dur: 0.95 });
        activeRings.push({ x: c.x, y: c.y, r: 18, maxR: 155, color: '#ffffff', alpha: 0.82, decay: 0.02, width: 2.8 });
        spawnFloatNum(coreEl, `归元 ${corruptDelta}%`, '#f8fafc');
      } else {
        spawnPurifyPillar(c.x, c.y);
        spawnFloatNum(coreEl, `净化 ${corruptDelta}%`, '#7ef6ff');
      }
      audio?.playUiClick?.();
      if (prevPlayer.corruption >= 50 && nextPlayer.corruption < 50) {
        showPhaseBanner(isNyx ? '⚪ 纯阳归元 · 气海澄明' : '✨ 深渊净化 · 核心回归稳定态', 'purify');
      }
    } else if (corruptDelta > 0) {
      if (isNyx) {
        activeRings.push({ x: c.x, y: c.y, r: 120, maxR: 22, color: '#94a3b8', alpha: 0.88, decay: 0.024, width: 3.5 });
        spawnSparks(c.x, c.y, '#cbd5e1', 12, 0.7);
        spawnFloatNum(coreEl, `蓄阴 +${corruptDelta}%`, '#cbd5e1');
      } else {
        spawnAbyssContract(c.x, c.y);
        spawnFloatNum(coreEl, `侵蚀 +${corruptDelta}%`, '#e879f9');
      }
      if (prevPlayer.corruption < 50 && nextPlayer.corruption >= 50) {
        showPhaseBanner(isNyx ? '☯️ 阴阳合流 · 气劲增幅 +50%！' : '⚡ 深渊共鸣觉醒 · 全攻击伤害 +35%！', 'abyss');
        activeRings.push({ x: c.x, y: c.y, r: 30, maxR: 260, color: isNyx ? '#f8fafc' : '#e879f9', alpha: 1, decay: 0.015, width: 5 });
        audio?.playUpgrade?.();
      } else if (prevPlayer.corruption < 80 && nextPlayer.corruption >= 80) {
        showPhaseBanner(isNyx ? '⚫ 太阴将满 · 冲破 100% 即启阴阳反噬炉！' : '⚠️ 侵蚀临近临界点 · 100% 将反噬 -12 HP！', 'abyss');
      }
    }
    if (hasPowerGain) {
      const orbPos = getCenterInStage($('power-orb'));
      activeBeams.push({
        x1: orbPos.x, y1: orbPos.y, x2: c.x, y2: c.y,
        color: isNyx ? '#f8fafc' : '#ffd166', jagged: !isNyx, width: 4.5, alpha: 0.95, decay: 0.026,
      });
      spawnFloatNum(coreEl, isNyx ? '☯️ 纳气归元' : '⚡ 反应堆充能!', isNyx ? '#f8fafc' : '#ffd166');
      audio?.playUpgrade?.();
    } else if (hasDraw && shieldGain <= 0 && healGain <= 0 && corruptDelta === 0) {
      activeRings.push({ x: c.x, y: c.y, r: 24, maxR: 130, color: isNyx ? '#e2e8f0' : '#3fe0c4', alpha: 0.85, decay: 0.028, width: 2.8 });
      spawnFloatNum(coreEl, isNyx ? '行云流水' : '抽牌协议', isNyx ? '#e2e8f0' : '#3fe0c4');
    }
    if (hasDebuff || playedDef.vfx === 'sonar') {
      activeRings.push({ x: c.x, y: c.y, r: 30, maxR: 720, color: isNyx ? '#cbd5e1' : '#54e8ff', alpha: 0.78, decay: 0.018, width: isNyx ? 3.5 : 5 });
      const targets = targetEnemyId
        ? [enemyDomMap.get(targetEnemyId)].filter(Boolean)
        : [...enemyDomMap.values()].filter((n) => !n.classList.contains('dead'));
      const tag = (playedDef.effects || []).some((ef) => ef.kind === 'apply_vulnerable') ? '易伤!' : '虚弱!';
      targets.forEach((el, i) => {
        setTimeout(() => {
          const tp = getCenterInStage(el);
          activeRings.push({ x: tp.x, y: tp.y, r: 58, maxR: 18, color: isNyx ? '#f8fafc' : '#ffd166', alpha: 0.9, decay: 0.035, width: 2.8 });
          if (hasDebuff) spawnFloatNum(el, tag, isNyx ? '#e2e8f0' : '#ffb347');
        }, 140 + i * 70);
      });
    }
  }

  function emitVfx(events, { playedDef = null, prevPlayer = null, nextPlayer = null, targetEnemyId = null, prevEnemies = null } = {}) {
    const coreEl = $('player-core-rig');
    const corePos = getCenterInStage(coreEl);
    const colorMap = {
      pulse: '#3fe0c4', laser: '#ff4f86', emp: '#c084fc', torpedo: '#ff9848',
      acid: '#a8f04a', gravity: '#9d7bff', sonar: '#62e8ff', shield: '#7ef6ff', abyss: '#e879f9',
    };

    // 1. Always emit rich defense / buff / sonar / purify / abyss animations for player cards!
    if (playedDef) {
      emitPlayerCardDeltas(playedDef, prevPlayer, nextPlayer, targetEnemyId);
      if (playedDef.ultVfx) {
        emitUltimateVfx(playedDef.ultVfx, corePos, (events || []).filter((e) => e.kind === 'hit'));
      }
    }

    // 2. 3-Beat Attack Card Spectacle + V8.4.5a Character-Exclusive VFX Signature
    const activeCharId = getActiveCharDef().id;
    const hits = (events || []).filter((e) => e.kind === 'hit');
    if (hits.length > 0) {
      const charSigColor = activeCharId === 'hephaestus' ? '#fbbf24'
        : activeCharId === 'selene' ? ((battle?.player?.corruption || 0) >= 70 ? '#f43f5e' : '#34d399')
        : activeCharId === 'vela' ? '#f472b6'
        : activeCharId === 'nyx' ? '#f8fafc'
        : activeCharId === 'auris' ? '#c084fc'
        : (colorMap[hits[0].vfx] || '#54e8ff');
      spawnCoreCharge(corePos.x + 36, corePos.y, charSigColor);
      if (activeCharId === 'hephaestus') {
        triggerRigPartAnim('turret-firing', 620);
        activeRings.push({ x: corePos.x + 18, y: corePos.y - 24, r: 10, maxR: 84, color: '#fbbf24', alpha: 0.9, decay: 0.025, width: 4 });
      } else if (activeCharId === 'noah') {
        activeRings.push({ x: corePos.x + 24, y: corePos.y, r: 14, maxR: 120, color: '#54e8ff', alpha: 0.85, decay: 0.022, width: 3.5 });
      } else if (activeCharId === 'selene') {
        const sCol = (battle?.player?.corruption || 0) >= 70 ? '#f43f5e' : '#10b981';
        spawnSparks(corePos.x + 28, corePos.y, sCol, 14, 0.85);
      } else if (activeCharId === 'vela') {
        activeRings.push({ x: corePos.x + 20, y: corePos.y, r: 14, maxR: 112, color: '#f472b6', alpha: 0.88, decay: 0.024, width: 3 });
      } else if (activeCharId === 'nyx') {
        activeZones.push({ kind: 'taiji_bagua', x: corePos.x, y: corePos.y, r: 72, t: 0, dur: 0.75 });
      } else if (activeCharId === 'auris') {
        activeRings.push({ x: corePos.x, y: corePos.y, r: 18, maxR: 110, color: '#facc15', alpha: 0.9, decay: 0.024, width: 3 });
        activeRings.push({ x: corePos.x, y: corePos.y, r: 10, maxR: 145, color: '#a855f7', alpha: 0.85, decay: 0.02, width: 3.5 });
      }
    }

    hits.forEach((ev, idx) => {
      const delay = scaleDelay(140 + idx * 170);
      setTimeout(() => {
        const targetEl = enemyDomMap.get(ev.targetId);
        if (!targetEl) return;
        const tPos = getCenterInStage(targetEl);
        const col = colorMap[ev.vfx] || '#3fe0c4';
        const isBloodTide = activeCharId === 'selene' && (battle?.player?.corruption || 0) >= 70;

        const vfxKind = ev.vfx || playedDef?.vfx || 'pulse';
        const isNyx = activeCharId === 'nyx';
        const primaryCol = isNyx ? '#ffffff'
          : activeCharId === 'hephaestus' ? '#fbbf24'
          : activeCharId === 'selene' ? (isBloodTide ? '#f43f5e' : '#10b981')
          : activeCharId === 'vela' ? '#f472b6'
          : activeCharId === 'auris' ? '#c084fc'
          : '#54e8ff';
        const secondaryCol = isNyx ? '#94a3b8'
          : activeCharId === 'hephaestus' ? '#fb923c'
          : activeCharId === 'selene' ? (isBloodTide ? '#fda4af' : '#a7f3d0')
          : activeCharId === 'vela' ? '#c4b5fd'
          : activeCharId === 'auris' ? '#facc15'
          : '#fde68a';

        if (vfxKind === 'laser') {
          // Precision sniper / piercing rail beam: Lock reticle -> dual-core beam + slash
          audio?.playShoot?.('heavy');
          activeZones.push({ kind: isNyx ? 'taiji_bagua' : 'sonar_lock', x: tPos.x, y: tPos.y, r: 58, color: primaryCol, t: 0, dur: 0.48 });
          setTimeout(() => {
            activeBeams.push({ x1: corePos.x + 54, y1: corePos.y, x2: tPos.x, y2: tPos.y, color: primaryCol, jagged: false, width: 12, alpha: 1, decay: 0.026 });
            activeBeams.push({ x1: corePos.x + 54, y1: corePos.y, x2: tPos.x, y2: tPos.y, color: secondaryCol, jagged: false, width: 4.5, alpha: 0.95, decay: 0.022 });
            activeSlashes.push({ x: tPos.x, y: tPos.y, size: 70, color: primaryCol, cross: false, alpha: 1, decay: 0.03 });
            spawnSparks(tPos.x, tPos.y, secondaryCol, 18, 1.1);
            triggerImpact(targetEl, tPos, primaryCol, ev);
          }, scaleDelay(90));
        } else if (vfxKind === 'torpedo') {
          // Heavy high-arc ordnance / hammer lob -> double shockwave + screen shake
          audio?.playShoot?.('heavy');
          if (activeCharId === 'hephaestus') triggerRigPartAnim('turret-firing', 560);
          activeProjectiles.push({
            sx: corePos.x + 42, sy: corePos.y - 30, tx: tPos.x, ty: tPos.y,
            t: 0, speed: 0.034, arc: 92, r: 12, color: primaryCol,
            onHit: () => {
              activeZones.push({ kind: isNyx ? 'taiji_bagua' : 'anvil_hex', x: tPos.x, y: tPos.y, r: 66, color: secondaryCol, t: 0, dur: 0.62 });
              activeRings.push({ x: tPos.x, y: tPos.y, r: 14, maxR: 132, color: primaryCol, alpha: 0.96, decay: 0.02, width: 5.5 });
              activeRings.push({ x: tPos.x, y: tPos.y, r: 8, maxR: 88, color: secondaryCol, alpha: 0.9, decay: 0.024, width: 3.5 });
              spawnSparks(tPos.x, tPos.y, primaryCol, 24, 1.25);
              triggerShake(false);
              triggerImpact(targetEl, tPos, primaryCol, ev);
            },
          });
        } else if (vfxKind === 'acid') {
          // Bio-corrosive / toxin tendril whip -> bubbling acid pool beneath target
          audio?.playShoot?.('plasma');
          activeZones.push({ kind: 'bio_tendril', x1: corePos.x + 24, y1: corePos.y + 30, x2: tPos.x, y2: tPos.y, color: primaryCol, coreColor: secondaryCol, amp: 32, t: 0, dur: 0.46 });
          setTimeout(() => {
            activeZones.push({ kind: 'acid', x: tPos.x, y: tPos.y + 42, r: 62, color: isNyx ? '#94a3b8' : primaryCol, t: 0, dur: 0.8 });
            spawnSparks(tPos.x, tPos.y, primaryCol, 18, 0.95);
            triggerImpact(targetEl, tPos, primaryCol, ev);
          }, scaleDelay(130));
        } else if (vfxKind === 'emp' || vfxKind === 'sonar') {
          // Jagged EMP arc / harmonic sonar wave -> contracting lock ring
          audio?.playShoot?.('plasma');
          activeBeams.push({ x1: corePos.x + 52, y1: corePos.y, x2: tPos.x, y2: tPos.y, color: primaryCol, jagged: vfxKind === 'emp', width: 7.5, alpha: 1, decay: 0.028 });
          activeRings.push({ x: tPos.x, y: tPos.y, r: 96, maxR: 16, color: secondaryCol, alpha: 0.92, decay: 0.028, width: 3.5 });
          activeRings.push({ x: tPos.x, y: tPos.y, r: 12, maxR: 105, color: primaryCol, alpha: 0.85, decay: 0.022, width: 3 });
          setTimeout(() => {
            spawnSparks(tPos.x, tPos.y, primaryCol, 16, 1.0);
            triggerImpact(targetEl, tPos, primaryCol, ev);
          }, scaleDelay(100));
        } else if (vfxKind === 'gravity' || vfxKind === 'abyss') {
          // Singularity / Taiji / Quantum collapse -> geometric formation + cross-slash
          audio?.playUpgrade?.();
          if (isNyx) {
            activeProjectiles.push({
              sx: corePos.x + 48, sy: corePos.y - 10, tx: tPos.x, ty: tPos.y,
              t: 0, speed: 0.042, arc: 24, waveAmp: 26, wavePhase: 0, r: 7.5, color: '#ffffff',
              onHit: () => {
                activeZones.push({ kind: 'taiji_bagua', x: tPos.x, y: tPos.y, r: 80, t: 0, dur: 0.95 });
                activeSlashes.push({ x: tPos.x, y: tPos.y, size: 78, color: '#ffffff', cross: true, alpha: 0.96, decay: 0.026 });
                spawnSparks(tPos.x, tPos.y, '#e2e8f0', 16, 0.8);
                triggerImpact(targetEl, tPos, '#e2e8f0', ev);
              },
            });
            activeProjectiles.push({ sx: corePos.x + 48, sy: corePos.y + 10, tx: tPos.x, ty: tPos.y, t: 0, speed: 0.042, arc: -24, waveAmp: 26, wavePhase: Math.PI, r: 6.5, color: '#64748b' });
          } else {
            activeZones.push({ kind: 'quantum_astrolabe', x: tPos.x, y: tPos.y, r: 68, color: primaryCol, gold: secondaryCol, t: 0, dur: 0.65 });
            activeRings.push({ x: tPos.x, y: tPos.y, r: 116, maxR: 12, color: secondaryCol, alpha: 0.92, decay: 0.032, width: 4 });
            setTimeout(() => {
              activeSlashes.push({ x: tPos.x, y: tPos.y, size: 78, color: primaryCol, cross: true, alpha: 1, decay: 0.028 });
              spawnSparks(tPos.x, tPos.y, secondaryCol, 18, 1.1);
              triggerImpact(targetEl, tPos, primaryCol, ev);
            }, scaleDelay(150));
          }
        } else {
          // Pulse / rapid multi-hit / kinetic barrage: Twin intertwined spiral bolts
          audio?.playShoot?.('plasma');
          activeProjectiles.push({
            sx: corePos.x + 54, sy: corePos.y - 12, tx: tPos.x, ty: tPos.y,
            t: 0, speed: 0.046, arc: 18, waveAmp: 22, wavePhase: 0, r: 8, color: primaryCol,
            onHit: () => {
              activeRings.push({ x: tPos.x, y: tPos.y, r: 10, maxR: 84, color: primaryCol, alpha: 0.92, decay: 0.025, width: 3.5 });
              if (isNyx) activeZones.push({ kind: 'taiji_bagua', x: tPos.x, y: tPos.y, r: 62, t: 0, dur: 0.72 });
              triggerImpact(targetEl, tPos, primaryCol, ev);
            },
          });
          activeProjectiles.push({
            sx: corePos.x + 54, sy: corePos.y + 12, tx: tPos.x, ty: tPos.y,
            t: 0, speed: 0.046, arc: -18, waveAmp: -22, wavePhase: 0, r: 6.5, color: secondaryCol,
            onHit: () => spawnSparks(tPos.x, tPos.y, secondaryCol, 10, 0.85),
          });
        }
      }, delay);
    });

    // 3. Staggered Enemy Turn Choreography (600ms per enemy!)
    const enemyActs = (events || []).filter((e) => e.kind === 'enemy_action');
    const rangedKinds = new Set(['jelly', 'eel', 'jammer', 'phantom', 'splitter', 'boss_siren', 'boss_abyss_zero', 'boss_abyss_omega', 'hidden_inquisitor', 'hidden_phase_watcher']);
    let runningShield = prevPlayer ? prevPlayer.shield : 0;
    let runningHp = prevPlayer ? prevPlayer.hp : (battle?.player?.hp || 0);
    const maxHpForHud = prevPlayer?.maxHp || battle?.player?.maxHp || 1;
    const syncPlayerVitalsDuringHits = (displayShield) => {
      $('player-hp-text').textContent = `${runningHp} / ${maxHpForHud}`;
      $('player-hp-fill').style.width = `${Math.max(0, (runningHp / Math.max(1, maxHpForHud)) * 100)}%`;
      $('player-shield-text').textContent = String(displayShield);
      $('core-shield-ring').hidden = displayShield <= 0;
    };

    enemyActs.forEach((ev, idx) => {
      setTimeout(() => {
        const eEl = enemyDomMap.get(ev.enemyId);
        const eData = (prevEnemies || []).find((en) => en.id === ev.enemyId);
        const ePos = eEl ? getCenterInStage(eEl) : { x: corePos.x + 360, y: corePos.y };

        // Enemy defend shield wall
        if (ev.intentKind === 'defend' || ev.intentKind === 'attack_defend') {
          activeZones.push({ kind: 'enemy_shield', x: ePos.x - 42, y: ePos.y, r: 56, color: '#62e8ff', alpha: 1, t: 0, dur: 0.95 });
          spawnFloatNum(eEl, '+护盾 🛡️', '#62e8ff');
          audio?.playUiClick?.();
        }

        // Enemy corruption siphon beam
        if (ev.intentKind === 'corrupt') {
          activeBeams.push({
            x1: ePos.x - 36, y1: ePos.y, x2: corePos.x + 32, y2: corePos.y,
            color: '#c084fc', jagged: true, width: 10, alpha: 1, decay: 0.016,
          });
          triggerEdgeFlash('purple');
          spawnFloatNum(coreEl, '深渊侵蚀!', '#e879f9');
        }

        // Enemy attack (ranged bio-orb OR melee crimson claw slash, WITH true multi-hit choreography!)
        if (ev.amount > 0) {
          const isRanged = eData && rangedKinds.has(eData.templateId);
          const tid = eData?.templateId || '';
          const hitCount = ev.intentKind === 'multi_attack' ? Math.max(2, eData?.intent?.hits || 2) : 1;
          const perHitTotal = Math.max(1, Math.round(ev.amount / hitCount));

          const fireSingleEnemyStrike = (strikeAmt) => {
            const blocked = runningShield >= strikeAmt;
            const hpDmg = Math.max(0, strikeAmt - runningShield);
            const shieldAfter = Math.max(0, runningShield - strikeAmt);
            runningShield = shieldAfter;

            if (eEl) {
              eEl.classList.remove('lunge');
              void eEl.offsetWidth;
              eEl.classList.add('lunge');
            }

            if (enemyVfxEngine) {
              const isUlt = ev.intentKind === 'boss_tidal_maw' || ev.intentKind === 'boss_siren_song'
                || ev.intentKind === 'titan_overheat_barrage' || ev.intentKind === 'doomsday_beam';
              enemyVfxEngine.fireAttack({
                templateId: tid,
                endingRoute: eData?.endingRoute || null,
                ePos,
                pPos: corePos,
                isUlt,
                blocked,
                onBanner: (text) => showPhaseBanner(text, 'abyss'),
                onHit: (meta) => {
                  if (hpDmg > 0) runningHp = Math.max(0, runningHp - hpDmg);
                  syncPlayerVitalsDuringHits(shieldAfter);
                  if (blocked) {
                    spawnHexShield(corePos.x, corePos.y, '#62e8ff');
                    spawnFloatNum(coreEl, `格挡 ${strikeAmt}!`, '#7ef6ff');
                    audio?.playUpgrade?.();
                  } else {
                    coreEl.classList.remove('hit');
                    void coreEl.offsetWidth;
                    coreEl.classList.add('hit');
                    spawnFloatNum(coreEl, `-${hpDmg}`, meta?.color || '#ff5c6c');
                    triggerShake(Boolean(meta?.heavy) || hpDmg >= 14);
                    if (meta?.flash) triggerEdgeFlash(meta.flash);
                    audio?.playCoreHit?.();
                  }
                },
              });
              return;
            }

            const deliverHit = () => {
              if (hpDmg > 0) runningHp = Math.max(0, runningHp - hpDmg);
              syncPlayerVitalsDuringHits(shieldAfter);
              if (blocked) {
                spawnHexShield(corePos.x, corePos.y, '#62e8ff');
                spawnFloatNum(coreEl, `格挡 ${strikeAmt}!`, '#7ef6ff');
                audio?.playUpgrade?.();
              } else {
                coreEl.classList.remove('hit');
                void coreEl.offsetWidth;
                coreEl.classList.add('hit');

                // Distinct per-species impact VFX on the player core!
                if (tid === 'eel' || tid === 'elite_volt_matriarch') {
                  for (let b = 0; b < 3; b++) {
                    const ang = (Math.PI * 2 * b) / 3 + Math.random();
                    activeBeams.push({
                      x1: corePos.x + Math.cos(ang) * 76, y1: corePos.y + Math.sin(ang) * 76,
                      x2: corePos.x - Math.cos(ang) * 76, y2: corePos.y - Math.sin(ang) * 76,
                      color: '#38e8ff', jagged: true, width: 5, alpha: 1, decay: 0.022,
                    });
                  }
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 14, maxR: 115, color: '#38e8ff', alpha: 0.95, decay: 0.02, width: 4 });
                  spawnSparks(corePos.x, corePos.y, '#7ef6ff', 26, 1.2);
                } else if (tid === 'elite_furnace_crab') {
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 18, maxR: 160, color: '#ff6a2b', alpha: 1, decay: 0.016, width: 8 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 8, maxR: 108, color: '#ffd166', alpha: 0.96, decay: 0.02, width: 4.5 });
                  spawnSparks(corePos.x, corePos.y, '#ff9848', 36, 1.35);
                } else if (tid === 'elite_twin_wraiths') {
                  activeZones.push({ kind: 'vortex', x: corePos.x, y: corePos.y, r: 102, color: '#a855f7', alpha: 0.96, t: 0, dur: 0.95 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 14, maxR: 135, color: '#62e8ff', alpha: 0.92, decay: 0.018, width: 4.5 });
                  spawnSparks(corePos.x, corePos.y, '#c084fc', 30, 1.2);
                } else if (tid === 'elite_void_maw') {
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 160, maxR: 22, color: '#e879f9', alpha: 0.98, decay: 0.017, width: 7 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 16, maxR: 148, color: '#ff3b5c', alpha: 0.95, decay: 0.016, width: 6 });
                  spawnSparks(corePos.x, corePos.y, '#ff4d8d', 34, 1.3);
                } else if (tid === 'jelly' || tid === 'splitter' || tid === 'elite_bone_swarm') {
                  activeZones.push({ kind: 'acid', x: corePos.x, y: corePos.y + 32, r: 84, color: '#52ff9b', alpha: 1, t: 0, dur: 1.05 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 16, maxR: 118, color: '#52ff9b', alpha: 0.92, decay: 0.019, width: 5 });
                  spawnSparks(corePos.x, corePos.y, '#9dff4a', 26, 1.05);
                } else if (tid === 'jammer' || tid === 'elite_abyss_weaver') {
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 10, maxR: 145, color: '#ff4757', alpha: 0.95, decay: 0.018, width: 6 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 44, maxR: 98, color: '#ffffff', alpha: 0.9, decay: 0.025, width: 3 });
                  spawnSparks(corePos.x, corePos.y, '#ff8594', 22, 1.3);
                } else if (tid === 'phantom' || tid === 'boss_siren' || tid === 'elite_void_eye' || tid === 'boss_abyss_zero') {
                  activeZones.push({ kind: 'vortex', x: corePos.x, y: corePos.y, r: 92, color: '#c084fc', alpha: 0.95, t: 0, dur: 0.92 });
                  activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#e879f9', size: 96, alpha: 1, decay: 0.017, cross: true });
                  spawnSparks(corePos.x, corePos.y, '#e879f9', 28, 1.15);
                } else if (tid === 'giant' || tid === 'boss_leviathan' || tid === 'boss_titan' || tid === 'elite_dreadnought') {
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 190, color: '#ff3b5c', alpha: 1, decay: 0.015, width: 8 });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 10, maxR: 125, color: '#ffd166', alpha: 0.95, decay: 0.02, width: 4.5 });
                  activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#ff3b5c', size: 108, alpha: 1, decay: 0.015, cross: true });
                  spawnSparks(corePos.x, corePos.y, '#ff9848', 38, 1.45);
                } else {
                  activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#ff7b3b', size: 84, alpha: 1, decay: 0.018, cross: true });
                  activeRings.push({ x: corePos.x, y: corePos.y, r: 16, maxR: 112, color: '#ff9848', alpha: 0.95, decay: 0.02, width: 4.5 });
                  spawnSparks(corePos.x, corePos.y, '#ffd166', 24, 1.15);
                }

                spawnFloatNum(coreEl, `-${hpDmg}`, '#ff5c6c');
                triggerShake(hpDmg >= 12 || tid === 'giant' || tid === 'boss_leviathan' || tid === 'boss_titan' || tid === 'elite_furnace_crab' || tid === 'elite_dreadnought');
                triggerEdgeFlash(tid === 'phantom' || tid === 'boss_siren' || tid === 'boss_abyss_zero' || tid === 'elite_twin_wraiths' || tid === 'elite_void_maw' ? 'purple' : 'red');
                audio?.playCoreHit?.();
              }
            };

            if (eEl) {
              eEl.classList.remove('lunge');
              void eEl.offsetWidth;
              eEl.classList.add('lunge');
            }

            if (ev.intentKind === 'boss_tidal_maw') {
              showPhaseBanner('🌊 利维坦 · 深海吞噬巨浪！', 'abyss');
              activeRings.push({ x: ePos.x, y: ePos.y, r: 40, maxR: 760, color: '#38bdf8', alpha: 0.95, decay: 0.014, width: 10 });
              activeRings.push({ x: ePos.x, y: ePos.y, r: 20, maxR: 620, color: '#ff3b5c', alpha: 0.9, decay: 0.016, width: 7 });
              setTimeout(() => { triggerShake(true); deliverHit(); }, 300);
            } else if (ev.intentKind === 'boss_siren_song') {
              showPhaseBanner('🧜‍♀️ 深渊歌谣震荡！', 'abyss');
              for (let w = 0; w < 3; w++) {
                setTimeout(() => {
                  activeRings.push({ x: ePos.x, y: ePos.y, r: 24, maxR: 720, color: '#e879f9', alpha: 0.9, decay: 0.015, width: 6 });
                }, w * 110);
              }
              triggerEdgeFlash('purple');
              setTimeout(deliverHit, 280);
            } else if (tid === 'elite_furnace_crab') {
              activeProjectiles.push({
                sx: ePos.x - 42, sy: ePos.y,
                tx: corePos.x + 20, ty: corePos.y,
                t: 0, speed: 0.032, arc: 58, r: 13,
                color: '#ff6a2b',
                onHit: deliverHit,
              });
            } else if (tid === 'elite_twin_wraiths') {
              activeProjectiles.push({
                sx: ePos.x - 36, sy: ePos.y - 16,
                tx: corePos.x + 20, ty: corePos.y,
                t: 0, speed: 0.034, arc: 42, r: 9.5,
                color: '#a855f7',
                onHit: deliverHit,
              });
            } else if (tid === 'elite_void_maw') {
              activeBeams.push({
                x1: ePos.x - 36, y1: ePos.y, x2: corePos.x + 24, y2: corePos.y,
                color: '#ff3b5c', jagged: true, width: 11, alpha: 1, decay: 0.016,
              });
              setTimeout(deliverHit, 180);
            } else if (tid === 'elite_dreadnought' && ev.intentKind === 'heavy_attack') {
              activeBeams.push({
                x1: ePos.x - 42, y1: ePos.y, x2: corePos.x, y2: corePos.y,
                color: '#ff4757', jagged: false, width: 20, alpha: 1, decay: 0.014,
              });
              setTimeout(() => { triggerShake(true); deliverHit(); }, 180);
            } else if (tid === 'eel' || tid === 'elite_volt_matriarch') {
              activeBeams.push({
                x1: ePos.x - 36, y1: ePos.y, x2: corePos.x + 26, y2: corePos.y,
                color: '#38e8ff', jagged: true, width: 8, alpha: 1, decay: 0.017,
              });
              setTimeout(deliverHit, 160);
            } else if (tid === 'jammer' || tid === 'elite_abyss_weaver') {
              activeRings.push({ x: ePos.x, y: ePos.y, r: 22, maxR: 620, color: '#ff4757', alpha: 0.92, decay: 0.018, width: 5 });
              setTimeout(deliverHit, 220);
            } else if (tid === 'jelly' || tid === 'elite_bone_swarm') {
              activeProjectiles.push({
                sx: ePos.x - 42, sy: ePos.y,
                tx: corePos.x + 20, ty: corePos.y,
                t: 0, speed: 0.036, arc: 48, r: 10.5,
                color: '#52ff9b',
                onHit: deliverHit,
              });
            } else if (tid === 'phantom' || tid === 'elite_void_eye') {
              activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#c084fc', size: 96, alpha: 1, decay: 0.016, cross: true });
              setTimeout(deliverHit, 180);
            } else if (ev.intentKind === 'heavy_attack') {
              activeRings.push({ x: corePos.x, y: corePos.y, r: 24, maxR: 220, color: '#ff4757', alpha: 0.98, decay: 0.015, width: 8 });
              setTimeout(() => { triggerShake(true); deliverHit(); }, 250);
            } else if (isRanged || tid === 'boss_siren' || tid === 'boss_abyss_zero') {
              activeProjectiles.push({
                sx: ePos.x - 42, sy: ePos.y,
                tx: corePos.x + 20, ty: corePos.y,
                t: 0, speed: 0.036, arc: 36, r: 10,
                color: ev.intentKind === 'corrupt' ? '#c084fc' : '#ff5c8a',
                onHit: deliverHit,
              });
            } else {
              setTimeout(deliverHit, 220);
            }
          };

          for (let h = 0; h < hitCount; h++) {
            const amt = h === hitCount - 1 ? Math.max(1, ev.amount - perHitTotal * (hitCount - 1)) : perHitTotal;
            setTimeout(() => fireSingleEnemyStrike(amt), h * 200);
          }
        } else if (ev.intentKind === 'charge' || ev.intentKind === 'boss_charge') {
          activeRings.push({ x: ePos.x, y: ePos.y, r: 110, maxR: 24, color: '#ff4757', alpha: 0.95, decay: 0.018, width: 6 });
          spawnFloatNum(eEl, ev.intentKind === 'boss_charge' ? '👑 吞噬蓄力!' : '🔴 蓄力重压!', '#ff6b8b');
        }
      }, scaleDelay(idx * 600));
    });

    for (const ev of events || []) {
      if (ev.kind === 'backlash') {
        spawnAbyssContract(corePos.x, corePos.y);
        spawnFloatNum(coreEl, `深渊反噬 -${ev.amount}`, '#e879f9');
        triggerShake(true);
        audio?.playCoreHit?.();
      } else if (ev.kind === 'self_damage') {
        triggerEdgeFlash('red');
        spawnFloatNum(coreEl, `自损 -${ev.amount} HP`, '#ff5c6c');
        audio?.playCoreHit?.();
      } else if (ev.kind === 'thorns') {
        const srcEl = enemyDomMap.get(ev.enemyId);
        const sPos = srcEl ? getCenterInStage(srcEl) : { x: corePos.x + 280, y: corePos.y };
        activeBeams.push({ x1: sPos.x, y1: sPos.y, x2: corePos.x, y2: corePos.y, color: '#ff9848', jagged: true, width: 5, alpha: 1, decay: 0.025 });
        spawnFloatNum(coreEl, `🛡️ 反震 -${ev.amount}`, '#ff9848');
      } else if (ev.kind === 'enemy_split') {
        const srcEl = enemyDomMap.get(ev.enemyId);
        if (srcEl) {
          const sPos = getCenterInStage(srcEl);
          activeRings.push({ x: sPos.x, y: sPos.y, r: 16, maxR: 130, color: '#4ef29b', alpha: 0.95, decay: 0.018, width: 5 });
          spawnFloatNum(srcEl, '🧬 裂变增殖!', '#4ef29b');
        }
      } else if (ev.kind === 'boss_phase2') {
        triggerShake(true);
        triggerEdgeFlash('purple');
        showPhaseBanner(`🔥 ${ev.name || 'BOSS'} · 二阶段狂暴觉醒！`, 'abyss');
        audio?.playCoreHit?.();
      } else if (ev.kind === 'boss_interrupted') {
        showPhaseBanner('💥 破盾打断成功！深海吞噬威力大减！', 'purify');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'status_added') {
        spawnFloatNum(coreEl, '⚠️ 干扰入库', '#ff8c4c');
      } else if (ev.kind === 'status_trigger') {
        triggerEdgeFlash(ev.effect === 'damage' ? 'red' : 'purple');
        spawnFloatNum(coreEl, ev.effect === 'damage' ? `🔥 过热 -${ev.amount}` : `🟣 幻音 +${ev.amount}%`, '#ff5c6c');
      } else if (ev.kind === 'elite_trigger') {
        const srcEl = enemyDomMap.get(ev.enemyId);
        if (srcEl) {
          const sPos = getCenterInStage(srcEl);
          activeRings.push({ x: sPos.x, y: sPos.y, r: 18, maxR: 150, color: '#ffd166', alpha: 0.96, decay: 0.017, width: 5.5 });
          spawnFloatNum(srcEl, ev.label || '☠️ 精英触发!', '#ffd166');
          audio?.playUpgrade?.();
        }
      } else if (ev.kind === 'elite_revive') {
        const tEl = enemyDomMap.get(ev.targetId);
        if (tEl) {
          const tPos = getCenterInStage(tEl);
          activeZones.push({ kind: 'vortex', x: tPos.x, y: tPos.y, r: 95, color: '#e879f9', alpha: 1, t: 0, dur: 1.0 });
          spawnFloatNum(tEl, '👯 生死契约复活!', '#e879f9');
          showPhaseBanner('👯 噬魂双子 · 生死契约复活同伴！', 'abyss');
        }
      } else if (ev.kind === 'virtue_armed') {
        const charVirtues = getActiveCharDef().virtues || Battle.VIRTUE_NODES || [];
        const node = charVirtues.find((n) => n.id === ev.virtueId);
        const col = node?.threshold === 0 ? '#62e8ff' : node?.threshold >= 80 ? '#ff4d6d' : '#e879f9';
        activeRings.push({ x: corePos.x, y: corePos.y, r: 24, maxR: 210, color: col, alpha: 0.95, decay: 0.016, width: 4.5 });
        spawnFloatNum(coreEl, `${node ? node.icon : '⚡'} ${node ? node.name : '节点'}充能!`, col);
        audio?.playUpgrade?.();
      } else if (ev.kind === 'phase_invert') {
        triggerRigPartAnim('phase-flipping', 760);
        triggerEdgeFlash('purple');
        activeRings.push({ x: corePos.x, y: corePos.y, r: 26, maxR: 360, color: '#facc15', alpha: 0.98, decay: 0.015, width: 6 });
        activeRings.push({ x: corePos.x, y: corePos.y, r: 18, maxR: 260, color: '#a855f7', alpha: 0.96, decay: 0.018, width: 5 });
        spawnSparks(corePos.x, corePos.y, '#facc15', 30, 1.15);
        showPhaseBanner(`🌀 相位反转 · 侵蚀 ${ev.from}% ⇄ ${ev.to}%！`, 'abyss');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'relic_trigger') {
        flashRelicChip(ev.relicId, ev.label || '🏺 遗物触发!');
        if (ev.relicId === 'relic_hephaestus_anvil' && ev.enemyId) {
          triggerRigPartAnim('turret-firing', 620);
          const tEl = enemyDomMap.get(ev.enemyId);
          if (tEl) {
            const tPos = getCenterInStage(tEl);
            activeBeams.push({ x1: corePos.x + 34, y1: corePos.y - 36, x2: tPos.x, y2: tPos.y, color: '#fbbf24', jagged: false, width: 5, alpha: 1, decay: 0.025 });
          }
        }
        audio?.playUpgrade?.();
      } else if (ev.kind === 'turret_deploy') {
        activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 155, color: '#fbbf24', alpha: 0.92, decay: 0.022, width: 4.5 });
        spawnSparks(corePos.x, corePos.y - 24, '#fde047', 16, 0.95);
        spawnFloatNum(coreEl, `🔫 炮台 +${ev.amount} (共${ev.total}座)`, '#fbbf24');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'turret_fire') {
        triggerRigPartAnim('turret-firing', 620);
        const living = (battle?.enemies || []).filter((e) => e.hp > 0);
        const visualShots = Math.min(8, ev.shots || 1);
        for (let s = 0; s < visualShots; s++) {
          setTimeout(() => {
            const en = living[s % Math.max(1, living.length)];
            const tEl = en ? enemyDomMap.get(en.id) : null;
            const tPos = tEl ? getCenterInStage(tEl) : { x: corePos.x + 420, y: corePos.y };
            activeBeams.push({
              x1: corePos.x + (s % 2 === 0 ? 32 : 44), y1: corePos.y - 38 + (s % 3) * 14,
              x2: tPos.x, y2: tPos.y, color: '#fbbf24', jagged: false, width: 5, alpha: 0.95, decay: 0.03,
            });
            spawnSparks(tPos.x, tPos.y, '#fb923c', 8, 0.8);
          }, s * 65);
        }
        spawnFloatNum(coreEl, `🔫 浮游炮齐射 ×${ev.shots}`, '#fbbf24');
        audio?.playShoot?.('plasma');
      } else if (ev.kind === 'thorns_gain') {
        activeZones.push({ kind: 'anvil_hex', x: corePos.x, y: corePos.y, r: 72, color: '#fb923c', t: 0, dur: 0.55 });
        spawnFloatNum(coreEl, `🌵 铁壁反刺 +${ev.amount}`, '#fb923c');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'player_thorns') {
        const tEl = enemyDomMap.get(ev.enemyId);
        if (tEl) {
          const tPos = getCenterInStage(tEl);
          spawnSparks(tPos.x, tPos.y, '#fb923c', 14, 0.95);
          spawnFloatNum(tEl, `🌵 反刺 -${ev.amount}`, '#fb923c');
        }
      } else if (ev.kind === 'burn_detonate') {
        const tEl = enemyDomMap.get(ev.enemyId);
        if (tEl) {
          const tPos = getCenterInStage(tEl);
          activeZones.push({ kind: 'acid', x: tPos.x, y: tPos.y + 30, r: 78, color: '#34d399', t: 0, dur: 0.72 });
          activeRings.push({ x: tPos.x, y: tPos.y, r: 16, maxR: 155, color: '#84cc16', alpha: 0.98, decay: 0.022, width: 6 });
          spawnSparks(tPos.x, tPos.y, '#a3e635', 22, 1.25);
          spawnFloatNum(tEl, `☣️ 剧毒引爆 -${ev.amount}!`, '#a3e635');
          audio?.playShoot?.('heavy');
        }
      } else if (ev.kind === 'status_devour') {
        spawnHealHelix(corePos.x, corePos.y);
        activeRings.push({ x: corePos.x, y: corePos.y, r: 120, maxR: 14, color: '#10b981', alpha: 0.95, decay: 0.024, width: 5.5 });
        spawnFloatNum(coreEl, `🧪 炼金吞噬 ×${ev.count} 张负面牌!`, '#34d399');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'dice_refresh') {
        activeZones.push({ kind: 'quantum_astrolabe', x: corePos.x, y: corePos.y, r: 86, color: '#c084fc', gold: '#facc15', t: 0, dur: 0.58 });
        spawnFloatNum(coreEl, `🎲 量子骰重铸 ×${ev.count}!`, '#fde047');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'dice_burst') {
        triggerRigPartAnim('phase-flipping', 720);
        activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 280, color: '#c084fc', alpha: 0.96, decay: 0.02, width: 5.5 });
        spawnFloatNum(coreEl, `🌌 量子齐发 ×${ev.count} 骰!`, '#e879f9');
        audio?.playUpgrade?.();
      } else if (ev.kind === 'passive_trigger') {
        if (ev.passiveId === 'bastion_turret' && ev.enemyId) {
          triggerRigPartAnim('turret-firing', 620);
          const targetEl = enemyDomMap.get(ev.enemyId);
          if (targetEl) {
            const tPos = getCenterInStage(targetEl);
            activeBeams.push({ x1: corePos.x + 36, y1: corePos.y - 34, x2: tPos.x, y2: tPos.y, color: '#fbbf24', jagged: false, width: 6, alpha: 1, decay: 0.022 });
            spawnSparks(tPos.x, tPos.y, '#f59e0b', 16, 0.9);
            spawnFloatNum(targetEl, ev.label || '🔫 浮游炮反击 -4!', '#fbbf24');
          }
        } else if (ev.passiveId === 'bastion_turret') {
          spawnHexShield(corePos.x, corePos.y, '#f59e0b');
          spawnFloatNum(coreEl, `🛡️ 堡垒留盾 +${ev.amount || 0}`, '#fbbf24');
        } else if (ev.passiveId === 'sonar_echo') {
          const targetEl = ev.enemyId ? enemyDomMap.get(ev.enemyId) : null;
          if (targetEl) {
            const tPos = getCenterInStage(targetEl);
            activeRings.push({ x: tPos.x, y: tPos.y, r: 10, maxR: 78, color: '#f472b6', alpha: 0.92, decay: 0.026, width: 3.5 });
            spawnFloatNum(targetEl, ev.label || '🌸 声呐回响!', '#f9a8d4');
          }
        } else if (ev.passiveId === 'taiji_overload') {
          activeZones.push({ kind: 'taiji_bagua', x: corePos.x, y: corePos.y, r: 138, t: 0, dur: 1.35 });
          activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 320, color: '#ffffff', alpha: 0.95, decay: 0.015, width: 4.5 });
          activeRings.push({ x: corePos.x, y: corePos.y, r: 190, maxR: 18, color: '#94a3b8', alpha: 0.88, decay: 0.02, width: 4 });
          spawnSparks(corePos.x, corePos.y, '#f8fafc', 26, 0.85);
          spawnFloatNum(coreEl, ev.label || '☯️ 阴阳反噬炉!', '#f8fafc');
          showPhaseBanner('☯️ 阴阳反噬炉触发 · 全体 12 伤 & 全节点重置！', 'purify');
          audio?.playUpgrade?.();
        } else if (ev.passiveId === 'blood_tide' && ev.amount > 0) {
          triggerEdgeFlash('red');
          spawnFloatNum(coreEl, ev.label || `🩸 血脉狂潮 -${ev.amount} HP`, '#fb7185');
          audio?.playCoreHit?.();
        } else if (ev.passiveId === 'blood_tide') {
          for (const en of battle.enemies) {
            if (en.hp <= 0) continue;
            const eEl = enemyDomMap.get(en.id);
            if (!eEl) continue;
            const ePos = getCenterInStage(eEl);
            activeRings.push({ x: ePos.x, y: ePos.y, r: 12, maxR: 88, color: '#10b981', alpha: 0.9, decay: 0.02, width: 4 });
            spawnFloatNum(eEl, '☣️ 毒蚀+3', '#34d399');
          }
        }
      }
    }
  }

  function emitUltimateVfx(ultVfx, corePos, hits) {
    const stageRect = $('battle-stage').getBoundingClientRect();
    const hitPositions = [];
    for (const h of hits || []) {
      const el = enemyDomMap.get(h.enemyId);
      if (el) hitPositions.push(getCenterInStage(el));
    }
    if (!hitPositions.length) {
      for (const en of (battle?.enemies || [])) {
        if (en.hp <= 0) continue;
        const el = enemyDomMap.get(en.id);
        if (el) hitPositions.push(getCenterInStage(el));
      }
    }
    const cx = hitPositions.length
      ? hitPositions.reduce((s, p) => s + p.x, 0) / hitPositions.length
      : stageRect.width * 0.65;
    const cy = hitPositions.length
      ? hitPositions.reduce((s, p) => s + p.y, 0) / hitPositions.length
      : stageRect.height * 0.48;
    if (getActiveCharDef().id === 'nyx') {
      // Strictly monochrome ethereal Taiji Grandmaster domain for ALL Nyx ultimates
      activeZones.push({ kind: 'taiji_bagua', x: cx, y: cy, r: 158, t: 0, dur: 1.45 });
      activeZones.push({ kind: 'taiji_bagua', x: corePos.x, y: corePos.y, r: 92, t: 0, dur: 1.15 });
      activeRings.push({ x: cx, y: cy, r: 22, maxR: 460, color: '#ffffff', alpha: 0.92, decay: 0.014, width: 5 });
      activeRings.push({ x: cx, y: cy, r: 280, maxR: 20, color: '#94a3b8', alpha: 0.85, decay: 0.018, width: 4 });
      spawnSparks(cx, cy, '#f8fafc', 36, 0.9);
      triggerShake(false);
      return;
    }
    triggerShake(true);
    if (ultVfx === 'supernova') {
      triggerEdgeFlash('purple');
      activeRings.push({ x: cx, y: cy, r: 24, maxR: 540, color: '#e879f9', alpha: 1, decay: 0.013, width: 10 });
      activeRings.push({ x: cx, y: cy, r: 12, maxR: 380, color: '#ffd166', alpha: 0.95, decay: 0.016, width: 6 });
      spawnSparks(cx, cy, '#f5d0fe', 52, 1.5);
    } else if (ultVfx === 'blackhole') {
      activeZones.push({ kind: 'vortex', x: cx, y: cy, r: 175, color: '#a855f7', alpha: 1, t: 0, dur: 1.35 });
      activeRings.push({ x: cx, y: cy, r: 340, maxR: 24, color: '#e879f9', alpha: 0.95, decay: 0.015, width: 7 });
      spawnSparks(cx, cy, '#c084fc', 44, 1.3);
    } else if (ultVfx === 'depth_barrage') {
      for (let b = 0; b < 5; b++) {
        setTimeout(() => {
          const tx = cx + (b - 2) * 85;
          const ty = cy + (Math.random() - 0.5) * 40;
          activeProjectiles.push({
            sx: tx - 60, sy: 10, tx, ty, t: 0, speed: 0.045, arc: 0, r: 13, color: '#ff9848',
            onHit: () => {
              activeRings.push({ x: tx, y: ty, r: 14, maxR: 135, color: '#ff9848', alpha: 0.95, decay: 0.018, width: 6 });
              spawnSparks(tx, ty, '#ffd166', 24, 1.2);
              triggerShake(false);
            },
          });
        }, b * 110);
      }
    } else if (ultVfx === 'emp_storm') {
      for (let k = 0; k < 6; k++) {
        setTimeout(() => {
          const tx = cx + (k - 2.5) * 75;
          activeBeams.push({ x1: tx + (Math.random() - 0.5) * 50, y1: 0, x2: tx, y2: cy + 50, color: '#c084fc', jagged: true, width: 10, alpha: 1, decay: 0.016 });
          spawnSparks(tx, cy + 30, '#e879f9', 16, 1.1);
        }, k * 75);
      }
    } else if (ultVfx === 'railgun_pierce') {
      activeBeams.push({ x1: corePos.x + 50, y1: corePos.y, x2: stageRect.width - 20, y2: corePos.y, color: '#ff4f86', jagged: false, width: 24, alpha: 1, decay: 0.014 });
      activeRings.push({ x: corePos.x + 60, y: corePos.y, r: 20, maxR: 150, color: '#ffffff', alpha: 0.95, decay: 0.022, width: 5 });
    } else if (ultVfx === 'purify_cataclysm') {
      spawnPurifyPillar(corePos.x, corePos.y);
      spawnPurifyPillar(cx, cy);
      activeRings.push({ x: corePos.x, y: corePos.y, r: 30, maxR: 820, color: '#62e8ff', alpha: 0.95, decay: 0.014, width: 8 });
    } else if (ultVfx === 'noah_sonar_array') {
      // Noah Special: Full-ocean sonar sweep + crosshair locks on every living enemy
      activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 780, color: '#54e8ff', alpha: 0.95, decay: 0.016, width: 6 });
      activeRings.push({ x: corePos.x, y: corePos.y, r: 10, maxR: 540, color: '#bae6fd', alpha: 0.85, decay: 0.02, width: 3.5 });
      for (const en of (battle?.enemies || [])) {
        if (en.hp <= 0) continue;
        const eEl = enemyDomMap.get(en.id);
        if (!eEl) continue;
        const ePos = getCenterInStage(eEl);
        activeZones.push({ kind: 'sonar_lock', x: ePos.x, y: ePos.y, r: 62, color: '#54e8ff', t: 0, dur: 0.72 });
      }
      audio?.playUpgrade?.();
    } else if (ultVfx === 'noah_orbital_barrage') {
      // Noah Ult: 3 descending cyan-white orbital satellite beam columns
      for (let b = 0; b < 3; b++) {
        setTimeout(() => {
          const tx = cx + (b - 1) * 115;
          activeZones.push({ kind: 'purify_pillar', x: tx, y: cy, r: 44, color: '#54e8ff', t: 0, dur: 0.58 });
          activeBeams.push({ x1: tx, y1: 0, x2: tx, y2: stageRect.height - 20, color: '#54e8ff', jagged: false, width: 20, alpha: 1, decay: 0.022 });
          activeRings.push({ x: tx, y: cy, r: 18, maxR: 165, color: '#7ff3ff', alpha: 0.95, decay: 0.02, width: 5.5 });
          spawnSparks(tx, cy, '#bae6fd', 22, 1.25);
          triggerShake(false);
          audio?.playShoot?.('heavy');
        }, b * 140);
      }
    } else if (ultVfx === 'noah_overclock_blitz') {
      // Noah Ult: High-speed chaining lightning storm across all enemies
      const pts = [{ x: corePos.x + 48, y: corePos.y }];
      for (const en of (battle?.enemies || [])) {
        if (en.hp <= 0) continue;
        const eEl = enemyDomMap.get(en.id);
        if (eEl) pts.push(getCenterInStage(eEl));
      }
      if (pts.length === 1) pts.push({ x: cx, y: cy });
      for (let s = 0; s < pts.length - 1; s++) {
        setTimeout(() => {
          activeBeams.push({ x1: pts[s].x, y1: pts[s].y, x2: pts[s + 1].x, y2: pts[s + 1].y, color: '#54e8ff', jagged: true, width: 11, alpha: 1, decay: 0.022 });
          activeBeams.push({ x1: pts[s].x, y1: pts[s].y, x2: pts[s + 1].x, y2: pts[s + 1].y, color: '#fde047', jagged: true, width: 6, alpha: 0.95, decay: 0.026 });
          spawnSparks(pts[s + 1].x, pts[s + 1].y, '#54e8ff', 18, 1.2);
        }, s * 95);
      }
    } else if (ultVfx === 'heph_turret_matrix') {
      // Hephaestus Ult: Turret matrix deployment rings + 6-round barrage
      triggerRigPartAnim('turret-firing', 760);
      activeZones.push({ kind: 'anvil_hex', x: corePos.x, y: corePos.y, r: 105, color: '#fbbf24', t: 0, dur: 0.72 });
      for (let k = 0; k < 6; k++) {
        setTimeout(() => {
          const tx = cx + (k - 2.5) * 65;
          const ty = cy + (k % 2 === 0 ? -24 : 24);
          activeProjectiles.push({
            sx: corePos.x + 34, sy: corePos.y - 36 + (k % 3) * 18, tx, ty,
            t: 0, speed: 0.055, arc: 42 + k * 6, r: 9, color: '#fbbf24',
            onHit: () => spawnSparks(tx, ty, '#f59e0b', 14, 1.05),
          });
          audio?.playShoot?.('plasma');
        }, k * 75);
      }
    } else if (ultVfx === 'heph_anvil_drop') {
      // Hephaestus Ult: Orbital heavy molten anvil drop + twin hex shockwaves
      activeBeams.push({ x1: cx, y1: 0, x2: cx, y2: cy + 20, color: '#f59e0b', jagged: false, width: 32, alpha: 1, decay: 0.02 });
      setTimeout(() => {
        activeZones.push({ kind: 'anvil_hex', x: cx, y: cy, r: 145, color: '#fbbf24', t: 0, dur: 0.78 });
        activeRings.push({ x: cx, y: cy, r: 24, maxR: 320, color: '#f97316', alpha: 0.98, decay: 0.018, width: 7 });
        spawnSparks(cx, cy, '#fde047', 38, 1.45);
        triggerShake(true);
        audio?.playShoot?.('heavy');
      }, 110);
    } else if (ultVfx === 'heph_fortress_nova') {
      // Hephaestus Ult: Expanding golden hexagonal bastion shockwave
      activeZones.push({ kind: 'hex_shield', x: corePos.x, y: corePos.y, r: 120, color: '#fbbf24', t: 0, dur: 0.85 });
      activeZones.push({ kind: 'anvil_hex', x: corePos.x, y: corePos.y, r: 155, color: '#f59e0b', t: 0, dur: 0.75 });
      activeRings.push({ x: corePos.x, y: corePos.y, r: 28, maxR: 680, color: '#fbbf24', alpha: 0.98, decay: 0.016, width: 8 });
      spawnSparks(corePos.x, corePos.y, '#fde047', 34, 1.35);
    } else if (ultVfx === 'selene_plague_burst') {
      // Selene Ult: Toxic emerald spore detonation across all enemies
      for (const en of (battle?.enemies || [])) {
        if (en.hp <= 0) continue;
        const eEl = enemyDomMap.get(en.id);
        if (!eEl) continue;
        const ePos = getCenterInStage(eEl);
        activeZones.push({ kind: 'acid', x: ePos.x, y: ePos.y + 38, r: 88, color: '#10b981', t: 0, dur: 0.92 });
        activeRings.push({ x: ePos.x, y: ePos.y, r: 16, maxR: 168, color: '#84cc16', alpha: 0.98, decay: 0.02, width: 6 });
        spawnSparks(ePos.x, ePos.y, '#a3e635', 22, 1.25);
      }
      audio?.playShoot?.('heavy');
    } else if (ultVfx === 'selene_crimson_tide') {
      // Selene Ult: High-pressure crimson bloodtide wave + twin scarlet tendril whips
      triggerEdgeFlash('red');
      activeRings.push({ x: corePos.x, y: corePos.y, r: 26, maxR: 760, color: '#f43f5e', alpha: 0.98, decay: 0.015, width: 8 });
      activeZones.push({
        kind: 'bio_tendril', x1: corePos.x + 20, y1: corePos.y + 34, x2: cx + 80, y2: cy - 16,
        color: '#f43f5e', coreColor: '#fda4af', amp: 46, t: 0, dur: 0.68,
      });
      activeZones.push({
        kind: 'bio_tendril', x1: corePos.x + 20, y1: corePos.y + 20, x2: cx + 60, y2: cy + 24,
        color: '#e11d48', coreColor: '#fecdd3', amp: -42, t: 0, dur: 0.72,
      });
      spawnSparks(cx, cy, '#fb7185', 38, 1.4);
    } else if (ultVfx === 'selene_alchemy_devour') {
      // Selene Special: Imploding alchemy vortex into bio-tank -> emerald heal pillar
      activeRings.push({ x: corePos.x, y: corePos.y, r: 240, maxR: 18, color: '#f43f5e', alpha: 0.95, decay: 0.022, width: 6 });
      setTimeout(() => {
        spawnPurifyPillar(corePos.x, corePos.y);
        spawnHealHelix(corePos.x, corePos.y);
        activeRings.push({ x: corePos.x, y: corePos.y, r: 22, maxR: 420, color: '#10b981', alpha: 0.96, decay: 0.018, width: 6 });
      }, 160);
    } else if (ultVfx === 'auris_quantum_storm') {
      // Auris Ult: 3 materialized rotating geometric astrolabe sigils + violet-gold rift slashes
      triggerEdgeFlash('purple');
      for (let k = 0; k < 3; k++) {
        setTimeout(() => {
          const tx = cx + (k - 1) * 110;
          const ty = cy + (k % 2 === 0 ? -24 : 26);
          activeZones.push({ kind: 'quantum_astrolabe', x: tx, y: ty, r: 86, color: '#c084fc', gold: '#facc15', t: 0, dur: 0.72 });
          activeSlashes.push({ x: tx, y: ty, size: 74, color: '#fde047', cross: true, alpha: 1, decay: 0.026 });
          spawnSparks(tx, ty, '#e879f9', 20, 1.25);
          audio?.playUpgrade?.();
        }, k * 120);
      }
    } else if (ultVfx === 'auris_phase_cataclysm') {
      // Auris Ult: Whole-stage twin counter-rotating phase inversion rings
      triggerEdgeFlash('purple');
      triggerRigPartAnim('phase-flipping', 760);
      activeRings.push({ x: corePos.x, y: corePos.y, r: 26, maxR: 840, color: '#a855f7', alpha: 0.98, decay: 0.015, width: 8 });
      activeRings.push({ x: cx, y: cy, r: 320, maxR: 20, color: '#facc15', alpha: 0.96, decay: 0.018, width: 6.5 });
      activeZones.push({ kind: 'quantum_astrolabe', x: cx, y: cy, r: 140, color: '#a855f7', gold: '#fde047', t: 0, dur: 0.85 });
      spawnSparks(cx, cy, '#facc15', 36, 1.4);
    } else if (ultVfx === 'auris_void_execute') {
      // Auris Ult: Giant astrolabe lock -> imploding singularity -> double void cross-execution slash
      const targetHit = hits?.[0];
      const tEl = targetHit ? enemyDomMap.get(targetHit.targetId) : null;
      const pos = tEl ? getCenterInStage(tEl) : { x: cx, y: cy };
      activeZones.push({ kind: 'quantum_astrolabe', x: pos.x, y: pos.y, r: 125, color: '#e879f9', gold: '#facc15', t: 0, dur: 0.82 });
      activeZones.push({ kind: 'vortex', x: pos.x, y: pos.y, r: 115, color: '#7e22ce', t: 0, dur: 0.72 });
      setTimeout(() => {
        activeSlashes.push({ x: pos.x, y: pos.y, size: 112, color: '#e879f9', cross: true, alpha: 1, decay: 0.022 });
        activeSlashes.push({ x: pos.x, y: pos.y, size: 84, color: '#fde047', cross: true, alpha: 1, decay: 0.028 });
        spawnSparks(pos.x, pos.y, '#fde047', 40, 1.5);
        triggerShake(true);
        audio?.playShoot?.('heavy');
      }, 170);
    }
  }

  function renderVfxLoop() {
    const modalCoveringStage = Boolean(
      ($('char-select-modal') && !$('char-select-modal').hidden) ||
      ($('map-modal') && !$('map-modal').hidden) ||
      ($('codex-modal') && !$('codex-modal').hidden) ||
      ($('archive-modal') && !$('archive-modal').hidden)
    );
    if (modalCoveringStage) {
      if (vfxCanvasDirty) {
        vfxCtx.clearRect(0, 0, vfxStageW, vfxStageH);
        vfxCanvasDirty = false;
      }
      setTimeout(() => requestAnimationFrame(renderVfxLoop), 250);
      return;
    }

    // Ambient abyssal sparks rising from core when in Resonance (>=50%) or Critical (>=80%)
    if (battle && battle.player && battle.player.corruption >= 50 && activeSparks.length < 48) {
      const rate = battle.player.corruption >= 80 ? 0.28 : 0.14;
      if (Math.random() < rate) {
        const isNyxAmbient = getActiveCharDef().id === 'nyx';
        activeSparks.push({
          x: cachedCorePos.x + (Math.random() - 0.5) * 90,
          y: cachedCorePos.y + 20 + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -(0.9 + Math.random() * 1.4),
          r: 2 + Math.random() * 2.5,
          color: isNyxAmbient ? (Math.random() < 0.5 ? '#f8fafc' : '#94a3b8') : (battle.player.corruption >= 80 ? '#ff4d6d' : '#d876ff'),
          alpha: 0.85,
          decay: 0.016,
        });
      }
    }

    const hasActive = Boolean(
      (dragState && dragState.targetType === 'enemy') ||
      activeZones.length || activeBeams.length || activeProjectiles.length ||
      activeSlashes.length || activeSparks.length || activeRings.length ||
      enemyVfxEngine?.hasActive?.()
    );
    if (!hasActive) {
      if (vfxCanvasDirty) {
        vfxCtx.clearRect(0, 0, vfxStageW, vfxStageH);
        vfxCanvasDirty = false;
      }
      setTimeout(() => requestAnimationFrame(renderVfxLoop), battle ? 100 : 250);
      return;
    }

    vfxCanvasDirty = true;
    vfxCtx.clearRect(0, 0, vfxStageW, vfxStageH);

    // Draw targeting arrow while dragging or selecting single-target card
    if (dragState && dragState.targetType === 'enemy') {
      vfxCtx.save();
      vfxCtx.strokeStyle = '#ffd166';
      vfxCtx.lineWidth = 3.5;
      vfxCtx.setLineDash([8, 6]);
      vfxCtx.beginPath();
      const midX = (dragState.startX + dragState.x) / 2;
      const midY = Math.min(dragState.startY, dragState.y) - 90;
      vfxCtx.moveTo(dragState.startX, dragState.startY);
      vfxCtx.quadraticCurveTo(midX, midY, dragState.x, dragState.y);
      vfxCtx.stroke();
      vfxCtx.setLineDash([]);
      vfxCtx.fillStyle = '#ffd166';
      vfxCtx.beginPath();
      vfxCtx.arc(dragState.x, dragState.y, 7, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.restore();
    }

    const vfxStep = getVfxStep();
    // Sustained Zones (GPU-friendly additive glow without expensive shadowBlur)
    for (let i = activeZones.length - 1; i >= 0; i--) {
      const z = activeZones[i];
      z.t += 0.016 * vfxStep;
      const p = Math.min(1, z.t / z.dur);
      const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = fade * 0.92;
      if (z.kind === 'taiji_bagua') {
        // Ethereal monochrome Taiji & Bagua grandmaster formation (pure B&W/silver ink)
        vfxCtx.globalCompositeOperation = 'source-over';
        vfxCtx.translate(z.x, z.y);
        const rad = z.r * (0.86 + p * 0.22);
        // Soft white-silver mist aura
        const aura = vfxCtx.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad * 1.25);
        aura.addColorStop(0, `rgba(248, 250, 252, ${fade * 0.24})`);
        aura.addColorStop(0.6, `rgba(148, 163, 184, ${fade * 0.14})`);
        aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
        vfxCtx.fillStyle = aura;
        vfxCtx.beginPath(); vfxCtx.arc(0, 0, rad * 1.25, 0, Math.PI * 2); vfxCtx.fill();

        // Outer slowly rotating Bagua octagon + 8 trigram ticks
        vfxCtx.save();
        vfxCtx.rotate(p * 1.35);
        vfxCtx.strokeStyle = `rgba(248, 250, 252, ${fade * 0.75})`;
        vfxCtx.lineWidth = 2;
        vfxCtx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (k === 0) vfxCtx.moveTo(px, py); else vfxCtx.lineTo(px, py);
        }
        vfxCtx.closePath();
        vfxCtx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k + Math.PI / 8;
          vfxCtx.save();
          vfxCtx.rotate(a);
          vfxCtx.strokeStyle = k % 2 === 0 ? `rgba(255,255,255,${fade * 0.82})` : `rgba(148,163,184,${fade * 0.78})`;
          vfxCtx.lineWidth = 2.2;
          vfxCtx.beginPath();
          vfxCtx.moveTo(-7, -rad * 1.08); vfxCtx.lineTo(7, -rad * 1.08);
          vfxCtx.moveTo(-5, -rad * 1.15); vfxCtx.lineTo(5, -rad * 1.15);
          vfxCtx.stroke();
          vfxCtx.restore();
        }
        vfxCtx.restore();

        // Counter-rotating ethereal Yin-Yang disc
        vfxCtx.save();
        vfxCtx.rotate(-p * 2.1);
        const tr = rad * 0.52;
        vfxCtx.beginPath(); vfxCtx.arc(0, 0, tr, 0, Math.PI * 2);
        vfxCtx.fillStyle = `rgba(248, 250, 252, ${fade * 0.42})`;
        vfxCtx.fill();
        vfxCtx.beginPath();
        vfxCtx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2);
        vfxCtx.arc(0, tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, true);
        vfxCtx.arc(0, -tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, false);
        vfxCtx.closePath();
        vfxCtx.fillStyle = `rgba(15, 23, 42, ${fade * 0.78})`;
        vfxCtx.fill();
        vfxCtx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.85})`;
        vfxCtx.lineWidth = 2;
        vfxCtx.beginPath(); vfxCtx.arc(0, 0, tr, 0, Math.PI * 2); vfxCtx.stroke();
        // Yin & Yang eyes
        vfxCtx.fillStyle = `rgba(15, 23, 42, ${fade * 0.88})`;
        vfxCtx.beginPath(); vfxCtx.arc(0, -tr / 2, tr * 0.14, 0, Math.PI * 2); vfxCtx.fill();
        vfxCtx.fillStyle = `rgba(255, 255, 255, ${fade * 0.92})`;
        vfxCtx.beginPath(); vfxCtx.arc(0, tr / 2, tr * 0.14, 0, Math.PI * 2); vfxCtx.fill();
        vfxCtx.restore();
      } else if (z.kind === 'hex_shield') {
        vfxCtx.translate(z.x, z.y);
        vfxCtx.rotate(p * 1.1);
        vfxCtx.strokeStyle = z.color;
        for (const mult of [0.76, 1.0]) {
          vfxCtx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k;
            const px = Math.cos(a) * z.r * mult;
            const py = Math.sin(a) * z.r * mult;
            if (k === 0) vfxCtx.moveTo(px, py);
            else vfxCtx.lineTo(px, py);
          }
          vfxCtx.closePath();
          vfxCtx.globalAlpha = fade * 0.32;
          vfxCtx.lineWidth = 9;
          vfxCtx.stroke();
          vfxCtx.globalAlpha = fade * 0.92;
          vfxCtx.lineWidth = 3;
          vfxCtx.stroke();
        }
      } else if (z.kind === 'purify_pillar') {
        const g = vfxCtx.createLinearGradient(z.x - z.r, 0, z.x + z.r, 0);
        g.addColorStop(0, 'rgba(98,232,255,0)');
        g.addColorStop(0.5, 'rgba(180,250,255,0.75)');
        g.addColorStop(1, 'rgba(98,232,255,0)');
        vfxCtx.fillStyle = g;
        vfxCtx.fillRect(z.x - z.r * (1 - p * 0.35), 0, z.r * 2 * (1 - p * 0.35), vfxStageH);
      } else if (z.kind === 'heal_helix') {
        for (let k = 0; k < 6; k++) {
          const a = p * 7 + k * 1.05;
          const hx = z.x + Math.cos(a) * (z.r * 0.72);
          const hy = z.y + 50 - p * 120 + Math.sin(a) * 14;
          vfxCtx.fillStyle = z.color;
          vfxCtx.globalAlpha = fade * 0.4;
          vfxCtx.beginPath(); vfxCtx.arc(hx, hy, 8, 0, Math.PI * 2); vfxCtx.fill();
          vfxCtx.fillStyle = '#a8ffd2';
          vfxCtx.globalAlpha = fade * 0.95;
          vfxCtx.beginPath(); vfxCtx.arc(hx, hy, 4.2, 0, Math.PI * 2); vfxCtx.fill();
        }
      } else if (z.kind === 'acid') {
        const g = vfxCtx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
        g.addColorStop(0, 'rgba(195,255,80,0.85)');
        g.addColorStop(0.7, 'rgba(120,220,40,0.45)');
        g.addColorStop(1, 'rgba(40,120,10,0)');
        vfxCtx.fillStyle = g;
        vfxCtx.beginPath(); vfxCtx.ellipse(z.x, z.y, z.r, z.r * 0.38, 0, 0, Math.PI * 2); vfxCtx.fill();
      } else if (z.kind === 'vortex') {
        vfxCtx.translate(z.x, z.y);
        vfxCtx.rotate(p * 8);
        vfxCtx.strokeStyle = z.color;
        vfxCtx.lineWidth = 5;
        for (let arm = 0; arm < 4; arm++) {
          const a0 = (arm * Math.PI) / 2;
          vfxCtx.beginPath();
          vfxCtx.arc(0, 0, z.r * (0.35 + (1 - p) * 0.65), a0, a0 + 1.1);
          vfxCtx.stroke();
        }
      } else if (z.kind === 'enemy_shield') {
        vfxCtx.strokeStyle = z.color;
        vfxCtx.globalAlpha = fade * 0.32;
        vfxCtx.lineWidth = 14;
        vfxCtx.beginPath();
        vfxCtx.arc(z.x + 28, z.y, z.r, Math.PI * 0.68, Math.PI * 1.32);
        vfxCtx.stroke();
        vfxCtx.globalAlpha = fade * 0.95;
        vfxCtx.lineWidth = 5;
        vfxCtx.stroke();
      } else if (z.kind === 'sonar_lock') {
        // Noah: Rotating shrinking sonar crosshair lock-on reticle
        const rad = z.r * (1.25 - p * 0.52);
        vfxCtx.translate(z.x, z.y);
        vfxCtx.rotate(p * 2.8);
        vfxCtx.strokeStyle = z.color;
        vfxCtx.lineWidth = 3;
        vfxCtx.beginPath();
        vfxCtx.arc(0, 0, rad, 0, Math.PI * 2);
        vfxCtx.stroke();
        vfxCtx.beginPath();
        vfxCtx.moveTo(-rad - 12, 0); vfxCtx.lineTo(-rad + 10, 0);
        vfxCtx.moveTo(rad - 10, 0); vfxCtx.lineTo(rad + 12, 0);
        vfxCtx.moveTo(0, -rad - 12); vfxCtx.lineTo(0, -rad + 10);
        vfxCtx.moveTo(0, rad - 10); vfxCtx.lineTo(0, rad + 12);
        vfxCtx.stroke();
      } else if (z.kind === 'anvil_hex') {
        // Hephaestus: Expanding hexagonal anvil impact shockwave grid
        const rad = z.r * (0.45 + p * 0.85);
        vfxCtx.translate(z.x, z.y);
        vfxCtx.strokeStyle = z.color;
        for (const mult of [0.62, 1.0]) {
          vfxCtx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k + Math.PI / 6;
            const px = Math.cos(a) * rad * mult;
            const py = Math.sin(a) * rad * mult;
            if (k === 0) vfxCtx.moveTo(px, py);
            else vfxCtx.lineTo(px, py);
          }
          vfxCtx.closePath();
          vfxCtx.globalAlpha = fade * 0.35;
          vfxCtx.lineWidth = 10;
          vfxCtx.stroke();
          vfxCtx.globalAlpha = fade * 0.95;
          vfxCtx.lineWidth = 3.2;
          vfxCtx.stroke();
        }
      } else if (z.kind === 'bio_tendril') {
        // Selene: Writhing sinusoidal biomechanical tendril whip
        const reach = Math.min(1, p * 2.4);
        const dx = z.x2 - z.x1;
        const dy = z.y2 - z.y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        vfxCtx.lineCap = 'round';
        vfxCtx.beginPath();
        const segs = 14;
        for (let s = 0; s <= segs; s++) {
          const frac = (s / segs) * reach;
          const wave = Math.sin(frac * Math.PI * 3.2 - p * 14) * z.amp * Math.sin(frac * Math.PI);
          const wx = z.x1 + dx * frac + nx * wave;
          const wy = z.y1 + dy * frac + ny * wave;
          if (s === 0) vfxCtx.moveTo(wx, wy);
          else vfxCtx.lineTo(wx, wy);
        }
        vfxCtx.strokeStyle = z.color;
        vfxCtx.globalAlpha = fade * 0.38;
        vfxCtx.lineWidth = 15;
        vfxCtx.stroke();
        vfxCtx.globalAlpha = fade * 0.95;
        vfxCtx.lineWidth = 5.5;
        vfxCtx.stroke();
        vfxCtx.strokeStyle = z.coreColor || '#ffffff';
        vfxCtx.lineWidth = 2;
        vfxCtx.stroke();
      } else if (z.kind === 'quantum_astrolabe') {
        // Auris: Dual counter-rotating geometric astrolabe sigil materialized directly on target
        const rad = z.r * (0.85 + Math.sin(p * Math.PI) * 0.22);
        vfxCtx.translate(z.x, z.y);
        // Outer rotating octagon
        vfxCtx.save();
        vfxCtx.rotate(p * 3.4);
        vfxCtx.strokeStyle = z.color;
        vfxCtx.lineWidth = 3.5;
        vfxCtx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (k === 0) vfxCtx.moveTo(px, py);
          else vfxCtx.lineTo(px, py);
        }
        vfxCtx.closePath();
        vfxCtx.stroke();
        vfxCtx.restore();
        // Inner counter-rotating star diamond
        vfxCtx.save();
        vfxCtx.rotate(-p * 5.2);
        vfxCtx.strokeStyle = z.gold || '#facc15';
        vfxCtx.lineWidth = 2.6;
        vfxCtx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (Math.PI / 2) * k;
          const px = Math.cos(a) * (rad * 0.72);
          const py = Math.sin(a) * (rad * 0.72);
          if (k === 0) vfxCtx.moveTo(px, py);
          else vfxCtx.lineTo(px, py);
        }
        vfxCtx.closePath();
        vfxCtx.stroke();
        vfxCtx.restore();
      }
      vfxCtx.restore();
      if (z.t >= z.dur) activeZones.splice(i, 1);
    }

    // Glowing weapon beams (dual-pass additive glow, zero shadowBlur)
    for (let i = activeBeams.length - 1; i >= 0; i--) {
      const b = activeBeams[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.lineCap = 'round';
      vfxCtx.beginPath();
      vfxCtx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        for (let s = 1; s < 6; s++) {
          const t = s / 6;
          vfxCtx.lineTo(b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 30, b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 30);
        }
      }
      vfxCtx.lineTo(b.x2, b.y2);
      vfxCtx.globalAlpha = b.alpha * 0.32;
      vfxCtx.strokeStyle = b.color;
      vfxCtx.lineWidth = b.width * 2.2;
      vfxCtx.stroke();
      vfxCtx.globalAlpha = b.alpha;
      vfxCtx.lineWidth = b.width;
      vfxCtx.stroke();
      vfxCtx.strokeStyle = '#ffffff';
      vfxCtx.lineWidth = Math.max(2, b.width * 0.36);
      vfxCtx.stroke();
      vfxCtx.restore();
      b.alpha -= (b.decay || 0.032) * vfxStep;
      if (b.alpha <= 0) activeBeams.splice(i, 1);
    }

    // Flying glowing projectiles with dramatic tapered trails
    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const p = activeProjectiles[i];
      p.t = Math.min(1, p.t + scaleProjSpeed(p.speed));
      const arcH = p.arc ?? 36;
      const waveOffset = p.waveAmp ? Math.sin(p.t * Math.PI * 3.5 + (p.wavePhase || 0)) * p.waveAmp * Math.sin(p.t * Math.PI) : 0;
      const px = p.sx + (p.tx - p.sx) * p.t;
      const py = p.sy + (p.ty - p.sy) * p.t - Math.sin(p.t * Math.PI) * arcH + waveOffset;
      const prevT = Math.max(0, p.t - 0.18);
      const prevWave = p.waveAmp ? Math.sin(prevT * Math.PI * 3.5 + (p.wavePhase || 0)) * p.waveAmp * Math.sin(prevT * Math.PI) : 0;
      const ox = p.sx + (p.tx - p.sx) * prevT;
      const oy = p.sy + (p.ty - p.sy) * prevT - Math.sin(prevT * Math.PI) * arcH + prevWave;

      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.strokeStyle = p.color;
      vfxCtx.lineCap = 'round';
      vfxCtx.globalAlpha = 0.28;
      vfxCtx.lineWidth = p.r * 2.6;
      vfxCtx.beginPath();
      vfxCtx.moveTo(ox, oy);
      vfxCtx.lineTo(px, py);
      vfxCtx.stroke();
      vfxCtx.globalAlpha = 0.8;
      vfxCtx.lineWidth = p.r * 1.3;
      vfxCtx.stroke();
      vfxCtx.globalAlpha = 1;
      vfxCtx.fillStyle = p.color;
      vfxCtx.beginPath();
      vfxCtx.arc(px, py, p.r, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.fillStyle = '#ffffff';
      vfxCtx.beginPath();
      vfxCtx.arc(px, py, p.r * 0.52, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.restore();

      if (p.t >= 1) {
        p.onHit?.();
        activeProjectiles.splice(i, 1);
      }
    }

    // Crimson / Void Slash Arcs
    for (let i = activeSlashes.length - 1; i >= 0; i--) {
      const sl = activeSlashes[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.strokeStyle = sl.color;
      vfxCtx.lineCap = 'round';
      const d = sl.size * (1.15 - sl.alpha * 0.25);
      vfxCtx.beginPath();
      vfxCtx.moveTo(sl.x - d, sl.y - d * 0.7);
      vfxCtx.quadraticCurveTo(sl.x, sl.y, sl.x + d, sl.y + d * 0.7);
      if (sl.cross) {
        vfxCtx.moveTo(sl.x + d * 0.85, sl.y - d * 0.75);
        vfxCtx.quadraticCurveTo(sl.x, sl.y, sl.x - d * 0.85, sl.y + d * 0.75);
      }
      vfxCtx.globalAlpha = sl.alpha * 0.34;
      vfxCtx.lineWidth = 15 * sl.alpha;
      vfxCtx.stroke();
      vfxCtx.globalAlpha = sl.alpha;
      vfxCtx.lineWidth = 6 * sl.alpha;
      vfxCtx.stroke();
      vfxCtx.restore();
      sl.alpha -= (sl.decay || 0.03) * vfxStep;
      if (sl.alpha <= 0) activeSlashes.splice(i, 1);
    }

    // Impact sparks (batched save/restore)
    if (activeSparks.length) {
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      for (let i = activeSparks.length - 1; i >= 0; i--) {
        const sp = activeSparks[i];
        sp.x += sp.vx * vfxStep;
        sp.y += sp.vy * vfxStep;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.alpha -= (sp.decay || 0.03) * vfxStep;
        if (sp.alpha <= 0) { activeSparks.splice(i, 1); continue; }
        vfxCtx.globalAlpha = sp.alpha;
        vfxCtx.fillStyle = sp.color;
        vfxCtx.beginPath();
        vfxCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        vfxCtx.fill();
      }
      vfxCtx.restore();
    }

    // Impact shockwave rings (dual-pass additive glow, zero shadowBlur)
    for (let i = activeRings.length - 1; i >= 0; i--) {
      const rg = activeRings[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.strokeStyle = rg.color;
      vfxCtx.beginPath();
      vfxCtx.arc(rg.x, rg.y, Math.max(2, rg.r), 0, Math.PI * 2);
      vfxCtx.globalAlpha = rg.alpha * 0.3;
      vfxCtx.lineWidth = (rg.width || 3.5) * 2.4;
      vfxCtx.stroke();
      vfxCtx.globalAlpha = rg.alpha;
      vfxCtx.lineWidth = rg.width || 3.5;
      vfxCtx.stroke();
      vfxCtx.restore();
      rg.r += (rg.maxR - rg.r) * Math.min(0.45, 0.09 * vfxStep);
      rg.alpha -= (rg.decay || 0.02) * vfxStep;
      if (rg.alpha <= 0) activeRings.splice(i, 1);
    }

    if (enemyVfxEngine?.hasActive?.()) {
      enemyVfxEngine.stepAndRender(vfxCtx, vfxStageW, vfxStageH, { skipClear: true });
      if (combatSpeed === 2 && enemyVfxEngine.hasActive()) {
        enemyVfxEngine.stepAndRender(vfxCtx, vfxStageW, vfxStageH, { skipClear: true });
      }
    }

    requestAnimationFrame(renderVfxLoop);
  }

  function formatIntent(intent) {
    if (!intent) return { text: '待机', cls: '' };
    if (intent.kind === 'attack') return { text: `⚔️ 攻击 ${intent.value}`, cls: 'attack' };
    if (intent.kind === 'heavy_attack') return { text: `💥 重锤 ${intent.value}`, cls: 'attack' };
    if (intent.kind === 'charge') return { text: '🔴 蓄力中（下回合重锤）', cls: 'attack' };
    if (intent.kind === 'multi_attack') return { text: `⚔️ 连击 ${intent.value}×${intent.hits}`, cls: 'attack' };
    if (intent.kind === 'defend') return { text: `🛡️ 护盾 +${intent.value}`, cls: 'defend' };
    if (intent.kind === 'attack_defend') return { text: `⚔️ ${intent.attack} · 🛡️ ${intent.defend}`, cls: 'attack' };
    if (intent.kind === 'corrupt') return { text: `🟣 ${intent.attack} · 侵蚀+${intent.corruption}%`, cls: 'corrupt' };
    if (intent.kind === 'boss_charge') return { text: `👑 吞噬蓄力 · 盾+${intent.defend}`, cls: 'attack' };
    if (intent.kind === 'boss_tidal_maw') return { text: `🌊 深海吞噬 ${intent.value}（破盾降为${intent.stunnedValue}）`, cls: 'attack' };
    if (intent.kind === 'boss_siren_song') return { text: `🧜‍♀️ 歌谣 ${intent.attack} · 侵蚀+${intent.corruption}%`, cls: 'corrupt' };
    if (intent.kind === 'doomsday_beam') return { text: `🚀 歼星主炮 ${intent.value}（Debuff削弱）`, cls: 'attack' };
    if (intent.kind === 'titan_overheat_barrage') return { text: `🔥 熔毁轰炸 ${intent.attack} + 过热`, cls: 'attack' };
    if (intent.kind === 'stunned') return { text: '💫 眩晕中', cls: 'defend' };
    return { text: '行动中', cls: '' };
  }

  const CARD_KEYWORDS = [
    ['灼烧', '🔥 灼烧：敌方回合开始受到等量穿透伤害（无视护盾），随后层数减半'],
    ['易伤', '🎯 易伤：受到的攻击伤害 +50%'],
    ['虚弱', '⬇️ 虚弱：造成的攻击伤害 -25%'],
    ['侵蚀', '🟣 深渊侵蚀：≥50% 触发共鸣增伤；跨过 0%/50%/80% 充能免费节点；满 100% 反噬'],
    ['炮台', '🔫 浮游炮台：每回合末自动向存活敌人齐射，每层 3 伤'],
    ['反刺', '🌵 铁壁反刺：受敌人攻击时自动反击等量伤害'],
    ['消耗', '💨 消耗：打出后本场战斗移出牌堆，不再洗回'],
  ];

  function buildCardKeywordTip(def) {
    const text = `${def.desc || ''} ${def.exhaust ? '消耗' : ''}`;
    const tips = [];
    for (const [kw, explain] of CARD_KEYWORDS) {
      if (text.includes(kw)) tips.push(explain);
      if (tips.length >= 2) break;
    }
    return tips.length ? `<div class="card-keyword-tip" aria-hidden="true">${tips.map((t) => `<span>${t}</span>`).join('')}</div>` : '';
  }

  function createCardElement(cardInst, def, { playable = true, index = -1, total = 1, resonantBoost = false, effectiveCost = def.cost } = {}) {
    const arch = Cards.ARCHETYPES[def.archetype] || { name: '通用', color: '#3fe0c4', icon: '◆' };
    const btn = document.createElement('button');
    btn.type = 'button';
    const isStatus = def.type === 'status';
    const isBlackMarket = def.rarity === 'shop';
    const cardTheme = isStatus ? 'status' : isBlackMarket ? 'blackmarket' : Cards.getCardOwner?.(def.id) || 'noah';
    const isBoosted = resonantBoost && def.type === 'attack';
    const isDiscounted = effectiveCost < def.cost;
    btn.className = `protocol-card${playable ? '' : ' unplayable'}${isBoosted ? ' resonant-boost' : ''}${isStatus ? ' is-status' : ''}${def.ultVfx ? ' is-ult' : ''}${isBlackMarket ? ' is-blackmarket' : ''}`;
    btn.dataset.cardTheme = cardTheme;
    if (index >= 0) {
      const mid = (total - 1) / 2;
      const offset = index - mid;
      const wideHand = total > 5;
      const fanPosition = wideHand ? offset / mid : offset;
      const overlap = -10 - Math.min(24, Math.max(0, total - 6) * 6);
      btn.style.setProperty('--fan-rot', `${fanPosition * (wideHand ? 7 : 3.8)}deg`);
      btn.style.setProperty('--fan-y', `${fanPosition ** 2 * (wideHand ? 18 : 3.5)}px`);
      btn.style.setProperty('--card-overlap', `${overlap}px`);
    }
    const typeLabel = isStatus ? '负面状态' : def.type === 'attack' ? '攻击' : def.type === 'skill' ? '战术' : '能力';
    const weldBadge = cardInst?.welded ? `<div class="card-weld-tag">🔥 焊:${cardInst.welded.label}</div>` : '';
    const kwTip = buildCardKeywordTip(def);
    const badges = [
      def.ultVfx && '<span class="card-ult-tag">★ 终极协议</span>',
      isBlackMarket && '<span class="card-bm-tag">🏷️黑市</span>',
      isBoosted && '<span class="card-boost-tag">⚡+35%</span>',
    ].filter(Boolean).join('');
    btn.innerHTML = `
      ${kwTip}
      ${def.ultVfx ? '<span class="card-ult-corners" aria-hidden="true"></span>' : ''}
      ${badges ? `<span class="card-badges">${badges}</span>` : ''}
      <div class="card-top">
        <span class="card-cost${isDiscounted ? ' discounted' : ''}">${effectiveCost}</span>
        <span class="card-type-tag">${arch.icon} ${typeLabel}</span>
      </div>
      <div class="card-art-icon">${isStatus ? '⚠️' : VFX_ICONS[def.vfx] || '⚡'}</div>
      <div class="card-name">${def.name}</div>
      <div class="card-desc">${def.desc}${weldBadge}</div>
      <div class="card-foot">
        <span>${isStatus ? '干扰牌' : isBlackMarket ? '黑市专属' : arch.name}</span>
        <span>${def.exhaust ? '消耗' : def.target === 'all' ? '全体' : def.target === 'self' ? '自身' : '单体'}</span>
      </div>`;
    return btn;
  }

  function launchCardGhost(cardEl, targetEl) {
    if (!cardEl) return;
    const r = cardEl.getBoundingClientRect();
    const ghost = cardEl.cloneNode(true);
    ghost.classList.remove('dragging', 'selected', 'deal-in');
    ghost.classList.add('card-ghost');
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    document.body.append(ghost);
    const dest = targetEl ? targetEl.getBoundingClientRect() : $('player-core-rig').getBoundingClientRect();
    const dx = dest.left + dest.width / 2 - (r.left + r.width / 2);
    const dy = dest.top + dest.height / 2 - (r.top + r.height / 2);
    requestAnimationFrame(() => {
      ghost.style.transform = `translate(${dx}px, ${dy}px) scale(0.32) rotate(12deg)`;
      ghost.style.opacity = '0';
    });
    setTimeout(() => ghost.remove(), 280);
  }

  function executeVirtue(virtueId) {
    if (!battle || battle.phase !== 'player' || busyTurn || !Battle.activateVirtue) return;
    audio?.unlock?.();
    bgm?.start?.();
    const prevPlayer = { ...battle.player };
    const res = Battle.activateVirtue(battle, virtueId);
    if (!res.ok) return;
    battleVirtuesTriggered += 1;
    battle = res.state;
    selectedHandIdx = null;
    dragState = null;
    render({ dealAnim: false });
    const charDef = getActiveCharDef();
    const node = (charDef.virtues || Battle.VIRTUE_NODES || []).find((n) => n.id === virtueId);
    const corePos = getCenterInStage($('player-core-rig'));
    if (node) {
      const isPure = node.threshold === 0;
      const accent = charDef.theme?.accent || '#62e8ff';
      if (charDef.id === 'nyx') {
        activeZones.push({ kind: 'taiji_bagua', x: corePos.x, y: corePos.y, r: isPure ? 96 : 124, t: 0, dur: 1.05 });
        activeRings.push({ x: corePos.x, y: corePos.y, r: 18, maxR: isPure ? 180 : 240, color: '#ffffff', alpha: 0.9, decay: 0.018, width: 3.5 });
      } else if (isPure) {
        spawnHexShield(corePos.x, corePos.y, accent);
        spawnPurifyPillar(corePos.x, corePos.y);
      } else if (node.threshold >= 80) {
        triggerEdgeFlash('purple');
        triggerShake(true);
      }
      showPhaseBanner(`${node.icon} ${node.name} · ${node.desc.split('：')[1] || node.desc}`, isPure ? 'purify' : 'abyss');
    }
    emitVfx(res.vfxEvents, {
      playedDef: { vfx: node?.vfx || 'abyss', effects: node?.effects || [] },
      prevPlayer,
      nextPlayer: battle.player,
    });
    advanceTutorialOnAction('virtue');
    if (battle.phase !== 'player') setTimeout(checkBattleEnd, 720);
  }

  let lastRerolledDieId = null;
  function executeDie(dieInstanceId) {
    if (!battle || battle.phase !== 'player' || busyTurn || !Battle.playDie) return;
    audio?.unlock?.();
    bgm?.start?.();
    const prevPlayer = { ...battle.player };
    const die = (battle.dice || []).find((d) => d.instanceId === dieInstanceId);
    const res = Battle.playDie(battle, dieInstanceId);
    if (!res.ok) return;
    battle = res.state;
    selectedHandIdx = null;
    render({ dealAnim: false });
    emitVfx(res.vfxEvents, {
      playedDef: die ? die.face : null,
      prevPlayer,
      nextPlayer: battle.player,
    });
    advanceTutorialOnAction('die');
    if (battle.phase !== 'player') setTimeout(checkBattleEnd, 720);
  }

  function executeRerollDie(dieInstanceId) {
    if (!battle || battle.phase !== 'player' || busyTurn || !Battle.rerollDie) return;
    audio?.unlock?.();
    const res = Battle.rerollDie(battle, dieInstanceId);
    if (!res.ok) return;
    battle = res.state;
    lastRerolledDieId = dieInstanceId;
    audio?.playUiClick?.();
    render({ dealAnim: false });
    setTimeout(() => { lastRerolledDieId = null; }, 350);
  }

  function renderVirtueDock() {
    const dock = $('virtue-dock');
    const nodes = getActiveCharDef().virtues || Battle.VIRTUE_NODES;
    if (!dock || !battle || !nodes) return;
    dock.replaceChildren();
    for (const node of nodes) {
      const state = battle.player.virtues?.[node.id] || { ready: false, usedThisTurn: 0 };
      const canUse = state.ready && battle.phase === 'player' && !busyTurn;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `virtue-node-btn${canUse ? ' ready' : ''}`;
      btn.dataset.virtue = node.id;
      btn.disabled = !canUse;
      btn.title = `${node.name}（${node.threshold}%节点）· ${node.desc}（本回合已用 ${state.usedThisTurn}/2）`;
      btn.innerHTML = `
        <span class="vn-thresh">${node.threshold}%</span>
        <span>${node.icon} ${node.name}</span>
        <span class="vn-ready-tag">免费释放</span>`;
      btn.addEventListener('click', () => executeVirtue(node.id));
      dock.append(btn);
    }
  }

  function renderDiceTray() {
    const tray = $('dice-tray');
    if (!tray || !battle || !Array.isArray(battle.dice)) return;
    tray.replaceChildren();
    const rerolls = battle.player.rerolls || 0;
    for (const die of battle.dice) {
      const meta = Characters?.getDieDef?.(die.dieId) || Battle.DICE_CATALOG?.[die.dieId] || { name: '协议骰', color: '#54e8ff' };
      const canPlay = !die.used && battle.phase === 'player' && !busyTurn;
      const card = document.createElement('div');
      card.className = `die-card${die.used ? ' used' : ''}${lastRerolledDieId === die.instanceId ? ' rolling' : ''}`;
      card.style.setProperty('--die-accent', meta.color);
      card.title = `${meta.name}：点击免费触发「${die.face.label}」`;
      card.innerHTML = `
        <span class="die-face-icon">${die.face.icon}</span>
        <span class="die-info">
          <small>${meta.name}</small>
          <strong>${die.face.label}</strong>
        </span>`;
      if (canPlay) {
        card.addEventListener('click', () => executeDie(die.instanceId));
      }
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className = 'die-reroll-btn';
      rBtn.title = `消耗重投次数（剩余 ${rerolls}）重新投掷此骰`;
      rBtn.textContent = '↻';
      if (canPlay && rerolls > 0) {
        rBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          executeRerollDie(die.instanceId);
        });
      } else {
        rBtn.disabled = true;
        rBtn.style.visibility = 'hidden';
      }
      card.append(rBtn);
      tray.append(card);
    }
  }

  function executeCard(handIndex, targetEnemyId = null) {
    if (!battle || battle.phase !== 'player' || busyTurn) return;
    audio?.unlock?.();
    bgm?.start?.();
    const prevPlayer = { ...battle.player };
    const cardInst = battle.hand[handIndex];
    const playedDef = resolveCardInst(cardInst);
    const cardDom = $('hand-stage').children[handIndex];
    const targetDom = targetEnemyId ? enemyDomMap.get(targetEnemyId) : null;
    const res = Battle.playCard(battle, handIndex, targetEnemyId, (id, up) => {
      if (cardInst && cardInst.id === id && Boolean(cardInst.upgraded) === Boolean(up)) return playedDef;
      return Cards.getCardDef(id, up);
    });
    if (!res.ok) return;
    launchCardGhost(cardDom, targetDom);
    battle = res.state;
    selectedHandIdx = null;
    dragState = null;
    render({ dealAnim: false });
    emitVfx(res.vfxEvents, { playedDef, prevPlayer, nextPlayer: battle.player, targetEnemyId });
    advanceTutorialOnAction('card');
    if (battle.phase !== 'player') setTimeout(checkBattleEnd, 620);
  }

  let pendingActAdvance = false;
  function checkBattleEnd() {
    if (!battle || !run) return;
    if (battle.phase === 'victory') {
      finishTutorial(false);
      const gainedWreck = Run.getBattleWreckageReward(currentNode?.type || 'combat', getRunRng(), run);
      run = { ...run, hp: battle.player.hp, wreckage: run.wreckage + gainedWreck };
      let postHealNote = '';
      if (Run.applyPostBattleRelicHeal) {
        const healRes = Run.applyPostBattleRelicHeal(run);
        run = healRes.run;
        if (healRes.healed > 0) postHealNote = ` · 💚 遗物战后修复 +${healRes.healed} HP`;
      }
      if (Narrative?.recordBattleOutcome) {
        const hpLost = Math.max(0, battleStartHp - battle.player.hp);
        const nRes = Narrative.recordBattleOutcome(run, {
          nodeType: currentNode?.type || 'combat',
          won: true,
          turns: battle.turn || 1,
          hpLost,
          endCorruption: battle.player.corruption || 0,
          virtuesTriggered: battleVirtuesTriggered,
          diceUsed: battle.diceUsedThisBattle || 0,
        }, { cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData, deferRewardOnCleanseOption: true });
        run = nRes.run;
        const ev = nRes.decreeEvent;
        if (ev) {
          const dDef = NarrativeData?.getDecreeDef?.(ev.decreeId);
          const dName = dDef?.name || '深海命令';
          if (ev.type === 'snapped') {
            narrativeArchive = Narrative.recordDecreeArchiveStat(narrativeArchive, 'snapped', undefined, NarrativeData).archive;
            postHealNote += ` · 📜 命令折断【${dName}】！`;
            if (ev.awaitingCleanseChoice) {
              pendingCleanseEvent = ev;
              postHealNote += '（可自选净化永久诅咒或领奖）';
            } else {
              if (ev.gainedRelicId) {
                const rName = Relics?.getRelicDef?.(ev.gainedRelicId)?.name || ev.gainedRelicId;
                postHealNote += ` 获遗物【${rName}】`;
              }
              if (ev.gainedCardId) {
                const cName = Cards.getCardDef(ev.gainedCardId, Boolean(ev.reward?.upgradedRareCard))?.name || ev.gainedCardId;
                postHealNote += ` 获稀有牌《${cName}》`;
              }
            }
            if (ev.reward?.blackBoxSignal) tryUnlockBlackBox(run.act);
            showPhaseBanner(`📜 命令折断！【${dName}】${ev.awaitingCleanseChoice ? '可选择净化诅咒或领奖！' : '高额奖励已发放！'}`, 'purify');
            playDecreeOutcomeVfx('snapped', dName, ev.awaitingCleanseChoice ? '可在弹窗中自选净化 1 条永久诅咒或领取全额奖励！' : (dDef?.rewardDesc || '高额折断奖励已发放！'));
          } else if (ev.type === 'defied') {
            narrativeArchive = Narrative.recordDecreeArchiveStat(narrativeArchive, 'defied', undefined, NarrativeData).archive;
            const cDef = ev.appliedCurseId ? NarrativeData?.getDecreeCurseDef?.(ev.appliedCurseId) : null;
            postHealNote += ` · ⚠️ 命令违抗【${dName}】！${cDef ? `永久烙印【${cDef.name}】` : '暗线惩罚生效'}`;
            showPhaseBanner(`⚠️ 命令违抗！【${dName}】${cDef ? `永久烙印【${cDef.name}】！` : '触发深渊惩罚！'}`, 'abyss');
            playDecreeOutcomeVfx('defied', dName, cDef ? `${cDef.icon} ${cDef.name}：${cDef.desc}` : (dDef?.penaltyDesc || '触发深渊暗线惩罚！'));
          }
        }
      }
      updateRunHud();
      if (currentNode?.type === 'boss') {
        tryUnlockBlackBox(run.act);
        const regularCount = Run.REGULAR_ACT_COUNT || 5;
        const hiddenActNum = Run.HIDDEN_ACT_NUMBER || 6;
        if (run.act < regularCount) {
          pendingActAdvance = true;
          openRewardModal(gainedWreck, 'boss', postHealNote);
        } else if (run.act === hiddenActNum) {
          const charDef = getActiveCharDef();
          const routeId = run.hiddenEndingRoute || 'silent_vigil';
          const ending = NarrativeData?.getEndingDef?.(routeId) || NarrativeData?.ENDINGS?.silent_vigil;
          if (Narrative?.recordUnlockedEnding && ending) {
            narrativeArchive = Narrative.recordUnlockedEnding(
              narrativeArchive,
              ending.id,
              { characterId: charDef.id, trueClear: true },
              undefined,
              NarrativeData,
            ).archive;
          }
          showEndingVictoryModal(ending, { trueClear: true });
        } else {
          const charDef = getActiveCharDef();
          let unlockNote = '';
          if (Characters?.recordCharacterVictory) {
            const vRes = Characters.recordCharacterVictory(charDef.id);
            if (vRes.newlyUnlockedIds?.length) {
              const names = vRes.newlyUnlockedIds
                .map((uid) => {
                  const cd = Characters.getCharacterDef(uid);
                  return cd ? `【${cd.title} · ${cd.name}】` : uid;
                })
                .join('、');
              unlockNote = ` 🎉 解锁新干员：${names}！`;
            }
          }
          pendingVictoryUnlockNote = unlockNote;
          if (Narrative?.getFinalDecisionChoices) {
            const openDecision = () => {
              activeSparks.length = 0;
              requestAnimationFrame(() => openFinalDecisionModal());
            };
            if (pendingRadioLog) {
              const log = pendingRadioLog;
              pendingRadioLog = null;
              openRadioModal(log, openDecision);
            } else {
              openDecision();
            }
          } else {
            finalizeEndedRun({ victory: true, trueClear: false });
            $('end-emblem').textContent = '🏆';
            $('end-kicker').hidden = true;
            $('end-epilogue-box').hidden = true;
            $('end-title').textContent = `${charDef.title} · ${charDef.name} — 五大海域全征服！`;
            $('end-sub').textContent = `成功击溃初代母巢核心 ABYSS-00！最终牌组 ${run.deck.length} 张协议，持有 ${run.relicIds?.length || 0} 件深海遗物，剩余残骸 ⚙️ ${run.wreckage}。${unlockNote}`;
            $('end-modal').hidden = false;
          }
        }
      } else {
        pendingActAdvance = false;
        let bonusNote = postHealNote;
        let droppedRelicId = null;
        if (currentNode?.type === 'elite') {
          if (Run.drawEliteRelicReward && Relics) {
            const pickedRelic = Run.drawEliteRelicReward(run, Relics, getRunRng());
            if (pickedRelic) {
              const addRes = Run.addRunRelic(run, pickedRelic);
              if (addRes.ok) {
                run = addRes.run;
                droppedRelicId = pickedRelic;
                updateRunHud();
              }
            }
          }
          if (Run.applyEliteBonusUpgrade) {
            const upRes = Run.applyEliteBonusUpgrade(run, getRunRng());
            if (upRes.ok) {
              run = upRes.run;
              const upName = Cards.getCardDef(upRes.upgradedCardId, true)?.name || upRes.upgradedCardId;
              bonusNote += ` · 🎁 精英奖励：《${upName}》免费升级！`;
            }
          }
        }
        openRewardModal(gainedWreck, currentNode?.type || 'combat', bonusNote, droppedRelicId);
      }
    } else if (battle.phase === 'defeat') {
      finishTutorial(false);
      finalizeEndedRun({ victory: false, trueClear: false });
      $('end-emblem').textContent = '💥';
      if ($('end-kicker')) $('end-kicker').hidden = true;
      if ($('end-epilogue-box')) $('end-epilogue-box').hidden = true;
      $('end-title').textContent = '前哨核心失守';
      $('end-sub').textContent = `倒在了第 ${run.act} 海域（已完成 ${run.completedNodeIds.length} 个航点），调整航线与构筑再来一局！`;
      $('end-modal').hidden = false;
    }
  }

  function finishPostBattleReward() {
    $('reward-modal').hidden = true;
    let shouldOfferActDecree = false;
    if (pendingActAdvance) {
      pendingActAdvance = false;
      if (Narrative?.settleUnfinishedDecreeOnActEnd) {
        const sRes = Narrative.settleUnfinishedDecreeOnActEnd(run, {
          cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData,
        });
        run = sRes.run;
        if (sRes.decreeEvent?.type === 'defied') {
          narrativeArchive = Narrative.recordDecreeArchiveStat(narrativeArchive, 'defied', undefined, NarrativeData).archive;
          const dDef = NarrativeData?.getDecreeDef?.(sRes.decreeEvent.decreeId);
          const cDef = sRes.decreeEvent.appliedCurseId ? NarrativeData?.getDecreeCurseDef?.(sRes.decreeEvent.appliedCurseId) : null;
          playDecreeOutcomeVfx('defied', dDef?.name || '深海敕令', cDef ? `${cDef.icon} ${cDef.name}：${cDef.desc}` : '跨越海域未完成敕令，触发永久诅咒！');
        }
      }
      run = Run.advanceToNextAct(run, getRunRng());
      const nextAct = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
      showPhaseBanner(`🌊 突破海域主宰 · 潜入第 ${nextAct.act} 海域 ${nextAct.name}！`, 'purify');
      shouldOfferActDecree = true;
      updateRunHud();
    }
    const proceedToMap = () => {
      if (shouldOfferActDecree) {
        offerActDecreeDraft(() => openMapModal({ peekMode: false }));
      } else {
        openMapModal({ peekMode: false });
      }
    };
    const afterCleanse = () => {
      if (pendingRadioLog) {
        const log = pendingRadioLog;
        pendingRadioLog = null;
        openRadioModal(log, proceedToMap);
        return;
      }
      proceedToMap();
    };
    if (pendingCleanseEvent && run?.narrative?.pendingCleanseDecree) {
      const ev = pendingCleanseEvent;
      pendingCleanseEvent = null;
      openDecreeModal({ mode: 'cleanse', event: ev, onClose: afterCleanse });
      return;
    }
    afterCleanse();
  }

  function openRewardModal(gainedWreck = 30, mode = 'combat', bonusNote = '', droppedRelicId = null) {
    const isBoss = mode === 'boss';
    const isElite = mode === 'elite';
    const charId = run?.characterId || 'noah';
    $('reward-kicker').textContent = isBoss
      ? `👑 海域主宰击溃 · 获得 ⚙️ +${gainedWreck} 残骸`
      : isElite
        ? `☠️ 精英强敌击溃 · 获得 ⚙️ +${gainedWreck} 残骸（必掉深海遗物 + 稀有协议）`
        : `⚔️ 遭遇清剿 · 获得 ⚙️ +${gainedWreck} 残骸`;
    $('reward-sub').textContent = `点击卡牌收编入库（已按当前职业卡池过滤），随后返回 3D 全息海图选择下一段航线。${bonusNote}`;

    const relicBanner = $('elite-relic-drop');
    if (relicBanner) {
      const rDef = droppedRelicId && Relics?.getRelicDef?.(droppedRelicId);
      if (rDef) {
        relicBanner.hidden = false;
        relicBanner.innerHTML = `
          <div class="elite-relic-drop-icon">${rDef.icon}</div>
          <div class="elite-relic-drop-info">
            <strong>🏺 精英战利品已自动入库：【${rDef.name}】</strong>
            <p>${rDef.desc}</p>
          </div>
        `;
      } else {
        relicBanner.hidden = true;
        relicBanner.replaceChildren();
      }
    }

    const rng = getRunRng();
    let choices = Cards.drawRewardChoices(3, rng, [], { characterId: charId });
    if (isElite || isBoss) {
      const ownerPool = Cards.getRewardPool ? Cards.getRewardPool({ characterId: charId }) : Cards.CARD_ORDER;
      const rarePool = ownerPool.filter((id) => {
        const d = Cards.getCardDef(id);
        return d && (d.rarity === 'rare' || d.ultVfx);
      });
      if (rarePool.length > 0 && !choices.some((id) => rarePool.includes(id))) {
        const rareId = rarePool[Math.floor(rng() * rarePool.length)];
        choices = [rareId, ...Cards.drawRewardChoices(2, rng, [rareId], { characterId: charId })];
      }
    }
    const wrap = $('reward-cards');
    wrap.replaceChildren();
    for (const id of choices) {
      const def = Cards.getCardDef(id, false);
      const el = createCardElement({ id }, def, { playable: true });
      el.addEventListener('click', () => {
        const nextUid = `run_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
        run = { ...run, deck: [...run.deck, { uid: nextUid, id, upgraded: false, welded: null }] };
        audio?.playUpgrade?.();
        finishPostBattleReward();
      });
      wrap.append(el);
    }
    $('reward-modal').hidden = false;
  }

  function createEnemyNode(enemy) {
    const div = document.createElement('div');
    div.className = `enemy-unit${enemy.isBoss ? ' is-boss' : ''}${enemy.isElite ? ' is-elite' : ''}`;
    div.dataset.id = enemy.id;
    div.dataset.template = enemy.templateId || '';
    const traitHtml = enemy.trait
      ? `<div class="enemy-trait-box"><strong>${enemy.trait.icon} ${enemy.trait.name}</strong><span>${enemy.trait.desc}</span></div>`
      : '';
    const spriteHtml = globalThis.AbyssEnemySvg?.hasCustomSvg?.(enemy.templateId)
      ? `<div class="enemy-sprite enemy-svg-host" role="img" aria-label="${enemy.name}">${globalThis.AbyssEnemySvg.renderEnemySvg(enemy.templateId, { endingRoute: enemy.endingRoute })}</div>`
      : `<img class="enemy-sprite" src="${enemy.sprite}" alt="${enemy.name}">`;
    div.innerHTML = `
      ${enemy.isElite ? '<span class="elite-crest">☠️ 精英</span>' : ''}
      <div class="intent-badge"></div>
      ${spriteHtml}
      <div class="enemy-name">${enemy.name}</div>
      <div class="enemy-hp-track"><div class="enemy-hp-fill"></div></div>
      <div class="enemy-hp-text"></div>
      <div class="enemy-statuses"></div>
      ${traitHtml}`;
    div.addEventListener('click', () => {
      if (selectedHandIdx !== null && !div.classList.contains('dead')) {
        executeCard(selectedHandIdx, enemy.id);
      }
    });
    return div;
  }

  function mountEnemies() {
    const enemiesWrap = $('enemies-row');
    enemiesWrap.replaceChildren();
    enemyDomMap.clear();
    for (const enemy of battle.enemies) {
      const div = createEnemyNode(enemy);
      enemiesWrap.append(div);
      enemyDomMap.set(enemy.id, div);
    }
  }

  function updateRunHud() {
    if (!run) return;
    const actMeta = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
    const nodeMeta = currentNode ? Run.NODE_TYPES[currentNode.type] : null;
    $('stage-label').textContent = `第 ${actMeta.act} 海域 · ${actMeta.name} ${actMeta.depth}${nodeMeta ? ` · ${nodeMeta.icon} ${nodeMeta.name}` : ''}`;
    $('wreckage-text').textContent = String(run.wreckage);
    $('map-wreckage-text').textContent = String(run.wreckage);
    $('shop-wreckage-text').textContent = String(run.wreckage);
    renderRelicBar();
    renderDecreeHud();
    renderCurseBar();
  }

  function render({ dealAnim = false } = {}) {
    updateRunHud();
    if (!battle) return;
    $('turn-pill').textContent = `回合 ${battle.turn}`;

    const { player } = battle;
    $('player-hp-text').textContent = `${player.hp} / ${player.maxHp}`;
    $('player-hp-fill').style.width = `${Math.max(0, (player.hp / Math.max(1, player.maxHp)) * 100)}%`;
    $('player-shield-text').textContent = String(player.shield);
    $('core-shield-ring').hidden = player.shield <= 0;

    // Player buffs & self-debuffs (including Hephaestus turrets & thorns stacks)
    const pDebuffs = [];
    const cardCap = Battle.getEffectiveCardCap ? Battle.getEffectiveCardCap(battle) : null;
    if (cardCap != null) {
      pDebuffs.push(`<span class="status-chip vuln" data-tip="本回合出牌上限：最多打出 ${cardCap} 张牌">⏳ 出牌 ${player.cardsPlayedThisTurn || 0}/${cardCap}</span>`);
    }
    if (player.turrets > 0) pDebuffs.push(`<span class="status-chip turret" data-tip="浮游炮台：每回合末自动齐射 ${player.turrets} 发（每发 3 伤）">🔫 炮台 ×${player.turrets}</span>`);
    if (player.thorns > 0) pDebuffs.push(`<span class="status-chip thorns" data-tip="铁壁反刺：受敌人攻击时自动反击 ${player.thorns} 点伤害">🌵 反刺 ×${player.thorns}</span>`);
    if (player.vulnerable > 0) pDebuffs.push(`<span class="status-chip vuln" data-tip="易伤：受到的敌方攻击伤害 +50%（剩余 ${player.vulnerable} 回合）">🎯 易伤 ${player.vulnerable}</span>`);
    if (player.weak > 0) pDebuffs.push(`<span class="status-chip weak" data-tip="虚弱：自身攻击伤害 -25%（剩余 ${player.weak} 回合）">⬇️ 虚弱 ${player.weak}</span>`);
    $('player-debuffs').innerHTML = pDebuffs.join('');

    // Cinema-Grade BOSS Top HUD
    const boss = battle.enemies.find((en) => en.isBoss);
    $('deck-app').classList.toggle('boss-fight', Boolean(boss));
    const bossHud = $('boss-hud');
    if (boss) {
      bossHud.hidden = false;
      bossHud.classList.toggle('phase-2', (boss.phase || 1) >= 2);
      $('boss-phase-tag').textContent = (boss.phase || 1) >= 2 ? '🔥 二阶段狂暴' : '👑 一阶段';
      $('boss-hud-name').textContent = boss.name;
      $('boss-hud-hp').textContent = `${Math.max(0, boss.hp)} / ${boss.maxHp}`;
      $('boss-hp-fill').style.width = `${Math.max(0, (boss.hp / Math.max(1, boss.maxHp)) * 100)}%`;
      $('boss-hud-trait').textContent = boss.trait ? `${boss.trait.icon} ${boss.trait.name}：${boss.trait.desc}` : '';
    } else {
      bossHud.hidden = true;
    }

    const charDef = getActiveCharDef();
    const resThresh = charDef.resonanceThreshold || 50;
    const resPct = Math.round(((charDef.resonanceDamageMult || 1.35) - 1) * 100);
    const corrupt = player.corruption;
    const isResonant = corrupt >= resThresh;
    const isCritical = corrupt >= 80;
    const tier = isCritical ? 'critical' : isResonant ? 'resonant' : 'normal';
    $('deck-app').dataset.corruptTier = tier;
    $('corrupt-text').textContent = isCritical
      ? `${corrupt}% · 临界危险`
      : isResonant
        ? `${corrupt}% · ${charDef.id === 'selene' ? '血脉狂潮' : '深渊共鸣'}`
        : `${corrupt}% · 净化稳定`;
    $('corrupt-fill').style.width = `${Math.min(100, corrupt)}%`;
    $('corrupt-box').classList.toggle('resonant', isResonant);
    $('corrupt-box').classList.toggle('critical', isCritical);
    const coreRig = $('player-core-rig');
    if (coreRig) {
      coreRig.classList.toggle('resonant', isResonant);
      coreRig.classList.toggle('blood-boiling', charDef.id === 'selene' && corrupt >= 70);
    }
    const resBadge = $('resonance-badge');
    resBadge.hidden = false;
    resBadge.className = `resonance-badge${isCritical ? ' critical' : isResonant ? '' : ' stable'}`;
    resBadge.textContent = isCritical
      ? `⚠️ 临界过载 ${corrupt}% · 满100%反噬 -12HP`
      : isResonant
        ? (charDef.id === 'selene'
          ? `🩸 血脉狂潮觉醒 · 攻击 +${resPct}%（回合末-4HP）`
          : `🟣 深渊共鸣觉醒 · 全攻击伤害 +${resPct}%`)
        : `🔵 净化稳定 · 侵蚀 ≥${resThresh}% 激活攻击 +${resPct}%`;

    $('power-text').textContent = `${player.power} / ${player.maxPower}`;
    $('draw-count').textContent = String(battle.drawPile.length);
    $('discard-count').textContent = String(battle.discardPile.length);
    $('exhaust-count').textContent = String(battle.exhaustPile.length);

    renderVirtueDock();
    renderDiceTray();

    // Patch Enemies in-place (dynamically mount any newly split enemies!)
    const needsEnemyTarget = selectedHandIdx !== null;
    const enemiesWrap = $('enemies-row');
    for (const enemy of battle.enemies) {
      let div = enemyDomMap.get(enemy.id);
      if (!div) {
        div = createEnemyNode(enemy);
        enemiesWrap.append(div);
        enemyDomMap.set(enemy.id, div);
      }
      const dead = enemy.hp <= 0;
      div.classList.toggle('dead', dead);
      div.classList.toggle('targetable', needsEnemyTarget && !dead);
      div.classList.toggle('charging', !dead && (enemy.intent?.kind === 'charge' || enemy.intent?.kind === 'boss_charge'));

      const intentMeta = formatIntent(enemy.intent);
      const badge = div.querySelector('.intent-badge');
      badge.className = `intent-badge ${intentMeta.cls}`;
      badge.textContent = intentMeta.text;

      div.querySelector('.enemy-hp-fill').style.width = `${Math.max(0, (enemy.hp / Math.max(1, enemy.maxHp)) * 100)}%`;
      div.querySelector('.enemy-hp-text').textContent = `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`;

      const statuses = [];
      if (enemy.shield > 0) statuses.push(`<span class="status-chip shield" data-tip="护盾：抵挡接下来的 ${enemy.shield} 点非穿透伤害">🛡️ ${enemy.shield}</span>`);
      if (enemy.filmStacks > 0) statuses.push(`<span class="status-chip shield" data-tip="静电护膜：挨打反电 2 伤；触发节点技能或协议骰直接震碎并挂 2 易伤">⚡护膜 ${enemy.filmStacks}</span>`);
      if (enemy.stunned) statuses.push('<span class="status-chip weak" data-tip="眩晕：跳过本回合敌方行动">💫 眩晕</span>');
      if (enemy.vulnerable > 0) statuses.push(`<span class="status-chip vuln" data-tip="易伤：受到的攻击伤害 +50%（剩余 ${enemy.vulnerable} 回合）">🎯 易伤 ${enemy.vulnerable}</span>`);
      if (enemy.weak > 0) statuses.push(`<span class="status-chip weak" data-tip="虚弱：造成的攻击伤害 -25%（剩余 ${enemy.weak} 回合）">⬇️ 虚弱 ${enemy.weak}</span>`);
      if (enemy.burn > 0) statuses.push(`<span class="status-chip burn" data-tip="灼烧：敌方回合开始受到 ${enemy.burn} 点穿透伤害（无视护盾），随后层数减半">🔥 灼烧 ${enemy.burn}</span>`);
      div.querySelector('.enemy-statuses').innerHTML = statuses.join('');
    }

    // Render Hand
    const handWrap = $('hand-stage');
    handWrap.replaceChildren();
    const total = battle.hand.length;
    battle.hand.forEach((cardInst, idx) => {
      const def = resolveCardInst(cardInst);
      if (!def) return;
      const effectiveCost = Battle.getEffectiveCardCost ? Battle.getEffectiveCardCost(battle, def) : def.cost;
      const playable = battle.phase === 'player' && !busyTurn && player.power >= effectiveCost;
      const el = createCardElement(cardInst, def, { playable, index: idx, total, resonantBoost: isResonant, effectiveCost });
      if (dealAnim) {
        el.classList.add('deal-in');
        el.style.animationDelay = `${idx * 45}ms`;
      }
      if (selectedHandIdx === idx) el.classList.add('selected');

      el.addEventListener('pointerdown', (e) => {
        if (!playable) return;
        e.preventDefault();
        const stageRect = $('battle-stage').getBoundingClientRect();
        const cardRect = el.getBoundingClientRect();
        dragState = {
          handIndex: idx,
          targetType: def.target,
          startX: cardRect.left + cardRect.width / 2 - stageRect.left,
          startY: cardRect.top + 20 - stageRect.top,
          x: e.clientX - stageRect.left,
          y: e.clientY - stageRect.top,
          moved: false,
          originX: e.clientX,
          originY: e.clientY,
        };
        el.classList.add('dragging');
      });

      handWrap.append(el);
    });
  }

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    if (Math.hypot(e.clientX - dragState.originX, e.clientY - dragState.originY) > 10) {
      dragState.moved = true;
    }
    const stageRect = $('battle-stage').getBoundingClientRect();
    dragState.x = e.clientX - stageRect.left;
    dragState.y = e.clientY - stageRect.top;

    document.querySelectorAll('.enemy-unit').forEach((node) => {
      const r = node.getBoundingClientRect();
      const over = !node.classList.contains('dead')
        && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      node.classList.toggle('target-hover', over);
    });
  });

  window.addEventListener('pointerup', (e) => {
    if (!dragState) return;
    const d = dragState;
    dragState = null;
    document.querySelectorAll('.protocol-card.dragging').forEach((n) => n.classList.remove('dragging'));
    document.querySelectorAll('.enemy-unit.target-hover').forEach((n) => n.classList.remove('target-hover'));

    if (!d.moved) {
      // Click behavior
      if (d.targetType === 'enemy') {
        const living = battle.enemies.filter((en) => en.hp > 0);
        if (living.length === 1) executeCard(d.handIndex, living[0].id);
        else {
          selectedHandIdx = selectedHandIdx === d.handIndex ? null : d.handIndex;
          render();
        }
      } else {
        executeCard(d.handIndex, null);
      }
      return;
    }

    // Drag release behavior
    if (d.targetType === 'enemy') {
      const hitNode = [...document.querySelectorAll('.enemy-unit:not(.dead)')].find((node) => {
        const r = node.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      if (hitNode) executeCard(d.handIndex, hitNode.dataset.id);
    } else if (e.clientY < window.innerHeight - 210) {
      executeCard(d.handIndex, null);
    }
  });

  // ===== V8.3.5 3D Holographic Horizontal Unrolling Scroll Map + Shop, Events & Welding =====
  let mapScroll3D = null;
  let mapScroll3DLoading = false;
  function loadMapScroll3DModule() {
    if (mapScroll3DLoading || window.AbyssMapScroll3D?.createMapScrollStage) return;
    mapScroll3DLoading = true;
    const s = document.createElement('script');
    s.type = 'module';
    s.src = 'js/map-scroll-3d.js';
    document.body.appendChild(s);
  }
  function ensureMapScroll3D() {
    if (mapScroll3D) return mapScroll3D;
    if (!window.AbyssMapScroll3D?.createMapScrollStage) {
      loadMapScroll3DModule();
      return null;
    }
    const canvas = $('map-scroll-canvas');
    const viewport = $('route-scroll-viewport');
    if (!canvas) return null;
    try {
      mapScroll3D = window.AbyssMapScroll3D.createMapScrollStage(canvas, {
        onPose: ({ rotXDeg, rotYDeg, sheetPxW, sheetPxH }) => {
          if (!viewport) return;
          if (sheetPxW && sheetPxH) {
            viewport.style.width = `${Math.round(sheetPxW - 28)}px`;
            viewport.style.height = `${Math.round(sheetPxH - 22)}px`;
          }
          viewport.style.transform = `translate(-50%, -50%) rotateX(${rotXDeg * 0.6}deg) rotateY(${rotYDeg * 0.6}deg)`;
        },
      });
      if (mapScroll3D) mapScroll3D.setOrientation(true);
    } catch (_) {
      mapScroll3D = null;
    }
    return mapScroll3D;
  }

  function resizeMapScroll3D() {
    const s3d = ensureMapScroll3D();
    const chart = $('route-chart');
    if (!s3d || !chart) return null;
    const r = chart.getBoundingClientRect();
    if (r.width > 10 && r.height > 10) s3d.resize(r.width, r.height);
    return s3d;
  }

  window.addEventListener('abyss-map-scroll-ready', () => {
    if (!$('map-modal').hidden) {
      const s3d = resizeMapScroll3D();
      if (s3d) s3d.startUnroll();
    }
  });
  window.addEventListener('resize', () => {
    if (!$('map-modal').hidden) resizeMapScroll3D();
  });

  function closeMapModal() {
    $('map-modal').hidden = true;
    mapScroll3D?.stop?.();
  }

  $('route-chart')?.addEventListener('pointermove', (e) => {
    if (!mapScroll3D || $('map-modal').hidden) return;
    const r = $('route-chart').getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
    mapScroll3D.setPointer(nx, ny);
  });

  function openMapModal({ peekMode = false } = {}) {
    if (!run) return;
    if (!peekMode) persistActiveRun();
    updateRunHud();
    const actMeta = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
    $('deck-app').dataset.zone = actMeta.zone || 'shallow';
    const isHidden = Boolean(actMeta.isHidden);
    $('map-kicker').textContent = isHidden
      ? `🕳️ 隐藏终局裂隙 · ${actMeta.name} (${actMeta.depth})`
      : `🗺️ 第 ${actMeta.act} / ${Run.REGULAR_ACT_COUNT || 5} 海域 · ${actMeta.name} (${actMeta.depth})`;
    $('map-title').textContent = peekMode
      ? '3D 全息海图航线（预览模式）'
      : isHidden
        ? '⚠️ 终局裂隙已开启 · 迎战原初奇点 ABYSS-Ω'
        : '展开全息海图 · 选择下一段潜航航线';
    $('map-close-btn').hidden = !peekMode;

    const mapNodes = Array.isArray(run.map) ? run.map : (run.map?.nodes || []);
    const maxCol = mapNodes.reduce((m, n) => Math.max(m, n.col || 0), 0);
    const availSet = new Set(peekMode ? [] : Run.getAvailableNodeIds(run));
    const colsWrap = $('route-cols');
    colsWrap.replaceChildren();
    const colCount = maxCol + 1;
    $('route-canvas-inner').style.width = '100%';
    colsWrap.style.gridTemplateColumns = `repeat(${colCount}, minmax(0, 1fr))`;
    const nodeElMap = new Map();
    let focusEl = null;

    for (let c = 0; c <= maxCol; c++) {
      const colDiv = document.createElement('div');
      colDiv.className = 'route-col';
      const colNodes = mapNodes.filter((n) => n.col === c).sort((a, b) => a.row - b.row);
      for (const node of colNodes) {
        const meta = Run.NODE_TYPES[node.type] || { icon: '⚔️', name: '遭遇', desc: '' };
        const isAvail = availSet.has(node.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `route-node${node.visited ? ' visited' : ''}${run.currentNodeId === node.id ? ' current' : ''}${isAvail ? ' available' : ''}${node.type === 'boss' ? ' is-boss' : ''}`;
        btn.disabled = !isAvail;
        btn.title = `${meta.name}：${meta.desc}`;
        btn.innerHTML = `<span class="rn-icon">${meta.icon}</span><span class="rn-label">${meta.name}</span>`;
        if (isAvail) {
          btn.addEventListener('click', () => handleSelectMapNode(node.id));
          if (!focusEl) focusEl = btn;
        }
        colDiv.append(btn);
        nodeElMap.set(node.id, btn);
      }
      colsWrap.append(colDiv);
    }

    $('map-modal').hidden = false;
    const viewport = $('route-scroll-viewport');
    viewport.classList.remove('unrolling');
    void viewport.offsetWidth;
    viewport.classList.add('unrolling');

    // Trigger 3D Horizontal Holographic Scroll Unroll with exact pixel dimensions!
    const s3d = resizeMapScroll3D();
    if (s3d) s3d.startUnroll();

    // Draw SVG connecting route lines locked to inner scroll canvas + auto-center active column
    requestAnimationFrame(() => {
      const innerRect = $('route-canvas-inner').getBoundingClientRect();
      const svg = $('route-svg');
      svg.setAttribute('viewBox', `0 0 ${innerRect.width} ${innerRect.height}`);
      svg.replaceChildren();
      for (const node of mapNodes) {
        const fromEl = nodeElMap.get(node.id);
        if (!fromEl) continue;
        const fr = fromEl.getBoundingClientRect();
        const x1 = fr.left + fr.width / 2 - innerRect.left;
        const y1 = fr.top + fr.height / 2 - innerRect.top;
        for (const nextId of node.nextIds) {
          const toEl = nodeElMap.get(nextId);
          if (!toEl) continue;
          const tr = toEl.getBoundingClientRect();
          const x2 = tr.left + tr.width / 2 - innerRect.left;
          const y2 = tr.top + tr.height / 2 - innerRect.top;
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', x1);
          line.setAttribute('y1', y1);
          line.setAttribute('x2', x2);
          line.setAttribute('y2', y2);
          const highlight = run.currentNodeId === node.id && availSet.has(nextId);
          const passed = node.visited && mapNodes.find((n) => n.id === nextId)?.visited;
          line.setAttribute('stroke', highlight ? '#ffd166' : passed ? '#62e8ff' : 'rgba(120, 175, 195, 0.34)');
          line.setAttribute('stroke-width', highlight ? '3.4' : passed ? '2.6' : '1.8');
          if (!highlight && !passed) line.setAttribute('stroke-dasharray', '6 5');
          svg.append(line);
        }
      }
      if (focusEl) {
        focusEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }

  function handleSelectMapNode(nodeId) {
    const res = Run.selectMapNode(run, nodeId);
    if (!res.ok) return;
    run = res.run;
    currentNode = res.node;
    closeMapModal();
    audio?.playUiClick?.();

    if (currentNode.type === 'shop' || currentNode.type === 'event') {
      if (Narrative?.recordNodeVisit) {
        const vRes = Narrative.recordNodeVisit(run, currentNode.type, {
          cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData,
        });
        run = vRes.run;
        if (vRes.decreeEvent?.type === 'snapped') {
          narrativeArchive = Narrative.recordDecreeArchiveStat(narrativeArchive, 'snapped', undefined, NarrativeData).archive;
          const dDef = NarrativeData?.getDecreeDef?.(vRes.decreeEvent.decreeId);
          const dName = dDef?.name || '深海命令';
          showPhaseBanner(`📜 命令折断！【${dName}】奖励已入库！`, 'purify');
          playDecreeOutcomeVfx('snapped', dName, dDef?.rewardDesc || '高额折断奖励已入库！');
          if (vRes.decreeEvent.reward?.blackBoxSignal) tryUnlockBlackBox(run.act);
        }
        updateRunHud();
      }
    }
    if (currentNode.type === 'shop') {
      openShopModal();
    } else if (currentNode.type === 'event') {
      openEventModal();
    } else if (currentNode.type === 'rest') {
      openRestModal();
    } else {
      startBattleForNode(currentNode);
    }
  }

  let selectedShopIdx = null;
  let selectedShopRelicIdx = null;
  function openShopModal() {
    selectedShopIdx = null;
    selectedShopRelicIdx = null;
    activeShop = Run.createShopInventory(run, Cards, getRunRng(), Relics);
    renderShopModal();
    $('shop-modal').hidden = false;
  }

  function renderShopModal() {
    if (!activeShop || !run) return;
    updateRunHud();
    const bmWrap = $('shop-bm-cards');
    const stdWrap = $('shop-std-cards');
    const relicWrap = $('shop-relics');
    bmWrap.replaceChildren();
    stdWrap.replaceChildren();
    if (relicWrap) relicWrap.replaceChildren();

    const fmtPrice = (price, orig) => (
      orig && orig > price
        ? `<span class="shop-price-strike">${orig}</span>⚙️ ${price}`
        : `⚙️ ${price}`
    );

    activeShop.cards.forEach((slot, idx) => {
      const def = Cards.getCardDef(slot.id, false);
      if (!def) return;
      const canBuy = !slot.sold && run.wreckage >= slot.price;
      const isSelected = selectedShopIdx === idx && canBuy;
      const item = document.createElement('div');
      item.className = `shop-item${isSelected ? ' selected' : ''}`;
      const cardEl = createCardElement({ id: slot.id }, def, { playable: canBuy });

      const buyAction = () => {
        const res = Run.buyShopCard(run, activeShop, idx);
        if (!res.ok) return;
        run = res.run;
        activeShop = res.shop;
        selectedShopIdx = null;
        audio?.playUpgrade?.();
        renderShopModal();
      };

      if (canBuy) {
        cardEl.addEventListener('click', () => {
          selectedShopRelicIdx = null;
          selectedShopIdx = isSelected ? null : idx;
          audio?.playUiClick?.();
          renderShopModal();
        });
      }

      const priceBtn = document.createElement('button');
      priceBtn.type = 'button';
      priceBtn.className = `shop-price-btn${isSelected ? ' confirm-buy' : ''}`;
      priceBtn.disabled = !canBuy;
      priceBtn.innerHTML = slot.sold
        ? '已售罄'
        : isSelected
          ? `✓ 确认购买 · ⚙️ ${slot.price}`
          : `${fmtPrice(slot.price, slot.originalPrice)} 残骸`;
      priceBtn.addEventListener('click', () => {
        if (isSelected) buyAction();
        else if (canBuy) {
          selectedShopRelicIdx = null;
          selectedShopIdx = idx;
          audio?.playUiClick?.();
          renderShopModal();
        }
      });
      item.append(cardEl, priceBtn);
      (slot.isBlackMarket ? bmWrap : stdWrap).append(item);
    });

    if (relicWrap && Relics) {
      (activeShop.relics || []).forEach((slot, idx) => {
        const def = Relics.getRelicDef(slot.id);
        if (!def) return;
        const canBuy = !slot.sold && run.wreckage >= slot.price;
        const isSelected = selectedShopRelicIdx === idx && canBuy;
        const card = document.createElement('div');
        card.className = `shop-relic-card${isSelected ? ' selected' : ''}${slot.sold ? ' sold' : ''}`;
        card.innerHTML = `
          <div class="shop-relic-meta">
            <div class="shop-relic-icon" style="--relic-accent:${def.accent || '#54e8ff'}">${def.icon}</div>
            <div class="shop-relic-text">
              <strong>${def.name}</strong>
              <small>${def.desc}</small>
            </div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `shop-price-btn${isSelected ? ' confirm-buy' : ''}`;
        btn.disabled = !canBuy;
        btn.innerHTML = slot.sold
          ? '已售罄'
          : isSelected
            ? `✓ 确认购买 · ⚙️ ${slot.price}`
            : `${fmtPrice(slot.price, slot.originalPrice)} 残骸`;
        btn.addEventListener('click', () => {
          if (isSelected) {
            const res = Run.buyShopRelic(run, activeShop, idx);
            if (!res.ok) return;
            run = res.run;
            activeShop = res.shop;
            selectedShopRelicIdx = null;
            audio?.playUpgrade?.();
            renderShopModal();
          } else if (canBuy) {
            selectedShopIdx = null;
            selectedShopRelicIdx = idx;
            audio?.playUiClick?.();
            renderShopModal();
          }
        });
        card.append(btn);
        relicWrap.append(card);
      });
    }

    const healBtn = $('shop-heal-btn');
    healBtn.disabled = activeShop.healSold || run.wreckage < activeShop.healPrice || run.hp >= run.maxHp;
    healBtn.textContent = activeShop.healSold
      ? '💚 核心纳米修复（已购买）'
      : `💚 核心纳米修复：恢复 +${activeShop.healAmount} HP（⚙️ ${activeShop.healPrice} 残骸）`;

    const remBtn = $('shop-remove-btn');
    remBtn.disabled = activeShop.removalSold || run.wreckage < activeShop.removalPrice || run.deck.length <= 5;
    remBtn.textContent = activeShop.removalSold
      ? '✂️ 精简删牌服务（本次已用）'
      : `✂️ 精简删牌：永久移除 1 张多余牌（⚙️ ${activeShop.removalPrice} 残骸）`;
  }

  function openShopRemovalPicker() {
    $('shop-modal').hidden = true;
    $('rest-actions').hidden = true;
    $('rest-upgrade-preview').hidden = true;
    $('upgrade-ceremony').hidden = true;
    $('weld-ceremony').hidden = true;
    $('rest-picker').hidden = false;
    $('rest-picker-hint').textContent = `选择 1 张卡牌永久销毁（消耗 ⚙️ ${activeShop.removalPrice} 残骸，当前牌组 ${run.deck.length} 张）：`;
    const grid = $('rest-picker-grid');
    grid.replaceChildren();
    for (const cardInst of run.deck) {
      const def = resolveCardInst(cardInst);
      if (!def) continue;
      const el = createCardElement(cardInst, def, { playable: true });
      el.addEventListener('click', () => {
        const res = Run.buyShopRemoveCard(run, activeShop, cardInst.uid);
        if (!res.ok) return;
        run = res.run;
        activeShop = res.shop;
        audio?.playUpgrade?.();
        $('rest-modal').hidden = true;
        renderShopModal();
        $('shop-modal').hidden = false;
      });
      grid.append(el);
    }
    $('rest-picker-back').onclick = () => {
      $('rest-modal').hidden = true;
      $('shop-modal').hidden = false;
    };
    $('rest-modal').hidden = false;
  }

  function openEventModal() {
    let ev = Run.drawRunEvent(run, getRunRng());
    if (!ev) {
      run = { ...run, seenEventIds: [] };
      ev = Run.drawRunEvent(run, getRunRng()) || Run.RUN_EVENTS[0];
    }
    activeEvent = ev;
    $('event-icon').textContent = activeEvent.icon;
    $('event-title').textContent = activeEvent.title;
    $('event-desc').textContent = activeEvent.desc;
    $('event-result').hidden = true;
    const resultCardsWrap = $('event-result-cards');
    if (resultCardsWrap) {
      resultCardsWrap.hidden = true;
      resultCardsWrap.replaceChildren();
    }
    const choicesWrap = $('event-choices');
    choicesWrap.hidden = false;
    choicesWrap.replaceChildren();
    for (const ch of activeEvent.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'event-choice-btn';
      btn.innerHTML = `<span>${ch.label}</span><small>${ch.hint}</small>`;
      btn.addEventListener('click', () => {
        const prevDeck = run.deck;
        const res = Run.resolveRunEventChoice(run, activeEvent.id, ch.id, Cards);
        if (!res.ok) {
          spawnFloatNum($('player-core-rig'), '条件不足', '#ff6b6b');
          return;
        }
        run = res.run;
        updateRunHud();
        audio?.playUpgrade?.();

        let extraNote = '';
        if (resultCardsWrap) {
          resultCardsWrap.replaceChildren();
          resultCardsWrap.hidden = true;
          if (res.gainedCardId) {
            const def = Cards.getCardDef(res.gainedCardId, false);
            if (def) {
              extraNote = `（获得：《${def.name}》）`;
              resultCardsWrap.append(createCardElement({ id: res.gainedCardId }, def, { playable: true }));
              resultCardsWrap.hidden = false;
            }
          } else {
            // Detect randomly upgraded card so player sees before -> after+ card effects
            const upgradedAfter = run.deck.find((c) => {
              const prev = prevDeck.find((p) => p.uid === c.uid);
              return prev && !prev.upgraded && c.upgraded;
            });
            if (upgradedAfter) {
              const beforeInst = { ...upgradedAfter, upgraded: false };
              const beforeDef = resolveCardInst(beforeInst);
              const afterDef = resolveCardInst(upgradedAfter);
              if (beforeDef && afterDef) {
                extraNote = `（升级：《${beforeDef.name}》➔《${afterDef.name}》）`;
                const arrow = document.createElement('span');
                arrow.className = 'event-result-arrow';
                arrow.textContent = '⚡➔';
                resultCardsWrap.append(
                  createCardElement(beforeInst, beforeDef, { playable: true }),
                  arrow,
                  createCardElement(upgradedAfter, afterDef, { playable: true }),
                );
                resultCardsWrap.hidden = false;
              }
            }
          }
        }

        $('event-result-text').textContent = `${res.resultText}${extraNote}`;
        choicesWrap.hidden = true;
        $('event-result').hidden = false;
        if (run.hp <= 0) {
          finalizeEndedRun({ victory: false, trueClear: false });
          $('event-modal').hidden = true;
          $('end-emblem').textContent = '💥';
          $('end-title').textContent = '深海事件致死';
          $('end-sub').textContent = `在第 ${run.act} 海域遭遇【${activeEvent.title}】后核心耗尽，调整路线再来一局！`;
          $('end-modal').hidden = false;
        }
      });
      choicesWrap.append(btn);
    }
    $('event-modal').hidden = false;
  }

  let weldSacrificeUid = null;
  let selectedUpgradeUid = null;
  function openRestModal() {
    weldSacrificeUid = null;
    selectedUpgradeUid = null;
    $('rest-actions').hidden = false;
    $('rest-picker').hidden = true;
    $('rest-upgrade-preview').hidden = true;
    $('upgrade-ceremony').hidden = true;
    $('weld-ceremony').hidden = true;
    $('rest-picker-back').onclick = () => {
      weldSacrificeUid = null;
      selectedUpgradeUid = null;
      $('rest-actions').hidden = false;
      $('rest-picker').hidden = true;
      $('rest-upgrade-preview').hidden = true;
    };
    $('rest-modal').hidden = false;
  }

  function playUpgradeCeremony(cardBefore, cardAfter) {
    $('rest-picker').hidden = true;
    $('rest-upgrade-preview').hidden = true;
    $('upgrade-ceremony').hidden = false;
    $('upgrade-done-btn').hidden = true;
    const afterDef = resolveCardInst(cardAfter);
    $('upgrade-ceremony-title').textContent = '⚡ 协议超频共振中...';

    const ring = $('upgrade-burst-ring');
    const cardWrap = $('upgrade-ceremony-card');
    ring.className = 'upgrade-burst-ring';
    cardWrap.className = 'upgrade-ceremony-card';
    cardWrap.replaceChildren(createCardElement(cardBefore, resolveCardInst(cardBefore), { playable: true }));

    requestAnimationFrame(() => {
      ring.classList.add('active');
      cardWrap.classList.add('flipping');
      audio?.playShoot?.('plasma');
    });

    setTimeout(() => {
      cardWrap.replaceChildren(createCardElement(cardAfter, afterDef, { playable: true }));
      cardWrap.classList.remove('flipping');
      cardWrap.classList.add('upgraded-glow');
      $('upgrade-ceremony-title').textContent = `✨ 超频升级完成：《${afterDef?.name || cardAfter.id}》`;
      $('upgrade-done-btn').hidden = false;
      audio?.playUpgrade?.();
    }, 320);
  }

  function playWeldCeremony(sacCard, targetCardBefore, targetCardAfter, sigil) {
    $('rest-picker').hidden = true;
    $('rest-upgrade-preview').hidden = true;
    $('weld-ceremony').hidden = false;
    $('weld-done-btn').hidden = true;
    $('weld-ceremony-title').textContent = '🔥 熔炉提炼中：正在将祭品牌熔入铁砧...';

    const sacSlot = $('weld-sac-slot');
    const tgtSlot = $('weld-target-slot');
    const orb = $('weld-sigil-orb');
    const hammer = $('weld-forge-hammer');
    const anvilStation = $('weld-anvil-station');
    const sparks = $('weld-sparks');
    sacSlot.className = 'weld-slot weld-sac-wrap';
    tgtSlot.className = 'weld-slot';
    orb.className = 'weld-sigil-orb';
    if (hammer) hammer.className = 'weld-forge-hammer';
    if (anvilStation) anvilStation.className = 'weld-anvil-station';
    if (sparks) sparks.className = 'weld-sparks';
    orb.textContent = `🔥 ${sigil.label}`;

    sacSlot.replaceChildren(createCardElement(sacCard, resolveCardInst(sacCard), { playable: true }));
    tgtSlot.replaceChildren(createCardElement(targetCardBefore, resolveCardInst(targetCardBefore), { playable: true }));

    // Beat 1: Melt sacrifice card & stream molten sigil onto anvil
    requestAnimationFrame(() => {
      sacSlot.classList.add('burning');
      audio?.playCoreHit?.();
    });

    setTimeout(() => {
      orb.classList.add('flying');
      audio?.playShoot?.('heavy');
    }, 320);

    // Beat 2: Heavy forge hammer smashes onto the target card resting on the anvil!
    setTimeout(() => {
      $('weld-ceremony-title').textContent = '⚒️ 重锤锻打烙印！';
      if (hammer) hammer.classList.add('striking');
    }, 640);

    // Beat 3: Impact sparks burst, anvil recoils, molten sigil cools into permanent forge stamp!
    setTimeout(() => {
      if (anvilStation) anvilStation.classList.add('anvil-hit');
      if (sparks) sparks.classList.add('burst');
      tgtSlot.replaceChildren(createCardElement(targetCardAfter, resolveCardInst(targetCardAfter), { playable: true }));
      tgtSlot.classList.add('forged');
      $('weld-ceremony-title').textContent = `⚒️ 锻造烙印成功！永久焊死【🔥 ${sigil.label}】`;
      $('weld-done-btn').hidden = false;
      audio?.playUpgrade?.();
    }, 920);
  }

  function renderUpgradeComparePreview(cardInst) {
    const preview = $('rest-upgrade-preview');
    if (!preview || !cardInst) {
      if (preview) preview.hidden = true;
      return;
    }
    const beforeDef = resolveCardInst(cardInst);
    const afterInst = { ...cardInst, upgraded: true };
    const afterDef = resolveCardInst(afterInst);
    if (!beforeDef || !afterDef) return;
    $('upgrade-before-slot').replaceChildren(createCardElement(cardInst, beforeDef, { playable: true }));
    $('upgrade-after-slot').replaceChildren(createCardElement(afterInst, afterDef, { playable: true }));
    $('upgrade-confirm-btn').onclick = () => {
      const res = Run.applyRestUpgrade(run, cardInst.uid);
      if (!res.ok) return;
      const upgradedInst = res.run.deck.find((c) => c.uid === cardInst.uid) || afterInst;
      run = res.run;
      selectedUpgradeUid = null;
      playUpgradeCeremony(cardInst, upgradedInst);
    };
    preview.hidden = false;
  }

  function openRestUpgradePicker() {
    const upgradable = run.deck.filter((c) => !c.upgraded);
    if (upgradable.length === 0) return;
    $('rest-actions').hidden = true;
    $('rest-picker').hidden = false;
    $('rest-picker-hint').textContent = '点击任意协议牌预览「当前 ➔ 升级后 +」效果对比，确认后执行超频升级：';
    if (!selectedUpgradeUid || !upgradable.some((c) => c.uid === selectedUpgradeUid)) {
      selectedUpgradeUid = upgradable[0].uid;
    }
    const grid = $('rest-picker-grid');
    grid.replaceChildren();
    for (const cardInst of upgradable) {
      const def = resolveCardInst(cardInst);
      if (!def) continue;
      const el = createCardElement(cardInst, def, { playable: true });
      if (cardInst.uid === selectedUpgradeUid) el.classList.add('selected-upgrade');
      el.addEventListener('click', () => {
        selectedUpgradeUid = cardInst.uid;
        audio?.playUiClick?.();
        openRestUpgradePicker();
      });
      grid.append(el);
    }
    const chosen = upgradable.find((c) => c.uid === selectedUpgradeUid) || upgradable[0];
    renderUpgradeComparePreview(chosen);
  }

  function openRestWeldPicker() {
    if (run.deck.length <= 5) return;
    $('rest-actions').hidden = true;
    $('rest-upgrade-preview').hidden = true;
    $('upgrade-ceremony').hidden = true;
    $('rest-picker').hidden = false;
    const grid = $('rest-picker-grid');
    grid.replaceChildren();

    if (!weldSacrificeUid) {
      $('rest-picker-hint').textContent = '第 1 步（献祭）：选择 1 张将被销毁的祭品牌（提取它的核心焊印）：';
      for (const cardInst of run.deck) {
        const def = resolveCardInst(cardInst);
        if (!def) continue;
        const sigil = Run.getWeldSigilFromCard(def);
        const el = createCardElement(cardInst, def, { playable: true });
        el.title = `献祭此牌可提取焊印：【${sigil.label}】`;
        el.addEventListener('click', () => {
          weldSacrificeUid = cardInst.uid;
          openRestWeldPicker();
        });
        grid.append(el);
      }
    } else {
      const sacCard = run.deck.find((c) => c.uid === weldSacrificeUid);
      const sacDef = resolveCardInst(sacCard);
      const sigil = Run.getWeldSigilFromCard(sacDef);
      $('rest-picker-hint').textContent = `第 2 步（焊死）：选择目标牌接收【${sigil.label}】焊印（献祭《${sacDef.name}》）：`;
      for (const cardInst of run.deck) {
        if (cardInst.uid === weldSacrificeUid || cardInst.welded) continue;
        const def = resolveCardInst(cardInst);
        if (!def) continue;
        const el = createCardElement(cardInst, def, { playable: true });
        el.addEventListener('click', () => {
          const targetBefore = cardInst;
          const res = Run.applyRestWeld(run, weldSacrificeUid, cardInst.uid, Cards);
          if (!res.ok) return;
          const targetAfter = res.run.deck.find((c) => c.uid === cardInst.uid) || targetBefore;
          run = res.run;
          weldSacrificeUid = null;
          playWeldCeremony(sacCard, targetBefore, targetAfter, sigil);
        });
        grid.append(el);
      }
    }
  }

  function startBattleForNode(node) {
    const actMeta = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
    $('deck-app').dataset.zone = actMeta.zone || 'shallow';
    bgm?.setDepth?.(run.act, { zoneId: actMeta.zone || 'shallow', boss: node.type === 'boss' });
    const enemies = Battle.createEncounter(
      run.act,
      node.type,
      getRunRng(),
      node.type === 'boss' ? actMeta.bossTemplateId : undefined,
      { endingRoute: run.hiddenEndingRoute },
    );
    battleStartHp = run.hp;
    battleVirtuesTriggered = 0;
    const narrativeMods = Narrative?.getRunNarrativeBattleModifiers
      ? Narrative.getRunNarrativeBattleModifiers(run, NarrativeData)
      : null;
    battle = Battle.createBattleState({
      characterId: run.characterId || 'noah',
      relicIds: run.relicIds || [],
      deck: run.deck,
      enemies,
      hp: run.hp,
      maxHp: run.maxHp,
      maxPower: getActiveCharDef().maxPower || 3,
      modifiers: narrativeMods,
      rng: getRunRng(),
    });
    if (run.pendingNextBattleBuffs) {
      if (run.pendingNextBattleBuffs.shield > 0) battle.player.shield += run.pendingNextBattleBuffs.shield;
      if (run.pendingNextBattleBuffs.corruption > 0) battle.player.corruption = Math.min(95, battle.player.corruption + run.pendingNextBattleBuffs.corruption);
      run = { ...run, pendingNextBattleBuffs: { shield: 0, corruption: 0 } };
    }
    selectedHandIdx = null;
    dragState = null;
    busyTurn = false;
    mountEnemies();
    render({ dealAnim: true });
    fitVfxCanvas();
    if (battle.vfxEvents?.length) {
      const startEvents = [...battle.vfxEvents];
      setTimeout(() => emitVfx(startEvents), 220);
    }
    if (enemies.some((en) => en.isBoss)) {
      const bName = enemies.find((en) => en.isBoss)?.name || '海域主宰';
      showPhaseBanner(`👑 警告：${bName} 降临！`, 'abyss');
    }
    startTutorialIfFirstBattle();
  }

  // ===== V8.4 Character Selection & Progressive Unlock Lobby =====
  const urlParams = new URLSearchParams(window.location.search);
  let devUnlockMode = urlParams.get('dev') === '1' || urlParams.get('debug') === '1';
  let devClickCount = 0;
  let devClickTimer = null;

  function renderCharacterLobby() {
    if (!Characters) return;
    let progress = Characters.loadCharacterProgress();
    const toggleWrap = $('char-unlock-all-wrap');
    const toggle = $('char-unlock-all-toggle');
    if (toggleWrap) toggleWrap.hidden = !devUnlockMode;
    if (!devUnlockMode && progress.unlockAllPreview) {
      Characters.setUnlockAllPreview?.(false);
      progress = Characters.loadCharacterProgress();
    }
    if (toggle) toggle.checked = Boolean(devUnlockMode && progress.unlockAllPreview);

    const grid = $('char-grid');
    grid.replaceChildren();
    for (const id of Characters.CHARACTER_ORDER) {
      const def = Characters.getCharacterDef(id);
      if (!def) continue;
      const unlocked = Characters.isCharacterUnlocked(id, progress);
      const wins = progress.victoriesByCharacter?.[id] || 0;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card${selectedCharId === id ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      card.style.setProperty('--card-char-accent', def.theme?.accent || '#54e8ff');
      const statusPill = wins > 0
        ? `<span class="char-status-pill cleared">🏆 已通关 ×${wins}</span>`
        : unlocked
          ? '<span class="char-status-pill">✓ 已解锁</span>'
          : '<span class="char-status-pill locked">🔒 未解锁</span>';
      const diceChips = def.diceIds.map((dId) => {
        const d = Characters.getDieDef(dId);
        return d ? `<span class="char-dice-chip" style="--chip-color:${d.color}">🎲 ${d.name}</span>` : '';
      }).join('');
      const portraitHtml = CharSvg?.getCharacterRigSvg
        ? CharSvg.getCharacterRigSvg(id, 'lobby')
        : `<img class="char-portrait-img" src="${def.sprite}" alt="${def.title} · ${def.name}">`;
      const starterRelic = def.starterRelicId && Relics?.getRelicDef?.(def.starterRelicId);
      const relicPillHtml = starterRelic
        ? `<div class="char-starter-relic-pill" title="${starterRelic.desc}">🏺 初始遗物：${starterRelic.icon} ${starterRelic.name}</div>`
        : '';
      card.innerHTML = `
        <div class="char-card-head">
          <span class="char-diff">${def.difficultyLabel}</span>
          ${statusPill}
        </div>
        <div class="char-portrait-wrap">
          ${portraitHtml}
        </div>
        <div class="char-title-row">
          <strong>${def.title} · ${def.name}</strong>
          <small>${def.codename}</small>
        </div>
        <div class="char-stats-row">
          <span class="char-stat-pill">❤️ ${def.maxHp} HP</span>
          <span class="char-stat-pill">🎲 ${def.diceIds.length} 骰</span>
          <span class="char-stat-pill">↻ ${def.rerollsPerTurn} 重投</span>
        </div>
        <div class="char-passive-box">
          <strong>${def.passive.icon} ${def.passive.name}</strong>
          ${def.passive.desc}
          ${relicPillHtml}
        </div>
        <div class="char-dice-chips">${diceChips}</div>
        ${unlocked ? '' : `<div class="char-unlock-hint">🔒 ${def.unlock.hint}</div>`}
      `;
      card.addEventListener('click', () => {
        selectedCharId = id;
        audio?.playUiClick?.();
        renderCharacterLobby();
      });
      grid.append(card);
    }

    const active = Characters.resolveCharacterDef(selectedCharId);
    const activeUnlocked = Characters.isCharacterUnlocked(active.id, progress);
    const info = $('char-detail-info');
    const virtuesHtml = active.virtues.map((v) => (
      `<span class="char-virtue-pill" title="${v.desc}"><strong>${v.threshold}%</strong> ${v.icon} ${v.name}</span>`
    )).join('');
    info.innerHTML = `
      <div><strong>${active.title} · ${active.name}</strong> — <span style="color:#94a3b8">${active.summary}</span></div>
      <div class="char-virtue-preview">${virtuesHtml}</div>
    `;
    const launchBtn = $('char-launch-btn');
    launchBtn.disabled = !activeUnlocked;
    $('char-launch-sub').textContent = activeUnlocked
      ? `以 ${active.name} 开启第 1 海域潜航`
      : active.unlock.hint;

    // V8.6 Mid-Run Resume Banner
    const resumeBanner = $('resume-run-banner');
    const resumeInfo = $('resume-run-info');
    const saved = Run?.loadActiveRun?.();
    if (resumeBanner && resumeInfo) {
      if (saved?.run) {
        const sr = saved.run;
        const sChar = Characters?.resolveCharacterDef?.(sr.characterId) || active;
        const sAct = Run.ACTS.find((a) => a.act === sr.act) || Run.ACTS[0];
        const modeTag = sr.mode === 'daily' ? `📅 每日种子 ${sr.dailyDateKey || ''}` : '🌊 标准深潜';
        resumeInfo.innerHTML = `
          <strong>⚓ 检测到未完成的深潜航行（${modeTag}）</strong>
          <small>${sChar.title} · ${sChar.name} ｜ 第 ${sAct.act} 海域·${sAct.name} ｜ ❤️ ${sr.hp}/${sr.maxHp} HP ｜ 🃏 ${sr.deck.length} 张牌 ｜ ⚙️ ${sr.wreckage} 残骸</small>
        `;
        resumeBanner.hidden = false;
      } else {
        resumeBanner.hidden = true;
      }
    }

    // V8.6 Daily Fixed-Seed Challenge Compact Button
    const dailyBtn = $('daily-launch-btn');
    if (dailyBtn && SeedMod?.getDailyChallengeSpec) {
      const spec = SeedMod.getDailyChallengeSpec();
      const records = SeedMod.loadDailyRecords();
      const todayRec = records[spec.dateKey];
      const recChar = Characters?.resolveCharacterDef?.(spec.recommendedCharId);
      const statusText = todayRec
        ? (todayRec.trueClear
          ? `👑 今日真结局达成（第 ${todayRec.maxAct} 海域）`
          : todayRec.victory
            ? `🏆 今日已通关第 5 海域`
            : `⚓ 今日最高进度：第 ${todayRec.maxAct} 海域`)
        : `同日同图同卡池，推荐干员：${recChar ? `${recChar.title}·${recChar.name}` : '塞勒涅'}`;
      dailyBtn.textContent = todayRec?.victory ? `📅 今日挑战 ✓` : `📅 今日挑战 (${spec.shortCode})`;
      dailyBtn.title = `今日固定种子挑战 · ${spec.dateKey}（${spec.shortCode}）\n${statusText}`;
      dailyBtn.disabled = !activeUnlocked;
    }
  }

  function resumeSavedRun() {
    const saved = Run?.loadActiveRun?.();
    if (!saved?.run) return;
    run = Narrative?.ensureRunNarrative ? Narrative.ensureRunNarrative(saved.run) : saved.run;
    initRunRng(run.seed || null, run.rngCalls || 0);
    const charDef = Characters?.resolveCharacterDef?.(run.characterId) || getActiveCharDef();
    selectedCharId = charDef.id;
    applyCharacterTheme(charDef);
    currentNode = null;
    battle = null;
    pendingRadioLog = null;
    $('char-select-modal').hidden = true;
    $('deck-app').dataset.lobbyOpen = '0';
    $('reward-modal').hidden = true;
    $('end-modal').hidden = true;
    $('shop-modal').hidden = true;
    $('event-modal').hidden = true;
    $('rest-modal').hidden = true;
    $('decree-modal').hidden = true;
    $('radio-modal').hidden = true;
    $('decision-modal').hidden = true;
    updateRunHud();
    showPhaseBanner(`⚓ 已恢复第 ${run.act} 海域潜航进度！`, 'purify');
    const hasActDecree = run.narrative?.activeDecree?.act === run.act
      || (run.narrative?.decreeHistory || []).some((e) => e.act === run.act);
    if (!hasActDecree) {
      offerActDecreeDraft(() => openMapModal({ peekMode: false }));
    } else {
      openMapModal({ peekMode: false });
    }
  }

  function openCharacterSelectModal() {
    $('reward-modal').hidden = true;
    $('end-modal').hidden = true;
    $('shop-modal').hidden = true;
    $('event-modal').hidden = true;
    $('rest-modal').hidden = true;
    $('map-modal').hidden = true;
    renderCharacterLobby();
    $('deck-app').dataset.lobbyOpen = '1';
    $('char-select-modal').hidden = false;
  }

  function launchRunWithCharacter(characterId, options = {}) {
    const charDef = Characters?.resolveCharacterDef?.(characterId) || getActiveCharDef();
    selectedCharId = charDef.id;
    applyCharacterTheme(charDef);
    const mode = options.mode === 'daily' ? 'daily' : 'standard';
    const seed = mode === 'daily'
      ? (options.seed || SeedMod?.getDailySeedId?.() || 'ABYSS-DAILY')
      : null;
    const dailyDateKey = mode === 'daily'
      ? (options.dailyDateKey || SeedMod?.getDailyDateKey?.() || null)
      : null;
    initRunRng(seed, 0);
    clearPersistedRun();
    const starterDeck = (charDef.starterDeck || Cards.STARTER_DECK).map((id) => ({ id, upgraded: false }));
    run = Run.createRunState({
      characterId: charDef.id,
      deck: starterDeck,
      hp: charDef.maxHp,
      maxHp: charDef.maxHp,
      wreckage: 60,
      act: 1,
      rng: getRunRng(),
      mode,
      seed,
      dailyDateKey,
    });
    currentNode = null;
    battle = null;
    pendingRadioLog = null;
    $('char-select-modal').hidden = true;
    $('deck-app').dataset.lobbyOpen = '0';
    $('reward-modal').hidden = true;
    $('end-modal').hidden = true;
    $('shop-modal').hidden = true;
    $('event-modal').hidden = true;
    $('rest-modal').hidden = true;
    $('decree-modal').hidden = true;
    $('radio-modal').hidden = true;
    $('decision-modal').hidden = true;
    updateRunHud();
    if (mode === 'daily') {
      showPhaseBanner(`📅 每日固定种子挑战启动 · ${dailyDateKey}`, 'purify');
    }
    offerActDecreeDraft(() => openMapModal({ peekMode: false }));
  }

  function startNewRun() {
    if (Characters) {
      openCharacterSelectModal();
      return;
    }
    launchRunWithCharacter('noah');
  }

  $('end-turn-btn').addEventListener('click', () => {
    if (!battle || battle.phase !== 'player' || busyTurn) return;
    audio?.unlock?.();
    bgm?.start?.();
    busyTurn = true;
    const prevPlayer = { ...battle.player };
    const prevEnemies = battle.enemies.map((en) => ({ ...en }));
    const res = Battle.endPlayerTurn(battle, Math.random, (id, up) => Cards.getCardDef(id, up));
    battle = res.state || res;
    selectedHandIdx = null;
    emitVfx(res.vfxEvents, { prevPlayer, nextPlayer: battle.player, prevEnemies });
    const enemyActCount = (res.vfxEvents || []).filter((e) => e.kind === 'enemy_action').length;
    const endedImmediately = battle.phase !== 'player' && enemyActCount === 0;
    const delayMs = endedImmediately ? scaleDelay(300) : scaleDelay(Math.max(480, enemyActCount * 560 + 420));
    setTimeout(() => {
      busyTurn = false;
      render({ dealAnim: battle.phase === 'player' });
      checkBattleEnd();
    }, delayMs);
  });

  $('skip-reward-btn').addEventListener('click', () => {
    if (run) run = { ...run, hp: Math.min(run.maxHp, run.hp + 10) };
    finishPostBattleReward();
  });

  // V8.3 Modal Button Bindings
  $('map-btn').addEventListener('click', () => {
    if (battle && battle.phase !== 'player') return;
    openMapModal({ peekMode: Boolean(battle && battle.phase === 'player') });
  });
  $('map-close-btn').addEventListener('click', closeMapModal);
  $('map-deck-btn').addEventListener('click', () => openCodex('deck'));
  $('shop-leave-btn').addEventListener('click', () => {
    $('shop-modal').hidden = true;
    openMapModal({ peekMode: false });
  });
  $('shop-heal-btn').addEventListener('click', () => {
    const res = Run.buyShopHeal(run, activeShop);
    if (!res.ok) return;
    run = res.run;
    activeShop = res.shop;
    audio?.playUpgrade?.();
    renderShopModal();
  });
  $('shop-remove-btn').addEventListener('click', openShopRemovalPicker);
  $('event-continue-btn').addEventListener('click', () => {
    $('event-modal').hidden = true;
    openMapModal({ peekMode: false });
  });
  $('rest-heal-btn').addEventListener('click', () => {
    run = Run.applyRestHeal(run);
    audio?.playUpgrade?.();
    $('rest-modal').hidden = true;
    openMapModal({ peekMode: false });
  });
  $('rest-upgrade-btn').addEventListener('click', openRestUpgradePicker);
  $('rest-weld-btn').addEventListener('click', openRestWeldPicker);
  $('weld-done-btn').addEventListener('click', () => {
    $('weld-ceremony').hidden = true;
    $('rest-modal').hidden = true;
    openMapModal({ peekMode: false });
  });
  $('upgrade-done-btn').addEventListener('click', () => {
    $('upgrade-ceremony').hidden = true;
    $('rest-modal').hidden = true;
    openMapModal({ peekMode: false });
  });
  // ===== V8.2.5 52-Card Codex & Deck Viewer =====
  let codexFilter = 'all';
  function openCodex(initialTab = 'all') {
    codexFilter = initialTab;
    renderCodex();
    $('codex-modal').hidden = false;
  }

  function renderCodex() {
    const upgraded = $('codex-upgrade-toggle').checked;
    const curatedPoolOf = (ownerId) => Cards.CURATED_CLASS_POOLS?.[ownerId]
      || Cards.CARD_ORDER.filter((id) => Cards.getCardOwner?.(id) === ownerId);
    const curatedBlackMarket = Cards.CURATED_BLACK_MARKET_ORDER || Cards.BLACK_MARKET_ORDER || [];
    const tabs = [
      { id: 'deck', label: `🃏 本局牌组 (${run ? run.deck.length : 0})` },
      { id: 'owner:selene', label: `🩸 塞勒涅 (${curatedPoolOf('selene').length})` },
      { id: 'owner:noah', label: `🧭 诺亚 (${curatedPoolOf('noah').length})` },
      { id: 'owner:hephaestus', label: `🔧 赫菲斯 (${curatedPoolOf('hephaestus').length})` },
      { id: 'owner:vela', label: `🌸 维拉 (${curatedPoolOf('vela').length})` },
      { id: 'owner:auris', label: `🌀 奥瑞斯 (${curatedPoolOf('auris').length})` },
      { id: 'owner:nyx', label: `☯️ 尼克斯 (${curatedPoolOf('nyx').length})` },
      { id: 'blackmarket', label: `🏷️ 黑市精选 (${curatedBlackMarket.length})` },
      { id: 'relics', label: `🏺 深海遗物 (${Relics?.RELIC_ORDER?.length || 0})` },
      { id: 'status', label: '⚠️ 负面状态 (3)' },
      { id: 'all', label: `📚 完整图鉴 (${Cards.CARD_ORDER.length})` },
    ];
    const tabWrap = $('codex-tabs');
    tabWrap.replaceChildren();
    for (const t of tabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `codex-tab${codexFilter === t.id ? ' active' : ''}`;
      b.textContent = t.label;
      b.addEventListener('click', () => { codexFilter = t.id; renderCodex(); });
      tabWrap.append(b);
    }

    const grid = $('codex-grid');
    grid.replaceChildren();

    if (codexFilter === 'relics' && Relics) {
      const ownedSet = new Set(Array.isArray(run?.relicIds) ? run.relicIds : []);
      const rarityLabel = { starter: '职业初始', common: '普通遗物', uncommon: '罕见遗物', rare: '稀有遗物' };
      grid.classList.add('is-relic-codex');
      $('codex-title').textContent = `深海遗物图鉴（共 ${Relics.RELIC_ORDER.length} 件 · 本局已持有 ${ownedSet.size} 件）`;
      for (const id of Relics.RELIC_ORDER) {
        const def = Relics.getRelicDef(id);
        if (!def) continue;
        const owned = ownedSet.has(id);
        const card = document.createElement('div');
        card.className = `codex-relic-card${owned ? ' owned' : ''}${def.rarity === 'starter' ? ' is-starter' : ''}`;
        card.style.setProperty('--relic-accent', def.accent || '#54e8ff');
        card.innerHTML = `
          <div class="codex-relic-head">
            <div class="codex-relic-icon">${def.icon}</div>
            <div>
              <strong>${def.name}</strong>
              <span class="codex-relic-badge">${rarityLabel[def.rarity] || def.rarity}${owned ? ' · ✓ 本局持有' : ''}</span>
            </div>
          </div>
          <p class="codex-relic-desc">${def.desc}</p>
        `;
        grid.append(card);
      }
      return;
    }

    grid.classList.remove('is-relic-codex');
    let entries = [];
    if (codexFilter === 'deck') {
      entries = (run ? run.deck : []).map((c) => ({ inst: c, def: resolveCardInst(upgraded ? { ...c, upgraded: true } : c) })).filter((x) => x.def);
    } else if (codexFilter === 'blackmarket') {
      entries = curatedBlackMarket.map((id) => ({ inst: { id }, def: Cards.getCardDef(id, upgraded) })).filter((x) => x.def);
    } else if (codexFilter === 'status') {
      entries = Object.keys(Cards.STATUS_CARDS || {}).map((id) => ({ inst: { id }, def: Cards.getCardDef(id, false) })).filter((x) => x.def);
    } else if (codexFilter.startsWith('owner:')) {
      const ownerId = codexFilter.slice('owner:'.length);
      entries = curatedPoolOf(ownerId)
        .map((id) => ({ inst: { id }, def: Cards.getCardDef(id, upgraded) }))
        .filter((x) => x.def);
    } else {
      entries = Cards.CARD_ORDER
        .map((id) => ({ inst: { id }, def: Cards.getCardDef(id, upgraded) }))
        .filter((x) => x.def && (codexFilter === 'all' || x.def.archetype === codexFilter));
    }

    $('codex-title').textContent = codexFilter === 'deck'
      ? `本局远征牌组（共 ${entries.length} 张）`
      : codexFilter === 'blackmarket'
        ? `深海黑市无色协议（仅商店可购 · 共 ${entries.length} 张）`
        : codexFilter === 'status'
          ? `负面状态干扰牌（共 ${entries.length} 张）`
          : codexFilter.startsWith('owner:')
            ? `${Cards.CARD_OWNERS?.[codexFilter.slice(6)]?.name || '职业'}专属协议（共 ${entries.length} 张）`
            : `深海战术协议图鉴（当前显示 ${entries.length} / ${Cards.CARD_ORDER.length} 张）`;

    for (const { inst, def } of entries) {
      grid.append(createCardElement(inst, def, { playable: true }));
    }
  }

  $('codex-btn').addEventListener('click', () => openCodex('all'));
  $('codex-close-btn').addEventListener('click', () => { $('codex-modal').hidden = true; });
  $('codex-upgrade-toggle').addEventListener('change', renderCodex);
  $('codex-modal').addEventListener('click', (e) => {
    if (e.target === $('codex-modal')) $('codex-modal').hidden = true;
  });

  const BRIEFING_SEEN_KEY = 'abyss_card_v86_briefing_seen_v1';
  let pendingBriefingConfirm = null;
  let briefingCharId = 'selene';

  const CHARACTER_GUIDES = {
    selene: {
      coreLoop: '核心循环：叠毒引爆 + 卖血控线续航，新手最稳的深渊入门干员。',
      mechanics: [
        '血脉狂潮：侵蚀 ≥70% 时攻击伤害 +60%（回合末 -4 HP），战后遗物自动回 5 HP 兜底。',
        '负面转化：打出带自损或塞状态牌的卡牌时，额外对全体敌人施加 3 层灼烧。',
        '节点技巧：0%「活体缝合」回血抽牌，50% 全体上毒，80% 吸血+回电+AOE。',
      ],
      builds: [
        '🧪 剧毒引爆流：主抓灼烧叠层、翻倍与引爆牌，靠持续穿透伤害安全融化 BOSS。',
        '🩸 狂潮卖血流：主动压进 70% 吃 +60% 增伤，用吸血、吞噬状态与 0% 节点把血线拉回来。',
      ],
    },
    noah: {
      coreLoop: '核心循环：靠声呐微调侵蚀，在一回合内反复跨过 0% / 50% / 80% 刷免费节点。',
      mechanics: [
        '均衡双骰：净海棱镜骰稳压净化、深渊过载骰推高侵蚀，专门用来补齐跨线差值。',
        '精准控线：多张专属卡可直接将侵蚀定位至 0% / 50% / 80%，白嫖节点技能。',
        '连击增伤：低费抽滤与回电牌串联出高段数连击，配合 50% 共鸣减费爆发。',
      ],
      builds: [
        '📡 控线刷节点流：多抓精准调蚀与净化牌，每回合多次触发 0% / 50% 免费节点。',
        '⚡ 过载连击流：抓 0 费抽滤、回电与连击伤害牌，配合 50% 共鸣单回合倾泻火力。',
      ],
    },
    hephaestus: {
      coreLoop: '核心循环：回合末留盾 30% + 浮游炮台每回合自动齐射，稳扎稳打后爆盾收割。',
      mechanics: [
        '堡垒留盾：护盾不会清空而是保留 30%，且带盾受击时自动反击 4 点伤害。',
        '浮游炮台：部署炮台层数后，每回合末自动向存活敌人连续开火。',
        '80% 爆盾核爆：把护盾叠厚后跨过 80% 节点，引爆全额护盾轰杀全场。',
      ],
      builds: [
        '🛡️ 堡垒爆盾流：主抓叠盾、护盾翻倍、反刺与护盾猛击，兼顾极致生存与一击必杀。',
        '🔫 浮游炮台流：优先抓部署炮台与炮台齐射牌，每回合白嫖成吨自动火力。',
      ],
    },
    vela: {
      coreLoop: '核心循环：把侵蚀精准维持在 40%–75% 黄金压差区，触发声呐回响追击与二重鱼雷。',
      mechanics: [
        '黄金压差区（40%–75%）：开局遗物直接定位 40%；在此区间出攻击牌额外 +4 追伤且首张抽 1 牌。',
        '高费二重回响：每回合首张 ≥2 费攻击牌会追加 6 点穿甲回响弹幕。',
        '节点闭环：0% 节点直接推到 40%，80% 节点回抽 -25% 把你拉回黄金区间！',
      ],
      builds: [
        '🌸 压差窗口连射流：把侵蚀稳在 45%–60% 区间，铺满易伤再打多段连射吃满追伤。',
        '🚀 高费鱼雷回响流：搭配回电牌与 2 费鱼雷/狙击牌，每回合稳定白嫖穿甲弹幕。',
      ],
    },
    auris: {
      coreLoop: '核心循环：3 颗量子骰 + 2 次重投 + 0⇄95% 相位反转，一回合多次横跳刷爆全节点。',
      mechanics: [
        '相位反转：把侵蚀度镜像翻转（0% ⇄ 95%），一张牌就能横跨 50% 与 80% 两条刻度线。',
        '三骰重投引擎：自带 3 颗量子骰与 2 次重投，几乎每回合都能按需摇出回电/抽牌/反转。',
        '规则斩杀：高血量压低后，用斩杀线卡牌直接抹杀残血精英与 BOSS。',
      ],
      builds: [
        '🌀 相位横跳斩杀流：主抓相位反转、净化与斩杀牌，单回合 0% → 95% → 0% 狂刷节点并跳过 BOSS 狂暴。',
        '🎲 量子骰引擎流：抓刷新骰子、齐发所有骰子与按投骰数增伤的核心牌。',
      ],
    },
    nyx: {
      coreLoop: '核心循环：主动撞破 100% 触发「阴阳反噬炉」，用 -5 HP 换盾、AOE 与全节点瞬间重置！',
      mechanics: [
        '阴阳反噬炉：别人怕 100% 炸炉，你靠它吃饭！撞破 100% 仅损 5 HP，反得 10 盾 + 全体 12 伤 + 全部 3 节点立刻重置。',
        '纯阳/太阴双骰：纯阳骰大幅归元回血护盾，太阴骰激进蓄阴直冲 100% 引爆反噬炉。',
        '太极印续航：初始遗物在每次引爆反噬炉时再补 6 盾 + 抽 1 牌，形成永动循环。',
      ],
      builds: [
        '☯️ 主动炸炉循环流：抓高蓄阴牌反复冲破 100%，无限重置 0% / 50% / 80% 三个免费节点。',
        '⚪ 乾坤归元守势流：靠纯阳归元、白莲净界与相位反转稳住血线，在守势与斩杀间自由切换。',
      ],
    },
  };

  function loadBriefingSeenMap() {
    try {
      const raw = window.localStorage?.getItem(BRIEFING_SEEN_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function markBriefingSeen(charId, seen) {
    try {
      const map = loadBriefingSeenMap();
      if (seen) map[charId] = true;
      else delete map[charId];
      window.localStorage?.setItem(BRIEFING_SEEN_KEY, JSON.stringify(map));
    } catch { /* ignore */ }
  }

  function openCharacterBriefing(charId, onConfirm = null) {
    const def = Characters?.resolveCharacterDef?.(charId) || getActiveCharDef();
    const guide = CHARACTER_GUIDES[def.id] || CHARACTER_GUIDES.noah;
    briefingCharId = def.id;
    pendingBriefingConfirm = onConfirm;
    $('briefing-kicker').textContent = onConfirm
      ? `📖 出征前战术简报 · ${def.codename}`
      : `📖 干员机制与构筑指南 · ${def.codename}`;
    $('briefing-title').textContent = `${def.title} · ${def.name}（${def.difficultyLabel}）`;
    const svgHtml = CharSvg?.getCharacterRigSvg ? CharSvg.getCharacterRigSvg(def.id, 'brief') : '';
    $('briefing-hero').innerHTML = `
      <div class="briefing-hero-svg">${svgHtml}</div>
      <div class="briefing-hero-text">
        <p class="briefing-core-loop">${guide.coreLoop}</p>
        <p class="briefing-summary">初始属性：❤️ ${def.maxHp} HP ｜ 🎲 ${def.diceIds.length} 颗专属骰（每回合 ${def.rerollsPerTurn} 重投）｜ ${def.passive.icon} 被动【${def.passive.name}】：${def.passive.desc}</p>
      </div>
    `;
    $('briefing-sections').innerHTML = `
      <div class="briefing-box">
        <h3>⚙️ 基础技能机制</h3>
        <ul class="briefing-list">${guide.mechanics.map((m) => `<li>${m}</li>`).join('')}</ul>
      </div>
      <div class="briefing-box">
        <h3>🃏 推荐构筑流派</h3>
        <ul class="briefing-list">${guide.builds.map((b) => `<li>${b}</li>`).join('')}</ul>
      </div>
    `;
    const skipWrap = $('briefing-skip-wrap');
    const skipCb = $('briefing-skip-checkbox');
    if (skipWrap) skipWrap.hidden = !onConfirm;
    if (skipCb) skipCb.checked = Boolean(loadBriefingSeenMap()[def.id]);
    $('briefing-confirm-btn').innerHTML = onConfirm
      ? '<strong>⚓ 明白了 · 立刻出征</strong>'
      : '<strong>✓ 我知道了</strong>';
    $('char-briefing-modal').hidden = false;
  }

  function launchWithOptionalBriefing(charId, options = {}) {
    const seenMap = loadBriefingSeenMap();
    if (!seenMap[charId]) {
      openCharacterBriefing(charId, () => launchRunWithCharacter(charId, options));
    } else {
      launchRunWithCharacter(charId, options);
    }
  }

  $('lobby-dev-trigger')?.addEventListener('click', () => {
    devClickCount += 1;
    clearTimeout(devClickTimer);
    devClickTimer = setTimeout(() => { devClickCount = 0; }, 2200);
    if (devClickCount >= 5) {
      devClickCount = 0;
      devUnlockMode = !devUnlockMode;
      if (!devUnlockMode) Characters?.setUnlockAllPreview?.(false);
      audio?.playUiClick?.();
      renderCharacterLobby();
    }
  });
  $('char-unlock-all-toggle')?.addEventListener('change', (e) => {
    if (!devUnlockMode) return;
    Characters?.setUnlockAllPreview?.(e.target.checked);
    renderCharacterLobby();
  });
  $('char-guide-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    openCharacterBriefing(selectedCharId, null);
  });
  $('briefing-close-btn')?.addEventListener('click', () => {
    pendingBriefingConfirm = null;
    $('char-briefing-modal').hidden = true;
  });
  $('briefing-confirm-btn')?.addEventListener('click', () => {
    const skipCb = $('briefing-skip-checkbox');
    if (pendingBriefingConfirm && skipCb) {
      markBriefingSeen(briefingCharId, skipCb.checked);
    }
    const cb = pendingBriefingConfirm;
    pendingBriefingConfirm = null;
    $('char-briefing-modal').hidden = true;
    if (typeof cb === 'function') cb();
  });
  $('char-launch-btn')?.addEventListener('click', () => {
    audio?.unlock?.();
    bgm?.start?.();
    launchWithOptionalBriefing(selectedCharId);
  });

  $('new-run-btn').addEventListener('click', startNewRun);
  $('end-restart-btn').addEventListener('click', startNewRun);
  $('end-archive-btn')?.addEventListener('click', () => openArchiveModal('endings'));
  $('archive-btn')?.addEventListener('click', () => openArchiveModal('endings'));
  $('lobby-archive-btn')?.addEventListener('click', () => openArchiveModal('endings'));
  $('archive-close-btn')?.addEventListener('click', () => { $('archive-modal').hidden = true; });
  $('decree-btn')?.addEventListener('click', () => openDecreeModal({ mode: 'inspect' }));
  $('decree-close-btn')?.addEventListener('click', closeDecreeModal);
  $('decree-ack-btn')?.addEventListener('click', closeDecreeModal);
  $('radio-close-btn')?.addEventListener('click', closeRadioModal);
  $('archive-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-archive-tab]');
    if (!btn) return;
    currentArchiveTab = btn.dataset.archiveTab;
    renderArchiveModal();
  });

  // ===== V8.5 Narrative UI Controllers (Decrees, Sonar Radio, Archive Wall, Final Decision) =====
  function tryUnlockBlackBox(act) {
    if (!Narrative?.unlockNextBlackBox || !run) return null;
    const res = Narrative.unlockNextBlackBox(run, narrativeArchive, { act, dataApi: NarrativeData });
    run = res.run;
    narrativeArchive = res.archive;
    if (res.unlockedLog) pendingRadioLog = res.unlockedLog;
    return res.unlockedLog;
  }

  let decreeFxTimer = null;
  function playDecreeOutcomeVfx(outcome, decreeName, detailText = '') {
    const overlay = $('decree-fx-overlay');
    const card = $('decree-fx-card');
    if (!overlay || !card) return;
    const isDefied = outcome === 'defied';
    card.className = `decree-fx-card${isDefied ? ' is-defied' : ''}`;
    $('decree-fx-seal').textContent = isDefied ? '🩸' : '✨';
    $('decree-fx-kicker').textContent = isDefied ? '⚠️ 违抗深海敕令 · 永久诅咒烙印' : '✨ 深海敕令已折断 · 高额赏赐';
    $('decree-fx-title').textContent = `【${decreeName || '深海敕令'}】`;
    $('decree-fx-detail').textContent = detailText;
    overlay.hidden = false;
    overlay.style.animation = 'none';
    card.style.animation = 'none';
    void overlay.offsetWidth;
    overlay.style.animation = '';
    card.style.animation = '';
    const stageEl = $('battle-stage');
    if (stageEl) {
      const cx = stageEl.clientWidth / 2;
      const cy = stageEl.clientHeight / 2;
      if (isDefied) {
        triggerEdgeFlash('red');
        $('deck-app')?.classList.remove('heavy-shaking');
        void $('deck-app')?.offsetWidth;
        $('deck-app')?.classList.add('heavy-shaking');
        activeRings.push({ x: cx, y: cy, r: 16, maxR: 280, color: '#fb7185', alpha: 0.95, decay: 0.015, width: 7 });
        spawnSparks(cx, cy, '#fb7185', 42, 1.4);
        audio?.playBacklash?.() || audio?.playHit?.();
      } else {
        activeRings.push({ x: cx, y: cy, r: 18, maxR: 260, color: '#ffd166', alpha: 0.96, decay: 0.016, width: 6 });
        activeRings.push({ x: cx, y: cy, r: 10, maxR: 180, color: '#38bdf8', alpha: 0.9, decay: 0.02, width: 4 });
        spawnSparks(cx, cy, '#ffd166', 44, 1.35);
        audio?.playUpgrade?.();
      }
    }
    if (decreeFxTimer) clearTimeout(decreeFxTimer);
    decreeFxTimer = setTimeout(() => { overlay.hidden = true; }, 2250);
  }

  function renderCurseBar() {
    const bar = $('curse-bar');
    if (!bar) return;
    const curses = run?.narrative?.activeCurses || [];
    const boons = run?.narrative?.boons || {};
    const chips = [];
    for (const cId of curses) {
      const def = NarrativeData?.getDecreeCurseDef?.(cId);
      if (!def) continue;
      chips.push(`<span class="curse-pill" title="${def.desc}">${def.icon} 诅咒·${def.name}</span>`);
    }
    if (boons.maxPowerDelta > 0) {
      chips.push(`<span class="boon-pill" title="敕令永久赐福：每回合最大电力上限 +${boons.maxPowerDelta}">⚡ 敕令赐福 电力+${boons.maxPowerDelta}</span>`);
    }
    if (boons.drawPerTurnDelta > 0) {
      chips.push(`<span class="boon-pill" title="敕令永久赐福：每回合抽牌 +${boons.drawPerTurnDelta}">🃏 敕令赐福 抽牌+${boons.drawPerTurnDelta}</span>`);
    }
    bar.hidden = chips.length === 0;
    bar.innerHTML = chips.join('');
  }

  function renderDecreeHud() {
    const btn = $('decree-btn');
    const txt = $('decree-hud-text');
    if (!btn || !txt) return;
    const active = run?.narrative?.activeDecree;
    if (!active || active.status !== 'active') {
      btn.hidden = true;
      btn.classList.remove('is-urgent');
      return;
    }
    const def = NarrativeData?.getDecreeDef?.(active.id);
    btn.hidden = false;
    txt.textContent = `${def?.name || '深海命令'} (${active.progress}/${active.targetValue} · 剩${active.battlesLeft}战)`;
    btn.classList.toggle('is-urgent', active.battlesLeft <= 1);
  }

  function closeDecreeModal() {
    $('decree-modal').hidden = true;
    $('decree-modal')?.querySelector('.decree-panel')?.classList?.remove('is-drafting');
    const draftGrid = $('decree-draft-grid');
    if (draftGrid) draftGrid.hidden = true;
    const frame = $('decree-card-frame');
    if (frame) frame.hidden = false;
    const closeBtn = $('decree-close-btn');
    if (closeBtn) closeBtn.hidden = false;
    const cb = decreeModalOnClose;
    decreeModalOnClose = null;
    if (typeof cb === 'function') cb();
  }

  function offerActDecreeDraft(onDone) {
    if (Narrative?.drawActDecreeChoices) {
      const dRes = Narrative.drawActDecreeChoices(run, 2, getRunRng(), NarrativeData);
      if (dRes.ok && dRes.choices.length >= 2) {
        run = dRes.run;
        openDecreeDraftModal(dRes.choices, onDone);
        return;
      }
      if (dRes.ok && dRes.choices.length === 1 && Narrative.acceptActDecree) {
        const aRes = Narrative.acceptActDecree(run, dRes.choices[0].id, NarrativeData);
        if (aRes.ok) {
          run = aRes.run;
          updateRunHud();
          persistActiveRun();
          openDecreeModal({ mode: 'new', onClose: onDone });
          return;
        }
      }
    } else if (Narrative?.drawActDecree) {
      const dRes = Narrative.drawActDecree(run, getRunRng(), NarrativeData);
      if (dRes.ok) {
        run = dRes.run;
        updateRunHud();
        persistActiveRun();
        openDecreeModal({ mode: 'new', onClose: onDone });
        return;
      }
    }
    if (typeof onDone === 'function') onDone();
  }

  function openDecreeDraftModal(choices, onDone = null) {
    decreeModalOnClose = onDone;
    const panel = $('decree-modal')?.querySelector('.decree-panel');
    const frame = $('decree-card-frame');
    const draftGrid = $('decree-draft-grid');
    const sacSection = $('decree-sacrifice-section');
    const cleanseSection = $('decree-cleanse-section');
    const closeBtn = $('decree-close-btn');
    if (!draftGrid || !choices?.length) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    panel?.classList?.add('is-drafting');
    if (frame) frame.hidden = true;
    if (sacSection) sacSection.hidden = true;
    if (cleanseSection) cleanseSection.hidden = true;
    if (closeBtn) closeBtn.hidden = true;
    $('decree-ack-btn').hidden = true;

    const actMeta = Run.ACTS.find((a) => a.act === run.act) || Run.ACTS[0];
    $('decree-modal-kicker').textContent = `📜 第 ${run.act} 海域 · ${actMeta.name} · 限时深海毒誓（2 选 1 签署）`;
    $('decree-modal-title').textContent = '选择本海域你要承接的深海敕令';

    draftGrid.replaceChildren();
    draftGrid.hidden = false;
    for (const def of choices) {
      const tier = def.tier || 'bronze';
      const tierMeta = NarrativeData?.DECREE_TIERS?.[tier] || { badge: '青铜', color: '#cd8c52' };
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `decree-draft-card tier-${tier}`;
      card.innerHTML = `
        <div class="decree-card-top">
          <div class="decree-card-id">
            <div class="decree-card-icon">${def.icon}</div>
            <div>
              <h2 class="decree-card-name">${def.name}<span class="decree-tier-badge" style="color:${tierMeta.color}">${tierMeta.badge}</span></h2>
              <p class="decree-card-flavor">「${def.flavor}」</p>
            </div>
          </div>
          <span class="decree-deadline-badge">⏳ 限时 ${def.deadlineBattles} 战</span>
        </div>
        <p class="decree-desc-line">目标：${def.desc}</p>
        <div class="decree-outcomes">
          <div class="decree-outcome-box reward"><strong>✨ 折断奖励</strong>${def.rewardDesc}</div>
          <div class="decree-outcome-box penalty"><strong>🩸 违抗代价</strong>${def.penaltyDesc}</div>
        </div>
        <div class="decree-draft-cta">⚓ 签署此敕令 · 开启潜航</div>
      `;
      card.addEventListener('click', () => {
        const aRes = Narrative.acceptActDecree(run, def.id, NarrativeData);
        if (!aRes.ok) return;
        run = aRes.run;
        audio?.playUpgrade?.();
        updateRunHud();
        persistActiveRun();
        showPhaseBanner(`📜 已签署【${def.name}】· 限时 ${def.deadlineBattles} 战！`, tier === 'crimson' ? 'abyss' : 'purify');
        closeDecreeModal();
      });
      draftGrid.appendChild(card);
    }
    $('decree-modal').hidden = false;
  }

  function openDecreeModal({ mode = 'inspect', event = null, onClose = null } = {}) {
    decreeModalOnClose = onClose;
    $('decree-modal')?.querySelector('.decree-panel')?.classList?.remove('is-drafting');
    const draftGrid = $('decree-draft-grid');
    if (draftGrid) draftGrid.hidden = true;
    const closeBtn = $('decree-close-btn');
    if (closeBtn) closeBtn.hidden = false;
    const active = run?.narrative?.activeDecree;
    const decreeId = event?.decreeId || active?.id;
    const def = decreeId ? NarrativeData?.getDecreeDef?.(decreeId) : null;
    const frame = $('decree-card-frame');
    if (frame) frame.hidden = false;
    const sacSection = $('decree-sacrifice-section');
    const sacGrid = $('decree-sacrifice-grid');
    const cleanseSection = $('decree-cleanse-section');
    const cleanseGrid = $('decree-cleanse-grid');
    if (!def || !frame) {
      closeDecreeModal();
      return;
    }
    const isSnapped = event?.type === 'snapped';
    const isDefied = event?.type === 'defied';
    const awaitingCleanse = Boolean(run?.narrative?.pendingCleanseDecree) && (run?.narrative?.activeCurses?.length > 0);
    const tierMeta = NarrativeData?.DECREE_TIERS?.[def.tier || 'bronze'] || { badge: '青铜', color: '#cd8c52' };
    const progress = event ? event.progress : (active?.progress ?? 0);
    const targetValue = event ? event.targetValue : (active?.targetValue ?? def.targetValue);
    const battlesLeft = event ? event.battlesLeft : (active?.battlesLeft ?? def.deadlineBattles);
    const pct = Math.min(100, Math.round((progress / Math.max(1, targetValue)) * 100));

    $('decree-modal-kicker').textContent = isSnapped
      ? '✨ 深海命令折断 · 指挥部高额奖赏'
      : isDefied
        ? '⚠️ 深海命令违抗 · 永久深渊诅咒烙印'
        : mode === 'new'
          ? `📜 第 ${run.act} 海域开场 · 限时深海命令颁布`
          : `📜 当前海域执行中 · 限时深海命令`;
    $('decree-modal-title').textContent = isSnapped
      ? `【${def.name}】已折断！`
      : isDefied
        ? `【${def.name}】已违抗！`
        : def.name;
    $('decree-ack-btn').hidden = awaitingCleanse;
    $('decree-ack-btn').innerHTML = mode === 'new'
      ? '<strong>⚓ 接领命令 · 展开海图</strong>'
      : '<strong>确认返回</strong>';

    frame.className = `decree-card-frame${isSnapped ? ' is-snapped' : ''}${isDefied ? ' is-defied' : ''}`;
    frame.innerHTML = `
      <div class="decree-card-top">
        <div class="decree-card-id">
          <div class="decree-card-icon">${def.icon}</div>
          <div>
            <h2 class="decree-card-name">${def.name}<span class="decree-tier-badge" style="color:${tierMeta.color}">${tierMeta.badge}</span></h2>
            <p class="decree-card-flavor">「${def.flavor}」</p>
          </div>
        </div>
        <span class="decree-deadline-badge${isSnapped ? ' is-done' : ''}">
          ${isSnapped ? '✓ 已折断' : isDefied ? '✕ 已违抗' : `⏳ 剩余 ${battlesLeft} 战`}
        </span>
      </div>
      <p class="decree-desc-line">目标：${def.desc}（进度 ${progress} / ${targetValue}）</p>
      <div class="decree-progress-track"><div class="decree-progress-fill" style="width:${pct}%"></div></div>
      <div class="decree-outcomes">
        <div class="decree-outcome-box reward"><strong>✨ 折断奖励</strong>${def.rewardDesc}</div>
        <div class="decree-outcome-box penalty"><strong>🩸 违抗惩罚</strong>${def.penaltyDesc}</div>
      </div>
    `;

    const canSacrifice = !isSnapped && !isDefied && active?.status === 'active'
      && def.objectiveType === 'sacrifice_rare_card' && run.deck.length > 5;
    sacSection.hidden = !canSacrifice;
    sacGrid.replaceChildren();
    if (canSacrifice) {
      const rareCards = run.deck.filter((inst) => Cards.getCardDef(inst.id, inst.upgraded)?.rarity === 'rare');
      const hintEl = $('decree-sacrifice-hint');
      if (rareCards.length === 0) {
        if (hintEl) hintEl.textContent = '⚠️ 当前牌组尚未持有稀有卡牌，请先通过战斗奖励或黑市获取稀有牌后再来献祭。';
      } else {
        if (hintEl) hintEl.textContent = '🔥 点击下方一张稀有卡牌执行献祭，立即折断当前法令并领取奖励（牌组须大于 5 张）：';
        for (const inst of rareCards) {
          const cDef = resolveCardInst(inst);
          if (!cDef) continue;
          const el = createCardElement(inst, cDef, { playable: true });
          el.addEventListener('click', () => {
            const sRes = Narrative.sacrificeCardForDecree(run, inst.uid, {
              cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData, deferRewardOnCleanseOption: true,
            });
            if (!sRes.ok) return;
            run = sRes.run;
            audio?.playUpgrade?.();
            if (sRes.decreeEvent?.type === 'snapped') {
              narrativeArchive = Narrative.recordDecreeArchiveStat(narrativeArchive, 'snapped', undefined, NarrativeData).archive;
              if (sRes.decreeEvent.reward?.blackBoxSignal) tryUnlockBlackBox(run.act);
              playDecreeOutcomeVfx('snapped', def.name, sRes.decreeEvent.awaitingCleanseChoice ? '可选择净化 1 条永久诅咒或领取奖励！' : def.rewardDesc);
            }
            updateRunHud();
            openDecreeModal({ mode: 'inspect', event: sRes.decreeEvent, onClose: decreeModalOnClose });
          });
          sacGrid.appendChild(el);
        }
      }
    }

    if (cleanseSection && cleanseGrid) {
      cleanseSection.hidden = !awaitingCleanse;
      cleanseGrid.replaceChildren();
      if (awaitingCleanse) {
        for (const cId of run.narrative.activeCurses) {
          const cDef = NarrativeData?.getDecreeCurseDef?.(cId);
          if (!cDef) continue;
          const cBtn = document.createElement('button');
          cBtn.type = 'button';
          cBtn.className = 'decree-cleanse-card';
          cBtn.innerHTML = `<strong>💠 净化【${cDef.icon} ${cDef.name}】</strong><small>${cDef.desc}</small>`;
          cBtn.addEventListener('click', () => {
            const res = Narrative.resolvePendingCleanseChoice(run, { mode: 'cleanse', curseId: cId }, {
              cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData,
            });
            if (!res.ok) return;
            run = res.run;
            audio?.playUpgrade?.();
            showPhaseBanner(`💠 永久诅咒【${cDef.name}】已被彻底净化！`, 'purify');
            updateRunHud();
            closeDecreeModal();
          });
          cleanseGrid.appendChild(cBtn);
        }
        const claimBtn = $('decree-claim-reward-btn');
        if (claimBtn) {
          claimBtn.onclick = () => {
            const res = Narrative.resolvePendingCleanseChoice(run, { mode: 'reward' }, {
              cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData,
            });
            if (!res.ok) return;
            run = res.run;
            audio?.playUpgrade?.();
            showPhaseBanner(`🎁 已领取【${def.name}】全额折断奖励！`, 'purify');
            updateRunHud();
            closeDecreeModal();
          };
        }
      }
    }
    $('decree-modal').hidden = false;
  }

  function closeRadioModal() {
    $('radio-modal').hidden = true;
    const cb = radioModalOnClose;
    radioModalOnClose = null;
    if (typeof cb === 'function') cb();
  }

  function openRadioModal(log, onClose = null) {
    if (!log) {
      if (typeof onClose === 'function') onClose();
      return;
    }
    radioModalOnClose = onClose;
    $('radio-kicker').textContent = `📻 深海声呐电台 · 打捞到加密黑匣子 ${log.code}`;
    $('radio-title').textContent = `${log.code} · ${log.title}`;
    $('radio-meta').innerHTML = `
      <span class="radio-chip">📍 ${log.depth}</span>
      <span class="radio-chip">🎙️ ${log.speaker}</span>
      <span class="radio-chip">📡 ${log.frequency}</span>
    `;
    $('radio-transcript').innerHTML = (log.transcript || []).map((line) => `<p>${line}</p>`).join('');
    $('radio-modal').hidden = false;
  }

  function openArchiveModal(tab = 'endings') {
    currentArchiveTab = tab;
    narrativeArchive = Narrative?.loadNarrativeArchive?.(undefined, NarrativeData) || narrativeArchive;
    renderArchiveModal();
    $('archive-modal').hidden = false;
  }

  function renderArchiveModal() {
    const archive = narrativeArchive || Narrative?.getDefaultArchive?.() || {
      unlockedBlackBoxIds: [], unlockedEndings: {}, totalSnapped: 0, totalDefied: 0,
    };
    const endingCount = Object.keys(archive.unlockedEndings || {}).length;
    const boxCount = (archive.unlockedBlackBoxIds || []).length;
    $('archive-stat-pill').textContent = `结局 ${endingCount}/4 · 黑匣 ${boxCount}/6 · 折断 ${archive.totalSnapped || 0} / 违抗 ${archive.totalDefied || 0}`;
    document.querySelectorAll('#archive-tabs [data-archive-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.archiveTab === currentArchiveTab);
    });
    const host = $('archive-content');
    if (currentArchiveTab === 'endings') {
      const order = NarrativeData?.ENDING_ORDER || ['truth_return', 'abyss_assimilation', 'machine_ascension', 'silent_vigil'];
      host.innerHTML = `<div class="archive-grid">${order.map((id) => {
        const def = NarrativeData?.getEndingDef?.(id);
        if (!def) return '';
        const rec = archive.unlockedEndings?.[id];
        const unlocked = Boolean(rec && rec.count > 0);
        const charName = rec?.lastCharacterId ? (Characters?.getCharacterDef?.(rec.lastCharacterId)?.name || rec.lastCharacterId) : '';
        return `
          <article class="archive-card ${unlocked ? 'unlocked' : 'locked'}" style="--ending-accent:${def.accent}">
            <div class="archive-card-head">
              <div class="archive-card-title">
                <div class="archive-card-icon">${unlocked ? def.icon : '🔒'}</div>
                <div>
                  <span class="archive-card-code">${def.code}</span>
                  <h3>${unlocked ? def.name : '未解密结局'}</h3>
                </div>
              </div>
              <span class="radio-chip">${unlocked ? `已达成 ×${rec.count}` : '未解锁'}${rec?.trueClear ? '<span class="true-ending-badge">👑 真结局</span>' : ''}</span>
            </div>
            ${unlocked
              ? `<p>${def.subtitle}</p><p class="archive-quote">「${def.quote}」</p><p class="decision-reason">最近通关干员：${charName || '未知'}</p>`
              : `<p>条件线索：${def.unlockConditionHint}</p>`}
          </article>
        `;
      }).join('')}</div>`;
    } else {
      const logs = NarrativeData?.BLACK_BOX_LOGS || [];
      host.innerHTML = `<div class="archive-grid">${logs.map((log) => {
        const unlocked = (archive.unlockedBlackBoxIds || []).includes(log.id);
        return `
          <article class="archive-card ${unlocked ? 'unlocked' : 'locked'}" style="--ending-accent:#38bdf8">
            <div class="archive-card-head">
              <div class="archive-card-title">
                <div class="archive-card-icon">${unlocked ? '📻' : '🔒'}</div>
                <div>
                  <span class="archive-card-code">${log.code} · ${log.frequency}</span>
                  <h3>${unlocked ? log.title : '加密声呐信号'}</h3>
                </div>
              </div>
              <span class="radio-chip">第 ${log.act} 海域</span>
            </div>
            ${unlocked
              ? `<p>${log.summary}</p><p class="decision-reason">${log.speaker} · ${log.depth}</p>${log.transcript.map((p) => `<p>${p}</p>`).join('')}`
              : `<p>打捞线索：${log.unlockHint}</p>`}
          </article>
        `;
      }).join('')}</div>`;
    }
  }

  function openFinalDecisionModal() {
    const choices = Narrative.getFinalDecisionChoices(run, narrativeArchive, NarrativeData);
    const grid = $('decision-grid');
    grid.replaceChildren();
    for (const item of choices) {
      const def = item.ending;
      const card = document.createElement('div');
      card.className = `decision-card${item.unlocked ? '' : ' is-locked'}`;
      card.style.setProperty('--ending-accent', def.accent || '#38bdf8');
      card.innerHTML = `
        <div>
          <div class="decision-card-head">
            <strong>${def.icon} ${def.choiceLabel || def.name}</strong>
            <span class="decision-tag">${item.recommended ? '★ 推荐命运' : item.unlocked ? '已解锁' : '🔒 未满足'}</span>
          </div>
          <p>${def.choiceHint || def.subtitle}</p>
          <p class="decision-reason">${item.unlocked ? (def.hiddenBossFlavor || def.subtitle) : `解锁条件：${item.reason}`}</p>
        </div>
        <div class="decision-card-actions">
          <button type="button" class="decision-action-btn finish-btn" ${item.unlocked ? '' : 'disabled'}>✓ 达成常规结局</button>
          <button type="button" class="decision-action-btn rift rift-btn" ${item.unlocked ? '' : 'disabled'}>🕳️ 潜入终局裂隙（隐藏第6海域）</button>
        </div>
      `;
      if (item.unlocked) {
        card.querySelector('.finish-btn').addEventListener('click', () => {
          const resolved = Narrative.resolveEnding(run, item.id, narrativeArchive, NarrativeData);
          run = resolved.run;
          const charDef = getActiveCharDef();
          narrativeArchive = Narrative.recordUnlockedEnding(
            narrativeArchive,
            resolved.endingId,
            { characterId: charDef.id, trueClear: false },
            undefined,
            NarrativeData,
          ).archive;
          $('decision-modal').hidden = true;
          showEndingVictoryModal(resolved.ending, { trueClear: false });
        });
        card.querySelector('.rift-btn').addEventListener('click', () => {
          const resolved = Narrative.resolveEnding(run, item.id, narrativeArchive, NarrativeData);
          run = resolved.run;
          if (Narrative?.settleUnfinishedDecreeOnActEnd) {
            run = Narrative.settleUnfinishedDecreeOnActEnd(run, {
              cardsApi: Cards, relicsApi: Relics, dataApi: NarrativeData,
            }).run;
          }
          run = Run.enterHiddenAct(run, resolved.endingId, getRunRng());
          $('decision-modal').hidden = true;
          updateRunHud();
          showPhaseBanner(`🕳️ 终局裂隙开启 · 迎战【${def.hiddenBossTitle || '原初奇点 · ABYSS-Ω'}】！`, 'abyss');
          offerActDecreeDraft(() => openMapModal({ peekMode: false }));
        });
      }
      grid.appendChild(card);
    }
    $('decision-modal').hidden = false;
  }

  function showEndingVictoryModal(ending, { trueClear = false } = {}) {
    finalizeEndedRun({ victory: true, trueClear, ending });
    const charDef = getActiveCharDef();
    $('end-emblem').textContent = trueClear ? '👑' : (ending.icon || '🏆');
    const kicker = $('end-kicker');
    if (kicker) {
      kicker.hidden = false;
      kicker.textContent = trueClear
        ? `👑 TRUE ENDING · ${ending.code} · ${charDef.title} ${charDef.name} — 终局裂隙全征服`
        : `${ending.code} · ${charDef.title} ${charDef.name} — 五大海域全征服`;
    }
    $('end-title').textContent = trueClear ? `${ending.name} · 真结局` : ending.name;
    $('end-sub').textContent = `牌组 ${run.deck.length} 张 · 遗物 ${run.relicIds?.length || 0} 件 · 残骸 ⚙️ ${run.wreckage} · 命令折断 ${run.narrative?.snappedCount || 0} / 违抗 ${run.narrative?.defiedCount || 0}${pendingVictoryUnlockNote}`;
    const box = $('end-epilogue-box');
    if (box) {
      box.hidden = false;
      box.style.setProperty('--ending-accent', ending.accent || '#38bdf8');
      const paras = (trueClear && ending.trueEpilogue?.length) ? ending.trueEpilogue : (ending.epilogue || []);
      box.innerHTML = `${paras.map((p) => `<p>${p}</p>`).join('')}<p class="end-epilogue-quote">「${ending.quote || ''}」</p>`;
    }
    $('end-modal').hidden = false;
  }

  $('bgm-toggle').addEventListener('click', () => {
    bgm?.toggleEnabled?.();
    $('bgm-toggle').textContent = bgm?.isEnabled?.() ? '🎵 音乐' : '🔇 音乐';
  });
  $('sfx-toggle').addEventListener('click', () => {
    audio?.toggleMute?.();
    $('sfx-toggle').textContent = audio?.isMuted?.() ? '🔇 音效' : '🔊 音效';
  });

  // V8.6 Mid-Run Resume, Daily Seed, 3-Step Tutorial & Share Card Listeners
  $('resume-run-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    resumeSavedRun();
  });
  $('discard-run-btn')?.addEventListener('click', () => {
    clearPersistedRun();
    audio?.playUiClick?.();
    renderCharacterLobby();
  });
  $('daily-launch-btn')?.addEventListener('click', () => {
    const spec = SeedMod?.getDailyChallengeSpec?.();
    audio?.playUiClick?.();
    launchWithOptionalBriefing(selectedCharId, {
      mode: 'daily',
      seed: spec?.seedId,
      dailyDateKey: spec?.dateKey,
    });
  });
  $('tutorial-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    if (battle && battle.phase === 'player') {
      showTutorialStep(1);
    } else {
      showPhaseBanner('💡 提示：进入战斗后点击「❓ 引导」可随时重温反应堆控压 3 步教学！', 'purify');
    }
  });
  $('speed-toggle')?.addEventListener('click', () => {
    combatSpeed = combatSpeed === 1 ? 2 : 1;
    try { window.localStorage?.setItem(COMBAT_SPEED_STORAGE_KEY, String(combatSpeed)); } catch { /* ignore */ }
    syncSpeedToggleBtn();
    audio?.playUiClick?.();
    showPhaseBanner(combatSpeed === 2 ? '⏩ 已切换为 2× 快速演出' : '⏩ 已切换为 1× 原速演出', 'purify');
  });
  $('exp-novice-btn')?.addEventListener('click', () => {
    setPlayerExperience('novice');
    try { window.localStorage?.removeItem(TUTORIAL_STORAGE_KEY); } catch { /* ignore */ }
    $('experience-modal').hidden = true;
    audio?.playUiClick?.();
  });
  $('exp-veteran-btn')?.addEventListener('click', () => {
    setPlayerExperience('veteran');
    try { window.localStorage?.setItem(TUTORIAL_STORAGE_KEY, '1'); } catch { /* ignore */ }
    $('experience-modal').hidden = true;
    audio?.playUiClick?.();
  });
  $('tutorial-next-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    if (tutorialStep >= 5) finishTutorial(true);
    else showTutorialStep(tutorialStep + 1);
  });
  $('tutorial-skip-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    finishTutorial(true);
  });

  async function openShareCardModal() {
    if (!ShareCard?.renderShareCardDataUrl) return;
    const summary = lastEndSummary || buildCurrentEndSummary({ victory: false, trueClear: false });
    if (!summary) return;
    lastShareDataUrl = await ShareCard.renderShareCardDataUrl(summary);
    const img = $('share-card-img');
    if (img) img.src = lastShareDataUrl;
    $('share-card-modal').hidden = false;
  }
  $('end-share-btn')?.addEventListener('click', () => {
    audio?.playUiClick?.();
    openShareCardModal();
  });
  $('share-card-close-btn')?.addEventListener('click', () => {
    $('share-card-modal').hidden = true;
  });
  $('share-download-btn')?.addEventListener('click', () => {
    if (!lastShareDataUrl) return;
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = lastShareDataUrl;
    a.download = `ABYSS-07-战绩卡-${dateTag}.png`;
    a.click();
    audio?.playUpgrade?.();
  });
  $('share-copy-text-btn')?.addEventListener('click', async () => {
    const summary = lastEndSummary || buildCurrentEndSummary({ victory: false, trueClear: false });
    if (!summary || !ShareCard?.buildShareText) return;
    const text = ShareCard.buildShareText(summary);
    try {
      await navigator.clipboard.writeText(text);
      const btn = $('share-copy-text-btn');
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = '✓ 已复制战报文本！';
        setTimeout(() => { btn.textContent = orig; }, 1800);
      }
    } catch {
      window.prompt('请手动复制以下战报文本：', text);
    }
  });

  window.addEventListener('keydown', (e) => {
    const anyModalOpen = ['char-select-modal', 'char-briefing-modal', 'reward-modal', 'end-modal', 'map-modal', 'shop-modal', 'event-modal', 'rest-modal', 'codex-modal', 'decree-modal', 'radio-modal', 'archive-modal', 'decision-modal', 'share-card-modal']
      .some((id) => $(id) && !$(id).hidden);
    if (e.code === 'Space' && !anyModalOpen) {
      e.preventDefault();
      $('end-turn-btn').click();
    } else if (e.key === 'Escape') {
      if ($('char-briefing-modal') && !$('char-briefing-modal').hidden) {
        pendingBriefingConfirm = null;
        $('char-briefing-modal').hidden = true;
      } else if ($('share-card-modal') && !$('share-card-modal').hidden) $('share-card-modal').hidden = true;
      else if (!$('archive-modal').hidden) $('archive-modal').hidden = true;
      else if (!$('decree-modal').hidden && $('decree-close-btn') && !$('decree-close-btn').hidden) closeDecreeModal();
      else if (!$('radio-modal').hidden) closeRadioModal();
      else if (!$('codex-modal').hidden) $('codex-modal').hidden = true;
      else if (!$('map-modal').hidden && !$('map-close-btn').hidden) $('map-modal').hidden = true;
      else {
        selectedHandIdx = null;
        render();
      }
    }
  });

  function bootGame() {
    syncSpeedToggleBtn();
    fitVfxCanvas();
    startNewRun();
    if (!getPlayerExperience() && $('experience-modal')) {
      $('experience-modal').hidden = false;
    }
    renderVfxLoop();
    // Preload 3D map module during idle time so opening the chart has zero network wait
    const scheduleIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1400));
    scheduleIdle(() => loadMapScroll3DModule(), { timeout: 2500 });
  }
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', bootGame, { once: true });
  } else {
    bootGame();
  }
})();
