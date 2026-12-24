// =========================================================
// 3. CAMERA & GAME STATE
// =========================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let width = window.innerWidth;
let height = window.innerHeight;

const cam = {
  x: 0, // world-space offset in pixels (at zoom=1)
  y: 0,
  zoom: 1.0,
  minZoom: 0.26,
  maxZoom: 1.85
};

const STAGES = [
  {
    id: 1,
    name: 'ด่าน 1: เกาะ The Void',
    shortDesc: 'เกาะใหญ่ 271 ช่อง • Void เปิดปี 100 + แหล่งแร่รอบเกาะ',
    badge: '🌋 เกาะวงกลม',
    thumbKey: 'map_stage1_thumb'
  },
  {
    id: 2,
    name: 'ด่าน 2: หมู่เกาะป้อมนภา',
    shortDesc: '3 เกาะแยกขยายใหญ่ • สะพานคอขวด + แท่นลมเร่งสปีด',
    badge: '☁️ สะพานนภา',
    thumbKey: 'map_stage2_thumb'
  },
  {
    id: 3,
    name: 'ด่าน 3: วงแหวนภูเขาไฟ',
    shortDesc: 'วงแหวนบะซอลต์ขนาดใหญ่ • ชิงบ่อหลอมและวิหารกลาง',
    badge: '🔥 วงแหวนลาวา',
    thumbKey: 'map_stage3_thumb'
  },
  {
    id: 4,
    name: 'ด่าน 4: โอเอซิสคริสตัล',
    shortDesc: '3 เกาะโอเอซิสอุดมทรัพยากร • เชื่อมสู่วิหารทองกลางเกาะ',
    badge: '💎 โอเอซิส',
    thumbKey: 'map_stage4_thumb'
  }
];

// Pre-match lobby selection: stage + difficulty + 1 player + 2 AI from ALL_FACTIONS
let lobby = {
  stageId: 1,
  difficultyId: 'normal',
  playerMasterId: 0,      // Earth
  aiMasterIds: [1, 2]     // Fire, Water
};

let state = {
  stageId: 1,
  difficultyId: 'normal',
  started: false,
  paused: false,
  gameOver: false,
  speed: 1,
  playerFaction: 0, // index 0 in state.factions (always slot 0!)
  year: 0,
  voidOpen: false,
  tiles: [],
  tileMap: new Map(),
  factions: [], // 3 active factions
  units: [],
  projectiles: [],
  particles: [],
  floatingTexts: [],
  spellEffects: [],
  selectedBuildId: 'barracks',
  selectedTileKey: null,
  hoverTileKey: null,
  hoverWorld: null,
  spellTargeting: false,
  bannerTimer: 0,
  lastTime: 0,
  ringPhase: 0,
  uiSyncTimer: 0,
  nextUnitId: 1
};

function getCurrentDifficulty() {
  return DIFFICULTIES.find(d => d.id === state.difficultyId) || DIFFICULTIES[1];
}

// =========================================================
// 4. HEX MATH & CAMERA PROJECTION
// =========================================================
function tileKey(q, r) { return `${q},${r}`; }
function hexDist(q1, r1, q2, r2) {
  const s1 = -q1 - r1, s2 = -q2 - r2;
  return Math.max(Math.abs(q1 - q2), Math.abs(r1 - r2), Math.abs(s1 - s2));
}
function axialToWorld(q, r) {
  return { x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r };
}
function currentHexSize() {
  return BASE_HEX_SIZE * cam.zoom;
}
function worldToScreen(wx, wy) {
  const hs = currentHexSize();
  return {
    x: width / 2 + (wx * BASE_HEX_SIZE - cam.x) * cam.zoom,
    y: height / 2 + (wy * BASE_HEX_SIZE * ISO_SCALE_Y - cam.y) * cam.zoom
  };
}
function screenToWorld(sx, sy) {
  const wxPx = (sx - width / 2) / cam.zoom + cam.x;
  const wyPx = (sy - height / 2) / cam.zoom + cam.y;
  return {
    x: wxPx / BASE_HEX_SIZE,
    y: wyPx / (BASE_HEX_SIZE * ISO_SCALE_Y)
  };
}
function worldToAxial(wx, wy) {
  const qf = (Math.sqrt(3) / 3 * wx - 1 / 3 * wy);
  const rf = (2 / 3 * wy);
  const sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf), s = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q, r };
}
function clampCamera() {
  const maxPanX = MAP_RADIUS * 1.85 * BASE_HEX_SIZE;
  const maxPanY = MAP_RADIUS * 1.55 * BASE_HEX_SIZE * ISO_SCALE_Y;
  cam.x = Math.max(-maxPanX, Math.min(maxPanX, cam.x));
  cam.y = Math.max(-maxPanY, Math.min(maxPanY, cam.y));
  cam.zoom = Math.max(cam.minZoom, Math.min(cam.maxZoom, cam.zoom));
}
function centerOnPlayerCastle(smoothZoom = false) {
  const sp = TRIANGLE_SPAWNS[0];
  const w = axialToWorld(sp.q, sp.r);
  // Slightly bias toward center so player sees both their castle & frontline
  cam.x = w.x * BASE_HEX_SIZE * 0.55;
  cam.y = w.y * BASE_HEX_SIZE * ISO_SCALE_Y * 0.55;
  if (smoothZoom) {
    cam.zoom = width < 640 ? 0.78 : 0.92;
  }
  clampCamera();
}

