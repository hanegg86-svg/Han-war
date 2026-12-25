// =========================================================
// 1. MASTER FACTION CATALOG (4 Kingdoms -> pick 3 per match)
// =========================================================
const ALL_FACTIONS = [
  {
    masterId: 0,
    key: 'earth',
    name: 'EARTH',
    fullName: 'EARTH KINGDOM',
    thaiName: 'อาณาจักรดิน',
    color: '#5ad43a',
    colorLight: '#82eb5e',
    colorSide: '#2c821b',
    barColor: '#67e043',
    passiveShort: 'ป้อม & ปราสาทเลือด +25%',
    hpMult: 1.25,
    speedMult: 1.0,
    dmgMult: 1.0,
    regenOnOwn: 0
  },
  {
    masterId: 1,
    key: 'fire',
    name: 'FIRE',
    fullName: 'FIRE KINGDOM',
    thaiName: 'อาณาจักรไฟ',
    color: '#e84135',
    colorLight: '#ff7059',
    colorSide: '#8c1a14',
    barColor: '#ff523b',
    passiveShort: 'ทหารโจมตีแรงขึ้น +18%',
    hpMult: 1.0,
    speedMult: 1.0,
    dmgMult: 1.18,
    regenOnOwn: 0
  },
  {
    masterId: 2,
    key: 'water',
    name: 'WATER',
    fullName: 'WATER KINGDOM',
    thaiName: 'อาณาจักรน้ำ',
    color: '#2b9aff',
    colorLight: '#66c2ff',
    colorSide: '#1158ad',
    barColor: '#36b5ff',
    passiveShort: 'ฟื้นเลือดบนพื้นฝ่ายตัวเอง',
    hpMult: 1.0,
    speedMult: 1.0,
    dmgMult: 1.0,
    regenOnOwn: 3.5
  },
  {
    masterId: 3,
    key: 'wind',
    name: 'WIND',
    fullName: 'WIND KINGDOM',
    thaiName: 'อาณาจักรลม',
    color: '#e6f5ff',
    colorLight: '#ffffff',
    colorSide: '#8db9de',
    barColor: '#c7ecff',
    passiveShort: 'ทหารเดินเร็วขึ้น +20%',
    hpMult: 1.0,
    speedMult: 1.20,
    dmgMult: 1.0,
    regenOnOwn: 0
  }
];

// 3 symmetric 120-degree triangle spawns on MAP_RADIUS=12 island (~1.5x larger map again)
const TRIANGLE_SPAWNS = [
  { q: -9, r: 9 },  // Bottom-Left (Player default comfortable view)
  { q: 0,  r: -9 }, // Top
  { q: 9,  r: 0 }   // Bottom-Right
];

const DEFENSE_SPECS = {
  earth: {
    name: 'ป้อมหินหนามพฤกษา',
    shortName: 'ป้อมหนาม',
    cost: 75,
    hp: 210,
    range: 3.1,
    dmg: 20,
    atkCd: 1.35,
    projSpeed: 6.2,
    projColor: '#67e043',
    projRadius: 5.2,
    aoe: 0.48,
    slowDur: 0,
    desc: 'ยิงหินหนามแรง+ทนทาน (Splash)'
  },
  fire: {
    name: 'ป้อมปืนใหญ่มัจจุราช',
    shortName: 'ปืนไฟ',
    cost: 80,
    hp: 175,
    range: 3.2,
    dmg: 22,
    atkCd: 1.55,
    projSpeed: 5.8,
    projColor: '#ff6b35',
    projRadius: 6.0,
    aoe: 0.85,
    slowDur: 0,
    desc: 'ยิงลูกไฟระเบิดวงกว้าง (AoE)'
  },
  water: {
    name: 'ป้อมผลึกน้ำแข็ง',
    shortName: 'ป้อมน้ำแข็ง',
    cost: 75,
    hp: 185,
    range: 3.3,
    dmg: 14,
    atkCd: 1.15,
    projSpeed: 6.8,
    projColor: '#38bdf8',
    projRadius: 4.8,
    aoe: 0.40,
    slowDur: 2.2,
    desc: 'ยิงผลึกน้ำแข็ง สโลว์ศัตรู 40%'
  },
  wind: {
    name: 'ป้อมหน้าไม้วายุ',
    shortName: 'หน้าไม้ลม',
    cost: 75,
    hp: 165,
    range: 4.0,
    dmg: 12,
    atkCd: 0.72,
    projSpeed: 8.5,
    projColor: '#e0f2fe',
    projRadius: 4.0,
    aoe: 0,
    slowDur: 0,
    desc: 'ยิงรัวระยะไกลที่สุด สกัดศัตรูไว'
  }
};

const RESOURCE_NODES = {
  gold_mine:      { id: 'gold_mine',      name: 'เหมืองทองคำ',      income: 4.5, color: '#fde047', spriteKey: 'res_gold_mine' },
  mana_crystal:   { id: 'mana_crystal',   name: 'ผลึกคริสตัลเวท',   income: 5.5, color: '#c084fc', spriteKey: 'res_mana_crystal' },
  ancient_tree:   { id: 'ancient_tree',   name: 'ต้นไม้โลกโบราณ',  income: 4.0, color: '#4ade80', spriteKey: 'res_ancient_tree' },
  volcanic_forge: { id: 'volcanic_forge', name: 'บ่อหลอมภูเขาไฟ',   income: 6.0, color: '#fb923c', spriteKey: 'res_volcanic_forge' },
  relic_vault:    { id: 'relic_vault',    name: 'วิหารสมบัติโบราณ', income: 8.0, color: '#fbbf24', spriteKey: 'res_relic_vault' }
};

