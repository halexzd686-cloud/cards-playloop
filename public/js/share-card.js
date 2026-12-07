(function () {
  'use strict';

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function loadSvgAsImage(svgMarkup) {
    return new Promise((resolve) => {
      if (!svgMarkup) return resolve(null);
      try {
        const cleaned = svgMarkup.includes('xmlns=')
          ? svgMarkup
          : svgMarkup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
        const blob = new Blob([cleaned], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch {
        resolve(null);
      }
    });
  }

  function summarizeDeck(deck, cardsApi) {
    const counts = new Map();
    for (const inst of deck || []) {
      const def = cardsApi?.getCardDef?.(inst.id, inst.upgraded);
      const baseName = def?.name || inst.id;
      const weldedTag = inst.welded ? `⚒` : '';
      const key = `${inst.id}|${inst.upgraded ? 1 : 0}|${weldedTag}`;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          name: `${baseName}${weldedTag}`,
          rarity: def?.rarity || 'common',
          upgraded: Boolean(inst.upgraded),
          welded: Boolean(inst.welded),
          count: 1,
        });
      }
    }
    const rarityRank = { rare: 3, uncommon: 2, common: 1, starter: 0 };
    return [...counts.values()].sort((a, b) => (
      (b.welded ? 10 : 0) - (a.welded ? 10 : 0)
      || (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0)
      || (b.upgraded ? 1 : 0) - (a.upgraded ? 1 : 0)
      || b.count - a.count
    ));
  }

  function buildShareText(summary) {
    const modeLabel = summary.mode === 'daily'
      ? `📅 每日固定种子 (${summary.dailyDateKey || ''} · ${summary.seed || ''})`
      : '🌊 标准深渊远征';
    const resultLabel = summary.trueClear
      ? `👑 真结局通关 · ${summary.endingName || '终局裂隙'}`
      : summary.victory
        ? `🏆 海域征服 · ${summary.endingName || '深渊归航'}`
        : `💀 潜航折戟 · 第 ${summary.act} 海域 (${summary.actName})`;
    const relicsText = (summary.relicNames || []).slice(0, 8).join(' / ') || '无';
    const deckTop = (summary.deckEntries || []).slice(0, 10)
      .map((c) => `${c.name}${c.count > 1 ? `×${c.count}` : ''}`).join('、');
    return [
      `【ABYSS-07 · 深渊潜航令｜战绩速报】`,
      `结果：${resultLabel}`,
      `模式：${modeLabel}`,
      `潜航机甲：${summary.charTitle} · ${summary.charName}（${summary.hp}/${summary.maxHp} HP · ${summary.wreckage} 残骸）`,
      `深潜进度：第 ${summary.act} 海域 · ${summary.actName}（完成 ${summary.totalBattles} 战）`,
      `深海敕令：折断 ${summary.snappedCount} / 违抗 ${summary.defiedCount}${summary.curseNames?.length ? ` · 诅咒：${summary.curseNames.join('、')}` : ''}`,
      `遗物 (${summary.relicNames?.length || 0})：${relicsText}`,
      `核心构筑 (${summary.deckSize}张)：${deckTop}`,
    ].join('\n');
  }

  async function renderShareCardDataUrl(summary) {
    const W = 960;
    const H = 600;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const accent = summary.trueClear
      ? '#fbbf24'
      : summary.victory
        ? '#38bdf8'
        : '#f43f5e';

    // Deep-sea gradient background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#040a14');
    bg.addColorStop(0.55, '#08182b');
    bg.addColorStop(1, '#040912');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle sonar grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 32; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 32; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Accent glow orb
    const glow = ctx.createRadialGradient(185, 240, 20, 185, 240, 220);
    glow.addColorStop(0, summary.trueClear ? 'rgba(251, 191, 36, 0.24)' : 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(1, 'rgba(4, 10, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 440, 480);

    // Outer frame
    roundRect(ctx, 18, 18, W - 36, H - 36, 18);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header strip
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('ABYSS-07 · 深渊潜航令 // 反应堆控压卡牌肉鸽', 42, 54);

    // Mode pill top-right
    const modeText = summary.mode === 'daily'
      ? `📅 每日固定种子 · ${summary.dailyDateKey || ''}`
      : '🌊 标准深渊远征';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    const modeW = ctx.measureText(modeText).width + 26;
    roundRect(ctx, W - 42 - modeW, 34, modeW, 28, 14);
    ctx.fillStyle = summary.mode === 'daily' ? 'rgba(251, 191, 36, 0.16)' : 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = summary.mode === 'daily' ? 'rgba(251, 191, 36, 0.5)' : 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = summary.mode === 'daily' ? '#fde68a' : '#bae6fd';
    ctx.fillText(modeText, W - 42 - modeW + 13, 52);

    // Main result title
    const headline = summary.trueClear
      ? `👑 真结局达成 · ${summary.endingName || '终局裂隙'}`
      : summary.victory
        ? `🏆 海域征服 · ${summary.endingName || '深渊归航'}`
        : `💀 潜航折戟 · 第 ${summary.act} 海域`;
    ctx.fillStyle = accent;
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(headline, 42, 98);

    // Divider
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath(); ctx.moveTo(42, 114); ctx.lineTo(W - 42, 114); ctx.stroke();

    // Left column card: Portrait + Stats
    roundRect(ctx, 42, 132, 290, 404, 14);
    ctx.fillStyle = 'rgba(8, 22, 40, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
    ctx.stroke();

    const charImg = await loadSvgAsImage(summary.charSvg);
    if (charImg) {
      ctx.drawImage(charImg, 102, 148, 170, 170);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.fillText('⚓', 158, 250);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${summary.charTitle} · ${summary.charName}`, 187, 344);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText(summary.charCodename || 'ABYSS-07', 187, 366);
    ctx.textAlign = 'left';

    // Stats grid in left panel
    const statRows = [
      ['海域深度', `第 ${summary.act} 海域 · ${summary.actName}`],
      ['核心完整度', `${summary.hp} / ${summary.maxHp} HP`],
      ['打捞残骸', `${summary.wreckage} 残骸 · ${summary.totalBattles} 战`],
      ['深海敕令', `折断 ${summary.snappedCount} / 违抗 ${summary.defiedCount}`],
    ];
    let sy = 398;
    for (const [k, v] of statRows) {
      ctx.fillStyle = '#64748b';
      ctx.font = '12px system-ui, -apple-system, sans-serif';
      ctx.fillText(k, 60, sy);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(v, 314, sy);
      ctx.textAlign = 'left';
      sy += 30;
    }

    // Right column: Relics + Curses + Core Deck
    const rx = 352;
    const rw = W - 42 - rx;

    // 1) Relics box
    roundRect(ctx, rx, 132, rw, 118, 14);
    ctx.fillStyle = 'rgba(8, 22, 40, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(`🏺 深海遗物 (${summary.relicNames?.length || 0})`, rx + 18, 158);

    let cx = rx + 18;
    let cy = 172;
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    const relics = summary.relicNames || [];
    if (!relics.length) {
      ctx.fillStyle = '#64748b';
      ctx.fillText('本局未携带额外遗物', cx, cy + 16);
    } else {
      for (const name of relics.slice(0, 10)) {
        const tw = ctx.measureText(name).width + 18;
        if (cx + tw > rx + rw - 16) {
          cx = rx + 18;
          cy += 30;
          if (cy > 224) break;
        }
        roundRect(ctx, cx, cy, tw, 24, 12);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(name, cx + 9, cy + 16);
        cx += tw + 8;
      }
    }

    // 2) Curses & Boons strip
    roundRect(ctx, rx, 264, rw, 62, 14);
    ctx.fillStyle = 'rgba(8, 22, 40, 0.82)';
    ctx.fill();
    ctx.strokeStyle = summary.curseNames?.length ? 'rgba(244, 63, 94, 0.35)' : 'rgba(52, 211, 153, 0.28)';
    ctx.stroke();

    ctx.fillStyle = summary.curseNames?.length ? '#fda4af' : '#6ee7b7';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    const curseHeader = summary.curseNames?.length
      ? `☣️ 违抗诅咒 (${summary.curseNames.length})：${summary.curseNames.join(' · ')}`
      : '✨ 零违抗诅咒 · 完美深潜纪律';
    ctx.fillText(curseHeader.slice(0, 56), rx + 18, 290);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `黑匣信号：本局打捞 ${summary.blackBoxRunCount || 0} 份 · 终局状态：${summary.endingQuote || '深海回波仍在延续。'}`.slice(0, 62),
      rx + 18,
      312
    );

    // 3) Core Deck box
    roundRect(ctx, rx, 340, rw, 196, 14);
    ctx.fillStyle = 'rgba(8, 22, 40, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(`🃏 终局构筑牌组 (${summary.deckSize} 张)`, rx + 18, 366);

    const entries = summary.deckEntries || [];
    let dx = rx + 18;
    let dy = 382;
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    let shown = 0;
    for (const item of entries) {
      const label = `${item.name}${item.count > 1 ? ` ×${item.count}` : ''}`;
      const tw = ctx.measureText(label).width + 18;
      if (dx + tw > rx + rw - 16) {
        dx = rx + 18;
        dy += 30;
        if (dy > 504) break;
      }
      roundRect(ctx, dx, dy, tw, 24, 8);
      if (item.welded) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      } else if (item.rarity === 'rare') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      } else if (item.upgraded) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(label, dx + 9, dy + 16);
      dx += tw + 8;
      shown += 1;
    }
    if (entries.length > shown) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`+${entries.length - shown} 种协议`, rx + rw - 110, 366);
    }

    // Footer bar
    ctx.fillStyle = '#64748b';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    const seedNote = summary.seed ? `SEED: ${summary.seed}` : 'STANDARD EXPEDITION';
    ctx.fillText(`${seedNote}   ·   ${new Date().toLocaleDateString('zh-CN')}`, 42, 566);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('ABYSS-07 · 深渊潜航令 V8.6', W - 42, 566);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png');
  }

  window.AbyssShareCard = {
    summarizeDeck,
    buildShareText,
    renderShareCardDataUrl,
  };
})();
