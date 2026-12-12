window.LGZ = window.LGZ || {};

(function() {
  'use strict';
  const SAVE_PREFIX = 'lieguozhi_save_v10_slot_';

  /* ==================== PREREQUISITE & ACTIVE CAPSTONE HELPERS ==================== */
  function isBuildingActive(city, type) {
    if (!city || !city.buildings) return false;
    const b = city.buildings.find(x => x.type === type);
    if (!b || (b.level || 0) <= 0) return false;
    const bm = LGZ.BUILDINGS && LGZ.BUILDINGS[type];
    if (bm && bm.prereqs && bm.prereqs.length) {
      for (const req of bm.prereqs) {
        const rb = city.buildings.find(x => x.type === req);
        if (!rb || (rb.level || 0) <= 0) return false;
      }
    }
    return true;
  }

  function getEffectiveBuildingLevel(city, type) {
    if (!isBuildingActive(city, type)) return 0;
    const b = city.buildings.find(x => x.type === type);
    return b ? (b.level || 0) : 0;
  }

  function getMissingPrereqs(city, type) {
    const bm = LGZ.BUILDINGS && LGZ.BUILDINGS[type];
    if (!bm || !bm.prereqs || !bm.prereqs.length) return [];
    const missing = [];
    for (const req of bm.prereqs) {
      const rb = city && city.buildings ? city.buildings.find(x => x.type === req) : null;
      if (!rb || (rb.level || 0) <= 0) missing.push(req);
    }
    return missing;
  }

  function getDependentCapstones(city, type) {
    if (!city || !city.buildings) return [];
    return city.buildings.filter(b => {
      const bm = LGZ.BUILDINGS && LGZ.BUILDINGS[b.type];
      return bm && bm.prereqs && bm.prereqs.includes(type);
    });
  }

  function stripCapitalOnlyBuildings(city) {
    if (!city || !city.buildings) return [];
    const removed = [];
    city.buildings = city.buildings.filter(b => {
      const bm = LGZ.BUILDINGS && LGZ.BUILDINGS[b.type];
      if (bm && bm.capitalOnly) {
        removed.push(b.type);
        return false;
      }
      return true;
    });
    return removed;
  }

  function getAcademyMul(city) {
    const lvl = getEffectiveBuildingLevel(city, 'academy');
    return 1.0 + lvl * 0.05; // +5% per level (up to +20%) on all local building outputs & speeds
  }

  function getNationArmoryXpMul(state, nationId) {
    let sum = 0;
    for (const c of state.nodes) {
      if (c.ownerId === nationId && c.level > 0) {
        sum += getEffectiveBuildingLevel(c, 'armory');
      }
    }
    const aura = LGZ.Talents ? LGZ.Talents.getNationAuraMods(state, nationId) : { natXpPct: 0 };
    return 1.0 + Math.min(0.24, sum * 0.04) + (aura.natXpPct || 0);
  }
  // Keep legacy alias pointing to Armory XP bonus
  const getNationAcademyXpMul = getNationArmoryXpMul;

  function getNationArmoryMaxLvl(state, nationId) {
    let best = 0;
    for (const c of (state.nodes || [])) {
      if (c.ownerId === nationId && c.level > 0) {
        const lv = getEffectiveBuildingLevel(c, 'armory');
        if (lv > best) best = lv;
      }
    }
    return best;
  }

  function getNationRecruitDiscount(state, nationId) {
    const best = getNationArmoryMaxLvl(state, nationId);
    return Math.min(0.15, best * 0.05); // -5% per max active Armory level (up to -15%)
  }

  function getNationDiplomacyDiscount(state, nationId) {
    const nat = state.nations && state.nations[nationId];
    const cap = (nat && nat.capitalId >= 0) ? state.nodes[nat.capitalId] : null;
    if (!cap || cap.ownerId !== nationId || cap.level <= 0) return 0;
    const embLvl = getEffectiveBuildingLevel(cap, 'embassy');
    return Math.min(0.30, embLvl * 0.10); // -10% per active Embassy level (up to -30%)
  }

  function getNodePosthouseLvl(city) {
    return getEffectiveBuildingLevel(city, 'posthouse');
  }

  function getNationPosthouseBonus(state, nationId) {
    let best = 0, total = 0;
    for (const c of (state.nodes || [])) {
      if (c.ownerId === nationId && c.level > 0) {
        const lv = getEffectiveBuildingLevel(c, 'posthouse');
        if (lv > best) best = lv;
        total += lv;
      }
    }
    return { maxLvl: best, totalLvl: total, envoySpeedMul: 1.0 + Math.min(0.36, best * 0.12) };
  }

  function getCapitalTempleLvl(state, nationId) {
    const nat = state.nations && state.nations[nationId];
    const cap = (nat && nat.capitalId >= 0) ? state.nodes[nat.capitalId] : null;
    if (!cap || cap.ownerId !== nationId || cap.level <= 0) return 0;
    return getEffectiveBuildingLevel(cap, 'temple');
  }

  function getNationAcademyTotalLvl(state, nationId) {
    let sum = 0;
    for (const c of state.nodes) {
      if (c.ownerId === nationId && c.level > 0) {
        sum += getEffectiveBuildingLevel(c, 'academy');
      }
    }
    return sum;
  }

  function isCapitalOrRoyalSeat(nat, c) {
    return !!(nat && c && (nat.capitalId === c.id || (nat.isSuzerain && c.royalSeat)));
  }

  function canCityBuild(state, node, nationId, taskKind) {
    const nat = state.nations && state.nations[nationId];
    if (!nat || !node) return { ok: false, reason: '無效城邑' };
    if (nat.gold < 0) return { ok: false, reason: '舉債期間暫停興建，請先償清赤字' };
    if (nat.grainStatus === 'yellow' || nat.grainStatus === 'red') {
      return { ok: false, reason: '國糧告急，暫停耗糧興建' };
    }
    if (taskKind === 'reclaim') return { ok: true };
    if (node.level > 0) {
      const hasGov = !!(node.governorId && LGZ.Talents && (() => {
        const g = LGZ.Talents.getTalentById(state, node.governorId);
        return g && g.alive && g.nationId === nationId;
      })());
      const isCap = (node.id === nat.capitalId);
      if (!hasGov && !isCap) {
        return { ok: false, reason: '本城無城主坐鎮，暫不可興建或升格' };
      }
    }
    return { ok: true };
  }

  function performTempleRitual(state, nationId, onEvent, opts) {
    const nat = state.nations && state.nations[nationId];
    if (!nat || nat.eliminated) return { ok: false, reason: '國家無效' };
    const o = opts || {};
    const mode = o.mode || 'temple'; // 'simple' (露壇簡祭) | 'temple' (宗廟大祭)
    const templeLvl = getCapitalTempleLvl(state, nationId);
    if (mode === 'temple' && templeLvl <= 0) return { ok: false, reason: '國都尚未建成宗廟（或前置設施停擺）' };
    if (!o.fromCourt && (nat.templeRitualCd || 0) > 0) {
      const daysLeft = LGZ.secToDays ? LGZ.secToDays(nat.templeRitualCd) : Math.ceil(nat.templeRitualCd);
      return { ok: false, reason: `歲祭禮期未屆（尚需 ${daysLeft} 日）` };
    }
    const goldCost = mode === 'simple' ? 30 : 80;
    const grainCost = mode === 'simple' ? 20 : 60;
    if (nat.gold < goldCost) return { ok: false, reason: `國庫不足 ${goldCost} 金` };
    if (grainCost > 0 && nat.grain < grainCost && !o.fromCourt) return { ok: false, reason: `國糧不足 ${grainCost} 糧` };

    nat.gold -= goldCost;
    nat.grain = Math.max(0, nat.grain - grainCost);
    const daySec = LGZ.DAY_SEC || (150 / 90);
    nat.templeRitualCd = 360 * daySec;

    let blessedCnt = 0;
    // Fixed unit bug: devotionRem is tracked in game-days (decremented by dDays in talents.js)
    const devDays = mode === 'simple' ? 180 : (180 + templeLvl * 60);
    for (const t of (state.talents || [])) {
      if (!t.alive || t.nationId !== nationId || t.role === 'idle') continue;
      if (mode === 'simple') {
        t.resentment = Math.max(0, (t.resentment || 0) - 1);
        t.devotionRem = Math.max(t.devotionRem || 0, devDays);
      } else {
        t.resentment = 0;
        t.devotionRem = Math.max(t.devotionRem || 0, devDays);
        if (LGZ.Talents && LGZ.Talents.addRenown) LGZ.Talents.addRenown(state, t, 6 + templeLvl * 2);
      }
      blessedCnt++;
    }
    if (LGZ.Diplomacy) {
      LGZ.Diplomacy.adjustReputation(state, nationId, mode === 'simple' ? 1 : (1 + templeLvl));
    }
    if (mode === 'temple' && nationId === state.playerNationId) {
      state.templePrayerBonus = Math.min(3, (state.templePrayerBonus || 0) + templeLvl);
    }
    if (nationId === state.playerNationId && !o.silent && LGZ.Sound && LGZ.Sound.triggerCue) {
      LGZ.Sound.triggerCue('temple');
    }

    if (onEvent && nationId === state.playerNationId && !o.silent) {
      onEvent({
        title: mode === 'simple'
          ? `歲末露壇簡祭禮成，朝臣 ${blessedCnt} 人怨氣稍減、獲「歸心」之志（180 日）`
          : `國都宗廟大祭禮成！朝臣 ${blessedCnt} 人盡釋前嫌、獲「歸心」之志（${devDays} 日），並祈願四時風調雨順`,
        severity: 'important', nodeId: nat.capitalId, nationId
      });
    }
    return { ok: true, blessedCnt, mode, devDays };
  }

  function getCityPopCap(state, c) {
    const meta = c.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(c.level)];
    if (!meta || meta.popCap <= 0) return 0;
    const houseLvl = (c.buildings.find(b => b.type === 'housing') || { level: 0 }).level;
    let mul = 1.0;
    const nat = c.ownerId >= 0 ? state.nations[c.ownerId] : null;
    if (isCapitalOrRoyalSeat(nat, c)) mul += LGZ.CAPITAL_BONUS.popCapPct * (nat.isLucky ? 2 : 1);
    if (c.isFamous && c.famousType === 'pop') mul += LGZ.FAMOUS_TYPES.pop.popCapPct;
    if (LGZ.Talents) mul += LGZ.Talents.getCityGovMods(state, c).cityPopCapPct;
    return Math.round((meta.popCap + houseLvl * 250) * Math.max(0.5, mul));
  }

  function getCityPopRateMul(state, c) {
    let mul = getAcademyMul(c);
    const nat = c.ownerId >= 0 ? state.nations[c.ownerId] : null;
    if (isCapitalOrRoyalSeat(nat, c)) mul += LGZ.CAPITAL_BONUS.popRatePct * (nat.isLucky ? 2 : 1);
    if (c.isFamous && c.famousType === 'pop') mul += LGZ.FAMOUS_TYPES.pop.popRatePct;
    if (LGZ.Talents) {
      mul += LGZ.Talents.getCityGovMods(state, c).cityPopRatePct;
      if (nat) mul += LGZ.Talents.getNationAuraMods(state, nat.id).natPopRatePct;
    }
    const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
    const wPopMul = (wEff && wEff.popRateMul !== undefined) ? wEff.popRateMul : 1.0;
    return Math.max(0.25, mul * wPopMul);
  }

  function getCourtUpkeep(state, nationId, grossGoldMo, grossGrainMo) {
    const nat = state.nations[nationId];
    const tiers = LGZ.COURT_TIERS || {};
    if (!nat || nat.isSuzerain || nat.nomadic || nat.isBarbarian) {
      return { goldPerMonth: 0, grainPerMonth: 0, tier: null };
    }
    const cityCnt = state.nodes ? state.nodes.filter(n => n.ownerId === nationId && n.level > 0).length : 1;
    const tierKey = LGZ.getAutoCourtTier ? LGZ.getAutoCourtTier(cityCnt, nat) : 'nan';
    const tier = tiers[tierKey] || tiers.nan || { id: 'nan', rankChar: '男', name: '男爵之制', short: '男', goldFlat: 6, goldPct: 0, grainFlat: 8, grainPct: 0, summitBonus: 0, repPerMonth: 0 };
    const goldPerMonth = Math.round(tier.goldFlat || 6);
    const grainPerMonth = Math.round(tier.grainFlat || 8);
    return { goldPerMonth, grainPerMonth, tier };
  }

  function getCityCivGrainPerMonth(c) {
    if (!c || c.level <= 0) return 0;
    const flatScale = (LGZ.MONTH_SEC || 50) / 80;
    return Math.round((c.pop || 0) * 0.064 * flatScale);
  }

  function getTaskGrainCost(goldCost) {
    return Math.round((goldCost || 0) * 0.5);
  }

  function getTaskCorveePop(task, node) {
    if (!task || !node || node.level <= 0) return 0;
    if (task.kind === 'reclaim') return 0;
    const desired = (task.kind === 'promote_city' || task.kind === 'promote_pass') ? 220 : (task.kind === 'upgrade_bldg' ? 120 : 100);
    const safeMax = Math.floor(Math.max(0, (node.pop || 0) - 120) * 0.25);
    return Math.max(0, Math.min(desired, safeMax));
  }

  function computeNationEconomy(state, nationId) {
    const nat = state.nations[nationId];
    const myCities = state.nodes.filter(n => n.ownerId === nationId && n.level > 0);
    let totalPop = 0, totalFarmLvl = 0, totalMarketLvl = 0, totalGranaryLvl = 0, totalIrrigLvl = 0, tradeLinks = 0;

    const cityMetrics = myCities.map(c => {
      totalPop += Math.floor(c.pop);
      let cFarm = 0, cMarket = 0, cLinks = 0;
      const cIrrig = getEffectiveBuildingLevel(c, 'irrigation');
      const cPost = getEffectiveBuildingLevel(c, 'posthouse');
      totalIrrigLvl += cIrrig;
      for (const b of c.buildings) {
        if (b.type === 'farm') { totalFarmLvl += b.level; cFarm += b.level; }
        if (b.type === 'market') { totalMarketLvl += b.level; cMarket += b.level; }
        if (b.type === 'granary') totalGranaryLvl += b.level;
      }
      if (cMarket > 0) {
        for (const nbId of c.neighbors) {
          const nb = state.nodes[nbId];
          if (nb.level > 0 && nb.ownerId !== -1 && !state.battles[nb.id]) { tradeLinks++; cLinks++; }
        }
      }
      return { c, cFarm, cMarket, cLinks, cIrrig, cPost };
    });

    const minFarmers = Math.max(300, totalFarmLvl * 600 - totalIrrigLvl * 120);
    let farmEff = 1.0, farmTag = '平收', farmWarn = false;
    if (totalPop < minFarmers) {
      farmEff = Math.max(0.35, totalPop / minFarmers);
      farmTag = `缺耕 ${Math.round((farmEff - 1) * 100)}%`;
      farmWarn = true;
    } else {
      const bonus = Math.min(0.45, ((totalPop - minFarmers) / minFarmers) * 0.25);
      farmEff = 1 + bonus;
      farmTag = bonus > 0.03 ? `豐收 +${Math.round(bonus * 100)}%` : '平收';
    }

    const laborRatio = 0.6 + 0.4 * Math.min(1.2, totalPop / Math.max(1, myCities.length * 1000));
    const monthSec = LGZ.MONTH_SEC || 50;
    const mScale = monthSec / 60;
    let grainPerMonth = 0, goldPerMonth = 0, civGrainPerMonth = 0;

    const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : { grainMul: (state.seasonIdx === 2 ? 1.15 : 1.0) };
    const aura = LGZ.Talents ? LGZ.Talents.getNationAuraMods(state, nationId) : { natGrainPct: 0, natGoldPct: 0 };
    for (const { c, cFarm, cMarket, cLinks, cIrrig, cPost } of cityMetrics) {
      const isCap = isCapitalOrRoyalSeat(nat, c);
      const acMul = getAcademyMul(c);
      const gov = LGZ.Talents ? LGZ.Talents.getCityGovMods(state, c) : { cityGrainPct: 0, cityGoldPct: 0 };
      let gMul = acMul + gov.cityGrainPct + aura.natGrainPct + cIrrig * 0.10, gFlat = 0;
      let mMul = acMul + gov.cityGoldPct + aura.natGoldPct, mFlat = 0;
      if (isCap) {
        const lMul = nat.isLucky ? 2 : 1;
        gMul += LGZ.CAPITAL_BONUS.grainPct * lMul;
        mMul += LGZ.CAPITAL_BONUS.goldPct * lMul;
      }
      if (c.isFamous && c.famousType === 'agri') { gMul += LGZ.FAMOUS_TYPES.agri.grainPct; gFlat += LGZ.FAMOUS_TYPES.agri.grainFlat; }
      if (c.isFamous && c.famousType === 'trade') { mMul += LGZ.FAMOUS_TYPES.trade.goldPct; mFlat += LGZ.FAMOUS_TYPES.trade.goldFlat; }

      const cityWeatherMul = (wEff.grainMul < 1.0 && cIrrig > 0)
        ? (wEff.grainMul + (1.0 - wEff.grainMul) * Math.min(0.75, cIrrig * 0.25))
        : (wEff.grainMul || 1.0);
      const linkGold = 5 + cPost * 3;
      const baseG = (32 + cFarm * 78) * farmEff * mScale;
      const baseM = (20 + cMarket * 30 + cLinks * linkGold) * laborRatio * mScale;
      grainPerMonth += (baseG * Math.max(0.4, gMul) + gFlat) * cityWeatherMul;
      goldPerMonth += baseM * Math.max(0.4, mMul) + mFlat;
      civGrainPerMonth += getCityCivGrainPerMonth(c);
    }

    if (nat && nat.isSuzerain && LGZ.getRitualEraMeta) {
      const rMul = LGZ.getRitualEraMeta(state.ritualLaw !== undefined ? state.ritualLaw : 50).mul;
      grainPerMonth *= rMul;
      goldPerMonth *= rMul;
    }
    if (nat && !nat.isPlayer && !nat.isSuzerain && LGZ.AI_DIFFICULTIES) {
      const diffMeta = LGZ.AI_DIFFICULTIES[state.aiDifficulty || 'standard'];
      const bMul = (diffMeta && diffMeta.bonusMul) ? diffMeta.bonusMul : 1.0;
      if (bMul !== 1.0) {
        grainPerMonth *= bMul;
        goldPerMonth *= bMul;
      }
    }

    const grossGrainPerMonth = Math.round(grainPerMonth);
    const grossGoldPerMonth = Math.round(goldPerMonth);

    const court = getCourtUpkeep(state, nationId, grossGoldPerMonth, grossGrainPerMonth);
    const aiRelief = (nat && !nat.isPlayer && !nat.eliminated) ? 0.85 : 1.0;
    const courtGoldPerMonth = Math.round(court.goldPerMonth * aiRelief);
    const courtGrainPerMonth = court.grainPerMonth;

    const payrollPerMonth = Math.round((LGZ.Talents ? LGZ.Talents.getNationPayrollPerMonth(state, nationId) : 0) * aiRelief);
    let milGoldPerMonth = 0;
    let milGrainPerMonth = 0;
    for (const l of (state.legions || [])) {
      if (!l.disbanded && !l.isMinor && l.nationId === nationId && LGZ.Military) {
        if (LGZ.Military.getLegionMonthlyUpkeep) {
          const up = LGZ.Military.getLegionMonthlyUpkeep(l, state);
          milGoldPerMonth += up.goldPerMonth;
          milGrainPerMonth += up.grainPerMonth;
        } else {
          const tr = LGZ.Military.totalTroops(l.troops);
          milGoldPerMonth += tr * 0.016 * mScale * (l.isRoyalGuard ? 0.65 : 1.0);
          milGrainPerMonth += LGZ.Military.getLegionUpkeepPerSec(l, state) * monthSec;
        }
      }
    }
    milGoldPerMonth = Math.round(milGoldPerMonth * aiRelief);
    milGrainPerMonth = Math.round(milGrainPerMonth);

    const grainCap = 1200 + myCities.length * 400 + totalGranaryLvl * 500;
    const finalGrain = Math.round(grossGrainPerMonth - civGrainPerMonth - courtGrainPerMonth);
    const netGrainPerMonth = finalGrain - milGrainPerMonth;
    const finalGold = Math.round(grossGoldPerMonth - payrollPerMonth - milGoldPerMonth - courtGoldPerMonth);
    return {
      totalPop, minFarmers, farmEff, farmTag, farmWarn, laborRatio, grainCap,
      grossGrainPerMonth, civGrainPerMonth, courtGrainPerMonth, milGrainPerMonth,
      grainPerMonth: finalGrain, netGrainPerMonth,
      grossGoldPerMonth, payrollPerMonth, milGoldPerMonth, courtGoldPerMonth, goldPerMonth: finalGold,
      grainPerMin: finalGrain, grossGoldPerMin: grossGoldPerMonth, payrollPerMin: payrollPerMonth, milGoldPerMin: milGoldPerMonth, goldPerMin: finalGold,
      myCities
    };
  }

  function getCityYields(state, c) {
    if (!c || c.level <= 0) {
      return { grossGrainPerMonth: 0, civGrainPerMonth: 0, grainPerMonth: 0, goldPerMonth: 0, grainPerMin: 0, goldPerMin: 0, tradeLinks: 0, laborRatio: 1.0 };
    }
    const nat = c.ownerId >= 0 ? state.nations[c.ownerId] : null;
    const eco = nat ? computeNationEconomy(state, nat.id) : { farmEff: 1.0, myCities: [c], totalPop: c.pop, laborRatio: 1.0 };
    const cFarm = (c.buildings.find(b => b.type === 'farm') || { level: 0 }).level;
    const cMarket = (c.buildings.find(b => b.type === 'market') || { level: 0 }).level;
    const cIrrig = getEffectiveBuildingLevel(c, 'irrigation');
    const cPost = getEffectiveBuildingLevel(c, 'posthouse');
    let cLinks = 0;
    if (cMarket > 0) {
      for (const nbId of c.neighbors) {
        const nb = state.nodes[nbId];
        if (nb.level > 0 && nb.ownerId !== -1 && !state.battles[nb.id]) cLinks++;
      }
    }
    const laborRatio = eco.laborRatio || (0.6 + 0.4 * Math.min(1.2, (eco.totalPop || c.pop) / Math.max(1, (eco.myCities.length || 1) * 1000)));
    const mScale = (LGZ.MONTH_SEC || 50) / 60;
    const isCap = isCapitalOrRoyalSeat(nat, c);
    const lMul = (nat && nat.isLucky) ? 2 : 1;
    const acMul = getAcademyMul(c);
    const gov = LGZ.Talents ? LGZ.Talents.getCityGovMods(state, c) : { cityGrainPct: 0, cityGoldPct: 0 };
    const aura = (nat && LGZ.Talents) ? LGZ.Talents.getNationAuraMods(state, nat.id) : { natGrainPct: 0, natGoldPct: 0 };
    let gMul = acMul + gov.cityGrainPct + aura.natGrainPct + cIrrig * 0.10 + (isCap ? LGZ.CAPITAL_BONUS.grainPct * lMul : 0);
    let mMul = acMul + gov.cityGoldPct + aura.natGoldPct + (isCap ? LGZ.CAPITAL_BONUS.goldPct * lMul : 0);
    let gFlat = 0, mFlat = 0;
    if (c.isFamous && c.famousType === 'agri') { gMul += LGZ.FAMOUS_TYPES.agri.grainPct; gFlat += LGZ.FAMOUS_TYPES.agri.grainFlat; }
    if (c.isFamous && c.famousType === 'trade') { mMul += LGZ.FAMOUS_TYPES.trade.goldPct; mFlat += LGZ.FAMOUS_TYPES.trade.goldFlat; }
    const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : { grainMul: 1.0 };
    const cityWeatherMul = (wEff.grainMul < 1.0 && cIrrig > 0)
      ? (wEff.grainMul + (1.0 - wEff.grainMul) * Math.min(0.75, cIrrig * 0.25))
      : (wEff.grainMul || 1.0);
    const rMul = (nat && nat.isSuzerain && LGZ.getRitualEraMeta) ? LGZ.getRitualEraMeta(state.ritualLaw !== undefined ? state.ritualLaw : 50).mul : 1.0;
    const linkGold = 5 + cPost * 3;
    const grossGrainPerMonth = Math.round(((32 + cFarm * 78) * (eco.farmEff || 1) * mScale * Math.max(0.4, gMul) + gFlat) * rMul * cityWeatherMul);
    const civGrainPerMonth = getCityCivGrainPerMonth(c);
    const grainPerMonth = grossGrainPerMonth - civGrainPerMonth;
    const goldPerMonth = Math.round(((20 + cMarket * 30 + cLinks * linkGold) * laborRatio * mScale * Math.max(0.4, mMul) + mFlat) * rMul);
    return { grossGrainPerMonth, civGrainPerMonth, grainPerMonth, goldPerMonth, grainPerMin: grainPerMonth, goldPerMin: goldPerMonth, tradeLinks: cLinks, laborRatio };
  }

  function getLocalGrainCap(city, state) {
    const granaryLvl = (city.buildings.find(b => b.type === 'granary') || { level: 0 }).level;
    const mul = (state && LGZ.Talents) ? (1 + LGZ.Talents.getCityGovMods(state, city).cityGranaryPct) : 1;
    return Math.round((320 + granaryLvl * 260) * Math.max(0.5, mul));
  }

  function getBuildingCost(type, nextLevel) {
    const bm = LGZ.BUILDINGS[type];
    return Math.round((bm.baseCost * Math.pow(1.45, nextLevel - 1)) / 10) * 10;
  }

  function getBuildingTime(type, nextLevel) {
    const bm = LGZ.BUILDINGS[type];
    return Math.round(bm.baseTime + (nextLevel - 1) * 15);
  }

  function getPassConvertPreview(state, node) {
    if (!node) return { refund: 0, demolishedNames: [], overflowPop: 0, passCap: 500 };
    const keepTypes = ['granary', 'defense', 'barracks', 'armory'];
    let refund = 0;
    const demolishedNames = [];
    for (const b of (node.buildings || [])) {
      if (keepTypes.includes(b.type)) continue;
      let spent = 0;
      for (let lv = 1; lv <= b.level; lv++) spent += getBuildingCost(b.type, lv);
      refund += Math.round(spent * 0.5);
      const bm = LGZ.BUILDINGS[b.type];
      demolishedNames.push(bm ? `${bm.name} ${b.level} 級` : b.type);
    }
    const simNode = Object.assign({}, node, {
      isPass: true, level: 2,
      buildings: (node.buildings || []).filter(b => keepTypes.includes(b.type))
    });
    const passCap = getCityPopCap(state, simNode);
    const overflowPop = Math.max(0, Math.floor((node.pop || 0) - passCap));
    return { refund, demolishedNames, overflowPop, passCap };
  }

  /* ==================== BUILD QUEUE & DEMOLITION ==================== */
  function enqueueCityTask(state, node, nationId, task) {
    const nat = state.nations[nationId];
    if (!nat || !node) return false;
    const check = canCityBuild(state, node, nationId, task.kind);
    if (!check.ok) return false;
    if (task.kind === 'build' && task.buildingType) {
      if (getMissingPrereqs(node, task.buildingType).length > 0) return false;
    }
    if (task.kind === 'upgrade_bldg' && task.buildingType) {
      if (getMissingPrereqs(node, task.buildingType).length > 0) return false;
    }
    node.queue = node.queue || [];
    if (node.task && node.queue.length >= 3) return false;
    const cost = task.cost || 0;
    const grainCost = task.grainCost !== undefined ? task.grainCost : getTaskGrainCost(cost);
    if (nat.gold < cost) return false;
    if (grainCost > 0 && (nat.grain < grainCost || nat.grainStatus === 'yellow' || nat.grainStatus === 'red')) return false;
    const corveePop = task.corveePop !== undefined ? task.corveePop : getTaskCorveePop(task, node);
    nat.gold -= cost;
    if (grainCost > 0) nat.grain = Math.max(0, nat.grain - grainCost);
    if (corveePop > 0) node.pop = Math.max(80, node.pop - corveePop);
    task.grainCost = grainCost;
    task.corveePop = corveePop;
    if (!node.task) node.task = task;
    else node.queue.push(task);
    return true;
  }

  function cancelQueuedTask(state, node, nationId, qIdx) {
    const nat = state.nations[nationId];
    if (!nat || !node || !node.queue || !node.queue[qIdx]) return false;
    const refundOne = (t) => {
      nat.gold += (t.cost || 0);
      if (t.grainCost) nat.grain = Math.min(nat.grainCap || 2000, nat.grain + t.grainCost);
      if (t.corveePop) node.pop = Math.min(getCityPopCap(state, node), node.pop + t.corveePop);
    };
    const removed = node.queue.splice(qIdx, 1)[0];
    refundOne(removed);
    if (removed.kind === 'promote_city' || removed.kind === 'promote_pass') {
      while (node.queue.length > qIdx) {
        refundOne(node.queue.pop());
      }
    }
    return true;
  }

  function cancelActiveTask(state, node, nationId, onEvent) {
    const nat = state.nations[nationId];
    if (!nat || !node || !node.task || node.task.kind === 'reclaim') return false;
    const cancelled = node.task;
    let goldRef = 0, grainRef = 0, popRef = 0;
    const refundOne = (t) => {
      if (!t) return;
      if (t.cost) { nat.gold += t.cost; goldRef += t.cost; }
      if (t.grainCost) {
        const cap = nat.grainCap || 2000;
        nat.grain = Math.min(cap, (nat.grain || 0) + t.grainCost);
        grainRef += t.grainCost;
      }
      if (t.corveePop) {
        const pCap = getCityPopCap(state, node);
        node.pop = Math.min(pCap, (node.pop || 0) + t.corveePop);
        popRef += t.corveePop;
      }
    };
    refundOne(cancelled);
    if ((cancelled.kind === 'promote_city' || cancelled.kind === 'promote_pass') && node.queue && node.queue.length) {
      while (node.queue.length) refundOne(node.queue.pop());
    }
    node.task = (node.queue && node.queue.length) ? node.queue.shift() : null;
    if (onEvent && nationId === state.playerNationId) {
      const parts = [];
      if (goldRef > 0) parts.push(`${goldRef} 金`);
      if (grainRef > 0) parts.push(`${grainRef} 糧`);
      if (popRef > 0) parts.push(`${popRef} 民夫`);
      const refTxt = parts.length ? `（全額退還 ${parts.join('、')}）` : '';
      const bName = cancelled.buildingType && LGZ.BUILDINGS[cancelled.buildingType] ? LGZ.BUILDINGS[cancelled.buildingType].name : '';
      const lbl = cancelled.kind === 'build' ? `興建${bName}`
        : cancelled.kind === 'upgrade_bldg' ? `擴建${bName}`
        : cancelled.kind === 'promote_pass' ? '築為關隘' : '晉升城邑';
      onEvent({ title: `${LGZ.getDisplayName(node)}取消「${lbl}」${refTxt}`, severity: 'world', nodeId: node.id, nationId });
    }
    return true;
  }

  function demolishBuilding(state, node, nationId, slotIdx, onEvent) {
    const b = node.buildings[slotIdx];
    const nat = state.nations[nationId];
    if (!b || !nat) return { ok: false, reason: '無效設施' };

    const deps = getDependentCapstones(node, b.type);
    if (deps.length > 0) {
      const depNames = deps.map(d => (LGZ.BUILDINGS[d.type] && LGZ.BUILDINGS[d.type].name) || d.type).join('、');
      return { ok: false, reason: `請先拆除依賴此設施的「${depNames}」` };
    }

    if (b.type === 'barracks') {
      const hasMob = state.legions.some(l => !l.disbanded && l.nationId === nationId && l.nodeId === node.id && l.mobilizeRem > 0);
      if (hasMob) return { ok: false, reason: '軍團整訓中，暫不可拆除軍營' };
    }

    let spent = 0;
    for (let lv = 1; lv <= b.level; lv++) spent += getBuildingCost(b.type, lv);
    const refund = Math.round(spent * 0.30);
    nat.gold += refund;

    if (b.type === 'defense') node.defenseVal = Math.max(40, node.defenseVal - b.level * 45);
    node.buildings.splice(slotIdx, 1);

    const isBrokenTask = (t) => {
      if (!t || !t.buildingType) return false;
      if (t.kind === 'upgrade_bldg' && t.buildingType === b.type) return true;
      if (t.kind === 'build') {
        const bMeta = LGZ.BUILDINGS[t.buildingType];
        if (bMeta && Array.isArray(bMeta.req) && bMeta.req.includes(b.type)) return true;
      }
      return false;
    };
    const refundTask = (t) => {
      nat.gold += (t.cost || 0);
      if (t.grainCost) nat.grain = Math.min(nat.grainCap || 2000, nat.grain + t.grainCost);
      if (t.corveePop) node.pop = Math.min(getCityPopCap(state, node), node.pop + t.corveePop);
    };
    if (node.queue && node.queue.length) {
      node.queue = node.queue.filter(q => {
        if (isBrokenTask(q)) { refundTask(q); return false; }
        return true;
      });
    }
    if (isBrokenTask(node.task)) {
      refundTask(node.task);
      node.task = (node.queue && node.queue.length) ? node.queue.shift() : null;
    }

    if (b.type === 'embassy' && LGZ.Diplomacy) {
      const newCap = LGZ.Diplomacy.getEnvoyCap(state, nationId);
      const activeEnvs = state.envoys.filter(e => e.nationId === nationId && e.state !== 'returning');
      while (activeEnvs.length > newCap) {
        const ex = activeEnvs.pop();
        LGZ.Diplomacy.recallEnvoy(state, ex, true);
      }
    }

    if (onEvent && nationId === state.playerNationId) {
      onEvent({ title: `已拆除${LGZ.getDisplayName(node)}「${LGZ.BUILDINGS[b.type].name}」（回收 ${refund} 金）`, severity: 'world', nodeId: node.id, nationId });
    }
    return { ok: true, refund };
  }

  function tickEconomy(state, dt, onEvent) {
    const monthSec = LGZ.MONTH_SEC || 50;
    for (const nat of state.nations) {
      if (nat.eliminated) continue;
      if ((nat.templeRitualCd || 0) > 0) nat.templeRitualCd = Math.max(0, nat.templeRitualCd - dt);
      const eco = computeNationEconomy(state, nat.id);
      if (eco.myCities.length > 0) {
        const curCap = state.nodes[nat.capitalId];
        if (!curCap || curCap.ownerId !== nat.id || curCap.level <= 0) {
          if (curCap && curCap.buildings) {
            stripCapitalOnlyBuildings(curCap);
          }
          // Prefer non-Pass cities for capital relocation
          const nonPass = eco.myCities.filter(c => !c.isPass);
          const pool = nonPass.length ? nonPass : eco.myCities;
          const sorted = [...pool].sort((a, b) => (b.level - a.level) || (b.pop - a.pop));
          const newCap = sorted[0];
          // Move existing non-monarch governor of newCap to retainer instead of idle
          if (newCap.governorId && LGZ.Talents) {
            const oldGov = LGZ.Talents.getTalentById(state, newCap.governorId);
            if (oldGov && oldGov.alive && oldGov.role !== 'monarch') {
              oldGov.role = 'retainer';
              oldGov.roleTargetId = null;
              oldGov.nodeId = newCap.id;
              newCap.governorId = null;
            }
          }
          nat.capitalId = newCap.id;
          if (nat.monarch && nat.monarch.talentId && LGZ.Talents) {
            const mt = LGZ.Talents.getTalentById(state, nat.monarch.talentId);
            if (mt && mt.alive && mt.role !== 'general') {
              mt.nodeId = newCap.id;
              mt.roleTargetId = newCap.id;
              newCap.governorId = mt.id;
            }
          }
          if (onEvent && nat.id === state.playerNationId) {
            onEvent({
              title: `舊都失陷，朝廷遷都至「${LGZ.getDisplayName(newCap)}」`,
              severity: 'urgent', nodeId: newCap.id, nationId: nat.id
            });
          }
        }
      }

      const acTotal = getNationAcademyTotalLvl(state, nat.id);
      const aura = LGZ.Talents ? LGZ.Talents.getNationAuraMods(state, nat.id) : { natRitualRate: 0, natRepRate: 0 };
      const prevTierKey = nat.courtTier || 'nan';
      const autoTierKey = LGZ.getAutoCourtTier ? LGZ.getAutoCourtTier(eco.myCities.length, nat) : 'nan';
      const courtTier = (LGZ.COURT_TIERS && LGZ.COURT_TIERS[autoTierKey]) || (LGZ.COURT_TIERS && LGZ.COURT_TIERS.nan);
      if (!nat.isSuzerain && !nat.nomadic && !nat.isBarbarian) {
        const hadTier = !!nat.courtTier;
        nat.courtTier = autoTierKey;
        if (nat.monarch && LGZ.getMonarchTitle) nat.monarch.title = LGZ.getMonarchTitle(state, nat);
        const rankOrd = { nan: 1, zi: 2, bo: 3, hou: 4, gong: 5, wang: 6 };
        const newOrd = rankOrd[autoTierKey] || 1;
        const prevOrd = rankOrd[prevTierKey] || 1;
        if (!hadTier) {
          nat.peakCourtTierIdx = Math.max(nat.peakCourtTierIdx || 1, newOrd);
        } else if (newOrd > prevOrd && !(nat.selfKing || nat.isSelfKing)) {
          const peak = nat.peakCourtTierIdx || 1;
          let grantedRep = 0;
          if (newOrd > peak) {
            nat.peakCourtTierIdx = newOrd;
            if (LGZ.Diplomacy && courtTier && courtTier.promoteRep > 0) {
              LGZ.Diplomacy.adjustReputation(state, nat.id, courtTier.promoteRep);
              grantedRep = courtTier.promoteRep;
            }
          }
          if (courtTier) {
            const monTal = (LGZ.Talents && LGZ.Talents.getMonarchTalent) ? LGZ.Talents.getMonarchTalent(state, nat.id) : null;
            if (monTal && LGZ.Talents.addTalentLog) {
              LGZ.Talents.addTalentLog(state, monTal, `領邑拓廣，晉升為「${courtTier.name}」`);
            }
            if (nat.id === state.playerNationId) {
              const repNote = grantedRep > 0 ? `（聲譽 +${grantedRep}）` : '';
              if (LGZ.Sound && LGZ.Sound.triggerCue) LGZ.Sound.triggerCue('victory');
              if (onEvent) {
                onEvent({
                  title: `我邦領邑拓廣，國君晉升為「${courtTier.name}」${repNote}！`,
                  severity: 'important', nodeId: nat.capitalId, nationId: nat.id
                });
              }
            } else if (onEvent) {
              onEvent({
                title: `天下風雲：「${nat.name}」領邑拓廣，國君晉升為「${courtTier.name}」！`,
                severity: 'world', nodeId: nat.capitalId, nationId: nat.id
              });
            }
          }
        }
      }
      if (LGZ.Diplomacy) {
        const curRep = nat.reputation !== undefined ? nat.reputation : 50;
        const repGain = (curRep < 50 ? acTotal * 0.0125 : 0) + (aura.natRepRate || 0);
        if (repGain !== 0) LGZ.Diplomacy.adjustReputation(state, nat.id, repGain * dt);
        if (!nat.isSuzerain && eco.myCities.length >= 5) {
          const prevPeak = nat.maxCitiesReached || 4;
          if (eco.myCities.length > prevPeak) {
            const extra = eco.myCities.length - prevPeak;
            nat.maxCitiesReached = eco.myCities.length;
            LGZ.Diplomacy.adjustRitualLaw(state, -2 * extra, onEvent, `${nat.name}拓土至 ${eco.myCities.length} 城，諸侯坐大`);
          }
        }
      }

      if ((nat.settleExemptRem || 0) > 0) nat.settleExemptRem = Math.max(0, nat.settleExemptRem - dt);
      nat.grainCap = eco.grainCap;
      const prevGold = nat.gold;
      nat.gold = Math.max(-9999, nat.gold + (eco.goldPerMonth / monthSec) * dt);
      if (nat.isPlayer && prevGold >= -100 && nat.gold < -100 && !nat.deficitMonarchWarned) {
        nat.deficitMonarchWarned = true;
        if (onEvent) onEvent({ title: '國庫赤字逾百金，全軍欠餉戰力折損！', severity: 'important', nationId: nat.id, kind: 'monarch_deficit' });
      } else if (nat.isPlayer && nat.gold >= 0) {
        nat.deficitMonarchWarned = false;
      }
      if (nat.isPlayer && !nat.isSuzerain && eco.myCities.length >= 5 && !nat.hegemonMonarchSpoken) {
        nat.hegemonMonarchSpoken = true;
        if (onEvent) onEvent({ title: `${nat.name}拓土五城，群雄側目！`, severity: 'important', nationId: nat.id, kind: 'monarch_hegemon' });
      }

      let grainDelta = (eco.grainPerMonth / monthSec) * dt;
      if (grainDelta >= 0) {
        for (const c of eco.myCities) {
          const passSupplied = c.isPass && LGZ.Military && LGZ.Military.isPassSupplied(state, c);
          if (!state.battles[c.id] || passSupplied) {
            const cap = getLocalGrainCap(c, state);
            if (c.grain < cap && grainDelta > 0) {
              const need = Math.min(cap - c.grain, grainDelta);
              c.grain += need;
              grainDelta -= need;
            }
          }
        }
        if (grainDelta > 0) nat.grain = Math.min(nat.grainCap, nat.grain + grainDelta);
      } else {
        let deficit = -grainDelta;
        if (nat.grain >= deficit) {
          nat.grain -= deficit;
          deficit = 0;
        } else {
          deficit -= nat.grain;
          nat.grain = 0;
          // Proportional draw across all cities with local grain reserves
          let totalCityGrain = 0;
          for (const c of eco.myCities) totalCityGrain += Math.max(0, c.grain || 0);
          if (totalCityGrain > 0 && deficit > 0) {
            const actualTake = Math.min(totalCityGrain, deficit);
            for (const c of eco.myCities) {
              if ((c.grain || 0) > 0) {
                const share = actualTake * (c.grain / totalCityGrain);
                c.grain = Math.max(0, c.grain - share);
              }
            }
            deficit -= actualTake;
          }
        }
      }

      // Yellow-light / Red-light grain status & scaled famine severity
      const prevGrainStatus = nat.grainStatus || 'ok';
      const anyCityGrain = eco.myCities.some(c => (c.grain || 0) > 1);
      if (nat.grain <= 0 && eco.netGrainPerMonth < 0 && !nat.nomadic) {
        if (anyCityGrain) {
          nat.grainStatus = 'yellow';
          nat.famineTier = null;
          if (prevGrainStatus !== 'yellow' && nat.isPlayer && onEvent) {
            onEvent({
              title: '國糧告罄，已轉支各城倉廩！境內人口增速減半，暫停徵兵、興建與厚賞。',
              severity: 'urgent', nodeId: nat.capitalId, nationId: nat.id
            });
          }
        } else {
          nat.grainStatus = 'red';
          const totalDemand = Math.max(1, (eco.civGrainPerMonth || 0) + (eco.courtGrainPerMonth || 0) + (eco.milGrainPerMonth || 0));
          const defRatio = Math.abs(eco.netGrainPerMonth) / totalDemand;
          nat.famineTier = defRatio < 0.25 ? 'ration' : (defRatio < 0.50 ? 'famine' : 'severe');
          if (prevGrainStatus !== 'red' && nat.isPlayer && onEvent) {
            onEvent({
              title: '國庫與各城倉廩俱空，境內爆發饑荒！請速減兵額、興修農田或通商購糧。',
              severity: 'urgent', nodeId: nat.capitalId, nationId: nat.id, autoPause: true
            });
          }
        }
      } else {
        nat.grainStatus = 'ok';
        nat.famineTier = null;
      }

      // Irrigation neighbor grain aid: share surplus local grain with starving friendly neighbors
      for (const c of eco.myCities) {
        const irrLvl = getEffectiveBuildingLevel(c, 'irrigation');
        if (irrLvl <= 0 || c.grain < 120 || state.battles[c.id]) continue;
        for (const nbId of (c.neighbors || [])) {
          const nb = state.nodes[nbId];
          if (!nb || nb.ownerId !== nat.id || nb.level <= 0 || state.battles[nb.id]) continue;
          if (nb.grain < 60 && c.grain > 100) {
            const share = Math.min(c.grain - 100, (12 * irrLvl / monthSec) * dt);
            if (share > 0) { c.grain -= share; nb.grain += share; }
          }
        }
      }

      const famineRateMap = { ration: 0.008, famine: 0.020, severe: 0.038 };
      const famineMonthlyRate = nat.grainStatus === 'red' ? (famineRateMap[nat.famineTier] || 0.020) : 0;
      const wEffPop = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
      const disasterPopRate = (wEffPop && wEffPop.popAttritionRate) ? wEffPop.popAttritionRate : 0;
      for (const c of eco.myCities) {
        if (state.battles[c.id]) continue;
        const popCap = getCityPopCap(state, c);
        const irrMitigate = 1 - Math.min(0.75, getEffectiveBuildingLevel(c, 'irrigation') * 0.25);
        const effDisRate = disasterPopRate * irrMitigate;
        const famineActive = nat.grainStatus === 'red' && (c.grain || 0) <= 1;
        if (famineActive || effDisRate > 0) {
          const lossRate = Math.max(famineActive ? famineMonthlyRate : 0, effDisRate);
          const popFloor = famineActive ? 80 : 120;
          const popLoss = (c.pop * lossRate / monthSec) * dt;
          c.pop = Math.max(popFloor, c.pop - popLoss);
        } else if (c.pop < popCap) {
          const houseLvl = (c.buildings.find(b => b.type === 'housing') || { level: 0 }).level;
          const yellowMul = nat.grainStatus === 'yellow' ? 0.5 : 1.0;
          const rateMul = getCityPopRateMul(state, c) * yellowMul;
          const capHeadroom = Math.max(0.08, 1 - c.pop / Math.max(1, popCap));
          const monthlyRate = 0.032 + houseLvl * 0.012;
          const growthPerSec = ((c.pop * monthlyRate * capHeadroom) + 18 + houseLvl * 16) / monthSec;
          c.pop = Math.min(popCap, c.pop + growthPerSec * rateMul * dt);
        }
      }

      // AI Economy & Officer Health: Emergency Fiscal Bailout, Annual Swaps, Low-Freq Refit
      if (!nat.isPlayer && !nat.nomadic && !nat.isSuzerain && eco.myCities.length > 0) {
        const daySecAi = LGZ.DAY_SEC || (150 / 90);
        if ((nat.aiRecoveryRem || 0) > 0) nat.aiRecoveryRem = Math.max(0, nat.aiRecoveryRem - dt);
        if ((nat.aiBailoutCd || 0) > 0) nat.aiBailoutCd = Math.max(0, nat.aiBailoutCd - dt);
        if ((nat.aiBailoutCd || 0) <= 0 && (nat.gold < -80 || (nat.gold < 40 && eco.goldPerMonth < -15))) {
          const atWar = state.nations.some(other => !other.eliminated && other.id !== nat.id && LGZ.Diplomacy && LGZ.Diplomacy.isAtWar(state, nat.id, other.id));
          const myLegs = (state.legions || []).filter(l => !l.disbanded && !l.isMinor && l.nationId === nat.id);
          const minKeep = atWar ? 3 : 2;
          if (myLegs.length >= minKeep && LGZ.Military && LGZ.Military.disbandLegion) {
            const idleLegs = myLegs.filter(l => l.targetNodeId === null && !state.battles[l.nodeId]);
            if (idleLegs.length > 0) {
              idleLegs.sort((a, b) => LGZ.Military.totalTroops(a.troops) - LGZ.Military.totalTroops(b.troops));
              LGZ.Military.disbandLegion(state, idleLegs[0], onEvent);
              nat.aiBailoutCd = (540 + Math.floor(Math.random() * 181)) * daySecAi;
              nat.aiRecoveryRem = 180 * daySecAi;
            }
          }
        }
        // Annual AI officer swaps (max 1-2/yr, >= +8 margin)
        nat.aiSwapCd = (nat.aiSwapCd !== undefined ? nat.aiSwapCd : (200 + (nat.id * 43) % 160) * daySecAi) - dt;
        if (nat.aiSwapCd <= 0 && LGZ.Talents) {
          nat.aiSwapCd = 360 * daySecAi;
          let swaps = 0;
          const retainers = (state.talents || []).filter(t => t.alive && t.nationId === nat.id && t.role === 'retainer');
          if (retainers.length > 0) {
            for (const c of eco.myCities) {
              if (swaps >= 2 || c.id === nat.capitalId || !c.governorId) continue;
              const curGov = LGZ.Talents.getTalentById(state, c.governorId);
              if (!curGov || curGov.role === 'monarch') continue;
              const scoreGov = (t) => LGZ.Talents.scoreTalentForRole ? LGZ.Talents.scoreTalentForRole(t, 'governor') : 0;
              const bestRet = [...retainers].sort((a, b) => scoreGov(b) - scoreGov(a))[0];
              if (bestRet && scoreGov(bestRet) >= scoreGov(curGov) + 8) {
                LGZ.Talents.assignGovernor(state, nat.id, c.id, bestRet.id);
                swaps++;
              }
            }
          }
        }
        // Low-freq AI building refit (max 1 per 2 yrs when grain is stressed)
        nat.aiRefitCd = (nat.aiRefitCd !== undefined ? nat.aiRefitCd : 360 * daySecAi) - dt;
        if (nat.aiRefitCd <= 0 && nat.grainStatus !== 'ok') {
          nat.aiRefitCd = 720 * daySecAi;
          const cand = eco.myCities.find(c => !c.isPass && !c.task && c.id !== nat.capitalId && !(c.buildings || []).some(b => b.type === 'farm') && (c.buildings || []).length >= 2);
          if (cand) {
            const dropIdx = cand.buildings.findIndex(b => b.type === 'market' || b.type === 'housing');
            if (dropIdx >= 0) demolishBuilding(state, cand, nat.id, dropIdx, null);
          }
        }
      }
    }

    state.autoGovAcc = (state.autoGovAcc || 0) + dt;
    if (state.autoGovAcc >= 3.5) {
      state.autoGovAcc = 0;
      const pNat = state.nations[state.playerNationId];
      if (pNat && !pNat.eliminated && pNat.gold >= 260) {
        const RESERVE = 250;
        for (const c of state.nodes) {
          if (c.ownerId !== pNat.id || c.level <= 0 || !c.autoGov) continue;
          if (c.task || (c.queue && c.queue.length > 0) || state.battles[c.id] || c.pendingRaze) continue;
          if (!canCityBuild(state, c, pNat.id, 'upgrade_bldg').ok) continue;
          const meta = c.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(c.level)];
          if (!c.isPass && c.level >= 2 && meta && meta.upReq && c.pop >= meta.upReq && pNat.gold >= RESERVE + meta.upCost && pNat.grain >= getTaskGrainCost(meta.upCost) + 120) {
            enqueueCityTask(state, c, pNat.id, { kind: 'promote_city', targetLevel: c.level + 1, cost: meta.upCost, elapsed: 0, duration: meta.upTime });
            continue;
          }
          let bestSlot = -1, bestCost = Infinity, bestB = null;
          for (let i = 0; i < c.buildings.length; i++) {
            const b = c.buildings[i];
            const bm = LGZ.BUILDINGS[b.type];
            if (!bm) continue;
            if (getMissingPrereqs(c, b.type).length > 0) continue;
            const maxL = c.isPass ? bm.maxPass : Math.min(bm.maxCity, c.level);
            if (b.level >= maxL) continue;
            const cost = getBuildingCost(b.type, b.level + 1);
            if (pNat.gold >= RESERVE + cost && pNat.grain >= getTaskGrainCost(cost) + 120 && cost < bestCost) {
              bestCost = cost; bestSlot = i; bestB = b;
            }
          }
          if (bestSlot >= 0 && bestB) {
            enqueueCityTask(state, c, pNat.id, {
              kind: 'upgrade_bldg', buildingType: bestB.type, slotIdx: bestSlot,
              cost: bestCost, elapsed: 0, duration: getBuildingTime(bestB.type, bestB.level + 1)
            });
          }
        }
      }
    }

    // Unified staggered-awakening development for peaceful neutral cities (ownerId === -2)
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const totalDaysNow = Math.floor((state.elapsedSec || 0) / daySec);
    for (const n of state.nodes) {
      if (n.ownerId !== -2 || n.level <= 0 || state.battles[n.id]) continue;
      if (n.awakenDay === undefined) {
        const nearCap = (state.nations || []).some(nat => !nat.eliminated && !nat.nomadic && nat.capitalId >= 0 && (n.neighbors || []).includes(nat.capitalId));
        const baseAwaken = 360 + ((n.id * 173 + 97) % 1260);
        n.awakenDay = baseAwaken + (nearCap ? 270 : 0);
      }
      const isAwake = totalDaysNow >= n.awakenDay;
      const popCap = getCityPopCap(state, n);
      if (n.pop < popCap) {
        const rateMul = getCityPopRateMul(state, n);
        n.pop = Math.min(popCap, n.pop + (isAwake ? 0.28 : 0.10) * rateMul * dt);
      }
      n.grain = Math.min(getLocalGrainCap(n, state), n.grain + (isAwake ? 0.35 : 0.15) * dt);

      if (isAwake && !n.task) {
        n.minorBuildTimer = (n.minorBuildTimer !== undefined ? n.minorBuildTimer : (150 + (n.id * 29) % 110) * daySec) - dt;
        if (n.minorBuildTimer <= 0) {
          n.minorBuildTimer = (160 + ((n.id * 37) % 90)) * daySec;
          const meta = LGZ.LEVEL_META[String(n.level)];
          const maxSlots = meta ? meta.slots : 3;
          const bTypes = ['farm', 'market', 'housing', 'defense'];
          n.buildings = n.buildings || [];
          if (n.buildings.length < maxSlots) {
            const pick = bTypes.find(t => !n.buildings.some(b => b.type === t));
            if (pick) {
              n.task = { kind: 'build', buildingType: pick, elapsed: 0, duration: getBuildingTime(pick, 1) * 2.6 };
            }
          } else {
            const upIdx = n.buildings.findIndex(b => b.level < Math.min(2, n.level + 1));
            if (upIdx >= 0) {
              const b = n.buildings[upIdx];
              n.task = { kind: 'upgrade_bldg', buildingType: b.type, slotIdx: upIdx, elapsed: 0, duration: getBuildingTime(b.type, b.level + 1) * 2.8 };
            } else if (n.level === 1 && n.pop >= 880) {
              n.task = { kind: 'promote_city', targetLevel: 2, elapsed: 0, duration: 190 };
            }
          }
        }
      }
    }
    if (state.nextMinorNationDay === undefined) state.nextMinorNationDay = 180 + Math.floor(Math.random() * 91);
    if (totalDaysNow >= state.nextMinorNationDay && (state.minorNationsFormed || 0) < 5) {
      let candidates = state.nodes.filter(n => n.ownerId === -2 && n.level >= 2 && !state.battles[n.id]);
      if (!candidates.length) {
        candidates = state.nodes.filter(n => n.ownerId === -2 && n.level >= 1 && n.pop >= 550 && !state.battles[n.id]);
      }
      if (candidates.length) {
        candidates.sort((a, b) => (b.level - a.level) || (b.pop - a.pop));
        const pick = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
        if (promoteMinorToNation(state, pick, onEvent)) {
          state.minorNationsFormed = (state.minorNationsFormed || 0) + 1;
          state.nextMinorNationDay = totalDaysNow + 180 + Math.floor(Math.random() * 141);
        }
      } else {
        state.nextMinorNationDay = totalDaysNow + 45;
      }
    }

    let anyCompleted = false;
    for (const n of state.nodes) {
      if (state.battles[n.id]) continue;
      if (!n.task) {
        if (n.queue && n.queue.length > 0) n.task = n.queue.shift();
        else continue;
      }

      if (n.task.kind === 'reclaim') {
        const hasGuard = state.legions.some(l =>
          !l.disbanded && l.nationId === n.task.byNationId && l.nodeId === n.id && l.targetNodeId === null && l.mobilizeRem <= 0
        );
        if (!hasGuard) continue;
      }

      const govBuild = (n.level > 0 && LGZ.Talents) ? LGZ.Talents.getCityGovMods(state, n).cityBuildPct : 0;
      const speedMul = n.level > 0 ? Math.max(0.4, getAcademyMul(n) + govBuild) : 1.0;
      n.task.elapsed += dt * speedMul;
      if (n.task.elapsed >= n.task.duration) {
        const task = n.task;
        n.task = (n.queue && n.queue.length > 0) ? n.queue.shift() : null;
        anyCompleted = true;
        if (task.corveePop > 0 && n.level > 0) {
          const returned = Math.round(task.corveePop * 0.94);
          n.pop = Math.min(getCityPopCap(state, n), n.pop + returned);
        }

        if (task.kind === 'build') {
          if (!n.buildings.some(b => b.type === task.buildingType)) {
            n.buildings.push({ type: task.buildingType, level: 1 });
            if (task.buildingType === 'defense') n.defenseVal += 45;
          }
          if (task.buildingType === 'embassy' && n.ownerId !== state.playerNationId && LGZ.Talents) {
            const pick = LGZ.Talents.autoPickBestIdle(state, n.ownerId, 'envoy', n.id);
            if (pick) LGZ.Talents.assignEnvoyTalent(state, n.ownerId, pick.id);
          }
          if (onEvent && n.ownerId === state.playerNationId) {
            onEvent({
              title: `${LGZ.getDisplayName(n)}「${LGZ.BUILDINGS[task.buildingType].name}」完工`,
              severity: 'important', nodeId: n.id, nationId: n.ownerId,
              kind: task.buildingType === 'embassy' ? 'pick_envoy' : null
            });
          }
        } else if (task.kind === 'upgrade_bldg') {
          const b = task.buildingType
            ? n.buildings.find(x => x.type === task.buildingType)
            : n.buildings[task.slotIdx];
          if (b) {
            b.level++;
            if (b.type === 'defense') n.defenseVal += 45;
            if (b.type === 'embassy' && n.ownerId !== state.playerNationId && LGZ.Talents) {
              const pick = LGZ.Talents.autoPickBestIdle(state, n.ownerId, 'envoy', n.id);
              if (pick) LGZ.Talents.assignEnvoyTalent(state, n.ownerId, pick.id);
            }
            if (onEvent && n.ownerId === state.playerNationId) {
              onEvent({
                title: `${LGZ.getDisplayName(n)}「${LGZ.BUILDINGS[b.type].name}」擴建至 ${b.level} 級`,
                severity: 'important', nodeId: n.id, nationId: n.ownerId,
                kind: b.type === 'embassy' ? 'pick_envoy' : null
              });
            }
          }
        } else if (task.kind === 'promote_city') {
          const wasPass = !!n.isPass;
          n.level = task.targetLevel; n.isPass = false;
          if (wasPass) {
            const defLvl = (n.buildings.find(b => b.type === 'defense') || { level: 0 }).level;
            n.defenseVal = Math.min(n.defenseVal, 160 + defLvl * 45);
          } else {
            n.defenseVal += 45;
          }
          if (onEvent && n.ownerId === state.playerNationId) {
            onEvent({
              title: wasPass
                ? `${LGZ.getDisplayName(n)}改制為${LGZ.LEVEL_META[String(n.level)].title}`
                : `${LGZ.getDisplayName(n)}晉升為${LGZ.LEVEL_META[String(n.level)].title}`,
              severity: 'important', nodeId: n.id, nationId: n.ownerId
            });
          }
        } else if (task.kind === 'promote_pass') {
          const passAllowed = ['granary', 'defense', 'barracks', 'armory'];
          const prev = getPassConvertPreview(state, n);
          const ownerNat = n.ownerId >= 0 ? state.nations[n.ownerId] : null;
          if (ownerNat && prev.refund > 0) ownerNat.gold += prev.refund;
          n.isPass = true; n.level = 2;
          n.buildings = n.buildings.filter(b => passAllowed.includes(b.type));
          const refundPassTask = (qt) => {
            if (!ownerNat || !qt) return;
            ownerNat.gold += (qt.cost || 0);
            if (qt.grainCost) ownerNat.grain = Math.min(ownerNat.grainCap || 2000, ownerNat.grain + qt.grainCost);
            if (qt.corveePop) n.pop = Math.min(getCityPopCap(state, n), n.pop + qt.corveePop);
          };
          const isPassValidTask = (qt) => !qt || !qt.buildingType || passAllowed.includes(qt.buildingType);
          if (Array.isArray(n.queue) && n.queue.length) {
            n.queue = n.queue.filter(qt => { if (!isPassValidTask(qt)) { refundPassTask(qt); return false; } return true; });
          }
          if (n.task && !isPassValidTask(n.task)) {
            refundPassTask(n.task);
            n.task = (n.queue && n.queue.length) ? n.queue.shift() : null;
          }
          const defLvl = (n.buildings.find(b => b.type === 'defense') || { level: 0 }).level;
          n.defenseVal = Math.max(n.defenseVal, 800 + defLvl * 45);
          n.pop = Math.min(n.pop, getCityPopCap(state, n));
          if (onEvent && n.ownerId === state.playerNationId) {
            const notes = [];
            if (prev.refund > 0) notes.push(`拆遷補償 +${prev.refund} 金`);
            if (prev.overflowPop > 0) notes.push(`遣散餘民 ${prev.overflowPop} 人`);
            onEvent({
              title: `${LGZ.getDisplayName(n)}關隘築成${notes.length ? '（' + notes.join(' · ') + '）' : ''}`,
              severity: 'important', nodeId: n.id, nationId: n.ownerId
            });
          }
        } else if (task.kind === 'reclaim') {
          if (n.level < -1) {
            n.level += 1;
            if (onEvent && task.byNationId === state.playerNationId) {
              onEvent({
                title: `${n.baseName}開荒進至「${LGZ.LEVEL_META[String(n.level)].title}」`,
                severity: 'important', nodeId: n.id, nationId: task.byNationId
              });
            }
          } else {
            const usedNames = new Set(state.nodes.filter(x => x.level > 0).map(x => x.baseName));
            const fresh = LGZ.CITY_NAME_POOL.find(nm => !usedNames.has(nm)) || n.baseName.slice(0, 2);
            const awakenedFamous = !!n.isFamousRuin;
            const ft = awakenedFamous ? LGZ.FAMOUS_TYPES[n.famousType || 'agri'] : null;
            n.level = 1; n.ownerId = task.byNationId; n.baseName = fresh;
            n.pop = 320; n.grain = 140;
            n.defenseVal = (n.isMountainGap ? 120 : 80) + (ft ? (ft.defFlat || 15) : 0);
            if (awakenedFamous) { n.isFamous = true; n.isFamousRuin = false; }
            n.buildings = [];
            if (LGZ.Talents) {
              for (const t of state.talents) if (t.alive && t.role === 'idle' && t.nodeId === n.id) t.nationId = task.byNationId;
              if (LGZ.Talents.addRenown) {
                for (const l of (state.legions || [])) {
                  if (!l.disbanded && l.nationId === task.byNationId && l.nodeId === n.id && l.generalId) {
                    const g = LGZ.Talents.getTalentById(state, l.generalId);
                    if (g && g.alive) LGZ.Talents.addRenown(state, g, 6);
                  }
                }
              }
              if (task.byNationId !== state.playerNationId) {
                const pick = LGZ.Talents.autoPickBestIdle(state, task.byNationId, 'governor', n.id);
                if (pick) LGZ.Talents.assignGovernor(state, task.byNationId, n.id, pick.id);
              }
            }
            // Nomadic barbarian settling via wilderness reclamation
            const recNat = state.nations[task.byNationId];
            if (recNat && recNat.nomadic) {
              recNat.nomadic = false;
              recNat.capitalId = n.id;
              recNat.settleExemptRem = 360 * (LGZ.DAY_SEC || (150 / 90));
              // Auto-grant Lv.1 Nomad Camp (穹廬騎營) on first settlement
              if (!n.buildings.some(b => b.type === 'barracks')) {
                n.buildings.push({ type: 'barracks', level: 1 });
              }
              if (LGZ.Talents) {
                // Prefer assigning a starting retainer as first capital governor instead of pulling Khan off campaign
                const ret = (state.talents || []).find(t => t.alive && t.nationId === recNat.id && t.role === 'retainer');
                if (ret) {
                  LGZ.Talents.assignGovernor(state, recNat.id, n.id, ret.id);
                } else if (recNat.monarch && recNat.monarch.talentId) {
                  const mt = LGZ.Talents.getTalentById(state, recNat.monarch.talentId);
                  if (mt && mt.alive && mt.role !== 'general') {
                    LGZ.Talents.assignGovernor(state, recNat.id, n.id, mt.id);
                    mt.nodeId = n.id;
                  }
                }
              }
              if (LGZ.Diplomacy && LGZ.Diplomacy.initPairsForNation) {
                LGZ.Diplomacy.initPairsForNation(state, recNat.id);
              }
              if (onEvent) {
                onEvent({
                  title: `塞外定居！「${recNat.name}」於荒野築塢立邑「${LGZ.getDisplayName(n)}」，正式開邦立國`,
                  severity: 'world', nodeId: n.id, nationId: state.playerNationId
                });
              }
            }
            if (onEvent && task.byNationId === state.playerNationId) {
              onEvent({
                title: awakenedFamous
                  ? `${ft.name}重光！「${LGZ.getDisplayName(n)}」築邑完成`
                  : `拓荒築邑完成！新建「${LGZ.getDisplayName(n)}」`,
                severity: 'important', nodeId: n.id, nationId: task.byNationId, autoPause: true,
                kind: 'pick_governor'
              });
            }
          }
        }
      }
    }

    // End-of-winter 歲末大朝 (Annual Year-End Court) trigger & 30-day expiry
    if (LGZ.Talents && totalDaysNow >= 355) {
      const curYear = Math.floor(totalDaysNow / 360);
      const dayOfYear = totalDaysNow % 360;
      if (dayOfYear >= 355 && state.lastYearEndCourtYear !== curYear) {
        state.lastYearEndCourtYear = curYear;
        if (LGZ.Talents.prepareYearEndCourt) {
          LGZ.Talents.prepareYearEndCourt(state, state.playerNationId, onEvent);
        }
        if (LGZ.Talents.resolveAiYearEndCourt) {
          LGZ.Talents.resolveAiYearEndCourt(state, onEvent);
        }
      }
    }
    if (state.yearEndCourt && !state.yearEndCourt.sealed && state.yearEndCourt.collapsed && LGZ.Talents && LGZ.Talents.expireYearEndCourt) {
      const daySecCourt = LGZ.DAY_SEC || (150 / 90);
      state.yearEndCourt.remDays = Math.max(0, (state.yearEndCourt.remDays !== undefined ? state.yearEndCourt.remDays : 30) - dt / daySecCourt);
      if (state.yearEndCourt.remDays <= 0) {
        LGZ.Talents.expireYearEndCourt(state, onEvent);
      }
    }
    return anyCompleted;
  }

  function promoteMinorToNation(state, node, onEvent) {
    if (!node || node.ownerId !== -2 || node.level <= 0 || state.battles[node.id]) return null;
    const absorbed = [node];
    const seen = new Set([node.id]);
    const queue = [{ id: node.id, dist: 0 }];
    while (queue.length && absorbed.length < 5) {
      const cur = queue.shift();
      if (cur.dist >= 2) continue;
      const curNode = state.nodes[cur.id];
      for (const nbId of (curNode.neighbors || [])) {
        if (seen.has(nbId) || absorbed.length >= 5) continue;
        seen.add(nbId);
        const nb = state.nodes[nbId];
        if (nb && nb.ownerId === -2 && nb.level > 0 && !state.battles[nb.id]) {
          absorbed.push(nb);
          queue.push({ id: nb.id, dist: cur.dist + 1 });
        }
      }
    }

    const usedColorIdx = new Set(state.nations.map(n => n.colorIdx).filter(x => x !== undefined));
    let colorIdx = state.nations.length % LGZ.NATION_COLORS.length;
    for (let i = 0; i < LGZ.NATION_COLORS.length; i++) {
      if (!usedColorIdx.has(i)) { colorIdx = i; break; }
    }
    const newId = state.nations.length;
    const rawName = LGZ.pickUnusedNationName(state, true);
    const fullName = rawName.length === 1 ? rawName + '國' : rawName;
    const ch = rawName[0];
    const personality = LGZ.pickAiPersonality ? LGZ.pickAiPersonality('minor') : 'virtuous';
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const curAbsYear = (state.baseYear || 400) + Math.floor(Math.floor((state.elapsedSec || 0) / daySec) / 360);

    const nat = {
      id: newId, char: ch, name: fullName, colorIdx, color: LGZ.NATION_COLORS[colorIdx],
      isPlayer: false, isSuzerain: false, isMinorAwakened: true, isSuzerainVassal: false,
      foundedDay: Math.floor((state.elapsedSec || 0) / daySec),
      foundedAtSec: state.elapsedSec || 0,
      roleLabel: '新興小邦',
      personality, reputation: 52, isLucky: false, eliminated: false,
      gold: 420, grain: 650, grainCap: 1500,
      capitalId: node.id, aiTimer: 10
    };
    nat.monarch = LGZ.generateMonarch(nat, Math.random, curAbsYear);
    state.nations.push(nat);

    if (node.level < 2) { node.level = 2; node.defenseVal += 40; }
    node.buildings = node.buildings || [];
    if (!node.buildings.some(b => b.type === 'barracks')) node.buildings.push({ type: 'barracks', level: 1 });

    for (const c of absorbed) {
      c.ownerId = newId;
      if (LGZ.Talents && c.governorId) {
        const g = LGZ.Talents.getTalentById(state, c.governorId);
        if (g && g.alive) {
          g.nationId = newId;
          if (c.id === node.id) {
            g.role = 'monarch'; g.roleTargetId = node.id; g.locked = true;
            nat.monarch.name = g.name; nat.monarch.seed = g.seed; nat.monarch.talentId = g.id;
          }
        }
      }
      if (LGZ.Talents) {
        for (const t of (state.talents || [])) {
          if (t.alive && t.role === 'idle' && t.nodeId === c.id) t.nationId = newId;
        }
      }
    }
    if (LGZ.Talents && !nat.monarch.talentId) {
      const mt = LGZ.Talents.createTalent(state, {
        name: nat.monarch.name, seed: nat.monarch.seed, nationId: newId,
        nodeId: node.id, homeNodeId: node.id, role: 'monarch', roleTargetId: node.id, locked: true
      });
      nat.monarch.talentId = mt.id;
      node.governorId = mt.id;
    }

    const absorbedIds = new Set(absorbed.map(c => c.id));
    const legCap = LGZ.Military ? LGZ.Military.getLegionCap(state, newId) : 2;
    let converted = 0;
    const convertedLegions = [];
    for (const l of state.legions) {
      if (!l.disbanded && l.nationId === -2 && absorbedIds.has(l.nodeId)) {
        if (converted < legCap) {
          converted++;
          l.nationId = newId; l.isMinor = false;
          const minorNames = ['中軍', '左軍', '右軍', '前軍', '後軍'];
          l.name = `${ch}・${minorNames[converted - 1] || `第${converted}軍`}`;
          l.maxTroops = Math.max(LGZ.LEGION_RULES.minSize, l.maxTroops || 500);
          l.maxGrain = LGZ.Military ? LGZ.Military.getLegionMaxGrain(l.targetComp) : 800;
          l.grain = l.maxGrain;
          l.skills = l.skills || { def: 0, atk: 0, log: 0 };
          l.skillPoints = l.skillPoints || 0; l.xp = l.xp || 0;
          convertedLegions.push(l);
          if (LGZ.Talents && l.generalId) {
            const gen = LGZ.Talents.getTalentById(state, l.generalId);
            if (gen && gen.alive) gen.nationId = newId;
          }
        } else {
          // Excess over-cap generals become retainers at the new capital (not idle!)
          if (LGZ.Talents && l.generalId) {
            const gen = LGZ.Talents.getTalentById(state, l.generalId);
            if (gen && gen.alive) {
              gen.nationId = newId;
              gen.role = 'retainer';
              gen.roleTargetId = null;
              gen.nodeId = node.id;
            }
          }
          l.generalId = null;
          l.disbanded = true;
        }
      }
    }

    // Grant 1–2 founding generals/retainers so newly awakened minors aren't empty-handed
    if (LGZ.Talents) {
      const existingOfficers = (state.talents || []).filter(t => t.alive && t.nationId === newId && t.role !== 'monarch' && t.role !== 'idle');
      const targetFounding = Math.max(2, Math.min(3, absorbed.length));
      const toCreate = Math.max(0, targetFounding - existingOfficers.length);
      for (let k = 0; k < toCreate; k++) {
        const ft = LGZ.Talents.createTalent(state, {
          nationId: newId, nodeId: node.id, homeNodeId: node.id,
          role: 'retainer', roleTargetId: null
        });
        // Assign to any converted legion lacking a general, or secondary city lacking a governor
        const needLeg = convertedLegions.find(l => !l.generalId);
        if (needLeg && LGZ.Talents.assignGeneral) {
          LGZ.Talents.assignGeneral(state, newId, needLeg, ft.id);
        } else {
          const needCity = absorbed.find(c => c.id !== node.id && !c.governorId);
          if (needCity && LGZ.Talents.assignGovernor) {
            LGZ.Talents.assignGovernor(state, newId, needCity.id, ft.id);
          }
        }
      }
    }

    if (LGZ.Diplomacy && LGZ.Diplomacy.initPairsForNation) {
      LGZ.Diplomacy.initPairsForNation(state, newId);
    }
    if (onEvent) {
      onEvent({
        title: `新邦肇興！${LGZ.getDisplayName(node)}自立稱國，國號「${fullName}」（領 ${absorbed.length} 城）`,
        severity: 'important', nodeId: node.id, nationId: state.playerNationId
      });
    }
    return nat;
  }

  function readSlotMeta(slot) {
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + slot);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return { slot, saveName: obj.saveName || '', savedAt: obj.savedAt, savedTs: obj.savedTs || 0, nationName: obj.nationName, yearText: obj.yearText, cityCount: obj.cityCount, size: obj.cfg && obj.cfg.size };
    } catch (e) { return null; }
  }

  function listSaveSlots() {
    const slots = [];
    for (let i = 1; i <= 4; i++) {
      slots.push({ slot: i, meta: readSlotMeta(i) });
    }
    return slots;
  }

  function getAutoSaveMeta() {
    return readSlotMeta('auto');
  }

  function getNewestSaveSlot() {
    const cands = [readSlotMeta('auto'), ...listSaveSlots().map(s => s.meta)].filter(Boolean);
    if (!cands.length) return null;
    cands.sort((a, b) => (b.savedTs || 0) - (a.savedTs || 0));
    return cands[0];
  }

  function saveToSlot(slot, state, cfg, customName) {
    const nat = state.nations[state.playerNationId];
    const myCities = state.nodes.filter(n => n.ownerId === state.playerNationId && n.level > 0).length;
    const totalDays = Math.floor(state.elapsedSec / (LGZ.DAY_SEC || (150 / 90)));
    const totalMonths = Math.floor(totalDays / 30);
    const absYear = (state.baseYear || 400) + Math.floor(totalMonths / 12);
    const dynChar = state.royalDynasty ? state.royalDynasty[0] + ' ' : '';
    const yearText = `${dynChar}${absYear}年 ${LGZ.SEASONS[totalMonths % 12]}`;
    const cleanName = typeof customName === 'string' ? customName.trim().slice(0, 24) : '';
    const payload = {
      v: '1.5.6',
      repScaleV2: true,
      saveName: cleanName,
      savedTs: Date.now(),
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      nationName: (nat && nat.name) ? nat.name : '觀戰', yearText, cityCount: myCities,
      spectatorMode: !!state.spectatorMode, defeated: !!state.defeated,
      seed: state.seed, cfg: Object.assign({}, cfg), elapsedSec: state.elapsedSec,
      aiDifficulty: state.aiDifficulty || (cfg && cfg.aiDifficulty) || 'standard',
      ritualPace: state.ritualPace || (cfg && cfg.ritualPace) || 'standard',
      baseYear: state.baseYear, eraName: state.eraName, eraStartYear: state.eraStartYear, royalDynasty: state.royalDynasty,
      autoPause: !!state.autoPause,
      ritualLaw: state.ritualLaw,
      templePrayerBonus: state.templePrayerBonus || 0,
      seasonIdx: state.seasonIdx || 0, weather: state.weather || 'clear', weatherTier: state.weatherTier || 0, weatherStreak: state.weatherStreak || 0, disaster: state.disaster || null, hadWinterSnow: !!state.hadWinterSnow,
      nextWeatherDay: state.nextWeatherDay || 45,
      nextMinorNationDay: state.nextMinorNationDay, minorNationsFormed: state.minorNationsFormed || 0,
      nextBarbarianDay: state.nextBarbarianDay,
      spawnedTimeTraveler: !!state.spawnedTimeTraveler,
      eerieSummitCount: state.eerieSummitCount || 0,
      eerieReignRevealed: !!state.eerieReignRevealed,
      lastYearEndCourtYear: state.lastYearEndCourtYear !== undefined ? state.lastYearEndCourtYear : null,
      yearEndCourt: state.yearEndCourt || null,
      pendingSuccession: state.pendingSuccession || null,
      nations: state.nations,
      talents: state.talents || [],
      legions: state.legions,
      battles: state.battles,
      diplomacy: state.diplomacy,
      alliances: state.alliances,
      envoys: state.envoys,
      envoyRoster: state.envoyRoster || {},
      caravans: state.caravans,
      summit: state.summit,
      royalCoalition: state.royalCoalition || null,
      chronicle: state.chronicle || [],
      nodes: state.nodes.map(n => ({
        id: n.id, ownerId: n.ownerId, level: n.level, isPass: n.isPass, governorId: n.governorId || null,
        autoGov: !!n.autoGov, royalSeat: n.royalSeat || null,
        isFamous: !!n.isFamous, isFamousRuin: !!n.isFamousRuin, famousType: n.famousType || null,
        explored: !!n.explored,
        baseName: n.baseName, pop: n.pop, grain: n.grain, defenseVal: n.defenseVal,
        ...(n.morale !== undefined ? { morale: n.morale } : {}),
        buildings: n.buildings, task: n.task || null, queue: n.queue || [], pendingRaze: !!n.pendingRaze
      }))
    };
    try { localStorage.setItem(SAVE_PREFIX + slot, JSON.stringify(payload)); return true; } catch (e) { return false; }
  }

  function loadFromSlot(slot) {
    try { const raw = localStorage.getItem(SAVE_PREFIX + slot); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function deleteSlot(slot) {
    try { localStorage.removeItem(SAVE_PREFIX + slot); return true; } catch (e) { return false; }
  }

  LGZ.Economy = {
    isBuildingActive, getEffectiveBuildingLevel, getMissingPrereqs, getDependentCapstones, stripCapitalOnlyBuildings,
    getAcademyMul, getNationAcademyXpMul, getNationArmoryXpMul, getNationArmoryMaxLvl,
    getNationRecruitDiscount, getNationDiplomacyDiscount, getNodePosthouseLvl, getNationPosthouseBonus,
    getCapitalTempleLvl, performTempleRitual, canCityBuild,
    getNationAcademyTotalLvl,
    getCityPopCap, getCityPopRateMul, getCourtUpkeep, getCityCivGrainPerMonth,
    getTaskGrainCost, getTaskCorveePop,
    computeNationEconomy, getCityYields, getLocalGrainCap, getBuildingCost, getBuildingTime,
    getPassConvertPreview,
    enqueueCityTask, cancelQueuedTask, cancelActiveTask, demolishBuilding,
    tickEconomy, promoteMinorToNation, listSaveSlots, getAutoSaveMeta, getNewestSaveSlot, saveToSlot, loadFromSlot, deleteSlot
  };
})();
