// =========================================================
// 8. CANVAS RENDERING (Isometric Camera + 44 Crisp Sprites)
// =========================================================
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clampCamera();
}

function hexCorners(cx, cy, size, yScale) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push({ x: cx + size * Math.cos(angle), y: cy + size * Math.sin(angle) * yScale });
  }
  return pts;
}

function drawEnergyRings() {
  const center = worldToScreen(0, 0);
  const hs = currentHexSize();
  const rx = hs * (MAP_RADIUS * 1.85 + 1.4);
  const ry = rx * ISO_SCALE_Y;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const pulse = Math.sin(state.ringPhase + i * 1.4) * 4 * cam.zoom;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 8 * cam.zoom, rx + i * 22 * cam.zoom + pulse, ry + i * 14 * cam.zoom + pulse * 0.6, 0, 0, Math.PI * 2);
    ctx.strokeStyle = i === 0 ? 'rgba(72, 219, 251, 0.55)' : i === 1 ? 'rgba(56, 189, 248, 0.30)' : 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = (i === 0 ? 4 : 2.5) * cam.zoom;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHexTile(t) {
  const sc = worldToScreen(t.wx, t.wy);
  const hs = currentHexSize();
  // Frustum cull offscreen tiles for silky 60fps
  if (sc.x < -hs * 2.5 || sc.x > width + hs * 2.5 || sc.y < -hs * 2.5 || sc.y > height + hs * 2.5) return;

  const popOffset = t.captureAnim > 0 ? Math.sin(t.captureAnim * Math.PI) * 6 * cam.zoom : 0;
  const cy = sc.y - popOffset;
  const depth = Math.max(7, hs * 0.36);

  let topColor = '#73829e', sideColor = '#404c66', strokeColor = 'rgba(255,255,255,0.22)';
  if (t.isVoid) {
    topColor = '#251742'; sideColor = '#120a24'; strokeColor = 'rgba(167, 139, 250, 0.45)';
  } else if (t.owner >= 0 && state.factions[t.owner]) {
    const f = state.factions[t.owner];
    topColor = f.color; sideColor = f.colorSide; strokeColor = 'rgba(255,255,255,0.28)';
  } else if (t.isCitadel) {
    topColor = '#f4c762'; sideColor = '#a6721e'; strokeColor = 'rgba(255, 248, 200, 0.65)';
  } else if (t.isOasis) {
    topColor = '#2dd4bf'; sideColor = '#0f766e'; strokeColor = 'rgba(167, 243, 208, 0.55)';
  } else if (t.isVolcanic) {
    topColor = '#6b4c47'; sideColor = '#3b2421'; strokeColor = 'rgba(251, 146, 60, 0.48)';
  } else if (t.isBridge) {
    topColor = '#b8b2a6'; sideColor = '#6b655c'; strokeColor = 'rgba(255, 255, 255, 0.42)';
  }

  const pts = hexCorners(sc.x, cy, hs * 0.99, ISO_SCALE_Y);

  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
  ctx.lineTo(pts[3].x, pts[3].y + depth); ctx.lineTo(pts[2].x, pts[2].y + depth);
  ctx.lineTo(pts[1].x, pts[1].y + depth); ctx.lineTo(pts[0].x, pts[0].y + depth);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (t.resourceType && !t.isVoid) {
    const rSpec = RESOURCE_NODES[t.resourceType];
    if (rSpec) {
      if (!t.tower) {
        const resSp = getMapSprite(rSpec.spriteKey);
        if (resSp) {
          const dw = hs * 1.48;
          const dh = dw * (resSp.naturalHeight / resSp.naturalWidth);
          ctx.drawImage(resSp, sc.x - dw / 2, cy - dh * 0.72, dw, dh);
        }
      }
      if (cam.zoom >= 0.62) {
        ctx.save();
        ctx.font = `800 ${Math.max(9, Math.round(10 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 2.6;
        const badgeText = `+${rSpec.income}🪙`;
        const by = cy + hs * 0.24;
        ctx.strokeText(badgeText, sc.x, by);
        ctx.fillStyle = rSpec.color || '#ffd54f';
        ctx.fillText(badgeText, sc.x, by);
        ctx.restore();
      }
    }
  } else if (t.isGoldNode && !t.isVoid) {
    const altarSp = getMapSprite('map_altar');
    if (altarSp && !t.tower) {
      const dw = hs * 1.55;
      const dh = dw * (altarSp.naturalHeight / altarSp.naturalWidth);
      ctx.drawImage(altarSp, sc.x - dw / 2, cy - dh * 0.72, dw, dh);
    } else {
      ctx.save();
      ctx.fillStyle = '#ffd54f'; ctx.shadowColor = '#ffd54f'; ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(sc.x, cy - hs * 0.55); ctx.lineTo(sc.x + hs * 0.24, cy - hs * 0.08);
      ctx.lineTo(sc.x, cy + hs * 0.14); ctx.lineTo(sc.x - hs * 0.24, cy - hs * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (t.isBoostPad && !t.tower) {
    const boostSp = getMapSprite('map_boost');
    if (boostSp) {
      const dw = hs * 1.15;
      const dh = dw * (boostSp.naturalHeight / boostSp.naturalWidth);
      ctx.drawImage(boostSp, sc.x - dw / 2, cy - dh * 0.62, dw, dh);
    }
  } else if (t.isVoid) {
    const pulse = 0.5 + 0.5 * Math.sin(state.ringPhase * 2 + t.decoSeed * 10);
    ctx.fillStyle = `rgba(192, 132, 252, ${0.3 + pulse * 0.45})`;
    ctx.beginPath(); ctx.arc(sc.x, cy, hs * 0.18, 0, Math.PI * 2); ctx.fill();
  } else if (!t.tower && t.owner >= 0 && t.decoSeed > 0.38) {
    drawBiomeDeco(sc.x, cy, state.factions[t.owner].key, t.decoSeed, hs);
  }

  if (state.hoverTileKey === t.key && state.started && !state.gameOver) {
    const pf = state.factions[state.playerFaction];
    const canBuildHere = state.selectedBuildId && !t.isVoid && t.owner === state.playerFaction && !t.tower;
    const spec = getTowerSpecForFaction(state.selectedBuildId, pf ? pf.key : null);
    const canAfford = spec && pf && pf.gold >= spec.cost;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (canBuildHere) {
      ctx.fillStyle = canAfford ? 'rgba(255, 235, 59, 0.30)' : 'rgba(244, 63, 94, 0.28)';
      ctx.strokeStyle = canAfford ? '#ffe64d' : '#fb7185';
      ctx.lineWidth = 2.6;
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.8;
    }
    ctx.fill(); ctx.stroke();

    if (canBuildHere && spec && spec.isDefense) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = canAfford ? 'rgba(255, 213, 79, 0.65)' : 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(sc.x, cy, spec.range * hs, spec.range * hs * ISO_SCALE_Y, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (state.selectedTileKey === t.key) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawBiomeDeco(x, y, fKey, seed, hs) {
  const s = hs * 0.26;
  if (fKey === 'earth') {
    ctx.fillStyle = '#6b3e26'; ctx.fillRect(x - s * 0.18, y - s * 0.2, s * 0.36, s * 0.5);
    ctx.fillStyle = '#1b6e22';
    ctx.beginPath(); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x + s * 0.65, y - s * 0.1); ctx.lineTo(x - s * 0.65, y - s * 0.1); ctx.closePath(); ctx.fill();
  } else if (fKey === 'fire') {
    ctx.fillStyle = '#7a1212';
    ctx.beginPath(); ctx.moveTo(x - s * 0.6, y + s * 0.2); ctx.lineTo(x - s * 0.1, y - s * 0.75); ctx.lineTo(x + s * 0.6, y + s * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9800'; ctx.beginPath(); ctx.arc(x - s * 0.05, y - s * 0.35, s * 0.18, 0, Math.PI * 2); ctx.fill();
  } else if (fKey === 'water') {
    ctx.fillStyle = seed > 0.68 ? '#c084fc' : '#7dd3fc';
    ctx.beginPath(); ctx.moveTo(x, y - s * 1.05); ctx.lineTo(x + s * 0.36, y - s * 0.1); ctx.lineTo(x, y + s * 0.25); ctx.lineTo(x - s * 0.36, y - s * 0.1); ctx.closePath(); ctx.fill();
  } else if (fKey === 'wind') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.95)';
    ctx.beginPath(); ctx.arc(x - s * 0.35, y - s * 0.2, s * 0.35, 0, Math.PI * 2); ctx.arc(x + s * 0.3, y - s * 0.2, s * 0.32, 0, Math.PI * 2); ctx.arc(x, y - s * 0.45, s * 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTower(t) {
  const sc = worldToScreen(t.wx, t.wy);
  const hs = currentHexSize();
  if (sc.x < -hs * 3 || sc.x > width + hs * 3 || sc.y < -hs * 3 || sc.y > height + hs * 3) return;

  const tw = t.tower;
  const f = state.factions[t.owner];
  if (!f) return;
  const scale = 1 + Math.sin(tw.bounce * Math.PI) * 0.14;
  const sprite = getBldgSprite(f.key, tw.isCastle ? 'castle' : tw.typeId);

  ctx.save();
  ctx.translate(sc.x, sc.y);

  if (state.selectedTileKey === t.key && !tw.isCastle) {
    const spec = getTowerSpecForFaction(tw.typeId, f.key);
    if (spec && spec.isDefense) {
      const rng = (spec.range + (tw.level - 1) * 0.25) * hs;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.72)';
      ctx.fillStyle = 'rgba(255, 213, 79, 0.08)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rng, rng * ISO_SCALE_Y, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, hs * 0.18, hs * (tw.isCastle ? 0.95 : 0.72), hs * (tw.isCastle ? 0.44 : 0.34), 0, 0, Math.PI * 2);
  ctx.fill();

  let topY = -hs * 1.4;
  const isBuilding = !tw.isCastle && tw.buildTimer > 0;
  const isUpgrading = !tw.isCastle && tw.upgradeTimer > 0;
  if (sprite) {
    const lvScale = tw.isCastle ? 1.0 : (1 + (tw.level - 1) * 0.08);
    const targetW = hs * (tw.isCastle ? 2.2 : 1.62) * scale * lvScale;
    const aspect = sprite.naturalHeight / sprite.naturalWidth;
    const dw = targetW, dh = targetW * aspect;
    ctx.save();
    if (isBuilding && tw.buildDuration > 0) {
      const prog = Math.max(0, Math.min(1, 1 - tw.buildTimer / tw.buildDuration));
      ctx.globalAlpha = 0.42 + prog * 0.50;
    }
    ctx.drawImage(sprite, -dw / 2, -dh * 0.82, dw, dh);
    ctx.restore();
    topY = -dh * 0.84;
  }

  if (!tw.isCastle && tw.level > 1) {
    ctx.fillStyle = '#ffd54f'; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3;
    ctx.font = `bold ${Math.max(11, Math.round(hs * 0.32))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeText('★'.repeat(tw.level), 0, topY - 4);
    ctx.fillText('★'.repeat(tw.level), 0, topY - 4);
    topY -= 14;
  }

  if (isBuilding || isUpgrading) {
    const bw = hs * 1.05;
    const bh = 7;
    const by = topY - 10;
    const dur = isBuilding ? (tw.buildDuration || 1) : (tw.upgradeDuration || 1);
    const rem = isBuilding ? tw.buildTimer : tw.upgradeTimer;
    const pct = Math.max(0, Math.min(1, 1 - rem / dur));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath(); ctx.roundRect(-bw / 2, by, bw, bh, 3.5); ctx.fill();
    ctx.fillStyle = isBuilding ? '#38bdf8' : '#fbbf24';
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 1, by + 1, Math.max(0, (bw - 2) * pct), bh - 2, 2.5); ctx.fill();

    ctx.font = `800 ${Math.max(10, Math.round(11 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.lineWidth = 3;
    const lbl = isBuilding ? `🔨 ${rem.toFixed(1)}s` : `⬆️ ${rem.toFixed(1)}s`;
    ctx.strokeText(lbl, 0, by - 4);
    ctx.fillStyle = isBuilding ? '#7dd3fc' : '#fde047';
    ctx.fillText(lbl, 0, by - 4);
    topY = by - 16;
  }

  if (tw.hp < tw.maxHp || tw.isCastle) {
    const bw = hs * (tw.isCastle ? 1.35 : 0.95);
    const bh = 6;
    const by = topY - 8;
    const pct = Math.max(0, tw.hp / tw.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath(); ctx.roundRect(-bw / 2, by, bw, bh, 3); ctx.fill();
    ctx.fillStyle = pct > 0.45 ? '#4ade80' : pct > 0.2 ? '#facc15' : '#f43f5e';
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 1, by + 1, Math.max(0, (bw - 2) * pct), bh - 2, 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(u) {
  const sc = worldToScreen(u.wx, u.wy);
  const hs = currentHexSize();
  if (sc.x < -hs * 2.4 || sc.x > width + hs * 2.4 || sc.y < -hs * 2.4 || sc.y > height + hs * 2.4) return;

  const f = state.factions[u.faction];
  if (!f) return;
  const bob = Math.abs(Math.sin(u.bobPhase)) * (u.isHero ? 5 : 4) * cam.zoom;
  const sprite = getUnitSprite(f.key, u.type);
  const sizeBase = u.isHero
    ? hs * 1.42 * (1 + (u.level - 1) * 0.035)
    : hs * (u.type === 'siege' ? 1.24 : 0.92) * (1 + (u.level - 1) * 0.08);

  ctx.save();
  ctx.translate(sc.x, sc.y);

  if (u.isHero) {
    const pulse = 0.55 + 0.35 * Math.sin(state.ringPhase * 4);
    ctx.save();
    ctx.strokeStyle = u.auraColor || '#ffd54f';
    ctx.fillStyle = `rgba(255, 213, 79, ${0.14 * pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 3, sizeBase * 0.52, sizeBase * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (u.boostTimer > 0) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, sizeBase * 0.48, sizeBase * 0.22, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (u.slowTimer > 0) { ctx.strokeStyle = '#7dd3fc'; ctx.fillStyle = 'rgba(125, 211, 252, 0.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, sizeBase * 0.45, sizeBase * 0.20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 2, sizeBase * 0.36, sizeBase * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  let topY = -sizeBase;
  if (sprite) {
    const aspect = sprite.naturalWidth / sprite.naturalHeight;
    const dh = sizeBase, dw = sizeBase * aspect;
    ctx.save();
    ctx.translate(0, -bob);
    if (u.hitFlash > 0) ctx.filter = 'brightness(1.85)';
    ctx.drawImage(sprite, -dw / 2, -dh + 4, dw, dh);
    ctx.restore();
    topY = -dh - bob;
  }

  if (u.isHero) {
    const bw = sizeBase * 0.88;
    const bh = 6;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(-bw / 2, topY - 7, bw, bh);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-bw / 2, topY - 7, bw, bh);
    ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#4ade80' : '#fb7185';
    ctx.fillRect(-bw / 2 + 1, topY - 6, Math.max(0, (bw - 2) * (u.hp / u.maxHp)), bh - 2);

    ctx.font = `800 ${Math.max(10, Math.round(11 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.lineWidth = 3;
    const tag = `${u.heroIdx === 1 ? '⭐' : '👑'} Lv.${u.level}`;
    ctx.strokeText(tag, 0, topY - 11);
    ctx.fillStyle = u.heroIdx === 1 ? '#7dd3fc' : '#ffd54f';
    ctx.fillText(tag, 0, topY - 11);
  } else if (u.hp < u.maxHp) {
    const bw = sizeBase * 0.72;
    ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(-bw / 2, topY - 4, bw, 4);
    ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#4ade80' : '#fb7185';
    ctx.fillRect(-bw / 2 + 1, topY - 3, Math.max(0, (bw - 2) * (u.hp / u.maxHp)), 2);
  }
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  drawEnergyRings();

  const sortedTiles = [...state.tiles].sort((a, b) => a.wy - b.wy);
  for (const t of sortedTiles) drawHexTile(t);

  const drawables = [];
  for (const t of state.tiles) if (t.tower) drawables.push({ kind: 'tower', y: t.wy, obj: t });
  for (const u of state.units) drawables.push({ kind: 'unit', y: u.wy, obj: u });
  drawables.sort((a, b) => a.y - b.y);

  for (const d of drawables) {
    if (d.kind === 'tower') drawTower(d.obj);
    else drawUnit(d.obj);
  }

  for (const p of state.projectiles) {
    const sc = worldToScreen(p.wx, p.wy);
    ctx.save();
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(sc.x, sc.y - 8 * cam.zoom, (p.radius || 3.8) * cam.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (const ef of state.spellEffects) {
    const sc = worldToScreen(ef.wx, ef.wy);
    const prog = 1 - Math.max(0, ef.life / ef.maxLife);
    const alpha = Math.max(0, 1 - prog * prog);
    const rx = ef.radius * currentHexSize();
    const ry = rx * ISO_SCALE_Y;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = ef.glowColor || ef.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * (0.35 + prog * 0.65), ry * (0.35 + prog * 0.65), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.95;
    ctx.strokeStyle = ef.color;
    ctx.lineWidth = Math.max(2, 5 * (1 - prog) * cam.zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * (0.25 + prog * 0.8), ry * (0.25 + prog * 0.8), 0, 0, Math.PI * 2);
    ctx.stroke();

    if (ef.kind === 'wind' && prog < 0.55) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3 * cam.zoom;
      for (let b = 0; b < 3; b++) {
        const ox = (b - 1) * rx * 0.35;
        ctx.beginPath();
        ctx.moveTo(ox, -140 * cam.zoom);
        ctx.lineTo(ox + 12 * cam.zoom, -80 * cam.zoom);
        ctx.lineTo(ox - 10 * cam.zoom, -35 * cam.zoom);
        ctx.lineTo(ox, 0);
        ctx.stroke();
      }
    } else if (ef.kind === 'fire' && prog < 0.6) {
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = (1 - prog / 0.6) * 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.45 * (1 - prog * 0.5), ry * 0.45 * (1 - prog * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (state.spellTargeting && state.hoverWorld) {
    const pf = state.factions[state.playerFaction];
    if (pf) {
      const sp = getSpellSpec(pf.key);
      const sc = worldToScreen(state.hoverWorld.x, state.hoverWorld.y);
      const rx = sp.radius * currentHexSize();
      const ry = rx * ISO_SCALE_Y;
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.fillStyle = sp.glowColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const pt of state.particles) {
    const sc = worldToScreen(pt.wx, pt.wy);
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(sc.x, sc.y - 6 * cam.zoom, pt.size * cam.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (const ft of state.floatingTexts) {
    const sc = worldToScreen(ft.wx, ft.wy);
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `800 ${Math.max(12, Math.round(14 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
    ctx.strokeText(ft.text, sc.x, sc.y - 12 * cam.zoom);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sc.x, sc.y - 12 * cam.zoom);
    ctx.restore();
  }
}

// =========================================================
// 9. LOBBY 3-FACTION PICKER & HUD RENDERING
// =========================================================
function renderLobbyPickers() {
  const sContainer = document.getElementById('stagePickerCards');
  sContainer.innerHTML = STAGES.map(st => {
    const active = lobby.stageId === st.id;
    const thumbUrl = st.thumbKey && SPRITE_DATA[st.thumbKey] ? SPRITE_DATA[st.thumbKey] : '';
    return `
      <button data-sid="${st.id}" class="pick-stage text-left rounded-2xl p-2 border-2 transition overflow-hidden flex flex-col gap-1 ${
        active ? 'border-purple-400 bg-purple-500/25 shadow-lg' : 'border-white/15 bg-slate-900/60 hover:border-white/40'
      }">
        ${thumbUrl ? `<img src="${thumbUrl}" alt="${st.name}" class="w-full h-14 sm:h-16 object-cover rounded-xl border border-white/15" />` : ''}
        <div class="flex items-center justify-between gap-1">
          <span class="text-[11px] sm:text-xs font-extrabold text-white leading-tight truncate">${st.name}</span>
          <span class="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-slate-950/60 text-sky-200 shrink-0">${st.badge}</span>
        </div>
        <div class="text-[9px] sm:text-[10px] text-sky-100/80 leading-tight">${st.shortDesc}</div>
      </button>
    `;
  }).join('');

  sContainer.querySelectorAll('.pick-stage').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.capture();
      lobby.stageId = Number(btn.dataset.sid);
      initGame(false);
      renderLobbyPickers();
    });
  });

  const pContainer = document.getElementById('playerFactionCards');
  pContainer.innerHTML = ALL_FACTIONS.map(f => {
    const isMe = lobby.playerMasterId === f.masterId;
    return `
      <button data-mid="${f.masterId}" class="pick-player text-left rounded-2xl p-2.5 border-2 transition ${
        isMe ? 'border-amber-300 bg-amber-400/15 shadow-lg' : 'border-white/15 bg-slate-900/60 hover:border-white/40'
      }">
        <div class="flex items-center gap-2">
          <span class="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden shadow shrink-0 p-0.5" style="background:${f.color}; border:2px solid #fff;">
            <img src="${getKingSpriteUrl(f.key)}" alt="${f.name}" class="w-full h-full object-contain" />
          </span>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-white leading-tight truncate">${f.thaiName}</div>
            <div class="text-[10px] text-amber-200/95 leading-tight mt-0.5">${f.passiveShort}</div>
          </div>
        </div>
      </button>
    `;
  }).join('');

  pContainer.querySelectorAll('.pick-player').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.capture();
      const newId = Number(btn.dataset.mid);
      lobby.playerMasterId = newId;
      // Ensure AI list never contains player's kingdom and always has 2 distinct AIs
      lobby.aiMasterIds = lobby.aiMasterIds.filter(id => id !== newId);
      for (const f of ALL_FACTIONS) {
        if (lobby.aiMasterIds.length >= 2) break;
        if (f.masterId !== newId && !lobby.aiMasterIds.includes(f.masterId)) {
          lobby.aiMasterIds.push(f.masterId);
        }
      }
      initGame(false);
      renderLobbyPickers();
    });
  });

  const others = ALL_FACTIONS.filter(f => f.masterId !== lobby.playerMasterId);
  const aiContainer = document.getElementById('aiFactionCards');
  aiContainer.innerHTML = others.map(f => {
    const isPicked = lobby.aiMasterIds.includes(f.masterId);
    return `
      <button data-mid="${f.masterId}" class="pick-ai flex flex-col items-center rounded-2xl p-2 border-2 transition ${
        isPicked ? 'border-sky-400 bg-sky-400/20 shadow' : 'border-white/15 bg-slate-900/50 opacity-60 hover:opacity-90'
      }">
        <span class="w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden shadow p-0.5" style="background:${f.color}; border:1.5px solid #fff;">
          <img src="${getKingSpriteUrl(f.key)}" alt="${f.name}" class="w-full h-full object-contain" />
        </span>
        <span class="text-[11px] font-extrabold text-white mt-1 leading-tight">${f.thaiName}</span>
        <span class="text-[10px] font-bold ${isPicked ? 'text-emerald-300' : 'text-slate-400'}">${isPicked ? '✓ ลงสนาม' : '+ เลือก'}</span>
      </button>
    `;
  }).join('');

  aiContainer.querySelectorAll('.pick-ai').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.capture();
      const id = Number(btn.dataset.mid);
      if (!lobby.aiMasterIds.includes(id)) {
        // Swap oldest AI out so exactly 2 AIs are always active
        lobby.aiMasterIds = [lobby.aiMasterIds[1], id];
        initGame(false);
        renderLobbyPickers();
      }
    });
  });

  document.getElementById('aiCountBadge').textContent = `เลือกแล้ว ${lobby.aiMasterIds.length}/2`;

  const dContainer = document.getElementById('difficultyPickerCards');
  if (dContainer) {
    dContainer.innerHTML = DIFFICULTIES.map(d => {
      const active = lobby.difficultyId === d.id;
      const activeStyle = d.id === 'hard'
        ? 'border-rose-400 bg-rose-500/25 shadow-lg'
        : d.id === 'easy'
          ? 'border-emerald-400 bg-emerald-500/20 shadow-lg'
          : 'border-amber-300 bg-amber-400/20 shadow-lg';
      return `
        <button data-diff="${d.id}" class="pick-diff rounded-2xl p-2 border-2 transition flex flex-col items-center text-center ${
          active ? activeStyle : 'border-white/15 bg-slate-900/55 hover:border-white/40 opacity-75 hover:opacity-100'
        }">
          <span class="text-xs font-extrabold text-white leading-tight">${d.badge}</span>
          <span class="text-[9px] text-sky-100/80 mt-0.5 leading-tight">${d.desc}</span>
        </button>
      `;
    }).join('');

    dContainer.querySelectorAll('.pick-diff').forEach(btn => {
      btn.addEventListener('click', () => {
        AudioFX.unlock();
        AudioFX.click();
        lobby.difficultyId = btn.dataset.diff;
        initGame(false);
        renderLobbyPickers();
      });
    });
  }
}