const TOWER_TYPES = [
  { id: 'barracks', key: '1', name: 'ป้อมทหารราบ', shortName: 'ทหารราบ', cost: 40, hp: 145, spawnInterval: 9.5,  spawnCount: 2, unitType: 'footman', desc: 'ปล่อยทหารแนวหน้า 2 ตัว' },
  { id: 'archer',   key: '2', name: 'ป้อมพลธนู',   shortName: 'พลธนู',   cost: 60, hp: 110, spawnInterval: 10.5, spawnCount: 1, unitType: 'archer',  desc: 'ปล่อยหน่วยตีไกลสนับสนุน' },
  { id: 'scout',    key: '3', name: 'ป้อมหน่วยเร็ว', shortName: 'หน่วยเร็ว', cost: 55, hp: 115, spawnInterval: 8.5,  spawnCount: 1, unitType: 'scout',   desc: 'วิ่งไว เน้นยึดพื้นที่ว่าง' },
  { id: 'siege',    key: '4', name: 'ป้อมยักษ์ตีหมู่', shortName: 'ยักษ์',   cost: 100, hp: 170, spawnInterval: 14.5, spawnCount: 1, unitType: 'siege',  desc: 'ยูนิตยักษ์ ตี AoE & พังป้อมไว' },
  { id: 'shrine',   key: '5', name: 'ป้อมทรัพยากร', shortName: 'ทรัพยากร', cost: 70, hp: 120, spawnInterval: 0, spawnCount: 0, incomeBonus: 3, unitType: null, desc: 'เพิ่มรายได้ +3 🪙/วินาที' },
  { id: 'defense',  key: '6', name: 'ป้อมป้องกัน',  shortName: 'ป้อมยิง',  cost: 75, hp: 185, spawnInterval: 0, spawnCount: 0, isDefense: true, unitType: null, desc: 'ยิงสกัดยูนิตศัตรูอัตโนมัติ' }
];

function getTowerSpecForFaction(towerTypeId, factionKey) {
  const base = TOWER_TYPES.find(t => t.id === towerTypeId);
  if (!base) return null;
  if (towerTypeId === 'defense' && factionKey && DEFENSE_SPECS[factionKey]) {
    return { ...base, ...DEFENSE_SPECS[factionKey] };
  }
  return base;
}

const UNIT_SPECS = {
  footman: { hp: 52,  dmg: 9,  speed: 29, range: 18, atkCd: 1.15, radius: 6.5, aoe: 0,  towerMult: 1.0 },
  archer:  { hp: 34,  dmg: 11, speed: 27, range: 72, atkCd: 1.40, radius: 6.0, aoe: 0,  towerMult: 0.9, ranged: true },
  scout:   { hp: 38,  dmg: 8,  speed: 46, range: 17, atkCd: 0.95, radius: 5.8, aoe: 0,  towerMult: 1.15 },
  siege:   { hp: 135, dmg: 20, speed: 20, range: 25, atkCd: 1.75, radius: 10,  aoe: 38, towerMult: 2.0 }
};

const FACTION_UNIT_TRAITS = {
  earth: {
    footman: { hpMult: 1.28, speedMult: 0.92, selfRegen: 2.2, traitText: 'ถึก +28% • ฟื้นเลือดเอง' },
    archer:  { hpMult: 1.18, slowDur: 1.4, traitText: 'ธนูเถาวัลย์สโลว์ • HP +18%' },
    scout:   { hpMult: 1.22, selfRegen: 1.8, traitText: 'HP +22% • ฟื้นเลือดเอง' },
    siege:   { hpMult: 1.30, selfRegen: 4.5, towerMult: 2.25, traitText: 'โกเล็มถึก +30% • ฟื้นเลือดไว' }
  },
  fire: {
    footman: { hpMult: 0.92, dmgMult: 1.24, aoe: 20, traitText: 'ดาบเพลิง ATK +24% • ฟัน AoE' },
    archer:  { dmgMult: 1.22, atkCdMult: 1.10, aoe: 26, traitText: 'ลูกไฟระเบิด AoE • ATK +22%' },
    scout:   { dmgMult: 1.20, speedMult: 1.08, towerMult: 1.45, traitText: 'ATK +20% • เผาป้อมแรง' },
    siege:   { dmgMult: 1.28, aoe: 52, towerMult: 2.55, traitText: 'ระเบิดลาวา AoE กว้าง • พังป้อม x2.55' }
  },
  water: {
    footman: { hpMult: 1.14, slowDur: 1.5, traitText: 'HP +14% • ฟันติดสโลว์' },
    archer:  { rangeMult: 1.18, aoe: 24, slowDur: 2.2, traitText: 'ยิงไกล +18% • น้ำแข็งสโลว์หมู่' },
    scout:   { hpMult: 1.08, speedMult: 1.10, slowDur: 1.8, traitText: 'วิ่งไว +10% • แช่แข็งสโลว์' },
    siege:   { hpMult: 1.15, aoe: 44, slowDur: 2.6, traitText: 'คลื่นน้ำแข็งสโลว์หมู่ 2.6 วิ' }
  },
  wind: {
    footman: { hpMult: 0.88, speedMult: 1.22, atkCdMult: 0.78, traitText: 'วิ่งไว +22% • โจมตีรัว' },
    archer:  { rangeMult: 1.24, atkCdMult: 0.76, traitText: 'ยิงไกลที่สุด +24% • ยิงรัว' },
    scout:   { speedMult: 1.26, atkCdMult: 0.75, traitText: 'เร็วที่สุด +26% • ชิงจุดไวมาก' },
    siege:   { speedMult: 1.28, atkCdMult: 0.82, ranged: true, range: 64, aoe: 34, traitText: 'หอกสายฟ้ายิงไกล AoE • วิ่งไว' }
  }
};

