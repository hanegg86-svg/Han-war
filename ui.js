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

  const wContainer = document.getElementById('winModePickerCards');
  if (wContainer) {
    wContainer.innerHTML = WIN_MODES.map(m => {
      const active = (lobby.winMode || 'territory75') === m.id;
      return `
        <button data-winmode="${m.id}" class="pick-winmode rounded-2xl p-2 border-2 transition flex flex-col items-center text-center ${
          active ? 'border-emerald-400 bg-emerald-500/20 shadow-lg' : 'border-white/15 bg-slate-900/55 hover:border-white/40 opacity-75 hover:opacity-100'
        }">
          <span class="text-xs font-extrabold text-white leading-tight">${m.badge}</span>
          <span class="text-[9px] text-sky-100/80 mt-0.5 leading-tight">${m.desc}</span>
        </button>
      `;
    }).join('');

    wContainer.querySelectorAll('.pick-winmode').forEach(btn => {
      btn.addEventListener('click', () => {
        AudioFX.unlock();
        AudioFX.click();
        lobby.winMode = btn.dataset.winmode;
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
    const uSpec = t.unitType ? getUnitSpecForFaction(t.unitType, pf.key) : null;
    const tip = uSpec && uSpec.traitText ? `${t.name} (${t.cost}🪙) — ${uSpec.traitText}` : `${t.name} (${t.cost}🪙) — ${t.desc}`;
    const maxCap = getMaxTowersForType(t.id);
    return `
      <button data-tower="${t.id}" title="${tip}" class="tower-btn relative flex flex-col items-center justify-center min-w-0 px-0.5 sm:px-1.5 py-1 rounded-xl border-2 border-white/15 bg-slate-900/80 text-white overflow-hidden">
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
    const uSpec = spec && spec.unitType ? getUnitSpecForFaction(spec.unitType, f.key) : null;
    const extra = uSpec && uSpec.traitText ? uSpec.traitText : (spec ? spec.desc : '');
    document.getElementById('inspStats').textContent = `HP ${Math.ceil(tile.tower.hp)}/${tile.tower.maxHp} • ${extra}`;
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

  // Sync Castle Evolution row inside Hero/Castle panel
  const cLabel = document.getElementById('castleEraLabel');
  const cDesc = document.getElementById('castleEraDesc');
  const cBtn = document.getElementById('castleUpgradeBtn');
  if (cLabel && cDesc && cBtn) {
    const era = pf.castleEra || 1;
    const curEra = getCastleEraSpec(era);
    const castleTile = getFactionCastleTile(state.playerFaction);
    const cUpgrading = castleTile && castleTile.tower && castleTile.tower.upgradeTimer > 0;
    cLabel.textContent = `🏰 ปราสาทหลัก: ยุค ${era}/${MAX_CASTLE_ERA} (${curEra.name})`;
    cDesc.textContent = curEra.desc;
    if (cUpgrading) {
      cBtn.textContent = `กำลังอัป (${castleTile.tower.upgradeTimer.toFixed(1)}s)`;
      cBtn.disabled = true;
    } else if (era >= MAX_CASTLE_ERA) {
      cBtn.textContent = `MAX ยุค ${MAX_CASTLE_ERA}`;
      cBtn.disabled = true;
    } else {
      const nextEra = getCastleEraSpec(era + 1);
      cBtn.textContent = `อัปยุค ${era + 1} (${nextEra.cost}🪙)`;
      cBtn.disabled = pf.gold < nextEra.cost || !castleTile;
    }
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
    const showBannerMode = state.spellTargeting || state.rallyTargeting;
    banner.classList.toggle('hidden', !showBannerMode);
    if (targetText) {
      if (state.spellTargeting) {
        targetText.textContent = `${sp.icon} แตะบนแผนที่เพื่อร่าย "${sp.name}" (${sp.cost}🪙)`;
      } else if (state.rallyTargeting) {
        targetText.textContent = '🚩 แตะช่องบนแผนที่เพื่อปักธงระดมพล (สั่งทัพบุกจุดเดียว 25 วิ)';
      }
    }
  }

  // Sync Titan quick button (supports up to 2 Titans in Castle Era 3)
  const tSpec = getTitanSpec(pf.key);
  const tBtn = document.getElementById('titanQuickBtn');
  const tImg = document.getElementById('titanQuickImg');
  const tBadge = document.getElementById('titanQuickBadge');
  if (tImg && tImg.dataset.fk !== pf.key) {
    tImg.src = getTitanSpriteUrl(pf.key);
    tImg.dataset.fk = pf.key;
  }
  const tLocked = state.year < TITAN_UNLOCK_YEAR;
  const maxTitans = getCastleEraSpec(pf.castleEra).maxTitans;
  const tCount = getFactionTitanCount(state.playerFaction);
  const tFull = tCount >= maxTitans;
  const tCd = pf.titanCooldown || 0;
  if (tBtn) {
    tBtn.title = `🗿 ${tSpec.name} (${tSpec.cost}🪙 • ${tCount}/${maxTitans} ตัว • ปลดล็อกปี ${TITAN_UNLOCK_YEAR}) — ${tSpec.desc} (T)`;
    tBtn.disabled = !tFull && (tLocked || tCd > 0 || pf.gold < tSpec.cost || !getFactionCastleTile(state.playerFaction));
  }
  if (tBadge) {
    if (tFull) {
      tBadge.textContent = maxTitans > 1 ? `🗿 ${tCount}/${maxTitans}` : '🗿 ในสนาม';
      tBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-emerald-300 leading-tight whitespace-nowrap';
    } else if (tLocked) {
      tBadge.textContent = `🔒 ปี ${TITAN_UNLOCK_YEAR}`;
      tBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-slate-400 leading-tight whitespace-nowrap';
    } else if (tCd > 0) {
      tBadge.textContent = `⏳ ${Math.ceil(tCd)}s`;
      tBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-sky-300 leading-tight whitespace-nowrap';
    } else {
      tBadge.textContent = `${tSpec.cost}🪙`;
      tBadge.className = `text-[8px] sm:text-[9px] font-extrabold ${pf.gold >= tSpec.cost ? 'text-amber-300' : 'text-rose-300'} leading-tight whitespace-nowrap`;
    }
  }

  // Sync War Horn button
  const hBtn = document.getElementById('hornQuickBtn');
  const hBadge = document.getElementById('hornQuickBadge');
  const hAct = pf.hornTimer || 0;
  const hCd = pf.hornCooldown || 0;
  if (hBtn) {
    hBtn.disabled = hAct > 0 || hCd > 0 || pf.gold < WAR_HORN_CONFIG.cost;
    hBtn.classList.toggle('ring-2', hAct > 0);
    hBtn.classList.toggle('ring-rose-400', hAct > 0);
  }
  if (hBadge) {
    if (hAct > 0) {
      hBadge.textContent = `🔥 ${Math.ceil(hAct)}s`;
      hBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-rose-200 leading-tight whitespace-nowrap';
    } else if (hCd > 0) {
      hBadge.textContent = `⏳ ${Math.ceil(hCd)}s`;
      hBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-sky-300 leading-tight whitespace-nowrap';
    } else {
      hBadge.textContent = `${WAR_HORN_CONFIG.cost}🪙`;
      hBadge.className = `text-[8px] sm:text-[9px] font-extrabold ${pf.gold >= WAR_HORN_CONFIG.cost ? 'text-amber-300' : 'text-rose-300'} leading-tight whitespace-nowrap`;
    }
  }

  // Sync Rally Flag button
  const rBtn = document.getElementById('rallyQuickBtn');
  const rBadge = document.getElementById('rallyQuickBadge');
  if (rBtn) {
    rBtn.classList.toggle('ring-2', state.rallyTargeting);
    rBtn.classList.toggle('ring-amber-300', state.rallyTargeting);
    rBtn.classList.toggle('bg-amber-900/70', state.rallyTargeting);
  }
  if (rBadge) {
    if (state.rallyTargeting) {
      rBadge.textContent = '🎯 ปักธง';
      rBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-amber-200 leading-tight whitespace-nowrap';
    } else if (state.rallyFlag) {
      rBadge.textContent = `${Math.ceil(state.rallyFlag.timer)}s`;
      rBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-emerald-300 leading-tight whitespace-nowrap';
    } else {
      rBadge.textContent = 'ระดมพล';
      rBadge.className = 'text-[8px] sm:text-[9px] font-extrabold text-amber-300 leading-tight whitespace-nowrap';
    }
  }

  // Sync Boss / Dragon Blessing badge
  const bBadge = document.getElementById('bossStatusBadge');
  const bText = document.getElementById('bossStatusText');
  if (bBadge && bText) {
    if (state.bossAlive) {
      bBadge.classList.remove('hidden');
      bBadge.classList.add('inline-flex');
      bText.textContent = '🐉 มังกรธาตุเกิดแล้ว!';
    } else if (pf.bossBuffTimer > 0) {
      bBadge.classList.remove('hidden');
      bBadge.classList.add('inline-flex');
      bText.textContent = `🐉 บัฟมังกร ${Math.ceil(pf.bossBuffTimer)}s`;
    } else {
      bBadge.classList.add('hidden');
      bBadge.classList.remove('inline-flex');
    }
  }

  // Sync Blood Moon badge (Year 500+)
  const bmBadge = document.getElementById('bloodMoonBadge');
  const bmText = document.getElementById('bloodMoonText');
  if (bmBadge && bmText) {
    if ((state.bloodMoonTier || 0) > 0) {
      bmBadge.classList.remove('hidden');
      bmBadge.classList.add('inline-flex');
      bmText.textContent = `🌑 เดือด +${state.bloodMoonTier * 15}%`;
    } else {
      bmBadge.classList.add('hidden');
      bmBadge.classList.remove('inline-flex');
    }
  }
}

function updateHUD() {
  const pf = state.factions[state.playerFaction];
  if (!pf) return;
  updateSpellUI();
  const yr = Math.floor(state.year);
  document.getElementById('yearDisplay').textContent = state.winMode === 'year800' ? `${Math.min(yr, WIN_YEAR_LIMIT)}/${WIN_YEAR_LIMIT}` : yr;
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

  if (state.rallyTargeting) {
    const rTile = getTileAtScreen(clientX, clientY);
    if (rTile && !rTile.isVoid) {
      placeRallyFlag(rTile);
    } else {
      AudioFX.error();
    }
    state.rallyTargeting = false;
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
document.getElementById('castleUpgradeBtn').addEventListener('click', () => {
  if (!state.started || state.paused || state.gameOver) return;
  AudioFX.unlock();
  if (!upgradeCastleEra(state.playerFaction)) AudioFX.error();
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
    state.rallyTargeting = false;
    state.selectedBuildId = null;
    state.selectedTileKey = null;
    updateInspector();
    closeHeroPanel();
  }
  AudioFX.click();
  updateHUD();
}
function toggleRallyTargeting() {
  if (!state.started || state.paused || state.gameOver) return;
  state.rallyTargeting = !state.rallyTargeting;
  if (state.rallyTargeting) {
    state.spellTargeting = false;
    state.selectedBuildId = null;
    state.selectedTileKey = null;
    updateInspector();
    closeHeroPanel();
  }
  AudioFX.click();
  updateHUD();
}
function triggerTitanAction() {
  if (!state.started || state.paused || state.gameOver) return;
  const pf = state.factions[state.playerFaction];
  if (!pf) return;
  const maxTitans = getCastleEraSpec(pf.castleEra).maxTitans;
  const tCount = getFactionTitanCount(state.playerFaction);
  if (tCount >= maxTitans) {
    const tUnit = getFactionTitanUnit(state.playerFaction);
    if (tUnit) {
      AudioFX.click();
      cam.x = tUnit.wx * BASE_HEX_SIZE;
      cam.y = tUnit.wy * BASE_HEX_SIZE * ISO_SCALE_Y;
      clampCamera();
    }
    return;
  }
  if (!summonClanTitan(state.playerFaction)) AudioFX.error();
  updateHUD();
}
document.getElementById('spellQuickBtn').addEventListener('click', () => {
  AudioFX.unlock();
  toggleSpellTargeting();
});
document.getElementById('titanQuickBtn').addEventListener('click', () => {
  AudioFX.unlock();
  triggerTitanAction();
});
document.getElementById('hornQuickBtn').addEventListener('click', () => {
  if (!state.started || state.paused || state.gameOver) return;
  AudioFX.unlock();
  if (!triggerWarHorn(state.playerFaction)) AudioFX.error();
  updateHUD();
});
document.getElementById('rallyQuickBtn').addEventListener('click', () => {
  AudioFX.unlock();
  toggleRallyTargeting();
});
document.getElementById('bossStatusBadge').addEventListener('click', () => {
  if (!state.started || state.gameOver) return;
  AudioFX.unlock();
  AudioFX.click();
  cam.x = 0;
  cam.y = 0;
  clampCamera();
});
document.getElementById('cancelSpellBtn').addEventListener('click', () => {
  AudioFX.click();
  state.spellTargeting = false;
  state.rallyTargeting = false;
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
  state.rallyTargeting = false;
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
      state.rallyTargeting = false;
      selectBuildType(TOWER_TYPES[idx].id);
    }
  } else if (e.key === 'Escape') {
    state.spellTargeting = false; state.rallyTargeting = false; state.selectedBuildId = null; state.selectedTileKey = null; updateInspector(); closeHeroPanel(); updateHUD();
  } else if (e.key.toLowerCase() === 'q') {
    AudioFX.unlock();
    toggleSpellTargeting();
  } else if (e.key.toLowerCase() === 'b') {
    if (state.started && !state.paused && !state.gameOver) {
      AudioFX.unlock();
      if (!triggerWarHorn(state.playerFaction)) AudioFX.error();
      updateHUD();
    }
  } else if (e.key.toLowerCase() === 'r') {
    AudioFX.unlock();
    toggleRallyTargeting();
  } else if (e.key.toLowerCase() === 't') {
    AudioFX.unlock();
    triggerTitanAction();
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