const HEX_DIRS = [
  { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
  { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }
];

// =========================================================
// 5. INITIALIZE / RESET 3-FACTION MATCH
// =========================================================
function initGame(autoStart = false) {
  const activeMasterIds = [lobby.playerMasterId, lobby.aiMasterIds[0], lobby.aiMasterIds[1]];

  state.playerFaction = 0;
  state.started = autoStart;
  state.paused = false;
  state.gameOver = false;
  state.year = 0;
  state.voidOpen = false;
  state.tiles = [];
  state.tileMap = new Map();
  state.units = [];
  state.projectiles = [];
  state.particles = [];
  state.floatingTexts = [];
  state.spellEffects = [];
  state.selectedTileKey = null;
  state.selectedHeroIdx = 0;
  state.spellTargeting = false;
  state.bannerTimer = 0;

  state.stageId = lobby.stageId;
  state.difficultyId = lobby.difficultyId || 'normal';
  const diff = getCurrentDifficulty();

  state.factions = activeMasterIds.map((mId, idx) => {
    const base = ALL_FACTIONS[mId];
    const isAI = idx !== 0;
    return {
      ...base,
      hpMult: base.hpMult * (isAI ? diff.aiHpMult : 1.0),
      dmgMult: base.dmgMult * (isAI ? diff.aiDmgMult : 1.0),
      id: idx,
      startAxial: TRIANGLE_SPAWNS[idx],
      gold: 95,
      income: 3.1,
      alive: true,
      tilesOwned: 0,
      percent: 0,
      unitsSpawned: 0,
      towersBuilt: 0,
      spellCooldown: 0,
      heroes: [
        { unlocked: false, level: 1, alive: false },
        { unlocked: false, level: 1, alive: false }
      ],
      aiTimer: (2.2 + Math.random() * 1.8) * diff.aiThinkMult
    };
  });

  const setResource = (q, r, typeId) => {
    const t = state.tileMap.get(tileKey(q, r));
    if (t) t.resourceType = typeId;
  };

  const addBridgeLine = (kindMap, a, b, boostStep = -1, boostKeys = null) => {
    const dist = hexDist(a.q, a.r, b.q, b.r);
    for (let step = 1; step < dist; step++) {
      const frac = step / dist;
      const qf = a.q + (b.q - a.q) * frac;
      const rf = a.r + (b.r - a.r) * frac;
      const sf = -qf - rf;
      let rq = Math.round(qf), rr = Math.round(rf), rs = Math.round(sf);
      const dq = Math.abs(rq - qf), dr = Math.abs(rr - rf), ds = Math.abs(rs - sf);
      if (dq > dr && dq > ds) rq = -rr - rs;
      else if (dr > ds) rr = -rq - rs;
      const k = tileKey(rq, rr);
      if (!kindMap.has(k)) {
        kindMap.set(k, { q: rq, r: rr, kind: 'bridge' });
        if (boostKeys && step === boostStep) boostKeys.add(k);
      }
    }
  };

  if (state.stageId === 1) {
    // Stage 1: Circular Floating Island (469 tiles) with Center Void + 13 Resource Hotspots
    for (let q = -MAP_RADIUS; q <= MAP_RADIUS; q++) {
      const r1 = Math.max(-MAP_RADIUS, -q - MAP_RADIUS);
      const r2 = Math.min(MAP_RADIUS, -q + MAP_RADIUS);
      for (let r = r1; r <= r2; r++) {
        const distCenter = hexDist(q, r, 0, 0);
        const pos = axialToWorld(q, r);
        const tile = {
          q, r, key: tileKey(q, r), wx: pos.x, wy: pos.y,
          owner: -1, isVoid: distCenter <= 3, isGoldNode: distCenter === 0,
          isBridge: false, isCitadel: false, isBoostPad: false,
          isVolcanic: false, isOasis: false, resourceType: null,
          tower: null, decoSeed: Math.abs((q * 73 + r * 31) % 100) / 100, captureAnim: 0
        };
        state.tiles.push(tile);
        state.tileMap.set(tile.key, tile);
      }
    }
    setResource(0, 0, 'relic_vault');
    setResource(-5, 0, 'ancient_tree');
    setResource(5, -5, 'gold_mine');
    setResource(0, 5, 'mana_crystal');
    setResource(-5, 5, 'gold_mine');
    setResource(0, -5, 'ancient_tree');
    setResource(5, 0, 'mana_crystal');
    setResource(-9, 0, 'volcanic_forge');
    setResource(9, -9, 'volcanic_forge');
    setResource(0, 9, 'volcanic_forge');
    setResource(-8, 4, 'gold_mine');
    setResource(4, -8, 'gold_mine');
    setResource(4, 4, 'gold_mine');
  } else if (state.stageId === 2) {
    // Stage 2: Sky Citadel Archipelago (Expanded: 3 Home Islands + Golden Center + 6 Stone Bridges)
    state.voidOpen = true;
    const kindMap = new Map();
    for (let q = -MAP_RADIUS; q <= MAP_RADIUS; q++) {
      const r1 = Math.max(-MAP_RADIUS, -q - MAP_RADIUS);
      const r2 = Math.min(MAP_RADIUS, -q + MAP_RADIUS);
      for (let r = r1; r <= r2; r++) {
        const dCenter = hexDist(q, r, 0, 0);
        const dSpawns = TRIANGLE_SPAWNS.map(sp => hexDist(q, r, sp.q, sp.r));
        if (dCenter <= 3) kindMap.set(tileKey(q, r), { q, r, kind: 'citadel' });
        else if (Math.min(...dSpawns) <= 3) kindMap.set(tileKey(q, r), { q, r, kind: 'island' });
      }
    }
    const boostKeys = new Set();
    TRIANGLE_SPAWNS.forEach(sp => addBridgeLine(kindMap, { q: 0, r: 0 }, sp, 5, boostKeys));
    const pairs = [[TRIANGLE_SPAWNS[0], TRIANGLE_SPAWNS[1]], [TRIANGLE_SPAWNS[1], TRIANGLE_SPAWNS[2]], [TRIANGLE_SPAWNS[2], TRIANGLE_SPAWNS[0]]];
    pairs.forEach(([a, b]) => addBridgeLine(kindMap, a, b));

    for (const entry of kindMap.values()) {
      const { q, r, kind } = entry;
      const pos = axialToWorld(q, r);
      const tile = {
        q, r, key: tileKey(q, r), wx: pos.x, wy: pos.y,
        owner: -1, isVoid: false,
        isGoldNode: q === 0 && r === 0,
        isBridge: kind === 'bridge',
        isCitadel: kind === 'citadel',
        isBoostPad: boostKeys.has(tileKey(q, r)),
        isVolcanic: false, isOasis: false, resourceType: null,
        tower: null, decoSeed: Math.abs((q * 73 + r * 31) % 100) / 100, captureAnim: 0
      };
      state.tiles.push(tile);
      state.tileMap.set(tile.key, tile);
    }
    setResource(0, 0, 'relic_vault');
    setResource(-3, 0, 'mana_crystal');
    setResource(3, -3, 'gold_mine');
    setResource(0, 3, 'ancient_tree');
    setResource(-5, 5, 'gold_mine');
    setResource(0, -5, 'ancient_tree');
    setResource(5, 0, 'mana_crystal');
  } else if (state.stageId === 3) {
    // Stage 3: Volcanic Caldera Ring (Expanded: Outer Basalt Ring + 3 Inner Lava Bridges + Golden Relic Core)
    state.voidOpen = true;
    const kindMap = new Map();
    for (let q = -MAP_RADIUS; q <= MAP_RADIUS; q++) {
      const r1 = Math.max(-MAP_RADIUS, -q - MAP_RADIUS);
      const r2 = Math.min(MAP_RADIUS, -q + MAP_RADIUS);
      for (let r = r1; r <= r2; r++) {
        const dCenter = hexDist(q, r, 0, 0);
        const dSpawns = TRIANGLE_SPAWNS.map(sp => hexDist(q, r, sp.q, sp.r));
        if (dCenter <= 3) {
          kindMap.set(tileKey(q, r), { q, r, kind: 'citadel' });
        } else if (Math.min(...dSpawns) <= 3 || (dCenter >= 7 && dCenter <= 11)) {
          kindMap.set(tileKey(q, r), { q, r, kind: 'volcanic' });
        }
      }
    }
    const boostKeys = new Set();
    TRIANGLE_SPAWNS.forEach(sp => addBridgeLine(kindMap, { q: 0, r: 0 }, sp, 5, boostKeys));

    for (const entry of kindMap.values()) {
      const { q, r, kind } = entry;
      const pos = axialToWorld(q, r);
      const tile = {
        q, r, key: tileKey(q, r), wx: pos.x, wy: pos.y,
        owner: -1, isVoid: false,
        isGoldNode: q === 0 && r === 0,
        isBridge: kind === 'bridge',
        isCitadel: kind === 'citadel',
        isBoostPad: boostKeys.has(tileKey(q, r)),
        isVolcanic: kind === 'volcanic',
        isOasis: false,
        resourceType: null,
        tower: null, decoSeed: Math.abs((q * 73 + r * 31) % 100) / 100, captureAnim: 0
      };
      state.tiles.push(tile);
      state.tileMap.set(tile.key, tile);
    }
    // Rich volcanic ring hotspots (120-degree symmetric)
    setResource(0, 0, 'relic_vault');
    setResource(-9, 0, 'volcanic_forge');
    setResource(9, -9, 'volcanic_forge');
    setResource(0, 9, 'volcanic_forge');
    setResource(-8, 4, 'gold_mine');
    setResource(4, -8, 'gold_mine');
    setResource(4, 4, 'gold_mine');
    setResource(-5, 5, 'mana_crystal');
    setResource(0, -5, 'mana_crystal');
    setResource(5, 0, 'mana_crystal');
  } else {
    // Stage 4: Twin Crystal Oasis Archipelago (Expanded: 3 Home Islands + 3 Lush Crystal Oases + Golden Sanctuary)
    state.voidOpen = true;
    const kindMap = new Map();
    const oases = [{ q: -9, r: 0 }, { q: 9, r: -9 }, { q: 0, r: 9 }];
    for (let q = -MAP_RADIUS; q <= MAP_RADIUS; q++) {
      const r1 = Math.max(-MAP_RADIUS, -q - MAP_RADIUS);
      const r2 = Math.min(MAP_RADIUS, -q + MAP_RADIUS);
      for (let r = r1; r <= r2; r++) {
        const dCenter = hexDist(q, r, 0, 0);
        const dSpawns = TRIANGLE_SPAWNS.map(sp => hexDist(q, r, sp.q, sp.r));
        const dOases = oases.map(o => hexDist(q, r, o.q, o.r));
        if (dCenter <= 3) kindMap.set(tileKey(q, r), { q, r, kind: 'citadel' });
        else if (Math.min(...dOases) <= 2) kindMap.set(tileKey(q, r), { q, r, kind: 'oasis' });
        else if (Math.min(...dSpawns) <= 3) kindMap.set(tileKey(q, r), { q, r, kind: 'island' });
      }
    }
    const boostKeys = new Set();
    // Connect each home island to its 2 adjacent Crystal Oases
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[0], oases[0]);
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[0], oases[2]);
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[1], oases[0]);
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[1], oases[1]);
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[2], oases[1]);
    addBridgeLine(kindMap, TRIANGLE_SPAWNS[2], oases[2]);
    // Connect each Crystal Oasis to the Central Golden Sanctuary with a Boost Pad
    oases.forEach(o => addBridgeLine(kindMap, { q: 0, r: 0 }, o, 5, boostKeys));

    for (const entry of kindMap.values()) {
      const { q, r, kind } = entry;
      const pos = axialToWorld(q, r);
      const tile = {
        q, r, key: tileKey(q, r), wx: pos.x, wy: pos.y,
        owner: -1, isVoid: false,
        isGoldNode: q === 0 && r === 0,
        isBridge: kind === 'bridge',
        isCitadel: kind === 'citadel',
        isBoostPad: boostKeys.has(tileKey(q, r)),
        isVolcanic: false,
        isOasis: kind === 'oasis',
        resourceType: null,
        tower: null, decoSeed: Math.abs((q * 73 + r * 31) % 100) / 100, captureAnim: 0
      };
      state.tiles.push(tile);
      state.tileMap.set(tile.key, tile);
    }
    // High-value resource oases + Golden Sanctuary center
    setResource(0, 0, 'relic_vault');
    setResource(-9, 0, 'mana_crystal');
    setResource(9, -9, 'mana_crystal');
    setResource(0, 9, 'mana_crystal');
    setResource(-7, 0, 'ancient_tree');
    setResource(7, -7, 'ancient_tree');
    setResource(0, 7, 'ancient_tree');
    setResource(-9, 2, 'gold_mine');
    setResource(7, -9, 'gold_mine');
    setResource(2, 7, 'gold_mine');
  }

  // Place 3 Main Castles + initial territory ring
  state.factions.forEach((f, idx) => {
    const cTile = state.tileMap.get(tileKey(f.startAxial.q, f.startAxial.r));
    if (cTile) {
      cTile.owner = idx;
      cTile.isVoid = false;
      cTile.tower = {
        typeId: 'castle',
        isCastle: true,
        level: 1,
        hp: Math.round(520 * f.hpMult),
        maxHp: Math.round(520 * f.hpMult),
        spawnTimer: 2.2 + idx * 0.3,
        spawnInterval: 8.0,
        bounce: 0
      };
      // Claim immediate neighbors (7 starting tiles each)
      HEX_DIRS.forEach(d => {
        const nt = state.tileMap.get(tileKey(cTile.q + d.q, cTile.r + d.r));
        if (nt && !nt.isVoid) nt.owner = idx;
      });
    }
  });

  centerOnPlayerCastle(true);
  recalcTerritory();
  renderBuildDock();
  updateInspector();
  updateHUD();
  const vBadge = document.getElementById('voidTimerBadge');
  vBadge.classList.remove('hidden');
  vBadge.classList.add('inline-flex');
  if (state.stageId === 1) {
    vBadge.innerHTML = `<span>✦ Void เปิดปี</span> <span id="voidTargetYear" class="text-amber-300 font-bold">100</span> <span class="text-sky-200/80">• ${diff.badge}</span>`;
  } else {
    const curStage = STAGES.find(s => s.id === state.stageId);
    vBadge.innerHTML = `<span>${curStage ? curStage.badge + ' ' + curStage.name : 'ด่านพิเศษ'} • ${diff.badge}</span>`;
  }
  document.getElementById('pauseBtn').textContent = '⏸';
  document.getElementById('gameOverModal').classList.add('hidden');
}