function selectBuildType(id) {
  const count = getFactionTowerCountByType(state.playerFaction, id);
  if (count >= getMaxTowersForType(id)) {
    state.selectedBuildId = null;
    const owned = state.tiles
      .filter(t => t.owner === state.playerFaction && t.tower && !t.tower.isCastle && t.tower.typeId === id)
      .sort((a, b) => a.tower.level - b.tower.level);
    if (owned.length > 0) {
      const curIdx = owned.findIndex(t => t.key === state.selectedTileKey);
      const nextTile = owned[(curIdx + 1) % owned.length];
      state.selectedTileKey = nextTile.key;
      updateInspector();
    }
    updateHUD();
    return;
  }
  state.selectedBuildId = state.selectedBuildId === id ? null : id;
  if (state.selectedBuildId) { state.selectedTileKey = null; updateInspector(); }
  updateHUD();
}

function renderBuildDock() {
  const container = document.getElementById('buildButtonsContainer');
  const pf = state.factions[state.playerFaction];
  if (!pf) return;
  container.innerHTML = TOWER_TYPES.map(raw => {
    const t = getTowerSpecForFaction(raw.id, pf.key);
    const maxCap = getMaxTowersForType(t.id);
    return `
      <button data-tower="${t.id}" class="tower-btn relative flex flex-col items-center justify-center min-w-0 px-0.5 sm:px-1.5 py-1 rounded-xl border-2 border-white/15 bg-slate-900/80 text-white overflow-hidden">
        <span class="absolute top-0.5 left-1 text-[9px] font-bold text-slate-400 hidden sm:inline">${t.key}</span>
        <span class="tower-count absolute top-0.5 right-0.5 sm:right-1 text-[8px] sm:text-[10px] font-extrabold px-1 rounded bg-slate-950/85 text-sky-200 tabular-nums">0/${maxCap}</span>
        <img src="${getBldgSpriteUrl(pf.key, t.id)}" alt="${t.shortName}" class="w-8 h-8 sm:w-11 sm:h-11 object-contain drop-shadow mt-1 sm:mt-0" />
        <span class="text-[9px] sm:text-[11px] font-bold leading-tight truncate max-w-full">${t.shortName}</span>
        <span class="tower-cost text-[9px] sm:text-[11px] font-extrabold text-amber-300 tabular-nums leading-tight">${t.cost}🪙</span>
      </button>
    `;
  }).join('');

  container.querySelectorAll('.tower-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      selectBuildType(btn.dataset.tower);
    });
  });
}