function getUnitSpecForFaction(unitType, factionKey) {
  const base = UNIT_SPECS[unitType];
  if (!base) return null;
  const trait = (FACTION_UNIT_TRAITS[factionKey] && FACTION_UNIT_TRAITS[factionKey][unitType]) || {};
  return {
    ...base,
    hp: Math.round(base.hp * (trait.hpMult || 1)),
    dmg: Math.round(base.dmg * (trait.dmgMult || 1) * 10) / 10,
    speed: Math.round(base.speed * (trait.speedMult || 1)),
    range: trait.range !== undefined ? trait.range : Math.round(base.range * (trait.rangeMult || 1)),
    atkCd: Math.round(base.atkCd * (trait.atkCdMult || 1) * 100) / 100,
    aoe: trait.aoe !== undefined ? trait.aoe : base.aoe,
    towerMult: trait.towerMult !== undefined ? trait.towerMult : base.towerMult,
    ranged: trait.ranged !== undefined ? trait.ranged : !!base.ranged,
    slowDur: trait.slowDur || 0,
    selfRegen: trait.selfRegen || 0,
    traitText: trait.traitText || ''
  };
}

const MAX_HERO_LEVEL = 7;

const HERO_SPECS = {
  earth: [
    {
      name: 'ราชันพฤกษา โกรธา',
      shortName: 'โกรธา',
      spriteType: 'hero',
      summonCost: 110,
      respawnBaseCost: 75,
      hp: 255,
      dmg: 19,
      speed: 30,
      range: 24,
      atkCd: 1.2,
      aoe: 34,
      towerMult: 1.5,
      ranged: false,
      slowDur: 0,
      selfRegen: 4.5,
      auraColor: '#4ade80',
      desc: 'แทงก์สุดแกร่ง ฟื้นเลือดเอง + ทุบค้อน AoE'
    },
    {
      name: 'นักบวชเถาวัลย์ ซิลวานา',
      shortName: 'ซิลวานา',
      spriteType: 'hero2',
      summonCost: 120,
      respawnBaseCost: 80,
      hp: 190,
      dmg: 18,
      speed: 32,
      range: 84,
      atkCd: 1.25,
      aoe: 34,
      towerMult: 1.3,
      ranged: true,
      slowDur: 2.2,
      selfRegen: 3.0,
      auraColor: '#86efac',
      desc: 'ดรูอิดเวทธรรมชาติ ยิงเถาวัลย์สโลว์หมู่ระยะไกล'
    }
  ],
  fire: [
    {
      name: 'จอมทัพเพลิง อิกนิส',
      shortName: 'อิกนิส',
      spriteType: 'hero',
      summonCost: 115,
      respawnBaseCost: 80,
      hp: 215,
      dmg: 25,
      speed: 33,
      range: 25,
      atkCd: 1.1,
      aoe: 42,
      towerMult: 1.65,
      ranged: false,
      slowDur: 0,
      selfRegen: 1.5,
      auraColor: '#fb923c',
      desc: 'ดาบเพลิงฟันหมู่รุนแรง พังป้อมไว'
    },
    {
      name: 'จอมเวทอุกกาบาต ไพรา',
      shortName: 'ไพรา',
      spriteType: 'hero2',
      summonCost: 125,
      respawnBaseCost: 85,
      hp: 175,
      dmg: 24,
      speed: 31,
      range: 92,
      atkCd: 1.35,
      aoe: 48,
      towerMult: 1.5,
      ranged: true,
      slowDur: 0,
      selfRegen: 1.2,
      auraColor: '#f97316',
      desc: 'จอมเวทเพลิงยิงอุกกาบาตระเบิด AoE วงกว้าง'
    }
  ],
  water: [
    {
      name: 'ราชินีเหมันต์ อควาเรีย',
      shortName: 'อควาเรีย',
      spriteType: 'hero',
      summonCost: 110,
      respawnBaseCost: 75,
      hp: 195,
      dmg: 18,
      speed: 31,
      range: 86,
      atkCd: 1.2,
      aoe: 32,
      towerMult: 1.3,
      ranged: true,
      slowDur: 2.2,
      selfRegen: 2.5,
      auraColor: '#38bdf8',
      desc: 'ยิงเวทน้ำแข็งระยะไกล สโลว์ศัตรูเป็นกลุ่ม'
    },
    {
      name: 'ขุนพลคลื่นสมุทร ไทรทัน',
      shortName: 'ไทรทัน',
      spriteType: 'hero2',
      summonCost: 120,
      respawnBaseCost: 80,
      hp: 245,
      dmg: 21,
      speed: 33,
      range: 26,
      atkCd: 1.05,
      aoe: 34,
      towerMult: 1.45,
      ranged: false,
      slowDur: 1.6,
      selfRegen: 3.5,
      auraColor: '#22d3ee',
      desc: 'อัศวินสามง่ามแนวหน้า ถึกทน แทงคลื่นสโลว์ศัตรู'
    }
  ],
  wind: [
    {
      name: 'อัศวินสายลม เซฟีรัส',
      shortName: 'เซฟีรัส',
      spriteType: 'hero',
      summonCost: 110,
      respawnBaseCost: 75,
      hp: 190,
      dmg: 19,
      speed: 50,
      range: 24,
      atkCd: 0.78,
      aoe: 26,
      towerMult: 1.35,
      ranged: false,
      slowDur: 0,
      selfRegen: 2.0,
      auraColor: '#fde047',
      desc: 'วิ่งเร็วที่สุด โจมตีรัว ชิงจุดทรัพยากรไว'
    },
    {
      name: 'แม่ทัพสายฟ้า โวลทาริส',
      shortName: 'โวลทาริส',
      spriteType: 'hero2',
      summonCost: 120,
      respawnBaseCost: 80,
      hp: 180,
      dmg: 20,
      speed: 42,
      range: 96,
      atkCd: 0.92,
      aoe: 26,
      towerMult: 1.35,
      ranged: true,
      slowDur: 0,
      selfRegen: 1.8,
      auraColor: '#facc15',
      desc: 'พลธนูสายฟ้ายิงไกลและรัว คล่องตัวสูง'
    }
  ]
};