// =========================================================
// 6. TERRITORY & BUILDING LOGIC
// =========================================================
function getFactionTowerCountByType(factionId, towerTypeId) {
  let count = 0;
  for (const t of state.tiles) {
    if (t.owner === factionId && t.tower && !t.tower.isCastle && t.tower.typeId === towerTypeId) {
      count++;
    }
  }
  return count;
}

function recalcTerritory() {
  const n = state.factions.length;
  const counts = new Array(n).fill(0);
  const shrineIncomes = new Array(n).fill(0);
  const resourceBonus = new Array(n).fill(0);
  let totalClaimable = 0;

  for (const t of state.tiles) {
    if (!t.isVoid) {
      totalClaimable++;
      if (t.owner >= 0 && t.owner < n) {
        counts[t.owner]++;
        if (t.resourceType && RESOURCE_NODES[t.resourceType]) {
          resourceBonus[t.owner] += RESOURCE_NODES[t.resourceType].income;
        } else if (t.isGoldNode) {
          resourceBonus[t.owner] += 9;
        } else if (hexDist(t.q, t.r, 0, 0) === 1 && state.voidOpen) {
          resourceBonus[t.owner] += 1.2;
        }
      }
    }
    if (t.tower && !(t.tower.buildTimer > 0) && t.owner >= 0 && t.owner < n && t.tower.typeId === 'shrine') {
      shrineIncomes[t.owner] += 3 * t.tower.level;
    }
  }

  const diff = getCurrentDifficulty();
  state.factions.forEach((f, idx) => {
    f.tilesOwned = counts[idx];
    f.percent = totalClaimable > 0 ? Math.round((counts[idx] / totalClaimable) * 100) : 0;
    const rawIncome = 2.0 + counts[idx] * 0.16 + shrineIncomes[idx] + resourceBonus[idx];
    const mult = idx === state.playerFaction ? 1.0 : diff.aiIncomeMult;
    f.income = f.alive ? rawIncome * mult : 0;
  });
}

function getTowerUpgradeCost(tower, factionKey) {
  const spec = getTowerSpecForFaction(tower.typeId, factionKey);
  if (!spec) return 999;
  return Math.round(spec.cost * (tower.level === 1 ? 1.25 : 1.9));
}

function buildTower(tile, factionId, towerTypeId) {
  const f = state.factions[factionId];
  const spec = getTowerSpecForFaction(towerTypeId, f ? f.key : null);
  if (!tile || !f || !spec || !f.alive) return false;
  if (tile.isVoid || tile.owner !== factionId || tile.tower) return false;
  if (getFactionTowerCountByType(factionId, towerTypeId) >= getMaxTowersForType(towerTypeId)) return false;
  if (f.gold < spec.cost) return false;

  f.gold -= spec.cost;
  f.towersBuilt++;
  const maxHp = Math.round(spec.hp * f.hpMult);
  const buildDuration = getTowerBuildTime(spec);
  tile.tower = {
    typeId: spec.id,
    isCastle: false,
    level: 1,
    hp: Math.round(maxHp * 0.4),
    maxHp,
    spawnTimer: spec.spawnInterval > 0 ? 1.5 : 0,
    spawnInterval: spec.spawnInterval,
    atkTimer: spec.isDefense ? 0.4 : 0,
    buildDuration,
    buildTimer: buildDuration,
    upgradeDuration: 0,
    upgradeTimer: 0,
    bounce: 0.6
  };

  spawnParticles(tile.wx, tile.wy, f.colorLight, 8);
  if (factionId === state.playerFaction) {
    AudioFX.click();
    addFloatingText(tile.wx, tile.wy - 0.35, `🔨 กำลังสร้าง (${buildDuration.toFixed(1)}s)`, '#7dd3fc');
  }
  recalcTerritory();
  return true;
}

