(function () {
  'use strict';

  const Engine = globalThis.AbyssEngine;
  const Progression = globalThis.AbyssProgression;
  const Storage = globalThis.AbyssStorage;

  const {
    CORE_HP, CORE_RADIUS, DISTANCE_TO_SLOT, MAX_LEVEL, SPEED_OPTIONS, SONAR_PULSE,
    MODULES, moduleUpgradeCost, moduleRefundScrap, moduleStats, computeLoadoutStats,
    canPlaceModule, generateWave,
  } = Engine;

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

  let state = Storage.createDefaultState();
  let stats = computeLoadoutStats(state.loadout, state.maxPower, CORE_HP);
  let directions = [];
  let positions = [];
  let beams = [];
  let slotViews = [];
  let trayViews = new Map();

  const enemies = [];
  const enemyHits = new WeakMap();
  const flashTimers = new WeakMap();

  let paused = false;
  let modalOpen = false;
  let pendingOffline = null;
  let selectedSlot = null;
  let currentWaveDef = null;
  let nextWaveAt = null;
  let simTimeMs = 0;
  let lastFrameNow = 0;
  let lastSaveNow = 0;
  let lastHitAt = -Infinity;
  let sonarActiveUntil = -Infinity;
  let sonarCooldownUntil = -Infinity;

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
          <svg class="hexagon" viewBox="0 0 76 72" aria-hidden="true"><path d="M38 2 74 19v34L38 70 2 53V19Z"/></svg>
          <span class="slot-label"></span>
        </div>
        <span class="slot-level" hidden></span>`;
      const face = element.querySelector('.slot-face');
      const label = element.querySelector('.slot-label');
      const levelBadge = element.querySelector('.slot-level');
      face.addEventListener('pointerdown', (event) => {
        const installed = state.loadout[slot];
        if (!installed) return;
        beginDrag(event, installed.type, slot);
      });
      $('slots').append(element);
      slotViews.push({ element, label, levelBadge, type: null, sprite: null, aim: 0 });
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
  }

  function renderHud() {
    $('scrap').textContent = numFmt.format(state.scrap);
    $('power').textContent = `${stats.powerLeft} / ${state.maxPower}`;
    const ratio = Math.max(0, state.hp / stats.maxHp);
    $('integrity').textContent = percent.format(ratio);
    $('integrity-pill').classList.toggle('low', ratio < 0.5);

    const bossPrefix = currentWaveDef?.isBoss ? 'BOSS · ' : currentWaveDef?.isMiniBoss ? '精英 · ' : '';
    $('wave').textContent = `${bossPrefix}第 ${state.wave} 波`;
    $('wave-left').textContent = enemies.length > 0 ? `${enemies.length} 敌` : '休整中';

    $('speed-btn').textContent = `${state.speed}×`;
    $('speed-btn').setAttribute('aria-pressed', String(state.speed > 1));
    $('pause-btn').textContent = paused ? '继续' : '暂停';
    $('pause-btn').setAttribute('aria-pressed', String(paused));

    $('stat-best').textContent = numFmt.format(state.bestWave);
    $('stat-kills').textContent = numFmt.format(state.totalKills);
    $('stat-dps').textContent = damageFormat.format(stats.totalDps);
    $('stat-regen').textContent = `${damageFormat.format(stats.regen)}/s`;

    // Tray affordability visual
    for (const [type, element] of trayViews.entries()) {
      const def = MODULES[type];
      const affordable = state.scrap >= def.buildScrap && stats.powerLeft >= def.powerCost;
      element.classList.toggle('unaffordable', !affordable);
    }

    // Sonar cooldown state
    const sonarBtn = $('sonar');
    const chargeState = $('charge-state');
    if (simTimeMs < sonarActiveUntil) {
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
      const { element, label, levelBadge } = view;
      const installed = state.loadout[slot];
      const type = installed?.type ?? null;
      if (view.type !== type || !label.hasChildNodes()) {
        view.type = type;
        view.aim = 0;
        element.classList.toggle('loaded', Boolean(type));
        label.innerHTML = type ? `${iconSvg(type)}<span class="slot-name">${MODULES[type].name}</span>` : '空舱';
        view.sprite = type ? addModuleSprite(label, type, 'slot-sprite') : null;
      }
      element.classList.toggle('selected', selectedSlot === slot && Boolean(installed));
      levelBadge.hidden = !installed;
      if (installed) levelBadge.textContent = `Lv.${installed.level}`;
    });
  }

  function renderInspector() {
    const panel = $('inspector');
    const installed = selectedSlot !== null ? state.loadout[selectedSlot] : null;
    if (!installed) {
      panel.hidden = true;
      selectedSlot = null;
      return;
    }
    panel.hidden = false;
    const def = MODULES[installed.type];
    const mStats = moduleStats(installed.type, installed.level);
    $('ins-name').textContent = def.name;
    $('ins-level').textContent = `Lv.${installed.level} / ${MAX_LEVEL}`;

    if (installed.type === 'turret') {
      $('ins-stats').textContent = `DPS ${mStats.dps} · 射程 ${mStats.range}`;
    } else if (installed.type === 'sonar') {
      $('ins-stats').textContent = `减速 ${Math.round(mStats.slow * 100)}% · 易伤 +${Math.round(mStats.vulnerability * 100)}%`;
    } else {
      $('ins-stats').textContent = `核心上限 +${mStats.maxHp} · 自修 +${mStats.regen}/s`;
    }

    $('ins-perk').textContent = mStats.perk
      ? `已激活特性：${mStats.perk}`
      : `Lv.5 解锁：${def.tier5}`;

    const upCost = moduleUpgradeCost(installed.type, installed.level);
    const upBtn = $('ins-upgrade');
    if (upCost === null) {
      upBtn.textContent = '已满级';
      upBtn.disabled = true;
    } else {
      upBtn.textContent = `升级 (⚙ ${numFmt.format(upCost)})`;
      upBtn.disabled = state.scrap < upCost;
    }

    const refund = moduleRefundScrap(installed.type, installed.level);
    $('ins-sell').textContent = `拆除 (+⚙ ${numFmt.format(refund)})`;
  }

  function selectSlot(slot) {
    selectedSlot = selectedSlot === slot ? null : slot;
    renderSlots();
    renderInspector();
  }

  function upgradeSelected() {
    if (selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const cost = moduleUpgradeCost(installed.type, installed.level);
    if (cost === null || state.scrap < cost) return;
    state.scrap -= cost;
    installed.level += 1;
    syncStats(true);
    renderSlots();
    renderInspector();
    renderHud();
    logThreat(`${MODULES[installed.type].name} 升至 Lv.${installed.level}`);
    persistNow();
  }

  function sellSelected() {
    if (selectedSlot === null) return;
    const installed = state.loadout[selectedSlot];
    if (!installed) return;
    const refund = moduleRefundScrap(installed.type, installed.level);
    state.scrap += refund;
    state.loadout[selectedSlot] = null;
    logThreat(`拆除 ${MODULES[installed.type].name}，回收 ⚙ ${refund}`);
    selectedSlot = null;
    syncStats(false);
    renderSlots();
    renderInspector();
    renderHud();
    persistNow();
  }

  function beginDrag(event, type, slot) {
    if (modalOpen || drag || event.button !== 0) return;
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

    // Clicking an installed slot toggles its upgrade/sell inspector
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
      state.loadout[slot] = { type, slot, level: 1 };
      selectedSlot = slot;
      logThreat(`部署 ${MODULES[type].name} 至 ${slot + 1} 号舱`);
    }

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
        });
        idx++;
      }
    }

    nextWaveAt = null;
    if (!motion.matches) flash(waveBanner, 'wave-start', 300);
    if (currentWaveDef.isBoss) {
      logThreat(`⚠ 深渊 BOSS 降临 · 第 ${waveNumber} 波！`);
    } else {
      logThreat(`第 ${waveNumber} 波来袭 · ${totalCount} 个目标`);
    }
    renderHud();
  }

  function showEnemyHit(enemy, damage, at) {
    if (motion.matches || damage <= 0) return;
    let hit = enemyHits.get(enemy);
    const isKill = enemy.hp <= 0;
    const newHit = !hit || at - hit.at >= 260;
    const x = Math.cos(enemy.angle) * enemy.radius;
    const y = Math.sin(enemy.angle) * enemy.radius;
    if (threeActive && (newHit || isKill)) threeStage.spawnBurst(x, y, enemy.kind, isKill);
    if (newHit) {
      const number = addEffect('damage-number', 420);
      number.style.left = `${width / 2 + x}px`;
      number.style.top = `${height / 2 + y - 10}px`;
      hit = { at, number, damage: 0 };
      enemyHits.set(enemy, hit);
    }
    hit.damage += damage;
    if (hit.damage >= 0.05) hit.number.textContent = `−${damageFormat.format(hit.damage)}`;
  }

  function showScrapGain(x, y, amount) {
    if (motion.matches || amount <= 0) return;
    const tag = addEffect('scrap-float', 520);
    tag.style.left = `${width / 2 + x}px`;
    tag.style.top = `${height / 2 + y - 20}px`;
    tag.textContent = `+⚙${amount}`;
  }

  function triggerBreach() {
    modalOpen = true;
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

    // Passive core regeneration
    if (state.hp < stats.maxHp && state.hp > 0) {
      state.hp = Math.min(stats.maxHp, state.hp + stats.regen * dt);
    }

    // Turrets fire continuously
    const vulnMult = 1 + stats.vulnerability;
    for (const mod of state.loadout) {
      if (!mod || mod.type !== 'turret') continue;
      const mStats = moduleStats('turret', mod.level);
      const { x, y } = positions[mod.slot];
      let target = null;
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || (target && enemy.radius >= target.radius)) continue;
        const dist = Math.hypot(enemy.radius * Math.cos(enemy.angle) - x, enemy.radius * Math.sin(enemy.angle) - y);
        if (dist <= mStats.range) target = enemy;
      }
      mod.target = target;
      if (!target) continue;
      const dmg = mStats.dps * vulnMult * dt;
      const shown = Math.min(target.hp, dmg);
      target.hp -= dmg;
      showEnemyHit(target, shown, simTimeMs);
      if (target.hp <= 0) {
        state.totalKills += 1;
        state.scrap += target.scrap;
        showScrapGain(Math.cos(target.angle) * target.radius, Math.sin(target.angle) * target.radius, target.scrap);
      }
    }

    // Enemy movement & core impact
    const activeSlow = simTimeMs < sonarActiveUntil
      ? Math.max(stats.passiveSlow, SONAR_PULSE.slow)
      : stats.passiveSlow;
    const speedFactor = 1 - activeSlow;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (enemy.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }
      enemy.radius -= enemy.speed * speedFactor * dt;
      if (enemy.radius <= CORE_RADIUS) {
        enemies.splice(i, 1);
        const taken = Math.max(1, Math.round(enemy.damage * (1 - stats.damageReduction)));
        state.hp = Math.max(0, state.hp - taken);
        lastHitAt = simTimeMs;
        if (!motion.matches) {
          if (threeActive) threeStage.triggerCoreHit();
          flash(game, 'core-pulse', 400);
          flash(shakeWrap, 'shaking', 160);
        }
        logThreat(`核心受击 −${taken} · 完整度 ${percent.format(state.hp / stats.maxHp)}`);
        if (state.hp <= 0) {
          triggerBreach();
          return;
        }
      }
    }

    // Wave clear -> bonus & schedule next endless wave
    if (enemies.length === 0 && currentWaveDef) {
      if (nextWaveAt === null) {
        state.scrap += currentWaveDef.clearBonus;
        logThreat(`第 ${state.wave} 波清剿完成 · 奖励 ⚙ ${currentWaveDef.clearBonus}`);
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
    if (modalOpen || simTimeMs < sonarCooldownUntil) return;
    sonarActiveUntil = simTimeMs + SONAR_PULSE.durationMs;
    sonarCooldownUntil = simTimeMs + SONAR_PULSE.cooldownMs;
    if (!motion.matches) {
      if (threeActive) threeStage.triggerSonarPulse();
      else addEffect('sonar-ring', 3000);
    }
    logThreat('声呐脉冲释放 · 敌群大幅减速');
    renderHud();
  }

  function persistNow() {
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
    combat.save();
    combat.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);

    // Mini HP bar when damaged
    if (enemy.hp < enemy.maxHp) {
      const barW = kind === 'giant' ? 44 : kind === 'medium' ? 28 : 20;
      const barY = kind === 'giant' ? -44 : kind === 'medium' ? -24 : -18;
      combat.fillStyle = '#06121acc';
      combat.fillRect(-barW / 2, barY, barW, 4);
      combat.fillStyle = kind === 'giant' ? '#ff5a3c' : '#3fe0c4';
      combat.fillRect(-barW / 2, barY, barW * Math.max(0, enemy.hp / enemy.maxHp), 4);
    }

    combat.rotate(angle - Math.PI / 2);
    const hitAge = motion.matches ? Infinity : simTimeMs - (enemyHits.get(enemy)?.at ?? -Infinity);
    if (hitAge < 120) {
      const scale = enemyHitScale(hitAge);
      combat.scale(scale, scale);
    }
    const { image: sprite, width: spriteWidth, height: spriteHeight } = enemySprites[kind];
    if (sprite?.complete && sprite.naturalWidth > 0) {
      if (!motion.matches && kind === 'small') {
        const scale = 1 + 0.05 * Math.sin(simTimeMs / 180 + angle);
        combat.scale(scale, scale);
      }
      if (!motion.matches && kind === 'giant') combat.rotate(Math.sin(simTimeMs / 240) * 0.06);
      if (hitAge < 90) combat.filter = 'brightness(2.5) contrast(1.1)';
      combat.drawImage(sprite, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
      combat.filter = 'none';
      combat.restore();
      return;
    }

    combat.strokeStyle = hitAge < 90 ? '#fff' : '#2ee6c9';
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
    combat.strokeStyle = '#2ee6c999';
    combat.lineWidth = 2;

    for (let slot = 0; slot < state.maxSlots; slot++) {
      const beam = beams[slot];
      const view = slotViews[slot];
      const target = state.loadout[slot]?.target;
      beam.active = Boolean(target && enemies.includes(target));
      let aim = 0;
      if (beam.active) {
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
      if (beam.active && !motion.matches && !threeActive) {
        combat.beginPath();
        combat.moveTo(beam.sx, beam.sy);
        combat.lineTo(beam.tx, beam.ty);
        combat.stroke();
      }
    }

    for (const enemy of enemies) drawEnemy(enemy);
    combat.restore();
  }

  function frame(now) {
    if (!lastFrameNow) lastFrameNow = now;
    const rawDt = Math.min(100, now - lastFrameNow);
    lastFrameNow = now;

    if (!paused && !modalOpen) {
      let remaining = rawDt * state.speed;
      while (remaining > 0 && !modalOpen) {
        const step = Math.min(fixedStepMs, remaining);
        simulateStep(step);
        remaining -= step;
      }
    }

    if (now - lastSaveNow >= 5000 && !modalOpen) {
      persistNow();
    }

    renderHud();
    if (selectedSlot !== null) renderInspector();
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

  $('speed-btn').addEventListener('click', () => {
    const idx = SPEED_OPTIONS.indexOf(state.speed);
    state.speed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    renderHud();
    persistNow();
  });

  $('pause-btn').addEventListener('click', () => {
    paused = !paused;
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
    modalOpen = false;
    persistNow();
    if (!currentWaveDef) spawnWave(state.wave);
  });

  $('repair-continue').addEventListener('click', () => {
    enemies.length = 0;
    state.wave = Math.max(1, state.wave - 1);
    state.hp = stats.maxHp;
    $('breach-modal').hidden = true;
    modalOpen = false;
    logThreat(`核心已修复，退回第 ${state.wave} 波重整防线`);
    spawnWave(state.wave);
    persistNow();
  });

  $('reset-save').addEventListener('click', () => {
    if (!confirm('确认重置当前存档并从第 1 波重新开始？')) return;
    Storage.clearState();
    location.reload();
  });

  window.addEventListener('pagehide', () => {
    persistNow();
    threeStage?.dispose();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistNow();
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
    state = loaded.state;
    syncStats(false);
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
        modalOpen = true;
        $('offline-time').textContent = Progression.formatDuration(report.elapsedSec);
        $('offline-kills').textContent = numFmt.format(report.kills);
        $('offline-scrap').textContent = `+${numFmt.format(report.scrap)}`;
        $('offline-summary').textContent = `离开期间前哨自动抵御了约 ${report.wavesSimulated} 波深海夜袭。`;
        $('offline-modal').hidden = false;
      }
    }

    if (!modalOpen) spawnWave(state.wave);
    renderHud();
    requestAnimationFrame(frame);
  }, { once: true });
})();
