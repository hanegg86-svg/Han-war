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
  winMode: 'territory75',
  playerMasterId: 0,      // Earth
  aiMasterIds: [1, 2]     // Fire, Water
};

let state = {
  stageId: 1,
  difficultyId: 'normal',
  winMode: 'territory75',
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
  rallyTargeting: false,
  rallyFlag: null,
  bossAlive: false,
  nextBossYear: BOSS_FIRST_YEAR,
  bloodMoonTier: 0,
  bannerTimer: 0,
  lastTime: 0,
  ringPhase: 0,
  uiSyncTimer: 0,
  nextUnitId: 1
};

function getCurrentDifficulty() {
  return DIFFICULTIES.find(d => d.id === state.difficultyId) || DIFFICULTIES[1];
}
function getCurrentWinMode() {
  return WIN_MODES.find(m => m.id === state.winMode) || WIN_MODES[0];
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
  state.rallyTargeting = false;
  state.rallyFlag = null;
  state.bossAlive = false;
  state.nextBossYear = BOSS_FIRST_YEAR;
  state.bloodMoonTier = 0;
  state.bannerTimer = 0;

  state.stageId = lobby.stageId;
  state.difficultyId = lobby.difficultyId || 'normal';
  state.winMode = lobby.winMode || 'territory75';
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
      castleEra: 1,
      spellCooldown: 0,
      hornCooldown: 0,
      hornTimer: 0,
      titanCooldown: 0,
      titanAlive: false,
      bossBuffTimer: 0,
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

  const eraSpec = getCastleEraSpec(f.castleEra);
  const bmMult = 1 + (state.bloodMoonTier || 0) * 0.15;
  f.gold -= spell.cost;
  f.spellCooldown = Math.round(spell.cooldown * eraSpec.spellCdMult * 10) / 10;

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
        u.hp -= Math.round(spell.unitDmg * f.dmgMult * bmMult);
        u.hitFlash = 0.25;
        u.lastHitBy = factionId;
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
      damageTower(t, Math.round(spell.towerDmg * f.dmgMult * bmMult), factionId);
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

function getFactionTitanUnit(factionId) {
  return state.units.find(u => u.faction === factionId && u.isTitan && u.hp > 0) || null;
}

function getFactionTitanCount(factionId) {
  return state.units.filter(u => u.faction === factionId && u.isTitan && u.hp > 0).length;
}

function summonClanTitan(factionId) {
  const f = state.factions[factionId];
  if (!f || !f.alive) return false;
  if (state.year < TITAN_UNLOCK_YEAR) return false;
  const maxTitans = getCastleEraSpec(f.castleEra).maxTitans;
  if (getFactionTitanCount(factionId) >= maxTitans) return false;
  if ((f.titanCooldown || 0) > 0) return false;
  const castleTile = getFactionCastleTile(factionId);
  if (!castleTile) return false;

  const spec = getTitanSpec(f.key);
  if (f.gold < spec.cost) return false;

  f.gold -= spec.cost;
  f.titanAlive = true;
  f.titanCooldown = spec.cooldown;
  castleTile.tower.bounce = 1.0;

  const maxHp = Math.round(spec.hp * f.hpMult);
  const dmg = Math.round(spec.dmg * f.dmgMult);
  state.units.push({
    id: state.nextUnitId++,
    faction: factionId,
    type: 'titan',
    isTitan: true,
    level: 1,
    wx: castleTile.wx,
    wy: castleTile.wy + 0.2,
    hp: maxHp,
    maxHp,
    dmg,
    speed: (spec.speed / 34) * f.speedMult,
    range: spec.range / 34,
    atkCd: spec.atkCd,
    atkTimer: 0.2,
    radius: 14,
    aoe: spec.aoe / 34,
    towerMult: spec.towerMult,
    ranged: !!spec.ranged,
    slowDur: spec.slowDur || 0,
    selfRegen: spec.selfRegen,
    auraColor: spec.auraColor,
    hitFlash: 0,
    boostTimer: 0,
    slowTimer: 0,
    lastHitBy: -1,
    bobPhase: Math.random() * Math.PI * 2
  });
  f.unitsSpawned++;

  spawnParticles(castleTile.wx, castleTile.wy, spec.auraColor, 26);
  AudioFX.titan();
  if (factionId === state.playerFaction) {
    addFloatingText(castleTile.wx, castleTile.wy - 0.6, `🗿 อัญเชิญ ${spec.shortName}! -${spec.cost}🪙`, '#ffd54f');
    updateHUD();
  } else {
    showBanner(`🗿 ${spec.name}!`, `${f.fullName} อัญเชิญไททันประจำเผ่าลงสู่สนามรบ!`, 3.2);
  }
  return true;
}

function spawnElementalBoss() {
  if (state.bossAlive) return;
  const center = state.tileMap.get(tileKey(0, 0));
  const wx = center ? center.wx : 0;
  const wy = center ? center.wy : 0;
  state.bossAlive = true;
  state.units.push({
    id: state.nextUnitId++,
    faction: -2,
    type: 'boss',
    isBoss: true,
    level: 1,
    wx,
    wy,
    hp: BOSS_CONFIG.hp,
    maxHp: BOSS_CONFIG.hp,
    dmg: BOSS_CONFIG.dmg,
    speed: BOSS_CONFIG.speed / 34,
    range: BOSS_CONFIG.range / 34,
    atkCd: BOSS_CONFIG.atkCd,
    atkTimer: 0.5,
    radius: 17,
    aoe: BOSS_CONFIG.aoe / 34,
    towerMult: 1.0,
    ranged: true,
    slowDur: 0,
    selfRegen: BOSS_CONFIG.selfRegen,
    auraColor: BOSS_CONFIG.auraColor,
    hitFlash: 0,
    boostTimer: 0,
    slowTimer: 0,
    lastHitBy: -1,
    bobPhase: 0
  });
  spawnParticles(wx, wy, '#c084fc', 30);
  AudioFX.bossRoar();
  showBanner('🐉 มังกรธาตุบรรพกาลปรากฏตัว!', `สังหารบอสกลางเกาะรับ +${BOSS_KILL_GOLD}🪙 และบัฟกองทัพ 45 วิ!`, 4.5);
}

function placeRallyFlag(tile) {
  if (!tile || tile.isVoid) return false;
  state.rallyFlag = {
    q: tile.q,
    r: tile.r,
    wx: tile.wx,
    wy: tile.wy,
    timer: RALLY_DURATION
  };
  spawnParticles(tile.wx, tile.wy, '#fbbf24', 16);
  AudioFX.rally();
  addFloatingText(tile.wx, tile.wy - 0.45, '🚩 ระดมพลที่นี่!', '#fde047');
  return true;
}

function upgradeCastleEra(factionId) {
  const f = state.factions[factionId];
  if (!f || !f.alive) return false;
  if ((f.castleEra || 1) >= MAX_CASTLE_ERA) return false;
  const castleTile = getFactionCastleTile(factionId);
  if (!castleTile || !castleTile.tower) return false;
  if (castleTile.tower.upgradeTimer > 0) return false;

  const nextSpec = getCastleEraSpec((f.castleEra || 1) + 1);
  if (f.gold < nextSpec.cost) return false;

  f.gold -= nextSpec.cost;
  castleTile.tower.upgradeDuration = nextSpec.upgTime;
  castleTile.tower.upgradeTimer = nextSpec.upgTime;
  castleTile.tower.bounce = 0.85;
  spawnParticles(castleTile.wx, castleTile.wy, '#fde047', 16);

  if (factionId === state.playerFaction) {
    AudioFX.click();
    addFloatingText(castleTile.wx, castleTile.wy - 0.5, `🏰 กำลังอัปเกรด ${nextSpec.name} (${nextSpec.upgTime}s)`, '#fde047');
    updateHeroPanel();
    updateHUD();
  }
  return true;
}

function triggerWarHorn(factionId) {
  const f = state.factions[factionId];
  if (!f || !f.alive) return false;
  if ((f.hornCooldown || 0) > 0 || (f.hornTimer || 0) > 0) return false;
  if (f.gold < WAR_HORN_CONFIG.cost) return false;

  f.gold -= WAR_HORN_CONFIG.cost;
  f.hornTimer = WAR_HORN_CONFIG.duration;
  f.hornCooldown = WAR_HORN_CONFIG.cooldown;

  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (u.faction === factionId && u.hp > 0) {
      spawnParticles(u.wx, u.wy, '#f43f5e', 4);
    }
  }

  AudioFX.warHorn();
  const castleTile = getFactionCastleTile(factionId);
  if (factionId === state.playerFaction) {
    if (castleTile) {
      addFloatingText(castleTile.wx, castleTile.wy - 0.6, `📯 แตรสงครามคลั่ง! (${WAR_HORN_CONFIG.duration}s)`, '#fda4af');
    }
    showBanner('📯 แตรสงครามคลั่ง!', 'กองทัพฝ่ายเราบ้าคลั่ง 15 วิ (+40% ความเร็ว • +35% ATK • ตีป้อม x1.8)', 2.8);
    updateHUD();
  } else if (castleTile) {
    addFloatingText(castleTile.wx, castleTile.wy - 0.6, `📯 ${f.thaiName} เป่าแตรคลั่ง!`, '#fda4af');
  }
  return true;
}