function upgradeTower(tile, factionId) {
  if (!tile || !tile.tower || tile.tower.isCastle || tile.owner !== factionId) return false;
  if (tile.tower.buildTimer > 0 || tile.tower.upgradeTimer > 0) return false;
  if (tile.tower.level >= MAX_TOWER_LEVEL) return false;
  const f = state.factions[factionId];
  const cost = getTowerUpgradeCost(tile.tower, f ? f.key : null);
  if (f.gold < cost) return false;

  f.gold -= cost;
  const upgTime = getTowerUpgradeTime(tile.tower.level);
  tile.tower.upgradeDuration = upgTime;
  tile.tower.upgradeTimer = upgTime;
  tile.tower.bounce = 0.5;

  spawnParticles(tile.wx, tile.wy, '#ffd54f', 8);
  if (factionId === state.playerFaction) {
    AudioFX.click();
    addFloatingText(tile.wx, tile.wy - 0.4, `⬆️ กำลังอัปเกรด (${upgTime.toFixed(1)}s)`, '#ffd54f');
  }
  updateInspector();
  return true;
}

function sellTower(tile, factionId) {
  if (!tile || !tile.tower || tile.tower.isCastle || tile.owner !== factionId) return false;
  const f = state.factions[factionId];
  const spec = getTowerSpecForFaction(tile.tower.typeId, f ? f.key : null);
  const refund = Math.round((spec ? spec.cost : 40) * 0.55 * tile.tower.level);
  state.factions[factionId].gold += refund;
  tile.tower = null;
  spawnParticles(tile.wx, tile.wy, '#ffffff', 8);
  if (factionId === state.playerFaction) {
    AudioFX.sell();
    addFloatingText(tile.wx, tile.wy - 0.3, `+${refund}🪙`, '#86efac');
  }
  state.selectedTileKey = null;
  recalcTerritory();
  updateInspector();
  return true;
}

function getFactionCastleTile(factionId) {
  return state.tiles.find(t => t.owner === factionId && t.tower && t.tower.isCastle) || null;
}

function getFactionHeroUnit(factionId, heroIdx = 0) {
  return state.units.find(u => u.faction === factionId && u.isHero && (u.heroIdx || 0) === heroIdx && u.hp > 0) || null;
}

function buyOrRespawnHero(factionId, heroIdx = 0) {
  const f = state.factions[factionId];
  if (!f || !f.alive) return false;
  const hSlot = f.heroes && f.heroes[heroIdx];
  if (!hSlot) return false;
  if (hSlot.alive || getFactionHeroUnit(factionId, heroIdx)) return false;
  const castleTile = getFactionCastleTile(factionId);
  if (!castleTile) return false;

  const isRespawn = hSlot.unlocked;
  const stats = getHeroStats(f, hSlot.level, heroIdx);
  const cost = isRespawn ? getHeroRespawnCost(f.key, hSlot.level, heroIdx) : stats.spec.summonCost;
  if (f.gold < cost) return false;

  f.gold -= cost;
  hSlot.unlocked = true;
  hSlot.alive = true;
  castleTile.tower.bounce = 1.0;

  const angle = Math.random() * Math.PI * 2;
  const jitter = 0.25;
  state.units.push({
    id: state.nextUnitId++,
    faction: factionId,
    type: stats.spec.spriteType || 'hero',
    isHero: true,
    heroIdx,
    level: hSlot.level,
    wx: castleTile.wx + Math.cos(angle) * jitter,
    wy: castleTile.wy + Math.sin(angle) * jitter,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    dmg: stats.dmg,
    speed: (stats.spec.speed / 34) * f.speedMult,
    range: stats.spec.range / 34,
    atkCd: stats.spec.atkCd,
    atkTimer: 0.15,
    radius: 10.5,
    aoe: stats.spec.aoe / 34,
    towerMult: stats.spec.towerMult,
    ranged: !!stats.spec.ranged,
    slowDur: stats.spec.slowDur || 0,
    selfRegen: stats.selfRegen,
    auraColor: stats.spec.auraColor,
    hitFlash: 0,
    boostTimer: 0,
    slowTimer: 0,
    bobPhase: Math.random() * Math.PI * 2
  });
  f.unitsSpawned++;

  spawnParticles(castleTile.wx, castleTile.wy, stats.spec.auraColor, 18);
  if (factionId === state.playerFaction) {
    AudioFX.startBattle();
    const icon = heroIdx === 1 ? '⭐' : '👑';
    addFloatingText(castleTile.wx, castleTile.wy - 0.45, isRespawn ? `${icon} ${stats.spec.shortName} เกิดใหม่! -${cost}🪙` : `${icon} อัญเชิญ ${stats.spec.shortName}! -${cost}🪙`, '#ffd54f');
    updateHeroPanel();
    updateHUD();
  }
  return true;
}

function upgradeHero(factionId, heroIdx = 0) {
  const f = state.factions[factionId];
  const hSlot = f && f.heroes && f.heroes[heroIdx];
  if (!f || !f.alive || !hSlot || !hSlot.unlocked) return false;
  if (hSlot.level >= MAX_HERO_LEVEL) return false;
  const cost = getHeroUpgradeCost(hSlot.level);
  if (f.gold < cost) return false;

  f.gold -= cost;
  hSlot.level++;
  const stats = getHeroStats(f, hSlot.level, heroIdx);
  const heroUnit = getFactionHeroUnit(factionId, heroIdx);
  const icon = heroIdx === 1 ? '⭐' : '👑';
  if (heroUnit) {
    const gainedHp = Math.max(0, stats.maxHp - heroUnit.maxHp);
    heroUnit.level = hSlot.level;
    heroUnit.maxHp = stats.maxHp;
    heroUnit.hp = Math.min(stats.maxHp, heroUnit.hp + gainedHp + Math.round(stats.maxHp * 0.2));
    heroUnit.dmg = stats.dmg;
    heroUnit.selfRegen = stats.selfRegen;
    spawnParticles(heroUnit.wx, heroUnit.wy, '#ffd54f', 18);
    if (factionId === state.playerFaction) {
      addFloatingText(heroUnit.wx, heroUnit.wy - 0.45, `${icon} ${stats.spec.shortName} LV.${hSlot.level}!`, '#ffd54f');
    }
  } else {
    const castleTile = getFactionCastleTile(factionId);
    if (castleTile) {
      spawnParticles(castleTile.wx, castleTile.wy, '#ffd54f', 14);
      if (factionId === state.playerFaction) {
        addFloatingText(castleTile.wx, castleTile.wy - 0.45, `${icon} ${stats.spec.shortName} LV.${hSlot.level}!`, '#ffd54f');
      }
    }
  }

  if (factionId === state.playerFaction) {
    AudioFX.upgrade();
    updateHeroPanel();
    updateHUD();
  }
  return true;
}

function castClanSpell(factionId, wx, wy) {
  const f = state.factions[factionId];
  if (!f || !f.alive) return false;
  const spell = getSpellSpec(f.key);
  if ((f.spellCooldown || 0) > 0) return false;
  if (f.gold < spell.cost) return false;

  f.gold -= spell.cost;
  f.spellCooldown = spell.cooldown;

  const r = spell.radius;
  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (u.hp <= 0) continue;
    const d = Math.hypot(u.wx - wx, u.wy - wy);
    if (d > r) continue;

    if (u.faction === factionId) {
      if (spell.healPct > 0) {
        const healAmt = Math.max(70, Math.round(u.maxHp * spell.healPct));
        u.hp = Math.min(u.maxHp, u.hp + healAmt);
      }
      if (spell.boostDur > 0) {
        u.boostTimer = Math.max(u.boostTimer || 0, spell.boostDur);
      }
    } else {
      if (spell.unitDmg > 0) {
        u.hp -= Math.round(spell.unitDmg * f.dmgMult);
        u.hitFlash = 0.25;
      }
      if (spell.slowDur > 0) {
        u.slowTimer = Math.max(u.slowTimer || 0, spell.slowDur);
      }
    }
  }

  for (let i = 0; i < state.tiles.length; i++) {
    const t = state.tiles[i];
    if (!t.tower) continue;
    const d = Math.hypot(t.wx - wx, t.wy - wy);
    if (d > r) continue;

    if (t.owner === factionId) {
      if (spell.towerRepairPct > 0 && t.tower.hp < t.tower.maxHp) {
        t.tower.hp = Math.min(t.tower.maxHp, t.tower.hp + Math.round(t.tower.maxHp * spell.towerRepairPct));
        t.tower.bounce = 0.6;
      }
    } else if (spell.towerDmg > 0) {
      damageTower(t, Math.round(spell.towerDmg * f.dmgMult), factionId);
    }
  }

  state.spellEffects.push({
    kind: f.key,
    wx,
    wy,
    radius: r,
    color: spell.color,
    glowColor: spell.glowColor,
    life: 1.35,
    maxLife: 1.35
  });

  for (let k = 0; k < 24; k++) {
    const a = (Math.PI * 2 * k) / 24 + Math.random() * 0.25;
    const dist = Math.random() * r * 0.85;
    spawnParticles(wx + Math.cos(a) * dist, wy + Math.sin(a) * dist, spell.color, 2);
  }

  if (factionId === state.playerFaction) {
    AudioFX.spell(f.key);
    addFloatingText(wx, wy - 0.55, `${spell.icon} ${spell.name}! -${spell.cost}🪙`, spell.color);
    updateHUD();
  } else {
    addFloatingText(wx, wy - 0.55, `${spell.icon} ${f.thaiName}: ${spell.shortName}!`, spell.color);
  }
  return true;
}

