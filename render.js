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

function drawMapBackground() {
  const bg = getMapSprite(`bg_stage${state.stageId || 1}`);
  if (!bg) return;
  const coverSize = Math.max(width, height) * 1.24;
  const maxShift = (coverSize - Math.max(width, height)) * 0.45;
  const px = Math.max(-maxShift, Math.min(maxShift, -cam.x * 0.08));
  const py = Math.max(-maxShift, Math.min(maxShift, -cam.y * 0.08));
  const dx = (width - coverSize) / 2 + px;
  const dy = (height - coverSize) / 2 + py;

  ctx.save();
  ctx.drawImage(bg, dx, dy, coverSize, coverSize);
  // Subtle atmospheric darkening/vignette so foreground hex tiles and HUD pop cleanly
  const isBrightSky = state.stageId === 2;
  const grad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.18, width / 2, height / 2, Math.max(width, height) * 0.78);
  grad.addColorStop(0, isBrightSky ? 'rgba(10, 28, 64, 0.24)' : 'rgba(5, 10, 26, 0.12)');
  grad.addColorStop(1, isBrightSky ? 'rgba(6, 18, 46, 0.50)' : 'rgba(4, 8, 22, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  if ((state.bloodMoonTier || 0) > 0) {
    ctx.fillStyle = `rgba(127, 29, 29, ${Math.min(0.32, 0.14 + state.bloodMoonTier * 0.04)})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

function drawEnergyRings() {
  const center = worldToScreen(0, 0);
  const hs = currentHexSize();
  const rx = hs * (MAP_RADIUS * 1.85 + 1.4);
  const ry = rx * ISO_SCALE_Y;
  const ringRGB = state.stageId === 3
    ? '251, 146, 60'
    : state.stageId === 4
      ? '45, 212, 191'
      : state.stageId === 1
        ? '167, 139, 250'
        : '56, 189, 248';
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const pulse = Math.sin(state.ringPhase + i * 1.4) * 4 * cam.zoom;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 8 * cam.zoom, rx + i * 22 * cam.zoom + pulse, ry + i * 14 * cam.zoom + pulse * 0.6, 0, 0, Math.PI * 2);
    ctx.strokeStyle = i === 0 ? `rgba(${ringRGB}, 0.55)` : i === 1 ? `rgba(${ringRGB}, 0.28)` : `rgba(${ringRGB}, 0.14)`;
    ctx.lineWidth = (i === 0 ? 4 : 2.5) * cam.zoom;
    ctx.stroke();
  }
  ctx.restore();
}

let TILE_PATTERNS = null;
function makeTilePattern(drawFn) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  drawFn(g, 96, 96);
  return ctx.createPattern(c, 'repeat');
}

function getTilePatterns() {
  if (TILE_PATTERNS) return TILE_PATTERNS;
  TILE_PATTERNS = {
    earth: makeTilePattern((g, w, h) => {
      // Lush emerald grass blades, moss patches & sunlit clover dots
      g.fillStyle = 'rgba(20, 83, 45, 0.22)';
      for (let i = 0; i < 18; i++) {
        const x = (i * 29) % w, y = (i * 43) % h;
        g.beginPath(); g.ellipse(x, y, 7, 3.5, 0.2, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = 'rgba(187, 247, 208, 0.42)';
      g.lineWidth = 1.2;
      for (let i = 0; i < 28; i++) {
        const x = (i * 19 + 7) % w, y = (i * 31 + 11) % h;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 5); g.moveTo(x, y); g.lineTo(x + 2, y - 4); g.stroke();
      }
    }),
    fire: makeTilePattern((g, w, h) => {
      // Cracked obsidian basalt with glowing orange ember veins
      g.strokeStyle = 'rgba(255, 190, 92, 0.38)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(0, 24); g.lineTo(28, 36); g.lineTo(54, 18); g.lineTo(96, 24);
      g.moveTo(28, 36); g.lineTo(42, 72); g.lineTo(14, 96);
      g.moveTo(54, 18); g.lineTo(74, 62); g.lineTo(96, 78);
      g.stroke();
      g.fillStyle = 'rgba(69, 10, 10, 0.25)';
      for (let i = 0; i < 14; i++) {
        g.fillRect((i * 37) % w, (i * 23) % h, 6, 4);
      }
    }),
    water: makeTilePattern((g, w, h) => {
      // Shimmering frost crystal facets & glacial ice sheen
      g.strokeStyle = 'rgba(224, 242, 254, 0.45)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(8, 12); g.lineTo(38, 28); g.lineTo(20, 58); g.closePath();
      g.moveTo(52, 8); g.lineTo(86, 32); g.lineTo(64, 66); g.closePath();
      g.moveTo(16, 72); g.lineTo(48, 88); g.lineTo(76, 74);
      g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.16)';
      g.beginPath(); g.moveTo(8, 12); g.lineTo(38, 28); g.lineTo(20, 58); g.closePath(); g.fill();
    }),
    wind: makeTilePattern((g, w, h) => {
      // Polished sky-marble flagstones & airy golden wind swirls
      g.strokeStyle = 'rgba(255, 255, 255, 0.40)';
      g.lineWidth = 1.2;
      for (let y = 16; y < h; y += 32) {
        g.beginPath();
        g.moveTo(0, y); g.bezierCurveTo(32, y - 8, 64, y + 8, w, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(254, 240, 138, 0.20)';
      for (let i = 0; i < 12; i++) {
        g.beginPath(); g.arc((i * 41 + 9) % w, (i * 29 + 5) % h, 2, 0, Math.PI * 2); g.fill();
      }
    }),
    neutral: makeTilePattern((g, w, h) => {
      // Weathered stone slate blocks & subtle grain
      g.strokeStyle = 'rgba(15, 23, 42, 0.24)';
      g.lineWidth = 1.2;
      g.strokeRect(2, 2, 44, 28); g.strokeRect(48, 2, 46, 28);
      g.strokeRect(22, 32, 48, 28); g.strokeRect(0, 62, 40, 32); g.strokeRect(42, 62, 52, 32);
      g.fillStyle = 'rgba(255, 255, 255, 0.10)';
      for (let i = 0; i < 18; i++) g.fillRect((i * 23) % w, (i * 37) % h, 2, 2);
    }),
    void: makeTilePattern((g, w, h) => {
      // Arcane void swirls & glowing violet stardust
      g.strokeStyle = 'rgba(192, 132, 252, 0.30)';
      g.lineWidth = 1.3;
      g.beginPath(); g.arc(48, 48, 28, 0, Math.PI * 1.4); g.stroke();
      g.beginPath(); g.arc(20, 20, 14, 1, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(233, 213, 255, 0.55)';
      for (let i = 0; i < 16; i++) {
        g.beginPath(); g.arc((i * 31 + 5) % w, (i * 19 + 13) % h, 1.3, 0, Math.PI * 2); g.fill();
      }
    }),
    citadel: makeTilePattern((g, w, h) => {
      // Ornate golden temple tiles
      g.strokeStyle = 'rgba(255, 251, 235, 0.38)';
      g.lineWidth = 1.2;
      for (let i = 0; i < w; i += 24) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 24, 24); g.lineTo(i, 48); g.lineTo(i + 24, 72); g.lineTo(i, 96); g.stroke();
      }
      g.fillStyle = 'rgba(180, 83, 9, 0.16)';
      g.fillRect(0, 22, w, 2); g.fillRect(0, 70, w, 2);
    }),
    volcanic: makeTilePattern((g, w, h) => {
      // Charred basalt cracks with molten lava glow
      g.strokeStyle = 'rgba(251, 146, 60, 0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, 18); g.lineTo(34, 44); g.lineTo(72, 28); g.lineTo(96, 52);
      g.moveTo(34, 44); g.lineTo(22, 96); g.moveTo(72, 28); g.lineTo(66, 96);
      g.stroke();
      g.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let i = 0; i < 16; i++) g.fillRect((i * 29) % w, (i * 41) % h, 5, 4);
    }),
    oasis: makeTilePattern((g, w, h) => {
      // Shimmering turquoise crystal water caustics
      g.strokeStyle = 'rgba(204, 251, 241, 0.45)';
      g.lineWidth = 1.3;
      for (let i = 0; i < 6; i++) {
        const x = (i * 34 + 12) % w, y = (i * 27 + 14) % h;
        g.beginPath(); g.ellipse(x, y, 14, 7, 0.3, 0, Math.PI * 2); g.stroke();
      }
    }),
    bridge: makeTilePattern((g, w, h) => {
      // Hewn stone bridge masonry blocks
      g.strokeStyle = 'rgba(41, 37, 36, 0.30)';
      g.lineWidth = 1.4;
      for (let y = 0; y < h; y += 24) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        const off = (y / 24) % 2 === 0 ? 0 : 16;
        for (let x = off; x < w; x += 32) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke();
        }
      }
    })
  };
  return TILE_PATTERNS;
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
  let texKey = 'neutral';
  if (t.isVoid) {
    topColor = '#251742'; sideColor = '#120a24'; strokeColor = 'rgba(167, 139, 250, 0.45)';
    texKey = 'void';
  } else if (t.owner >= 0 && state.factions[t.owner]) {
    const f = state.factions[t.owner];
    topColor = f.color; sideColor = f.colorSide; strokeColor = 'rgba(255,255,255,0.32)';
    texKey = f.key;
  } else if (t.isCitadel) {
    topColor = '#f4c762'; sideColor = '#a6721e'; strokeColor = 'rgba(255, 248, 200, 0.65)';
    texKey = 'citadel';
  } else if (t.isOasis) {
    topColor = '#2dd4bf'; sideColor = '#0f766e'; strokeColor = 'rgba(167, 243, 208, 0.55)';
    texKey = 'oasis';
  } else if (t.isVolcanic) {
    topColor = '#6b4c47'; sideColor = '#3b2421'; strokeColor = 'rgba(251, 146, 60, 0.48)';
    texKey = 'volcanic';
  } else if (t.isBridge) {
    topColor = '#b8b2a6'; sideColor = '#6b655c'; strokeColor = 'rgba(255, 255, 255, 0.42)';
    texKey = 'bridge';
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

  // Subtle side shading for 3D sculpted block depth
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[2].x, pts[2].y + depth); ctx.lineTo(pts[1].x, pts[1].y + depth);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  // Apply world-locked procedural ground texture inside hex
  const patterns = getTilePatterns();
  const pat = patterns[texKey];
  if (pat) {
    ctx.save();
    ctx.clip();
    ctx.translate(width / 2 - cam.x * cam.zoom, height / 2 - cam.y * cam.zoom);
    ctx.scale(cam.zoom, cam.zoom * ISO_SCALE_Y);
    ctx.fillStyle = pat;
    const invX = (sc.x - (width / 2 - cam.x * cam.zoom)) / cam.zoom;
    const invY = (cy - (height / 2 - cam.y * cam.zoom)) / (cam.zoom * ISO_SCALE_Y);
    ctx.fillRect(invX - BASE_HEX_SIZE * 1.2, invY - BASE_HEX_SIZE * 1.2, BASE_HEX_SIZE * 2.4, BASE_HEX_SIZE * 2.4);
    ctx.restore();
  }

  // Crisp top-left 3D bevel highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pts[3].x, pts[3].y);
  ctx.lineTo(pts[4].x, pts[4].y);
  ctx.lineTo(pts[5].x, pts[5].y);
  ctx.stroke();

  // Hex border outline
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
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
  const isUpgrading = tw.upgradeTimer > 0;
  if (sprite) {
    const lvScale = tw.isCastle ? (1 + ((f.castleEra || 1) - 1) * 0.08) : (1 + (tw.level - 1) * 0.08);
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

  if (tw.isCastle && (f.castleEra || 1) > 1) {
    ctx.fillStyle = '#fde047'; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineWidth = 3;
    ctx.font = `800 ${Math.max(10, Math.round(12 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    const eraTag = f.castleEra >= 3 ? '👑 ยุค 3' : '🏰 ยุค 2';
    ctx.strokeText(eraTag, 0, topY - 4);
    ctx.fillText(eraTag, 0, topY - 4);
    topY -= 15;
  } else if (!tw.isCastle && tw.level > 1) {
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
  if (sc.x < -hs * 3.2 || sc.x > width + hs * 3.2 || sc.y < -hs * 3.2 || sc.y > height + hs * 3.2) return;

  const f = u.faction >= 0 ? state.factions[u.faction] : null;
  if (!u.isBoss && !f) return;
  const bob = u.isBoss
    ? Math.sin(u.bobPhase * 0.65) * 9 * cam.zoom + 8 * cam.zoom
    : Math.abs(Math.sin(u.bobPhase)) * (u.isTitan ? 3.5 : (u.isHero ? 5 : 4)) * cam.zoom;
  const sprite = u.isBoss ? getBossSprite() : getUnitSprite(f.key, u.type);
  const sizeBase = u.isBoss
    ? hs * 2.35
    : u.isTitan
      ? hs * 1.95
      : u.isHero
        ? hs * 1.42 * (1 + (u.level - 1) * 0.03)
        : hs * (u.type === 'siege' ? 1.24 : 0.92) * (1 + (u.level - 1) * 0.08);

  ctx.save();
  ctx.translate(sc.x, sc.y);

  if (u.isHero || u.isTitan || u.isBoss) {
    const pulse = 0.55 + 0.35 * Math.sin(state.ringPhase * 4);
    ctx.save();
    ctx.strokeStyle = u.auraColor || '#ffd54f';
    ctx.fillStyle = u.isBoss
      ? `rgba(192, 132, 252, ${0.22 * pulse})`
      : `rgba(255, 213, 79, ${(u.isTitan ? 0.2 : 0.14) * pulse})`;
    ctx.lineWidth = u.isBoss || u.isTitan ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 3, sizeBase * 0.54, sizeBase * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (f && f.bossBuffTimer > 0) {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 2, sizeBase * 0.44, sizeBase * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f && f.hornTimer > 0) {
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 2, sizeBase * 0.50, sizeBase * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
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

  if (u.isBoss || u.isTitan || u.isHero) {
    const bw = sizeBase * (u.isBoss ? 0.96 : 0.88);
    const bh = u.isBoss || u.isTitan ? 8 : 6;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(-bw / 2, topY - bh - 2, bw, bh);
    ctx.strokeStyle = u.isBoss ? '#c084fc' : (u.isTitan ? (u.auraColor || '#fb923c') : '#ffd54f');
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-bw / 2, topY - bh - 2, bw, bh);
    ctx.fillStyle = u.isBoss ? '#c084fc' : (u.hp / u.maxHp > 0.45 ? '#4ade80' : '#fb7185');
    ctx.fillRect(-bw / 2 + 1, topY - bh - 1, Math.max(0, (bw - 2) * (u.hp / u.maxHp)), bh - 2);

    ctx.font = `800 ${Math.max(10, Math.round((u.isBoss || u.isTitan ? 12 : 11) * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.lineWidth = 3;
    let tag, color;
    if (u.isBoss) {
      tag = `🐉 มังกรธาตุ (${Math.ceil(u.hp)})`;
      color = '#e9d5ff';
    } else if (u.isTitan) {
      tag = `🗿 ไททัน`;
      color = '#fde047';
    } else {
      tag = `${u.heroIdx === 1 ? '⭐' : '👑'} Lv.${u.level}`;
      color = u.heroIdx === 1 ? '#7dd3fc' : '#ffd54f';
    }
    ctx.strokeText(tag, 0, topY - bh - 6);
    ctx.fillStyle = color;
    ctx.fillText(tag, 0, topY - bh - 6);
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
  drawMapBackground();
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

  if (state.rallyFlag) {
    const sc = worldToScreen(state.rallyFlag.wx, state.rallyFlag.wy);
    const hs = currentHexSize();
    const pulse = (state.ringPhase * 1.4) % 1;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - pulse) * 0.9})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, hs * (0.65 + pulse * 1.3), hs * (0.65 + pulse * 1.3) * ISO_SCALE_Y, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Flag pole & waving banner
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(2, 3 * cam.zoom);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34 * cam.zoom);
    ctx.stroke();

    const wave = Math.sin(state.ringPhase * 7) * 3 * cam.zoom;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -34 * cam.zoom);
    ctx.lineTo(22 * cam.zoom, -27 * cam.zoom + wave);
    ctx.lineTo(0, -19 * cam.zoom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `800 ${Math.max(10, Math.round(11 * cam.zoom))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3;
    const lbl = `🚩 ${Math.ceil(state.rallyFlag.timer)}s`;
    ctx.strokeText(lbl, 0, -39 * cam.zoom);
    ctx.fillStyle = '#fde047';
    ctx.fillText(lbl, 0, -39 * cam.zoom);
    ctx.restore();
  }

  if (state.rallyTargeting && state.hoverWorld) {
    const sc = worldToScreen(state.hoverWorld.x, state.hoverWorld.y);
    const rx = 2.4 * currentHexSize();
    const ry = rx * ISO_SCALE_Y;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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

