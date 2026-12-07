(function () {
  'use strict';

  // Shared VFX 2.0 Canvas Engine — Neon-Obsidian Geometric Hologram Aesthetics
  // Step 1: Full custom signatures for all 11 Normal Enemies (8 regular + 3 hidden Act 6)
  // Elites & Bosses currently use clean baseline fallbacks until Step 2 & Step 3.

  function createEngine() {
    const state = {
      beams: [],
      projectiles: [],
      rings: [],
      slashes: [],
      clamps: [],
      rifts: [],
      glitches: [],
      tendrils: [],
      shards: [],
      chains: [],
      implosions: [],
      swarms: [],
      pillars: [],
      sparks: [],
    };

    function spawnSparks(x, y, color, count = 24, speed = 1.2) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.0 + Math.random() * 5.6) * speed;
        state.sparks.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 3.0, color, alpha: 1, decay: 0.022 + Math.random() * 0.018,
        });
      }
    }

    function spawnForkedLightning(x1, y1, x2, y2, mainColor, subColor, width = 5.5) {
      const pts = [];
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const jitter = i === 0 || i === steps ? 0 : 28;
        pts.push({
          x: x1 + (x2 - x1) * f + (Math.random() - 0.5) * jitter,
          y: y1 + (y2 - y1) * f + (Math.random() - 0.5) * jitter,
        });
      }
      state.beams.push({ pts, color: mainColor, coreColor: '#ffffff', width, alpha: 1, decay: 0.026 });
      // Add 2-3 forked sub-branches
      for (let b = 0; b < 3; b++) {
        const anchor = pts[1 + Math.floor(Math.random() * (steps - 2))];
        const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() - 0.5) * 1.4;
        const len = 36 + Math.random() * 44;
        const mid = { x: anchor.x + Math.cos(ang) * len * 0.5 + (Math.random() - 0.5) * 14, y: anchor.y + Math.sin(ang) * len * 0.5 + (Math.random() - 0.5) * 14 };
        const end = { x: anchor.x + Math.cos(ang) * len, y: anchor.y + Math.sin(ang) * len };
        state.beams.push({ pts: [anchor, mid, end], color: subColor, coreColor: '#ffffff', width: 2.2, alpha: 0.9, decay: 0.032 });
      }
    }

    function hasActive() {
      return Boolean(
        state.beams.length || state.projectiles.length || state.rings.length ||
        state.slashes.length || state.clamps.length || state.rifts.length ||
        state.glitches.length || state.tendrils.length || state.shards.length ||
        state.chains.length || state.implosions.length || state.swarms.length ||
        state.pillars.length || state.sparks.length
      );
    }

    function stepAndRender(ctx, width, height, { skipClear = false } = {}) {
      if (!skipClear) ctx.clearRect(0, 0, width, height);

      // 1. Expanding / Contracting Rings & Radar Arcs
      for (let i = state.rings.length - 1; i >= 0; i--) {
        const r = state.rings[i];
        r.r += (r.maxR - r.r) * (r.ease || 0.14);
        r.alpha -= r.decay;
        if (r.alpha <= 0) { state.rings.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        if (r.dash) ctx.setLineDash(r.dash);
        ctx.beginPath();
        if (r.arcSpan) {
          ctx.arc(r.x, r.y, Math.max(2, r.r), r.arcStart, r.arcStart + r.arcSpan);
        } else {
          ctx.arc(r.x, r.y, Math.max(2, r.r), 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 2. Curved Tendril Lashes (Quadratic Bezier whips)
      for (let i = state.tendrils.length - 1; i >= 0; i--) {
        const td = state.tendrils[i];
        td.t += td.speed;
        if (td.t >= 1 && !td.hitFired) {
          td.hitFired = true;
          td.onHit?.();
        }
        if (td.t > 1) td.alpha -= td.decay;
        if (td.alpha <= 0) { state.tendrils.splice(i, 1); continue; }
        const prog = Math.min(1, td.t);
        const cx = (td.sx + td.tx) * 0.5;
        const cy = (td.sy + td.ty) * 0.5 + td.bend;
        const tipX = (1 - prog) * (1 - prog) * td.sx + 2 * (1 - prog) * prog * cx + prog * prog * td.tx;
        const tipY = (1 - prog) * (1 - prog) * td.sy + 2 * (1 - prog) * prog * cy + prog * prog * td.ty;
        ctx.save();
        ctx.globalAlpha = Math.max(0, td.alpha);
        ctx.strokeStyle = td.color;
        ctx.shadowColor = td.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = td.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(td.sx, td.sy);
        ctx.quadraticCurveTo(td.sx + (cx - td.sx) * prog, td.sy + (cy - td.sy) * prog, tipX, tipY);
        ctx.stroke();
        // Bright glowing node at tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tipX, tipY, td.width * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Geometric Shard Volleys (Sharp triangular/diamond darts)
      for (let i = state.shards.length - 1; i >= 0; i--) {
        const sh = state.shards[i];
        sh.t += sh.speed;
        const t = Math.min(1, sh.t);
        const x = sh.sx + (sh.tx - sh.sx) * t;
        const y = sh.sy + (sh.ty - sh.sy) * t - Math.sin(t * Math.PI) * sh.arc;
        const prevT = Math.max(0, t - 0.06);
        const px = sh.sx + (sh.tx - sh.sx) * prevT;
        const py = sh.sy + (sh.ty - sh.sy) * prevT - Math.sin(prevT * Math.PI) * sh.arc;
        const ang = Math.atan2(y - py, x - px);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = '#071520';
        ctx.strokeStyle = sh.color;
        ctx.shadowColor = sh.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sh.size, 0);
        ctx.lineTo(-sh.size * 0.7, -sh.size * 0.42);
        ctx.lineTo(-sh.size * 0.35, 0);
        ctx.lineTo(-sh.size * 0.7, sh.size * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Trail streak
        ctx.strokeStyle = sh.trailColor || sh.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(-sh.size * 0.5, 0);
        ctx.lineTo(-sh.size * 2.4, 0);
        ctx.stroke();
        ctx.restore();
        if (sh.t >= 1) {
          state.shards.splice(i, 1);
          sh.onHit?.(x, y);
        }
      }

      // 4. Glowing Orbs / Splitting Projectiles
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.t += p.speed;
        const t = Math.min(1, p.t);
        const x = p.sx + (p.tx - p.sx) * t;
        const y = p.sy + (p.ty - p.sy) * t - Math.sin(t * Math.PI) * p.arc;
        ctx.save();
        ctx.fillStyle = p.coreColor || '#ffffff';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.2;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (p.splitAt && !p.hasSplit && p.t >= p.splitAt) {
          p.hasSplit = true;
          state.projectiles.splice(i, 1);
          p.onSplit?.(x, y);
          continue;
        }
        if (p.t >= 1) {
          state.projectiles.splice(i, 1);
          p.onHit?.(x, y);
        }
      }

      // 5. Pincer Clamp (Upper & Lower Crescent Blades snapping shut)
      for (let i = state.clamps.length - 1; i >= 0; i--) {
        const cl = state.clamps[i];
        cl.t += 0.065;
        if (cl.t >= 0.55 && !cl.hitFired) {
          cl.hitFired = true;
          cl.onHit?.();
        }
        if (cl.t >= 1.35) { state.clamps.splice(i, 1); continue; }
        const snap = cl.t < 0.55 ? (1 - cl.t / 0.55) : 0;
        const alpha = cl.t < 0.75 ? 1 : Math.max(0, 1 - (cl.t - 0.75) / 0.6);
        const gap = snap * 64;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = cl.color;
        ctx.fillStyle = cl.fillColor || 'rgba(40, 12, 16, 0.78)';
        ctx.shadowColor = cl.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 3.4;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cl.x - 54, cl.y + dir * (gap + 44));
          ctx.quadraticCurveTo(cl.x, cl.y + dir * (gap + 6), cl.x + 56, cl.y + dir * (gap + 38));
          ctx.quadraticCurveTo(cl.x + 4, cl.y + dir * (gap + 22), cl.x - 54, cl.y + dir * (gap + 44));
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Void Rift Tear (Black-core neon spatial slash that rips open & bursts)
      for (let i = state.rifts.length - 1; i >= 0; i--) {
        const rf = state.rifts[i];
        rf.t += 0.04;
        if (rf.t >= 0.45 && !rf.hitFired) {
          rf.hitFired = true;
          rf.onHit?.();
        }
        if (rf.t >= 1.2) { state.rifts.splice(i, 1); continue; }
        const openW = rf.t < 0.45 ? (rf.t / 0.45) * 20 : Math.max(0, (1.2 - rf.t) / 0.75 * 22);
        const alpha = rf.t < 0.7 ? 1 : Math.max(0, (1.2 - rf.t) / 0.5);
        ctx.save();
        ctx.translate(rf.x, rf.y);
        ctx.rotate(rf.angle);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#05020d';
        ctx.strokeStyle = rf.color;
        ctx.shadowColor = rf.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-rf.len * 0.5, 0);
        ctx.quadraticCurveTo(0, -openW, rf.len * 0.5, 0);
        ctx.quadraticCurveTo(0, openW, -rf.len * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 7. Glitch Scanlines (Horizontal chromatic tear bars)
      for (let i = state.glitches.length - 1; i >= 0; i--) {
        const g = state.glitches[i];
        g.alpha -= g.decay;
        if (g.alpha <= 0) { state.glitches.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, g.alpha);
        for (const bar of g.bars) {
          const jitter = (Math.random() - 0.5) * 16;
          ctx.fillStyle = bar.color;
          ctx.fillRect(g.x - bar.w * 0.5 + jitter, g.y + bar.dy, bar.w, bar.h);
        }
        ctx.restore();
      }

      // 8. Beams & Lightning
      for (let i = state.beams.length - 1; i >= 0; i--) {
        const b = state.beams[i];
        b.alpha -= b.decay;
        if (b.alpha <= 0) { state.beams.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.alpha);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const drawPath = () => {
          ctx.beginPath();
          if (b.pts) {
            ctx.moveTo(b.pts[0].x, b.pts[0].y);
            for (let k = 1; k < b.pts.length; k++) ctx.lineTo(b.pts[k].x, b.pts[k].y);
          } else {
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
          }
          ctx.stroke();
        };
        ctx.strokeStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = b.width;
        drawPath();
        if (b.coreColor) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = b.coreColor;
          ctx.lineWidth = Math.max(1.5, b.width * 0.36);
          drawPath();
        }
        ctx.restore();
      }

      // 9. Slashes
      for (let i = state.slashes.length - 1; i >= 0; i--) {
        const s = state.slashes[i];
        s.alpha -= s.decay;
        if (s.alpha <= 0) { state.slashes.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = s.width || 6;
        ctx.lineCap = 'round';
        const h = s.size * 0.5;
        ctx.beginPath();
        if (s.vertical) {
          ctx.moveTo(s.x, s.y - h);
          ctx.lineTo(s.x, s.y + h);
        } else {
          ctx.moveTo(s.x - h, s.y - h);
          ctx.lineTo(s.x + h, s.y + h);
          if (s.cross) {
            ctx.moveTo(s.x + h, s.y - h);
            ctx.lineTo(s.x - h, s.y + h);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // 10. Neon Segmented Chains (for Twin Wraiths / Silent Vigil)
      for (let i = state.chains.length - 1; i >= 0; i--) {
        const ch = state.chains[i];
        ch.t += ch.speed;
        if (ch.t >= 1 && !ch.hitFired) {
          ch.hitFired = true;
          ch.onHit?.();
        }
        if (ch.t > 1) ch.alpha -= ch.decay;
        if (ch.alpha <= 0) { state.chains.splice(i, 1); continue; }
        const prog = Math.min(1, ch.t);
        const ex = ch.sx + (ch.tx - ch.sx) * prog;
        const ey = ch.sy + (ch.ty - ch.sy) * prog;
        ctx.save();
        ctx.globalAlpha = Math.max(0, ch.alpha);
        ctx.strokeStyle = ch.color;
        ctx.shadowColor = ch.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = ch.width || 4;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        ctx.moveTo(ch.sx, ch.sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, ey, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 11. Singularity Implosion (Inward collapse -> dark core -> outward burst)
      for (let i = state.implosions.length - 1; i >= 0; i--) {
        const im = state.implosions[i];
        im.t += 0.032;
        if (im.t >= 0.72 && !im.burstFired) {
          im.burstFired = true;
          im.onBurst?.();
        }
        if (im.t >= 1.25) { state.implosions.splice(i, 1); continue; }
        ctx.save();
        if (im.t < 0.72) {
          const p = im.t / 0.72;
          const r = im.maxR * (1 - p * 0.85);
          ctx.globalAlpha = 0.92;
          ctx.strokeStyle = im.color;
          ctx.shadowColor = im.color;
          ctx.shadowBlur = 16;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(im.x, im.y, Math.max(6, r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = im.subColor || '#c084fc';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(im.x, im.y, Math.max(4, r * 0.68), p * 4, p * 4 + Math.PI * 1.6);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#07020e';
          ctx.beginPath();
          ctx.arc(im.x, im.y, 8 + p * 16, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const p = (im.t - 0.72) / 0.53;
          ctx.globalAlpha = Math.max(0, 1 - p);
          ctx.strokeStyle = im.color;
          ctx.lineWidth = 8 * (1 - p * 0.6);
          ctx.beginPath();
          ctx.arc(im.x, im.y, 18 + p * im.maxR * 1.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 11b. Spectral Swarm Divers (Ghostly pentagonal skeletal jellyfish diving in wave formation)
      for (let i = state.swarms.length - 1; i >= 0; i--) {
        const sw = state.swarms[i];
        sw.t += sw.speed;
        const t = Math.min(1, sw.t);
        const x = sw.sx + (sw.tx - sw.sx) * t;
        const y = sw.sy + (sw.ty - sw.sy) * t + Math.sin(t * Math.PI * 2 + sw.phase) * sw.waveAmp;
        const scale = 0.72 + Math.sin(t * Math.PI) * 0.45;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.95 + 0.15;
        // Ghostly trailing tentacles behind diver
        ctx.strokeStyle = sw.subColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(10, -8); ctx.lineTo(34, -12);
        ctx.moveTo(12, 0); ctx.lineTo(38, 0);
        ctx.moveTo(10, 8); ctx.lineTo(34, 12);
        ctx.stroke();
        // Pentagonal bone-white luminous bell
        ctx.fillStyle = 'rgba(12, 27, 40, 0.85)';
        ctx.strokeStyle = sw.color;
        ctx.shadowColor = sw.subColor;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-4, -16);
        ctx.lineTo(14, -12);
        ctx.lineTo(14, 12);
        ctx.lineTo(-4, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glowing cyan core dot
        ctx.fillStyle = sw.subColor;
        ctx.beginPath();
        ctx.arc(-2, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (sw.t >= 1) {
          state.swarms.splice(i, 1);
          sw.onHit?.(x, y);
        }
      }

      // 11c. Orbital Seal & Screen-Spanning Vertical Pillar (for Warden / Omega Ark / Silent Vigil)
      for (let i = state.pillars.length - 1; i >= 0; i--) {
        const pl = state.pillars[i];
        pl.t += 0.036;
        if (pl.t >= 0.42 && !pl.hitFired) {
          pl.hitFired = true;
          pl.onHit?.();
        }
        if (pl.t >= 1.35) { state.pillars.splice(i, 1); continue; }
        ctx.save();
        // Rotating seal ring around target
        const sealAlpha = pl.t < 0.9 ? 0.92 : Math.max(0, (1.35 - pl.t) / 0.45);
        ctx.globalAlpha = sealAlpha;
        ctx.strokeStyle = pl.ringColor || pl.color;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, 76, pl.t * 3, pl.t * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Vertical beam after wind-up
        if (pl.t >= 0.35) {
          const bp = Math.min(1, (pl.t - 0.35) / 0.16);
          const fade = pl.t > 0.85 ? Math.max(0, (1.35 - pl.t) / 0.5) : 1;
          const w = (pl.width || 44) * bp * fade;
          ctx.globalAlpha = fade * 0.92;
          ctx.fillStyle = pl.color;
          ctx.shadowColor = pl.color;
          ctx.shadowBlur = 24;
          ctx.fillRect(pl.x - w * 0.5, 0, w, height);
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = 0;
          ctx.fillRect(pl.x - w * 0.18, 0, w * 0.36, height);
        }
        ctx.restore();
      }

      // 12. Sparks
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const sp = state.sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.93;
        sp.vy *= 0.93;
        sp.alpha -= sp.decay;
        if (sp.alpha <= 0) { state.sparks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Fire per-monster VFX (Step 1: All 11 Normal Mobs have bespoke color-locked VFX!)
    function fireAttack({ templateId, endingRoute, ePos, pPos, isUlt = false, blocked = false, onHit, onBanner }) {
      const hit = (meta = {}) => {
        if (blocked) {
          state.rings.push({ x: pPos.x, y: pPos.y, r: 22, maxR: 112, color: '#62e8ff', alpha: 0.96, decay: 0.024, width: 5 });
          spawnSparks(pPos.x, pPos.y, '#7ef6ff', 22, 1.1);
          onHit?.({ blocked: true, label: '🛡️ 格挡!', color: '#7ef6ff', flash: null, heavy: false });
          return;
        }
        onHit?.({ blocked: false, ...meta });
      };

      // ===== STEP 1: ALL 8 REGULAR NORMAL MOBS + 3 HIDDEN ACT 6 NORMAL MOBS =====
      switch (templateId) {
        case 'crab': {
          // 橙红弧光钳夹
          state.clamps.push({
            x: pPos.x, y: pPos.y, color: '#ff7043', fillColor: 'rgba(61, 25, 32, 0.84)',
            t: 0, hitFired: false,
            onHit: () => {
              state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 110, color: '#ffd68a', alpha: 0.95, decay: 0.024, width: 4 });
              spawnSparks(pPos.x, pPos.y, '#ff7043', 28, 1.25);
              hit({ label: '-12 钳夹!', color: '#ff8e62', flash: 'red' });
            },
          });
          return;
        }
        case 'jelly': {
          // 冰青3条水母电丝鞭笞
          const bends = [-78, 0, 78];
          bends.forEach((bend, idx) => {
            setTimeout(() => {
              state.tendrils.push({
                sx: ePos.x - 36, sy: ePos.y + (idx - 1) * 18,
                tx: pPos.x + 12, ty: pPos.y + (idx - 1) * 14,
                bend, color: idx === 1 ? '#b5f8ff' : '#38e8ff', width: idx === 1 ? 4.2 : 3.0,
                t: 0, speed: 0.065, alpha: 1, decay: 0.055, hitFired: false,
                onHit: () => {
                  state.rings.push({ x: pPos.x, y: pPos.y, r: 12, maxR: 108, color: '#38e8ff', alpha: 0.9, decay: 0.024, width: 3.5 });
                  spawnSparks(pPos.x, pPos.y, '#8ff4ff', 14, 1.1);
                  if (idx === 1) hit({ label: '-10 触电!', color: '#5aeaff', flash: 'red' });
                },
              });
            }, idx * 75);
          });
          return;
        }
        case 'eel': {
          // 深蓝电青分支高压电弧
          spawnForkedLightning(ePos.x - 36, ePos.y, pPos.x + 14, pPos.y, '#38bdf8', '#a6f9ff', 6);
          setTimeout(() => {
            spawnForkedLightning(pPos.x - 44, pPos.y - 44, pPos.x + 44, pPos.y + 44, '#7ef6ff', '#38bdf8', 3.5);
            state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 122, color: '#38e8ff', alpha: 0.95, decay: 0.022, width: 4 });
            spawnSparks(pPos.x, pPos.y, '#a6f9ff', 30, 1.3);
            hit({ label: '-14 高压弧!', color: '#7ef6ff', flash: 'red' });
          }, 110);
          return;
        }
        case 'aegis': {
          // 翠绿3枚尖刺飞刃扇形齐射
          [-46, 0, 46].forEach((arc, idx) => {
            setTimeout(() => {
              state.shards.push({
                sx: ePos.x - 38, sy: ePos.y + (idx - 1) * 20,
                tx: pPos.x + 12, ty: pPos.y + (idx - 1) * 10,
                t: 0, speed: 0.052, arc, size: 16, color: '#34d399', trailColor: '#a7f3d0',
                onHit: (hx, hy) => {
                  state.rings.push({ x: hx, y: hy, r: 8, maxR: 78, color: '#34d399', alpha: 0.9, decay: 0.028, width: 3.5 });
                  spawnSparks(hx, hy, '#6ee7b7', 12, 1.15);
                  if (idx === 1) hit({ label: '-12 刺刃!', color: '#6ee7b7', flash: 'red' });
                },
              });
            }, idx * 85);
          });
          return;
        }
        case 'splitter': {
          // 洋红紫双子分裂核弹
          state.projectiles.push({
            sx: ePos.x - 36, sy: ePos.y, tx: pPos.x, ty: pPos.y,
            t: 0, speed: 0.042, arc: 0, r: 13, color: '#e879f9', coreColor: '#fdf4ff',
            splitAt: 0.48,
            onSplit: (mx, my) => {
              state.rings.push({ x: mx, y: my, r: 10, maxR: 68, color: '#f5d0fe', alpha: 0.95, decay: 0.032, width: 3.5 });
              spawnSparks(mx, my, '#e879f9', 14, 1.0);
              [-54, 54].forEach((arc, idx) => {
                state.projectiles.push({
                  sx: mx, sy: my, tx: pPos.x + 10, ty: pPos.y + (idx === 0 ? -12 : 12),
                  t: 0, speed: 0.055, arc, r: 9, color: '#d946ef', coreColor: '#ffffff',
                  onHit: (hx, hy) => {
                    state.rings.push({ x: hx, y: hy, r: 10, maxR: 92, color: '#e879f9', alpha: 0.92, decay: 0.024, width: 4 });
                    spawnSparks(hx, hy, '#f5d0fe', 16, 1.15);
                    if (idx === 1) hit({ label: '-12 分裂爆!', color: '#f0abfc', flash: 'purple' });
                  },
                });
              });
            },
          });
          return;
        }
        case 'jammer': {
          // 琥珀金故障扫描波 + 横向 Glitch 撕裂条纹
          for (let w = 0; w < 2; w++) {
            setTimeout(() => {
              state.rings.push({
                x: ePos.x - 20, y: ePos.y, r: 28, maxR: Math.hypot(pPos.x - ePos.x, pPos.y - ePos.y) + 60,
                color: w === 0 ? '#fbbf24' : '#fef08a', alpha: 0.95, decay: 0.022, width: 5,
                arcStart: Math.PI - 0.42, arcSpan: 0.84, ease: 0.12,
              });
            }, w * 110);
          }
          setTimeout(() => {
            const bars = Array.from({ length: 8 }, () => ({
              dy: (Math.random() - 0.5) * 110,
              w: 65 + Math.random() * 90,
              h: 3 + Math.random() * 5,
              color: Math.random() > 0.4 ? '#fbbf24' : '#fef08a',
            }));
            state.glitches.push({ x: pPos.x, y: pPos.y, bars, alpha: 1, decay: 0.032 });
            spawnSparks(pPos.x, pPos.y, '#fcd34d', 22, 1.2);
            hit({ label: '-10 信号干扰!', color: '#fde047', flash: 'red' });
          }, 210);
          return;
        }
        case 'phantom': {
          // 靛紫斜向空间裂隙斩
          state.rifts.push({
            x: pPos.x, y: pPos.y, len: 148, angle: -0.68, color: '#818cf8',
            t: 0, hitFired: false,
            onHit: () => {
              state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 125, color: '#a5b4fc', alpha: 0.92, decay: 0.022, width: 4 });
              spawnSparks(pPos.x, pPos.y, '#c7d2fe', 28, 1.3);
              hit({ label: '-15 裂隙斩!', color: '#a5b4fc', flash: 'purple' });
            },
          });
          return;
        }
        case 'giant': {
          // 猩红重锤震荡波 + 巨型十字红刃
          setTimeout(() => {
            state.rings.push({ x: pPos.x, y: pPos.y, r: 20, maxR: 186, color: '#ef4444', alpha: 1, decay: 0.017, width: 8 });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 10, maxR: 126, color: '#fca5a5', alpha: 0.96, decay: 0.022, width: 4.5 });
            state.slashes.push({ x: pPos.x, y: pPos.y, color: '#ef4444', size: 118, width: 8, alpha: 1, decay: 0.018, cross: true });
            spawnSparks(pPos.x, pPos.y, '#f87171', 38, 1.45);
            hit({ label: '-22 重锤碾压!', color: '#f87171', flash: 'red', heavy: true });
          }, 160);
          return;
        }
        case 'hidden_echo_wraith': {
          // 隐藏小怪：碎镜冰蓝+紫 4向镜片棱晶折射穿刺
          const corners = [[-64, -56], [64, -56], [-64, 56], [64, 56]];
          corners.forEach(([dx, dy], idx) => {
            const sx = pPos.x + dx;
            const sy = pPos.y + dy;
            state.rings.push({ x: sx, y: sy, r: 4, maxR: 26, color: idx % 2 === 0 ? '#7dd3fc' : '#c084fc', alpha: 0.95, decay: 0.03, width: 2.8 });
            setTimeout(() => {
              state.beams.push({ x1: sx, y1: sy, x2: pPos.x, y2: pPos.y, color: idx % 2 === 0 ? '#38bdf8' : '#c084fc', coreColor: '#ffffff', width: 5, alpha: 1, decay: 0.028 });
              if (idx === 3) {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 12, maxR: 124, color: '#7dd3fc', alpha: 0.95, decay: 0.022, width: 4.5 });
                spawnSparks(pPos.x, pPos.y, '#e0f2fe', 30, 1.3);
                hit({ label: '-18 碎镜折射!', color: '#7dd3fc', flash: 'purple' });
              }
            }, 95 + idx * 55);
          });
          return;
        }
        case 'hidden_inquisitor': {
          // 隐藏小怪：金色律令枷锁横锁 + 猩红法槌垂直劈落
          state.beams.push({ x1: pPos.x - 86, y1: pPos.y - 24, x2: pPos.x + 86, y2: pPos.y - 24, color: '#fde047', coreColor: '#ffffff', width: 4.5, alpha: 1, decay: 0.02 });
          state.beams.push({ x1: pPos.x - 86, y1: pPos.y + 24, x2: pPos.x + 86, y2: pPos.y + 24, color: '#fde047', coreColor: '#ffffff', width: 4.5, alpha: 1, decay: 0.02 });
          setTimeout(() => {
            state.slashes.push({ x: pPos.x, y: pPos.y, color: '#fb7185', size: 158, width: 10, alpha: 1, decay: 0.02, vertical: true });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 146, color: '#fb7185', alpha: 0.96, decay: 0.02, width: 6 });
            spawnSparks(pPos.x, pPos.y, '#fde047', 30, 1.35);
            hit({ label: '-20 律令裁决!', color: '#fb7185', flash: 'red', heavy: true });
          }, 160);
          return;
        }
        case 'hidden_phase_watcher': {
          // 隐藏小怪：左青右紫双相交错光束
          state.beams.push({ x1: ePos.x - 42, y1: ePos.y - 18, x2: pPos.x + 8, y2: pPos.y + 10, color: '#38bdf8', coreColor: '#ffffff', width: 6.5, alpha: 1, decay: 0.022 });
          state.beams.push({ x1: ePos.x - 24, y1: ePos.y + 18, x2: pPos.x - 8, y2: pPos.y - 10, color: '#e879f9', coreColor: '#ffffff', width: 6.5, alpha: 1, decay: 0.022 });
          setTimeout(() => {
            state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 132, color: '#38bdf8', alpha: 0.95, decay: 0.022, width: 4.5, arcStart: Math.PI * 0.5, arcSpan: Math.PI });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 132, color: '#e879f9', alpha: 0.95, decay: 0.022, width: 4.5, arcStart: -Math.PI * 0.5, arcSpan: Math.PI });
            spawnSparks(pPos.x, pPos.y, '#e879f9', 18, 1.25);
            spawnSparks(pPos.x, pPos.y, '#38bdf8', 18, 1.25);
            hit({ label: '-22 双相交错!', color: '#e879f9', flash: 'purple' });
          }, 130);
          return;
        }
        // ===== STEP 2: ALL 8 REGULAR ELITES + 2 HIDDEN ELITES =====
        case 'elite_furnace_crab': {
          // 熔岩橙：双联高抛熔岩陨石 + 焦灼双震环
          [0, 1].forEach((idx) => {
            setTimeout(() => {
              state.projectiles.push({
                sx: ePos.x - 36, sy: ePos.y - 26 + idx * 14,
                tx: pPos.x + (idx === 0 ? -10 : 12), ty: pPos.y + (idx === 0 ? -8 : 8),
                t: 0, speed: 0.036, arc: 82 + idx * 24, r: 14, color: '#ff6a2b', coreColor: '#fef08a',
                onHit: (hx, hy) => {
                  state.rings.push({ x: hx, y: hy, r: 16, maxR: 158, color: '#ff6a2b', alpha: 1, decay: 0.017, width: 7.5 });
                  state.rings.push({ x: hx, y: hy, r: 8, maxR: 105, color: '#fde047', alpha: 0.96, decay: 0.022, width: 4 });
                  spawnSparks(hx, hy, '#ff9848', 26, 1.4);
                  if (idx === 1) hit({ label: '-18 熔岩陨爆!', color: '#ffb06b', flash: 'red', heavy: true });
                },
              });
            }, idx * 180);
          });
          return;
        }
        case 'elite_volt_matriarch': {
          // 高亮电青：三段链式高压电弧 + 六角电笼闪爆
          [0, 1, 2].forEach((idx) => {
            setTimeout(() => {
              spawnForkedLightning(ePos.x - 38, ePos.y + (idx - 1) * 24, pPos.x + (idx - 1) * 14, pPos.y + (idx - 1) * 10, '#38e8ff', '#a6f9ff', idx === 2 ? 7 : 4.5);
              if (idx === 2) {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 152, color: '#38e8ff', alpha: 1, decay: 0.018, width: 6, dash: [14, 6] });
                state.rings.push({ x: pPos.x, y: pPos.y, r: 10, maxR: 98, color: '#ffffff', alpha: 0.95, decay: 0.025, width: 3.5 });
                spawnSparks(pPos.x, pPos.y, '#7ef6ff', 36, 1.4);
                hit({ label: '-18 链式雷暴!', color: '#7ef6ff', flash: 'red', heavy: true });
              }
            }, idx * 115);
          });
          return;
        }
        case 'elite_bone_swarm': {
          // 骨白+冰青：3只幽灵骸骨水母残影呈波浪编队俯冲扑击 + 磷火骨环炸裂
          [
            { dy: -52, waveAmp: 28, phase: 0 },
            { dy: 0, waveAmp: 18, phase: Math.PI },
            { dy: 52, waveAmp: 28, phase: 0.6 },
          ].forEach((cfg, idx) => {
            setTimeout(() => {
              state.swarms.push({
                sx: ePos.x - 24, sy: ePos.y + cfg.dy,
                tx: pPos.x + 8, ty: pPos.y + cfg.dy * 0.25,
                waveAmp: cfg.waveAmp, phase: cfg.phase,
                color: '#f1f5f9', subColor: '#67e8f9',
                t: 0, speed: 0.042,
                onHit: (hx, hy) => {
                  state.rings.push({ x: hx, y: hy, r: 10, maxR: idx === 1 ? 144 : 92, color: idx === 1 ? '#e2e8f0' : '#67e8f9', alpha: 0.95, decay: 0.022, width: idx === 1 ? 5 : 3.5, dash: [10, 6] });
                  spawnSparks(hx, hy, '#a5f3fc', idx === 1 ? 26 : 14, 1.25);
                  if (idx === 1) hit({ label: '-16 骸骨群袭!', color: '#a5f3fc', flash: 'red' });
                },
              });
            }, idx * 110);
          });
          return;
        }
        case 'elite_void_eye': {
          // 深紫+品红：细紫激光瞄准锁定 -> 粗瞳孔虚空贯通射线 + 空间裂缝
          state.beams.push({ x1: ePos.x - 28, y1: ePos.y, x2: pPos.x, y2: pPos.y, color: '#f0abfc', width: 2.2, alpha: 0.9, decay: 0.045 });
          state.rings.push({ x: pPos.x, y: pPos.y, r: 68, maxR: 16, color: '#d946ef', alpha: 0.95, decay: 0.04, width: 3 });
          setTimeout(() => {
            state.beams.push({ x1: ePos.x - 28, y1: ePos.y, x2: pPos.x, y2: pPos.y, color: '#d946ef', coreColor: '#ffffff', width: 15, alpha: 1, decay: 0.02 });
            state.rifts.push({ x: pPos.x, y: pPos.y, len: 136, angle: 0.55, color: '#c084fc', t: 0, hitFired: true });
            spawnSparks(pPos.x, pPos.y, '#f0abfc', 36, 1.35);
            hit({ label: '-18 虚空凝视!', color: '#f0abfc', flash: 'purple', heavy: true });
          }, 190);
          return;
        }
        case 'elite_dreadnought': {
          // 钢灰+琥珀预警 -> 绯红金核重炮穿甲轰炸
          state.beams.push({ x1: ePos.x - 52, y1: ePos.y, x2: pPos.x, y2: pPos.y, color: '#fbbf24', width: 2.4, alpha: 0.92, decay: 0.042 });
          state.rings.push({ x: ePos.x - 52, y: ePos.y, r: 44, maxR: 8, color: '#fb7185', alpha: 0.95, decay: 0.04, width: 4 });
          setTimeout(() => {
            state.beams.push({ x1: ePos.x - 52, y1: ePos.y, x2: pPos.x, y2: pPos.y, color: '#fb7185', coreColor: '#fef3c7', width: 18, alpha: 1, decay: 0.018 });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 22, maxR: 196, color: '#fb7185', alpha: 1, decay: 0.016, width: 8 });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 10, maxR: 130, color: '#fbbf24', alpha: 0.95, decay: 0.02, width: 4.5 });
            spawnSparks(pPos.x, pPos.y, '#fde047', 42, 1.5);
            hit({ label: '-26 铁壁主炮!', color: '#fb7185', flash: 'red', heavy: true });
          }, 210);
          return;
        }
        case 'elite_twin_wraiths': {
          // 暗紫+魂青：双道灵魂锁链缠绕 + 魂火双环爆裂
          [-38, 38].forEach((dy, idx) => {
            state.chains.push({
              sx: ePos.x - 32, sy: ePos.y + dy, tx: pPos.x, ty: pPos.y + dy * 0.4,
              color: idx === 0 ? '#c084fc' : '#67e8f9', width: 4.5, t: 0, speed: 0.075, alpha: 1, decay: 0.032, hitFired: false,
              onHit: () => {
                if (idx === 1) {
                  state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 142, color: '#a855f7', alpha: 0.96, decay: 0.02, width: 5.5 });
                  state.rings.push({ x: pPos.x, y: pPos.y, r: 8, maxR: 98, color: '#67e8f9', alpha: 0.94, decay: 0.024, width: 4 });
                  spawnSparks(pPos.x, pPos.y, '#c084fc', 32, 1.3);
                  hit({ label: '-16 噬魂锁链!', color: '#c084fc', flash: 'purple' });
                }
              },
            });
          });
          return;
        }
        case 'elite_abyss_weaver': {
          // 品红：4道交叉蛛网光丝封锁 + 品红 Glitch 干扰波
          const angles = [-0.65, 0.65, 0, Math.PI * 0.5];
          angles.forEach((ang, idx) => {
            setTimeout(() => {
              const dx = Math.cos(ang) * 84;
              const dy = Math.sin(ang) * 84;
              state.beams.push({ x1: pPos.x - dx, y1: pPos.y - dy, x2: pPos.x + dx, y2: pPos.y + dy, color: '#f472b6', coreColor: '#fdf2f8', width: 4, alpha: 1, decay: 0.022 });
              if (idx === 3) {
                const bars = Array.from({ length: 7 }, () => ({ dy: (Math.random() - 0.5) * 116, w: 72 + Math.random() * 88, h: 3 + Math.random() * 4, color: Math.random() > 0.4 ? '#f472b6' : '#fbcfe8' }));
                state.glitches.push({ x: pPos.x, y: pPos.y, bars, alpha: 1, decay: 0.03 });
                state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 146, color: '#f472b6', alpha: 0.96, decay: 0.02, width: 5 });
                spawnSparks(pPos.x, pPos.y, '#fbcfe8', 30, 1.25);
                hit({ label: '-18 织网封锁!', color: '#f472b6', flash: 'purple' });
              }
            }, idx * 65);
          });
          return;
        }
        case 'elite_void_maw': {
          // 紫红+亮黄：先吸盾坍缩漩涡 -> 巨型锯齿大颚合拢咬碎
          state.rings.push({ x: pPos.x, y: pPos.y, r: 148, maxR: 16, color: '#e879f9', alpha: 0.96, decay: 0.035, width: 5, dash: [12, 6] });
          setTimeout(() => {
            state.clamps.push({
              x: pPos.x, y: pPos.y, color: '#fde047', fillColor: 'rgba(64, 18, 82, 0.88)',
              t: 0, hitFired: false,
              onHit: () => {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 166, color: '#e879f9', alpha: 1, decay: 0.018, width: 7 });
                spawnSparks(pPos.x, pPos.y, '#fde047', 34, 1.35);
                hit({ label: '-24 吞盾重咬!', color: '#f0abfc', flash: 'purple', heavy: true });
              },
            });
          }, 150);
          return;
        }
        case 'elite_abyss_arbiter': {
          // 隐藏精英：金色天平横锁 -> 巨型猩红断头台垂直斩落
          state.beams.push({ x1: pPos.x - 96, y1: pPos.y - 62, x2: pPos.x + 96, y2: pPos.y - 62, color: '#fbbf24', coreColor: '#fffbeb', width: 5, alpha: 1, decay: 0.022 });
          state.rings.push({ x: pPos.x - 86, y: pPos.y - 62, r: 4, maxR: 26, color: '#fb7185', alpha: 0.95, decay: 0.03, width: 3 });
          state.rings.push({ x: pPos.x + 86, y: pPos.y - 62, r: 4, maxR: 26, color: '#38bdf8', alpha: 0.95, decay: 0.03, width: 3 });
          setTimeout(() => {
            state.slashes.push({ x: pPos.x, y: pPos.y, color: '#fb7185', size: 196, width: 12, alpha: 1, decay: 0.017, vertical: true });
            state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 176, color: '#fb7185', alpha: 1, decay: 0.017, width: 7 });
            spawnSparks(pPos.x, pPos.y, '#fbbf24', 38, 1.45);
            hit({ label: '-26 终局断头斩!', color: '#fb7185', flash: 'red', heavy: true });
          }, 190);
          return;
        }
        case 'elite_singularity_hive': {
          // 隐藏精英：引力坍缩黑洞先吸后爆 + 三色孢子星环扩散
          state.implosions.push({
            x: pPos.x, y: pPos.y, maxR: 132, color: '#f43f5e', subColor: '#c084fc', t: 0, burstFired: false,
            onBurst: () => {
              state.rings.push({ x: pPos.x, y: pPos.y, r: 22, maxR: 182, color: '#c084fc', alpha: 0.96, decay: 0.018, width: 5, dash: [14, 8] });
              spawnSparks(pPos.x, pPos.y, '#f43f5e', 20, 1.45);
              spawnSparks(pPos.x, pPos.y, '#fbbf24', 14, 1.35);
              spawnSparks(pPos.x, pPos.y, '#38bdf8', 14, 1.35);
              hit({ label: '-24 奇点坍缩爆!', color: '#fb7185', flash: 'purple', heavy: true });
            },
          });
          return;
        }
        // ===== STEP 3: ALL 5 REGULAR BOSSES + 4 ASPECTS OF HIDDEN TRUE BOSS ABYSS-Ω =====
        case 'boss_leviathan': {
          if (isUlt) {
            onBanner?.('🌊 深渊利维坦 · 三重熔岩巨浪横扫！');
            for (let w = 0; w < 3; w++) {
              setTimeout(() => {
                state.rings.push({
                  x: ePos.x, y: ePos.y, r: 38, maxR: 780,
                  color: w === 1 ? '#38bdf8' : '#ff6b4a', alpha: 0.96, decay: 0.015, width: w === 1 ? 8 : 11,
                  arcStart: Math.PI - 0.65, arcSpan: 1.3, ease: 0.11,
                });
              }, w * 110);
            }
            setTimeout(() => {
              state.slashes.push({ x: pPos.x, y: pPos.y, color: '#ff6b4a', size: 136, width: 9, alpha: 1, decay: 0.015, cross: true });
              state.rings.push({ x: pPos.x, y: pPos.y, r: 22, maxR: 210, color: '#ffd68a', alpha: 1, decay: 0.016, width: 7 });
              spawnSparks(pPos.x, pPos.y, '#ff7a4d', 48, 1.55);
              hit({ label: '-28 熔岩巨浪!', color: '#ff7a4d', flash: 'red', heavy: true });
            }, 300);
          } else {
            state.clamps.push({
              x: pPos.x, y: pPos.y, color: '#ff6b4a', fillColor: 'rgba(66, 24, 35, 0.88)',
              t: 0, hitFired: false,
              onHit: () => {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 165, color: '#ffd68a', alpha: 0.96, decay: 0.019, width: 6 });
                spawnSparks(pPos.x, pPos.y, '#ff6b4a', 34, 1.35);
                hit({ label: '-18 巨颚撕咬!', color: '#ff8252', flash: 'red', heavy: true });
              },
            });
          }
          return;
        }
        case 'boss_siren': {
          if (isUlt) {
            onBanner?.('🧜‍♀️ 深海塞壬 · 塞壬幻音五重共振！');
            for (let w = 0; w < 5; w++) {
              setTimeout(() => {
                state.rings.push({
                  x: ePos.x, y: ePos.y, r: 26, maxR: 760,
                  color: w % 2 === 0 ? '#b47cff' : '#6ce8ff', alpha: 0.92, decay: 0.016, width: 5.5,
                });
              }, w * 85);
            }
            setTimeout(() => {
              const bars = Array.from({ length: 10 }, () => ({
                dy: (Math.random() - 0.5) * 140, w: 90 + Math.random() * 110, h: 3 + Math.random() * 5,
                color: Math.random() > 0.45 ? '#b47cff' : '#6ce8ff',
              }));
              state.glitches.push({ x: pPos.x, y: pPos.y, bars, alpha: 1, decay: 0.026 });
              spawnSparks(pPos.x, pPos.y, '#6ce8ff', 42, 1.4);
              hit({ label: '-22 塞壬幻音!', color: '#c89eff', flash: 'purple', heavy: true });
            }, 310);
          } else {
            spawnForkedLightning(ePos.x - 36, ePos.y, pPos.x + 10, pPos.y, '#6ce8ff', '#b47cff', 5.5);
            setTimeout(() => {
              state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 152, color: '#b47cff', alpha: 0.96, decay: 0.02, width: 5, dash: [14, 8] });
              spawnSparks(pPos.x, pPos.y, '#6ce8ff', 30, 1.25);
              hit({ label: '-15 电磁歌谣!', color: '#6ce8ff', flash: 'purple' });
            }, 130);
          }
          return;
        }
        case 'boss_titan': {
          if (isUlt) {
            onBanner?.('🔥 沉没泰坦·喀戎 · 熔炉过载四连导弹！');
            for (let k = 0; k < 4; k++) {
              setTimeout(() => {
                state.projectiles.push({
                  sx: ePos.x - 32, sy: ePos.y - 36 + k * 14,
                  tx: pPos.x + (k - 1.5) * 16, ty: pPos.y + (k % 2 === 0 ? -10 : 10),
                  t: 0, speed: 0.044, arc: 96 + k * 18, r: 14, color: '#fb923c', coreColor: '#fef08a',
                  onHit: (hx, hy) => {
                    state.rings.push({ x: hx, y: hy, r: 16, maxR: 168, color: '#f97316', alpha: 1, decay: 0.018, width: 7 });
                    spawnSparks(hx, hy, '#fde047', 24, 1.45);
                    if (k === 3) hit({ label: '-26 熔毁轰炸!', color: '#fb923c', flash: 'red', heavy: true });
                  },
                });
              }, k * 125);
            }
          } else {
            [0, 1].forEach((idx) => {
              setTimeout(() => {
                state.slashes.push({ x: pPos.x, y: pPos.y, color: '#fb923c', size: 118, width: 8, alpha: 1, decay: 0.02, cross: idx === 1 });
                state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 168, color: '#f97316', alpha: 0.98, decay: 0.018, width: 7 });
                spawnSparks(pPos.x, pPos.y, '#fde047', 26, 1.35);
                if (idx === 1) hit({ label: '-20 液压重拳!', color: '#ffb06b', flash: 'red', heavy: true });
              }, idx * 170);
            });
          }
          return;
        }
        case 'boss_warden': {
          if (isUlt) {
            onBanner?.('🏛️ 铁律巨像 · 八角约束天罚光柱！');
            state.pillars.push({
              x: pPos.x, y: pPos.y, color: '#fbbf24', ringColor: '#38bdf8', width: 58, t: 0, hitFired: false,
              onHit: () => {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 22, maxR: 210, color: '#fbbf24', alpha: 1, decay: 0.016, width: 8 });
                state.rings.push({ x: pPos.x, y: pPos.y, r: 14, maxR: 150, color: '#38bdf8', alpha: 0.95, decay: 0.02, width: 5 });
                spawnSparks(pPos.x, pPos.y, '#fde047', 46, 1.5);
                hit({ label: '-30 铁律天罚!', color: '#fde047', flash: 'red', heavy: true });
              },
            });
          } else {
            state.beams.push({ x1: ePos.x - 44, y1: ePos.y - 24, x2: pPos.x, y2: pPos.y - 8, color: '#fde047', width: 2.2, alpha: 0.9, decay: 0.045 });
            state.beams.push({ x1: ePos.x - 44, y1: ePos.y + 24, x2: pPos.x, y2: pPos.y + 8, color: '#38bdf8', width: 2.2, alpha: 0.9, decay: 0.045 });
            setTimeout(() => {
              state.beams.push({ x1: ePos.x - 44, y1: ePos.y - 24, x2: pPos.x, y2: pPos.y - 8, color: '#fbbf24', coreColor: '#ffffff', width: 12, alpha: 1, decay: 0.02 });
              state.beams.push({ x1: ePos.x - 44, y1: ePos.y + 24, x2: pPos.x, y2: pPos.y + 8, color: '#38bdf8', coreColor: '#ffffff', width: 12, alpha: 1, decay: 0.02 });
              state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 168, color: '#fbbf24', alpha: 0.98, decay: 0.018, width: 6.5 });
              spawnSparks(pPos.x, pPos.y, '#fde047', 36, 1.35);
              hit({ label: '-22 双联轨炮!', color: '#fbbf24', flash: 'red', heavy: true });
            }, 170);
          }
          return;
        }
        case 'boss_abyss_zero': {
          if (isUlt) {
            onBanner?.('🌌 ABYSS-00 · 行星意识虚空裂隙！');
            state.implosions.push({
              x: pPos.x, y: pPos.y, maxR: 158, color: '#c084fc', subColor: '#6ce8ff', t: 0, burstFired: false,
              onBurst: () => {
                state.rifts.push({ x: pPos.x, y: pPos.y, len: 210, angle: -0.6, color: '#c084fc', t: 0, hitFired: true });
                state.rifts.push({ x: pPos.x, y: pPos.y, len: 210, angle: 0.6, color: '#6ce8ff', t: 0, hitFired: true });
                spawnSparks(pPos.x, pPos.y, '#c084fc', 32, 1.5);
                spawnSparks(pPos.x, pPos.y, '#6ce8ff', 24, 1.45);
                hit({ label: '-34 深渊法则!', color: '#c084fc', flash: 'purple', heavy: true });
              },
            });
          } else {
            [-95, -32, 32, 95].forEach((bend, idx) => {
              setTimeout(() => {
                state.tendrils.push({
                  sx: ePos.x - 36, sy: ePos.y + (idx - 1.5) * 20, tx: pPos.x, ty: pPos.y,
                  bend, color: idx % 2 === 0 ? '#c084fc' : '#6ce8ff', width: 4.5,
                  t: 0, speed: 0.068, alpha: 1, decay: 0.045, hitFired: false,
                  onHit: () => {
                    if (idx === 3) {
                      state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 162, color: '#c084fc', alpha: 0.96, decay: 0.019, width: 6 });
                      spawnSparks(pPos.x, pPos.y, '#6ce8ff', 32, 1.35);
                      hit({ label: '-20 神经鞭笞!', color: '#c084fc', flash: 'purple', heavy: true });
                    }
                  },
                });
              }, idx * 65);
            });
          }
          return;
        }
        case 'boss_abyss_omega': {
          if (endingRoute === 'truth_return') {
            if (isUlt) {
              onBanner?.('🌅 审判方舟 · 六翼圣光垂直审判！');
              state.pillars.push({
                x: pPos.x, y: pPos.y, color: '#38bdf8', ringColor: '#fde047', width: 68, t: 0, hitFired: false,
                onHit: () => {
                  state.rings.push({ x: pPos.x, y: pPos.y, r: 24, maxR: 230, color: '#fde047', alpha: 1, decay: 0.015, width: 8 });
                  state.slashes.push({ x: pPos.x, y: pPos.y, color: '#ffffff', size: 168, width: 8, alpha: 1, decay: 0.016, cross: true });
                  spawnSparks(pPos.x, pPos.y, '#38bdf8', 52, 1.55);
                  hit({ label: '-38 归航裁决!', color: '#7dd3fc', flash: 'red', heavy: true });
                },
              });
            } else {
              state.beams.push({ x1: ePos.x - 42, y1: ePos.y - 26, x2: pPos.x, y2: pPos.y, color: '#fde047', coreColor: '#ffffff', width: 9, alpha: 1, decay: 0.02 });
              state.beams.push({ x1: ePos.x - 42, y1: ePos.y + 26, x2: pPos.x, y2: pPos.y, color: '#38bdf8', coreColor: '#ffffff', width: 9, alpha: 1, decay: 0.02 });
              setTimeout(() => {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 165, color: '#38bdf8', alpha: 0.96, decay: 0.018, width: 6 });
                spawnSparks(pPos.x, pPos.y, '#fde047', 34, 1.4);
                hit({ label: '-24 棱镜裁决!', color: '#7dd3fc', flash: 'red', heavy: true });
              }, 140);
            }
            return;
          }
          if (endingRoute === 'abyss_assimilation') {
            if (isUlt) {
              onBanner?.('🌀 原初母巢 · 血红奇点坍缩风暴！');
              state.implosions.push({
                x: pPos.x, y: pPos.y, maxR: 175, color: '#f43f5e', subColor: '#c084fc', t: 0, burstFired: false,
                onBurst: () => {
                  state.rifts.push({ x: pPos.x, y: pPos.y, len: 220, angle: 0.25, color: '#fb7185', t: 0, hitFired: true });
                  spawnSparks(pPos.x, pPos.y, '#f43f5e', 44, 1.6);
                  spawnSparks(pPos.x, pPos.y, '#c084fc', 26, 1.45);
                  hit({ label: '-36 原初同化!', color: '#fb7185', flash: 'purple', heavy: true });
                },
              });
            } else {
              [-84, 0, 84].forEach((bend, idx) => {
                state.tendrils.push({
                  sx: ePos.x - 36, sy: ePos.y, tx: pPos.x, ty: pPos.y,
                  bend, color: idx === 1 ? '#fb7185' : '#c084fc', width: 5, t: 0, speed: 0.068, alpha: 1, decay: 0.045, hitFired: false,
                  onHit: () => {
                    if (idx === 1) {
                      state.rings.push({ x: pPos.x, y: pPos.y, r: 18, maxR: 170, color: '#f43f5e', alpha: 0.98, decay: 0.018, width: 6.5 });
                      spawnSparks(pPos.x, pPos.y, '#fb7185', 34, 1.35);
                      hit({ label: '-24 胎动鞭笞!', color: '#fb7185', flash: 'purple', heavy: true });
                    }
                  },
                });
              });
            }
            return;
          }
          if (endingRoute === 'machine_ascension') {
            if (isUlt) {
              onBanner?.('⚙️ 铁律主脑 · 四向逻辑卫星聚焦轰炸！');
              const sats = [[0, -110], [0, 110], [-110, 0], [110, 0]];
              sats.forEach(([dx, dy], idx) => {
                const sx = pPos.x + dx;
                const sy = pPos.y + dy;
                state.rings.push({ x: sx, y: sy, r: 6, maxR: 30, color: idx < 2 ? '#fbbf24' : '#38bdf8', alpha: 0.96, decay: 0.028, width: 3 });
                setTimeout(() => {
                  state.beams.push({ x1: sx, y1: sy, x2: pPos.x, y2: pPos.y, color: idx < 2 ? '#fbbf24' : '#38bdf8', coreColor: '#ffffff', width: 10, alpha: 1, decay: 0.02 });
                  if (idx === 3) {
                    const bars = Array.from({ length: 8 }, () => ({ dy: (Math.random() - 0.5) * 124, w: 80 + Math.random() * 100, h: 4, color: '#fbbf24' }));
                    state.glitches.push({ x: pPos.x, y: pPos.y, bars, alpha: 1, decay: 0.028 });
                    state.rings.push({ x: pPos.x, y: pPos.y, r: 20, maxR: 205, color: '#fbbf24', alpha: 1, decay: 0.016, width: 7.5 });
                    spawnSparks(pPos.x, pPos.y, '#fde047', 46, 1.5);
                    hit({ label: '-34 奇点协议覆写!', color: '#fde047', flash: 'red', heavy: true });
                  }
                }, 130 + idx * 55);
              });
            } else {
              [-56, -18, 18, 56].forEach((arc, idx) => {
                setTimeout(() => {
                  state.shards.push({
                    sx: ePos.x - 36, sy: ePos.y, tx: pPos.x + 10, ty: pPos.y,
                    t: 0, speed: 0.058, arc, size: 17, color: '#fbbf24', trailColor: '#38bdf8',
                    onHit: (hx, hy) => {
                      spawnSparks(hx, hy, '#fde047', 12, 1.2);
                      if (idx === 3) hit({ label: '-24 量子齐射!', color: '#fbbf24', flash: 'red', heavy: true });
                    },
                  });
                }, idx * 70);
              });
            }
            return;
          }
          // Silent Vigil (default Omega aspect): Emerald chains + Cataclysmic Gate Pillar
          if (isUlt) {
            onBanner?.('⚓ 无名守门人 · 灭世翡翠潮汐闸门！');
            [-64, 64].forEach((dy) => {
              state.chains.push({ sx: pPos.x - 130, sy: pPos.y + dy, tx: pPos.x + 130, ty: pPos.y - dy, color: '#34d399', width: 5, t: 0, speed: 0.08, alpha: 1, decay: 0.025, hitFired: true });
            });
            state.pillars.push({
              x: pPos.x, y: pPos.y, color: '#34d399', ringColor: '#a7f3d0', width: 64, t: 0, hitFired: false,
              onHit: () => {
                state.rings.push({ x: pPos.x, y: pPos.y, r: 24, maxR: 230, color: '#34d399', alpha: 1, decay: 0.014, width: 9 });
                spawnSparks(pPos.x, pPos.y, '#6ee7b7', 50, 1.55);
                hit({ label: '-48 灭世潮汐!', color: '#6ee7b7', flash: 'red', heavy: true });
              },
            });
          } else {
            [-46, 46].forEach((dy, idx) => {
              state.chains.push({
                sx: ePos.x - 36, sy: ePos.y + dy, tx: pPos.x, ty: pPos.y,
                color: '#34d399', width: 5, t: 0, speed: 0.075, alpha: 1, decay: 0.03, hitFired: false,
                onHit: () => {
                  if (idx === 1) {
                    state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 166, color: '#34d399', alpha: 0.98, decay: 0.018, width: 6.5 });
                    spawnSparks(pPos.x, pPos.y, '#a7f3d0', 34, 1.35);
                    hit({ label: '-24 翡翠锚链!', color: '#6ee7b7', flash: 'red', heavy: true });
                  }
                },
              });
            });
          }
          return;
        }
        default: {
          state.rings.push({ x: pPos.x, y: pPos.y, r: 16, maxR: 120, color: '#ff7043', alpha: 0.95, decay: 0.022, width: 5 });
          spawnSparks(pPos.x, pPos.y, '#ffd68a', 24, 1.2);
          hit({ label: '-14', color: '#ff7043', flash: 'red' });
        }
      }
    }

    return { state, hasActive, spawnSparks, stepAndRender, fireAttack };
  }

  const API = { createEngine };
  globalThis.AbyssEnemyVfx = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
