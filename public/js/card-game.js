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

  // Full-screen Cinematic VFX Canvas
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
    setTimeout(() => node.remove(), 1080);
  }

  let bannerTimer = null;
  function showPhaseBanner(text, variant = 'abyss') {
    const el = $('phase-banner');
    if (!el) return;
    el.textContent = text;
    el.className = `phase-banner${variant === 'purify' ? ' purify' : ''}`;
    el.hidden = false;
    void el.offsetWidth;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { el.hidden = true; }, 1680);
  }

  function triggerShake(heavy = false) {
    const app = $('deck-app');
    const cls = heavy ? 'heavy-shaking' : 'shaking';
    app.classList.remove('shaking', 'heavy-shaking');
    void app.offsetWidth;
    app.classList.add(cls);
  }

  function triggerEdgeFlash(type = 'red') {
    const app = $('deck-app');
    const cls = type === 'purple' ? 'purple-flash' : 'red-flash';
    app.classList.remove('red-flash', 'purple-flash');
    void app.offsetWidth;
    app.classList.add(cls);
    setTimeout(() => app.classList.remove(cls), 500);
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

    if (shieldGain > 0) {
      spawnHexShield(c.x, c.y, '#62e8ff');
      spawnFloatNum(coreEl, `+${shieldGain} 🛡️`, '#62e8ff');
      audio?.playUpgrade?.();
    }
    if (healGain > 0) {
      spawnHealHelix(c.x, c.y);
      spawnFloatNum(coreEl, `+${healGain} HP`, '#4ef29b');
      audio?.playUpgrade?.();
    }
    if (corruptDelta < 0) {
      spawnPurifyPillar(c.x, c.y);
      spawnFloatNum(coreEl, `净化 ${corruptDelta}%`, '#7ef6ff');
      audio?.playUiClick?.();
      if (prevPlayer.corruption >= 50 && nextPlayer.corruption < 50) {
        showPhaseBanner('✨ 深渊净化 · 核心回归稳定态', 'purify');
      }
    } else if (corruptDelta > 0) {
      spawnAbyssContract(c.x, c.y);
      spawnFloatNum(coreEl, `侵蚀 +${corruptDelta}%`, '#e879f9');
      if (prevPlayer.corruption < 50 && nextPlayer.corruption >= 50) {
        showPhaseBanner('⚡ 深渊共鸣觉醒 · 全攻击伤害 +35%！', 'abyss');
        activeRings.push({ x: c.x, y: c.y, r: 30, maxR: 260, color: '#e879f9', alpha: 1, decay: 0.015, width: 6 });
        audio?.playUpgrade?.();
      } else if (prevPlayer.corruption < 80 && nextPlayer.corruption >= 80) {
        showPhaseBanner('⚠️ 侵蚀临近临界点 · 100% 将反噬 -12 HP！', 'abyss');
      }
    }
    if (hasPowerGain) {
      const orbPos = getCenterInStage($('power-orb'));
      activeBeams.push({
        x1: orbPos.x, y1: orbPos.y, x2: c.x, y2: c.y,
        color: '#ffd166', jagged: true, width: 5, alpha: 1, decay: 0.028,
      });
      spawnFloatNum(coreEl, '⚡ 反应堆充能!', '#ffd166');
      audio?.playUpgrade?.();
    } else if (hasDraw && shieldGain <= 0 && healGain <= 0 && corruptDelta === 0) {
      activeRings.push({ x: c.x, y: c.y, r: 24, maxR: 130, color: '#3fe0c4', alpha: 0.9, decay: 0.03, width: 3 });
      spawnFloatNum(coreEl, '抽牌协议', '#3fe0c4');
    }
    if (hasDebuff || playedDef.vfx === 'sonar') {
      // Sweeping full-battlefield sonar wave!
      activeRings.push({ x: c.x, y: c.y, r: 30, maxR: 720, color: '#54e8ff', alpha: 0.85, decay: 0.018, width: 5 });
      const targets = targetEnemyId
        ? [enemyDomMap.get(targetEnemyId)].filter(Boolean)
        : [...enemyDomMap.values()].filter((n) => !n.classList.contains('dead'));
      const tag = (playedDef.effects || []).some((ef) => ef.kind === 'apply_vulnerable') ? '易伤!' : '虚弱!';
      targets.forEach((el, i) => {
        setTimeout(() => {
          const tp = getCenterInStage(el);
          activeRings.push({ x: tp.x, y: tp.y, r: 58, maxR: 18, color: '#ffd166', alpha: 0.95, decay: 0.035, width: 3 });
          if (hasDebuff) spawnFloatNum(el, tag, '#ffb347');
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

    // 2. 3-Beat Attack Card Spectacle (Charge -> Travel/Sustain -> Impact Burst)
    const hits = (events || []).filter((e) => e.kind === 'hit');
    if (hits.length > 0) {
      const leadCol = colorMap[hits[0].vfx] || '#3fe0c4';
      spawnCoreCharge(corePos.x + 36, corePos.y, leadCol);
    }

    hits.forEach((ev, idx) => {
      const delay = 150 + idx * 180;
      setTimeout(() => {
        const targetEl = enemyDomMap.get(ev.targetId);
        if (!targetEl) return;
        const tPos = getCenterInStage(targetEl);
        const col = colorMap[ev.vfx] || '#3fe0c4';
        audio?.playShoot?.(ev.vfx === 'torpedo' ? 'heavy' : 'plasma');

        if (ev.vfx === 'laser') {
          // Thin aiming lock beam -> thick blinding welding laser!
          activeBeams.push({
            x1: corePos.x + 52, y1: corePos.y, x2: tPos.x, y2: tPos.y,
            color: '#ff9eb8', jagged: false, width: 2.5, alpha: 0.95, decay: 0.048,
          });
          setTimeout(() => {
            activeBeams.push({
              x1: corePos.x + 52, y1: corePos.y, x2: tPos.x, y2: tPos.y,
              color: col, jagged: false, width: 18, alpha: 1, decay: 0.015,
            });
            triggerImpact(targetEl, tPos, col, ev);
          }, 190);
        } else if (ev.vfx === 'emp' || ev.vfx === 'abyss') {
          activeBeams.push({
            x1: corePos.x + 52, y1: corePos.y, x2: tPos.x, y2: tPos.y,
            color: col, jagged: true, width: 9, alpha: 1, decay: 0.016,
          });
          triggerImpact(targetEl, tPos, col, ev);
        } else {
          // Slower, dramatic, clearly readable flying projectile (~400-550ms flight!)
          activeProjectiles.push({
            sx: corePos.x + 52, sy: corePos.y,
            tx: tPos.x, ty: tPos.y,
            t: 0,
            speed: ev.vfx === 'torpedo' ? 0.030 : ev.vfx === 'acid' || ev.vfx === 'gravity' ? 0.034 : 0.042,
            arc: ev.vfx === 'torpedo' ? 76 : ev.vfx === 'acid' ? 56 : 22,
            r: ev.vfx === 'torpedo' ? 12 : ev.vfx === 'gravity' ? 11 : 8,
            color: col,
            onHit: () => triggerImpact(targetEl, tPos, col, ev),
          });
        }
      }, delay);
    });

    // 3. Staggered Enemy Turn Choreography (600ms per enemy!)
    const enemyActs = (events || []).filter((e) => e.kind === 'enemy_action');
    const rangedKinds = new Set(['jelly', 'eel', 'jammer', 'phantom', 'splitter', 'boss_siren']);
    let runningShield = prevPlayer ? prevPlayer.shield : 0;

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

        // Enemy attack (ranged bio-orb OR melee crimson claw slash!)
        if (ev.amount > 0) {
          const isRanged = eData && rangedKinds.has(eData.templateId);
          const blocked = runningShield >= ev.amount;
          const hpDmg = Math.max(0, ev.amount - runningShield);
          runningShield = Math.max(0, runningShield - ev.amount);

          const deliverHit = () => {
            if (blocked) {
              spawnHexShield(corePos.x, corePos.y, '#62e8ff');
              spawnFloatNum(coreEl, `格挡 ${ev.amount}!`, '#7ef6ff');
              audio?.playUpgrade?.();
            } else {
              coreEl.classList.remove('hit');
              void coreEl.offsetWidth;
              coreEl.classList.add('hit');
              activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#ff4757', size: 92, alpha: 1, decay: 0.017, cross: true });
              activeRings.push({ x: corePos.x, y: corePos.y, r: 16, maxR: 120, color: '#ff4757', alpha: 0.95, decay: 0.019, width: 5 });
              spawnSparks(corePos.x, corePos.y, '#ff5c6c', 28, 1.15);
              spawnFloatNum(coreEl, `-${hpDmg}`, '#ff5c6c');
              triggerShake(hpDmg >= 12);
              triggerEdgeFlash('red');
              audio?.playCoreHit?.();
            }
          };

          if (eEl) {
            eEl.classList.remove('lunge');
            void eEl.offsetWidth;
            eEl.classList.add('lunge');
          }

          // Per-monster & BOSS signature attack choreography!
          const tid = eData?.templateId || '';
          if (ev.intentKind === 'boss_tidal_maw') {
            showPhaseBanner('🌊 利维坦 · 深海吞噬巨浪！', 'abyss');
            activeRings.push({ x: ePos.x, y: ePos.y, r: 40, maxR: 760, color: '#38bdf8', alpha: 0.95, decay: 0.014, width: 10 });
            activeRings.push({ x: ePos.x, y: ePos.y, r: 20, maxR: 620, color: '#ff3b5c', alpha: 0.9, decay: 0.016, width: 7 });
            setTimeout(() => { triggerShake(true); deliverHit(); }, 300);
          } else if (ev.intentKind === 'boss_siren_song') {
            showPhaseBanner('🧜‍♀️ 深渊塞壬 · 深渊歌谣震荡！', 'abyss');
            for (let w = 0; w < 3; w++) {
              setTimeout(() => {
                activeRings.push({ x: ePos.x, y: ePos.y, r: 24, maxR: 720, color: '#e879f9', alpha: 0.9, decay: 0.015, width: 6 });
              }, w * 110);
            }
            triggerEdgeFlash('purple');
            setTimeout(deliverHit, 280);
          } else if (tid === 'eel') {
            activeBeams.push({
              x1: ePos.x - 36, y1: ePos.y, x2: corePos.x + 26, y2: corePos.y,
              color: '#38e8ff', jagged: true, width: 8, alpha: 1, decay: 0.017,
            });
            setTimeout(deliverHit, 160);
          } else if (tid === 'jammer') {
            activeRings.push({ x: ePos.x, y: ePos.y, r: 22, maxR: 620, color: '#ff4757', alpha: 0.92, decay: 0.018, width: 5 });
            setTimeout(deliverHit, 220);
          } else if (tid === 'jelly') {
            activeProjectiles.push({
              sx: ePos.x - 42, sy: ePos.y,
              tx: corePos.x + 20, ty: corePos.y,
              t: 0, speed: 0.032, arc: 52, r: 11,
              color: '#52ff9b',
              onHit: deliverHit,
            });
          } else if (tid === 'phantom') {
            activeSlashes.push({ x: corePos.x, y: corePos.y, color: '#c084fc', size: 96, alpha: 1, decay: 0.016, cross: true });
            setTimeout(deliverHit, 180);
          } else if (ev.intentKind === 'heavy_attack') {
            activeRings.push({ x: corePos.x, y: corePos.y, r: 24, maxR: 220, color: '#ff4757', alpha: 0.98, decay: 0.015, width: 8 });
            setTimeout(() => { triggerShake(true); deliverHit(); }, 250);
          } else if (isRanged) {
            activeProjectiles.push({
              sx: ePos.x - 42, sy: ePos.y,
              tx: corePos.x + 20, ty: corePos.y,
              t: 0, speed: 0.034, arc: 38, r: 10.5,
              color: ev.intentKind === 'corrupt' ? '#c084fc' : '#ff5c8a',
              onHit: deliverHit,
            });
          } else {
            setTimeout(deliverHit, 230);
          }
        } else if (ev.intentKind === 'charge' || ev.intentKind === 'boss_charge') {
          activeRings.push({ x: ePos.x, y: ePos.y, r: 110, maxR: 24, color: '#ff4757', alpha: 0.95, decay: 0.018, width: 6 });
          spawnFloatNum(eEl, ev.intentKind === 'boss_charge' ? '👑 吞噬蓄力!' : '🔴 蓄力重压!', '#ff6b8b');
        }
      }, idx * 600);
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
      } else if (ev.kind === 'virtue_armed') {
        const node = (Battle.VIRTUE_NODES || []).find((n) => n.id === ev.virtueId);
        const col = ev.virtueId === 'pure_prism' ? '#62e8ff' : ev.virtueId === 'critical_nova' ? '#ff4d6d' : '#e879f9';
        activeRings.push({ x: corePos.x, y: corePos.y, r: 24, maxR: 210, color: col, alpha: 0.95, decay: 0.016, width: 4.5 });
        spawnFloatNum(coreEl, `${node ? node.icon : '⚡'} ${node ? node.name : '节点'}充能!`, col);
        audio?.playUpgrade?.();
      }
    }
  }

  function emitUltimateVfx(ultVfx, corePos, hits) {
    const stageRect = $('battle-stage').getBoundingClientRect();
    const cx = stageRect.width * 0.65;
    const cy = stageRect.height * 0.48;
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

    // Sustained Zones (Hex Shield Forcefield, Purify Pillar, Heal Helix, Acid Puddle, Gravity Vortex, Enemy Shield Wall)
    for (let i = activeZones.length - 1; i >= 0; i--) {
      const z = activeZones[i];
      z.t += 0.016;
      const p = Math.min(1, z.t / z.dur);
      const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = fade * 0.92;
      if (z.kind === 'hex_shield') {
        vfxCtx.translate(z.x, z.y);
        vfxCtx.rotate(p * 1.1);
        vfxCtx.strokeStyle = z.color;
        vfxCtx.shadowColor = z.color;
        vfxCtx.shadowBlur = 18;
        vfxCtx.lineWidth = 3.5;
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
          vfxCtx.stroke();
        }
      } else if (z.kind === 'purify_pillar') {
        const g = vfxCtx.createLinearGradient(z.x - z.r, 0, z.x + z.r, 0);
        g.addColorStop(0, 'rgba(98,232,255,0)');
        g.addColorStop(0.5, 'rgba(180,250,255,0.75)');
        g.addColorStop(1, 'rgba(98,232,255,0)');
        vfxCtx.fillStyle = g;
        vfxCtx.fillRect(z.x - z.r * (1 - p * 0.35), 0, z.r * 2 * (1 - p * 0.35), rect.height);
      } else if (z.kind === 'heal_helix') {
        vfxCtx.strokeStyle = z.color;
        vfxCtx.shadowColor = z.color;
        vfxCtx.shadowBlur = 14;
        vfxCtx.lineWidth = 3;
        for (let k = 0; k < 6; k++) {
          const a = p * 7 + k * 1.05;
          const hx = z.x + Math.cos(a) * (z.r * 0.72);
          const hy = z.y + 50 - p * 120 + Math.sin(a) * 14;
          vfxCtx.fillStyle = '#a8ffd2';
          vfxCtx.beginPath(); vfxCtx.arc(hx, hy, 4.5, 0, Math.PI * 2); vfxCtx.fill();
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
        vfxCtx.shadowColor = z.color;
        vfxCtx.shadowBlur = 16;
        vfxCtx.lineWidth = 4;
        for (let arm = 0; arm < 4; arm++) {
          const a0 = (arm * Math.PI) / 2;
          vfxCtx.beginPath();
          vfxCtx.arc(0, 0, z.r * (0.35 + (1 - p) * 0.65), a0, a0 + 1.1);
          vfxCtx.stroke();
        }
      } else if (z.kind === 'enemy_shield') {
        vfxCtx.strokeStyle = z.color;
        vfxCtx.shadowColor = z.color;
        vfxCtx.shadowBlur = 16;
        vfxCtx.lineWidth = 6;
        vfxCtx.beginPath();
        vfxCtx.arc(z.x + 28, z.y, z.r, Math.PI * 0.68, Math.PI * 1.32);
        vfxCtx.stroke();
      }
      vfxCtx.restore();
      if (z.t >= z.dur) activeZones.splice(i, 1);
    }

    // Glowing weapon beams
    for (let i = activeBeams.length - 1; i >= 0; i--) {
      const b = activeBeams[i];
      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.globalAlpha = b.alpha;
      vfxCtx.strokeStyle = b.color;
      vfxCtx.shadowColor = b.color;
      vfxCtx.shadowBlur = 22;
      vfxCtx.lineWidth = b.width;
      vfxCtx.lineCap = 'round';
      vfxCtx.beginPath();
      vfxCtx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        for (let s = 1; s < 6; s++) {
          const t = s / 6;
          vfxCtx.lineTo(b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 34, b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 34);
        }
      }
      vfxCtx.lineTo(b.x2, b.y2);
      vfxCtx.stroke();
      vfxCtx.strokeStyle = '#ffffff';
      vfxCtx.lineWidth = Math.max(2, b.width * 0.36);
      vfxCtx.stroke();
      vfxCtx.restore();
      b.alpha -= b.decay || 0.032;
      if (b.alpha <= 0) activeBeams.splice(i, 1);
    }

    // Flying glowing projectiles with dramatic tapered trails
    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const p = activeProjectiles[i];
      p.t = Math.min(1, p.t + p.speed);
      const arcH = p.arc ?? 36;
      const px = p.sx + (p.tx - p.sx) * p.t;
      const py = p.sy + (p.ty - p.sy) * p.t - Math.sin(p.t * Math.PI) * arcH;
      const prevT = Math.max(0, p.t - 0.18);
      const ox = p.sx + (p.tx - p.sx) * prevT;
      const oy = p.sy + (p.ty - p.sy) * prevT - Math.sin(prevT * Math.PI) * arcH;

      vfxCtx.save();
      vfxCtx.globalCompositeOperation = 'lighter';
      vfxCtx.strokeStyle = p.color;
      vfxCtx.shadowColor = p.color;
      vfxCtx.shadowBlur = 18;
      vfxCtx.lineWidth = p.r * 1.5;
      vfxCtx.lineCap = 'round';
      vfxCtx.globalAlpha = 0.72;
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
      vfxCtx.globalAlpha = sl.alpha;
      vfxCtx.strokeStyle = sl.color;
      vfxCtx.shadowColor = sl.color;
      vfxCtx.shadowBlur = 20;
      vfxCtx.lineWidth = 7 * sl.alpha;
      vfxCtx.lineCap = 'round';
      const d = sl.size * (1.15 - sl.alpha * 0.25);
      vfxCtx.beginPath();
      vfxCtx.moveTo(sl.x - d, sl.y - d * 0.7);
      vfxCtx.quadraticCurveTo(sl.x, sl.y, sl.x + d, sl.y + d * 0.7);
      vfxCtx.stroke();
      if (sl.cross) {
        vfxCtx.beginPath();
        vfxCtx.moveTo(sl.x + d * 0.85, sl.y - d * 0.75);
        vfxCtx.quadraticCurveTo(sl.x, sl.y, sl.x - d * 0.85, sl.y + d * 0.75);
        vfxCtx.stroke();
      }
      vfxCtx.restore();
      sl.alpha -= sl.decay || 0.03;
      if (sl.alpha <= 0) activeSlashes.splice(i, 1);
    }

    // Impact sparks
    for (let i = activeSparks.length - 1; i >= 0; i--) {
      const sp = activeSparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.alpha -= sp.decay || 0.03;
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
      vfxCtx.shadowBlur = 16;
      vfxCtx.lineWidth = rg.width || 3.5;
      vfxCtx.beginPath();
      vfxCtx.arc(rg.x, rg.y, Math.max(2, rg.r), 0, Math.PI * 2);
      vfxCtx.stroke();
      vfxCtx.restore();
      rg.r += (rg.maxR - rg.r) * 0.09;
      rg.alpha -= rg.decay || 0.02;
      if (rg.alpha <= 0) activeRings.splice(i, 1);
    }

    // Ambient abyssal sparks rising from core when in Resonance (>=50%) or Critical (>=80%)
    if (battle && battle.player && battle.player.corruption >= 50) {
      const rate = battle.player.corruption >= 80 ? 0.35 : 0.16;
      if (Math.random() < rate) {
        const coreEl = $('player-core-rig');
        if (coreEl) {
          const c = getCenterInStage(coreEl);
          activeSparks.push({
            x: c.x + (Math.random() - 0.5) * 90,
            y: c.y + 20 + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 0.7,
            vy: -(0.9 + Math.random() * 1.4),
            r: 2 + Math.random() * 2.5,
            color: battle.player.corruption >= 80 ? '#ff4d6d' : '#d876ff',
            alpha: 0.9,
            decay: 0.016,
          });
        }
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
    return { text: '行动中', cls: '' };
  }

  function createCardElement(cardInst, def, { playable = true, index = -1, total = 1, resonantBoost = false, effectiveCost = def.cost } = {}) {
    const arch = Cards.ARCHETYPES[def.archetype] || { name: '通用', color: '#3fe0c4', icon: '◆' };
    const btn = document.createElement('button');
    btn.type = 'button';
    const isStatus = def.type === 'status';
    const isBoosted = resonantBoost && def.type === 'attack';
    const isDiscounted = effectiveCost < def.cost;
    btn.className = `protocol-card${playable ? '' : ' unplayable'}${isBoosted ? ' resonant-boost' : ''}${isStatus ? ' is-status' : ''}${def.ultVfx ? ' is-ult' : ''}`;
    btn.style.setProperty('--card-accent', isStatus ? '#ff5c6c' : arch.color);
    if (index >= 0) {
      const mid = (total - 1) / 2;
      const offset = index - mid;
      btn.style.setProperty('--fan-rot', `${offset * 3.8}deg`);
      btn.style.setProperty('--fan-y', `${Math.abs(offset) * Math.abs(offset) * 3.5}px`);
    }
    const typeLabel = isStatus ? '负面状态' : def.type === 'attack' ? '攻击' : def.type === 'skill' ? '战术' : '能力';
    btn.innerHTML = `
      ${def.ultVfx ? '<span class="card-ult-tag">★大招</span>' : ''}
      ${isBoosted ? '<span class="card-boost-tag">⚡+35%</span>' : ''}
      <div class="card-top">
        <span class="card-cost${isDiscounted ? ' discounted' : ''}">${effectiveCost}</span>
        <span class="card-type-tag">${arch.icon} ${typeLabel}</span>
      </div>
      <div class="card-art-icon">${isStatus ? '⚠️' : VFX_ICONS[def.vfx] || '⚡'}</div>
      <div class="card-name">${def.name}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-foot">
        <span>${isStatus ? '干扰牌' : arch.name}</span>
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
    battle = res.state;
    selectedHandIdx = null;
    dragState = null;
    render({ dealAnim: false });
    const node = (Battle.VIRTUE_NODES || []).find((n) => n.id === virtueId);
    const corePos = getCenterInStage($('player-core-rig'));
    if (virtueId === 'pure_prism') {
      spawnHexShield(corePos.x, corePos.y, '#62e8ff');
      spawnPurifyPillar(corePos.x, corePos.y);
      showPhaseBanner('💎 纯净棱镜 · 免费护盾 +10 & 抽 1 牌！', 'purify');
    } else if (virtueId === 'resonant_surge') {
      showPhaseBanner('⚡ 深渊放电 · 全体 10 伤 & 电力 +1！', 'abyss');
    } else if (virtueId === 'critical_nova') {
      triggerEdgeFlash('purple');
      showPhaseBanner('🟣 禁忌超载 · 全体 18 伤 & 抽 2 牌！', 'abyss');
    }
    emitVfx(res.vfxEvents, {
      playedDef: { vfx: virtueId === 'pure_prism' ? 'shield' : 'abyss', effects: virtueId === 'resonant_surge' ? [{ kind: 'gain_power' }] : [] },
      prevPlayer,
      nextPlayer: battle.player,
    });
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
    if (!dock || !battle || !Battle.VIRTUE_NODES) return;
    dock.replaceChildren();
    for (const node of Battle.VIRTUE_NODES) {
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
      const meta = Battle.DICE_CATALOG?.[die.dieId] || { name: '协议骰', color: '#54e8ff' };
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
      if (canPlay && rerolls > 0) {
        const rBtn = document.createElement('button');
        rBtn.type = 'button';
        rBtn.className = 'die-reroll-btn';
        rBtn.title = `消耗重投次数（剩余 ${rerolls}）重新投掷此骰`;
        rBtn.textContent = '↻';
        rBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          executeRerollDie(die.instanceId);
        });
        card.append(rBtn);
      }
      tray.append(card);
    }
  }

  function executeCard(handIndex, targetEnemyId = null) {
    if (!battle || battle.phase !== 'player' || busyTurn) return;
    audio?.unlock?.();
    bgm?.start?.();
    const prevPlayer = { ...battle.player };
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
    emitVfx(res.vfxEvents, { playedDef, prevPlayer, nextPlayer: battle.player, targetEnemyId });
    if (battle.phase !== 'player') setTimeout(checkBattleEnd, 620);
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

  function createEnemyNode(enemy) {
    const div = document.createElement('div');
    div.className = `enemy-unit${enemy.isBoss ? ' is-boss' : ''}`;
    div.dataset.id = enemy.id;
    const traitHtml = enemy.trait
      ? `<div class="enemy-trait-chip" title="${enemy.trait.desc}">${enemy.trait.icon} ${enemy.trait.name}</div>`
      : '';
    div.innerHTML = `
      <div class="intent-badge"></div>
      <img class="enemy-sprite" src="${enemy.sprite}" alt="${enemy.name}">
      <div class="enemy-name">${enemy.name}</div>
      ${traitHtml}
      <div class="enemy-hp-track"><div class="enemy-hp-fill"></div></div>
      <div class="enemy-hp-text"></div>
      <div class="enemy-statuses"></div>`;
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

    // Player self-debuffs
    const pDebuffs = [];
    if (player.vulnerable > 0) pDebuffs.push(`<span class="status-chip vuln" title="受敌方伤害 +50%">易伤 ${player.vulnerable}</span>`);
    if (player.weak > 0) pDebuffs.push(`<span class="status-chip weak" title="自身攻击伤害 -25%">虚弱 ${player.weak}</span>`);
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

    const corrupt = player.corruption;
    const isResonant = corrupt >= 50;
    const isCritical = corrupt >= 80;
    const tier = isCritical ? 'critical' : isResonant ? 'resonant' : 'normal';
    $('deck-app').dataset.corruptTier = tier;
    $('corrupt-text').textContent = isCritical
      ? `${corrupt}% · 临界危险`
      : isResonant
        ? `${corrupt}% · 深渊共鸣`
        : `${corrupt}% · 净化稳定`;
    $('corrupt-fill').style.width = `${Math.min(100, corrupt)}%`;
    $('corrupt-box').classList.toggle('resonant', isResonant);
    $('corrupt-box').classList.toggle('critical', isCritical);
    const resBadge = $('resonance-badge');
    resBadge.hidden = false;
    resBadge.className = `resonance-badge${isCritical ? ' critical' : isResonant ? '' : ' stable'}`;
    resBadge.textContent = isCritical
      ? `⚠️ 临界过载 ${corrupt}% · 满100%反噬 -12HP`
      : isResonant
        ? '🟣 深渊共鸣觉醒 · 全攻击伤害 +35%'
        : '🔵 净化稳定 · 侵蚀 ≥50% 激活攻击 +35%';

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
    if (enemies.some((en) => en.isBoss)) {
      const bName = enemies.find((en) => en.isBoss)?.name || '海域主宰';
      showPhaseBanner(`👑 警告：${bName} 降临！`, 'abyss');
    }
  }

  function startNewRun() {
    // Showcase Purification <-> Abyss Corruption push-pull from Turn 1!
    const v81Starter = [
      'pulse_shot', 'pulse_shot',
      'void_lance', 'abyss_whisper',
      'nano_shield', 'nano_shield', 'nano_shield',
      'sonar_ping', 'purify_beam', 'torpedo_salvo',
    ];
    runDeck = v81Starter.map((id) => ({ id, upgraded: false }));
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
    const prevPlayer = { ...battle.player };
    const prevEnemies = battle.enemies.map((en) => ({ ...en }));
    const res = Battle.endPlayerTurn(battle, Math.random, (id, up) => Cards.getCardDef(id, up));
    battle = res.state || res;
    selectedHandIdx = null;
    emitVfx(res.vfxEvents, { prevPlayer, nextPlayer: battle.player, prevEnemies });
    const enemyActCount = (res.vfxEvents || []).filter((e) => e.kind === 'enemy_action').length;
    setTimeout(() => {
      busyTurn = false;
      render({ dealAnim: true });
      checkBattleEnd();
    }, Math.max(520, enemyActCount * 600 + 480));
  });

  $('skip-reward-btn').addEventListener('click', () => {
    playerHp = Math.min(playerMaxHp, playerHp + 10);
    $('reward-modal').hidden = true;
    startEncounter(encounterIdx + 1);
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
    const tabs = [
      { id: 'all', label: `全部协议 (${Cards.CARD_ORDER.length})` },
      { id: 'deck', label: `本局牌组 (${runDeck.length})` },
      { id: 'overload', label: '⚡ 过载电磁' },
      { id: 'siege', label: '🔥 聚焦爆破' },
      { id: 'sonar', label: '❄️ 声呐护盾' },
      { id: 'abyss', label: '🟣 深渊禁忌' },
      { id: 'utility', label: '🔧 通用辅助' },
      { id: 'status', label: '⚠️ 负面状态 (3)' },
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

    let list = [];
    if (codexFilter === 'deck') {
      list = runDeck.map((c) => Cards.getCardDef(c.id, upgraded || c.upgraded)).filter(Boolean);
    } else if (codexFilter === 'status') {
      list = Object.keys(Cards.STATUS_CARDS || {}).map((id) => Cards.getCardDef(id, false)).filter(Boolean);
    } else {
      list = Cards.CARD_ORDER
        .map((id) => Cards.getCardDef(id, upgraded))
        .filter((d) => d && (codexFilter === 'all' || d.archetype === codexFilter));
    }

    $('codex-title').textContent = codexFilter === 'deck'
      ? `本局远征牌组（共 ${list.length} 张）`
      : codexFilter === 'status'
        ? `负面状态干扰牌（共 ${list.length} 张）`
        : `深海战术协议图鉴（当前显示 ${list.length} / ${Cards.CARD_ORDER.length} 张）`;

    const grid = $('codex-grid');
    grid.replaceChildren();
    for (const def of list) {
      grid.append(createCardElement({ id: def.id }, def, { playable: true }));
    }
  }

  $('codex-btn').addEventListener('click', () => openCodex('all'));
  $('codex-close-btn').addEventListener('click', () => { $('codex-modal').hidden = true; });
  $('codex-upgrade-toggle').addEventListener('change', renderCodex);
  $('codex-modal').addEventListener('click', (e) => {
    if (e.target === $('codex-modal')) $('codex-modal').hidden = true;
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
