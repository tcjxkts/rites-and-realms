window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  const U = LGZ.UNITS;
  const R = LGZ.LEGION_RULES;
  let nextLegionId = 1;

  function syncIds(state) {
    for (const l of (state.legions || [])) if (l.id >= nextLegionId) nextLegionId = l.id + 1;
  }

  function getBarracksLevel(node) {
    if (!node || node.level <= 0) return 0;
    const b = node.buildings.find(x => x.type === 'barracks');
    return b ? b.level : 0;
  }

  function nationHasAnyBarracks(state, nationId) {
    return state.nodes.some(n => n.ownerId === nationId && n.level > 0 && getBarracksLevel(n) > 0);
  }

  // Returns speed multiplier (>0 if allowed, 0 if blocked)
  function getRecruitSpeedMul(state, nationId, node) {
    if (!node || node.ownerId !== nationId || state.battles[node.id]) return 0;
    const bLvl = getBarracksLevel(node);
    const acMul = LGZ.Economy.getAcademyMul(node);
    const govMul = LGZ.Talents ? Math.max(0.6, 1 + (LGZ.Talents.getCityGovMods(state, node).recruitPct || 0)) : 1;
    if (bLvl > 0) return (1.0 + (bLvl - 1) * 0.15) * acMul * govMul;
    // Fallback: if nation has 0 barracks nationwide, Capital can recruit/reinforce at half speed!
    const nat = state.nations[nationId];
    if (nat && nat.capitalId === node.id && !nationHasAnyBarracks(state, nationId)) return 0.5 * acMul * govMul;
    return 0;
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
    const xpMul = LGZ.Economy.getNationAcademyXpMul(state, legion.nationId);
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
          title: `「${legion.name}」晉升至 Lv.${legion.level}，請擇一軍團技藝！`,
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
      legion.maxGrain = Math.round(getLegionMaxGrain(legion.targetComp) * 1.2);
    }
    return true;
  }

  function totalTroops(comp) {
    return Math.floor((comp.inf || 0) + (comp.arc || 0) + (comp.cav || 0) + (comp.siege || 0));
  }

  function getLegionCombatPower(state, legion) {
    if (!legion || legion.disbanded) return 0;
    const c = legion.troops || {};
    const base = (c.inf || 0) * 1.0 + (c.arc || 0) * 1.15 + (c.cav || 0) * 1.35 + (c.siege || 0) * 0.9;
    if (base <= 0) return 0;
    let mul = (legion.grain <= 0 && !legion.isRoyalGuard && !(legion.skills && legion.skills.def >= 3)) ? 0.75 : 1.0;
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

  function getLegionMaxGrain(comp) {
    const t = Math.max(200, totalTroops(comp));
    return Math.round(t * 1.45);
  }

  function getLegionUpkeepPerSec(legion, state) {
    if (legion.nationId === -2 || legion.isMinor) return 0;
    const nat = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    if (nat && nat.nomadic) return 0;
    const c = legion.troops;
    let g = (c.inf * U.inf.grainUpkeep) + (c.arc * U.arc.grainUpkeep) +
            (c.cav * U.cav.grainUpkeep) + (c.siege * U.siege.grainUpkeep);
    if (legion.isRoyalGuard) g *= 0.45;
    if (legion.trait && legion.trait.id === 'frugal') g *= 0.82;
    if (legion.skills && legion.skills.log >= 2) g *= 0.80;
    if (state && LGZ.Talents) g *= Math.max(0.7, 1 + (LGZ.Talents.getGeneralMods(state, legion).upkeepPct || 0));
    if (nat && (nat.settleExemptRem || 0) > 0) g *= 0.5;
    return g;
  }

  function getLegionMonthlyUpkeep(legion, state) {
    if (!legion || legion.disbanded || legion.isMinor) return { grainPerMonth: 0, goldPerMonth: 0 };
    const monthSec = LGZ.MONTH_SEC || 80;
    const mScale = monthSec / 60;
    const nat = (state && legion.nationId >= 0) ? state.nations[legion.nationId] : null;
    const grainPerMonth = Math.round(getLegionUpkeepPerSec(legion, state) * monthSec);
    let goldPerMonth = Math.round(totalTroops(legion.troops) * 0.016 * mScale * (legion.isRoyalGuard ? 0.65 : 1.0));
    if (nat && nat.nomadic) goldPerMonth = 0;
    else if (nat && (nat.settleExemptRem || 0) > 0) goldPerMonth = Math.round(goldPerMonth * 0.5);
    return { grainPerMonth, goldPerMonth };
  }

  function getLegionSpeed(legion, state) {
    const c = legion.troops;
    const sum = totalTroops(c) || 1;
    let spd = (c.inf * U.inf.speed + c.arc * U.arc.speed + c.cav * U.cav.speed + c.siege * U.siege.speed) / sum;
    if (c.siege >= 40) spd = Math.min(spd, 25);
    if (legion.trait && legion.trait.id === 'swift') spd *= 1.18;
    if (legion.skills && legion.skills.log >= 1) spd *= 1.15;
    if (state && LGZ.Talents) spd *= Math.max(0.7, 1 + (LGZ.Talents.getGeneralMods(state, legion).marchPct || 0));
    return spd;
  }

  function getCompGoldCost(comp) {
    return Math.round(
      (comp.inf || 0) * U.inf.goldCost +
      (comp.arc || 0) * U.arc.goldCost +
      (comp.cav || 0) * U.cav.goldCost +
      (comp.siege || 0) * U.siege.goldCost
    );
  }

  function ratiosToComp(ratios, size) {
    const sum = Math.max(1, (ratios.inf || 0) + (ratios.arc || 0) + (ratios.cav || 0) + (ratios.siege || 0));
    const inf = Math.round((ratios.inf || 0) / sum * size);
    const arc = Math.round((ratios.arc || 0) / sum * size);
    const cav = Math.round((ratios.cav || 0) / sum * size);
    const siege = Math.max(0, size - inf - arc - cav);
    return { inf, arc, cav, siege };
  }

  /* ==================== TWO-TIER NATIONAL POPULATION CONSCRIPTION ==================== */
  function getAvailableDraftPop(state, nationId) {
    const cities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0 && !state.battles[n.id]);
    let safePool = 0, forcedPool = 0;
    for (const c of cities) {
      safePool += Math.max(0, c.pop - R.popSafeFloor);
      forcedPool += Math.max(0, c.pop - 10);
    }
    return { safePool, forcedPool, cities };
  }

  // Returns { ok: true, usedForced: boolean } OR { ok: false, reason: 'safe_floor' | 'no_pop' }
  function deductPopulation(state, nationId, amount, allowForcedOverride) {
    const nat = state.nations[nationId];
    if (!nat) return { ok: false, reason: 'no_pop' };
    const { safePool, forcedPool, cities } = getAvailableDraftPop(state, nationId);
    if (amount <= 0) return { ok: true, usedForced: false };

    if (safePool >= amount) {
      for (const c of cities) {
        const avail = Math.max(0, c.pop - R.popSafeFloor);
        if (avail > 0) c.pop -= (avail / safePool) * amount;
      }
      return { ok: true, usedForced: false };
    }

    const canForce = !!(nat.allowForcedDraft || allowForcedOverride);
    if (!canForce) {
      if (forcedPool >= amount) return { ok: false, reason: 'safe_floor' };
      return { ok: false, reason: 'no_pop' };
    }

    if (forcedPool < amount) return { ok: false, reason: 'no_pop' };

    // Drain safe surplus first, then draw remainder evenly across all cities down to 10
    let rem = amount;
    if (safePool > 0) {
      for (const c of cities) {
        const avail = Math.max(0, c.pop - R.popSafeFloor);
        if (avail > 0) c.pop -= avail;
      }
      rem -= safePool;
    }
    if (rem > 0) {
      const remPool = cities.reduce((s, c) => s + Math.max(0, c.pop - 10), 0);
      if (remPool > 0) {
        for (const c of cities) {
          const avail = Math.max(0, c.pop - 10);
          if (avail > 0) c.pop = Math.max(10, c.pop - (avail / remPool) * rem);
        }
      }
    }
    return { ok: true, usedForced: true };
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
    const spd = Math.max(12, getLegionSpeed(legion));
    let cur = legion.targetNodeId !== null ? legion.targetNodeId : legion.nodeId;
    let totalDist = 0;
    for (const nxt of path) {
      totalDist += getEdgeLength(state, cur, nxt);
      cur = nxt;
    }
    return LGZ.secToDays(totalDist / spd);
  }

  /* ==================== LEGION CREATION, EXPANSION & COMMANDS ==================== */
  function createLegion(state, nationId, cityId, ratios, customName, onEvent, onToast) {
    const nat = state.nations[nationId];
    const activeCount = state.legions.filter(l => l.nationId === nationId && !l.disbanded).length;
    const cap = getLegionCap(state, nationId);
    if (activeCount >= cap) { if (onToast) onToast('已達軍團編制上限'); return null; }
    const spdMul = getRecruitSpeedMul(state, nationId, state.nodes[cityId]);
    if (spdMul <= 0) { if (onToast) onToast('須於建有軍營之城邑方可徵召'); return null; }

    const comp = ratiosToComp(ratios, R.minSize);
    const neededPop = totalTroops(comp);
    const goldCost = getCompGoldCost(comp);
    if (nat.gold < goldCost) return null;

    const popRes = deductPopulation(state, nationId, neededPop, false);
    if (!popRes.ok) {
      if (popRes.reason === 'safe_floor') {
        if (nationId === state.playerNationId && onEvent) {
          nat.draftPromptPending = true;
          onEvent({
            title: '全國人口觸及安全底線，無法安全徵兵（可開啟強徵）',
            severity: 'urgent', nodeId: cityId, nationId, autoPause: true, kind: 'draft_floor'
          });
        } else if (onToast) onToast('全國人口觸及安全底線');
      } else if (onToast) {
        onToast('全國可用人口不足');
      }
      return null;
    }

    nat.gold -= goldCost;
    const usedNames = new Set(state.legions.filter(l => l.nationId === nationId).map(l => l.name));
    const cleanName = (customName || '').trim().slice(0, 8);
    const isRoyal = !!nat.isSuzerain;
    const namePool = isRoyal ? (LGZ.ROYAL_LEGION_NAMES || ['天子六師', '陪畿八師', '巡狩御師']) : LGZ.LEGION_NAMES;
    const pickedBase = namePool.find(nm => !usedNames.has(`${nat.char}・${nm}`) && !usedNames.has(nm));
    const name = cleanName || (pickedBase ? `${nat.char}・${pickedBase}` : `${nat.char}・第${activeCount + 1}師`);
    const trait = LGZ.LEGION_TRAITS[(nextLegionId + nationId) % LGZ.LEGION_TRAITS.length];
    const initSize = isRoyal ? 1500 : R.minSize;
    const initComp = isRoyal ? ratiosToComp(ratios, initSize) : comp;
    const maxG = getLegionMaxGrain(initComp);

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
      targetComp: { inf: initComp.inf, arc: initComp.arc, cav: initComp.cav, siege: initComp.siege },
      troops: { inf: initComp.inf, arc: initComp.arc, cav: initComp.cav, siege: initComp.siege },
      unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 },
      generalId: null,
      exiled: false,
      grain: maxG,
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

    const addComp = { inf: 0, arc: 0, cav: 0, siege: 0 };
    if (mode === 'proportional') {
      const base = ratiosToComp(legion.targetComp, R.stepSize);
      Object.assign(addComp, base);
    } else if (addComp[mode] !== undefined) {
      addComp[mode] = R.stepSize;
    } else {
      addComp.inf = R.stepSize;
    }

    const nat = state.nations[legion.nationId];
    const goldCost = getCompGoldCost(addComp);
    if (nat.gold < goldCost) return false;

    nat.gold -= goldCost;
    legion.maxTroops += R.stepSize;
    for (const k of ['inf', 'arc', 'cav', 'siege']) {
      legion.targetComp[k] += addComp[k];
    }
    legion.maxGrain = getLegionMaxGrain(legion.targetComp);
    if (legion.nationId === state.playerNationId && onEvent) {
      onEvent({
        title: `「${legion.name}」編制擴至 ${legion.maxTroops} 人（駐營自動補員中）`,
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
    const remTarget = { inf: 0, arc: 0, cav: 0, siege: 0 };
    if (mode === 'proportional') {
      const sumT = Math.max(1, totalTroops(legion.targetComp));
      let left = step;
      for (const k of ['inf', 'arc', 'cav', 'siege']) {
        const cut = Math.min(legion.targetComp[k], Math.floor(step * (legion.targetComp[k] / sumT)));
        remTarget[k] = cut; left -= cut;
      }
      for (const k of ['inf', 'arc', 'cav', 'siege']) {
        if (left <= 0) break;
        const can = Math.max(0, legion.targetComp[k] - remTarget[k]);
        const take = Math.min(can, left);
        remTarget[k] += take; left -= take;
      }
    } else if (remTarget[mode] !== undefined) {
      if ((legion.targetComp[mode] || 0) < step) {
        if (onToast) onToast(`該兵種編制不足 ${step} 人，請改選「按原比例」縮編`);
        return false;
      }
      remTarget[mode] = step;
    } else {
      return false;
    }
    const actualCutComp = { inf: 0, arc: 0, cav: 0, siege: 0 };
    let actualCutTroops = 0;
    legion.maxTroops -= step;
    for (const k of ['inf', 'arc', 'cav', 'siege']) {
      legion.targetComp[k] = Math.max(0, legion.targetComp[k] - remTarget[k]);
      if (legion.troops[k] > legion.targetComp[k]) {
        const diff = legion.troops[k] - legion.targetComp[k];
        actualCutComp[k] = diff;
        actualCutTroops += diff;
        legion.troops[k] = legion.targetComp[k];
      }
    }
    legion.maxGrain = getLegionMaxGrain(legion.targetComp);
    legion.grain = Math.min(legion.grain, legion.maxGrain);
    const nat = state.nations[legion.nationId];
    const refundGold = Math.round(getCompGoldCost(remTarget) * 0.35);
    if (nat) nat.gold += refundGold;
    const retPop = Math.round(actualCutTroops * 0.80);
    if (retPop > 0 && legion.nationId >= 0) returnPopulation(state, legion.nationId, retPop);
    if (legion.nationId === state.playerNationId && onEvent) {
      onEvent({
        title: `「${legion.name}」裁軍縮編至 ${legion.maxTroops} 人（歸還全國壯丁 +${retPop} · 退還軍備 +${refundGold} 金）`,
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
      if (gen) LGZ.Talents.releaseTalentToIdle(state, gen, legion.nodeId);
    }
    const survivors = totalTroops(legion.troops);
    if (survivors > 0 && legion.nationId >= 0) returnPopulation(state, legion.nationId, survivors);
    legion.disbanded = true;
    legion.targetNodeId = null;
    legion.path = [];
    legion.edgeIdx = -1;
    legion.retreating = false;
    legion.troops = { inf: 0, arc: 0, cav: 0, siege: 0 };
    legion.unitXp = { inf: 0, arc: 0, cav: 0, siege: 0 };
    return true;
  }

  function recallLegion(state, legion, cityId, onEvent, onToast) {
    const nat = state.nations[legion.nationId];
    const activeCount = state.legions.filter(l => l.nationId === legion.nationId && !l.disbanded).length;
    if (activeCount >= getLegionCap(state, legion.nationId)) { if (onToast) onToast('已達現役軍團上限'); return false; }
    const rMul = getRecruitSpeedMul(state, legion.nationId, state.nodes[cityId]);
    if (rMul <= 0) { if (onToast) onToast('須於建有軍營之城邑方可召回舊部'); return false; }
    const comp = legion.targetComp;
    const popNeed = totalTroops(comp);
    const goldNeed = Math.round(getCompGoldCost(comp) * 0.75);
    if (nat.gold < goldNeed) return false;
    const popRes = deductPopulation(state, legion.nationId, popNeed, false);
    if (!popRes.ok) {
      if (popRes.reason === 'safe_floor' && legion.nationId === state.playerNationId && onEvent) {
        nat.draftPromptPending = true;
        onEvent({
          title: '全國人口觸及安全底線，召回暫緩（可開啟強徵）',
          severity: 'urgent', nodeId: cityId, nationId: legion.nationId, autoPause: true, kind: 'draft_floor'
        });
      } else if (onToast) onToast('全國可用人口不足');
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
    legion.troops = { inf: comp.inf, arc: comp.arc, cav: comp.cav, siege: comp.siege };
    legion.maxGrain = getLegionMaxGrain(comp);
    legion.grain = legion.maxGrain;
    legion.exiled = false;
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

  function orderMarchPath(state, legion, destNodeId, isRetreat) {
    if (!legion || legion.disbanded || legion.mobilizeRem > 0) return false;
    if (legion.targetNodeId === null && state.battles[legion.nodeId] && !isRetreat) return false;
    if (!isRetreat && !canStationAt(state, legion.nationId, state.nodes[destNodeId])) return false;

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

  function findRetreatTarget(state, nationId, fromNodeId) {
    const cur = state.nodes[fromNodeId];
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

  function triggerRetreat(state, nationId, nodeId, onToast) {
    const b = state.battles[nodeId];
    if (!b || b.rounds < 3) {
      if (onToast) onToast(`陣型咬合中（交鋒滿 3 陣後方可撤軍，目前第 ${b ? b.rounds + 1 : 1} 陣）`);
      return false;
    }
    const retLegions = state.legions.filter(l => !l.disbanded && l.nationId === nationId && l.nodeId === nodeId && l.targetNodeId === null);
    if (!retLegions.length) return false;

    const enemyLegions = state.legions.filter(l => !l.disbanded && l.nationId !== nationId && l.nodeId === nodeId && l.targetNodeId === null);
    const enemyCav = enemyLegions.reduce((s, l) => s + l.troops.cav, 0);
    const enemyTot = Math.max(1, enemyLegions.reduce((s, l) => s + totalTroops(l.troops), 0));
    const retInfo = findRetreatTarget(state, nationId, nodeId);
    const baseLossRate = 0.06 + (enemyCav / enemyTot) * 0.14 + (retInfo.emergency ? 0.08 : 0);

    for (const l of retLegions) {
      const myLoss = (l.skills && l.skills.def >= 3) ? 0 : baseLossRate;
      for (const k of ['inf', 'arc', 'cav', 'siege']) {
        l.troops[k] = Math.max(0, l.troops[k] * (1 - myLoss));
      }
      l.exiled = !!retInfo.emergency;
      l.path = retInfo.fullPath ? [...retInfo.fullPath] : [];
      startNextHop(state, l, retInfo.id, true);
    }
    if (onToast) onToast(retInfo.emergency
      ? `退路受阻，進入潰歸態借道返國（折損約 ${Math.round(baseLossRate * 100)}%）`
      : `軍團已斷後撤退（折損約 ${Math.round(baseLossRate * 100)}%）`);
    return true;
  }

  /* ==================== MINOR GRAY CITY-STATE GARRISONS ==================== */
  function initMinorGarrisons(state, era) {
    const baseSize = era === 'archaic' ? 310 : (era === 'prosperous' ? 460 : 380);
    for (const n of state.nodes) {
      if (n.ownerId !== -2 || n.level <= 0) continue;
      const sz = Math.round(baseSize + (n.level - 1) * 140 + ((n.id * 41) % 80));
      const comp = ratiosToComp({ inf: 65, arc: 25, cav: 10, siege: 0 }, sz);
      state.legions.push({
        id: nextLegionId++,
        nationId: -2,
        name: `${n.baseName}鄉勇`,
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
        unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 },
        generalId: null,
        grain: 9999,
        maxGrain: 9999,
        minorGrowTimer: 90 + (n.id * 17) % 60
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

  function getCityGarrisonPower(node, state) {
    if (node.level <= 0) return 0;
    // Base earthen walls scale substantially by city level even without fortifications
    const lvlBase = node.isPass ? 850 : (node.level >= 3 ? 1100 : (node.level === 2 ? 650 : 320));
    const wallLvl = getCityWallLevel(node);
    const fortBonus = wallLvl * 260 + Math.max(0, (node.defenseVal || 0) - 30) * 3.0;
    let mul = (node.isFamous && node.famousType === 'fort') ? (1 + LGZ.FAMOUS_TYPES.fort.defPct) : 1.0;
    if (state && LGZ.Talents) mul *= Math.max(0.7, 1 + (LGZ.Talents.getCityGovMods(state, node).cityDefPct || 0));
    return Math.round((lvlBase + fortBonus) * mul);
  }

  function applyDamageToPool(legions, dmg, frontBias, state) {
    const sumInf = legions.reduce((s, l) => s + l.troops.inf, 0);
    const sumBack = legions.reduce((s, l) => s + l.troops.arc + l.troops.cav + l.troops.siege, 0);
    if (sumInf + sumBack <= 0) return;

    let frontDmg = sumInf > 0 ? dmg * frontBias : 0;
    let backDmg = dmg - frontDmg;
    if (sumBack <= 0) { frontDmg += backDmg; backDmg = 0; }

    for (const l of legions) {
      let defMul = (l.trait && l.trait.id === 'steadfast') ? 0.88 : 1.0;
      if (l.isRoyalGuard) defMul *= 0.85;
      if (l.skills && l.skills.def >= 1) defMul *= 0.90;
      if (state && LGZ.Talents) defMul *= Math.max(0.75, 1 - (LGZ.Talents.getGeneralMods(state, l).defPct || 0));
      const backMul = (l.skills && l.skills.def >= 2) ? 0.82 : 1.0;
      if (sumInf > 0 && frontDmg > 0) {
        const share = (l.troops.inf / sumInf) * frontDmg * defMul;
        l.troops.inf = Math.max(0, l.troops.inf - share / U.inf.hp);
      }
      if (sumBack > 0 && backDmg > 0) {
        const myBack = l.troops.arc + l.troops.cav + l.troops.siege;
        const share = (myBack / sumBack) * backDmg * defMul * backMul;
        if (myBack > 0) {
          l.troops.arc = Math.max(0, l.troops.arc - (share * (l.troops.arc / myBack)) / U.arc.hp);
          l.troops.cav = Math.max(0, l.troops.cav - (share * (l.troops.cav / myBack)) / U.cav.hp);
          l.troops.siege = Math.max(0, l.troops.siege - (share * (l.troops.siege / myBack)) / U.siege.hp);
        }
      }
    }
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
    if (!node || node.level <= 0) return false;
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
      LGZ.Diplomacy.adjustReputation(state, nationId, -6);
      LGZ.Diplomacy.adjustRitualLaw(state, -1.0, onEvent, `劫掠${LGZ.getDisplayName(node)}`);
    }
    if (onEvent && nationId === state.playerNationId) {
      onEvent({
        title: `劫掠並接收${LGZ.getDisplayName(node)}（得 ${loot.gold} 金、${loot.grain} 糧 · 聲譽 -6 · 禮法 -1）`,
        severity: 'important', nodeId: node.id, nationId
      });
    }
    return true;
  }

  function razeCity(state, node, onEvent) {
    if (!node || node.level <= 0) return false;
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
    node.pendingRaze = false;
    node.baseName = node.baseName + node.wildBase;
    if (LGZ.Diplomacy) { LGZ.Diplomacy.adjustReputation(state, state.playerNationId, -18); LGZ.Diplomacy.adjustRitualLaw(state, -3.0, onEvent, `屠城${oldName}`); }
    if (onEvent) {
      onEvent({ title: `已將${oldName}屠城歸零，化為焦土荒野`, severity: 'important', nodeId: node.id, nationId: state.playerNationId });
    }
    return true;
  }

  function getFactionName(state, id) {
    if (id >= 0 && state.nations[id]) return state.nations[id].name;
    if (id === -2) return '地方城邦';
    return '荒野';
  }

  function tickMilitary(state, dt, onEvent) {
    // 1) Update Mobilization, Movement, Supply, Auto-Reinforce & Minor Growth
    for (const l of state.legions) {
      if (l.disbanded) continue;

      // Minor City-State very slow upkeep-free garrison growth
      if (l.nationId === -2 || l.isMinor) {
        const curNode = state.nodes[l.nodeId];
        if (!curNode || curNode.ownerId !== -2) { l.disbanded = true; continue; }
        if (!state.battles[l.nodeId]) {
          l.minorGrowTimer = (l.minorGrowTimer || 120) - dt;
          if (l.minorGrowTimer <= 0) {
            l.minorGrowTimer = 120;
            const cap = curNode.level >= 2 ? 1150 : 750;
            const curTot = totalTroops(l.troops);
            if (curTot < cap) {
              const add = Math.min(cap - curTot, Math.max(15, Math.round(curTot * 0.045)));
              const addComp = ratiosToComp({ inf: 65, arc: 25, cav: 10, siege: 0 }, add);
              for (const k of ['inf', 'arc', 'cav', 'siege']) {
                l.troops[k] += addComp[k];
                l.targetComp[k] = Math.max(l.targetComp[k], l.troops[k]);
              }
              l.maxTroops = Math.max(l.maxTroops, totalTroops(l.troops));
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
      const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : { foreignUpkeepMul: (state.seasonIdx === 3 ? 1.15 : 1.0), marchMul: (state.seasonIdx === 3 ? 0.85 : 1.0) };
      const foreignUpk = (curNode.ownerId !== l.nationId) ? (wEff.foreignUpkeepMul || 1.0) : 1.0;
      const upkeep = getLegionUpkeepPerSec(l, state) * foreignUpk * dt;
      const nat = state.nations[l.nationId];

      const inAlliedCity = curNode.level > 0 && LGZ.Diplomacy && LGZ.Diplomacy.areAllied(state, l.nationId, curNode.ownerId);
      if (l.targetNodeId === null && (curNode.ownerId === l.nationId || (inAlliedCity && l.skills && l.skills.log >= 3)) && !inCombat) {
        if (l.exiled) l.exiled = false;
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
              for (const k of ['inf', 'arc', 'cav', 'siege']) l.troops[k] = Math.max(0, l.troops[k] * (1 - 0.012 * dt));
            }
          }
        }
        if (l.grain < l.maxGrain && nat.grain > 10) {
          const fill = Math.min(l.maxGrain - l.grain, nat.grain, 22 * dt);
          l.grain += fill;
          nat.grain -= fill;
        }

        const barLvl = getBarracksLevel(curNode);
        if (barLvl > 0) addLegionXp(state, l, (0.55 + barLvl * 0.25) * dt, false, onEvent);

        const log3 = l.skills && l.skills.log >= 3;
        const barMul = getRecruitSpeedMul(state, l.nationId, curNode);
        const canReinfHere = barMul > 0 || log3;
        const curTot = totalTroops(l.troops);
        if (canReinfHere && curTot < l.maxTroops && nat.gold > 8) {
          const logMul = (l.skills && l.skills.log >= 2) ? 1.35 : 1.0;
          const deficit = l.maxTroops - curTot;
          const step = Math.min(deficit, 12.5 * Math.max(0.75, barMul) * logMul * dt);
          const goldNeed = step * 0.24;
          if (nat.gold >= goldNeed && step > 0.01) {
            const popRes = deductPopulation(state, l.nationId, step, false);
            if (popRes.ok) {
              nat.gold -= goldNeed;
              let defSum = 0;
              const defs = {};
              for (const k of ['inf', 'arc', 'cav', 'siege']) {
                defs[k] = Math.max(0, l.targetComp[k] - l.troops[k]);
                defSum += defs[k];
              }
              if (defSum > 0) {
                for (const k of ['inf', 'arc', 'cav', 'siege']) {
                  l.troops[k] += step * (defs[k] / defSum);
                }
              }
            } else if (popRes.reason === 'safe_floor' && l.nationId === state.playerNationId && !nat.draftPromptShown) {
              nat.draftPromptShown = true;
              nat.draftPromptPending = true;
              if (onEvent) {
                onEvent({
                  title: '全國人口觸及安全底線，自動補員暫停（可開啟強徵）',
                  severity: 'urgent', nodeId: l.nodeId, nationId: l.nationId, autoPause: true, kind: 'draft_floor'
                });
              }
            }
          }
        }
      } else if (!inCombat) {
        if (l.grain >= upkeep) {
          l.grain -= upkeep;
        } else {
          l.grain = 0;
          for (const k of ['inf', 'arc', 'cav', 'siege']) l.troops[k] = Math.max(0, l.troops[k] * (1 - 0.012 * dt));
        }
      }

      if (l.targetNodeId !== null && l.edgeIdx >= 0) {
        const e = state.edges[l.edgeIdx];
        const a = state.nodes[e.a], b = state.nodes[e.b];
        const dist = Math.max(120, Math.hypot(a.x - b.x, a.y - b.y));
        const weatherSpd = (wEff && wEff.marchMul) ? wEff.marchMul : 1.0;
        const spd = getLegionSpeed(l, state) * (e.isSeaLane ? 0.85 : 1.0) * weatherSpd;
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
            if (safeHome) { l.exiled = false; l.path = []; }
            else if (l.path && l.path.length > 0) { startNextHop(state, l, l.path.shift(), true); }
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
              startOrJoinBattle(state, arrived, l.nationId, onEvent);
            } else if (hasMoreHops && l.grain > 5) {
              const nextHop = l.path.shift();
              startNextHop(state, l, nextHop, false);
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

      const atkLegions = state.legions.filter(l => !l.disbanded && !l.exiled && l.nationId === b.atkId && l.nodeId === nodeId && l.targetNodeId === null);
      const defLegions = state.legions.filter(l => !l.disbanded && !l.exiled && l.nationId === b.defId && l.nodeId === nodeId && l.targetNodeId === null);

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
        concludeBattle(state, node, b, atkPower > 0, atkLegions, onEvent);
        delete state.battles[nodeId];
        continue;
      }

      if (b.cycleAcc >= 5.0) {
        b.cycleAcc -= 5.0;
        b.rounds++;
        b.fxTimer = 1.6;
        b.fxSiegeHit = false;
        runCombatCycle(state, node, b, atkLegions, defLegions, onEvent);

        // AI Auto-Retreat after 3 rounds if badly outmatched
        if (b.rounds >= 3) {
          if (b.atkId >= 0 && b.atkId !== state.playerNationId && atkPower < defTotal * 0.42) {
            triggerRetreat(state, b.atkId, nodeId, null);
          } else if (b.defId >= 0 && b.defId !== state.playerNationId && defArmyPower > 0 && defTotal < atkPower * 0.35) {
            triggerRetreat(state, b.defId, nodeId, null);
          }
        }
      }
    }
  }

  function startOrJoinBattle(state, node, attackerNationId, onEvent) {
    if (state.battles[node.id]) return;
    let defenderId = node.ownerId;
    if (defenderId === attackerNationId || defenderId === -1) {
      const other = state.legions.find(l => !l.disbanded && l.nationId !== attackerNationId && l.nodeId === node.id && l.targetNodeId === null);
      if (!other) return;
      defenderId = other.nationId;
    }

    const garrison = (node.level > 0 && node.ownerId === defenderId) ? getCityGarrisonPower(node, state) : 0;
    state.battles[node.id] = {
      nodeId: node.id,
      atkId: attackerNationId,
      defId: defenderId,
      garrisonHp: garrison,
      maxGarrisonHp: garrison,
      elapsed: 0,
      cycleAcc: 3.5,
      rounds: 0,
      phaseText: '列陣接敵',
      siegeCollateral: 0,
      fxTimer: 1.5,
      fxSiegeHit: false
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

  function runCombatCycle(state, node, b, atkLegions, defLegions, onEvent) {
    const sumComp = (list) => list.reduce((acc, l) => {
      acc.inf += l.troops.inf; acc.arc += l.troops.arc; acc.cav += l.troops.cav; acc.siege += l.troops.siege;
      if (l.trait && l.trait.id === 'breaker') acc.breaker = true;
      if (l.skills && l.skills.atk >= 1) acc.atk1 = true;
      if (l.skills && l.skills.atk >= 2) acc.atk2 = true;
      if (l.skills && l.skills.atk >= 3) acc.atk3 = true;
      return acc;
    }, { inf: 0, arc: 0, cav: 0, siege: 0, breaker: false, atk1: false, atk2: false, atk3: false });

    const A = sumComp(atkLegions);
    const D = sumComp(defLegions);
    const aTot = Math.max(1, A.inf + A.arc + A.cav + A.siege);
    const dTot = Math.max(1, D.inf + D.arc + D.cav + D.siege);

    const wallMitigation = b.garrisonHp > 0 ? 0.35 : 1.0;
    const breakerMul = (A.breaker ? 1.15 : 1.0) * (A.atk2 ? 1.18 : 1.0);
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
        const sMul = (l.grain <= 0 && !(l.skills && l.skills.def >= 3)) ? 0.75 : 1.0;
        w += sMul * tr; t += tr;
      }
      return t > 0 ? (w / t) : 1.0;
    };
    const aDeficitMul = (b.atkId >= 0 && state.nations[b.atkId] && state.nations[b.atkId].gold < -100) ? 0.90 : 1.0;
    const dDeficitMul = (b.defId >= 0 && state.nations[b.defId] && state.nations[b.defId].gold < -100) ? 0.90 : 1.0;
    const aRoyalMul = atkLegions.some(l => l.isRoyalGuard) ? 1.18 : 1.0;
    const dRoyalMul = defLegions.some(l => l.isRoyalGuard) ? 1.18 : 1.0;
    const aAtkMul = (A.atk1 ? 1.10 : 1.0) * aRoyalMul * Math.max(0.7, 1 + avgGenAtk(atkLegions)) * avgSupplyMul(atkLegions) * aDeficitMul;
    const dAtkMul = (D.atk1 ? 1.10 : 1.0) * dRoyalMul * Math.max(0.7, 1 + avgGenAtk(defLegions)) * avgSupplyMul(defLegions) * dDeficitMul;

    // Track dominant campaign phase label for UI
    if (A.siege > 15 && b.garrisonHp > 0) b.phaseText = '重械轟垣';
    else if ((A.cav / aTot) > 0.25 && (D.inf / dTot) < 0.45) b.phaseText = '騎兵破陣';
    else if (b.rounds % 2 === 1) b.phaseText = '遠程壓制';
    else b.phaseText = '步卒肉搏';

    // 1. Archers + Siege Engines + Active Fortification Counter-Fire
    const wallLvl = getCityWallLevel(node);
    const hasFort = wallLvl > 0 || !!node.isPass || (node.isFamous && node.famousType === 'fort');
    const noSiegePen = (A.siege <= 0 && hasFort) ? 1.45 : 1.0;
    const fortCounterArc = b.garrisonHp > 0
      ? (hasFort ? (wallLvl * 22 + (node.isPass ? 28 : 0) + (node.defenseVal || 0) * 0.25) * noSiegePen : (6 + node.level * 4))
      : 0;
    const fortCounterMelee = b.garrisonHp > 0
      ? (hasFort ? (wallLvl * 14 + (node.isPass ? 18 : 0) + (node.defenseVal || 0) * 0.14) : (4 + node.level * 3))
      : 0;
    const aArcDmg = A.arc * U.arc.atk * 0.14 * wallMitigation;
    const dArcDmg = D.arc * U.arc.atk * 0.14 + fortCounterArc;

    let aSiegeTroopDmg = 0, aSiegeWallDmg = 0;
    if (A.siege > 0) {
      b.fxSiegeHit = true;
      aSiegeWallDmg = A.siege * U.siege.atk * 0.62 * breakerMul;
      b.siegeCollateral += A.siege * 0.35;
      if (Math.random() > U.siege.troopMiss) aSiegeTroopDmg = A.siege * U.siege.atk * 0.32 * breakerMul;
    }

    // 2. Cavalry Charge
    const dInfRatio = D.inf / dTot;
    const aCavEff = (dInfRatio >= 0.45) ? 0.62 : 1.25;
    const aCavDmg = A.cav * U.cav.atk * 0.16 * aCavEff * wallMitigation * breakerMul;
    const aCavCounterLoss = (dInfRatio >= 0.45 && A.cav > 0) ? D.inf * 0.055 : 0;

    const aInfRatio = A.inf / aTot;
    const dCavEff = (aInfRatio >= 0.45) ? 0.62 : 1.25;
    const dCavDmg = D.cav * U.cav.atk * 0.16 * dCavEff;

    // 3. Infantry Melee
    const aInfDmg = A.inf * U.inf.atk * 0.15 * wallMitigation;
    const dInfDmg = D.inf * U.inf.atk * 0.15 + fortCounterMelee;

    if (b.garrisonHp > 0) {
      const rawInfArc = (A.inf * U.inf.atk * 0.15 + A.arc * U.arc.atk * 0.14);
      const wallDmg = (aSiegeWallDmg + rawInfArc * 0.22) * (A.atk3 ? 1.35 : 1.0);
      b.garrisonHp = Math.max(0, b.garrisonHp - wallDmg);
    }

    const totalDmgToDef = (aArcDmg + aCavDmg + aInfDmg + (b.garrisonHp <= 0 ? aSiegeTroopDmg : aSiegeTroopDmg * 0.35)) * aAtkMul;
    const totalDmgToAtk = (dArcDmg + dCavDmg + dInfDmg + aCavCounterLoss) * dAtkMul;

    applyDamageToPool(defLegions, totalDmgToDef, 0.72, state);
    applyDamageToPool(atkLegions, totalDmgToAtk, 0.72, state);
    if (aSiegeTroopDmg > 0) applyDamageToPool(defLegions, aSiegeTroopDmg * 0.5, 0.35, state);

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
      if (node.level > 0 && node.ownerId !== b.atkId) {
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
            ml.disbanded = true; ml.troops = { inf: 0, arc: 0, cav: 0, siege: 0 };
          } else if (ml.nationId === oldOwnerId && ml.mobilizeRem > 0) {
            const retPop = Math.round(totalTroops(ml.troops) * 0.5);
            if (retPop > 0 && oldOwnerId >= 0) returnPopulation(state, oldOwnerId, retPop);
            if (LGZ.Talents && ml.generalId) {
              const gen = LGZ.Talents.getTalentById(state, ml.generalId);
              if (gen) LGZ.Talents.releaseTalentToIdle(state, gen, node.id);
            }
            ml.disbanded = true; ml.mobilizeRem = 0; ml.troops = { inf: 0, arc: 0, cav: 0, siege: 0 };
          }
        }
        if (b.atkId === state.playerNationId && LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('victory');
        node.task = null;
        node.queue = [];
        node.autoGov = false;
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
            atkNat.settleExemptRem = 360 * (LGZ.DAY_SEC || 2.6667);
            if (LGZ.Talents && atkNat.monarch && atkNat.monarch.talentId) {
              const mt = LGZ.Talents.getTalentById(state, atkNat.monarch.talentId);
              if (mt && mt.alive) {
                mt.nodeId = node.id; mt.roleTargetId = node.id; node.governorId = mt.id;
              }
            }
            if (LGZ.Diplomacy) {
              LGZ.Diplomacy.initPairsForNation(state, atkNat.id);
              if (oldOwnerId >= 0) {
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
        if (!l.disbanded && l.nationId === b.defId && l.nodeId === node.id) addLegionXp(state, l, 28, true, onEvent);
        if (!l.disbanded && l.nationId === b.atkId && l.nodeId === node.id) addLegionXp(state, l, 10, true, onEvent);
      }
      if (involvesPlayer && onEvent) {
        onEvent({
          title: b.defId === state.playerNationId ? `${place}守城告捷` : `${place}攻勢受挫`,
          severity: 'important', nodeId: node.id, nationId: state.playerNationId
        });
      }
    }
    // 3-Way Battle Queue Fix: check if any other opposing legions remain stationed on this node
    setTimeout(() => {
      if (state.battles[node.id]) return;
      const present = state.legions.filter(l => !l.disbanded && totalTroops(l.troops) > 0 && l.nodeId === node.id && l.targetNodeId === null && l.mobilizeRem <= 0);
      for (const l of present) {
        const opp = present.find(o => o.nationId !== l.nationId && (!LGZ.Diplomacy || LGZ.Diplomacy.isAtWar(state, l.nationId, o.nationId)));
        if (opp) { startOrJoinBattle(state, node, l.nationId, onEvent); break; }
      }
    }, 0);
  }

  /* ==================== v1.7 NOMADIC BARBARIAN INVASIONS ==================== */
  function spawnBarbarianInvasion(state, spawnNode, onEvent) {
    if (!spawnNode || !LGZ.pickUnusedBarbarianTribe) return null;
    const tribeName = LGZ.pickUnusedBarbarianTribe(state);
    const barbCount = state.nations.filter(n => n.isBarbarian).length;
    const bCol = LGZ.BARBARIAN_COLORS[barbCount % LGZ.BARBARIAN_COLORS.length];
    const newId = state.nations.length;
    const daySec = LGZ.DAY_SEC || 2.6667;
    const curAbsYear = (state.baseYear || 400) + Math.floor(Math.floor((state.elapsedSec || 0) / daySec) / 360);
    const khanName = LGZ.generateBarbarianName ? LGZ.generateBarbarianName(state) : `${tribeName[0]}烈`;
    const khanSeed = Math.floor(Math.random() * 899999 + 100000);

    const nat = {
      id: newId, char: tribeName[0], name: tribeName, color: bCol,
      isPlayer: false, isSuzerain: false, isBarbarian: true, culture: 'nomad',
      nomadic: true, settleExemptRem: 0, roleLabel: '塞外蠻族',
      personality: 'raider', reputation: -25, isLucky: false, eliminated: false,
      gold: 380, grain: 850, grainCap: 1800, capitalId: spawnNode.id, aiTimer: 4, allowForcedDraft: false,
      monarch: { title: '大單于', name: khanName, clan: tribeName[0], seed: khanSeed, reignStartYear: curAbsYear, culture: 'nomad' }
    };
    state.nations.push(nat);

    if (LGZ.Talents) {
      const kt = LGZ.Talents.createTalent(state, {
        name: khanName, seed: khanSeed, culture: 'nomad', nationId: newId,
        nodeId: spawnNode.id, homeNodeId: spawnNode.id, role: 'monarch', roleTargetId: spawnNode.id, locked: true
      });
      nat.monarch.talentId = kt.id;
      if (Math.random() < 0.65) LGZ.Talents.assignRandomHobby(state, kt, Math.random, false);
    }
    if (LGZ.Diplomacy && LGZ.Diplomacy.initPairsForNation) {
      LGZ.Diplomacy.initPairsForNation(state, newId);
    }
    if (LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('barbarian');

    const rit = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    const legCount = rit <= 20 ? 3 : (rit <= 38 ? 2 : (Math.random() < 0.45 ? 2 : 1));
    const legSize = rit <= 25 ? 750 : 500;
    const comp = ratiosToComp({ inf: 24, arc: 25, cav: 45, siege: 6 }, legSize);
    const maxG = getLegionMaxGrain(comp);
    const legNames = [`${tribeName}狼騎`, `${tribeName}先鋒`, `${tribeName}鐵騎`];
    for (let i = 0; i < legCount; i++) {
      const leg = {
        id: nextLegionId++, nationId: newId, name: legNames[i] || `${tribeName}第${i + 1}部`,
        level: 1, trait: LGZ.LEGION_TRAITS[2], disbanded: false, isMinor: false, exiled: false,
        nodeId: spawnNode.id, targetNodeId: null, path: [], edgeIdx: -1, marchT: 0, marchDir: 1,
        retreating: false, mobilizeRem: 0, mobilizeDur: 0,
        maxTroops: legSize, targetComp: { ...comp }, troops: { ...comp },
        unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 }, skills: { def: 0, atk: 1, log: 0 }, skillPoints: 0, xp: 0,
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

    if (onEvent) {
      onEvent({
        title: `塞外急報！「${tribeName}」大單于 ${khanName} 率 ${legCount} 支胡騎自${spawnNode.baseName}叩關南下！`,
        severity: 'important', nodeId: spawnNode.id, nationId: state.playerNationId
      });
    }
    return nat;
  }

  function tickBarbarianInvasions(state, dt, onEvent) {
    const daySec = LGZ.DAY_SEC || 2.6667;
    const curDay = Math.floor((state.elapsedSec || 0) / daySec);
    if (state.nextBarbarianDay === undefined) state.nextBarbarianDay = 120;
    if (curDay < state.nextBarbarianDay) return;
    state.nextBarbarianDay = curDay + 60;

    const activeBarbs = state.nations.filter(n => n.isBarbarian && !n.eliminated).length;
    if (activeBarbs >= 3) return;
    const rit = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    const prob = Math.max(0.05, Math.min(0.65, 0.10 + ((50 - rit) / 10) * 0.10));
    if (Math.random() >= prob) return;

    const cx = state.worldW * 0.5, cy = state.worldH * 0.5;
    const wilds = state.nodes.filter(n => n.level < 0 && !state.battles[n.id]);
    const pool = wilds.length ? wilds : state.nodes.filter(n => n.ownerId === -2 && !state.battles[n.id]);
    if (!pool.length) return;
    pool.sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy));
    const edgePick = pool[Math.floor(Math.random() * Math.min(5, pool.length))];
    spawnBarbarianInvasion(state, edgePick, onEvent);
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

      const pers = nat.personality || 'virtuous';
      const eco = LGZ.Economy.computeNationEconomy(state, nat.id);
      const myLegions = state.legions.filter(l => !l.disbanded && l.nationId === nat.id);

      // Unsettled Nomadic Barbarian AI: raid nearest city until settling; eliminated only if all legions lost
      if (nat.nomadic) {
        if (!myLegions.length) {
          if (Dip) Dip.onNationEliminated(state, nat.id, onEvent);
          continue;
        }
        for (const l of myLegions) {
          if (l.grain < l.maxGrain * 0.6) l.grain = Math.min(l.maxGrain, l.grain + 120);
          if (l.targetNodeId !== null || state.battles[l.nodeId]) continue;
          const curNode = state.nodes[l.nodeId];
          const cityCands = state.nodes.filter(x => x.level > 0 && x.ownerId !== nat.id);
          cityCands.sort((a, b) => Math.hypot(a.x - curNode.x, a.y - curNode.y) - Math.hypot(b.x - curNode.x, b.y - curNode.y));
          for (const cand of cityCands.slice(0, 6)) {
            const pth = findNodePath(state, l.nodeId, cand.id, nat.id, false);
            if (pth && pth.length && pth.length <= 5) {
              if (orderMarchPath(state, l, cand.id, false)) break;
            }
          }
        }
        continue;
      }

      if (!eco.myCities.length) {
        if (Dip) Dip.onNationEliminated(state, nat.id, onEvent);
        continue;
      }
      const monthSec = LGZ.MONTH_SEC || 80;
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

      // 1. Macro-Economic Building, City Promotion, Pass Conversion & Capital Embassy
      const grainCritical = (eco.farmEff < 0.85 || nat.grain < upkeepPerMin * 2.0 || netGrainPerMin < 20);
      for (const c of eco.myCities) {
        if (c.task || state.battles[c.id]) continue;
        const meta = c.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(c.level)];

        // Promote City if eligible
        if (!c.isPass && meta.upReq && c.pop >= meta.upReq && nat.gold >= meta.upCost + 90) {
          // Guardian personality converts border chokepoints into Passes!
          const bordersOther = c.neighbors.some(nbId => state.nodes[nbId].ownerId !== nat.id && state.nodes[nbId].level > 0);
          if (c.level === 1 && (pers === 'guardian' || c.isMountainGap) && bordersOther && !c.isFamous && nat.gold >= 310) {
            nat.gold -= 220;
            c.task = { kind: 'promote_pass', elapsed: 0, duration: 60 };
          } else {
            nat.gold -= meta.upCost;
            c.task = { kind: 'promote_city', targetLevel: c.level + 1, elapsed: 0, duration: meta.upTime };
          }
          break;
        }

        // Build or Upgrade facilities
        if (nat.gold >= 135) {
          let pref = ['farm', 'market', 'housing', 'barracks', 'granary', 'defense'];
          if (grainCritical) pref = ['farm', 'housing', 'granary', 'market'];
          else if (pers === 'virtuous' || pers === 'pacifist') pref = ['farm', 'housing', 'market', 'defense', 'granary'];
          else if (pers === 'merchant') pref = ['market', 'embassy', 'farm', 'housing', 'granary'];
          else if (pers === 'guardian' || pers === 'isolationist') pref = ['defense', 'granary', 'farm', 'embassy', 'barracks'];
          else if (pers === 'hegemon' || pers === 'raider') pref = ['barracks', 'farm', 'market', 'defense'];
          else if (pers === 'opportunist') pref = ['embassy', 'market', 'farm', 'barracks'];

          if (c.buildings.length < meta.slots) {
            const pick = pref.find(t =>
              !c.buildings.some(b => b.type === t) &&
              (!c.isPass || LGZ.BUILDINGS[t].maxPass > 0) &&
              (!LGZ.BUILDINGS[t].capitalOnly || c.id === nat.capitalId)
            );
            if (pick) {
              const cost = LGZ.Economy.getBuildingCost(pick, 1);
              if (nat.gold >= cost + 60) {
                nat.gold -= cost;
                c.task = { kind: 'build', buildingType: pick, elapsed: 0, duration: LGZ.Economy.getBuildingTime(pick, 1) };
                break;
              }
            }
          } else {
            const upIdx = c.buildings.findIndex(b => {
              const maxL = c.isPass ? LGZ.BUILDINGS[b.type].maxPass : Math.min(LGZ.BUILDINGS[b.type].maxCity, c.level);
              return b.level < maxL && (grainCritical ? ['farm', 'housing', 'granary'].includes(b.type) : true);
            });
            if (upIdx >= 0) {
              const b = c.buildings[upIdx];
              const cost = LGZ.Economy.getBuildingCost(b.type, b.level + 1);
              if (nat.gold >= cost + 80) {
                nat.gold -= cost;
                c.task = { kind: 'upgrade_bldg', slotIdx: upIdx, elapsed: 0, duration: LGZ.Economy.getBuildingTime(b.type, b.level + 1) };
                break;
              }
            }
          }
        }
      }

      // 2. Recruitment, Recall & Expansion (+250 up to 2000, scaled to 50% army model)
      const cap = getLegionCap(state, nat.id);
      const econHealthy = !grainCritical && nat.gold >= 240 && netGrainPerMin >= 10;
      if (econHealthy && myLegions.length < cap) {
        const disbanded = state.legions.find(l => l.disbanded && l.nationId === nat.id && !l.isMinor);
        const spawnCity = eco.myCities.find(c => !state.battles[c.id] && getRecruitSpeedMul(state, nat.id, c) > 0);
        if (spawnCity) {
          if (disbanded && safePool >= totalTroops(disbanded.targetComp) + 120) {
            recallLegion(state, disbanded, spawnCity.id, onEvent, null);
          } else if (safePool >= R.minSize + 150) {
            const ratios = pers === 'hegemon'
              ? { inf: 50, arc: 20, cav: 15, siege: 15 }
              : { inf: 55, arc: 25, cav: 20, siege: 0 };
            createLegion(state, nat.id, spawnCity.id, ratios, '', onEvent, null);
          }
        }
      } else if (econHealthy && safePool >= R.stepSize + 180 && nat.gold >= 260) {
        const maxDesired = pers === 'hegemon' ? 1750 : (diff.canGroup ? 1500 : 1250);
        const expandable = myLegions.find(l =>
          l.mobilizeRem <= 0 && l.targetNodeId === null && l.maxTroops < maxDesired &&
          state.nodes[l.nodeId].ownerId === nat.id && !state.battles[l.nodeId]
        );
        if (expandable) expandLegion(state, expandable, pers === 'hegemon' && expandable.troops.siege < 80 ? 'siege' : 'proportional', onEvent, null);
      }

      // 3. Diplomatic AI (Envoys, Trade/Spy, Alliances, Truces, Wars)
      if (Dip) {
        const usedEnvoys = state.envoys.filter(e => e.nationId === nat.id).length;
        const envCap = Dip.getEnvoyCap(state, nat.id);
        if (usedEnvoys < envCap) {
          const others = state.nations.filter(o => o.id !== nat.id && !o.eliminated && !Dip.isAtWar(state, nat.id, o.id) && !Dip.getActiveEnvoyTo(state, nat.id, o.id));
          if (others.length) {
            const pick = others[Math.floor(Math.random() * others.length)];
            const mission = pers === 'opportunist' ? 'spy' : (pers === 'hegemon' && Math.random() < 0.5 ? 'spy' : 'trade');
            Dip.dispatchEnvoy(state, nat.id, pick.id, mission, null);
          }
        }

        // Check stationed envoys for Alliance or Truce (NEVER force player without consent!)
        for (const ev of state.envoys.filter(e => e.nationId === nat.id && e.state === 'stationed')) {
          const targetId = ev.targetNationId;
          const pair = Dip.getPair(state, nat.id, targetId);
          if ((pers === 'guardian' || pers === 'virtuous') && !Dip.areAllied(state, nat.id, targetId) && !Dip.isAtWar(state, nat.id, targetId)) {
            if (targetId === state.playerNationId) {
              if (pair && pair.rel >= 15 && (pair.propCool || 0) <= 0 && Math.random() < 0.18) {
                pair.propCool = 260;
                if (onEvent) onEvent({ title: `${nat.name}遣使求盟，願與我方結為同盟`, severity: 'important', nodeId: nat.capitalId, nationId: state.playerNationId, kind: 'ai_proposal', fromNationId: nat.id, treatyKind: 'alliance' });
              }
            } else {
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
                  if (onEvent) onEvent({ title: `${nat.name}遣使請和，願與我方停戰 90 日`, severity: 'important', nodeId: nat.capitalId, nationId: state.playerNationId, kind: 'ai_proposal', fromNationId: nat.id, treatyKind: 'truce' });
                }
              } else {
                const evalTr = Dip.evaluateTreaty(state, nat.id, targetId, 'truce');
                if (evalTr.accepted) Dip.executeTreaty(state, nat.id, targetId, 'truce', 0, onEvent);
              }
            }
          }
        }

        // Active Opportunistic War Declaration
        const activeWars = state.nations.filter(o => o.id !== nat.id && !o.eliminated && Dip.isAtWar(state, nat.id, o.id)).length;
        if (!nat.isSuzerain && activeWars === 0 && myLegions.length >= 1) {
          const readySum = myLegions.filter(l => l.mobilizeRem <= 0 && !state.battles[l.nodeId]).reduce((s, l) => s + getLegionCombatPower(state, l), 0);
          const warProb = (pers === 'hegemon' || pers === 'raider') ? 0.30 : (pers === 'opportunist' ? 0.22 : (['pacifist', 'isolationist'].includes(pers) ? 0.015 : (pers === 'merchant' ? 0.025 : (pers === 'guardian' ? 0.04 : 0.08))));
          if (readySum >= 700 && Math.random() < warProb) {
            for (const c of eco.myCities) {
              const nbMajor = c.neighbors.map(id => state.nodes[id]).find(nb => nb.ownerId >= 0 && nb.ownerId !== nat.id && !Dip.areAllied(state, nat.id, nb.ownerId));
              if (nbMajor) {
                const targId = nbMajor.ownerId;
                const p = Dip.getPair(state, nat.id, targId);
                const enemyPow = state.legions.filter(o => !o.disbanded && o.nationId === targId).reduce((s, o) => s + getLegionCombatPower(state, o), 0);
                if (p && p.truceRem <= 0 && readySum >= enemyPow * 0.9 && Dip.canDeclareWar(state, nat.id, targId).ok) {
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

      // AI Garrison Awareness: when owning >= 2 legions, reserve ~30% (at least 1) to garrison capital / frontline pass
      const garrisonReserveIds = new Set();
      if (!nat.nomadic && myLegions.length >= 2 && eco.myCities.length >= 1) {
        const wantGuard = Math.max(1, Math.floor(myLegions.length * 0.32));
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

        // Step A: Defend besieged friendly city first (even garrison reserves can sally to relieve nearby siege!)
        if (besiegedFriend && besiegedFriend.id !== l.nodeId && curTot >= 300) {
          if (orderMarchPath(state, l, besiegedFriend.id, false)) { orderedThisTick.add(l.id); continue; }
        }

        // Hold key stronghold if designated as garrison reserve
        if (garrisonReserveIds.has(l.id)) continue;

        // Step B: Return to friendly city if low grain or badly battered
        if (l.grain < l.maxGrain * 0.42 || curTot < l.maxTroops * 0.55) {
          if (curNode.ownerId !== nat.id && eco.myCities.length) {
            orderMarchPath(state, l, eco.myCities[0].id, false);
            orderedThisTick.add(l.id);
          }
          continue;
        }

        // Group ready legions at this node up to maxGroup (excluding garrison reserves)
        const groupList = diff.canGroup
          ? myLegions.filter(o => !orderedThisTick.has(o.id) && !garrisonReserveIds.has(o.id) && o.nodeId === l.nodeId && o.targetNodeId === null && o.mobilizeRem <= 0 && !state.battles[o.nodeId]).slice(0, maxGroup)
          : [l];
        const stackedPower = groupList.reduce((s, o) => s + getLegionCombatPower(state, o), 0);

        // Step C: Scan up to 3 hops for War Enemies or Soft Minor City-States (Suzerain caps at 3 cities & defends domain)
        let bestTarget = null;
        let bestScore = -1;
        const suzAtCap = nat.isSuzerain && eco.myCities.length >= 3;
        const candidates = state.nodes.filter(x => {
          if (x.level <= 0 || x.id === l.nodeId) return false;
          if (x.ownerId === -2) return !suzAtCap;
          if (x.ownerId >= 0 && x.ownerId !== nat.id && Dip && Dip.isAtWar(state, nat.id, x.ownerId)) {
            if (suzAtCap && !state.nations[x.ownerId]?.isBarbarian) return false;
            return true;
          }
          return false;
        });
        candidates.sort((a, b) => Math.hypot(a.x - curNode.x, a.y - curNode.y) - Math.hypot(b.x - curNode.x, b.y - curNode.y));
        for (const cand of candidates.slice(0, 8)) {
          const pth = findNodePath(state, l.nodeId, cand.id, nat.id, false);
          if (!pth || !pth.length || pth.length > 3) continue;
          const defPow = state.legions
            .filter(o => !o.disbanded && o.nodeId === cand.id && o.targetNodeId === null)
            .reduce((s, o) => s + getLegionCombatPower(state, o), 0) + getCityGarrisonPower(cand, state);
          const ratioReq = cand.ownerId >= 0 ? 1.02 : (cand.isFamous ? 1.04 : 1.08);
          if (stackedPower > defPow * ratioReq) {
            const score = (cand.ownerId >= 0 ? 400 : 220) + (cand.isFamous ? 80 : 0) - pth.length * 60 + (stackedPower - defPow) * 0.2;
            if (score > bestScore) { bestScore = score; bestTarget = cand.id; }
          }
        }

        if (bestTarget !== null) {
          for (const o of groupList) {
            if (orderMarchPath(state, o, bestTarget, false)) orderedThisTick.add(o.id);
          }
          continue;
        }

        // Step D: Reclaim adjacent Lv.-1 wilderness or ancient famous ruin (Suzerain stops expanding at 3 cities)
        if (nat.isSuzerain && eco.myCities.length >= 3) continue;
        const wildNb = curNode.neighbors.find(id =>
          (state.nodes[id].level === -1 || (state.nodes[id].level < 0 && state.nodes[id].isFamousRuin)) &&
          !state.nodes[id].task
        );
        if (wildNb !== undefined) {
          const wn = state.nodes[wildNb];
          const wMeta = LGZ.LEVEL_META[String(wn.level)];
          if (wMeta && nat.gold >= wMeta.clearCost + 90) {
            if (orderMarchPath(state, l, wildNb, false)) {
              nat.gold -= wMeta.clearCost;
              wn.task = { kind: 'reclaim', byNationId: nat.id, elapsed: 0, duration: wMeta.clearTime };
              orderedThisTick.add(l.id);
              continue;
            }
          }
        }
      }
    }
  }

  LGZ.Military = {
    syncIds, getBarracksLevel, getRecruitSpeedMul, pickLegionSkill, addLegionXp, totalTroops, getLegionCombatPower, getLegionCap, getLegionMaxGrain, getLegionUpkeepPerSec, getLegionMonthlyUpkeep, getLegionSpeed, getCompGoldCost,
    ratiosToComp, getAvailableDraftPop, deductPopulation, returnPopulation,
    findNodePath, estimatePathDays,
    createLegion, expandLegion, shrinkLegion, renameLegion, disbandLegion, recallLegion,
    canStationAt, orderMarchPath, triggerRetreat, isPassSupplied, getCityWallLevel, getCityGarrisonPower, getSackPreview, sackCity, razeCity,
    initMinorGarrisons, spawnBarbarianInvasion, tickBarbarianInvasions, tickMilitary, tickAI
  };
})();