function updateInspector() {
  const box = document.getElementById('towerInspector');
  if (!state.selectedTileKey) { box.classList.add('hidden'); return; }
  const tile = state.tileMap.get(state.selectedTileKey);
  if (!tile || !tile.tower || tile.owner !== state.playerFaction || tile.tower.isCastle) {
    box.classList.add('hidden'); return;
  }
  const f = state.factions[state.playerFaction];
  const spec = getTowerSpecForFaction(tile.tower.typeId, f.key);
  const upgCost = getTowerUpgradeCost(tile.tower, f.key);

  document.getElementById('inspImg').src = getBldgSpriteUrl(f.key, tile.tower.typeId);
  document.getElementById('inspName').textContent = `${spec ? spec.name : 'ป้อม'} Lv.${tile.tower.level}/${MAX_TOWER_LEVEL}`;
  if (spec && spec.incomeBonus) {
    document.getElementById('inspStats').textContent = `HP ${Math.ceil(tile.tower.hp)}/${tile.tower.maxHp} • +${spec.incomeBonus * tile.tower.level}🪙/s`;
  } else if (spec && spec.isDefense) {
    const effDmg = Math.round(spec.dmg * f.dmgMult * (1 + (tile.tower.level - 1) * 0.35));
    document.getElementById('inspStats').textContent = `HP ${Math.ceil(tile.tower.hp)}/${tile.tower.maxHp} • ยิง ${effDmg} • ${spec.desc}`;
  } else {
    document.getElementById('inspStats').textContent = `HP ${Math.ceil(tile.tower.hp)}/${tile.tower.maxHp} • ${spec ? spec.desc : ''}`;
  }

  const upgBtn = document.getElementById('upgradeTowerBtn');
  if (tile.tower.buildTimer > 0) {
    upgBtn.textContent = `กำลังสร้าง (${tile.tower.buildTimer.toFixed(1)}s)`;
    upgBtn.disabled = true;
  } else if (tile.tower.upgradeTimer > 0) {
    upgBtn.textContent = `กำลังอัปเกรด (${tile.tower.upgradeTimer.toFixed(1)}s)`;
    upgBtn.disabled = true;
  } else if (tile.tower.level >= MAX_TOWER_LEVEL) {
    upgBtn.textContent = 'MAX LV';
    upgBtn.disabled = true;
  } else {
    upgBtn.textContent = `อัปเกรด (${upgCost}🪙)`;
    upgBtn.disabled = f.gold < upgCost;
  }
  document.getElementById('heroPanel').classList.add('hidden');
  box.classList.remove('hidden');
}

