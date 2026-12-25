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
  const f = state.factions[factionId];
  if (!f) return;
  const maxUnits = getCastleEraSpec(f.castleEra).unitCap;
  const factionUnits = state.units.filter(u => u.faction === factionId).length;
  if (factionUnits >= maxUnits) return;

  const spec = getUnitSpecForFaction(unitType, f.key);
  const lvMult = 1 + (level - 1) * 0.30;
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
    slowDur: spec.slowDur || 0,
    selfRegen: (spec.selfRegen || 0) * (1 + (level - 1) * 0.2),
    hitFlash: 0,
    boostTimer: 0,
    slowTimer: 0,
    lastHitBy: -1,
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

    // AI Castle Evolution (Era 2 & Era 3)
    if ((f.castleEra || 1) < MAX_CASTLE_ERA && myTowers.length >= 4 && Math.random() < diff.aiUpgradeChance * 0.45) {
      if (upgradeCastleEra(f.id)) continue;
    }

    // AI War Horn (All-in push when army is big)
    if ((f.hornCooldown || 0) <= 0 && (f.hornTimer || 0) <= 0 && f.gold >= WAR_HORN_CONFIG.cost + 70 && Math.random() < diff.aiHeroChance * 0.4) {
      const myUnitsCount = state.units.filter(u => u.faction === f.id && u.hp > 0).length;
      if (myUnitsCount >= 12 && triggerWarHorn(f.id)) continue;
    }

    // AI Clan Titan summoning (late-game, up to 2 in Era 3)
    const maxTitans = getCastleEraSpec(f.castleEra).maxTitans;
    if (state.year >= TITAN_UNLOCK_YEAR + 15 && getFactionTitanCount(f.id) < maxTitans && (f.titanCooldown || 0) <= 0) {
      const tSpec = getTitanSpec(f.key);
      if (f.gold >= tSpec.cost + 35 && Math.random() < diff.aiHeroChance * 0.75) {
        if (summonClanTitan(f.id)) continue;
      }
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
      if (canBuildType('shrine') && (typeCounts.shrine || 0) < 3 && f.gold >= 70 && roll < 0.26) chosenId = 'shrine';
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
      if (f.hornCooldown > 0) f.hornCooldown = Math.max(0, f.hornCooldown - simDt);
      if (f.hornTimer > 0) f.hornTimer = Math.max(0, f.hornTimer - simDt);
      if (f.titanCooldown > 0) f.titanCooldown = Math.max(0, f.titanCooldown - simDt);
      if (f.bossBuffTimer > 0) f.bossBuffTimer = Math.max(0, f.bossBuffTimer - simDt);
    }
  }
  const newBmTier = getBloodMoonTier(state.year);
  if (newBmTier > (state.bloodMoonTier || 0)) {
    state.bloodMoonTier = newBmTier;
    AudioFX.bloodMoon();
    showBanner(`🌑 โหมดเดือด BLOOD MOON ระดับ ${newBmTier}!`, `ดาเมจทุกฝ่าย +${newBmTier * 15}% • ป้อมเปราะขึ้น +${newBmTier * 20}%`, 4.5);
  }
  if (state.rallyFlag) {
    state.rallyFlag.timer -= simDt;
    if (state.rallyFlag.timer <= 0) state.rallyFlag = null;
  }
  if (!state.bossAlive && state.voidOpen && state.year >= state.nextBossYear) {
    spawnElementalBoss();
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
    const eraSpec = getCastleEraSpec(f.castleEra);

    if (t.tower.isCastle) {
      if (t.tower.upgradeTimer > 0) {
        t.tower.upgradeTimer = Math.max(0, t.tower.upgradeTimer - simDt);
        if (t.tower.upgradeTimer <= 0) {
          f.castleEra = Math.min(MAX_CASTLE_ERA, (f.castleEra || 1) + 1);
          const newEra = getCastleEraSpec(f.castleEra);
          const newMax = Math.round(520 * f.hpMult * newEra.hpMult);
          const gain = Math.max(0, newMax - t.tower.maxHp);
          t.tower.maxHp = newMax;
          t.tower.hp = Math.min(newMax, t.tower.hp + gain + 120);
          t.tower.level = f.castleEra;
          t.tower.bounce = 1.0;
          spawnParticles(t.wx, t.wy, '#ffd54f', 26);
          if (t.owner === state.playerFaction) {
            AudioFX.victory();
            showBanner(`🏰 ปราสาทขึ้นสู่ ${newEra.name}!`, newEra.desc, 3.6);
            updateHeroPanel();
          } else {
            AudioFX.event();
            addFloatingText(t.wx, t.wy - 0.55, `🏰 ${f.thaiName} ขึ้นยุค ${f.castleEra}!`, '#ffd54f');
          }
        }
      }
      t.tower.spawnTimer -= simDt * eraSpec.spawnRateMult;
      if (t.tower.spawnTimer <= 0) {
        t.tower.spawnTimer = t.tower.spawnInterval;
        spawnUnit(t.owner, 'footman', t.wx, t.wy, f.castleEra || 1);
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
        const rateMult = (1 + (t.tower.level - 1) * 0.25) * eraSpec.spawnRateMult;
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

    const f = u.faction >= 0 ? state.factions[u.faction] : null;
    const curAxial = worldToAxial(u.wx, u.wy);
    const curTile = state.tileMap.get(tileKey(curAxial.q, curAxial.r));

    if (u.boostTimer > 0) u.boostTimer = Math.max(0, u.boostTimer - simDt);
    if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - simDt);
    if (!u.isBoss && curTile && curTile.isBoostPad) {
      if (u.boostTimer <= 0.2) spawnParticles(u.wx, u.wy, '#38bdf8', 3);
      u.boostTimer = 2.6;
    }
    if (f && f.regenOnOwn > 0 && curTile && curTile.owner === u.faction && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + f.regenOnOwn * simDt);
    }
    if (u.selfRegen > 0 && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + u.selfRegen * simDt);
    }

    const rallyActive = !u.isBoss && u.faction === state.playerFaction && state.rallyFlag;
    let targetUnit = null, bestUnitDist = u.isBoss ? 4.5 : 3.4;
    for (let j = 0; j < state.units.length; j++) {
      const other = state.units[j];
      if (other.faction === u.faction || other.hp <= 0) continue;
      const d = Math.hypot(other.wx - u.wx, other.wy - u.wy);
      if (d < bestUnitDist) { bestUnitDist = d; targetUnit = other; }
    }

    let targetTile = null, bestTileScore = 9999;
    if (!u.isBoss) {
      if (rallyActive) {
        const rallyTile = state.tileMap.get(tileKey(state.rallyFlag.q, state.rallyFlag.r));
        const dToRally = Math.hypot(state.rallyFlag.wx - u.wx, state.rallyFlag.wy - u.wy);
        if (dToRally > 2.4 && rallyTile && !rallyTile.isVoid) {
          targetTile = rallyTile;
        } else {
          for (const t of state.tiles) {
            if (t.isVoid || t.owner === u.faction) continue;
            const dFromRally = Math.hypot(t.wx - state.rallyFlag.wx, t.wy - state.rallyFlag.wy);
            if (dFromRally > 4.2) continue;
            let weight = dFromRally + Math.hypot(t.wx - u.wx, t.wy - u.wy) * 0.35;
            if (t.tower) weight *= 0.72;
            if (weight < bestTileScore) { bestTileScore = weight; targetTile = t; }
          }
          if (!targetTile && rallyTile && !rallyTile.isVoid) targetTile = rallyTile;
        }
      } else if (!targetUnit || bestUnitDist > u.range + 0.8) {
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
    }

    let attacked = false;
    if (targetUnit && bestUnitDist <= u.range) {
      attacked = true;
      if (u.atkTimer <= 0) { u.atkTimer = u.atkCd; performUnitAttack(u, targetUnit, null); }
    } else if (!u.isBoss && targetTile && targetTile.tower && targetTile.owner !== u.faction) {
      const dTower = Math.hypot(targetTile.wx - u.wx, targetTile.wy - u.wy);
      if (dTower <= Math.max(u.range, 0.74)) {
        attacked = true;
        if (u.atkTimer <= 0) { u.atkTimer = u.atkCd; performUnitAttack(u, null, targetTile); }
      }
    }

    if (!attacked) {
      let destX = u.wx, destY = u.wy;
      if (u.isBoss) {
        const dFromCenter = Math.hypot(u.wx, u.wy);
        if (dFromCenter > BOSS_CONFIG.leashRadius) {
          destX = 0; destY = 0;
        } else if (targetUnit) {
          destX = targetUnit.wx; destY = targetUnit.wy;
        } else if (dFromCenter > 0.35) {
          destX = 0; destY = 0;
        }
      } else if (rallyActive && targetTile && Math.hypot(state.rallyFlag.wx - u.wx, state.rallyFlag.wy - u.wy) > 2.4 && (!targetUnit || bestUnitDist > u.range + 0.5)) {
        if (curTile && (state.stageId >= 2 || !state.voidOpen) && hexDist(curTile.q, curTile.r, targetTile.q, targetTile.r) > 1) {
          const wp = findNextStepTile(curTile, targetTile);
          destX = wp.wx; destY = wp.wy;
        } else {
          destX = targetTile.wx; destY = targetTile.wy;
        }
      } else if (targetUnit && (!targetTile || bestUnitDist < 2.0)) {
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
      const bossSpeedMult = (f && f.bossBuffTimer > 0) ? 1.20 : 1.0;
      const hornSpeedMult = (f && f.hornTimer > 0) ? WAR_HORN_CONFIG.speedMult : 1.0;
      const effSpeed = u.speed * bossSpeedMult * hornSpeedMult * (u.boostTimer > 0 ? 1.55 : 1.0) * (u.slowTimer > 0 ? 0.6 : 1.0);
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

    if (!u.isBoss && f) {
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
        } else if (u.isTitan && state.factions[u.faction]) {
          const fac = state.factions[u.faction];
          fac.titanAlive = false;
          spawnParticles(u.wx, u.wy, '#fb923c', 28);
          AudioFX.towerDestroy();
          if (u.faction === state.playerFaction) {
            addFloatingText(u.wx, u.wy - 0.5, '💥 ไททันล้มลงแล้ว!', '#fb7185');
          }
        } else if (u.isBoss) {
          state.bossAlive = false;
          state.nextBossYear = state.year + BOSS_RESPAWN_YEARS;
          spawnParticles(u.wx, u.wy, '#c084fc', 36);
          const killer = state.factions[u.lastHitBy];
          if (killer && killer.alive) {
            killer.gold += BOSS_KILL_GOLD;
            killer.bossBuffTimer = BOSS_BUFF_DURATION;
            AudioFX.victory();
            showBanner(`🐉 ${killer.fullName} พิชิตมังกรธาตุ!`, `รับโบนัส +${BOSS_KILL_GOLD}🪙 และบัฟกองทัพ +25% ATK / +20% ความเร็ว (${BOSS_BUFF_DURATION} วิ)`, 4.5);
          } else {
            AudioFX.event();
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
              if (p.faction >= 0) other.lastHitBy = p.faction;
              if (p.slowDur > 0) other.slowTimer = Math.max(other.slowTimer || 0, p.slowDur);
            }
          }
        }
      } else if (p.targetUnit && p.targetUnit.hp > 0) {
        p.targetUnit.hp -= p.dmg;
        p.targetUnit.hitFlash = 1.0;
        if (p.faction >= 0) p.targetUnit.lastHitBy = p.faction;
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
  else if (state.winMode === 'year800' && state.year >= WIN_YEAR_LIMIT) { checkWinConditions(); }

  state.uiSyncTimer += dt;
  if (state.uiSyncTimer >= 0.1) { state.uiSyncTimer = 0; updateHUD(); }
}

function performUnitAttack(attacker, targetUnit, targetTile) {
  const f = attacker.faction >= 0 ? state.factions[attacker.faction] : null;
  const bossMult = (f && f.bossBuffTimer > 0) ? 1.25 : 1.0;
  const hornDmgMult = (f && f.hornTimer > 0) ? WAR_HORN_CONFIG.dmgMult : 1.0;
  const hornTowerMult = (f && f.hornTimer > 0) ? WAR_HORN_CONFIG.towerMult : 1.0;
  const bmDmgMult = 1 + (state.bloodMoonTier || 0) * 0.15;
  const effDmg = Math.round(attacker.dmg * bossMult * hornDmgMult * bmDmgMult);
  const effTowerMult = attacker.towerMult * hornTowerMult;
  const isSpecial = !!(attacker.isHero || attacker.isTitan || attacker.isBoss);
  const projColor = isSpecial ? (attacker.auraColor || (f ? f.colorLight : '#c084fc')) : (f ? f.colorLight : '#ffffff');

  if (attacker.ranged) {
    const tx = targetUnit ? targetUnit.wx : targetTile.wx;
    const ty = targetUnit ? targetUnit.wy : targetTile.wy;
    state.projectiles.push({
      faction: attacker.faction, wx: attacker.wx, wy: attacker.wy, tx, ty,
      speed: isSpecial ? 6.8 : 5.5,
      dmg: effDmg,
      towerMult: effTowerMult,
      color: projColor,
      radius: attacker.isBoss || attacker.isTitan ? 7.2 : (attacker.isHero ? 5.6 : (attacker.aoe > 0 ? 4.4 : 3.8)),
      aoe: attacker.aoe || 0,
      slowDur: attacker.slowDur || 0,
      targetUnit, targetTile
    });
    if (attacker.faction === state.playerFaction && f) {
      if (isSpecial) AudioFX.defenseShoot(f.key);
      else AudioFX.shoot();
    }
    return;
  }
  if (targetUnit) {
    if (attacker.aoe > 0) {
      spawnParticles(targetUnit.wx, targetUnit.wy, attacker.isTitan ? (attacker.auraColor || '#ffd54f') : '#ffd54f', attacker.isTitan ? 14 : 9);
      for (const other of state.units) {
        if (other.faction !== attacker.faction && other.hp > 0) {
          if (Math.hypot(other.wx - targetUnit.wx, other.wy - targetUnit.wy) <= attacker.aoe) {
            other.hp -= effDmg;
            other.hitFlash = 1.0;
            if (attacker.faction >= 0) other.lastHitBy = attacker.faction;
            if (attacker.slowDur > 0) other.slowTimer = Math.max(other.slowTimer || 0, attacker.slowDur);
          }
        }
      }
    } else {
      targetUnit.hp -= effDmg;
      targetUnit.hitFlash = 1.0;
      if (attacker.faction >= 0) targetUnit.lastHitBy = attacker.faction;
      if (attacker.slowDur > 0) targetUnit.slowTimer = Math.max(targetUnit.slowTimer || 0, attacker.slowDur);
      spawnParticles(targetUnit.wx, targetUnit.wy, projColor, 3);
    }
    if (attacker.faction === state.playerFaction && Math.random() < 0.3) AudioFX.hit();
  } else if (targetTile && targetTile.tower) {
    damageTower(targetTile, effDmg * effTowerMult, attacker.faction);
    if (attacker.faction === state.playerFaction) AudioFX.hit();
  }
}

function damageTower(tile, dmg, attackerFactionId) {
  if (!tile.tower) return;
  const bmTowerVuln = 1 + (state.bloodMoonTier || 0) * 0.20;
  tile.tower.hp -= dmg * bmTowerVuln;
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
  const mode = state.winMode || 'territory75';

  if (mode === 'territory75') {
    const domWinner = state.factions.find(f => f.alive && f.percent >= WIN_PERCENT);
    if (domWinner) { triggerGameOver(domWinner.id, `ยึดครองพื้นที่ได้ถึง ${domWinner.percent}% ของเกาะ!`); return; }
  }

  if (aliveFactions.length === 1) {
    triggerGameOver(aliveFactions[0].id, 'ทำลายปราสาทหลักของทุกอาณาจักรราบคาบ!');
    return;
  }

  if (!state.factions[state.playerFaction].alive) {
    const leader = [...aliveFactions].sort((a, b) => b.percent - a.percent || b.tilesOwned - a.tilesOwned)[0];
    triggerGameOver(leader ? leader.id : -1, 'ปราสาทหลักของคุณถูกทำลายลงแล้ว');
    return;
  }

  if (mode === 'year800' && state.year >= WIN_YEAR_LIMIT) {
    const ranked = [...aliveFactions].sort((a, b) => (b.percent - a.percent) || (b.tilesOwned - a.tilesOwned) || (b.gold - a.gold));
    const winner = ranked[0];
    if (winner) {
      triggerGameOver(winner.id, `ครบ ${WIN_YEAR_LIMIT} ปี — ครองพื้นที่สูงสุด (${winner.percent}%)!`);
    }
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