// =========================================================
// 7. UNIT SPAWNING, AI & COMBAT
// =========================================================
function findNextStepTile(startTile, goalTile) {
  if (!startTile || !goalTile || startTile.key === goalTile.key) return goalTile;
  const visited = new Set([startTile.key]);
  const queue = [];
  for (const d of HEX_DIRS) {
    const nk = tileKey(startTile.q + d.q, startTile.r + d.r);
    const nt = state.tileMap.get(nk);
    if (nt && !nt.isVoid) {
      if (nk === goalTile.key) return nt;
      visited.add(nk);
      queue.push({ tile: nt, firstStep: nt });
    }
  }
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const d of HEX_DIRS) {
      const nk = tileKey(cur.tile.q + d.q, cur.tile.r + d.r);
      if (visited.has(nk)) continue;
      const nt = state.tileMap.get(nk);
      if (!nt || nt.isVoid) continue;
      if (nk === goalTile.key) return cur.firstStep;
      visited.add(nk);
      queue.push({ tile: nt, firstStep: cur.firstStep });
    }
  }
  return goalTile;
}

function spawnUnit(factionId, unitType, wx, wy, level = 1) {
  const factionUnits = state.units.filter(u => u.faction === factionId).length;
  if (factionUnits >= 38) return;

  const f = state.factions[factionId];
  const spec = UNIT_SPECS[unitType];
  const lvMult = 1 + (level - 1) * 0.32;
  const diff = getCurrentDifficulty();
  const unitHpMult = factionId === state.playerFaction ? 1.0 : diff.aiHpMult;
  const angle = Math.random() * Math.PI * 2;
  const jitter = 0.28;

  state.units.push({
    id: state.nextUnitId++,
    faction: factionId,
    type: unitType,
    level,
    wx: wx + Math.cos(angle) * jitter,
    wy: wy + Math.sin(angle) * jitter,
    hp: spec.hp * lvMult * unitHpMult,
    maxHp: spec.hp * lvMult * unitHpMult,
    dmg: spec.dmg * lvMult * f.dmgMult,
    speed: (spec.speed / 34) * f.speedMult,
    range: spec.range / 34,
    atkCd: spec.atkCd,
    atkTimer: Math.random() * 0.3,
    radius: spec.radius,
    aoe: spec.aoe / 34,
    towerMult: spec.towerMult,
    ranged: !!spec.ranged,
    hitFlash: 0,
    boostTimer: 0,
    bobPhase: Math.random() * Math.PI * 2
  });
  f.unitsSpawned++;
}

function showBanner(title, subtitle, duration = 3.6) {
  const el = document.getElementById('eventBanner');
  document.getElementById('eventBannerTitle').textContent = title;
  document.getElementById('eventBannerSub').textContent = subtitle;
  el.classList.remove('opacity-0');
  el.classList.add('opacity-100');
  state.bannerTimer = duration;
}

function spawnParticles(wx, wy, color, count = 6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 0.6 + Math.random() * 1.8;
    state.particles.push({
      wx, wy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      color, size: 2.4 + Math.random() * 2.8, life: 0.35 + Math.random() * 0.35, maxLife: 0.7
    });
  }
}

function addFloatingText(wx, wy, text, color) {
  state.floatingTexts.push({ wx, wy, text, color, life: 1.0, maxLife: 1.0 });
}

function updateAI(dt) {
  const diff = getCurrentDifficulty();
  let leaderId = -1, maxPct = 0;
  state.factions.forEach(f => {
    if (f.alive && f.percent > maxPct) { maxPct = f.percent; leaderId = f.id; }
  });

  for (const f of state.factions) {
    if (!f.alive || f.id === state.playerFaction) continue;
    f.aiTimer -= dt;
    if (f.aiTimer > 0) continue;
    f.aiTimer = (2.8 + Math.random() * 2.2) * diff.aiThinkMult;

    const ownedTiles = state.tiles.filter(t => t.owner === f.id && !t.isVoid);
    const emptyTiles = ownedTiles.filter(t => !t.tower);
    const myTowers = ownedTiles.filter(t => t.tower && !t.tower.isCastle);
    const upgradable = myTowers.filter(t => t.tower.level < MAX_TOWER_LEVEL && !(t.tower.buildTimer > 0) && !(t.tower.upgradeTimer > 0));

    const typeCounts = {};
    for (const t of myTowers) {
      typeCounts[t.tower.typeId] = (typeCounts[t.tower.typeId] || 0) + 1;
    }
    const canBuildType = (id) => (typeCounts[id] || 0) < getMaxTowersForType(id);

    // AI Hero management: summon, paid respawn, and upgrade both heroes (up to Lv.5)
    if (myTowers.length >= 2 && f.heroes) {
      const heroOrder = myTowers.length >= 4 && Math.random() < 0.45 ? [1, 0] : [0, 1];
      let didHeroAction = false;
      for (const hIdx of heroOrder) {
        if (hIdx === 1 && myTowers.length < 4) continue;
        const hSlot = f.heroes[hIdx];
        if (!hSlot.alive && Math.random() < diff.aiHeroChance) {
          if (buyOrRespawnHero(f.id, hIdx)) { didHeroAction = true; break; }
        } else if (hSlot.unlocked && hSlot.level < MAX_HERO_LEVEL && Math.random() < diff.aiHeroChance * 0.7) {
          if (upgradeHero(f.id, hIdx)) { didHeroAction = true; break; }
        }
      }
      if (didHeroAction) continue;
    }

    // AI Clan Spell casting
    const aiSpell = getSpellSpec(f.key);
    if ((f.spellCooldown || 0) <= 0 && f.gold >= aiSpell.cost + 40 && Math.random() < diff.aiHeroChance * 0.65) {
      let bestTarget = null, bestCount = 2;
      const isSupport = aiSpell.healPct > 0;
      for (let idxU = 0; idxU < state.units.length; idxU++) {
        const cand = state.units[idxU];
        if (cand.hp <= 0) continue;
        if (isSupport && (cand.faction !== f.id || cand.hp > cand.maxHp * 0.72)) continue;
        if (!isSupport && cand.faction === f.id) continue;
        let cnt = 0;
        for (let j = 0; j < state.units.length; j++) {
          const o = state.units[j];
          if (o.hp <= 0) continue;
          if (isSupport ? o.faction === f.id : o.faction !== f.id) {
            if (Math.hypot(o.wx - cand.wx, o.wy - cand.wy) <= aiSpell.radius) cnt++;
          }
        }
        if (cnt > bestCount) { bestCount = cnt; bestTarget = cand; }
      }
      if (bestTarget && castClanSpell(f.id, bestTarget.wx, bestTarget.wy)) continue;
    }

    const upgradeChance = myTowers.length >= 6 ? Math.min(0.8, diff.aiUpgradeChance + 0.16) : diff.aiUpgradeChance;
    if (myTowers.length >= 2 && upgradable.length > 0 && Math.random() < upgradeChance) {
      const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
      if (upgradeTower(pick, f.id)) continue;
    }

    let chosenId = null;
    if (emptyTiles.length > 0) {
      const defSpec = getTowerSpecForFaction('defense', f.key);
      const roll = Math.random();
      if (canBuildType('shrine') && (typeCounts.shrine || 0) < 2 && f.gold >= 70 && roll < 0.26) chosenId = 'shrine';
      else if (canBuildType('defense') && myTowers.length >= 2 && f.gold >= defSpec.cost && roll < 0.44) chosenId = 'defense';
      else if (canBuildType('siege') && f.gold >= 100 && roll < 0.56) chosenId = 'siege';
      else if (canBuildType('archer') && f.gold >= 60 && roll < 0.72) chosenId = 'archer';
      else if (canBuildType('scout') && f.gold >= 55 && roll < 0.86) chosenId = 'scout';
      else if (canBuildType('barracks') && f.gold >= 40) chosenId = 'barracks';
      else {
        const fallback = TOWER_TYPES.filter(sp => {
          const spF = getTowerSpecForFaction(sp.id, f.key);
          return canBuildType(sp.id) && f.gold >= spF.cost;
        });
        if (fallback.length > 0) chosenId = fallback[Math.floor(Math.random() * fallback.length)].id;
      }
    }

    if (!chosenId) {
      if (upgradable.length > 0) {
        const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
        upgradeTower(pick, f.id);
      }
      continue;
    }

    const castle = ownedTiles.find(t => t.tower && t.tower.isCastle);
    let bestTile = emptyTiles[0], bestScore = -9999;

    for (const t of emptyTiles) {
      let score = Math.random() * 2;
      const distCastle = castle ? hexDist(t.q, t.r, castle.q, castle.r) : 2;
      let enemyNeighbors = 0;
      HEX_DIRS.forEach(d => {
        const nt = state.tileMap.get(tileKey(t.q + d.q, t.r + d.r));
        if (nt && !nt.isVoid && nt.owner !== f.id) {
          enemyNeighbors += (nt.owner === leaderId && maxPct > 42) ? 2.5 : 1.2;
        }
      });

      if (chosenId === 'shrine') score += (8 - distCastle) * 2 - enemyNeighbors * 3;
      else if (chosenId === 'defense') score += enemyNeighbors * 3.4 + (6 - Math.abs(distCastle - 2.5)) * 1.2;
      else score += enemyNeighbors * 2.4 + (7 - hexDist(t.q, t.r, 0, 0)) * 0.6;

      if (score > bestScore) { bestScore = score; bestTile = t; }
    }

    buildTower(bestTile, f.id, chosenId);
  }
}

