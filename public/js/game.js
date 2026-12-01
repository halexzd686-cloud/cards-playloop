(function () {
  'use strict';

  const Engine = globalThis.AbyssEngine;
  const Progression = globalThis.AbyssProgression;
  const Storage = globalThis.AbyssStorage;
  const Flow = globalThis.AbyssFlow;
  const AudioMod = globalThis.AbyssAudio;

  const {
    CORE_HP, CORE_RADIUS, DISTANCE_TO_SLOT, MAX_LEVEL, SPEED_OPTIONS, SONAR_PULSE,
    MODULES, moduleUpgradeCost, moduleRefundScrap, moduleStats, computeLoadoutStats,
    canPlaceModule, generateWave, getModuleBranches, needsBranchChoice, applyUpgrade,
  } = Engine;

  const { PHASES } = Flow;

  const percent = new Intl.NumberFormat('zh-CN', { style: 'percent' });
  const numFmt = new Intl.NumberFormat('zh-CN');
  const damageFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fullTurn = Math.PI * 2;
  const fixedStepMs = 1000 / 60;

  const moduleIcons = {
    armor: 'M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6Z M8 12l3 3 5-6',
    turret: 'M6 19h12 M8 19v-5h8v5 M12 5v4 M5 8l3 3 M19 8l-3 3 M12 11v3',
    sonar: 'M12 19v-4 M9 12a4 4 0 0 1 6 0 M6 9a8 8 0 0 1 12 0 M3 6a12 12 0 0 1 18 0',
  };

  const $ = (id) => document.getElementById(id);
  const game = document.querySelector('.game');
  const arena = document.querySelector('.arena');
  const core = document.querySelector('.core');
  const waveBanner = $('wave-banner');
  const threatLog = $('threat-log');
  const shakeWrap = $('shake-wrap');
  const fxLayer = document.querySelector('.fx-layer');
  const scene = $('scene').getContext('2d');
  const stageCanvas = $('three-stage');
  const combat = $('combat').getContext('2d');

  const enemySprites = {
    small: { file: 'jelly', width: 36, height: 36 },
    medium: { file: 'crab', width: 56, height: 50 },
    giant: { file: 'giant', width: 96, height: 96 },
  };
  for (const sprite of Object.values(enemySprites)) {
    sprite.image = new Image();
    sprite.image.src = `art/sprite/${sprite.file}.png`;
  }

  const particles = Array.from({ length: 20 }, () => ({
    x: Math.random(), y: Math.random(), radius: 1 + Math.random(), alpha: 0.15 + Math.random() * 0.25,
  }));

  const preview = document.createElement('div');
  preview.className = 'plate chip drag-preview';
  preview.hidden = true;
  document.body.append(preview);

  const flow = Flow.createFlowController({ initialPhase: PHASES.TITLE });
  const audio = AudioMod?.createAudioEngine
    ? AudioMod.createAudioEngine({ storage: globalThis.localStorage })
    : null;

  function renderMuteButton() {
    const btn = $('mute-btn');
    if (!btn) return;
    const muted = Boolean(audio?.isMuted());
    btn.textContent = muted ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(muted));
    btn.title = muted ? '音效已静音（点击开启）' : '音效已开启（点击静音）';
  }

  function renderChassisSvg(level, branch, color) {
    if (!level || level <= 1) return '';
    const stroke = branch ? (color || '#ffd166') : level >= 4 ? '#ffd166' : '#3fe0c4';
    let parts = '';
    // Lv.2+: Twin side stabilizer fins
    parts += `<path d="M5 32 L13 26 L13 54 L5 48 Z M79 32 L71 26 L71 54 L79 48 Z" fill="${stroke}26" stroke="${stroke}" stroke-width="1.3"/>`;
    if (level >= 3) {
      // Lv.3+: Top & bottom armor chevrons + inner technical ring
      parts += `<path d="M29 6 L42 1 L55 6 M29 74 L42 79 L55 74" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>`;
      parts += `<circle cx="42" cy="40" r="27" fill="none" stroke="${stroke}55" stroke-width="1.2" stroke-dasharray="6 4"/>`;
    }
    if (level >= 4) {
      // Lv.4+: Rotating segmented energy halo
      parts += `<circle class="chassis-spin" cx="42" cy="40" r="33" fill="none" stroke="${stroke}aa" stroke-width="1.6" stroke-dasharray="10 8"/>`;
    }
    if (level >= 5) {
      // Lv.5 & Lv.6: Pulsing high-energy outer aura ring
      parts += `<circle class="chassis-pulse" cx="42" cy="40" r="37" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="${branch ? '18 6' : '4 5'}"/>`;
    }
    return parts;
  }

  function branchArtSvg(branchId, className = 'slot-branch-art') {
    const svgStart = `<svg class="${className}" viewBox="0 0 64 64" aria-hidden="true">`;
    if (branchId === 'plasma') {
      // Triple-barrel high-speed cyan plasma gatling
      return `${svgStart}
        <defs>
          <radialGradient id="plCore" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e8ffff"/><stop offset="60%" stop-color="#38f0ff"/><stop offset="100%" stop-color="#0b4e66"/></radialGradient>
        </defs>
        <circle class="spin-slow" cx="32" cy="34" r="24" fill="none" stroke="#38f0ff66" stroke-width="1.5" stroke-dasharray="6 6"/>
        <rect x="20" y="6" width="5" height="26" rx="2" fill="#133d4f" stroke="#38f0ff" stroke-width="1.4"/>
        <rect x="29.5" y="3" width="5" height="29" rx="2" fill="#1b596e" stroke="#a6fbff" stroke-width="1.5"/>
        <rect x="39" y="6" width="5" height="26" rx="2" fill="#133d4f" stroke="#38f0ff" stroke-width="1.4"/>
        <path d="M16 26 L48 26 L52 42 L42 52 L22 52 L12 42 Z" fill="#0c2b3a" stroke="#38f0ff" stroke-width="1.8"/>
        <path d="M12 33 L18 33 M46 33 L52 33 M14 40 L20 40 M44 40 L50 40" stroke="#7ef6ff" stroke-width="2" stroke-linecap="round"/>
        <circle class="pulse-core" cx="32" cy="38" r="8.5" fill="url(#plCore)" stroke="#ffffff" stroke-width="1.2"/>
        <circle cx="22.5" cy="9" r="2" fill="#b4ffff"/><circle cx="32" cy="6" r="2.3" fill="#ffffff"/><circle cx="41.5" cy="9" r="2" fill="#b4ffff"/>
      </svg>`;
    }
    if (branchId === 'heavy') {
      // Massive broad-bore abyssal siege rail-cannon
      return `${svgStart}
        <defs>
          <radialGradient id="hvCore" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff4cc"/><stop offset="55%" stop-color="#ff7b3b"/><stop offset="100%" stop-color="#5e1b0a"/></radialGradient>
        </defs>
        <rect x="22" y="4" width="20" height="28" rx="3" fill="#2a1917" stroke="#ff7b3b" stroke-width="2"/>
        <rect x="27" y="4" width="10" height="24" rx="1.5" fill="#ff9e52" opacity="0.85"/>
        <path d="M12 24 L22 20 L42 20 L52 24 L56 44 L44 56 L20 56 L8 44 Z" fill="#1e1416" stroke="#ff7b3b" stroke-width="2.2"/>
        <path d="M14 30 L20 30 L20 46 L14 46 Z M44 30 L50 30 L50 46 L44 46 Z" fill="#3a201b" stroke="#ffb870" stroke-width="1.3"/>
        <circle class="pulse-core" cx="32" cy="39" r="9.5" fill="url(#hvCore)" stroke="#ffe0a3" stroke-width="1.6"/>
        <path d="M22 10 L42 10 M22 16 L42 16" stroke="#ffcf8c" stroke-width="1.6"/>
      </svg>`;
    }
    if (branchId === 'cryo') {
      // 6-point crystalline frost prism array
      return `${svgStart}
        <g class="spin-slow">
          <polygon points="32,4 38,22 56,18 44,32 56,46 38,42 32,60 26,42 8,46 20,32 8,18 26,22" fill="#10384e" stroke="#6ce8ff" stroke-width="1.8"/>
        </g>
        <polygon points="32,14 46,23 46,41 32,50 18,41 18,23" fill="#1a5875" stroke="#c8f8ff" stroke-width="1.8"/>
        <circle class="pulse-core" cx="32" cy="32" r="7.5" fill="#b8f7ff" stroke="#ffffff" stroke-width="1.5"/>
      </svg>`;
    }
    if (branchId === 'beacon') {
      // Golden orbital targeting radar array
      return `${svgStart}
        <circle cx="32" cy="32" r="24" fill="#1f1b10" stroke="#ffc857" stroke-width="1.8" stroke-dasharray="12 5"/>
        <g class="spin-slow">
          <path d="M32 6 L32 16 M32 48 L32 58 M6 32 L16 32 M48 32 L58 32" stroke="#ffe28a" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="32" cy="32" r="16" fill="none" stroke="#ffc857" stroke-width="1.6"/>
        </g>
        <polygon points="32,17 44,32 32,47 20,32" fill="#3b2d0c" stroke="#ffe28a" stroke-width="1.8"/>
        <circle class="pulse-core" cx="32" cy="32" r="6" fill="#fff0a8" stroke="#ff9900" stroke-width="1.6"/>
      </svg>`;
    }
    if (branchId === 'thorns') {
      // Spiked violet Tesla bulwark
      return `${svgStart}
        <polygon points="32,3 39,15 54,12 49,26 61,32 49,38 54,52 39,49 32,61 25,49 10,52 15,38 3,32 15,26 10,12 25,15" fill="#211438" stroke="#b47cff" stroke-width="1.8"/>
        <polygon points="32,15 47,23 47,41 32,49 17,41 17,23" fill="#321d54" stroke="#dec2ff" stroke-width="1.8"/>
        <path class="pulse-core" d="M26 24 L35 31 L29 33 L38 41" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    // nano: Emerald hex-cell bio-nano repair dome
    return `${svgStart}
      <circle class="spin-slow" cx="32" cy="32" r="25" fill="none" stroke="#4ef29b88" stroke-width="1.8" stroke-dasharray="9 6"/>
      <polygon points="32,9 51,20 51,44 32,55 13,44 13,20" fill="#0d2e22" stroke="#4ef29b" stroke-width="2"/>
      <circle class="pulse-core" cx="32" cy="32" r="12" fill="#17543c" stroke="#9cffc9" stroke-width="1.6"/>
      <path d="M32 24 V40 M24 32 H40" stroke="#d4ffea" stroke-width="3.6" stroke-linecap="round"/>
    </svg>`;
  }

  let state = Storage.createDefaultState();
  let stats = computeLoadoutStats(state.loadout, state.maxPower, CORE_HP);
  let hasExistingSave = false;
  let directions = [];
  let positions = [];
  let beams = [];
  let slotViews = [];
  let trayViews = new Map();

  const enemies = [];
  const projectiles = [];
  const shotEffects = [];
  const shockwaves = [];
  const enemyHits = new WeakMap();
  const flashTimers = new WeakMap();

  let pendingOffline = null;
  let selectedSlot = null;
  let branchListKey = null;
  let initialized = false;
  let resettingSave = false;
  let currentWaveDef = null;
  let nextWaveAt = null;
  let simTimeMs = 0;
  let lastFrameNow = 0;
  let lastSaveNow = 0;
  let lastHitAt = -Infinity;
  let sonarActiveUntil = -Infinity;
  let sonarCooldownUntil = -Infinity;
  let cryoTimerMs = 0;
  let shieldHp = 0;
  let shieldTimerMs = 0;
  let lastCountdownNum = 0;

  let width = 0;
  let height = 0;
  let drag = null;
  let hoverSlot = null;

  let threeStage = null;
  let stageAttempted = false;
  let stageContextLost = false;
  let threeActive = false;

  const stageState = {
    now: 0, dt: 0, phase: 'battle', replayProgress: 0, hpRatio: 1, dangerLevel: 0,
    beams, reducedMotion: false, replayBlip: { x: 0, y: 0 },
  };

  const iconSvg = (type) =>
    `<svg class="module-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${moduleIcons[type]}"/></svg>`;

  function addModuleSprite(container, type, className) {
    const fallback = container.querySelector('.module-icon');
    const sprite = new Image();
    sprite.className = className;
    sprite.alt = '';
    sprite.hidden = true;
    sprite.addEventListener('load', () => {
      if (fallback) fallback.style.display = 'none';
      sprite.hidden = false;
    }, { once: true });
    sprite.src = `art/sprite/${type}.png`;
    if (fallback) fallback.before(sprite);
    else container.prepend(sprite);
    return sprite;
  }

  function flash(element, className, duration) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    if (duration === undefined) return;
    clearTimeout(flashTimers.get(element));
    flashTimers.set(element, setTimeout(() => {
      element.classList.remove(className);
      flashTimers.delete(element);
    }, duration + 60));
  }

  function addEffect(className, duration) {
    const effect = document.createElement('span');
    effect.className = className;
    const fallback = setTimeout(cleanup, duration + 60);
    function cleanup() {
      clearTimeout(fallback);
      effect.remove();
    }
    effect.addEventListener('animationend', cleanup, { once: true });
    effect.addEventListener('animationcancel', cleanup, { once: true });
    fxLayer.append(effect);
    return effect;
  }

  function logThreat(message) {
    const entry = document.createElement('li');
    entry.textContent = message;
    threatLog.prepend(entry);
    while (threatLog.children.length > 5) threatLog.lastElementChild.remove();
  }

  function syncFlowUI() {
    const fs = flow.getState();
    game.dataset.flow = fs.phase;

    $('title-modal').hidden = fs.phase !== PHASES.TITLE;
    $('pause-modal').hidden = fs.phase !== PHASES.PAUSED;
    $('countdown-modal').hidden = fs.phase !== PHASES.RESUMING;

    if (fs.phase === PHASES.RESUMING) {
      if (fs.resumeSeconds !== lastCountdownNum && fs.resumeSeconds > 0) {
        lastCountdownNum = fs.resumeSeconds;
        const numEl = $('countdown-num');
        numEl.textContent = String(fs.resumeSeconds);
        flash(numEl, 'pop', 650);
        audio?.playCountdown(fs.resumeSeconds);
      }
    } else {
      lastCountdownNum = 0;
    }

    // Lock pause & speed buttons outside playing
    const pauseBtn = $('pause-btn');
    pauseBtn.disabled = fs.phase !== PHASES.PLAYING;
    pauseBtn.textContent = fs.phase === PHASES.PAUSED ? '已暂停' : '暂停';
    pauseBtn.setAttribute('aria-pressed', String(fs.phase === PHASES.PAUSED));
    $('speed-btn').disabled = !fs.canInteract;
    $('reset-save').disabled = !fs.canInteract;
  }

  function renderTitleScreen() {
    if (hasExistingSave && (state.wave > 1 || state.totalKills > 0 || state.loadout.some(Boolean))) {
      $('title-desc').textContent = `检测到深海前哨存档：当前坚守第 ${state.wave} 波，已部署 ${state.loadout.filter(Boolean).length} 座装置。`;
      $('ts-label-1').textContent = '当前波次';
      $('ts-val-1').textContent = `第 ${state.wave} 波`;
      $('ts-label-2').textContent = '最高波次';
      $('ts-val-2').textContent = `第 ${state.bestWave} 波`;
      $('ts-label-3').textContent = '现有残骸';
      $('ts-val-3').textContent = `⚙ ${numFmt.format(state.scrap)}`;
      $('start-game-btn').textContent = pendingOffline ? '查看离线战报并继续' : '继续守卫';
      $('title-reset-btn').hidden = false;
    } else {
      $('title-desc').textContent = '部署炮塔、声呐与装甲板抵御无尽深海异兽。装置升至 Lv.6 可解锁不可逆双分支终极形态。';
      $('ts-label-1').textContent = '战术装置';
      $('ts-val-1').textContent = '3 类';
      $('ts-label-2').textContent = '终极分支';
      $('ts-val-2').textContent = 'Lv.6 进化';
      $('ts-label-3').textContent = '初始残骸';
      $('ts-val-3').textContent = `⚙ ${numFmt.format(state.scrap)}`;
      $('start-game-btn').textContent = '启动游戏';
      $('title-reset-btn').hidden = true;
    }
  }

  function recomputeGeometry() {
    directions = Array.from({ length: state.maxSlots }, (_, slot) => -Math.PI / 2 - (fullTurn * slot) / state.maxSlots);
    positions = directions.map((angle) => ({
      x: Math.cos(angle) * DISTANCE_TO_SLOT,
      y: Math.sin(angle) * DISTANCE_TO_SLOT,
    }));
    beams = positions.map(({ x, y }) => ({ sx: x, sy: y, tx: 0, ty: 0, active: false }));
    stageState.beams = beams;
  }

  function buildSlotsAndTray() {
    game.style.setProperty('--slot-radius', `${DISTANCE_TO_SLOT}px`);
    game.style.setProperty('--core-radius', `${CORE_RADIUS}px`);
    recomputeGeometry();

    $('slots').replaceChildren();
    slotViews = [];
    positions.forEach(({ x, y }, slot) => {
      const element = document.createElement('div');
      element.className = 'slot';
      element.dataset.slot = slot;
      element.style.setProperty('--dx', `${x}px`);
      element.style.setProperty('--dy', `${y}px`);
      element.innerHTML = `
        <div class="slot-face">
          <svg class="slot-chassis" viewBox="0 0 84 80" aria-hidden="true"></svg>
          <svg class="hexagon" viewBox="0 0 76 72" aria-hidden="true"><path d="M38 2 74 19v34L38 70 2 53V19Z"/></svg>
          <span class="slot-label"></span>
        </div>
        <span class="slot-level" hidden></span>
        <div class="slot-pips" hidden aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>`;
      const face = element.querySelector('.slot-face');
      const chassis = element.querySelector('.slot-chassis');
      const label = element.querySelector('.slot-label');
      const levelBadge = element.querySelector('.slot-level');
      const pips = element.querySelector('.slot-pips');
      face.addEventListener('pointerdown', (event) => {
        if (!flow.getState().canInteract) return;
        const installed = state.loadout[slot];
        if (!installed) return;
        beginDrag(event, installed.type, slot);
      });
      $('slots').append(element);
      slotViews.push({ element, chassis, label, levelBadge, pips, type: null, branch: null, level: 0, sprite: null, aim: 0 });
    });

    $('tray').replaceChildren();
    trayViews.clear();
    Object.entries(MODULES).forEach(([type, def]) => {
      const element = document.createElement('div');
      element.className = 'plate panel tray-module';
      element.innerHTML = `${iconSvg(type)}<div class="module-copy"><strong>${def.name}</strong><small>${def.detail}</small></div>
        <span class="module-cost">⚙${def.buildScrap} ⚡${def.powerCost}</span>`;
      addModuleSprite(element, type, 'tray-sprite');
      element.addEventListener('pointerdown', (event) => beginDrag(event, type, null));
      $('tray').append(element);
      trayViews.set(type, element);
    });
  }

  function syncStats(keepHpRatio = false) {
    const prevMax = stats?.maxHp || CORE_HP;
    const prevRatio = prevMax > 0 ? state.hp / prevMax : 1;
    stats = computeLoadoutStats(state.loadout, state.maxPower, CORE_HP);
    if (keepHpRatio) {
      state.hp = Math.min(stats.maxHp, Math.max(1, Math.round(stats.maxHp * prevRatio)));
    } else {
      state.hp = Math.min(stats.maxHp, state.hp);
    }
    if (stats.shieldMax <= 0) {
      shieldHp = 0;
    } else {
      shieldHp = Math.min(shieldHp, stats.shieldMax);
    }
  }

  function renderHud() {
    const fs = flow.getState();
    $('scrap').textContent = numFmt.format(state.scrap);
    $('power').textContent = `${stats.powerLeft} / ${state.maxPower}`;
    const ratio = Math.max(0, state.hp / stats.maxHp);
    $('integrity').textContent = percent.format(ratio);
    $('integrity-pill').classList.toggle('low', ratio < 0.5);

    const bossPrefix = currentWaveDef?.isBoss ? 'BOSS · ' : currentWaveDef?.isMiniBoss ? '精英 · ' : '';
    $('wave').textContent = `${bossPrefix}第 ${state.wave} 波`;
    if (fs.phase === PHASES.TITLE) {
      $('wave-left').textContent = '待启动';
    } else if (fs.phase === PHASES.PAUSED) {
      $('wave-left').textContent = '已暂停';
    } else if (fs.phase === PHASES.RESUMING) {
      $('wave-left').textContent = `${fs.resumeSeconds}s 恢复`;
    } else {
      $('wave-left').textContent = enemies.length > 0 ? `${enemies.length} 敌` : '休整中';
    }

    $('speed-btn').textContent = `${state.speed}×`;
    $('speed-btn').setAttribute('aria-pressed', String(state.speed > 1));

    $('stat-best').textContent = numFmt.format(state.bestWave);
    $('stat-kills').textContent = numFmt.format(state.totalKills);
    $('stat-dps').textContent = damageFormat.format(stats.totalDps);
    $('stat-regen').textContent = `${damageFormat.format(stats.regen)}/s`;
    $('stat-shield-row').hidden = stats.shieldMax <= 0;
    if (stats.shieldMax > 0) {
      $('stat-shield').textContent = `${Math.round(shieldHp)} / ${stats.shieldMax}`;
    }

    for (const [type, element] of trayViews.entries()) {
      const def = MODULES[type];
      const affordable = fs.canInteract && state.scrap >= def.buildScrap && stats.powerLeft >= def.powerCost;
      element.classList.toggle('unaffordable', !affordable);
    }

    const sonarBtn = $('sonar');
    const chargeState = $('charge-state');
    if (!fs.canInteract) {
      sonarBtn.setAttribute('aria-disabled', 'true');
      chargeState.textContent = fs.phase === PHASES.PAUSED ? '已锁定' : '待命';
    } else if (simTimeMs < sonarActiveUntil) {
      sonarBtn.setAttribute('aria-disabled', 'true');
      chargeState.textContent = `脉冲生效 ${Math.ceil((sonarActiveUntil - simTimeMs) / 1000)}s`;
    } else if (simTimeMs < sonarCooldownUntil) {
      sonarBtn.setAttribute('aria-disabled', 'true');
      chargeState.textContent = `冷却 ${Math.ceil((sonarCooldownUntil - simTimeMs) / 1000)}s`;
    } else {
      sonarBtn.removeAttribute('aria-disabled');
      chargeState.textContent = '已充能';
    }
  }

  function renderSlots() {
    slotViews.forEach((view, slot) => {
      const { element, chassis, label, levelBadge, pips } = view;
      const installed = state.loadout[slot];
      const type = installed?.type ?? null;
      const branch = installed?.branch ?? null;
      const level = installed?.level ?? 0;
      const mStats = installed ? moduleStats(installed.type, installed.level, installed.branch) : null;
      const displayName = mStats?.branchName || (type ? MODULES[type].name : '');
      const isBranched = Boolean(installed && installed.level === MAX_LEVEL && installed.branch);
      const isBranchReady = Boolean(installed && needsBranchChoice(installed));

      if (view.type !== type || view.branch !== branch || !label.hasChildNodes()) {
        view.type = type;
        view.branch = branch;
        view.aim = 0;
        element.classList.toggle('loaded', Boolean(type));
        if (!type) {
          label.textContent = '空舱';
          view.sprite = null;
        } else if (isBranched) {
          label.innerHTML = `${branchArtSvg(branch, 'slot-branch-art')}<span class="slot-name">${displayName}</span>`;
          view.sprite = label.querySelector('.slot-branch-art');
        } else {
          label.innerHTML = `${iconSvg(type)}<span class="slot-name">${displayName}</span>`;
          view.sprite = addModuleSprite(label, type, 'slot-sprite');
        }
      }

      if (view.level !== level || view.chassisBranch !== branch) {
        view.level = level;
        view.chassisBranch = branch;
        chassis.innerHTML = renderChassisSvg(level, isBranched ? branch : null, mStats?.color);
      }

      element.classList.toggle('selected', selectedSlot === slot && Boolean(installed));
      element.classList.toggle('branched', isBranched);
      element.classList.toggle('branch-ready', isBranchReady);
      if (installed) {
        element.dataset.tier = String(level);
      } else {
        delete element.dataset.tier;
      }

      if (isBranched && mStats?.color) {
        element.dataset.branch = installed.branch;
        element.style.setProperty('--branch-color', mStats.color);
      } else {
        delete element.dataset.branch;
        element.style.removeProperty('--branch-color');
      }

      levelBadge.hidden = !installed;
      if (installed) {
        levelBadge.textContent = isBranched ? 'MAX' : isBranchReady ? 'Lv.5⚡' : `Lv.${installed.level}`;
      }

      pips.hidden = !installed;
      if (installed) {
        const litCount = isBranched ? 5 : Math.min(5, level);
        Array.from(pips.children).forEach((pip, idx) => {
          pip.classList.toggle('lit', idx < litCount);
        });
      }
    });
  }

  function renderInspector() {
    const panel = $('inspector');
    const fs = flow.getState();
    const installed = selectedSlot !== null ? state.loadout[selectedSlot] : null;
    if (!installed || !fs.canInteract) {
      panel.hidden = true;
      if (!installed) selectedSlot = null;
      return;
    }

    panel.hidden = false;
    const def = MODULES[installed.type];
    const mStats = moduleStats(installed.type, installed.level, installed.branch);
    const isMax = installed.level >= MAX_LEVEL;
    const isBranchStep = needsBranchChoice(installed);

    $('ins-name').textContent = mStats.branchName || def.name;
    $('ins-level').textContent = isMax ? `Lv.${MAX_LEVEL} MAX` : `Lv.${installed.level} / ${MAX_LEVEL}`;

    const badge = $('ins-branch-badge');
    if (isMax && mStats.branchName) {
      badge.hidden = false;
      badge.textContent = mStats.tag || '终极分支';
      badge.style.setProperty('--branch-color', mStats.color || '#ffd166');
    } else {
      badge.hidden = true;
    }

    if (installed.type === 'turret') {
      const rate = (1000 / mStats.fireIntervalMs).toFixed(2);
      const extra = mStats.aoeRadius > 0
        ? ` · 溅射 ${mStats.aoeRadius}px`
        : mStats.chainTargets > 0
          ? ` · 弹射 ${mStats.chainTargets} 敌`
          : '';
      $('ins-stats').textContent = `单发 ${mStats.damagePerShot} · 射速 ${rate}/s · DPS ${mStats.dps}${extra}`;
    } else if (installed.type === 'sonar') {
      const extra = mStats.freezeIntervalMs > 0
        ? ` · 冰冻 ${mStats.freezeDurationMs / 1000}s/${mStats.freezeIntervalMs / 1000}s`
        : mStats.critBonus > 0
          ? ` · 暴击 +${Math.round(mStats.critBonus * 100)}% · 射程 +${mStats.rangeBonus}`
          : '';
      $('ins-stats').textContent = `减速 ${Math.round(mStats.slow * 100)}% · 易伤 +${Math.round(mStats.vulnerability * 100)}%${extra}`;
    } else {
      const extra = mStats.thornsDamage > 0
        ? ` · 反伤 ${mStats.thornsDamage} · 减伤 ${Math.round(mStats.damageReduction * 100)}%`
        : mStats.shieldMax > 0
          ? ` · 护盾 ${mStats.shieldMax} · 残骸 +${Math.round(mStats.scrapBonus * 100)}%`
          : mStats.damageReduction > 0
            ? ` · 减伤 ${Math.round(mStats.damageReduction * 100)}%`
            : '';
      $('ins-stats').textContent = `核心上限 +${mStats.maxHp} · 自修 +${mStats.regen}/s${extra}`;
    }

    if (isMax && mStats.summary) {
      $('ins-perk').textContent = `${mStats.summary}（已锁定分支，仅可拆除重造）`;
    } else if (isBranchStep) {
      $('ins-perk').textContent = '已达分支进化节点！请从下方二选一进化至 Lv.6 终极形态：';
    } else {
      $('ins-perk').textContent = `Lv.${MAX_LEVEL} 解锁双分支终极进化（选定不可回退）`;
    }

    const branchBox = $('ins-branches');
    const upBtn = $('ins-upgrade');
    const upCost = moduleUpgradeCost(installed.type, installed.level);

    if (isBranchStep) {
      branchBox.hidden = false;
      upBtn.hidden = true;
      const list = $('ins-branch-list');
      const nextKey = `${selectedSlot}:${installed.type}:${installed.level}`;
      if (branchListKey !== nextKey) {
        branchListKey = nextKey;
        const branches = getModuleBranches(installed.type);
        list.replaceChildren();
        for (const br of branches) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'branch-card';
          btn.style.setProperty('--branch-color', br.color);
          btn.innerHTML = `
            <div class="branch-card-head">
              ${branchArtSvg(br.id, 'branch-card-icon')}
              <span class="branch-card-name">${br.name}</span>
            </div>
            <span class="branch-card-tag">${br.tag}</span>
            <p class="branch-card-desc">${br.summary}</p>
            <span class="branch-card-cost">进化 · ⚙ ${numFmt.format(upCost)}</span>`;
          btn.addEventListener('click', () => evolveSelected(br.id));
          list.append(btn);
        }
      }
      const cantAfford = state.scrap < upCost;
      for (const btn of list.children) {
        btn.disabled = cantAfford;
      }
    } else {
      branchListKey = null;
      branchBox.hidden = true;
      upBtn.hidden = false;
      if (upCost === null) {
        upBtn.textContent = '已满级 (Lv.6)';
        upBtn.disabled = true;
      } else {
        upBtn.textContent = `升级至 Lv.${installed.level + 1} (⚙ ${numFmt.format(upCost)})`;
        upBtn.disabled = state.scrap < upCost;
      }
    }

    const refund = moduleRefundScrap(installed.type, installed.level);
    $('ins-sell').textContent = `拆除 (+⚙ ${numFmt.format(refund)})`;
  }

  function selectSlot(slot) {
    if (!flow.getState().canInteract) return;
    selectedSlot = selectedSlot === slot ? null : slot;
    audio?.unlock();
    audio?.playUiClick();
    renderSlots();
    renderInspector();
  }

  function upgradeSelected() {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed || needsBranchChoice(installed)) return;
    const result = applyUpgrade(installed, state.scrap, null);
    if (!result.ok) return;
    state.scrap = result.scrap;
    state.loadout[selectedSlot] = result.module;
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    if (!motion.matches && slotViews[selectedSlot]) {
      flash(slotViews[selectedSlot].element, 'upgrading', 360);
    }
    audio?.unlock();
    audio?.playUpgrade(result.module.level);
    logThreat(`${MODULES[installed.type].name} 升至 Lv.${result.module.level}`);
    persistNow();
  }

  function evolveSelected(branchId) {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const result = applyUpgrade(installed, state.scrap, branchId);
    if (!result.ok) return;
    state.scrap = result.scrap;
    state.loadout[selectedSlot] = result.module;
    const mStats = moduleStats(result.module.type, result.module.level, result.module.branch);
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    if (!motion.matches && slotViews[selectedSlot]) {
      flash(slotViews[selectedSlot].element, 'evolving', 580);
      const pos = positions[selectedSlot];
      if (pos) {
        shockwaves.push({
          x: pos.x, y: pos.y, maxRadius: 68, color: mStats.color || '#ffd166',
          createdAt: simTimeMs, expiresAt: simTimeMs + 420,
        });
      }
    }
    audio?.unlock();
    audio?.playEvolve(branchId);
    logThreat(`⚡ 终极进化：【${mStats.branchName}】（不可回退）`);
    persistNow();
  }

  function sellSelected() {
    if (!flow.getState().canInteract || selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const mStats = moduleStats(installed.type, installed.level, installed.branch);
    const refund = moduleRefundScrap(installed.type, installed.level);
    state.scrap += refund;
    state.loadout[selectedSlot] = null;
    audio?.unlock();
    audio?.playSell();
    logThreat(`拆除 ${mStats.branchName || MODULES[installed.type].name}，回收 ⚙ ${refund}`);
    selectedSlot = null;
    syncStats(false);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function beginDrag(event, type, slot) {
    if (!flow.getState().canInteract || drag || event.button !== 0) return;
    event.preventDefault();
    const source = event.currentTarget;
    source.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      type,
      slot,
      source,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    preview.innerHTML = `${iconSvg(type)}${MODULES[type].name}`;
    addModuleSprite(preview, type, 'drag-sprite');
    if (slot === null) {
      preview.hidden = false;
      trackDrag(event);
    }
  }

  function getSlotAtPoint(event) {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot');
    return element ? Number(element.dataset.slot) : null;
  }

  function trackDrag(event) {
    if (event.pointerId !== drag?.id) return;
    if (!flow.getState().canInteract) {
      clearDrag();
      return;
    }
    event.preventDefault();
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 8) {
      drag.moved = true;
      preview.hidden = false;
    }
    if (!drag.moved && drag.slot !== null) return;
    preview.style.left = `${event.clientX}px`;
    preview.style.top = `${event.clientY}px`;
    hoverSlot?.classList.remove('hovering');
    hoverSlot = slotViews[getSlotAtPoint(event)]?.element;
    hoverSlot?.classList.add('hovering');
  }

  function clearDrag() {
    if (!drag) return;
    const { source, id } = drag;
    drag = null;
    preview.hidden = true;
    hoverSlot?.classList.remove('hovering');
    hoverSlot = null;
    if (source.hasPointerCapture(id)) source.releasePointerCapture(id);
  }

  function drop(event) {
    if (event.pointerId !== drag?.id) return;
    event.preventDefault();
    const { type, slot: origin, moved } = drag;
    clearDrag();

    if (!flow.getState().canInteract) return;

    if (origin !== null && !moved) {
      selectSlot(origin);
      return;
    }

    const slot = getSlotAtPoint(event);
    if (slot === null) return;

    const check = canPlaceModule(state.loadout, {
      type,
      slot,
      scrap: state.scrap,
      maxSlots: state.maxSlots,
      maxPower: state.maxPower,
      originSlot: origin,
    });
    if (!check.ok) {
      flash(slotViews[slot].element, 'rejected');
      if (check.reason === 'no_scrap') logThreat(`残骸不足：建造 ${MODULES[type].name} 需 ⚙ ${MODULES[type].buildScrap}`);
      else if (check.reason === 'no_power') logThreat(`电力不足：建造 ${MODULES[type].name} 需 ⚡ ${MODULES[type].powerCost}`);
      return;
    }

    if (origin !== null) {
      const moving = state.loadout[origin];
      state.loadout[origin] = null;
      state.loadout[slot] = { ...moving, slot };
      if (selectedSlot === origin) selectedSlot = slot;
    } else {
      state.scrap -= MODULES[type].buildScrap;
      state.loadout[slot] = { type, slot, level: 1, branch: null };
      selectedSlot = slot;
      logThreat(`部署 ${MODULES[type].name} 至 ${slot + 1} 号舱`);
    }

    audio?.unlock();
    audio?.playPlace();
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function spawnWave(waveNumber) {
    currentWaveDef = generateWave(waveNumber);
    const totalCount = currentWaveDef.spawn.reduce((sum, g) => sum + g.count, 0);
    let idx = 0;
    const baseAngle = directions[(waveNumber - 1) % state.maxSlots] ?? 0;

    for (const group of currentWaveDef.spawn) {
      for (let i = 0; i < group.count; i++) {
        const spread = totalCount > 1 ? (idx / (totalCount - 1) - 0.5) : 0;
        const angle = baseAngle + spread * fullTurn * 0.72 + (Math.random() - 0.5) * 0.18;
        const baseRadius = group.kind === 'giant'
          ? DISTANCE_TO_SLOT + CORE_RADIUS + 95
          : DISTANCE_TO_SLOT + 130 + idx * 14;
        enemies.push({
          kind: group.kind,
          angle,
          radius: baseRadius,
          hp: group.hp,
          maxHp: group.hp,
          speed: group.speed,
          damage: group.damage,
          scrap: group.scrap,
          frozenUntil: -Infinity,
        });
        idx++;
      }
    }

    nextWaveAt = null;
    if (!motion.matches) flash(waveBanner, 'wave-start', 300);
    audio?.playWaveStart(Boolean(currentWaveDef.isBoss));
    if (currentWaveDef.isBoss) {
      logThreat(`⚠ 深渊 BOSS 降临 · 第 ${waveNumber} 波！`);
    } else {
      logThreat(`第 ${waveNumber} 波来袭 · ${totalCount} 个目标`);
    }
    renderHud();
  }

  function showEnemyHit(enemy, damage, at, styleClass = '') {
    if (motion.matches || damage <= 0) return;
    const isKill = enemy.hp <= 0;
    const x = Math.cos(enemy.angle) * enemy.radius;
    const y = Math.sin(enemy.angle) * enemy.radius;
    if (threeActive) threeStage.spawnBurst(x, y, enemy.kind, isKill);

    const number = addEffect(`damage-number${styleClass ? ` ${styleClass}` : ''}`, 420);
    number.style.left = `${width / 2 + x}px`;
    number.style.top = `${height / 2 + y - 10}px`;
    number.textContent = styleClass === 'crit'
      ? `⚡−${damageFormat.format(damage)}`
      : `−${damageFormat.format(damage)}`;
    enemyHits.set(enemy, { at, number, damage });
  }

  function showScrapGain(x, y, amount) {
    if (motion.matches || amount <= 0) return;
    const tag = addEffect('scrap-float', 520);
    tag.style.left = `${width / 2 + x}px`;
    tag.style.top = `${height / 2 + y - 20}px`;
    tag.textContent = `+⚙${amount}`;
  }

  function applyDamageToEnemy(enemy, dmg, styleClass = '') {
    if (!enemy || enemy.hp <= 0 || dmg <= 0) return;
    const shown = Math.min(enemy.hp, dmg);
    enemy.hp -= dmg;
    showEnemyHit(enemy, shown, simTimeMs, styleClass);
    if (enemy.hp <= 0) {
      state.totalKills += 1;
      const gain = Math.max(1, Math.round(enemy.scrap * (1 + stats.scrapBonus)));
      state.scrap += gain;
      audio?.playKill(enemy.kind);
      showScrapGain(Math.cos(enemy.angle) * enemy.radius, Math.sin(enemy.angle) * enemy.radius, gain);
    }
  }

  function triggerBreach() {
    clearDrag();
    selectedSlot = null;
    renderSlots();
    renderInspector();
    flow.openModal();
    syncFlowUI();
    $('breach-wave').textContent = numFmt.format(state.wave);
    $('breach-best').textContent = numFmt.format(state.bestWave);
    $('breach-kills').textContent = numFmt.format(state.totalKills);
    $('breach-modal').hidden = false;
    $('breach-title').focus({ preventScroll: true });
    persistNow();
  }

  function simulateStep(ms) {
    const dt = ms / 1000;
    simTimeMs += ms;

    // Expire visual effects
    for (let i = shotEffects.length - 1; i >= 0; i--) {
      if (simTimeMs >= shotEffects[i].expiresAt) shotEffects.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      if (simTimeMs >= shockwaves[i].expiresAt) shockwaves.splice(i, 1);
    }

    // Passive core regeneration
    if (state.hp < stats.maxHp && state.hp > 0) {
      state.hp = Math.min(stats.maxHp, state.hp + stats.regen * dt);
    }

    // Nano-Repair Bay periodic temporary shield
    if (stats.shieldMax > 0 && stats.shieldIntervalMs > 0) {
      shieldTimerMs += ms;
      if (shieldTimerMs >= stats.shieldIntervalMs) {
        shieldTimerMs -= stats.shieldIntervalMs;
        if (shieldHp < stats.shieldMax) {
          shieldHp = stats.shieldMax;
          shockwaves.push({
            x: 0, y: 0, maxRadius: CORE_RADIUS + 18, color: '#4ef29b',
            createdAt: simTimeMs, expiresAt: simTimeMs + 380,
          });
        }
      }
    }

    // Cryo Resonance periodic global freeze pulse
    if (stats.freezeIntervalMs > 0 && enemies.length > 0) {
      cryoTimerMs += ms;
      if (cryoTimerMs >= stats.freezeIntervalMs) {
        cryoTimerMs -= stats.freezeIntervalMs;
        const freezeEnd = simTimeMs + stats.freezeDurationMs;
        for (const enemy of enemies) {
          if (enemy.hp > 0) enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, freezeEnd);
        }
        shockwaves.push({
          x: 0, y: 0, maxRadius: DISTANCE_TO_SLOT + 180, color: '#6ce8ff',
          createdAt: simTimeMs, expiresAt: simTimeMs + 520,
        });
        audio?.playFreeze();
        logThreat(`❄ 极寒共鸣释放 · 冻结敌群 ${(stats.freezeDurationMs / 1000).toFixed(1)}s`);
      }
    }

    // Turrets fire by true attack interval (with branch mechanics)
    const vulnMult = 1 + stats.vulnerability;
    for (const mod of state.loadout) {
      if (!mod || mod.type !== 'turret') continue;
      const mStats = moduleStats('turret', mod.level, mod.branch);
      const effectiveRange = mStats.range + stats.rangeBonus;
      const { x, y } = positions[mod.slot];

      let target = null;
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || (target && enemy.radius >= target.radius)) continue;
        const dist = Math.hypot(enemy.radius * Math.cos(enemy.angle) - x, enemy.radius * Math.sin(enemy.angle) - y);
        if (dist <= effectiveRange) target = enemy;
      }
      mod.target = target;
      mod.fireCooldownMs = Math.max(0, (mod.fireCooldownMs || 0) - ms);

      if (!target || mod.fireCooldownMs > 0) continue;
      mod.fireCooldownMs = mStats.fireIntervalMs;
      audio?.playShoot(mod.branch || null);

      const isCrit = stats.critChance > 0 && Math.random() < stats.critChance;
      const critMult = isCrit ? stats.critMultiplier : 1;
      const penMult = (mStats.armorPenBonus > 0 && (target.kind === 'medium' || target.kind === 'giant'))
        ? (1 + mStats.armorPenBonus)
        : 1;
      const shotDamage = mStats.damagePerShot * vulnMult * penMult * critMult;

      const tx = Math.cos(target.angle) * target.radius;
      const ty = Math.sin(target.angle) * target.radius;

      if (mStats.aoeRadius > 0) {
        // Deep-Sea Heavy Cannon fires a heavy shell projectile
        projectiles.push({
          sx: x, sy: y, x, y, tx, ty, target,
          speed: 380,
          damage: shotDamage,
          aoeRadius: mStats.aoeRadius,
          aoeDamageRatio: mStats.aoeDamageRatio,
          color: mStats.color || '#ff7b3b',
          isCrit,
        });
      } else {
        // Direct pulse / Plasma Repeater bolt + optional chain lightning
        shotEffects.push({
          x1: x, y1: y, x2: tx, y2: ty,
          color: mStats.color || '#2ee6c9',
          width: mod.branch === 'plasma' ? 2.6 : 2,
          createdAt: simTimeMs,
          expiresAt: simTimeMs + (mod.branch === 'plasma' ? 120 : 150),
        });
        applyDamageToEnemy(target, shotDamage, isCrit ? 'crit' : '');

        if (mStats.chainTargets > 0) {
          const hitSet = new Set([target]);
          let prevX = tx;
          let prevY = ty;
          for (let c = 0; c < mStats.chainTargets; c++) {
            let bestNext = null;
            let bestDist = mStats.chainRange;
            for (const other of enemies) {
              if (other.hp <= 0 || hitSet.has(other)) continue;
              const ox = Math.cos(other.angle) * other.radius;
              const oy = Math.sin(other.angle) * other.radius;
              const d = Math.hypot(ox - prevX, oy - prevY);
              if (d <= bestDist) {
                bestDist = d;
                bestNext = other;
              }
            }
            if (!bestNext) break;
            hitSet.add(bestNext);
            const nx = Math.cos(bestNext.angle) * bestNext.radius;
            const ny = Math.sin(bestNext.angle) * bestNext.radius;
            shotEffects.push({
              x1: prevX, y1: prevY, x2: nx, y2: ny,
              color: '#80f7ff',
              width: 2,
              jagged: true,
              createdAt: simTimeMs,
              expiresAt: simTimeMs + 160,
            });
            applyDamageToEnemy(bestNext, shotDamage * mStats.chainDamageRatio);
            prevX = nx;
            prevY = ny;
          }
        }
      }
    }

    // Advance heavy cannon projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const proj = projectiles[i];
      if (proj.target && proj.target.hp > 0) {
        proj.tx = Math.cos(proj.target.angle) * proj.target.radius;
        proj.ty = Math.sin(proj.target.angle) * proj.target.radius;
      }
      const dx = proj.tx - proj.x;
      const dy = proj.ty - proj.y;
      const dist = Math.hypot(dx, dy);
      const step = proj.speed * dt;
      if (dist <= step + 8) {
        // Impact & AOE splash!
        projectiles.splice(i, 1);
        audio?.playExplosion();
        shockwaves.push({
          x: proj.tx, y: proj.ty, maxRadius: proj.aoeRadius, color: proj.color,
          createdAt: simTimeMs, expiresAt: simTimeMs + 280,
        });
        if (!motion.matches) flash(shakeWrap, 'shaking', 140);
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          const ex = Math.cos(enemy.angle) * enemy.radius;
          const ey = Math.sin(enemy.angle) * enemy.radius;
          const d = Math.hypot(ex - proj.tx, ey - proj.ty);
          if (enemy === proj.target) {
            applyDamageToEnemy(enemy, proj.damage, proj.isCrit ? 'crit' : 'heavy');
          } else if (d <= proj.aoeRadius) {
            applyDamageToEnemy(enemy, proj.damage * proj.aoeDamageRatio, 'heavy');
          }
        }
      } else {
        proj.x += (dx / dist) * step;
        proj.y += (dy / dist) * step;
      }
    }

    // Enemy movement & core impact
    const activeSlow = simTimeMs < sonarActiveUntil
      ? Math.max(stats.passiveSlow, SONAR_PULSE.slow)
      : stats.passiveSlow;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (enemy.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }
      const isFrozen = simTimeMs < (enemy.frozenUntil || -Infinity);
      const speedFactor = isFrozen ? 0 : (1 - activeSlow);
      enemy.radius -= enemy.speed * speedFactor * dt;

      if (enemy.radius <= CORE_RADIUS) {
        enemies.splice(i, 1);
        let taken = Math.max(1, Math.round(enemy.damage * (1 - stats.damageReduction)));
        if (shieldHp > 0) {
          const absorbed = Math.min(shieldHp, taken);
          shieldHp -= absorbed;
          taken -= absorbed;
        }
        if (taken > 0) {
          state.hp = Math.max(0, state.hp - taken);
        }
        lastHitAt = simTimeMs;
        audio?.playCoreHit();
        if (!motion.matches) {
          if (threeActive) threeStage.triggerCoreHit();
          flash(game, 'core-pulse', 400);
          flash(shakeWrap, 'shaking', 160);
        }

        // Thorns Bastion retaliation shockwave
        if (stats.thornsDamage > 0) {
          audio?.playThorns();
          shockwaves.push({
            x: 0, y: 0, maxRadius: DISTANCE_TO_SLOT * 1.15, color: '#b47cff',
            createdAt: simTimeMs, expiresAt: simTimeMs + 300,
          });
          for (const other of enemies) {
            if (other.hp <= 0 || other.radius > DISTANCE_TO_SLOT * 1.15) continue;
            other.radius += stats.thornsKnockback;
            applyDamageToEnemy(other, stats.thornsDamage, 'thorns');
          }
        }

        logThreat(taken > 0
          ? `核心受击 −${taken} · 完整度 ${percent.format(state.hp / stats.maxHp)}`
          : `护盾格挡冲击 · 剩余护盾 ${Math.round(shieldHp)}`);
        if (state.hp <= 0) {
          triggerBreach();
          return;
        }
      }
    }

    // Wave clear -> bonus & schedule next endless wave
    if (enemies.length === 0 && currentWaveDef) {
      if (nextWaveAt === null) {
        const bonus = Math.round(currentWaveDef.clearBonus * (1 + stats.scrapBonus));
        state.scrap += bonus;
        logThreat(`第 ${state.wave} 波清剿完成 · 奖励 ⚙ ${bonus}`);
        state.wave += 1;
        if (state.wave > state.bestWave) state.bestWave = state.wave;
        nextWaveAt = simTimeMs + 1600;
        persistNow();
      } else if (simTimeMs >= nextWaveAt) {
        spawnWave(state.wave);
      }
    }
  }

  function useSonar() {
    if (!flow.getState().canInteract || simTimeMs < sonarCooldownUntil) return;
    sonarActiveUntil = simTimeMs + SONAR_PULSE.durationMs;
    sonarCooldownUntil = simTimeMs + SONAR_PULSE.cooldownMs;
    audio?.unlock();
    audio?.playSonar();
    if (!motion.matches) {
      if (threeActive) threeStage.triggerSonarPulse();
      else addEffect('sonar-ring', 3000);
    }
    logThreat('声呐脉冲释放 · 敌群大幅减速');
    renderHud();
  }

  function persistNow() {
    if (!initialized || resettingSave) return;
    const res = Storage.saveState(state);
    lastSaveNow = performance.now();
    const hint = $('save-hint');
    if (hint) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      hint.textContent = res.ok ? `已自动存档 · ${hh}:${mm}:${ss}` : '存档写入受限（内存运行）';
    }
  }

  function fitCanvases() {
    width = arena.clientWidth;
    height = arena.clientHeight;
    fxLayer.style.setProperty('--ring-end', 1 + Math.hypot(width, height) / (2 * CORE_RADIUS));
    const dpr = window.devicePixelRatio || 1;
    for (const ctx of [scene, combat]) {
      ctx.canvas.width = Math.round(width * dpr);
      ctx.canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    threeStage?.resize(width, height);
  }

  function syncStage() {
    if (!stageAttempted && width && height && !motion.matches && window.PlayloopThreeStage) {
      stageAttempted = true;
      threeStage = window.PlayloopThreeStage.createStage(stageCanvas, {
        coreRadius: CORE_RADIUS, slotRadius: DISTANCE_TO_SLOT, slotCount: state.maxSlots,
      });
      threeStage?.resize(width, height);
    }
    threeActive = Boolean(threeStage && !stageContextLost && !motion.matches);
    stageCanvas.hidden = !threeActive;
    game.classList.toggle('three-active', threeActive);
  }

  function paintWater(now) {
    scene.clearRect(0, 0, width, height);
    scene.fillStyle = '#cfe9f2';
    for (const p of particles) {
      const life = motion.matches ? 0 : (now / 2500 + p.x) % 1;
      const y = p.y * height - life * 60;
      scene.globalAlpha = motion.matches ? p.alpha : p.alpha * Math.sin(life * Math.PI);
      scene.beginPath();
      scene.arc(p.x * width, y, p.radius, 0, fullTurn);
      scene.fill();
    }
    scene.globalAlpha = 1;
  }

  function paintStage(now) {
    if (!threeActive) {
      paintWater(now);
      return;
    }
    stageState.dt = (now - (stageState.now || now)) / 1000;
    stageState.now = now;
    stageState.phase = 'battle';
    stageState.hpRatio = state.hp / stats.maxHp;
    stageState.dangerLevel = Number(stageState.hpRatio < 0.5 ||
      enemies.some((enemy) => enemy.radius < DISTANCE_TO_SLOT * 1.1));
    stageState.reducedMotion = motion.matches;
    threeStage.update(stageState);
  }

  function enemyHitScale(age) {
    if (age < 40) return 0.86 + 0.14 * (1 - age / 40) ** 3;
    const t = (age - 120) / 80;
    return 0.86 + 0.14 * (1 + 2.70158 * t ** 3 + 1.70158 * t ** 2);
  }

  function drawEnemy(enemy) {
    const { kind, angle, radius } = enemy;
    const isFrozen = simTimeMs < (enemy.frozenUntil || -Infinity);
    combat.save();
    combat.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);

    if (enemy.hp < enemy.maxHp) {
      const barW = kind === 'giant' ? 44 : kind === 'medium' ? 28 : 20;
      const barY = kind === 'giant' ? -44 : kind === 'medium' ? -24 : -18;
      combat.fillStyle = '#06121acc';
      combat.fillRect(-barW / 2, barY, barW, 4);
      combat.fillStyle = isFrozen ? '#6ce8ff' : kind === 'giant' ? '#ff5a3c' : '#3fe0c4';
      combat.fillRect(-barW / 2, barY, barW * Math.max(0, enemy.hp / enemy.maxHp), 4);
    }

    if (isFrozen) {
      combat.strokeStyle = '#6ce8ffaa';
      combat.lineWidth = 2;
      combat.beginPath();
      combat.arc(0, 0, kind === 'giant' ? 30 : kind === 'medium' ? 20 : 14, 0, fullTurn);
      combat.stroke();
    }

    combat.rotate(angle - Math.PI / 2);
    const hitAge = motion.matches ? Infinity : simTimeMs - (enemyHits.get(enemy)?.at ?? -Infinity);
    if (hitAge < 120) {
      const scale = enemyHitScale(hitAge);
      combat.scale(scale, scale);
    }
    const { image: sprite, width: spriteWidth, height: spriteHeight } = enemySprites[kind];
    if (sprite?.complete && sprite.naturalWidth > 0) {
      if (!motion.matches && kind === 'small' && !isFrozen) {
        const scale = 1 + 0.05 * Math.sin(simTimeMs / 180 + angle);
        combat.scale(scale, scale);
      }
      if (!motion.matches && kind === 'giant' && !isFrozen) combat.rotate(Math.sin(simTimeMs / 240) * 0.06);
      if (hitAge < 90) combat.filter = 'brightness(2.5) contrast(1.1)';
      else if (isFrozen) combat.filter = 'hue-rotate(25deg) brightness(1.35)';
      combat.drawImage(sprite, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
      combat.filter = 'none';
      combat.restore();
      return;
    }

    combat.strokeStyle = hitAge < 90 ? '#fff' : isFrozen ? '#6ce8ff' : '#2ee6c9';
    combat.fillStyle = '#144453';
    combat.beginPath();
    combat.arc(0, 0, kind === 'giant' ? 18 : kind === 'medium' ? 12 : 8, 0, fullTurn);
    combat.fill();
    combat.stroke();
    combat.restore();
  }

  function paintCombat() {
    combat.clearRect(0, 0, width, height);
    core.classList.toggle('hit', !motion.matches && simTimeMs - lastHitAt < 90);
    combat.save();
    combat.translate(width / 2, height / 2);

    // Core temporary shield ring (Nano-Repair Bay)
    if (shieldHp > 0) {
      combat.save();
      combat.strokeStyle = '#4ef29bcc';
      combat.lineWidth = 3;
      combat.beginPath();
      combat.arc(0, 0, CORE_RADIUS + 6, 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    // Update turret aim & Three.js beam pointers
    for (let slot = 0; slot < state.maxSlots; slot++) {
      const beam = beams[slot];
      const view = slotViews[slot];
      const mod = state.loadout[slot];
      const target = mod?.target;
      beam.active = Boolean(target && enemies.includes(target) && mod?.branch !== 'heavy');
      let aim = 0;
      if (target && enemies.includes(target)) {
        beam.tx = Math.cos(target.angle) * target.radius;
        beam.ty = Math.sin(target.angle) * target.radius;
        aim = Math.atan2(beam.ty - beam.sy, beam.tx - beam.sx) + Math.PI / 2;
      }
      if (view?.type === 'turret' && view.sprite) {
        const change = aim - view.aim;
        const nextAim = view.aim + Math.atan2(Math.sin(change), Math.cos(change));
        if (Math.abs(nextAim - view.aim) > 0.001) {
          view.sprite.style.setProperty('--aim', `${nextAim}rad`);
          view.aim = nextAim;
        }
      }
    }

    // Draw laser bolts & plasma chain lightning
    for (const fx of shotEffects) {
      const life = Math.max(0, (fx.expiresAt - simTimeMs) / (fx.expiresAt - fx.createdAt));
      combat.save();
      combat.globalAlpha = life;
      combat.strokeStyle = fx.color;
      combat.lineWidth = fx.width;
      combat.beginPath();
      combat.moveTo(fx.x1, fx.y1);
      if (fx.jagged) {
        const mx = (fx.x1 + fx.x2) / 2 + (Math.random() - 0.5) * 14;
        const my = (fx.y1 + fx.y2) / 2 + (Math.random() - 0.5) * 14;
        combat.lineTo(mx, my);
      }
      combat.lineTo(fx.x2, fx.y2);
      combat.stroke();
      combat.restore();
    }

    // Draw heavy cannon shells
    for (const proj of projectiles) {
      combat.save();
      combat.fillStyle = proj.color;
      combat.shadowColor = proj.color;
      combat.shadowBlur = 12;
      combat.beginPath();
      combat.arc(proj.x, proj.y, 5.5, 0, fullTurn);
      combat.fill();
      combat.restore();
    }

    // Draw expanding shockwaves (AOE / Cryo / Thorns / Shield)
    for (const wave of shockwaves) {
      const progress = Math.min(1, Math.max(0, (simTimeMs - wave.createdAt) / (wave.expiresAt - wave.createdAt)));
      combat.save();
      combat.globalAlpha = (1 - progress) * 0.78;
      combat.strokeStyle = wave.color;
      combat.lineWidth = 3 * (1 - progress * 0.5);
      combat.beginPath();
      combat.arc(wave.x, wave.y, Math.max(6, wave.maxRadius * progress), 0, fullTurn);
      combat.stroke();
      combat.restore();
    }

    for (const enemy of enemies) drawEnemy(enemy);
    combat.restore();
  }

  function frame(now) {
    if (!lastFrameNow) lastFrameNow = now;
    const rawDt = Math.min(100, now - lastFrameNow);
    lastFrameNow = now;

    const fs = flow.getState();

    // Advance 3-second resume countdown using real wall-clock dt
    if (fs.phase === PHASES.RESUMING) {
      const tickRes = flow.tick(rawDt);
      syncFlowUI();
      if (tickRes.resumed) {
        audio?.playCountdown(0);
        logThreat('防线恢复运转！');
      }
    }

    // Run combat simulation ONLY in playing phase
    if (flow.getState().canSimulate) {
      let remaining = rawDt * state.speed;
      while (remaining > 0 && flow.getState().canSimulate) {
        const step = Math.min(fixedStepMs, remaining);
        simulateStep(step);
        remaining -= step;
      }
    }

    if (now - lastSaveNow >= 5000 && flow.getState().canSimulate) {
      persistNow();
    }

    renderHud();
    if (selectedSlot !== null && flow.getState().canInteract) renderInspector();
    paintCombat();
    paintStage(now);
    requestAnimationFrame(frame);
  }

  // Event bindings
  document.addEventListener('pointermove', trackDrag, { passive: false });
  document.addEventListener('pointerup', drop);
  document.addEventListener('pointercancel', (event) => {
    if (event.pointerId === drag?.id) clearDrag();
  });

  $('start-game-btn').addEventListener('click', () => {
    if (!initialized) return;
    audio?.unlock();
    audio?.playUiClick();
    if (pendingOffline) {
      flow.openModal();
      syncFlowUI();
      $('offline-modal').hidden = false;
      $('offline-title').focus({ preventScroll: true });
      return;
    }
    if (flow.startGame()) {
      syncFlowUI();
      if (!currentWaveDef) spawnWave(state.wave);
      renderSlots();
      renderHud();
    }
  });

  $('title-reset-btn').addEventListener('click', () => {
    if (!initialized) return;
    if (!confirm('确认清空旧存档并从第 1 波全新开始？')) return;
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  $('speed-btn').addEventListener('click', () => {
    if (!flow.getState().canInteract) return;
    audio?.unlock();
    audio?.playUiClick();
    const idx = SPEED_OPTIONS.indexOf(state.speed);
    state.speed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    renderHud();
    persistNow();
  });

  $('mute-btn').addEventListener('click', () => {
    if (!audio) return;
    const muted = audio.toggleMute();
    renderMuteButton();
    if (!muted) {
      audio.unlock();
      audio.playUiClick();
    }
  });

  $('pause-btn').addEventListener('click', () => {
    if (!flow.pause()) return;
    audio?.unlock();
    audio?.playPause();
    clearDrag();
    selectedSlot = null;
    renderSlots();
    renderInspector();
    syncFlowUI();
    renderHud();
    $('resume-game-btn').focus({ preventScroll: true });
  });

  $('resume-game-btn').addEventListener('click', () => {
    if (!flow.resume()) return;
    audio?.unlock();
    lastFrameNow = performance.now();
    syncFlowUI();
    renderHud();
  });

  $('sonar').addEventListener('click', useSonar);
  $('ins-upgrade').addEventListener('click', upgradeSelected);
  $('ins-sell').addEventListener('click', sellSelected);
  $('ins-close').addEventListener('click', () => {
    selectedSlot = null;
    renderSlots();
    renderInspector();
  });

  $('claim-offline').addEventListener('click', () => {
    if (pendingOffline) {
      state.scrap += pendingOffline.scrap;
      state.totalKills += pendingOffline.kills;
      logThreat(`领取离线收益 · 击杀 ${pendingOffline.kills} · ⚙ +${pendingOffline.scrap}`);
      pendingOffline = null;
    }
    $('offline-modal').hidden = true;
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    persistNow();
    if (!currentWaveDef) spawnWave(state.wave);
    renderHud();
  });

  $('repair-continue').addEventListener('click', () => {
    enemies.length = 0;
    projectiles.length = 0;
    state.wave = Math.max(1, state.wave - 1);
    state.hp = stats.maxHp;
    shieldHp = stats.shieldMax;
    $('breach-modal').hidden = true;
    flow.closeModal({ startPlaying: true });
    syncFlowUI();
    logThreat(`核心已修复，退回第 ${state.wave} 波重整防线`);
    spawnWave(state.wave);
    persistNow();
  });

  $('reset-save').addEventListener('click', () => {
    if (!flow.getState().canInteract) return;
    if (!confirm('确认重置当前存档并从第 1 波重新开始？')) return;
    resettingSave = true;
    Storage.clearState();
    location.reload();
  });

  window.addEventListener('pagehide', () => {
    if (flow.getState().phase !== PHASES.TITLE) persistNow();
    threeStage?.dispose();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && flow.getState().phase !== PHASES.TITLE) persistNow();
  });

  function refreshStage() {
    syncStage();
  }
  window.addEventListener('playloop-three-ready', refreshStage);
  motion.addEventListener('change', refreshStage);
  stageCanvas.addEventListener('webglcontextlost', () => { stageContextLost = true; refreshStage(); });
  stageCanvas.addEventListener('webglcontextrestored', () => { stageContextLost = false; refreshStage(); });

  new ResizeObserver(() => {
    fitCanvases();
    refreshStage();
  }).observe(arena);

  window.addEventListener('load', () => {
    const nowMs = Date.now();
    const loaded = Storage.loadState(globalThis.localStorage, nowMs);
    hasExistingSave = loaded.found;
    state = loaded.state;
    syncStats(false);
    shieldHp = stats.shieldMax;
    buildSlotsAndTray();
    renderSlots();
    renderInspector();
    fitCanvases();
    syncStage();

    if (loaded.found) {
      const report = Progression.computeOfflineReport({
        elapsedMs: nowMs - state.savedAt,
        wave: state.wave,
        totalDps: stats.totalDps,
      });
      if (report.eligible) {
        pendingOffline = report;
        $('offline-time').textContent = Progression.formatDuration(report.elapsedSec);
        $('offline-kills').textContent = numFmt.format(report.kills);
        $('offline-scrap').textContent = `+${numFmt.format(report.scrap)}`;
        $('offline-summary').textContent = `离开期间前哨自动抵御了约 ${report.wavesSimulated} 波深海夜袭。`;
      }
    }

    initialized = true;
    renderMuteButton();
    renderTitleScreen();
    syncFlowUI();
    renderHud();
    requestAnimationFrame(frame);
  }, { once: true });
})();