function openHeroPanel(heroIdx) {
  if (typeof heroIdx === 'number') state.selectedHeroIdx = heroIdx;
  state.selectedTileKey = null;
  document.getElementById('towerInspector').classList.add('hidden');
  document.getElementById('heroPanel').classList.remove('hidden');
  updateHeroPanel();
}

function closeHeroPanel() {
  document.getElementById('heroPanel').classList.add('hidden');
}

function updateHeroPanel() {
  const pf = state.factions[state.playerFaction];
  if (!pf || !pf.heroes) return;

  // Sync both left-side Hero quick buttons
  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const hSlot = pf.heroes[hIdx];
    const stats = getHeroStats(pf, hSlot.level, hIdx);
    const heroUnit = getFactionHeroUnit(state.playerFaction, hIdx);
    const heroUrl = getHeroSpriteUrl(pf.key, hIdx);
    const icon = hIdx === 1 ? '⭐' : '👑';

    const qImg = document.getElementById(`heroQuickImg${hIdx}`);
    const qBadge = document.getElementById(`heroQuickBadge${hIdx}`);
    if (qImg && qImg.dataset.fk !== `${pf.key}_${hIdx}`) {
      qImg.src = heroUrl;
      qImg.dataset.fk = `${pf.key}_${hIdx}`;
    }
    if (qBadge) {
      if (!hSlot.unlocked) {
        qBadge.textContent = `${icon} ${stats.spec.summonCost}🪙`;
        qBadge.className = `text-[9px] sm:text-[10px] font-extrabold ${hIdx === 1 ? 'text-sky-300' : 'text-amber-300'} leading-tight whitespace-nowrap`;
      } else if (hSlot.alive && heroUnit) {
        qBadge.textContent = `${icon} Lv.${hSlot.level}`;
        qBadge.className = 'text-[9px] sm:text-[10px] font-extrabold text-emerald-300 leading-tight whitespace-nowrap';
      } else {
        const rCost = getHeroRespawnCost(pf.key, hSlot.level, hIdx);
        qBadge.textContent = `💀 ${rCost}🪙`;
        qBadge.className = 'text-[9px] sm:text-[10px] font-extrabold text-rose-300 leading-tight whitespace-nowrap';
      }
    }
  }

  const panel = document.getElementById('heroPanel');
  if (!panel || panel.classList.contains('hidden')) return;

  const selIdx = state.selectedHeroIdx === 1 ? 1 : 0;
  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const tab = document.getElementById(`heroTab${hIdx}`);
    if (!tab) continue;
    const sp = getHeroSpec(pf.key, hIdx);
    const icon = hIdx === 1 ? '⭐' : '👑';
    tab.textContent = `${icon} ${sp.shortName}`;
    if (hIdx === selIdx) {
      tab.className = hIdx === 1
        ? 'flex-1 text-[10px] sm:text-xs font-extrabold px-2 py-1 rounded-lg border border-sky-300/80 bg-sky-400/20 text-sky-200 transition truncate'
        : 'flex-1 text-[10px] sm:text-xs font-extrabold px-2 py-1 rounded-lg border border-amber-300/80 bg-amber-400/20 text-amber-200 transition truncate';
    } else {
      tab.className = 'flex-1 text-[10px] sm:text-xs font-extrabold px-2 py-1 rounded-lg border border-white/15 bg-slate-900/70 text-slate-300 hover:text-white transition truncate';
    }
  }

  const hSlot = pf.heroes[selIdx];
  const stats = getHeroStats(pf, hSlot.level, selIdx);
  const heroUnit = getFactionHeroUnit(state.playerFaction, selIdx);
  const heroUrl = getHeroSpriteUrl(pf.key, selIdx);

  document.getElementById('heroPanelImg').src = heroUrl;
  document.getElementById('heroPanelName').textContent = stats.spec.name;
  document.getElementById('heroPanelLevel').textContent = `Lv.${hSlot.level}/${MAX_HERO_LEVEL}`;
  const hpText = heroUnit ? `${Math.ceil(heroUnit.hp)}/${heroUnit.maxHp}` : `${stats.maxHp}`;
  document.getElementById('heroPanelStats').textContent = `HP ${hpText} • ATK ${stats.dmg} • ${hSlot.alive ? '🟢 ในสนามรบ' : (hSlot.unlocked ? '🔴 รอซื้อเกิดใหม่' : '⚪ ยังไม่ได้อัญเชิญ')}`;
  document.getElementById('heroPanelDesc').textContent = stats.spec.desc;

  const summonBtn = document.getElementById('heroSummonBtn');
  if (!hSlot.unlocked) {
    summonBtn.textContent = `ซื้อฮีโร่ (${stats.spec.summonCost}🪙)`;
    summonBtn.disabled = pf.gold < stats.spec.summonCost || !getFactionCastleTile(state.playerFaction);
  } else if (!hSlot.alive) {
    const rCost = getHeroRespawnCost(pf.key, hSlot.level, selIdx);
    summonBtn.textContent = `เกิดใหม่ที่ฐาน (${rCost}🪙)`;
    summonBtn.disabled = pf.gold < rCost || !getFactionCastleTile(state.playerFaction);
  } else {
    summonBtn.textContent = 'ไปหาฮีโร่ 🎯';
    summonBtn.disabled = false;
  }

  const upgBtn = document.getElementById('heroUpgradeBtn');
  if (!hSlot.unlocked) {
    upgBtn.textContent = 'ซื้อฮีโร่ก่อนอัปเกรด';
    upgBtn.disabled = true;
  } else if (hSlot.level >= MAX_HERO_LEVEL) {
    upgBtn.textContent = `MAX Lv.${MAX_HERO_LEVEL}`;
    upgBtn.disabled = true;
  } else {
    const uCost = getHeroUpgradeCost(hSlot.level);
    upgBtn.textContent = `อัป Lv.${hSlot.level + 1} (${uCost}🪙)`;
    upgBtn.disabled = pf.gold < uCost;
  }
}

