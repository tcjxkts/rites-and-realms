window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  let nextEnvoyId = 1;
  let nextCaravanId = 1;
  let nextAllianceId = 1;

  function syncIds(state) {
    for (const e of (state.envoys || [])) {
      if (e.id >= nextEnvoyId) nextEnvoyId = e.id + 1;
      if (e.personId && e.personId < 50000 && e.personId >= nextEnvoyId) nextEnvoyId = e.personId + 1;
    }
    for (const list of Object.values(state.envoyRoster || {})) {
      for (const p of (list || [])) {
        if (p && p.id && p.id < 50000 && p.id >= nextEnvoyId) nextEnvoyId = p.id + 1;
      }
    }
    for (const c of (state.caravans || [])) if (c.id >= nextCaravanId) nextCaravanId = c.id + 1;
    for (const a of (state.alliances || [])) if (a.id >= nextAllianceId) nextAllianceId = a.id + 1;
  }

  function pairKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function initDiplomacy(state) {
    state.diplomacy = {};
    state.alliances = [];
    state.envoys = [];
    state.caravans = [];
    state.envoyRoster = {};
    state.royalCoalition = null;
    for (const n of state.nations) state.envoyRoster[n.id] = [];
    for (let i = 0; i < state.nations.length; i++) {
      for (let j = i + 1; j < state.nations.length; j++) {
        const nA = state.nations[i], nB = state.nations[j];
        const isVas = !!((nA.isSuzerain && !nB.isBarbarian) || (nB.isSuzerain && !nA.isBarbarian));
        state.diplomacy[pairKey(i, j)] = {
          a: i, b: j,
          rel: 0,
          atWar: false,
          vassal: isVas,
          truceRem: 0,
          accessAtoB: 0,
          accessBtoA: 0,
          coolAtoB: 0,
          coolBtoA: 0,
          warDays: 0,
          medCool: 0
        };
      }
    }
  }

  function initPairsForNation(state, newId) {
    if (!state.diplomacy) state.diplomacy = {};
    ensureEnvoyRoster(state, newId);
    const newNat = state.nations[newId];
    for (const other of state.nations) {
      if (other.id === newId) continue;
      const key = pairKey(newId, other.id);
      if (!state.diplomacy[key]) {
        const isNewMinor = !!(newNat && (newNat.isMinorAwakened || newNat.isPromotedMinor));
        const isOtherMinor = !!(other && (other.isMinorAwakened || other.isPromotedMinor));
        const isVas = !!(newNat && !isNewMinor && !isOtherMinor && ((newNat.isSuzerain && !other.isBarbarian) || (other.isSuzerain && !newNat.isBarbarian)));
        state.diplomacy[key] = {
          a: Math.min(newId, other.id), b: Math.max(newId, other.id),
          rel: 0, atWar: false, vassal: isVas, truceRem: 0,
          accessAtoB: 0, accessBtoA: 0, coolAtoB: 0, coolBtoA: 0, warDays: 0, medCool: 0
        };
      }
    }
  }

  function getPair(state, aId, bId) {
    if (!state.diplomacy || aId < 0 || bId < 0 || aId === bId) return null;
    const key = pairKey(aId, bId);
    if (!state.diplomacy[key]) {
      const a = Math.min(aId, bId), b = Math.max(aId, bId);
      state.diplomacy[key] = {
        a, b, rel: 0, atWar: false, truceRem: 0,
        accessAtoB: 0, accessBtoA: 0, coolAtoB: 0, coolBtoA: 0, warDays: 0, medCool: 0,
        recentGifts: 0, giftDecayTimer: 0
      };
    }
    return state.diplomacy[key];
  }

  function isAtWar(state, aId, bId) {
    if (aId === bId) return false;
    if (aId === -2 || bId === -2) return true; // Minor city-states have no formal diplomacy
    if (aId < 0 || bId < 0) return false;
    const nA = state.nations[aId], nB = state.nations[bId];
    if ((nA && nA.nomadic) || (nB && nB.nomadic)) return true; // Unsettled nomadic barbarians are hostile to all
    const p = getPair(state, aId, bId);
    return !!(p && p.atWar);
  }

  function getAlliance(state, nationId) {
    if (!state.alliances) return null;
    return state.alliances.find(al => al.members.includes(nationId)) || null;
  }

  function areAllied(state, aId, bId) {
    if (aId < 0 || bId < 0 || aId === bId) return false;
    const al = getAlliance(state, aId);
    return !!(al && al.members.includes(bId));
  }

  function getAccessRem(state, moverId, hostId) {
    if (moverId < 0 || hostId < 0 || moverId === hostId) return 0;
    const p = getPair(state, moverId, hostId);
    if (!p) return 0;
    return moverId === p.a ? p.accessAtoB : p.accessBtoA;
  }

  function getAccessCool(state, aId, bId) {
    const p = getPair(state, aId, bId);
    if (!p) return 0;
    return Math.max(p.coolAtoB, p.coolBtoA);
  }

  function isVassal(state, aId, bId) {
    if (aId < 0 || bId < 0 || aId === bId) return false;
    const nA = state.nations[aId], nB = state.nations[bId];
    if (!nA || !nB || nA.eliminated || nB.eliminated) return false;
    if (!nA.isSuzerain && !nB.isSuzerain) return false;
    if (nA.isBarbarian || nB.isBarbarian) return false;
    const p = getPair(state, aId, bId);
    if (!p || p.atWar) return false;
    return p.vassal !== false;
  }

  function canTraverseCity(state, moverId, cityOwnerId) {
    if (cityOwnerId === moverId || cityOwnerId === -1) return true;
    if (cityOwnerId === -2) return true;
    if (isAtWar(state, moverId, cityOwnerId)) return true;
    if (areAllied(state, moverId, cityOwnerId)) return true;
    if (getAccessRem(state, moverId, cityOwnerId) > 0) return true;
    const rc = state.royalCoalition;
    if (rc && rc.memberIds && rc.memberIds.includes(moverId) && rc.memberIds.includes(cityOwnerId)) return true;
    return false;
  }

  function getShortDate(state) {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const totalDays = Math.floor((state.elapsedSec || 0) / daySec);
    const absYear = (state.baseYear || 400) + Math.floor(totalDays / 360);
    const sNames = ['春', '夏', '秋', '冬'];
    const suz = state.nations && state.nations.find(n => n.isSuzerain);
    const dynChar = (suz && !suz.eliminated) ? suz.char : '亂世';
    return `${dynChar}${absYear}年${sNames[Math.floor((totalDays % 360) / 90)] || '春'}`;
  }

  function ensureEnvoyRoster(state, nationId) {
    if (!state.envoyRoster) state.envoyRoster = {};
    if (!state.envoyRoster[nationId]) state.envoyRoster[nationId] = [];
    const cap = getEnvoyCap(state, nationId);
    const list = state.envoyRoster[nationId];
    // Player nation leaves vacant envoy slots open for manual appointment; AI recruits symmetrically via Talents
    if (nationId !== state.playerNationId && Array.isArray(state.talents)) {
      let guard = 0;
      while (list.length < cap && guard++ < 4) {
        if (LGZ.Talents && LGZ.Talents.autoPickBestIdle && LGZ.Talents.assignEnvoyTalent) {
          const pick = LGZ.Talents.autoPickBestIdle(state, nationId, 'envoy');
          if (pick && LGZ.Talents.assignEnvoyTalent(state, nationId, pick.id)) continue;
        }
        const seed = Math.floor(Math.random() * 899999 + 100000);
        list.push({
          id: nextEnvoyId++,
          name: LGZ.generatePersonName(state, 'envoy'),
          seed,
          temperament: LGZ.Portraits ? LGZ.Portraits.getTemperament(seed) : '溫雅端方',
          logs: [`${getShortDate(state)} · 拜受使節之職，候命於都城`]
        });
      }
    }
    for (const p of list) {
      if (!p.seed) p.seed = Math.floor(Math.random() * 899999 + 100000);
      if (!p.temperament) p.temperament = LGZ.Portraits ? LGZ.Portraits.getTemperament(p.seed) : '溫雅端方';
      if (!p.logs) p.logs = [];
    }
    return list;
  }

  function addEnvoyLog(state, nationId, personId, text) {
    const list = state.envoyRoster && state.envoyRoster[nationId];
    if (list) {
      const p = list.find(x => x.id === personId);
      if (p) {
        p.logs = p.logs || [];
        p.logs.unshift(`${getShortDate(state)} · ${text}`);
        if (p.logs.length > 16) p.logs.pop();
        if (LGZ.Talents && p.talentId) {
          const tal = LGZ.Talents.getTalentById(state, p.talentId);
          if (tal) LGZ.Talents.addTalentLog(state, tal, text);
        }
      }
    }
  }

  function getEnvoyCap(state, nationId) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return 0;
    const cap = state.nodes[nat.capitalId];
    if (!cap || cap.ownerId !== nationId) return 1;
    const emb = cap.buildings.find(b => b.type === 'embassy');
    return 1 + (emb ? emb.level : 0);
  }

  function getSuzerainDynChar(state) {
    const suz = state.nations && state.nations.find(n => n.isSuzerain && !n.eliminated);
    return suz ? suz.char : '王';
  }

  function getVassalLabel(state) {
    return `${getSuzerainDynChar(state)}朝封邦`;
  }

  function getStationedEnvoy(state, fromId, targetId) {
    return state.envoys.find(e =>
      e.nationId === fromId && e.targetNationId === targetId && (e.state === 'stationed' || e.state === 'audience')
    ) || null;
  }

  // Bidirectional diplomatic channel: true if our envoy is stationed at their capital OR their envoy is stationed at ours (彼使在朝)
  function hasDiplomaticChannel(state, fromId, toId) {
    return !!(getStationedEnvoy(state, fromId, toId) || getStationedEnvoy(state, toId, fromId));
  }

  function getDiplomaticChannelEnvoy(state, fromId, toId) {
    return getStationedEnvoy(state, fromId, toId) || getStationedEnvoy(state, toId, fromId) || null;
  }

  function getActiveEnvoyTo(state, fromId, targetId) {
    return state.envoys.find(e =>
      e.nationId === fromId && e.targetNationId === targetId && e.state !== 'returning'
    ) || null;
  }

  function adjustRelation(state, aId, bId, delta) {
    const p = getPair(state, aId, bId);
    if (!p) return;
    p.rel = Math.max(-100, Math.min(100, p.rel + delta));
  }

  function isOrthodoxRitualPair(state, aId, bId) {
    const nA = state.nations[aId];
    const nB = state.nations[bId];
    if (!nA || !nB || nA.eliminated || nB.eliminated || nA.isBarbarian || nB.isBarbarian || nA.nomadic || nB.nomadic) return false;
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!suz) return false;
    const inOrder = (id) => id === suz.id || isVassal(state, id, suz.id);
    return inOrder(aId) && inOrder(bId);
  }

  function adjustRitualLaw(state, delta, onEvent, reason) {
    let raw = delta || 0;
    if (raw < 0) {
      const pace = state.ritualPace || 'standard';
      const paceMul = pace === 'slow' ? 0.5 : (pace === 'fast' ? 1.5 : 1.0);
      raw = Math.min(-1, Math.round(raw * paceMul));
    }
    const d = Math.round(raw);
    if (!d) return;
    const prev = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    state.ritualLaw = Math.max(0, Math.min(100, Math.round(prev + d)));
    if (onEvent) {
      const up = d > 0;
      onEvent({
        title: reason ? `${reason}（禮法 ${up ? '+' : ''}${d}）` : `天下禮法${up ? '上升' : '下降'}（${up ? '+' : ''}${d}）`,
        severity: 'world',
        groupKey: up ? 'ritual_up' : 'ritual_down',
        ritualDelta: d
      });
    }
  }

  function adjustReputation(state, nationId, delta) {
    const nat = state.nations[nationId];
    if (!nat) return;
    const cur = (nat.reputation !== undefined && nat.reputation !== null) ? nat.reputation : 50;
    nat.reputation = Math.max(0, Math.min(100, cur + delta));
  }

  // Live floating 列國人緣修正 (-10 ~ +10): +2 per rel>=60, -2 per rel<=-60
  function getRelationRepMod(state, nationId) {
    if (!state || !state.nations) return 0;
    let mod = 0;
    for (const o of state.nations) {
      if (!o || o.id === nationId || o.eliminated || o.isBarbarian || o.nomadic) continue;
      const p = getPair(state, nationId, o.id);
      if (!p) continue;
      if (p.rel >= 60) mod += 2;
      else if (p.rel <= -60) mod -= 2;
    }
    return Math.max(-10, Math.min(10, mod));
  }

  function getEffectiveReputation(state, nationId) {
    const nat = state.nations && state.nations[nationId];
    if (!nat) return 50;
    const base = (nat.reputation !== undefined && nat.reputation !== null) ? nat.reputation : 50;
    return Math.max(0, Math.min(100, Math.round(base + getRelationRepMod(state, nationId))));
  }

  /* ==================== ENVOY DISPATCH & RECALL ==================== */
  function dispatchEnvoy(state, nationId, targetNationId, mission, onEvent, personObj) {
    const nat = state.nations[nationId];
    const targetNat = state.nations[targetNationId];
    if (!nat || !targetNat || nat.eliminated || targetNat.eliminated || nat.nomadic || targetNat.nomadic || nationId === targetNationId) return null;
    const atWar = isAtWar(state, nationId, targetNationId);
    if (atWar && mission !== 'peace' && mission !== 'royal_censure') return null;
    if (mission !== 'summit' && mission !== 'royal_censure' && getActiveEnvoyTo(state, nationId, targetNationId)) return null;

    const used = state.envoys.filter(e => e.nationId === nationId && e.mission !== 'royal_censure').length;
    if (mission !== 'royal_censure' && used >= getEnvoyCap(state, nationId)) return null;

    const path = LGZ.Military.findNodePath(state, nat.capitalId, targetNat.capitalId, nationId, true);
    if (!path || !path.length) return null;

    const firstHop = path.shift();
    const edgeIdx = state.edges.findIndex(e =>
      (e.a === nat.capitalId && e.b === firstHop) || (e.b === nat.capitalId && e.a === firstHop)
    );
    if (edgeIdx === -1) return null;
    const ed = state.edges[edgeIdx];

    const roster = ensureEnvoyRoster(state, nationId);
    const busyPids = new Set(state.envoys.filter(e => e.nationId === nationId).map(e => e.personId));
    const resolvedObj = (personObj && typeof personObj === 'object') ? personObj : (typeof personObj === 'number' ? roster.find(p => p.id === personObj) : null);
    const chosen = resolvedObj || roster.find(p => !busyPids.has(p.id)) || { id: nextEnvoyId++, name: LGZ.generatePersonName(state, 'envoy') };
    const envoy = {
      id: nextEnvoyId++,
      personId: chosen.id,
      talentId: chosen.talentId || null,
      name: chosen.name,
      seed: chosen.seed || 101,
      nationId,
      targetNationId,
      nodeId: nat.capitalId,
      targetNodeId: firstHop,
      path,
      edgeIdx,
      marchDir: ed.a === nat.capitalId ? 1 : -1,
      marchT: ed.a === nat.capitalId ? 0 : 1,
      state: 'traveling', // 'traveling' | 'stationed' | 'returning'
      mission: mission || 'trade', // 'trade' | 'grain' | 'spy'
      networkDepth: 1,
      networkProg: 0,
      caravanTimer: 2,
      spyDecayTimer: 0
    };
    state.envoys.push(envoy);
    addEnvoyLog(state, nationId, chosen.id, `奉命出使${targetNat.name}${envoy.mission === 'summit' ? '赴朝饗' : (envoy.mission === 'peace' ? '議和' : '')}`);
    if (nationId === state.playerNationId && onEvent) {
      const mLbl = envoy.mission === 'spy' ? '暗樁諜報' : (envoy.mission === 'grain' ? '糴糧' : (envoy.mission === 'peace' ? '議和特使' : (envoy.mission === 'summit' ? '赴朝饗' : '通商')));
      onEvent({
        title: `派遣使節前往${targetNat.name}都城`,
        severity: 'world', nodeId: nat.capitalId, nationId
      });
    }
    return envoy;
  }

  // In-place Reassignment: Move a stationed envoy directly from Nation A to Nation B (or Summit)
  function reassignEnvoy(state, envoy, targetNationId, mission, onEvent) {
    if (!envoy || envoy.state === 'returning') return false;
    const targNat = state.nations[targetNationId];
    if (!targNat || targNat.eliminated) return false;
    const atWar = isAtWar(state, envoy.nationId, targetNationId);
    if (atWar && mission !== 'peace') return false;

    // Cleanly sever old network & caravans
    const isDualR = !!(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, envoy).dualTradeSpy);
    if (envoy.mission === 'spy' || isDualR) recordSpyIntel(state, envoy.nationId, envoy.targetNationId, envoy.networkDepth);
    state.caravans = state.caravans.filter(c => c.envoyId !== envoy.id);

    const fromNodeId = envoy.targetNodeId !== null ? envoy.targetNodeId : envoy.nodeId;
    envoy.targetNationId = targetNationId;
    envoy.mission = mission || (atWar ? 'peace' : 'trade');
    envoy.networkDepth = 1;
    envoy.networkProg = 0;

    if (fromNodeId === targNat.capitalId && envoy.targetNodeId === null) {
      envoy.state = 'stationed';
      return true;
    }
    const path = LGZ.Military.findNodePath(state, fromNodeId, targNat.capitalId, envoy.nationId, true);
    if (!path || !path.length) return false;
    envoy.state = 'traveling';
    if (envoy.targetNodeId === null) {
      const nh = path.shift();
      const eIdx = state.edges.findIndex(e => (e.a === fromNodeId && e.b === nh) || (e.b === fromNodeId && e.a === nh));
      if (eIdx === -1) return false;
      envoy.edgeIdx = eIdx;
      envoy.targetNodeId = nh;
      envoy.marchDir = state.edges[eIdx].a === fromNodeId ? 1 : -1;
      envoy.marchT = envoy.marchDir === 1 ? 0 : 1;
    }
    envoy.path = path;
    addEnvoyLog(state, envoy.nationId, envoy.personId, `自原駐地轉赴${targNat.name}`);
    if (envoy.nationId === state.playerNationId && onEvent) {
      onEvent({ title: `轉調「${envoy.name || '使節'}」前往${targNat.name}都城`, severity: 'world', nodeId: fromNodeId, nationId: envoy.nationId });
    }
    return true;
  }

  function recallEnvoy(state, envoy, resetNetworks) {
    if (!envoy || envoy.state === 'returning') return;
    const nat = state.nations[envoy.nationId];
    if (!nat || nat.eliminated) {
      state.envoys = state.envoys.filter(e => e.id !== envoy.id);
      return;
    }
    if (resetNetworks) {
      const isDual = !!(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, envoy).dualTradeSpy);
      if (envoy.mission === 'spy' || isDual) {
        // Freeze spy intel on war/recall into slow decay cache
        recordSpyIntel(state, envoy.nationId, envoy.targetNationId, envoy.networkDepth);
      }
      envoy.networkDepth = 1;
      envoy.networkProg = 0;
    }
    state.caravans = state.caravans.filter(c => c.envoyId !== envoy.id);

    const cur = envoy.targetNodeId !== null ? envoy.targetNodeId : envoy.nodeId;
    if (cur === nat.capitalId && envoy.targetNodeId === null) {
      state.envoys = state.envoys.filter(e => e.id !== envoy.id);
      return;
    }
    envoy.state = 'returning';
    const path = LGZ.Military.findNodePath(state, cur, nat.capitalId, envoy.nationId, true);
    if (!path || !path.length) {
      state.envoys = state.envoys.filter(e => e.id !== envoy.id);
      return;
    }
    if (envoy.targetNodeId === null) {
      const nextHop = path.shift();
      const edgeIdx = state.edges.findIndex(e => (e.a === cur && e.b === nextHop) || (e.b === cur && e.a === nextHop));
      if (edgeIdx === -1) { state.envoys = state.envoys.filter(e => e.id !== envoy.id); return; }
      envoy.edgeIdx = edgeIdx;
      envoy.targetNodeId = nextHop;
      envoy.marchDir = state.edges[edgeIdx].a === cur ? 1 : -1;
      envoy.marchT = envoy.marchDir === 1 ? 0 : 1;
    }
    envoy.path = path;
  }

  function recordSpyIntel(state, viewerId, targetId, depth) {
    const viewer = state.nations[viewerId];
    if (!viewer) return;
    viewer.spyCache = viewer.spyCache || {};
    viewer.spyCache[targetId] = { depth, decayTimer: 45 };
  }

  function getNationFarmLevelSum(state, nationId) {
    let sum = 0;
    for (const n of (state.nodes || [])) {
      if (n.ownerId !== nationId || n.level <= 0) continue;
      for (const b of (n.buildings || [])) {
        if (b.type === 'farm') sum += (b.level || 0);
      }
    }
    return sum;
  }

  function estimateEnvoyYield(state, envoy, depthOverride) {
    if (!envoy) return { tradeGold: 0, grainAmount: 0, farmSum: 0, capSum: 0, depth: 1, isTriMode: false };
    const homeNat = state.nations[envoy.nationId];
    const targNat = state.nations[envoy.targetNationId];
    const homeCap = homeNat ? state.nodes[homeNat.capitalId] : null;
    const targCap = targNat ? state.nodes[targNat.capitalId] : null;
    const evMods = LGZ.Talents ? LGZ.Talents.getEnvoyMods(state, envoy) : null;
    const trdMul = evMods ? Math.max(0.7, 1 + (evMods.tradePct || 0)) : 1;
    const depth = depthOverride !== undefined ? depthOverride : (envoy.networkDepth || 1);
    const capSum = (homeCap ? homeCap.level : 2) + (targCap ? targCap.level : 2);
    const farmSum = getNationFarmLevelSum(state, envoy.targetNationId);
    const depthMul = 0.75 + depth * 0.4;
    const tradeGold = Math.round((26 + capSum * 6) * depthMul * trdMul);
    const grainAmount = Math.round((46 + Math.min(24, farmSum) * 7 + (targCap ? targCap.level : 1) * 8) * depthMul * trdMul);
    return {
      tradeGold,
      grainAmount,
      farmSum,
      capSum,
      depth,
      isTriMode: !!(evMods && evMods.dualTradeSpy)
    };
  }

  function switchEnvoyMission(state, envoy, newMission) {
    if (!envoy || envoy.state !== 'stationed') return false;
    if (newMission !== 'trade' && newMission !== 'grain' && newMission !== 'spy') return false;
    const evMods = LGZ.Talents ? LGZ.Talents.getEnvoyMods(state, envoy) : null;
    if (evMods && evMods.dualTradeSpy) return false;
    if (envoy.mission === newMission) return false;
    if (envoy.mission === 'spy') {
      recordSpyIntel(state, envoy.nationId, envoy.targetNationId, envoy.networkDepth || 1);
    }
    envoy.mission = newMission;
    envoy.networkDepth = 1;
    envoy.networkProg = 0;
    state.caravans = (state.caravans || []).filter(c => c.envoyId !== envoy.id);
    return true;
  }

  function getSpyDepth(state, viewerId, targetId) {
    const active = state.envoys.find(e =>
      e.nationId === viewerId && e.targetNationId === targetId && e.state === 'stationed' &&
      (e.mission === 'spy' || ((e.mission === 'trade' || e.mission === 'grain') && LGZ.Talents && LGZ.Talents.getEnvoyMods(state, e).dualTradeSpy))
    );
    if (active) return active.networkDepth;
    const viewer = state.nations[viewerId];
    if (viewer && viewer.spyCache && viewer.spyCache[targetId]) {
      return viewer.spyCache[targetId].depth;
    }
    return 0;
  }

  /* ==================== NEGOTIATION & PRICING ==================== */
  function getMilitaryStrength(state, nationId) {
    const leg = state.legions.filter(l => !l.disbanded && l.nationId === nationId)
      .reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0).length;
    return leg + cities * 450;
  }

  function evaluateTreaty(state, fromId, toId, kind, opts) {
    const fromNat = state.nations[fromId];
    const toNat = state.nations[toId];
    const p = getPair(state, fromId, toId);
    if (!fromNat || !toNat || !p || toNat.eliminated) {
      return { accepted: false, refused: true, goldCost: 0, reason: '對象不存在' };
    }
    if (!hasDiplomaticChannel(state, fromId, toId)) {
      return { accepted: false, refused: true, goldCost: 0, reason: '須駐使於對方都城或待彼使在朝方可議約' };
    }

    const pers = toNat.personality || 'virtuous';
    const rel = p.rel;
    const fromRepRaw = getEffectiveReputation(state, fromId);
    const fromRep = fromRepRaw - 50;
    const myStr = getMilitaryStrength(state, fromId);
    const theirStr = Math.max(1, getMilitaryStrength(state, toId));
    const strRatio = myStr / theirStr; // >1 means proposer is stronger

    const stEv = getStationedEnvoy(state, fromId, toId);
    const fEv = getStationedEnvoy(state, toId, fromId);
    const useForeign = !!(opts && opts.viaForeignEnvoy && fEv) || (!stEv && !!fEv);
    const embDisc = (LGZ.Economy && LGZ.Economy.getNationDiplomacyDiscount) ? LGZ.Economy.getNationDiplomacyDiscount(state, fromId) : 0;
    let costMul;
    if (useForeign) {
      const fMods = (LGZ.Talents && fEv) ? LGZ.Talents.getEnvoyMods(state, fEv) : { treatyCostPct: 0 };
      // Skilled foreign envoy bargains harder on behalf of their lord (up to +15% cost)
      const foreignHardness = Math.max(0, Math.min(0.15, -(fMods.treatyCostPct || 0)));
      costMul = Math.max(0.65, (1 + foreignHardness) * (1 - embDisc));
    } else {
      const evMods = (LGZ.Talents && stEv) ? LGZ.Talents.getEnvoyMods(state, stEv) : { treatyCostPct: 0 };
      costMul = Math.max(0.60, (1 + (evMods.treatyCostPct || 0)) * (1 - embDisc));
    }

    if (kind === 'access') {
      if (p.atWar) return { accepted: false, refused: true, goldCost: 0, reason: '交戰期間無法借道' };
      if (getAccessRem(state, fromId, toId) > 0) return { accepted: false, refused: true, goldCost: 0, reason: '借道盟約尚在效期內' };
      if (rel < -20) return { accepted: false, refused: true, goldCost: 0, reason: '邦交交惡，嚴詞拒絕借道' };
      let score = -22 + rel * 0.72 + fromRep * 0.50;
      if (pers === 'guardian') score -= 14;
      if (pers === 'virtuous') score += 6;
      if (toNat.isSuzerain) score -= 10;
      if (score >= 0) return { accepted: true, refused: false, goldCost: 0, reason: '同意借道通行（1 年）' };
      if (score < -36) return { accepted: false, refused: true, goldCost: 0, reason: '邦交尚淺，暫不允外軍假道境內' };
      const deficit = Math.ceil(-score);
      const goldCost = Math.round(((180 + deficit * 18) * costMul) / 10) * 10;
      return { accepted: false, refused: false, goldCost, reason: `需獻金 ${goldCost} 方允借道 1 年（360 日）` };
    }

    if (kind === 'truce') {
      if (!p.atWar) return { accepted: false, refused: true, goldCost: 0, reason: '雙方並未交戰' };
      const rc = state.royalCoalition;
      const daySec = LGZ.DAY_SEC || (150 / 90);
      const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
      const coalitionAge = rc ? ((state.elapsedSec || 0) - (rc.startedAtSec || 0)) : 0;
      if (rc && ritNow >= 40 && coalitionAge < 180 * daySec) {
        const suzAlive = state.nations[rc.suzId] && !state.nations[rc.suzId].eliminated;
        if (suzAlive) {
          const isRebelAndVassal = (fromId === rc.rebelId && toId !== rc.suzId && rc.memberIds.includes(toId)) || (toId === rc.rebelId && fromId !== rc.suzId && rc.memberIds.includes(fromId));
          if (isRebelAndVassal) {
            const remD = Math.max(1, Math.ceil((180 * daySec - coalitionAge) / daySec));
            return { accepted: false, refused: true, goldCost: 0, reason: `本國奉王命勤王討逆，須向王室罷兵（或待勤王戰滿 180 日後方可私下議和，尚餘 ${remD} 日）。` };
          }
        }
      }
      let score = -8 + rel * 0.4 + fromRep * 0.60 + (strRatio - 1) * 28;
      if (pers === 'hegemon') score -= 16;
      if (pers === 'opportunist') score += 10;
      if (strRatio < 0.45 && rel < -60) return { accepted: false, refused: true, goldCost: 0, reason: '敵勢正盛且仇怨極深，拒不議和' };
      if (score >= 0) return { accepted: true, refused: false, goldCost: 0, reason: toNat.isSuzerain ? '天子准予議和罷兵（停戰 180 日）' : '同意停戰休兵（180 日）' };
      const deficit = Math.ceil(-score);
      const goldCost = Math.round(((180 + deficit * 24) * costMul) / 10) * 10;
      return { accepted: false, refused: false, goldCost, reason: toNat.isSuzerain ? `需奉貢謝罪 ${goldCost} 金，天子方准罷兵（停戰 180 日）` : `需賠款 ${goldCost} 金方允停戰 180 日` };
    }

    if (kind === 'alliance') {
      if (fromNat.isSuzerain || toNat.isSuzerain) {
        return { accepted: false, refused: true, goldCost: 0, reason: '天子乃天下共主，列國僅可奉朝稱臣，不可締結對等盟約' };
      }
      if (p.atWar) return { accepted: false, refused: true, goldCost: 0, reason: '須先停戰方可議盟' };
      if (areAllied(state, fromId, toId)) return { accepted: false, refused: true, goldCost: 0, reason: '已為同盟' };
      const alFrom = getAlliance(state, fromId);
      const alTo = getAlliance(state, toId);
      if (alFrom && alTo && alFrom.id !== alTo.id) return { accepted: false, refused: true, goldCost: 0, reason: '雙方分屬不同聯盟' };
      const targetAl = alFrom || alTo;
      if (targetAl && targetAl.members.length >= 5) return { accepted: false, refused: true, goldCost: 0, reason: '聯盟已達 5 國上限' };
      if (targetAl) {
        for (const mId of targetAl.members) {
          if (isAtWar(state, fromId, mId) || isAtWar(state, toId, mId)) {
            return { accepted: false, refused: true, goldCost: 0, reason: '與盟內成員尚處交戰狀態' };
          }
        }
      }
      if (rel < 18 || fromRepRaw < 40) {
        return { accepted: false, refused: true, goldCost: 0, reason: '邦交尚淺或聲譽有虧，未足以談歃血結盟' };
      }

      let score = -38 + rel * 0.78 + fromRep * 0.60 + (strRatio > 1.1 ? 6 : 0);
      if (pers === 'guardian') score += 8;
      if (pers === 'hegemon') score -= 14;
      if (score >= 0) return { accepted: true, refused: false, goldCost: 0, reason: '同意歃血結盟' };
      if (score < -34) return { accepted: false, refused: true, goldCost: 0, reason: '彼此互信未足，暫難以重金買通結盟' };
      const deficit = Math.ceil(-score);
      const goldCost = Math.round(((340 + deficit * 32) * costMul) / 10) * 10;
      return { accepted: false, refused: false, goldCost, reason: `需備聘禮 ${goldCost} 金方允結盟` };
    }

    return { accepted: false, refused: true, goldCost: 0, reason: '未知條約' };
  }

  function executeTreaty(state, fromId, toId, kind, paidGold, onEvent) {
    const fromNat = state.nations[fromId];
    const toNat = state.nations[toId];
    const p = getPair(state, fromId, toId);
    if (!fromNat || !toNat || !p || fromNat.eliminated || toNat.eliminated) return false;
    if (kind === 'access' && p.atWar) return false;
    if (kind === 'truce' && !p.atWar) return false;
    if (kind === 'alliance') {
      if (fromNat.isSuzerain || toNat.isSuzerain || p.atWar || areAllied(state, fromId, toId)) return false;
      const alFrom = getAlliance(state, fromId);
      const alTo = getAlliance(state, toId);
      if (alFrom && alTo && alFrom.id !== alTo.id) return false;
      const existAl = alFrom || alTo;
      if (existAl) {
        if (existAl.members.length >= 5) return false;
        if (existAl.members.some(mId => isAtWar(state, mId, fromId) || isAtWar(state, mId, toId))) return false;
      }
    }
    if (paidGold > 0 && fromNat.gold < paidGold) return false;
    if (paidGold > 0) {
      fromNat.gold -= paidGold;
      toNat.gold += paidGold;
    }

    const daySec = LGZ.DAY_SEC || (150 / 90);
    if (kind === 'access') {
      if (fromId === p.a) { p.accessAtoB = 360 * daySec; p.coolAtoB = 0; }
      else { p.accessBtoA = 360 * daySec; p.coolBtoA = 0; }
      adjustRelation(state, fromId, toId, 6);
      const evA = getStationedEnvoy(state, fromId, toId); if (evA) addEnvoyLog(state, fromId, evA.personId, `於${toNat.name}議成一年借道之約`);
      if (onEvent && (fromId === state.playerNationId || toId === state.playerNationId)) {
        onEvent({ title: `${fromNat.name}與${toNat.name}簽訂一年借道盟約（360 日）`, severity: 'important', nodeId: toNat.capitalId, nationId: fromId });
      }
      return true;
    }

    if (kind === 'truce') {
      p.atWar = false;
      p.warDays = 0;
      p.truceRem = 180 * daySec;
      if ((fromNat.isSuzerain && !toNat.isBarbarian) || (toNat.isSuzerain && !fromNat.isBarbarian)) {
        const otherNat = fromNat.isSuzerain ? toNat : fromNat;
        p.rel = Math.max(p.rel, -30);
        otherNat.royalPardonUntil = (state.elapsedSec || 0) + 900 * daySec;
        otherNat.royalUltimatumRem = 0;
      }
      if (isOrthodoxRitualPair(state, fromId, toId)) {
        adjustRitualLaw(state, 1, onEvent, `${fromNat.name}與${toNat.name}停戰議和`);
      }
      adjustRelation(state, fromId, toId, 18);
      for (const ev of state.envoys) {
        if (((ev.nationId === fromId && ev.targetNationId === toId) || (ev.nationId === toId && ev.targetNationId === fromId)) && ev.mission === 'peace') {
          ev.mission = 'trade';
        }
      }
      expelStrandedArmies(state, fromId, toId);
      expelStrandedArmies(state, toId, fromId);
      const recordTruceEnd = (nidStr, b) => {
        const nid = Number(nidStr);
        const atkN = b.atkId >= 0 && state.nations[b.atkId] ? state.nations[b.atkId].name : (b.atkId === -2 ? '地方城邑' : '攻方');
        const defN = b.defId >= 0 && state.nations[b.defId] ? state.nations[b.defId].name : (b.defId === -2 ? '地方城邑' : '守方');
        state.lastBattleSummary = state.lastBattleSummary || {};
        state.lastBattleSummary[nid] = {
          rounds: b.rounds || 0,
          atkId: b.atkId,
          defId: b.defId,
          attackerWon: false,
          truceEnded: true,
          atkName: atkN,
          defName: defN,
          history: (b.history || []).slice(),
          maxGarrisonHp: b.maxGarrisonHp || 0,
          leadAtkGenId: b.leadAtkGenId || null,
          leadDefGenId: b.leadDefGenId || null,
          defGovId: b.defGovId || null,
          atkLegCount: b.maxAtkLegCount || 0,
          defLegCount: b.maxDefLegCount || 0,
          atkFallen: [],
          defFallen: []
        };
      };
      // Clear any active battles between these two
      for (const nidStr of Object.keys(state.battles)) {
        const b = state.battles[nidStr];
        if ((b.atkId === fromId && b.defId === toId) || (b.atkId === toId && b.defId === fromId)) {
          recordTruceEnd(nidStr, b);
          delete state.battles[nidStr];
        }
      }
      // If rebel makes peace with Suzerain during Royal Coalition, all coalition vassals stand down together!
      const rc = state.royalCoalition;
      let coalitionStandDown = false;
      if (rc && ((fromId === rc.rebelId && toId === rc.suzId) || (toId === rc.rebelId && fromId === rc.suzId))) {
        coalitionStandDown = true;
        for (const mId of rc.memberIds) {
          if (mId === rc.suzId || mId === rc.rebelId) continue;
          const mp = getPair(state, mId, rc.rebelId);
          if (mp && mp.atWar) {
            mp.atWar = false; mp.warDays = 0; mp.truceRem = Math.max(mp.truceRem || 0, 180 * daySec);
            expelStrandedArmies(state, mId, rc.rebelId);
            expelStrandedArmies(state, rc.rebelId, mId);
            for (const nidStr of Object.keys(state.battles)) {
              const b = state.battles[nidStr];
              if (b && ((b.atkId === mId && b.defId === rc.rebelId) || (b.atkId === rc.rebelId && b.defId === mId))) {
                recordTruceEnd(nidStr, b);
                delete state.battles[nidStr];
              }
            }
          }
        }
        state.royalCoalition = null;
      }
      const evT = getStationedEnvoy(state, fromId, toId); if (evT) addEnvoyLog(state, fromId, evT.personId, `於${toNat.name}力促停戰休兵一百八十日`);
      if (onEvent && (fromId === state.playerNationId || toId === state.playerNationId || coalitionStandDown)) {
        const rebN = rc ? state.nations[rc.rebelId] : fromNat;
        onEvent({
          title: coalitionStandDown
            ? `${rebN.name}與王室議和罷兵，天子頒詔退師，勤王聯軍同步停戰！`
            : `${fromNat.name}與${toNat.name}停戰議和（休兵 180 日）`,
          severity: 'important', nodeId: toNat.capitalId, nationId: fromId
        });
      }
      return true;
    }

    if (kind === 'alliance') {
      if (fromNat.isSuzerain || toNat.isSuzerain) return false;
      let al = getAlliance(state, fromId) || getAlliance(state, toId);
      if (!al) {
        al = { id: nextAllianceId++, name: `${toNat.char}${fromNat.char}之盟`, members: [fromId, toId] };
        state.alliances.push(al);
      } else {
        if (!al.members.includes(fromId) && al.members.length < 5) al.members.push(fromId);
        if (!al.members.includes(toId) && al.members.length < 5) al.members.push(toId);
      }
      adjustRelation(state, fromId, toId, 25);
      const barbAlly = (!!fromNat.isBarbarian) !== (!!toNat.isBarbarian);
      if (barbAlly) {
        const huaxiaId = fromNat.isBarbarian ? toId : fromId;
        adjustReputation(state, huaxiaId, -6);
        adjustRitualLaw(state, -3.0, onEvent, `${state.nations[huaxiaId].name}與蠻族結盟，天下非議`);
      } else if (isOrthodoxRitualPair(state, fromId, toId)) {
        adjustRitualLaw(state, 1, onEvent, `${fromNat.name}與${toNat.name}歃血結盟`);
      }
      const evL = getStationedEnvoy(state, fromId, toId); if (evL) addEnvoyLog(state, fromId, evL.personId, `於${toNat.name}歃血締盟`);
      if (onEvent && al.members.includes(state.playerNationId)) {
        onEvent({ title: barbAlly ? `${fromNat.name}與${toNat.name}結盟（引胡入關 · 聲譽 -6 · 禮法 -3）` : `${fromNat.name}與${toNat.name}正式結盟！`, severity: 'important', nodeId: toNat.capitalId, nationId: state.playerNationId });
      }
      return true;
    }

    return false;
  }

  /* ==================== WAR DECLARATION, ALLIANCE CHAIN & EXPULSION ==================== */
  function canDeclareWar(state, fromId, toId) {
    if (fromId === toId || fromId < 0 || toId < 0) return { ok: false, reason: '無效目標' };
    const p = getPair(state, fromId, toId);
    if (!p || p.atWar) return { ok: false, reason: '已在交戰中' };
    const targNat = state.nations[toId];
    if (targNat && targNat.isSuzerain && isVassal(state, fromId, toId)) {
      return { ok: false, reason: `${getVassalLabel(state)}須先「僭號稱王」方可與王室兵戎相見` };
    }
    if (getAccessCool(state, fromId, toId) > 0) {
      return { ok: false, reason: `借道撤軍休整期內（餘 ${LGZ.secToDays(getAccessCool(state, fromId, toId))} 日）` };
    }
    if (getAccessRem(state, fromId, toId) > 0 || getAccessRem(state, toId, fromId) > 0) {
      return { ok: false, reason: '借道條約效期內須先中止借道' };
    }
    return { ok: true };
  }

  function canPetitionSuzerain(state, nationId) {
    const nat = state.nations[nationId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!nat || !suz || nat.eliminated || nat.isSuzerain || nat.isBarbarian || nat.nomadic) return { ok: false, reason: '無法請命' };
    if (isVassal(state, nationId, suz.id)) return { ok: false, reason: `已為${getVassalLabel(state)}` };
    if (isAtWar(state, nationId, suz.id)) return { ok: false, reason: '正與王廷交戰，無法請命' };
    const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    if (ritNow < 40) return { ok: false, reason: '天下禮崩樂壞（禮法 < 40），王廷無力冊封' };
    if ((nat.gold || 0) < 100) return { ok: false, reason: '需備朝見禮金 100 金' };
    const p = getPair(state, nationId, suz.id);
    if (!p) return { ok: false, reason: '無外交關係' };
    if ((p.rel || 0) < -25) return { ok: false, reason: '與王廷積怨甚深（邦交 < -25），天子暫不允冊封' };
    if (getEffectiveReputation(state, nationId) < 20) return { ok: false, reason: '聲譽過劣（聲譽 < 20），王廷婉拒冊封之請' };
    return { ok: true };
  }

  function petitionSuzerain(state, nationId, onEvent) {
    const chk = canPetitionSuzerain(state, nationId);
    if (!chk.ok) return chk;
    const nat = state.nations[nationId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const p = getPair(state, nationId, suz.id);
    nat.gold -= 100;
    suz.gold = (suz.gold || 0) + 100;
    p.vassal = true;
    nat.isSuzerainVassal = true;
    nat.selfKing = false;
    adjustRelation(state, nationId, suz.id, 15);
    adjustReputation(state, nationId, 3);
    adjustRitualLaw(state, 2, onEvent, `${nat.name}朝${suz.char}請命`);
    if (onEvent) {
      onEvent({
        title: `${nat.name}遣使朝${suz.char}請命，天子冊封為「${suz.char}朝封邦」（聲譽 +3 · 王廷邦交 +15）`,
        severity: nationId === state.playerNationId ? 'important' : 'world',
        nodeId: suz.capitalId,
        nationId: nationId === state.playerNationId ? nationId : state.playerNationId
      });
    }
    return { ok: true };
  }

  function canDeclareSelfKing(state, nationId) {
    const nat = state.nations[nationId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!nat || !suz || nat.eliminated || nat.isSuzerain || nat.isBarbarian || nat.nomadic) {
      return { ok: false, reason: '不符合條件' };
    }
    if (!isVassal(state, nationId, suz.id)) {
      return { ok: false, reason: `僅${getVassalLabel(state)}可宣告僭號稱王` };
    }
    if (nat.courtTier === 'wang' || nat.selfKing) {
      return { ok: false, reason: '已然稱王' };
    }
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0).length;
    if (cities < 4) {
      return { ok: false, reason: `須達伯爵以上（至少 4 城，目前 ${cities} 城）方可僭號稱王` };
    }
    return { ok: true };
  }

  // 3-tier Suzerain reaction when a vassal declares Self-King or attacks Suzerain
  function triggerSuzerainReaction(state, rebelId, suzId, reasonLabel, onEvent) {
    const rebelNat = state.nations[rebelId];
    const suzNat = state.nations[suzId];
    if (!rebelNat || !suzNat || rebelNat.eliminated || suzNat.eliminated || rebelNat.isBarbarian) return { called: false, joinedCount: 0 };
    const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    let callCoalition = false;
    if (ritNow >= 55) {
      callCoalition = true;
    } else if (ritNow >= 40) {
      const prob = 0.35 + (ritNow - 40) * 0.03; // 35% at 40 -> 77% at 54
      callCoalition = Math.random() < prob;
    }

    if (!callCoalition) {
      adjustReputation(state, rebelId, -6);
      adjustRitualLaw(state, -4, onEvent, `${rebelNat.name}${reasonLabel}，王室降詔譴責`);
      for (const vNat of state.nations) {
        if (vNat.id === rebelId || vNat.id === suzId || vNat.eliminated || vNat.isBarbarian) continue;
        if (['virtuous', 'guardian'].includes(vNat.personality)) adjustRelation(state, rebelId, vNat.id, -25);
      }
      if (onEvent) {
        onEvent({
          title: `${rebelNat.name}${reasonLabel}！王室力有未逮，僅頒詔嚴詞譴責（聲譽 -6 · 禮法 -4）`,
          severity: 'important', nodeId: suzNat.capitalId, nationId: state.playerNationId
        });
      }
      return { called: false, joinedCount: 0 };
    }

    // Summon Royal Coalition: war between Suzerain and Rebel + poll all vassals
    setWarPair(state, suzId, rebelId, onEvent);
    const joinedIds = [];
    const stances = [];
    let playerMustDecide = false;
    const rebelStr = Math.max(1, getMilitaryStrength(state, rebelId));

    for (const vNat of state.nations) {
      if (vNat.id === rebelId || vNat.id === suzId || vNat.eliminated || vNat.isBarbarian || vNat.nomadic) continue;
      if (!isVassal(state, vNat.id, suzId) || isAtWar(state, vNat.id, suzId)) continue;
      if (vNat.id === state.playerNationId) {
        playerMustDecide = true;
        stances.push({ nationId: vNat.id, name: vNat.name, color: vNat.color?.fill || '#4a6b52', stance: 'pending_player', reason: '靜候我邦表態' });
        continue;
      }
      const pSuz = getPair(state, vNat.id, suzId);
      const pReb = getPair(state, vNat.id, rebelId);
      const relSuz = pSuz ? pSuz.rel : 0;
      const relReb = pReb ? pReb.rel : 0;
      const myStr = getMilitaryStrength(state, vNat.id);
      let joinChance = 0.55;
      if (vNat.personality === 'virtuous') joinChance = 0.85;
      else if (vNat.personality === 'guardian') joinChance = 0.72;
      else if (vNat.personality === 'opportunist') joinChance = 0.45;
      else if (vNat.personality === 'hegemon') joinChance = 0.22;
      joinChance += (relSuz - relReb) * 0.004;
      if (areAllied(state, vNat.id, rebelId)) joinChance -= 0.45;
      if (myStr < rebelStr * 0.4) joinChance -= 0.18;
      const willJoin = Math.random() < Math.max(0.08, Math.min(0.95, joinChance));
      if (willJoin) {
        joinedIds.push(vNat.id);
        setWarPair(state, vNat.id, rebelId, onEvent);
        adjustRelation(state, vNat.id, suzId, 10);
        adjustReputation(state, vNat.id, 2);
        stances.push({ nationId: vNat.id, name: vNat.name, color: vNat.color?.fill || '#4a6b52', stance: 'join', reason: '奉詔勤王，出兵討逆' });
      } else {
        adjustRelation(state, vNat.id, suzId, -12);
        adjustReputation(state, vNat.id, -2);
        stances.push({ nationId: vNat.id, name: vNat.name, color: vNat.color?.fill || '#4a6b52', stance: 'abstain', reason: '託詞觀望，按兵不動' });
      }
    }

    const daySecC = LGZ.DAY_SEC || (150 / 90);
    state.royalCoalition = {
      rebelId,
      suzId,
      memberIds: [suzId, ...joinedIds],
      startedAtSec: state.elapsedSec || 0,
      reasonLabel,
      stances,
      playerPendingRem: playerMustDecide ? 30 * daySecC : 0
    };

    if (onEvent) {
      onEvent({
        title: `${rebelNat.name}${reasonLabel}！${suzNat.name}頒詔勤王討逆（${joinedIds.length} 國響應${playerMustDecide ? ' · 限 30 日表態' : ''}）`,
        severity: 'urgent',
        nodeId: suzNat.capitalId,
        nationId: state.playerNationId,
        autoPause: true,
        kind: 'coalition_stance',
        coalitionData: { rebelId, suzId, reasonLabel, stances, playerMustDecide }
      });
    }
    return { called: true, joinedCount: joinedIds.length };
  }

  function resolvePlayerCoalitionStance(state, join, onEvent) {
    const rc = state.royalCoalition;
    const pid = state.playerNationId;
    if (!rc || pid < 0) return false;
    rc.playerPendingRem = 0;
    const suzNat = state.nations[rc.suzId];
    const rebNat = state.nations[rc.rebelId];
    if (!suzNat || suzNat.eliminated || !rebNat || rebNat.eliminated) {
      state.royalCoalition = null;
      return false;
    }
    const st = (rc.stances || []).find(s => s.nationId === pid);
    if (join) {
      if (!rc.memberIds.includes(pid)) rc.memberIds.push(pid);
      setWarPair(state, pid, rc.rebelId, onEvent);
      adjustRelation(state, pid, rc.suzId, 12);
      adjustReputation(state, pid, 3);
      if (st) { st.stance = 'join'; st.reason = '奉詔勤王，出兵討逆'; }
      if (onEvent) {
        onEvent({
          title: `我邦奉詔勤王，正式對${rebNat ? rebNat.name : '逆藩'}宣戰討逆（王室邦交 +12 · 聲譽 +3）`,
          severity: 'important', nodeId: rebNat ? rebNat.capitalId : suzNat?.capitalId, nationId: pid
        });
      }
    } else {
      adjustRelation(state, pid, rc.suzId, -15);
      adjustReputation(state, pid, -3);
      if (st) { st.stance = 'abstain'; st.reason = '託詞觀望，按兵不動'; }
      if (onEvent) {
        onEvent({
          title: `我邦託詞觀望、未赴勤王之詔（王室邦交 -15 · 聲譽 -3）`,
          severity: 'important', nodeId: suzNat ? suzNat.capitalId : null, nationId: pid
        });
      }
    }
    return true;
  }

  function declareSelfKing(state, nationId, onEvent) {
    const chk = canDeclareSelfKing(state, nationId);
    if (!chk.ok) return { ok: false, reason: chk.reason };
    const nat = state.nations[nationId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const p = getPair(state, nationId, suz.id);
    if (p) p.vassal = false;
    nat.selfKing = true;
    nat.courtTier = 'wang';
    nat.peakCourtTier = 'wang';
    nat.peakCourtTierIdx = 6;
    adjustRelation(state, nationId, suz.id, -50);
    const res = triggerSuzerainReaction(state, nationId, suz.id, '僭號稱王', onEvent);
    return { ok: true, calledCoalition: res.called, joinedCount: res.joinedCount };
  }

  function setWarPair(state, aId, bId, onEvent) {
    const p = getPair(state, aId, bId);
    if (!p || p.atWar) return false;
    // Break any shared alliance so two nations can never be simultaneously allied and at war
    if (areAllied(state, aId, bId)) {
      const al = getAlliance(state, aId);
      if (al) al.members = al.members.filter(id => id !== bId);
      state.alliances = state.alliances.filter(x => x.members.length >= 2);
    }
    p.atWar = true;
    p.accessAtoB = 0;
    p.accessBtoA = 0;
    p.rel = Math.max(-100, p.rel - 60);
    // Recall / expel all envoys between aId & bId (15% chance stationed envoy caught & executed on outbreak)
    for (const ev of [...state.envoys]) {
      if ((ev.nationId === aId && ev.targetNationId === bId) || (ev.nationId === bId && ev.targetNationId === aId)) {
        if (ev.mission === 'summit') {
          delete ev.isLocalSummit;
          delete ev.prevMission;
          if (state.summit && state.summit.phase === 'inviting') {
            state.summit.attendingIds = (state.summit.attendingIds || []).filter(id => id !== ev.nationId);
            state.summit.arrivedIds = (state.summit.arrivedIds || []).filter(id => id !== ev.nationId);
            if (ev.nationId === state.playerNationId) state.summit.playerDecision = 'declined';
          }
        }
        if (ev.state === 'stationed' && LGZ.Talents && Math.random() < 0.15) {
          const tal = ev.talentId ? LGZ.Talents.getTalentById(state, ev.talentId) : LGZ.Talents.getEnvoyTalent(state, ev.personId);
          const hostName = state.nations[ev.targetNationId]?.name || '敵國';
          if (tal) LGZ.Talents.killTalent(state, tal, `戰火驟起，駐${hostName}使節「${tal.name}」遭扣押遇害`, onEvent);
        } else {
          recallEnvoy(state, ev, true);
        }
      }
    }
    return true;
  }

  function canBanquetForeignEnvoy(state, hostId, guestId) {
    const hostNat = state.nations[hostId];
    const guestNat = state.nations[guestId];
    const p = getPair(state, hostId, guestId);
    if (!hostNat || !guestNat || !p || guestNat.eliminated) return { ok: false, reason: '對象不存在', goldCost: 20, grainCost: 25 };
    if (p.atWar) return { ok: false, reason: '交戰期間無法設宴', goldCost: 20, grainCost: 25 };
    const fEv = state.envoys.find(e => e.nationId === guestId && e.targetNationId === hostId && (e.state === 'stationed' || e.state === 'audience'));
    if (!fEv) return { ok: false, reason: '對方目前無使節駐於我朝', goldCost: 20, grainCost: 25 };
    if ((p.banquetCoolRem || 0) > 0) {
      const remD = Math.max(1, LGZ.secToDays(p.banquetCoolRem));
      return { ok: false, reason: `近期已賜宴款待，尚須間隔 ${remD} 日`, goldCost: 20, grainCost: 25, coolDays: remD };
    }
    if ((hostNat.gold || 0) < 20 || (hostNat.grain || 0) < 25) {
      return { ok: false, reason: '國庫或糧倉不足（需 20 金、25 糧）', goldCost: 20, grainCost: 25 };
    }
    return { ok: true, reason: '設宴款待外使，增進雙邊邦交', goldCost: 20, grainCost: 25 };
  }

  function banquetForeignEnvoy(state, hostId, guestId, onEvent) {
    const chk = canBanquetForeignEnvoy(state, hostId, guestId);
    if (!chk.ok) return { ok: false, reason: chk.reason };
    const hostNat = state.nations[hostId];
    const guestNat = state.nations[guestId];
    const p = getPair(state, hostId, guestId);
    const fEv = state.envoys.find(e => e.nationId === guestId && e.targetNationId === hostId && (e.state === 'stationed' || e.state === 'audience'));
    hostNat.gold = Math.max(0, (hostNat.gold || 0) - chk.goldCost);
    hostNat.grain = Math.max(0, (hostNat.grain || 0) - chk.grainCost);
    let gain = 8;
    const hostMon = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, hostId) : null;
    const fTal = (LGZ.Talents && fEv && fEv.talentId) ? LGZ.Talents.getTalentById(state, fEv.talentId) : null;
    if (hostMon && LGZ.Talents && LGZ.Talents.scoreTalentForRole(hostMon, 'envoy') >= 6) gain += 1;
    if (fTal && LGZ.Talents && LGZ.Talents.scoreTalentForRole(fTal, 'envoy') >= 6) gain += 1;
    adjustRelation(state, hostId, guestId, gain);
    const daySec = LGZ.DAY_SEC || (150 / 90);
    p.banquetCoolRem = 180 * daySec;
    const evName = (fEv && fEv.name) || (fTal && fTal.name) || '外使';
    if (onEvent) {
      onEvent({ title: `設宴款待${guestNat.name}駐使${evName}，賓主盡歡（邦交 +${gain}）`, severity: 'world', nodeId: hostNat.capitalId, nationId: hostId });
    }
    return { ok: true, gain, evName };
  }

  function declareWar(state, initiatorId, targetId, onEvent) {
    const chk = canDeclareWar(state, initiatorId, targetId);
    if (!chk.ok) return false;
    const p = getPair(state, initiatorId, targetId);
    const initNat = state.nations[initiatorId];
    const targNat = state.nations[targetId];
    const hasEnvoy = !!hasDiplomaticChannel(state, initiatorId, targetId);
    const isJustWar = p.justWarFor === initiatorId;
    if (isJustWar) p.justWarFor = null;

    // Reputation & Ritual Law penalties ONLY on the initiator (waived if Casus Belli from envoy assassination)!
    let repLoss = 0;
    let ritLoss = 0;
    const isUnannounced = !hasEnvoy && !isJustWar;
    const isHuaxiaPrivateWar = !initNat.isSuzerain && !targNat.isSuzerain && !initNat.isBarbarian && !targNat.isBarbarian;
    if (isHuaxiaPrivateWar && !isJustWar) {
      adjustRitualLaw(state, -2, onEvent, `${initNat.name}私起兵戈`); ritLoss += 2;
    }
    if (isUnannounced) {
      adjustReputation(state, initiatorId, -8); repLoss += 8;
      adjustRitualLaw(state, -1, onEvent, `${initNat.name}不告而伐`); ritLoss += 1;
    }
    if (p.truceRem > 0) {
      adjustReputation(state, initiatorId, -15); repLoss += 15;
      adjustRitualLaw(state, -4, onEvent, `${initNat.name}毀約開戰`); ritLoss += 4;
      p.truceRem = 0;
    }
    if (state.nations[targetId]?.isSuzerain) {
      adjustRitualLaw(state, -5, onEvent, `${initNat.name}冒犯王室`); ritLoss += 5;
    }
    if (areAllied(state, initiatorId, targetId)) {
      adjustReputation(state, initiatorId, -18); repLoss += 18;
      adjustRitualLaw(state, -4, onEvent, `${initNat.name}背棄盟約`); ritLoss += 4;
      adjustRelation(state, initiatorId, targetId, -80);
      const al = getAlliance(state, initiatorId);
      if (al) {
        al.members = al.members.filter(id => id !== initiatorId);
        if (al.members.length < 2) state.alliances = state.alliances.filter(x => x.id !== al.id);
      }
    }

    // Gather Alliance Blocs (Single-pass, no recursion loop!)
    const alA = getAlliance(state, initiatorId);
    const alB = getAlliance(state, targetId);
    const sideA = alA ? [...alA.members] : [initiatorId];
    const sideB = alB ? [...alB.members] : [targetId];

    for (const a of sideA) {
      for (const b of sideB) {
        if (a !== b) setWarPair(state, a, b, onEvent);
      }
    }

    // Feudal Order (諸侯秩序): when Ritual Law >= 40, private war between Huaxia vassals triggers Royal Censure (45d -> 60d -> 60d)!
    const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    if (isHuaxiaPrivateWar && ritNow >= 40) {
      if (!isJustWar) { adjustReputation(state, initiatorId, -4); repLoss += 4; }
      p.warInitiator = initiatorId;
      p.royalCensureState = 'pending';
      p.royalCensureTimer = 45 * (LGZ.DAY_SEC || (150 / 90));
      p.defiedBy = [];
    }

    // Attacking Suzerain (犯上叛王): sever vassalage & trigger 3-tier Suzerain reaction!
    const involvesSuzerain = initNat.isSuzerain || targNat.isSuzerain;
    let suzReaction = { called: false, joinedCount: 0 };
    if (involvesSuzerain) {
      p.vassal = false;
      const rebelId = targNat.isSuzerain ? initiatorId : targetId;
      const suzId = targNat.isSuzerain ? targetId : initiatorId;
      const rebelNat = state.nations[rebelId];
      if (!rebelNat.isBarbarian) {
        suzReaction = triggerSuzerainReaction(state, rebelId, suzId, targNat.isSuzerain ? '舉兵犯闕' : '抗命叛王', onEvent);
      }
    }

    const involvesPlayer = sideA.includes(state.playerNationId) || sideB.includes(state.playerNationId);
    if (involvesPlayer && LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('war');
    if (onEvent && !suzReaction.called) {
      const penParts = [];
      if (repLoss > 0) penParts.push(`聲譽 -${repLoss}`);
      if (ritLoss > 0) penParts.push(`禮法 -${ritLoss}`);
      const penSuffix = penParts.length ? `（${penParts.join(' · ')}）` : '';
      let evTitle;
      if (targNat.isSuzerain) {
        evTitle = `${initNat.name}舉兵犯闕，對${targNat.name}宣戰！${penSuffix}`;
      } else {
        const warVerb = isUnannounced ? `不告而伐${targNat.name}！` : `遣使下書，正式對${targNat.name}宣戰！`;
        evTitle = `${initNat.name}${warVerb}${penSuffix}`;
      }
      onEvent({
        title: evTitle,
        severity: involvesPlayer ? 'urgent' : 'world',
        nodeId: targNat.capitalId,
        nationId: involvesPlayer ? state.playerNationId : initiatorId,
        autoPause: involvesPlayer && targetId === state.playerNationId
      });
    }
    return true;
  }

  function cancelMilitaryAccess(state, fromId, hostId, onEvent) {
    const p = getPair(state, fromId, hostId);
    if (!p) return;
    const daySec = LGZ.DAY_SEC || (150 / 90);
    if (fromId === p.a && p.accessAtoB > 0) {
      p.accessAtoB = 0;
      p.coolAtoB = 30 * daySec;
      expelStrandedArmies(state, fromId, hostId);
    } else if (fromId === p.b && p.accessBtoA > 0) {
      p.accessBtoA = 0;
      p.coolBtoA = 30 * daySec;
      expelStrandedArmies(state, fromId, hostId);
    }
    if (onEvent && (fromId === state.playerNationId || hostId === state.playerNationId)) {
      onEvent({
        title: `${state.nations[fromId].name}中止借道，駐境軍隊撤返母國（30 日內不得復請）`,
        severity: 'important', nodeId: state.nations[fromId].capitalId, nationId: fromId
      });
    }
  }

  function expelStrandedArmies(state, moverId, hostId) {
    const nat = state.nations[moverId];
    if (!nat || nat.eliminated) return;
    const myCities = state.nodes.filter(n => n.ownerId === moverId && n.level > 0);
    if (!myCities.length) return;

    for (const l of state.legions) {
      if (l.disbanded || l.nationId !== moverId) continue;
      const curNode = state.nodes[l.nodeId];
      const targNode = l.targetNodeId !== null ? state.nodes[l.targetNodeId] : null;
      const onHost = (curNode && curNode.ownerId === hostId) || (targNode && targNode.ownerId === hostId);
      if (!onHost) continue;

      // Pick nearest friendly city
      let bestCity = myCities[0], bestD = Infinity;
      for (const c of myCities) {
        const d = Math.hypot(c.x - curNode.x, c.y - curNode.y);
        if (d < bestD) { bestD = d; bestCity = c; }
      }
      const origin = l.targetNodeId !== null ? l.targetNodeId : l.nodeId;
      const path = LGZ.Military.findNodePath(state, origin, bestCity.id, moverId, true);
      if (path && path.length) {
        l.retreating = true;
        l.exiled = true;
        if (l.targetNodeId !== null) {
          l.path = path;
        } else {
          l.path = path;
          const nextHop = l.path.shift();
          const eIdx = state.edges.findIndex(e => (e.a === l.nodeId && e.b === nextHop) || (e.b === l.nodeId && e.a === nextHop));
          if (eIdx >= 0) {
            l.edgeIdx = eIdx;
            l.targetNodeId = nextHop;
            l.marchDir = state.edges[eIdx].a === l.nodeId ? 1 : -1;
            l.marchT = l.marchDir === 1 ? 0 : 1;
          } else {
            l.nodeId = bestCity.id; l.exiled = false;
          }
        }
      } else {
        // Landlocked fallback: snap back safely to nearest friendly city
        l.nodeId = bestCity.id;
        l.targetNodeId = null;
        l.path = [];
        l.edgeIdx = -1;
      }
    }
  }

  /* ==================== CAPITAL FALL & ELIMINATION HOOKS ==================== */
  function onCapitalCaptured(state, fallenNationId, newOwnerId, oldCapitalNode, onEvent) {
    const nat = state.nations[fallenNationId];
    if (!nat) return;

    // 1. Destroy Embassy in fallen capital
    oldCapitalNode.buildings = oldCapitalNode.buildings.filter(b => b.type !== 'embassy');

    // 2. Fallen nation loses ALL its outbound envoys & caravans (must restart from 1 envoy at new capital)
    for (const ev of state.envoys.filter(e => e.nationId === fallenNationId)) {
      if (ev.mission === 'spy') recordSpyIntel(state, ev.nationId, ev.targetNationId, ev.networkDepth);
      state.caravans = state.caravans.filter(c => c.envoyId !== ev.id);
    }
    state.envoys = state.envoys.filter(e => e.nationId !== fallenNationId);

    // 3. Relocate capital if surviving cities remain, or eliminate nation
    const remainCities = state.nodes.filter(n => n.ownerId === fallenNationId && n.level > 0);
    if (!remainCities.length) {
      onNationEliminated(state, fallenNationId, onEvent, newOwnerId);
      return;
    }

    remainCities.sort((a, b) => b.pop - a.pop);
    nat.capitalId = remainCities[0].id;
    if (LGZ.Talents && nat.monarch && nat.monarch.talentId) {
      const mt = LGZ.Talents.getTalentById(state, nat.monarch.talentId);
      if (mt && mt.alive) {
        const newCap = remainCities[0];
        mt.nodeId = newCap.id;
        const stillGovCity = LGZ.Talents.getMonarchGovernedCity ? LGZ.Talents.getMonarchGovernedCity(state, mt) : null;
        const newCapGov = newCap.governorId ? LGZ.Talents.getTalentById(state, newCap.governorId) : null;
        const hasSubjGov = !!(newCapGov && newCapGov.alive && newCapGov.role !== 'monarch');
        if (!stillGovCity && !hasSubjGov) {
          mt.roleTargetId = newCap.id;
          newCap.governorId = mt.id;
        } else if (!stillGovCity) {
          mt.roleTargetId = null;
        }
      }
    }

    // 4. All foreign envoys stationed at the fallen capital safely break out & return home!
    for (const ev of state.envoys.filter(e => e.targetNationId === fallenNationId)) {
      recallEnvoy(state, ev, false);
    }

    if (onEvent && fallenNationId === state.playerNationId) {
      onEvent({
        title: `舊都失陷，禮賓館毀於戰火，在外部使盡失！遷都至「${LGZ.getDisplayName(remainCities[0])}」`,
        severity: 'urgent', nodeId: remainCities[0].id, nationId: fallenNationId
      });
    }
  }

  function onNationEliminated(state, nationId, onEvent, killerId) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return;
    nat.eliminated = true;
    if (LGZ.Talents && LGZ.Talents.onNationEliminated) LGZ.Talents.onNationEliminated(state, nationId, killerId, onEvent);

    for (const l of state.legions) {
      if (!l.disbanded && l.nationId === nationId) {
        l.disbanded = true; l.targetNodeId = null; l.path = [];
      }
    }
    for (const ev of [...state.envoys]) {
      if (ev.nationId === nationId) {
        state.caravans = state.caravans.filter(c => c.envoyId !== ev.id);
        state.envoys = state.envoys.filter(e => e.id !== ev.id);
      } else if (ev.targetNationId === nationId) {
        recallEnvoy(state, ev, false);
      }
    }
    state.caravans = (state.caravans || []).filter(c => c.nationId !== nationId && c.targetNationId !== nationId);
    for (const al of state.alliances) al.members = al.members.filter(id => id !== nationId);
    if (state.royalCoalition) {
      if (nationId === state.royalCoalition.suzId || nationId === state.royalCoalition.rebelId) {
        state.royalCoalition = null;
      } else {
        state.royalCoalition.memberIds = state.royalCoalition.memberIds.filter(id => id !== nationId);
      }
    }
    if (state.summit && state.summit.phase !== 'idle') {
      if (nat.isSuzerain) {
        revertEerieVisageIfNeeded(state, state.summit, nat);
        if (state.summit.phase === 'inviting' && state.summit.playerTributePaid) {
          const pNat = state.nations[state.playerNationId];
          if (pNat && !pNat.eliminated) {
            pNat.gold = (pNat.gold || 0) + (state.summit.playerTributePaid.gold || 0);
            pNat.grain = Math.min(pNat.grainCap || 99999, (pNat.grain || 0) + (state.summit.playerTributePaid.grain || 0));
          }
        }
        initSummitState(state);
      } else {
        for (const key of ['invitedIds', 'attendingIds', 'declinedIds', 'arrivedIds']) {
          if (Array.isArray(state.summit[key])) state.summit[key] = state.summit[key].filter(id => id !== nationId);
        }
      }
    }
    state.alliances = state.alliances.filter(al => al.members.length >= 2);
    for (const p of Object.values(state.diplomacy)) {
      if (p.a === nationId || p.b === nationId) { p.atWar = false; p.vassal = false; p.accessAtoB = 0; p.accessBtoA = 0; }
    }
    const killerNat = (killerId !== undefined && killerId !== null && killerId >= 0) ? state.nations[killerId] : null;
    if (nat.isBarbarian) {
      adjustRitualLaw(state, 4.0, onEvent, killerNat ? `尊王攘夷：${killerNat.name}蕩平${nat.name}` : `塞外${nat.name}覆滅`);
      if (killerNat && !killerNat.isBarbarian) adjustReputation(state, killerId, 6);
      if (onEvent) {
        onEvent({
          title: killerNat ? `尊王攘夷！${killerNat.name}蕩平塞外「${nat.name}」，天下禮法大振！` : `塞外「${nat.name}」部眾覆滅，邊患稍平`,
          severity: 'important', nationId: state.playerNationId
        });
      }
    } else {
      adjustRitualLaw(state, -4.0, onEvent, killerNat ? `${killerNat.name}兼併${nat.name}` : `${nat.name}滅國絕祀`);
      if (onEvent) {
        onEvent({
          title: killerNat ? `${nat.name}為${killerNat.name}所滅，國祚斷絕！` : `${nat.name}國祚斷絕，覆滅於亂世`,
          severity: 'important', nationId: state.playerNationId
        });
      }
    }
  }

  /* ==================== TICK ENVOYS, CARAVANS, COOLDOWNS & SPY DECAY ==================== */
  function launchDisguisedCaravan(state, envoy) {
    const fromNat = state.nations[envoy.nationId];
    const toNat = state.nations[envoy.targetNationId];
    if (!fromNat || !toNat || fromNat.eliminated || toNat.eliminated) return;
    const path = LGZ.Military.findNodePath(state, fromNat.capitalId, toNat.capitalId, envoy.nationId, true);
    if (!path || !path.length) return;
    const firstHop = path.shift();
    const eIdx = state.edges.findIndex(e => (e.a === fromNat.capitalId && e.b === firstHop) || (e.b === fromNat.capitalId && e.a === firstHop));
    if (eIdx === -1) return;
    state.caravans.push({
      id: nextCaravanId++,
      envoyId: envoy.id,
      nationId: envoy.nationId,
      targetNationId: envoy.targetNationId,
      mission: envoy.mission,
      isSpy: envoy.mission === 'spy',
      returningHome: false,
      nodeId: fromNat.capitalId,
      targetNodeId: firstHop,
      path,
      edgeIdx: eIdx,
      marchDir: state.edges[eIdx].a === fromNat.capitalId ? 1 : -1,
      marchT: state.edges[eIdx].a === fromNat.capitalId ? 0 : 1
    });
  }

  function advanceTokenAlongPath(state, tok, speed, dt) {
    if (tok.targetNodeId === null || tok.edgeIdx < 0) return false;
    const e = state.edges[tok.edgeIdx];
    if (!e) return true;
    const a = state.nodes[e.a], b = state.nodes[e.b];
    const dist = Math.max(120, Math.hypot(a.x - b.x, a.y - b.y));
    tok.marchT += tok.marchDir * (speed * dt) / dist;

    if ((tok.marchDir === 1 && tok.marchT >= 1) || (tok.marchDir === -1 && tok.marchT <= 0)) {
      tok.nodeId = tok.targetNodeId;
      tok.targetNodeId = null;
      tok.edgeIdx = -1;
      tok.marchT = 0;

      if (tok.path && tok.path.length > 0) {
        const nextHop = tok.path.shift();
        const eIdx = state.edges.findIndex(ed => (ed.a === tok.nodeId && ed.b === nextHop) || (ed.b === tok.nodeId && ed.a === nextHop));
        if (eIdx >= 0) {
          tok.edgeIdx = eIdx;
          tok.targetNodeId = nextHop;
          tok.marchDir = state.edges[eIdx].a === tok.nodeId ? 1 : -1;
          tok.marchT = tok.marchDir === 1 ? 0 : 1;
          return false;
        }
      }
      return true; // Arrived at final destination!
    }
    return false;
  }

  function tickDiplomacy(state, dt, onEvent) {
    // 1. Timers: Truce, Military Access, Cooldowns, Spy Decay
    const suzerain = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const ritGlobal = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    if (state.royalCoalition) {
      const rc = state.royalCoalition;
      const reb = state.nations[rc.rebelId];
      if (!suzerain || !reb || reb.eliminated || !isAtWar(state, rc.rebelId, suzerain.id)) {
        state.royalCoalition = null;
      } else if ((rc.playerPendingRem || 0) > 0) {
        rc.playerPendingRem = Math.max(0, rc.playerPendingRem - dt);
        if (rc.playerPendingRem === 0) {
          resolvePlayerCoalitionStance(state, false, onEvent);
        }
      }
    }
    for (const p of Object.values(state.diplomacy)) {
      if (p.medCool > 0) p.medCool = Math.max(0, p.medCool - dt);
      if (p.propCool > 0) p.propCool = Math.max(0, p.propCool - dt);
      if (p.atWar) {
        p.warDays = (p.warDays || 0) + dt;
        // Feudal Order 3-Strike Royal Censure (禮法 >= 40: escalates across up to 3 decrees)
        const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
        const suzAtPeaceWithBoth = suzerain && !isAtWar(state, suzerain.id, p.a) && !isAtWar(state, suzerain.id, p.b);
        if (suzAtPeaceWithBoth && p.a !== suzerain.id && p.b !== suzerain.id && p.royalCensureState === 'pending' && ritNow >= 40 && (p.censureCount || 0) < 3) {
          p.royalCensureTimer = (p.royalCensureTimer || 0) - dt;
          if (p.royalCensureTimer <= 0) {
            p.royalCensureState = 'dispatched';
            const nextStrike = (p.censureCount || 0) + 1;
            const strikeLabel = nextStrike === 1 ? '初詔' : (nextStrike === 2 ? '再詔' : '三詔');
            const nA = state.nations[p.a], nB = state.nations[p.b];
            if (nA && nB && !nA.eliminated && !nB.eliminated && !nA.isBarbarian && !nB.isBarbarian) {
              if (p.a === state.playerNationId || p.b === state.playerNationId) {
                const otherId = p.a === state.playerNationId ? p.b : p.a;
                const otherNat = state.nations[otherId];
                const localAtSuz = getStationedEnvoy(state, state.playerNationId, suzerain.id);
                const alreadyCensureEnRoute = state.envoys.some(e => e.mission === 'royal_censure' && e.targetNationId === state.playerNationId);
                if (localAtSuz) {
                  if (onEvent) {
                    onEvent({
                      title: `天子${strikeLabel}！召見我駐王都使節「${localAtSuz.name || '特使'}」，勒令與${otherNat.name}即刻停戰（第 ${nextStrike}/3 詔）！`,
                      severity: 'urgent', nodeId: suzerain.capitalId, nationId: state.playerNationId,
                      autoPause: true, kind: 'suzerain_mediate', targetNationId: otherId, censureStrike: nextStrike
                    });
                  }
                } else if (!alreadyCensureEnRoute) {
                  const rEv = dispatchEnvoy(state, suzerain.id, state.playerNationId, 'royal_censure', null);
                  if (rEv) {
                    rEv.censureOtherId = otherId;
                    rEv.censureStrike = nextStrike;
                    if (onEvent) {
                      onEvent({
                        title: `天子${strikeLabel}！遣王使「${rEv.name || '特使'}」星夜馳赴我都城，勒令與${otherNat.name}停兵（第 ${nextStrike}/3 詔）`,
                        severity: 'important', nodeId: suzerain.capitalId, nationId: state.playerNationId
                      });
                    }
                  } else if (onEvent) {
                    onEvent({
                      title: `天子${strikeLabel}譴責私戰，勒令我方與${otherNat.name}停戰（第 ${nextStrike}/3 詔）`,
                      severity: 'urgent', nodeId: suzerain.capitalId, nationId: state.playerNationId,
                      autoPause: true, kind: 'suzerain_mediate', targetNationId: otherId, censureStrike: nextStrike
                    });
                  }
                }
              } else {
                const stabP = ['virtuous', 'guardian'];
                const strikeBoost = nextStrike === 1 ? 0 : (nextStrike === 2 ? 0.22 : 0.42);
                const relA = getPair(state, p.a, suzerain.id)?.rel || 0;
                const relB = getPair(state, p.b, suzerain.id)?.rel || 0;
                const fearA = (relA <= -35 && nA.personality !== 'hegemon') ? 0.35 : 0;
                const fearB = (relB <= -35 && nB.personality !== 'hegemon') ? 0.35 : 0;
                const obeyA = Math.random() < Math.min(0.95, (stabP.includes(nA.personality) ? 0.78 : 0.36) + strikeBoost + fearA);
                const obeyB = Math.random() < Math.min(0.95, (stabP.includes(nB.personality) ? 0.78 : 0.36) + strikeBoost + fearB);
                p.censureCount = nextStrike;
                if (obeyA && obeyB) {
                  executeTreaty(state, p.a, p.b, 'truce', 0, onEvent);
                  adjustRitualLaw(state, 2, onEvent, `天子${strikeLabel}勒令${nA.name}${nB.name}停戰有成`);
                } else {
                  if (obeyA) adjustReputation(state, p.a, 2);
                  else applyRoyalDefiancePenalty(state, p.a, nextStrike, onEvent);
                  if (obeyB) adjustReputation(state, p.b, 2);
                  else applyRoyalDefiancePenalty(state, p.b, nextStrike, onEvent);
                  if (nextStrike < 3) {
                    p.royalCensureState = 'pending';
                    p.royalCensureTimer = 60 * (LGZ.DAY_SEC || (150 / 90));
                  } else {
                    p.royalCensureState = 'exhausted';
                  }
                }
              }
            }
          }
        }
      } else {
        p.warDays = 0;
        p.royalCensureState = null;
        p.censureCount = 0;
      }
      if (p.encircleCool > 0) p.encircleCool = Math.max(0, p.encircleCool - dt);
      if (p.accessReqCool > 0) p.accessReqCool = Math.max(0, p.accessReqCool - dt);
      if (p.banquetCoolRem > 0) p.banquetCoolRem = Math.max(0, p.banquetCoolRem - dt);

      if (p.truceRem > 0) {
        p.truceRem = Math.max(0, p.truceRem - dt);
        if (p.truceRem === 0) {
          adjustReputation(state, p.a, 2);
          adjustReputation(state, p.b, 2);
          if (isOrthodoxRitualPair(state, p.a, p.b)) {
            adjustRitualLaw(state, 1, onEvent, '停戰期滿信守盟約');
          }
        }
      }
      if (p.accessAtoB > 0) {
        p.accessAtoB = Math.max(0, p.accessAtoB - dt);
        if (p.accessAtoB === 0) {
          p.coolAtoB = 30 * (LGZ.DAY_SEC || (150 / 90));
          expelStrandedArmies(state, p.a, p.b);
        }
      }
      if (p.accessBtoA > 0) {
        p.accessBtoA = Math.max(0, p.accessBtoA - dt);
        if (p.accessBtoA === 0) {
          p.coolBtoA = 30 * (LGZ.DAY_SEC || (150 / 90));
          expelStrandedArmies(state, p.b, p.a);
        }
      }
      if (p.coolAtoB > 0) p.coolAtoB = Math.max(0, p.coolAtoB - dt);
      if (p.coolBtoA > 0) p.coolBtoA = Math.max(0, p.coolBtoA - dt);
      if (p.aiGiftCool > 0) p.aiGiftCool = Math.max(0, p.aiGiftCool - dt);
      if ((p.recentGifts || 0) > 0) {
        p.giftDecayTimer = (p.giftDecayTimer || 0) + dt;
        const decaySpan = 180 * (LGZ.DAY_SEC || (150 / 90));
        if (p.giftDecayTimer >= decaySpan) {
          p.giftDecayTimer -= decaySpan;
          p.recentGifts = Math.max(0, p.recentGifts - 1);
        }
      }
    }

    // Low-Relation Suzerain Ultimatum & War (with 5-loophole guardrails + AI emergency tribute adaptation)
    if (suzerain && !suzerain.eliminated && ritGlobal >= 40) {
      const daySecU = LGZ.DAY_SEC || (150 / 90);
      const suzBusyAtWar = state.nations.some(o => !o.eliminated && o.id !== suzerain.id && isAtWar(state, suzerain.id, o.id));
      const readyVassals = state.nations.filter(v =>
        !v.eliminated && !v.isSuzerain && !v.isBarbarian && !v.nomadic &&
        isVassal(state, v.id, suzerain.id) && !isAtWar(state, v.id, suzerain.id)
      );
      for (const nat of state.nations) {
        if (nat.eliminated || nat.isSuzerain || nat.isBarbarian || nat.nomadic) continue;
        const sp = getPair(state, suzerain.id, nat.id);
        if (!sp) continue;
        const canTrigger = !sp.atWar && !(sp.truceRem > 0) &&
          ((nat.royalPardonUntil || 0) <= (state.elapsedSec || 0)) &&
          !suzBusyAtWar &&
          readyVassals.filter(v => v.id !== nat.id).length >= 2;

        if (!canTrigger) {
          if (sp.atWar && nat.royalUltimatumRem) nat.royalUltimatumRem = 0;
          continue;
        }
        if ((nat.royalUltimatumRem || 0) > 0) {
          if (sp.rel > -50) {
            nat.royalUltimatumRem = 0;
            if (nat.isPlayer && onEvent) {
              onEvent({
                title: `我方與${suzerain.name}邦交回溫，天子撤銷問罪通牒`,
                severity: 'important', nodeId: suzerain.capitalId, nationId: nat.id
              });
            }
          } else {
            nat.royalUltimatumRem -= dt;
            // AI Adaptation: send emergency tribute to appease Suzerain before coalition war triggers
            if (!nat.isPlayer && nat.gold >= 60 && nat.royalUltimatumRem < 72 * daySecU) {
              nat.gold -= 60;
              suzerain.gold += 60;
              adjustRelation(state, nat.id, suzerain.id, 28);
              nat.royalUltimatumRem = 0;
              if (onEvent) {
                onEvent({
                  title: `${nat.name}懼於王威，急遣使向${suzerain.name}進貢謝罪以平天子之怒`,
                  severity: 'world', nodeId: suzerain.capitalId, nationId: state.playerNationId
                });
              }
              continue;
            }
            if (nat.royalUltimatumRem <= 0) {
              nat.royalUltimatumRem = 0;
              if (sp.rel <= -65) {
                declareWar(state, suzerain.id, nat.id, onEvent, false);
                break; // One royal punitive war at a time
              }
            }
          }
        } else if (sp.rel <= -55) {
          nat.royalUltimatumRem = 90 * daySecU;
          if (nat.isPlayer && onEvent) {
            onEvent({
              title: `王室最後通牒！${suzerain.name}因我方久懷貳心震怒，限期 90 日內修好或朝貢（關係須回升至 -50 以上），否則將頒詔號召天下共伐！`,
              severity: 'urgent', nodeId: suzerain.capitalId, nationId: nat.id, autoPause: true
            });
          }
        }
      }
    }

    // Cached Spy Intel decays gradually over time
    for (const nat of state.nations) {
      if (!nat.spyCache) continue;
      for (const tidStr of Object.keys(nat.spyCache)) {
        const entry = nat.spyCache[tidStr];
        entry.decayTimer -= dt;
        if (entry.decayTimer <= 0) {
          entry.depth--;
          entry.decayTimer = 45;
          if (entry.depth <= 0) delete nat.spyCache[tidStr];
        }
      }
    }

    // 2. Physical Envoys
    for (let i = state.envoys.length - 1; i >= 0; i--) {
      const ev = state.envoys[i];
      const homeNat = state.nations[ev.nationId];
      const targNat = state.nations[ev.targetNationId];
      if (!homeNat || homeNat.eliminated || !targNat || targNat.eliminated) {
        state.envoys.splice(i, 1);
        continue;
      }

      const postInfo = (LGZ.Economy && LGZ.Economy.getNationPosthouseBonus) ? LGZ.Economy.getNationPosthouseBonus(state, ev.nationId) : null;
      const postMul = (postInfo && typeof postInfo === 'object') ? (postInfo.envoySpeedMul || 1) : (1 + (Number(postInfo) || 0));
      const evSpdMul = (LGZ.Talents ? Math.max(0.7, 1 + (LGZ.Talents.getEnvoyMods(state, ev).envoySpdPct || 0)) : 1) * postMul;
      if (ev.state === 'traveling') {
        const arrived = advanceTokenAlongPath(state, ev, (ev.mission === 'summit' ? 84 : 68) * evSpdMul, dt);
        if (arrived) {
          if (ev.nodeId !== targNat.capitalId) {
            // Target capital relocated mid-flight! Re-route cleanly
            const newPath = LGZ.Military.findNodePath(state, ev.nodeId, targNat.capitalId, ev.nationId, true);
            if (newPath && newPath.length) {
              const nh = newPath.shift();
              const eIdx = state.edges.findIndex(ed => (ed.a === ev.nodeId && ed.b === nh) || (ed.b === ev.nodeId && ed.a === nh));
              if (eIdx >= 0) {
                ev.path = newPath; ev.edgeIdx = eIdx; ev.targetNodeId = nh;
                ev.marchDir = state.edges[eIdx].a === ev.nodeId ? 1 : -1;
                ev.marchT = ev.marchDir === 1 ? 0 : 1;
                continue;
              }
            }
          }
          ev.caravanTimer = 2;
          if (ev.mission === 'royal_censure') {
            const otherId = ev.censureOtherId;
            const otherNat = state.nations[otherId];
            const strike = ev.censureStrike || 1;
            const strikeLabel = strike === 1 ? '初詔' : (strike === 2 ? '再詔' : '三詔');
            const cp = (otherId !== undefined && otherId !== null) ? getPair(state, ev.targetNationId, otherId) : null;
            if (cp && cp.atWar && otherNat && ev.targetNationId === state.playerNationId && onEvent) {
              onEvent({
                title: `天子${strikeLabel}！王使「${ev.name || '特使'}」抵我都城宣詔，勒令與${otherNat.name}即刻停戰（第 ${strike}/3 詔）！`,
                severity: 'urgent', nodeId: targNat.capitalId, nationId: state.playerNationId,
                autoPause: true, kind: 'suzerain_mediate', targetNationId: otherId, censureStrike: strike
              });
            }
            recallEnvoy(state, ev, false);
          } else if (ev.mission === 'req_access') {
            if (ev.targetNationId === state.playerNationId) {
              ev.state = 'req_access_wait';
              ev.waitRem = 30 * (LGZ.DAY_SEC || (150 / 90));
              if (onEvent) {
                onEvent({
                  title: `${homeNat.name}遣使「${ev.name || '特使'}」抵我都城求借道一年（願獻 ${ev.offeredGold || 200} 金 · 限 30 日回覆）`,
                  severity: 'urgent', nodeId: targNat.capitalId, nationId: state.playerNationId,
                  kind: 'ai_access_request', envoyId: ev.id, fromNationId: ev.nationId, offeredGold: ev.offeredGold || 200
                });
              }
            } else {
              const evalA = evaluateTreaty(state, ev.nationId, ev.targetNationId, 'access');
              if (!evalA.refused && homeNat.gold >= (evalA.goldCost || 0)) {
                executeTreaty(state, ev.nationId, ev.targetNationId, 'access', evalA.goldCost || 0, onEvent);
              }
              recallEnvoy(state, ev, false);
            }
          } else if (ev.nationId === state.playerNationId && ev.mission !== 'summit') {
            ev.state = 'audience';
            if (onEvent) {
              onEvent({
                title: `使節「${ev.name || '特使'}」已抵${targNat.name}都城，展開殿前議約`,
                severity: 'important', nodeId: targNat.capitalId, nationId: ev.nationId,
                kind: 'envoy_arrived', envoyId: ev.id
              });
            }
          } else {
            ev.state = 'stationed';
          }
        }
      } else if (ev.state === 'req_access_wait') {
        if ((ev.waitRem || 0) > 0) {
          ev.waitRem = Math.max(0, ev.waitRem - dt);
          if (ev.waitRem === 0) resolveAiAccessRequest(state, ev.id, false, onEvent);
        }
      } else if (ev.state === 'returning') {
        const arrived = advanceTokenAlongPath(state, ev, 74, dt);
        if (arrived) state.envoys.splice(i, 1);
      } else if (ev.state === 'stationed') {
        // Natural slight diplomatic goodwill while stationed peacefully

        // Progressive Spy Network growth (Lv.1 Capital -> Lv.2 Neighbors -> Lv.3 Whole Nation)
        const evMods = LGZ.Talents ? LGZ.Talents.getEnvoyMods(state, ev) : null;
        const canSpy = ev.mission === 'spy' || ((ev.mission === 'trade' || ev.mission === 'grain') && evMods && evMods.dualTradeSpy);
        if (canSpy && ev.networkDepth < 3) {
          const spyMul = evMods ? Math.max(0.7, 1 + (evMods.spyPct || 0)) : 1;
          ev.networkProg += dt * spyMul;
          if (ev.networkProg >= 45) {
            ev.networkProg = 0;
            ev.networkDepth++;
            if (ev.nationId === state.playerNationId && onEvent) {
              const lvlTxt = ev.networkDepth === 2 ? '已滲透鄰近群城' : '已布滿全國，全境盡收眼底';
              onEvent({ title: `駐${targNat.name}密探網擴張：${lvlTxt}`, severity: 'important', nodeId: targNat.capitalId, nationId: ev.nationId });
            }
          }
        }

        if (ev.mission === 'peace' || ev.mission === 'summit') continue;
        // Launch Disguised Trade / Spy Caravans between Capitals
        const activeCar = state.caravans.some(c => c.envoyId === ev.id);
        if (!activeCar) {
          ev.caravanTimer -= dt;
          if (ev.caravanTimer <= 0) {
            ev.caravanTimer = 4;
            launchDisguisedCaravan(state, ev);
          }
        }
      }
    }

    // 3. Disguised Diplomatic Caravans
    for (let i = state.caravans.length - 1; i >= 0; i--) {
      const c = state.caravans[i];
      const homeNat = state.nations[c.nationId];
      const targNat = state.nations[c.targetNationId];
      if (!homeNat || !targNat || homeNat.eliminated || targNat.eliminated || isAtWar(state, c.nationId, c.targetNationId)) {
        state.caravans.splice(i, 1);
        continue;
      }

      const arrived = advanceTokenAlongPath(state, c, 54, dt);
      if (arrived) {
        if (!c.returningHome) {
          // Reached target capital -> turn around back to home capital
          c.returningHome = true;
          const backPath = LGZ.Military.findNodePath(state, c.nodeId, homeNat.capitalId, c.nationId, true);
          if (backPath && backPath.length) {
            const nh = backPath.shift();
            const eIdx = state.edges.findIndex(ed => (ed.a === c.nodeId && ed.b === nh) || (ed.b === c.nodeId && ed.a === nh));
            if (eIdx >= 0) {
              c.path = backPath; c.edgeIdx = eIdx; c.targetNodeId = nh;
              c.marchDir = state.edges[eIdx].a === c.nodeId ? 1 : -1;
              c.marchT = c.marchDir === 1 ? 0 : 1;
              continue;
            }
          }
          state.caravans.splice(i, 1);
        } else {
          // Returned to Home Capital! Pay out Trade gold / Grain import & grow network
          const ev = state.envoys.find(e => e.id === c.envoyId && e.state === 'stationed');
          const carEvMods = (ev && LGZ.Talents) ? LGZ.Talents.getEnvoyMods(state, ev) : null;
          const isTri = !!(carEvMods && carEvMods.dualTradeSpy);
          const doTrade = !!(ev && (ev.mission === 'trade' || isTri));
          const doGrain = !!(ev && (ev.mission === 'grain' || isTri));
          if ((doTrade || doGrain) && (!c.isSpy || isTri)) {
            const homeCap = state.nodes[homeNat.capitalId];
            const est = estimateEnvoyYield(state, ev);
            if (doTrade) {
              homeNat.gold += est.tradeGold;
              ev.lastPayout = est.tradeGold;
              ev.totalEarned = (ev.totalEarned || 0) + est.tradeGold;
            }
            if (doGrain) {
              const gCap = homeNat.grainCap || 99999;
              const addG = Math.min(Math.max(0, gCap - homeNat.grain), est.grainAmount);
              homeNat.grain += addG;
              ev.lastGrainPayout = est.grainAmount;
            }
            if (homeNat.isPlayer && homeCap) {
              state.floatTexts = state.floatTexts || [];
              if (doTrade && doGrain) {
                state.floatTexts.push({ x: homeCap.x, y: homeCap.y - 28, text: `互市 ＋${est.tradeGold} 金 · 糴糧 ＋${est.grainAmount} 糧`, color: '#5d6319', age: 0, dur: 2.8 });
              } else if (doGrain) {
                state.floatTexts.push({ x: homeCap.x, y: homeCap.y - 28, text: `糴糧 ＋${est.grainAmount} 糧`, color: '#2f7d5b', age: 0, dur: 2.5 });
              } else {
                state.floatTexts.push({ x: homeCap.x, y: homeCap.y - 28, text: `互市 ＋${est.tradeGold} 金`, color: '#7d5616', age: 0, dur: 2.5 });
              }
            }
            const cp = getPair(state, c.nationId, c.targetNationId);
            if (cp && cp.rel < 35) adjustRelation(state, c.nationId, c.targetNationId, Math.min(2, 35 - cp.rel));
            if (!isTri) {
              ev.networkProg++;
              if (ev.networkDepth < 3 && ev.networkProg >= 2) {
                ev.networkProg = 0;
                ev.networkDepth++;
                if (c.nationId === state.playerNationId && onEvent) {
                  const upMsg = doGrain
                    ? `對${targNat.name}糴糧糧道擴至第 ${ev.networkDepth} 階，運糧大增`
                    : `對${targNat.name}商網擴至第 ${ev.networkDepth} 階，商稅大增`;
                  onEvent({ title: upMsg, severity: 'world', nodeId: homeNat.capitalId, nationId: c.nationId });
                }
              }
            }
          }
          state.caravans.splice(i, 1);
        }
      }
    }

    // 4. Periodic AI Encirclement Check & Purposeful Military Access Request
    state.aiDipCheckAcc = (state.aiDipCheckAcc || 0) + dt;
    if (state.aiDipCheckAcc >= 18) {
      state.aiDipCheckAcc = 0;
      tickAiEncirclementAndAccess(state, onEvent);
    }
  }

  function tickAiEncirclementAndAccess(state, onEvent) {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const Mil = LGZ.Military;
    if (!Mil) return;
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const ritGlobal = state.ritualLaw !== undefined ? state.ritualLaw : 50;

    for (const nat of state.nations) {
      if (nat.isPlayer || nat.isSuzerain || nat.eliminated) continue;
      const myCities = state.nodes.filter(n => n.ownerId === nat.id && n.level > 0);
      if (!myCities.length) continue;

      // 0) Independent AI minor personality-based petition to Suzerain
      if (suz && !nat.isBarbarian && !nat.nomadic && !isVassal(state, nat.id, suz.id) && !isAtWar(state, nat.id, suz.id) && ritGlobal >= 40 && !nat.selfKing) {
        const foundedSec = nat.foundedAtSec !== undefined ? nat.foundedAtSec : ((nat.foundedDay || 0) * daySec);
        const ageYears = Math.max(0, ((state.elapsedSec || 0) - foundedSec) / (360 * daySec));
        const sp = getPair(state, nat.id, suz.id);
        const rel = sp ? (sp.rel || 0) : 0;
        const pers = nat.personality || 'virtuous';
        let willing = false;
        if (pers === 'virtuous') willing = ritGlobal >= 40 && (myCities.length >= 2 || ageYears >= 1.5);
        else if (pers === 'guardian') willing = ritGlobal >= 45 && (myCities.length >= 2 || ageYears >= 2.0);
        else if (pers === 'opportunist') willing = (ritGlobal >= 60 || rel >= 20) && (myCities.length >= 2 || ageYears >= 2.0);
        else if (pers === 'hegemon') willing = ritGlobal >= 75 && ageYears >= 3.0;
        if (willing && (nat.gold || 0) >= 100 && rel >= -25 && getEffectiveReputation(state, nat.id) >= 20) {
          petitionSuzerain(state, nat.id, onEvent);
        }
      }

      // A) Refined Encirclement check: Military Access = exit, >= 50% blocked, excludes peaceful/Suzerain
      let hasFreeExit = false;
      let totalForeignBorders = 0;
      const blockerCounts = {};
      for (const c of myCities) {
        for (const nbId of (c.neighbors || [])) {
          const nb = state.nodes[nbId];
          if (!nb || nb.ownerId === nat.id) continue;
          if (nb.level < 0 || nb.ownerId === -2 || isAtWar(state, nat.id, nb.ownerId) || getAccessRem(state, nat.id, nb.ownerId) > 0) {
            hasFreeExit = true; break;
          }
          if (nb.ownerId >= 0) {
            totalForeignBorders++;
            blockerCounts[nb.ownerId] = (blockerCounts[nb.ownerId] || 0) + 1;
          }
        }
        if (hasFreeExit) break;
      }
      if (!hasFreeExit && totalForeignBorders > 0 && nat.personality !== 'virtuous') {
        const topBlocker = Object.entries(blockerCounts).sort((a, b) => b[1] - a[1])[0];
        if (topBlocker && (topBlocker[1] / totalForeignBorders) >= 0.5) {
          const bId = Number(topBlocker[0]);
          const bNat = state.nations[bId];
          const p = getPair(state, nat.id, bId);
          if (p && bNat && !bNat.isSuzerain && !areAllied(state, nat.id, bId)) {
            const myStr = getMilitaryStrength(state, nat.id);
            const theirStr = Math.max(1, getMilitaryStrength(state, bId));
            if (myStr < theirStr * 0.75 && p.rel >= 0) {
              // Weak & friendly: send trade/gift envoy to seek alliance rather than hostility
              const usedEnv = state.envoys.filter(e => e.nationId === nat.id).length;
              if (!getActiveEnvoyTo(state, nat.id, bId) && usedEnv < getEnvoyCap(state, nat.id)) {
                dispatchEnvoy(state, nat.id, bId, 'trade', onEvent);
              }
            } else if ((p.encircleCool || 0) <= 0 && p.rel > -40) {
              p.encircleCool = 360 * daySec;
              const drop = Math.min(8, p.rel - (-40));
              if (drop > 0) adjustRelation(state, nat.id, bId, -drop);
              if (bId === state.playerNationId && drop > 0 && onEvent) {
                onEvent({
                  title: `${nat.name}疆域半數以上遭我方環繞，對我頗生戒心（邦交 -${drop}）`,
                  severity: 'important', nodeId: nat.capitalId, nationId: state.playerNationId
                });
              }
            }
          }
        }
      }

      // A2) Proactive AI Diplomacy: dispatch trade/friendship envoys (including to player capital for 彼使在朝!)
      if (!nat.nomadic && Math.random() < 0.22) {
        const usedEnv = state.envoys.filter(e => e.nationId === nat.id).length;
        if (usedEnv < getEnvoyCap(state, nat.id)) {
          const cands = state.nations.filter(o =>
            !o.eliminated && !o.nomadic && o.id !== nat.id &&
            !isAtWar(state, nat.id, o.id) && !getActiveEnvoyTo(state, nat.id, o.id) &&
            ((getPair(state, nat.id, o.id)?.rel || 0) >= -15)
          );
          if (cands.length) {
            const aiLowG = ((nat.grain || 0) / Math.max(1, nat.grainCap || 1000)) < 0.25;
            if (aiLowG) {
              cands.sort((a, b) => getNationFarmLevelSum(state, b.id) - getNationFarmLevelSum(state, a.id));
            } else {
              cands.sort((a, b) => (b.isPlayer ? 25 : 0) + (getPair(state, nat.id, b.id)?.rel || 0) - ((a.isPlayer ? 25 : 0) + (getPair(state, nat.id, a.id)?.rel || 0)));
            }
            const targ = cands[0];
            const initMission = aiLowG ? 'grain' : 'trade';
            const ev = dispatchEnvoy(state, nat.id, targ.id, initMission, null);
            if (ev && targ.isPlayer && onEvent) {
              onEvent({
                title: `${nat.name}遣使「${ev.name || '特使'}」前來我都城${aiLowG ? '糴糧修好' : '通商修好'}`,
                severity: 'world', nodeId: targ.capitalId, nationId: state.playerNationId
              });
            }
          }
        }
      }

      // A3) AI Grain Relief Switching (auto-switch a trade envoy to grain when low on grain, switch back when stable)
      if (!nat.nomadic) {
        const gRatio = (nat.grain || 0) / Math.max(1, nat.grainCap || 1000);
        const myStationed = state.envoys.filter(e => e.nationId === nat.id && e.state === 'stationed' && (e.mission === 'trade' || e.mission === 'grain'));
        if (gRatio < 0.25 && !myStationed.some(e => e.mission === 'grain')) {
          const tradeCands = myStationed.filter(e => e.mission === 'trade' && !(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, e).dualTradeSpy));
          if (tradeCands.length) {
            tradeCands.sort((a, b) => getNationFarmLevelSum(state, b.targetNationId) - getNationFarmLevelSum(state, a.targetNationId));
            switchEnvoyMission(state, tradeCands[0], 'grain');
          }
        } else if (gRatio > 0.55) {
          const grEv = myStationed.find(e => e.mission === 'grain');
          if (grEv) switchEnvoyMission(state, grEv, 'trade');
        }
      }

      // A4) Proactive AI Diplomatic Gifts to Player (Snow-in-charcoal grain relief or weaker neighbor courting)
      const pNatG = state.nations[state.playerNationId];
      if (!nat.nomadic && pNatG && !pNatG.eliminated && pNatG.id !== nat.id) {
        const gp = getPair(state, nat.id, pNatG.id);
        if (gp && !gp.atWar && (gp.aiGiftCool || 0) <= 0) {
          const stationedAtPlayer = getStationedEnvoy(state, nat.id, pNatG.id);
          const pGrainRatio = (pNatG.grain || 0) / Math.max(1, pNatG.grainCap || 1000);
          const aiGrainRatio = (nat.grain || 0) / Math.max(1, nat.grainCap || 1000);
          if (pGrainRatio < 0.28 && aiGrainRatio > 0.55 && gp.rel >= 25 && (stationedAtPlayer || areAllied(state, nat.id, pNatG.id)) && Math.random() < 0.16) {
            const res = sendGift(state, nat.id, pNatG.id, 'relief_grain', stationedAtPlayer ? stationedAtPlayer.personId : null, null);
            if (res) {
              gp.aiGiftCool = 260 * daySec;
              if (onEvent) {
                const relSuffix = res.opt.effRel > 0 ? `（邦交 +${res.opt.effRel}）` : '';
                onEvent({ title: `${nat.name}見我方糧緊，遣使撥運 ${res.opt.cost} 糧雪中送炭${relSuffix}`, severity: 'important', nodeId: pNatG.capitalId, nationId: pNatG.id });
              }
            }
          } else if (stationedAtPlayer && gp.rel >= -10 && gp.rel < 55 && nat.gold >= 320 && Math.random() < 0.10) {
            const myStrG = getMilitaryStrength(state, nat.id);
            const plStrG = Math.max(1, getMilitaryStrength(state, pNatG.id));
            if (myStrG < plStrG * 0.78) {
              const tier = nat.gold >= 520 ? 'medium_gold' : 'small_gold';
              const res = sendGift(state, nat.id, pNatG.id, tier, stationedAtPlayer.personId, null);
              if (res) {
                gp.aiGiftCool = 300 * daySec;
                if (onEvent) {
                  onEvent({ title: `${nat.name}遣使致贈${res.opt.name}修好（我方 ＋${res.opt.cost} 金 · 邦交 +${res.opt.effRel}）`, severity: 'world', nodeId: pNatG.capitalId, nationId: pNatG.id });
                }
              }
            }
          }
        }
      }

      // B) Purposeful Military Access Request (only if AI has ready legion + gold + blocked target within 3 hops)
      if (nat.gold < 300) continue;
      const usedEnv = state.envoys.filter(e => e.nationId === nat.id).length;
      if (usedEnv >= getEnvoyCap(state, nat.id)) continue;
      const readyLeg = state.legions.find(l => !l.disbanded && !l.exiled && l.nationId === nat.id && l.mobilizeRem <= 0 && l.targetNodeId === null && !state.battles[l.nodeId]);
      if (!readyLeg) continue;
      const targets = state.nodes.filter(x => x.id !== readyLeg.nodeId && (x.level === -1 || x.ownerId === -2 || (x.ownerId >= 0 && isAtWar(state, nat.id, x.ownerId))));
      targets.sort((a, b) => Math.hypot(a.x - state.nodes[readyLeg.nodeId].x, a.y - state.nodes[readyLeg.nodeId].y) - Math.hypot(b.x - state.nodes[readyLeg.nodeId].x, b.y - state.nodes[readyLeg.nodeId].y));
      for (const targ of targets.slice(0, 6)) {
        const normPath = Mil.findNodePath(state, readyLeg.nodeId, targ.id, nat.id, false);
        if (normPath && normPath.length <= 3) break; // Already has open path, no need to pay for access!
        const freePath = Mil.findNodePath(state, readyLeg.nodeId, targ.id, nat.id, true);
        if (!freePath || freePath.length > 3) continue;
        const blockerNode = freePath.map(id => state.nodes[id]).find(nd => nd && nd.level > 0 && nd.ownerId >= 0 && nd.ownerId !== nat.id && !canTraverseCity(state, nat.id, nd.ownerId));
        if (!blockerNode) continue;
        const hostId = blockerNode.ownerId;
        const p = getPair(state, nat.id, hostId);
        if (!p || p.atWar || (p.accessReqCool || 0) > 0 || getAccessCool(state, nat.id, hostId) > 0 || p.rel < -35) continue;
        if (getActiveEnvoyTo(state, nat.id, hostId)) continue;
        p.accessReqCool = 240 * daySec;
        const offeredGold = Math.min(Math.floor(nat.gold * 0.45), Math.max(160, Math.round(210 - p.rel * 1.5)));
        const ev = dispatchEnvoy(state, nat.id, hostId, 'req_access', null);
        if (ev) ev.offeredGold = offeredGold;
        break;
      }
    }
  }

  function resolveAiAccessRequest(state, envoyId, accept, onEvent) {
    const ev = state.envoys.find(e => e.id === envoyId && e.mission === 'req_access');
    if (!ev) return false;
    const fromNat = state.nations[ev.nationId];
    const toNat = state.nations[ev.targetNationId];
    if (!fromNat || !toNat) { state.envoys = state.envoys.filter(e => e.id !== envoyId); return false; }
    if (accept) {
      const pay = Math.min(Math.max(0, Math.floor(fromNat.gold)), ev.offeredGold || 200);
      executeTreaty(state, ev.nationId, ev.targetNationId, 'access', pay, onEvent);
      adjustRelation(state, ev.nationId, ev.targetNationId, 8);
    } else {
      adjustRelation(state, ev.nationId, ev.targetNationId, -8);
      if (onEvent) onEvent({ title: `已婉拒${fromNat.name}借道之請（邦交 -8）`, severity: 'world', nodeId: toNat.capitalId, nationId: state.playerNationId });
    }
    recallEnvoy(state, ev, false);
    return true;
  }

  function applyRoyalDefiancePenalty(state, defierId, strike, onEvent) {
    const nat = state.nations[defierId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!nat || nat.eliminated) return;
    const daySec = LGZ.DAY_SEC || (150 / 90);
    if (strike <= 1) {
      adjustReputation(state, defierId, -6);
      if (suz) adjustRelation(state, defierId, suz.id, -20);
      adjustRitualLaw(state, -2.0, onEvent, `${nat.name}初抗王詔`);
    } else if (strike === 2) {
      adjustReputation(state, defierId, -12);
      if (suz) adjustRelation(state, defierId, suz.id, -30);
      adjustRitualLaw(state, -4.0, onEvent, `${nat.name}再抗王詔`);
      for (const o of state.nations) {
        if (o.id === defierId || o.eliminated || o.isBarbarian || o.isSuzerain) continue;
        if (['virtuous', 'guardian'].includes(o.personality)) adjustRelation(state, defierId, o.id, -15);
      }
    } else {
      // Strike 3: 天子震怒・貶爵奪禮
      adjustReputation(state, defierId, -20);
      if (suz) adjustRelation(state, defierId, suz.id, -40);
      adjustRitualLaw(state, -6.0, onEvent, `${nat.name}三抗王詔・天子震怒`);
      nat.royalBanUntil = (state.elapsedSec || 0) + 720 * daySec;
      for (const o of state.nations) {
        if (o.id === defierId || o.eliminated || o.isBarbarian || o.isSuzerain) continue;
        adjustRelation(state, defierId, o.id, -20);
      }
      for (const c of state.nodes) {
        if (c.ownerId === defierId && c.level > 0) {
          c.morale = Math.max(10, (c.morale !== undefined ? c.morale : 70) - 10);
        }
      }
      if (onEvent && (defierId === state.playerNationId || state.playerNationId >= 0)) {
        onEvent({
          title: `天子震怒・貶爵奪禮！${nat.name}三度抗詔拒不停兵（聲譽 -20 · 王室好感 -40 · 絕禮二年 · 民心 -10）`,
          severity: defierId === state.playerNationId ? 'urgent' : 'world',
          nodeId: nat.capitalId, nationId: defierId === state.playerNationId ? defierId : state.playerNationId,
          autoPause: defierId === state.playerNationId
        });
      }
    }
  }

  function resolveMediation(state, playerId, otherId, accept, onEvent) {
    const p = getPair(state, playerId, otherId);
    const otherNat = state.nations[otherId];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!p || !p.atWar || !otherNat) return;
    const strike = Math.min(3, (p.censureCount || 0) + 1);
    p.censureCount = strike;
    const stabP = ['virtuous', 'guardian'];
    const strikeBoost = strike === 1 ? 0 : (strike === 2 ? 0.22 : 0.42);
    const otherSuzRel = suz ? (getPair(state, otherId, suz.id)?.rel || 0) : 0;
    const otherFear = (otherSuzRel <= -35 && otherNat.personality !== 'hegemon') ? 0.35 : 0;
    const otherObeys = Math.random() < Math.min(0.95, (stabP.includes(otherNat.personality) ? 0.78 : 0.36) + strikeBoost + otherFear);
    p.defiedBy = p.defiedBy || [];
    const daySec = LGZ.DAY_SEC || (150 / 90);

    if (accept && otherObeys) {
      p.royalCensureState = 'resolved';
      executeTreaty(state, playerId, otherId, 'truce', 0, onEvent);
      adjustReputation(state, playerId, 2);
      adjustReputation(state, otherId, 2);
      adjustRitualLaw(state, 2.0, onEvent, `雙方奉詔與${otherNat.name}休兵`);
      if (onEvent) onEvent({ title: `雙方俱奉天子詔停戰休兵（聲譽 +2 · 禮法 +2）`, severity: 'important', nodeId: otherNat.capitalId, nationId: playerId });
    } else {
      if (accept && !otherObeys) {
        p.defiedBy.push(otherId);
        adjustReputation(state, playerId, 2);
        applyRoyalDefiancePenalty(state, otherId, strike, onEvent);
        if (onEvent) onEvent({ title: `我方奉詔順命（免罰 · 聲譽 +2），然${otherNat.name}第 ${strike} 度抗詔續戰！`, severity: 'important', nodeId: otherNat.capitalId, nationId: playerId });
      } else if (!accept && otherObeys) {
        p.defiedBy.push(playerId);
        adjustReputation(state, otherId, 2);
        applyRoyalDefiancePenalty(state, playerId, strike, onEvent);
        if (onEvent && strike < 3) {
          onEvent({ title: `${otherNat.name}願奉詔停兵，然我方第 ${strike} 度抗詔拒命（王室震怒${strike === 2 ? ' · 守禮諸侯交惡' : ''}）`, severity: 'important', nodeId: otherNat.capitalId, nationId: playerId });
        }
      } else {
        p.defiedBy.push(playerId, otherId);
        applyRoyalDefiancePenalty(state, playerId, strike, onEvent);
        applyRoyalDefiancePenalty(state, otherId, strike, onEvent);
        if (onEvent && strike < 3) {
          onEvent({ title: `雙方俱第 ${strike} 度抗詔續戰，天子盛怒！`, severity: 'important', nodeId: otherNat.capitalId, nationId: playerId });
        }
      }
      if (strike < 3) {
        p.royalCensureState = 'pending';
        p.royalCensureTimer = 60 * daySec;
      } else {
        p.royalCensureState = 'exhausted';
      }
    }
  }


  /* ==================== ROYAL SUMMIT (王庭朝饗三幕劇) ==================== */
  function initSummitState(state) {
    state.summit = {
      phase: 'idle', // 'idle' | 'inviting' | 'session' | 'result'
      act: 1, // 1: 獻貢呈禮 | 2: 朝堂議政 | 3: 御宴閒譚 | 4: 賜胙禮成
      nextTimer: 300, // First summit at earliest 5 minutes (300 days)
      deadline: 90,
      remDays: 0,
      invitedIds: [],
      attendingIds: [],
      declinedIds: [],
      arrivedIds: [],
      playerDecision: null, // null | 'joined' | 'declined'
      playerTributeTier: 'standard',
      playerTributePaid: null,
      aiTributeTiers: {},
      tributes: [],
      act1Overview: '',
      act1Applied: false,
      act2Atmos: null,
      act2Done: false,
      poemOptions: [],
      aiSpeeches: [],
      verdicts: [],
      act3Event: null,
      act3Outcome: null,
      finaleSummary: null,
      ritualDelta: 0
    };
  }

  function prepareSummitSession(state, suz, onEvent) {
    const sm = state.summit;
    const pid = state.playerNationId;
    const suzPersKey = (suz && suz.monarch && suz.monarch.suzPersonality) || 'ritual';
    const suzChar = suz ? suz.char : '王';
    sm.phase = 'session';
    sm.act = 1;
    sm.act1Applied = false;
    sm.act2Done = false;
    sm.act3Outcome = null;
    sm.finaleSummary = null;
    sm.isEerie = false;
    sm.eerieSource = null;
    sm.eerieQuestion = null;

    // Dual-trigger Liaozhai Eerie Royal Summit (聊齋幽饗, capped at 2 per campaign)
    const suzMonTal = (suz && suz.monarch && suz.monarch.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, suz.monarch.talentId) : null;
    if ((state.eerieSummitCount || 0) < 2 && LGZ.SummitTexts && LGZ.SummitTexts.pickEerieQuestion) {
      if (suzMonTal && suzMonTal.isEerie && !state.eerieReignRevealed) {
        sm.isEerie = true;
        sm.eerieSource = 'monarch';
        state.eerieReignRevealed = true;
        state.eerieSummitCount = (state.eerieSummitCount || 0) + 1;
      } else if ((state.ritualLaw || 50) < 40) {
        const wKey = typeof state.weather === 'string' ? state.weather : (state.weather && state.weather.key);
        const grimOmen = state.seasonIdx === 3 || wKey === 'storm' || wKey === 'snow' || !!state.disaster;
        if (grimOmen && Math.random() < 0.18) {
          sm.isEerie = true;
          sm.eerieSource = 'visage';
          if (suzMonTal) {
            sm.savedSuzEerie = !!suzMonTal.isEerie;
            suzMonTal.isEerie = true;
          }
          state.eerieSummitCount = (state.eerieSummitCount || 0) + 1;
        }
      }
    }
    if (sm.isEerie && LGZ.Sound && LGZ.Sound.triggerCue) {
      LGZ.Sound.triggerCue('eerie_summit');
    }

    // Act 1: Build public tribute ledger for all arrived nations & apply immediate tribute effects
    const tributes = [];
    for (const nid of sm.arrivedIds) {
      const nat = state.nations[nid];
      if (!nat) continue;
      const ev = state.envoys.find(e => e.nationId === nid && e.mission === 'summit');
      const opts = LGZ.SummitTexts.getTributeOptions(state, nid);
      let chosen;
      if (nid === pid) {
        chosen = opts.find(o => o.id === (sm.playerTributeTier || 'standard')) || opts[1] || opts[0];
        if (sm.playerTributePaid) {
          chosen = Object.assign({}, chosen, { gold: sm.playerTributePaid.gold, grain: sm.playerTributePaid.grain });
        }
      } else {
        const pickedId = (sm.aiTributeTiers && sm.aiTributeTiers[nid]) || null;
        chosen = (pickedId && opts.find(o => o.id === pickedId)) || LGZ.SummitTexts.pickAiTribute(state, nid);
        if (chosen) {
          nat.gold = Math.max(0, (nat.gold || 0) - chosen.gold);
          nat.grain = Math.max(0, (nat.grain || 0) - chosen.grain);
        }
      }
      if (!chosen) continue;
      if (suz) {
        suz.gold = (suz.gold || 0) + Math.round(chosen.gold * 0.5);
        suz.grain = Math.min(suz.grainCap || 2400, (suz.grain || 0) + Math.round(chosen.grain * 0.5));
        adjustRelation(state, nid, suz.id, chosen.relDelta);
      }
      adjustReputation(state, nid, chosen.repDelta);
      if (chosen.ritDelta) adjustRitualLaw(state, chosen.ritDelta, null);
      const remark = LGZ.SummitTexts.getTributeComment(chosen.id, suzPersKey, nat.name);
      tributes.push({
        nationId: nid,
        nationName: nat.name,
        envoyName: ev ? ev.name : '使節',
        envoySeed: ev ? ev.seed : (nid * 977 + 13),
        envoyTalentId: ev ? ev.talentId : null,
        tierId: chosen.id,
        tierName: chosen.name,
        badge: chosen.badge,
        gold: chosen.gold,
        grain: chosen.grain,
        relDelta: chosen.relDelta,
        repDelta: chosen.repDelta,
        scoreBonus: chosen.scoreBonus,
        remark
      });
    }
    sm.tributes = tributes;
    sm.act1Overview = LGZ.SummitTexts.buildAct1EmperorOverview(tributes, suzPersKey);
    sm.act1Applied = true;

    // Act 2: Theme, atmosphere, options & AI speeches (or Liaozhai Eerie Decree)
    if (sm.isEerie) {
      const eq = LGZ.SummitTexts.pickEerieQuestion();
      sm.eerieQuestion = eq;
      sm.themeId = eq.id;
      sm.themeName = eq.title;
      sm.themeDecree = eq.decree;
      sm.act2Atmos = { tag: '燭影搖紅 · 殿氣陰森', note: '殿內銅燈忽明忽暗，青煙自藻井垂落，丹墀之上天子面色如玉而無息，百官屏息不敢仰視。', label: '燭影搖紅 · 殿氣陰森', desc: '殿內銅燈忽明忽暗，青煙自藻井垂落，丹墀之上天子面色如玉而無息，百官屏息不敢仰視。' };
      const pEv = state.envoys.find(e => e.nationId === pid && e.mission === 'summit');
      const pEvTal = (pEv && pEv.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, pEv.talentId) : null;
      sm.poemOptions = LGZ.SummitTexts.drawEerieOptionsForTalent(eq, pEvTal);
      sm.aiSpeeches = [];
      for (const nid of sm.arrivedIds) {
        if (nid === pid) continue;
        const ev = state.envoys.find(e => e.nationId === nid && e.mission === 'summit');
        const evTal = (ev && ev.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, ev.talentId) : null;
        const poem = LGZ.SummitTexts.pickEerieAiReaction(eq, evTal);
        sm.aiSpeeches.push({ nationId: nid, personId: ev ? ev.personId : null, talentId: ev ? ev.talentId : null, envoyName: ev ? ev.name : '使節', envoySeed: ev ? ev.seed : (nid * 977 + 13), poem });
      }
    } else {
      const theme = LGZ.SummitTexts.pickRandomTheme();
      sm.themeId = theme.id;
      sm.themeName = theme.name;
      sm.themeDecree = theme.decree.replace(/\{季節\}/g, ['春季', '盛夏', '金秋', '寒冬'][state.seasonIdx || 0]);
      sm.act2Atmos = LGZ.SummitTexts.getAct2Atmosphere(state, sm.arrivedIds);
      const usedPoems = new Set();
      sm.poemOptions = LGZ.SummitTexts.drawOptionsForNation(theme, state, pid, usedPoems);
      for (const po of sm.poemOptions) if (po && po.title) usedPoems.add(po.title);
      sm.aiSpeeches = [];
      for (const nid of sm.arrivedIds) {
        if (nid === pid) continue;
        const poem = LGZ.SummitTexts.pickAiSpeech(theme, state, nid, usedPoems);
        const ev = state.envoys.find(e => e.nationId === nid && e.mission === 'summit');
        sm.aiSpeeches.push({ nationId: nid, personId: ev ? ev.personId : null, talentId: ev ? ev.talentId : null, envoyName: ev ? ev.name : '使節', envoySeed: ev ? ev.seed : (nid * 977 + 13), poem });
      }
    }

    // Act 3: Live banquet encounter
    sm.act3Event = LGZ.SummitTexts.buildAct3Encounter(state, pid, sm.arrivedIds);

    if (onEvent) {
      onEvent({
        title: sm.isEerie ? `燭影詭異！${suzChar}天子朝饗殿內陰風驟起，百官噤聲！` : `諸侯使節齊聚王都，${suzChar}天子朝饗三幕大典正式啟幕！`,
        severity: 'urgent',
        nodeId: suz.capitalId,
        nationId: pid,
        autoPause: true,
        kind: 'summit_session'
      });
    }
  }

  function tickSummit(state, dt, cfg, onEvent) {
    if (!state.summit) initSummitState(state);
    const sm = state.summit;
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!suz) {
      if (sm.phase !== 'idle') {
        if (sm.playerTributePaid) {
          const pNat = state.nations[state.playerNationId];
          if (pNat && !pNat.eliminated) {
            pNat.gold = (pNat.gold || 0) + (sm.playerTributePaid.gold || 0);
            pNat.grain = Math.min(pNat.grainCap || 2000, (pNat.grain || 0) + (sm.playerTributePaid.grain || 0));
          }
          sm.playerTributePaid = null;
        }
        const deadSuz = state.nations.find(n => n.isSuzerain);
        revertEerieVisageIfNeeded(state, sm, deadSuz);
        restoreAndRecallSummitEnvoys(state);
        sm.phase = 'idle';
      }
      return;
    }

    // Abort cleanly if Royal Capital is besieged during preparation
    if (sm.phase === 'inviting' && state.battles[suz.capitalId]) {
      sm.phase = 'idle';
      sm.nextTimer = 360;
      let refunded = false;
      if (sm.playerTributePaid) {
        const pNat = state.nations[state.playerNationId];
        if (pNat && !pNat.eliminated) {
          pNat.gold = (pNat.gold || 0) + (sm.playerTributePaid.gold || 0);
          pNat.grain = Math.min(pNat.grainCap || 2000, (pNat.grain || 0) + (sm.playerTributePaid.grain || 0));
          refunded = (sm.playerTributePaid.gold || 0) > 0 || (sm.playerTributePaid.grain || 0) > 0;
        }
        sm.playerTributePaid = null;
      }
      for (const ev of [...state.envoys]) {
        if (ev.mission === 'summit') {
          if (ev.isLocalSummit) {
            ev.mission = ev.prevMission || 'trade';
            ev.state = 'stationed';
            delete ev.isLocalSummit;
            delete ev.prevMission;
          } else {
            recallEnvoy(state, ev, false);
          }
        }
      }
      if (onEvent) onEvent({ title: `王都驚變，本次王庭朝饗流產，各國使節返歸${refunded ? '（已退還貢禮）' : ''}`, severity: 'important', nodeId: suz.capitalId, nationId: state.playerNationId });
      return;
    }

    if (sm.phase === 'idle') {
      if (state.battles[suz.capitalId]) return;
      sm.nextTimer -= dt;
      if (sm.nextTimer <= 0) {
        const dlDays = 45;
        const dl = dlDays * (LGZ.DAY_SEC || (150 / 90));
        const invited = state.nations.filter(n => !n.eliminated && !n.isSuzerain && !n.isBarbarian && !n.nomadic && (n.royalBanUntil || 0) <= (state.elapsedSec || 0) && isVassal(state, n.id, suz.id) && !isAtWar(state, n.id, suz.id)).map(n => n.id);
        if (invited.length < 2) { sm.nextTimer = 240; return; }

        sm.phase = 'inviting';
        sm.act = 1;
        sm.deadline = dl;
        sm.remDays = dl;
        sm.invitedIds = invited;
        sm.attendingIds = [];
        sm.declinedIds = [];
        sm.arrivedIds = [];
        sm.playerDecision = invited.includes(state.playerNationId) ? null : 'declined';
        sm.playerTributeTier = 'standard';
        sm.playerTributePaid = null;
        sm.aiTributeTiers = {};
        sm.tributes = [];
        sm.act1Overview = '';
        sm.act1Applied = false;
        sm.act2Atmos = null;
        sm.act2Done = false;
        sm.poemOptions = [];
        sm.aiSpeeches = [];
        sm.verdicts = [];
        sm.act3Event = null;
        sm.act3Outcome = null;
        sm.finaleSummary = null;

        // AI nations decide attendance & tribute tier based on personality
        for (const nid of invited) {
          if (nid === state.playerNationId) continue;
          const nat = state.nations[nid];
          const attendProb = ['virtuous', 'guardian'].includes(nat.personality) ? 0.88 : (nat.personality === 'raider' ? 0 : 0.48);
          if (Math.random() < attendProb) {
            const used = state.envoys.filter(e => e.nationId === nid).length;
            const cap = getEnvoyCap(state, nid);
            let sent = false;
            if (used < cap) {
              sent = !!dispatchEnvoy(state, nid, suz.id, 'summit', null);
            } else {
              const existing = state.envoys.find(e => e.nationId === nid && e.state === 'stationed');
              if (existing) sent = reassignEnvoy(state, existing, suz.id, 'summit', null);
            }
            if (sent) {
              sm.attendingIds.push(nid);
              const aiTrib = LGZ.SummitTexts.pickAiTribute(state, nid);
              if (aiTrib) sm.aiTributeTiers[nid] = aiTrib.id;
            } else {
              sm.declinedIds.push(nid);
            }
          } else {
            sm.declinedIds.push(nid);
          }
        }

        if (onEvent && invited.includes(state.playerNationId)) {
          onEvent({
            title: `天子設朝饗宴召列國（限 ${dlDays} 日內備貢遣使赴王都）`,
            severity: 'important',
            nodeId: suz.capitalId,
            nationId: state.playerNationId,
            kind: 'summit_invite'
          });
        }
      }
    } else if (sm.phase === 'inviting') {
      sm.remDays -= dt;
      for (const nid of sm.attendingIds) {
        if (sm.arrivedIds.includes(nid)) continue;
        const ev = state.envoys.find(e => e.nationId === nid && e.targetNationId === suz.id && e.mission === 'summit' && e.state === 'stationed');
        if (ev) sm.arrivedIds.push(nid);
      }

      const playerDone = sm.playerDecision !== null;
      const allArrived = playerDone && sm.attendingIds.every(id => sm.arrivedIds.includes(id));

      if (allArrived || sm.remDays <= 0) {
        if (sm.playerDecision === null && sm.invitedIds.includes(state.playerNationId)) {
          declineSummit(state, state.playerNationId);
        }
        if (sm.arrivedIds.includes(state.playerNationId)) {
          prepareSummitSession(state, suz, onEvent);
        } else {
          // Player declined or missed deadline -> resolve AI summit quietly
          finalizeSummit(state, null, onEvent);
        }
      }
    }
  }

  function joinSummitWithEnvoy(state, envoyIdOrNull, onEvent, personObj, tributeTierId) {
    const sm = state.summit;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    if (!sm || sm.phase !== 'inviting' || !suz || !pNat || sm.playerDecision !== null) return false;

    const opts = LGZ.SummitTexts.getTributeOptions(state, pid);
    let chosen = opts.find(o => o.id === (tributeTierId || 'standard')) || opts[1] || opts[0];
    if (chosen && !chosen.canAfford) {
      chosen = opts.find(o => o.id === 'meager') || chosen;
    }

    let ok = false;
    if (envoyIdOrNull === null) {
      ok = !!dispatchEnvoy(state, pid, suz.id, 'summit', onEvent, personObj);
    } else {
      const ev = state.envoys.find(e => e.id === envoyIdOrNull && e.nationId === pid);
      if (ev && (ev.state === 'stationed' || ev.state === 'audience') && ev.targetNationId === suz.id) {
        ev.prevMission = ev.mission;
        ev.isLocalSummit = true;
        ev.state = 'stationed';
        ev.mission = 'summit';
        ok = true;
        if (!sm.arrivedIds.includes(pid)) sm.arrivedIds.push(pid);
        if (onEvent) onEvent({ title: `就近命駐王都使節「${ev.name || '特使'}」備${chosen ? chosen.name : '貢禮'}赴會`, severity: 'world', nodeId: suz.capitalId, nationId: pid });
      } else if (ev) {
        ok = reassignEnvoy(state, ev, suz.id, 'summit', onEvent);
      }
    }
    if (ok) {
      if (chosen) {
        const payGold = chosen.isDebt ? chosen.gold : Math.min(Math.max(0, Math.floor(pNat.gold || 0)), chosen.gold);
        const payGrain = Math.min(Math.max(0, Math.floor(pNat.grain || 0)), chosen.grain);
        pNat.gold -= payGold;
        pNat.grain = Math.max(0, pNat.grain - payGrain);
        sm.playerTributeTier = chosen.id;
        sm.playerTributePaid = { gold: payGold, grain: payGrain, isDebt: !!chosen.isDebt };
      }
      sm.playerDecision = 'joined';
      if (!sm.attendingIds.includes(pid)) sm.attendingIds.push(pid);
      return true;
    }
    return false;
  }

  function declineSummit(state, nationId) {
    const sm = state.summit;
    if (!sm || sm.phase !== 'inviting') return;
    if (nationId === state.playerNationId) sm.playerDecision = 'declined';
    if (!sm.declinedIds.includes(nationId)) sm.declinedIds.push(nationId);
    adjustReputation(state, nationId, -3);
    const suz = state.nations.find(n => n.isSuzerain);
    if (suz) adjustRelation(state, nationId, suz.id, -8);
  }

  function getEmperorRemark(suzPers, style, tier) {
    const remarks = {
      ritual: {
        high: '「禮樂昭明，不失先王遺風，朕心甚慰。」',
        mid:  '「辭氣尚可，唯望諸侯更重儀度。」',
        low:  '「言語粗率，豈是朝堂論道之體？」'
      },
      martial: {
        high: '「語帶金戈之氣，正合朕意！」',
        mid:  '「雖有文采，然少幾分定鼎四方之銳氣。」',
        low:  '「徒尚軟語浮辭，何以安邊靖難？」'
      },
      pragmatic: {
        high: '「言農桑、論實政，此乃安邦之本。」',
        mid:  '「聽來華美，惜未切中民生要害。」',
        low:  '「空談無益，莫若回國多墾幾頃良田。」'
      },
      eccentric: {
        high: style === 'crude' ? '「哈哈！直白痛快，比滿座迂儒有趣多矣！」' : '「此語頗合朕今日興致，賞！」',
        mid:  '「嗯……聽著耳熟，朕今日略感乏味。」',
        low:  '「索然無味，退下罷。」'
      }
    };
    const p = remarks[suzPers] || remarks.ritual;
    if (tier === '龍顏大悅' || tier === '天子嘉許') return p.high;
    if (tier === '勉予置可') return p.mid;
    return p.low;
  }

  function advanceSummitToAct2(state) {
    if (!state.summit || state.summit.phase !== 'session') return;
    state.summit.act = 2;
  }

  function scoreSummitParticipants(state, playerPoem, onEvent) {
    const sm = state.summit;
    const suz = state.nations.find(n => n.isSuzerain);
    const suzPersKey = (suz && suz.monarch && suz.monarch.suzPersonality) || 'ritual';
    const suzPersMeta = (LGZ.SUZERAIN_PERSONALITIES && LGZ.SUZERAIN_PERSONALITIES[suzPersKey]) || { bonus: {} };
    const tierScaleMap = { nan: 0.90, zi: 0.95, bo: 1.00, hou: 1.12, gong: 1.25, wang: 1.25 };
    const participants = [];
    if (playerPoem && sm.arrivedIds.includes(state.playerNationId)) {
      const pEv = state.envoys.find(e => e.nationId === state.playerNationId && e.mission === 'summit');
      participants.push({ nationId: state.playerNationId, personId: pEv ? pEv.personId : null, talentId: pEv ? pEv.talentId : null, envoyName: pEv ? pEv.name : '我方使節', envoySeed: pEv ? pEv.seed : 101, poem: playerPoem });
    }
    for (const s of (sm.aiSpeeches || [])) participants.push(s);

    const verdicts = [];
    for (const part of participants) {
      const nat = state.nations[part.nationId];
      if (!nat) continue;
      const tribEntry = (sm.tributes || []).find(t => t.nationId === nat.id);
      const tScale = tierScaleMap[nat.courtTier || 'bo'] || 1.00;

      if (sm.isEerie) {
        const isSpec = !!(part.poem && part.poem.isSpecial);
        if (isSpec) {
          const tier = '幽饗奇賞';
          let gold = Math.round(460 * tScale);
          let grain = Math.round(520 * tScale);
          if (tribEntry && tribEntry.tierId === 'meager') {
            gold = Math.min(150, Math.round(gold * 0.5));
            grain = Math.min(180, Math.round(grain * 0.5));
          }
          const repDelta = 6, relDelta = 12;
          nat.gold += gold;
          nat.grain = Math.min(nat.grainCap || 2000, nat.grain + grain);
          adjustReputation(state, nat.id, repDelta);
          if (suz) adjustRelation(state, nat.id, suz.id, relDelta);
          const remark = (part.poem && (part.poem.remark || part.poem.emperorRemark)) || '「奇哉！滿座凡夫皆懾，唯卿不驚，朕心大慰！」';
          if (part.personId) addEnvoyLog(state, nat.id, part.personId, `赴幽饗殿前以奇對驚座，獲「幽饗奇賞」`);
          verdicts.push({
            nationId: nat.id, nationName: nat.name,
            envoyName: part.envoyName || '使節', envoySeed: part.envoySeed || 101, envoyTalentId: part.talentId || null,
            tributeName: tribEntry ? tribEntry.tierName : '依禮常貢',
            poemTitle: part.poem.title, poemText: part.poem.text,
            tier, remark, gold, grain, repDelta, score: 999, diedAtSummit: false
          });
        } else {
          const tier = '驚懼失魂';
          const remark = '「膽怯若此，何堪奉使王庭……」殿上青燈驟熄，使節驚悸仆地、氣絕於丹墀之前。';
          const sumEv = part.personId ? state.envoys.find(e => e.personId === part.personId) : state.envoys.find(e => e.nationId === nat.id && e.mission === 'summit');
          const tal = (LGZ.Talents && (part.talentId || (sumEv && sumEv.talentId))) ? LGZ.Talents.getTalentById(state, part.talentId || sumEv.talentId) : null;
          if (tal && tal.alive && LGZ.Talents && LGZ.Talents.killTalent) {
            LGZ.Talents.killTalent(state, tal, `赴天子幽饗驚悸失魂，暴卒於王殿丹墀之前`, onEvent, 'eerie_summit');
          }
          if (sumEv) state.envoys = state.envoys.filter(e => e.id !== sumEv.id);
          if (state.envoyRoster && state.envoyRoster[nat.id] && part.personId) {
            state.envoyRoster[nat.id] = state.envoyRoster[nat.id].filter(r => r.id !== part.personId);
          }
          verdicts.push({
            nationId: nat.id, nationName: nat.name,
            envoyName: part.envoyName || '使節', envoySeed: part.envoySeed || 101, envoyTalentId: part.talentId || null,
            tributeName: tribEntry ? tribEntry.tierName : '依禮常貢',
            poemTitle: part.poem.title, poemText: part.poem.text,
            tier, remark, gold: 0, grain: 0, repDelta: 0, score: -100, diedAtSummit: true
          });
        }
        continue;
      }

      const acLvl = LGZ.Economy.getNationAcademyTotalLvl(state, nat.id);
      const rep = getEffectiveReputation(state, nat.id) - 50;
      const sumEv = part.personId ? state.envoys.find(e => e.personId === part.personId) : null;
      const evSumBonus = (LGZ.Talents && sumEv) ? (LGZ.Talents.getEnvoyMods(state, sumEv).summitScore || 0) : 0;
      const persBonus = (suzPersMeta.bonus && suzPersMeta.bonus[part.poem.style]) || 0;
      const courtMeta = (LGZ.COURT_TIERS && nat.courtTier && LGZ.COURT_TIERS[nat.courtTier]) || (LGZ.COURT_TIERS && LGZ.COURT_TIERS.nan);
      const courtBonus = courtMeta ? (courtMeta.summitBonus || 0) : 0;
      const tribBonus = tribEntry ? (tribEntry.scoreBonus || 0) : 0;
      const moodSwing = (suzPersKey === 'eccentric') ? (Math.random() * 14 - 7) : (Math.random() * 8 - 4);
      let score = part.poem.baseScore + acLvl * 2.0 + rep * 0.30 + evSumBonus + persBonus + courtBonus + tribBonus + moodSwing;
      if (part.poem.style === 'crude' && Math.random() < (suzPersKey === 'eccentric' ? 0.45 : 0.18)) score += 14;

      let tier, gold = 0, grain = 0, repDelta = 0, relDelta = 0;
      if (score >= 18) {
        tier = '龍顏大悅'; gold = Math.round(380 * tScale); grain = Math.round(450 * tScale); repDelta = 4; relDelta = 10;
      } else if (score >= 10) {
        tier = '天子嘉許'; gold = Math.round(220 * tScale); grain = Math.round(260 * tScale); repDelta = 2; relDelta = 6;
      } else if (score >= 1) {
        tier = '勉予置可'; gold = Math.round(90 * tScale); grain = Math.round(120 * tScale); repDelta = 0; relDelta = 2;
      } else {
        tier = '天子不悅'; gold = 0; grain = 0; repDelta = -3; relDelta = -6;
      }
      if (tribEntry && tribEntry.tierId === 'meager' && (gold > 0 || grain > 0)) {
        gold = Math.min(150, Math.round(gold * 0.5));
        grain = Math.min(180, Math.round(grain * 0.5));
      }
      nat.gold += gold;
      nat.grain = Math.min(nat.grainCap || 2000, nat.grain + grain);
      adjustReputation(state, nat.id, repDelta);
      if (suz) adjustRelation(state, nat.id, suz.id, relDelta);
      if (relDelta > 0) {
        for (const other of participants) {
          if (other.nationId !== nat.id) adjustRelation(state, nat.id, other.nationId, Math.round(relDelta * 0.6));
        }
      }
      const remark = getEmperorRemark(suzPersKey, part.poem.style, tier);
      if (part.personId) addEnvoyLog(state, nat.id, part.personId, `赴王都「${sm.themeName || '朝饗'}」呈《${part.poem.title}》，獲評「${tier}」`);
      verdicts.push({
        nationId: nat.id,
        nationName: nat.name,
        envoyName: part.envoyName || '使節',
        envoySeed: part.envoySeed || 101,
        envoyTalentId: part.talentId || null,
        tributeName: tribEntry ? tribEntry.tierName : '依禮常貢',
        poemTitle: part.poem.title,
        poemText: part.poem.text,
        tier,
        remark,
        gold,
        grain,
        repDelta,
        score,
        diedAtSummit: false
      });
    }
    verdicts.sort((a, b) => (b.score || 0) - (a.score || 0));
    if (verdicts.length && !verdicts[0].diedAtSummit && verdicts[0].tier !== '天子不悅') {
      verdicts[0].isChampion = true;
    }
    return verdicts;
  }

  function resolveSummitAct2(state, playerPoem, onEvent) {
    const sm = state.summit;
    if (!sm || sm.phase !== 'session') return;
    sm.verdicts = scoreSummitParticipants(state, playerPoem, onEvent);
    sm.act2Done = true;
    const pVerdict = sm.verdicts.find(v => v.nationId === state.playerNationId);
    if (sm.isEerie && pVerdict && pVerdict.diedAtSummit) {
      completeSummitFinale(state, onEvent);
      return;
    }
    sm.act = 3;
    if (!sm.act3Event) {
      sm.act3Event = LGZ.SummitTexts.buildAct3Encounter(state, state.playerNationId, sm.arrivedIds);
    }
  }

  function resolveSummitAct3(state, choiceId, onEvent) {
    const sm = state.summit;
    if (!sm || sm.phase !== 'session' || !sm.act3Event || sm.act3Outcome) return null;
    const ev = sm.act3Event;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const suz = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const otherNat = (ev.targetNationId !== undefined && ev.targetNationId >= 0) ? state.nations[ev.targetNationId] : null;
    const pEv = state.envoys.find(e => e.nationId === pid && e.mission === 'summit');
    const pEvTal = (pEv && pEv.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, pEv.talentId) : null;
    const grantEvRenown = (amt) => {
      if (pEvTal && LGZ.Talents && LGZ.Talents.addRenown) LGZ.Talents.addRenown(state, pEvTal, amt, onEvent);
    };

    let outcome = { title: ev.title, desc: '', effects: [] };

    if (ev.id === 'rival_toast') {
      if (choiceId === 'a') {
        pNat.gold -= 50;
        if (otherNat) adjustRelation(state, pid, otherNat.id, 12);
        adjustReputation(state, pid, 1);
        grantEvRenown(3);
        outcome.desc = `我使舉爵滿飲、回贈席禮，${otherNat ? otherNat.name : '鄰邦'}使節大為折服，席間相談甚歡。`;
        outcome.effects = ['-50 金', `${otherNat ? otherNat.name : '鄰邦'}邦交 +12`, '聲譽 +1', '使節名望 +3'];
      } else {
        if (otherNat) {
          adjustRelation(state, pid, otherNat.id, -8);
          const curDepth = getSpyDepth(state, pid, otherNat.id);
          recordSpyIntel(state, pid, otherNat.id, Math.max(1, curDepth));
        }
        pNat.gold += 60;
        adjustReputation(state, pid, -2);
        grantEvRenown(4);
        outcome.desc = `我使借酒設問，窺得${otherNat ? otherNat.name : '鄰邦'}府庫與邊防虛實，然語帶機鋒令對方頗生戒心。`;
        outcome.effects = [`獲${otherNat ? otherNat.name : '鄰邦'} 1 級暗樁情資`, '國庫 +60 金', '邦交 -8', '聲譽 -2', '使節名望 +4'];
      }
    } else if (ev.id === 'secret_pact') {
      if (choiceId === 'a') {
        pNat.gold -= 100;
        if (otherNat) adjustRelation(state, pid, otherNat.id, 16);
        if (suz) adjustRelation(state, pid, suz.id, -6);
        grantEvRenown(3);
        outcome.desc = `兩國使節於迴廊互贈玉帛私約，邦交大進，唯風聲微露致王室微詞。`;
        outcome.effects = ['-100 金', `${otherNat ? otherNat.name : '鄰邦'}邦交 +16`, '王室邦交 -6', '使節名望 +3'];
      } else {
        if (suz) adjustRelation(state, pid, suz.id, 10);
        if (otherNat) adjustRelation(state, pid, otherNat.id, -12);
        adjustRitualLaw(state, 2, null);
        grantEvRenown(4);
        outcome.desc = `我使正色婉拒私約，並委婉稟明天子，天子深讚我邦公忠體國，然對方懷恨在心。`;
        outcome.effects = ['王室邦交 +10', '天下禮法 +2', `${otherNat ? otherNat.name : '鄰邦'}邦交 -12`, '使節名望 +4'];
      }
    } else if (ev.id === 'ritual_challenge') {
      if (choiceId === 'a') {
        adjustReputation(state, pid, 3);
        if (suz) adjustRelation(state, pid, suz.id, 4);
        if (otherNat) adjustRelation(state, pid, otherNat.id, -10);
        grantEvRenown(5);
        outcome.desc = `我使引經據典、聲若洪鐘，駁得對方無言以對，滿座皆驚嘆我邦威儀！`;
        outcome.effects = ['聲譽 +3', '王室邦交 +4', `${otherNat ? otherNat.name : '鄰邦'}邦交 -10`, '使節名望 +5'];
      } else {
        for (const nid of sm.arrivedIds) {
          if (nid !== pid) adjustRelation(state, pid, nid, 5);
        }
        adjustRitualLaw(state, 1, null);
        adjustReputation(state, pid, -1);
        grantEvRenown(3);
        outcome.desc = `我使從容讓席半步，滿堂諸侯皆讚其氣度，唯少數強藩私下微哂我邦示弱。`;
        outcome.effects = ['出席諸侯邦交皆 +5', '天下禮法 +1', '聲譽 -1', '使節名望 +3'];
      }
    } else if (ev.id === 'scholar_meet') {
      if (choiceId === 'a') {
        pNat.gold -= 100;
        grantEvRenown(4);
        let spawnedName = null;
        if (LGZ.Talents && pNat.capitalId >= 0) {
          const wildInWorld = (state.talents || []).find(t => t.alive && t.role === 'idle' && t.nodeId !== pNat.capitalId);
          if (wildInWorld) {
            wildInWorld.nodeId = pNat.capitalId;
            wildInWorld.nationId = pid;
            spawnedName = wildInWorld.name;
          }
        }
        if (spawnedName) {
          outcome.desc = `我使重金備禮相邀，奇士「${spawnedName}」欣然隨行，已抵我都城候訪（可於「士 → 在野」延攬入朝）。`;
          outcome.effects = ['-100 金', `在野賢士「${spawnedName}」抵我都城`, '使節名望 +4'];
        } else {
          adjustReputation(state, pid, 4);
          outcome.desc = `奇士感佩我邦重金求賢之誠，臨別廣頌我邦賢名於天下。`;
          outcome.effects = ['-100 金', '聲譽 +4', '使節名望 +4'];
        }
      } else {
        const actualGrain = Math.min(Math.max(0, Math.floor(pNat.grain || 0)), 40);
        pNat.grain = Math.max(0, (pNat.grain || 0) - actualGrain);
        const repGain = actualGrain >= 40 ? 3 : 2;
        const relGain = actualGrain >= 40 ? 4 : 2;
        adjustReputation(state, pid, repGain);
        for (const nid of sm.arrivedIds) {
          if (nid !== pid) adjustRelation(state, pid, nid, relGain);
        }
        grantEvRenown(3);
        outcome.desc = actualGrain > 0
          ? `我使贈詩並備程糧相謝，雅名傳遍王庭，列國使節皆相敬重。`
          : `我使以詩相贈、清談結緣，雅名傳遍王庭，列國使節皆相敬重。`;
        outcome.effects = [...(actualGrain > 0 ? [`-${actualGrain} 糧`] : []), `聲譽 +${repGain}`, `出席諸侯邦交皆 +${relGain}`, '使節名望 +3'];
      }
    } else {
      // merchant_tip
      if (choiceId === 'a') {
        pNat.gold += 140;
        pNat.grain = Math.min(pNat.grainCap || 2000, pNat.grain + 120);
        if (suz) adjustRelation(state, pid, suz.id, -5);
        adjustReputation(state, pid, -1);
        grantEvRenown(3);
        outcome.desc = `我使趁席間談妥王畿鹽鐵與糧秣採辦滿載而歸，然與民爭利令王室微慍。`;
        outcome.effects = ['國庫 +140 金', '倉廩 +120 糧', '王室邦交 -5', '聲譽 -1', '使節名望 +3'];
      } else {
        if (pNat.grain >= 120) {
          pNat.grain -= 120;
          if (suz) adjustRelation(state, pid, suz.id, 10);
          adjustReputation(state, pid, 4);
          adjustRitualLaw(state, 2, null);
          outcome.desc = `我使當席撥糧百二十石賑濟王畿貧戶，天子與京畿百姓俱感其德。`;
          outcome.effects = ['-120 糧', '王室邦交 +10', '聲譽 +4', '天下禮法 +2'];
        } else {
          pNat.gold -= 60;
          if (suz) adjustRelation(state, pid, suz.id, 8);
          adjustReputation(state, pid, 3);
          adjustRitualLaw(state, 1, null);
          outcome.desc = `我使捐金六十以代賑糧，大司農上奏天子嘉勉。`;
          outcome.effects = ['-60 金', '王室邦交 +8', '聲譽 +3', '天下禮法 +1'];
        }
        grantEvRenown(4);
      }
    }

    if (pEv && pEv.personId) addEnvoyLog(state, pid, pEv.personId, `王庭御宴遇「${ev.title}」，處置得宜`);
    sm.act3Outcome = outcome;
    return outcome;
  }

  function restoreAndRecallSummitEnvoys(state) {
    for (const ev of [...state.envoys]) {
      if (ev.mission === 'summit') {
        if (ev.isLocalSummit) {
          ev.mission = ev.prevMission || 'trade';
          ev.state = 'stationed';
          delete ev.isLocalSummit;
          delete ev.prevMission;
        } else {
          recallEnvoy(state, ev, false);
        }
      }
    }
  }

  function revertEerieVisageIfNeeded(state, sm, suz) {
    if (sm && sm.eerieSource === 'visage' && suz && suz.monarch && suz.monarch.talentId && LGZ.Talents) {
      const mt = LGZ.Talents.getTalentById(state, suz.monarch.talentId);
      if (mt) mt.isEerie = !!sm.savedSuzEerie;
      sm.eerieSource = null;
    }
  }

  function completeSummitFinale(state, onEvent) {
    const sm = state.summit;
    if (!sm || sm.phase !== 'session') return;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const suz = state.nations.find(n => n.isSuzerain);
    const suzChar = suz ? suz.char : '王';
    const pVerdict = (sm.verdicts || []).find(v => v.nationId === pid);
    const tier = pVerdict ? pVerdict.tier : '勉予置可';

    // Sacrificial Meat Blessing (賜胙禮成)
    const blessMap = {
      '幽饗奇賞': { gold: 160, grain: 180, rep: 3, renown: 10 },
      '龍顏大悅': { gold: 120, grain: 150, rep: 2, renown: 8 },
      '天子嘉許': { gold: 80,  grain: 100, rep: 1, renown: 6 },
      '勉予置可': { gold: 40,  grain: 50,  rep: 0, renown: 4 },
      '天子不悅': { gold: 0,   grain: 0,   rep: 0, renown: 2 },
      '驚懼失魂': { gold: 0,   grain: 0,   rep: 0, renown: 0 }
    };
    const bl = blessMap[tier] || blessMap['勉予置可'];
    if (pNat) {
      pNat.gold += bl.gold;
      pNat.grain = Math.min(pNat.grainCap || 2000, pNat.grain + bl.grain);
      if (bl.rep) adjustReputation(state, pid, bl.rep);
    }

    const pEv = state.envoys.find(e => e.nationId === pid && e.mission === 'summit');
    const pEvTal = (pEv && pEv.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, pEv.talentId) : null;
    if (pEvTal && pEvTal.alive && bl.renown > 0 && LGZ.Talents && LGZ.Talents.addRenown) {
      LGZ.Talents.addRenown(state, pEvTal, bl.renown, onEvent);
    }

    const ratio = sm.arrivedIds.length / Math.max(1, sm.invitedIds.length);
    const ritDelta = ratio >= 0.6 ? Math.round(3 + ratio * 3) : -Math.round(3 + (1 - ratio) * 3);
    adjustRitualLaw(state, ritDelta, onEvent, `${suzChar}天子朝饗賜胙禮成（出席 ${sm.arrivedIds.length}/${sm.invitedIds.length} 國）`);
    sm.ritualDelta = ritDelta;

    const courtMeta = (pNat && LGZ.COURT_TIERS && LGZ.COURT_TIERS[pNat.courtTier || 'nan']) || { name: '諸侯' };
    sm.finaleSummary = {
      tier,
      blessingGold: bl.gold,
      blessingGrain: bl.grain,
      blessingRep: bl.rep,
      envoyRenown: bl.renown,
      envoyName: pVerdict ? pVerdict.envoyName : (pEv ? pEv.name : '我方使節'),
      diedAtSummit: !!(pVerdict && pVerdict.diedAtSummit),
      line: (pVerdict && pVerdict.diedAtSummit)
        ? `殿前燭滅風冷，我邦使節「${pVerdict.envoyName}」暴卒於丹墀之下，朝饗倉皇散席。`
        : (tier === '幽饗奇賞'
          ? `滿座皆懾而我使獨從容應對，${suz ? suz.name : '王室'}特賜秘庫重胙以旌奇膽。`
          : LGZ.SummitTexts.getSacrificialMeatLine(tier, courtMeta.name, suz ? suz.name : '王室'))
    };

    revertEerieVisageIfNeeded(state, sm, suz);
    restoreAndRecallSummitEnvoys(state);
    sm.act = 4;
    sm.phase = 'result';
    if (onEvent && suz) {
      onEvent({
        title: (pVerdict && pVerdict.diedAtSummit)
          ? `${suzChar}天子幽饗生變！我邦使節「${pVerdict.envoyName}」驚悸暴卒於殿前`
          : `${suzChar}天子朝饗「賜胙禮成」，我邦獲評「${tier}」，賜胙 +${bl.gold}金/+${bl.grain}糧`,
        severity: (pVerdict && pVerdict.diedAtSummit) ? 'urgent' : 'important',
        nodeId: suz.capitalId,
        nationId: pid
      });
    }
  }

  function finalizeSummit(state, playerPoem, onEvent) {
    const sm = state.summit;
    if (!sm) return;
    if (playerPoem) {
      resolveSummitAct2(state, playerPoem, onEvent);
      return;
    }
    // AI-only summit auto-resolution (player declined or missed deadline)
    const suz = state.nations.find(n => n.isSuzerain);
    const suzChar = suz ? suz.char : '王';
    const theme = LGZ.SummitTexts.pickRandomTheme();
    sm.themeId = theme.id;
    sm.themeName = theme.name;
    const usedFinPoems = new Set();
    sm.aiSpeeches = [];
    for (const nid of sm.arrivedIds) {
      if (nid === state.playerNationId) continue;
      const poem = LGZ.SummitTexts.pickAiSpeech(theme, state, nid, usedFinPoems);
      const ev = state.envoys.find(e => e.nationId === nid && e.mission === 'summit');
      sm.aiSpeeches.push({ nationId: nid, personId: ev ? ev.personId : null, talentId: ev ? ev.talentId : null, envoyName: ev ? ev.name : '使節', envoySeed: ev ? ev.seed : (nid * 977 + 13), poem });
    }
    sm.verdicts = scoreSummitParticipants(state, null, onEvent);
    const ratio = sm.arrivedIds.length / Math.max(1, sm.invitedIds.length);
    const ritDelta = ratio >= 0.6 ? Math.round(3 + ratio * 3) : -Math.round(3 + (1 - ratio) * 3);
    adjustRitualLaw(state, ritDelta, onEvent, `${suzChar}天子朝饗落幕（出席 ${sm.arrivedIds.length}/${sm.invitedIds.length} 國）`);
    sm.ritualDelta = ritDelta;
    revertEerieVisageIfNeeded(state, sm, suz);
    restoreAndRecallSummitEnvoys(state);
    sm.phase = 'idle';
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const curDay = Math.floor(state.elapsedSec / daySec);
    sm.nextTimer = (360 + (360 - (curDay % 360)) + 20 + Math.floor(Math.random() * 120)) * daySec;
  }

  function closeSummitResult(state) {
    if (!state.summit) return;
    const suz = state.nations && state.nations.find(n => n.isSuzerain);
    revertEerieVisageIfNeeded(state, state.summit, suz);
    state.summit.phase = 'idle';
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const curDay = Math.floor(state.elapsedSec / daySec);
    state.summit.nextTimer = (360 + (360 - (curDay % 360)) + 20 + Math.floor(Math.random() * 120)) * daySec;
  }

  const GIFT_TIERS = [
    { id: 'small_gold', name: '薄禮贈金', res: 'gold', cost: 100, baseRel: 8, desc: '遣使奉上玉帛薄禮，略表鄰邦善意。' },
    { id: 'medium_gold', name: '厚禮贈金', res: 'gold', cost: 250, baseRel: 16, desc: '備齊車馬金幣厚禮，誠意修好邦交。' },
    { id: 'grand_gold', name: '國寶重禮', res: 'gold', cost: 500, baseRel: 26, desc: '獻上鐘鼎重器與鉅資，震撼朝野。' },
    { id: 'relief_grain', name: '贈糧救荒', res: 'grain', cost: 250, baseRel: 16, famineRel: 23, desc: '撥運官倉糧草濟助鄰邦；若對方倉廩告急，邦交倍增。' }
  ];
  const GIFT_DIMINISH = [1.0, 0.65, 0.40, 0.22, 0.12];

  function getGiftOptions(state, fromId, toId) {
    const p = getPair(state, fromId, toId);
    const tNat = state.nations[toId];
    const fNat = state.nations[fromId];
    if (!p || !tNat || !fNat) return [];
    const cnt = Math.min(4, p.recentGifts || 0);
    const mul = GIFT_DIMINISH[cnt];
    const targetLowGrain = tNat.grainCap > 0 && (tNat.grain / tNat.grainCap) < 0.45;
    const cappedByRel = p.rel >= 55;
    const embDisc = (LGZ.Economy && LGZ.Economy.getNationDiplomacyDiscount) ? LGZ.Economy.getNationDiplomacyDiscount(state, fromId) : 0;
    return GIFT_TIERS.map(t => {
      const isFamineAid = (t.id === 'relief_grain' && targetLowGrain);
      const base = isFamineAid ? t.famineRel : t.baseRel;
      const rawEff = Math.max(1, Math.round(base * mul));
      const effRel = cappedByRel ? 0 : Math.min(rawEff, Math.max(0, 55 - p.rel));
      const effCost = (t.res === 'gold' && embDisc > 0) ? Math.max(10, Math.round((t.cost * (1 - embDisc)) / 5) * 5) : t.cost;
      const canAfford = (!cappedByRel || isFamineAid) && (t.res === 'gold' ? fNat.gold >= effCost : fNat.grain >= effCost);
      return Object.assign({}, t, { cost: effCost, baseCost: t.cost, embDisc, effRel, canAfford, cappedByRel: cappedByRel && !isFamineAid, mul, recentGifts: p.recentGifts || 0, targetLowGrain });
    });
  }

  function sendGift(state, fromId, toId, tierId, envoyPersonId, onEvent) {
    const fNat = state.nations[fromId];
    const tNat = state.nations[toId];
    const p = getPair(state, fromId, toId);
    if (!fNat || !tNat || !p || p.atWar) return null;
    const opts = getGiftOptions(state, fromId, toId);
    const opt = opts.find(o => o.id === tierId);
    if (!opt || !opt.canAfford) return null;
    if (opt.res === 'gold') {
      fNat.gold -= opt.cost;
      tNat.gold += opt.cost;
    } else {
      fNat.grain = Math.max(0, fNat.grain - opt.cost);
      tNat.grain = Math.min(tNat.grainCap || 99999, tNat.grain + opt.cost);
    }
    adjustRelation(state, fromId, toId, opt.effRel);
    p.recentGifts = (p.recentGifts || 0) + 1;
    p.giftDecayTimer = 0;
    const resLbl = opt.res === 'gold' ? `${opt.cost} 金` : `${opt.cost} 糧`;
    if (envoyPersonId) addEnvoyLog(state, fromId, envoyPersonId, `於${tNat.name}致贈${opt.name}（${resLbl}，邦交 +${opt.effRel}）`);
    let reaction = '「貴邦厚誼，寡人銘記於心，當與貴國永結秦晉之好！」';
    if (opt.id === 'relief_grain' && opt.targetLowGrain) reaction = '「敝國方苦糧荒，貴邦雪中送炭，實乃仁義之師！」';
    else if (opt.recentGifts >= 2) reaction = '「貴使屢次致禮，寡人固然領情，然邦交之道終究在乎大勢，非金玉可盡買也。」';
    else if (opt.recentGifts === 1) reaction = '「貴邦再備厚禮，足見誠意，寡人欣然納之。」';
    if (onEvent && fromId === state.playerNationId) {
      onEvent({ title: `致贈${tNat.name}${opt.name}（-${resLbl} · 邦交 +${opt.effRel}）`, severity: 'world', nationId: fromId });
    }
    return { opt, reaction, newRel: p.rel };
  }

  LGZ.Diplomacy = {
    initDiplomacy, initPairsForNation, getPair, isAtWar, getAlliance, areAllied, isVassal, getShortDate,
    getSuzerainDynChar, getVassalLabel, hasDiplomaticChannel, getDiplomaticChannelEnvoy,
    getRelationRepMod, getEffectiveReputation,
    getAccessRem, getAccessCool, canTraverseCity, ensureEnvoyRoster, addEnvoyLog, getEnvoyCap,
    getStationedEnvoy, getActiveEnvoyTo, adjustRelation, adjustReputation, isOrthodoxRitualPair, adjustRitualLaw, resolveMediation,
    resolveAiAccessRequest, syncIds, dispatchEnvoy, reassignEnvoy, recallEnvoy, getSpyDepth,
    getNationFarmLevelSum, estimateEnvoyYield, switchEnvoyMission,
    getGiftOptions, sendGift, canBanquetForeignEnvoy, banquetForeignEnvoy,
    canPetitionSuzerain, petitionSuzerain, canDeclareSelfKing, declareSelfKing, resolvePlayerCoalitionStance,
    initSummitState, tickSummit, joinSummitWithEnvoy, declineSummit, finalizeSummit, closeSummitResult,
    advanceSummitToAct2, resolveSummitAct2, resolveSummitAct3, completeSummitFinale,
    evaluateTreaty, executeTreaty, canDeclareWar, declareWar, cancelMilitaryAccess,
    onCapitalCaptured, onNationEliminated, tickDiplomacy
  };
})();