function updateSimulation(dt) {
  state.ringPhase += dt * 0.85;
  if (!state.started || state.paused || state.gameOver) return;

  const simDt = dt * state.speed * 0.85;
  state.year += simDt * 1.35;

  if (!state.voidOpen && state.year >= VOID_OPEN_YEAR) {
    state.voidOpen = true;
    for (const t of state.tiles) {
      if (t.isVoid) {
        t.isVoid = false;
        t.captureAnim = 1.0;
        spawnParticles(t.wx, t.wy, '#38bdf8', 12);
      }
    }
    const vBadge = document.getElementById('voidTimerBadge');
    vBadge.classList.add('hidden');
    vBadge.classList.remove('inline-flex');
    showBanner('THE VOID IS GONE', 'พื้นที่กลางเกาะเปิดออกแล้ว! ยึดคริสตัลกลางรับโบนัส +20 🪙/วินาที', 4.5);
    AudioFX.event();
    recalcTerritory();
  }

  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) {
      const el = document.getElementById('eventBanner');
      el.classList.remove('opacity-100');
      el.classList.add('opacity-0');
    }
  }

  for (const f of state.factions) {
    if (f.alive) {
      f.gold += f.income * simDt;
      if (f.spellCooldown > 0) f.spellCooldown = Math.max(0, f.spellCooldown - simDt);
    }
  }
  for (let i = state.spellEffects.length - 1; i >= 0; i--) {
    state.spellEffects[i].life -= simDt;
    if (state.spellEffects[i].life <= 0) state.spellEffects.splice(i, 1);
  }

  updateAI(simDt);

  for (const t of state.tiles) {
    if (t.captureAnim > 0) t.captureAnim = Math.max(0, t.captureAnim - simDt * 2.6);
    if (!t.tower) continue;
    if (t.tower.bounce > 0) t.tower.bounce = Math.max(0, t.tower.bounce - simDt * 3.5);

    const f = state.factions[t.owner];
    if (!f || !f.alive) continue;

    if (t.tower.isCastle) {
      t.tower.spawnTimer -= simDt;
      if (t.tower.spawnTimer <= 0) {
        t.tower.spawnTimer = t.tower.spawnInterval;
        spawnUnit(t.owner, 'footman', t.wx, t.wy, 1);
      }
    } else {
      if (t.tower.buildTimer > 0) {
        t.tower.buildTimer = Math.max(0, t.tower.buildTimer - simDt);
        if (t.tower.buildDuration > 0) {
          t.tower.hp = Math.min(t.tower.maxHp, t.tower.hp + (t.tower.maxHp * 0.6 / t.tower.buildDuration) * simDt);
        }
        if (t.tower.buildTimer <= 0) {
          t.tower.bounce = 1.0;
          spawnParticles(t.wx, t.wy, '#4ade80', 10);
          if (t.owner === state.playerFaction) {
            AudioFX.build();
            addFloatingText(t.wx, t.wy - 0.35, 'สร้างเสร็จ!', '#86efac');
          }
          recalcTerritory();
          if (state.selectedTileKey === t.key) updateInspector();
        }
        continue;
      }
      if (t.tower.upgradeTimer > 0) {
        t.tower.upgradeTimer = Math.max(0, t.tower.upgradeTimer - simDt);
        if (t.tower.upgradeTimer <= 0) {
          t.tower.level++;
          const oldMax = t.tower.maxHp;
          t.tower.maxHp = Math.round(oldMax * 1.38);
          t.tower.hp += (t.tower.maxHp - oldMax);
          t.tower.bounce = 1.0;
          spawnParticles(t.wx, t.wy, '#ffd54f', 16);
          if (t.owner === state.playerFaction) {
            AudioFX.upgrade();
            addFloatingText(t.wx, t.wy - 0.4, `LV.${t.tower.level}!`, '#ffd54f');
          }
          recalcTerritory();
          if (state.selectedTileKey === t.key) updateInspector();
        }
        continue;
      }

      const spec = getTowerSpecForFaction(t.tower.typeId, f.key);
      if (spec && spec.unitType) {
        const rateMult = 1 + (t.tower.level - 1) * 0.25;
        t.tower.spawnTimer -= simDt * rateMult;
        if (t.tower.spawnTimer <= 0) {
          t.tower.spawnTimer = spec.spawnInterval;
          for (let k = 0; k < spec.spawnCount; k++) {
            spawnUnit(t.owner, spec.unitType, t.wx, t.wy, t.tower.level);
          }
        }
      } else if (spec && spec.isDefense) {
        const fireRateMult = 1 + (t.tower.level - 1) * 0.18;
        t.tower.atkTimer = (t.tower.atkTimer || 0) - simDt * fireRateMult;
        if (t.tower.atkTimer <= 0) {
          const range = spec.range + (t.tower.level - 1) * 0.25;
          let bestTarget = null, bestDist = range;
          for (let j = 0; j < state.units.length; j++) {
            const u = state.units[j];
            if (u.faction === t.owner || u.hp <= 0) continue;
            const d = Math.hypot(u.wx - t.wx, u.wy - t.wy);
            if (d <= bestDist) { bestDist = d; bestTarget = u; }
          }
          if (bestTarget) {
            t.tower.atkTimer = spec.atkCd;
            t.tower.bounce = Math.max(t.tower.bounce, 0.35);
            const dmg = Math.round(spec.dmg * f.dmgMult * (1 + (t.tower.level - 1) * 0.35));
            state.projectiles.push({
              faction: t.owner,
              wx: t.wx,
              wy: t.wy - 0.32,
              tx: bestTarget.wx,
              ty: bestTarget.wy,
              speed: spec.projSpeed,
              dmg,
              towerMult: 1,
              color: spec.projColor,
              radius: spec.projRadius,
              aoe: spec.aoe || 0,
              slowDur: spec.slowDur || 0,
              targetUnit: bestTarget,
              targetTile: null
            });
            spawnParticles(t.wx, t.wy - 0.32, spec.projColor, 3);
            if (t.owner === state.playerFaction) AudioFX.defenseShoot(f.key);
          } else {
            t.tower.atkTimer = 0.12;
          }
        }
      }
    }
  }

  let leaderId = -1, maxPct = 0;
  state.factions.forEach(f => {
    if (f.alive && f.percent > maxPct) { maxPct = f.percent; leaderId = f.id; }
  });

  const deadUnits = new Set();
  let territoryDirty = false;

  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (u.hp <= 0) { deadUnits.add(u.id); continue; }
    if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - simDt * 5);
    u.bobPhase += simDt * 6;
    if (u.atkTimer > 0) u.atkTimer -= simDt;

    const f = state.factions[u.faction];
    const curAxial = worldToAxial(u.wx, u.wy);
    const curTile = state.tileMap.get(tileKey(curAxial.q, curAxial.r));

    if (u.boostTimer > 0) u.boostTimer = Math.max(0, u.boostTimer - simDt);
    if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - simDt);
    if (curTile && curTile.isBoostPad) {
      if (u.boostTimer <= 0.2) spawnParticles(u.wx, u.wy, '#38bdf8', 3);
      u.boostTimer = 2.6;
    }
    if (f.regenOnOwn > 0 && curTile && curTile.owner === u.faction && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + f.regenOnOwn * simDt);
    }
    if (u.isHero && u.selfRegen > 0 && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + u.selfRegen * simDt);
    }

    let targetUnit = null, bestUnitDist = 3.4;
    for (let j = 0; j < state.units.length; j++) {
      const other = state.units[j];
      if (other.faction === u.faction || other.hp <= 0) continue;
      const d = Math.hypot(other.wx - u.wx, other.wy - u.wy);
      if (d < bestUnitDist) { bestUnitDist = d; targetUnit = other; }
    }

    let targetTile = null, bestTileScore = 9999;
    if (!targetUnit || bestUnitDist > u.range + 0.8) {
      for (const t of state.tiles) {
        if (t.isVoid || t.owner === u.faction) continue;
        const d = Math.hypot(t.wx - u.wx, t.wy - u.wy);
        let weight = d;
        if (t.isGoldNode && state.voidOpen) weight *= 0.52;
        else if (t.resourceType && !t.isVoid) weight *= 0.62;
        else if (t.tower && t.tower.isCastle) weight *= 0.85;
        else if (t.tower) weight *= 0.82;
        else if (u.type === 'scout' && !t.tower) weight *= 0.70;
        if (t.owner === leaderId && maxPct > 45 && u.faction !== leaderId) weight *= 0.78;
        if (weight < bestTileScore) { bestTileScore = weight; targetTile = t; }
      }
    }

    let attacked = false;
    if (targetUnit && bestUnitDist <= u.range) {
      attacked = true;
      if (u.atkTimer <= 0) { u.atkTimer = u.atkCd; performUnitAttack(u, targetUnit, null); }
    } else if (targetTile && targetTile.tower && targetTile.owner !== u.faction) {
      const dTower = Math.hypot(targetTile.wx - u.wx, targetTile.wy - u.wy);
      if (dTower <= Math.max(u.range, 0.74)) {
        attacked = true;
        if (u.atkTimer <= 0) { u.atkTimer = u.atkCd; performUnitAttack(u, null, targetTile); }
      }
    }

    if (!attacked) {
      let destX = u.wx, destY = u.wy;
      if (targetUnit && (!targetTile || bestUnitDist < 2.0)) {
        const tAx = worldToAxial(targetUnit.wx, targetUnit.wy);
        const tTile = state.tileMap.get(tileKey(tAx.q, tAx.r));
        if (state.stageId >= 2 && curTile && tTile && hexDist(curTile.q, curTile.r, tTile.q, tTile.r) > 1) {
          const wp = findNextStepTile(curTile, tTile);
          destX = wp.wx; destY = wp.wy;
        } else {
          destX = targetUnit.wx; destY = targetUnit.wy;
        }
      } else if (targetTile) {
        if (curTile && (state.stageId >= 2 || !state.voidOpen) && hexDist(curTile.q, curTile.r, targetTile.q, targetTile.r) > 1) {
          const wp = findNextStepTile(curTile, targetTile);
          destX = wp.wx; destY = wp.wy;
        } else {
          destX = targetTile.wx; destY = targetTile.wy;
        }
      }

      const dx = destX - u.wx, dy = destY - u.wy;
      const dist = Math.hypot(dx, dy);
      const effSpeed = u.speed * (u.boostTimer > 0 ? 1.55 : 1.0) * (u.slowTimer > 0 ? 0.6 : 1.0);
      if (dist > 0.04) {
        const step = Math.min(dist, effSpeed * simDt);
        const nx = u.wx + (dx / dist) * step;
        const ny = u.wy + (dy / dist) * step;
        const nextAx = worldToAxial(nx, ny);
        const nextTile = state.tileMap.get(tileKey(nextAx.q, nextAx.r));
        if (nextTile && !nextTile.isVoid) { u.wx = nx; u.wy = ny; }
        else if (curTile) {
          // Gently pull back toward valid tile center
          u.wx += (curTile.wx - u.wx) * Math.min(1, simDt * 4);
          u.wy += (curTile.wy - u.wy) * Math.min(1, simDt * 4);
        }
      }

      for (let j = i + 1; j < state.units.length; j++) {
        const other = state.units[j];
        if (other.faction !== u.faction) continue;
        const sx = u.wx - other.wx, sy = u.wy - other.wy;
        const sd = Math.hypot(sx, sy);
        if (sd > 0.001 && sd < 0.30) {
          const push = (0.30 - sd) * 0.45 * simDt * 8;
          const ux2 = u.wx + (sx / sd) * push, uy2 = u.wy + (sy / sd) * push;
          const ax2 = worldToAxial(ux2, uy2);
          const t2 = state.tileMap.get(tileKey(ax2.q, ax2.r));
          if (t2 && !t2.isVoid) { u.wx = ux2; u.wy = uy2; }
        }
      }
    }

    const standAx = worldToAxial(u.wx, u.wy);
    const standTile = state.tileMap.get(tileKey(standAx.q, standAx.r));
    if (standTile && !standTile.isVoid && standTile.owner !== u.faction && !standTile.tower) {
      standTile.owner = u.faction;
      standTile.captureAnim = 1.0;
      territoryDirty = true;
      spawnParticles(standTile.wx, standTile.wy, f.colorLight, 4);
      if (u.faction === state.playerFaction) {
        if (standTile.resourceType && RESOURCE_NODES[standTile.resourceType]) {
          const rSpec = RESOURCE_NODES[standTile.resourceType];
          AudioFX.resourceCapture();
          addFloatingText(standTile.wx, standTile.wy - 0.35, `ยึด ${rSpec.name} +${rSpec.income}🪙/s`, rSpec.color);
        } else if (Math.random() < 0.35) {
          AudioFX.capture();
        }
      }
    }
  }

  if (deadUnits.size > 0) {
    state.units = state.units.filter(u => {
      if (deadUnits.has(u.id) || u.hp <= 0) {
        if (u.isHero && state.factions[u.faction]) {
          const hIdx = u.heroIdx || 0;
          const fac = state.factions[u.faction];
          if (fac.heroes && fac.heroes[hIdx]) fac.heroes[hIdx].alive = false;
          spawnParticles(u.wx, u.wy, '#fb7185', 18);
          if (u.faction === state.playerFaction) {
            const spec = getHeroSpec(fac.key, hIdx);
            AudioFX.towerDestroy();
            addFloatingText(u.wx, u.wy - 0.4, `💀 ${spec.shortName} ล้มแล้ว! กดซื้อเกิดใหม่ที่ฐาน`, '#fb7185');
            updateHeroPanel();
          }
        }
        return false;
      }
      return true;
    });
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    if (p.targetUnit && p.targetUnit.hp > 0) {
      p.tx = p.targetUnit.wx;
      p.ty = p.targetUnit.wy;
    }
    const dx = p.tx - p.wx, dy = p.ty - p.wy;
    const dist = Math.hypot(dx, dy);
    const step = p.speed * simDt;
    if (dist <= step + 0.1) {
      if (p.aoe > 0) {
        spawnParticles(p.tx, p.ty, p.color, 9);
        if (p.faction === state.playerFaction) {
          if (p.slowDur > 0) AudioFX.freeze();
          else AudioFX.explosion();
        }
        for (const other of state.units) {
          if (other.faction !== p.faction && other.hp > 0) {
            if (Math.hypot(other.wx - p.tx, other.wy - p.ty) <= p.aoe) {
              other.hp -= p.dmg;
              other.hitFlash = 1.0;
              if (p.slowDur > 0) other.slowTimer = Math.max(other.slowTimer || 0, p.slowDur);
            }
          }
        }
      } else if (p.targetUnit && p.targetUnit.hp > 0) {
        p.targetUnit.hp -= p.dmg;
        p.targetUnit.hitFlash = 1.0;
        if (p.slowDur > 0) {
          p.targetUnit.slowTimer = Math.max(p.targetUnit.slowTimer || 0, p.slowDur);
          if (p.faction === state.playerFaction) AudioFX.freeze();
        }
        spawnParticles(p.tx, p.ty, p.color, 4);
      } else if (p.targetTile && p.targetTile.tower) {
        damageTower(p.targetTile, p.dmg * p.towerMult, p.faction);
        territoryDirty = true;
      }
      state.projectiles.splice(i, 1);
    } else {
      p.wx += (dx / dist) * step;
      p.wy += (dy / dist) * step;
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.wx += pt.vx * simDt; pt.wy += pt.vy * simDt; pt.life -= simDt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.wy -= simDt * 0.7; ft.life -= simDt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  if (territoryDirty) { recalcTerritory(); checkWinConditions(); }

  state.uiSyncTimer += dt;
  if (state.uiSyncTimer >= 0.1) { state.uiSyncTimer = 0; updateHUD(); }
}

function performUnitAttack(attacker, targetUnit, targetTile) {
  const f = state.factions[attacker.faction];
  if (attacker.ranged) {
    const tx = targetUnit ? targetUnit.wx : targetTile.wx;
    const ty = targetUnit ? targetUnit.wy : targetTile.wy;
    state.projectiles.push({
      faction: attacker.faction, wx: attacker.wx, wy: attacker.wy, tx, ty,
      speed: attacker.isHero ? 6.8 : 5.5,
      dmg: attacker.dmg,
      towerMult: attacker.towerMult,
      color: attacker.isHero ? (attacker.auraColor || f.colorLight) : f.colorLight,
      radius: attacker.isHero ? 5.6 : 3.8,
      aoe: attacker.isHero ? (attacker.aoe || 0) : 0,
      slowDur: attacker.isHero ? (attacker.slowDur || 0) : 0,
      targetUnit, targetTile
    });
    if (attacker.faction === state.playerFaction) {
      if (attacker.isHero) AudioFX.defenseShoot(f.key);
      else AudioFX.shoot();
    }
    return;
  }
  if (targetUnit) {
    if (attacker.aoe > 0) {
      spawnParticles(targetUnit.wx, targetUnit.wy, '#ffd54f', 9);
      for (const other of state.units) {
        if (other.faction !== attacker.faction && other.hp > 0) {
          if (Math.hypot(other.wx - targetUnit.wx, other.wy - targetUnit.wy) <= attacker.aoe) {
            other.hp -= attacker.dmg; other.hitFlash = 1.0;
          }
        }
      }
    } else {
      targetUnit.hp -= attacker.dmg; targetUnit.hitFlash = 1.0;
      spawnParticles(targetUnit.wx, targetUnit.wy, f.colorLight, 3);
    }
    if (attacker.faction === state.playerFaction && Math.random() < 0.3) AudioFX.hit();
  } else if (targetTile && targetTile.tower) {
    damageTower(targetTile, attacker.dmg * attacker.towerMult, attacker.faction);
    if (attacker.faction === state.playerFaction) AudioFX.hit();
  }
}

function damageTower(tile, dmg, attackerFactionId) {
  if (!tile.tower) return;
  tile.tower.hp -= dmg;
  tile.tower.bounce = 0.5;
  spawnParticles(tile.wx, tile.wy, '#ffae42', 5);

  if (tile.tower.hp <= 0) {
    const wasCastle = tile.tower.isCastle;
    const oldOwner = tile.owner;
    tile.tower = null;
    tile.owner = attackerFactionId;
    tile.captureAnim = 1.0;
    spawnParticles(tile.wx, tile.wy, '#ffd54f', 18);
    if (attackerFactionId === state.playerFaction || oldOwner === state.playerFaction) {
      AudioFX.towerDestroy();
    }

    if (state.selectedTileKey === tile.key) { state.selectedTileKey = null; updateInspector(); }

    if (wasCastle && oldOwner >= 0) {
      const defeated = state.factions[oldOwner];
      defeated.alive = false;
      for (const t of state.tiles) {
        if (t.owner === oldOwner && t.tower) t.tower = null;
      }
      showBanner(`${defeated.fullName} FALLEN!`, `${state.factions[attackerFactionId].fullName} ทำลายปราสาทหลักสำเร็จ!`, 3.5);
      AudioFX.event();
    }
    recalcTerritory();
    checkWinConditions();
  }
}

function checkWinConditions() {
  if (state.gameOver) return;
  const aliveFactions = state.factions.filter(f => f.alive);

  const domWinner = state.factions.find(f => f.alive && f.percent >= WIN_PERCENT);
  if (domWinner) { triggerGameOver(domWinner.id, `ยึดครองพื้นที่ได้ถึง ${domWinner.percent}% ของเกาะ!`); return; }

  if (aliveFactions.length === 1) { triggerGameOver(aliveFactions[0].id, 'ทำลายปราสาทหลักของทุกอาณาจักรสำเร็จ!'); return; }

  if (!state.factions[state.playerFaction].alive) {
    const leader = [...aliveFactions].sort((a, b) => b.percent - a.percent)[0];
    triggerGameOver(leader ? leader.id : -1, 'ปราสาทหลักของคุณถูกทำลายลงแล้ว');
  }
}

function triggerGameOver(winnerId, reason) {
  state.gameOver = true;
  AudioFX.stopBGM();
  const playerWon = winnerId === state.playerFaction;
  const playerF = state.factions[state.playerFaction];
  const winnerF = winnerId >= 0 ? state.factions[winnerId] : null;

  document.getElementById('endEmoji').textContent = playerWon ? '👑' : '💥';
  document.getElementById('endTitle').textContent = playerWon ? 'VICTORY!' : 'DEFEAT';
  document.getElementById('endTitle').className = `text-2xl sm:text-3xl font-extrabold ${playerWon ? 'text-amber-300' : 'text-rose-400'}`;
  document.getElementById('endSubtitle').textContent = playerWon
    ? `${playerF.fullName} ครองเกาะสำเร็จ — ${reason}`
    : `${winnerF ? winnerF.fullName : 'ศัตรู'} เป็นผู้ชนะ — ${reason}`;

  document.getElementById('endStats').innerHTML = `
    <div class="flex justify-between"><span>ระยะเวลาสงคราม</span><span class="font-bold text-amber-300">YEAR ${Math.floor(state.year)}</span></div>
    <div class="flex justify-between"><span>พื้นที่ของคุณ</span><span class="font-bold">${playerF.percent}%</span></div>
    <div class="flex justify-between"><span>ป้อมที่สร้างทั้งหมด</span><span class="font-bold">${playerF.towersBuilt} ป้อม</span></div>
    <div class="flex justify-between"><span>ทหารที่ปล่อยลงสนาม</span><span class="font-bold">${playerF.unitsSpawned} ตัว</span></div>
  `;
  document.getElementById('gameOverModal').classList.remove('hidden');
  if (playerWon) AudioFX.victory();
  else AudioFX.defeat();
}