function updateSpellUI() {
  const pf = state.factions[state.playerFaction];
  if (!pf) return;
  const sp = getSpellSpec(pf.key);
  const btn = document.getElementById('spellQuickBtn');
  const iconEl = document.getElementById('spellQuickIcon');
  const nameEl = document.getElementById('spellQuickName');
  const badgeEl = document.getElementById('spellQuickBadge');
  const banner = document.getElementById('spellTargetBanner');
  const targetText = document.getElementById('spellTargetText');

  if (iconEl) iconEl.textContent = sp.icon;
  if (nameEl) nameEl.textContent = sp.shortName;

  const cd = pf.spellCooldown || 0;
  const canAfford = pf.gold >= sp.cost;
  if ((cd > 0 || !canAfford) && state.spellTargeting) {
    state.spellTargeting = false;
  }

  if (btn) {
    btn.title = `${sp.icon} ${sp.name} (${sp.cost}🪙 • คูลดาวน์ ${sp.cooldown}s) — ${sp.desc} (Q)`;
    btn.disabled = cd > 0 || !canAfford;
    btn.classList.toggle('ring-2', state.spellTargeting);
    btn.classList.toggle('ring-purple-300', state.spellTargeting);
    btn.classList.toggle('bg-purple-900/80', state.spellTargeting);
  }
  if (badgeEl) {
    if (cd > 0) {
      badgeEl.textContent = `⏳ ${Math.ceil(cd)}s`;
      badgeEl.className = 'text-[9px] sm:text-[10px] font-extrabold text-sky-300 leading-tight whitespace-nowrap';
    } else if (state.spellTargeting) {
      badgeEl.textContent = '🎯 เลือกจุด';
      badgeEl.className = 'text-[9px] sm:text-[10px] font-extrabold text-purple-200 leading-tight whitespace-nowrap';
    } else {
      badgeEl.textContent = `${sp.cost}🪙`;
      badgeEl.className = `text-[9px] sm:text-[10px] font-extrabold ${canAfford ? 'text-amber-300' : 'text-rose-300'} leading-tight whitespace-nowrap`;
    }
  }
  if (banner) {
    banner.classList.toggle('hidden', !state.spellTargeting);
    if (targetText && state.spellTargeting) {
      targetText.textContent = `${sp.icon} แตะบนแผนที่เพื่อร่าย "${sp.name}" (${sp.cost}🪙)`;
    }
  }
}