function getHeroSpec(factionKey, heroIdx = 0) {
  const list = HERO_SPECS[factionKey] || HERO_SPECS.earth;
  return list[heroIdx] || list[0];
}
function getHeroSpriteUrl(factionKey, heroIdx = 0) {
  const spec = getHeroSpec(factionKey, heroIdx);
  return SPRITE_DATA[`unit_${factionKey}_${spec.spriteType}`] || SPRITE_DATA[`unit_${factionKey}_hero`] || SPRITE_DATA[`unit_${factionKey}_king`] || '';
}
function getHeroRespawnCost(factionKey, level, heroIdx = 0) {
  const spec = getHeroSpec(factionKey, heroIdx);
  return Math.round(spec.respawnBaseCost + (level - 1) * 18);
}
function getHeroUpgradeCost(level) {
  return Math.round(120 + level * 55 + Math.pow(level, 1.7) * 14);
}
function getTowerBuildTime(spec) {
  return Math.max(2.8, Math.round(((spec ? spec.cost : 50) / 18) * 10) / 10);
}
function getTowerUpgradeTime(currentLevel) {
  if (currentLevel === 1) return 4.5;
  if (currentLevel === 2) return 6.5;
  return 9.0;
}
function getHeroStats(faction, level, heroIdx = 0) {
  const spec = getHeroSpec(faction.key, heroIdx);
  const lv = Math.max(1, Math.min(MAX_HERO_LEVEL, level || 1));
  return {
    spec,
    maxHp: Math.round(spec.hp * faction.hpMult * (1 + (lv - 1) * 0.16)),
    dmg: Math.round(spec.dmg * faction.dmgMult * (1 + (lv - 1) * 0.15)),
    selfRegen: spec.selfRegen * (1 + (lv - 1) * 0.10)
  };
}

const SPELL_SPECS = {
  earth: {
    id: 'earth',
    name: 'พฤกษาฟื้นคืน',
    shortName: 'ฟื้นคืน',
    icon: '🌿',
    cost: 95,
    cooldown: 26,
    radius: 2.6,
    color: '#4ade80',
    glowColor: 'rgba(74, 222, 128, 0.32)',
    healPct: 0.45,
    towerRepairPct: 0.35,
    boostDur: 5.0,
    slowDur: 3.0,
    unitDmg: 0,
    towerDmg: 0,
    desc: 'ฮีลทัพ + ซ่อมป้อม + บัฟความเร็ว และสโลว์ศัตรูในพื้นที่'
  },
  fire: {
    id: 'fire',
    name: 'ฝนอุกกาบาต',
    shortName: 'อุกกาบาต',
    icon: '☄️',
    cost: 110,
    cooldown: 28,
    radius: 2.4,
    color: '#f97316',
    glowColor: 'rgba(249, 115, 22, 0.34)',
    healPct: 0,
    towerRepairPct: 0,
    boostDur: 0,
    slowDur: 0,
    unitDmg: 115,
    towerDmg: 135,
    desc: 'เรียกอุกกาบาตถล่มศัตรูและป้อมรุนแรงในพื้นที่'
  },
  water: {
    id: 'water',
    name: 'พายุหิมะเยือกแข็ง',
    shortName: 'พายุหิมะ',
    icon: '❄️',
    cost: 95,
    cooldown: 25,
    radius: 2.8,
    color: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.32)',
    healPct: 0,
    towerRepairPct: 0,
    boostDur: 0,
    slowDur: 6.0,
    unitDmg: 65,
    towerDmg: 55,
    desc: 'สร้างความเสียหายน้ำแข็ง + แช่แข็งสโลว์ศัตรูทั้งพื้นที่ 6 วิ'
  },
  wind: {
    id: 'wind',
    name: 'พายุสายฟ้าคำราม',
    shortName: 'สายฟ้า',
    icon: '⚡',
    cost: 100,
    cooldown: 24,
    radius: 2.6,
    color: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.32)',
    healPct: 0,
    towerRepairPct: 0,
    boostDur: 6.5,
    slowDur: 0,
    unitDmg: 85,
    towerDmg: 75,
    desc: 'ฟาดสายฟ้าใส่ศัตรู + เร่งความเร็วทัพฝ่ายเราในพื้นที่'
  }
};
function getSpellSpec(factionKey) {
  return SPELL_SPECS[factionKey] || SPELL_SPECS.earth;
}

const RALLY_DURATION = 25;
const TITAN_UNLOCK_YEAR = 80;
const BOSS_FIRST_YEAR = 140;
const BOSS_RESPAWN_YEARS = 120;
const BOSS_BUFF_DURATION = 45;
const BOSS_KILL_GOLD = 250;

const BOSS_CONFIG = {
  name: 'มังกรธาตุบรรพกาล',
  hp: 1650,
  dmg: 38,
  speed: 22,
  range: 76,
  atkCd: 1.55,
  aoe: 44,
  selfRegen: 4,
  leashRadius: 3.2,
  auraColor: '#c084fc'
};

