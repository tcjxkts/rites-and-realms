window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  const U = LGZ.UNITS;
  const R = LGZ.LEGION_RULES;
  const UNIT_KEYS = ['inf', 'arc', 'siege', 'cav', 'elite'];
  let nextLegionId = 1;

  function syncIds(state) {
    for (const l of (state.legions || [])) {
      if (l.id >= nextLegionId) nextLegionId = l.id + 1;
      // v1.3.0 safe migration for 5th unit (elite)
      if (l.troops && l.troops.elite === undefined) l.troops.elite = 0;
      if (l.targetComp && l.targetComp.elite === undefined) l.targetComp.elite = 0;
      if (l.unitXp && l.unitXp.elite === undefined) l.unitXp.elite = 0;
    }
  }

  function getBarracksLevel(node) {
    if (!node || node.level <= 0) return 0;
    const b = (node.buildings || []).find(x => x.type === 'barracks');
    return b ? b.level : 0;
  }


  // v1.3.0: Armory unlock check (Lv.1 cav, Lv.2 elite; barbarians natively unlock cav)
  function isUnitUnlocked(state, nationId, unitKey) {
    const meta = U[unitKey];
    if (!meta) return false;
    const req = meta.reqArmory || 0;
    if (req <= 0) return true;
    const nat = (state && nationId >= 0) ? state.nations[nationId] : null;
    if (nat && nat.isBarbarian && unitKey === 'cav') return true;
    if (nat && nat.isSuzerain && unitKey === 'cav') return true;
    const armLvl = (LGZ.Economy && LGZ.Economy.getNationArmoryMaxLvl) ? LGZ.Economy.getNationArmoryMaxLvl(state, nationId) : 0;
    return armLvl >= req;
  }

  // Returns speed multiplier (>0 if allowed, 0 if blocked — strictly requires local Barracks)
  function getRecruitSpeedMul(state, nationId, node) {
    if (!node || node.ownerId !== nationId || state.battles[node.id]) return 0;
    const bLvl = getBarracksLevel(node);
    if (bLvl <= 0) return 0;
    const acMul = LGZ.Economy.getAcademyMul(node);
    const govMul = LGZ.Talents ? Math.max(0.6, 1 + (LGZ.Talents.getCityGovMods(state, node).recruitPct || 0)) : 1;
    return (1.0 + (bLvl - 1) * 0.15) * acMul * govMul;
  }

  function ensureSkills(legion) {
    if (!legion.skills) legion.skills = { def: 0, atk: 0, log: 0 };
    if (legion.skillPoints === undefined) legion.skillPoints = 0;
    if (legion.xp === undefined) legion.xp = 0;
  }

  function addLegionXp(state, legion, amount, isCombat, onEvent) {
    if (!legion || legion.disbanded || legion.isMinor || legion.isRoyalGuard) return;
    ensureSkills(legion);
    if (!isCombat && legion.level >= 2) return;
    if (legion.level >= 4) return;
    const xpMul = (LGZ.Economy.getNationArmoryXpMul || LGZ.Economy.getNationAcademyXpMul)(state, legion.nationId);
    const genXp = LGZ.Talents ? (LGZ.Talents.getGeneralMods(state, legion).xpPct || 0) : 0;
    legion.xp += amount * Math.max(0.5, xpMul + genXp);
    const req = legion.level === 1 ? 100 : (legion.level === 2 ? 180 : 280);
    if (legion.xp >= req) {
      legion.xp -= req;
      legion.level++;
      legion.skillPoints++;
      const nat = state.nations[legion.nationId];
      if (nat && !nat.isPlayer) {
        const pref = nat.personality === 'hegemon' ? 'atk' : (nat.personality === 'guardian' ? 'def' : 'log');
        pickLegionSkill(legion, pref);
      } else if (nat && nat.isPlayer && onEvent) {
        onEvent({
          title: `「${legion.name}」歷戰晉升 ${legion.level} 階，請擇一軍團技藝！`,
          severity: 'important', nodeId: legion.nodeId, nationId: legion.nationId,
          kind: 'legion_levelup', legionId: legion.id
        });
      }
    }
  }

  function pickLegionSkill(legion, branch) {
    ensureSkills(legion);
    if (legion.skillPoints <= 0) return false;
    if (!['def', 'atk', 'log'].includes(branch)) return false;
    if (legion.skills[branch] >= 3) return false;
    legion.skills[branch]++;
    legion.skillPoints--;
    if (branch === 'log' && legion.skills.log === 1) {
      legion.maxGrain = getLegionMaxGrain(legion.targetComp, legion);
    }
    return true;
  }

  function totalTroops(comp) {
    if (!comp) return 0;
    return Math.floor((comp.inf || 0) + (comp.arc || 0) + (comp.cav || 0) + (comp.siege || 0) + (comp.elite || 0));
  }

  function getLegionCombatPower(state, legion) {
    if (!legion || legion.disbanded) return 0;
    const c = legion.troops || {};
    const base = (c.inf || 0) * 1.0 + (c.arc || 0) * 1.15 + (c.cav || 0) * 1.35 + (c.siege || 0) * 0.9 + (c.elite || 0) * 1.55;
    if (base <= 0) return 0;
    let mul = (legion.grain <= 0 && !legion.isRoyalGuard && !legion.isMinor && legion.nationId !== -2 && !(legion.skills && legion.skills.def >= 3)) ? 0.75 : 1.0;
    const natRef = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    if (natRef && natRef.gold < -100) mul *= 0.90;
    if (legion.isRoyalGuard) mul *= 1.18;
    if (legion.trait && legion.trait.id === 'steadfast') mul *= 1.08;
    if (legion.trait && legion.trait.id === 'breaker') mul *= 1.08;
    if (legion.skills) {
      if (legion.skills.atk >= 1) mul *= 1.10;
      if (legion.skills.atk >= 2) mul *= 1.08;
      if (legion.skills.def >= 1) mul *= 1.08;
    }
    if (state && LGZ.Talents) {
      const gm = LGZ.Talents.getGeneralMods(state, legion);
      mul *= Math.max(0.7, 1 + (gm.atkPct || 0) * 0.65 + (gm.defPct || 0) * 0.55);
    }
    return Math.round(base * mul);
  }

  function getLegionCap(state, nationId) {
    const nat = state.nations[nationId];
    if (nat && nat.isSuzerain) {
      return (state.ritualLaw !== undefined ? state.ritualLaw : 50) >= 80 ? 3 : 2;
    }
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0).length;
    return Math.min(6, 2 + Math.floor(cities / 4));
  }

  function getLegionMaxGrain(comp, legion) {
    const perSec = (comp.inf || 0) * U.inf.grainUpkeep +
      (comp.arc || 0) * U.arc.grainUpkeep +
      (comp.cav || 0) * U.cav.grainUpkeep +
      (comp.siege || 0) * U.siege.grainUpkeep +
      (comp.elite || 0) * (U.elite ? U.elite.grainUpkeep : 0.004);
    const logMul = (legion && legion.skills && legion.skills.log >= 1) ? 1.2 : 1.0;
    return Math.max(250, Math.round((perSec * 200 * logMul) / 10) * 10);
  }

  function getLegionUpkeepPerSec(legion, state) {
    if (legion.nationId === -2 || legion.isMinor) return 0;
    const nat = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    if (nat && nat.nomadic) return 0;
    const c = legion.troops || {};
    let g = ((c.inf || 0) * U.inf.grainUpkeep) + ((c.arc || 0) * U.arc.grainUpkeep) +
            ((c.cav || 0) * U.cav.grainUpkeep) + ((c.siege || 0) * U.siege.grainUpkeep) +
            ((c.elite || 0) * (U.elite ? U.elite.grainUpkeep : 0.004));
    if (legion.isRoyalGuard) g *= 0.45;
    if (legion.trait && legion.trait.id === 'frugal') g *= 0.82;
    if (legion.skills && legion.skills.log >= 2) g *= 0.80;
    if (state && LGZ.Talents) g *= Math.max(0.7, 1 + (LGZ.Talents.getGeneralMods(state, legion).upkeepPct || 0));
    if (nat && (nat.settleExemptRem || 0) > 0) g *= 0.5;
    return g;
  }

  function getLegionMonthlyUpkeep(legion, state) {
    if (!legion || legion.disbanded || legion.isMinor) return { grainPerMonth: 0, goldPerMonth: 0 };
    const monthSec = LGZ.MONTH_SEC || 50;
    const flatScale = monthSec / 80;
    const nat = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    const grainPerMonth = Math.round(getLegionUpkeepPerSec(legion, state) * monthSec);
    const c = legion.troops || {};
    const step = R.stepSize || 250;
    const rawGold = ((c.inf || 0) / step) * (U.inf.goldPerCamp || 5) +
      ((c.arc || 0) / step) * (U.arc.goldPerCamp || 5) +
      ((c.cav || 0) / step) * (U.cav.goldPerCamp || 8) +
      ((c.siege || 0) / step) * (U.siege.goldPerCamp || 8) +
      ((c.elite || 0) / step) * (U.elite ? U.elite.goldPerCamp : 9);
    let goldPerMonth = Math.round(rawGold * flatScale * (legion.isRoyalGuard ? 0.65 : 1.0));
    if (nat && nat.nomadic) goldPerMonth = 0;
    else if (nat && (nat.settleExemptRem || 0) > 0) goldPerMonth = Math.round(goldPerMonth * 0.5);
    return { grainPerMonth, goldPerMonth };
  }

  function getLegionSpeed(legion, state) {
    const c = legion.troops || {};
    const sum = totalTroops(c) || 1;
    const nat = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    const isBarb = !!(nat && nat.isBarbarian);
    const uSpd = k => (LGZ.getUnitMeta ? LGZ.getUnitMeta(k, isBarb).speed : (U[k] ? U[k].speed : 36));
    let spd = ((c.inf || 0) * uSpd('inf') + (c.arc || 0) * uSpd('arc') + (c.cav || 0) * uSpd('cav') + (c.siege || 0) * uSpd('siege') + (c.elite || 0) * uSpd('elite')) / sum;
    if ((c.siege || 0) > 0) spd = Math.min(spd, 25);
    if (legion.trait && legion.trait.id === 'swift') spd *= 1.18;
    if (legion.skills && legion.skills.log >= 1) spd *= 1.15;
    if (state && LGZ.Talents) spd *= Math.max(0.7, 1 + (LGZ.Talents.getGeneralMods(state, legion).marchPct || 0));
    if (legion.syncSpeed > 0) spd = Math.min(spd, legion.syncSpeed);
    return spd;
  }

  function getCompGoldCost(comp, state, nationId) {
    const raw =
      (comp.inf || 0) * U.inf.goldCost +
      (comp.arc || 0) * U.arc.goldCost +
      (comp.cav || 0) * U.cav.goldCost +
      (comp.siege || 0) * U.siege.goldCost +
      (comp.elite || 0) * (U.elite ? U.elite.goldCost : 0.80);
    const disc = (state && nationId !== undefined && nationId >= 0 && LGZ.Economy && LGZ.Economy.getNationRecruitDiscount)
      ? LGZ.Economy.getNationRecruitDiscount(state, nationId)
      : 0;
    return Math.round(raw * (1 - disc));
  }

  function campsToComp(camps) {
    const step = R.stepSize || 250;
    return {
      inf: Math.max(0, Math.round(camps.inf || 0)) * step,
      arc: Math.max(0, Math.round(camps.arc || 0)) * step,
      cav: Math.max(0, Math.round(camps.cav || 0)) * step,
      siege: Math.max(0, Math.round(camps.siege || 0)) * step,
      elite: Math.max(0, Math.round(camps.elite || 0)) * step
    };
  }

  // Snaps any ratio or camp spec strictly to discrete 250-man camps
  function ratiosToComp(ratios, size) {
    const step = R.stepSize || 250;
    const totalCamps = Math.max(1, Math.round((size || R.minSize) / step));
    const rawSum = UNIT_KEYS.reduce((s, k) => s + Math.max(0, ratios[k] || 0), 0);
    if (rawSum === totalCamps && UNIT_KEYS.every(k => Number.isInteger(ratios[k] || 0))) {
      return campsToComp(ratios);
    }
    const sum = Math.max(1, rawSum);
    const floors = {};
    const rems = [];
    let used = 0;
    for (const k of UNIT_KEYS) {
      const exact = (Math.max(0, ratios[k] || 0) / sum) * totalCamps;
      floors[k] = Math.floor(exact);
      used += floors[k];
      rems.push({ k, frac: exact - floors[k] });
    }
    rems.sort((a, b) => b.frac - a.frac);
    for (let i = 0; used < totalCamps && i < rems.length; i++) {
      floors[rems[i].k]++;
      used++;
    }
    return campsToComp(floors);
  }

  /* ==================== TWO-TIER NATIONAL POPULATION CONSCRIPTION ==================== */
  function getAvailableDraftPop(state, nationId) {
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0 && !state.battles[n.id]);
    let safePool = 0;
    for (const c of cities) {
      safePool += Math.max(0, c.pop - R.popSafeFloor);
    }
    return { safePool, cities };
  }

  // Automatic two-tier draft: prefer abundant cities (>600) first, then down to R.popSafeFloor (300)
  function deductPopulation(state, nationId, amount) {
    const nat = state.nations[nationId];
    if (!nat) return { ok: false, reason: 'no_pop' };
    if (amount <= 0) return { ok: true };
    const { safePool, cities } = getAvailableDraftPop(state, nationId);
    if (safePool < amount) return { ok: false, reason: 'no_pop' };

    let rem = amount;
    const richPool = cities.reduce((s, c) => s + Math.max(0, c.pop - 600), 0);
    if (richPool > 0) {
      const takeRich = Math.min(rem, richPool);
      for (const c of cities) {
        const avail = Math.max(0, c.pop - 600);
        if (avail > 0) c.pop -= (avail / richPool) * takeRich;
      }
      rem -= takeRich;
    }
    if (rem > 0.001) {
      const remPool = cities.reduce((s, c) => s + Math.max(0, c.pop - R.popSafeFloor), 0);
      if (remPool > 0) {
        for (const c of cities) {
          const avail = Math.max(0, c.pop - R.popSafeFloor);
          if (avail > 0) c.pop = Math.max(R.popSafeFloor, c.pop - (avail / remPool) * rem);
        }
      }
    }
    return { ok: true };
  }

  function getReplenishStatus(state, l) {
    if (!l || l.disbanded) return { active: false, tone: 'muted', text: '' };
    const curTot = totalTroops(l.troops);
    if (curTot >= l.maxTroops) return { active: false, tone: 'muted', text: '' };
    const curNode = state.nodes[l.nodeId];
    const nat = l.nationId >= 0 ? state.nations[l.nationId] : null;
    const inCombat = !!(curNode && state.battles && state.battles[curNode.id] && l.targetNodeId === null);
    if (inCombat) return { active: false, tone: 'warn', text: '○ 交戰中，暫停補員' };
    if (l.mobilizeRem > 0) return { active: false, tone: 'muted', text: '○ 整軍集結中，完畢後開始補員' };
    const log3 = !!(l.skills && l.skills.log >= 3);
    const inAlliedCity = !!(curNode && curNode.level > 0 && LGZ.Diplomacy && LGZ.Diplomacy.areAllied && LGZ.Diplomacy.areAllied(state, l.nationId, curNode.ownerId));
    const inHomeCity = !!(curNode && l.targetNodeId === null && curNode.level > 0 && (curNode.ownerId === l.nationId || (inAlliedCity && log3)));
    if (!inHomeCity) return { active: false, tone: 'muted', text: log3 ? '○ 返回己方或同盟城邑後方可補員' : '○ 返回設兵營或驛站之己方城邑後方可補員' };
    const barMul = getRecruitSpeedMul(state, l.nationId, curNode);
    const postLvl = (LGZ.Economy && LGZ.Economy.getNodePosthouseLvl) ? LGZ.Economy.getNodePosthouseLvl(curNode) : 0;
    const effReinfMul = barMul > 0 ? barMul : (log3 ? 0.75 : (postLvl > 0 ? (0.35 + postLvl * 0.10) : 0));
    if (effReinfMul <= 0) return { active: false, tone: 'amber', text: '○ 本城無兵營或驛站，暫無法補員' };
    if (!nat || nat.gold <= 8) return { active: false, tone: 'warn', text: '○ 國庫銀兩不足，暫停補員' };
    const popPool = getAvailableDraftPop(state, l.nationId);
    if (!popPool || popPool.safePool < 1) return { active: false, tone: 'warn', text: '○ 全國可徵丁壯不足，暫停補員' };
    if (barMul > 0) return { active: true, tone: 'jade', text: '● 己方城邑兵營自動抽調全國人口補員中' };
    if (log3) return { active: true, tone: 'jade', text: inAlliedCity ? '● 藉千里轉運於同盟城邑補員中' : '● 藉千里轉運就地抽調全國人口補員中' };
    return { active: true, tone: 'jade', text: '● 藉本城驛站緩慢抽調全國人口補員中' };
  }

  function returnPopulation(state, nationId, amount) {
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0);
    let totalRoom = 0;
    const rooms = cities.map(c => {
      const popCap = LGZ.Economy.getCityPopCap(state, c);
      const rm = Math.max(0, popCap - c.pop);
      totalRoom += rm;
      return rm;
    });
    if (totalRoom <= 0) return;
    cities.forEach((c, idx) => {
      c.pop += Math.min(rooms[idx], (rooms[idx] / totalRoom) * amount);
    });
  }

  /* ==================== MULTI-HOP A* PATHFINDING ==================== */
  function getEdgeLength(state, aId, bId) {
    const e = state.edges.find(ed => (ed.a === aId && ed.b === bId) || (ed.b === aId && ed.a === bId));
    if (!e) return Infinity;
    const a = state.nodes[aId], b = state.nodes[bId];
    const base = Math.hypot(a.x - b.x, a.y - b.y);
    return e.isSeaLane ? base * 1.15 : base;
  }

  function findNodePath(state, fromId, toId, nationId, forEnvoy) {
    if (fromId === toId) return [];
    const N = state.nodes.length;
    const dist = new Float64Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    dist[fromId] = 0;

    const open = [fromId];
    while (open.length > 0) {
      let bestI = 0;
      const destNode = state.nodes[toId];
      let bestF = Infinity;
      for (let i = 0; i < open.length; i++) {
        const u = open[i];
        const f = dist[u] + Math.hypot(state.nodes[u].x - destNode.x, state.nodes[u].y - destNode.y);
        if (f < bestF) { bestF = f; bestI = i; }
      }
      const u = open.splice(bestI, 1)[0];
      if (u === toId) break;
      if (closed[u]) continue;
      closed[u] = 1;

      const nodeU = state.nodes[u];
      for (const v of nodeU.neighbors) {
        if (closed[v]) continue;
        const nodeV = state.nodes[v];
        if (!forEnvoy && nationId !== undefined && nationId >= 0 && LGZ.Diplomacy && nodeV.level > 0) {
          if (!LGZ.Diplomacy.canTraverseCity(state, nationId, nodeV.ownerId)) continue;
        }
        const w = getEdgeLength(state, u, v);
        if (dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w;
          prev[v] = u;
          if (!open.includes(v)) open.push(v);
        }
      }
    }

    if (prev[toId] === -1) return null;
    const path = [];
    let cur = toId;
    while (cur !== fromId && cur !== -1) {
      path.push(cur);
      cur = prev[cur];
    }
    path.reverse();
    return path;
  }

  function estimatePathDays(state, legion, path) {
    if (!path || !path.length) return 0;
    const spd = Math.max(12, getLegionSpeed(legion, state));
    let cur = legion.targetNodeId !== null ? legion.targetNodeId : legion.nodeId;
    let totalDist = 0;
    for (const nxt of path) {
      totalDist += getEdgeLength(state, cur, nxt);
      cur = nxt;
    }
    return LGZ.secToDays(totalDist / spd);
  }

  /* ==================== LEGION CREATION, EXPANSION & COMMANDS ==================== */
  function pickAiLegionTrait(state, nationId, comp) {
    const traits = LGZ.LEGION_TRAITS || [];
    if (!traits.length) return null;
    const byId = (id) => traits.find(t => t.id === id) || traits[0];
    const nat = state.nations[nationId];
    if (!nat) return traits[0];
    const c = comp || {};
    const p = nat.personality || '';
    if ((c.siege || 0) > 0 || (c.elite || 0) > 0 || p === 'hegemon' || p === 'raider') return byId('breaker');
    if ((c.cav || 0) >= 250 || p === 'opportunist') return byId('swift');
    if (p === 'virtuous' || (!nat.nomadic && (nat.grain || 0) < (nat.grainCap || 1000) * 0.45)) return byId('frugal');
    if (p === 'guardian' || ((c.inf || 0) + (c.arc || 0) > 0 && !(c.cav || 0) && !(c.siege || 0))) return byId('steadfast');
    return traits[(nextLegionId + nationId) % traits.length];
  }

  function createLegion(state, nationId, cityId, ratios, customName, onEvent, onToast, traitId) {
    const nat = state.nations[nationId];
    if (!nat) return null;
    if (nat.gold < 0) { if (onToast) onToast('國庫虧空，暫停徵召新軍！'); return null; }
    if (nat.grainStatus === 'yellow' || nat.grainStatus === 'red') { if (onToast) onToast('糧儲告急，暫停徵召新軍！'); return null; }
    const activeCount = state.legions.filter(l => l.nationId === nationId && !l.disbanded).length;
    const cap = getLegionCap(state, nationId);
    if (activeCount >= cap) { if (onToast) onToast('已達軍團編制上限'); return null; }
    const spdMul = getRecruitSpeedMul(state, nationId, state.nodes[cityId]);
    if (spdMul <= 0) { if (onToast) onToast('須於建有軍營之城邑方可徵召'); return null; }

    const isRoyal = !!nat.isSuzerain;
    const rawSum = UNIT_KEYS.reduce((s, k) => s + (ratios[k] || 0), 0);
    const isCampCounts = rawSum > 0 && rawSum <= Math.floor(R.maxSize / R.stepSize) + 2;
    let comp = isCampCounts ? campsToComp(ratios) : ratiosToComp(ratios, R.minSize);

    // Check Armory unlocks (allow Suzerain initial guard to bypass)
    if (!isRoyal) {
      for (const k of UNIT_KEYS) {
        if ((comp[k] || 0) > 0 && !isUnitUnlocked(state, nationId, k)) {
          const reqL = U[k].reqArmory || 1;
          if (onToast) onToast(`尚未解鎖${U[k].name}（須任一城邑建有 ${reqL} 級武庫）`);
          return null;
        }
      }
    }

    let requestedSize = totalTroops(comp);
    if (requestedSize < R.minSize) { comp = ratiosToComp(ratios, R.minSize); requestedSize = totalTroops(comp); }
    if (requestedSize > R.maxSize) { comp = ratiosToComp(ratios, R.maxSize); requestedSize = totalTroops(comp); }
    const neededPop = isRoyal ? 1500 : requestedSize;
    const initComp = isRoyal ? ratiosToComp(ratios, 1500) : comp;
    const goldCost = getCompGoldCost(initComp, state, nationId);
    if (nat.gold < goldCost) { if (onToast) onToast(`國庫金不足（需 ${goldCost} 金）`); return null; }

    const popRes = deductPopulation(state, nationId, neededPop);
    if (!popRes.ok) {
      if (onToast) onToast('全國可用人口不足（各城須保留 300 民生底線）');
      return null;
    }

    nat.gold -= goldCost;
    const usedNames = new Set(state.legions.filter(l => l.nationId === nationId).map(l => l.name));
    const cleanName = (customName || '').trim().slice(0, 8);
    const namePool = isRoyal ? (LGZ.ROYAL_LEGION_NAMES || ['天子六師', '陪畿八師', '巡狩御師']) : LGZ.LEGION_NAMES;
    const pickedBase = namePool.find(nm => !usedNames.has(`${nat.char}・${nm}`) && !usedNames.has(nm));
    const name = cleanName || (pickedBase ? `${nat.char}・${pickedBase}` : `${nat.char}・第${activeCount + 1}師`);
    const pickedTrait = traitId ? LGZ.LEGION_TRAITS.find(t => t.id === traitId) : null;
    const trait = pickedTrait || (!nat.isPlayer ? pickAiLegionTrait(state, nationId, initComp) : LGZ.LEGION_TRAITS[0]);
    const initSize = isRoyal ? 1500 : requestedSize;
    const maxG = getLegionMaxGrain(initComp, null);
    const grainFill = Math.min(nat.grain || 0, maxG);
    if (!nat.nomadic) nat.grain = Math.max(0, (nat.grain || 0) - grainFill);

    const legion = {
      id: nextLegionId++,
      nationId,
      name,
      level: isRoyal ? 4 : 1,
      isRoyalGuard: isRoyal,
      trait,
      disbanded: false,
      isMinor: false,
      nodeId: cityId,
      targetNodeId: null,
      path: [],
      edgeIdx: -1,
      marchT: 0,
      marchDir: 1,
      retreating: false,
      mobilizeRem: Math.round(60 / spdMul),
      mobilizeDur: Math.round(60 / spdMul),
      skills: isRoyal ? { def: 3, atk: 2, log: 2 } : { def: 0, atk: 0, log: 0 },
      skillPoints: 0,
      xp: 0,
      maxTroops: initSize,
      targetComp: { inf: initComp.inf, arc: initComp.arc, cav: initComp.cav, siege: initComp.siege, elite: initComp.elite || 0 },
      troops: { inf: initComp.inf, arc: initComp.arc, cav: initComp.cav, siege: initComp.siege, elite: initComp.elite || 0 },
      unitXp: { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 },
      generalId: null,
      exiled: false,
      grain: nat.nomadic ? maxG : grainFill,
      maxGrain: maxG
    };
    state.legions.push(legion);
    if (LGZ.Talents && nationId !== state.playerNationId) {
      const pick = LGZ.Talents.autoPickBestIdle(state, nationId, 'general', cityId);
      if (pick) LGZ.Talents.assignGeneral(state, nationId, legion, pick.id);
    }
    return legion;
  }

  function expandLegion(state, legion, mode, onEvent, onToast) {
    if (!legion || legion.disbanded || legion.mobilizeRem > 0 || legion.targetNodeId !== null) return false;
    const nat = state.nations[legion.nationId];
    if (nat && nat.gold < 0) { if (onToast) onToast('國庫虧空，暫停軍團擴編！'); return false; }
    if (nat && (nat.grainStatus === 'yellow' || nat.grainStatus === 'red')) { if (onToast) onToast('糧儲告急，暫停軍團擴編！'); return false; }
    const curNode = state.nodes[legion.nodeId];
    if (!curNode || curNode.ownerId !== legion.nationId || state.battles[curNode.id]) {
      if (onToast) onToast('須駐紮於安全己方城邑方可擴編');
      return false;
    }
    if (getRecruitSpeedMul(state, legion.nationId, curNode) <= 0) {
      if (onToast) onToast('須駐紮於建有軍營之城邑方可擴編');
      return false;
    }
    if (legion.maxTroops + R.stepSize > R.maxSize) {
      if (onToast) onToast(`單支軍團上限為 ${R.maxSize} 人`);
      return false;
    }

    const addComp = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
    const unitKey = addComp[mode] !== undefined ? mode : 'inf';
    if (!isUnitUnlocked(state, legion.nationId, unitKey)) {
      const reqL = U[unitKey].reqArmory || 1;
      if (onToast) onToast(`尚未解鎖${U[unitKey].name}（須任一城邑建有 ${reqL} 級武庫）`);
      return false;
    }
    addComp[unitKey] = R.stepSize;

    const goldCost = getCompGoldCost(addComp, state, legion.nationId);
    if (nat.gold < goldCost) { if (onToast) onToast(`國庫金不足（需 ${goldCost} 金）`); return false; }

    nat.gold -= goldCost;
    legion.maxTroops += R.stepSize;
    legion.targetComp[unitKey] = (legion.targetComp[unitKey] || 0) + R.stepSize;
    legion.maxGrain = getLegionMaxGrain(legion.targetComp, legion);
    const uMeta = LGZ.getUnitMeta ? LGZ.getUnitMeta(unitKey, !!(nat && nat.isBarbarian)) : U[unitKey];
    const totalCamps = Math.round(legion.maxTroops / R.stepSize);
    if (legion.nationId === state.playerNationId && onEvent) {
      onEvent({
        title: `「${legion.name}」擴編 +1 ${uMeta.short}營，達 ${totalCamps} 營（${legion.maxTroops} 人）`,
        severity: 'important', nodeId: legion.nodeId, nationId: legion.nationId
      });
    }
    return true;
  }

  function shrinkLegion(state, legion, mode, onEvent, onToast) {
    if (!legion || legion.disbanded || legion.mobilizeRem > 0 || legion.targetNodeId !== null) return false;
    const curNode = state.nodes[legion.nodeId];
    if (!curNode || curNode.ownerId !== legion.nationId || state.battles[curNode.id]) {
      if (onToast) onToast('須駐紮於安全己方城邑且未交戰方可裁軍縮編');
      return false;
    }
    if (getRecruitSpeedMul(state, legion.nationId, curNode) <= 0) {
      if (onToast) onToast('須駐紮於建有軍營之城邑方可裁軍縮編');
      return false;
    }
    if (legion.maxTroops - R.stepSize < R.minSize) {
      if (onToast) onToast(`單支軍團最低編制為 ${R.minSize} 人（若須全撤請使用遣散歸農）`);
      return false;
    }
    const step = R.stepSize;
    if (!UNIT_KEYS.includes(mode)) return false;
    if ((legion.targetComp[mode] || 0) < step) {
      if (onToast) onToast(`該兵種目前沒有可裁撤的完整營編制`);
      return false;
    }
    const nat = state.nations[legion.nationId];
    const sevCost = 20;
    if (nat && nat.gold < sevCost) {
      if (onToast) onToast(`國庫金不足以支付遣散費（需 ${sevCost} 金）`);
      return false;
    }
    if (nat) nat.gold -= sevCost;
    let actualCutTroops = 0;
    legion.maxTroops -= step;
    legion.targetComp[mode] = Math.max(0, (legion.targetComp[mode] || 0) - step);
    if ((legion.troops[mode] || 0) > legion.targetComp[mode]) {
      actualCutTroops = (legion.troops[mode] || 0) - legion.targetComp[mode];
      legion.troops[mode] = legion.targetComp[mode];
    }
    legion.maxGrain = getLegionMaxGrain(legion.targetComp, legion);
    legion.grain = Math.min(legion.grain, legion.maxGrain);
    const retPop = Math.round(actualCutTroops * 0.80);
    if (retPop > 0 && legion.nationId >= 0) returnPopulation(state, legion.nationId, retPop);
    const uMeta = LGZ.getUnitMeta ? LGZ.getUnitMeta(mode, !!(nat && nat.isBarbarian)) : U[mode];
    const totalCamps = Math.round(legion.maxTroops / step);
    if (legion.nationId === state.playerNationId && onEvent) {
      onEvent({
        title: `「${legion.name}」裁撤 1 ${uMeta.short}營，縮編至 ${totalCamps} 營（歸還壯丁 +${retPop} · 遣散費 -${sevCost} 金）`,
        severity: 'important', nodeId: legion.nodeId, nationId: legion.nationId
      });
    }
    return true;
  }

  function getReorgPreview(state, legion, newCamps) {
    const step = R.stepSize || 250;
    const minC = Math.round((R.minSize || 500) / step);
    const maxC = Math.round((R.maxSize || 2000) / step);
    let totalCamps = 0, addedCamps = 0, removedCamps = 0, addGoldRaw = 0, sevGold = 0, returnPop = 0, needPop = 0, changed = false;
    let lockedUnit = null;
    const nextComp = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
    for (const k of UNIT_KEYS) {
      const curC = Math.round((legion.targetComp[k] || 0) / step);
      const tgtC = Math.max(0, Math.round(newCamps[k] || 0));
      nextComp[k] = tgtC * step;
      totalCamps += tgtC;
      if (tgtC !== curC) changed = true;
      if (tgtC > curC) {
        if (!isUnitUnlocked(state, legion.nationId, k)) lockedUnit = k;
        const diff = tgtC - curC;
        addedCamps += diff;
        addGoldRaw += diff * step * U[k].goldCost;
        needPop += diff * step;
      } else if (tgtC < curC) {
        const diff = curC - tgtC;
        removedCamps += diff;
        sevGold += diff * 20;
        const cutTroops = Math.max(0, (legion.troops[k] || 0) - tgtC * step);
        returnPop += Math.round(cutTroops * 0.80);
      }
    }
    const disc = (LGZ.Economy && LGZ.Economy.getNationRecruitDiscount) ? LGZ.Economy.getNationRecruitDiscount(state, legion.nationId) : 0;
    const addGold = Math.round(addGoldRaw * (1 - disc));
    const totalGold = addGold + sevGold;
    const netPop = returnPop - needPop;
    const nat = state.nations[legion.nationId];
    const canAfford = !nat || (nat.gold >= 0 && nat.gold >= totalGold);
    const ok = changed && !lockedUnit && totalCamps >= minC && totalCamps <= maxC && canAfford;
    const nextUp = getLegionMonthlyUpkeep({ ...legion, targetComp: nextComp, troops: nextComp }, state);
    return {
      totalCamps, minC, maxC, addedCamps, removedCamps,
      addGold, sevGold, totalGold, goldCost: totalGold,
      returnPop, needPop, netPop, changed, canAfford, lockedUnit, ok,
      newGrainPerMonth: nextUp.grainPerMonth, newGoldPerMonth: nextUp.goldPerMonth
    };
  }

  function reorgLegion(state, legion, newCamps, onEvent, onToast) {
    if (!legion || legion.disbanded || legion.mobilizeRem > 0 || legion.targetNodeId !== null) return false;
    const nat = state.nations[legion.nationId];
    if (nat && nat.gold < 0) { if (onToast) onToast('國庫虧空，暫停軍團整編！'); return false; }
    const curNode = state.nodes[legion.nodeId];
    if (!curNode || curNode.ownerId !== legion.nationId || state.battles[curNode.id]) {
      if (onToast) onToast('須駐紮於安全己方城邑且未交戰方可整編');
      return false;
    }
    if (getRecruitSpeedMul(state, legion.nationId, curNode) <= 0) {
      if (onToast) onToast('須駐紮於建有軍營之城邑方可整編');
      return false;
    }
    const prev = getReorgPreview(state, legion, newCamps);
    if (!prev.changed) return false;
    if (prev.addedCamps > 0 && nat && (nat.grainStatus === 'yellow' || nat.grainStatus === 'red')) {
      if (onToast) onToast('糧儲告急，暫停擴編新營！');
      return false;
    }
    if (prev.lockedUnit) {
      const reqL = U[prev.lockedUnit].reqArmory || 1;
      if (onToast) onToast(`尚未解鎖${U[prev.lockedUnit].name}（須任一城邑建有 ${reqL} 級武庫）`);
      return false;
    }
    if (prev.totalCamps < prev.minC || prev.totalCamps > prev.maxC) {
      if (onToast) onToast(`軍團編制須介於 ${prev.minC}～${prev.maxC} 營之間`);
      return false;
    }
    if (nat && nat.gold < prev.totalGold) {
      if (onToast) onToast(`國庫金不足（需 ${prev.totalGold} 金）`);
      return false;
    }
    if (nat) nat.gold -= prev.totalGold;
    const step = R.stepSize || 250;
    legion.maxTroops = prev.totalCamps * step;
    for (const k of UNIT_KEYS) {
      legion.targetComp[k] = Math.max(0, Math.round(newCamps[k] || 0)) * step;
      if ((legion.troops[k] || 0) > legion.targetComp[k]) {
        legion.troops[k] = legion.targetComp[k];
      }
    }
    legion.maxGrain = getLegionMaxGrain(legion.targetComp, legion);
    legion.grain = Math.min(legion.grain, legion.maxGrain);
    if (prev.returnPop > 0 && legion.nationId >= 0) returnPopulation(state, legion.nationId, prev.returnPop);
    if (legion.nationId === state.playerNationId && onEvent) {
      const popTxt = prev.returnPop > 0 ? ` · 歸還壯丁 +${prev.returnPop}` : '';
      onEvent({
        title: `「${legion.name}」整編完成，調整為 ${prev.totalCamps} 營（耗費 ${prev.totalGold} 金${popTxt}）`,
        severity: 'important', nodeId: legion.nodeId, nationId: legion.nationId
      });
    }
    return true;
  }

  function renameLegion(legion, newName) {
    const clean = (newName || '').trim().slice(0, 8);
    if (!legion || !clean) return false;
    legion.name = clean;
    return true;
  }

  function disbandLegion(state, legion) {
    if (!legion || legion.disbanded) return false;
    if (state.battles[legion.nodeId]) return false;
    if (LGZ.Talents && legion.generalId) {
      const gen = LGZ.Talents.getTalentById(state, legion.generalId);
      if (gen) LGZ.Talents.releaseToRetainer(state, gen);
    }
    legion.generalId = null;
    const survivors = totalTroops(legion.troops);
    if (survivors > 0 && legion.nationId >= 0) returnPopulation(state, legion.nationId, Math.round(survivors * 0.50));
    legion.disbanded = true;
    legion.targetNodeId = null;
    legion.path = [];
    legion.edgeIdx = -1;
    legion.retreating = false;
    legion.troops = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
    legion.unitXp = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
    return true;
  }

  function recallLegion(state, legion, cityId, onEvent, onToast) {
    const nat = state.nations[legion.nationId];
    if (nat && nat.gold < 0) { if (onToast) onToast('國庫虧空，暫停召回舊部！'); return false; }
    if (nat && (nat.grainStatus === 'yellow' || nat.grainStatus === 'red')) { if (onToast) onToast('糧儲告急，暫停召回舊部！'); return false; }
    const activeCount = state.legions.filter(l => l.nationId === legion.nationId && !l.disbanded).length;
    if (activeCount >= getLegionCap(state, legion.nationId)) { if (onToast) onToast('已達現役軍團上限'); return false; }
    const rMul = getRecruitSpeedMul(state, legion.nationId, state.nodes[cityId]);
    if (rMul <= 0) { if (onToast) onToast('須於建有軍營之城邑方可召回舊部'); return false; }
    const comp = legion.targetComp;
    const popNeed = totalTroops(comp);
    const goldNeed = Math.round(getCompGoldCost(comp, state, legion.nationId) * 0.75);
    if (nat.gold < goldNeed) { if (onToast) onToast(`國庫金不足（需 ${goldNeed} 金）`); return false; }
    const popRes = deductPopulation(state, legion.nationId, popNeed);
    if (!popRes.ok) {
      if (onToast) onToast('全國可用人口不足（各城須保留 300 民生底線）');
      return false;
    }

    nat.gold -= goldNeed;
    legion.disbanded = false;
    legion.nodeId = cityId;
    legion.targetNodeId = null;
    legion.path = [];
    legion.edgeIdx = -1;
    legion.mobilizeRem = Math.round(20 / rMul);
    legion.mobilizeDur = Math.round(20 / rMul);
    legion.troops = { inf: comp.inf || 0, arc: comp.arc || 0, cav: comp.cav || 0, siege: comp.siege || 0, elite: comp.elite || 0 };
    legion.maxGrain = getLegionMaxGrain(comp, legion);
    const recallFill = Math.min(nat ? (nat.grain || 0) : legion.maxGrain, legion.maxGrain);
    if (nat && !nat.nomadic) nat.grain = Math.max(0, (nat.grain || 0) - recallFill);
    legion.grain = (nat && nat.nomadic) ? legion.maxGrain : recallFill;
    legion.exiled = false;
    legion.stationDays = 0;
    legion.syncSpeed = 0;
    return true;
  }

  function startNextHop(state, legion, nextNodeId, isRetreat) {
    const curNode = state.nodes[legion.nodeId];
    if (!curNode || !curNode.neighbors.includes(nextNodeId)) return false;

    const b = state.battles[legion.nodeId];
    if (b && !isRetreat) return false;

    // Split shared grain cleanly among peers leaving/staying
    const peers = state.legions.filter(l => !l.disbanded && l.nationId === legion.nationId && l.nodeId === legion.nodeId && l.targetNodeId === null);
    if (peers.length > 1) {
      const sumG = peers.reduce((s, l) => s + l.grain, 0);
      const sumMax = peers.reduce((s, l) => s + l.maxGrain, 0) || 1;
      for (const p of peers) p.grain = Math.min(p.maxGrain, sumG * (p.maxGrain / sumMax));
    }

    const edgeIdx = state.edges.findIndex(e =>
      (e.a === legion.nodeId && e.b === nextNodeId) ||
      (e.b === legion.nodeId && e.a === nextNodeId)
    );
    if (edgeIdx === -1) return false;
    const e = state.edges[edgeIdx];
    legion.edgeIdx = edgeIdx;
    legion.targetNodeId = nextNodeId;
    legion.marchDir = (e.a === legion.nodeId) ? 1 : -1;
    legion.marchT = legion.marchDir === 1 ? 0 : 1;
    legion.retreating = !!isRetreat;
    legion.stationDays = 0;
    return true;
  }

  function canStationAt(state, nationId, node) {
    if (!node) return false;
    if (node.level < 0) return true;
    if (node.ownerId === nationId || node.ownerId === -2) return true;
    const Dip = LGZ.Diplomacy;
    if (!Dip) return true;
    if (Dip.isAtWar(state, nationId, node.ownerId)) return true;
    if (Dip.areAllied(state, nationId, node.ownerId)) return true;
    return false; // Military Access is transit-only!
  }

  // v1.3.0 Option A: No-General March Lock (retreating / exiled / minor garrisons exempt)
  function canLegionMarch(state, legion) {
    if (!legion || legion.disbanded) return { ok: false, reason: 'disbanded', msg: '軍團已遣散' };
    if (legion.isMinor || legion.exiled) return { ok: true };
    if (!LGZ.Talents) return { ok: true };
    const gen = legion.generalId ? LGZ.Talents.getTalentById(state, legion.generalId) : null;
    if (!gen || !gen.alive) {
      return { ok: false, reason: 'no_general', msg: `「${legion.name}」無主將統率，無法出征（請先任命將領或由國君親征）` };
    }
    return { ok: true };
  }

  function orderMarchPath(state, legion, destNodeId, isRetreat, onToast) {
    if (!legion || legion.disbanded || legion.mobilizeRem > 0) return false;
    if (legion.targetNodeId === null && state.battles[legion.nodeId] && !isRetreat) return false;
    if (!isRetreat) {
      const mChk = canLegionMarch(state, legion);
      if (!mChk.ok) {
        if (onToast) onToast(mChk.msg);
        return false;
      }
      if (!canStationAt(state, legion.nationId, state.nodes[destNodeId])) return false;
    }
    legion.syncSpeed = 0;

    // If currently mid-march, allow instant turn-back to origin OR re-route after current target
    if (legion.targetNodeId !== null) {
      if (destNodeId === legion.nodeId) {
        const oldTarget = legion.targetNodeId;
        legion.targetNodeId = legion.nodeId;
        legion.nodeId = oldTarget;
        legion.marchDir = -legion.marchDir;
        legion.path = [];
        return true;
      }
      const nextPath = findNodePath(state, legion.targetNodeId, destNodeId, legion.nationId, false);
      if (!nextPath) return false;
      legion.path = nextPath;
      return true;
    }

    const path = findNodePath(state, legion.nodeId, destNodeId, legion.nationId, false);
    if (!path || !path.length) return false;
    const firstHop = path.shift();
    legion.path = path;
    return startNextHop(state, legion, firstHop, isRetreat);
  }

  function orderGroupMarchPath(state, legions, destNodeId, onToast) {
    if (!legions || !legions.length) return 0;
    const ordered = [];
    let blockedMsg = null;
    for (const l of legions) {
      if (orderMarchPath(state, l, destNodeId, false, m => { if (!blockedMsg) blockedMsg = m; })) ordered.push(l);
    }
    if (!ordered.length && blockedMsg && onToast) onToast(blockedMsg);
    if (ordered.length >= 2) {
      let minSpd = Infinity;
      for (const l of ordered) {
        l.syncSpeed = 0;
        const s = getLegionSpeed(l, state);
        if (s < minSpd) minSpd = s;
      }
      if (minSpd < Infinity) {
        for (const l of ordered) l.syncSpeed = minSpd;
      }
    }
    return ordered.length;
  }

  function findRetreatTarget(state, nationId, fromNodeId) {
    const cur = state.nodes[fromNodeId];
    if (!cur || !cur.neighbors || !cur.neighbors.length) return { id: fromNodeId, emergency: true };
    const Dip = LGZ.Diplomacy;
    const adjFriend = cur.neighbors.find(id => state.nodes[id].ownerId === nationId && !state.battles[id]);
    if (adjFriend !== undefined) return { id: adjFriend, emergency: false };

    const validAdj = cur.neighbors.filter(id => !state.battles[id] && (!Dip || Dip.canTraverseCity(state, nationId, state.nodes[id].ownerId)));
    const nat = state.nations[nationId];
    const cap = nat ? state.nodes[nat.capitalId] : null;
    if (validAdj.length) {
      if (!cap) return { id: validAdj[0], emergency: false };
      validAdj.sort((a, b) => Math.hypot(state.nodes[a].x - cap.x, state.nodes[a].y - cap.y) - Math.hypot(state.nodes[b].x - cap.x, state.nodes[b].y - cap.y));
      return { id: validAdj[0], emergency: false };
    }
    // Cut off! Emergency broken-army retreat (潰兵借道歸國)
    if (cap) {
      const emPath = findNodePath(state, fromNodeId, cap.id, nationId, true);
      if (emPath && emPath.length) return { id: emPath[0], emergency: true, fullPath: emPath.slice(1) };
    }
    return { id: cur.neighbors[0], emergency: true };
  }

  // v1.3.0 Anti-Cheese Retreat Lock: < 15% maxTroops OR < 80 troops cannot disengage
  function canRetreatLegion(legion) {
    if (!legion || legion.disbanded) return false;
    const cur = totalTroops(legion.troops);
    const minThresh = Math.max(80, Math.floor((legion.maxTroops || 500) * 0.15));
    return cur >= minThresh;
  }

  function triggerRetreat(state, nationId, nodeId, onToast, onEvent) {
    const b = state.battles[nodeId];
    if (!b || b.rounds < 2) {
      if (onToast) onToast(`陣型咬合中（交鋒滿 2 合後方可撤軍，目前第 ${b ? b.rounds : 0} 合）`);
      return false;
    }
    const retLegions = state.legions.filter(l => !l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.nationId === nationId && l.nodeId === nodeId && l.targetNodeId === null);
    if (!retLegions.length) return false;

    const eligible = retLegions.filter(l => canRetreatLegion(l));
    if (!eligible.length) {
      if (onToast) onToast('殘部兵力過少（低於 15% 或 80 人），已陷絕境無法脫身！');
      return false;
    }

    const oppId = (nationId === b.atkId) ? b.defId : b.atkId;
    const enemyLegions = state.legions.filter(l => !l.disbanded && !l.exiled && l.nationId === oppId && l.nodeId === nodeId && l.targetNodeId === null);
    const enemyCav = enemyLegions.reduce((s, l) => s + (l.troops.cav || 0), 0);
    const enemyTot = Math.max(1, enemyLegions.reduce((s, l) => s + totalTroops(l.troops), 0));
    const retInfo = findRetreatTarget(state, nationId, nodeId);
    const siegeDisengage = (nationId === b.atkId && b.garrisonHp > 0);
    const baseLossRate = siegeDisengage
      ? (0.05 + (retInfo.emergency ? 0.06 : 0))
      : (0.06 + (enemyCav / enemyTot) * 0.14 + (retInfo.emergency ? 0.08 : 0));

    let retreatedCount = 0;
    for (const l of eligible) {
      const curTot = totalTroops(l.troops);
      const isUnshakable = !!(l.skills && l.skills.def >= 3);
      if (!isUnshakable && curTot > 0) {
        // Minimum 40-man absolute loss floor so micro-retreat cannot cheese free escapes
        const lossMen = Math.max(curTot * baseLossRate, Math.min(curTot, 40));
        const keepRatio = Math.max(0, (curTot - lossMen) / curTot);
        for (const k of UNIT_KEYS) {
          l.troops[k] = Math.max(0, (l.troops[k] || 0) * keepRatio);
        }
      }
      if (totalTroops(l.troops) <= 0) {
        if (LGZ.Talents) LGZ.Talents.onLegionDestroyed(state, l, onEvent);
        l.disbanded = true;
        l.targetNodeId = null;
        l.path = [];
        continue;
      }
      l.exiled = !!retInfo.emergency;
      l.syncSpeed = 0;
      l.path = retInfo.fullPath ? [...retInfo.fullPath] : [];
      startNextHop(state, l, retInfo.id, true);
      retreatedCount++;
    }
    const retNat = nationId >= 0 ? state.nations[nationId] : null;
    if (retreatedCount > 0 && retNat && !retNat.isPlayer && nationId === b.atkId) {
      const daySecR = LGZ.DAY_SEC || (150 / 90);
      const curDayR = Math.floor((state.elapsedSec || 0) / daySecR);
      retNat.retreatAvoid = retNat.retreatAvoid || {};
      retNat.retreatAvoid[nodeId] = curDayR + 90;
    }
    const trapped = retLegions.length - eligible.length;
    if (onToast) {
      const trapTxt = trapped > 0 ? `（另有 ${trapped} 支殘部兵力過少無法脫身）` : '';
      onToast((retInfo.emergency
        ? `退路受阻，進入潰歸態借道返國（折損約 ${Math.round(baseLossRate * 100)}%，保底 40 人）`
        : (siegeDisengage ? `攻城未破、從容撤圍（折損約 ${Math.round(baseLossRate * 100)}%）` : `軍團已斷後撤退（折損約 ${Math.round(baseLossRate * 100)}%，保底 40 人）`)) + trapTxt);
    }
    return retreatedCount > 0;
  }

  /* ==================== MINOR GRAY CITY-STATE GARRISONS ==================== */
  function initMinorGarrisons(state, era) {
    for (const n of state.nodes) {
      if (n.ownerId !== -2 || n.level <= 0) continue;
      const nearCap = (state.nations || []).some(nat => !nat.eliminated && !nat.nomadic && nat.capitalId >= 0 && (n.neighbors || []).includes(nat.capitalId));
      // Gentler early garrisons so starting 500-troop armies can expand smoothly
      const camps = n.level >= 2 ? (era === 'prosperous' && !nearCap ? 3 : 2) : (nearCap ? 1 : 2);
      const sz = camps * R.stepSize;
      const comp = camps >= 3
        ? { inf: 500, arc: 250, cav: 0, siege: 0, elite: 0 }
        : (camps === 2 ? { inf: 250, arc: 250, cav: 0, siege: 0, elite: 0 } : { inf: 250, arc: 0, cav: 0, siege: 0, elite: 0 });
      state.legions.push({
        id: nextLegionId++,
        nationId: -2,
        name: `${n.baseName}邑守軍`,
        level: 1,
        trait: LGZ.LEGION_TRAITS[0],
        disbanded: false,
        isMinor: true,
        nodeId: n.id,
        targetNodeId: null,
        path: [],
        edgeIdx: -1,
        marchT: 0,
        marchDir: 1,
        retreating: false,
        mobilizeRem: 0,
        mobilizeDur: 0,
        maxTroops: sz,
        targetComp: { ...comp },
        troops: { ...comp },
        unitXp: { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 },
        generalId: null,
        grain: 9999,
        maxGrain: 9999,
        minorGrowTimer: 180 + (n.id * 23) % 90
      });
    }
  }

  /* ==================== CAMPAIGN-STYLE SLOW-PACE COMBAT ==================== */
  function isPassSupplied(state, node) {
    if (!node || !node.isPass) return false;
    for (const nbId of node.neighbors) {
      const nb = state.nodes[nbId];
      if (!nb || nb.level <= 0 || state.battles[nb.id]) continue;
      if (nb.ownerId === node.ownerId || nb.ownerId === -2) return true;
    }
    return false;
  }

  function getCityWallLevel(node) {
    if (!node || !node.buildings) return 0;
    const wb = node.buildings.find(x => x.type === 'defense');
    return wb ? (wb.level || 0) : 0;
  }

  // v1.3.0 Spliced Wall (城垣) + Watchtower (戍樓) HP breakdown
  function getCityGarrisonParts(node, state) {
    if (!node || node.level <= 0) return { total: 0, wallBaseMax: 0, towerMax: 0 };
    const lvlBase = node.isPass ? 800 : (node.level >= 3 ? 1000 : (node.level === 2 ? 600 : 300));
    const wallLvl = getCityWallLevel(node);
    const defExtra = Math.max(0, (node.defenseVal || 0) - 30) * 3.0;
    let mul = (node.isFamous && node.famousType === 'fort') ? (1 + LGZ.FAMOUS_TYPES.fort.defPct) : 1.0;
    if (state && LGZ.Talents) mul *= Math.max(0.7, 1 + (LGZ.Talents.getCityGovMods(state, node).cityDefPct || 0));
    const wallBaseMax = Math.round((lvlBase + defExtra) * mul);
    const towerMax = Math.round(wallLvl * 250 * mul);
    return { total: wallBaseMax + towerMax, wallBaseMax, towerMax };
  }

  function getCityGarrisonPower(node, state) {
    return getCityGarrisonParts(node, state).total;
  }


  function applySiegeCollateral(node, collateralDmg) {
    const hits = Math.min(6, Math.floor(collateralDmg / 28));
    let destroyed = 0;
    for (let i = 0; i < hits; i++) {
      if (!node.buildings.length) break;
      const idx = Math.floor(Math.random() * node.buildings.length);
      node.buildings[idx].level--;
      destroyed++;
      if (node.buildings[idx].level <= 0) node.buildings.splice(idx, 1);
    }
    return destroyed;
  }

  function getSackPreview(node) {
    if (!node || node.level <= 0) return { gold: 0, grain: 0, popLoss: 0 };
    const mLvl = (node.buildings.find(b => b.type === 'market') || { level: 0 }).level;
    const gLvl = (node.buildings.find(b => b.type === 'granary') || { level: 0 }).level;
    const gold = 60 + node.level * 45 + mLvl * 35 + (node.isFamous && node.famousType === 'trade' ? 80 : 0);
    const grain = 50 + node.level * 35 + gLvl * 30;
    const popLoss = Math.max(0, Math.round(node.pop - Math.max(80, Math.round(node.pop * 0.70))));
    return { gold, grain, popLoss };
  }

  function sackCity(state, node, nationId, onEvent) {
    if (!node || node.level <= 0 || node.ownerId !== nationId) return false;
    const nat = state.nations[nationId];
    if (!nat) return false;
    const loot = getSackPreview(node);
    nat.gold += loot.gold;
    let remG = loot.grain;
    const hereLegs = state.legions.filter(l => !l.disbanded && l.nationId === nationId && l.nodeId === node.id && l.targetNodeId === null);
    for (const l of hereLegs) {
      if (remG <= 0) break;
      const need = Math.max(0, l.maxGrain - l.grain);
      const add = Math.min(need, remG);
      l.grain += add; remG -= add;
    }
    if (remG > 0) nat.grain = Math.min(nat.grainCap || 2000, nat.grain + remG);

    node.pop = Math.max(80, Math.round(node.pop * 0.70));
    node.defenseVal = Math.max(20, Math.round(node.defenseVal * 0.45));
    const dmgCount = Math.min(node.buildings.length, 1 + (Math.random() < 0.45 ? 1 : 0));
    for (let i = 0; i < dmgCount; i++) {
      if (!node.buildings.length) break;
      const idx = Math.floor(Math.random() * node.buildings.length);
      node.buildings[idx].level--;
      if (node.buildings[idx].level <= 0) node.buildings.splice(idx, 1);
    }
    node.pendingRaze = false;
    if (LGZ.Diplomacy) {
      LGZ.Diplomacy.adjustReputation(state, nationId, -4);
      LGZ.Diplomacy.adjustRitualLaw(state, -1, onEvent, `劫掠${LGZ.getDisplayName(node)}`);
    }
    if (onEvent && nationId === state.playerNationId) {
      onEvent({
        title: `劫掠並接收${LGZ.getDisplayName(node)}（得 ${loot.gold} 金、${loot.grain} 糧 · 聲譽 -4 · 禮法 -1）`,
        severity: 'important', nodeId: node.id, nationId
      });
    }
    return true;
  }

  function razeCity(state, node, onEvent) {
    if (!node || node.level <= 0 || node.ownerId !== state.playerNationId || state.battles[node.id]) return false;
    if (LGZ.Talents) LGZ.Talents.onCityRazed(state, node, onEvent);
    const oldName = LGZ.getDisplayName(node);
    node.ownerId = -1;
    node.level = -2;
    node.isPass = false;
    node.isFamous = false;
    node.isFamousRuin = false;
    node.famousType = null;
    node.pop = 0;
    node.grain = 0;
    node.defenseVal = 0;
    node.buildings = [];
    node.task = null;
    node.queue = [];
    node.pendingRaze = false;
    if (node.wildBase) node.baseName = node.baseName + node.wildBase;
    if (LGZ.Diplomacy) { LGZ.Diplomacy.adjustReputation(state, state.playerNationId, -10); LGZ.Diplomacy.adjustRitualLaw(state, -3, onEvent, `屠城${oldName}`); }
    if (onEvent) {
      onEvent({ title: `已將${oldName}屠城歸零，化為焦土荒野`, severity: 'important', nodeId: node.id, nationId: state.playerNationId });
    }
    return true;
  }

  function getFactionName(state, id) {
    if (id >= 0 && state.nations[id]) return state.nations[id].name;
    if (id === -2) return '地方城邑';
    return '荒野';
  }

  function tickMilitary(state, dt, onEvent) {
    // 1) Update Mobilization, Movement, Supply, Auto-Reinforce & Minor Growth
    for (const l of state.legions) {
      if (l.disbanded) continue;

      // Neutral City Garrison: stays dormant until city's staggered awakenDay, then grows slowly
      if (l.nationId === -2 || l.isMinor) {
        const curNode = state.nodes[l.nodeId];
        if (!curNode || curNode.ownerId !== -2) { l.disbanded = true; continue; }
        const daySecM = LGZ.DAY_SEC || (150 / 90);
        const curDayM = Math.floor((state.elapsedSec || 0) / daySecM);
        const awakeDay = curNode.awakenDay !== undefined ? curNode.awakenDay : 360;
        if (!state.battles[l.nodeId] && curDayM >= awakeDay) {
          l.minorGrowTimer = (l.minorGrowTimer || 220) - dt;
          if (l.minorGrowTimer <= 0) {
            l.minorGrowTimer = 240;
            const cap = curNode.level >= 2 ? 1000 : 750;
            if (l.maxTroops < cap) {
              const addKey = ((l.targetComp.inf || 0) <= (l.targetComp.arc || 0)) ? 'inf' : 'arc';
              l.targetComp[addKey] += R.stepSize;
              l.troops[addKey] += R.stepSize;
              l.maxTroops += R.stepSize;
            }
          }
        }
        continue;
      }

      if (l.mobilizeRem > 0) {
        if (state.battles[l.nodeId]) continue;
        l.mobilizeRem = Math.max(0, l.mobilizeRem - dt);
        if (l.mobilizeRem === 0 && l.nationId === state.playerNationId && onEvent) {
          onEvent({
            title: `「${l.name}」整訓完畢，隨時可出征`,
            severity: 'important', nodeId: l.nodeId, nationId: l.nationId
          });
        }
        continue;
      }

      const curNode = state.nodes[l.nodeId];
      const inCombat = !!state.battles[l.nodeId] && l.targetNodeId === null && !l.exiled;
      const daySec = LGZ.DAY_SEC || (150 / 90);
      if (l.targetNodeId === null && !inCombat && !l.exiled) {
        l.stationDays = (l.stationDays || 0) + dt / daySec;
      }
      const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : { foreignUpkeepMul: (state.seasonIdx === 3 ? 1.15 : 1.0), marchMul: (state.seasonIdx === 3 ? 0.85 : 1.0) };
      const adjFriendlySupply = l.targetNodeId === null && curNode.level < 0 && curNode.neighbors.some(nbId => {
        const nb = state.nodes[nbId];
        return nb && nb.level > 0 && nb.ownerId === l.nationId && !state.battles[nb.id];
      });
      const foreignUpk = (curNode.ownerId !== l.nationId && !adjFriendlySupply) ? (wEff.foreignUpkeepMul || 1.0) : 1.0;
      const upkeep = getLegionUpkeepPerSec(l, state) * foreignUpk * dt;
      const nat = state.nations[l.nationId];

      const inAlliedCity = curNode.level > 0 && LGZ.Diplomacy && LGZ.Diplomacy.areAllied(state, l.nationId, curNode.ownerId);
      const inHomeCity = l.targetNodeId === null && (curNode.ownerId === l.nationId || (inAlliedCity && l.skills && l.skills.log >= 3)) && !inCombat;
      if (inHomeCity || (adjFriendlySupply && !inCombat)) {
        if (inHomeCity && l.exiled) l.exiled = false;
        if (nat.grain >= upkeep) {
          nat.grain -= upkeep;
        } else {
          const remUpk = upkeep - nat.grain;
          nat.grain = 0;
          if (l.grain >= remUpk) {
            l.grain -= remUpk;
          } else {
            l.grain = 0;
            if (!l.isRoyalGuard) {
              for (const k of UNIT_KEYS) l.troops[k] = Math.max(0, (l.troops[k] || 0) * (1 - 0.012 * dt));
            }
          }
        }
        if (l.grain < l.maxGrain && nat.grain > 10) {
          const fill = Math.min(l.maxGrain - l.grain, nat.grain, 22 * dt);
          l.grain += fill;
          nat.grain -= fill;
        }

        if (inHomeCity) {
          const barLvl = getBarracksLevel(curNode);
          if (barLvl > 0) addLegionXp(state, l, (0.15 + barLvl * 0.08) * dt, false, onEvent);

          const log3 = l.skills && l.skills.log >= 3;
          const barMul = getRecruitSpeedMul(state, l.nationId, curNode);
          const postLvl = (LGZ.Economy && LGZ.Economy.getNodePosthouseLvl) ? LGZ.Economy.getNodePosthouseLvl(curNode) : 0;
          // v1.3.0: Posthouse enables slow reinforcement even in cities without Barracks
          const effReinfMul = barMul > 0 ? barMul : (log3 ? 0.75 : (postLvl > 0 ? (0.35 + postLvl * 0.10) : 0));
          const curTot = totalTroops(l.troops);
          if (effReinfMul > 0 && curTot < l.maxTroops && nat.gold > 8) {
            const logMul = (l.skills && l.skills.log >= 2) ? 1.35 : 1.0;
            let defSum = 0;
            const defs = {};
            for (const k of UNIT_KEYS) {
              defs[k] = Math.max(0, (l.targetComp[k] || 0) - (l.troops[k] || 0));
              defSum += defs[k];
            }
            const step = Math.min(defSum, 12.5 * effReinfMul * logMul * dt);
            let avgUnitGold = 0.32;
            if (defSum > 0) {
              avgUnitGold = UNIT_KEYS.reduce((s, k) => s + defs[k] * U[k].goldCost, 0) / defSum;
            }
            const disc = (LGZ.Economy && LGZ.Economy.getNationRecruitDiscount) ? LGZ.Economy.getNationRecruitDiscount(state, l.nationId) : 0;
            const goldNeed = step * avgUnitGold * 0.50 * (1 - disc);
            if (nat.gold >= goldNeed && step > 0.01 && defSum > 0) {
              const popRes = deductPopulation(state, l.nationId, step);
              if (popRes.ok) {
                nat.gold -= goldNeed;
                for (const k of UNIT_KEYS) {
                  l.troops[k] = Math.min(l.targetComp[k] || 0, (l.troops[k] || 0) + step * (defs[k] / defSum));
                }
              }
            }
          }
        }
      } else if (!inCombat) {
        if (l.grain >= upkeep) {
          l.grain -= upkeep;
        } else {
          l.grain = 0;
          for (const k of UNIT_KEYS) l.troops[k] = Math.max(0, (l.troops[k] || 0) * (1 - 0.012 * dt));
          if (!l.exiled && curNode.ownerId !== l.nationId && !(nat && nat.nomadic)) {
            const fromId = l.targetNodeId !== null ? l.targetNodeId : l.nodeId;
            const retInfo = findRetreatTarget(state, l.nationId, fromId);
            if (retInfo && retInfo.id !== undefined) {
              l.exiled = true;
              l.syncSpeed = 0;
              if (l.targetNodeId === null) {
                l.path = retInfo.fullPath ? [...retInfo.fullPath] : [];
                if (retInfo.id !== l.nodeId) startNextHop(state, l, retInfo.id, true);
              } else {
                // Currently marching toward fromId: keep retInfo.id as the first hop after arrival!
                const nextHops = [];
                if (retInfo.id !== fromId) nextHops.push(retInfo.id);
                if (retInfo.fullPath && retInfo.fullPath.length) nextHops.push(...retInfo.fullPath);
                l.path = nextHops;
              }
              if (l.nationId === state.playerNationId && onEvent) {
                onEvent({
                  title: `「${l.name}」境外乏糧，潰歸母國`,
                  severity: 'urgent', nodeId: l.nodeId, nationId: l.nationId
                });
              }
            }
          }
        }
      }

      if (l.targetNodeId !== null && l.edgeIdx >= 0) {
        const e = state.edges[l.edgeIdx];
        const a = state.nodes[e.a], b = state.nodes[e.b];
        const dist = Math.max(120, Math.hypot(a.x - b.x, a.y - b.y));
        const weatherSpd = (e.style === 'mountain' && wEff && wEff.mountainMarchMul)
          ? wEff.mountainMarchMul
          : ((wEff && wEff.marchMul) ? wEff.marchMul : 1.0);
        // v1.3.0: Posthouse (驛站) boosts march speed along owned road segments (+10%/lv)
        let postBoost = 1.0;
        if (LGZ.Economy && LGZ.Economy.getNodePosthouseLvl) {
          const pA = a.ownerId === l.nationId ? LGZ.Economy.getNodePosthouseLvl(a) : 0;
          const pB = b.ownerId === l.nationId ? LGZ.Economy.getNodePosthouseLvl(b) : 0;
          postBoost = 1 + Math.max(pA, pB) * 0.10;
        }
        const spd = getLegionSpeed(l, state) * (e.isSeaLane ? 0.85 : 1.0) * weatherSpd * postBoost;
        l.marchT += l.marchDir * (spd * dt) / dist;

        if ((l.marchDir === 1 && l.marchT >= 1) || (l.marchDir === -1 && l.marchT <= 0)) {
          l.nodeId = l.targetNodeId;
          l.targetNodeId = null;
          l.edgeIdx = -1;
          l.marchT = 0;
          l.retreating = false;

          const arrived = state.nodes[l.nodeId];
          const Dip = LGZ.Diplomacy;
          if (l.exiled) {
            const safeHome = arrived.level > 0 && (arrived.ownerId === l.nationId || (Dip && Dip.areAllied(state, l.nationId, arrived.ownerId)));
            if (safeHome) {
              l.exiled = false; l.path = []; l.syncSpeed = 0;
            } else {
              let moved = false;
              if (l.path && l.path.length > 0) {
                moved = startNextHop(state, l, l.path.shift(), true);
              }
              if (!moved) {
                // Re-route to current capital / nearest friendly city so exiled legions never freeze abroad
                const reRet = findRetreatTarget(state, l.nationId, arrived.id);
                if (reRet && reRet.id !== undefined && reRet.id !== arrived.id) {
                  l.path = reRet.fullPath ? [...reRet.fullPath] : [];
                  startNextHop(state, l, reRet.id, true);
                } else {
                  l.path = []; l.syncSpeed = 0;
                }
              }
            }
          } else {
            const hasMoreHops = l.path && l.path.length > 0;
            const isGrayPassThrough = hasMoreHops && arrived.ownerId === -2;
            const enemyHere = state.legions.some(o =>
              !o.disbanded && !o.exiled && o.nationId !== l.nationId && o.nodeId === arrived.id && o.targetNodeId === null && o.mobilizeRem <= 0 &&
              !(isGrayPassThrough && o.nationId === -2) &&
              (!Dip || Dip.isAtWar(state, l.nationId, o.nationId))
            );
            const hostileCity = arrived.level > 0 && arrived.ownerId !== l.nationId && !isGrayPassThrough &&
              (!Dip || Dip.isAtWar(state, l.nationId, arrived.ownerId));

            if (enemyHere || hostileCity) {
              l.path = [];
              l.syncSpeed = 0;
              startOrJoinBattle(state, arrived, l.nationId, onEvent);
            } else if (hasMoreHops) {
              const nextHop = l.path[0];
              const nextNode = state.nodes[nextHop];
              const canEnterNext = nextNode && (nextNode.level <= 0 || nextNode.ownerId === -1 || nextNode.ownerId === -2 || nextNode.ownerId === l.nationId || !Dip || Dip.canTraverseCity(state, l.nationId, nextNode.ownerId) || Dip.isAtWar(state, l.nationId, nextNode.ownerId));
              if (canEnterNext) {
                l.path.shift();
                startNextHop(state, l, nextHop, false);
              } else {
                l.path = [];
                l.syncSpeed = 0;
                if (l.nationId === state.playerNationId && onEvent && nextNode) {
                  onEvent({ title: `前路受阻，「${l.name}」止步於${LGZ.getDisplayName(arrived)}（無法通行${LGZ.getDisplayName(nextNode)}）`, severity: 'important', nodeId: arrived.id, nationId: l.nationId });
                }
              }
            } else {
              l.syncSpeed = 0;
            }
          }
        }
      }

      if (totalTroops(l.troops) <= 0) {
        if (LGZ.Talents) LGZ.Talents.onLegionDestroyed(state, l, onEvent);
        l.disbanded = true;
        l.targetNodeId = null;
        l.path = [];
      }
    }

    // 2) Resolve Active Node Battles (Campaign Rounds)
    for (const nodeIdStr of Object.keys(state.battles)) {
      const nodeId = Number(nodeIdStr);
      const b = state.battles[nodeId];
      const node = state.nodes[nodeId];
      if (!b || !node) { delete state.battles[nodeId]; continue; }

      b.elapsed += dt;
      b.cycleAcc += dt;
      if (b.fxTimer > 0) b.fxTimer = Math.max(0, b.fxTimer - dt);

      const atkLegions = state.legions.filter(l => !l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.nationId === b.atkId && l.nodeId === nodeId && l.targetNodeId === null);
      const defLegions = state.legions.filter(l => !l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.nationId === b.defId && l.nodeId === nodeId && l.targetNodeId === null);

      for (const l of atkLegions) {
        const up = getLegionUpkeepPerSec(l, state) * dt;
        if (l.grain >= up) l.grain -= up;
        else l.grain = 0;
      }
      let defNeed = defLegions.reduce((s, l) => s + getLegionUpkeepPerSec(l, state) * dt, 0);
      if (node.isFamous && node.famousType === 'fort') defNeed *= LGZ.FAMOUS_TYPES.fort.siegeDrainMul;
      if (LGZ.Talents) defNeed *= Math.max(0.7, 1 + (LGZ.Talents.getCityGovMods(state, node).siegeDrainPct || 0));
      const passSupplied = isPassSupplied(state, node);
      if (passSupplied) {
        node.grain = Math.max(node.grain, 80);
      } else if (node.level > 0 && node.ownerId === b.defId && node.grain > 0) {
        node.grain = Math.max(0, node.grain - defNeed);
      } else {
        for (const l of defLegions) {
          const up = getLegionUpkeepPerSec(l, state) * dt;
          if (l.grain >= up) l.grain -= up;
          else l.grain = 0;
        }
      }

      const atkPower = atkLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
      const defArmyPower = defLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
      const defTotal = defArmyPower + Math.max(0, b.garrisonHp);

      if (atkPower <= 0 || defTotal <= 0) {
        if (!b.concluded) {
          b.concluded = true;
          const preDefGovId = b.defGovId || ((node.level > 0 && node.ownerId === b.defId && node.governorId) ? node.governorId : null);
          const pickLeadId = (legs, seen, fallbackId) => {
            let best = null, bestT = -1;
            for (const l of legs) {
              if (l.generalId) {
                const t = totalTroops(l.troops);
                if (t > bestT) { bestT = t; best = l.generalId; }
              }
            }
            return best || fallbackId || (seen && seen[0]) || null;
          };
          const leadAtkGenId = pickLeadId(atkLegions, b.seenAtkGenIds, b.leadAtkGenId);
          const leadDefGenId = pickLeadId(defLegions, b.seenDefGenIds, b.leadDefGenId);
          const atkLegCount = Math.max(atkLegions.length, b.maxAtkLegCount || 0);
          const defLegCount = Math.max(defLegions.length, b.maxDefLegCount || 0);
          delete state.battles[nodeId];
          concludeBattle(state, node, b, atkPower > 0, atkLegions, onEvent);
          const collectFallen = (ids, govId) => {
            const out = [];
            if (!LGZ.Talents) return out;
            const uniq = new Set(ids || []);
            if (govId) uniq.add(govId);
            for (const tid of uniq) {
              const t = LGZ.Talents.getTalentById(state, tid);
              if (t && !t.alive) {
                const isGovSiege = (tid === govId) || t.deathCause === 'siege';
                out.push({ id: t.id, name: t.name, tag: isGovSiege ? '殉城' : '陣亡' });
              }
            }
            return out;
          };
          state.lastBattleSummary = state.lastBattleSummary || {};
          state.lastBattleSummary[nodeId] = {
            rounds: b.rounds,
            atkId: b.atkId,
            defId: b.defId,
            attackerWon: atkPower > 0,
            atkName: getFactionName(state, b.atkId),
            defName: getFactionName(state, b.defId),
            history: (b.history || []).slice(),
            maxGarrisonHp: b.maxGarrisonHp || 0,
            leadAtkGenId,
            leadDefGenId,
            defGovId: preDefGovId,
            atkLegCount,
            defLegCount,
            atkFallen: collectFallen(b.seenAtkGenIds || (leadAtkGenId ? [leadAtkGenId] : []), null),
            defFallen: collectFallen(b.seenDefGenIds || (leadDefGenId ? [leadDefGenId] : []), preDefGovId)
          };
        }
        continue;
      }

      if (b.cycleAcc >= 5.0) {
        b.cycleAcc -= 5.0;
        b.rounds++;
        b.fxTimer = 1.6;
        b.fxSiegeHit = false;
        runCombatCycle(state, node, b, atkLegions, defLegions, onEvent);

        // AI 4-Rule Stop-Loss Retreat (fight to finish when winning; avoid premature wall-stall ping-pong)
        const postAtkPow = atkLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
        const postDefArmy = defLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
        const postDefTot = postDefArmy + Math.max(0, b.garrisonHp);
        const defNat = b.defId >= 0 ? state.nations[b.defId] : null;

        if (b.rounds >= 2 && b.atkId >= 0 && b.atkId !== state.playerNationId && postAtkPow > 0) {
          const initAtk = Math.max(1, b.initAtkTotal || postAtkPow);
          const initDef = Math.max(1, b.initDefTotal || postDefTot);
          const atkLossRatio = 1 - (postAtkPow / initAtk);
          const defRemRatio = postDefTot / initDef;
          const effPostDef = postDefArmy + Math.max(0, b.garrisonHp) * 0.75;
          const winningAdv = postAtkPow >= effPostDef * 0.90;
          const clearingDefArmy = (b.initDefArmy || 0) > 0 && postDefArmy < b.initDefArmy * 0.82 && postAtkPow >= postDefArmy * 1.05;
          const wallStall = !winningAdv && !clearingDefArmy && b.maxGarrisonHp > 0 && b.garrisonHp > b.maxGarrisonHp * 0.80 && b.rounds >= 4 && atkLossRatio >= 0.25;
          const badTrade = !winningAdv && !clearingDefArmy && atkLossRatio >= 0.45 && defRemRatio >= 0.75;
          const outOfGrain = atkLegions.every(l => (l.grain || 0) <= 0) && (postAtkPow / initAtk) < 0.55;
          const badlyOutmatched = b.rounds >= 3 && postAtkPow < effPostDef * 0.45;
          if (wallStall || badTrade || outOfGrain || badlyOutmatched) {
            triggerRetreat(state, b.atkId, nodeId, null, onEvent);
          }
        }
        if (b.rounds >= 2 && b.defId >= 0 && b.defId !== state.playerNationId && postDefArmy > 0) {
          const defCities = state.nodes.filter(n => n.ownerId === b.defId && n.level > 0).length;
          const isLastOrCap = defCities <= 1 || (defNat && node.id === defNat.capitalId);
          const initDefArmy = Math.max(1, b.initDefArmy || postDefArmy);
          if (!isLastOrCap && (postDefArmy / initDefArmy) < 0.25 && postAtkPow >= postDefTot * 2.5) {
            triggerRetreat(state, b.defId, nodeId, null, onEvent);
          }
        }
      }
    }
  }

  function startOrJoinBattle(state, node, attackerNationId, onEvent) {
    if (state.battles[node.id]) return;
    const Dip = LGZ.Diplomacy;
    const ownerIsHostile = node.level > 0 && node.ownerId !== attackerNationId && node.ownerId !== -1 &&
      (node.ownerId === -2 || !Dip || Dip.isAtWar(state, attackerNationId, node.ownerId));
    let defenderId = ownerIsHostile ? node.ownerId : -1;
    if (defenderId === -1) {
      const other = state.legions.find(l => !l.disbanded && !l.exiled && l.mobilizeRem <= 0 && l.nationId !== attackerNationId && l.nodeId === node.id && l.targetNodeId === null && (!Dip || Dip.isAtWar(state, attackerNationId, l.nationId)));
      if (!other) return;
      defenderId = other.nationId;
    }

    const gParts = (node.level > 0 && node.ownerId === defenderId) ? getCityGarrisonParts(node, state) : { total: 0, wallBaseMax: 0, towerMax: 0 };
    const initAtkTotal = state.legions
      .filter(l => !l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.nationId === attackerNationId && l.nodeId === node.id && l.targetNodeId === null)
      .reduce((s, l) => s + totalTroops(l.troops), 0);
    const initDefArmy = state.legions
      .filter(l => !l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.nationId === defenderId && l.nodeId === node.id && l.targetNodeId === null)
      .reduce((s, l) => s + totalTroops(l.troops), 0);
    if (state.lastBattleSummary && state.lastBattleSummary[node.id]) delete state.lastBattleSummary[node.id];
    state.battles[node.id] = {
      nodeId: node.id,
      atkId: attackerNationId,
      defId: defenderId,
      garrisonHp: gParts.total,
      maxGarrisonHp: gParts.total,
      wallBaseMax: gParts.wallBaseMax,
      towerMax: gParts.towerMax,
      initAtkTotal,
      initDefArmy,
      initDefTotal: initDefArmy + gParts.total,
      elapsed: 0,
      cycleAcc: 3.5,
      rounds: 0,
      phaseText: '列陣接敵',
      siegeCollateral: 0,
      fxTimer: 1.5,
      fxSiegeHit: false,
      history: [],
      lastRound: null
    };

    const atkName = getFactionName(state, attackerNationId);
    const defName = getFactionName(state, defenderId);
    const place = LGZ.getDisplayName(node);
    const involvesPlayer = (attackerNationId === state.playerNationId || defenderId === state.playerNationId);

    if (onEvent) {
      onEvent({
        title: involvesPlayer ? `${atkName}與${defName}於${place}開戰` : `${atkName}攻伐${defName}${place}`,
        severity: involvesPlayer ? 'urgent' : 'world',
        nodeId: node.id,
        nationId: involvesPlayer ? state.playerNationId : attackerNationId,
        autoPause: involvesPlayer
      });
    }
  }

  function dealTargetedDamage(targetLegions, rawDmg, priorityList, getMult, isTargetBarb, state) {
    const hits = [];
    if (!targetLegions || !targetLegions.length || rawDmg <= 0.1) return hits;
    let remFraction = 1.0;
    for (const unitKey of priorityList) {
      if (remFraction <= 0.01) break;
      const pool = targetLegions.reduce((s, l) => s + (l.troops[unitKey] || 0), 0);
      if (pool <= 0.05) continue;
      const mult = getMult(unitKey);
      if (mult <= 0) continue;
      const uMeta = LGZ.getUnitMeta ? LGZ.getUnitMeta(unitKey, isTargetBarb) : U[unitKey];
      const effDmg = rawDmg * remFraction * mult;
      let effHpPool = 0;
      for (const l of targetLegions) {
        const cnt = l.troops[unitKey] || 0;
        if (cnt <= 0) continue;
        let defMul = (l.trait && l.trait.id === 'steadfast') ? 0.88 : 1.0;
        if (l.isRoyalGuard) defMul *= 0.85;
        if (l.skills && l.skills.def >= 1) defMul *= 0.90;
        if (state && LGZ.Talents) defMul *= Math.max(0.75, 1 - (LGZ.Talents.getGeneralMods(state, l).defPct || 0));
        if ((unitKey === 'arc' || unitKey === 'siege') && l.skills && l.skills.def >= 2) defMul *= 0.82;
        effHpPool += (cnt * uMeta.hp) / Math.max(0.25, defMul);
      }
      const usedFrac = effDmg >= effHpPool ? (effHpPool / Math.max(0.01, effDmg)) : 1.0;
      let totalLost = 0;
      let totalRem = 0;
      for (const l of targetLegions) {
        const cnt = l.troops[unitKey] || 0;
        if (cnt <= 0) continue;
        let defMul = (l.trait && l.trait.id === 'steadfast') ? 0.88 : 1.0;
        if (l.isRoyalGuard) defMul *= 0.85;
        if (l.skills && l.skills.def >= 1) defMul *= 0.90;
        if (state && LGZ.Talents) defMul *= Math.max(0.75, 1 - (LGZ.Talents.getGeneralMods(state, l).defPct || 0));
        if ((unitKey === 'arc' || unitKey === 'siege') && l.skills && l.skills.def >= 2) defMul *= 0.82;
        const share = (cnt / pool) * effDmg * usedFrac * defMul;
        const lost = Math.min(cnt, share / uMeta.hp);
        l.troops[unitKey] = Math.max(0, cnt - lost);
        totalLost += lost;
        totalRem += l.troops[unitKey];
      }
      if (totalLost >= 0.5) {
        hits.push({ dstUnit: unitKey, losses: Math.round(totalLost), dstRem: Math.round(totalRem), mult, killed: totalRem < 0.5 });
      }
      remFraction = Math.max(0, remFraction * (1 - usedFrac));
    }
    return hits;
  }

  function runCombatCycle(state, node, b, atkLegions, defLegions, onEvent) {
    const readComp = (list) => {
      const acc = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0, wTotal: 0, wBreaker: 0, wAtk1: 0, wAtk2: 0, wAtk3: 0, wRoyal: 0 };
      for (const l of list) {
        const t = Math.max(1, totalTroops(l.troops));
        acc.inf += (l.troops.inf || 0);
        acc.arc += (l.troops.arc || 0);
        acc.cav += (l.troops.cav || 0);
        acc.siege += (l.troops.siege || 0);
        acc.elite += (l.troops.elite || 0);
        acc.wTotal += t;
        if (l.trait && l.trait.id === 'breaker') acc.wBreaker += t;
        if (l.skills && l.skills.atk >= 1) acc.wAtk1 += t;
        if (l.skills && l.skills.atk >= 2) acc.wAtk2 += t;
        if (l.skills && l.skills.atk >= 3) acc.wAtk3 += t;
        if (l.isRoyalGuard) acc.wRoyal += t;
      }
      const denom = Math.max(1, acc.wTotal);
      acc.breakerFrac = acc.wBreaker / denom;
      acc.atk1Frac = acc.wAtk1 / denom;
      acc.atk2Frac = acc.wAtk2 / denom;
      acc.atk3Frac = acc.wAtk3 / denom;
      acc.royalFrac = acc.wRoyal / denom;
      return acc;
    };

    b.seenAtkGenIds = b.seenAtkGenIds || [];
    b.seenDefGenIds = b.seenDefGenIds || [];
    b.maxAtkLegCount = Math.max(b.maxAtkLegCount || 0, atkLegions.length);
    b.maxDefLegCount = Math.max(b.maxDefLegCount || 0, defLegions.length);
    if (!b.defGovId && node.level > 0 && node.ownerId === b.defId && node.governorId) b.defGovId = node.governorId;
    let topAtkT = -1, topDefT = -1;
    for (const l of atkLegions) {
      if (l.generalId) {
        if (!b.seenAtkGenIds.includes(l.generalId)) b.seenAtkGenIds.push(l.generalId);
        const tr = totalTroops(l.troops);
        if (tr > topAtkT) { topAtkT = tr; b.leadAtkGenId = l.generalId; }
      }
    }
    for (const l of defLegions) {
      if (l.generalId) {
        if (!b.seenDefGenIds.includes(l.generalId)) b.seenDefGenIds.push(l.generalId);
        const tr = totalTroops(l.troops);
        if (tr > topDefT) { topDefT = tr; b.leadDefGenId = l.generalId; }
      }
    }

    const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
    const defNat = b.defId >= 0 ? state.nations[b.defId] : null;
    const isAtkBarb = !!(atkNat && atkNat.isBarbarian);
    const isDefBarb = !!(defNat && defNat.isBarbarian);

    const avgGenAtk = (list) => {
      if (!LGZ.Talents || !list.length) return 0;
      let wSum = 0, tSum = 0;
      for (const l of list) {
        const t = Math.max(1, totalTroops(l.troops));
        wSum += (LGZ.Talents.getGeneralMods(state, l).atkPct || 0) * t;
        tSum += t;
      }
      return tSum > 0 ? (wSum / tSum) : 0;
    };
    const avgSupplyMul = (list) => {
      if (!list.length) return 1.0;
      let w = 0, t = 0;
      for (const l of list) {
        const tr = Math.max(1, totalTroops(l.troops));
        const sMul = (l.grain <= 0 && !l.isRoyalGuard && !l.isMinor && l.nationId !== -2 && !(l.skills && l.skills.def >= 3)) ? 0.75 : 1.0;
        w += sMul * tr; t += tr;
      }
      return t > 0 ? (w / t) : 1.0;
    };

    const A0 = readComp(atkLegions);
    const D0 = readComp(defLegions);
    const aBreaker = (1 + 0.15 * A0.breakerFrac) * (1 + 0.18 * A0.atk2Frac);
    const dBreaker = (1 + 0.15 * D0.breakerFrac) * (1 + 0.18 * D0.atk2Frac);
    const aDeficitMul = (atkNat && atkNat.gold < -100) ? 0.90 : 1.0;
    const dDeficitMul = (defNat && defNat.gold < -100) ? 0.90 : 1.0;
    const aRoyalMul = 1 + 0.18 * A0.royalFrac;
    const dRoyalMul = 1 + 0.18 * D0.royalFrac;
    const aAtkMul = (1 + 0.10 * A0.atk1Frac) * aRoyalMul * Math.max(0.7, 1 + avgGenAtk(atkLegions)) * avgSupplyMul(atkLegions) * aDeficitMul;
    const dAtkMul = (1 + 0.10 * D0.atk1Frac) * dRoyalMul * Math.max(0.7, 1 + avgGenAtk(defLegions)) * avgSupplyMul(defLegions) * dDeficitMul;

    const events = [];
    const pushHits = (beat, side, srcUnit, hits) => {
      for (const h of hits) {
        events.push({ beat, side, srcUnit, dstUnit: h.dstUnit, losses: h.losses, dstRem: h.dstRem, mult: h.mult, killed: h.killed, isWall: false });
      }
    };
    const hitWall = (beat, srcUnit, dmgVal, mult) => {
      if (b.garrisonHp <= 0 || dmgVal <= 0.5) return;
      const dealt = Math.min(b.garrisonHp, dmgVal);
      b.garrisonHp = Math.max(0, b.garrisonHp - dealt);
      events.push({ beat, side: 'atk', srcUnit, dstUnit: 'wall', losses: Math.round(dealt), dstRem: Math.round(b.garrisonHp), mult, killed: b.garrisonHp <= 0, isWall: true });
    };

    const wallLvl = getCityWallLevel(node);
    const wallBaseMax = b.wallBaseMax !== undefined ? b.wallBaseMax : b.maxGarrisonHp;
    const towerRemBefore = Math.max(0, b.garrisonHp - wallBaseMax);
    const hasActiveTower = towerRemBefore > 0 && wallLvl > 0;

    // ========== BEAT 1: RANGED, SIEGE, ELITE CROSSBOW VOLLEY, BARB HORSE ARCHERS & TOWER FIRE ==========
    const A1 = readComp(atkLegions);
    const D1 = readComp(defLegions);
    const d1Alive = (D1.inf + D1.arc + D1.cav + D1.siege + D1.elite) > 0.5;

    if (A1.siege > 0.5) {
      const raw = A1.siege * U.siege.atk * 0.14 * aAtkMul * aBreaker;
      if (b.garrisonHp > 0) {
        b.fxSiegeHit = true;
        b.siegeCollateral += A1.siege * 0.14;
        hitWall(1, 'siege', raw * 2.5 * (1 + 0.25 * (A1.atk3Frac || 0)), 2.5);
      } else {
        const hits = dealTargetedDamage(defLegions, raw, ['siege', 'inf', 'elite', 'cav', 'arc'],
          k => k === 'siege' ? 1.0 : (k === 'cav' && isDefBarb ? 0.25 : 0.35), isDefBarb, state);
        pushHits(1, 'atk', 'siege', hits);
      }
    }
    if (D1.siege > 0.5) {
      const raw = D1.siege * U.siege.atk * 0.14 * dAtkMul * dBreaker;
      const hits = dealTargetedDamage(atkLegions, raw, ['siege', 'inf', 'elite', 'cav', 'arc'],
        k => k === 'siege' ? 1.0 : (k === 'cav' && isAtkBarb ? 0.25 : 0.35), isAtkBarb, state);
      pushHits(1, 'def', 'siege', hits);
    }

    const uAtk = (k, isB) => (LGZ.getUnitMeta ? LGZ.getUnitMeta(k, isB).atk : (U[k] ? U[k].atk : 1.0));
    if (A1.arc > 0.5) {
      const raw = A1.arc * uAtk('arc', isAtkBarb) * 0.13 * aAtkMul;
      if (d1Alive) {
        const coverMul = b.garrisonHp > 0 ? 0.65 : 1.0;
        const hits = dealTargetedDamage(defLegions, raw * coverMul, ['cav', 'arc', 'siege', 'inf', 'elite'],
          k => k === 'cav' ? (isDefBarb ? 0.90 : 1.30) : (k === 'siege' ? 1.20 : (k === 'inf' ? 0.50 : (k === 'elite' ? 0.60 : 1.0))), isDefBarb, state);
        pushHits(1, 'atk', 'arc', hits);
      } else if (b.garrisonHp > 0) {
        hitWall(1, 'arc', raw * 0.25, 0.25);
      }
    }
    if (D1.arc > 0.5) {
      const highGround = b.garrisonHp > 0 ? 1.15 : 1.0;
      const raw = D1.arc * uAtk('arc', isDefBarb) * 0.13 * dAtkMul * highGround;
      const dArcPrio = b.garrisonHp > 0 ? ['inf', 'elite', 'siege', 'arc', 'cav'] : ['cav', 'arc', 'siege', 'inf', 'elite'];
      const hits = dealTargetedDamage(atkLegions, raw, dArcPrio,
        k => k === 'cav' ? (isAtkBarb ? 0.90 : 1.30) : (k === 'siege' ? 1.20 : (k === 'inf' ? 0.50 : (k === 'elite' ? 0.60 : 1.0))), isAtkBarb, state);
      pushHits(1, 'def', 'arc', hits);
    }

    // v1.3.0 Dual-Beat Elite (銳士/勇士) Beat 1: light crossbow volley (0.48x)
    const eliteAtk = uAtk('elite', isAtkBarb);
    const defEliteAtk = uAtk('elite', isDefBarb);
    if (A1.elite > 0.5) {
      const raw = A1.elite * eliteAtk * 0.48 * 0.13 * aAtkMul;
      if (d1Alive) {
        const coverMul = b.garrisonHp > 0 ? 0.70 : 1.0;
        const hits = dealTargetedDamage(defLegions, raw * coverMul, ['cav', 'arc', 'siege', 'inf', 'elite'],
          k => k === 'cav' ? 1.25 : (k === 'siege' ? 1.15 : (k === 'inf' ? 0.65 : (k === 'elite' ? 0.70 : 1.0))), isDefBarb, state);
        pushHits(1, 'atk', 'elite', hits);
      } else if (b.garrisonHp > 0) {
        hitWall(1, 'elite', raw * 0.30, 0.30);
      }
    }
    if (D1.elite > 0.5) {
      const highGround = b.garrisonHp > 0 ? 1.12 : 1.0;
      const raw = D1.elite * defEliteAtk * 0.48 * 0.13 * dAtkMul * highGround;
      const dElitePrio = b.garrisonHp > 0 ? ['inf', 'elite', 'siege', 'arc', 'cav'] : ['cav', 'arc', 'siege', 'inf', 'elite'];
      const hits = dealTargetedDamage(atkLegions, raw, dElitePrio,
        k => k === 'cav' ? 1.25 : (k === 'siege' ? 1.15 : (k === 'inf' ? 0.65 : (k === 'elite' ? 0.70 : 1.0))), isAtkBarb, state);
      pushHits(1, 'def', 'elite', hits);
    }

    const barbCavAtk = uAtk('cav', true);
    if (isAtkBarb && A1.cav > 0.5) {
      const raw = A1.cav * barbCavAtk * 0.135 * aAtkMul * aBreaker;
      if (d1Alive) {
        const coverMul = b.garrisonHp > 0 ? 0.60 : 1.0;
        const hits = dealTargetedDamage(defLegions, raw * coverMul, ['cav', 'arc', 'siege', 'inf', 'elite'],
          k => k === 'cav' ? (isDefBarb ? 1.0 : 1.35) : (k === 'siege' ? 1.40 : (k === 'arc' ? 1.10 : (k === 'elite' ? 0.75 : 0.85))), isDefBarb, state);
        pushHits(1, 'atk', 'cav', hits);
      } else if (b.garrisonHp > 0) {
        hitWall(1, 'cav', raw * 0.15, 0.15);
      }
    }
    if (isDefBarb && D1.cav > 0.5) {
      const raw = D1.cav * barbCavAtk * 0.135 * dAtkMul * dBreaker;
      const hits = dealTargetedDamage(atkLegions, raw, ['cav', 'arc', 'siege', 'inf', 'elite'],
        k => k === 'cav' ? (isAtkBarb ? 1.0 : 1.35) : (k === 'siege' ? 1.40 : (k === 'arc' ? 1.10 : (k === 'elite' ? 0.75 : 0.85))), isAtkBarb, state);
      pushHits(1, 'def', 'cav', hits);
    }

    if (b.garrisonHp > 0) {
      // Spliced Wall+Tower: once watchtower HP is depleted, counter-fire drops sharply to rampart baseline
      const fortBase = hasActiveTower
        ? (wallLvl * 26 + (node.isPass ? 34 : 0) + (node.defenseVal || 0) * 0.30)
        : (10 + node.level * 5 + (node.isPass ? 16 : 0));
      const A1post = readComp(atkLegions);
      const hasMelee = A1post.inf > 0.5 || A1post.elite > 0.5;
      const prio = hasMelee ? ['inf', 'elite', 'siege', 'arc', 'cav'] : ['siege', 'arc', 'inf', 'elite', 'cav'];
      const hits = dealTargetedDamage(atkLegions, fortBase * dAtkMul, prio,
        k => k === 'cav' ? (isAtkBarb ? 0.80 : 0.85) : (k === 'siege' ? 1.20 : (k === 'elite' ? 0.85 : 1.0)), isAtkBarb, state);
      pushHits(1, 'def', 'wall', hits);
    }

    // ========== BEAT 2: HUAXIA CHARIOT CHARGE (戰車衝陣) ==========
    const A2 = readComp(atkLegions);
    const D2 = readComp(defLegions);
    if (!isAtkBarb && A2.cav > 0.5) {
      const raw = A2.cav * U.cav.atk * 0.14 * aAtkMul * aBreaker;
      if (b.garrisonHp > 0) {
        hitWall(2, 'cav', raw * 0.04, 0.04);
      } else {
        const hits = dealTargetedDamage(defLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.50 : (k === 'elite' ? 1.05 : (k === 'siege' ? 1.40 : (k === 'arc' ? 1.30 : (isDefBarb ? 0.85 : 1.0)))), isDefBarb, state);
        pushHits(2, 'atk', 'cav', hits);
      }
    }
    if (!isDefBarb && D2.cav > 0.5) {
      const raw = D2.cav * U.cav.atk * 0.14 * dAtkMul * dBreaker;
      if (b.garrisonHp > 0) {
        const hits = dealTargetedDamage(atkLegions, raw * 0.25, ['inf', 'elite', 'cav'],
          k => k === 'inf' ? 1.50 : (k === 'elite' ? 1.05 : (isAtkBarb ? 0.85 : 1.0)), isAtkBarb, state);
        pushHits(2, 'def', 'cav', hits);
      } else {
        const hits = dealTargetedDamage(atkLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.50 : (k === 'elite' ? 1.05 : (k === 'siege' ? 1.40 : (k === 'arc' ? 1.30 : (isAtkBarb ? 0.85 : 1.0)))), isAtkBarb, state);
        pushHits(2, 'def', 'cav', hits);
      }
    }

    // ========== BEAT 3: INFANTRY & ELITE MELEE (白刃肉搏 · 銳士破陣) ==========
    const A3 = readComp(atkLegions);
    const D3 = readComp(defLegions);
    if (A3.inf > 0.5) {
      const raw = A3.inf * U.inf.atk * 0.14 * aAtkMul;
      if (b.garrisonHp > 0) {
        hitWall(3, 'inf', raw * 1.0 * (1 + 0.20 * (A3.atk3Frac || 0)), 1.0);
      } else {
        const hits = dealTargetedDamage(defLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.0 : (k === 'elite' ? 0.85 : (k === 'arc' || k === 'siege' ? 1.40 : (isDefBarb ? 0.55 : 0.65))), isDefBarb, state);
        pushHits(3, 'atk', 'inf', hits);
      }
    }
    if (D3.inf > 0.5) {
      const raw = D3.inf * U.inf.atk * 0.14 * dAtkMul;
      if (b.garrisonHp > 0) {
        if (A3.inf > 0.5 || A3.elite > 0.5) {
          const hits = dealTargetedDamage(atkLegions, raw * 0.30, ['inf', 'elite', 'cav'],
            k => k === 'inf' ? 1.0 : (k === 'elite' ? 0.85 : (isAtkBarb ? 0.55 : 0.65)), isAtkBarb, state);
          pushHits(3, 'def', 'inf', hits);
        }
      } else {
        const hits = dealTargetedDamage(atkLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.0 : (k === 'elite' ? 0.85 : (k === 'arc' || k === 'siege' ? 1.40 : (isAtkBarb ? 0.55 : 0.65))), isAtkBarb, state);
        pushHits(3, 'def', 'inf', hits);
      }
    }

    // Dual-Beat Elite (銳士) Beat 3: heavy assault melee & wall-scaling (1.30x vs wall)
    if (A3.elite > 0.5) {
      const raw = A3.elite * eliteAtk * 0.14 * aAtkMul * aBreaker;
      if (b.garrisonHp > 0) {
        hitWall(3, 'elite', raw * 1.30 * (1 + 0.20 * (A3.atk3Frac || 0)), 1.30);
      } else {
        const hits = dealTargetedDamage(defLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.20 : (k === 'elite' ? 1.0 : (k === 'arc' || k === 'siege' ? 1.45 : 0.90)), isDefBarb, state);
        pushHits(3, 'atk', 'elite', hits);
      }
    }
    if (D3.elite > 0.5) {
      const raw = D3.elite * defEliteAtk * 0.14 * dAtkMul * dBreaker;
      if (b.garrisonHp > 0) {
        if (A3.inf > 0.5 || A3.elite > 0.5) {
          const hits = dealTargetedDamage(atkLegions, raw * 0.35, ['inf', 'elite', 'cav'],
            k => k === 'inf' ? 1.20 : (k === 'elite' ? 1.0 : 0.90), isAtkBarb, state);
          pushHits(3, 'def', 'elite', hits);
        }
      } else {
        const hits = dealTargetedDamage(atkLegions, raw, ['inf', 'elite', 'arc', 'siege', 'cav'],
          k => k === 'inf' ? 1.20 : (k === 'elite' ? 1.0 : (k === 'arc' || k === 'siege' ? 1.45 : 0.90)), isAtkBarb, state);
        pushHits(3, 'def', 'elite', hits);
      }
    }

    const hasSiegeWall = events.some(e => e.srcUnit === 'siege' && e.isWall);
    const hasEliteCharge = events.some(e => e.beat === 3 && e.srcUnit === 'elite');
    const hasCavCharge = events.some(e => e.beat === 2);
    const hasBarbVolley = events.some(e => e.beat === 1 && e.srcUnit === 'cav');
    if (hasSiegeWall) b.phaseText = '輜械轟垣';
    else if (hasBarbVolley) b.phaseText = '胡騎游射';
    else if (hasEliteCharge) b.phaseText = '銳士破陣';
    else if (hasCavCharge) b.phaseText = '車陣突擊';
    else if (b.rounds % 2 === 1) b.phaseText = '矢石交鋒';
    else b.phaseText = '白刃肉搏';

    const endA = readComp(atkLegions);
    const endD = readComp(defLegions);
    const towerRemAfter = Math.max(0, b.garrisonHp - wallBaseMax);
    const roundRec = {
      round: b.rounds,
      ts: Date.now(),
      isAtkBarb,
      isDefBarb,
      events,
      atkRem: { inf: Math.round(endA.inf), arc: Math.round(endA.arc), cav: Math.round(endA.cav), siege: Math.round(endA.siege), elite: Math.round(endA.elite) },
      defRem: { inf: Math.round(endD.inf), arc: Math.round(endD.arc), cav: Math.round(endD.cav), siege: Math.round(endD.siege), elite: Math.round(endD.elite) },
      wallRem: Math.round(b.garrisonHp),
      wallMax: Math.round(b.maxGarrisonHp || 0),
      towerRem: Math.round(towerRemAfter),
      towerMax: Math.round(b.towerMax || 0)
    };
    b.lastRound = roundRec;
    b.history = b.history || [];
    b.history.push(roundRec);
    if (b.history.length > 18) b.history.shift();

    for (const l of [...atkLegions, ...defLegions]) {
      addLegionXp(state, l, 8, true, onEvent);
    }
  }

  function concludeBattle(state, node, b, attackerWon, atkLegions, onEvent) {
    const place = LGZ.getDisplayName(node);
    const atkName = getFactionName(state, b.atkId);
    const defName = getFactionName(state, b.defId);
    const involvesPlayer = (b.atkId === state.playerNationId || b.defId === state.playerNationId);

    if (attackerWon) {
      if (LGZ.Talents && LGZ.Talents.addRenown) {
        for (const al of (atkLegions || [])) {
          if (!al.disbanded && al.generalId) {
            const g = LGZ.Talents.getTalentById(state, al.generalId);
            if (g && g.alive) LGZ.Talents.addRenown(state, g, node.level > 0 ? 7 : 5);
          }
        }
      }
      if (node.level > 0 && node.ownerId === b.defId && node.ownerId !== b.atkId) {
        const oldOwnerId = node.ownerId;
        const lostRoyalSeat = (oldOwnerId >= 0 && state.nations[oldOwnerId]?.isSuzerain && node.royalSeat) ? node.royalSeat : null;
        if (lostRoyalSeat) {
          node.royalSeat = null;
          const rPen = lostRoyalSeat === 'jing' ? -20 : -15;
          const sName = lostRoyalSeat === 'jing' ? '王京' : '王畿陪都';
          if (LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('tragedy');
          if (LGZ.Diplomacy) LGZ.Diplomacy.adjustRitualLaw(state, rPen, onEvent, `${atkName}攻陷${sName}${place}，王綱墜地`);
          if (onEvent) {
            onEvent({
              title: `天下震動！${atkName}攻陷天子${sName}「${place}」，禮法重挫 ${rPen}！`,
              severity: 'urgent', nodeId: node.id, nationId: state.playerNationId, autoPause: true
            });
          }
        }
        const lostBldgs = b.siegeCollateral > 0 ? applySiegeCollateral(node, b.siegeCollateral) : 0;
        node.ownerId = b.atkId;
        for (const ml of state.legions) {
          if (ml.disbanded || ml.nodeId !== node.id) continue;
          if (oldOwnerId === -2 && ml.nationId === -2) {
            ml.disbanded = true; ml.troops = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
          } else if (ml.nationId === oldOwnerId && ml.mobilizeRem > 0) {
            const retPop = Math.round(totalTroops(ml.troops) * 0.5);
            if (retPop > 0 && oldOwnerId >= 0) returnPopulation(state, oldOwnerId, retPop);
            if (LGZ.Talents && ml.generalId) {
              const gen = LGZ.Talents.getTalentById(state, ml.generalId);
              if (gen) (LGZ.Talents.releaseToRetainer ? LGZ.Talents.releaseToRetainer(state, gen) : LGZ.Talents.releaseTalentToIdle(state, gen, node.id));
            }
            ml.generalId = null;
            ml.disbanded = true; ml.mobilizeRem = 0; ml.troops = { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 };
          }
        }
        if (b.atkId === state.playerNationId && LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('victory');
        node.task = null;
        node.queue = [];
        node.autoGov = false;
        node.pendingRaze = false;
        node.defenseVal = Math.max(30, Math.round(node.defenseVal * 0.6));

        if (LGZ.Talents) LGZ.Talents.onCityCaptured(state, node, oldOwnerId, b.atkId, onEvent);
        if (LGZ.Diplomacy && oldOwnerId >= 0) {
          const oldNat = state.nations[oldOwnerId];
          if (oldNat && oldNat.capitalId === node.id) {
            LGZ.Diplomacy.onCapitalCaptured(state, oldOwnerId, b.atkId, node, onEvent);
          } else if (state.nodes.filter(x => x.ownerId === oldOwnerId && x.level > 0).length === 0) {
            LGZ.Diplomacy.onNationEliminated(state, oldOwnerId, onEvent, b.atkId);
          }
        }

        if (b.atkId === state.playerNationId) {
          node.pendingRaze = true;
          if (onEvent) {
            onEvent({
              title: `攻克${place}！待決佔領、劫掠或屠城${lostBldgs > 0 ? `（砲火損毀${lostBldgs}處）` : ''}`,
              severity: 'urgent', nodeId: node.id, nationId: b.atkId, autoPause: true, kind: 'capture_city'
            });
          }
        } else {
          const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
          if (atkNat && atkNat.isBarbarian && atkNat.nomadic) {
            atkNat.nomadic = false;
            atkNat.capitalId = node.id;
            atkNat.settleExemptRem = 360 * (LGZ.DAY_SEC || (150 / 90));
            if (!node.buildings.some(x => x.type === 'barracks')) node.buildings.push({ type: 'barracks', level: 1 });
            if (LGZ.Talents) {
              if (atkNat.monarch && atkNat.monarch.talentId) {
                const mt = LGZ.Talents.getTalentById(state, atkNat.monarch.talentId);
                if (mt && mt.alive) mt.nodeId = node.id;
              }
              const ret = (state.talents || []).find(t => t.alive && t.nationId === atkNat.id && t.role === 'retainer');
              if (ret) {
                LGZ.Talents.assignGovernor(state, atkNat.id, node.id, ret.id);
              } else if (atkNat.monarch && atkNat.monarch.talentId) {
                const mt = LGZ.Talents.getTalentById(state, atkNat.monarch.talentId);
                if (mt && mt.alive) LGZ.Talents.assignGovernor(state, atkNat.id, node.id, mt.id);
              }
            }
            if (LGZ.Diplomacy) {
              LGZ.Diplomacy.initPairsForNation(state, atkNat.id);
              if (oldOwnerId >= 0 && state.nations[oldOwnerId] && !state.nations[oldOwnerId].eliminated) {
                const wp = LGZ.Diplomacy.getPair(state, atkNat.id, oldOwnerId);
                if (wp) { wp.atWar = true; wp.rel = -70; }
              }
            }
            if (onEvent) {
              onEvent({
                title: `塞外變局！「${atkNat.name}」攻克${place}並定都稱雄，自此入主中原、可通使議約！`,
                severity: 'important', nodeId: node.id, nationId: state.playerNationId
              });
            }
          } else if (atkNat && (atkNat.personality === 'raider' || ((atkNat.personality === 'hegemon' || atkNat.personality === 'opportunist') && atkNat.gold < 260 && Math.random() < 0.45))) {
            sackCity(state, node, b.atkId, null);
          }
          if (b.defId === state.playerNationId && onEvent) {
            onEvent({
              title: `${place}失守，落入${atkName}之手`,
              severity: 'urgent', nodeId: node.id, nationId: state.playerNationId, autoPause: true
            });
          } else if (onEvent) {
            onEvent({
              title: `${atkName}攻陷${defName}${place}`,
              severity: 'world', nodeId: node.id, nationId: b.atkId
            });
          }
        }
      } else if (involvesPlayer && onEvent) {
        onEvent({ title: `${place}野戰獲勝`, severity: 'important', nodeId: node.id, nationId: state.playerNationId });
      }
      for (const l of atkLegions) {
        if (l.skills && l.skills.atk >= 3) l.grain = Math.min(l.maxGrain, l.grain + 180);
        addLegionXp(state, l, 32, true, onEvent);
      }
    } else {
      for (const l of state.legions) {
        if (!l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.targetNodeId === null && l.nationId === b.defId && l.nodeId === node.id) addLegionXp(state, l, 28, true, onEvent);
        if (!l.disbanded && !l.exiled && (l.mobilizeRem || 0) <= 0 && l.targetNodeId === null && l.nationId === b.atkId && l.nodeId === node.id) addLegionXp(state, l, 10, true, onEvent);
      }
      if (involvesPlayer && onEvent) {
        onEvent({
          title: b.defId === state.playerNationId ? `${place}守城告捷` : `${place}攻勢受挫`,
          severity: 'important', nodeId: node.id, nationId: state.playerNationId
        });
      }
    }
    // 3-Way Battle Queue Fix (synchronous): check remaining opposing legions or hostile city
    if (!state.battles[node.id]) {
      const Dip = LGZ.Diplomacy;
      const present = state.legions.filter(l => !l.disbanded && !l.exiled && totalTroops(l.troops) > 0 && l.nodeId === node.id && l.targetNodeId === null && l.mobilizeRem <= 0);
      for (const l of present) {
        const opp = present.find(o => o.nationId !== l.nationId && (!Dip || Dip.isAtWar(state, l.nationId, o.nationId)));
        const hostileCity = node.level > 0 && node.ownerId !== l.nationId && node.ownerId !== -1 && (node.ownerId === -2 || !Dip || Dip.isAtWar(state, l.nationId, node.ownerId));
        if (opp || hostileCity) { startOrJoinBattle(state, node, l.nationId, onEvent); break; }
      }
    }
  }

  /* ==================== NOMADIC BARBARIAN INVASIONS ==================== */
  function spawnBarbarianInvasion(state, spawnNode, onEvent) {
    if (!spawnNode || !LGZ.pickUnusedBarbarianTribe) return null;
    const dir = LGZ.getBarbarianDirection ? LGZ.getBarbarianDirection(spawnNode, state.worldW, state.worldH) : 'north';
    const arch = (LGZ.BARBARIAN_ARCHETYPES && LGZ.BARBARIAN_ARCHETYPES[dir]) || null;
    const tribeName = LGZ.pickUnusedBarbarianTribe(state, Math.random, dir);
    const barbCount = state.nations.filter(n => n.isBarbarian).length;
    const bCol = LGZ.getBarbarianPalette ? LGZ.getBarbarianPalette(dir, barbCount) : LGZ.BARBARIAN_COLORS[barbCount % LGZ.BARBARIAN_COLORS.length];
    const newId = state.nations.length;
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const curAbsYear = (state.baseYear || 400) + Math.floor(Math.floor((state.elapsedSec || 0) / daySec) / 360);
    const isFemale = Math.random() < 0.05;
    const khanName = LGZ.generateBarbarianName ? LGZ.generateBarbarianName(state, Math.random, isFemale ? 'F' : 'M') : `${tribeName[0]}烈`;
    const khanSeed = Math.floor(Math.random() * 899999 + 100000);
    const rulerTitle = (arch && arch.rulerTitle) || (LGZ.getBarbarianRulerTitle ? LGZ.getBarbarianRulerTitle(tribeName) : '大酋');

    const nat = {
      id: newId, char: tribeName[0], name: tribeName, color: bCol,
      isPlayer: false, isSuzerain: false, isBarbarian: true, culture: 'nomad', barbDir: dir,
      nomadic: true, settleExemptRem: 0, roleLabel: (arch && arch.label) || '塞外蠻族',
      personality: 'raider', reputation: 35, isLucky: false, eliminated: false,
      gold: 380, grain: 850, grainCap: 1800, capitalId: spawnNode.id, aiTimer: 4,
      monarch: { title: rulerTitle, name: khanName, clan: tribeName[0], seed: khanSeed, gender: isFemale ? 'F' : 'M', reignStartYear: curAbsYear, culture: 'nomad' }
    };
    state.nations.push(nat);

    if (LGZ.Talents) {
      const kt = LGZ.Talents.createTalent(state, {
        name: khanName, seed: khanSeed, gender: isFemale ? 'F' : 'M', culture: 'nomad', nationId: newId,
        nodeId: spawnNode.id, homeNodeId: spawnNode.id, role: 'monarch', roleTargetId: spawnNode.id, locked: true
      });
      nat.monarch.talentId = kt.id;
      if (Math.random() < 0.65) LGZ.Talents.assignRandomHobby(state, kt, Math.random, false);
      const ret = LGZ.Talents.createTalent(state, {
        culture: 'nomad', nationId: newId, nodeId: spawnNode.id, homeNodeId: spawnNode.id, role: 'retainer', nameRole: 'gov'
      });
      if (Math.random() < 0.5) LGZ.Talents.assignRandomHobby(state, ret, Math.random, false);
    }
    if (LGZ.Diplomacy && LGZ.Diplomacy.initPairsForNation) {
      LGZ.Diplomacy.initPairsForNation(state, newId);
    }
    if (LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('barbarian');

    const rit = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    const legCount = rit <= 20 ? 3 : (rit <= 38 ? 2 : (Math.random() < 0.45 ? 2 : 1));
    const legNames = [`${tribeName}${rulerTitle}王帳`, `${tribeName}先鋒部眾`, `${tribeName}精銳主力`];
    const getDirComp = (isGrand) => {
      if (dir === 'west') return isGrand ? { inf: 500, arc: 500, cav: 500, siege: 0, elite: 0 } : { inf: 250, arc: 250, cav: 500, siege: 0, elite: 0 };
      if (dir === 'south') return isGrand ? { inf: 500, arc: 500, cav: 0, siege: 0, elite: 500 } : { inf: 500, arc: 250, cav: 0, siege: 0, elite: 250 };
      if (dir === 'east') return isGrand ? { inf: 500, arc: 500, cav: 250, siege: 250, elite: 0 } : { inf: 500, arc: 250, cav: 0, siege: 250, elite: 0 };
      return isGrand ? { inf: 500, arc: 0, cav: 750, siege: 250, elite: 0 } : { inf: 250, arc: 0, cav: 750, siege: 0, elite: 0 };
    };
    for (let i = 0; i < legCount; i++) {
      const isGrand = (i === 0 && (rit <= 35 || legCount >= 2));
      const comp = getDirComp(isGrand);
      const legSize = totalTroops(comp);
      const maxG = getLegionMaxGrain(comp);
      const leg = {
        id: nextLegionId++, nationId: newId, name: isGrand ? legNames[0] : (legNames[i] || `${tribeName}部眾`),
        level: 1, trait: LGZ.LEGION_TRAITS[2], disbanded: false, isMinor: false, exiled: false,
        nodeId: spawnNode.id, targetNodeId: null, path: [], edgeIdx: -1, marchT: 0, marchDir: 1,
        retreating: false, mobilizeRem: 0, mobilizeDur: 0,
        maxTroops: legSize, targetComp: { ...comp }, troops: { ...comp },
        unitXp: { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 }, skills: { def: 0, atk: 1, log: 0 }, skillPoints: 0, xp: 0,
        generalId: null, grain: maxG, maxGrain: maxG
      };
      state.legions.push(leg);
      if (LGZ.Talents) {
        const g = LGZ.Talents.createTalent(state, {
          culture: 'nomad', nationId: newId, nodeId: spawnNode.id, homeNodeId: spawnNode.id, role: 'idle', nameRole: 'general'
        });
        if (Math.random() < 0.6) LGZ.Talents.assignRandomHobby(state, g, Math.random, false);
        LGZ.Talents.assignGeneral(state, newId, leg, g.id);
      }
    }

    const dirVerb = dir === 'south' ? '北上叩關' : (dir === 'west' ? '東進叩關' : (dir === 'east' ? '西犯邊陲' : '叩關南下'));
    if (onEvent) {
      onEvent({
        title: `邊關急報！「${tribeName}」${rulerTitle} ${khanName} 率 ${legCount} 支部眾自${spawnNode.baseName}${dirVerb}！`,
        severity: 'important', nodeId: spawnNode.id, nationId: state.playerNationId
      });
    }
    return nat;
  }

  function tickBarbarianInvasions(state, dt, onEvent) {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const curDay = Math.floor((state.elapsedSec || 0) / daySec);
    const rit = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    if (state.nextBarbarianDay === undefined) state.nextBarbarianDay = rit >= 72 ? 360 : 210;
    if (curDay < state.nextBarbarianDay) return;
    state.nextBarbarianDay = curDay + 90;

    // High Ritual Law (禮樂興盛 >= 72) deters random frontier invasions
    if (rit >= 72) return;
    const maxBarbs = rit < 35 ? 3 : (rit < 55 ? 2 : 1);
    const activeBarbs = state.nations.filter(n => n.isBarbarian && !n.eliminated).length;
    if (activeBarbs >= maxBarbs) return;

    let prob;
    if (rit >= 55) prob = 0.03 + ((72 - rit) / 17) * 0.05;        // 3% ~ 8%
    else if (rit >= 35) prob = 0.10 + ((55 - rit) / 20) * 0.14;   // 10% ~ 24%
    else prob = Math.min(0.52, 0.28 + ((35 - rit) / 35) * 0.24);  // 28% ~ 52%
    if (Math.random() >= prob) return;

    const cx = state.worldW * 0.5, cy = state.worldH * 0.5;
    const wilds = state.nodes.filter(n => n.level < 0 && !state.battles[n.id]);
    let pool = wilds.length ? wilds : state.nodes.filter(n => n.ownerId === -2 && !state.battles[n.id]);
    if (!pool.length) {
      pool = state.nodes.filter(n => n.level > 0 && !state.battles[n.id] && !(state.nations[n.ownerId] && (state.nations[n.ownerId].isSuzerain || state.nations[n.ownerId].capitalId === n.id)));
    }
    if (!pool.length) return;
    pool.sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy));
    const edgePick = pool[Math.floor(Math.random() * Math.min(5, pool.length))];
    spawnBarbarianInvasion(state, edgePick, onEvent);
    // Mandatory post-spawn cooldown so invasions never chain back-to-back
    state.nextBarbarianDay = curDay + (rit < 35 ? 180 : 300);
  }

  /* ==================== AI OFFICER AUTO-FILL (RESPECTS NO-OFFICER LOCKS) ==================== */
  function ensureAiOfficers(state, nat, eco, myLegions) {
    if (!LGZ.Talents) return;
    // 1. Ensure every active legion has an alive general
    for (const l of myLegions) {
      const gen = l.generalId ? LGZ.Talents.getTalentById(state, l.generalId) : null;
      if (gen && gen.alive) continue;
      let pick = LGZ.Talents.autoPickBestIdle(state, nat.id, 'general', l.nodeId);
      if (!pick && nat.gold >= 60 && LGZ.Talents.promoteCommoner) {
        const prom = LGZ.Talents.promoteCommoner(state, nat.id, null, 'general');
        if (prom && prom.talent) pick = prom.talent;
      }
      if (!pick && nat.monarch && nat.monarch.talentId) {
        const mt = LGZ.Talents.getTalentById(state, nat.monarch.talentId);
        if (mt && mt.alive && !mt.commandLegionId) pick = mt;
      }
      if (pick) LGZ.Talents.assignGeneral(state, nat.id, l, pick.id);
    }
    // 2. Ensure outer cities have an alive governor (capital is exempt)
    for (const c of eco.myCities) {
      if (c.id === nat.capitalId) continue;
      const gov = c.governorId ? LGZ.Talents.getTalentById(state, c.governorId) : null;
      if (gov && gov.alive) continue;
      let pick = LGZ.Talents.autoPickBestIdle(state, nat.id, 'governor', c.id);
      if (!pick && nat.gold >= 90 && LGZ.Talents.promoteCommoner) {
        const prom = LGZ.Talents.promoteCommoner(state, nat.id, null, 'civil');
        if (prom && prom.talent) pick = prom.talent;
      }
      if (pick) LGZ.Talents.assignGovernor(state, nat.id, c.id, pick.id);
    }
  }

  /* ==================== PERSONALITY & DIFFICULTY-AWARE AI ==================== */
  function tickAI(state, dt, onEvent, cfg) {
    const diff = LGZ.AI_DIFFICULTIES[(cfg && cfg.aiDifficulty) || 'standard'] || LGZ.AI_DIFFICULTIES.standard;
    const Dip = LGZ.Diplomacy;
    tickBarbarianInvasions(state, dt, onEvent);

    for (const nat of state.nations) {
      if (nat.isPlayer || nat.eliminated) continue;
      nat.aiTimer = (nat.aiTimer || 8) - dt;
      if (nat.aiTimer > 0) continue;
      nat.aiTimer = (nat.isSuzerain ? 28 : (nat.nomadic ? 8 : (12 + (nat.id * 3) % 7))) * diff.tickMul;

      const pers = LGZ.normalizePersonality ? LGZ.normalizePersonality(nat.personality) : (nat.personality || 'virtuous');
      const eco = LGZ.Economy.computeNationEconomy(state, nat.id);
      const myLegions = state.legions.filter(l => !l.disbanded && l.nationId === nat.id);

      // Unsettled Nomadic Barbarian AI: group up for decisive city raids (respecting retreat cooldown), or settle wilds!
      if (nat.nomadic) {
        if (!myLegions.length) {
          if (Dip) Dip.onNationEliminated(state, nat.id, onEvent);
          continue;
        }
        ensureAiOfficers(state, nat, eco, myLegions);
        const daySecN = LGZ.DAY_SEC || (150 / 90);
        const curDayN = Math.floor((state.elapsedSec || 0) / daySecN);
        nat.nomadSec = (nat.nomadSec || 0) + (nat.aiTimer || 8);
        const readyToSettleWild = nat.nomadSec >= 120 * daySecN;
        const nomadOrdered = new Set();
        for (const l of myLegions) {
          if (l.grain < l.maxGrain * 0.6) l.grain = Math.min(l.maxGrain, l.grain + 120);
          if (nomadOrdered.has(l.id) || l.targetNodeId !== null || state.battles[l.nodeId]) continue;
          const curNode = state.nodes[l.nodeId];
          if (curNode.level < 0 && curNode.task && curNode.task.kind === 'reclaim' && curNode.task.byNationId === nat.id) {
            continue;
          }
          if (curNode.level < 0 && !curNode.task && (readyToSettleWild || totalTroops(l.troops) < 700)) {
            const wMeta = LGZ.LEVEL_META && LGZ.LEVEL_META[String(curNode.level)];
            const dur = Math.max(12, Math.round(((wMeta && wMeta.clearTime) || 45) * 0.6));
            curNode.task = { kind: 'reclaim', byNationId: nat.id, elapsed: 0, duration: dur };
            continue;
          }
          const nGroup = myLegions.filter(o => !nomadOrdered.has(o.id) && o.nodeId === l.nodeId && o.targetNodeId === null && !state.battles[o.nodeId]);
          const stackedPow = nGroup.reduce((s, o) => s + getLegionCombatPower(state, o), 0);
          const cityCands = state.nodes.filter(x => x.level > 0 && x.ownerId !== nat.id);
          cityCands.sort((a, b) => Math.hypot(a.x - curNode.x, a.y - curNode.y) - Math.hypot(b.x - curNode.x, b.y - curNode.y));
          let bestCandId = null;
          let bestCandScore = -Infinity;
          for (const cand of cityCands.slice(0, 8)) {
            const pth = findNodePath(state, l.nodeId, cand.id, nat.id, false);
            if (!pth || !pth.length || pth.length > 5) continue;
            const defArmy = state.legions
              .filter(o => !o.disbanded && !o.exiled && o.nodeId === cand.id && o.targetNodeId === null)
              .reduce((s, o) => s + getLegionCombatPower(state, o), 0);
            const effDef = defArmy + getCityGarrisonPower(cand, state) * 0.75;
            const avoided = !!(nat.retreatAvoid && nat.retreatAvoid[cand.id] > curDayN);
            if (avoided && stackedPow < effDef * 1.45) continue;
            if (stackedPow >= effDef * 0.90) {
              const sc = (cand.ownerId === -2 ? 120 : 80) + (stackedPow - effDef) * 0.35 - pth.length * 90;
              if (sc > bestCandScore) { bestCandScore = sc; bestCandId = cand.id; }
            }
          }
          let ordered = false;
          if (bestCandId !== null && orderGroupMarchPath(state, nGroup, bestCandId) > 0) {
            for (const o of nGroup) nomadOrdered.add(o.id);
            ordered = true;
          }
          if (!ordered && (readyToSettleWild || nat.nomadSec >= 45 * daySecN)) {
            if (curNode.level < 0 && !curNode.task) {
              const wMeta = LGZ.LEVEL_META && LGZ.LEVEL_META[String(curNode.level)];
              const dur = Math.max(12, Math.round(((wMeta && wMeta.clearTime) || 45) * 0.6));
              curNode.task = { kind: 'reclaim', byNationId: nat.id, elapsed: 0, duration: dur };
              continue;
            }
            const wildCands = state.nodes.filter(x => x.level < 0 && !x.task && !state.battles[x.id]);
            wildCands.sort((a, b) => {
              const sa = (a.level === -1 ? 200 : 0) + (a.neighbors.length * 35) - Math.hypot(a.x - curNode.x, a.y - curNode.y) * 0.4;
              const sb = (b.level === -1 ? 200 : 0) + (b.neighbors.length * 35) - Math.hypot(b.x - curNode.x, b.y - curNode.y) * 0.4;
              return sb - sa;
            });
            for (const wc of wildCands.slice(0, 5)) {
              const pth = findNodePath(state, l.nodeId, wc.id, nat.id, false);
              if (pth && pth.length && pth.length <= 4) {
                if (orderMarchPath(state, l, wc.id, false)) { nomadOrdered.add(l.id); break; }
              }
            }
          }
        }
        continue;
      }

      if (!eco.myCities.length) {
        if (Dip) Dip.onNationEliminated(state, nat.id, onEvent);
        continue;
      }

      ensureAiOfficers(state, nat, eco, myLegions);

      const monthSec = LGZ.MONTH_SEC || 50;
      const upkeepPerMin = myLegions.reduce((s, l) => s + getLegionUpkeepPerSec(l, state) * monthSec, 0);
      const netGrainPerMin = eco.grainPerMonth - upkeepPerMin;
      const { safePool } = getAvailableDraftPop(state, nat.id);

      // Emergency Bankruptcy / Starvation Stabilizer (including Suzerain Royal Guard downsizing at Ritual <= 30)
      const suzStarve = nat.isSuzerain && nat.grain < 240 && netGrainPerMin < -50;
      if (suzStarve || (nat.grain < 45 && netGrainPerMin < -10) || (nat.gold < 25 && eco.goldPerMin < 15)) {
        if (myLegions.length > 1) {
          const idle = myLegions.filter(l => l.targetNodeId === null && !state.battles[l.nodeId]);
          if (idle.length) {
            idle.sort((a, b) => totalTroops(a.troops) - totalTroops(b.troops));
            disbandLegion(state, idle[0]);
            continue;
          }
        }
      }

      // 1. Macro-Economic Building (4-Color 2+1 Capstones), City Promotion & Pass Conversion
      const cap = getLegionCap(state, nat.id);
      const grainCritical = (eco.farmEff < 0.85 || nat.grain < upkeepPerMin * 2.0 || netGrainPerMin < 15);
      const totalArmyTroops = myLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
      const wantArmyFloor = (pers === 'hegemon' || pers === 'raider' || pers === 'opportunist') ? 1000 : 750;
      const needsMilitaryBuild = !nat.isSuzerain && !grainCritical && (myLegions.length < Math.min(2, cap) || totalArmyTroops < wantArmyFloor) && safePool >= R.stepSize + 120;
      const bldgGoldFloor = needsMilitaryBuild ? 280 : 135;
      for (const c of eco.myCities) {
        if (c.task || state.battles[c.id]) continue;
        const bChk = LGZ.Economy.canCityBuild ? LGZ.Economy.canCityBuild(state, c, nat.id, 'build') : { ok: nat.gold >= 0 };
        if (!bChk.ok) continue;
        const meta = c.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(c.level)];

        // Promote City if eligible
        if (!c.isPass && meta.upReq && c.pop >= meta.upReq && nat.gold >= meta.upCost + 90) {
          const bordersOther = c.neighbors.some(nbId => state.nodes[nbId].ownerId !== nat.id && state.nodes[nbId].level > 0);
          if (c.id !== nat.capitalId && c.level === 1 && (pers === 'guardian' || c.isMountainGap) && bordersOther && !c.isFamous && nat.gold >= 310) {
            nat.gold -= 220;
            c.task = { kind: 'promote_pass', elapsed: 0, duration: 60 };
          } else {
            nat.gold -= meta.upCost;
            c.task = { kind: 'promote_city', targetLevel: c.level + 1, elapsed: 0, duration: meta.upTime };
          }
          break;
        }

        // Build or Upgrade facilities (respecting 2+1 prerequisites & gold+grain costs)
        if (nat.gold >= bldgGoldFloor) {
          let pref = ['farm', 'granary', 'irrigation', 'market', 'housing', 'posthouse', 'barracks', 'defense', 'armory', 'academy', 'embassy', 'temple'];
          if (grainCritical) pref = ['farm', 'housing', 'granary', 'irrigation', 'market'];
          else if (pers === 'virtuous') pref = ['farm', 'granary', 'irrigation', 'housing', 'market', 'academy', 'embassy', 'temple', 'posthouse', 'defense', 'barracks', 'armory'];
          else if (pers === 'guardian') pref = ['defense', 'granary', 'farm', 'barracks', 'armory', 'irrigation', 'housing', 'market', 'embassy', 'academy', 'temple', 'posthouse'];
          else if (pers === 'hegemon' || pers === 'raider') pref = ['barracks', 'defense', 'armory', 'farm', 'market', 'housing', 'posthouse', 'granary', 'irrigation', 'academy', 'embassy', 'temple'];
          else if (pers === 'opportunist') pref = ['market', 'housing', 'posthouse', 'embassy', 'farm', 'barracks', 'defense', 'armory', 'academy', 'granary', 'irrigation', 'temple'];

          const totalSlots = meta.slots + (c.id === nat.capitalId ? 1 : 0);
          if (c.buildings.length < totalSlots) {
            const pick = pref.find(t => {
              const bm = LGZ.BUILDINGS[t];
              if (!bm) return false;
              if (c.buildings.some(b => b.type === t)) return false;
              if (c.isPass && bm.maxPass <= 0) return false;
              if (bm.capitalOnly && c.id !== nat.capitalId) return false;
              if (LGZ.Economy.getMissingPrereqs && LGZ.Economy.getMissingPrereqs(c, t).length > 0) return false;
              return true;
            });
            if (pick) {
              const gCost = LGZ.Economy.getBuildingCost(pick, 1);
              const fCost = LGZ.Economy.getTaskGrainCost ? LGZ.Economy.getTaskGrainCost(gCost) : 0;
              if (nat.gold >= gCost + 60 && nat.grain >= fCost + 60) {
                nat.gold -= gCost;
                nat.grain -= fCost;
                c.task = { kind: 'build', buildingType: pick, cost: gCost, grainCost: fCost, elapsed: 0, duration: LGZ.Economy.getBuildingTime(pick, 1) };
                break;
              }
            }
          } else {
            const upIdx = c.buildings.findIndex(b => {
              const bm = LGZ.BUILDINGS[b.type];
              if (!bm) return false;
              if (LGZ.Economy.getMissingPrereqs && LGZ.Economy.getMissingPrereqs(c, b.type).length > 0) return false;
              const maxL = c.isPass ? bm.maxPass : Math.min(bm.maxCity, c.level);
              return b.level < maxL && (grainCritical ? ['farm', 'housing', 'granary', 'irrigation'].includes(b.type) : true);
            });
            if (upIdx >= 0) {
              const b = c.buildings[upIdx];
              const gCost = LGZ.Economy.getBuildingCost(b.type, b.level + 1);
              const fCost = LGZ.Economy.getTaskGrainCost ? LGZ.Economy.getTaskGrainCost(gCost) : 0;
              if (nat.gold >= gCost + 80 && nat.grain >= fCost + 80) {
                nat.gold -= gCost;
                nat.grain -= fCost;
                c.task = { kind: 'upgrade_bldg', buildingType: b.type, slotIdx: upIdx, cost: gCost, grainCost: fCost, elapsed: 0, duration: LGZ.Economy.getBuildingTime(b.type, b.level + 1) };
                break;
              }
            }
          }
        }
      }

      // 2. Recruitment, Recall & Expansion (respects Armory unlocks, bailout recovery & grain alerts)
      const econHealthy = !grainCritical && nat.gold >= 180 && netGrainPerMin >= 5 && !((nat.aiRecoveryRem || 0) > 0) && (!nat.grainStatus || nat.grainStatus === 'ok');
      const hasCav = isUnitUnlocked(state, nat.id, 'cav');
      const hasElite = isUnitUnlocked(state, nat.id, 'elite');
      if (econHealthy && myLegions.length < cap) {
        const disbanded = state.legions.find(l => l.disbanded && l.nationId === nat.id && !l.isMinor);
        const spawnCity = eco.myCities.find(c => !state.battles[c.id] && getRecruitSpeedMul(state, nat.id, c) > 0);
        if (spawnCity) {
          if (disbanded && safePool >= totalTroops(disbanded.targetComp) + 120) {
            recallLegion(state, disbanded, spawnCity.id, onEvent, null);
          } else if (safePool >= R.minSize + 120) {
            let initCamps = { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 };
            if (nat.isBarbarian) {
              if (nat.barbDir === 'south' && hasElite) initCamps = { inf: 1, arc: 0, cav: 0, siege: 0, elite: 1 };
              else if (nat.barbDir === 'east') initCamps = { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 };
              else if (hasCav) initCamps = { inf: 0, arc: 1, cav: 1, siege: 0, elite: 0 };
            } else if (pers === 'hegemon' && hasCav) {
              initCamps = { inf: 1, arc: 0, cav: 1, siege: 0, elite: 0 };
            } else if (pers === 'guardian') {
              initCamps = { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 };
            }
            createLegion(state, nat.id, spawnCity.id, initCamps, '', onEvent, null);
          }
        }
      } else if (econHealthy && safePool >= R.stepSize + 120 && nat.gold >= 200) {
        const maxDesired = pers === 'hegemon' ? 1750 : (diff.canGroup ? 1500 : 1250);
        const expandable = myLegions.find(l =>
          l.mobilizeRem <= 0 && l.targetNodeId === null && l.maxTroops < maxDesired &&
          state.nodes[l.nodeId].ownerId === nat.id && !state.battles[l.nodeId]
        );
        if (expandable) {
          const tc = expandable.targetComp;
          let addUnit = 'inf';
          if (nat.isBarbarian) {
            if (hasCav && (tc.cav || 0) < R.stepSize * (nat.barbDir === 'north' ? 2 : 1)) addUnit = 'cav';
            else if (hasElite && nat.barbDir === 'south' && (tc.elite || 0) < R.stepSize * 2) addUnit = 'elite';
            else if ((tc.arc || 0) < R.stepSize) addUnit = 'arc';
            else if (nat.barbDir === 'east' && (tc.siege || 0) < R.stepSize && expandable.maxTroops >= 750) addUnit = 'siege';
            else addUnit = ((tc.inf || 0) <= (tc.cav || 0)) ? 'inf' : 'arc';
          } else if (pers === 'hegemon') {
            if (hasCav && (tc.cav || 0) < R.stepSize * 2 && expandable.maxTroops >= 750) addUnit = 'cav';
            else if ((tc.siege || 0) < R.stepSize && expandable.maxTroops >= 750) addUnit = 'siege';
            else if (hasElite && (tc.elite || 0) < R.stepSize && expandable.maxTroops >= 1000) addUnit = 'elite';
            else if ((tc.inf || 0) < expandable.maxTroops * 0.4) addUnit = 'inf';
            else addUnit = 'arc';
          } else if (pers === 'guardian') {
            if ((tc.inf || 0) < expandable.maxTroops * 0.45) addUnit = 'inf';
            else if ((tc.arc || 0) < R.stepSize * 2) addUnit = 'arc';
            else if (hasElite && (tc.elite || 0) < R.stepSize && expandable.maxTroops >= 750) addUnit = 'elite';
            else if (hasCav && (tc.cav || 0) < R.stepSize) addUnit = 'cav';
            else addUnit = 'inf';
          } else if (pers === 'opportunist') {
            if (hasCav && (tc.cav || 0) < R.stepSize) addUnit = 'cav';
            else if ((tc.siege || 0) < R.stepSize && expandable.maxTroops >= 750) addUnit = 'siege';
            else if ((tc.arc || 0) < R.stepSize) addUnit = 'arc';
            else if (hasElite && (tc.elite || 0) < R.stepSize && expandable.maxTroops >= 1000) addUnit = 'elite';
            else addUnit = 'inf';
          } else {
            if (hasElite && (tc.elite || 0) < R.stepSize && expandable.maxTroops >= 750) addUnit = 'elite';
            else if ((tc.inf || 0) < expandable.maxTroops * 0.4) addUnit = 'inf';
            else if ((tc.arc || 0) < R.stepSize) addUnit = 'arc';
            else if (hasCav && (tc.cav || 0) < R.stepSize) addUnit = 'cav';
            else if ((tc.siege || 0) < R.stepSize && expandable.maxTroops >= 1000) addUnit = 'siege';
            else addUnit = ((tc.inf || 0) <= (tc.arc || 0)) ? 'inf' : 'arc';
          }
          expandLegion(state, expandable, addUnit, onEvent, null);
        }
      }

      // 3. Diplomatic AI (Envoys, Trade/Spy, Alliances, Truces, Wars)
      if (Dip && !nat.nomadic) {
        // Suzerain sits at the royal capital receiving tribute/summits — does not dispatch outbound trade/spy envoys or seek equal alliances
        if (!nat.isSuzerain) {
          const usedEnvoys = state.envoys.filter(e => e.nationId === nat.id).length;
          const envCap = Dip.getEnvoyCap(state, nat.id);
          if (usedEnvoys < envCap) {
            const others = state.nations.filter(o => o.id !== nat.id && !o.eliminated && !o.nomadic && !Dip.isAtWar(state, nat.id, o.id) && !Dip.getActiveEnvoyTo(state, nat.id, o.id));
            if (others.length) {
              const pick = others[Math.floor(Math.random() * others.length)];
              const mission = pers === 'opportunist' ? 'spy' : (pers === 'hegemon' && Math.random() < 0.5 ? 'spy' : 'trade');
              Dip.dispatchEnvoy(state, nat.id, pick.id, mission, null);
            }
          }

          // Check stationed envoys for Alliance or Truce (NEVER force player without consent!)
          for (const ev of state.envoys.filter(e => e.nationId === nat.id && e.state === 'stationed')) {
            const targetId = ev.targetNationId;
            const targNat = state.nations[targetId];
            if (!targNat || targNat.eliminated) continue;
            const pair = Dip.getPair(state, nat.id, targetId);
            if ((pers === 'guardian' || pers === 'virtuous') && !targNat.isSuzerain && !Dip.areAllied(state, nat.id, targetId) && !Dip.isAtWar(state, nat.id, targetId)) {
              const alFrom = Dip.getAlliance(state, nat.id);
              const alTo = Dip.getAlliance(state, targetId);
              const canMergeAl = !(alFrom && alTo && alFrom.id !== alTo.id) &&
                (!alFrom || alFrom.members.length < 3) &&
                (!alTo || alTo.members.length < 3);
              if (canMergeAl && targetId === state.playerNationId) {
                if (pair && pair.rel >= 18 && (pair.propCool || 0) <= 0 && Math.random() < 0.18) {
                  pair.propCool = 260;
                  if (onEvent) onEvent({ title: `${nat.name}遣使求盟，願與我方結為同盟`, severity: 'important', nodeId: nat.capitalId, nationId: state.playerNationId, kind: 'ai_proposal', fromNationId: nat.id, treatyKind: 'alliance' });
                }
              } else if (canMergeAl) {
                const evalAl = Dip.evaluateTreaty(state, nat.id, targetId, 'alliance');
                if (evalAl.accepted && Math.random() < 0.30) Dip.executeTreaty(state, nat.id, targetId, 'alliance', 0, onEvent);
              }
            }
            if (Dip.isAtWar(state, nat.id, targetId)) {
              const myPower = myLegions.reduce((s, l) => s + totalTroops(l.troops), 0);
              if (myPower < 400 || eco.myCities.length <= 1) {
                if (targetId === state.playerNationId) {
                  if (pair && (pair.propCool || 0) <= 0) {
                    pair.propCool = 200;
                    if (onEvent) onEvent({ title: `${nat.name}遣使請和，願與我方停戰 180 日`, severity: 'important', nodeId: nat.capitalId, nationId: state.playerNationId, kind: 'ai_proposal', fromNationId: nat.id, treatyKind: 'truce' });
                  }
                } else {
                  const evalTr = Dip.evaluateTreaty(state, nat.id, targetId, 'truce');
                  if (evalTr.accepted) Dip.executeTreaty(state, nat.id, targetId, 'truce', 0, onEvent);
                }
              }
            }
          }
        }

        // Active Opportunistic War Declaration
        const activeWarsNow = state.nations.filter(o => o.id !== nat.id && !o.eliminated && Dip.isAtWar(state, nat.id, o.id)).length;
        if (!nat.isSuzerain && activeWarsNow === 0 && myLegions.length >= 1) {
          const readySum = myLegions.filter(l => l.mobilizeRem <= 0 && !state.battles[l.nodeId]).reduce((s, l) => s + getLegionCombatPower(state, l), 0);
          const warProb = (pers === 'hegemon' || pers === 'raider') ? 0.34 : (pers === 'opportunist' ? 0.25 : (pers === 'guardian' ? 0.05 : 0.10));
          const minReady = (pers === 'hegemon' || pers === 'raider' || pers === 'opportunist') ? 600 : 750;
          if (readySum >= minReady && Math.random() < warProb) {
            for (const c of eco.myCities) {
              const nbMajor = c.neighbors.map(id => state.nodes[id]).find(nb => nb.ownerId >= 0 && nb.ownerId !== nat.id && !Dip.areAllied(state, nat.id, nb.ownerId));
              if (nbMajor) {
                const targId = nbMajor.ownerId;
                const p = Dip.getPair(state, nat.id, targId);
                const enemyPow = state.legions.filter(o => !o.disbanded && o.nationId === targId).reduce((s, o) => s + getLegionCombatPower(state, o), 0);
                if (p && p.truceRem <= 0 && readySum >= enemyPow * 0.88 && Dip.canDeclareWar(state, nat.id, targId).ok) {
                  Dip.declareWar(state, nat.id, targId, onEvent);
                  break;
                }
              }
            }
          }
        }
      }

      // 4. Active 4-Step Strategic Military Movement (Defend Besieged -> Garrison Key Cities -> War Enemies -> Minor/Wild)
      const besiegedFriend = eco.myCities.find(c => state.battles[c.id]);
      const maxGroup = diff.maxGroup || (diff.canGroup ? 2 : 1);
      const orderedThisTick = new Set();
      const daySecS = LGZ.DAY_SEC || (150 / 90);
      const curDayS = Math.floor((state.elapsedSec || 0) / daySecS);
      const activeWarsCount = Dip ? state.nations.filter(o => o.id !== nat.id && !o.eliminated && Dip.isAtWar(state, nat.id, o.id)).length : 0;

      // AI Garrison Awareness: reserve garrison only when owning >= 3 legions, or >= 2 legions while actively at war
      // (when at peace with 2 legions, allow both to group and expand against neutral city-states)
      const garrisonReserveIds = new Set();
      if (!nat.nomadic && eco.myCities.length >= 1 && (myLegions.length >= 3 || (activeWarsCount > 0 && myLegions.length >= 2))) {
        const wantGuard = Math.max(1, Math.floor(myLegions.length * 0.30));
        const keyCities = [...eco.myCities].sort((a, b) => {
          const sa = (a.id === nat.capitalId ? 500 : 0) + (a.isPass ? 250 : 0) + (a.isFamous ? 120 : 0) + a.level * 40;
          const sb = (b.id === nat.capitalId ? 500 : 0) + (b.isPass ? 250 : 0) + (b.isFamous ? 120 : 0) + b.level * 40;
          return sb - sa;
        });
        const guardPool = [...myLegions].filter(x => !x.exiled && x.mobilizeRem <= 0 && x.targetNodeId === null && !state.battles[x.nodeId]);
        for (const kc of keyCities) {
          if (garrisonReserveIds.size >= wantGuard) break;
          const local = guardPool.find(x => x.nodeId === kc.id && !garrisonReserveIds.has(x.id));
          if (local) { garrisonReserveIds.add(local.id); continue; }
          const avail = guardPool.find(x => !garrisonReserveIds.has(x.id));
          if (avail && orderMarchPath(state, avail, kc.id, false)) {
            garrisonReserveIds.add(avail.id);
            orderedThisTick.add(avail.id);
          }
        }
      }

      for (const l of myLegions) {
        if (orderedThisTick.has(l.id) || l.exiled || l.mobilizeRem > 0 || l.targetNodeId !== null || state.battles[l.nodeId]) continue;
        const curTot = totalTroops(l.troops);
        const curNode = state.nodes[l.nodeId];

        // Step A: Defend besieged friendly city first
        if (besiegedFriend && besiegedFriend.id !== l.nodeId && curTot >= 300) {
          if (orderMarchPath(state, l, besiegedFriend.id, false)) { orderedThisTick.add(l.id); continue; }
        }

        // Hold key stronghold if designated as garrison reserve
        if (garrisonReserveIds.has(l.id)) continue;

        // Step B: Return to nearest friendly city if low grain or badly battered
        if (l.grain < l.maxGrain * 0.42 || curTot < l.maxTroops * 0.55) {
          if (curNode.ownerId !== nat.id && eco.myCities.length) {
            let nearestCity = eco.myCities[0];
            let bestDist = Infinity;
            for (const fc of eco.myCities) {
              const d = Math.hypot(fc.x - curNode.x, fc.y - curNode.y);
              if (d < bestDist) { bestDist = d; nearestCity = fc; }
            }
            orderMarchPath(state, l, nearestCity.id, false);
            orderedThisTick.add(l.id);
          }
          continue;
        }

        const groupList = diff.canGroup
          ? myLegions.filter(o => !o.exiled && !orderedThisTick.has(o.id) && !garrisonReserveIds.has(o.id) && o.nodeId === l.nodeId && o.targetNodeId === null && o.mobilizeRem <= 0 && !state.battles[o.nodeId]).slice(0, maxGroup)
          : [l];
        const stackedPower = groupList.reduce((s, o) => s + getLegionCombatPower(state, o), 0);

        // Step C: Scan up to 3 hops for War Enemies or Soft Minor City-States (8 hops & bypass suzAtCap for Royal Coalition!)
        let bestTarget = null;
        let bestScore = -1;
        const rc = state.royalCoalition;
        const inCoalition = !!(rc && rc.memberIds && rc.memberIds.includes(nat.id));
        const suzAtCap = nat.isSuzerain && eco.myCities.length >= 3;
        const persAggro = (pers === 'hegemon' || pers === 'raider') ? 0.92 : (pers === 'opportunist' ? 0.96 : (pers === 'guardian' ? 1.06 : 1.02));
        const candidates = state.nodes.filter(x => {
          if (x.level <= 0 || x.id === l.nodeId) return false;
          if (x.ownerId === -2) return !suzAtCap;
          if (x.ownerId >= 0 && x.ownerId !== nat.id && Dip && Dip.isAtWar(state, nat.id, x.ownerId)) {
            const isRebelTarget = inCoalition && x.ownerId === rc.rebelId;
            if (suzAtCap && !state.nations[x.ownerId]?.isBarbarian && !isRebelTarget) return false;
            return true;
          }
          return false;
        });
        candidates.sort((a, b) => Math.hypot(a.x - curNode.x, a.y - curNode.y) - Math.hypot(b.x - curNode.x, b.y - curNode.y));
        let nearUnbeatable = null;
        for (const cand of candidates.slice(0, 10)) {
          const isRebelTarget = inCoalition && cand.ownerId === rc.rebelId;
          const maxHops = isRebelTarget ? 8 : 3;
          const pth = findNodePath(state, l.nodeId, cand.id, nat.id, false);
          if (!pth || !pth.length || pth.length > maxHops) continue;
          const defArmy = state.legions
            .filter(o => !o.disbanded && !o.exiled && o.nationId === cand.ownerId && o.nodeId === cand.id && o.targetNodeId === null)
            .reduce((s, o) => s + getLegionCombatPower(state, o), 0);
          const effDefPow = defArmy + getCityGarrisonPower(cand, state) * 0.75;
          const avoided = !!(nat.retreatAvoid && nat.retreatAvoid[cand.id] > curDayS);
          if (avoided && stackedPower < effDefPow * 1.45) continue;
          const ratioReq = (cand.ownerId >= 0 ? 1.00 : (cand.isFamous ? 1.00 : 1.02)) * persAggro;
          if (stackedPower > effDefPow * ratioReq) {
            const score = (cand.ownerId >= 0 ? 400 : 220) + (isRebelTarget ? 140 : 0) + (cand.isFamous ? 80 : 0) + ((cand.defenseVal || 0) < 60 ? 90 : 0) - pth.length * (isRebelTarget ? 28 : 55) + (stackedPower - effDefPow) * 0.25;
            if (score > bestScore) { bestScore = score; bestTarget = cand.id; }
          } else if (!nearUnbeatable && !avoided && pth.length <= 2) {
            nearUnbeatable = { node: cand, reqPow: effDefPow * ratioReq };
          }
        }

        if (bestTarget !== null) {
          if (orderGroupMarchPath(state, groupList, bestTarget) > 0) {
            for (const o of groupList) orderedThisTick.add(o.id);
          }
          continue;
        }

        // Step C2: Multi-City Rally — if solo stack can't beat nearby target, link up with an idle peer within 2 hops
        if (diff.canGroup && nearUnbeatable && groupList.length < maxGroup) {
          const peers = myLegions.filter(o => !o.exiled && !orderedThisTick.has(o.id) && !garrisonReserveIds.has(o.id) && o.nodeId !== l.nodeId && o.targetNodeId === null && o.mobilizeRem <= 0 && !state.battles[o.nodeId] && totalTroops(o.troops) >= o.maxTroops * 0.60);
          let rallyDest = null;
          for (const pr of peers) {
            const combined = stackedPower + getLegionCombatPower(state, pr);
            if (combined <= nearUnbeatable.reqPow) continue;
            const rp = findNodePath(state, l.nodeId, pr.nodeId, nat.id, false);
            if (rp && rp.length && rp.length <= 2) {
              rallyDest = pr.nodeId;
              break;
            }
          }
          if (rallyDest !== null && orderGroupMarchPath(state, groupList, rallyDest) > 0) {
            for (const o of groupList) orderedThisTick.add(o.id);
            continue;
          }
        }

        // Step D: Reclaim adjacent (or 2-hop when small) Lv.-1 wilderness or ancient famous ruin
        if (nat.isSuzerain && eco.myCities.length >= 3) continue;
        const canClaimWild = (wn) => {
          if (!wn || !(wn.level === -1 || (wn.level < 0 && wn.isFamousRuin))) return false;
          if (!wn.task) return true;
          if (wn.task.kind === 'reclaim' && wn.task.byNationId !== nat.id) {
            const ownerHere = state.legions.some(o => !o.disbanded && !o.exiled && o.nationId === wn.task.byNationId && o.nodeId === wn.id && o.targetNodeId === null);
            return !ownerHere;
          }
          return false;
        };
        let wildTargetId = curNode.neighbors.find(id => canClaimWild(state.nodes[id]));
        if (wildTargetId === undefined && eco.myCities.length < 4) {
          const nearWilds = state.nodes.filter(wn => canClaimWild(wn) && wn.id !== l.nodeId);
          nearWilds.sort((a, b) => Math.hypot(a.x - curNode.x, a.y - curNode.y) - Math.hypot(b.x - curNode.x, b.y - curNode.y));
          for (const wn of nearWilds.slice(0, 4)) {
            const wp = findNodePath(state, l.nodeId, wn.id, nat.id, false);
            if (wp && wp.length && wp.length <= 2) { wildTargetId = wn.id; break; }
          }
        }
        if (wildTargetId !== undefined) {
          const wn = state.nodes[wildTargetId];
          const wMeta = LGZ.LEVEL_META[String(wn.level)];
          const isTakeover = !!(wn.task && wn.task.kind === 'reclaim' && wn.task.byNationId !== nat.id);
          if (wMeta && (isTakeover || nat.gold >= wMeta.clearCost + 40)) {
            if (orderMarchPath(state, l, wildTargetId, false)) {
              if (isTakeover) {
                wn.task.byNationId = nat.id;
              } else {
                nat.gold -= wMeta.clearCost;
                wn.task = { kind: 'reclaim', byNationId: nat.id, elapsed: 0, duration: wMeta.clearTime };
              }
              orderedThisTick.add(l.id);
              continue;
            }
          }
        }
      }
    }
  }

  LGZ.Military = {
    UNIT_KEYS, syncIds, getBarracksLevel, isUnitUnlocked, getRecruitSpeedMul, pickLegionSkill, addLegionXp,
    totalTroops, getLegionCombatPower, getLegionCap, getLegionMaxGrain, getLegionUpkeepPerSec, getLegionMonthlyUpkeep, getLegionSpeed, getCompGoldCost,
    campsToComp, ratiosToComp, getAvailableDraftPop, deductPopulation, getReplenishStatus, returnPopulation,
    findNodePath, estimatePathDays,
    pickAiLegionTrait, createLegion, expandLegion, shrinkLegion, getReorgPreview, reorgLegion, renameLegion, disbandLegion, recallLegion,
    canStationAt, canLegionMarch, orderMarchPath, orderGroupMarchPath, canRetreatLegion, triggerRetreat,
    isPassSupplied, getCityWallLevel, getCityGarrisonParts, getCityGarrisonPower, getSackPreview, sackCity, razeCity,
    initMinorGarrisons, spawnBarbarianInvasion, tickBarbarianInvasions, tickMilitary, tickAI
  };
})();
