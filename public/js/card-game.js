(function () {
  'use strict';

  const Cards = window.AbyssCards;
  const Battle = window.AbyssCardBattle;
  const AudioMod = window.AbyssAudio;
  const BgmMod = window.AbyssBgm;
  const $ = (id) => document.getElementById(id);

  const audio = AudioMod?.createAudioEngine?.() || null;
  const bgm = BgmMod?.createBgmEngine?.() || null;

  const ENCOUNTER_PLAN = [
    { act: 1, type: 'combat', label: '第 1 海域 · 浅海前哨 200m · 遭遇 1/5' },
    { act: 1, type: 'combat', label: '第 1 海域 · 浅海前哨 200m · 遭遇 2/5' },
    { act: 1, type: 'elite', label: '第 1 海域 · 浅海前哨 200m · 精英伏击 3/5' },
    { act: 2, type: 'combat', label: '第 2 海域 · 暮光暗流 1000m · 遭遇 4/5' },
    { act: 2, type: 'boss', label: '第 2 海域 · 暮光暗流 1000m · 海域主宰 5/5' },
  ];

  const VFX_ICONS = {
    pulse: '⚡', laser: '🔺', emp: '🌩️', torpedo: '🚀',
    acid: '☣️', gravity: '🌀', sonar: '❄️', shield: '🛡️', abyss: '🟣',
  };

  let runDeck = [];
  let encounterIdx = 0;
  let playerHp = 80;
  const playerMaxHp = 80;
  let battle = null;
  let selectedHandIdx = null;
  let dragState = null;

  // Full-screen VFX Canvas
  const vfxCanvas = $('vfx-canvas');
  const vfxCtx = vfxCanvas.getContext('2d');
  const activeBeams = [];
  const activeProjectiles = [];
  const activeRings = [];
  const activeSparks = [];
  const enemyDomMap = new Map();
  let busyTurn = false;

  function fitVfxCanvas() {
    const rect = $('battle-stage').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vfxCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    vfxCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    vfxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', fitVfxCanvas);

  function getCenterInStage(el) {
    const stageRect = $('battle-stage').getBoundingClientRect();
    const r = el.getBoundingClientRect();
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
    setTimeout(() => node.remove(), 740);
  }

  function triggerShake() {
    const app = $('deck-app');
    app.classList.remove('shaking');
    void app.offsetWidth;
    app.classList.add('shaking');
  }

  function spawnSparks(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.8;
      activeSparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 1.8 + Math.random() * 2.4,
        color,
        alpha: 1,
      });
    }
  }

  function emitCardSkillVfx(vfx, color) {
    const coreEl = $('player-core-rig');
    const c = getCenterInStage(coreEl);
    activeRings.push({ x: c.x, y: c.y, r: 22, maxR: vfx === 'sonar' ? 220 : 120, color, alpha: 0.95 });
    spawnSparks(c.x, c.y, color, 16);
    if (vfx === 'shield') audio?.playUpgrade?.();
    else audio?.playUiClick?.();
  }

  function triggerImpact(targetEl, tPos, col, ev) {
    if (targetEl) {
      targetEl.classList.remove('hit');
      void targetEl.offsetWidth;
      targetEl.classList.add('hit');
    }
    activeRings.push({ x: tPos.x, y: tPos.y, r: 10, maxR: ev.vfx === 'torpedo' ? 88 : 54, color: col, alpha: 0.95 });
    spawnSparks(tPos.x, tPos.y, col, ev.vfx === 'torpedo' ? 22 : 14);
    spawnFloatNum(targetEl, `-${ev.amount}`, ev.shieldBroken ? '#62e8ff' : '#ffd166');
    if (ev.amount >= 14) triggerShake();
  }

  function emitVfx(events, playedDef = null) {
    const coreEl = $('player-core-rig');
    const corePos = getCenterInStage(coreEl);
    const colorMap = {
      pulse: '#3fe0c4', laser: '#ff4f86', emp: '#c084fc', torpedo: '#ff9848',
      acid: '#a8f04a', gravity: '#9d7bff', sonar: '#62e8ff', shield: '#7ef6ff', abyss: '#e879f9',
    };

    const hits = (events || []).filter((e) => e.kind === 'hit');
    if (hits.length === 0 && playedDef) {
      emitCardSkillVfx(playedDef.vfx, colorMap[playedDef.vfx] || '#3fe0c4');
    }

    hits.forEach((ev, idx) => {
      const delay = idx * 80;
      setTimeout(() => {
        const targetEl = enemyDomMap.get(ev.targetId);
        if (!targetEl) return;
        const tPos = getCenterInStage(targetEl);
        const col = colorMap[ev.vfx] || '#3fe0c4';
        const isBeam = ev.vfx === 'laser' || ev.vfx === 'emp' || ev.vfx === 'abyss' || ev.vfx === 'sonar';
        audio?.playShoot?.(ev.vfx === 'torpedo' ? 'heavy' : 'plasma');

        if (isBeam) {
          activeBeams.push({
            x1: corePos.x + 48, y1: corePos.y, x2: tPos.x, y2: tPos.y,
            color: col, jagged: ev.vfx === 'emp' || ev.vfx === 'abyss',
            width: ev.vfx === 'laser' ? 7.5 : 4, alpha: 1,
          });
          triggerImpact(targetEl, tPos, col, ev);
        } else {
          // Fast glowing flying projectile (plasma bolt / torpedo / acid orb) -> impact burst on arrival!
          activeProjectiles.push({
            sx: corePos.x + 48, sy: corePos.y,
            tx: tPos.x, ty: tPos.y,
            t: 0, speed: ev.vfx === 'torpedo' ? 0.085 : 0.125,
            r: ev.vfx === 'torpedo' ? 8 : 5.5,
            color: col,
            onHit: () => triggerImpact(targetEl, tPos, col, ev),
          });
        }
      }, delay);
    });

    const enemyActs = (events || []).filter((e) => e.kind === 'enemy_action');
    enemyActs.forEach((ev, idx) => {
      setTimeout(() => {
        const eEl = enemyDomMap.get(ev.enemyId);
        if (eEl) {
          eEl.classList.remove('lunge');
          void eEl.offsetWidth;
          eEl.classList.add('lunge');
        }
        if (ev.amount > 0) {
          coreEl.classList.remove('hit');
          void coreEl.offsetWidth;
          coreEl.classList.add('hit');
          spawnFloatNum(coreEl, `-${ev.amount}`, '#ff5c6c');
          spawnSparks(corePos.x + 20, corePos.y, '#ff5c6c', 14);
          triggerShake();
          audio?.playCoreHit?.();
        }
      }, idx * 240);
    });

    for (const ev of events || []) {
      if (ev.kind === 'backlash') {
        spawnFloatNum(coreEl, `反噬 -${ev.amount}`, '#e879f9');
        spawnSparks(corePos.x, corePos.y, '#e879f9', 20);
        triggerShake();
        audio?.playCoreHit?.();
      }
    }
  }

  function renderVfxLoop() {
    const rect = $('battle-stage').getBoundingClientRect();
    vfxCtx.clearRect(0, 0, rect.width, rect.height);

    // Draw targeting arrow while dragging or selecting single-target card
    if (dragState && dragState.targetType === 'enemy') {
      vfxCtx.save();
      vfxCtx.strokeStyle = '#ffd166';
      vfxCtx.shadowColor = '#ffd166';
      vfxCtx.shadowBlur = 12;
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

    // Glowing weapon beams
    for (let i = activeBeams.length - 1; i >= 0; i--) {
      const b = activeBeams[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = b.alpha;
      vfxCtx.strokeStyle = b.color;
      vfxCtx.shadowColor = b.color;
      vfxCtx.shadowBlur = 16;
      vfxCtx.lineWidth = b.width;
      vfxCtx.beginPath();
      vfxCtx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        for (let s = 1; s < 5; s++) {
          const t = s / 5;
          vfxCtx.lineTo(b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 26, b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 26);
        }
      }
      vfxCtx.lineTo(b.x2, b.y2);
      vfxCtx.stroke();
      vfxCtx.strokeStyle = '#ffffff';
      vfxCtx.lineWidth = Math.max(1.5, b.width * 0.35);
      vfxCtx.stroke();
      vfxCtx.restore();
      b.alpha -= 0.065;
      if (b.alpha <= 0) activeBeams.splice(i, 1);
    }

    // Flying glowing projectiles with tapered trails
    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const p = activeProjectiles[i];
      p.t = Math.min(1, p.t + p.speed);
      const px = p.sx + (p.tx - p.sx) * p.t;
      const py = p.sy + (p.ty - p.sy) * p.t - Math.sin(p.t * Math.PI) * 28;
      const prevT = Math.max(0, p.t - 0.14);
      const ox = p.sx + (p.tx - p.sx) * prevT;
      const oy = p.sy + (p.ty - p.sy) * prevT - Math.sin(prevT * Math.PI) * 28;

      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.strokeStyle = p.color;
      vfxCtx.lineWidth = p.r * 1.4;
      vfxCtx.lineCap = 'round';
      vfxCtx.globalAlpha = 0.65;
      vfxCtx.beginPath();
      vfxCtx.moveTo(ox, oy);
      vfxCtx.lineTo(px, py);
      vfxCtx.stroke();
      vfxCtx.globalAlpha = 1;
      vfxCtx.fillStyle = p.color;
      vfxCtx.beginPath();
      vfxCtx.arc(px, py, p.r, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.fillStyle = '#ffffff';
      vfxCtx.beginPath();
      vfxCtx.arc(px, py, p.r * 0.45, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.restore();

      if (p.t >= 1) {
        p.onHit?.();
        activeProjectiles.splice(i, 1);
      }
    }

    // Impact sparks
    for (let i = activeSparks.length - 1; i >= 0; i--) {
      const sp = activeSparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.92;
      sp.vy *= 0.92;
      sp.alpha -= 0.045;
      if (sp.alpha <= 0) { activeSparks.splice(i, 1); continue; }
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = sp.alpha;
      vfxCtx.fillStyle = sp.color;
      vfxCtx.beginPath();
      vfxCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.restore();
    }

    // Impact shockwave rings
    for (let i = activeRings.length - 1; i >= 0; i--) {
      const rg = activeRings[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = rg.alpha;
      vfxCtx.strokeStyle = rg.color;
      vfxCtx.shadowColor = rg.color;
      vfxCtx.shadowBlur = 12;
      vfxCtx.lineWidth = 3;
      vfxCtx.beginPath();
      vfxCtx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      vfxCtx.stroke();
      vfxCtx.restore();
      rg.r += (rg.maxR - rg.r) * 0.22;
      rg.alpha -= 0.055;
      if (rg.alpha <= 0) activeRings.splice(i, 1);
    }

    requestAnimationFrame(renderVfxLoop);
  }

  function formatIntent(intent) {
    if (!intent) return { text: '待机', cls: '' };
    if (intent.kind === 'attack') return { text: `⚔️ 攻击 ${intent.value}`, cls: 'attack' };
    if (intent.kind === 'multi_attack') return { text: `⚔️ 连击 ${intent.value}×${intent.hits}`, cls: 'attack' };
    if (intent.kind === 'defend') return { text: `🛡️ 护盾 +${intent.value}`, cls: 'defend' };
    if (intent.kind === 'attack_defend') return { text: `⚔️ ${intent.attack} · 🛡️ ${intent.defend}`, cls: 'attack' };
    if (intent.kind === 'corrupt') return { text: `🟣 ${intent.attack} · 侵蚀+${intent.corruption}%`, cls: 'corrupt' };
    return { text: '行动中', cls: '' };
  }

  function createCardElement(cardInst, def, { playable = true, index = -1, total = 1 } = {}) {
    const arch = Cards.ARCHETYPES[def.archetype] || { name: '通用', color: '#3fe0c4', icon: '◆' };
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `protocol-card${playable ? '' : ' unplayable'}`;
    btn.style.setProperty('--card-accent', arch.color);
    if (index >= 0) {
      const mid = (total - 1) / 2;
      const offset = index - mid;
      btn.style.setProperty('--fan-rot', `${offset * 3.8}deg`);
      btn.style.setProperty('--fan-y', `${Math.abs(offset) * Math.abs(offset) * 3.5}px`);
    }
    const typeLabel = def.type === 'attack' ? '攻击' : def.type === 'skill' ? '战术' : '能力';
    btn.innerHTML = `
      <div class="card-top">
        <span class="card-cost">${def.cost}</span>
        <span class="card-type-tag">${arch.icon} ${typeLabel}</span>
      </div>
      <div class="card-art-icon">${VFX_ICONS[def.vfx] || '⚡'}</div>
      <div class="card-name">${def.name}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-foot">
        <span>${arch.name}</span>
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

  function executeCard(handIndex, targetEnemyId = null) {
    if (!battle || battle.phase !== 'player' || busyTurn) return;
    audio?.unlock?.();
    bgm?.start?.();
    const cardInst = battle.hand[handIndex];
    const playedDef = cardInst ? Cards.getCardDef(cardInst.id, cardInst.upgraded) : null;
    const cardDom = $('hand-stage').children[handIndex];
    const targetDom = targetEnemyId ? enemyDomMap.get(targetEnemyId) : null;
    const res = Battle.playCard(battle, handIndex, targetEnemyId, (id, up) => Cards.getCardDef(id, up));
    if (!res.ok) return;
    launchCardGhost(cardDom, targetDom);
    battle = res.state;
    selectedHandIdx = null;
    dragState = null;
    render({ dealAnim: false });
    emitVfx(res.vfxEvents, playedDef);
    if (battle.phase !== 'player') setTimeout(checkBattleEnd, 360);
  }

  function checkBattleEnd() {
    if (!battle) return;
    if (battle.phase === 'victory') {
      playerHp = battle.player.hp;
      if (encounterIdx >= ENCOUNTER_PLAN.length - 1) {
        $('end-emblem').textContent = '🏆';
        $('end-title').textContent = '深渊潜航令 · V8.1 MVP 通关！';
        $('end-sub').textContent = `恭喜击溃海域主宰！当前牌组共 ${runDeck.length} 张战术协议。`;
        $('end-modal').hidden = false;
      } else {
        openRewardModal();
      }
    } else if (battle.phase === 'defeat') {
      $('end-emblem').textContent = '💥';
      $('end-title').textContent = '前哨核心失守';
      $('end-sub').textContent = `倒在了第 ${encounterIdx + 1} 场遭遇战，调整构筑再来一局！`;
      $('end-modal').hidden = false;
    }
  }

  function openRewardModal() {
    const choices = Cards.drawRewardChoices(3);
    const wrap = $('reward-cards');
    wrap.replaceChildren();
    for (const id of choices) {
      const def = Cards.getCardDef(id, false);
      const el = createCardElement({ id }, def, { playable: true });
      el.addEventListener('click', () => {
        runDeck.push({ id, upgraded: false });
        $('reward-modal').hidden = true;
        audio?.playUpgrade?.();
        startEncounter(encounterIdx + 1);
      });
      wrap.append(el);
    }
    $('reward-modal').hidden = false;
  }

  function mountEnemies() {
    const enemiesWrap = $('enemies-row');
    enemiesWrap.replaceChildren();
    enemyDomMap.clear();
    for (const enemy of battle.enemies) {
      const div = document.createElement('div');
      div.className = `enemy-unit${enemy.isBoss ? ' is-boss' : ''}`;
      div.dataset.id = enemy.id;
      div.innerHTML = `
        <div class="intent-badge"></div>
        <img class="enemy-sprite" src="${enemy.sprite}" alt="${enemy.name}">
        <div class="enemy-name">${enemy.name}</div>
        <div class="enemy-hp-track"><div class="enemy-hp-fill"></div></div>
        <div class="enemy-hp-text"></div>
        <div class="enemy-statuses"></div>`;
      div.addEventListener('click', () => {
        if (selectedHandIdx !== null && !div.classList.contains('dead')) {
          executeCard(selectedHandIdx, enemy.id);
        }
      });
      enemiesWrap.append(div);
      enemyDomMap.set(enemy.id, div);
    }
  }

  function render({ dealAnim = false } = {}) {
    if (!battle) return;
    const plan = ENCOUNTER_PLAN[encounterIdx] || ENCOUNTER_PLAN[0];
    $('stage-label').textContent = plan.label;
    $('turn-pill').textContent = `回合 ${battle.turn}`;

    const { player } = battle;
    $('player-hp-text').textContent = `${player.hp} / ${player.maxHp}`;
    $('player-hp-fill').style.width = `${Math.max(0, (player.hp / Math.max(1, player.maxHp)) * 100)}%`;
    $('player-shield-text').textContent = String(player.shield);
    $('core-shield-ring').hidden = player.shield <= 0;

    $('corrupt-text').textContent = `${player.corruption}%`;
    $('corrupt-fill').style.width = `${Math.min(100, player.corruption)}%`;
    const isResonant = player.corruption >= 50;
    $('corrupt-box').classList.toggle('resonant', isResonant);
    $('resonance-badge').hidden = !isResonant;

    $('power-text').textContent = `${player.power} / ${player.maxPower}`;
    $('draw-count').textContent = String(battle.drawPile.length);
    $('discard-count').textContent = String(battle.discardPile.length);
    $('exhaust-count').textContent = String(battle.exhaustPile.length);

    // Patch Enemies in-place (ZERO DOM destruction -> silky 60fps animations & hit-flashes!)
    const needsEnemyTarget = selectedHandIdx !== null;
    for (const enemy of battle.enemies) {
      const div = enemyDomMap.get(enemy.id);
      if (!div) continue;
      const dead = enemy.hp <= 0;
      div.classList.toggle('dead', dead);
      div.classList.toggle('targetable', needsEnemyTarget && !dead);

      const intentMeta = formatIntent(enemy.intent);
      const badge = div.querySelector('.intent-badge');
      badge.className = `intent-badge ${intentMeta.cls}`;
      badge.textContent = intentMeta.text;

      div.querySelector('.enemy-hp-fill').style.width = `${Math.max(0, (enemy.hp / Math.max(1, enemy.maxHp)) * 100)}%`;
      div.querySelector('.enemy-hp-text').textContent = `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`;

      const statuses = [];
      if (enemy.shield > 0) statuses.push(`<span class="status-chip shield">🛡️ ${enemy.shield}</span>`);
      if (enemy.vulnerable > 0) statuses.push(`<span class="status-chip vuln">易伤 ${enemy.vulnerable}</span>`);
      if (enemy.weak > 0) statuses.push(`<span class="status-chip weak">虚弱 ${enemy.weak}</span>`);
      if (enemy.burn > 0) statuses.push(`<span class="status-chip burn">腐蚀 ${enemy.burn}</span>`);
      div.querySelector('.enemy-statuses').innerHTML = statuses.join('');
    }

    // Render Hand
    const handWrap = $('hand-stage');
    handWrap.replaceChildren();
    const total = battle.hand.length;
    battle.hand.forEach((cardInst, idx) => {
      const def = Cards.getCardDef(cardInst.id, cardInst.upgraded);
      if (!def) return;
      const playable = battle.phase === 'player' && !busyTurn && player.power >= def.cost;
      const el = createCardElement(cardInst, def, { playable, index: idx, total });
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

  function startEncounter(idx) {
    encounterIdx = idx;
    const plan = ENCOUNTER_PLAN[idx] || ENCOUNTER_PLAN[0];
    bgm?.setZone?.(plan.act >= 2 ? 'twilight' : 'shallow', plan.type === 'boss');
    const enemies = Battle.createEncounter(plan.act, plan.type);
    battle = Battle.createBattleState({
      deck: runDeck,
      enemies,
      hp: playerHp,
      maxHp: playerMaxHp,
      maxPower: 3,
    });
    selectedHandIdx = null;
    dragState = null;
    busyTurn = false;
    mountEnemies();
    render({ dealAnim: true });
  }

  function startNewRun() {
    runDeck = Cards.STARTER_DECK.map((id) => ({ id, upgraded: false }));
    playerHp = playerMaxHp;
    $('reward-modal').hidden = true;
    $('end-modal').hidden = true;
    startEncounter(0);
  }

  $('end-turn-btn').addEventListener('click', () => {
    if (!battle || battle.phase !== 'player' || busyTurn) return;
    audio?.unlock?.();
    bgm?.start?.();
    busyTurn = true;
    const res = Battle.endPlayerTurn(battle);
    battle = res.state || res;
    selectedHandIdx = null;
    emitVfx(res.vfxEvents);
    const enemyActCount = (res.vfxEvents || []).filter((e) => e.kind === 'enemy_action').length;
    setTimeout(() => {
      busyTurn = false;
      render({ dealAnim: true });
      checkBattleEnd();
    }, Math.max(220, enemyActCount * 240 + 120));
  });

  $('skip-reward-btn').addEventListener('click', () => {
    playerHp = Math.min(playerMaxHp, playerHp + 10);
    $('reward-modal').hidden = true;
    startEncounter(encounterIdx + 1);
  });
  $('new-run-btn').addEventListener('click', startNewRun);
  $('end-restart-btn').addEventListener('click', startNewRun);
  $('bgm-toggle').addEventListener('click', () => {
    bgm?.toggleEnabled?.();
    $('bgm-toggle').textContent = bgm?.isEnabled?.() ? '🎵 音乐' : '🔇 音乐';
  });
  $('sfx-toggle').addEventListener('click', () => {
    audio?.toggleMute?.();
    $('sfx-toggle').textContent = audio?.isMuted?.() ? '🔇 音效' : '🔊 音效';
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && $('reward-modal').hidden && $('end-modal').hidden) {
      e.preventDefault();
      $('end-turn-btn').click();
    } else if (e.key === 'Escape') {
      selectedHandIdx = null;
      render();
    }
  });

  window.addEventListener('load', () => {
    fitVfxCanvas();
    startNewRun();
    renderVfxLoop();
  });
})();