const TITAN_SPECS = {
  earth: {
    name: 'ยักษ์ศิลาพฤกษา ไกอา',
    shortName: 'ไททันไกอา',
    cost: 420,
    cooldown: 55,
    hp: 980,
    dmg: 44,
    speed: 20,
    range: 28,
    atkCd: 1.45,
    aoe: 50,
    towerMult: 2.3,
    ranged: false,
    slowDur: 0,
    selfRegen: 8,
    auraColor: '#22c55e',
    desc: 'ไททันแทงก์มหาศาล ฟื้นเลือดไว ทุบป้อมแตกกระจาย'
  },
  fire: {
    name: 'ยักษ์ลาวา อินเฟอร์นัส',
    shortName: 'ไททันไฟ',
    cost: 440,
    cooldown: 55,
    hp: 840,
    dmg: 58,
    speed: 22,
    range: 30,
    atkCd: 1.4,
    aoe: 56,
    towerMult: 2.6,
    ranged: false,
    slowDur: 0,
    selfRegen: 3,
    auraColor: '#ef4444',
    desc: 'ค้อนลาวาทุบ AoE สุดโหด พังป้อมป้องกันไวที่สุด'
  },
  water: {
    name: 'ยักษ์ธารน้ำแข็ง ลิเวียธาน',
    shortName: 'ไททันน้ำแข็ง',
    cost: 420,
    cooldown: 55,
    hp: 900,
    dmg: 42,
    speed: 21,
    range: 46,
    atkCd: 1.4,
    aoe: 52,
    towerMult: 2.2,
    ranged: false,
    slowDur: 3.0,
    selfRegen: 5,
    auraColor: '#0ea5e9',
    desc: 'คลื่นน้ำแข็งแช่แข็งศัตรูทั้งแนวหน้า ถึกทนมาก'
  },
  wind: {
    name: 'ยักษ์พายุสายฟ้า เทมเพสตัส',
    shortName: 'ไททันสายฟ้า',
    cost: 430,
    cooldown: 55,
    hp: 800,
    dmg: 48,
    speed: 29,
    range: 84,
    atkCd: 1.25,
    aoe: 46,
    towerMult: 2.2,
    ranged: true,
    slowDur: 0,
    selfRegen: 4,
    auraColor: '#eab308',
    desc: 'ไททันเวหายิงหอกสายฟ้าระยะไกล พุ่งทะลวงไว'
  }
};
function getTitanSpec(factionKey) {
  return TITAN_SPECS[factionKey] || TITAN_SPECS.earth;
}
function getTitanSpriteUrl(factionKey) {
  return SPRITE_DATA[`unit_${factionKey}_titan`] || '';
}
function getBossSprite() {
  const im = SPRITES['boss_elemental_dragon'];
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

const MAP_RADIUS = 12; // 469 hex tiles (~1.5x+ larger world for epic long tactical matches!)
const VOID_OPEN_YEAR = 100;
const WIN_PERCENT = 75;
const WIN_YEAR_LIMIT = 800;
const WIN_MODES = [
  { id: 'territory75',  badge: '🗺️ ยึด 75%',   name: 'ยึดพื้นที่ 75%',   desc: 'ครองพื้นที่ 75% ก่อนชนะ' },
  { id: 'year800',      badge: '⏳ ครบ 800 ปี', name: 'ครบ 800 ปี',       desc: 'ครบปี 800 พื้นที่สูงสุดชนะ' },
  { id: 'annihilation', badge: '⚔️ ถล่มให้ราบ', name: 'ถล่มให้ราบ',       desc: 'ทำลายปราสาทศัตรูให้หมด' }
];

const MAX_CASTLE_ERA = 3;
const CASTLE_ERAS = [
  { era: 1, name: 'ยุคตั้งถิ่นฐาน', cost: 0,   upgTime: 0,    unitCap: 38, maxTitans: 1, spellCdMult: 1.0,  spawnRateMult: 1.0,  hpMult: 1.0,  desc: 'ยูนิตสูงสุด 38 • ไททัน 1' },
  { era: 2, name: 'ยุคจักรวรรดิ',   cost: 350, upgTime: 8.0,  unitCap: 52, maxTitans: 1, spellCdMult: 0.75, spawnRateMult: 1.12, hpMult: 1.45, desc: 'ยูนิต 52 • คูลดาวน์เวท -25% • ผลิตไว +12%' },
  { era: 3, name: 'ยุคราชันธาตุ',   cost: 650, upgTime: 11.0, unitCap: 68, maxTitans: 2, spellCdMult: 0.55, spawnRateMult: 1.25, hpMult: 2.10, desc: 'ยูนิต 68 • ไททัน 2 ตัว • ผลิตไว +25%' }
];
function getCastleEraSpec(era) {
  return CASTLE_ERAS[Math.max(0, Math.min(MAX_CASTLE_ERA - 1, (era || 1) - 1))];
}

const WAR_HORN_CONFIG = {
  cost: 200,
  cooldown: 60,
  duration: 15,
  speedMult: 1.40,
  dmgMult: 1.35,
  towerMult: 1.80
};

const BLOOD_MOON_YEAR = 500;
function getBloodMoonTier(year) {
  if (year < BLOOD_MOON_YEAR) return 0;
  return 1 + Math.floor((year - BLOOD_MOON_YEAR) / 50);
}

const MAX_TOWERS_PER_TYPE = 4;
const MAX_DEFENSE_TOWERS = 10;
const MAX_TOWER_LEVEL = 4;
function getMaxTowersForType(towerTypeId) {
  return towerTypeId === 'defense' ? MAX_DEFENSE_TOWERS : MAX_TOWERS_PER_TYPE;
}
const BASE_HEX_SIZE = 44;
const ISO_SCALE_Y = 0.66;
const SPEED_STEPS = [0.5, 1, 1.5, 2];

const DIFFICULTIES = [
  {
    id: 'easy',
    name: 'ง่าย',
    badge: '🌱 ง่าย',
    desc: 'เล่นชิล ๆ • AI ช้าและอ่อนลงมาก',
    aiThinkMult: 1.95,
    aiIncomeMult: 0.60,
    aiDmgMult: 0.72,
    aiHpMult: 0.75,
    aiHeroChance: 0.12,
    aiUpgradeChance: 0.16
  },
  {
    id: 'normal',
    name: 'ปกติ',
    badge: '⚔️ ปกติ',
    desc: 'AI คิดช้าลง • พลังรบและรายได้ลดลง',
    aiThinkMult: 1.45,
    aiIncomeMult: 0.78,
    aiDmgMult: 0.85,
    aiHpMult: 0.88,
    aiHeroChance: 0.22,
    aiUpgradeChance: 0.28
  },
  {
    id: 'hard',
    name: 'ยาก',
    badge: '🔥 ยาก',
    desc: 'AI เต็มกำลัง 100% • ท้าทายสูสี',
    aiThinkMult: 1.0,
    aiIncomeMult: 1.0,
    aiDmgMult: 1.0,
    aiHpMult: 1.0,
    aiHeroChance: 0.45,
    aiUpgradeChance: 0.45
  }
];

// =========================================================
// 2. AUDIO ENGINE (Web Audio API — 4-Map BGM + Rich SFX)
// =========================================================
const BGM_THEMES = {
  // Stage 1: เกาะ The Void — Mystical Heroic Adventure (D Dorian, 108 BPM)
  1: {
    bpm: 108,
    melodyWave: 'triangle',
    bassWave: 'sine',
    melodyGain: 0.055,
    bassGain: 0.075,
    arpGain: 0.025,
    drumStyle: 'march',
    // MIDI note numbers (0 = rest), 16-step bar x 2 = 32 steps
    melody: [
      62, 0, 65, 0, 69, 0, 67, 65, 64, 0, 62, 0, 57, 0, 0, 0,
      62, 0, 65, 0, 72, 0, 71, 69, 67, 0, 69, 0, 62, 0, 0, 0
    ],
    bass: [
      38, 0, 0, 0, 38, 0, 45, 0, 36, 0, 0, 0, 43, 0, 40, 0,
      38, 0, 0, 0, 41, 0, 45, 0, 43, 0, 40, 0, 38, 0, 0, 0
    ],
    arp: [
      50, 57, 62, 57, 50, 57, 62, 57, 48, 55, 60, 55, 45, 52, 57, 52,
      50, 57, 62, 57, 53, 57, 65, 57, 43, 50, 55, 50, 50, 57, 62, 57
    ]
  },
  // Stage 2: หมู่เกาะป้อมนภา — Soaring Sky Citadel (C Lydian/Major, 118 BPM)
  2: {
    bpm: 118,
    melodyWave: 'sine',
    bassWave: 'triangle',
    melodyGain: 0.06,
    bassGain: 0.055,
    arpGain: 0.032,
    drumStyle: 'airy',
    melody: [
      72, 0, 76, 0, 79, 0, 78, 79, 81, 0, 79, 0, 76, 0, 0, 0,
      74, 0, 76, 79, 83, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0
    ],
    bass: [
      48, 0, 0, 0, 55, 0, 0, 0, 53, 0, 0, 0, 48, 0, 0, 0,
      50, 0, 0, 0, 55, 0, 0, 0, 53, 0, 55, 0, 48, 0, 0, 0
    ],
    arp: [
      60, 64, 67, 72, 60, 64, 67, 72, 65, 69, 72, 76, 60, 64, 67, 72,
      62, 67, 71, 74, 55, 62, 67, 71, 65, 69, 72, 74, 60, 64, 67, 72
    ]
  },
  // Stage 3: วงแหวนภูเขาไฟ — Intense Volcanic War Drums (E Phrygian, 128 BPM)
  3: {
    bpm: 128,
    melodyWave: 'sawtooth',
    bassWave: 'triangle',
    melodyGain: 0.036,
    bassGain: 0.085,
    arpGain: 0.022,
    drumStyle: 'war',
    melody: [
      64, 0, 65, 0, 64, 62, 59, 0, 64, 0, 67, 0, 65, 0, 64, 0,
      71, 0, 69, 67, 65, 0, 64, 0, 62, 0, 65, 64, 59, 0, 0, 0
    ],
    bass: [
      40, 0, 40, 0, 41, 0, 40, 0, 40, 0, 43, 0, 41, 0, 40, 0,
      40, 0, 40, 0, 41, 0, 43, 0, 38, 0, 41, 0, 40, 0, 35, 0
    ],
    arp: [
      52, 59, 53, 59, 52, 59, 55, 59, 52, 59, 53, 59, 52, 55, 59, 55,
      52, 59, 57, 59, 53, 59, 55, 59, 50, 57, 53, 57, 52, 59, 64, 59
    ]
  },
  // Stage 4: โอเอซิสคริสตัล — Lush Crystal Oasis Chimes (G Major Pentatonic, 102 BPM)
  4: {
    bpm: 102,
    melodyWave: 'sine',
    bassWave: 'sine',
    melodyGain: 0.058,
    bassGain: 0.065,
    arpGain: 0.034,
    drumStyle: 'oasis',
    melody: [
      67, 0, 71, 0, 74, 0, 76, 74, 71, 0, 69, 0, 67, 0, 0, 0,
      74, 0, 76, 0, 79, 0, 76, 74, 71, 0, 74, 0, 67, 0, 0, 0
    ],
    bass: [
      43, 0, 0, 0, 50, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 50, 0, 0, 0, 48, 0, 50, 0, 43, 0, 0, 0
    ],
    arp: [
      55, 59, 62, 67, 59, 62, 67, 71, 60, 64, 67, 72, 55, 59, 62, 67,
      57, 62, 66, 69, 55, 59, 62, 67, 60, 64, 67, 71, 55, 59, 62, 67
    ]
  }
};

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const FACTION_BGM_FILES = {
  earth: 'music/bgm_earth.mp3',
  fire:  'music/bgm_fire.mp3',
  water: 'music/bgm_water.mp3',
  wind:  'music/bgm_wind.mp3'
};
const FACTION_FALLBACK_THEME = { earth: 4, fire: 3, water: 1, wind: 2 };

const AudioFX = {
  ctx: null,
  muted: false,
  bgmMaster: null,
  bgmTimer: null,
  bgmStageId: null,
  bgmStep: 0,
  bgmAudio: null,
  bgmFactionKey: null,
  failedBgmKeys: {},
  noiseBuffer: null,

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.bgmMaster = this.ctx.createGain();
        this.bgmMaster.gain.value = this.muted ? 0 : 0.72;
        this.bgmMaster.connect(this.ctx.destination);
        // Pre-build short white-noise buffer for drums/explosions
        const len = this.ctx.sampleRate * 0.5;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  setMuted(flag) {
    this.muted = flag;
    if (this.bgmMaster && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmMaster.gain.cancelScheduledValues(now);
      this.bgmMaster.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.06);
    }
    if (this.bgmAudio) {
      this.bgmAudio.muted = this.muted;
      this.bgmAudio.volume = this.muted ? 0 : 0.48;
    }
  },

  startFactionBGM(factionKey, stageId = 1) {
    this.unlock();
    const fk = FACTION_BGM_FILES[factionKey] ? factionKey : 'earth';
    const fallbackSid = FACTION_FALLBACK_THEME[fk] || stageId || 1;

    // Already playing this faction's MP3 track
    if (this.bgmAudio && this.bgmFactionKey === fk && !this.bgmAudio.paused) return;

    this.stopBGM();
    this.bgmFactionKey = fk;

    if (this.failedBgmKeys[fk]) {
      this.startBGM(fallbackSid);
      return;
    }

    const audio = new Audio(FACTION_BGM_FILES[fk]);
    audio.loop = true;
    audio.preload = 'auto';
    audio.muted = this.muted;
    audio.volume = this.muted ? 0 : 0.48;
    this.bgmAudio = audio;

    let fellBack = false;
    const fallbackToSynth = () => {
      if (fellBack) return;
      fellBack = true;
      this.failedBgmKeys[fk] = true;
      if (this.bgmAudio === audio) {
        this.bgmAudio = null;
        this.startBGM(fallbackSid);
      }
    };

    audio.addEventListener('error', fallbackToSynth, { once: true });
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback if file is missing or cannot play
        fallbackToSynth();
      });
    }
  },

  startBGM(stageId) {
    this.unlock();
    const sid = BGM_THEMES[stageId] ? stageId : 1;
    if (this.bgmTimer && this.bgmStageId === sid) return;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmStageId = sid;
    this.bgmStep = 0;
    const theme = BGM_THEMES[sid];
    const stepMs = (60 / theme.bpm / 2) * 1000; // 8th-note steps

    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % 32;
      const stepSec = stepMs / 1000;

      const mel = theme.melody[idx];
      if (mel > 0) {
        this._bgmNote(midiToFreq(mel), stepSec * 1.6, theme.melodyWave, theme.melodyGain, 1800, now);
      }
      const bass = theme.bass[idx];
      if (bass > 0) {
        this._bgmNote(midiToFreq(bass), stepSec * 2.2, theme.bassWave, theme.bassGain, 520, now);
      }
      const arp = theme.arp[idx];
      if (arp > 0) {
        this._bgmNote(midiToFreq(arp), stepSec * 0.9, 'sine', theme.arpGain, 2400, now);
      }

      // Rhythm layer per map style
      if (theme.drumStyle === 'war') {
        if (idx % 4 === 0 || idx % 8 === 6) this._bgmKick(now, 0.11, 115, 38);
        if (idx % 4 === 2) this._bgmNoise(now, 0.07, 1400, 0.032);
      } else if (theme.drumStyle === 'march') {
        if (idx % 8 === 0 || idx % 8 === 4) this._bgmKick(now, 0.08, 105, 42);
        if (idx % 4 === 2) this._bgmNoise(now, 0.05, 2200, 0.02);
      } else if (theme.drumStyle === 'airy') {
        if (idx % 8 === 0) this._bgmKick(now, 0.055, 95, 48);
        if (idx % 2 === 1) this._bgmNoise(now, 0.03, 5200, 0.012);
      } else if (theme.drumStyle === 'oasis') {
        if (idx % 8 === 0 || idx % 8 === 5) this._bgmKick(now, 0.06, 98, 45);
        if (idx % 2 === 0) this._bgmNoise(now, 0.035, 4200, 0.015);
      }

      this.bgmStep++;
    };

    tick();
    this.bgmTimer = setInterval(tick, stepMs);
  },

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmStageId = null;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch (_) {}
      this.bgmAudio = null;
    }
    this.bgmFactionKey = null;
  },

  _bgmNote(freq, dur, wave, vol, cutoff, now) {
    if (!this.ctx || !this.bgmMaster) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMaster);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (_) {}
  },

  _bgmKick(now, vol, startF, endF) {
    if (!this.ctx || !this.bgmMaster) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + 0.12);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.bgmMaster);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (_) {}
  },

  _bgmNoise(now, dur, freq, vol) {
    if (!this.ctx || !this.bgmMaster || !this.noiseBuffer) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMaster);
      src.start(now);
      src.stop(now + dur + 0.01);
    } catch (_) {}
  },

  playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.08) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {}
  },

  playNoise(duration, cutoff = 900, gainVal = 0.07) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch (_) {}
  },

  click()    { this.playTone(580, 720, 0.045, 'sine', 0.045); },
  menu()     { this.playTone(480, 320, 0.11, 'triangle', 0.07); setTimeout(() => this.playTone(360, 260, 0.12, 'sine', 0.06), 60); },
  build()    { this.playTone(180, 95, 0.09, 'triangle', 0.10); this.playTone(340, 660, 0.13, 'triangle', 0.09); setTimeout(() => this.playTone(540, 810, 0.12, 'sine', 0.08), 55); },
  upgrade()  { this.playTone(440, 554, 0.10, 'triangle', 0.09); setTimeout(() => this.playTone(554, 659, 0.11, 'triangle', 0.09), 70); setTimeout(() => this.playTone(659, 880, 0.18, 'sine', 0.10), 145); },
  sell()     { this.playTone(760, 1040, 0.08, 'sine', 0.07); setTimeout(() => this.playTone(1040, 1320, 0.11, 'sine', 0.065), 65); },
  capture()  { this.playTone(540, 690, 0.06, 'sine', 0.032); },
  resourceCapture() {
    this.playTone(523, 659, 0.10, 'sine', 0.085);
    setTimeout(() => this.playTone(659, 784, 0.11, 'sine', 0.085), 75);
    setTimeout(() => this.playTone(784, 1047, 0.18, 'triangle', 0.09), 150);
  },
  hit()      { this.playTone(170, 70, 0.06, 'square', 0.02); },
  shoot()    { this.playTone(620, 320, 0.06, 'triangle', 0.025); },
  defenseShoot(factionKey) {
    if (factionKey === 'fire') {
      this.playTone(165, 52, 0.17, 'sawtooth', 0.075);
      this.playNoise(0.14, 700, 0.07);
    } else if (factionKey === 'water') {
      this.playTone(980, 1480, 0.10, 'sine', 0.055);
      setTimeout(() => this.playTone(1320, 880, 0.08, 'triangle', 0.04), 35);
    } else if (factionKey === 'wind') {
      this.playTone(820, 420, 0.065, 'triangle', 0.05);
      this.playNoise(0.05, 3400, 0.03);
    } else {
      // earth thorn boulder
      this.playTone(230, 105, 0.12, 'triangle', 0.075);
      this.playNoise(0.08, 950, 0.04);
    }
  },
  explosion() { this.playTone(120, 38, 0.22, 'sawtooth', 0.07); this.playNoise(0.24, 620, 0.085); },
  freeze()    { this.playTone(1250, 1760, 0.09, 'sine', 0.04); },
  towerDestroy() {
    this.playTone(140, 36, 0.30, 'sawtooth', 0.095);
    this.playNoise(0.32, 520, 0.10);
  },
  error()    { this.playTone(180, 120, 0.14, 'sawtooth', 0.07); },
  rally()    {
    this.playTone(440, 554.37, 0.14, 'triangle', 0.09);
    setTimeout(() => this.playTone(659.25, 880, 0.22, 'triangle', 0.095), 90);
  },
  titan()    {
    this.playTone(95, 52, 0.45, 'sawtooth', 0.12);
    this.playNoise(0.32, 300, 0.11);
    setTimeout(() => this.playTone(196, 293.66, 0.35, 'triangle', 0.10), 160);
  },
  bossRoar() {
    this.playTone(150, 48, 0.55, 'sawtooth', 0.13);
    this.playNoise(0.45, 580, 0.12);
    setTimeout(() => this.playTone(220, 82, 0.42, 'sawtooth', 0.11), 180);
  },
  warHorn() {
    this.playTone(196, 198, 0.22, 'sawtooth', 0.11);
    setTimeout(() => this.playTone(293.66, 296, 0.45, 'sawtooth', 0.12), 180);
    setTimeout(() => this.playTone(392, 396, 0.50, 'triangle', 0.11), 360);
  },
  bloodMoon() {
    this.playTone(110, 55, 0.70, 'sawtooth', 0.13);
    this.playNoise(0.55, 320, 0.12);
    setTimeout(() => this.playTone(164.81, 82.41, 0.60, 'triangle', 0.11), 220);
  },
  spell(fk)  {
    if (fk === 'fire') {
      this.playTone(220, 58, 0.42, 'sawtooth', 0.11);
      this.playNoise(0.36, 420, 0.12);
    } else if (fk === 'water') {
      this.playTone(760, 420, 0.32, 'sine', 0.095);
      this.playNoise(0.28, 1800, 0.08);
      setTimeout(() => this.playTone(980, 620, 0.25, 'triangle', 0.08), 90);
    } else if (fk === 'wind') {
      this.playTone(880, 180, 0.22, 'sawtooth', 0.10);
      this.playNoise(0.24, 2400, 0.11);
      setTimeout(() => this.playTone(620, 1240, 0.22, 'triangle', 0.09), 100);
    } else {
      [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
        setTimeout(() => this.playTone(freq, freq * 1.03, 0.22, 'sine', 0.085), i * 65);
      });
    }
  },
  event()    { this.playTone(260, 520, 0.25, 'triangle', 0.11); setTimeout(() => this.playTone(390, 780, 0.35, 'sine', 0.11), 140); },
  startBattle() {
    this.playTone(293.66, 293.66, 0.18, 'triangle', 0.09);
    setTimeout(() => this.playTone(440, 440, 0.20, 'triangle', 0.095), 120);
    setTimeout(() => this.playTone(587.33, 587.33, 0.36, 'sine', 0.11), 240);
  },
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.01, i === 3 ? 0.45 : 0.16, 'triangle', 0.10), i * 110);
    });
  },
  defeat() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 0.98, i === 3 ? 0.5 : 0.18, 'sine', 0.09), i * 140);
    });
  }
};
