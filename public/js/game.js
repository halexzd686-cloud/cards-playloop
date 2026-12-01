(function () {
  'use strict';

  const {
    CORE_HP, CORE_RADIUS, POWER, MODULES, WAVES, ENEMIES, STAGES, SONAR_PULSE,
    DISTANCE_TO_SLOT, SLOT_COUNT, REPLAY_HOURS,
    deployCost, canDeploy, computeCollected, judgePromise,
  } = globalThis.PlayloopEngine;
  const requestedVariant = new URLSearchParams(location.search).get('v');
  const variant = ['fear', 'gain', 'curious'].includes(requestedVariant) ? requestedVariant : 'fear';
  const percent = new Intl.NumberFormat('zh-CN', { style: 'percent' });
  const damageFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const stepMs = 1000 / 60;
  const fullTurn = Math.PI * 2;
  const modules = {
    armor: { name: '装甲板', detail: '加固核心', icon: 'M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6Z M8 12l3 3 5-6' },
    turret: { name: '脉冲炮塔', detail: '自动攻击', icon: 'M6 19h12 M8 19v-5h8v5 M12 5v4 M5 8l3 3 M19 8l-3 3 M12 11v3' },
    sonar: { name: '声呐阵列', detail: '减慢敌速', icon: 'M12 19v-4 M9 12a4 4 0 0 1 6 0 M6 9a8 8 0 0 1 12 0 M3 6a12 12 0 0 1 18 0' },
  };

  const $ = (id) => document.getElementById(id);
  const game = document.querySelector('.game');
  const arena = document.querySelector('.arena');
  const core = document.querySelector('.core');
  const banner = document.querySelector('.banner');
  const timer = $('timer');
  const threatLog = $('threat-log');
  const shakeWrap = $('shake-wrap');
  const fxLayer = document.querySelector('.fx-layer');
  const stages = Array.from(document.querySelectorAll('[data-stage]'));
  const scores = Array.from(document.querySelectorAll('[data-score]'));
  const scene = $('scene').getContext('2d');
  const combat = $('combat').getContext('2d');
  const directions = Array.from({ length: SLOT_COUNT }, (_, slot) => -Math.PI / 2 - fullTurn * slot / SLOT_COUNT);
  const positions = directions.map((angle) => ({
    x: Math.cos(angle) * DISTANCE_TO_SLOT, y: Math.sin(angle) * DISTANCE_TO_SLOT,
  }));
  const loadout = Array(SLOT_COUNT).fill(null);
  const enemies = [];
  const enemyHits = new WeakMap();
  const flashTimers = new WeakMap();
  const particles = Array.from({ length: 20 }, () => ({
    x: Math.random(), y: Math.random(), radius: 1 + Math.random(), alpha: 0.15 + Math.random() * 0.25,
  }));
  const slotViews = [];
  const preview = document.createElement('div');
  preview.className = 'plate chip drag-preview';
  preview.hidden = true;
  document.body.append(preview);

  let phase = 'loading';
  let phaseSince = 0;
  let session;
  let startedAt;
  let hookEndedAt;
  let firstAction = true;
  let shownAt;
  let drag;
  let hoverSlot;
  let width;
  let height;
  let hp = CORE_HP;
  let maxHp = CORE_HP;
  let powerLeft = POWER;
  let passiveSlow = 0;
  let elapsedBattle = 0;
  let waveIndex = 0;
  let pulseAt = null;
  let lastHitAt = -Infinity;
  let kills = 0;
  let giantKilled = false;
  let held;
  let rated = false;
  let restarting = false;

  const icon = (type) => `<svg class="module-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${modules[type].icon}"/></svg>`;
  const record = (event, payload) => session.record(event, payload);
  const seconds = (ms) => ms / 1000;
  const stageElapsed = (now) => Math.max(0, now - phaseSince);
  const placedModules = () => loadout.filter(Boolean);

  function buildDeployment() {
    game.style.setProperty('--slot-radius', `${DISTANCE_TO_SLOT}px`);
    game.style.setProperty('--core-radius', `${CORE_RADIUS}px`);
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
        <button type="button" class="slot-upgrade" hidden>+</button>`;
      const face = element.querySelector('.slot-face');
      const label = element.querySelector('.slot-label');
      const upgrade = element.querySelector('.slot-upgrade');
      face.addEventListener('pointerdown', (event) => {
        if (loadout[slot]) beginDrag(event, loadout[slot].type, slot);
      });
      upgrade.addEventListener('click', () => upgradeModule(slot));
      $('slots').append(element);
      slotViews.push({ element, label, upgrade });
    });

    Object.entries(modules).forEach(([type, { name, detail }]) => {
      const element = document.createElement('div');
      element.className = 'plate panel tray-module';
      element.innerHTML = `${icon(type)}<div class="module-copy"><strong>${name}</strong><small>${detail}</small></div>
        <span class="module-cost">⚡ ${MODULES[type].cost}</span>`;
      element.addEventListener('pointerdown', (event) => beginDrag(event, type, null));
      $('tray').append(element);
    });
    renderDeployment();
  }

  function renderHud() {
    $('power').textContent = `${powerLeft} / ${POWER}`;
    $('integrity').textContent = percent.format(hp / maxHp);
    $('integrity-pill').classList.toggle('low', hp / maxHp < 0.5);
  }

  function renderDeployment() {
    const placed = placedModules();
    powerLeft = POWER - deployCost(placed);
    hp = CORE_HP;
    maxHp = CORE_HP;
    passiveSlow = 0;
    for (const { type, upgraded } of placed) {
      const stats = MODULES[type];
      if (type === 'armor') {
        hp += stats.heal;
        maxHp += stats.maxHp + (upgraded ? stats.upgrade.maxHp : 0);
      }
      if (type === 'sonar') passiveSlow = Math.max(passiveSlow, upgraded ? stats.upgrade.slow : stats.slow);
    }
    slotViews.forEach(({ element, label, upgrade }, slot) => {
      const installed = loadout[slot];
      element.classList.toggle('loaded', Boolean(installed));
      label.innerHTML = installed ? `${icon(installed.type)}<br>${modules[installed.type].name}` : '空舱';
      upgrade.hidden = !(installed && phase === 'deploy');
      if (!installed) return;
      upgrade.textContent = installed.upgraded ? '✓' : '+';
      upgrade.disabled = installed.upgraded || powerLeft < MODULES[installed.type].upgrade.cost;
      upgrade.setAttribute('aria-label', installed.upgraded
        ? `${modules[installed.type].name}已升级`
        : `升级${modules[installed.type].name}，消耗 ${MODULES[installed.type].upgrade.cost} 电力`);
    });
    renderHud();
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

  function showEnemyHit(enemy, damage, at) {
    if (motion.matches || damage <= 0) return;
    let hit = enemyHits.get(enemy);
    // Turret damage is continuous. Group consecutive ticks into readable numbers.
    if (!hit || at - hit.at >= 250) {
      const number = addEffect('damage-number', 420);
      number.style.left = `${width / 2 + Math.cos(enemy.angle) * enemy.radius}px`;
      number.style.top = `${height / 2 + Math.sin(enemy.angle) * enemy.radius - 10}px`;
      hit = { at, number, damage: 0 };
      enemyHits.set(enemy, hit);
    }
    hit.damage += damage;
    if (hit.damage >= 0.05) hit.number.textContent = `−${damageFormat.format(hit.damage)}`;
  }

  function beginDrag(event, type, slot) {
    if (phase !== 'deploy' || drag || event.button !== 0) return;
    event.preventDefault();
    const source = event.currentTarget;
    source.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, type, slot, source };
    preview.innerHTML = `${icon(type)}${modules[type].name}`;
    preview.hidden = false;
    trackDrag(event);
    record('drag_start', { type, from: slot === null ? 'tray' : 'slot', slot });
    if (firstAction) {
      firstAction = false;
      record('first_action', { since_hook_ms: performance.now() - hookEndedAt });
    }
  }

  function getSlot(event) {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot');
    return element ? Number(element.dataset.slot) : null;
  }

  function trackDrag(event) {
    if (event.pointerId !== drag?.id) return;
    event.preventDefault();
    preview.style.left = `${event.clientX}px`;
    preview.style.top = `${event.clientY}px`;
    hoverSlot?.classList.remove('hovering');
    hoverSlot = slotViews[getSlot(event)]?.element;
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
    const { type, slot: origin } = drag;
    const slot = getSlot(event);
    clearDrag();
    if (phase !== 'deploy') return;
    if (slot === null) {
      record('drag_drop', { type, slot, ok: false, reason: 'out' });
      return;
    }
    const candidate = { type, slot, upgraded: origin === null ? false : loadout[origin].upgraded };
    const next = placedModules().filter((module) => module.slot !== origin);
    const check = slot === origin
      ? { ok: false, reason: 'occupied' }
      : canDeploy(POWER, [...next, candidate]);
    record('drag_drop', { type, slot, ok: check.ok, reason: check.ok ? 'placed' : check.reason });
    if (!check.ok) {
      flash(slotViews[slot].element, 'rejected');
      return;
    }
    if (origin !== null) loadout[origin] = null;
    loadout[slot] = candidate;
    renderDeployment();
    record('module_place', { slot, type, cost: origin === null ? MODULES[type].cost : 0, power_left: powerLeft });
  }

  function upgradeModule(slot) {
    if (phase !== 'deploy' || drag) return;
    const module = loadout[slot];
    if (!module || module.upgraded) return;
    const { type } = module;
    const cost = MODULES[type].upgrade.cost;
    if (powerLeft < cost) return;
    module.upgraded = true;
    renderDeployment();
    record('module_upgrade', { slot, type, cost, power_left: powerLeft });
  }

  function changePhase(next, at) {
    phase = next;
    phaseSince = at;
    game.dataset.phase = next;
    banner.hidden = next !== 'battle';
    for (const stage of stages) {
      if (stage.dataset.stage === next) stage.setAttribute('aria-current', 'step');
      else stage.removeAttribute('aria-current');
    }
    showPhaseView($('hook'), next === 'hook');
    showPhaseView($('deploy-controls'), next === 'deploy');
    showPhaseView($('replay-view'), next === 'replay');
    showPhaseView($('replay-controls'), next === 'replay');
    showPhaseView($('battle-controls'), next === 'battle');
    showPhaseView($('result'), next === 'result');
  }

  function showPhaseView(view, visible) {
    view.hidden = !visible;
    view.inert = !visible;
  }

  function startDeploy(at) {
    hookEndedAt = performance.now();
    changePhase('deploy', at);
  }

  function startReplay(at) {
    clearDrag();
    record('deploy_done', { power_left: powerLeft, modules: placedModules(), deploy_ms: stageElapsed(at) });
    changePhase('replay', at);
    renderDeployment();
    record('offline_replay', { phase: 'start', days: REPLAY_HOURS });
  }

  function startBattle(at, skipped) {
    const payload = { phase: 'end', days: REPLAY_HOURS };
    if (skipped) payload.skipped = true;
    record('offline_replay', payload);
    timer.textContent = `${Math.ceil(seconds(STAGES.battle))}s`;
    changePhase('battle', at);
    spawnWave(WAVES[waveIndex++]);
  }

  function logThreat(message) {
    const entry = document.createElement('li');
    entry.textContent = message;
    threatLog.prepend(entry);
    if (threatLog.children.length > 3) threatLog.lastElementChild.remove();
  }

  function spawnWave(wave) {
    const count = wave.spawn.reduce((total, group) => total + group.count, 0);
    let index = 0;
    for (const { kind, count: groupSize } of wave.spawn) {
      const stats = ENEMIES[kind];
      for (let i = 0; i < groupSize; i++) {
        const arc = index / (count - 1) - 0.5;
        const angle = directions[wave.n - 1] + arc * (fullTurn / SLOT_COUNT) * 0.8;
        const radius = kind === 'giant'
          ? DISTANCE_TO_SLOT + CORE_RADIUS
          : DISTANCE_TO_SLOT + MODULES.turret.range * 0.72 + stats.speed * index * 0.45;
        enemies.push({ kind, wave: wave.n, angle, radius, hp: stats.hp });
        index++;
      }
    }
    $('wave').textContent = `第 ${wave.n} / ${WAVES.length} 波`;
    if (wave.n === 1) threatLog.replaceChildren();
    logThreat(`第 ${wave.n} 波 · ${count} 个目标`);
    if (!motion.matches) flash(banner, 'wave-start', 300);
    record('wave_start', { n: wave.n, enemies: count });
  }

  function advanceBattle(until) {
    const target = Math.min(until, STAGES.battle);
    while (phase === 'battle' && elapsedBattle < target) {
      const nextWave = WAVES[waveIndex];
      const stepEnd = Math.min(target, elapsedBattle + stepMs, nextWave?.atMs ?? Infinity);
      simulateStep(stepEnd - elapsedBattle, stepEnd);
      elapsedBattle = stepEnd;
      if (phase === 'battle' && nextWave?.atMs === stepEnd) {
        spawnWave(nextWave);
        waveIndex++;
      }
    }
    if (phase === 'battle' && elapsedBattle >= STAGES.battle) conclude(true);
  }

  function simulateStep(ms, stepEnd) {
    const dt = seconds(ms);
    for (const module of loadout) {
      if (module?.type !== 'turret') continue;
      const turret = MODULES.turret;
      const { x, y } = positions[module.slot];
      let target = null;
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || (target && enemy.radius >= target.radius)) continue;
        const distance = Math.hypot(enemy.radius * Math.cos(enemy.angle) - x, enemy.radius * Math.sin(enemy.angle) - y);
        if (distance <= turret.range) target = enemy;
      }
      module.target = target;
      if (!target) continue;
      const damage = (turret.dps + (module.upgraded ? turret.upgrade.dps : 0)) * dt;
      const shownDamage = Math.min(target.hp, damage);
      target.hp -= damage;
      showEnemyHit(target, shownDamage, stepEnd);
      if (target.hp <= 0) {
        kills++;
        if (target.kind === 'giant') giantKilled = true;
        record('enemy_killed', { kind: target.kind, wave: target.wave });
      }
    }

    const pulsingMs = pulseAt === null ? 0 : Math.max(0, Math.min(ms, pulseAt + SONAR_PULSE.durationMs - elapsedBattle));
    const travelTime = dt * (1 - passiveSlow) - seconds(pulsingMs) * (SONAR_PULSE.slow - passiveSlow);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      const stats = ENEMIES[enemy.kind];
      if (enemy.hp > 0) enemy.radius -= stats.speed * travelTime;
      if (enemy.hp <= 0) {
        enemies.splice(i, 1);
      } else if (enemy.radius <= CORE_RADIUS) {
        enemies.splice(i, 1);
        hp = Math.max(0, hp - stats.damage);
        lastHitAt = stepEnd;
        if (!motion.matches) {
          flash(game, 'core-pulse', 400);
          flash(shakeWrap, 'shaking', 160);
        }
        renderHud();
        logThreat(`核心受击 · ${percent.format(hp / maxHp)}`);
        record('core_hit', { dmg: stats.damage, hp_left: hp, wave: enemy.wave });
        if (hp === 0) {
          conclude(false);
          return;
        }
      }
    }
  }

  function useSonar() {
    if (phase !== 'battle') return;
    advanceBattle(stageElapsed(performance.now()));
    if (phase !== 'battle') return;
    const wave = WAVES[waveIndex - 1].n;
    if (pulseAt !== null) {
      record('sonar_blocked', { wave, reason: 'no_charge' });
      return;
    }
    pulseAt = elapsedBattle;
    $('sonar').setAttribute('aria-disabled', 'true');
    $('charge-state').textContent = '充能已用';
    if (!motion.matches) addEffect('sonar-ring', 3000);
    record('sonar', { wave });
  }

  function conclude(survived) {
    held = survived;
    const collected = computeCollected({ kills, powerLeft });
    const promise = judgePromise(variant, { held, hpLeft: hp, kills, collected, giantKilled });
    record('result', {
      held, hp_left: hp, kills, giant_killed: giantKilled, power_left: powerLeft, promise_kept: promise.kept,
    });
    changePhase('result', performance.now());
    document.querySelector('.results').dataset.held = held;
    $('result-title').textContent = held ? '基地守住' : '基地失守';
    $('result-integrity').textContent = percent.format(hp / maxHp);
    $('result-kills').textContent = kills;
    $('promise').textContent = promise.kept ? '兑现' : '未兑现';
    $('promise').title = promise.reason;
    $('result-title').focus({ preventScroll: true });
  }

  function fitCanvases() {
    width = arena.clientWidth;
    height = arena.clientHeight;
    fxLayer.style.setProperty('--ring-end', 1 + Math.hypot(width, height) / (2 * CORE_RADIUS));
    const dpr = window.devicePixelRatio;
    for (const ctx of [scene, combat]) {
      ctx.canvas.width = Math.round(width * dpr);
      ctx.canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function paintWater(now, replayProgress) {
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
    if (phase !== 'replay' || replayProgress < 0.55) return;
    const angle = directions.at(-1);
    const x = width / 2 + Math.cos(angle) * DISTANCE_TO_SLOT * 1.35;
    const y = height / 2 + Math.sin(angle) * DISTANCE_TO_SLOT * 1.35;
    scene.save();
    scene.fillStyle = '#ff7a3d';
    scene.shadowColor = scene.fillStyle;
    scene.shadowBlur = 16;
    scene.beginPath();
    scene.arc(x, y, 3, 0, fullTurn);
    scene.fill();
    scene.restore();
  }

  function drawEnemy(enemy) {
    const { kind, angle, radius } = enemy;
    combat.save();
    combat.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    combat.rotate(angle - Math.PI / 2);
    const hitAge = motion.matches ? Infinity : elapsedBattle - (enemyHits.get(enemy)?.at ?? -Infinity);
    if (hitAge < 120) {
      const scale = enemyHitScale(hitAge);
      combat.scale(scale, scale);
    }
    const hit = hitAge < 90;
    combat.strokeStyle = hit ? '#fff' : kind === 'small' ? '#2ee6c9' : kind === 'medium' ? '#ff7a3d' : '#ff5a3c';
    combat.fillStyle = hit ? '#fff' : kind === 'small' ? '#144453' : '#452b2a';
    combat.lineWidth = hit ? 2 : 1.4;
    combat.beginPath();
    if (kind === 'small') {
      combat.moveTo(0, -9);
      combat.lineTo(-7, 4);
      combat.lineTo(7, 4);
      combat.closePath();
      combat.fill();
      combat.stroke();
      combat.beginPath();
      combat.moveTo(-4, 4);
      combat.quadraticCurveTo(-6, 8, -3, 11);
      combat.moveTo(4, 4);
      combat.quadraticCurveTo(6, 8, 3, 11);
    } else if (kind === 'medium') {
      combat.ellipse(0, 0, 14, 8, 0, 0, fullTurn);
      combat.fill();
      combat.stroke();
      combat.beginPath();
      for (const side of [-1, 1]) {
        combat.moveTo(side * 12, -3);
        combat.lineTo(side * 19, -5);
        combat.lineTo(side * 18, -12);
        combat.moveTo(side * 12, 3);
        combat.lineTo(side * 18, 8);
        combat.moveTo(side * 7, 7);
        combat.lineTo(side * 10, 11);
      }
    } else {
      combat.ellipse(0, -5, 18, 13, 0, 0, fullTurn);
      combat.fill();
      combat.stroke();
      combat.beginPath();
      for (const i of [-1, 0, 1]) {
        const sway = motion.matches ? 0 : Math.sin(elapsedBattle / 130 + i) * 8;
        combat.moveTo(i * 10, 4);
        combat.bezierCurveTo(i * 15 + sway, 13, i * 12 - sway, 22, i * 17 + sway, 29);
      }
    }
    combat.stroke();
    combat.restore();
  }

  function enemyHitScale(age) {
    if (age < 40) return 0.86 + 0.14 * (1 - age / 40) ** 3;
    const t = (age - 120) / 80;
    return 0.86 + 0.14 * (1 + 2.70158 * t ** 3 + 1.70158 * t ** 2);
  }

  function paintCombat() {
    combat.clearRect(0, 0, width, height);
    core.classList.toggle('hit', !motion.matches && phase === 'battle' && elapsedBattle - lastHitAt < 90);
    if (phase !== 'battle') return;
    combat.save();
    combat.translate(width / 2, height / 2);
    combat.strokeStyle = '#2ee6c983';
    if (!motion.matches) {
      for (const module of loadout) {
        const target = module?.target;
        if (!target || !enemies.includes(target)) continue;
        const { x, y } = positions[module.slot];
        combat.beginPath();
        combat.moveTo(x, y);
        combat.lineTo(Math.cos(target.angle) * target.radius, Math.sin(target.angle) * target.radius);
        combat.stroke();
      }
    }
    for (const enemy of enemies) drawEnemy(enemy);
    combat.restore();
  }

  function frame() {
    const now = performance.now();
    if (phase === 'hook' && stageElapsed(now) >= STAGES.hook) startDeploy(phaseSince + STAGES.hook);
    if (phase === 'deploy' && stageElapsed(now) >= STAGES.deploy) startReplay(phaseSince + STAGES.deploy);
    if (phase === 'replay' && stageElapsed(now) >= STAGES.replay) startBattle(phaseSince + STAGES.replay, false);
    if (phase === 'battle') advanceBattle(stageElapsed(now));
    const progress = Math.min(1, stageElapsed(now) / (STAGES[phase] ?? 1));
    if (phase === 'battle') timer.textContent = `${Math.ceil(seconds(STAGES.battle * (1 - progress)))}s`;
    if (phase === 'hook') $('hook-progress').style.width = `${(1 - progress) * 100}%`;
    if (phase === 'replay') {
      $('replay-hours').textContent = `${Math.round(REPLAY_HOURS * progress)} / ${REPLAY_HOURS} 小时`;
      $('pressure-level').style.width = `${progress * 100}%`;
      $('pressure-level').classList.toggle('low', progress < 0.5);
      $('pressure').setAttribute('aria-valuenow', progress.toFixed(2));
    }
    paintWater(now, progress);
    paintCombat();
    if (phase !== 'result') requestAnimationFrame(frame);
  }

  document.addEventListener('pointermove', trackDrag, { passive: false });
  document.addEventListener('pointerup', drop);
  document.addEventListener('pointercancel', (event) => {
    if (event.pointerId === drag?.id) clearDrag();
  });
  $('skip-hook').addEventListener('click', () => {
    if (phase !== 'hook' || shownAt === undefined) return;
    const now = performance.now();
    record('hook_skip', { shown_ms: now - shownAt });
    startDeploy(now);
  });
  $('begin').addEventListener('click', () => {
    if (phase === 'deploy') startReplay(performance.now());
  });
  $('skip-replay').addEventListener('click', () => {
    if (phase === 'replay') startBattle(performance.now(), true);
  });
  $('sonar').addEventListener('click', useSonar);
  for (const button of scores) {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      if (phase !== 'result' || rated) return;
      rated = true;
      record('congruence', { score: Number(button.dataset.score) });
      button.setAttribute('aria-pressed', 'true');
      scores.forEach((score) => { score.disabled = true; });
    });
  }
  $('download').addEventListener('click', () => session.downloadSession());
  $('restart').addEventListener('click', () => {
    if (restarting) return;
    restarting = true;
    record('replay', { prev_held: held });
    location.reload();
  });
  window.addEventListener('pagehide', () => {
    if (session) record('session_end', { dur_ms: performance.now() - startedAt });
  }, { once: true });

  buildDeployment();
  new ResizeObserver(() => {
    fitCanvases();
    if (phase === 'result') paintWater(performance.now(), 0);
  }).observe(arena);
  window.addEventListener('load', () => {
    session = globalThis.PlayloopSession.createSession({ variant });
    startedAt = performance.now();
    record('session_start', {
      w: innerWidth, h: innerHeight, dpr: devicePixelRatio,
      ua_class: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop', reduced_motion: motion.matches,
    });
    changePhase('hook', startedAt);
    $('skip-hook').disabled = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      shownAt = performance.now();
      record('hook_shown', { kind: variant, promise_ms: STAGES.hook });
      $('skip-hook').disabled = false;
      fitCanvases();
      frame();
    }));
  }, { once: true });
})();