function updateHUD() {
  const pf = state.factions[state.playerFaction];
  if (!pf) return;
  updateSpellUI();
  document.getElementById('yearDisplay').textContent = Math.floor(state.year);
  document.getElementById('goldDisplay').textContent = Math.floor(pf.gold);
  document.getElementById('incomeDisplay').textContent = `+${pf.income.toFixed(1)}/s`;

  const sorted = [...state.factions].sort((a, b) => b.percent - a.percent);
  document.getElementById('leaderboardList').innerHTML = sorted.map(f => {
    const isMe = f.id === state.playerFaction;
    return `
      <div class="hud-panel rounded-xl px-2 py-1 flex items-center gap-1.5 min-w-0 ${f.alive ? '' : 'opacity-45'} ${isMe ? 'border-amber-300/70' : ''}">
        <div class="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center overflow-hidden shrink-0 p-0.5" style="background:${f.color}; border:1.5px solid #fff;">
          <img src="${getKingSpriteUrl(f.key)}" alt="${f.name}" class="w-full h-full object-contain" />
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between text-[10px] sm:text-xs font-extrabold leading-tight">
            <span class="truncate ${isMe ? 'text-amber-300' : 'text-white'}">${f.name}${isMe ? '★' : ''}</span>
            <span class="ml-1 tabular-nums text-white">${f.percent}%</span>
          </div>
          <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
            <div class="h-full rounded-full transition-all duration-300" style="width:${Math.min(100, f.percent)}%; background:${f.barColor};"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('.tower-btn').forEach(btn => {
    const id = btn.dataset.tower;
    const spec = getTowerSpecForFaction(id, pf.key);
    const maxCap = getMaxTowersForType(id);
    const count = getFactionTowerCountByType(state.playerFaction, id);
    const isMaxed = count >= maxCap;

    if (isMaxed && state.selectedBuildId === id) state.selectedBuildId = null;
    btn.classList.toggle('selected', state.selectedBuildId === id);

    const countEl = btn.querySelector('.tower-count');
    if (countEl) {
      countEl.textContent = `${count}/${maxCap}`;
      countEl.className = `tower-count absolute top-0.5 right-0.5 sm:right-1 text-[8px] sm:text-[10px] font-extrabold px-1 rounded bg-slate-950/85 tabular-nums ${isMaxed ? 'text-amber-300' : 'text-sky-200'}`;
    }

    const costEl = btn.querySelector('.tower-cost');
    if (costEl && spec) {
      if (isMaxed) {
        costEl.textContent = 'อัปเกรด▲';
        costEl.className = 'tower-cost text-[9px] sm:text-[11px] font-extrabold text-emerald-300 whitespace-nowrap leading-tight';
      } else {
        costEl.textContent = `${spec.cost}🪙`;
        costEl.className = 'tower-cost text-[9px] sm:text-[11px] font-extrabold text-amber-300 tabular-nums leading-tight';
      }
    }

    if (spec) btn.style.opacity = isMaxed ? '0.92' : (pf.gold >= spec.cost ? '1' : '0.5');
  });

  if (state.selectedTileKey) updateInspector();
  updateHeroPanel();
}

// =========================================================
// 10. PAN / PINCH-ZOOM / TAP INPUTS
// =========================================================
function getTileAtScreen(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const w = screenToWorld(clientX - rect.left, clientY - rect.top);
  const ax = worldToAxial(w.x, w.y);
  return state.tileMap.get(tileKey(ax.q, ax.r)) || null;
}

const activePointers = new Map();
let isDragging = false;
let dragMoved = false;
let dragStartX = 0, dragStartY = 0;
let camStartX = 0, camStartY = 0;
let lastPinchDist = 0;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 1) {
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    camStartX = cam.x;
    camStartY = cam.y;
  } else if (activePointers.size === 2) {
    isDragging = false;
    dragMoved = true;
    const pts = [...activePointers.values()];
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (lastPinchDist > 0) {
      cam.zoom *= dist / lastPinchDist;
      clampCamera();
    }
    lastPinchDist = dist;
    return;
  }

  if (isDragging) {
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.hypot(dx, dy) > 8) {
      dragMoved = true;
      canvas.classList.add('dragging');
    }
    if (dragMoved) {
      cam.x = camStartX - dx / cam.zoom;
      cam.y = camStartY - dy / cam.zoom;
      clampCamera();
    }
    return;
  }

  const rect = canvas.getBoundingClientRect();
  state.hoverWorld = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  const t = getTileAtScreen(e.clientX, e.clientY);
  state.hoverTileKey = t ? t.key : null;
});

function endPointer(e) {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) lastPinchDist = 0;

  if (isDragging && !dragMoved && activePointers.size === 0) {
    handleTapTile(e.clientX, e.clientY);
  }
  if (activePointers.size === 0) {
    isDragging = false;
    canvas.classList.remove('dragging');
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.12 : 0.89;
  cam.zoom *= factor;
  clampCamera();
}, { passive: false });

function handleTapTile(clientX, clientY) {
  if (!state.started || state.paused || state.gameOver) return;
  AudioFX.unlock();

  if (state.spellTargeting) {
    const rect = canvas.getBoundingClientRect();
    const w = screenToWorld(clientX - rect.left, clientY - rect.top);
    const ok = castClanSpell(state.playerFaction, w.x, w.y);
    if (!ok) AudioFX.error();
    state.spellTargeting = false;
    updateSpellUI();
    updateHUD();
    return;
  }

  const tile = getTileAtScreen(clientX, clientY);
  if (!tile) { state.selectedTileKey = null; updateInspector(); closeHeroPanel(); return; }

  if (tile.owner === state.playerFaction && tile.tower && tile.tower.isCastle) {
    AudioFX.click();
    openHeroPanel();
    return;
  }

  if (tile.owner === state.playerFaction && tile.tower && !tile.tower.isCastle) {
    state.selectedTileKey = tile.key;
    updateInspector();
    return;
  }

  if (state.selectedBuildId) {
    if (tile.owner === state.playerFaction && !tile.tower && !tile.isVoid) {
      const maxCap = getMaxTowersForType(state.selectedBuildId);
      if (getFactionTowerCountByType(state.playerFaction, state.selectedBuildId) >= maxCap) {
        AudioFX.error();
        addFloatingText(tile.wx, tile.wy - 0.3, `ครบ ${maxCap} หลังแล้ว! แตะฐานเพื่ออัปเกรด`, '#fbbf24');
        state.selectedBuildId = null;
      } else {
        const ok = buildTower(tile, state.playerFaction, state.selectedBuildId);
        if (!ok) {
          AudioFX.error();
          addFloatingText(tile.wx, tile.wy - 0.3, 'ทรัพยากรไม่พอ!', '#fb7185');
        } else if (getFactionTowerCountByType(state.playerFaction, state.selectedBuildId) >= maxCap) {
          state.selectedBuildId = null;
        }
      }
    } else {
      AudioFX.error();
      addFloatingText(tile.wx, tile.wy - 0.3, tile.isVoid ? 'The Void ยังปิดอยู่' : 'วางได้เฉพาะพื้นที่ฝ่ายเรา', '#fb7185');
    }
    state.selectedTileKey = null;
    updateInspector();
    closeHeroPanel();
    updateHUD();
  }
}

// Hero Panel & Quick Button actions (Hero 1 & Hero 2)
[0, 1].forEach(hIdx => {
  const btn = document.getElementById(`heroQuickBtn${hIdx}`);
  if (btn) {
    btn.addEventListener('click', () => {
      if (!state.started || state.gameOver) return;
      AudioFX.unlock();
      AudioFX.click();
      const panel = document.getElementById('heroPanel');
      if (!panel.classList.contains('hidden') && state.selectedHeroIdx === hIdx) closeHeroPanel();
      else openHeroPanel(hIdx);
    });
  }
  const tab = document.getElementById(`heroTab${hIdx}`);
  if (tab) {
    tab.addEventListener('click', () => {
      if (!state.started || state.gameOver) return;
      AudioFX.unlock();
      AudioFX.click();
      state.selectedHeroIdx = hIdx;
      updateHeroPanel();
    });
  }
});
document.getElementById('heroSummonBtn').addEventListener('click', () => {
  if (!state.started || state.paused || state.gameOver) return;
  AudioFX.unlock();
  const pf = state.factions[state.playerFaction];
  if (!pf || !pf.heroes) return;
  const selIdx = state.selectedHeroIdx === 1 ? 1 : 0;
  const hSlot = pf.heroes[selIdx];
  if (hSlot && hSlot.alive) {
    const hu = getFactionHeroUnit(state.playerFaction, selIdx);
    if (hu) {
      AudioFX.click();
      cam.x = hu.wx * BASE_HEX_SIZE;
      cam.y = hu.wy * BASE_HEX_SIZE * ISO_SCALE_Y;
      clampCamera();
    }
    return;
  }
  if (!buyOrRespawnHero(state.playerFaction, selIdx)) AudioFX.error();
  updateHUD();
});
document.getElementById('heroUpgradeBtn').addEventListener('click', () => {
  if (!state.started || state.paused || state.gameOver) return;
  AudioFX.unlock();
  const selIdx = state.selectedHeroIdx === 1 ? 1 : 0;
  if (!upgradeHero(state.playerFaction, selIdx)) AudioFX.error();
  updateHUD();
});
document.getElementById('closeHeroBtn').addEventListener('click', () => {
  AudioFX.click();
  closeHeroPanel();
});

function toggleSpellTargeting() {
  if (!state.started || state.paused || state.gameOver) return;
  const pf = state.factions[state.playerFaction];
  if (!pf || !pf.alive) return;
  const sp = getSpellSpec(pf.key);
  if ((pf.spellCooldown || 0) > 0 || pf.gold < sp.cost) {
    AudioFX.error();
    return;
  }
  state.spellTargeting = !state.spellTargeting;
  if (state.spellTargeting) {
    state.selectedBuildId = null;
    state.selectedTileKey = null;
    updateInspector();
    closeHeroPanel();
  }
  AudioFX.click();
  updateHUD();
}
document.getElementById('spellQuickBtn').addEventListener('click', () => {
  AudioFX.unlock();
  toggleSpellTargeting();
});
document.getElementById('cancelSpellBtn').addEventListener('click', () => {
  AudioFX.click();
  state.spellTargeting = false;
  updateSpellUI();
});

// Camera buttons
document.getElementById('zoomInBtn').addEventListener('click', () => { AudioFX.unlock(); AudioFX.click(); cam.zoom *= 1.18; clampCamera(); });
document.getElementById('zoomOutBtn').addEventListener('click', () => { AudioFX.unlock(); AudioFX.click(); cam.zoom *= 0.85; clampCamera(); });
document.getElementById('centerCamBtn').addEventListener('click', () => { AudioFX.unlock(); AudioFX.click(); centerOnPlayerCastle(false); });

// Inspector actions
document.getElementById('upgradeTowerBtn').addEventListener('click', () => {
  if (!state.selectedTileKey) return;
  const tile = state.tileMap.get(state.selectedTileKey);
  if (!upgradeTower(tile, state.playerFaction)) AudioFX.error();
  updateHUD();
});
document.getElementById('sellTowerBtn').addEventListener('click', () => {
  if (!state.selectedTileKey) return;
  sellTower(state.tileMap.get(state.selectedTileKey), state.playerFaction);
  updateHUD();
});
document.getElementById('closeInspBtn').addEventListener('click', () => {
  AudioFX.click();
  state.selectedTileKey = null; updateInspector();
});

function returnToMainMenu() {
  AudioFX.unlock();
  AudioFX.menu();
  AudioFX.stopBGM();
  state.spellTargeting = false;
  closeHeroPanel();
  document.getElementById('gameOverModal').classList.add('hidden');
  document.getElementById('startModal').classList.remove('hidden');
  initGame(false);
  renderLobbyPickers();
}

function startCurrentBGM() {
  const pf = state.factions[state.playerFaction];
  AudioFX.startFactionBGM(pf ? pf.key : 'earth', state.stageId);
}

// Top HUD buttons
document.getElementById('menuBtn').addEventListener('click', returnToMainMenu);

document.getElementById('pauseBtn').addEventListener('click', () => {
  if (!state.started || state.gameOver) return;
  AudioFX.unlock();
  AudioFX.click();
  state.paused = !state.paused;
  document.getElementById('pauseBtn').textContent = state.paused ? '▶' : '⏸';
  if (state.paused) AudioFX.stopBGM();
  else startCurrentBGM();
});
document.getElementById('speedBtn').addEventListener('click', () => {
  AudioFX.unlock();
  AudioFX.click();
  const idx = SPEED_STEPS.indexOf(state.speed);
  state.speed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
  document.getElementById('speedBtn').textContent = `${state.speed}x`;
});
document.getElementById('muteBtn').addEventListener('click', () => {
  AudioFX.unlock();
  AudioFX.setMuted(!AudioFX.muted);
  document.getElementById('muteBtn').textContent = AudioFX.muted ? '🔇' : '🔊';
  if (!AudioFX.muted && state.started && !state.paused && !state.gameOver) {
    startCurrentBGM();
  }
});
document.getElementById('restartBtn').addEventListener('click', () => {
  AudioFX.unlock();
  AudioFX.startBattle();
  initGame(true);
  startCurrentBGM();
});
document.getElementById('startGameBtn').addEventListener('click', () => {
  AudioFX.unlock();
  AudioFX.startBattle();
  document.getElementById('startModal').classList.add('hidden');
  state.started = true;
  startCurrentBGM();
});
document.getElementById('playAgainBtn').addEventListener('click', () => {
  AudioFX.unlock();
  AudioFX.startBattle();
  initGame(true);
  startCurrentBGM();
});
document.getElementById('changeFactionBtn').addEventListener('click', returnToMainMenu);

window.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '6') {
    const idx = Number(e.key) - 1;
    if (TOWER_TYPES[idx]) {
      state.spellTargeting = false;
      selectBuildType(TOWER_TYPES[idx].id);
    }
  } else if (e.key === 'Escape') {
    state.spellTargeting = false; state.selectedBuildId = null; state.selectedTileKey = null; updateInspector(); closeHeroPanel(); updateHUD();
  } else if (e.key.toLowerCase() === 'q') {
    AudioFX.unlock();
    toggleSpellTargeting();
  } else if (e.key.toLowerCase() === 'h' || e.key.toLowerCase() === 'j') {
    if (state.started && !state.gameOver) {
      const hIdx = e.key.toLowerCase() === 'j' ? 1 : 0;
      AudioFX.unlock(); AudioFX.click();
      const panel = document.getElementById('heroPanel');
      if (!panel.classList.contains('hidden') && state.selectedHeroIdx === hIdx) closeHeroPanel();
      else openHeroPanel(hIdx);
    }
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (state.started && !state.gameOver) {
      AudioFX.click();
      state.paused = !state.paused;
      document.getElementById('pauseBtn').textContent = state.paused ? '▶' : '⏸';
      if (state.paused) AudioFX.stopBGM();
      else startCurrentBGM();
    }
  } else if (e.key.toLowerCase() === 'f') {
    AudioFX.click();
    const idx = SPEED_STEPS.indexOf(state.speed);
    state.speed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    document.getElementById('speedBtn').textContent = `${state.speed}x`;
  } else if (e.key.toLowerCase() === 'm') {
    AudioFX.unlock();
    AudioFX.setMuted(!AudioFX.muted);
    document.getElementById('muteBtn').textContent = AudioFX.muted ? '🔇' : '🔊';
  } else if (e.key.toLowerCase() === 'c') {
    centerOnPlayerCastle(false);
  } else if (e.key === '+' || e.key === '=') {
    cam.zoom *= 1.15; clampCamera();
  } else if (e.key === '-') {
    cam.zoom *= 0.87; clampCamera();
  }
});

// =========================================================
// 11. MAIN GAME LOOP
// =========================================================
let rafId = null;
function loop(ts) {
  if (!state.lastTime) state.lastTime = ts;
  const dt = Math.min(0.05, (ts - state.lastTime) / 1000);
  state.lastTime = ts;
  updateSimulation(dt);
  render();
  rafId = requestAnimationFrame(loop);
}

window.addEventListener('resize', () => { resizeCanvas(); render(); });

window.onload = () => {
  if (rafId) cancelAnimationFrame(rafId);
  resizeCanvas();
  initGame(false);
  renderLobbyPickers();
  rafId = requestAnimationFrame(loop);
};
