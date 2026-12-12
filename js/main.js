window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  const T = LGZ.TOKENS;
  const Sound = LGZ.Sound;
  const Ter = LGZ.Terrain;
  const Eco = LGZ.Economy;
  const Mil = LGZ.Military;
  const Dip = LGZ.Diplomacy;
  const escHtml = (str) => String(str == null ? '' : str).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const cfg = {
    scenario: 'standard',
    size: 96,
    nations: 8,
    startCities: 1,
    era: 'archaic',
    fog: 'explore',
    aiDifficulty: 'standard',
    ritualPace: 'standard',
    luckyNations: 'random',
    customNation: '',
    playerColorIdx: 0
  };

  const state = {
    running: false,
    speed: 1,
    elapsedSec: 0,
    visualTime: 0,
    ambientTime: 0,
    seed: 1,
    worldW: 3000,
    worldH: 1980,
    gridScale: 4,
    gridW: 0,
    gridH: 0,
    heightGrid: null,
    moistGrid: null,
    forestGrid: null,
    detailGrid: null,
    nations: [],
    nodes: [],
    edges: [],
    rivers: [],
    legions: [],
    battles: {},
    liveCanopies: [],
    clouds: [],
    birds: [],
    herds: [],
    mountainMists: [],
    coastalWaves: [],
    fishSchools: [],
    merchants: [],
    playerNationId: 0,
    selectedNodeId: null,
    selectedLegionIds: [],
    hoveredNodeId: null,
    autoPause: true,
    prevSpeed: 1,
    modalQueue: [],
    activeDecisionModal: null,
    modalPausedFromSpeed: null,
    lastClick: { kind: null, id: null, ts: 0 },
    rosterOpen: false,
    rosterTab: 'cities',
    historyOpen: false,
    events: [],
    eventHistory: [],
    nextEventId: 1,
    ritualLaw: 50,
    seasonIdx: 0,
    weather: 'clear',
    weatherTier: 0,
    weatherStreak: 0,
    disaster: null,
    hadWinterSnow: false,
    nextWeatherDay: 24,
    lastRumorAt: -999,
    pendingRumorCount: 0,
    rumorFlavorIdx: 0,
    chronicle: [],
    historyTab: 'events',
    mapLens: 'terrain',
    diplomacy: {},
    alliances: [],
    envoys: [],
    caravans: [],
    dipTab: 'envoys',
    talentSubTab: 'court',
    dipPickerFor: null,
    audSession: null,
    envoyRoster: {},
    summit: null,
    royalCoalition: null,
    endgameShown: false,
    nextMinorNationDay: 210,
    minorNationsFormed: 0,
    factionOverlay: null,
    ctxPopover: null, // { kind: 'node'|'legion'|'battle'|'garrison_pick'|'recruit', id, worldX, worldY, sub }
    hitTargets: { garrisonBadges: [], marchingLegions: [], wildCamps: [], battleBadges: [] },
    cam: { x: 0, y: 0, zoom: 0.84, vx: 0, vy: 0 },
    camTarget: null,
    drag: { active: false, moved: false, sx: 0, sy: 0, lastX: 0, lastY: 0 },
    offscreen: null,
    rafId: null,
    lastTs: 0,
    uiTickAcc: 0
  };

  /* ==================== SETUP GUARDRAILS ==================== */
  function syncSetupGuardrails() {
    const scenDesc = document.getElementById('scenario-desc');
    const natHint = document.getElementById('nations-hint');
    const scHint = document.getElementById('start-city-hint');
    const eraHint = document.getElementById('era-hint');
    const fogHint = document.getElementById('fog-hint');

    const eraMap = {
      archaic: { ratio: 0.70, text: '約 70% 荒蕪' },
      medieval: { ratio: 0.40, text: '約 40% 荒蕪' },
      prosperous: { ratio: 0.15, text: '約 15% 荒蕪' }
    };
    const fogMap = { open: '全圖無遮蔽', classic: '已知地貌、隱藏敵軍', explore: '未探雲海、探過永記地貌' };
    eraHint.textContent = eraMap[cfg.era].text;
    fogHint.textContent = fogMap[cfg.fog];
    const diffDesc = { gentle: 'AI 產出 -10% · 節奏較緩、偏重內政', standard: 'AI 產出 100% · 攻守均衡、合縱連橫', harsh: 'AI 產出 +15% · 會師攻堅、精算後勤' };
    const paceDesc = { slow: '禮法下降 0.5×（宗法較穩）', standard: '禮法下降 1.0×（標準）', fast: '禮法下降 1.5×（禮崩加速）' };
    const luckyDesc = { off: '全體列強公平起跑', random: '隨機 2 個 AI 國都加成翻倍', hegemon: '劇本強權國都加成翻倍' };
    const adEl = document.getElementById('ai-diff-hint');
    const rpEl = document.getElementById('ritual-pace-hint');
    const lkEl = document.getElementById('lucky-hint');
    if (adEl) adEl.textContent = diffDesc[cfg.aiDifficulty] || '';
    if (rpEl) rpEl.textContent = paceDesc[cfg.ritualPace] || '';
    if (lkEl) lkEl.textContent = luckyDesc[cfg.luckyNations] || '';

    const nationsSlider = document.getElementById('opt-nations-slider');
    const nationsBadge = document.getElementById('nations-val-badge');
    const startBtns = document.querySelectorAll('#opt-start-cities .opt-btn');

    const isFairScen = (cfg.scenario === 'standard' || cfg.scenario === 'prosperous_feudal' || cfg.scenario === 'chaos_horde');
    const isVariedScen = (cfg.scenario === 'varied');
    const canPickStart = isFairScen || isVariedScen;

    let minN = 2, maxN = 8, lockN = false;
    if (cfg.scenario === 'prosperous_feudal') {
      scenDesc.textContent = '【入門 · 易】禮法 82 · 天子三師坐鎮，宜種田朝饗';
      if (cfg.size === 36) maxN = 6;
      natHint.textContent = `${minN}～${maxN} 國`; scHint.textContent = '列國均等封邑';
    } else if (cfg.scenario === 'chaos_horde') {
      scenDesc.textContent = '【挑戰 · 難】禮法 28 · 禮崩樂壞、開局兩部蠻族叩關';
      if (cfg.size === 36) maxN = 6;
      natHint.textContent = `${minN}～${maxN} 國`; scHint.textContent = '列國均等封邑';
    } else if (cfg.scenario === 'varied') {
      scenDesc.textContent = '【標準 · 中】禮法 58 · 列國強弱參差（AI 隨機 1～5 城），我方自定爵位';
      if (cfg.size === 36) maxN = 6;
      natHint.textContent = `${minN}～${maxN} 國`; scHint.textContent = '我方自定爵位 · 列國隨機 1～5 城';
    } else if (cfg.scenario === 'tripartite') {
      minN = 3; maxN = 3; lockN = true; cfg.nations = 3;
      scenDesc.textContent = '【標準 · 中】禮法 42 · 三強各擁雙軍與城防鼎立';
      natHint.textContent = '鎖定 3 國'; scHint.textContent = '劇本自動配置 3～5 城';
    } else if (cfg.scenario === 'bipolar') {
      minN = 2; maxN = 8;
      if (cfg.nations < 2) cfg.nations = 2;
      scenDesc.textContent = '【標準 · 中】禮法 50 · 兩強各擁雙軍，小邦築垣求生';
      natHint.textContent = '2 強 ＋ ' + Math.max(0, cfg.nations - 2) + ' 小邦';
      scHint.textContent = '劇本配置';
    } else if (cfg.scenario === 'hegemon') {
      minN = 4; maxN = 8;
      if (cfg.nations < 4) cfg.nations = 4;
      scenDesc.textContent = '【入門 · 易】禮法 46 · 霸主三軍壓境，諸侯合縱抗強';
      natHint.textContent = '1 霸主 ＋ ' + (cfg.nations - 1) + ' 諸侯';
      scHint.textContent = '劇本配置';
    } else {
      scenDesc.textContent = '【標準 · 中】禮法 62 · 列國公平起跑，春秋常態局';
      if (cfg.size === 36) maxN = 6;
      natHint.textContent = `${minN}～${maxN} 國`; scHint.textContent = '列國均等封邑';
    }

    cfg.nations = Math.max(minN, Math.min(maxN, cfg.nations));
    if (nationsSlider) {
      nationsSlider.min = String(minN);
      nationsSlider.max = String(maxN);
      nationsSlider.value = String(cfg.nations);
      nationsSlider.disabled = lockN;
    }
    if (nationsBadge) nationsBadge.textContent = `${cfg.nations} 國`;

    const maxStartCitiesBudget = Math.floor(cfg.size * 0.45);
    let maxAllowedStart = 5;
    if (isFairScen) maxAllowedStart = Math.max(1, Math.min(5, Math.floor(maxStartCitiesBudget / Math.max(1, cfg.nations))));
    else if (isVariedScen) maxAllowedStart = Math.max(1, Math.min(5, maxStartCitiesBudget - Math.max(0, cfg.nations - 1)));

    if (canPickStart && cfg.startCities > maxAllowedStart) cfg.startCities = maxAllowedStart;
    startBtns.forEach(btn => {
      const sc = Number(btn.dataset.val);
      const disabled = !canPickStart || sc > maxAllowedStart;
      btn.disabled = disabled;
      btn.classList.toggle('active', canPickStart && sc === cfg.startCities);
    });

    let majorCities = 0;
    if (isFairScen) majorCities = cfg.nations * cfg.startCities;
    else if (isVariedScen) majorCities = Math.min(maxStartCitiesBudget, cfg.startCities + Math.round((cfg.nations - 1) * 2.5));
    else if (cfg.scenario === 'tripartite') majorCities = 3 * (cfg.size >= 64 ? 5 : 3);
    else if (cfg.scenario === 'bipolar') majorCities = 2 * (cfg.size >= 64 ? 6 : 4) + Math.max(0, cfg.nations - 2);
    else if (cfg.scenario === 'hegemon') majorCities = (cfg.size >= 64 ? 7 : 5) + (cfg.nations - 1);

    const remain = Math.max(0, cfg.size - majorCities);
    const wildEst = Math.round(remain * eraMap[cfg.era].ratio);
    const minorEst = Math.max(0, remain - wildEst);

    document.getElementById('guard-summary').textContent =
      `${cfg.size} 據點 ｜ ${cfg.nations} 國（${isVariedScen ? '約 ' : ''}${majorCities} 城）｜ 約 ${minorEst} 次要勢力 ｜ 約 ${wildEst} 野地`;
  }

  /* ==================== LIVING ECOLOGY & MERCHANTS ==================== */
  function rebuildMerchants(rng) {
    const r = rng || Ter.mulberry32(state.seed + 999);
    const merchants = [];
    for (let idx = 0; idx < state.edges.length; idx++) {
      const e = state.edges[idx];
      if (e.isSeaLane) continue;
      const a = state.nodes[e.a], b = state.nodes[e.b];
      if (a.level <= 0 || b.level <= 0) continue;
      const mA = (a.buildings.find(x => x.type === 'market') || { level: 0 }).level;
      const mB = (b.buildings.find(x => x.type === 'market') || { level: 0 }).level;
      const mSum = mA + mB;
      if (mSum <= 0) continue;
      const count = Math.min(3, Math.max(1, Math.ceil(mSum * 0.7)));
      for (let k = 0; k < count; k++) {
        merchants.push({ edgeIdx: idx, t: 0.16 + r() * 0.68, dir: r() < 0.5 ? 1 : -1, speed: 0.042 + r() * 0.022 });
      }
    }
    state.merchants = merchants;
  }

  function initLivingEcology(rng) {
    const W = state.worldW, H = state.worldH;
    state.clouds = [];
    for (let i = 0; i < 10; i++) {
      state.clouds.push({ x: rng() * (W + 400) - 200, y: 80 + rng() * (H - 160), rx: 140 + rng() * 150, ry: 34 + rng() * 28, speed: 5 + rng() * 6, alpha: 0.25 + rng() * 0.16 });
    }
    state.birds = [];
    for (let i = 0; i < 6; i++) {
      const ang = (rng() - 0.5) * 0.7 + (rng() < 0.5 ? 0 : Math.PI);
      const count = 3 + Math.floor(rng() * 4);
      const offsets = [];
      for (let b = 0; b < count; b++) offsets.push({ dx: -b * 8 + (rng() - 0.5) * 3, dy: (b % 2 === 0 ? 1 : -1) * b * 5 });
      state.birds.push({ x: rng() * W, y: rng() * H, vx: Math.cos(ang) * (24 + rng() * 14), vy: Math.sin(ang) * (24 + rng() * 14), phase: rng() * 6.28, offsets });
    }
    state.herds = [];
    let tries = 0;
    while (state.herds.length < 7 && tries < 450) {
      tries++;
      const hx = 180 + rng() * (W - 360), hy = 180 + rng() * (H - 360);
      const h = Ter.sampleField(state, state.heightGrid, hx, hy);
      const m = Ter.sampleField(state, state.moistGrid, hx, hy);
      const f = Ter.sampleField(state, state.forestGrid, hx, hy);
      const bio = Ter.classifyBiome(h, m, f);
      if (bio.key !== 'grassland' && bio.key !== 'basin') continue;
      if (state.nodes.some(n => Math.hypot(hx - n.x, hy - n.y) < 110)) continue;
      const members = [];
      const cnt = 3 + Math.floor(rng() * 3);
      for (let k = 0; k < cnt; k++) members.push({ ox: (rng() - 0.5) * 18, oy: (rng() - 0.5) * 14 });
      state.herds.push({ x: hx, y: hy, homeX: hx, homeY: hy, ang: rng() * 6.28, speed: 4.5 + rng() * 3, members });
    }

    // Mountain-hugging slow mist wisps
    state.mountainMists = [];
    let mTries = 0;
    while (state.mountainMists.length < 10 && mTries < 420) {
      mTries++;
      const mx = 150 + rng() * (W - 300), my = 150 + rng() * (H - 300);
      const h = Ter.sampleField(state, state.heightGrid, mx, my);
      if (h < 0.68) continue;
      if (state.mountainMists.some(mm => Math.hypot(mx - mm.homeX, my - mm.homeY) < 145)) continue;
      state.mountainMists.push({
        x: mx, y: my, homeX: mx, homeY: my,
        rx: 54 + rng() * 52, ry: 15 + rng() * 13,
        rot: (rng() - 0.5) * 0.55,
        phase: rng() * 6.28, speed: 0.24 + rng() * 0.20,
        alpha: 0.16 + rng() * 0.10
      });
    }

    // Gentle coastal breathing wave arcs (parallel to local shoreline)
    state.coastalWaves = [];
    let wTries = 0;
    const seaL = LGZ.TOKENS.seaLevel;
    while (state.coastalWaves.length < 24 && wTries < 900) {
      wTries++;
      const wx = 135 + rng() * (W - 270), wy = 135 + rng() * (H - 270);
      const h = Ter.sampleField(state, state.heightGrid, wx, wy);
      if (h >= seaL - 0.008 || h < seaL - 0.052) continue;
      if (state.coastalWaves.some(cw => Math.hypot(wx - cw.x, wy - cw.y) < 76)) continue;
      const gx = Ter.sampleField(state, state.heightGrid, wx + 12, wy) - Ter.sampleField(state, state.heightGrid, wx - 12, wy);
      const gy = Ter.sampleField(state, state.heightGrid, wx, wy + 12) - Ter.sampleField(state, state.heightGrid, wx, wy - 12);
      if (Math.hypot(gx, gy) < 0.004) continue;
      const shoreAng = Math.atan2(gy, gx) + Math.PI * 0.5;
      state.coastalWaves.push({
        x: wx, y: wy, ang: shoreAng, gx, gy,
        len: 14 + rng() * 14, phase: rng() * 6.28, period: 4.4 + rng() * 2.2
      });
    }

    // Sea & Inland Lake Fish Schools
    state.fishSchools = [];
    const spawnFishSchool = (fx, fy, isLake) => {
      const cnt = 4 + Math.floor(rng() * 3);
      const members = [];
      for (let k = 0; k < cnt; k++) {
        members.push({
          ox: -k * 3.2 + (rng() - 0.5) * 6.5,
          oy: (rng() - 0.5) * 9.5,
          size: 2.1 + rng() * 1.25,
          phase: rng() * 6.28
        });
      }
      state.fishSchools.push({
        x: fx, y: fy, homeX: fx, homeY: fy,
        ang: rng() * 6.28,
        turnRate: (rng() - 0.5) * 0.34,
        speed: isLake ? (4.8 + rng() * 3.0) : (6.8 + rng() * 4.2),
        isLake, maxDist: isLake ? 42 : 95, members
      });
    };
    if (state.lakeBasins && state.lakeBasins.length) {
      for (const lb of state.lakeBasins) {
        for (let k = 0; k < 2; k++) {
          const lx = lb.nx * W + (rng() - 0.5) * lb.rx * W * 0.5;
          const ly = lb.ny * H + (rng() - 0.5) * lb.ry * H * 0.5;
          if (Ter.sampleField(state, state.heightGrid, lx, ly) < seaL - 0.022) {
            spawnFishSchool(lx, ly, true);
          }
        }
      }
    }
    let fTries = 0;
    while (state.fishSchools.length < 11 && fTries < 650) {
      fTries++;
      const fx = 150 + rng() * (W - 300), fy = 150 + rng() * (H - 300);
      const h = Ter.sampleField(state, state.heightGrid, fx, fy);
      if (h >= seaL - 0.032) continue;
      if (state.fishSchools.some(fs => Math.hypot(fx - fs.homeX, fy - fs.homeY) < 135)) continue;
      spawnFishSchool(fx, fy, false);
    }

    rebuildMerchants(rng);
  }

  /* ==================== WORLD GENERATION ==================== */
  function generateWorld(seed, savedOverlay = null) {
    state.seed = seed;
    const rng = Ter.mulberry32(seed);

    if (cfg.size === 36) { state.worldW = 2360; state.worldH = 1560; }
    else if (cfg.size === 64) { state.worldW = 3000; state.worldH = 1980; }
    else { state.worldW = 3680; state.worldH = 2420; }

    Ter.generateTerrainFields(state, cfg, rng);

    const W = state.worldW, H = state.worldH;
    const padX = 180, padY = 170;

    const distToRiver = (x, y) => {
      let best = Infinity;
      for (const rv of state.rivers) {
        for (let i = 0; i < rv.length - 1; i++) {
          const d = Ter.pointToSegDist(x, y, rv[i].x, rv[i].y, rv[i + 1].x, rv[i + 1].y);
          if (d < best) best = d;
        }
      }
      return best;
    };

    const isCoastal = (x, y) => {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        if (Ter.sampleField(state, state.heightGrid, x + Math.cos(ang) * 48, y + Math.sin(ang) * 48) < T.seaLevel) return true;
      }
      return false;
    };

    const isNearMountain = (x, y) => {
      let count = 0;
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        if (Ter.sampleField(state, state.heightGrid, x + Math.cos(ang) * 72, y + Math.sin(ang) * 72) >= T.mountainLevel) count++;
      }
      return count >= 2;
    };

    const nodes = [];
    const minDist = cfg.size === 36 ? 226 : (cfg.size === 64 ? 214 : 204);
    let attempts = 0;
    while (nodes.length < cfg.size && attempts < 28000) {
      attempts++;
      const x = padX + rng() * (W - padX * 2);
      const y = padY + rng() * (H - padY * 2);
      const h = Ter.sampleField(state, state.heightGrid, x, y);
      if (h < T.seaLevel + 0.025 || h >= T.mountainLevel - 0.025) continue;
      let ok = true;
      for (const n of nodes) if (Math.hypot(x - n.x, y - n.y) < minDist) { ok = false; break; }
      if (!ok) continue;
      const m = Ter.sampleField(state, state.moistGrid, x, y);
      const f = Ter.sampleField(state, state.forestGrid, x, y);
      const bio = Ter.classifyBiome(h, m, f);
      const farmPlots = [];
      for (let fp = 0; fp < 4; fp++) {
        const ang = (fp / 4) * Math.PI * 2 + rng() * 0.8;
        farmPlots.push({ ang, dist: 34 + rng() * 14, w: 18 + rng() * 10, h: 11 + rng() * 6, rot: ang + (rng() - 0.5) * 0.4 });
      }
      nodes.push({
        id: nodes.length, x, y, h, m,
        biomeKey: bio.key, biomeName: bio.name,
        isMountainGap: isNearMountain(x, y),
        isCoastal: isCoastal(x, y),
        isRiverside: distToRiver(x, y) < 52,
        ownerId: -1, level: 1, isPass: false, isFamous: false, isFamousRuin: false, famousType: null, royalSeat: null,
        explored: false, baseName: '', wildBase: bio.wildBase,
        pop: 450, grain: 180, defenseVal: 85,
        buildings: [], task: null, queue: [], pendingRaze: false, neighbors: [], farmPlots
      });
    }

    const sampleChordClear = (a, b) => {
      let maxH = 0, minH = 1;
      for (let s = 1; s <= 12; s++) {
        const t = s / 13;
        const h = Ter.sampleField(state, state.heightGrid, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
        if (h > maxH) maxH = h;
        if (h < minH) minH = h;
      }
      return { crossesMountain: maxH >= T.mountainLevel, crossesWater: minH < T.seaLevel };
    };

    const edges = [];
    const edgeSet = new Set();
    const makeEdge = (i, j, isSeaLane = false) => {
      if (i === j) return false;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (edgeSet.has(key)) return false;
      const built = Ter.buildWindingRoadPath(state, nodes[i], nodes[j], isSeaLane);
      edgeSet.add(key);
      edges.push({ a: i, b: j, pts: built.pts, style: built.style, isSeaLane });
      nodes[i].neighbors.push(j);
      nodes[j].neighbors.push(i);
      return true;
    };

    const maxEdgeLen = minDist * 2.25;
    for (let i = 0; i < nodes.length; i++) {
      const cands = [];
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d > maxEdgeLen) continue;
        const chk = sampleChordClear(nodes[i], nodes[j]);
        if (chk.crossesMountain || chk.crossesWater) continue;
        cands.push({ j, d });
      }
      cands.sort((u, v) => u.d - v.d);
      let added = 0;
      for (const c of cands) {
        if (added >= 3) break;
        let blockedByMid = false;
        const mx = (nodes[i].x + nodes[c.j].x) * 0.5, my = (nodes[i].y + nodes[c.j].y) * 0.5;
        const halfD = c.d * 0.45;
        for (let k = 0; k < nodes.length; k++) {
          if (k === i || k === c.j) continue;
          if (Math.hypot(nodes[k].x - mx, nodes[k].y - my) < halfD) { blockedByMid = true; break; }
        }
        if (!blockedByMid || added === 0) { makeEdge(i, c.j, false); added++; }
      }
    }

    const getComponents = () => {
      const vis = new Set(), comps = [];
      for (const n of nodes) {
        if (vis.has(n.id)) continue;
        const comp = [], q = [n.id]; vis.add(n.id);
        while (q.length) {
          const u = q.shift(); comp.push(u);
          for (const v of nodes[u].neighbors) if (!vis.has(v)) { vis.add(v); q.push(v); }
        }
        comps.push(comp);
      }
      comps.sort((a, b) => b.length - a.length);
      return comps;
    };

    let comps = getComponents();
    while (comps.length > 1) {
      let bestPair = null, bestScore = Infinity, bestIsSea = false;
      for (let cIdx = 1; cIdx < comps.length; cIdx++) {
        for (const u of comps[0]) {
          for (const v of comps[cIdx]) {
            const d = Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y);
            const chk = sampleChordClear(nodes[u], nodes[v]);
            const sea = chk.crossesWater && !chk.crossesMountain;
            const pen = chk.crossesMountain ? 850 : 0;
            if (d + pen < bestScore) { bestScore = d + pen; bestPair = [u, v]; bestIsSea = sea; }
          }
        }
      }
      if (!bestPair) break;
      makeEdge(bestPair[0], bestPair[1], bestIsSea);
      if (bestIsSea) { nodes[bestPair[0]].isCoastal = true; nodes[bestPair[1]].isCoastal = true; }
      comps = getComponents();
    }

    const customTrim = (cfg.customNation || '').replace(/\s+/g, '');
    const customChar = customTrim ? Array.from(customTrim)[0] : '';
    const poolChars = Ter.shuffle(LGZ.NATION_CHARS.filter(c => c !== customChar), rng);
    const nations = [];
    const variedTargets = [];
    if (cfg.scenario === 'varied') {
      const maxMajorBudget = Math.floor(cfg.size * 0.45);
      const weights = [1, 1, 2, 2, 3, 3, 4, 5];
      variedTargets.push(Math.max(1, Math.min(5, cfg.startCities || 1)));
      let sumC = variedTargets[0];
      for (let k = 1; k < cfg.nations; k++) {
        const pick = weights[Math.floor(rng() * weights.length)];
        variedTargets.push(pick);
        sumC += pick;
      }
      let guard = 0;
      while (sumC > maxMajorBudget && guard++ < 60) {
        let bestIdx = -1, bestVal = 1;
        for (let k = 1; k < variedTargets.length; k++) {
          if (variedTargets[k] > bestVal) { bestVal = variedTargets[k]; bestIdx = k; }
        }
        if (bestIdx < 0) break;
        variedTargets[bestIdx]--;
        sumC--;
      }
    }

    for (let i = 0; i < cfg.nations; i++) {
      let targetCities = cfg.startCities, roleLabel = '諸侯';
      if (cfg.scenario === 'varied') {
        targetCities = variedTargets[i] || 1;
        roleLabel = i === 0 ? '我方諸侯' : (targetCities >= 4 ? '方伯強權' : (targetCities >= 2 ? '諸侯邦國' : '小邦城邑'));
      } else if (cfg.scenario === 'tripartite') { targetCities = cfg.size >= 64 ? 5 : 3; roleLabel = '區域強權'; }
      else if (cfg.scenario === 'bipolar') { targetCities = i < 2 ? (cfg.size >= 64 ? 6 : 4) : 1; roleLabel = i < 2 ? '霸權大國' : '夾縫邦國'; }
      else if (cfg.scenario === 'hegemon') { targetCities = i === 0 ? (cfg.size >= 64 ? 7 : 5) : 1; roleLabel = i === 0 ? '霸主強國' : '諸侯小邦'; }

      let ch = poolChars[i];
      let fullName = ch + '國';
      if (i === 0 && customChar) {
        ch = customChar;
        fullName = customChar + '國';
      }

      const pKeys = (LGZ.MAJOR_PERSONALITIES && LGZ.MAJOR_PERSONALITIES.length) ? LGZ.MAJOR_PERSONALITIES : Object.keys(LGZ.AI_PERSONALITIES);
      let initGold = targetCities >= 2 ? 480 : 360;
      let initGrain = targetCities >= 2 ? 820 : 560;
      if (cfg.scenario === 'prosperous_feudal') { initGold = 420; initGrain = 700; }
      else if (cfg.scenario === 'chaos_horde') { initGold = 400; initGrain = 680; }
      else if (cfg.scenario === 'bipolar') { initGold = i < 2 ? 720 : 340; initGrain = i < 2 ? 1350 : 520; }
      else if (cfg.scenario === 'tripartite') { initGold = 680; initGrain = 1250; }
      else if (cfg.scenario === 'hegemon') { initGold = i === 0 ? 950 : 440; initGrain = i === 0 ? 1800 : 750; }
      const pSwatchList = LGZ.PLAYER_COLOR_SWATCHES || [];
      const chosenSwatch = (cfg.playerColorIdx !== undefined && pSwatchList[cfg.playerColorIdx]) ? pSwatchList[cfg.playerColorIdx] : null;
      const aiColorPool = chosenSwatch
        ? LGZ.NATION_COLORS.filter(c => c.fill !== chosenSwatch.fill)
        : LGZ.NATION_COLORS;
      const natColor = (i === 0 && chosenSwatch)
        ? chosenSwatch
        : aiColorPool[(i === 0 ? 0 : (chosenSwatch ? i - 1 : i)) % aiColorPool.length];
      nations.push({
        id: i, char: ch, name: fullName,
        color: natColor,
        isPlayer: i === 0, isSuzerain: false, roleLabel, targetCities,
        personality: i === 0 ? 'virtuous' : pKeys[(i + Math.floor(rng() * 4)) % pKeys.length],
        reputation: cfg.scenario === 'prosperous_feudal' ? 62 : 50, isLucky: false, eliminated: false,
        gold: initGold, grain: initGrain, grainCap: Math.max(1500, initGrain + 600),
        capitalId: -1
      });
    }

    // Randomized Royal Suzerain Dynasty (unique per game, e.g., 崇王室 / 虞王室 -> 崇曆 / 虞曆)
    const usedChars = new Set(nations.map(n => n.char));
    const dynPool = (LGZ.ROYAL_DYNASTY_POOL || ['虞','夏','商','崇','昭']).filter(c => !usedChars.has(c));
    const royalDynasty = dynPool.length ? dynPool[Math.floor(rng() * dynPool.length)] : '崇';
    state.royalDynasty = royalDynasty;
    state.baseYear = 320 + Math.floor(rng() * 460);
    state.eraName = LGZ.generateEraName(rng);
    state.eraStartYear = state.baseYear;

    const suzId = nations.length;
    nations.push({
      id: suzId, char: royalDynasty, dynasty: royalDynasty, name: `大${royalDynasty}王廷`,
      color: { fill: '#8a5a18', roof: '#9e691e', wallL: '#f7efd8', wallR: '#d4c39c', stroke: '#4d3008', tint: 'rgba(138, 90, 24, 0.14)', name: '王畿玄黃' },
      isPlayer: false, isSuzerain: true, roleLabel: '天下共主', targetCities: 2,
      personality: 'guardian', reputation: 75, isLucky: false, eliminated: false,
      gold: 500, grain: 750, grainCap: 1600, capitalId: -1
    });

    const takenNodes = new Set();
    const landNodeIds = nodes.filter(n => n.neighbors.length >= 2).map(n => n.id);
    const poolCaps = landNodeIds.length >= nations.length ? landNodeIds : nodes.map(n => n.id);

    // Place Suzerain FIRST at a truly random spot, then space Player & AIs evenly
    const spawnOrder = [suzId, ...nations.filter(n => n.id !== suzId).map(n => n.id)];
    for (let ordIdx = 0; ordIdx < spawnOrder.length; ordIdx++) {
      const i = spawnOrder[ordIdx];
      let pick = -1;
      if (nations[i].isSuzerain) {
        const avail = poolCaps.filter(id => !takenNodes.has(id));
        pick = avail.length ? avail[Math.floor(rng() * avail.length)] : -1;
      } else {
        const cands = [];
        for (const id of poolCaps) {
          if (takenNodes.has(id)) continue;
          let minToTaken = Infinity;
          for (const t of takenNodes) minToTaken = Math.min(minToTaken, Math.hypot(nodes[id].x - nodes[t].x, nodes[id].y - nodes[t].y));
          cands.push({ id, d: minToTaken });
        }
        cands.sort((a, b) => b.d - a.d);
        const topK = Math.min(ordIdx === 1 ? 5 : 2, cands.length);
        pick = cands.length ? cands[Math.floor(rng() * topK)].id : -1;
      }
      if (pick === -1) pick = nodes.find(n => !takenNodes.has(n.id)).id;
      takenNodes.add(pick);
      nations[i].capitalId = pick;
      const cap = nodes[pick];
      cap.ownerId = i;
      if (nations[i].isSuzerain) {
        cap.level = 3;
        cap.pop = 2400;
        cap.grain = 480;
        cap.defenseVal = 220;
        cap.royalSeat = 'jing';
        cap.buildings = [{ type: 'farm', level: 2 }, { type: 'market', level: 1 }, { type: 'barracks', level: 1 }, { type: 'granary', level: 1 }];
      } else {
        cap.level = nations[i].targetCities >= 5 ? 3 : 2;
        cap.pop = cap.level === 3 ? 3100 : 1450;
        cap.grain = 420;
        cap.defenseVal = cap.level === 3 ? 220 : 140;
        cap.buildings = [{ type: 'farm', level: 1 }, { type: 'market', level: 1 }, { type: 'barracks', level: 1 }];
        if (cap.level >= 3) cap.buildings.push({ type: 'granary', level: 1 });
      }
    }

    for (const nat of nations) {
      if (nat.isSuzerain) {
        // Suzerain's 2nd royal city (畿) is placed at a completely random unclaimed node anywhere on the map
        const freePool = nodes.filter(x => !takenNodes.has(x.id));
        if (freePool.length) {
          const n = freePool[Math.floor(rng() * freePool.length)];
          takenNodes.add(n.id);
          n.ownerId = nat.id;
          n.level = 2;
          n.pop = 1450;
          n.grain = 360;
          n.defenseVal = 150;
          n.royalSeat = 'ji';
          n.buildings = [{ type: 'farm', level: 1 }, { type: 'market', level: 1 }, { type: 'barracks', level: 1 }];
        }
        continue;
      }
      let owned = 1;
      const frontier = [nat.capitalId];
      while (owned < nat.targetCities && frontier.length) {
        const cur = frontier.shift();
        for (const nb of Ter.shuffle(nodes[cur].neighbors, rng)) {
          if (owned >= nat.targetCities) break;
          if (takenNodes.has(nb)) continue;
          takenNodes.add(nb);
          const n = nodes[nb];
          n.ownerId = nat.id; n.level = 1;
          n.pop = 620 + Math.floor(rng() * 180);
          n.grain = 220; n.defenseVal = n.isMountainGap ? 140 : 90;
          n.buildings = [{ type: n.isMountainGap ? 'defense' : 'farm', level: 1 }];
          frontier.push(nb); owned++;
        }
      }
    }

    const remainingIds = nodes.filter(n => !takenNodes.has(n.id)).map(n => n.id);
    const wildRatio = cfg.era === 'archaic' ? 0.70 : (cfg.era === 'medieval' ? 0.40 : 0.15);
    const guaranteedMinor = new Set();
    if (cfg.era === 'archaic') {
      for (const nat of nations) {
        const cand = nodes[nat.capitalId].neighbors.find(id => !takenNodes.has(id) && !guaranteedMinor.has(id));
        if (cand !== undefined) guaranteedMinor.add(cand);
      }
    }

    const poolRem = Ter.shuffle(remainingIds.filter(id => !guaranteedMinor.has(id)), rng);
    const targetWildCount = Math.min(poolRem.length, Math.round(remainingIds.length * wildRatio));
    const wildSet = new Set(poolRem.slice(0, targetWildCount));

    const cityNames = Ter.shuffle(LGZ.CITY_NAME_POOL, rng);
    const wildPrefixes = Ter.shuffle(LGZ.WILD_PREFIX_POOL, rng);
    let cityNameIdx = 0, wildPrefIdx = 0;

    for (const n of nodes) {
      if (wildSet.has(n.id)) {
        n.ownerId = -1;
        let minCapDist = Infinity;
        for (const nat of nations) minCapDist = Math.min(minCapDist, Math.hypot(n.x - nodes[nat.capitalId].x, n.y - nodes[nat.capitalId].y));
        const nearCap = minCapDist < minDist * 2.1;
        const r = rng();
        const barrenTier = nearCap ? (r < 0.65 ? 1 : 2) : (r < 0.22 ? 1 : (r < 0.46 ? 2 : (r < 0.72 ? 3 : (r < 0.90 ? 4 : 5))));
        n.level = -barrenTier; n.pop = 0; n.grain = 0; n.defenseVal = 0; n.buildings = [];
        n.baseName = wildPrefixes[wildPrefIdx++ % wildPrefixes.length] + n.wildBase;
      } else {
        n.baseName = cityNames[cityNameIdx++ % cityNames.length];
        if (n.ownerId === -1) {
          n.ownerId = -2;
          n.level = cfg.era === 'prosperous' && rng() < 0.35 ? 2 : 1;
          n.pop = n.level === 2 ? 1300 : (520 + Math.floor(rng() * 260));
          n.grain = n.level === 2 ? 340 : 190;
          n.defenseVal = n.isMountainGap ? 155 : (n.level === 2 ? 130 : 85);
          n.buildings = [{ type: 'farm', level: 1 }];
          if (n.level === 2) n.buildings.push({ type: 'market', level: 1 });
        }
      }
    }

    // Decoupled Famous Cities (~9% of map nodes, randomly across Capitals, Cities & 1-2 Wilderness Ruins)
    const famousKeys = Object.keys(LGZ.FAMOUS_TYPES);
    const totalFamousTarget = Math.max(3, Math.round(cfg.size * 0.09));
    const ruinCount = Math.min(nodes.filter(n => n.level < 0).length, cfg.size === 36 ? 1 : 2);
    const cityFamousCount = totalFamousTarget - ruinCount;

    const cityCands = Ter.shuffle(nodes.filter(n => n.level > 0), rng);
    for (let k = 0; k < Math.min(cityFamousCount, cityCands.length); k++) {
      const fc = cityCands[k];
      const fKey = famousKeys[(k + Math.floor(rng() * 2)) % famousKeys.length];
      const ft = LGZ.FAMOUS_TYPES[fKey];
      fc.isFamous = true;
      fc.famousType = fKey;
      fc.defenseVal += (ft.defFlat || 15);
      if (fc.ownerId === -2) {
        fc.level = Math.max(fc.level, 2);
        fc.pop = Math.max(fc.pop, 1350);
        fc.grain = Math.max(fc.grain, 340);
        if (!fc.buildings.some(b => b.type === 'market')) fc.buildings.push({ type: 'market', level: 1 });
      }
    }
    const ruinCands = Ter.shuffle(nodes.filter(n => n.level < 0), rng);
    for (let k = 0; k < ruinCount; k++) {
      const rc = ruinCands[k];
      rc.isFamousRuin = true;
      rc.famousType = famousKeys[(cityFamousCount + k) % famousKeys.length];
    }

    for (const nat of nations) {
      if (!nat.monarch) nat.monarch = LGZ.generateMonarch(nat, rng, state.baseYear);
    }
    state.nations = nations;
    state.nodes = nodes;
    state.edges = edges;
    state.legions = [];
    state.battles = {};
    state.events = [];
    state.eventHistory = [];
    state.playerNationId = 0;
    state.selectedNodeId = null;
    state.selectedLegionIds = [];
    state.ctxPopover = null;
    state.elapsedSec = 0;
    state.visualTime = 0;
    state.ambientTime = 0;
    state.aiDifficulty = cfg.aiDifficulty || 'standard';
    state.ritualPace = cfg.ritualPace || 'standard';
    const scenRitualMap = { prosperous_feudal: 82, standard: 62, varied: 58, bipolar: 50, tripartite: 42, hegemon: 46, chaos_horde: 28 };
    state.ritualLaw = scenRitualMap[cfg.scenario] !== undefined ? scenRitualMap[cfg.scenario] : 62;
    state.seasonIdx = 0;
    state.weather = 'clear';
    state.weatherTier = 0;
    state.weatherStreak = 0;
    state.disaster = null;
    state.hadWinterSnow = false;
    state.nextWeatherDay = 24;
    state.lastRumorAt = -999;
    state.pendingRumorCount = 0;
    state.lastRumorIndices = [];
    state.weatherVisual = null;
    state.chronicle = [];
    state.royalCoalition = null;
    state.yearEndCourt = null;
    state.pendingSuccession = null;
    state.lastYearEndCourtYear = -1;
    state.templePrayerBonus = 0;
    state.spawnedTimeTraveler = false;
    state.eerieSummitCount = 0;
    state.eerieReignRevealed = false;
    state.floatTexts = [];
    state.hoveredNodeId = null;
    state.endgameShown = false;
    state.defeated = false;
    state.spectatorMode = false;
    state.activeBattleModalNodeId = null;
    state.lastBattleSummary = {};
    state.pendingBattleNextCaptureNodeId = null;
    state.battleEndAutoAdvanceAt = 0;
    state.modalQueue = [];
    state.activeDecisionModal = null;
    state.modalPausedFromSpeed = null;
    closeGovDrawer();
    document.querySelectorAll('.modal-backdrop.open').forEach(el => el.classList.remove('open'));
    state.lastKnownLegionCap = undefined;
    state.nextMinorNationDay = 180 + Math.floor(rng() * 90);
    state.minorNationsFormed = 0;
    state.nextBarbarianDay = cfg.scenario === 'prosperous_feudal' ? 360 : (cfg.scenario === 'chaos_horde' ? 180 : 240);
    state.factionOverlay = null;
    state.marchMode = false;

    if (savedOverlay) {
      state.elapsedSec = savedOverlay.elapsedSec || 0;
      state.aiDifficulty = savedOverlay.aiDifficulty || (savedOverlay.cfg && savedOverlay.cfg.aiDifficulty) || state.aiDifficulty || 'standard';
      state.ritualPace = savedOverlay.ritualPace || (savedOverlay.cfg && savedOverlay.cfg.ritualPace) || state.ritualPace || 'standard';
      if (savedOverlay.baseYear) state.baseYear = savedOverlay.baseYear;
      if (savedOverlay.eraName) state.eraName = savedOverlay.eraName;
      if (savedOverlay.eraStartYear) state.eraStartYear = savedOverlay.eraStartYear;
      if (savedOverlay.royalDynasty) state.royalDynasty = savedOverlay.royalDynasty;
      if (savedOverlay.autoPause !== undefined) state.autoPause = !!savedOverlay.autoPause;
      if (savedOverlay.ritualLaw !== undefined) state.ritualLaw = savedOverlay.ritualLaw;
      if (savedOverlay.templePrayerBonus !== undefined) state.templePrayerBonus = savedOverlay.templePrayerBonus;
      if (savedOverlay.seasonIdx !== undefined) state.seasonIdx = savedOverlay.seasonIdx;
      if (savedOverlay.weather) state.weather = savedOverlay.weather;
      if (savedOverlay.weatherTier !== undefined) state.weatherTier = savedOverlay.weatherTier;
      if (savedOverlay.weatherStreak !== undefined) state.weatherStreak = savedOverlay.weatherStreak;
      if (savedOverlay.disaster !== undefined) state.disaster = savedOverlay.disaster;
      if (savedOverlay.hadWinterSnow !== undefined) state.hadWinterSnow = !!savedOverlay.hadWinterSnow;
      if (savedOverlay.nextWeatherDay !== undefined) state.nextWeatherDay = savedOverlay.nextWeatherDay;
      if (savedOverlay.nextMinorNationDay !== undefined) state.nextMinorNationDay = savedOverlay.nextMinorNationDay;
      if (savedOverlay.minorNationsFormed !== undefined) state.minorNationsFormed = savedOverlay.minorNationsFormed;
      if (savedOverlay.nextBarbarianDay !== undefined) state.nextBarbarianDay = savedOverlay.nextBarbarianDay;
      if (savedOverlay.spawnedTimeTraveler !== undefined) state.spawnedTimeTraveler = !!savedOverlay.spawnedTimeTraveler;
      if (savedOverlay.eerieSummitCount !== undefined) state.eerieSummitCount = savedOverlay.eerieSummitCount;
      if (savedOverlay.eerieReignRevealed !== undefined) state.eerieReignRevealed = !!savedOverlay.eerieReignRevealed;
      if (savedOverlay.lastYearEndCourtYear !== undefined) state.lastYearEndCourtYear = savedOverlay.lastYearEndCourtYear;
      if (savedOverlay.yearEndCourt !== undefined) state.yearEndCourt = savedOverlay.yearEndCourt;
      if (savedOverlay.pendingSuccession !== undefined) state.pendingSuccession = savedOverlay.pendingSuccession;
      if (savedOverlay.spectatorMode !== undefined) state.spectatorMode = !!savedOverlay.spectatorMode;
      if (savedOverlay.defeated !== undefined) state.defeated = !!savedOverlay.defeated;
      if (savedOverlay.nations) {
        savedOverlay.nations.forEach((sn, i) => {
          if (state.nations[i]) Object.assign(state.nations[i], sn);
          else state.nations[i] = { ...sn };
          if (LGZ.normalizePersonality && state.nations[i]) {
            state.nations[i].personality = LGZ.normalizePersonality(state.nations[i].personality, state.nations[i]);
          }
        });
        if (!savedOverlay.repScaleV2) {
          for (const nat of state.nations) {
            nat.reputation = Math.max(0, Math.min(100, Math.round(50 + (nat.reputation || 0) * 0.5)));
          }
        }
      }
      if (savedOverlay.nodes) {
        const legacyMap = { mint: 'market', workshop: 'armory' };
        savedOverlay.nodes.forEach((sn, i) => {
          if (!state.nodes[i]) return;
          Object.assign(state.nodes[i], sn);
          const nd = state.nodes[i];
          if (Array.isArray(nd.buildings)) {
            const seen = new Set();
            nd.buildings = nd.buildings.reduce((acc, b) => {
              if (!b || !b.type) return acc;
              const mapped = legacyMap[b.type] || b.type;
              if (!LGZ.BUILDINGS[mapped] || seen.has(mapped)) return acc;
              seen.add(mapped);
              acc.push({ ...b, type: mapped });
              return acc;
            }, []);
          }
          if (nd.task && nd.task.buildingType) {
            const mt = legacyMap[nd.task.buildingType] || nd.task.buildingType;
            if (!LGZ.BUILDINGS[mt]) nd.task = null;
            else nd.task.buildingType = mt;
          }
          if (Array.isArray(nd.queue)) {
            nd.queue = nd.queue.filter(q => {
              if (!q || !q.buildingType) return true;
              const mt = legacyMap[q.buildingType] || q.buildingType;
              if (!LGZ.BUILDINGS[mt]) return false;
              q.buildingType = mt;
              return true;
            });
          }
        });
      }
      if (savedOverlay.legions) state.legions = savedOverlay.legions;
      if (savedOverlay.battles) state.battles = savedOverlay.battles;
      if (savedOverlay.diplomacy) state.diplomacy = savedOverlay.diplomacy; else Dip.initDiplomacy(state);
      state.alliances = savedOverlay.alliances || [];
      state.envoys = savedOverlay.envoys || [];
      state.envoyRoster = savedOverlay.envoyRoster || {};
      state.caravans = savedOverlay.caravans || [];
      if (savedOverlay.summit) state.summit = savedOverlay.summit; else Dip.initSummitState(state);
      state.royalCoalition = savedOverlay.royalCoalition || null;
      if (savedOverlay.talents && savedOverlay.talents.length) {
        state.talents = savedOverlay.talents;
        LGZ.Talents.syncIds(state);
      } else if (LGZ.Talents) {
        LGZ.Talents.initWorldTalents(state, rng);
      }
      state.chronicle = savedOverlay.chronicle || [];
      Mil.syncIds(state);
      Dip.syncIds(state);
      for (const nd of state.nodes) {
        if (nd && nd.pendingRaze && nd.ownerId === state.playerNationId && nd.level > 0) {
          enqueueDecisionModal({ kind: 'capture_city', nodeId: nd.id }, true);
        }
      }
    } else {
      const aiNats = state.nations.filter(n => !n.isPlayer && !n.isSuzerain);
      if (cfg.luckyNations === 'random') {
        const picked = Ter.shuffle(aiNats, rng).slice(0, Math.min(2, aiNats.length));
        for (const pn of picked) pn.isLucky = true;
      } else if (cfg.luckyNations === 'hegemon') {
        const sorted = [...aiNats].sort((a, b) => b.targetCities - a.targetCities);
        for (const pn of sorted.slice(0, Math.min(2, sorted.length))) pn.isLucky = true;
      }
      Dip.initDiplomacy(state);
      Dip.initSummitState(state);
      Mil.initMinorGarrisons(state, cfg.era);

      const royalTrait = { id: 'royal_guard', name: '天子王師', desc: '耗糧大幅減免、軍餉 -35%、攻防 +18%、免斷糧減益' };
      let starterId = 9001;
      const pushStarterLegion = (nat, nodeId, nameSuffix, campsSpec) => {
        const c = Mil.campsToComp(campsSpec || { inf: 1, arc: 1, cav: 0, siege: 0 });
        const size = Mil.totalTroops(c);
        const mg = Mil.getLegionMaxGrain(c);
        state.legions.push({
          id: starterId++, nationId: nat.id, name: `${nat.char}・${nameSuffix}`, level: 1, trait: LGZ.LEGION_TRAITS[(nat.id + starterId) % LGZ.LEGION_TRAITS.length],
          disbanded: false, isMinor: false, exiled: false, nodeId, targetNodeId: null, path: [],
          edgeIdx: -1, marchT: 0, marchDir: 1, retreating: false, mobilizeRem: 0, mobilizeDur: 0,
          maxTroops: size, targetComp: { ...c }, troops: { ...c },
          unitXp: { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 }, skills: { def: 0, atk: 0, log: 0 }, skillPoints: 0, xp: 0, generalId: null, grain: mg, maxGrain: mg
        });
      };
      const ensureDefenseBldg = (nd) => {
        if (!nd || !nd.buildings) return;
        if (!nd.buildings.some(b => b.type === 'defense')) nd.buildings.push({ type: 'defense', level: 1 });
      };

      for (const nat of state.nations) {
        if (nat.capitalId < 0) continue;
        const capNd = state.nodes[nat.capitalId];
        if (!capNd) continue;
        const myNodes = state.nodes.filter(x => x.ownerId === nat.id && x.level > 0);
        if (nat.isSuzerain) {
          const rNames = LGZ.ROYAL_LEGION_NAMES || ['天子六師', '陪畿八師', '巡狩御師'];
          const c1 = Mil.campsToComp({ inf: 4, arc: 2, cav: 1, siege: 1 });
          const g1 = Mil.getLegionMaxGrain(c1);
          state.legions.push({
            id: starterId++, nationId: nat.id, name: `${nat.char}・${rNames[0]}`, level: 4, isRoyalGuard: true, trait: royalTrait,
            disbanded: false, isMinor: false, exiled: false, nodeId: capNd.id, targetNodeId: null, path: [],
            edgeIdx: -1, marchT: 0, marchDir: 1, retreating: false, mobilizeRem: 0, mobilizeDur: 0,
            maxTroops: 2000, targetComp: { ...c1 }, troops: { ...c1 },
            unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 }, skills: { def: 3, atk: 3, log: 2 }, skillPoints: 0, xp: 0, generalId: null, grain: g1, maxGrain: g1
          });
          const jiNd = myNodes.find(x => x.id !== nat.capitalId);
          if (jiNd) {
            const c2 = Mil.campsToComp({ inf: 3, arc: 2, cav: 1, siege: 0 });
            const g2 = Mil.getLegionMaxGrain(c2);
            state.legions.push({
              id: starterId++, nationId: nat.id, name: `${nat.char}・${rNames[1]}`, level: 4, isRoyalGuard: true, trait: royalTrait,
              disbanded: false, isMinor: false, exiled: false, nodeId: jiNd.id, targetNodeId: null, path: [],
              edgeIdx: -1, marchT: 0, marchDir: 1, retreating: false, mobilizeRem: 0, mobilizeDur: 0,
              maxTroops: 1500, targetComp: { ...c2 }, troops: { ...c2 },
              unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 }, skills: { def: 2, atk: 2, log: 2 }, skillPoints: 0, xp: 0, generalId: null, grain: g2, maxGrain: g2
            });
          }
          if (cfg.scenario === 'prosperous_feudal') {
            const c3 = Mil.campsToComp({ inf: 3, arc: 1, cav: 2, siege: 0 });
            const g3 = Mil.getLegionMaxGrain(c3);
            state.legions.push({
              id: starterId++, nationId: nat.id, name: `${nat.char}・${rNames[2]}`, level: 4, isRoyalGuard: true, trait: royalTrait,
              disbanded: false, isMinor: false, exiled: false, nodeId: capNd.id, targetNodeId: null, path: [],
              edgeIdx: -1, marchT: 0, marchDir: 1, retreating: false, mobilizeRem: 0, mobilizeDur: 0,
              maxTroops: 1500, targetComp: { ...c3 }, troops: { ...c3 },
              unitXp: { inf: 0, arc: 0, cav: 0, siege: 0 }, skills: { def: 2, atk: 2, log: 2 }, skillPoints: 0, xp: 0, generalId: null, grain: g3, maxGrain: g3
            });
          }
          continue;
        }
        const secNd = myNodes.find(x => x.id !== capNd.id) || capNd;
        if (cfg.scenario === 'bipolar' && nat.id < 2) {
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 2, arc: 1, cav: 1, siege: 0 });
          pushStarterLegion(nat, secNd.id, '左軍', { inf: 1, arc: 1, cav: 1, siege: 0 });
        } else if (cfg.scenario === 'bipolar') {
          ensureDefenseBldg(capNd);
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 1, arc: 1, cav: 0, siege: 0 });
        } else if (cfg.scenario === 'tripartite') {
          ensureDefenseBldg(secNd);
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 2, arc: 1, cav: 1, siege: 0 });
          pushStarterLegion(nat, secNd.id, '右軍', { inf: 1, arc: 1, cav: 1, siege: 0 });
        } else if (cfg.scenario === 'hegemon' && nat.id === 0) {
          const thirdNd = myNodes.find(x => x.id !== capNd.id && x.id !== secNd.id) || capNd;
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 2, arc: 1, cav: 1, siege: 1 });
          pushStarterLegion(nat, secNd.id, '左軍', { inf: 2, arc: 1, cav: 1, siege: 0 });
          pushStarterLegion(nat, thirdNd.id, '右軍', { inf: 1, arc: 1, cav: 1, siege: 0 });
        } else if (cfg.scenario === 'hegemon') {
          ensureDefenseBldg(capNd);
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 2, arc: 1, cav: 0, siege: 0 });
        } else if (cfg.scenario === 'chaos_horde') {
          ensureDefenseBldg(capNd);
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 1, arc: 1, cav: 1, siege: 0 });
        } else if (cfg.scenario === 'prosperous_feudal') {
          pushStarterLegion(nat, capNd.id, '中軍', { inf: 1, arc: 1, cav: 0, siege: 0 });
        } else {
          pushStarterLegion(nat, capNd.id, '中軍', myNodes.length >= 2 ? { inf: 2, arc: 1, cav: 0, siege: 0 } : { inf: 1, arc: 1, cav: 0, siege: 0 });
        }
      }

      // Scenario-specific Diplomacy setup
      if (cfg.scenario === 'hegemon') {
        const vassals = state.nations.filter(n => !n.isSuzerain && !n.eliminated && n.id !== 0);
        for (let a = 0; a < vassals.length; a++) {
          for (let b = a + 1; b < vassals.length; b++) {
            Dip.adjustRelation(state, vassals[a].id, vassals[b].id, 20);
          }
        }
      }

      // Ensure every nation starts with at least ~3.5 months of reserve grain
      for (const nat of state.nations) {
        if (nat.eliminated || nat.nomadic) continue;
        const eco0 = Eco.computeNationEconomy(state, nat.id);
        const moOut = (eco0.civGrainPerMonth || 0) + (eco0.milGrainPerMonth || 0) + (eco0.courtGrainPerMonth || 0);
        const safeGrain = Math.round(moOut * 3.5);
        if (nat.grain < safeGrain) nat.grain = Math.min(nat.grainCap || 99999, safeGrain);
      }

      Mil.syncIds(state);
      Dip.syncIds(state);
      if (LGZ.Talents) LGZ.Talents.initWorldTalents(state, rng);

      // Spawn immediate barbarian tribes AFTER talents & legion IDs are initialized
      if (cfg.scenario === 'chaos_horde') {
        const wildBorders = state.nodes.filter(n => n.level < 0);
        for (let k = 0; k < 2 && wildBorders.length > 0; k++) {
          const pickIdx = Math.floor(rng() * wildBorders.length);
          const sp = wildBorders.splice(pickIdx, 1)[0];
          Mil.spawnBarbarianInvasion(state, sp, null);
        }
      }
      const scenChron = {
        prosperous_feudal: `禮樂興盛，大${state.royalDynasty}王廷三師威震四海。`,
        varied: `百邦強弱參差，大小諸侯錯落於中原四境。`,
        chaos_horde: `禮崩樂壞，塞外胡塵四起，天下動盪不安。`,
        hegemon: `霸主大軍臨疆，列國諸侯暗謀合縱抗強。`,
        bipolar: `南北兩強爭衡，諸小邦夾縫求生。`,
        tripartite: `三強鼎足而立，連橫合縱一觸即發。`
      };
      addChronicle(`${state.royalDynasty}曆${state.baseYear}年（${state.eraName}元年），${scenChron[cfg.scenario] || `列國並立於世，大${state.royalDynasty}王廷共主尚存。`}`, true);
    }

    Ter.buildEtherealTerrainOffscreen(state, rng);
    initLivingEcology(rng);

    const pCap = state.nodes[state.nations[0].capitalId];
    state.cam.x = pCap.x; state.cam.y = pCap.y;
    state.cam.zoom = cfg.size === 36 ? 0.96 : (cfg.size === 64 ? 0.86 : 0.78);
    state.cam.vx = 0; state.cam.vy = 0; state.camTarget = null;

    hidePopover();
    updateTopBar();
    updateCommandPill();
    renderRoster();
    renderEventFeed();
  }

  /* ==================== VISIBILITY (1-HOP BUILT-IN LEGION VISION) ==================== */
  function getNodeVisibility(node) {
    if (cfg.fog === 'open' || state.spectatorMode) return 'clear';
    const pid = state.playerNationId;
    let clear = false;
    if (node.ownerId === pid) clear = true;
    if (!clear) {
      for (const nbId of node.neighbors) if (state.nodes[nbId].ownerId === pid) { clear = true; break; }
    }
    // Military Access corridor vision
    if (!clear && Dip.getAccessRem) {
      if (node.ownerId >= 0 && Dip.getAccessRem(state, pid, node.ownerId) > 0) clear = true;
      if (!clear) {
        for (const nbId of node.neighbors) {
          const nbOwn = state.nodes[nbId]?.ownerId;
          if (nbOwn >= 0 && Dip.getAccessRem(state, pid, nbOwn) > 0) { clear = true; break; }
        }
      }
    }
    if (!clear) {
      for (const l of state.legions) {
        if (l.disbanded || l.exiled || l.nationId !== pid) continue;
        const lNd = state.nodes[l.nodeId];
        if (l.nodeId === node.id || l.targetNodeId === node.id || (lNd && lNd.neighbors.includes(node.id))) {
          clear = true; break;
        }
        // 久駐斥候（原地駐紮滿 30 日）：2 跳視野
        if (l.targetNodeId === null && (l.stationDays || 0) >= 30 && lNd) {
          for (const hop1 of lNd.neighbors) {
            if (state.nodes[hop1]?.neighbors.includes(node.id)) { clear = true; break; }
          }
          if (clear) break;
        }
      }
    }
    // Envoys clear 1-hop fog along their route
    if (!clear) {
      for (const ev of state.envoys) {
        if (ev.nationId !== pid) continue;
        if (ev.nodeId === node.id || ev.targetNodeId === node.id || (state.nodes[ev.nodeId] && state.nodes[ev.nodeId].neighbors.includes(node.id))) {
          clear = true; break;
        }
      }
    }
    // Progressive Spy Network Vision (Lv.1 Capital -> Lv.2 Neighbors -> Lv.3 Full Nation)
    if (!clear && node.ownerId >= 0) {
      const sDepth = Dip.getSpyDepth(state, pid, node.ownerId);
      const targCapId = state.nations[node.ownerId]?.capitalId;
      if (sDepth >= 3 || (sDepth >= 1 && node.id === targCapId) || (sDepth >= 2 && targCapId !== undefined && state.nodes[targCapId]?.neighbors.includes(node.id))) {
        clear = true;
      }
    }
    // Spy Vision also reveals 3rd-party armies marching toward or fighting at spied nations' cities
    if (!clear) {
      for (const l of state.legions) {
        if (l.disbanded || l.nationId === pid || l.nationId < 0) continue;
        if (l.nodeId === node.id || l.targetNodeId === node.id) {
          const hostId = node.ownerId;
          if (hostId >= 0 && Dip.getSpyDepth(state, pid, hostId) >= 2) { clear = true; break; }
          if (l.targetNodeId !== null) {
            const tOwner = state.nodes[l.targetNodeId]?.ownerId;
            if (tOwner >= 0 && Dip.getSpyDepth(state, pid, tOwner) >= 2) { clear = true; break; }
          }
        }
      }
    }
    if (clear) {
      node.explored = true;
      return 'clear';
    }
    return (cfg.fog === 'classic' || node.explored) ? 'mist' : 'shroud';
  }

  /* ==================== CAMERA HELPERS ==================== */
  function worldToScreen(wx, wy) {
    const wrap = document.getElementById('map-wrap');
    return {
      x: (wx - state.cam.x) * state.cam.zoom + wrap.clientWidth * 0.5,
      y: (wy - state.cam.y) * state.cam.zoom + wrap.clientHeight * 0.5
    };
  }

  function screenToWorld(sx, sy) {
    const wrap = document.getElementById('map-wrap');
    return {
      x: (sx - wrap.clientWidth * 0.5) / state.cam.zoom + state.cam.x,
      y: (sy - wrap.clientHeight * 0.5) / state.cam.zoom + state.cam.y
    };
  }

  function clampCamera() {
    const padX = state.worldW * 0.20, padY = state.worldH * 0.20;
    state.cam.x = Math.max(-padX, Math.min(state.worldW + padX, state.cam.x));
    state.cam.y = Math.max(-padY, Math.min(state.worldH + padY, state.cam.y));
  }

  function panToWorld(wx, wy) {
    state.camTarget = { x: wx, y: wy };
    state.cam.vx = 0; state.cam.vy = 0;
  }

  function getCalendarInfo() {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const totalDays = Math.floor((state.elapsedSec || 0) / daySec);
    const totalMonths = Math.floor(totalDays / 30);
    const dayOfMonth = (totalDays % 30) + 1;
    const absYear = (state.baseYear || 400) + Math.floor(totalMonths / 12);
    const eraYr = Math.max(1, absYear - (state.eraStartYear || state.baseYear || 400) + 1);
    const season = LGZ.SEASONS[totalMonths % 12];
    const sNames = ['春', '夏', '秋', '冬'];
    const sName = sNames[Math.floor((totalDays % 360) / 90)] || '春';
    const dayLbl = dayOfMonth <= 10 ? `初${dayOfMonth}` : `${dayOfMonth}日`;
    const eraNm = state.eraName || '昭寧';
    const suz = state.nations && state.nations.find(n => n.isSuzerain && !n.eliminated);
    const dyn = suz ? (suz.char || state.royalDynasty || '崇') : '亂世';
    const isChaos = !suz;
    return { absYear, eraYr, eraNm, dyn, isChaos, season, sName, dayLbl };
  }

  function getCalendarText() {
    const c = getCalendarInfo();
    const eff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
    const wName = eff ? eff.name : (LGZ.WEATHER_META[state.weather || 'clear'] || LGZ.WEATHER_META.clear).name;
    const dTag = (eff && eff.disasterShort) ? `·${eff.disasterShort}` : '';
    return `${c.dyn}${c.absYear}年 ${c.season}·${wName}${dTag}`;
  }

  function getCalendarHtml() {
    const c = getCalendarInfo();
    const eff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
    const wName = eff ? eff.name : (LGZ.WEATHER_META[state.weather || 'clear'] || LGZ.WEATHER_META.clear).name;
    const dTag = (eff && eff.disasterShort) ? `<span style="color:var(--cinnabar);font-weight:700;">·${eff.disasterShort}</span>` : '';
    return `<span class="dyn-char${c.isChaos ? ' chaos' : ''}">${c.dyn}</span> ${c.absYear}年 ${c.season}·${wName}${dTag}`;
  }

  function addChronicle(text, major) {
    if (!state.chronicle) state.chronicle = [];
    const c = getCalendarInfo();
    state.chronicle.unshift({ yearText: `${c.dyn}${c.absYear}年${c.sName}`, text, major: !!major });
    if (state.chronicle.length > 80) state.chronicle.pop();
  }

  function updateSeasonAndWeather() {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const totalDays = Math.floor(state.elapsedSec / daySec);
    const newSeason = Math.floor((totalDays % 360) / 90);
    if (newSeason !== state.seasonIdx) {
      state.seasonIdx = newSeason;
      if (newSeason === 0 && totalDays > 0 && state.running) {
        try { Eco.saveToSlot('auto', state, cfg); } catch (_) {}
      }
      if (newSeason === 1) state.hadWinterSnow = false;
      const stepRes = LGZ.stepWeatherMarkov ? LGZ.stepWeatherMarkov(state) : { changed: false, disasterChanged: false };
      state.nextWeatherDay = totalDays + 45;
      const eff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
      if (stepRes.disasterChanged && stepRes.nextDisaster && eff && eff.disasterName) {
        pushEvent({ title: `天降災異「${eff.disasterName}」 · ${eff.desc}`, severity: 'important', groupKey: 'weather_disaster' });
        addChronicle(`天時異變，${eff.disasterName}。`, false);
      } else if (newSeason === 0 && state.hadWinterSnow) {
        pushEvent({ title: '瑞雪兆豐年，開春農田產糧額外 +8%', severity: 'world', groupKey: 'weather_shift' });
      } else if (newSeason === 2 && eff) {
        pushEvent({ title: `時入秋收 · ${eff.desc}`, severity: 'world', groupKey: 'weather_shift' });
      } else if (newSeason === 3 && eff) {
        pushEvent({ title: `歲入嚴冬 · ${eff.desc}`, severity: 'world', groupKey: 'weather_shift' });
      }
    } else if (totalDays >= (state.nextWeatherDay || 45)) {
      state.nextWeatherDay = totalDays + 45;
      const stepRes = LGZ.stepWeatherMarkov ? LGZ.stepWeatherMarkov(state) : { changed: false, disasterChanged: false };
      const eff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : null;
      if (stepRes.disasterChanged && stepRes.nextDisaster && eff && eff.disasterName) {
        pushEvent({ title: `天降災異「${eff.disasterName}」 · ${eff.desc}`, severity: 'important', groupKey: 'weather_disaster' });
        addChronicle(`天時異變，${eff.disasterName}。`, false);
      } else if (stepRes.disasterChanged && !stepRes.nextDisaster && stepRes.prevDisaster) {
        const prevMeta = LGZ.DISASTER_META && LGZ.DISASTER_META[stepRes.prevDisaster];
        if (prevMeta) pushEvent({ title: `「${prevMeta.name}」漸息，天時轉為${eff ? eff.name : '和暢'}`, severity: 'world', groupKey: 'weather_shift' });
      } else if (stepRes.changed && eff && Math.abs(stepRes.nextTier) >= 1) {
        pushEvent({ title: `天時轉為「${eff.name}」 · ${eff.desc}`, severity: 'world', groupKey: 'weather_shift' });
      }
    }
  }

  function setSpeed(spd) {
    if (spd > 0) state.prevSpeed = spd;
    state.speed = spd;
    document.querySelectorAll('.spd-btn[data-spd]').forEach(b => b.classList.toggle('active', Number(b.dataset.spd) === spd));
    const cycBtn = document.getElementById('btn-spd-cycle');
    if (cycBtn) {
      const shownSpd = spd > 0 ? spd : (state.prevSpeed || 1);
      cycBtn.textContent = `${shownSpd}×`;
      cycBtn.classList.toggle('active', spd > 0);
    }
    const isPaused = (spd === 0 && state.running);
    document.getElementById('pause-frame').classList.toggle('hidden', !isPaused);
    document.getElementById('pause-pill').classList.toggle('hidden', !isPaused);
  }

  /* ==================== UNIFIED MODAL QUEUE & AUTO-PAUSE MANAGER ==================== */
  const DECISION_MODAL_IDS = ['capture-modal', 'legion-levelup-modal', 'summit-modal', 'talent-modal', 'life-event-modal', 'ai-access-modal', 'audience-modal', 'year-end-court-modal', 'succession-modal'];
  const ALL_PAUSE_MODAL_IDS = [...DECISION_MODAL_IDS, 'coalition-modal', 'dismiss-modal', 'gift-modal', 'ledger-modal', 'bio-modal', 'sys-modal', 'legion-reorg-modal'];

  function anyModalOpen() {
    return ALL_PAUSE_MODAL_IDS.some(id => {
      const el = document.getElementById(id);
      return el && el.classList.contains('open');
    });
  }

  function syncModalPause() {
    if (!state.running) return;
    if (anyModalOpen()) {
      if (state.modalPausedFromSpeed === null) state.modalPausedFromSpeed = state.speed;
      if (state.speed > 0) setSpeed(0);
    } else if (!state.modalQueue.length) {
      if (state.modalPausedFromSpeed !== null) {
        const prev = state.modalPausedFromSpeed;
        state.modalPausedFromSpeed = null;
        if (prev > 0 && !state.endgameShown) setSpeed(prev);
      }
    }
  }

  function openOverlayModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    state.modalTopZ = (state.modalTopZ || 52) + 1;
    el.style.zIndex = (id === 'bio-modal') ? Math.max(70, state.modalTopZ) : state.modalTopZ;
    el.classList.add('open');
    syncModalPause();
  }

  function updateQueueBadges() {
    document.querySelectorAll('.queue-badge').forEach(b => b.remove());
    if (!state.activeDecisionModal || !state.modalQueue.length) return;
    const modal = document.getElementById(state.activeDecisionModal.modalId);
    if (!modal || !modal.classList.contains('open')) return;
    const h3 = modal.querySelector('.modal-head h3');
    if (h3) {
      const badge = document.createElement('span');
      badge.className = 'queue-badge';
      badge.textContent = `待決 1/${1 + state.modalQueue.length}`;
      h3.appendChild(badge);
    }
  }

  function closeModalById(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
    if (state.activeDecisionModal && state.activeDecisionModal.modalId === id) {
      state.activeDecisionModal = null;
      flushModalQueue();
    }
    syncModalPause();
  }

  function enqueueDecisionModal(entry, front) {
    if (state.spectatorMode) return;
    const sameKey = (a, b) => a.kind === b.kind && a.nodeId === b.nodeId && a.legionId === b.legionId && a.envoyId === b.envoyId && a.role === b.role && a.targetId === b.targetId;
    if (state.activeDecisionModal && sameKey(state.activeDecisionModal, entry)) return;
    if (state.modalQueue.some(q => sameKey(q, entry))) return;
    if (front) state.modalQueue.unshift(entry);
    else state.modalQueue.push(entry);
    flushModalQueue();
  }

  function flushModalQueue() {
    if (state.activeDecisionModal) {
      const curEl = document.getElementById(state.activeDecisionModal.modalId);
      if (curEl && curEl.classList.contains('open')) {
        updateQueueBadges();
        return;
      }
      state.activeDecisionModal = null;
    }
    while (state.modalQueue.length > 0) {
      const next = state.modalQueue.shift();
      let modalId = null;
      if (next.kind === 'capture_city') {
        const nd = state.nodes[next.nodeId];
        if (!nd || !nd.pendingRaze || nd.ownerId !== state.playerNationId || nd.level <= 0) continue;
        const batModalEl = document.getElementById('battle-modal');
        if (state.activeBattleModalNodeId === next.nodeId && batModalEl && batModalEl.classList.contains('open')) {
          state.pendingBattleNextCaptureNodeId = next.nodeId;
          state.battleEndAutoAdvanceAt = Date.now() + 4500;
          if (state.speed > 0) {
            if (state.modalPausedFromSpeed === null) state.modalPausedFromSpeed = state.speed;
            setSpeed(0);
          }
          return;
        }
        openCaptureModal(next.nodeId);
        modalId = 'capture-modal';
      } else if (next.kind === 'legion_levelup') {
        const leg = state.legions.find(l => l.id === next.legionId && !l.disbanded && l.nationId === state.playerNationId);
        if (!leg || !(leg.skillPoints > 0)) continue;
        openLegionLevelupModal(next.legionId);
        modalId = 'legion-levelup-modal';
      } else if (next.kind === 'summit_invite' || next.kind === 'summit_session') {
        if (!state.summit || state.summit.phase === 'idle') continue;
        if (next.kind === 'summit_invite' && (state.summit.phase !== 'inviting' || state.summit.playerDecision !== null)) continue;
        openSummitModal();
        modalId = 'summit-modal';
      } else if (next.kind === 'envoy_arrived') {
        const ev = state.envoys.find(e => e.id === next.envoyId && e.nationId === state.playerNationId);
        if (!ev) continue;
        openAudienceModal(next.envoyId);
        modalId = 'audience-modal';
      } else if (next.kind === 'ai_access_request') {
        const ev = state.envoys.find(e => e.id === next.envoyId && e.mission === 'req_access' && e.state === 'req_access_wait');
        if (!ev) continue;
        openAiAccessModal(next.ev);
        modalId = 'ai-access-modal';
      } else if (next.kind === 'pick_envoy') {
        openTalentPicker('envoy', null, { mandatory: false });
        modalId = 'talent-modal';
      } else if (next.kind === 'pick_governor') {
        const nd = state.nodes[next.nodeId];
        if (!nd || nd.ownerId !== state.playerNationId || nd.level <= 0) continue;
        if (LGZ.Talents && LGZ.Talents.getCityGovernor(state, next.nodeId)) continue;
        openTalentPicker('governor', next.nodeId, { mandatory: false });
        modalId = 'talent-modal';
      } else if (next.kind === 'pick_general') {
        const leg = state.legions.find(l => l.id === next.legionId && !l.disbanded && l.nationId === state.playerNationId);
        if (!leg) continue;
        openTalentPicker('general', next.legionId, { mandatory: !!next.mandatory });
        modalId = 'talent-modal';
      } else if (next.kind === 'talent_death') {
        if (!next.deathInfo) continue;
        openDeathModal(next.deathInfo);
        modalId = 'life-event-modal';
      } else if (next.kind === 'talent_retire') {
        if (!next.retireInfo) continue;
        openRetireModal(next.retireInfo);
        modalId = 'life-event-modal';
      } else if (next.kind === 'appointment') {
        if (!next.talent) continue;
        openAppointmentModal(next.talent, next.role, next.targetLabel, next.isPromoted, next.hireCost);
        modalId = 'life-event-modal';
      } else if (next.kind === 'coalition_stance') {
        if (!next.coalitionData) continue;
        openCoalitionModal(next.coalitionData);
        modalId = 'coalition-modal';
      }
      if (modalId) {
        state.activeDecisionModal = Object.assign({ modalId }, next);
        syncModalPause();
        updateQueueBadges();
        return;
      }
    }
    state.activeDecisionModal = null;
    syncModalPause();
  }

  /* ==================== LIVE WORLD EVENT FEED (天下快報流) ==================== */
  const DISTANT_RUMOR_LINES = [
    '傳聞遠方列國交鋒，戰火四起',
    '聞域外諸侯連番征伐，烽煙未息',
    '傳聞遠疆城邑易主，兵戈不絕',
    '塞外風聲鶴唳，列國戰雲密布',
    '遠道商旅相告，域外邦交劇變',
    '聞遠方諸侯會盟合縱，天下暗潮洶湧',
    '傳聞遠邑築城拓土，煙塵蔽日',
    '遠疆驛使星夜馳報，列強動靜頻仍'
  ];
  function pickDistantRumorLine(rawTitle) {
    const t = String(rawTitle || '');
    let pool = [0, 1, 2, 3, 4, 5, 6, 7];
    if (/攻克|易主|陷落|破城|屠/.test(t)) pool = [2, 0, 1];
    else if (/宣戰|開戰|交鋒|大敗|勤王|討逆/.test(t)) pool = [0, 1, 3];
    else if (/同盟|停戰|會盟|請命|稱王|議和/.test(t)) pool = [4, 5, 7];
    else if (/拓荒|築城|起事|建國/.test(t)) pool = [6, 7, 2];
    const recent = state.lastRumorIndices || [];
    const avail = pool.filter(i => !recent.includes(i));
    const pickFrom = avail.length ? avail : pool;
    const idx = pickFrom[(state.rumorFlavorIdx++) % pickFrom.length];
    state.lastRumorIndices = [...recent.slice(-2), idx];
    return DISTANT_RUMOR_LINES[idx];
  }

  function openCoalitionModal(cd) {
    const titleEl = document.getElementById('coalition-title');
    const bodyEl = document.getElementById('coalition-body');
    if (!titleEl || !bodyEl || !cd) return;
    const rebel = state.nations[cd.rebelId];
    const suz = state.nations[cd.suzId];
    const dyn = (Dip.getSuzerainDynChar && Dip.getSuzerainDynChar(state)) || state.royalDynasty || '王';
    titleEl.textContent = '勤王討逆 · 列國表態';
    bodyEl.innerHTML = '';

    const banner = document.createElement('div');
    banner.style.cssText = 'padding:10px 12px;border-radius:10px;background:rgba(168,56,46,0.09);border:1px solid rgba(168,56,46,0.35);font-size:12.5px;line-height:1.65;color:var(--ink-primary);';
    banner.innerHTML = `<strong>${rebel ? rebel.name : '逆邦'}</strong>${cd.reasonLabel || '犯上作亂'}！<strong>${suz ? suz.name : (dyn + '王室')}</strong>頒下勤王詔書，檄告天下封邦共討不臣。`;
    bodyEl.appendChild(banner);

    const stances = Array.isArray(cd.stances) ? cd.stances : [];
    if (stances.length) {
      const list = document.createElement('div');
      list.style.cssText = 'display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;';
      for (const st of stances) {
        const n = state.nations[st.nationId];
        if (!n) continue;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:8px;background:rgba(255,255,255,0.62);border:1px solid rgba(120,106,86,0.18);font-size:12px;';
        const joined = st.stance === 'join' || !!st.joined;
        row.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="dip-dot" style="background:${n.color.fill};"></span>
            <strong>${n.name}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:11px;color:var(--ink-muted);">${st.reason || ''}</span>
            <span class="status-chip ${joined ? 'battle' : 'reclaim'}">${joined ? '奉詔勤王' : '託詞觀望'}</span>
          </div>
        `;
        list.appendChild(row);
      }
      bodyEl.appendChild(list);
    }

    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    actions.style.justifyContent = 'flex-end';
    const mustDecide = !!(cd.playerMustDecide || (cd.playerPendingRem && cd.playerPendingRem > 0));
    if (mustDecide) {
      const bJoin = document.createElement('button');
      bJoin.className = 'act-btn primary';
      bJoin.textContent = '奉詔勤王（對逆邦宣戰）';
      bJoin.addEventListener('click', () => {
        Sound.gong();
        if (Dip.resolvePlayerCoalitionStance) Dip.resolvePlayerCoalitionStance(state, true, pushEvent);
        closeModalById('coalition-modal');
        updateTopBar();
      });
      const bSkip = document.createElement('button');
      bSkip.className = 'act-btn danger';
      bSkip.textContent = '託詞觀望（聲譽受損）';
      bSkip.addEventListener('click', () => {
        Sound.click();
        if (Dip.resolvePlayerCoalitionStance) Dip.resolvePlayerCoalitionStance(state, false, pushEvent);
        closeModalById('coalition-modal');
        updateTopBar();
      });
      actions.appendChild(bSkip);
      actions.appendChild(bJoin);
    } else {
      const bOk = document.createElement('button');
      bOk.className = 'act-btn primary';
      bOk.textContent = '知悉';
      bOk.addEventListener('click', () => { Sound.click(); closeModalById('coalition-modal'); });
      actions.appendChild(bOk);
    }
    bodyEl.appendChild(actions);
    openOverlayModal('coalition-modal');
  }

  function pushEvent(evObj) {
    const ev = typeof evObj === 'string'
      ? { title: evObj, severity: 'important', nodeId: null, nationId: state.playerNationId }
      : Object.assign({ severity: 'important', nodeId: null, nationId: -1 }, evObj);
    if (state.spectatorMode) {
      ev.autoPause = false;
      if (ev.nationId === state.playerNationId) return;
    }

    const node = ev.nodeId !== null && ev.nodeId !== undefined ? state.nodes[ev.nodeId] : null;
    const canJump = !!(node && (ev.nationId === state.playerNationId || getNodeVisibility(node) === 'clear'));

    let displayTitle = ev.title;
    let groupKey = ev.groupKey || null;
    const isDistantRumor = (!canJump && ev.severity === 'world' && node);
    if (isDistantRumor) {
      groupKey = 'distant_rumor';
      const existingRumor = state.events.find(x => x.groupKey === 'distant_rumor');
      if (existingRumor) {
        existingRumor.count = (existingRumor.count || 1) + 1;
        existingRumor.timeText = getCalendarText();
        existingRumor.rem = 6.5;
        existingRumor.title = `${existingRumor.baseTitle}（近聞 ${existingRumor.count} 則）`;
        renderEventFeed();
        return;
      }
      if (state.visualTime - (state.lastRumorAt || -999) < 30) {
        state.pendingRumorCount = (state.pendingRumorCount || 0) + 1;
        return;
      }
      const acc = (state.pendingRumorCount || 0) + 1;
      state.pendingRumorCount = 0;
      state.lastRumorAt = state.visualTime;
      const line = pickDistantRumorLine(ev.title);
      displayTitle = acc > 1 ? `${line}（近期 ${acc} 處）` : line;
    } else if (!groupKey && ev.severity === 'world') {
      if (/國庫不足/.test(displayTitle)) groupKey = 'low_gold';
      else if (/排程|序列已滿/.test(displayTitle)) groupKey = 'queue_full';
    }

    const ttl = ev.severity === 'urgent' ? 12.0 : (ev.severity === 'important' ? 9.0 : 5.5);
    if (groupKey && !isDistantRumor) {
      const existing = state.events.find(x => x.groupKey === groupKey);
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.baseTitle = displayTitle;
        if (groupKey === 'ritual_up' || groupKey === 'ritual_down') {
          existing.ritualSum = (existing.ritualSum || 0) + (ev.ritualDelta || 0);
          const sumInt = Math.round(existing.ritualSum);
          const sign = sumInt >= 0 ? '+' : '';
          existing.title = `${groupKey === 'ritual_up' ? '天下禮法漸振' : '天下禮法漸弛'}（共 ${existing.count} 事，累計 ${sign}${sumInt}）`;
        } else {
          existing.title = groupKey === 'weather_shift' ? displayTitle : `${displayTitle}（共 ${existing.count} 次）`;
        }
        existing.timeText = getCalendarText();
        existing.rem = ttl;
        renderEventFeed();
        return;
      }
    }

    // Deduplicate identical event titles within 6 seconds (prevents back-to-back duplicate headlines)
    if (!groupKey) {
      const dup = state.events.find(x => x.baseTitle === displayTitle && (x.rem || 0) > 0);
      if (dup) {
        dup.timeText = getCalendarText();
        dup.rem = ttl;
        renderEventFeed();
        return;
      }
    }

    const item = {
      id: state.nextEventId++,
      baseTitle: displayTitle,
      title: displayTitle,
      count: 1,
      groupKey,
      ritualSum: ev.ritualDelta || 0,
      severity: ev.severity,
      nodeId: canJump ? ev.nodeId : null,
      kind: ev.kind || null,
      targetNationId: ev.targetNationId !== undefined ? ev.targetNationId : null,
      fromNationId: ev.fromNationId !== undefined ? ev.fromNationId : null,
      offeredGold: ev.offeredGold || 0,
      treatyKind: ev.treatyKind || null,
      envoyId: ev.envoyId || null,
      timeText: getCalendarText(),
      rem: ttl,
      hovered: false
    };

    state.events.unshift(item);
    if (!isDistantRumor) {
      state.eventHistory.unshift({ title: item.title, severity: item.severity, nodeId: item.nodeId, timeText: item.timeText });
      if (ev.severity === 'urgent' || /滅|朝饗|會盟|築邑完成|自立稱國|宣戰|停戰|結盟|遷都/.test(displayTitle)) {
        addChronicle(displayTitle, ev.severity === 'urgent');
      }
      if (state.eventHistory.length > 24) state.eventHistory.pop();
    }

    if (ev.severity === 'urgent') Sound.gong();
    else if (ev.severity === 'important') Sound.chime();

    if (ev.autoPause && state.autoPause && state.speed > 0) {
      setSpeed(0);
    }

    renderEventFeed();
    if (state.historyOpen) renderEventHistory();
    if (ev.kind === 'summit_invite') enqueueDecisionModal({ kind: 'summit_invite' });
    else if (ev.kind === 'summit_session') enqueueDecisionModal({ kind: 'summit_session' });
    else if (ev.kind === 'capture_city' && ev.nodeId !== null) enqueueDecisionModal({ kind: 'capture_city', nodeId: ev.nodeId });
    else if (ev.kind === 'legion_levelup' && ev.legionId) enqueueDecisionModal({ kind: 'legion_levelup', legionId: ev.legionId });
    else if (ev.kind === 'envoy_arrived' && ev.envoyId) enqueueDecisionModal({ kind: 'envoy_arrived', envoyId: ev.envoyId });
    else if (ev.kind === 'ai_access_request' && ev.envoyId) enqueueDecisionModal({ kind: 'ai_access_request', ev: item, envoyId: ev.envoyId });
    else if (ev.kind === 'pick_envoy') enqueueDecisionModal({ kind: 'pick_envoy' });
    else if (ev.kind === 'pick_governor' && ev.nodeId !== null) enqueueDecisionModal({ kind: 'pick_governor', nodeId: ev.nodeId });
    else if (ev.kind === 'talent_death' && ev.deathInfo) { if (Sound.triggerCue) Sound.triggerCue('tragedy'); enqueueDecisionModal({ kind: 'talent_death', deathInfo: ev.deathInfo }); }
    else if (ev.kind === 'talent_retire' && ev.retireInfo) { enqueueDecisionModal({ kind: 'talent_retire', retireInfo: ev.retireInfo }); }
    else if (ev.kind === 'monarch_deficit') showMonarchToast('deficit');
    else if (ev.kind === 'monarch_hegemon') showMonarchToast('hegemon');
    else if (ev.kind === 'coalition_stance' && ev.coalitionData) enqueueDecisionModal({ kind: 'coalition_stance', coalitionData: ev.coalitionData }, true);
  }

  function renderEventFeed() {
    const feed = document.getElementById('event-feed');
    const prio = { urgent: 0, important: 1, world: 2 };
    const sorted = [...state.events].sort((a, b) => (prio[a.severity] - prio[b.severity]) || (b.id - a.id));
    const maxCards = state.eventsExpanded ? 8 : 3;
    const shown = [];
    let worldShown = 0;
    for (const ev of sorted) {
      if (shown.length >= maxCards) break;
      if (!state.eventsExpanded && ev.severity === 'world') {
        if (worldShown >= 1) continue;
        worldShown++;
      }
      shown.push(ev);
    }
    feed.innerHTML = '';
    const hiddenCount = Math.max(0, sorted.length - shown.length);

    for (const ev of shown) {
      const card = document.createElement('div');
      card.className = `ev-card ${ev.severity}${ev.nodeId !== null ? ' clickable' : ''}`;
      card.innerHTML = `
        <div class="ev-body">
          <div class="ev-title">${ev.title}</div>
          <div class="ev-meta">${ev.timeText}${ev.nodeId !== null ? ' · 點擊前往' : ''}</div>
          ${ev.kind === 'suzerain_mediate' ? '<div style="display:flex;gap:5px;margin-top:4px;"><button class="ev-inline-btn" data-med="accept" data-act-title="奉詔停戰" data-act-body="奉詔停戰並撤出敵境；若對方抗詔，戰事雖續但我方免罰反得聲譽 +2。" data-act-meta="雙方奉詔則停戰 · 天下禮法 +2">奉詔停戰</button><button class="ev-inline-btn" data-med="refuse" data-act-title="抗詔拒命" data-act-body="無視天子詔書繼續征伐，將隨抗詔次數加重懲罰；滿三詔將遭「天子震怒・貶爵奪禮」，若王室好感過低更將引來最後通牒。" data-act-meta="一/二/三詔逐級加重 · 損聲譽、王室好感與禮法">抗詔拒命</button></div>' : ''}
          ${ev.kind === 'ai_proposal' ? '<div style="display:flex;gap:5px;margin-top:4px;"><button class="ev-inline-btn" data-prop="accept">同意</button><button class="ev-inline-btn" data-prop="refuse">婉拒</button></div>' : ''}
        </div>
        <button class="ev-dismiss" title="關閉">×</button>
      `;
      card.addEventListener('mouseenter', () => { ev.hovered = true; });
      card.addEventListener('mouseleave', () => { ev.hovered = false; });
      card.querySelector('.ev-dismiss').addEventListener('click', (e) => {
        e.stopPropagation();
        state.events = state.events.filter(x => x.id !== ev.id);
        renderEventFeed();
      });
      card.querySelectorAll('[data-med]').forEach(mb => {
        mb.addEventListener('click', (e) => {
          e.stopPropagation();
          const accept = mb.dataset.med === 'accept';
          Dip.resolveMediation(state, state.playerNationId, ev.targetNationId, accept, pushEvent);
          Sound[accept ? 'chime' : 'gong']();
          state.events = state.events.filter(x => x.id !== ev.id);
          renderEventFeed();
          updateTopBar();
        });
      });
      card.querySelectorAll('[data-prop]').forEach(pb => {
        pb.addEventListener('click', (e) => {
          e.stopPropagation();
          const ok = pb.dataset.prop === 'accept';
          if (ok && ev.fromNationId !== null && ev.treatyKind) {
            const executed = Dip.executeTreaty(state, ev.fromNationId, state.playerNationId, ev.treatyKind, 0, pushEvent);
            Sound[executed ? 'gong' : 'click']();
          } else {
            Sound.click();
          }
          state.events = state.events.filter(x => x.id !== ev.id);
          renderEventFeed(); updateTopBar();
        });
      });
      if (ev.kind === 'ai_access_request' && ev.envoyId) {
        card.classList.add('clickable');
        card.addEventListener('click', () => {
          Sound.click(); openAiAccessModal(ev);
        });
      } else if (ev.kind === 'envoy_arrived' && ev.envoyId) {
        card.classList.add('clickable');
        card.addEventListener('click', () => {
          Sound.click(); openAudienceModal(ev.envoyId);
        });
      } else if (ev.kind === 'summit_invite' || ev.kind === 'summit_session') {
        card.classList.add('clickable');
        card.addEventListener('click', () => {
          Sound.click();
          openSummitModal();
          if (ev.severity === 'urgent') {
            state.events = state.events.filter(x => x.id !== ev.id);
            renderEventFeed();
          }
        });
      } else if (ev.nodeId !== null) {
        card.addEventListener('click', () => {
          Sound.click();
          jumpToNodeAndOpen(ev.nodeId);
          if (ev.severity === 'urgent') {
            state.events = state.events.filter(x => x.id !== ev.id);
            renderEventFeed();
          }
        });
      }
      feed.appendChild(card);
    }
    if (hiddenCount > 0 || (state.eventsExpanded && sorted.length > 3)) {
      const bar = document.createElement('div');
      bar.className = 'ev-overflow-bar';
      bar.innerHTML = `<span>${state.eventsExpanded ? `共 ${sorted.length} 則戰報` : `尚有 ${hiddenCount} 則戰報`}</span><div><button id="btn-ev-toggle">${state.eventsExpanded ? '收折' : '展開'}</button><button id="btn-ev-clear">全清</button></div>`;
      bar.querySelector('#btn-ev-toggle').addEventListener('click', () => {
        state.eventsExpanded = !state.eventsExpanded;
        renderEventFeed();
      });
      bar.querySelector('#btn-ev-clear').addEventListener('click', () => {
        state.events = [];
        state.eventsExpanded = false;
        renderEventFeed();
      });
      feed.appendChild(bar);
    }
  }

  function renderEventHistory() {
    const list = document.getElementById('event-history-list');
    list.innerHTML = '';
    if (state.historyTab === 'chronicle') {
      if (!state.chronicle || !state.chronicle.length) {
        list.innerHTML = '<div style="font-size:11px;color:var(--ink-muted);padding:10px;text-align:center;">史冊尚未載錄</div>';
        return;
      }
      for (const ch of state.chronicle) {
        const row = document.createElement('div');
        row.className = 'roster-item';
        row.innerHTML = `<div class="roster-item-top" style="font-size:11.5px;"><span>${ch.text}</span></div><div class="roster-item-sub"><span>${ch.yearText}</span></div>`;
        list.appendChild(row);
      }
      return;
    }
    if (!state.eventHistory.length) {
      list.innerHTML = '<div style="font-size:11px;color:var(--ink-muted);padding:10px;text-align:center;">尚無紀事</div>';
      return;
    }
    for (const ev of state.eventHistory) {
      const row = document.createElement('div');
      row.className = 'roster-item';
      row.innerHTML = `
        <div class="roster-item-top"><span style="font-size:11.5px;">${ev.title}</span></div>
        <div class="roster-item-sub"><span>${ev.timeText}</span>${ev.nodeId !== null ? '<span>前往 ›</span>' : ''}</div>
      `;
      if (ev.nodeId !== null) {
        row.addEventListener('click', () => { Sound.click(); jumpToNodeAndOpen(ev.nodeId); });
      }
      list.appendChild(row);
    }
  }

  function jumpToNodeAndOpen(nodeId) {
    const n = state.nodes[nodeId];
    if (!n) return;
    panToWorld(n.x, n.y);
    const wrap = document.getElementById('map-wrap');
    const cx = wrap.clientWidth * 0.5, cy = wrap.clientHeight * 0.5;
    if (state.battles[nodeId]) {
      openPopover({ kind: 'battle', id: nodeId, sx: cx + 40, sy: cy - 40 });
    } else {
      state.selectedNodeId = nodeId;
      openPopover({ kind: 'node', id: nodeId, sx: cx + 40, sy: cy - 40 });
    }
  }

  /* ==================== TOP BAR & COLLAPSIBLE WORLD ROSTER ==================== */
  function updateTopBar() {
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    if (!nat) return;
    const eco = Eco.computeNationEconomy(state, pid);
    const activeLegions = state.legions.filter(l => l.nationId === pid && !l.disbanded);
    const legionCap = Mil.getLegionCap(state, pid);
    if (state.lastKnownLegionCap !== undefined && legionCap > state.lastKnownLegionCap && state.elapsedSec > 2) {
      const gLeg = document.getElementById('gnav-legions');
      if (gLeg) {
        gLeg.classList.remove('cap-up-pulse');
        void gLeg.offsetWidth;
        gLeg.classList.add('cap-up-pulse');
      }
      Sound.chime();
      pushEvent({ title: `疆域日廣，軍團編制上限擴至 ${legionCap} 支（可於軍營招募新軍）`, severity: 'important', nationId: pid });
    }
    state.lastKnownLegionCap = legionCap;
    const goldPerMonth = eco.goldPerMonth !== undefined ? eco.goldPerMonth : eco.goldPerMin;
    const netGrain = eco.netGrainPerMonth !== undefined ? eco.netGrainPerMonth : ((eco.grainPerMonth || 0) - (eco.milGrainPerMonth || 0));

    document.getElementById('val-pop').textContent = eco.totalPop.toLocaleString();
    const subPop = document.getElementById('sub-pop');
    if (subPop) {
      const effDelta = Math.round(((eco.farmEff !== undefined ? eco.farmEff : 1) - 1) * 100);
      subPop.textContent = `${effDelta >= 0 ? '+' : ''}${effDelta}%`;
      subPop.classList.toggle('warn', !!eco.farmWarn);
    }

    document.getElementById('val-grain').textContent = `${Math.floor(nat.grain)}/${nat.grainCap}`;
    const subGrain = document.getElementById('sub-grain');
    subGrain.textContent = `${netGrain >= 0 ? '+' : ''}${netGrain}`;
    subGrain.classList.toggle('warn', netGrain < 0);
    const pillGrain = document.getElementById('pill-grain');
    if (pillGrain) {
      pillGrain.classList.toggle('grain-yellow', nat.grainStatus === 'yellow');
      pillGrain.classList.toggle('grain-red', nat.grainStatus === 'red');
    }
    if (typeof renderPendingBadges === 'function') renderPendingBadges();
    if (state.pendingSuccession && !state.spectatorMode) {
      const sucModal = document.getElementById('succession-modal');
      if (sucModal && !sucModal.classList.contains('open') && typeof openSuccessionModal === 'function') {
        openSuccessionModal();
      }
    }
    if (state.yearEndCourt && !state.yearEndCourt.sealed && !state.yearEndCourt.collapsed && !state.spectatorMode) {
      const yecModal = document.getElementById('year-end-court-modal');
      if (yecModal && !yecModal.classList.contains('open') && typeof openYearEndCourtModal === 'function') {
        openYearEndCourtModal();
      }
    }

    const valGoldEl = document.getElementById('val-gold');
    valGoldEl.textContent = Math.floor(nat.gold).toLocaleString();
    valGoldEl.classList.toggle('deficit', nat.gold < 0);
    const isPhoneHud = window.innerWidth <= 768;
    const subGold = document.getElementById('sub-gold');
    if (nat.gold < -100) {
      subGold.textContent = isPhoneHud ? '欠餉' : '欠餉-10%';
      subGold.classList.add('warn');
    } else if (nat.gold < 0) {
      subGold.textContent = isPhoneHud
        ? `${goldPerMonth >= 0 ? '+' : ''}${goldPerMonth}`
        : `赤字 ${goldPerMonth >= 0 ? '+' : ''}${goldPerMonth}`;
      subGold.classList.add('warn');
    } else {
      subGold.textContent = `${goldPerMonth >= 0 ? '+' : ''}${goldPerMonth}`;
      subGold.classList.toggle('warn', goldPerMonth < 0);
    }

    const seal = document.getElementById('player-seal');
    if (seal) {
      seal.textContent = nat.char;
      seal.style.background = nat.color.fill;
    }
    const mobSeal = document.getElementById('mobile-player-seal');
    if (mobSeal) {
      mobSeal.textContent = nat.char;
      mobSeal.style.background = nat.color.fill;
    }

    const envUsed = state.envoys.filter(e => e.nationId === pid).length;
    const envCap = Dip.getEnvoyCap(state, pid);
    const envRosterLen = (state.envoyRoster && state.envoyRoster[pid]) ? state.envoyRoster[pid].length : 0;
    const envIdle = Math.max(0, envCap - envUsed);
    const activeBattles = Object.values(state.battles).filter(b => b.atkId === pid || b.defId === pid).length;
    const spLegions = activeLegions.filter(l => (l.skillPoints || 0) > 0);
    const gLegBtn = document.getElementById('gnav-legions');
    if (gLegBtn) gLegBtn.classList.toggle('has-dot', !state.spectatorMode && spLegions.length > 0);
    const gEnvBtn = document.getElementById('gnav-envoys');
    if (gEnvBtn) gEnvBtn.classList.toggle('has-dot', !state.spectatorMode && (envIdle > 0 || envRosterLen < envCap));
    const gTalBtn = document.getElementById('gnav-talents');
    if (gTalBtn) gTalBtn.classList.toggle('has-dot', false);

    const clkEl = document.getElementById('clock-display');
    const cal = getCalendarInfo();
    clkEl.innerHTML = getCalendarHtml();
    const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : (LGZ.WEATHER_META[state.weather || 'clear'] || LGZ.WEATHER_META.clear);
    clkEl.title = `${cal.dyn}${cal.absYear}年 ｜ ${wEff.desc} · 點擊展開紀事與史記`;
    const rit = Math.round(state.ritualLaw !== undefined ? state.ritualLaw : 50);
    const rFill = document.getElementById('ritual-fill');
    if (rFill) {
      rFill.style.width = rit + '%';
      rFill.style.background = rit >= 80 ? '#c89428' : (rit >= 40 ? '#b88430' : '#8c7d6b');
    }
    const repVal = Dip.getEffectiveReputation ? Dip.getEffectiveReputation(state, pid) : Math.max(0, Math.min(100, Math.round(nat.reputation !== undefined ? nat.reputation : 50)));
    const repFill = document.getElementById('rep-fill');
    if (repFill) {
      repFill.style.left = '0';
      repFill.style.width = repVal + '%';
      repFill.style.background = repVal >= 60 ? 'var(--jade)' : (repVal <= 40 ? 'var(--cinnabar)' : '#7c8691');
    }
    const sumOpen = document.getElementById('summit-modal').classList.contains('open');
    const sumEntry = document.getElementById('btn-summit-entry');
    if (sumEntry) {
      sumEntry.classList.toggle('hidden', !(state.summit && state.summit.phase !== 'idle'));
      const sealEl = document.getElementById('summit-royal-seal');
      if (sealEl) sealEl.textContent = (state.royalDynasty && state.royalDynasty[0]) ? state.royalDynasty[0] : '王';
    }
    const mood = sumOpen ? 'summit' : (rit >= 60 ? 'peace' : (rit >= 40 ? 'tense' : 'chaos'));
    Sound.setContext(mood, state.seasonIdx || 0, activeBattles > 0, rit, state.weather || 'clear');
    const np = document.getElementById('music-now-playing');
    if (np) np.textContent = `雅樂 · 《${Sound.getCurrentThemeName()}》`;
    const nsub = document.getElementById('music-status-sub');
    if (nsub && Sound.getStatusText) nsub.textContent = Sound.getStatusText();
    syncAutoGovButton();
  }

  /* ==================== TOP-BAR HOVER SUMMARY & DETAIL LEDGER MODAL ==================== */
  let topbarHoverTimer = null;
  function hideTopbarHover(immediate) {
    const card = document.getElementById('topbar-hover-card');
    if (!card) return;
    if (topbarHoverTimer) { clearTimeout(topbarHoverTimer); topbarHoverTimer = null; }
    if (immediate) { card.classList.add('hidden'); return; }
    topbarHoverTimer = setTimeout(() => { card.classList.add('hidden'); topbarHoverTimer = null; }, 75);
  }

  const _isHoverCapable = () => !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  function showTopbarHover(kind, anchorEl, forceTouch) {
    if (!forceTouch && !_isHoverCapable()) return;
    if (topbarHoverTimer) { clearTimeout(topbarHoverTimer); topbarHoverTimer = null; }
    const card = document.getElementById('topbar-hover-card');
    if (!card || !anchorEl) return;
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    if (!nat) return;
    const eco = Eco.computeNationEconomy(state, pid);
    const activeLegions = state.legions.filter(l => l.nationId === pid && !l.disbanded);

    if (kind === 'ritual') {
      const rit = Math.round(state.ritualLaw !== undefined ? state.ritualLaw : 50);
      const rq = LGZ.getRitualQualitative ? LGZ.getRitualQualitative(rit) : { title: '天下禮法', summary: '維繫王室威望與諸侯秩序。', color: 'var(--gold)' };
      let nextSumHint = '王室存續時每數年召諸侯朝饗一次';
      if (state.summit && state.summit.phase !== 'idle') {
        nextSumHint = '天子朝饗進行中（點擊左上「朝饗」）';
      } else if (state.summit && state.summit.nextTimer > 0) {
        const remDays = Math.max(1, LGZ.secToDays(Math.max(0, state.summit.nextTimer)));
        nextSumHint = `預計約 ${remDays} 日後召開下次朝饗`;
      }
      card.innerHTML = `
        <div class="thc-title"><span>天下禮法 · ${rit}/100</span><span style="color:${rq.color};font-size:11px;">${rq.title}</span></div>
        <div style="font-size:11.5px;color:var(--ink-secondary);line-height:1.6;">${rq.summary || rq.desc || ''}</div>
        <div class="thc-row" style="margin-top:4px;"><span>朝饗期程</span><strong>${nextSumHint}</strong></div>
      `;
    } else if (kind === 'rep') {
      const baseRep = Math.max(0, Math.min(100, Math.round(nat.reputation !== undefined ? nat.reputation : 50)));
      const relMod = Dip.getRelationRepMod ? Dip.getRelationRepMod(state, pid) : 0;
      const rep = Dip.getEffectiveReputation ? Dip.getEffectiveReputation(state, pid) : baseRep;
      const repTier = rep >= 70 ? '德望素著' : (rep >= 55 ? '守禮有信' : (rep >= 40 ? '毀譽參半' : '窮兵失德'));
      const repCol = rep >= 60 ? 'var(--jade)' : (rep <= 40 ? 'var(--cinnabar)' : '#7c8691');
      card.innerHTML = `
        <div class="thc-title"><span>國家聲譽 · ${rep}/100</span><span style="color:${repCol};font-size:11px;">${repTier}</span></div>
        <div class="thc-row"><span>基礎聲譽</span><strong>${baseRep}</strong></div>
        <div class="thc-row ${relMod > 0 ? 'pos' : (relMod < 0 ? 'neg' : '')}"><span>列國人緣修正</span><strong>${relMod >= 0 ? '+' : ''}${relMod}</strong></div>
        <div style="font-size:11px;color:var(--ink-secondary);line-height:1.55;margin-top:3px;">聲譽影響結盟、借道與朝饗考評；不告而伐、毀約開戰、劫掠或抗詔皆會折損聲譽。</div>
        <div class="thc-hint">點擊查看列國邦交</div>
      `;
    } else if (kind === 'grain') {
      const gross = eco.grossGrainPerMonth || 0;
      const civ = eco.civGrainPerMonth || 0;
      const mil = eco.milGrainPerMonth || 0;
      const court = eco.courtGrainPerMonth || 0;
      const net = eco.netGrainPerMonth !== undefined ? eco.netGrainPerMonth : (gross - civ - mil - court);
      const other = Math.round(net - (gross - civ - mil - court));
      card.innerHTML = `
        <div class="thc-title"><span>國庫糧草 · 每月收支</span><span style="font-family:var(--mono);">${Math.floor(nat.grain)}/${nat.grainCap}</span></div>
        <div class="thc-row"><span>倉廩存量／上限</span><strong>${Math.floor(nat.grain)} / ${nat.grainCap}</strong></div>
        <div class="thc-row pos"><span>城邑農產總計</span><strong>+${gross}/月</strong></div>
        <div class="thc-row neg"><span>百姓口糧消耗</span><strong>-${civ}/月</strong></div>
        <div class="thc-row neg"><span>軍團糧草消耗</span><strong>-${mil}/月</strong></div>
        <div class="thc-row neg"><span>公室常費（${(LGZ.COURT_TIERS && LGZ.COURT_TIERS[nat.courtTier || 'nan']) ? LGZ.COURT_TIERS[nat.courtTier || 'nan'].short : '男'}爵）</span><strong>-${court}/月</strong></div>
        ${other !== 0 ? `<div class="thc-row ${other >= 0 ? 'pos' : 'neg'}"><span>其他收支（朝貢／雜項）</span><strong>${other >= 0 ? '+' : ''}${other}/月</strong></div>` : ''}
        <div class="thc-row total ${net >= 0 ? 'pos' : 'neg'}"><span>每月淨糧</span><strong>${net >= 0 ? '+' : ''}${net}/月</strong></div>
        <div class="thc-hint">點擊查看各城細帳</div>
      `;
    } else if (kind === 'gold') {
      const gross = eco.grossGoldPerMonth || 0;
      const payroll = eco.payrollPerMonth || 0;
      const milGold = eco.milGoldPerMonth || 0;
      const courtGold = eco.courtGoldPerMonth || 0;
      const net = eco.goldPerMonth || 0;
      const other = Math.round(net - (gross - payroll - milGold - courtGold));
      card.innerHTML = `
        <div class="thc-title"><span>國庫金錢 · 每月收支</span><span style="font-family:var(--mono);">${Math.floor(nat.gold).toLocaleString()}</span></div>
        <div class="thc-row pos"><span>城邑賦稅商貿</span><strong>+${gross}/月</strong></div>
        <div class="thc-row neg"><span>百官俸祿</span><strong>-${payroll}/月</strong></div>
        <div class="thc-row neg"><span>軍團軍餉</span><strong>-${milGold}/月</strong></div>
        <div class="thc-row neg"><span>公室常費（${(LGZ.COURT_TIERS && LGZ.COURT_TIERS[nat.courtTier || 'nan']) ? LGZ.COURT_TIERS[nat.courtTier || 'nan'].short : '男'}爵）</span><strong>-${courtGold}/月</strong></div>
        ${other !== 0 ? `<div class="thc-row ${other >= 0 ? 'pos' : 'neg'}"><span>其他收支（朝貢／雜項）</span><strong>${other >= 0 ? '+' : ''}${other}/月</strong></div>` : ''}
        <div class="thc-row total ${net >= 0 ? 'pos' : 'neg'}"><span>每月淨金</span><strong>${net >= 0 ? '+' : ''}${net}/月</strong></div>
        ${nat.gold < 0 ? '<div style="font-size:10.5px;color:var(--cinnabar);margin-top:4px;">▲ 赤字期間暫停補員；負債逾百全軍戰力受損</div>' : ''}
        <div class="thc-hint">點擊查看各城細帳</div>
      `;
    } else if (kind === 'pop') {
      const totPop = Math.round(eco.totalPop || 0);
      const minF = Math.round(eco.minFarmers || 400);
      const diff = totPop - minF;
      const effPct = Math.round((eco.farmEff || 1) * 100);
      const farmLvls = (eco.myCities || []).reduce((s, c) => s + (c.buildings || []).filter(b => b.type === 'farm').reduce((x, b) => x + b.level, 0), 0);
      const formulaNote = diff >= 0
        ? `超額人力比例 (${Math.round((diff / Math.max(1, minF)) * 100)}%) × 25%，上限 +45%`
        : `人力低於耕作需求，按現有人力比例衰減（下限 35%）`;
      card.innerHTML = `
        <div class="thc-title"><span>全國人口與農耕效率</span><span style="font-family:var(--mono);color:${eco.farmWarn ? 'var(--cinnabar)' : 'var(--jade)'};">${eco.farmTag}</span></div>
        <div class="thc-row"><span>全國編戶人口</span><strong>${totPop.toLocaleString()} 人</strong></div>
        <div class="thc-row"><span>農田基本耕力（共 ${farmLvls} 級農田）</span><strong>${minF.toLocaleString()} 人</strong></div>
        <div class="thc-row ${diff >= 0 ? 'pos' : 'neg'}"><span>${diff >= 0 ? '充裕人力（豐收來源）' : '耕作人力缺口'}</span><strong>${diff >= 0 ? '+' : ''}${diff.toLocaleString()} 人</strong></div>
        <div class="thc-row total ${effPct >= 100 ? 'pos' : 'neg'}"><span>當前農產效率</span><strong>${effPct}%</strong></div>
        ${eco.laborRatio !== undefined ? `<div class="thc-row ${eco.laborRatio >= 1 ? 'pos' : 'neg'}"><span>全境營造人力係數</span><strong>${Math.round(eco.laborRatio * 100)}%</strong></div>` : ''}
        <div style="font-size:10.5px;color:var(--ink-secondary);margin-top:4px;line-height:1.5;">計算：每級農田需 600 人（保底 400）；${formulaNote}。</div>
        <div class="thc-hint">點擊查看各城細帳</div>
      `;
    } else if (kind === 'clock') {
      const cal = getCalendarInfo();
      const wEff = LGZ.getWeatherEffect ? LGZ.getWeatherEffect(state) : (LGZ.WEATHER_META[state.weather || 'clear'] || LGZ.WEATHER_META.clear);
      const eraStr = cal.eraNm ? `${cal.eraNm}${cal.eraYr === 1 ? '元' : cal.eraYr}年` : '';
      const fullCalTitle = cal.dyn ? `${cal.dyn}朝 ${cal.absYear}年${eraStr ? ` · ${eraStr}` : ''}` : `無共主亂世 · 紀元 ${cal.absYear}年`;
      card.innerHTML = `
        <div class="thc-title"><span>${fullCalTitle}</span><span style="font-size:11px;color:var(--gold);">${cal.season} ${cal.dayLbl}</span></div>
        <div style="font-size:11.5px;color:var(--ink-secondary);line-height:1.6;"><strong>${wEff.name}</strong>：${wEff.desc}</div>
        <div class="thc-hint">點擊展開天下紀事與史記</div>
      `;
    } else if (kind === 'auto') {
      const myCities = state.nodes.filter(n => n.ownerId === pid && n.level > 0);
      const onCnt = myCities.filter(n => n.autoGov).length;
      card.innerHTML = `
        <div class="thc-title"><span>代政（內政代管）</span><span style="color:${onCnt > 0 ? 'var(--jade)' : 'var(--ink-muted)'};font-size:11px;">${onCnt > 0 ? `已開啟 ${onCnt}/${myCities.length} 城` : '目前關閉'}</span></div>
        <div style="font-size:11.5px;color:var(--ink-secondary);line-height:1.6;">開啟後由城主代為升級既有設施與已定型城邑，且固定為國庫保留至少 250 金；不主動興建新建築。</div>
        <div class="thc-hint">點擊一鍵切換全國開關</div>
      `;
    } else if (kind === 'gnav-monarch') {
      const monTitle = LGZ.getMonarchTitle ? LGZ.getMonarchTitle(state, nat) : (nat.monarch ? nat.monarch.title : '國君');
      const tierMeta = (LGZ.COURT_TIERS && LGZ.COURT_TIERS[nat.courtTier || 'nan']) || { name: '男爵之制' };
      card.innerHTML = `
        <div class="thc-title"><span>君 · 國家狀態</span><span style="font-size:11px;color:var(--gold);">${monTitle}</span></div>
        <div class="thc-row"><span>公室爵位</span><strong>${tierMeta.name}</strong></div>
        <div class="thc-row"><span>公室常費</span><strong>-${eco.courtGoldPerMonth || 0}金 · -${eco.courtGrainPerMonth || 0}糧/月</strong></div>
        <div class="thc-hint">點擊檢視國君、國力排名與朝堂政務</div>
      `;
    } else if (kind === 'gnav-cities') {
      const myCities = eco.myCities || [];
      const busyCnt = myCities.filter(c => !!c.task).length;
      card.innerHTML = `
        <div class="thc-title"><span>城 · 城邑總覽</span><span style="font-family:var(--mono);">${myCities.length} 城</span></div>
        <div class="thc-row"><span>興建／晉升中</span><strong>${busyCnt} 城</strong></div>
        <div class="thc-row"><span>全國編戶人口</span><strong>${Math.floor(eco.totalPop || 0).toLocaleString()}</strong></div>
        <div class="thc-hint">點擊開啟城邑列表（點城可快速跳轉）</div>
      `;
    } else if (kind === 'gnav-legions' || kind === 'legions') {
      const totT = activeLegions.reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
      const maxT = activeLegions.reduce((s, l) => s + l.maxTroops, 0);
      const milG = eco.milGrainPerMonth || 0;
      const milM = eco.milGoldPerMonth || 0;
      const curCap = Mil.getLegionCap(state, pid);
      const cityCnt = eco.myCities ? eco.myCities.length : 0;
      const nextNeed = curCap < 6 ? (Math.floor(cityCnt / 4) + 1) * 4 - cityCnt : 0;
      const spList = activeLegions.filter(l => (l.skillPoints || 0) > 0);
      const capHint = curCap >= 6 ? '已達常備軍團上限（6 支）' : `再拓 ${nextNeed} 座城邑可增編第 ${curCap + 1} 支軍團`;
      card.innerHTML = `
        <div class="thc-title"><span>軍 · 軍團總覽</span><span style="font-family:var(--mono);">${activeLegions.length}/${curCap} 支</span></div>
        ${spList.length ? `<div class="thc-row" style="color:#7a5210;"><span>〔待分配技藝〕</span><strong>${spList.length} 支軍團</strong></div>` : ''}
        <div class="thc-row"><span>現役總兵力</span><strong>${totT.toLocaleString()}/${maxT.toLocaleString()}</strong></div>
        <div class="thc-row neg"><span>每月軍糧／軍餉</span><strong>-${milG}糧 · -${milM}金</strong></div>
        <div class="thc-hint">${spList.length ? '點擊前往軍團頁選擇技藝' : capHint}</div>
      `;
    } else if (kind === 'gnav-envoys') {
      const envUsed = state.envoys.filter(e => e.nationId === pid).length;
      const envCap = Dip.getEnvoyCap(state, pid);
      const envIdle = Math.max(0, envCap - envUsed);
      card.innerHTML = `
        <div class="thc-title"><span>使 · 使節與邦交</span><span style="font-family:var(--mono);">${envUsed}/${envCap}</span></div>
        <div style="font-size:11.5px;color:var(--ink-secondary);line-height:1.6;">${envIdle > 0 ? `尚有 <strong>${envIdle}</strong> 名使節賦閒於國都，可隨時遣往列國通商、諜報或修好。` : '所有使節皆已派駐列國或出訪途中。'}</div>
        <div class="thc-hint">點擊管理使節與列國邦交</div>
      `;
    } else if (kind === 'gnav-talents') {
      const courtCnt = LGZ.Talents ? LGZ.Talents.getCourtTalents(state, pid).length : 0;
      const retCnt = LGZ.Talents ? LGZ.Talents.getCourtRetainers(state, pid).length : 0;
      const idleCnt = LGZ.Talents ? LGZ.Talents.getVisibleIdleTalents(state, pid).length : 0;
      card.innerHTML = `
        <div class="thc-title"><span>士 · 賢士名錄</span><span style="font-family:var(--mono);">在朝 ${courtCnt}</span></div>
        <div class="thc-row"><span>在朝門客（待命）</span><strong>${retCnt} 位</strong></div>
        <div class="thc-row"><span>境內在野賢士</span><strong>${idleCnt} 位</strong></div>
        <div class="thc-row neg"><span>百官每月俸祿</span><strong>-${eco.payrollPerMonth || 0} 金/月</strong></div>
        <div class="thc-hint">點擊管理在朝群臣與延攬在野賢士</div>
      `;
    }
    closeOtherMobilePanels('topbar');
    card.classList.remove('hidden');
    const aRect = anchorEl.getBoundingClientRect();
    const left = Math.max(10, Math.min(window.innerWidth - 284, aRect.left));
    card.style.left = left + 'px';
    card.style.top = (aRect.bottom + 8) + 'px';
  }

  function openLedgerModal(kind) {
    hideTopbarHover();
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    if (!nat) return;
    const eco = Eco.computeNationEconomy(state, pid);
    const titleEl = document.getElementById('ledger-title');
    const body = document.getElementById('ledger-body');
    body.innerHTML = '';

    if (kind === 'pop') {
      const totPop = Math.round(eco.totalPop || 0);
      const minF = Math.round(eco.minFarmers || 400);
      const effPct = Math.round((eco.farmEff || 1) * 100);
      titleEl.textContent = `${nat.name} · 各城人口與農耕細帳`;
      body.innerHTML = `
        <div class="ledger-summary">
          <div class="ctx-stat-box"><div class="k">全國編戶人口</div><div class="v">${totPop.toLocaleString()} 人</div></div>
          <div class="ctx-stat-box"><div class="k">農田基本耕力</div><div class="v">${minF.toLocaleString()} 人</div></div>
          <div class="ctx-stat-box"><div class="k">農產效率</div><div class="v" style="color:${effPct >= 100 ? 'var(--jade)' : 'var(--cinnabar)'};">${effPct}%</div></div>
          <div class="ctx-stat-box"><div class="k">所轄城邑</div><div class="v">${(eco.myCities || []).length} 城</div></div>
        </div>
      `;
      const tbl = document.createElement('table');
      tbl.className = 'ledger-table';
      tbl.innerHTML = '<thead><tr><th>城邑</th><th>人口／上限</th><th>農田等級</th><th>所需耕力</th></tr></thead><tbody></tbody>';
      const tb = tbl.querySelector('tbody');
      for (const c of (eco.myCities || [])) {
        const cap = Eco.getCityPopCap ? Eco.getCityPopCap(state, c) : (c.popCap || 1000);
        const fLvl = (c.buildings || []).filter(b => b.type === 'farm').reduce((s, b) => s + b.level, 0);
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${LGZ.getDisplayName(c)}</strong></td>
          <td style="font-family:var(--mono);">${Math.floor(c.pop || 0).toLocaleString()} / ${Math.floor(cap).toLocaleString()}</td>
          <td style="font-family:var(--mono);">${fLvl} 級</td>
          <td style="font-family:var(--mono);">${(fLvl * 600).toLocaleString()} 人</td>
        `;
        tr.addEventListener('click', () => { Sound.click(); closeModalById('ledger-modal'); jumpToNodeAndOpen(c.id); });
        tb.appendChild(tr);
      }
      body.appendChild(tbl);
    } else if (kind === 'grain') {
      titleEl.textContent = `${nat.name} · 各城糧草細帳`;
      body.innerHTML = `
        <div class="ledger-summary">
          <div class="ctx-stat-box"><div class="k">城邑總產</div><div class="v" style="color:var(--jade);">+${eco.grossGrainPerMonth}/月</div></div>
          <div class="ctx-stat-box"><div class="k">百姓口糧</div><div class="v" style="color:var(--cinnabar);">-${eco.civGrainPerMonth}/月</div></div>
          <div class="ctx-stat-box"><div class="k">軍糧＋公室</div><div class="v" style="color:var(--cinnabar);">-${(eco.milGrainPerMonth || 0) + (eco.courtGrainPerMonth || 0)}/月</div></div>
          <div class="ctx-stat-box"><div class="k">每月淨糧</div><div class="v" style="color:${eco.netGrainPerMonth >= 0 ? 'var(--jade)' : 'var(--cinnabar)'};">${eco.netGrainPerMonth >= 0 ? '+' : ''}${eco.netGrainPerMonth}/月</div></div>
        </div>
      `;
      const tbl = document.createElement('table');
      tbl.className = 'ledger-table';
      tbl.innerHTML = `<thead><tr><th>城邑</th><th style="text-align:right;">人口</th><th style="text-align:right;">總產/月</th><th style="text-align:right;">民食/月</th><th style="text-align:right;">淨糧/月</th><th style="text-align:right;">城糧/上限</th></tr></thead><tbody></tbody>`;
      const tb = tbl.querySelector('tbody');
      for (const c of eco.myCities) {
        const y = Eco.getCityYields(state, c);
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${LGZ.getDisplayName(c)}</strong></td>
          <td class="num">${Math.floor(c.pop)}</td>
          <td class="num pos">+${y.grossGrainPerMonth}</td>
          <td class="num neg">-${y.civGrainPerMonth}</td>
          <td class="num ${y.grainPerMonth >= 0 ? 'pos' : 'neg'}">${y.grainPerMonth >= 0 ? '+' : ''}${y.grainPerMonth}</td>
          <td class="num">${Math.floor(c.grain)}/${Eco.getLocalGrainCap(c, state)}</td>
        `;
        tr.addEventListener('click', () => { Sound.click(); closeModalById('ledger-modal'); jumpToNodeAndOpen(c.id); });
        tb.appendChild(tr);
      }
      body.appendChild(tbl);
    } else if (kind === 'gold') {
      titleEl.textContent = `${nat.name} · 各城賦稅細帳`;
      body.innerHTML = `
        <div class="ledger-summary">
          <div class="ctx-stat-box"><div class="k">城邑賦稅</div><div class="v" style="color:var(--jade);">+${eco.grossGoldPerMonth}/月</div></div>
          <div class="ctx-stat-box"><div class="k">百官俸祿</div><div class="v" style="color:var(--cinnabar);">-${eco.payrollPerMonth}/月</div></div>
          <div class="ctx-stat-box"><div class="k">軍餉＋公室</div><div class="v" style="color:var(--cinnabar);">-${(eco.milGoldPerMonth || 0) + (eco.courtGoldPerMonth || 0)}/月</div></div>
          <div class="ctx-stat-box"><div class="k">每月淨金</div><div class="v" style="color:${eco.goldPerMonth >= 0 ? 'var(--jade)' : 'var(--cinnabar)'};">${eco.goldPerMonth >= 0 ? '+' : ''}${eco.goldPerMonth}/月</div></div>
        </div>
      `;
      const tbl = document.createElement('table');
      tbl.className = 'ledger-table';
      tbl.innerHTML = `<thead><tr><th>城邑</th><th>城主</th><th style="text-align:right;">商路</th><th style="text-align:right;">月賦稅</th><th style="text-align:right;">城主俸祿</th></tr></thead><tbody></tbody>`;
      const tb = tbl.querySelector('tbody');
      for (const c of eco.myCities) {
        const y = Eco.getCityYields(state, c);
        const gov = LGZ.Talents ? LGZ.Talents.getCityGovernor(state, c.id) : null;
        const isCapMon = gov && gov.role === 'monarch';
        const gSal = gov ? LGZ.Talents.getTalentSalary(gov) : 0;
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${LGZ.getDisplayName(c)}</strong></td>
          <td>${gov ? gov.name : '<span style="color:var(--cinnabar);">懸缺</span>'}</td>
          <td class="num">${y.tradeLinks}</td>
          <td class="num pos">+${y.goldPerMonth}</td>
          <td class="num ${gSal > 0 ? 'neg' : ''}">${isCapMon ? '公室' : (gSal > 0 ? `-${gSal}` : '0')}</td>
        `;
        tr.addEventListener('click', () => { Sound.click(); closeModalById('ledger-modal'); jumpToNodeAndOpen(c.id); });
        tb.appendChild(tr);
      }
      body.appendChild(tbl);
    } else if (kind === 'legions') {
      const legs = state.legions.filter(l => l.nationId === pid && !l.disbanded);
      titleEl.textContent = `${nat.name} · 現役軍團總覽（${legs.length}/${Mil.getLegionCap(state, pid)}）`;
      if (!legs.length) {
        body.innerHTML = '<div style="padding:16px;text-align:center;color:var(--ink-muted);">目前尚無現役軍團</div>';
      } else {
        const tbl = document.createElement('table');
        tbl.className = 'ledger-table';
        tbl.innerHTML = `<thead><tr><th>主將與軍團</th><th style="text-align:right;">兵力</th><th style="text-align:right;">戰力</th><th style="text-align:right;">月耗糧</th><th style="text-align:right;">月軍餉</th><th>現況</th></tr></thead><tbody></tbody>`;
        const tb = tbl.querySelector('tbody');
        for (const l of legs) {
          const gen = LGZ.Talents ? LGZ.Talents.getLegionGeneral(state, l) : null;
          const up = Mil.getLegionMonthlyUpkeep(l, state);
          const curNd = state.nodes[l.nodeId];
          let stTxt = `駐 ${curNd ? LGZ.getDisplayName(curNd) : ''}`;
          if (l.exiled) stTxt = '潰歸中';
          else if (l.mobilizeRem > 0) stTxt = `整訓 ${LGZ.secToDays(l.mobilizeRem)}日`;
          else if (state.battles[l.nodeId] && l.targetNodeId === null) stTxt = '交戰中';
          else if (l.targetNodeId !== null) stTxt = `行軍→${LGZ.getDisplayName(state.nodes[l.path && l.path.length ? l.path[l.path.length - 1] : l.targetNodeId])}`;
          const pSvg = gen ? (LGZ.Portraits.renderTalentSvg ? LGZ.Portraits.renderTalentSvg(gen, nat.color.fill, 30, 'general') : LGZ.Portraits.renderSvg(gen.seed, 'general', nat.color.fill, 30, gen.culture, gen.hobby)) : '';
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><div style="display:flex;align-items:center;gap:7px;">${pSvg}<div><strong>${escHtml(l.name)}</strong><div style="font-size:10px;color:var(--ink-muted);">${gen ? `主將 ${escHtml(gen.name)}` : '未任主將'} · ${l.isRoyalGuard ? '王師' : `${l.level} 階`}</div></div></div></td>
            <td class="num">${Mil.totalTroops(l.troops)}/${l.maxTroops}</td>
            <td class="num">${Mil.getLegionCombatPower(state, l)}</td>
            <td class="num neg">-${up.grainPerMonth}</td>
            <td class="num neg">-${up.goldPerMonth}</td>
            <td><span class="status-chip">${stTxt}</span></td>
          `;
          tr.addEventListener('click', () => { Sound.click(); closeModalById('ledger-modal'); selectLegion(l.id, true, true, false); });
          tb.appendChild(tr);
        }
        body.appendChild(tbl);
      }
    } else if (kind === 'rep') {
      const baseRep = Math.max(0, Math.min(100, Math.round(nat.reputation !== undefined ? nat.reputation : 50)));
      const relMod = Dip.getRelationRepMod ? Dip.getRelationRepMod(state, pid) : 0;
      const rep = Dip.getEffectiveReputation ? Dip.getEffectiveReputation(state, pid) : baseRep;
      const repTier = rep >= 70 ? '德望素著' : (rep >= 55 ? '守禮有信' : (rep >= 40 ? '毀譽參半' : '窮兵失德'));
      const repCol = rep >= 60 ? 'var(--jade)' : (rep <= 40 ? 'var(--cinnabar)' : '#7c8691');
      const roster = Dip.ensureEnvoyRoster(state, pid);
      const activeEnvs = state.envoys.filter(e => e.nationId === pid);
      const foreignEnvs = state.envoys.filter(e => e.targetNationId === pid && e.nationId !== pid && (e.state === 'stationed' || e.state === 'audience'));
      const envCap = Dip.getEnvoyCap(state, pid);
      const otherNats = state.nations.filter(n => n.id !== pid && !n.eliminated);
      const alliedCnt = otherNats.filter(n => Dip.areAllied(state, pid, n.id)).length;
      const warCnt = otherNats.filter(n => Dip.isAtWar(state, pid, n.id)).length;
      const suzNat = state.nations.find(n => n.isSuzerain && !n.eliminated) || null;
      const dynChar = (Dip.getSuzerainDynChar && Dip.getSuzerainDynChar(state)) || state.royalDynasty || '王';
      const vassalLbl = (Dip.getVassalLabel && Dip.getVassalLabel(state)) || `${dynChar}朝封邦`;
      const playerIsVassal = !!(suzNat && Dip.isVassal && Dip.isVassal(state, pid, suzNat.id));
      titleEl.textContent = `${nat.name} · 聲譽與列國邦交`;
      body.innerHTML = `
        <div class="ledger-summary">
          <div class="ctx-stat-box"><div class="k">國家聲譽${relMod !== 0 ? `（人緣${relMod >= 0 ? '+' : ''}${relMod}）` : ''}</div><div class="v" style="color:${repCol};">${rep}/100 · ${repTier}</div></div>
          <div class="ctx-stat-box"><div class="k">駐外／在朝使節</div><div class="v">駐外 ${activeEnvs.length}/${envCap}${foreignEnvs.length ? ` · 在朝 ${foreignEnvs.length}位` : ''}</div></div>
          <div class="ctx-stat-box"><div class="k">同盟友邦</div><div class="v" style="color:var(--jade);">${alliedCnt} 國</div></div>
          <div class="ctx-stat-box"><div class="k">交戰敵國</div><div class="v" style="color:${warCnt > 0 ? 'var(--cinnabar)' : 'var(--ink-muted)'};">${warCnt} 國</div></div>
        </div>
      `;
      const nList = document.createElement('div');
      nList.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

      const grpSuz = suzNat && suzNat.id !== pid ? [suzNat] : [];
      const grpVassals = otherNats.filter(n => !n.isBarbarian && !n.isSuzerain && suzNat && Dip.isVassal && Dip.isVassal(state, n.id, suzNat.id));
      const grpIndep = otherNats.filter(n => !n.isBarbarian && !n.isSuzerain && !(suzNat && Dip.isVassal && Dip.isVassal(state, n.id, suzNat.id)));
      const grpBarb = otherNats.filter(n => !!n.isBarbarian);
      const groups = [
        { title: '天下共主 · 王廷御殿', list: grpSuz, isRoyalCourt: true },
        { title: suzNat ? vassalLbl : '中原列國', list: grpVassals },
        { title: '自立小邦', list: grpIndep },
        { title: '塞外異族', list: grpBarb }
      ].filter(g => g.list.length > 0);

      for (const grp of groups) {
        const gHdr = document.createElement('div');
        gHdr.className = `ctx-sec-lbl${grp.isRoyalCourt ? ' suz-sec-lbl' : ''}`;
        gHdr.style.marginTop = grp.isRoyalCourt ? '2px' : '6px';
        gHdr.innerHTML = grp.isRoyalCourt ? `<span>${grp.title}</span>` : `<span>${grp.title}（${grp.list.length}）</span>`;
        nList.appendChild(gHdr);
        for (const tNat of grp.list) {
        const p = Dip.getPair(state, pid, tNat.id);
        const pers = LGZ.AI_PERSONALITIES[tNat.personality || 'virtuous'];
        const env = Dip.getActiveEnvoyTo(state, pid, tNat.id);
        const allied = Dip.areAllied(state, pid, tNat.id);
        const vassal = Dip.isVassal && Dip.isVassal(state, pid, tNat.id);
        const rc = state.royalCoalition;
        const inCoalitionAgainstMe = !!(rc && rc.rebelId === pid && rc.memberIds && rc.memberIds.includes(tNat.id));
        const accRem = Dip.getAccessRem(state, pid, tNat.id);
        const coolRem = Dip.getAccessCool(state, pid, tNat.id);

        let statusHtml = '';
        if (p.atWar) statusHtml = inCoalitionAgainstMe ? '<span class="status-chip battle">勤王討逆</span>' : '<span class="status-chip battle">交戰中</span>';
        else if (tNat.isSuzerain) statusHtml = playerIsVassal ? `<span class="status-chip suz-chip">我邦奉為共主</span>` : `<span class="status-chip">未受冊封</span>`;
        else if (vassal || (suzNat && Dip.isVassal && Dip.isVassal(state, tNat.id, suzNat.id))) statusHtml = `<span class="status-chip" style="background:rgba(181,128,36,0.16);color:#7a5210;border-color:rgba(181,128,36,0.45);">${vassalLbl}</span>`;
        else if (allied) statusHtml = '<span class="status-chip ready">同盟</span>';
        if (p.truceRem > 0) statusHtml += ` <span class="status-chip reclaim">停戰 ${LGZ.secToDays(p.truceRem)}日</span>`;
        if (accRem > 0) statusHtml += ` <span class="status-chip march">借道 ${LGZ.secToDays(accRem)}日</span>`;
        if (coolRem > 0) statusHtml += ` <span class="status-chip">休整 ${LGZ.secToDays(coolRem)}日</span>`;

        const tier = LGZ.getRelationTier(p.rel);
        const card = document.createElement('div');
        if (tNat.isSuzerain) {
          card.className = 'dip-card suz-card';
          const suzMt = (tNat.monarch && tNat.monarch.talentId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, tNat.monarch.talentId) : null;
          const suzSvg = suzMt
            ? renderPortraitBtn(suzMt, 'suzerain', tNat.color.fill, 48)
            : (tNat.monarch ? LGZ.Portraits.renderSvg(tNat.monarch.seed, 'suzerain', tNat.color.fill, 48) : '');
          const suzPersKey = (tNat.monarch && tNat.monarch.suzPersonality) || 'ritual';
          const suzPers = (LGZ.SUZERAIN_PERSONALITIES && LGZ.SUZERAIN_PERSONALITIES[suzPersKey]) || { name: '重禮守成', desc: '好雅頌禮樂' };
          const ritMeta = LGZ.getRitualEraMeta ? LGZ.getRitualEraMeta(state.ritualLaw) : { title: '王綱尚存' };
          const monFull = tNat.monarch ? `${tNat.monarch.title || (dynChar + '天子')} · ${tNat.monarch.name || ''}` : `${dynChar}天子`;
          card.innerHTML = `
            <div class="suz-card-body">
              <div class="suz-portrait-col">${suzSvg}</div>
              <div class="suz-info-col">
                <div class="dip-card-head">
                  <div class="dip-nat-id">
                    <span class="suz-seal-badge">天子</span>
                    <span class="suz-court-name">${tNat.name}</span>
                    <span class="ctx-badge" style="background:rgba(181,128,36,0.16);color:#6e460c;border-color:rgba(181,128,36,0.42);" data-tname="${suzPers.name}" data-tcat="天子性情" data-tdesc="${suzPers.desc}" data-tstate="影響王庭朝饗與三詔傾向">${suzPers.name}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:11.5px;font-weight:700;color:${tier.color};" title="王廷好感 ${p.rel}">${tier.name}</span>${statusHtml}
                  </div>
                </div>
                <div class="dip-nat-bottom">
                  <div class="suz-meta-line">${monFull} ｜ 天下禮法：<strong>${ritMeta.title}</strong>${env ? ` ｜ 駐使：${env.name || '特使'}` : ''}</div>
                  <div class="dip-actions dip-actions-right" data-nrow="1"></div>
                </div>
              </div>
            </div>
          `;
        } else {
          card.className = 'dip-card';
          const tMt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, tNat.id) : null;
          const tSvg = tMt
            ? renderPortraitBtn(tMt, 'monarch', tNat.color.fill, 44)
            : (tNat.monarch ? LGZ.Portraits.renderSvg(tNat.monarch.seed, 'monarch', tNat.color.fill, 44, tNat.culture) : '');
          const tRankBadge = tMt ? renderRankBadge(tMt, tNat) : '';
          const tMonTitle = LGZ.getMonarchTitle ? LGZ.getMonarchTitle(state, tNat) : (tNat.monarch ? tNat.monarch.title : '國君');
          const tMonName = (tNat.monarch && tNat.monarch.name) || (tMt && tMt.name) || '';
          const tMonFull = tMonName ? `${tMonTitle} · ${tMonName}` : tMonTitle;
          card.innerHTML = `
            <div class="dip-nat-body">
              ${tSvg ? `<div class="dip-nat-portrait">${tSvg}</div>` : ''}
              <div class="dip-nat-info">
                <div class="dip-card-head">
                  <div class="dip-nat-id">
                    <span class="dip-dot" style="background:${tNat.color.fill};"></span>
                    <span class="dip-nat-name">${tNat.name}</span>
                    ${tRankBadge}
                    ${tNat.isBarbarian ? `<span class="barb-badge" data-tname="${tNat.nomadic ? '塞外遊牧' : '塞外定居'}" data-tcat="蠻族態勢" data-tdesc="${tNat.nomadic ? '尚無固定城池，免除軍餉與公室常費，可快速墾荒或奪城立國。' : '已入主中原定都，納入列國邦交並適用城邑內政規則。'}" data-tstate="塞外部族">${tNat.nomadic ? '塞外遊牧' : '塞外定居'}</span>` : `<span class="ctx-badge" data-tname="${pers.name}" data-tcat="國君傾向" data-tdesc="${pers.desc}" data-tstate="影響該國擴張與外交決策">${pers.name}</span>`}
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    ${tNat.nomadic ? '<span class="status-chip battle">遊牧劫掠</span>' : `<span style="font-size:11px;font-weight:700;color:${tier.color};" title="邦交指數 ${p.rel}">${tier.name}</span>${statusHtml}`}
                  </div>
                </div>
                <div class="dip-nat-bottom">
                  <div class="dip-nat-meta">${tMonFull}${env ? ` ｜ 駐使：${env.name || '特使'}` : ''}</div>
                  <div class="dip-actions dip-actions-right" data-nrow="1"></div>
                </div>
              </div>
            </div>
          `;
        }
        const row = card.querySelector('[data-nrow="1"]');
        if (tNat.nomadic) {
          row.innerHTML = '<span style="font-size:11px;color:var(--ink-muted);">遊牧部族尚無定都，無法遣使議約（待其攻城定居後方可通使）</span>';
          nList.appendChild(card);
          continue;
        }
        if (env && (env.state === 'stationed' || env.state === 'audience')) {
          const bAud = document.createElement('button');
          bAud.className = 'dip-btn active'; bAud.textContent = tNat.isSuzerain ? '殿前朝議' : '殿前議約';
          bAud.addEventListener('click', () => { Sound.click(); openAudienceModal(env.id); closeModalById('ledger-modal'); });
          row.appendChild(bAud);
        } else if (!env) {
          const bSend = document.createElement('button');
          bSend.className = `dip-btn ${state.repPickerFor === tNat.id ? 'active' : ''}`;
          bSend.textContent = p.atWar ? (tNat.isSuzerain ? '遣使請罪' : '遣使議和') : (tNat.isSuzerain ? '遣使朝覲' : '遣使前往');
          bSend.addEventListener('click', () => {
            Sound.click();
            state.repPickerFor = (state.repPickerFor === tNat.id) ? null : tNat.id;
            openLedgerModal('rep');
          });
          row.appendChild(bSend);
        }
        if (accRem > 0 && !p.atWar) {
          const bCan = document.createElement('button');
          bCan.className = 'dip-btn'; bCan.textContent = '中止借道';
          bCan.dataset.actTitle = '中止借道';
          bCan.dataset.actBody = '提前收回軍事通行權，滯留於對方境內的我軍將轉為潰歸撤返本國。';
          bCan.dataset.actMeta = '雙邊邦交略降';
          bCan.addEventListener('click', () => { Sound.click(); Dip.cancelMilitaryAccess(state, pid, tNat.id, pushEvent); openLedgerModal('rep'); });
          row.appendChild(bCan);
        }
        const foreignEnv = state.envoys.find(e => e.nationId === tNat.id && e.targetNationId === pid && (e.state === 'stationed' || e.state === 'audience'));
        const hasChan = !!(env || foreignEnv);
        if (!p.atWar && !(tNat.isSuzerain && playerIsVassal)) {
          const wChk = Dip.canDeclareWar(state, pid, tNat.id);
          const bWar = document.createElement('button');
          bWar.className = 'dip-btn war';
          const isSuzTarget = !!tNat.isSuzerain;
          const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
          bWar.textContent = isSuzTarget ? '舉兵伐王' : (hasChan ? '正式宣戰' : '不告而伐');
          bWar.dataset.actTitle = bWar.textContent;
          bWar.dataset.actBody = isSuzTarget
            ? (ritNow >= 40 ? `舉兵冒犯天子將與天下為敵！${vassalLbl}諸侯將依情勢表態是否奉詔勤王討逆。` : '禮崩樂壞之世舉兵犯闕，將重損天下禮法與國際聲譽。')
            : (hasChan ? '經由在朝外使或我方駐使當殿遞交戰書，不損國際聲譽。' : '未遣使下書即逕行興兵，將折損國際聲譽與天下禮法。');
          bWar.dataset.actMeta = isSuzTarget ? (ritNow >= 40 ? '觸發列國勤王表態 · 禮法 -5' : '聲譽 -10 · 禮法 -5') : (hasChan ? '正式宣戰' : '聲譽 -8 · 天下禮法 -1.5');
          bWar.disabled = !wChk.ok;
          if (!wChk.ok) bWar.title = wChk.reason;
          bWar.addEventListener('click', () => {
            if (Dip.declareWar(state, pid, tNat.id, pushEvent)) { Sound.gong(); state.repPickerFor = null; openLedgerModal('rep'); updateTopBar(); }
          });
          row.appendChild(bWar);
        }
        // Suzerain-specific player actions: 朝X請命 (independent) or 稱王自立 (vassal)
        if (tNat.isSuzerain && !p.atWar && !nat.isSuzerain && !nat.isBarbarian) {
          if (!playerIsVassal && Dip.petitionSuzerain) {
            const petChk = Dip.canPetitionSuzerain ? Dip.canPetitionSuzerain(state, pid) : { ok: true };
            const bPet = document.createElement('button');
            bPet.className = 'dip-btn active';
            bPet.textContent = `朝${dynChar}請命`;
            bPet.disabled = !petChk.ok;
            if (!petChk.ok) bPet.title = petChk.reason || '條件未足';
            bPet.dataset.actTitle = `朝${dynChar}請命`;
            bPet.dataset.actBody = `遣使請受天子冊封，歸入${vassalLbl}行列，可獲邀參加王庭朝饗並受禮法庇護。`;
            bPet.dataset.actMeta = petChk.ok ? '需 100 金 · 天下禮法 ≥ 40 · 與王室關係良好' : (petChk.reason || '條件未足');
            bPet.addEventListener('click', () => {
              const res = Dip.petitionSuzerain(state, pid, pushEvent);
              if (res && res.ok) { Sound.chime(); openLedgerModal('rep'); updateTopBar(); }
            });
            row.appendChild(bPet);
          } else if (playerIsVassal && Dip.canDeclareSelfKing && Dip.declareSelfKing) {
            const skChk = Dip.canDeclareSelfKing(state, pid);
            const bKing = document.createElement('button');
            bKing.className = 'dip-btn war';
            bKing.textContent = '僭號稱王';
            bKing.disabled = !skChk.ok;
            if (!skChk.ok) bKing.title = skChk.reason || '條件未足';
            bKing.dataset.actTitle = '僭號稱王';
            bKing.dataset.actBody = `宣告不再奉${tNat.name}為主，脫離${vassalLbl}自稱國王！天下禮法偏高時將引發天子頒詔勤王。`;
            bKing.dataset.actMeta = skChk.ok ? '脫離封邦 · 可能觸發勤王討逆' : (skChk.reason || '條件未足');
            bKing.addEventListener('click', () => {
              const res = Dip.declareSelfKing(state, pid, pushEvent);
              if (res && res.ok) { Sound.gong(); openLedgerModal('rep'); updateTopBar(); }
            });
            row.appendChild(bKing);
          }
        }

        // My Stationed Envoy Quick-Control Strip (職司切換 / 贈禮 / 召回 一站完成)
        if (env && env.state === 'stationed' && env.mission !== 'summit' && !p.atWar) {
          const myETal = (LGZ.Talents && env.talentId) ? LGZ.Talents.getTalentById(state, env.talentId) : null;
          const myESvg = myETal ? renderPortraitBtn(myETal, 'envoy', nat.color.fill, 26) : LGZ.Portraits.renderSvg(env.seed || 101, 'envoy', nat.color.fill, 26);
          const estCur = Dip.estimateEnvoyYield ? Dip.estimateEnvoyYield(state, env) : { isTriMode: false, depth: env.networkDepth || 1 };
          const isTri = !!estCur.isTriMode;
          const mStrip = document.createElement('div');
          mStrip.className = 'my-envoy-strip';
          mStrip.innerHTML = `
            <span class="ctx-badge" style="background:rgba(47,125,91,0.14);color:#1d593e;">我方駐使</span>
            ${myESvg}
            <span style="font-size:11.5px;font-weight:600;color:var(--ink-primary);">${env.name || (myETal && myETal.name) || '特使'}</span>
          `;
          const ctrlWrap = document.createElement('div');
          ctrlWrap.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-left:auto;';
          for (const [mKey, mLbl] of [['trade', '通商'], ['grain', '糴糧'], ['spy', '諜報']]) {
            const act = isTri || env.mission === mKey;
            const bm = document.createElement('button');
            bm.className = `dip-btn${act ? ' active' : ''}`;
            bm.textContent = mLbl;
            bm.addEventListener('click', () => {
              if (isTri || env.mission === mKey) return;
              Sound.click();
              Dip.switchEnvoyMission(state, env, mKey);
              openLedgerModal('rep');
              renderDipModal();
            });
            ctrlWrap.appendChild(bm);
          }
          const bGift = document.createElement('button');
          bGift.className = 'dip-btn'; bGift.textContent = '贈禮';
          bGift.addEventListener('click', () => {
            Sound.click();
            openGiftModal(tNat.id, env);
          });
          ctrlWrap.appendChild(bGift);
          const bRec = document.createElement('button');
          bRec.className = 'dip-btn'; bRec.textContent = '召回';
          bRec.addEventListener('click', () => {
            Sound.click();
            Dip.recallEnvoy(state, env, true);
            openLedgerModal('rep');
            renderDipModal();
            updateTopBar();
          });
          ctrlWrap.appendChild(bRec);
          mStrip.appendChild(ctrlWrap);
          card.appendChild(mStrip);
        }

        // Interactive Foreign Envoy in Player Capital (彼使在朝 → 召見外使; spies still disguised)
        if (foreignEnv) {
          const fTal = (LGZ.Talents && foreignEnv.talentId) ? LGZ.Talents.getTalentById(state, foreignEnv.talentId) : null;
          const fSvg = fTal ? renderPortraitBtn(fTal, 'envoy', tNat.color.fill, 30) : LGZ.Portraits.renderSvg(foreignEnv.seed || 202, 'envoy', tNat.color.fill, 30);
          const fRoleTxt = foreignEnv.state === 'audience' ? '待覲謁見' : '通商駐館';
          const fStrip = document.createElement('div');
          fStrip.className = 'foreign-envoy-strip';
          fStrip.title = '點擊召見在朝外使，可當殿議約、賜宴款待或下書宣戰';
          fStrip.innerHTML = `
            <span class="ctx-badge" style="background:rgba(44,102,148,0.14);color:#2c6694;">彼使在朝</span>
            ${fSvg}
            <span style="font-size:11.5px;font-weight:600;color:var(--ink-primary);">${foreignEnv.name || (fTal && fTal.name) || '外使'}</span>
            <span style="font-size:11px;color:var(--ink-muted);">${fRoleTxt}</span>
          `;
          const bSummon = document.createElement('button');
          bSummon.className = 'dip-btn active';
          bSummon.style.marginLeft = 'auto';
          bSummon.textContent = '召見外使';
          bSummon.addEventListener('click', (e) => {
            e.stopPropagation();
            Sound.click();
            openForeignAudienceModal(foreignEnv.id);
            closeModalById('ledger-modal');
          });
          fStrip.appendChild(bSummon);
          fStrip.addEventListener('click', (e) => {
            if (e.target.closest('.portrait-btn')) return;
            Sound.click();
            openForeignAudienceModal(foreignEnv.id);
            closeModalById('ledger-modal');
          });
          card.appendChild(fStrip);
        }

        if (state.repPickerFor === tNat.id && !env) {
          const pkList = document.createElement('div');
          pkList.className = 'envoy-pick-list';
          const hdr = document.createElement('div');
          hdr.style.cssText = 'font-size:11px;color:var(--ink-secondary);padding-top:4px;border-top:1px solid var(--glass-border-subtle);';
          hdr.textContent = `擇一使節前往 ${tNat.name}：`;
          pkList.appendChild(hdr);
          const slots = roster.slice(0, envCap);
          for (const person of slots) {
            const curEv = activeEnvs.find(e => e.personId === person.id) || null;
            const eTal = (LGZ.Talents && person.talentId) ? LGZ.Talents.getTalentById(state, person.talentId) : null;
            const av = (eTal && LGZ.Portraits.renderTalentSvg) ? LGZ.Portraits.renderTalentSvg(eTal, nat.color.fill, 34, 'envoy') : LGZ.Portraits.renderSvg(eTal ? eTal.seed : person.seed, 'envoy', nat.color.fill, 34);
            const btn = document.createElement('button');
            const isBusy = curEv && curEv.state !== 'stationed' && curEv.state !== 'audience';
            const isStationedOther = curEv && (curEv.state === 'stationed' || curEv.state === 'audience') && curEv.mission !== 'summit';
            btn.className = `envoy-pick-row${isStationedOther ? ' warn' : ''}`;
            btn.disabled = !!isBusy || (curEv && curEv.mission === 'summit');
            let locTxt = '都城待命 · 自都城出發';
            let impHtml = '<span class="envoy-pick-impact safe">無影響</span>';
            if (curEv && curEv.mission === 'summit') {
              locTxt = '正赴天子朝饗';
              impHtml = '<span class="envoy-pick-impact">暫不可調</span>';
            } else if (isBusy) {
              locTxt = curEv.state === 'returning' ? '返國途中' : '出使途中';
              impHtml = '<span class="envoy-pick-impact">旅途中</span>';
            } else if (isStationedOther) {
              const oNat = state.nations[curEv.targetNationId];
              const isTriP = !!(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, curEv).dualTradeSpy);
              const mTxt = isTriP ? `三策 ${curEv.networkDepth} 級` : (curEv.mission === 'spy' ? `諜報 ${curEv.networkDepth} 級` : (curEv.mission === 'grain' ? `糴糧 ${curEv.networkDepth} 級` : `通商 ${curEv.networkDepth} 級`));
              const cutLbl = isTriP ? '三策' : (curEv.mission === 'spy' ? '諜報' : (curEv.mission === 'grain' ? '糴糧' : '商網'));
              locTxt = `現駐 ${oNat ? oNat.name : '他國'} · ${mTxt}`;
              impHtml = `<span class="envoy-pick-impact loss">中斷${cutLbl}</span>`;
            }
            btn.innerHTML = `
              <div class="envoy-pick-left">${av}<div><div class="envoy-pick-name">${person.name}</div><div class="envoy-pick-loc">${locTxt}</div></div></div>
              ${impHtml}
            `;
            btn.addEventListener('click', () => {
              const ok = !curEv
                ? Dip.dispatchEnvoy(state, pid, tNat.id, p.atWar ? 'peace' : 'trade', pushEvent, person)
                : Dip.reassignEnvoy(state, curEv, tNat.id, p.atWar ? 'peace' : 'trade', pushEvent);
              if (ok) { Sound.chime(); state.repPickerFor = null; openLedgerModal('rep'); renderDipModal(); updateTopBar(); }
            });
            pkList.appendChild(btn);
          }
          card.appendChild(pkList);
        }
        nList.appendChild(card);
        }
      }
      body.appendChild(nList);
    }
    openOverlayModal('ledger-modal');
  }

  function renderRoster(tabOverride) {
    const gm = document.getElementById('gov-modal');
    const tab = tabOverride || state.govTab || 'cities';
    if (!tabOverride && (!gm || gm.classList.contains('hidden'))) return;
    if (tab === 'envoys') { renderDipModal(); return; }
    if (tab === 'monarch') { renderGovMonarchPane(); return; }
    const list = document.getElementById(`gov-pane-${tab}`);
    if (!list) return;
    const pid = state.playerNationId;
    list.innerHTML = '';

    if (tab === 'cities') {
      const pNat = state.nations[pid];
      const cities = state.nodes.filter(n => n.ownerId === pid && n.level > 0);
      if (!cities.length) {
        list.innerHTML = '<div style="font-size:11.5px;color:var(--ink-muted);padding:12px;text-align:center;">目前無所轄城邑</div>';
        return;
      }
      const capId = pNat ? pNat.capitalId : -1;
      cities.sort((a, b) => {
        const aCap = a.id === capId ? 1 : 0, bCap = b.id === capId ? 1 : 0;
        if (aCap !== bCap) return bCap - aCap;
        const aBat = state.battles[a.id] ? 1 : 0, bBat = state.battles[b.id] ? 1 : 0;
        if (aBat !== bBat) return bBat - aBat;
        const aSp = (a.isFamous || a.isPass) ? 1 : 0, bSp = (b.isFamous || b.isPass) ? 1 : 0;
        if (aSp !== bSp) return bSp - aSp;
        if (a.level !== b.level) return b.level - a.level;
        return (b.pop || 0) - (a.pop || 0);
      });
      const bldgShortMap = { farm: '農', granary: '倉', irrigation: '水', housing: '居', market: '市', posthouse: '驛', defense: '戍', barracks: '兵', armory: '庫', academy: '學', embassy: '賓', temple: '廟' };
      for (const c of cities) {
        const meta = c.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(c.level)];
        const inBattle = !!state.battles[c.id];
        const isCap = c.id === capId;
        const canUp = !c.isPass && !c.task && meta && meta.upReq && (c.pop || 0) >= meta.upReq;
        const ft = c.isFamous ? LGZ.FAMOUS_TYPES[c.famousType || 'agri'] : null;

        const tags = [];
        if (isCap) tags.push(`<span class="city-tag cap">${pNat && pNat.isSuzerain ? '王京' : '國都'}</span>`);
        if (c.isPass) tags.push('<span class="city-tag pass">關隘</span>');
        if (ft) tags.push(`<span class="city-tag fam">名城·${ft.name}</span>`);

        let gov = null;
        if (LGZ.Talents) {
          gov = (state.talents || []).find(t => t.nationId === pid && (
            (t.role === 'governor' && t.roleTargetId === c.id) ||
            (t.role === 'monarch' && LGZ.Talents.getMonarchGovernedCity && LGZ.Talents.getMonarchGovernedCity(state, t)?.id === c.id)
          ));
        }
        let govHtml = '';
        if (gov) {
          const gRoleKey = (gov.role === 'monarch' && pNat && pNat.isSuzerain) ? 'suzerain' : gov.role;
          const gTitle = gov.role === 'monarch' ? '國君親治' : '城主';
          govHtml = `<div class="city-gov-row">${renderPortraitBtn(gov, gRoleKey, pNat ? pNat.color.fill : '#7d7466', 24)}<span><strong>${gTitle}</strong> · ${gov.name}</span></div>`;
        } else {
          govHtml = `<div class="city-gov-row"><span class="city-gov-vacant">城主虛席（待派）</span></div>`;
        }

        const maxSlots = c.isPass ? 0 : (meta.slots || 0);
        const built = c.buildings || [];
        const emptySlots = Math.max(0, maxSlots - built.length);
        const bChips = built.map(b => {
          const ch = bldgShortMap[b.type] || (LGZ.BUILDINGS[b.type]?.name || b.type).slice(0, 1);
          return `<span class="city-bldg-chip">${ch}${b.level || 1}</span>`;
        });
        if (emptySlots > 0) {
          bChips.push(`<span class="city-bldg-chip empty">空位 ${emptySlots}/${maxSlots}</span>`);
        }
        const bldgHtml = bChips.length ? `<div class="city-bldg-row">${bChips.join('')}</div>` : '';

        const lowMorale = typeof c.morale === 'number' && c.morale < 45;
        let taskHtml = '';
        if (c.task) {
          const pct = Math.min(100, Math.round(c.task.elapsed / Math.max(1, c.task.duration) * 100));
          const rem = LGZ.secToDays(c.task.duration - c.task.elapsed);
          const tName = c.task.kind === 'build' ? `興建${LGZ.BUILDINGS[c.task.buildingType].name}`
            : c.task.kind === 'upgrade_bldg' ? `升級${LGZ.BUILDINGS[c.buildings[c.task.slotIdx]?.type]?.name || ''}`
            : c.task.kind === 'promote_pass' ? '築關隘' : '晉升城邑';
          taskHtml = `
            <div class="roster-item-sub"><span style="color:var(--gold);font-weight:600;">${tName}</span><span>${rem}日</span></div>
            <div class="mini-prog"><div class="mini-prog-fill" style="width:${pct}%"></div></div>
          `;
        }
        const el = document.createElement('div');
        el.className = 'roster-item';
        el.innerHTML = `
          <div class="roster-item-top">
            <span style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;"><span>${LGZ.getDisplayName(c)}</span>${tags.join('')}</span>
            <span style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">
              ${canUp ? '<span class="city-tag up">可晉升</span>' : ''}
              ${inBattle ? '<span class="status-chip battle">交戰中</span>' : `<span class="status-chip">${meta.title}</span>`}
            </span>
          </div>
          ${govHtml}
          <div class="roster-item-sub">
            <span>人口 ${Math.floor(c.pop)}/${Eco.getCityPopCap(state, c)} · 存糧 ${Math.floor(c.grain)} · 城防 ${Math.round(c.defenseVal || 0)}</span>
            ${lowMorale ? `<span style="color:var(--cinnabar);font-weight:700;">民心 ${Math.round(c.morale)}</span>` : ''}
          </div>
          ${bldgHtml}
          ${taskHtml}
        `;
        el.addEventListener('click', () => { Sound.click(); closeGovDrawer(); jumpToNodeAndOpen(c.id); });
        list.appendChild(el);
      }
    } else if (tab === 'legions') {
      const legions = state.legions
        .filter(l => l.nationId === pid && !l.disbanded)
        .sort((a, b) => (b.skillPoints || 0) - (a.skillPoints || 0));
      if (!legions.length) {
        list.innerHTML = '<div style="font-size:11.5px;color:var(--ink-muted);padding:12px;text-align:center;">尚無現役軍團</div>';
        return;
      }
      for (const l of legions) {
        const tot = Mil.totalTroops(l.troops);
        const curNode = state.nodes[l.nodeId];
        let stText = '駐紮', stCls = 'ready';
        if (l.exiled) { stText = '潰歸中'; stCls = 'battle'; }
        else if (l.mobilizeRem > 0) { stText = `整訓 ${LGZ.secToDays(l.mobilizeRem)}日`; stCls = ''; }
        else if (state.battles[l.nodeId] && l.targetNodeId === null) { stText = '交戰中'; stCls = 'battle'; }
        else if (l.targetNodeId !== null) {
          const destId = l.path && l.path.length ? l.path[l.path.length - 1] : l.targetNodeId;
          stText = `行軍→${LGZ.getDisplayName(state.nodes[destId])}`; stCls = 'march';
        } else if (curNode && curNode.task && curNode.task.kind === 'reclaim' && curNode.task.byNationId === pid) {
          stText = '開荒中'; stCls = 'reclaim';
        }

        const isSel = (state.selectedLegionIds || []).includes(l.id);
        const gen = LGZ.Talents ? LGZ.Talents.getLegionGeneral(state, l) : null;
        const pNat = state.nations[pid];
        const hasSp = (l.skillPoints || 0) > 0;
        const el = document.createElement('div');
        el.className = 'roster-item';
        if (hasSp) el.style.cssText = 'border-color:rgba(181,128,36,0.72);background:rgba(181,128,36,0.12);';
        else if (isSel) el.style.cssText = 'border-color:var(--gold);background:rgba(181,128,36,0.08);';
        el.innerHTML = `
          <div style="display:flex;gap:8px;align-items:center;">
            ${gen ? renderPortraitBtn(gen, 'general', pNat ? pNat.color.fill : '#a8382e', 34) : ''}
            <div style="flex:1;min-width:0;">
              <div class="roster-item-top">
                <span>${escHtml(l.name)}</span>
                <div style="display:flex;align-items:center;gap:6px;">
                  ${hasSp ? `<button class="preset-btn active" data-pick-sp="${l.id}" style="flex:0 0 auto;padding:2px 8px;border-color:rgba(181,128,36,0.75);color:#7a5210;background:rgba(255,244,210,0.95);">選擇技藝 (+${l.skillPoints})</button>` : ''}
                  <span class="status-chip ${stCls}">${stText}</span>
                </div>
              </div>
              <div class="roster-item-sub">
                <span>${gen ? `${gen.name} · ` : ''}${Math.round(l.maxTroops / 250)} 營（${tot}/${l.maxTroops}）· 戰力 ${Mil.getLegionCombatPower(state, l)}</span>
                <span>${curNode ? LGZ.getDisplayName(curNode) : ''}</span>
              </div>
            </div>
          </div>
        `;
        const spBtn = el.querySelector('[data-pick-sp]');
        if (spBtn) {
          spBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            Sound.chime();
            closeGovDrawer();
            openLegionLevelupModal(l.id);
          });
        }
        el.addEventListener('click', (e) => {
          Sound.click();
          closeGovDrawer();
          selectLegion(l.id, !e.shiftKey, !e.shiftKey, e.shiftKey);
        });
        list.appendChild(el);
      }
    } else if (tab === 'talents' && LGZ.Talents) {
      const pNat = state.nations[pid];
      const courtList = LGZ.Talents.getCourtTalents(state, pid);
      const idleVis = LGZ.Talents.getVisibleIdleTalents(state, pid);
      const monLbl = (pNat && LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, pNat) : '國君';
      const roleNames = { monarch: monLbl, retainer: '門客', governor: '城主', envoy: '使節', general: '主將', idle: '在野' };
      const subTab = state.talentSubTab === 'wild' ? 'wild' : 'court';
      const promCost = LGZ.COMMONER_PROMOTE_COST || 18;

      const tabsEl = document.createElement('div');
      tabsEl.className = 'tal-subtabs';
      tabsEl.innerHTML = `
        <button class="tal-subtab-btn ${subTab === 'court' ? 'active' : ''}" data-tsub="court">在朝（${courtList.length}）</button>
        <button class="tal-subtab-btn ${subTab === 'wild' ? 'active' : ''}" data-tsub="wild">在野（${idleVis.length}）</button>
      `;
      tabsEl.querySelectorAll('[data-tsub]').forEach(b => {
        b.addEventListener('click', () => {
          Sound.click();
          state.talentSubTab = b.dataset.tsub;
          renderRoster('talents');
        });
      });
      list.appendChild(tabsEl);

      if (subTab === 'court') {
        if (!courtList.length) {
          const emp = document.createElement('div');
          emp.style.cssText = 'font-size:11.5px;color:var(--ink-muted);padding:10px 6px;text-align:center;';
          emp.textContent = '目前朝中尚無群臣';
          list.appendChild(emp);
        } else {
          for (const t of courtList) {
            const nd = state.nodes[t.nodeId];
            const sal = LGZ.Talents.getTalentSalary(t);
            const ageTier = LGZ.Talents.getAgeTier ? LGZ.Talents.getAgeTier(state, t) : { label: '壯年' };
            const renThr = LGZ.Talents.getRenownThreshold ? LGZ.Talents.getRenownThreshold(t) : 55;
            const monGovCity = t.role === 'monarch' && LGZ.Talents.getMonarchGovernedCity ? LGZ.Talents.getMonarchGovernedCity(state, t) : null;
            const monCmdLeg = t.role === 'monarch' && LGZ.Talents.getMonarchCommandLegion ? LGZ.Talents.getMonarchCommandLegion(state, t) : null;
            const isMonGov = !!monGovCity;
            const isMonGen = !!monCmdLeg;
            const roleKey = (t.role === 'monarch' && pNat && pNat.isSuzerain) ? 'suzerain' : t.role;

            let rightTopHtml = '';
            let metaParts = [ageTier.label];
            if (t.role === 'monarch') {
              const badges = [`<span class="status-chip ready">${monLbl}</span>`];
              if (monGovCity) badges.push(`<span class="status-chip ready">${LGZ.getDisplayName(monGovCity)}城主</span>`);
              if (monCmdLeg) badges.push(`<span class="status-chip ready">親率${escHtml(monCmdLeg.name)}</span>`);
              rightTopHtml = badges.join('');
            } else {
              let roleLabel = roleNames[t.role] || '';
              if (t.role === 'governor') {
                const gNd = t.roleTargetId !== null ? state.nodes[t.roleTargetId] : nd;
                roleLabel = gNd ? `${LGZ.getDisplayName(gNd)}城主` : '城主';
              } else if (t.role === 'general') {
                const gLeg = state.legions.find(l => !l.disbanded && (l.id === t.roleTargetId || l.generalId === t.id));
                roleLabel = gLeg ? `${escHtml(gLeg.name)}主將` : '主將';
              } else if (t.role === 'envoy') {
                const ev = (state.envoys || []).find(e => e.nationId === pid && (e.talentId === t.id || e.personId === t.roleTargetId));
                if (ev && ev.state === 'stationed' && state.nations[ev.targetNationId]) {
                  roleLabel = `駐${state.nations[ev.targetNationId].name}使節`;
                } else if (ev) {
                  roleLabel = '出使途中';
                } else {
                  roleLabel = '待命使節';
                }
              } else if (t.role === 'retainer') {
                roleLabel = '在朝門客';
              }
              rightTopHtml = `<span class="status-chip ${t.role === 'retainer' ? '' : 'ready'}">${roleLabel}</span>${renderMoodBadge(t)}`;
              if (sal > 0) metaParts.push(`${sal}金/月`);
              const renMeta = getRenownTierMeta(t, renThr);
              metaParts.push(`<span class="tal-renown-tier${renMeta.ready ? ' is-ready' : ''}" data-tname="${renMeta.label}" data-tcat="名望" data-tdesc="${renMeta.title}" data-tstate="名望達門檻後於歲末大朝論功封賞">${renMeta.label}</span>`);
            }

            const el = document.createElement('div');
            el.className = 'roster-item';
            el.innerHTML = `
              <div class="tal-card-row">
                ${renderPortraitBtn(t, roleKey, pNat.color.fill, 36)}
                <div class="tal-card-body">
                  <div class="tal-card-head">
                    <div class="tal-name-line">${renderRankBadge(t, pNat)}<span>${t.name}</span></div>
                    <div class="tal-right-top">${rightTopHtml}</div>
                  </div>
                  <div class="tal-meta-line">${metaParts.join(' · ')}</div>
                  ${renderTraitPills(t.traits, t.role, isMonGov, t.hobby, isMonGen)}
                </div>
              </div>
            `;
            el.addEventListener('click', () => { Sound.click(); openBioModal(t.id); });
            list.appendChild(el);
          }
        }

        const retCnt = courtList.filter(t => t.role === 'retainer').length;
        const bar = document.createElement('div');
        bar.className = 'tal-action-bar';
        bar.style.marginTop = '8px';
        bar.style.marginBottom = '0';
        bar.innerHTML = `
          <span>門客待命 <strong>${retCnt}</strong> 人</span>
          <button class="act-btn promote-btn" id="btn-tal-promote"><span class="pb-main">寒門拔擢</span><span class="pb-cost">${promCost} 金</span></button>
        `;
        bar.querySelector('#btn-tal-promote').addEventListener('click', () => {
          Sound.chime();
          LGZ.Talents.promoteCommoner(state, pid, pushEvent);
          updateTopBar();
          renderRoster('talents');
        });
        list.appendChild(bar);
      } else {
        if (!idleVis.length) {
          const emp = document.createElement('div');
          emp.style.cssText = 'font-size:11.5px;color:var(--ink-muted);padding:12px 8px;text-align:center;line-height:1.6;';
          emp.textContent = '目前境內無在野賢士。興建學宮可吸引列國賢士遊學前來，亦可於「在朝」頁寒門破格拔擢。';
          list.appendChild(emp);
        } else {
          for (const t of idleVis) {
            const nd = state.nodes[t.nodeId];
            const cost = LGZ.Talents.getRecruitCost(t);
            const hasDiscount = (t.idleYears || 0) >= 3;
            const ageTier = LGZ.Talents.getAgeTier ? LGZ.Talents.getAgeTier(state, t) : { label: '壯年' };
            const ageStr = ageTier.label;
            const willDeficit = (pNat.gold || 0) - cost < 0;
            const locTxt = nd ? `${LGZ.getDisplayName(nd)}${nd.level < 0 ? '（荒地）' : ''}` : '境內';
            const el = document.createElement('div');
            el.className = 'roster-item';
            el.innerHTML = `
              <div class="tal-card-row">
                ${renderPortraitBtn(t, 'idle', '#7d7466', 36)}
                <div class="tal-card-body">
                  <div class="tal-card-head">
                    <div class="tal-left-col">
                      <div class="tal-name-line"><span>${t.name}</span>${hasDiscount ? '<span class="ctx-badge" style="background:rgba(47,125,91,0.16);color:#1d593e;margin-left:4px;">折價</span>' : ''}</div>
                      <div class="tal-meta-line">${ageStr} · ${locTxt}</div>
                    </div>
                    <div class="tal-right-col">
                      <div class="tal-right-top">
                        ${renderRankBadge(t, null)}
                        <button class="act-btn primary" data-recruit="1" style="flex:0 0 auto;padding:3px 8px;font-size:11px;min-width:66px;">延攬 ${cost}金</button>
                      </div>
                      ${willDeficit ? '<div class="tal-right-sub"><strong style="color:var(--cinnabar);">延攬後將赤字</strong></div>' : ''}
                    </div>
                  </div>
                  ${renderTraitPills(t.traits, 'idle', false, t.hobby)}
                </div>
              </div>
            `;
            el.querySelector('[data-recruit="1"]').addEventListener('click', (e) => {
              e.stopPropagation();
              Sound.chime();
              LGZ.Talents.recruitWildTalent(state, pid, t.id, pushEvent);
              updateTopBar();
              renderRoster('talents');
            });
            el.addEventListener('click', () => { Sound.click(); openBioModal(t.id); });
            list.appendChild(el);
          }
          const hintBar = document.createElement('div');
          hintBar.className = 'tal-action-bar';
          hintBar.style.marginTop = '8px';
          hintBar.style.marginBottom = '0';
          hintBar.innerHTML = `<span>境內城邑與駐軍荒地之在野賢士 · 付費一鍵延攬入朝</span>`;
          list.appendChild(hintBar);
        }
      }
    }
  }

  /* ==================== BOTTOM-CENTER FLOATING COMMAND PILL ==================== */
  function getSelectedPlayerLegions() {
    const ids = state.selectedLegionIds || [];
    const valid = ids
      .map(id => state.legions.find(x => x.id === id && !x.disbanded && x.nationId === state.playerNationId))
      .filter(Boolean);
    if (valid.length !== ids.length) state.selectedLegionIds = valid.map(x => x.id);
    return valid;
  }

  function updateCommandPill() {
    const pill = document.getElementById('march-mode-pill');
    if (!pill) return;
    const sel = getSelectedPlayerLegions();
    if (!state.marchMode || !sel.length) {
      state.marchMode = false;
      pill.classList.add('hidden');
      return;
    }
    const label = sel.length === 1 ? `${sel[0].name}出征` : `${sel.length} 軍聯軍出征`;
    pill.innerHTML = `
      <span>請點擊目標據點（${label}）</span>
      <button class="preset-btn" id="btn-march-cancel" style="flex:0 0 auto;padding:3px 9px;">取消</button>
    `;
    pill.classList.remove('hidden');
    const cBtn = document.getElementById('btn-march-cancel');
    if (cBtn) cBtn.addEventListener('click', () => {
      Sound.click();
      state.marchMode = false;
      updateCommandPill();
    });
  }

  function selectLegion(legionId, panToIt, openPop, toggleMulti) {
    const l = state.legions.find(x => x.id === legionId && !x.disbanded);
    if (!l) return;
    if (toggleMulti) {
      const idx = state.selectedLegionIds.indexOf(l.id);
      if (idx >= 0) state.selectedLegionIds.splice(idx, 1);
      else state.selectedLegionIds.push(l.id);
      hidePopover();
      updateCommandPill();
      renderRoster();
      return;
    }
    state.selectedLegionIds = [l.id];
    let wx, wy;
    if (l.targetNodeId !== null && l.edgeIdx >= 0) {
      const p = Ter.samplePolyline(state.edges[l.edgeIdx].pts, l.marchT);
      wx = p.x; wy = p.y;
    } else {
      const n = state.nodes[l.nodeId];
      wx = n.x; wy = n.y;
    }
    const shouldOpen = openPop !== false;
    if (panToIt) {
      panToWorld(wx, wy);
      if (shouldOpen) {
        const wrap = document.getElementById('map-wrap');
        openPopover({ kind: 'legion', id: l.id, sx: wrap.clientWidth * 0.5 + 36, sy: wrap.clientHeight * 0.5 - 40 });
      }
    } else if (shouldOpen) {
      const sp = worldToScreen(wx, wy);
      openPopover({ kind: 'legion', id: l.id, sx: sp.x + 28, sy: sp.y - 30 });
    } else {
      hidePopover();
    }
    updateCommandPill();
    renderRoster();
  }

  /* ==================== CONTEXTUAL FLOATING POPOVER ==================== */
  function hidePopover() {
    state.ctxPopover = null;
    document.getElementById('ctx-popover').classList.add('hidden');
    hideHoverDetail();
  }

  function hideHoverDetail() {
    document.getElementById('ctx-hover-detail').classList.add('hidden');
  }

  function showHoverDetail(anchorEl, title, body, meta) {
    if (!_isHoverCapable()) return;
    const hd = document.getElementById('ctx-hover-detail');
    const pop = document.getElementById('ctx-popover');
    const wrap = document.getElementById('map-wrap');
    hd.innerHTML = `<div class="hd-title">${title}</div><div>${body}</div>${meta ? `<div class="hd-meta">${meta}</div>` : ''}`;
    hd.classList.remove('hidden');

    const popRect = pop.getBoundingClientRect();
    const elRect = anchorEl.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const hdW = 224;
    let left = popRect.right - wrapRect.left + 8;
    if (left + hdW > wrapRect.width - 12) left = popRect.left - wrapRect.left - hdW - 8;
    let top = elRect.top - wrapRect.top;
    top = Math.max(60, Math.min(wrapRect.height - 130, top));
    hd.style.left = left + 'px';
    hd.style.top = top + 'px';
  }

  function getPopoverWorldPos(spec) {
    if (!spec) return null;
    if (spec.kind === 'legion') {
      const l = state.legions.find(x => x.id === spec.id && !x.disbanded);
      if (!l) return null;
      if (l.targetNodeId !== null && l.edgeIdx >= 0 && state.edges[l.edgeIdx]) {
        return Ter.samplePolyline(state.edges[l.edgeIdx].pts, l.marchT);
      }
      const n = state.nodes[l.nodeId];
      return n ? { x: n.x, y: n.y } : null;
    }
    const n = state.nodes[spec.id];
    return n ? { x: n.x, y: n.y } : null;
  }

  function positionPopover(sx, sy) {
    const pop = document.getElementById('ctx-popover');
    const wrap = document.getElementById('map-wrap');
    const shell = document.getElementById('game-shell');
    const hudTop = shell ? (parseFloat(getComputedStyle(shell).getPropertyValue('--hud-top-offset')) || 58) : 58;
    const minTop = Math.max(58, Math.ceil(hudTop));
    const marginX = wrap.clientWidth <= 420 ? 10 : 14;
    const pw = pop.offsetWidth || Math.min(332, Math.max(220, wrap.clientWidth - marginX * 2));
    const ph = Math.min(Math.max(180, wrap.clientHeight - minTop - 20), pop.offsetHeight || 360);
    let left = sx + 22;
    if (left + pw > wrap.clientWidth - marginX) left = sx - pw - 22;
    left = Math.max(marginX, Math.min(Math.max(marginX, wrap.clientWidth - pw - marginX), left));
    let top = sy - 36;
    top = Math.max(minTop, Math.min(Math.max(minTop, wrap.clientHeight - ph - 16), top));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function syncPopoverPosition() {
    if (!state.ctxPopover) return;
    const pop = document.getElementById('ctx-popover');
    if (pop.classList.contains('hidden')) return;
    const wp = getPopoverWorldPos(state.ctxPopover);
    if (!wp) return;
    const sp = worldToScreen(wp.x, wp.y);
    positionPopover(sp.x, sp.y);
  }

  function closeOtherMobilePanels(except) {
    if (window.innerWidth > 768) return;
    if (except !== 'gov') closeGovDrawer();
    if (except !== 'ctx') hidePopover();
    if (except !== 'history' && state.historyOpen) {
      state.historyOpen = false;
      const hp = document.getElementById('event-history-panel');
      if (hp) hp.classList.add('hidden');
    }
    if (except !== 'music') {
      const mp = document.getElementById('music-popover');
      if (mp) mp.classList.add('hidden');
    }
    if (except !== 'lens') {
      const lp = document.getElementById('lens-popover');
      const lb = document.getElementById('btn-lens-toggle');
      if (lp) lp.classList.add('hidden');
      if (lb) lb.classList.remove('open');
    }
    if (except !== 'topbar') hideTopbarHover(true);
  }

  function openPopover(spec) {
    closeOtherMobilePanels('ctx');
    state.ctxPopover = spec;
    renderPopover();
    const pop = document.getElementById('ctx-popover');
    pop.classList.remove('hidden');
    positionPopover(spec.sx, spec.sy);
  }

  function renderPopover() {
    const spec = state.ctxPopover;
    if (!spec) return;
    hideHoverDetail();
    const pop = document.getElementById('ctx-popover');
    pop.innerHTML = '';

    if (spec.kind === 'node') {
      const _n = state.nodes[spec.id];
      if (_n) { spec._ownerId = _n.ownerId; spec._level = _n.level; }
      renderNodePopover(pop, spec);
    } else if (spec.kind === 'legion') {
      const _l = state.legions.find(x => x.id === spec.id && !x.disbanded);
      if (_l) spec._legSig = `${_l.nodeId}:${_l.targetNodeId}:${_l.mobilizeRem > 0 ? 1 : 0}:${_l.exiled ? 1 : 0}:${state.battles[_l.nodeId] ? 1 : 0}`;
      renderLegionPopover(pop, spec);
    } else if (spec.kind === 'battle') renderBattlePopover(pop, spec);
    else if (spec.kind === 'garrison_pick') renderGarrisonPickPopover(pop, spec);
    else if (spec.kind === 'recruit') renderRecruitPopover(pop, spec);
  }

  function renderNodePopover(pop, spec) {
    const n = state.nodes[spec.id];
    if (!n) { hidePopover(); return; }
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    const isMine = n.ownerId === pid;
    const ownerName = n.ownerId >= 0 ? state.nations[n.ownerId].name : (n.ownerId === -2 ? '地方城邑' : '無主荒野');
    const meta = n.isPass ? LGZ.LEVEL_META.pass : LGZ.LEVEL_META[String(n.level)];

    // Header
    const head = document.createElement('div');
    head.className = 'ctx-head';
    head.innerHTML = `
      <div class="ctx-title-wrap">
        <div class="ctx-title-row">
          <span class="ctx-title">${LGZ.getDisplayName(n)}</span>
          <span class="ctx-badge">${meta.title} · ${ownerName}</span>
        </div>
        <div style="font-size:10.5px;color:var(--ink-muted);">${n.biomeName}${n.isRiverside ? ' · 臨河' : ''}${n.isCoastal ? ' · 臨海' : ''}${n.isMountainGap ? ' · 隘口' : ''}</div>
      </div>
      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
        ${(() => { const hl = state.legions.filter(l => !l.disbanded && l.nationId === pid && l.nodeId === n.id && l.targetNodeId === null); return hl.length > 0 ? `<button class="city-garrison-pill" id="btn-city-garrison" style="display:inline-flex;align-items:center;gap:3px;"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l9.5-9.5M10 3h3v3M13 13L3.5 3.5M6 3H3v3"/></svg>${hl.length} 軍</button>` : ''; })()}
        ${(isMine && n.level > 0) ? `<button class="auto-gov-btn ${n.autoGov ? 'active' : ''}" id="btn-city-autogov" data-act-title="單城代政" data-act-body="國庫保留 ≥250 金時，自動升級既有建築與已定型城邑（不亂佔空位，也不擅自決定一級城轉關隘）。" data-act-meta="目前：${n.autoGov ? '已開啟' : '已關閉'}">代政:${n.autoGov ? '開' : '關'}</button>` : ''}
        <button class="ctx-close" id="pop-close">×</button>
      </div>
    `;
    pop.appendChild(head);
    head.querySelector('#pop-close').addEventListener('click', hidePopover);
    const garBtn = head.querySelector('#btn-city-garrison');
    if (garBtn) {
      garBtn.addEventListener('click', () => {
        Sound.click();
        const hl = state.legions.filter(l => !l.disbanded && l.nationId === pid && l.nodeId === n.id && l.targetNodeId === null);
        if (!hl.length) return;
        state.selectedLegionIds = hl.map(x => x.id);
        updateCommandPill();
        openPopover({ kind: 'legion', id: hl[0].id, groupIds: hl.map(x => x.id), sx: spec.sx, sy: spec.sy });
      });
    }
    const agBtn = head.querySelector('#btn-city-autogov');
    if (agBtn) {
      agBtn.addEventListener('click', () => {
        Sound.click();
        n.autoGov = !n.autoGov;
        syncAutoGovButton();
        renderPopover();
      });
    }

    // Pending Capture Decision (3-Way: Peaceful Occupy / Sack & Occupy / Raze)
    if (isMine && n.pendingRaze && n.level > 0) {
      const sp = Mil.getSackPreview ? Mil.getSackPreview(n) : { gold: 100, grain: 80, popLoss: 100 };
      const box = document.createElement('div');
      box.style.cssText = 'background:var(--cinnabar-soft);border:1px solid rgba(168,56,46,0.35);border-radius:10px;padding:8px 10px;';
      box.innerHTML = `
        <div style="font-size:11.5px;font-weight:700;color:#8c231a;margin-bottom:6px;">破城處置待決</div>
        <div class="ctx-btn-row">
          <button class="act-btn" id="btn-keep-city" data-act-title="和平佔領" data-act-body="保全城中百姓與既有設施，安撫地方民生。" data-act-meta="聲譽 +2">和平佔領</button>
          <button class="act-btn" id="btn-sack-city" data-act-title="劫掠後佔領" data-act-body="搜刮約 +${sp.gold} 金、+${sp.grain} 糧（優先補給攻城軍團），人口折損約 ${sp.popLoss}，部分建築降級。" data-act-meta="聲譽 -4 · 天下禮法 -1">劫掠佔領</button>
          <button class="act-btn primary" id="btn-raze-city" data-act-title="屠城歸零" data-act-body="焚毀全城設施與名城奇觀，令城池退回無主荒野，當地官員殉難。" data-act-meta="聲譽 -10 · 天下禮法 -3">屠城歸零</button>
        </div>
      `;
      pop.appendChild(box);
      box.querySelector('#btn-keep-city').addEventListener('click', () => {
        Sound.chime(); n.pendingRaze = false;
        Dip.adjustReputation(state, pid, 2);
        pushEvent({ title: `已和平佔領${LGZ.getDisplayName(n)}`, severity: 'important', nodeId: n.id, nationId: pid });
        renderPopover();
        if (LGZ.Talents && !LGZ.Talents.getCityGovernor(state, n.id)) openTalentPicker('governor', n.id);
      });
      box.querySelector('#btn-sack-city').addEventListener('click', () => {
        Sound.gong(); Mil.sackCity(state, n, pid, pushEvent); renderPopover(); updateTopBar();
        if (LGZ.Talents && !LGZ.Talents.getCityGovernor(state, n.id)) openTalentPicker('governor', n.id);
      });
      box.querySelector('#btn-raze-city').addEventListener('click', () => {
        Sound.gong(); Mil.razeCity(state, n, pushEvent); renderPopover(); updateTopBar();
      });
    }

    // Wilderness Popover
    if (n.level < 0) {
      const guard = state.legions.find(l => !l.disbanded && l.nationId === pid && l.nodeId === n.id && l.targetNodeId === null && l.mobilizeRem <= 0);
      const info = document.createElement('div');
      info.style.cssText = 'font-size:11.5px;color:var(--ink-secondary);line-height:1.55;';
      const stepsLeft = meta.stepsLeft || Math.abs(n.level);
      const stepHint = stepsLeft === 1
        ? '本次拓荒完成後即可就地築邑，納為國土。'
        : `距離築邑尚須連續拓荒 <strong>${stepsLeft} 階</strong>（每階遞進一級地貌）。`;
      const phaseLbl = stepsLeft === 3 ? '披荊拓荒 · 1/3 階' : (stepsLeft === 2 ? '闢地拓荒 · 2/3 階' : '拓荒築邑 · 最終階');
      const rFt = n.isFamousRuin ? LGZ.FAMOUS_TYPES[n.famousType || 'agri'] : null;
      const ruinHint = rFt ? `<div style="color:#7a5210;font-weight:700;margin-bottom:3px;">〔名邑〕${rFt.name}遺址：築邑後啟用（${rFt.shortDesc}）</div>` : '';
      info.innerHTML = ruinHint
        + `<div style="margin-bottom:3px;">地勢荒蕪度：<strong>${meta.title}</strong>。${stepHint}</div>`
        + (n.task && n.task.kind === 'reclaim'
          ? `拓荒進行中：剩餘 <strong data-live="wild-rem">${LGZ.secToDays(n.task.duration - n.task.elapsed)} 日</strong>${guard ? '' : '（軍團離去，已暫停）'}`
          : `本階耗資 <strong>${meta.clearCost} 金</strong>、工期 <strong>${LGZ.secToDays(meta.clearTime)} 日</strong>，須有友軍駐紮紮營。`);
      pop.appendChild(info);

      const foreignPaused = n.task && n.task.kind === 'reclaim' && n.task.byNationId !== pid &&
        !state.legions.some(l => !l.disbanded && l.nationId === n.task.byNationId && l.nodeId === n.id && l.targetNodeId === null);
      if (!n.task || (foreignPaused && guard)) {
        const btn = document.createElement('button');
        btn.className = 'act-btn primary';
        const remDays = foreignPaused ? LGZ.secToDays(Math.max(1, n.task.duration - n.task.elapsed)) : LGZ.secToDays(meta.clearTime);
        btn.textContent = guard
          ? (foreignPaused ? `接管拓荒（免費 · 續餘 ${remDays} 日）` : `${phaseLbl}（${meta.clearCost}金 · ${LGZ.secToDays(meta.clearTime)}日）`)
          : '須先派遣軍團駐紮此地';
        btn.disabled = !guard || (!foreignPaused && nat.gold < meta.clearCost);
        btn.addEventListener('click', () => {
          Sound.chime();
          if (foreignPaused && n.task) {
            n.task.byNationId = pid;
            pushEvent({ title: `我軍免費接管${n.baseName}既有開荒工程`, severity: 'important', nodeId: n.id, nationId: pid });
          } else {
            nat.gold -= meta.clearCost;
            n.task = { kind: 'reclaim', byNationId: pid, elapsed: 0, duration: meta.clearTime };
            pushEvent({ title: `${n.baseName}開始開荒拓地`, severity: 'important', nodeId: n.id, nationId: pid });
          }
          renderPopover(); updateTopBar();
        });
        pop.appendChild(btn);
      }
      if (guard && LGZ.Talents) {
        const wildTals = LGZ.Talents.getNodeIdleTalents(state, n.id);
        if (wildTals.length) {
          const wHint = document.createElement('div');
          wHint.style.cssText = 'font-size:11px;color:var(--jade);font-weight:600;';
          wHint.textContent = `● 發現當地在野隱士 ${wildTals.length} 人（紮營期間可至「士 → 在野」延攬入朝）`;
          pop.appendChild(wHint);
        }
      }
      return;
    }

    // Stats Row for City
    const localCap = Eco.getLocalGrainCap(n, state);
    // Famous City & Capital Seat non-slot trait badges
    const ownerNat = n.ownerId >= 0 ? state.nations[n.ownerId] : null;
    const isSuzJing = !!(ownerNat && ownerNat.isSuzerain && n.royalSeat === 'jing');
    const isSuzJi = !!(ownerNat && ownerNat.isSuzerain && n.royalSeat === 'ji');
    const isPlayerCap = !!(ownerNat && ownerNat.capitalId === n.id);
    if (!isMine && (n.isFamous || isSuzJing || isSuzJi || isPlayerCap)) {
      const fRow = document.createElement('div');
      fRow.className = 'famous-row';
      if (n.isFamous) {
        const ft = LGZ.FAMOUS_TYPES[n.famousType || 'agri'];
        const fb = document.createElement('span');
        fb.className = 'famous-badge';
        fb.textContent = `名邑 · ${ft.name}（${ft.tag}）`;
        fb.addEventListener('mouseenter', () => {
          showHoverDetail(fb, `${ft.name}（不佔格）`, `${ft.shortDesc}。隨城池歸屬，若遭屠城將永久焚毀。`, '不可升級或拆除');
        });
        fb.addEventListener('mouseleave', hideHoverDetail);
        fRow.appendChild(fb);
      }
      if (isSuzJing || isSuzJi || isPlayerCap) {
        const cb = document.createElement('span');
        cb.className = 'famous-badge cap';
        if (isSuzJing) {
          cb.textContent = '王京中樞';
          cb.addEventListener('mouseenter', () => {
            showHoverDetail(cb, '王京中樞（天子正都）', '該城享都城加成（糧產/金錢/人口成長 +20%、人口上限 +15%）。若遭攻陷，天下禮法劇降 -20 且「京」之名號永久消逝。', '天子正都');
          });
        } else if (isSuzJi) {
          cb.textContent = '王畿陪都';
          cb.addEventListener('mouseenter', () => {
            showHoverDetail(cb, '王畿陪都（天子陪京）', '該城享都城加成（糧產/金錢/人口成長 +20%、人口上限 +15%）。若遭攻陷，天下禮法劇降 -15 且「畿」之名號永久消逝。', '天子陪都');
          });
        } else {
          cb.textContent = '國都中樞';
          cb.addEventListener('mouseenter', () => {
            showHoverDetail(cb, '國都中樞（隨朝廷遷徙）', '該城糧產 +20%、金錢 +20%、人口上限 +15%、人口成長 +20%。舊都失陷時將自動遷往人口最多之城邑。', '都城專屬');
          });
        }
        cb.addEventListener('mouseleave', hideHoverDetail);
        fRow.appendChild(cb);
      }
      pop.appendChild(fRow);
    }

    const stats = document.createElement('div');
    stats.className = 'ctx-stats-row';
    stats.innerHTML = `
      <div class="ctx-stat-box"><div class="k">人口</div><div class="v" data-live="node-pop">${Math.floor(n.pop)}/${Eco.getCityPopCap(state, n)}</div></div>
      <div class="ctx-stat-box"><div class="k">城糧</div><div class="v" data-live="node-grain">${Math.floor(n.grain)}/${Eco.getLocalGrainCap(n, state)}</div></div>
      <div class="ctx-stat-box"><div class="k">城防</div><div class="v" data-live="node-def">${Math.round(n.defenseVal)}</div></div>
    `;
    pop.appendChild(stats);
    if (isMine && n.level > 0) {
      const cy = Eco.getCityYields(state, n);
      const yBar = document.createElement('div');
      yBar.style.cssText = 'font-size:10.5px;font-family:var(--mono);color:var(--ink-secondary);display:flex;justify-content:space-between;background:rgba(255,255,255,0.48);padding:4px 8px;border-radius:7px;';
      const netCls = cy.grainPerMonth >= 0 ? 'var(--jade)' : 'var(--cinnabar)';
      yBar.innerHTML = `<span>產糧 +${cy.grossGrainPerMonth} · 民食 -${cy.civGrainPerMonth} · <strong style="color:${netCls};">淨 ${cy.grainPerMonth >= 0 ? '+' : ''}${cy.grainPerMonth}/月</strong></span><span>賦稅 +${cy.goldPerMonth}金</span>`;
      pop.appendChild(yBar);
    }

    // City Governor Strip & Local Idle Talents (for owned cities)
    if (isMine && LGZ.Talents) {
      const gov = LGZ.Talents.getCityGovernor(state, n.id);
      const isCapMon = gov && gov.role === 'monarch';
      const gStrip = document.createElement('div');
      gStrip.className = 'talent-strip';
      if (gov) {
        const sal = LGZ.Talents.getTalentSalary(gov);
        const homeNd = gov.homeNodeId !== undefined ? state.nodes[gov.homeNodeId] : null;
        const homeNm = homeNd ? LGZ.getDisplayName(homeNd) : '原籍';
        const monTitle = (isCapMon && LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, nat) : '國君';
        const cUp = isCapMon && Eco.getCourtUpkeep ? Eco.getCourtUpkeep(state, pid) : null;
        const salDesc = isCapMon
          ? `公室${cUp && cUp.tier ? cUp.tier.name : '男爵'}（-${cUp ? cUp.goldPerMonth : 0}金 / -${cUp ? cUp.grainPerMonth : 0}糧/月）`
          : `俸祿 ${sal} 金/月`;
        gStrip.innerHTML = `
          ${renderPortraitBtn(gov, isCapMon ? 'monarch' : 'governor', nat.color.fill, 38)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <strong style="font-size:12px;">${isCapMon ? `${monTitle}親政 · ` : '城主 · '}${gov.name}</strong>
              <button class="preset-btn" style="flex:0 0 auto;padding:2px 7px;" id="btn-swap-gov" data-act-title="撤換城主" data-act-body="${isCapMon ? '國君將卸下本城兼職、專理朝政，改派在朝門客接管本城。' : `原城主 ${gov.name} 卸任後將退回都城成為在朝門客。`}" data-act-meta="新任城主將立即赴任">撤換</button>
            </div>
            <div style="font-size:10px;color:var(--ink-muted);">${salDesc}</div>
            ${renderTraitPills(gov.traits, isCapMon ? 'monarch' : 'governor', isCapMon, gov.hobby, isCapMon && !!(LGZ.Talents.getMonarchCommandLegion && LGZ.Talents.getMonarchCommandLegion(state, gov)))}
          </div>
        `;
      } else {
        gStrip.innerHTML = `<div class="talent-strip-main"><span style="font-size:11.5px;color:var(--cinnabar);font-weight:600;">城主懸缺</span></div><button class="preset-btn active" style="flex:0 0 auto;padding:3px 9px;" id="btn-swap-gov">任命城主</button>`;
      }
      pop.appendChild(gStrip);
      const swBtn = gStrip.querySelector('#btn-swap-gov');
      if (swBtn) swBtn.addEventListener('click', () => { Sound.click(); openTalentPicker('governor', n.id); });

      // Idle talents stay tucked inside the Talent Picker & Roster to keep the City Popover uncluttered
    }

    // City-level Promotion Progress + Build Queue (individual build/upgrade progress is shown directly on tiles!)
    const fmtTaskLbl = (tk) => tk.kind === 'build' ? `興建 ${LGZ.BUILDINGS[tk.buildingType].name}`
      : tk.kind === 'upgrade_bldg' ? `升級 ${LGZ.BUILDINGS[tk.buildingType || n.buildings[tk.slotIdx]?.type]?.name || ''}`
      : tk.kind === 'promote_pass' ? '築為關隘' : '晉升城邑';

    const hasActiveCityTask = n.task && n.task.kind !== 'reclaim';
    if (hasActiveCityTask || (isMine && n.queue && n.queue.length)) {
      const tb = document.createElement('div');
      if (hasActiveCityTask) {
        const pct = Math.min(100, Math.round(n.task.elapsed / Math.max(1, n.task.duration) * 100));
        const rem = LGZ.secToDays(n.task.duration - n.task.elapsed);
        tb.innerHTML = `
          <div class="ctx-sec-lbl">
            <span>${fmtTaskLbl(n.task)}</span>
            <span style="display:inline-flex;align-items:center;gap:6px;">
              <span data-live="task-rem" style="font-family:var(--mono);color:var(--gold);">${rem} 日</span>
              ${isMine ? '<button class="queue-cancel" id="btn-cancel-active-task" title="取消進行中工程（全額退還金、糧與民夫）">×</button>' : ''}
            </span>
          </div>
          <div class="mini-prog"><div class="mini-prog-fill" data-live="task-bar" style="width:${pct}%"></div></div>
        `;
        const cancelActBtn = tb.querySelector('#btn-cancel-active-task');
        if (cancelActBtn) {
          cancelActBtn.addEventListener('click', () => {
            Sound.click();
            Eco.cancelActiveTask(state, n, pid, pushEvent);
            renderPopover(); updateTopBar(); renderRoster();
          });
        }
      }
      if (isMine && n.queue && n.queue.length) {
        const qs = document.createElement('div');
        qs.className = 'queue-strip';
        n.queue.forEach((qt, qi) => {
          const qiEl = document.createElement('div');
          qiEl.className = 'queue-item';
          qiEl.innerHTML = `<span>排隊 ${qi + 1}：${fmtTaskLbl(qt)}</span><button class="queue-cancel" title="取消並全額退金">×</button>`;
          qiEl.querySelector('.queue-cancel').addEventListener('click', () => {
            Sound.click(); Eco.cancelQueuedTask(state, n, pid, qi); renderPopover(); updateTopBar();
          });
          qs.appendChild(qiEl);
        });
        tb.appendChild(qs);
      }
      pop.appendChild(tb);
    }

    // Non-owned city view (AI Nations & Gray Minor City-States)
    if (!isMine) {
      if (LGZ.Talents && (n.ownerId >= 0 || n.ownerId === -2)) {
        const gov = LGZ.Talents.getCityGovernor(state, n.id);
        if (gov) {
          const oColor = n.ownerId >= 0 && state.nations[n.ownerId] ? state.nations[n.ownerId].color.fill : '#6e7075';
          const isCapMon = gov.role === 'monarch';
          const gStrip = document.createElement('div');
          gStrip.className = 'talent-strip';
          gStrip.innerHTML = `
            ${renderPortraitBtn(gov, isCapMon ? 'monarch' : 'governor', oColor, 38)}
            <div class="talent-strip-main">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <strong style="font-size:12px;">${isCapMon ? ((n.ownerId >= 0 && LGZ.getMonarchTitle) ? `${LGZ.getMonarchTitle(state, state.nations[n.ownerId])} · ` : '國君 · ') : (n.ownerId === -2 ? '城邦主 · ' : '城主 · ')}${gov.name}</strong>
              </div>
              ${renderTraitPills(gov.traits, isCapMon ? 'monarch' : 'governor', isCapMon, gov.hobby)}
            </div>
          `;
          pop.appendChild(gStrip);
        }
      }
      const stationed = state.legions.filter(l => !l.disbanded && l.nodeId === n.id && l.targetNodeId === null);
      const sumT = stationed.reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
      const spyLvl = n.ownerId >= 0 ? Dip.getSpyDepth(state, pid, n.ownerId) : 2;
      const note = document.createElement('div');
      note.style.cssText = 'font-size:11.5px;color:var(--ink-secondary);';
      if (spyLvl >= 2) {
        note.textContent = `守城駐軍：約 ${sumT} 人（城防戰力 ${Mil.getCityGarrisonPower(n, state)}）`;
      } else {
        const band = LGZ.getIntelStrengthBand ? LGZ.getIntelStrengthBand(sumT) : `約 ${sumT} 人`;
        note.textContent = `守城軍情：${band}（二級諜報可探實數）`;
      }
      pop.appendChild(note);
      return;
    }

    // Sub-view: Build Picker (4-Color 2+1 Route Tiles with Compact Gold+Grain Cost)
    if (spec.sub === 'build') {
      const sec = document.createElement('div');
      sec.className = 'ctx-sec-lbl';
      sec.innerHTML = `<span>選擇建築路線</span><button class="preset-btn" style="flex:0 0 auto;padding:2px 8px;" id="btn-pop-back">返回</button>`;
      pop.appendChild(sec);
      sec.querySelector('#btn-pop-back').addEventListener('click', () => { spec.sub = null; renderPopover(); });

      const buildChk = Eco.canCityBuild ? Eco.canCityBuild(state, n, pid) : { ok: true };
      if (!buildChk.ok) {
        const warnEl = document.createElement('div');
        warnEl.style.cssText = 'font-size:11px;color:var(--cinnabar);background:rgba(168,56,46,0.09);border:1px solid rgba(168,56,46,0.3);border-radius:8px;padding:5px 8px;margin-bottom:4px;';
        warnEl.textContent = `▲ ${buildChk.reason || '目前無法興建'}`;
        pop.appendChild(warnEl);
      }

      const queueFull = !!(n.task && (n.queue || []).length >= 3);
      const grid = document.createElement('div');
      grid.className = 'route-grid build-picker';
      const allBldgKeys = Object.keys(LGZ.BUILDINGS);
      const orderedKeys = Array.isArray(LGZ.BUILDING_ROUTES_ORDER)
        ? LGZ.BUILDING_ROUTES_ORDER.flatMap(r => (typeof r === 'string' ? allBldgKeys.filter(k => LGZ.BUILDINGS[k]?.route === r) : (r.buildings || [])))
        : allBldgKeys;
      for (const bKey of orderedKeys) {
        const bm = LGZ.BUILDINGS[bKey];
        if (!bm) continue;
        if (n.isPass && bm.maxPass <= 0) continue;
        if (bm.capitalOnly && n.id !== nat.capitalId) continue;
        const exists = n.buildings.some(b => b.type === bKey);
        const missingPre = Eco.getMissingPrereqs ? Eco.getMissingPrereqs(n, bKey) : [];
        const cost = Eco.getBuildingCost(bKey, 1);
        const gCost = Eco.getTaskGrainCost ? Eco.getTaskGrainCost(cost) : 0;
        const cPop = Eco.getTaskCorveePop ? Eco.getTaskCorveePop(cost) : 0;
        const dur = Eco.getBuildingTime(bKey, 1);
        const queued = (n.task && n.task.kind === 'build' && n.task.buildingType === bKey) ||
          (n.queue && n.queue.some(q => q.kind === 'build' && q.buildingType === bKey));
        const lackGold = nat.gold < cost;
        const lackGrain = nat.grain < gCost;
        const locked = !buildChk.ok || exists || queued || missingPre.length > 0 || lackGold || lackGrain || queueFull;
        const tile = document.createElement('div');
        tile.className = `route-tile route-${bm.route}${locked ? ' locked' : ''}`;
        let subHtml = `<span class="rt-cost"><span class="${lackGold ? 'cost-lack' : ''}">${cost}金</span> <span class="${lackGrain ? 'cost-lack' : ''}">${gCost}糧</span></span>`;
        if (exists) subHtml = '已建';
        else if (queued) subHtml = '排隊中';
        else if (missingPre.length > 0) subHtml = `<span class="cost-lack">需${missingPre.map(k => LGZ.BUILDINGS[k]?.short || k).join('+')}</span>`;
        tile.innerHTML = `
          <div class="rt-name">${bm.name}</div>
          <div class="rt-lvl">${subHtml}</div>
        `;
        tile.addEventListener('mouseenter', () => {
          let metaTxt = `耗 ${cost}金 · ${gCost}糧 · 調民夫 ${cPop}人 · ${LGZ.secToDays(dur)}日`;
          if (!buildChk.ok) metaTxt = buildChk.reason || '目前無法興建';
          else if (missingPre.length > 0 && !exists) metaTxt = `前置條件未足：需先建「${missingPre.map(k => LGZ.BUILDINGS[k]?.name || k).join('、')}」`;
          else if (lackGold && !exists && !queued) metaTxt = `國庫不足（需 ${cost} 金，尚缺 ${Math.ceil(cost - nat.gold)} 金；另需 ${gCost} 糧）`;
          else if (lackGrain && !exists && !queued) metaTxt = `存糧不足（需 ${gCost} 糧，尚缺 ${Math.ceil(gCost - nat.grain)} 糧；另需 ${cost} 金）`;
          else if (queueFull && !exists && !queued) metaTxt = '建築排程已滿（最多 3 項）';
          showHoverDetail(tile, `${bm.name}（${LGZ.ROUTE_META[bm.route].name}）`, bm.desc, metaTxt);
        });
        tile.addEventListener('mouseleave', hideHoverDetail);
        if (!locked) {
          tile.addEventListener('click', () => {
            Sound.chime();
            Eco.enqueueCityTask(state, n, pid, { kind: 'build', buildingType: bKey, cost, elapsed: 0, duration: dur });
            spec.sub = null;
            renderPopover(); updateTopBar(); renderRoster();
          });
        }
        grid.appendChild(tile);
      }
      pop.appendChild(grid);
      return;
    }

    // Sub-view: Unified City Promotion / Pass Conversion Choice
    if (spec.sub === 'promote') {
      const sec = document.createElement('div');
      sec.className = 'ctx-sec-lbl';
      sec.innerHTML = `<span>選擇城邑晉升方向</span><button class="preset-btn" style="flex:0 0 auto;padding:2px 8px;" id="btn-pop-back">返回</button>`;
      pop.appendChild(sec);
      sec.querySelector('#btn-pop-back').addEventListener('click', () => { spec.sub = null; renderPopover(); });

      const addChoice = (title, body, metaTxt, cost, onPick) => {
        const btn = document.createElement('button');
        btn.className = 'poem-btn refined';
        btn.style.width = '100%';
        const noMoney = nat.gold < cost;
        btn.disabled = noMoney;
        btn.innerHTML = `<div style="font-weight:700;font-size:12.5px;margin-bottom:2px;">${title}</div><div style="font-size:11px;color:var(--ink-secondary);line-height:1.45;">${body}</div><div style="font-size:10px;color:${noMoney ? 'var(--cinnabar)' : 'var(--gold)'};margin-top:3px;">${noMoney ? `國庫不足（尚缺 ${Math.ceil(cost - nat.gold)} 金）` : metaTxt}</div>`;
        if (!noMoney) btn.addEventListener('click', onPick);
        pop.appendChild(btn);
      };

      const passPreview = (!n.isPass && n.id !== nat.capitalId && Eco.getPassConvertPreview) ? Eco.getPassConvertPreview(state, n) : null;
      if (n.isPass) {
        addChoice('改建為二級城邑', '解除關隘限制，恢復農田與市集建造權限，適合轉型農商重鎮。', `耗資 300 金 · 工期 ${LGZ.secToDays(60)} 日`, 300, () => {
          Sound.chime(); Eco.enqueueCityTask(state, n, pid, { kind: 'promote_city', targetLevel: 2, cost: 300, elapsed: 0, duration: 60 });
          spec.sub = null; renderPopover(); updateTopBar(); renderRoster();
        });
      } else if (meta.upReq) {
        const nextMeta = LGZ.LEVEL_META[String(n.level + 1)];
        const lackPop = n.pop < meta.upReq;
        const btn = document.createElement('button');
        btn.className = 'poem-btn refined';
        btn.style.width = '100%';
        const noMoney = nat.gold < meta.upCost;
        btn.disabled = lackPop || noMoney;
        const reason = lackPop ? `人口不足（需 ${meta.upReq}，尚缺 ${Math.ceil(meta.upReq - n.pop)}）` : (noMoney ? `國庫不足（尚缺 ${Math.ceil(meta.upCost - nat.gold)} 金）` : `耗資 ${meta.upCost} 金 · 工期 ${LGZ.secToDays(meta.upTime)} 日`);
        btn.innerHTML = `<div style="font-weight:700;font-size:12.5px;margin-bottom:2px;">晉升為「${nextMeta.title}」</div><div style="font-size:11px;color:var(--ink-secondary);line-height:1.45;">解鎖 ${nextMeta.slots} 建築位、基礎人口上限升至 ${nextMeta.popCap}，並提升設施等級上限。</div><div style="font-size:10px;color:${(lackPop || noMoney) ? 'var(--cinnabar)' : 'var(--gold)'};margin-top:3px;">${reason}</div>`;
        if (!lackPop && !noMoney) btn.addEventListener('click', () => {
          Sound.chime(); Eco.enqueueCityTask(state, n, pid, { kind: 'promote_city', targetLevel: n.level + 1, cost: meta.upCost, elapsed: 0, duration: meta.upTime });
          spec.sub = null; renderPopover(); updateTopBar(); renderRoster();
        });
        pop.appendChild(btn);
      }
      if (passPreview && (n.level === 1 || n.level === 2)) {
        const passCost = n.level === 1 ? (meta.upCost || 220) : 260;
        const famWarn = (n.isFamous && (n.famousType === 'agri' || n.famousType === 'trade')) ? '（注意：此城為農商名城，轉關隘後將無法建造農田與市集）' : '';
        const refundTxt = passPreview.refundGold > 0 ? `拆除非軍設施退還 ${passPreview.refundGold} 金` : '無須拆除非軍設施';
        const dispTxt = passPreview.dispersedPop > 0 ? `，逾額人口約 ${passPreview.dispersedPop} 人遷往鄰城` : '';
        addChoice('改築軍事關隘', `鎖定 3 軍政格（糧倉／戍樓／軍營上限 5 級）、城防大增且鄰城接應不斷糧；${refundTxt}${dispTxt}。${famWarn}`, `耗資 ${passCost} 金 · 工期 ${LGZ.secToDays(60)} 日`, passCost, () => {
          Sound.chime(); Eco.enqueueCityTask(state, n, pid, { kind: 'promote_pass', cost: passCost, elapsed: 0, duration: 60 });
          spec.sub = null; renderPopover(); updateTopBar(); renderRoster();
        });
      }
      return;
    }

    // Sub-view: Manage Existing Building
    if (spec.sub && spec.sub.kind === 'manage') {
      const b = n.buildings[spec.sub.slotIdx];
      if (!b) { spec.sub = null; renderPopover(); return; }
      const bm = LGZ.BUILDINGS[b.type];
      const maxL = n.isPass ? bm.maxPass : Math.min(bm.maxCity, n.level);
      let pendingUps = 0;
      if (n.task && n.task.kind === 'upgrade_bldg' && (n.task.buildingType === b.type || n.buildings[n.task.slotIdx]?.type === b.type)) pendingUps++;
      for (const q of (n.queue || [])) if (q.kind === 'upgrade_bldg' && q.buildingType === b.type) pendingUps++;
      const effLvl = b.level + pendingUps;
      const buildChk = Eco.canCityBuild ? Eco.canCityBuild(state, n, pid) : { ok: true };
      const isActiveBldg = Eco.isBuildingActive ? Eco.isBuildingActive(n, b.type) : true;
      const depCaps = Eco.getDependentCapstones ? Eco.getDependentCapstones(n, b.type) : [];
      const canUp = buildChk.ok && effLvl < maxL && (!n.task || (n.queue || []).length < 3);
      const upCost = Eco.getBuildingCost(b.type, effLvl + 1);
      const upGrain = Eco.getTaskGrainCost ? Eco.getTaskGrainCost(upCost) : 0;
      const upDur = Eco.getBuildingTime(b.type, effLvl + 1);

      const sec = document.createElement('div');
      sec.className = 'ctx-sec-lbl';
      sec.innerHTML = `<span>${bm.name} · ${b.level} 級（上限 ${maxL} 級）${!isActiveBldg ? ' <strong style="color:var(--cinnabar);">[停用]</strong>' : ''}</span><button class="preset-btn" style="flex:0 0 auto;padding:2px 8px;" id="btn-pop-back">返回</button>`;
      pop.appendChild(sec);
      sec.querySelector('#btn-pop-back').addEventListener('click', () => { spec.sub = null; renderPopover(); });

      const desc = document.createElement('div');
      desc.style.cssText = 'font-size:11.5px;color:var(--ink-secondary);';
      desc.textContent = bm.desc;
      pop.appendChild(desc);

      if (!isActiveBldg) {
        const miss = Eco.getMissingPrereqs ? Eco.getMissingPrereqs(n, b.type) : [];
        const pWarn = document.createElement('div');
        pWarn.style.cssText = 'font-size:11px;color:var(--cinnabar);background:rgba(168,56,46,0.09);border-radius:7px;padding:4px 8px;';
        pWarn.textContent = `▲ 前置設施缺損（需「${miss.map(k => LGZ.BUILDINGS[k]?.name || k).join('、')}」），本設施目前暫停運作。`;
        pop.appendChild(pWarn);
      }
      if (!buildChk.ok) {
        const bWarn = document.createElement('div');
        bWarn.style.cssText = 'font-size:11px;color:var(--cinnabar);';
        bWarn.textContent = `▲ ${buildChk.reason || '目前無法升級'}`;
        pop.appendChild(bWarn);
      }

      const isUpgradingThis = !!(n.task && n.task.kind === 'upgrade_bldg' && (n.task.buildingType === b.type || n.buildings[n.task.slotIdx]?.type === b.type));
      if (isUpgradingThis) {
        const remDays = LGZ.secToDays(n.task.duration - n.task.elapsed);
        const upBar = document.createElement('div');
        upBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(181,128,36,0.10);border:1px solid rgba(181,128,36,0.28);font-size:11.5px;';
        upBar.innerHTML = `
          <span>擴建施工中（剩 <strong>${remDays} 日</strong>）</span>
          <button class="preset-btn" id="btn-cancel-this-up" style="flex:0 0 auto;padding:3px 9px;color:var(--cinnabar);border-color:rgba(168,56,46,0.38);">取消擴建（全額退費）</button>
        `;
        pop.appendChild(upBar);
        upBar.querySelector('#btn-cancel-this-up').addEventListener('click', () => {
          Sound.click();
          Eco.cancelActiveTask(state, n, pid, pushEvent);
          spec.sub.confirmDemolish = false;
          renderPopover(); updateTopBar(); renderRoster();
        });
      }

      let demSpent = 0;
      for (let lv = 1; lv <= b.level; lv++) demSpent += Eco.getBuildingCost(b.type, lv);
      const demRefund = Math.round(demSpent * 0.30);
      const hasMobHere = b.type === 'barracks' && state.legions.some(l => !l.disbanded && l.nationId === pid && l.nodeId === n.id && l.mobilizeRem > 0);
      const demBlock = depCaps.length
        ? `請先拆除依賴此設施的「${depCaps.map(d => LGZ.BUILDINGS[d.type || d]?.name || (d.type || d)).join('、')}」`
        : (hasMobHere ? '軍團整訓中，暫不可拆除軍營' : '');
      const demTip = demBlock || `拆除並退還 ${demRefund} 金（建費 30%）`;

      if (spec.sub.confirmDemolish && !demBlock) {
        const cBox = document.createElement('div');
        cBox.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(168,56,46,0.08);border:1px solid rgba(168,56,46,0.34);display:flex;flex-direction:column;gap:7px;';
        cBox.innerHTML = `
          <div style="font-size:11.5px;color:var(--cinnabar);font-weight:600;line-height:1.45;">確定拆除「${bm.name}（${b.level} 級）」？此操作無法復原，將退還 <strong>${demRefund} 金</strong>並空出 1 個建築格。</div>
          <div class="ctx-btn-row">
            <button class="act-btn danger" id="btn-demolish-confirm">確認拆除（退 ${demRefund} 金）</button>
            <button class="act-btn" id="btn-demolish-cancel" style="flex:0 0 auto;min-width:64px;">取消</button>
          </div>
        `;
        pop.appendChild(cBox);
        cBox.querySelector('#btn-demolish-confirm').addEventListener('click', () => {
          const res = Eco.demolishBuilding(state, n, pid, spec.sub.slotIdx, pushEvent);
          if (!res.ok) return;
          Sound.click();
          spec.sub = null; renderPopover(); updateTopBar(); renderRoster();
        });
        cBox.querySelector('#btn-demolish-cancel').addEventListener('click', () => {
          Sound.click();
          spec.sub.confirmDemolish = false; renderPopover();
        });
        return;
      }

      const row = document.createElement('div');
      row.className = 'ctx-btn-row';
      const lackUpGold = nat.gold < upCost;
      const lackUpGrain = nat.grain < upGrain;
      const upDisabled = !canUp || lackUpGold || lackUpGrain;
      const upTitle = !buildChk.ok ? (buildChk.reason || '') : (lackUpGold && canUp ? `國庫不足（需 ${upCost} 金）` : (lackUpGrain && canUp ? `存糧不足（需 ${upGrain} 糧）` : ''));
      const upBtnHtml = effLvl >= maxL
        ? `<span class="pb-main">${pendingUps > 0 ? '已排至上限' : '已達上限'}</span>`
        : `<span class="pb-main">擴建至 ${effLvl + 1} 級</span><span class="pb-cost">${upCost}金 ${upGrain}糧 · ${LGZ.secToDays(upDur)}日</span>`;
      row.innerHTML = `
        <button class="act-btn primary btn-stacked" id="btn-up" ${upDisabled ? 'disabled' : ''} title="${upTitle}">${upBtnHtml}</button>
        <button class="act-btn danger" id="btn-demolish" ${demBlock ? 'disabled' : ''} style="flex:0 0 auto;min-width:58px;" title="${demTip}" data-act-title="拆除${bm.name}" data-act-body="${demTip}" data-act-meta="${demBlock || '空出 1 個建築格'}">拆除</button>
      `;
      pop.appendChild(row);
      row.querySelector('#btn-up').addEventListener('click', () => {
        Sound.chime();
        Eco.enqueueCityTask(state, n, pid, { kind: 'upgrade_bldg', buildingType: b.type, slotIdx: spec.sub.slotIdx, cost: upCost, elapsed: 0, duration: upDur });
        spec.sub = null; renderPopover(); updateTopBar(); renderRoster();
      });
      row.querySelector('#btn-demolish').addEventListener('click', () => {
        if (demBlock) return;
        Sound.click();
        spec.sub.confirmDemolish = true; renderPopover();
      });
      return;
    }

    // Default City View: 1st Tile = Unified City Promotion / Pass Tile + Building Slots
    const totalSlots = meta.slots + (n.id === nat.capitalId ? 1 : 0);
    const pendingBuilds = [];
    if (n.task && n.task.kind === 'build') pendingBuilds.push({ buildingType: n.task.buildingType, active: true, task: n.task });
    for (const q of (n.queue || [])) if (q.kind === 'build') pendingBuilds.push({ buildingType: q.buildingType, active: false, task: q });
    const estTaskRemSec = (tk) => {
      const govB = (LGZ.Talents) ? LGZ.Talents.getCityGovMods(state, n).cityBuildPct : 0;
      const spdM = Math.max(0.4, Eco.getAcademyMul(n) + govB);
      const gameSpd = Math.max(1, state.speed || 1);
      return Math.max(1, Math.ceil((tk.duration - tk.elapsed) / spdM / gameSpd));
    };

    // Compact City Action Bar (Barracks Recruit + Capital Temple Ritual)
    const recMul = Mil.getRecruitSpeedMul(state, pid, n);
    if (recMul > 0) {
      const actions = document.createElement('div');
      actions.className = 'ctx-btn-row';
      const activeCount = state.legions.filter(l => l.nationId === pid && !l.disbanded).length;
      const cap = Mil.getLegionCap(state, pid);
      const btnRec = document.createElement('button');
      btnRec.className = 'act-btn primary';
      btnRec.textContent = `組建軍團 (${activeCount}/${cap})`;
      btnRec.disabled = activeCount >= cap || !!state.battles[n.id] || nat.gold < -100;
      if (nat.gold < -100) btnRec.title = '國庫重債期間暫停組建新軍';
      btnRec.addEventListener('click', () => {
        Sound.click();
        openPopover({
          kind: 'recruit', id: n.id, sx: spec.sx, sy: spec.sy,
          camps: { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 },
          customName: ''
        });
      });
      actions.appendChild(btnRec);
      pop.appendChild(actions);
    }

    const secLbl = document.createElement('div');
    secLbl.className = 'ctx-sec-lbl';
    secLbl.innerHTML = `<span>城邑晉升與設施（${n.buildings.length}/${totalSlots}${n.id === nat.capitalId ? '·含國都格' : ''}）</span>`;
    pop.appendChild(secLbl);

    const grid = document.createElement('div');
    grid.className = 'route-grid';

    // Slot 0: Unified City Promotion / Pass Conversion Tile
    const hasProm = (n.task && (n.task.kind === 'promote_city' || n.task.kind === 'promote_pass')) || (n.queue || []).some(q => q.kind === 'promote_city' || q.kind === 'promote_pass');
    const canPassConv = !n.isPass && n.id !== nat.capitalId && (n.level === 1 || n.level === 2);
    const isMaxCity = !n.isPass && !meta.upReq && !canPassConv;
    const promCost = n.isPass ? 300 : (meta.upCost || 0);
    const promPopReq = n.isPass ? 0 : (meta.upReq || 0);
    const promCanOpen = !isMaxCity && !hasProm && !(n.task && (n.queue || []).length >= 3);
    const promDim = !promCanOpen || (!canPassConv && (n.pop < promPopReq || nat.gold < promCost));
    const pTile = document.createElement('div');
    const promActive = !!(n.task && (n.task.kind === 'promote_city' || n.task.kind === 'promote_pass'));
    const promPct = promActive ? Math.min(100, Math.round(n.task.elapsed / Math.max(1, n.task.duration) * 100)) : 0;
    pTile.className = `route-tile route-promote${promActive ? ' tile-upgrading' : (promDim ? ' locked' : '')}`;
    pTile.innerHTML = `
      ${promActive ? `<div class="tile-prog-fill" data-live="tile-prog-fill" style="--prog:${promPct}%"></div>` : ''}
      <div class="rt-glyph">升</div>
      <div class="rt-name">${n.isPass ? '轉為城邑' : (canPassConv ? '晉升／築關' : '晉升城邑')}</div>
      <div class="rt-lvl">${isMaxCity ? '已滿級' : (hasProm ? '進行中' : `${promCost}金`)}</div>
    `;
    pTile.addEventListener('mouseenter', () => {
      if (isMaxCity) {
        showHoverDetail(pTile, '已達最高城邑等級', '本城已為都城規模，無須再晉升。', '');
      } else if (promActive && n.task) {
        showHoverDetail(pTile, n.task.kind === 'promote_pass' ? '改築關隘中' : '城邑晉升中', '完成後立即生效。', `剩餘約 ${estTaskRemSec(n.task)} 秒（${LGZ.secToDays(n.task.duration - n.task.elapsed)} 日）`);
      } else {
        const reasons = [];
        if (n.pop < promPopReq) reasons.push(`晉升需人口 ${promPopReq}`);
        if (nat.gold < promCost) reasons.push(`需 ${promCost} 金`);
        if (n.task && (n.queue || []).length >= 3) reasons.push('建築排程已滿');
        const bodyTxt = n.isPass ? '改建為二級城邑，恢復農商設施。' : (canPassConv ? '點擊可選擇「晉升城邑」或「改築軍事關隘」（退還半數非軍建費）。' : `晉升為「${LGZ.LEVEL_META[String(n.level + 1)].title}」，解鎖更多建築位與人口上限。`);
        showHoverDetail(pTile, n.isPass ? '改建城邑' : '城邑晉升／築關', bodyTxt, reasons.length ? reasons.join(' · ') : `耗資 ${promCost} 金 · 點擊選擇`);
      }
    });
    pTile.addEventListener('mouseleave', hideHoverDetail);
    if (promCanOpen) {
      pTile.addEventListener('click', () => { Sound.click(); spec.sub = 'promote'; renderPopover(); });
    }
    grid.appendChild(pTile);

    // Special Non-Slot Facility Emblems: Capital Palace & Famous Landmark (dynamically synced)
    if (n.id === nat.capitalId || (nat.isSuzerain && n.royalSeat)) {
      const capTile = document.createElement('div');
      capTile.className = 'route-tile route-emblem-cap';
      const isLuckyCap = !!nat.isLucky;
      const capName = (nat.isSuzerain && n.royalSeat === 'jing') ? '宗周王宮' : ((nat.isSuzerain && n.royalSeat === 'ji') ? '王畿離宮' : '國都宮闕');
      capTile.innerHTML = `
        <div class="rt-glyph">宮</div>
        <div class="rt-name">${capName}</div>
        <div class="rt-lvl">中樞</div>
      `;
      capTile.addEventListener('mouseenter', () => {
        const multTxt = isLuckyCap ? '糧產 +40% · 金錢 +40% · 人口上限 +30% · 成長 +40%（強國翻倍）' : '糧產 +20% · 金錢 +20% · 人口上限 +15% · 成長 +20%';
        showHoverDetail(capTile, `${capName}（國都專屬・不佔格）`, `${multTxt}，並額外開啟 1 格國都設施位。遷都或失陷時將隨朝廷一併轉移。`, '不可拆除');
      });
      capTile.addEventListener('mouseleave', hideHoverDetail);
      grid.appendChild(capTile);
    }
    if (n.isFamous) {
      const ft = LGZ.FAMOUS_TYPES[n.famousType || 'agri'];
      const famTile = document.createElement('div');
      famTile.className = 'route-tile route-emblem-famous';
      famTile.innerHTML = `
        <div class="rt-glyph">${ft.tag}</div>
        <div class="rt-name">${ft.bldgName || ft.name}</div>
        <div class="rt-lvl">名城</div>
      `;
      famTile.addEventListener('mouseenter', () => {
        showHoverDetail(famTile, `${ft.bldgName || ft.name}（${ft.name}・不佔格）`, `${ft.shortDesc}。隨城池歸屬留存，若遭屠城將永久焚毀。`, '名城奇觀・不可拆除');
      });
      famTile.addEventListener('mouseleave', hideHoverDetail);
      grid.appendChild(famTile);
    }

    for (let i = 0; i < totalSlots; i++) {
      const b = n.buildings[i];
      const tile = document.createElement('div');
      if (b && LGZ.BUILDINGS[b.type]) {
        const bm = LGZ.BUILDINGS[b.type];
        const maxL = n.isPass ? bm.maxPass : Math.min(bm.maxCity, n.level);
        const isUpgrading = !!(n.task && n.task.kind === 'upgrade_bldg' && (n.task.buildingType === b.type || n.buildings[n.task.slotIdx]?.type === b.type));
        const isQueuedUp = !!(n.queue && n.queue.some(q => q.kind === 'upgrade_bldg' && q.buildingType === b.type));
        const isActB = Eco.isBuildingActive ? Eco.isBuildingActive(n, b.type) : true;
        const upPct = isUpgrading ? Math.min(100, Math.round(n.task.elapsed / Math.max(1, n.task.duration) * 100)) : 0;
        tile.className = `route-tile route-${bm.route}${isUpgrading ? ' tile-upgrading' : ''}${!isActB ? ' tile-paused' : ''}`;
        tile.innerHTML = `
          ${isUpgrading ? `<div class="tile-prog-fill" data-live="tile-prog-fill" style="--prog:${upPct}%"></div>` : ''}
          ${!isActB ? '<span class="tile-queue-tag paused">停用</span>' : (isQueuedUp ? '<span class="tile-queue-tag">排隊</span>' : '')}
          <div class="rt-glyph">${bm.short}</div>
          <div class="rt-name">${bm.name}</div>
          <div class="rt-lvl">${isUpgrading ? `${b.level}→${b.level + 1}級` : `${b.level}/${maxL}級`}</div>
        `;
        tile.addEventListener('mouseenter', () => {
          if (isUpgrading && n.task) {
            const remSec = estTaskRemSec(n.task);
            const remDays = LGZ.secToDays(n.task.duration - n.task.elapsed);
            showHoverDetail(tile, `${bm.name} · 擴建至 ${b.level + 1} 級`, bm.desc, `剩餘約 ${remSec} 秒（${remDays} 日） · 點擊管理`);
          } else {
            let nextMeta = '已達本城等級上限 · 點擊管理';
            if (b.level < maxL) {
              const nCost = Eco.getBuildingCost(b.type, b.level + 1);
              const nGrain = Eco.getTaskGrainCost ? Eco.getTaskGrainCost(nCost) : 0;
              const nDur = Eco.getBuildingTime(b.type, b.level + 1);
              nextMeta = `擴建：${nCost}金 ${nGrain}糧 · ${LGZ.secToDays(nDur)}日 · 點擊管理`;
            }
            showHoverDetail(tile, `${bm.name} · ${b.level} 級`, bm.desc, nextMeta);
          }
        });
        tile.addEventListener('mouseleave', hideHoverDetail);
        tile.addEventListener('click', () => { Sound.click(); spec.sub = { kind: 'manage', slotIdx: i }; renderPopover(); });
      } else if (pendingBuilds[i - n.buildings.length]) {
        const pb = pendingBuilds[i - n.buildings.length];
        const bm = LGZ.BUILDINGS[pb.buildingType];
        const pct = pb.active ? Math.min(100, Math.round(pb.task.elapsed / Math.max(1, pb.task.duration) * 100)) : 0;
        tile.className = `route-tile route-${bm.route} building-ghost`;
        tile.innerHTML = `
          ${pb.active ? `<div class="tile-prog-fill" data-live="tile-prog-fill" style="--prog:${pct}%"></div>` : ''}
          <div class="rt-glyph">${bm.short}</div>
          <div class="rt-name">${bm.name}</div>
          <div class="rt-lvl">${pb.active ? '興建中' : '排隊中'}</div>
        `;
        tile.addEventListener('mouseenter', () => {
          const remTxt = pb.active
            ? `興建中 · 剩餘約 ${estTaskRemSec(pb.task)} 秒（${LGZ.secToDays(pb.task.duration - pb.task.elapsed)} 日）`
            : '位於建築排程中';
          showHoverDetail(tile, `${bm.name}（籌建虛影）`, bm.desc, remTxt);
        });
        tile.addEventListener('mouseleave', hideHoverDetail);
      } else {
        tile.className = 'route-tile empty';
        tile.innerHTML = `
          <div class="rt-glyph" style="background:rgba(120,106,86,0.22);color:var(--ink-secondary);">＋</div>
          <div class="rt-name" style="color:var(--ink-muted);">興建</div>
          <div class="rt-lvl">空位</div>
        `;
        tile.addEventListener('click', () => { Sound.click(); spec.sub = 'build'; renderPopover(); });
      }
      grid.appendChild(tile);
    }
    pop.appendChild(grid);
  }

  /* ==================== RECRUIT POPOVER (500 BASE + UNIT RATIOS + CUSTOM NAME) ==================== */
  function renderRecruitPopover(pop, spec) {
    const n = state.nodes[spec.id];
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    const r = spec.ratios;
    const baseSize = LGZ.LEGION_RULES.minSize;

    const stepSz = LGZ.LEGION_RULES.stepSize || 250;
    const minCamps = Math.round(baseSize / stepSz);
    const maxCamps = Math.floor((LGZ.LEGION_RULES.maxSize || 2000) / stepSz);
    if (!spec.camps) spec.camps = { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 };
    if (!spec.traitId && LGZ.LEGION_TRAITS && LGZ.LEGION_TRAITS.length) spec.traitId = LGZ.LEGION_TRAITS[0].id;
    const camps = spec.camps;
    const uKeys = (Mil.UNIT_KEYS || ['inf', 'arc', 'siege', 'cav', 'elite']);
    const sumCamps = () => uKeys.reduce((s, k) => s + (camps[k] || 0), 0);
    const totCamps = sumCamps();
    const totTroops = totCamps * stepSz;

    const head = document.createElement('div');
    head.className = 'ctx-head';
    head.innerHTML = `
      <div class="ctx-title-wrap">
        <div class="ctx-title">組建新軍（${totTroops} 人）</div>
        <div style="font-size:10.5px;color:var(--ink-muted);">於 ${LGZ.getDisplayName(n)} 整訓 ${LGZ.secToDays(60)} 日 · 至少 ${minCamps} 營、上限 ${maxCamps} 營</div>
      </div>
      <button class="ctx-close" id="pop-close">×</button>
    `;
    pop.appendChild(head);
    head.querySelector('#pop-close').addEventListener('click', () => {
      openPopover({ kind: 'node', id: n.id, sx: spec.sx, sy: spec.sy });
    });

    const activeLegCount = state.legions.filter(l => !l.disbanded && l.nationId === pid).length;
    const legCap = Mil.getLegionCap ? Mil.getLegionCap(state, pid) : 99;
    const recSpdMul = Mil.getRecruitSpeedMul ? Mil.getRecruitSpeedMul(state, pid, n) : 1;
    const draftInfo = Mil.getAvailableDraftPop ? Mil.getAvailableDraftPop(state, pid) : { safePool: 999999 };
    const grainCrisis = nat.grainStatus === 'yellow' || nat.grainStatus === 'red';

    // Recall Disbanded Veteran Legions (20d fast assembly, 75% gold, retains Lv & Skills!)
    const disbandedList = state.legions.filter(l => l.disbanded && l.nationId === pid && !l.isMinor);
    if (disbandedList.length) {
      const rLbl = document.createElement('div');
      rLbl.className = 'ctx-sec-lbl';
      rLbl.textContent = '召回舊部（保留軍團等級與技藝 · 75 折）';
      pop.appendChild(rLbl);
      for (const dl of disbandedList) {
        const rCost = Math.round(Mil.getCompGoldCost(dl.targetComp, state, pid) * 0.75);
        let rBlock = '';
        if (nat.gold < 0) rBlock = '國庫虧空，暫停召回';
        else if (grainCrisis) rBlock = '糧儲告急，暫停召回';
        else if (activeLegCount >= legCap) rBlock = `已達現役軍團上限（${legCap}）`;
        else if (recSpdMul <= 0) rBlock = '須建有軍營';
        else if (nat.gold < rCost) rBlock = `國庫不足（需 ${rCost} 金）`;
        else if (draftInfo.safePool < dl.maxTroops) rBlock = `可用人口不足（需 ${dl.maxTroops} 人）`;
        const rRow = document.createElement('div');
        rRow.className = 'roster-item';
        if (rBlock) {
          rRow.style.cssText = 'opacity:0.55;cursor:not-allowed;';
          rRow.title = rBlock;
        }
        rRow.innerHTML = `
          <div class="roster-item-top"><span>${escHtml(dl.name)}（${dl.level} 階 · ${dl.maxTroops}人）</span><span style="font-family:var(--mono);color:${nat.gold < rCost ? 'var(--cinnabar)' : 'var(--gold)'};">${rCost}金</span></div>
          <div class="roster-item-sub">${rBlock ? `<span style="color:var(--cinnabar);font-weight:600;">${rBlock}</span>` : '<span>點擊立即召回整裝</span>'}<span>${LGZ.secToDays(20)} 日${rBlock ? '' : ' ›'}</span></div>
        `;
        if (!rBlock) {
          rRow.addEventListener('click', () => {
            if (Mil.recallLegion(state, dl, n.id, pushEvent, null)) {
              Sound.gong();
              openPopover({ kind: 'node', id: n.id, sx: spec.sx, sy: spec.sy });
              updateTopBar(); renderRoster();
              if (LGZ.Talents) enqueueDecisionModal({ kind: 'pick_general', legionId: dl.id, mandatory: true });
            }
          });
        }
        pop.appendChild(rRow);
      }
    }

    // Custom Legion Name
    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';
    nameRow.innerHTML = `
      <span style="font-size:11.5px;color:var(--ink-secondary);">軍團番號</span>
      <input type="text" class="inline-name-input" id="rec-name" maxlength="8" placeholder="留空則自動命名" value="${spec.customName || ''}">
    `;
    pop.appendChild(nameRow);
    nameRow.querySelector('#rec-name').addEventListener('input', (e) => { spec.customName = e.target.value; });

    // 5-Unit Free Camp Picker (250 men / camp, min 2 camps, max 8 camps, Armory unlocks)
    const comp = Mil.campsToComp ? Mil.campsToComp(camps) : { inf: (camps.inf || 0) * stepSz, arc: (camps.arc || 0) * stepSz, cav: (camps.cav || 0) * stepSz, siege: (camps.siege || 0) * stepSz, elite: (camps.elite || 0) * stepSz };
    const goldCost = Mil.getCompGoldCost(comp, state, pid);
    const monthSec = LGZ.MONTH_SEC || 80;
    const grainMo = Math.round(uKeys.reduce((s, k) => s + ((comp[k] || 0) * (LGZ.UNITS[k]?.grainUpkeep || 0)), 0) * monthSec);

    for (const k of uKeys) {
      const uMeta = LGZ.UNITS[k];
      if (!uMeta) continue;
      const isUnlocked = Mil.isUnitUnlocked ? !!Mil.isUnitUnlocked(state, pid, k) : true;
      const lockReason = uMeta.reqArmory ? `需 ${uMeta.reqArmory} 級武庫` : '未解鎖';
      const uGold = Math.round(stepSz * uMeta.goldCost);
      const uGrain = Math.round(stepSz * uMeta.grainUpkeep * monthSec);
      const row = document.createElement('div');
      row.className = 'ratio-row';
      row.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;${!isUnlocked ? 'opacity:0.55;' : ''}`;
      row.innerHTML = `
        <span style="min-width:110px;"><strong>${uMeta.name}</strong> ${isUnlocked ? `<small style="color:var(--ink-muted);">${uGold}金·${uGrain}糧</small>` : `<small style="color:var(--cinnabar);">${lockReason}</small>`}</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <button class="preset-btn" data-d="-1" style="padding:2px 8px;" ${(camps[k] || 0) <= 0 ? 'disabled' : ''}>−</button>
          <span style="font-family:var(--mono);min-width:44px;text-align:center;">${camps[k] || 0} 營</span>
          <button class="preset-btn" data-d="1" style="padding:2px 8px;" ${(!isUnlocked || totCamps >= maxCamps) ? 'disabled' : ''}>+</button>
        </div>
      `;
      row.querySelector('[data-d="-1"]').addEventListener('click', () => {
        if ((camps[k] || 0) <= 0) return;
        Sound.click();
        camps[k]--;
        renderPopover();
      });
      row.querySelector('[data-d="1"]').addEventListener('click', () => {
        if (!isUnlocked || totCamps >= maxCamps) return;
        Sound.click();
        camps[k] = (camps[k] || 0) + 1;
        renderPopover();
      });
      pop.appendChild(row);
    }

    const tooFew = totCamps < minCamps;
    let recBlock = '';
    if (tooFew) recBlock = `至少 ${minCamps} 營`;
    else if (totCamps > maxCamps) recBlock = `上限 ${maxCamps} 營`;
    else if (activeLegCount >= legCap) recBlock = `軍團已滿額（${legCap}）`;
    else if (recSpdMul <= 0) recBlock = '須建有軍營';
    else if (nat.gold < 0) recBlock = '國庫虧空';
    else if (grainCrisis) recBlock = '糧儲告急';
    else if (nat.gold < goldCost) recBlock = `國庫不足（需 ${goldCost} 金）`;
    else if (draftInfo.safePool < totTroops) recBlock = `人口不足（需 ${totTroops} 人）`;
    if (LGZ.LEGION_TRAITS && LGZ.LEGION_TRAITS.length) {
      const trLbl = document.createElement('div');
      trLbl.className = 'ctx-sec-lbl';
      trLbl.innerHTML = '<span>軍團特質（Lv.0 成軍擇一）</span>';
      pop.appendChild(trLbl);
      const trGrid = document.createElement('div');
      trGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:4px;';
      for (const tr of LGZ.LEGION_TRAITS) {
        const active = spec.traitId === tr.id;
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = `preset-btn${active ? ' active' : ''}`;
        tb.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:5px 7px;text-align:left;line-height:1.25;';
        tb.innerHTML = `<span style="font-size:11.5px;font-weight:700;">${tr.name}</span><span style="font-size:10px;opacity:0.82;font-weight:400;">${tr.desc}</span>`;
        tb.addEventListener('click', () => {
          Sound.click();
          spec.traitId = tr.id;
          renderPopover();
        });
        trGrid.appendChild(tb);
      }
      pop.appendChild(trGrid);
    }

    const foot = document.createElement('div');
    foot.style.cssText = 'font-size:11px;color:var(--ink-secondary);display:flex;justify-content:space-between;gap:6px;';
    foot.innerHTML = `<span>成軍：<strong>${totCamps} 營（${totTroops} 人）</strong>${tooFew ? ' <small style="color:var(--cinnabar);">至少 2 營</small>' : ''}</span><span>軍費：<strong style="color:${nat.gold < goldCost ? 'var(--cinnabar)' : 'inherit'};">${goldCost} 金</strong> · 月耗 ${grainMo} 糧</span>`;
    pop.appendChild(foot);

    const btns = document.createElement('div');
    btns.className = 'ctx-btn-row';
    btns.innerHTML = `
      <button class="act-btn" id="btn-rec-back">返回</button>
      <button class="act-btn primary" id="btn-rec-go" ${recBlock ? `disabled title="${recBlock}"` : ''}>${recBlock || '點將成軍'}</button>
    `;
    pop.appendChild(btns);
    btns.querySelector('#btn-rec-back').addEventListener('click', () => {
      openPopover({ kind: 'node', id: n.id, sx: spec.sx, sy: spec.sy });
    });
    btns.querySelector('#btn-rec-go').addEventListener('click', () => {
      const leg = Mil.createLegion(state, pid, n.id, camps, spec.customName, pushEvent, null, spec.traitId);
      if (leg) {
        Sound.gong();
        pushEvent({ title: `開始整訓「${leg.name}」（${LGZ.secToDays(60)} 日後成軍）`, severity: 'important', nodeId: n.id, nationId: pid });
        openPopover({ kind: 'node', id: n.id, sx: spec.sx, sy: spec.sy });
        updateTopBar(); renderRoster();
        if (LGZ.Talents) enqueueDecisionModal({ kind: 'pick_general', legionId: leg.id, mandatory: true });
      }
    });
  }

  /* ==================== LEGION POPOVER (TWO-STAGE COMPACT / DETAIL + REORG MODAL) ==================== */
  function renderLegionPopover(pop, spec) {
    const pid = state.playerNationId;
    const l = state.legions.find(x => x.id === spec.id && !x.disbanded);
    if (!l) { hidePopover(); return; }
    const isMine = l.nationId === pid;
    const curNode = state.nodes[l.nodeId];
    const inSafeFriendly = curNode && curNode.ownerId === l.nationId && l.targetNodeId === null && !state.battles[curNode.id];
    const hereGroup = (isMine && l.targetNodeId === null)
      ? state.legions.filter(x => !x.disbanded && x.nationId === pid && x.nodeId === l.nodeId && x.targetNodeId === null)
      : [l];

    // Stage 1: Compact Action Card (default for player legions)
    if (isMine && !spec.detail) {
      const activeIds = (state.selectedLegionIds || []).filter(id => hereGroup.some(x => x.id === id));
      const selList = activeIds.length ? hereGroup.filter(x => activeIds.includes(x.id)) : [l];
      const isAll = hereGroup.length > 1 && selList.length === hereGroup.length;
      const lead = selList[0];
      const tot = selList.reduce((s, x) => s + Mil.totalTroops(x.troops), 0);
      const maxT = selList.reduce((s, x) => s + x.maxTroops, 0);
      const totGrain = selList.reduce((s, x) => s + Math.floor(x.grain), 0);
      const maxGrain = selList.reduce((s, x) => s + x.maxGrain, 0);
      const cPow = selList.reduce((s, x) => s + Mil.getLegionCombatPower(state, x), 0);
      const anyBattle = selList.some(x => state.battles[x.nodeId] && x.targetNodeId === null);
      const anyReady = selList.some(x => x.mobilizeRem <= 0 && !x.exiled && (!Mil.canLegionMarch || Mil.canLegionMarch(state, x).ok));
      const noGenOnly = !anyReady && selList.some(x => x.mobilizeRem <= 0 && !x.exiled);
      const canReorg = selList.length === 1 && inSafeFriendly && lead.mobilizeRem <= 0 && !lead.exiled && Mil.getRecruitSpeedMul(state, pid, curNode) > 0;

      const head = document.createElement('div');
      head.className = 'ctx-head';
      head.innerHTML = `
        <div class="ctx-title-wrap">
          <div class="ctx-title-row">
            <span class="ctx-title">${selList.length > 1 ? `聯軍（${selList.length} 支）` : lead.name}</span>
            <span class="ctx-badge">${selList.length > 1 ? '合擊編組' : `${lead.isRoyalGuard ? '王師' : `${lead.level} 階`} · ${lead.trait.name}`}</span>
          </div>
          <div style="font-size:10.5px;color:var(--ink-muted);">${selList.length === 1 ? `${lead.trait.desc}${(lead.stationDays || 0) >= 30 && lead.targetNodeId === null ? ' · 斥候視野擴展' : ''}` : '點選下方切換單軍或全部聯軍'}</div>
        </div>
        <button class="ctx-close" id="pop-close">×</button>
      `;
      pop.appendChild(head);
      head.querySelector('#pop-close').addEventListener('click', () => { hidePopover(); });

      if (hereGroup.length > 1) {
        const chipRow = document.createElement('div');
        chipRow.className = 'legion-chip-row';
        const allChip = document.createElement('button');
        allChip.className = `legion-chip${isAll ? ' active' : ''}`;
        allChip.textContent = `全部聯軍 (${hereGroup.length})`;
        allChip.addEventListener('click', () => {
          Sound.click();
          state.selectedLegionIds = hereGroup.map(x => x.id);
          spec.id = hereGroup[0].id;
          updateCommandPill(); renderPopover(); renderRoster();
        });
        chipRow.appendChild(allChip);
        for (const g of hereGroup) {
          const ch = document.createElement('button');
          const activeOne = !isAll && selList.length === 1 && selList[0].id === g.id;
          ch.className = `legion-chip${activeOne ? ' active' : ''}`;
          ch.textContent = g.name;
          ch.addEventListener('click', () => {
            Sound.click();
            state.selectedLegionIds = [g.id];
            spec.id = g.id;
            updateCommandPill(); renderPopover(); renderRoster();
          });
          chipRow.appendChild(ch);
        }
        pop.appendChild(chipRow);
      }

      // General Combat Summary Strip right in Stage 1 (collapsed card)
      if (selList.length === 1 && LGZ.Talents) {
        const gen = LGZ.Talents.getLegionGeneral(state, lead);
        const pNat = state.nations[pid];
        const gCol = pNat ? pNat.color.fill : '#a8382e';
        const swapLocked = !!(lead.exiled || lead.targetNodeId !== null || (state.battles[lead.nodeId] && lead.targetNodeId === null));
        const gStrip = document.createElement('div');
        gStrip.className = 'legion-pop-head-gen';
        if (gen) {
          const isMonGen = gen.role === 'monarch';
          const monTitle = (pNat && pNat.isSuzerain) ? '天子' : '國君';
          const portRole = isMonGen ? (pNat && pNat.isSuzerain ? 'suzerain' : 'monarch') : 'general';
          const gm = LGZ.Talents.getGeneralMods ? LGZ.Talents.getGeneralMods(state, lead) : {};
          const modParts = [];
          if (gm.atkPct) modParts.push(`攻勢 ${gm.atkPct > 0 ? '+' : ''}${Math.round(gm.atkPct * 100)}%`);
          if (gm.defPct) modParts.push(`守禦 ${gm.defPct > 0 ? '+' : ''}${Math.round(gm.defPct * 100)}%`);
          if (gm.marchPct) modParts.push(`行軍 ${gm.marchPct > 0 ? '+' : ''}${Math.round(gm.marchPct * 100)}%`);
          if (gm.upkeepPct) modParts.push(`軍需 ${gm.upkeepPct > 0 ? '+' : ''}${Math.round(gm.upkeepPct * 100)}%`);
          if (gm.xpPct) modParts.push(`練兵 ${gm.xpPct > 0 ? '+' : ''}${Math.round(gm.xpPct * 100)}%`);
          const modText = modParts.length ? modParts.join(' · ') : '常態統軍，循規督戰';
          gStrip.innerHTML = `
            ${renderPortraitBtn(gen, portRole, gCol, 44)}
            <div class="talent-strip-main">
              <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                <strong style="font-size:12.5px;">${isMonGen ? `${monTitle}親征` : '主將'} · ${gen.name}</strong>
                ${renderRankBadge(gen, pNat)}${!isMonGen ? renderMoodBadge(gen) : ''}
              </div>
              <div style="font-size:10px;color:var(--ink-secondary);line-height:1.35;">${modText}</div>
              ${renderTraitPills(gen.traits, 'general', isMonGen, gen.hobby)}
            </div>
          `;
        } else {
          gStrip.innerHTML = `<div class="talent-strip-main"><span style="font-size:11.5px;color:#8c231a;font-weight:600;">尚未任命主將（無將禁行）</span></div><button class="preset-btn active" style="flex:0 0 auto;padding:3px 9px;" id="btn-quick-gen" ${swapLocked ? 'disabled' : ''}>任命主將</button>`;
        }
        pop.appendChild(gStrip);
        const qgBtn = gStrip.querySelector('#btn-quick-gen');
        if (qgBtn && !swapLocked) qgBtn.addEventListener('click', () => { Sound.click(); openTalentPicker('general', lead.id, { mandatory: false }); });
      }

      const stats = document.createElement('div');
      stats.className = 'ctx-stats-row';
      stats.innerHTML = `
        <div class="ctx-stat-box"><div class="k">兵力/編制</div><div class="v" data-live="leg-tot">${tot}/${maxT}</div></div>
        <div class="ctx-stat-box"><div class="k">隨軍糧草</div><div class="v" data-live="leg-grain">${totGrain}/${maxGrain}</div></div>
        <div class="ctx-stat-box"><div class="k">綜合戰力</div><div class="v" data-live="leg-pow">${cPow}</div></div>
      `;
      pop.appendChild(stats);

      const acts = document.createElement('div');
      acts.className = 'ctx-btn-row';
      const bMarch = document.createElement('button');
      bMarch.className = 'act-btn primary';
      bMarch.textContent = noGenOnly ? '無將禁行' : (selList.length > 1 ? '聯軍行軍' : '行軍');
      bMarch.disabled = !anyReady || anyBattle;
      if (noGenOnly) bMarch.title = '軍團尚無主將，請先於「詳情」任命主將後方可行軍';
      bMarch.addEventListener('click', () => {
        Sound.click();
        state.selectedLegionIds = selList.map(x => x.id);
        state.marchMode = true;
        hidePopover();
        updateCommandPill();
      });
      acts.appendChild(bMarch);

      const bReorg = document.createElement('button');
      bReorg.className = 'act-btn';
      bReorg.textContent = '整編';
      bReorg.disabled = !canReorg;
      bReorg.title = canReorg ? '批次調整 2–8 營兵種編制' : (selList.length > 1 ? '請先點選單一軍團' : '須駐紮於己方有軍營城邑且非整訓/交戰中');
      bReorg.addEventListener('click', () => {
        Sound.click();
        hidePopover();
        openLegionReorgModal(lead.id);
      });
      acts.appendChild(bReorg);

      const bDet = document.createElement('button');
      bDet.className = 'act-btn';
      bDet.textContent = '詳情';
      bDet.addEventListener('click', () => {
        Sound.click();
        spec.id = lead.id;
        spec.detail = true;
        renderPopover();
      });
      acts.appendChild(bDet);
      pop.appendChild(acts);
      return;
    }

    // Stage 2: Full Legion Detail View
    const tot = Mil.totalTroops(l.troops);
    const head = document.createElement('div');
    head.className = 'ctx-head';
    head.innerHTML = `
      <div class="ctx-title-wrap">
        <div class="ctx-title-row" id="leg-title-row">
          <span class="ctx-title" id="leg-title-text">${escHtml(l.name)}</span>
          ${isMine ? '<button class="inline-rename-btn" id="btn-leg-rename" title="修改軍團名稱">更名</button>' : ''}
          <span class="ctx-badge">${l.isRoyalGuard ? '王師' : `${l.level} 階`} · ${l.trait.name}</span>
        </div>
        <div style="font-size:10.5px;color:var(--ink-muted);">${l.trait.desc} · 駐於 ${LGZ.getDisplayName(curNode)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:4px;">
        ${isMine ? '<button class="preset-btn" id="btn-leg-back" style="flex:0 0 auto;padding:2px 7px;">返回</button>' : ''}
        <button class="ctx-close" id="pop-close">×</button>
      </div>
    `;
    pop.appendChild(head);
    head.querySelector('#pop-close').addEventListener('click', () => { hidePopover(); });
    const backBtn = head.querySelector('#btn-leg-back');
    if (backBtn) backBtn.addEventListener('click', () => { Sound.click(); spec.detail = false; renderPopover(); });

    // Stacked / Co-located Legion Switcher (works for non-player & overlapping marching stacks)
    let switchList = [];
    if (Array.isArray(spec.stackedIds) && spec.stackedIds.length > 1) {
      switchList = spec.stackedIds.map(id => state.legions.find(x => x.id === id && !x.disbanded)).filter(Boolean);
    } else if (!isMine && l.targetNodeId === null) {
      switchList = state.legions.filter(x => !x.disbanded && x.nationId === l.nationId && x.nodeId === l.nodeId && x.targetNodeId === null);
    }
    if (switchList.length > 1) {
      const multiNation = new Set(switchList.map(x => x.nationId)).size > 1;
      const sumTr = switchList.reduce((s, x) => s + Mil.totalTroops(x.troops), 0);
      const sumMeta = document.createElement('div');
      sumMeta.style.cssText = 'font-size:10px;color:var(--ink-muted);margin:-2px 0 3px;display:flex;justify-content:space-between;';
      sumMeta.innerHTML = `<span>此處共 <strong>${switchList.length}</strong> 支部隊（點選切換檢視）</span><span>總兵力 ${sumTr}</span>`;
      pop.appendChild(sumMeta);
      const chipRow = document.createElement('div');
      chipRow.className = 'legion-chip-row';
      for (const xl of switchList) {
        const xNat = xl.nationId >= 0 ? state.nations[xl.nationId] : null;
        const dotHtml = (multiNation && xNat) ? `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${xNat.color.fill};margin-right:3px;vertical-align:middle;"></span>` : '';
        const chip = document.createElement('button');
        chip.className = 'legion-chip' + (xl.id === l.id ? ' active' : '');
        chip.innerHTML = `${dotHtml}${escHtml(xl.name)} ${Mil.totalTroops(xl.troops)}`;
        chip.addEventListener('click', () => {
          Sound.click();
          spec.id = xl.id;
          spec.stackedIds = switchList.map(z => z.id);
          renderPopover();
        });
        chipRow.appendChild(chip);
      }
      pop.appendChild(chipRow);
    }
    const renameBtn = head.querySelector('#btn-leg-rename');
    if (renameBtn) {
      renameBtn.addEventListener('click', () => {
        const row = head.querySelector('#leg-title-row');
        row.innerHTML = `<input type="text" class="inline-name-input" id="leg-rename" maxlength="8" value="${escHtml(l.name)}" style="width:118px;"><button class="inline-rename-btn" id="btn-leg-save">確認</button>`;
        const inp = row.querySelector('#leg-rename');
        const save = () => {
          if (Mil.renameLegion(l, inp.value)) { Sound.click(); updateCommandPill(); renderRoster(); }
          renderPopover();
        };
        row.querySelector('#btn-leg-save').addEventListener('click', save);
        inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') save(); else if (ev.key === 'Escape') renderPopover(); });
        inp.focus(); inp.select();
      });
    }

    // General Portrait & Banner right at the top of Legion Popover
    if (LGZ.Talents && (l.nationId >= 0 || l.isMinor)) {
      const gen = LGZ.Talents.getLegionGeneral(state, l);
      const lNat = l.nationId >= 0 ? state.nations[l.nationId] : null;
      const gCol = l.isMinor ? '#6e7075' : (lNat ? lNat.color.fill : '#a8382e');
      const swapLocked = !!(l.exiled || l.targetNodeId !== null || (state.battles[l.nodeId] && l.targetNodeId === null));
      const swapReason = l.exiled ? '潰歸途中不得易將' : (l.targetNodeId !== null ? '行軍途中不得易將' : '臨陣交戰不得易將');
      const gStrip = document.createElement('div');
      gStrip.className = 'legion-pop-head-gen';
      if (gen) {
        const isMonGen = gen.role === 'monarch';
        const monTitle = (lNat && lNat.isSuzerain) ? '天子' : '國君';
        const portRole = isMonGen ? (lNat && lNat.isSuzerain ? 'suzerain' : 'monarch') : 'general';
        const sal = isMonGen ? 0 : LGZ.Talents.getTalentSalary(gen);
        const swapBody = swapLocked
          ? '須待軍團結束交戰並停止行軍駐紮後，方可更換主將。'
          : (isMonGen ? `原主將 ${gen.name}（${monTitle}）將卸除軍權返回朝堂。` : `原主將 ${gen.name} 卸任後將退回都城成為在朝門客。`);
        gStrip.innerHTML = `
          ${renderPortraitBtn(gen, portRole, gCol, 46)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <strong style="font-size:12.5px;">${isMonGen ? `${monTitle}親征` : (l.isMinor ? '守將' : '主將')} · ${gen.name}</strong>
              ${isMine ? `<button class="preset-btn" style="flex:0 0 auto;padding:2px 7px;" id="btn-swap-gen" ${swapLocked ? 'disabled' : ''} data-act-title="${swapLocked ? swapReason : '撤換主將'}" data-act-body="${swapBody}" data-act-meta="${swapLocked ? '目前無法換將' : '在朝門客授印免另支聘金'}">換將</button>` : ''}
            </div>
            ${!l.isMinor ? `<div style="font-size:10px;color:var(--ink-muted);">${isMonGen ? '御駕親征（免另支俸祿）' : `俸祿 ${sal} 金/月`}</div>` : ''}
            ${renderTraitPills(gen.traits, 'general', isMonGen, gen.hobby)}
          </div>
        `;
      } else {
        gStrip.innerHTML = `<div class="talent-strip-main"><span style="font-size:11.5px;color:var(--ink-muted);">尚未任命主將</span></div>${isMine ? `<button class="preset-btn active" style="flex:0 0 auto;padding:3px 9px;" id="btn-swap-gen" ${swapLocked ? 'disabled' : ''} title="${swapLocked ? swapReason : ''}">任命主將</button>` : ''}`;
      }
      pop.appendChild(gStrip);
      const sgBtn = gStrip.querySelector('#btn-swap-gen');
      if (sgBtn && !swapLocked) sgBtn.addEventListener('click', () => { Sound.click(); openTalentPicker('general', l.id, { mandatory: false }); });
    }

    const cPow = Mil.getLegionCombatPower(state, l);
    const up = Mil.getLegionMonthlyUpkeep(l, state);
    const isMinorGar = !!(l.isMinor || l.nationId === -2);
    const starving = !isMinorGar && l.grain <= 0 && !l.isRoyalGuard && !((l.skills?.def || 0) >= 3);
    const stats = document.createElement('div');
    stats.className = 'ctx-stats-row';
    stats.innerHTML = `
      <div class="ctx-stat-box"><div class="k">兵力/編制</div><div class="v" data-live="leg-tot">${tot}/${l.maxTroops}</div></div>
      ${isMinorGar ? '' : `<div class="ctx-stat-box"><div class="k">隨軍糧草</div><div class="v" data-live="leg-grain" style="${starving ? 'color:var(--cinnabar);' : ''}">${Math.floor(l.grain)}/${l.maxGrain}</div></div>`}
      <div class="ctx-stat-box"><div class="k">綜合戰力</div><div class="v" data-live="leg-pow" style="${starving ? 'color:var(--cinnabar);' : ''}">${cPow}</div></div>
    `;
    pop.appendChild(stats);

    if (!isMinorGar) {
      const upRow = document.createElement('div');
      upRow.style.cssText = 'font-size:10.5px;font-family:var(--mono);color:var(--ink-secondary);display:flex;justify-content:space-between;background:rgba(255,255,255,0.48);padding:4px 8px;border-radius:7px;';
      upRow.innerHTML = `<span>每月耗糧 <strong style="color:var(--cinnabar);">-${up.grainPerMonth}</strong></span><span>每月軍餉 <strong style="color:var(--cinnabar);">-${up.goldPerMonth}金</strong></span>`;
      pop.appendChild(upRow);
    }

    if (l.exiled) {
      const exNote = document.createElement('div');
      exNote.style.cssText = 'font-size:11px;color:#8c231a;background:var(--cinnabar-soft);padding:5px 8px;border-radius:8px;line-height:1.45;';
      exNote.textContent = '潰歸途中：無視國界撤返本國，期間無法開戰或開霧，仍消耗隨軍糧草。';
      pop.appendChild(exNote);
    } else if (starving) {
      const stNote = document.createElement('div');
      stNote.style.cssText = 'font-size:10.5px;color:#8c231a;font-weight:600;';
      stNote.textContent = '▲ 糧草耗盡：野戰戰力折損為 75%，長期斷糧將被迫潰歸。';
      pop.appendChild(stNote);
    }

    const lNatComp = l.nationId >= 0 ? state.nations[l.nationId] : null;
    const cavShort = (lNatComp && lNatComp.isBarbarian) ? '騎' : '車';
    const compRow = document.createElement('div');
    compRow.style.cssText = 'font-size:11px;font-family:var(--mono);color:var(--ink-secondary);display:flex;justify-content:space-between;background:rgba(255,255,255,0.5);padding:5px 8px;border-radius:8px;';
    compRow.innerHTML = `<span>步 ${Math.floor(l.troops.inf || 0)}</span><span>弓 ${Math.floor(l.troops.arc || 0)}</span><span>械 ${Math.floor(l.troops.siege || 0)}</span><span>${cavShort} ${Math.floor(l.troops.cav || 0)}</span><span>銳 ${Math.floor(l.troops.elite || 0)}</span>`;
    pop.appendChild(compRow);

    if (l.isRoyalGuard) {
      const rgNote = document.createElement('div');
      rgNote.style.cssText = 'font-size:10.5px;color:#7a4f0c;background:rgba(202,155,46,0.16);border:1px solid rgba(181,128,36,0.35);padding:5px 8px;border-radius:8px;font-weight:600;';
      rgNote.textContent = '〔王師專屬〕耗糧大幅減免 · 軍餉 -35% · 攻防 +18% · 免斷糧減益';
      pop.appendChild(rgNote);
    }

    if (!isMine) return;

    const st = Mil.getReplenishStatus ? Mil.getReplenishStatus(state, l) : { active: inSafeFriendly, tone: inSafeFriendly ? 'jade' : 'muted', text: tot < l.maxTroops ? (inSafeFriendly ? '● 己方領土內自動抽調全國人口補員中' : '○ 返回己方城邑後將自動補員') : '' };
    const rn = document.createElement('div');
    rn.dataset.live = 'leg-replenish';
    const colMap = { jade: 'var(--jade)', amber: '#8a5a18', warn: 'var(--cinnabar)', muted: 'var(--ink-muted)' };
    rn.style.cssText = `font-size:10.5px;color:${colMap[st.tone] || 'var(--ink-muted)'};${(st && st.text) ? '' : 'display:none;'}`;
    rn.textContent = (st && st.text) ? st.text : '';
    pop.appendChild(rn);

    const sk = l.skills || { def: 0, atk: 0, log: 0 };
    const skTags = [];
    if (sk.def > 0) skTags.push(`堅陣${sk.def}`);
    if (sk.atk > 0) skTags.push(`銳進${sk.atk}`);
    if (sk.log > 0) skTags.push(`輜重${sk.log}`);
    const xpReq = l.level === 1 ? 100 : (l.level === 2 ? 180 : 280);
    const skSum = document.createElement('div');
    skSum.style.cssText = 'font-size:10.5px;color:var(--ink-secondary);display:flex;justify-content:space-between;';
    skSum.innerHTML = `<span>${skTags.length ? skTags.join(' · ') : '尚未習得軍團技藝'}</span><span style="font-family:var(--mono);">${l.isRoyalGuard ? '王師專屬' : (l.level >= 4 ? '滿級' : `經驗 ${Math.floor(l.xp || 0)}/${xpReq}`)}</span>`;
    pop.appendChild(skSum);

    if (l.skillPoints > 0) {
      const pLbl = document.createElement('div');
      pLbl.className = 'ctx-sec-lbl';
      pLbl.innerHTML = `<span style="color:var(--gold);">〔軍團晉階〕選擇技藝（餘 ${l.skillPoints} 點）</span>`;
      pop.appendChild(pLbl);
      const sg = document.createElement('div');
      sg.className = 'skill-grid';
      for (const bKey of ['def', 'atk', 'log']) {
        const tree = LGZ.LEGION_TREES[bKey];
        const curTier = sk[bKey] || 0;
        const nextMeta = tree.tiers[curTier];
        const btn = document.createElement('button');
        btn.className = 'skill-btn';
        btn.disabled = !nextMeta;
        btn.innerHTML = nextMeta
          ? `<div class="sk-hd" style="color:${tree.color};">${tree.name}·${nextMeta.title}</div><div class="sk-ds">${nextMeta.desc}</div>`
          : `<div class="sk-hd">${tree.name} 已滿</div>`;
        if (nextMeta) {
          btn.addEventListener('click', () => {
            if (Mil.pickLegionSkill(l, bKey)) {
              Sound.chime(); renderPopover(); renderRoster();
            }
          });
        }
        sg.appendChild(btn);
      }
      pop.appendChild(sg);
    }

    // Action Buttons
    const acts = document.createElement('div');
    acts.className = 'ctx-btn-row';
    const inBattleNow = !!(state.battles[l.nodeId] && l.targetNodeId === null);
    if (l.mobilizeRem <= 0 && !inBattleNow && !l.exiled) {
      const mChk = Mil.canLegionMarch ? Mil.canLegionMarch(state, l) : { ok: true };
      const bMarch = document.createElement('button');
      bMarch.className = 'act-btn primary';
      bMarch.textContent = mChk.ok ? '出征行軍' : '無將禁行';
      bMarch.disabled = !mChk.ok;
      if (!mChk.ok) bMarch.title = mChk.msg || mChk.reason || '無主將無法行軍';
      bMarch.addEventListener('click', () => {
        Sound.click();
        state.selectedLegionIds = [l.id];
        state.marchMode = true;
        updateCommandPill();
        hidePopover();
      });
      acts.appendChild(bMarch);
    }
    const canReorgDet = inSafeFriendly && l.mobilizeRem <= 0 && !l.exiled && Mil.getRecruitSpeedMul(state, pid, curNode) > 0;
    if (canReorgDet) {
      const bReorg = document.createElement('button');
      bReorg.className = 'act-btn';
      bReorg.textContent = '整編';
      bReorg.addEventListener('click', () => {
        Sound.click();
        hidePopover();
        openLegionReorgModal(l.id);
      });
      acts.appendChild(bReorg);
    }
    const bDis = document.createElement('button');
    bDis.className = 'act-btn danger';
    bDis.textContent = '遣散歸農';
    bDis.dataset.actTitle = inBattleNow ? '交戰中不得遣散' : '遣散歸農';
    bDis.dataset.actBody = inBattleNow
      ? '軍團正臨陣交鋒，無法臨陣裁撤。'
      : `解散本軍團並將現有 ${Math.round(tot)} 名兵丁按比例歸還全國城邑人口；軍團等級與技藝保留，日後可於軍營 75 折召回。`;
    bDis.dataset.actMeta = '主將退回都城為門客';
    bDis.disabled = inBattleNow || !!state.battles[l.nodeId];
    bDis.addEventListener('click', () => {
      Sound.click();
      Mil.disbandLegion(state, l);
      state.selectedLegionIds = (state.selectedLegionIds || []).filter(id => id !== l.id);
      hidePopover(); updateTopBar(); updateCommandPill(); renderRoster();
    });
    acts.appendChild(bDis);
    pop.appendChild(acts);
  }

  function openLegionReorgModal(legionId) {
    const l = state.legions.find(x => x.id === legionId && !x.disbanded && x.nationId === state.playerNationId);
    if (!l) return;
    const stepSz = LGZ.LEGION_RULES.stepSize || 250;
    const uKeys = Mil.UNIT_KEYS || ['inf', 'arc', 'siege', 'cav', 'elite'];
    const camps = {
      inf: Math.round((l.targetComp?.inf || 0) / stepSz),
      arc: Math.round((l.targetComp?.arc || 0) / stepSz),
      cav: Math.round((l.targetComp?.cav || 0) / stepSz),
      siege: Math.round((l.targetComp?.siege || 0) / stepSz),
      elite: Math.round((l.targetComp?.elite || 0) / stepSz)
    };
    const isMyBarb = !!(state.nations[l.nationId] && state.nations[l.nationId].isBarbarian);
    const titleEl = document.getElementById('reorg-modal-title');
    const bodyEl = document.getElementById('reorg-modal-body');
    if (titleEl) titleEl.textContent = `整編軍團 · ${l.name}`;
    const render = () => {
      const totCamps = uKeys.reduce((s, k) => s + (camps[k] || 0), 0);
      const prev = Mil.getReorgPreview ? Mil.getReorgPreview(state, l, camps) : { goldCost: 0, addedCamps: 0, removedCamps: 0, totalCamps: totCamps, newGrainPerMonth: 0, newGoldPerMonth: 0 };
      const nat = state.nations[l.nationId];
      const noChange = prev.addedCamps === 0 && prev.removedCamps === 0;
      const lackGold = (nat?.gold || 0) < prev.goldCost;
      bodyEl.innerHTML = '';
      const rowsWrap = document.createElement('div');
      rowsWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      for (const k of uKeys) {
        const uMeta = LGZ.getUnitMeta ? LGZ.getUnitMeta(k, isMyBarb) : LGZ.UNITS[k];
        if (!uMeta) continue;
        const isUnlocked = Mil.isUnitUnlocked ? !!Mil.isUnitUnlocked(state, l.nationId, k) : true;
        const lockReason = uMeta.reqArmory ? `需 ${uMeta.reqArmory} 級武庫` : '未解鎖';
        const gCost = Math.round(stepSz * uMeta.goldCost);
        const row = document.createElement('div');
        row.className = 'reorg-row';
        if (!isUnlocked) row.style.opacity = '0.58';
        row.innerHTML = `
          <div>
            <strong style="font-size:12.5px;">${uMeta.name}</strong>${!isUnlocked ? ` <small style="color:var(--cinnabar);">(${lockReason})</small>` : ''}
            <div style="font-size:10.5px;color:var(--ink-muted);">每營 ${stepSz} 人 · 增編 ${gCost} 金 ／ 裁撤遣散費 20 金</div>
          </div>
          <div class="reorg-stepper">
            <button class="reorg-step-btn" data-k="${k}" data-d="-1" ${camps[k] <= 0 || totCamps <= 2 ? 'disabled' : ''}>−</button>
            <span class="reorg-count">${camps[k]}</span>
            <button class="reorg-step-btn" data-k="${k}" data-d="1" ${(!isUnlocked || totCamps >= 8) ? 'disabled' : ''}>+</button>
          </div>
        `;
        rowsWrap.appendChild(row);
      }
      bodyEl.appendChild(rowsWrap);
      rowsWrap.querySelectorAll('.reorg-step-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          Sound.click();
          const k = btn.dataset.k;
          const d = Number(btn.dataset.d);
          const nextTot = totCamps + d;
          if (camps[k] + d < 0 || nextTot < 2 || nextTot > 8) return;
          camps[k] += d;
          render();
        });
      });
      const sumBox = document.createElement('div');
      sumBox.style.cssText = 'font-size:11.5px;background:rgba(255,255,255,0.58);border:1px solid rgba(120,106,86,0.22);border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;';
      sumBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;"><span>調整後總編制</span><strong>${totCamps} / 8 營（${totCamps * stepSz} 人）</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>本次整編費用</span><strong style="color:${lackGold ? 'var(--cinnabar)' : 'var(--gold)'};">${prev.goldCost} 金${prev.addedCamps || prev.removedCamps ? `（+${prev.addedCamps}營 / -${prev.removedCamps}營）` : ''}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>整編後月耗</span><strong style="font-family:var(--mono);">-${prev.newGrainPerMonth} 糧 · -${prev.newGoldPerMonth} 金/月</strong></div>
      `;
      bodyEl.appendChild(sumBox);
      const actRow = document.createElement('div');
      actRow.className = 'ctx-btn-row';
      const okBtn = document.createElement('button');
      okBtn.className = 'act-btn primary';
      const reorgGrainBlock = prev.addedCamps > 0 && (nat?.grainStatus === 'yellow' || nat?.grainStatus === 'red');
      const reorgBlock = noChange ? '尚未調整編制'
        : ((nat?.gold || 0) < 0 ? '國庫虧空，暫停整編'
        : (reorgGrainBlock ? '糧儲告急，暫停增編'
        : (lackGold ? `國庫不足（需 ${prev.goldCost} 金）` : ''))); 
      okBtn.textContent = reorgBlock || `確認整編（${prev.goldCost} 金）`;
      okBtn.disabled = !!reorgBlock;
      okBtn.addEventListener('click', () => {
        if (Mil.reorgLegion(state, l, camps, pushEvent, null)) {
          Sound.chime();
          closeModalById('legion-reorg-modal');
          if (state.ctxPopover && state.ctxPopover.kind === 'legion') renderPopover();
          updateTopBar(); updateCommandPill(); renderRoster();
        }
      });
      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'act-btn';
      cancelBtn.textContent = '取消';
      cancelBtn.addEventListener('click', () => { Sound.click(); closeModalById('legion-reorg-modal'); });
      actRow.appendChild(okBtn);
      actRow.appendChild(cancelBtn);
      bodyEl.appendChild(actRow);
    };
    render();
    openOverlayModal('legion-reorg-modal');
  }

  /* ==================== MULTI-LEGION GARRISON PICKER POPOVER ==================== */
  function renderGarrisonPickPopover(pop, spec) {
    const n = state.nodes[spec.id];
    const legions = (spec.legionIds || []).map(id => state.legions.find(l => l.id === id && !l.disbanded)).filter(Boolean);
    const readyIds = legions.filter(l => l.mobilizeRem <= 0 && !(state.battles[l.nodeId] && l.targetNodeId === null)).map(l => l.id);
    const sumPow = legions.reduce((s, l) => s + Mil.getLegionCombatPower(state, l), 0);
    const head = document.createElement('div');
    head.className = 'ctx-head';
    head.innerHTML = `<div class="ctx-title-wrap"><div class="ctx-title">${LGZ.getDisplayName(n)} 駐軍（${legions.length} 支）</div><div style="font-size:10.5px;color:var(--ink-muted);">綜合戰力 ${sumPow} · 勾選或 Shift 多選</div></div><button class="ctx-close" id="pop-close">×</button>`;
    pop.appendChild(head);
    head.querySelector('#pop-close').addEventListener('click', hidePopover);

    if (readyIds.length > 1) {
      const btnAll = document.createElement('button');
      btnAll.className = 'act-btn primary';
      btnAll.textContent = `全選駐軍出發（${readyIds.length} 支 · 戰力 ${sumPow}）`;
      btnAll.addEventListener('click', () => {
        Sound.click();
        state.selectedLegionIds = [...readyIds];
        hidePopover();
        updateCommandPill();
        renderRoster();
      });
      pop.appendChild(btnAll);
    }

    const pNat = state.nations[state.playerNationId];
    const pCol = pNat ? pNat.color.fill : '#a8382e';
    for (const l of legions) {
      const checked = (state.selectedLegionIds || []).includes(l.id);
      const gen = LGZ.Talents ? LGZ.Talents.getLegionGeneral(state, l) : null;
      const row = document.createElement('div');
      row.className = 'roster-item';
      if (checked) row.style.cssText = 'border-color:var(--gold);background:rgba(181,128,36,0.12);';
      row.innerHTML = `
        <div style="display:flex;gap:7px;align-items:center;">
          ${gen ? renderPortraitBtn(gen, 'general', pCol, 32) : ''}
          <div style="flex:1;min-width:0;">
            <div class="roster-item-top">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;" data-chk-wrap="1">
                <input type="checkbox" ${checked ? 'checked' : ''} style="accent-color:var(--gold);">
                <span>${escHtml(l.name)}</span>
              </label>
              <span style="font-family:var(--mono);">${Mil.totalTroops(l.troops)}/${l.maxTroops}</span>
            </div>
            <div class="roster-item-sub"><span>${gen ? `${gen.name} · ` : ''}${l.isRoyalGuard ? '王師' : `${l.level} 階`} · 戰力 ${Mil.getLegionCombatPower(state, l)}</span><span>單獨指揮 ›</span></div>
          </div>
        </div>
      `;
      const cb = row.querySelector('input[type="checkbox"]');
      row.querySelector('[data-chk-wrap]').addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        Sound.click();
        const idx = state.selectedLegionIds.indexOf(l.id);
        if (cb.checked && idx < 0) state.selectedLegionIds.push(l.id);
        else if (!cb.checked && idx >= 0) state.selectedLegionIds.splice(idx, 1);
        updateCommandPill();
        renderPopover();
        renderRoster();
      });
      row.addEventListener('click', (e) => { Sound.click(); selectLegion(l.id, false, !e.shiftKey, e.shiftKey); });
      pop.appendChild(row);
    }
  }

  /* ==================== BATTLE FLOATING POPOVER (CAMPAIGN PHASING) ==================== */
  function renderBattlePopover(pop, spec) {
    const n = state.nodes[spec.id];
    const b = state.battles[spec.id];
    if (!n || !b) { hidePopover(); return; }
    const pid = state.playerNationId;

    const atkLegions = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === n.id && l.targetNodeId === null);
    const defLegions = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === n.id && l.targetNodeId === null);
    const atkTot = atkLegions.reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
    const defTot = defLegions.reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
    const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
    const defNat = b.defId >= 0 ? state.nations[b.defId] : null;
    const atkName = atkNat ? atkNat.name : '攻方';
    const defName = defNat ? defNat.name : '地方城邑';

    const head = document.createElement('div');
    head.className = 'ctx-head';
    head.innerHTML = `
      <div class="ctx-title-wrap">
        <div class="ctx-title-row">
          <span class="ctx-title">${LGZ.getDisplayName(n)}會戰</span>
          <span class="ctx-badge" data-live="bat-phase" style="background:var(--cinnabar-soft);color:#8c231a;">第 ${b.rounds + 1} 陣 · ${b.phaseText}</span>
        </div>
        <div style="font-size:10.5px;color:var(--ink-muted);">${atkName}（攻） vs ${defName}（守）</div>
      </div>
      <button class="ctx-close" id="pop-close">×</button>
    `;
    pop.appendChild(head);
    head.querySelector('#pop-close').addEventListener('click', hidePopover);

    // VS Dual-Portrait Header (攻方主將 vs 守方主將/城主)
    if (LGZ.Talents) {
      const atkGen = atkLegions.map(l => LGZ.Talents.getLegionGeneral(state, l)).find(Boolean) || null;
      const defGen = defLegions.map(l => LGZ.Talents.getLegionGeneral(state, l)).find(Boolean) || LGZ.Talents.getCityGovernor(state, n.id) || null;
      const atkCol = atkNat ? atkNat.color.fill : '#a8382e';
      const defCol = defNat ? defNat.color.fill : '#6e7075';
      const vsRow = document.createElement('div');
      vsRow.className = 'battle-vs-row';
      vsRow.innerHTML = `
        <div class="battle-side">
          ${atkGen ? renderPortraitBtn(atkGen, 'general', atkCol, 38) : ''}
          <div style="min-width:0;"><div style="font-size:11.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${atkGen ? atkGen.name : atkName}</div><div style="font-size:10px;color:var(--ink-muted);">攻方主將</div></div>
        </div>
        <span class="battle-vs-badge">VS</span>
        <div class="battle-side def">
          ${defGen ? renderPortraitBtn(defGen, defGen.role === 'governor' ? 'governor' : 'general', defCol, 38) : ''}
          <div style="min-width:0;"><div style="font-size:11.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${defGen ? defGen.name : defName}</div><div style="font-size:10px;color:var(--ink-muted);">${defGen && defGen.role === 'governor' ? '守城城主' : '守方主將'}</div></div>
        </div>
      `;
      pop.appendChild(vsRow);
    }

    const stats = document.createElement('div');
    stats.className = 'ctx-stats-row';
    stats.innerHTML = `
      <div class="ctx-stat-box"><div class="k">攻方兵力</div><div class="v" data-live="bat-atk">${atkTot}</div></div>
      <div class="ctx-stat-box"><div class="k">守軍兵力</div><div class="v" data-live="bat-def">${defTot}</div></div>
      <div class="ctx-stat-box"><div class="k">城防耐久</div><div class="v" data-live="bat-wall">${Math.round(b.garrisonHp)}</div></div>
    `;
    pop.appendChild(stats);

    if (n.level > 0) {
      const passSup = n.isPass && Mil.isPassSupplied(state, n);
      const sg = document.createElement('div');
      sg.setAttribute('data-live', 'bat-supply');
      sg.style.cssText = `font-size:11px;color:${passSup ? 'var(--jade)' : 'var(--ink-secondary)'};font-weight:${passSup ? '600' : '400'};`;
      sg.textContent = passSup
        ? `糧道暢通（鄰城接應，無法斷糧） · 城內餘糧 ${Math.floor(n.grain)}`
        : `${n.isPass ? '孤懸敵境 · ' : ''}圍城斷糧中 · 城內餘糧 ${Math.floor(n.grain)}`;
      pop.appendChild(sg);
    }

    const playerInvolved = (b.atkId === pid && atkLegions.length > 0) || (b.defId === pid && defLegions.length > 0);
    const actRow = document.createElement('div');
    actRow.className = 'ctx-btn-row';
    const btnWatch = document.createElement('button');
    btnWatch.className = 'act-btn primary';
    btnWatch.textContent = '觀戰推演';
    btnWatch.addEventListener('click', () => {
      Sound.click();
      hidePopover();
      openBattleModal(n.id);
    });
    actRow.appendChild(btnWatch);
    if (playerInvolved) {
      const myBatLegs = b.atkId === pid ? atkLegions : defLegions;
      const retOk = b.rounds >= 2 && myBatLegs.some(l => !Mil.canRetreatLegion || Mil.canRetreatLegion(l));
      const retReason = b.rounds < 2 ? '交鋒滿 2 合後方可撤軍' : '殘部兵力過少（低於 15% 或 80 人），無法脫身';
      const btnRet = document.createElement('button');
      btnRet.className = 'act-btn danger';
      btnRet.textContent = retOk ? '撤軍' : (b.rounds < 2 ? `撤軍（${b.rounds}/2）` : '無法撤軍');
      if (!retOk) btnRet.title = retReason;
      btnRet.disabled = !retOk;
      btnRet.addEventListener('click', () => {
        if (Mil.triggerRetreat(state, pid, n.id, (msg) => pushEvent({ title: msg, severity: 'important', nodeId: n.id, nationId: pid }))) {
          Sound.gong();
          hidePopover();
        }
      });
      actRow.appendChild(btnRet);
    }
    pop.appendChild(actRow);
  }

  /* ==================== BATTLE VIEWER MODAL (上圖下文：三拍示意動畫 + 逐回合流水) ==================== */
  let _lastBattleLogRound = -1;
  let _battleModalEndedRendered = false;
  function openBattleModal(nodeId) {
    const b = state.battles[nodeId];
    if (!b) return;
    state.activeBattleModalNodeId = nodeId;
    state.pendingBattleNextCaptureNodeId = null;
    state.battleEndAutoAdvanceAt = 0;
    _lastBattleLogRound = -1;
    _battleModalEndedRendered = false;
    const btnClose = document.getElementById('btn-battle-close');
    if (btnClose) { btnClose.textContent = '關閉'; btnClose.style.color = ''; btnClose.style.borderColor = ''; }
    renderBattleModalLog(nodeId, true);
    drawBattleModalViz(nodeId);
    openOverlayModal('battle-modal');
  }

  function exitBattleModalAndContinue() {
    const pendingCapId = state.pendingBattleNextCaptureNodeId;
    state.pendingBattleNextCaptureNodeId = null;
    state.battleEndAutoAdvanceAt = 0;
    state.activeBattleModalNodeId = null;
    _battleModalEndedRendered = false;
    closeModalById('battle-modal');
    if (pendingCapId !== null && pendingCapId !== undefined) {
      const nd = state.nodes[pendingCapId];
      if (nd && nd.pendingRaze && nd.ownerId === state.playerNationId && nd.level > 0) {
        openCaptureModal(pendingCapId);
        state.activeDecisionModal = { kind: 'capture_city', modalId: 'capture-modal' };
        return;
      }
    }
    flushModalQueue();
  }

  function collectBattleSideMods(sideLegs, sideNat, sideGen, sideGov, isDefendingCity) {
    const pills = [];
    const seen = new Set();
    const pushPill = (text, cls, tname, tdesc) => {
      if (seen.has(text)) return;
      seen.add(text);
      pills.push({ text, cls, tname: tname || text, tdesc: tdesc || text });
    };
    if (sideGen && LGZ.Talents) {
      const isMonGen = sideGen.role === 'monarch';
      for (const tid of (sideGen.traits || [])) {
        const tr = LGZ.Talents.TRAIT_MAP[tid];
        if (!tr) continue;
        if (LGZ.Talents.isTraitActiveForRole(tr, sideGen.role, false, isMonGen) && (tr.cat === 'military' || tr.cat === 'national' || tr.cat === 'flaw')) {
          pushPill(tr.name, tr.cat === 'flaw' ? 'warn' : 'buff', `${sideGen.name} · ${tr.name}`, tr.desc);
        }
      }
    }
    if (isDefendingCity && sideGov && sideGov !== sideGen && LGZ.Talents) {
      for (const tid of (sideGov.traits || [])) {
        const tr = LGZ.Talents.TRAIT_MAP[tid];
        if (!tr) continue;
        if (LGZ.Talents.isTraitActiveForRole(tr, sideGov.role, sideGov.role === 'monarch', false) && (tr.mods && (tr.mods.defPct || tr.mods.siegeDrainPct))) {
          pushPill(`城主·${tr.name}`, 'buff', `${sideGov.name} · ${tr.name}`, tr.desc);
        }
      }
    }
    if (sideLegs.some(l => l.isRoyalGuard)) {
      pushPill('王師 +18%', 'gold', '天子王師', '天子禁軍戰力加成 +18%，且無斷糧折損。');
    }
    if (sideLegs.some(l => l.trait && l.trait.id === 'breaker')) {
      pushPill('軍制·破陣', 'gold', '軍團特質 · 破陣', '攻城與衝鋒傷害額外提升 +15%。');
    }
    if (sideLegs.some(l => l.trait && l.trait.id === 'steadfast')) {
      pushPill('軍制·善守', 'gold', '軍團特質 · 善守', '防守戰損 -12%。');
    }
    if (sideLegs.some(l => l.skills && l.skills.atk >= 3)) {
      pushPill('摧枯拉朽', 'buff', '軍團技藝 · 摧枯拉朽', '追加城垣重擊，勝戰回氣奪糧。');
    } else if (sideLegs.some(l => l.skills && l.skills.atk >= 2)) {
      pushPill('破陣', 'buff', '軍團技藝 · 破陣', '戰車／胡騎與輜械傷害 +18%。');
    } else if (sideLegs.some(l => l.skills && l.skills.atk >= 1)) {
      pushPill('鋒銳', 'buff', '軍團技藝 · 鋒銳', '全軍交鋒傷害 +10%。');
    }
    if (sideLegs.some(l => l.skills && l.skills.def >= 3)) {
      pushPill('不動如山', 'buff', '軍團技藝 · 不動如山', '撤軍零殿後折損，斷糧交鋒戰力不衰。');
    } else if (sideLegs.some(l => l.skills && l.skills.def >= 2)) {
      pushPill('鐵壁', 'buff', '軍團技藝 · 鐵壁', '後排弓械受損 -18%。');
    } else if (sideLegs.some(l => l.skills && l.skills.def >= 1)) {
      pushPill('固守', 'buff', '軍團技藝 · 固守', '全軍戰損 -10%。');
    }
    const starved = sideLegs.some(l => l.grain <= 0 && !l.isRoyalGuard && !l.isMinor && l.nationId !== -2 && !(l.skills && l.skills.def >= 3));
    if (starved) {
      pushPill('斷糧 -25%', 'warn', '軍糧告罄', '軍團無糧可炊，全軍戰力折損 25%。');
    }
    if (sideNat && sideNat.gold < -100) {
      pushPill('國庫虧空 -10%', 'warn', '國庫虧空', '軍餉不繼，士氣低落，戰力折損 10%。');
    }
    return pills.slice(0, 5);
  }

  function renderBattleCommandBanner(nodeId, b, atkLegs, defLegs, endedSum) {
    const el = document.getElementById('battle-cmd-banner');
    if (!el) return;
    const n = state.nodes[nodeId];
    const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
    const defNat = b.defId >= 0 ? state.nations[b.defId] : null;
    const atkName = atkNat ? atkNat.name : '攻方';
    const defName = defNat ? defNat.name : '城邑守軍';
    const atkCol = atkNat ? atkNat.color.fill : '#2f7d5b';
    const defCol = defNat ? defNat.color.fill : '#a8382e';

    const pickLead = (legs, fallbackId) => {
      let best = null, bestT = -1;
      for (const l of legs) {
        const g = LGZ.Talents ? LGZ.Talents.getLegionGeneral(state, l) : null;
        if (g) {
          const t = Mil.totalTroops(l.troops);
          if (t > bestT) { bestT = t; best = g; }
        }
      }
      if (best) return best;
      return (fallbackId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, fallbackId) : null;
    };

    const atkGen = pickLead(atkLegs, endedSum ? endedSum.leadAtkGenId : b.leadAtkGenId);
    const defLegGen = pickLead(defLegs, endedSum ? endedSum.leadDefGenId : b.leadDefGenId);
    const defGov = LGZ.Talents
      ? ((endedSum && endedSum.defGovId) ? LGZ.Talents.getTalentById(state, endedSum.defGovId) : (n && n.level > 0 && n.ownerId === b.defId ? LGZ.Talents.getCityGovernor(state, nodeId) : null))
      : null;
    const defLead = defLegGen || defGov;

    const atkCount = endedSum ? (endedSum.atkLegCount || 0) : atkLegs.length;
    const defCount = endedSum ? (endedSum.defLegCount || 0) : defLegs.length;
    const atkFallen = (endedSum && endedSum.atkFallen) ? endedSum.atkFallen : [];
    const defFallen = (endedSum && endedSum.defFallen) ? endedSum.defFallen : [];

    const renderSideHtml = (isDef, natName, col, lead, isGovLead, legCount, mods, fallenList, extraGov) => {
      const leadFallen = lead ? (fallenList.find(f => f.id === lead.id) || (!lead.alive ? { id: lead.id, name: lead.name, tag: (isGovLead || lead.deathCause === 'siege') ? '殉城' : '陣亡' } : null)) : null;
      const otherFallen = fallenList.filter(f => !lead || f.id !== lead.id);
      const roleLbl = lead
        ? `${isDef ? (isGovLead ? '守城城主' : '守方主將') : '攻方主將'}${legCount > 1 ? ` · 統 ${legCount} 軍` : ''}`
        : `${isDef ? (n && n.level > 0 ? '城防守卒' : '偏裨代領') : '偏裨代領'}${legCount > 1 ? ` · ${legCount} 軍` : ''}`;
      const portHtml = lead
        ? `<div class="bcmd-portrait-wrap${leadFallen ? ' is-fallen' : ''}">${renderPortraitBtn(lead, isGovLead ? 'governor' : (lead.role === 'monarch' ? 'monarch' : 'general'), col, 42)}${leadFallen ? `<span class="bcmd-fallen-seal">${leadFallen.tag}</span>` : ''}</div>`
        : `<div class="bcmd-crest" style="background:${col};">${natName[0] || '軍'}</div>`;
      const modsHtml = mods.length
        ? `<div class="bcmd-mods">${mods.map(m => `<span class="bcmd-pill ${m.cls}" data-tname="${m.tname}" data-tcat="戰場加成" data-tdesc="${m.tdesc}">${m.text}</span>`).join('')}</div>`
        : '';
      const subGovNote = (isDef && !isGovLead && extraGov)
        ? `<div class="bcmd-role">城主：${extraGov.name}${!extraGov.alive ? '（殉城）' : ''}</div>`
        : '';
      const casHtml = otherFallen.length
        ? `<div class="bcmd-casualty">${otherFallen.map(f => `${f.name} ${f.tag}`).join(' · ')}</div>`
        : '';
      return `
        <div class="bcmd-side${isDef ? ' def' : ''}">
          <div class="bcmd-head">
            ${portHtml}
            <div class="bcmd-meta">
              <div class="bcmd-name">${lead ? lead.name : natName}</div>
              <div class="bcmd-role">${roleLbl}</div>
              ${subGovNote}
            </div>
          </div>
          ${modsHtml}
          ${casHtml}
        </div>
      `;
    };

    const atkMods = collectBattleSideMods(atkLegs, atkNat, atkGen, null, false);
    const defMods = collectBattleSideMods(defLegs, defNat, defLegGen, defGov, !!(n && n.level > 0));
    el.innerHTML = `
      ${renderSideHtml(false, atkName, atkCol, atkGen, false, atkCount, atkMods, atkFallen, null)}
      <div class="bcmd-vs-col">
        <span class="battle-vs-badge">VS</span>
      </div>
      ${renderSideHtml(true, defName, defCol, defLead, !defLegGen && !!defGov, defCount, defMods, defFallen, defGov)}
    `;
  }

  function drawBattleEndedOverlay(sum) {
    const cv = document.getElementById('battle-viz-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.save();
    ctx.fillStyle = 'rgba(244, 239, 226, 0.84)';
    ctx.fillRect(0, 0, W, H);
    const headline = sum ? (sum.truceEnded ? '雙方停戰議和' : (sum.attackerWon ? `${sum.atkName}克捷` : `${sum.defName}守禦告捷`)) : '會戰已分勝負';
    const allFallen = sum ? [...(sum.atkFallen || []), ...(sum.defFallen || [])] : [];
    const subline = sum ? (sum.truceEnded ? `共交鋒 ${sum.rounds} 合 · 罷兵休戰` : `共交鋒 ${sum.rounds} 合 · 鳴金收陣`) : '戰事已歇';
    ctx.fillStyle = '#2d261e';
    ctx.font = '700 22px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(headline, W * 0.5, allFallen.length ? H * 0.42 : H * 0.48);
    ctx.fillStyle = '#736757';
    ctx.font = '600 12px "Noto Serif TC", serif';
    ctx.fillText(subline, W * 0.5, allFallen.length ? H * 0.56 : H * 0.64);
    if (allFallen.length) {
      ctx.fillStyle = '#a8382e';
      ctx.font = '700 11.5px "Noto Serif TC", serif';
      const casText = allFallen.slice(0, 3).map(f => `${f.name}${f.tag}`).join(' · ');
      ctx.fillText(`將領折損：${casText}`, W * 0.5, H * 0.72);
    }
    ctx.restore();
  }

  function tickBattleModal() {
    const nid = state.activeBattleModalNodeId;
    if (nid === undefined || nid === null) return;
    const modal = document.getElementById('battle-modal');
    if (!modal || !modal.classList.contains('open')) {
      state.activeBattleModalNodeId = null;
      _battleModalEndedRendered = false;
      return;
    }
    const b = state.battles[nid];
    if (!b) {
      const btnRet = document.getElementById('btn-battle-retreat');
      if (btnRet) { btnRet.classList.add('hidden'); btnRet.disabled = true; }
      const sum = state.lastBattleSummary && state.lastBattleSummary[nid];
      if (!_battleModalEndedRendered) {
        _battleModalEndedRendered = true;
        const sub = document.getElementById('battle-modal-sub');
        if (sub) sub.textContent = sum ? `${sum.atkName}（攻） vs ${sum.defName}（守） · ${sum.truceEnded ? '議和罷兵' : (sum.attackerWon ? `${sum.atkName}勝` : `${sum.defName}勝`)}` : '會戰已分勝負';
        const tag = document.getElementById('battle-phase-tag');
        if (tag) tag.textContent = sum ? `第 ${sum.rounds} 合 · ${sum.truceEnded ? '罷兵' : '戰畢'}` : '戰畢';
        if (sum) {
          renderBattleModalLog(nid, true, sum);
        }
        drawBattleEndedOverlay(sum);
      }
      const bioOpen = !!(document.getElementById('bio-modal') && document.getElementById('bio-modal').classList.contains('open'));
      if (bioOpen && state.battleEndAutoAdvanceAt > 0) state.battleEndAutoAdvanceAt = 0;
      const btnClose = document.getElementById('btn-battle-close');
      if (state.pendingBattleNextCaptureNodeId === nid) {
        if (state.battleEndAutoAdvanceAt > 0) {
          const remSec = Math.ceil((state.battleEndAutoAdvanceAt - Date.now()) / 1000);
          if (remSec <= 0) {
            exitBattleModalAndContinue();
            return;
          }
          if (btnClose) {
            btnClose.textContent = `前往破城處置（${remSec}s）`;
            btnClose.style.color = '#1f5c41';
            btnClose.style.borderColor = 'rgba(47,125,91,0.55)';
          }
        } else if (btnClose) {
          btnClose.textContent = '前往破城處置';
          btnClose.style.color = '#1f5c41';
          btnClose.style.borderColor = 'rgba(47,125,91,0.55)';
        }
      } else if (btnClose) {
        btnClose.textContent = '退出觀戰';
      }
      return;
    }
    if (b.rounds !== _lastBattleLogRound) {
      renderBattleModalLog(nid, false);
    }
    drawBattleModalViz(nid);
  }

  function unitLabelFor(unitKey, isBarb) {
    if (unitKey === 'wall') return '城防';
    const meta = LGZ.getUnitMeta ? LGZ.getUnitMeta(unitKey, isBarb) : (LGZ.UNITS[unitKey] || { name: unitKey });
    return meta.name;
  }

  function renderBattleModalLog(nodeId, force, endedSum) {
    const n = state.nodes[nodeId];
    const b = state.battles[nodeId] || (endedSum ? { rounds: endedSum.rounds, atkId: endedSum.atkId, defId: endedSum.defId, history: endedSum.history, maxGarrisonHp: endedSum.maxGarrisonHp, garrisonHp: 0, phaseText: '戰畢' } : null);
    if (!n || !b) return;
    _lastBattleLogRound = b.rounds;
    const pid = state.playerNationId;
    const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
    const defNat = b.defId >= 0 ? state.nations[b.defId] : null;
    const atkName = atkNat ? atkNat.name : '攻方';
    const defName = defNat ? defNat.name : '城邑守軍';
    const isAtkBarb = !!(atkNat && atkNat.isBarbarian);
    const isDefBarb = !!(defNat && defNat.isBarbarian);

    document.getElementById('battle-modal-title').textContent = `${LGZ.getDisplayName(n)} · 戰陣推演`;
    if (!endedSum) {
      document.getElementById('battle-modal-sub').textContent = `${atkName}（攻） vs ${defName}（守）`;
      document.getElementById('battle-phase-tag').textContent = `第 ${b.rounds} 合 · ${b.phaseText || '交鋒中'}`;
    }
    const atkLegs0 = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === nodeId && l.targetNodeId === null);
    const defLegs0 = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === nodeId && l.targetNodeId === null);
    renderBattleCommandBanner(nodeId, b, atkLegs0, defLegs0, endedSum);

    const atkLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === nodeId && l.targetNodeId === null);
    const defLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === nodeId && l.targetNodeId === null);
    const uKeys = Mil.UNIT_KEYS || ['inf', 'arc', 'siege', 'cav', 'elite'];
    const sumL = (list) => list.reduce((a, l) => {
      for (const k of uKeys) a[k] += (l.troops[k] || 0);
      return a;
    }, { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 });
    const aC = sumL(atkLegs), dC = sumL(defLegs);
    const fmtC = (c, barb) => uKeys
      .filter(k => Math.round(c[k] || 0) > 0)
      .map(k => `${unitLabelFor(k, barb)} ${Math.round(c[k] || 0)}`).join(' · ') || '無';
    const strip = document.getElementById('battle-summary-strip');
    if (strip) {
      strip.innerHTML = `
        <span><strong>${atkName}</strong>：${fmtC(aC, isAtkBarb)}</span>
        <span><strong>${defName}</strong>：${fmtC(dC, isDefBarb)}${b.maxGarrisonHp > 0 ? ` ｜ 城防 ${Math.round(b.garrisonHp)}/${Math.round(b.maxGarrisonHp)}` : ''}</span>
      `;
    }

    const playerInvolved = !endedSum && ((b.atkId === pid && atkLegs.length > 0) || (b.defId === pid && defLegs.length > 0));
    const btnRet = document.getElementById('btn-battle-retreat');
    if (btnRet) {
      btnRet.classList.toggle('hidden', !playerInvolved);
      const myBatLegs = b.atkId === pid ? atkLegs : defLegs;
      const retOk = b.rounds >= 2 && myBatLegs.some(l => !Mil.canRetreatLegion || Mil.canRetreatLegion(l));
      const retReason = b.rounds < 2 ? '交鋒滿 2 合後方可撤軍' : '殘部兵力過少（低於 15% 或 80 人），無法脫身';
      btnRet.disabled = !retOk;
      btnRet.title = retOk ? '鳴金收兵，脫離戰場' : retReason;
      btnRet.textContent = retOk ? '鳴金撤軍' : (b.rounds < 2 ? `鳴金撤軍（${b.rounds}/2合）` : '無法撤軍');
    }

    const logEl = document.getElementById('battle-log-list');
    if (!logEl) return;
    const hist = b.history || [];
    if (!hist.length) {
      logEl.innerHTML = '<div class="battle-log-round" style="color:var(--ink-muted);">兩軍列陣對峙，首合箭矢即將齊發……</div>';
      return;
    }
    const beatNames = { 1: '一拍・遠程與城防', 2: '二拍・戰車衝陣', 3: '三拍・步兵推進' };
    logEl.innerHTML = [...hist].reverse().map(rec => {
      const byBeat = { 1: [], 2: [], 3: [] };
      for (const ev of (rec.events || [])) {
        if (byBeat[ev.beat]) byBeat[ev.beat].push(ev);
      }
      const lines = [1, 2, 3].filter(bt => byBeat[bt].length > 0).map(bt => {
        const segs = byBeat[bt].map(ev => {
          const isA = ev.side === 'atk';
          const srcLbl = `${isA ? atkName[0] : defName[0]}軍${unitLabelFor(ev.srcUnit, isA ? rec.isAtkBarb : rec.isDefBarb)}`;
          const dstLbl = ev.isWall ? '城防' : `${isA ? defName[0] : atkName[0]}軍${unitLabelFor(ev.dstUnit, isA ? rec.isDefBarb : rec.isAtkBarb)}`;
          const cls = isA ? 'blr-hit-atk' : 'blr-hit-def';
          const tag = ev.killed ? (ev.isWall ? '【破牆】' : '【殲滅】') : (ev.mult >= 1.3 ? '（克制）' : '');
          return `<span class="${cls}">${srcLbl}</span> → ${dstLbl} <strong>-${ev.losses}</strong>${tag}（剩 ${ev.dstRem}）`;
        }).join('；');
        return `<div class="blr-line"><strong>[${beatNames[bt]}]</strong> ${segs}</div>`;
      }).join('');
      const aTot = (rec.atkRem.inf || 0) + (rec.atkRem.arc || 0) + (rec.atkRem.cav || 0) + (rec.atkRem.siege || 0) + (rec.atkRem.elite || 0);
      const dTot = (rec.defRem.inf || 0) + (rec.defRem.arc || 0) + (rec.defRem.cav || 0) + (rec.defRem.siege || 0) + (rec.defRem.elite || 0);
      return `
        <div class="battle-log-round">
          <div class="blr-hd"><span>第 ${rec.round} 合</span><span>攻剩 ${aTot} ｜ 守剩 ${dTot}${rec.wallMax > 0 ? ` ｜ 牆 ${rec.wallRem}` : ''}</span></div>
          ${lines || '<div class="blr-line">雙方試探對峙，未生大損。</div>'}
          <div class="blr-rem">攻：${fmtC(rec.atkRem, rec.isAtkBarb)} ｜ 守：${fmtC(rec.defRem, rec.isDefBarb)}</div>
        </div>
      `;
    }).join('');
  }

  function drawBattleModalViz(nodeId) {
    const cv = document.getElementById('battle-viz-canvas');
    const n = state.nodes[nodeId];
    const b = state.battles[nodeId];
    if (!cv || !n || !b) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);

    // Parchment ink-wash arena background
    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#f4efe2');
    bg.addColorStop(0.5, '#ede6d5');
    bg.addColorStop(1, '#f4efe2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle center horizon / battlefield line
    ctx.strokeStyle = 'rgba(120, 106, 86, 0.22)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(W * 0.5, 16); ctx.lineTo(W * 0.5, H - 16); ctx.stroke();
    ctx.setLineDash([]);

    const atkNat = b.atkId >= 0 ? state.nations[b.atkId] : null;
    const defNat = b.defId >= 0 ? state.nations[b.defId] : null;
    const atkCol = atkNat ? atkNat.color.fill : '#2f7d5b';
    const defCol = defNat ? defNat.color.fill : '#a8382e';
    const isAtkBarb = !!(atkNat && atkNat.isBarbarian);
    const isDefBarb = !!(defNat && defNat.isBarbarian);

    const atkLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === nodeId && l.targetNodeId === null);
    const defLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === nodeId && l.targetNodeId === null);
    const uKeys = Mil.UNIT_KEYS || ['inf', 'arc', 'siege', 'cav', 'elite'];
    const sumL = (list) => list.reduce((a, l) => {
      for (const k of uKeys) a[k] += (l.troops[k] || 0);
      return a;
    }, { inf: 0, arc: 0, cav: 0, siege: 0, elite: 0 });
    const aC = sumL(atkLegs), dC = sumL(defLegs);

    // Unit box anchor positions (Left = Attacker, Right = Defender + Wall; clear gap prevents wall/inf overlap)
    const atkPos = {
      inf:   { x: 192, y: 50 },
      elite: { x: 192, y: 99 },
      cav:   { x: 192, y: 148 },
      arc:   { x: 82,  y: 68 },
      siege: { x: 82,  y: 132 }
    };
    const hasWall = b.garrisonHp > 0;
    const defPos = {
      wall:  { x: 332, y: 99 },
      inf:   { x: hasWall ? 418 : 396, y: 50 },
      elite: { x: hasWall ? 418 : 396, y: 99 },
      cav:   { x: hasWall ? 418 : 396, y: 148 },
      arc:   { x: 514, y: 68 },
      siege: { x: 514, y: 132 }
    };

    // Determine active animated beat from lastRound (cycles through beats 1->2->3 over ~3.6s)
    const rec = b.lastRound;
    const elapsedMs = rec ? (Date.now() - (rec.ts || 0)) : 99999;
    const beatIdx = elapsedMs < 1100 ? 1 : (elapsedMs < 2200 ? 2 : (elapsedMs < 3300 ? 3 : 0));
    const beatProg = beatIdx > 0 ? Math.min(1, ((elapsedMs - (beatIdx - 1) * 1100) / 1100)) : 0;
    const activeEvs = (rec && beatIdx > 0) ? (rec.events || []).filter(e => e.beat === beatIdx) : [];

    // Header beat indicator
    const beatTitle = beatIdx === 1 ? '【一拍・遠程與城防】' : (beatIdx === 2 ? '【二拍・戰車衝陣】' : (beatIdx === 3 ? '【三拍・步兵推進】' : `【第 ${b.rounds} 合・整陣中】`));
    ctx.fillStyle = '#5a4e3d';
    ctx.font = '700 11.5px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(beatTitle, W * 0.5, 16);

    const drawBox = (x, y, label, count, color, isSrc, isDst) => {
      const alive = count > 0.5;
      ctx.save();
      ctx.globalAlpha = alive ? 1.0 : 0.26;
      const bw = 70, bh = 38;
      ctx.fillStyle = isDst ? 'rgba(168, 56, 46, 0.16)' : (isSrc ? 'rgba(181, 128, 36, 0.20)' : 'rgba(255, 253, 248, 0.90)');
      ctx.beginPath(); ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 7); ctx.fill();
      ctx.strokeStyle = isDst ? '#a8382e' : (isSrc ? '#b58024' : color);
      ctx.lineWidth = (isSrc || isDst) ? 2.2 : 1.2;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '700 12px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - 4);
      ctx.fillStyle = '#2d261e';
      ctx.font = '600 11px monospace';
      ctx.fillText(alive ? `${Math.round(count)}` : '—', x, y + 13);
      ctx.restore();
    };

    const srcSetA = new Set(activeEvs.filter(e => e.side === 'atk').map(e => e.srcUnit));
    const dstSetA = new Set(activeEvs.filter(e => e.side === 'def').map(e => e.dstUnit));
    const srcSetD = new Set(activeEvs.filter(e => e.side === 'def').map(e => e.srcUnit));
    const dstSetD = new Set(activeEvs.filter(e => e.side === 'atk').map(e => e.dstUnit));

    for (const k of uKeys) {
      const pA = atkPos[k];
      const nudgeA = (srcSetA.has(k) && beatIdx >= 2) ? Math.sin(beatProg * Math.PI) * 22 : 0;
      drawBox(pA.x + nudgeA, pA.y, unitLabelFor(k, isAtkBarb), aC[k], atkCol, srcSetA.has(k), dstSetA.has(k));

      const pD = defPos[k];
      const nudgeD = (srcSetD.has(k) && beatIdx >= 2) ? -Math.sin(beatProg * Math.PI) * 22 : 0;
      drawBox(pD.x + nudgeD, pD.y, unitLabelFor(k, isDefBarb), dC[k], defCol, srcSetD.has(k), dstSetD.has(k));
    }

    // Draw Two-Color Spliced City Wall + Watchtower Bar (夯土褐 城垣 + 青銅金 戍樓)
    if (b.maxGarrisonHp > 0) {
      const wx = defPos.wall.x, wy = defPos.wall.y;
      const rawParts = Mil.getCityGarrisonParts ? Mil.getCityGarrisonParts(n, state) : { wallBaseMax: b.maxGarrisonHp, towerMax: 0 };
      const wallMax = b.wallBaseMax !== undefined ? b.wallBaseMax : (rawParts.wallBaseMax || b.maxGarrisonHp);
      const towerMax = b.towerMax !== undefined ? b.towerMax : (rawParts.towerMax || 0);
      const parts = { wallMax, towerMax, wallHp: Math.min(b.garrisonHp, wallMax), towerHp: Math.max(0, b.garrisonHp - wallMax) };
      const totMax = Math.max(1, parts.wallMax + parts.towerMax);
      const wallHit = dstSetD.has('wall');
      ctx.save();
      ctx.fillStyle = hasWall ? (wallHit ? 'rgba(168,56,46,0.22)' : 'rgba(130,115,92,0.22)') : 'rgba(130,115,92,0.08)';
      ctx.beginPath(); ctx.roundRect(wx - 16, wy - 58, 32, 116, 6); ctx.fill();
      ctx.strokeStyle = wallHit ? '#a8382e' : (hasWall ? '#7a684d' : 'rgba(122,104,77,0.35)');
      ctx.lineWidth = wallHit ? 2.2 : 1.4;
      ctx.stroke();
      const barH = 90;
      const barBot = wy + 46;
      if (hasWall) {
        const wH = Math.round(barH * (Math.max(0, parts.wallHp) / totMax));
        const tH = Math.round(barH * (Math.max(0, parts.towerHp) / totMax));
        // Lower segment: 城垣 (rammed-earth brown)
        if (wH > 0) {
          ctx.fillStyle = '#8b7355';
          ctx.fillRect(wx - 9, barBot - wH, 18, wH);
        }
        // Upper segment: 戍樓 (bronze gold)
        if (tH > 0) {
          ctx.fillStyle = '#c49a45';
          ctx.fillRect(wx - 9, barBot - wH - tH, 18, tH);
        }
        // Collapsed watchtower smoke puffs when tower destroyed but wall remains
        if (parts.towerMax > 0 && parts.towerHp <= 0) {
          ctx.fillStyle = 'rgba(95, 86, 76, 0.45)';
          const smk = (Date.now() * 0.002) % 1;
          ctx.beginPath();
          ctx.arc(wx - 3, wy - 44 - smk * 8, 3.5, 0, Math.PI * 2);
          ctx.arc(wx + 4, wy - 48 - ((smk + 0.5) % 1) * 8, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#3b2f21';
      ctx.font = '700 10px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillText(hasWall ? (parts.towerHp > 0 ? '垣+樓' : (parts.towerMax > 0 ? '樓毀' : '城垣')) : '已破', wx, wy - 44);
      ctx.font = '600 9.5px monospace';
      ctx.fillText(`${Math.round(b.garrisonHp)}`, wx, wy + 70);
      ctx.restore();
    }

    // Draw Attack Arrows / Projectiles / Charge Lines & Floating Damage Numbers for active beat!
    for (const ev of activeEvs) {
      const from = ev.side === 'atk' ? atkPos[ev.srcUnit] : defPos[ev.srcUnit];
      const to = ev.side === 'atk' ? defPos[ev.dstUnit] : atkPos[ev.dstUnit];
      if (!from || !to) continue;
      const col = ev.side === 'atk' ? atkCol : defCol;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = ev.beat === 1 ? 1.8 : 2.6;
      const isArc = ev.beat === 1;
      const ctrlY = isArc ? Math.min(from.y, to.y) - 34 : (from.y + to.y) * 0.5;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo((from.x + to.x) * 0.5, ctrlY, to.x, to.y);
      ctx.stroke();

      // Animated projectile / strike dot traveling along curve
      const t = beatProg;
      const px = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ((from.x + to.x) * 0.5) + t * t * to.x;
      const py = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * ctrlY + t * t * to.y;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(px, py, ev.srcUnit === 'siege' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Floating damage number above target
      const floatY = to.y - 24 - beatProg * 14;
      ctx.font = '700 12.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a8382e';
      ctx.fillText(`-${ev.losses}`, to.x, floatY);
      ctx.restore();
    }
  }


  /* ==================== TALENT TRAIT PILLS, LIFE EVENT CARDS & PICKER MODAL ==================== */
  function fmtSignedPct(v) {
    const p = Math.round((v || 0) * 100);
    return p === 0 ? '±0%' : (p > 0 ? `+${p}%` : `${p}%`);
  }

  function renderRankBadge(talent, nat) {
    if (!talent) return '';
    if (talent.role === 'monarch') {
      if (nat && nat.isSuzerain) {
        return `<span class="rank-badge" style="background:rgba(181,128,36,0.22);color:#7a5210;border-color:rgba(181,128,36,0.5);" data-tname="天子" data-tcat="天下共主" data-tdesc="居中統御禮樂、主持王庭朝饗並頒行三詔；王京或陪都失守將重挫天下禮法。" data-tstate="免受諸侯爵制常費約束">天子</span>`;
      }
      if (nat && nat.nomadic) {
        return `<span class="rank-badge" style="background:rgba(120,106,86,0.16);color:#5c5244;border-color:rgba(120,106,86,0.36);" data-tname="塞外大酋" data-tcat="塞外君長" data-tdesc="遊牧時期免除軍餉與公室常費，可零金快速墾荒立國；攻克城池定都後即納入列國邦交。" data-tstate="遊牧部族首領">大酋</span>`;
      }
      const tierKey = (nat && (nat.selfKing || nat.isSelfKing)) ? 'wang' : ((nat && nat.courtTier) || 'nan');
      const tm = (LGZ.COURT_TIERS && LGZ.COURT_TIERS[tierKey]) || { short: '男', name: '男爵之制', goldFlat: 6, grainFlat: 8, summitBonus: 0, repPerMonth: 0, desc: '' };
      const label = tierKey === 'wang' ? '稱王' : `${tm.short}爵`;
      const effParts = [`公室常費 -${tm.goldFlat || 0}金／-${tm.grainFlat || 0}糧/月`];
      if (tm.summitBonus) effParts.push(`朝饗威望 +${tm.summitBonus}`);
      if (tm.repPerMonth) effParts.push(`每月聲譽 +${tm.repPerMonth}`);
      if (tm.promoteRep) effParts.push(`晉爵聲譽 +${tm.promoteRep}`);
      return `<span class="rank-badge" style="background:rgba(181,128,36,0.20);color:#7a5210;border-color:rgba(181,128,36,0.48);" data-tname="${tm.name || label}" data-tcat="公室爵制" data-tdesc="${effParts.join(' · ')}" data-tstate="${tm.desc || '隨領邑數自動晉爵'}">${label}</span>`;
    }
    const isBarb = !!(nat && (nat.nomadic || nat.isBarbarian));
    const rm = (LGZ.Talents && LGZ.Talents.getRankMeta)
      ? LGZ.Talents.getRankMeta(talent.rankIdx, isBarb)
      : { name: '士', displayName: '士', displayTitle: '士', salary: 12, retainerSalary: 7, govPct: 0, genPct: 0, envPct: 0, summitFlat: 0, bg: 'rgba(43,108,133,0.14)', col: '#1f4e63', border: 'rgba(43,108,133,0.35)' };
    const rName = rm.displayName || rm.name || '士';
    const rTitle = rm.displayTitle || rm.title || rName;
    const sFlat = rm.summitFlat || 0;
    const sTxt = sFlat === 0 ? '±0' : (sFlat > 0 ? `+${sFlat}` : `${sFlat}`);
    const desc = `治城 ${fmtSignedPct(rm.govPct)} · 統軍 ${fmtSignedPct(rm.genPct)} · 出使 ${fmtSignedPct(rm.envPct)} · 朝饗威望 ${sTxt}`;
    const stTxt = `任職月俸 ${rm.salary || 12} 金｜門客月俸 ${rm.retainerSalary || 7} 金`;
    return `<span class="rank-badge" style="background:${rm.bg};color:${rm.col};border-color:${rm.border};" data-tname="${rTitle}階" data-tcat="臣僚位階" data-tdesc="${desc}" data-tstate="${stTxt}">${rName}</span>`;
  }

  function renderAgeBadge(ageTier, customLabel, extraStyle) {
    if (!ageTier) return '';
    const lbl = customLabel || ageTier.label || '壯年';
    const desc = ageTier.key === 'elder'
      ? '已入致仕榮退窗口（≥58歲），隨時可能卸印歸田（須發放養老金）或壽終正寢。'
      : (ageTier.key === 'mature'
        ? '歷練深厚（45～57歲），漸近致仕之年，宜提前培養接班人手。'
        : (ageTier.key === 'young'
          ? '年少有為（30歲以下），尚有長遠任事與晉階空間。'
          : '精力鼎盛（30～44歲），堪當治城、統軍或出使重任。'));
    const st = ageTier.age ? `現年約 ${ageTier.age} 歲` : '人物年歲階段';
    return `<span class="ctx-badge"${extraStyle ? ` style="${extraStyle}"` : ''} data-tname="${ageTier.label || lbl}" data-tcat="年歲" data-tdesc="${desc}" data-tstate="${st}">${lbl}</span>`;
  }

  function renderPortraitBtn(talent, role, color, size) {
    if (!talent) return '';
    const isElder = (LGZ.Talents && LGZ.Talents.getAgeTier) ? LGZ.Talents.getAgeTier(state, talent).isElder : false;
    const svg = LGZ.Portraits.renderTalentSvg
      ? LGZ.Portraits.renderTalentSvg(talent, color || '#7d7466', size || 44, role || talent.role || 'governor', { isElder })
      : LGZ.Portraits.renderSvg(talent.seed, role || talent.role || 'governor', color || '#7d7466', size || 44, talent.culture, talent.hobby, talent.rankIdx, isElder);
    return `<span class="portrait-clickable" data-bio-tid="${talent.id}" title="點擊檢視「${talent.name}」人物志">${svg}</span>`;
  }

  function getRenownTierMeta(t, renThr) {
    const val = Math.floor((t && t.renown) || 0);
    const thr = Math.max(1, renThr || 55);
    if ((t && t.pendingReward) || val >= thr) {
      return { label: '功成待賞', ready: true, title: '名望已足，將於歲末大朝論功封賞' };
    }
    const ratio = val / thr;
    if (ratio >= 0.65) return { label: '聲望漸隆', ready: false, title: '名望已近歲末封賞門檻' };
    if (ratio >= 0.25) return { label: '略具名望', ready: false, title: '名望持續累積中' };
    return { label: '名聲未顯', ready: false, title: '尚待建功累績名望' };
  }

  function renderMoodBadge(t) {
    if (!t || !LGZ.Talents || !LGZ.Talents.getMoodState || t.role === 'monarch' || t.role === 'idle') return '';
    const m = LGZ.Talents.getMoodState(t);
    const desc = m.key === 'devoted' ? '感念主恩，竭誠效命，長才效用提升一成半。'
      : (m.key === 'deep_resent' ? '積怨甚深，消極怠職（才略折損七成），歲末恐生叛離或宮變！'
      : (m.key === 'mild_resent' ? '心有不平，任事懈怠（才略折損三成半）。' : '安分任事，忠勤如常。'));
    const st = m.key === 'devoted' ? '拔擢或厚賞後維持數年'
      : ((m.key === 'deep_resent' || m.key === 'mild_resent') ? '須待歲末大朝拔擢或厚賞化解' : '照常任事');
    if (m.key === 'steady') {
      return `<span class="mood-badge mood-steady" data-tname="心境 · ${m.label}" data-tcat="臣心" data-tdesc="${desc}" data-tstate="${st}">${m.label}</span>`;
    }
    return `<span class="mood-badge" style="color:${m.color};background:${m.bg};border-color:${m.color}55;" data-tname="心境 · ${m.label}" data-tcat="臣心" data-tdesc="${desc}" data-tstate="${st}">${m.label}</span>`;
  }

  function renderTraitPills(traitIds, role, isMonarchGov, hobby, isMonarchGen) {
    if (!LGZ.Talents) return '';
    const parts = [];
    for (const tid of (traitIds || [])) {
      const tr = LGZ.Talents.TRAIT_MAP[tid];
      if (!tr) continue;
      const isUnassigned = role === 'idle' || role === 'retainer';
      const active = isUnassigned ? false : LGZ.Talents.isTraitActiveForRole(tr, role, isMonarchGov, isMonarchGen);
      const dm = (LGZ.Talents.getTraitDisplayMeta)
        ? LGZ.Talents.getTraitDisplayMeta(tr)
        : { cls: '', ch: '' };
      const cls = isUnassigned
        ? `trait-pill unassigned ${dm.cls}`
        : (active ? `trait-pill active ${tr.cat === 'national' ? 'national' : (tr.cat === 'flaw' ? 'flaw' : '')}` : 'trait-pill inactive');
      const catTag = LGZ.Talents.CAT_LABELS[tr.cat] || '';
      const stateNote = role === 'idle' ? '在野尚未入朝' : (role === 'retainer' ? '在朝門客（尚未授職）' : (active ? '當前職務生效中' : '目前職務未生效'));
      const domChar = dm.prefix || dm.ch || '';
      const prefix = (isUnassigned && domChar) ? `<i class="tp-dom">${domChar}</i>` : '';
      parts.push(`<span class="${cls}" data-tname="${tr.name}" data-tcat="${catTag}" data-tdesc="${tr.desc}" data-tstate="${stateNote}">${prefix}${tr.name}</span>`);
    }
    if (hobby && hobby.name) {
      parts.push(`<span class="trait-pill hobby" data-tname="${hobby.name}" data-tcat="近況" data-tdesc="${hobby.desc || ''}" data-tstate="當前近況">${hobby.name}</span>`);
    }
    return parts.length ? `<div class="trait-row">${parts.join('')}</div>` : '';
  }

  function getTalentLocationTarget(t) {
    if (!t || !t.alive) return null;
    const monCmdLeg = t.role === 'monarch' && LGZ.Talents.getMonarchCommandLegion ? LGZ.Talents.getMonarchCommandLegion(state, t) : null;
    if (monCmdLeg) {
      return { kind: 'legion', legion: monCmdLeg, label: `親率${monCmdLeg.name}` };
    }
    if (t.role === 'general') {
      const leg = state.legions.find(l => !l.disbanded && (l.id === t.roleTargetId || l.generalId === t.id));
      if (leg) return { kind: 'legion', legion: leg, label: leg.name };
    }
    if (t.role === 'monarch' && LGZ.Talents.getMonarchGovernedCity) {
      const govCity = LGZ.Talents.getMonarchGovernedCity(state, t);
      if (govCity) return { kind: 'node', nodeId: govCity.id, label: LGZ.getDisplayName(govCity) };
    }
    if (t.role === 'governor') {
      const gNd = t.roleTargetId !== null ? state.nodes[t.roleTargetId] : state.nodes[t.nodeId];
      if (gNd) return { kind: 'node', nodeId: gNd.id, label: LGZ.getDisplayName(gNd) };
    }
    if (t.role === 'envoy') {
      const ev = (state.envoys || []).find(e => e.talentId === t.id || e.personId === t.roleTargetId);
      if (ev) {
        if (ev.state === 'stationed' && state.nations[ev.targetNationId]) {
          const hNat = state.nations[ev.targetNationId];
          return { kind: 'node', nodeId: hNat.capitalId, label: `駐${hNat.name}使館` };
        }
        if (typeof ev.x === 'number' && typeof ev.y === 'number') {
          return { kind: 'world', x: ev.x, y: ev.y, label: '出使軺車' };
        }
      }
    }
    const nd = state.nodes[t.nodeId];
    if (nd) return { kind: 'node', nodeId: nd.id, label: LGZ.getDisplayName(nd) };
    return null;
  }

  function locateTalentOnMap(t) {
    const target = getTalentLocationTarget(t);
    if (!target) return;
    closeModalById('bio-modal');
    closeGovDrawer();
    if (target.kind === 'legion') {
      const l = target.legion;
      if (l.nationId === state.playerNationId) {
        selectLegion(l.id, true, true, false);
      } else {
        let wx, wy;
        if (l.targetNodeId !== null && l.edgeIdx >= 0) {
          const p = Ter.samplePolyline(state.edges[l.edgeIdx].pts, l.marchT);
          wx = p.x; wy = p.y;
        } else {
          const n = state.nodes[l.nodeId];
          wx = n.x; wy = n.y;
        }
        panToWorld(wx, wy);
      }
    } else if (target.kind === 'node') {
      jumpToNodeAndOpen(target.nodeId);
    } else if (target.kind === 'world') {
      panToWorld(target.x, target.y);
    }
  }

  function openBioModal(talentId) {
    if (!LGZ.Talents) return;
    const t = LGZ.Talents.getTalentById(state, Number(talentId));
    if (!t) return;
    const pid = state.playerNationId;
    const nat = t.nationId >= 0 ? state.nations[t.nationId] : null;
    const col = nat ? nat.color.fill : '#6e7075';
    const monRoleLbl = (nat && LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, nat) : (nat && nat.isSuzerain ? '天子' : '國君');
    const roleNames = { monarch: monRoleLbl, retainer: '在朝門客', governor: '城主', envoy: '外交使節', general: '軍團主將', idle: '在野賢士' };
    const curNd = state.nodes[t.nodeId];
    const homeNd = t.homeNodeId !== undefined ? state.nodes[t.homeNodeId] : null;
    const sal = LGZ.Talents.getTalentSalary(t);
    const ageTier = LGZ.Talents.getAgeTier ? LGZ.Talents.getAgeTier(state, t) : { label: '壯年', isElder: false };
    const monTier = (t.role === 'monarch' && nat && !nat.isSuzerain && !nat.nomadic && LGZ.COURT_TIERS) ? LGZ.COURT_TIERS[nat.courtTier || 'nan'] : null;
    const monGovCity = t.role === 'monarch' && LGZ.Talents.getMonarchGovernedCity ? LGZ.Talents.getMonarchGovernedCity(state, t) : null;
    const monCmdLeg = t.role === 'monarch' && LGZ.Talents.getMonarchCommandLegion ? LGZ.Talents.getMonarchCommandLegion(state, t) : null;
    const isMonGov = !!monGovCity;
    const isMonGen = !!monCmdLeg;
    const roleKey = (t.role === 'monarch' && nat && nat.isSuzerain) ? 'suzerain' : t.role;
    const suzPers = (nat && nat.isSuzerain && nat.monarch && nat.monarch.suzPersonality && LGZ.SUZERAIN_PERSONALITIES[nat.monarch.suzPersonality]) || null;
    const logs = (t.logs && t.logs.length) ? t.logs : ['尚無生平載錄'];
    const renThr = LGZ.Talents.getRenownThreshold ? LGZ.Talents.getRenownThreshold(t) : 55;
    const isMySubject = t.alive && t.nationId === pid && t.role !== 'idle' && t.role !== 'monarch';
    const dismissCost = isMySubject && LGZ.Talents.getDismissRepCost ? LGZ.Talents.getDismissRepCost(t) : 0;
    const locTarget = getTalentLocationTarget(t);
    const monSubRoles = [];
    if (monGovCity) monSubRoles.push(`${LGZ.getDisplayName(monGovCity)}城主`);
    if (monCmdLeg) monSubRoles.push(`親率${monCmdLeg.name}`);
    const roleDetail = t.role === 'monarch'
      ? `${monRoleLbl}${monSubRoles.length ? `（${monSubRoles.join(' · ')}）` : ''}`
      : (roleNames[t.role] || '');
    const hobbyBox = t.hobby
      ? `<div style="font-size:11.5px;padding:6px 9px;border-radius:9px;background:rgba(43,124,133,0.10);border:1px solid rgba(43,124,133,0.34);color:#19545c;"><strong>當前近況：${t.hobby.name}</strong><div style="font-size:10.5px;margin-top:2px;color:var(--ink-secondary);">${t.hobby.desc}</div></div>`
      : '';
    const resentBox = t.resentment > 0
      ? `<div style="font-size:11.5px;padding:6px 9px;border-radius:9px;background:rgba(181,61,47,0.10);border:1px solid rgba(181,61,47,0.36);color:#8a261e;"><strong>心懷怨懟（${t.resentment >= 2 ? '積怨深重' : '微有不平'}）</strong>：任事懈怠，才略折損${t.resentment >= 2 ? '七成' : '三成半'}，須待歲末拔擢或厚賞方能化解。</div>`
      : '';

    const locateBtnHtml = locTarget
      ? `<button class="act-btn" id="btn-bio-locate" style="flex:0 0 auto;padding:5px 11px;font-size:11.5px;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="4.2"/><path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/></svg>定位所在</button>`
      : '';

    const dynName = state.royalDynasty || '周';
    const bYear = typeof t.birthYear === 'number' ? t.birthYear : Math.max(1, (state.year || 1) - (ageTier.age || 28));
    const ageLabel = ageTier.age ? `${ageTier.age}歲 · ${ageTier.label}` : ageTier.label;
    const showRenBar = t.role !== 'monarch' && t.role !== 'idle';
    const renVal = Math.floor(t.renown || 0);
    const renPct = showRenBar ? Math.min(100, Math.round((renVal / Math.max(1, renThr)) * 100)) : 0;
    const salTxt = monTier ? `公室「${monTier.name}」固定用度` : (sal > 0 ? `月俸 ${sal} 金` : (t.role === 'idle' ? '在野布衣' : '無俸祿'));
    const curLocTxt = locTarget ? locTarget.label : (curNd ? LGZ.getDisplayName(curNd) : '—');
    const homeTxt = homeNd ? LGZ.getDisplayName(homeNd) : '—';

    const bioSvg = LGZ.Portraits.renderTalentSvg
      ? LGZ.Portraits.renderTalentSvg(t, col, 78, roleKey, { isElder: ageTier.isElder })
      : LGZ.Portraits.renderSvg(t.seed, roleKey, col, 78, t.culture, t.hobby, t.rankIdx, ageTier.isElder);
    const tempTxt = t.temperament || (LGZ.Portraits ? LGZ.Portraits.getTemperament(t.seed, { gender: t.gender, easterEgg: t.easterEgg }) : '');
    document.getElementById('bio-modal-title').textContent = `人物志 · ${t.name}`;
    const bioBody = document.getElementById('bio-modal-body');
    bioBody.innerHTML = `
      <div class="envoy-profile" style="align-items:center;">
        ${bioSvg}
        <div class="envoy-main">
          <div style="font-size:16px;font-weight:700;letter-spacing:1.5px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;"><span>${t.name}</span>${renderRankBadge(t, nat)}${renderMoodBadge(t)}${tempTxt ? `<span class="ctx-badge">${tempTxt}</span>` : ''}${renderAgeBadge(ageTier, ageLabel)}${suzPers ? `<span class="ctx-badge" data-tname="${suzPers.name}" data-tcat="天子性情" data-tdesc="${suzPers.desc}" data-tstate="影響王庭朝饗與三詔傾向">${suzPers.name}</span>` : ''}</div>
          ${renderTraitPills(t.traits, t.role, isMonGov, t.hobby, isMonGen)}
        </div>
      </div>
      <div class="bio-info-grid">
        <div class="bio-info-cell">
          <div class="bio-info-lbl">仕途與職權</div>
          <div><strong>${t.role === 'idle' ? '在野賢士' : (nat ? nat.name : '無所屬')}</strong> · ${roleDetail}</div>
          <div>${salTxt}${showRenBar ? ` ｜ 名望 <strong style="color:#7a5210;">${renVal}/${renThr}</strong>${t.pendingReward ? ' <span class="tal-renown-tier is-ready">（待歲末大朝論功）</span>' : ''}` : ''}</div>
          ${showRenBar ? `<div class="bio-renown-bar"><div class="bio-renown-fill" style="width:${renPct}%"></div></div>` : ''}
        </div>
        <div class="bio-info-cell">
          <div class="bio-info-lbl">身世與行跡</div>
          <div>生年：<strong>${dynName}${bYear}年</strong></div>
          <div>籍貫：${homeTxt} ｜ 所在：${curLocTxt}</div>
        </div>
      </div>
      ${resentBox}
      ${hobbyBox}
      ${(locTarget || isMySubject) ? `<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
        ${locateBtnHtml}
        ${isMySubject ? `<button class="act-btn danger" id="btn-bio-dismiss" style="flex:0 0 auto;padding:5px 12px;font-size:11.5px;white-space:nowrap;">罷黜下野</button>` : ''}
      </div>` : ''}
      <div class="ctx-sec-lbl"><span>生平大事記（${logs.length}）</span></div>
      <div class="bio-logs">${logs.map(lg => `<div>• ${lg}</div>`).join('')}</div>
    `;
    const locBtn = bioBody.querySelector('#btn-bio-locate');
    if (locBtn) {
      locBtn.addEventListener('click', () => {
        Sound.click();
        locateTalentOnMap(t);
      });
    }
    const dBtn = bioBody.querySelector('#btn-bio-dismiss');
    if (dBtn) {
      dBtn.addEventListener('click', () => {
        Sound.click();
        closeModalById('bio-modal');
        openDismissModal(t);
      });
    }
    openOverlayModal('bio-modal');
  }

  function openDismissModal(t) {
    if (!t || !LGZ.Talents) return;
    const pid = state.playerNationId;
    const body = document.getElementById('dismiss-body');
    const title = document.getElementById('dismiss-title');
    if (!body) return;
    if (title) title.textContent = `罷免處置 · ${t.name}`;
    const rm = LGZ.Talents.getRankMetaForNation ? LGZ.Talents.getRankMetaForNation(state, t.rankIdx, pid) : LGZ.Talents.getRankMeta(t.rankIdx);
    const finishDismiss = (mode) => {
      Sound.gong();
      if (LGZ.Talents.dismissTalent(state, pid, t.id, pushEvent, mode)) {
        closeModalById('dismiss-modal');
        updateTopBar(); renderRoster();
        if (state.ctxPopover) renderPopover();
        if (document.getElementById('gov-modal') && !document.getElementById('gov-modal').classList.contains('hidden')) renderGovModal();
      }
    };
    const pensionGold = LGZ.Talents.getRetirementPension ? LGZ.Talents.getRetirementPension(t) : 55;
    const repCost = LGZ.Talents.getDismissRepCost ? LGZ.Talents.getDismissRepCost(t) : 4;
    body.innerHTML = `
      <div style="font-size:12px;color:var(--ink-secondary);line-height:1.6;">
        擬解除「<strong>${t.name}</strong>」（${rm.name}）之朝籍，請擇定處置方式：
      </div>
      <button class="court-decree-card" id="btn-dismiss-soft">
        <div class="cd-hd">一、賜金致仕（耗 ${pensionGold} 金，體面解職）</div>
        <div class="cd-ds">賜予養老金禮送歸鄉，不損朝廷聲譽，亦不致牽連同僚生怨。</div>
      </button>
      <button class="court-decree-card" id="btn-dismiss-harsh" style="border-color:rgba(168,56,46,0.45);">
        <div class="cd-hd" style="color:var(--cinnabar);">二、強行削職（聲譽 -${repCost}，不支遣費）</div>
        <div class="cd-ds">免除遣費並立即逐出朝堂，惟損及聲譽且可能令在朝同僚兔死狐悲而生怨。</div>
      </button>
    `;
    body.querySelector('#btn-dismiss-soft').addEventListener('click', () => finishDismiss('pension'));
    body.querySelector('#btn-dismiss-harsh').addEventListener('click', () => finishDismiss('force'));
    openOverlayModal('dismiss-modal');
  }


  function openRetireModal(info) {
    if (!info) return;
    document.getElementById('life-event-title').textContent = `老臣致仕 · ${info.name}`;
    const logs = (info.logs && info.logs.length) ? info.logs : ['一生勤謹任事，功成身退。'];
    document.getElementById('life-event-body').innerHTML = `
      <div class="envoy-profile" style="align-items:center;">
        ${LGZ.Portraits.renderSvg(info.seed, info.role || 'governor', info.color || '#7d7466', 74, info.culture, info.hobby, info.rankIdx, true, { gender: info.gender, easterEgg: info.easterEgg })}
        <div class="envoy-main">
          <div style="font-size:16px;font-weight:700;">${info.name} <span class="ctx-badge">${info.rankName || '士'}</span> <span class="ctx-badge">垂暮榮退</span></div>
          <div style="font-size:12px;color:var(--ink-secondary);line-height:1.6;">年屆致仕，卸印歸田。朝廷依禮發放養老金 <strong style="color:var(--cinnabar);">-${info.pension} 金</strong>。</div>
          ${renderTraitPills(info.traits, 'idle', false, info.hobby)}
        </div>
      </div>
      <div class="ctx-sec-lbl"><span>平生大事記（${logs.length}）</span></div>
      <div class="bio-logs" style="max-height:170px;">${logs.map(lg => `<div>• ${lg}</div>`).join('')}</div>
    `;
    openOverlayModal('life-event-modal');
  }

  let monarchToastTimer = null;
  function showMonarchToast(kind, customLine) {
    const box = document.getElementById('monarch-toast');
    if (!box) return;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    if (!pNat) return;
    const m = pNat.monarch || { title: '國君', name: '君上', seed: 101 };
    const mt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, pid) : null;
    const line = customLine || (LGZ.Talents && LGZ.Talents.buildMonarchRemark ? LGZ.Talents.buildMonarchRemark(kind, mt) : '');
    if (!line) return;
    const svg = mt ? renderPortraitBtn(mt, 'monarch', pNat.color.fill, 48) : LGZ.Portraits.renderSvg(m.seed, 'monarch', pNat.color.fill, 48);
    box.innerHTML = `${svg}<div style="flex:1;min-width:0;"><div class="mt-who">${m.title} · ${m.name}</div><div class="mt-txt">${line}</div></div>`;
    box.classList.remove('hidden');
    if (monarchToastTimer) clearTimeout(monarchToastTimer);
    monarchToastTimer = setTimeout(() => { box.classList.add('hidden'); monarchToastTimer = null; }, 4200);
  }

  function showGeneralMarchQuip(legions) {
    if (!legions || !legions.length) return;
    const box = document.getElementById('monarch-toast');
    if (!box) return;
    const pNat = state.nations[state.playerNationId];
    if (!pNat) return;
    const leadLeg = legions.find(l => l.generalId && LGZ.Talents && LGZ.Talents.getTalentById(state, l.generalId)) || legions[0];
    const gen = (leadLeg && leadLeg.generalId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, leadLeg.generalId) : null;
    if (!gen) return;
    const quips = (LGZ.GENERAL_MARCH_QUIPS && LGZ.GENERAL_MARCH_QUIPS.length) ? LGZ.GENERAL_MARCH_QUIPS : ['「全軍拔營，星夜兼程！」'];
    const line = quips[Math.floor(Math.random() * quips.length)];
    const svg = renderPortraitBtn(gen, 'general', pNat.color.fill, 48);
    box.innerHTML = `${svg}<div style="flex:1;min-width:0;"><div class="mt-who">${escHtml(leadLeg.name)} · 主將 ${escHtml(gen.name)}</div><div class="mt-txt">${escHtml(line)}</div></div>`;
    box.classList.remove('hidden');
    if (monarchToastTimer) clearTimeout(monarchToastTimer);
    monarchToastTimer = setTimeout(() => { box.classList.add('hidden'); monarchToastTimer = null; }, 3200);
  }

  function syncAutoGovButton() {
    const btn = document.getElementById('btn-auto-gov-all');
    if (!btn) return;
    const myCities = state.nodes.filter(n => n.ownerId === state.playerNationId && n.level > 0);
    const onCount = myCities.filter(n => n.autoGov).length;
    const isAll = myCities.length > 0 && onCount === myCities.length;
    const isPartial = onCount > 0 && onCount < myCities.length;
    btn.classList.toggle('active', isAll);
    btn.classList.toggle('partial', isPartial);
  }

  function openAiAccessModal(ev) {
    if (!ev || !ev.envoyId) return;
    const fromNat = state.nations[ev.fromNationId];
    const envoy = state.envoys.find(e => e.id === ev.envoyId && e.mission === 'req_access' && e.state === 'req_access_wait');
    if (!fromNat || !envoy) { closeModalById('ai-access-modal'); return; }
    const offer = ev.offeredGold || envoy.offeredGold || 200;
    const eTal = (LGZ.Talents && envoy.talentId) ? LGZ.Talents.getTalentById(state, envoy.talentId) : null;
    const pNat = state.nations[state.playerNationId];
    const pMon = pNat && pNat.monarch ? pNat.monarch : { title: '國君', name: '君上', seed: 101 };
    const pMt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, state.playerNationId) : null;
    const monLine = (LGZ.Talents && LGZ.Talents.buildMonarchRemark) ? LGZ.Talents.buildMonarchRemark('access', pMt) : '';
    document.getElementById('ai-access-title').textContent = `外使求借道 · ${fromNat.name}`;
    const body = document.getElementById('ai-access-body');
    body.innerHTML = `
      <div class="speech-row">
        ${eTal ? renderPortraitBtn(eTal, 'envoy', fromNat.color.fill, 58) : LGZ.Portraits.renderSvg(envoy.seed || 101, 'envoy', fromNat.color.fill, 58)}
        <div class="speech-bubble">
          <div class="speech-who">${fromNat.name}使節 · ${envoy.name || '特使'}</div>
          <div style="line-height:1.6;">「敝國出師在即，然道途為貴邦所阻。今奉國君之命前來，願獻金 <strong>${offer} 金</strong>，懇請貴邦允我軍假道通行<strong>一年（360 日）</strong>，秋毫無犯！」</div>
        </div>
      </div>
      <div class="speech-row" style="border-color:rgba(181,128,36,0.4);background:rgba(255,250,238,0.78);">
        <div class="speech-bubble" style="text-align:right;">
          <div class="speech-who">${pMon.title} · ${pMon.name}（我方）</div>
          <div style="line-height:1.55;">${monLine}</div>
        </div>
        ${pMt ? renderPortraitBtn(pMt, 'monarch', pNat.color.fill, 54) : LGZ.Portraits.renderSvg(pMon.seed, 'monarch', pNat.color.fill, 54)}
      </div>
      <div class="ctx-btn-row">
        <button class="act-btn primary" id="btn-acc-yes">應允並收金 +${offer} 金（借道 1 年）</button>
        <button class="act-btn danger" id="btn-acc-no">婉拒借道（邦交 -8）</button>
      </div>
    `;
    const done = (accept) => {
      Dip.resolveAiAccessRequest(state, envoy.id, accept, pushEvent);
      Sound[accept ? 'gong' : 'click']();
      state.events = state.events.filter(x => x.envoyId !== envoy.id || x.kind !== 'ai_access_request');
      closeModalById('ai-access-modal');
      renderEventFeed(); updateTopBar();
    };
    body.querySelector('#btn-acc-yes').addEventListener('click', () => done(true));
    body.querySelector('#btn-acc-no').addEventListener('click', () => done(false));
    openOverlayModal('ai-access-modal');
  }

  function openAppointmentModal(talent, role, targetLabel, isPromoted, hireCost) {
    if (!talent || !LGZ.Talents) return;
    const pNat = state.nations[state.playerNationId];
    const pMon = pNat && pNat.monarch ? pNat.monarch : { title: '國君', name: '君上', seed: 101 };
    const pMt = LGZ.Talents.getMonarchTalent(state, state.playerNationId);
    const monQuote = LGZ.Talents.buildMonarchRemark ? LGZ.Talents.buildMonarchRemark('hire', pMt) : '';
    const effRole = role === 'envoy_replace' ? 'envoy' : role;
    const roleTitle = effRole === 'governor' ? '城主' : (effRole === 'envoy' ? '外交使節' : '軍團主將');
    const quote = LGZ.Talents.buildAppointmentQuote(talent, effRole);
    const sal = LGZ.Talents.getTalentSalary(talent);
    document.getElementById('life-event-title').textContent = isPromoted ? `破格拔擢 · ${roleTitle}` : `拜官任職 · ${roleTitle}`;
    document.getElementById('life-event-body').innerHTML = `
      <div class="speech-row" style="border-color:rgba(181,128,36,0.42);background:rgba(255,250,238,0.82);">
        ${pMt ? renderPortraitBtn(pMt, 'monarch', pNat ? pNat.color.fill : '#a8382e', 52) : LGZ.Portraits.renderSvg(pMon.seed, 'monarch', pNat ? pNat.color.fill : '#a8382e', 52)}
        <div class="speech-bubble">
          <div class="speech-who">${pMon.title} · ${pMon.name} <span class="ctx-badge">${hireCost > 0 ? `禮金 -${hireCost} 金` : '在朝授印'}</span></div>
          <div style="margin-top:2px;line-height:1.55;">${monQuote}</div>
        </div>
      </div>
      <div class="speech-row">
        ${renderPortraitBtn(talent, effRole, pNat ? pNat.color.fill : '#a8382e', 64)}
        <div class="speech-bubble">
          <div class="speech-who">${talent.name} ${renderRankBadge(talent, pNat)} <span class="ctx-badge">${talent.temperament}</span> <span style="font-size:10.5px;color:var(--ink-muted);font-weight:500;">${targetLabel ? `赴任${targetLabel}` : ''} · 俸祿 ${sal}金/月</span></div>
          <div style="margin:4px 0 6px;line-height:1.6;">${quote}</div>
          ${renderTraitPills(talent.traits, effRole, false, talent.hobby)}
        </div>
      </div>
    `;
    openOverlayModal('life-event-modal');
  }

  function openDeathModal(info) {
    if (!info) return;
    const causeTitles = { battle: '沙場陣亡', siege: '城破殉國', raze: '屠城劫難', assassinate: '使節折節', monarch: '國君薨逝' };
    document.getElementById('life-event-title').textContent = `${causeTitles[info.cause] || '英才殞落'} · ${info.name}`;
    const logsHtml = (info.logs && info.logs.length)
      ? `<div class="ctx-sec-lbl"><span>一生功過</span></div><div class="envoy-logs" style="max-height:110px;">${info.logs.map(lg => `<div>• ${lg}</div>`).join('')}</div>`
      : '';
    document.getElementById('life-event-body').innerHTML = `
      ${LGZ.Portraits.renderDeathSceneSvg(info.seed, info.role, info.color, info.cause, info.culture, { gender: info.gender, easterEgg: info.easterEgg, rankIdx: info.rankIdx, isElder: info.isElder })}
      <div style="font-size:12.5px;font-weight:700;color:#8c231a;">${info.reasonText}</div>
      <div style="font-size:12px;color:var(--ink-secondary);line-height:1.65;">${info.epitaph}</div>
      ${renderTraitPills(info.traits, info.role, info.role === 'monarch')}
      ${logsHtml}
    `;
    openOverlayModal('life-event-modal');
  }

  function openCaptureModal(nodeId) {
    const n = state.nodes[nodeId];
    const pid = state.playerNationId;
    if (!n || !n.pendingRaze || n.ownerId !== pid || n.level <= 0) {
      closeModalById('capture-modal');
      return;
    }
    if (state.activeBattleModalNodeId === nodeId) {
      state.activeBattleModalNodeId = null;
      closeModalById('battle-modal');
    }
    const sp = Mil.getSackPreview ? Mil.getSackPreview(n) : { gold: 100, grain: 80, popLoss: 100 };
    const famTag = n.isFamous ? ` · 名邑 ${LGZ.FAMOUS_TYPES[n.famousType || 'agri'].name}` : '';
    document.getElementById('capture-title').textContent = `攻克城邑 · ${LGZ.getDisplayName(n)}`;
    const body = document.getElementById('capture-body');
    body.innerHTML = `
      <div style="font-size:12.5px;color:var(--ink-secondary);line-height:1.65;">
        我軍已攻克 <strong>${LGZ.getDisplayName(n)}</strong>（人口 ${Math.floor(n.pop)} · 存糧 ${Math.floor(n.grain)}${famTag}），請裁定破城處置：
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="act-btn primary" id="btn-cap-keep" style="text-align:left;padding:10px 12px;">
          <div style="font-weight:700;font-size:13px;">和平佔領 <span class="ctx-badge" style="margin-left:4px;">聲譽 +2</span></div>
          <div style="font-size:11px;opacity:0.88;margin-top:2px;">保全城中百姓與既有設施，安撫地方民生，隨後可任命城主。</div>
        </button>
        <button class="act-btn" id="btn-cap-sack" style="text-align:left;padding:10px 12px;">
          <div style="font-weight:700;font-size:13px;">劫掠佔領 <span class="ctx-badge" style="margin-left:4px;">約 +${sp.gold}金 / +${sp.grain}糧 · 聲譽 -4 · 禮法 -1</span></div>
          <div style="font-size:11px;color:var(--ink-secondary);margin-top:2px;">搜刮軍資優先補給攻城軍團，人口折損約 ${sp.popLoss}，部分設施降級。</div>
        </button>
        <button class="act-btn danger" id="btn-cap-raze" style="text-align:left;padding:10px 12px;">
          <div style="font-weight:700;font-size:13px;">屠城歸零 <span class="ctx-badge" style="margin-left:4px;background:var(--cinnabar-soft);color:#8c231a;">聲譽 -10 · 禮法 -3</span></div>
          <div style="font-size:11px;opacity:0.88;margin-top:2px;">焚毀全城設施與名城奇觀，令城邑退回無主荒野，當地官員殉難。</div>
        </button>
      </div>
    `;
    const finish = (raze) => {
      try { Eco.saveToSlot('auto', state, cfg); } catch (_) {}
      updateTopBar(); renderRoster();
      if (state.ctxPopover) renderPopover();
      if (!raze && LGZ.Talents && !LGZ.Talents.getCityGovernor(state, n.id)) {
        enqueueDecisionModal({ kind: 'pick_governor', nodeId: n.id }, true);
      }
      closeModalById('capture-modal');
    };
    body.querySelector('#btn-cap-keep').addEventListener('click', () => {
      Sound.chime(); n.pendingRaze = false;
      Dip.adjustReputation(state, pid, 2);
      pushEvent({ title: `已和平佔領${LGZ.getDisplayName(n)}`, severity: 'important', nodeId: n.id, nationId: pid });
      finish(false);
    });
    body.querySelector('#btn-cap-sack').addEventListener('click', () => {
      Sound.gong(); Mil.sackCity(state, n, pid, pushEvent);
      finish(false);
    });
    body.querySelector('#btn-cap-raze').addEventListener('click', () => {
      Sound.gong(); Mil.razeCity(state, n, pushEvent);
      finish(true);
    });
    openOverlayModal('capture-modal');
  }

  function openLegionLevelupModal(legionId) {
    const leg = state.legions.find(l => l.id === legionId && !l.disbanded && l.nationId === state.playerNationId);
    if (!leg || !(leg.skillPoints > 0)) {
      closeModalById('legion-levelup-modal');
      return;
    }
    const pNat = state.nations[state.playerNationId];
    const gen = (LGZ.Talents && leg.generalId) ? LGZ.Talents.getTalentById(state, leg.generalId) : null;
    const sk = leg.skills || { def: 0, atk: 0, log: 0 };
    const lvl = (sk.def || 0) + (sk.atk || 0) + (sk.log || 0) + leg.skillPoints;
    document.getElementById('legion-levelup-title').textContent = `軍團晉階 · ${leg.name}`;
    const body = document.getElementById('legion-levelup-body');
    body.innerHTML = `
      <div class="speech-row" style="align-items:center;">
        ${gen ? renderPortraitBtn(gen, 'general', pNat ? pNat.color.fill : '#a8382e', 56) : ''}
        <div class="speech-bubble">
          <div class="speech-who">${escHtml(leg.name)} <span class="ctx-badge">待選技藝 ${leg.skillPoints} 點</span></div>
          <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">${gen ? `主將 ${escHtml(gen.name)} 稟報：` : ''}全軍百戰積功，已達第 ${lvl} 階，請擇定一項軍團專精技藝：</div>
        </div>
      </div>
      <div class="skill-grid" id="lvlup-skill-grid"></div>
    `;
    const sg = body.querySelector('#lvlup-skill-grid');
    for (const bKey of ['def', 'atk', 'log']) {
      const tree = LGZ.LEGION_TREES[bKey];
      const curTier = sk[bKey] || 0;
      const nextMeta = tree.tiers[curTier];
      const btn = document.createElement('button');
      btn.className = 'skill-btn';
      btn.disabled = !nextMeta;
      btn.innerHTML = nextMeta
        ? `<div class="sk-hd" style="color:${tree.color};">${tree.name}·${nextMeta.title}</div><div class="sk-ds">${nextMeta.desc}</div>`
        : `<div class="sk-hd">${tree.name} 已滿</div>`;
      if (nextMeta) {
        btn.addEventListener('click', () => {
          if (Mil.pickLegionSkill(leg, bKey)) {
            Sound.chime();
            updateCommandPill(); renderRoster();
            if (state.ctxPopover) renderPopover();
            if (leg.skillPoints > 0) openLegionLevelupModal(leg.id);
            else closeModalById('legion-levelup-modal');
          }
        });
      }
      sg.appendChild(btn);
    }
    openOverlayModal('legion-levelup-modal');
  }

  function openTalentPicker(role, targetId, opts) {
    if (!LGZ.Talents) return;
    opts = opts || {};
    const mandatory = !!opts.mandatory;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const modal = document.getElementById('talent-modal');
    const list = document.getElementById('talent-picker-list');
    const title = document.getElementById('talent-modal-title');
    const sub = document.getElementById('talent-modal-sub');
    const closeBtn = document.getElementById('btn-talent-close');
    modal.dataset.mandatory = mandatory ? '1' : '';
    if (closeBtn) closeBtn.style.display = mandatory ? 'none' : '';

    const effRole = role === 'envoy_replace' ? 'envoy' : role;
    const pool = LGZ.Talents.getCourtRetainers(state, pid);
    pool.sort((a, b) => LGZ.Talents.scoreTalentForRole(b, effRole) - LGZ.Talents.scoreTalentForRole(a, effRole));
    const idleVisCount = LGZ.Talents.getVisibleIdleTalents(state, pid).length;
    const promCost = LGZ.COMMONER_PROMOTE_COST || 18;

    let targetLabel = '';
    if (role === 'governor') {
      const nd = state.nodes[targetId];
      targetLabel = nd ? LGZ.getDisplayName(nd) : '';
      title.textContent = `任命城主 · ${targetLabel}`;
      sub.textContent = '僅自本國「在朝門客」遴選授印（免另支聘金）· 原任將退回都城為門客';
    } else if (role === 'envoy' || role === 'envoy_replace') {
      targetLabel = '使館';
      title.textContent = role === 'envoy_replace' ? '撤換並遴選新任使節' : '遴選新任使節';
      sub.textContent = '自本國在朝門客授節出使（免另支聘金），善於折衝樽俎並兼顧國政長才';
    } else if (role === 'general') {
      const leg = state.legions.find(l => l.id === targetId);
      targetLabel = leg ? leg.name : '';
      title.textContent = mandatory ? `新軍成軍 · 必須任命主將 · ${targetLabel}` : `任命軍團主將 · ${targetLabel}`;
      sub.textContent = mandatory
        ? '軍團成軍須先自在朝門客授印主將；若無門客可即席「寒門破格拔擢」'
        : '僅自本國「在朝門客」授印領軍（免另支聘金）· 原將退回都城為門客';
    }

    const completeAssign = (t, isPromoted, hireCost) => {
      Sound.chime();
      if (role === 'governor') LGZ.Talents.assignGovernor(state, pid, targetId, t.id);
      else if (role === 'envoy') LGZ.Talents.assignEnvoyTalent(state, pid, t.id);
      else if (role === 'envoy_replace') LGZ.Talents.replaceEnvoyTalent(state, pid, targetId, t.id);
      else if (role === 'general') {
        const leg = state.legions.find(l => l.id === targetId);
        if (leg) LGZ.Talents.assignGeneral(state, pid, leg, t.id);
      }
      modal.dataset.mandatory = '';
      if (closeBtn) closeBtn.style.display = '';
      updateTopBar(); renderRoster(); updateCommandPill();
      if (state.ctxPopover) renderPopover();
      if (document.getElementById('gov-modal') && !document.getElementById('gov-modal').classList.contains('hidden')) renderGovModal();
      if (t.role === 'monarch') {
        const monTitle = (pNat && LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, pNat) : '國君';
        pushEvent({
          title: role === 'governor'
            ? `${monTitle}「${t.name}」親理「${targetLabel}」城政`
            : `${monTitle}「${t.name}」御駕親征，親率「${targetLabel}」`,
          severity: 'world',
          nodeId: role === 'governor' ? targetId : (pNat ? pNat.capitalId : 0),
          nationId: pid
        });
      } else {
        enqueueDecisionModal({ kind: 'appointment', talent: t, role: effRole, targetLabel, isPromoted, hireCost: hireCost || 0 }, true);
      }
      closeModalById('talent-modal');
    };

    list.innerHTML = '';
    // Allow Monarch Personal Governance (國君親政) ONLY when Monarch has no active duty
    if (role === 'governor' && pNat && !pNat.eliminated) {
      const mt = LGZ.Talents.getMonarchTalent(state, pid);
      const targetNd = state.nodes[targetId];
      const prevCity = (mt && LGZ.Talents.getMonarchGovernedCity) ? LGZ.Talents.getMonarchGovernedCity(state, mt) : null;
      const monCmdLeg = (mt && LGZ.Talents.getMonarchCommandLegion) ? LGZ.Talents.getMonarchCommandLegion(state, mt) : null;
      if (mt && mt.alive && targetNd && targetNd.governorId !== mt.id && !prevCity && !monCmdLeg) {
        const monTitle = (LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, pNat) : '國君';
        const mCard = document.createElement('div');
        mCard.className = 'talent-card';
        mCard.style.borderColor = 'rgba(181,128,36,0.48)';
        mCard.style.background = 'rgba(255,250,238,0.78)';
        mCard.innerHTML = `
          ${renderPortraitBtn(mt, pNat.isSuzerain ? 'suzerain' : 'monarch', pNat.color.fill, 50)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">${monTitle} · ${mt.name} ${renderRankBadge(mt, pNat)}</strong>
              <span style="font-size:10.5px;color:#7a5210;font-weight:600;">國君親政（免另支俸祿）</span>
            </div>
            ${prevCity ? `<div style="font-size:10.5px;color:var(--ink-muted);">目前正兼理「${LGZ.getDisplayName(prevCity)}」，改理此城將卸下原城</div>` : ''}
            ${renderTraitPills(mt.traits, 'governor', true, mt.hobby)}
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
            <button class="act-btn primary" style="flex:0 0 auto;min-width:74px;padding:6px 10px;white-space:nowrap;">親理城政</button>
          </div>
        `;
        mCard.querySelector('button.act-btn').addEventListener('click', () => completeAssign(mt, false, 0));
        list.appendChild(mCard);
      }
    }
    // Allow Monarch Field Command (御駕親征) ONLY when Monarch has no active duty
    if (role === 'general' && pNat && !pNat.eliminated) {
      const mt = LGZ.Talents.getMonarchTalent(state, pid);
      const curLeg = state.legions.find(l => l.id === targetId);
      const prevCity = (mt && LGZ.Talents.getMonarchGovernedCity) ? LGZ.Talents.getMonarchGovernedCity(state, mt) : null;
      const alreadyCmd = (mt && LGZ.Talents.getMonarchCommandLegion) ? LGZ.Talents.getMonarchCommandLegion(state, mt) : (mt && mt.commandLegionId ? state.legions.find(l => l.id === mt.commandLegionId && !l.disbanded) : null);
      if (mt && mt.alive && curLeg && curLeg.generalId !== mt.id && !prevCity && !alreadyCmd) {
        const monTitle = (LGZ.getMonarchTitle) ? LGZ.getMonarchTitle(state, pNat) : '國君';
        const mCard = document.createElement('div');
        mCard.className = 'talent-card';
        mCard.style.borderColor = 'rgba(181,128,36,0.48)';
        mCard.style.background = 'rgba(255,250,238,0.78)';
        mCard.innerHTML = `
          ${renderPortraitBtn(mt, pNat.isSuzerain ? 'suzerain' : 'monarch', pNat.color.fill, 50)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">${monTitle} · ${mt.name} ${renderRankBadge(mt, pNat)}</strong>
              <span style="font-size:10.5px;color:#7a5210;font-weight:600;">御駕親征（全滅有陣亡風險）</span>
            </div>
            ${alreadyCmd ? `<div style="font-size:10.5px;color:var(--ink-muted);">目前正親率「${alreadyCmd.name}」，改領此軍將卸下原軍</div>` : ''}
            ${renderTraitPills(mt.traits, 'general', false, mt.hobby)}
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
            <button class="act-btn primary" style="flex:0 0 auto;min-width:74px;padding:6px 10px;white-space:nowrap;">御駕親征</button>
          </div>
        `;
        mCard.querySelector('button.act-btn').addEventListener('click', () => completeAssign(mt, false, 0));
        list.appendChild(mCard);
      }
    }
    if (pool.length) {
      const retSec = document.createElement('div');
      retSec.className = 'ctx-sec-lbl';
      retSec.innerHTML = `<span>在朝門客（${pool.length} 人 · 免另支聘金）</span>`;
      list.appendChild(retSec);
      for (const t of pool) {
        const rm = LGZ.Talents.getRankMetaForNation ? LGZ.Talents.getRankMetaForNation(state, t.rankIdx, pid) : LGZ.Talents.getRankMeta(t.rankIdx);
        const ageTier = LGZ.Talents.getAgeTier ? LGZ.Talents.getAgeTier(state, t) : { label: '壯年' };
        const hasNat = (t.traits || []).some(id => LGZ.Talents.TRAIT_MAP[id]?.cat === 'national');
        const activeSal = (rm.salary || 12) + (hasNat ? 6 : 0);
        const card = document.createElement('div');
        card.className = 'talent-card';
        card.innerHTML = `
          ${renderPortraitBtn(t, effRole, pNat.color.fill, 50)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">${t.name} ${renderRankBadge(t, pNat)} ${renderMoodBadge(t)} ${renderAgeBadge(ageTier, null, 'font-weight:500;')}</strong>
              <span style="font-size:10.5px;color:var(--ink-muted);">在朝門客 · 任職月俸 ${activeSal} 金</span>
            </div>
            ${renderTraitPills(t.traits, effRole, false, t.hobby)}
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
            <button class="act-btn primary" style="flex:0 0 auto;min-width:74px;padding:6px 10px;white-space:nowrap;">授印任用</button>
          </div>
        `;
        card.querySelector('button.act-btn').addEventListener('click', () => completeAssign(t, false, 0));
        list.appendChild(card);
      }
    }

    // Section 2: Visible Wild Talents (在野賢士 — direct recruit + assign inside 3-in-1 modal)
    const idleList = LGZ.Talents.getVisibleIdleTalents ? LGZ.Talents.getVisibleIdleTalents(state, pid) : [];
    idleList.sort((a, b) => LGZ.Talents.scoreTalentForRole(b, effRole) - LGZ.Talents.scoreTalentForRole(a, effRole));
    if (idleList.length) {
      const wildSec = document.createElement('div');
      wildSec.className = 'ctx-sec-lbl';
      wildSec.innerHTML = `<span>境內在野賢士（${idleList.length} 人 · 聘任並即刻授印）</span>`;
      list.appendChild(wildSec);
      for (const t of idleList.slice(0, 8)) {
        const baseHire = LGZ.Talents.getRecruitCost ? LGZ.Talents.getRecruitCost(t) : 36;
        const chk = LGZ.Talents.canRecruitTalent ? LGZ.Talents.canRecruitTalent(state, pid, t) : { ok: true };
        const canAfford = chk.ok && (pNat.gold || 0) >= baseHire;
        const locNd = t.nodeId !== null && t.nodeId !== undefined ? state.nodes[t.nodeId] : null;
        const hasDiscount = (t.idleYears || 0) >= 3;
        const card = document.createElement('div');
        card.className = 'talent-card';
        card.style.borderStyle = 'dashed';
        card.innerHTML = `
          ${renderPortraitBtn(t, effRole, '#7d7466', 50)}
          <div class="talent-strip-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">${t.name} ${renderRankBadge(t, pNat)} ${hasDiscount ? '<span class="ctx-badge" style="background:rgba(47,125,91,0.16);color:#1d593e;">折價延攬</span>' : ''}</strong>
              <span style="font-size:10.5px;color:var(--ink-muted);">${locNd ? `寓居 ${LGZ.getDisplayName(locNd)}` : '在野賢士'} · 聘金 ${baseHire} 金</span>
            </div>
            ${renderTraitPills(t.traits, effRole, false, t.hobby)}
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
            <button class="act-btn" ${canAfford ? '' : 'disabled'} title="${!chk.ok ? (chk.reason || '') : (canAfford ? '' : '國庫金幣不足')}" style="flex:0 0 auto;min-width:74px;padding:6px 10px;white-space:nowrap;">延攬授印</button>
          </div>
        `;
        card.querySelector('button.act-btn').addEventListener('click', () => {
          const res = LGZ.Talents.recruitWildTalent ? LGZ.Talents.recruitWildTalent(state, pid, t.id, pushEvent) : null;
          if (res && res.talent) completeAssign(res.talent, false, res.cost);
        });
        list.appendChild(card);
      }
    }

    if (!pool.length && !idleList.length) {
      const emptyBox = document.createElement('div');
      emptyBox.style.cssText = 'padding:14px 12px;text-align:center;background:rgba(255,255,255,0.62);border:1px dashed rgba(120,106,86,0.3);border-radius:12px;font-size:12px;color:var(--ink-secondary);';
      emptyBox.textContent = '目前朝中無閒置門客，境內亦無在野賢士，可逕行「寒門破格拔擢」。';
      list.appendChild(emptyBox);
    }

    // Section 3: Commoner Promotion Footer (寒門拔擢)
    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;border-top:1px dashed rgba(120,106,86,0.24);margin-top:2px;flex-wrap:wrap;';
    foot.innerHTML = `
      <span style="font-size:11px;color:var(--ink-muted);">欲破格提拔新人，可即席自寒門舉薦授印</span>
      <button class="act-btn primary promote-btn" id="btn-promote-foot"><span class="pb-main">寒門拔擢</span><span class="pb-cost">${promCost} 金</span></button>
    `;
    foot.querySelector('#btn-promote-foot').addEventListener('click', () => {
      const res = LGZ.Talents.promoteCommoner(state, pid, pushEvent, effRole === 'general' ? 'general' : 'civil');
      if (res && res.talent) completeAssign(res.talent, true, res.cost);
    });
    list.appendChild(foot);
    openOverlayModal('talent-modal');
  }

  /* ==================== LEFT-ANCHORED FIXED-HEIGHT GOVERNANCE DRAWER (君/城/軍/使/士) ==================== */
  const GOV_TAB_TITLES = { monarch: '君主', cities: '城邑', legions: '軍團', envoys: '使節', talents: '賢士' };
  function closeGovDrawer() {
    const gm = document.getElementById('gov-modal');
    if (gm) gm.classList.add('hidden');
    const nav = document.getElementById('gov-nav-bar');
    if (nav) nav.classList.remove('drawer-open');
    document.querySelectorAll('#gov-nav-bar .gov-nav-btn').forEach(b => b.classList.remove('active'));
  }

  function openGovModal(tabKey, toggleIfSame) {
    const valid = ['monarch', 'cities', 'legions', 'envoys', 'talents'];
    const target = valid.includes(tabKey) ? tabKey : (state.govTab || 'monarch');
    const gm = document.getElementById('gov-modal');
    if (toggleIfSame && gm && !gm.classList.contains('hidden') && state.govTab === target) {
      closeGovDrawer();
      return;
    }
    closeOtherMobilePanels('gov');
    state.govTab = target;
    if (state.govTab === 'envoys') state.dipPickerFor = null;
    const titleEl = document.getElementById('gov-drawer-title');
    if (titleEl) titleEl.textContent = GOV_TAB_TITLES[state.govTab] || '政務';
    const nav = document.getElementById('gov-nav-bar');
    if (nav) nav.classList.add('drawer-open');
    document.querySelectorAll('#gov-nav-bar .gov-nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.govTab === state.govTab);
    });
    document.querySelectorAll('#gov-modal .gov-pane').forEach(p => {
      p.classList.toggle('hidden', p.id !== `gov-pane-${state.govTab}`);
    });
    if (gm) gm.classList.remove('hidden');
    renderGovModal();
  }


  function renderGovModal() {
    const tab = state.govTab || 'monarch';
    if (tab === 'monarch') renderGovMonarchPane();
    else if (tab === 'cities' || tab === 'legions' || tab === 'talents') renderRoster(tab);
    else if (tab === 'envoys') renderDipModal();
  }

  function renderGovMonarchPane() {
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    const body = document.getElementById('gov-pane-monarch');
    if (!nat || !body) return;
    if (!nat.monarch) nat.monarch = LGZ.generateMonarch(nat, Math.random, state.baseYear);
    const m = nat.monarch;
    const mt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, pid) : null;
    const eco = Eco.computeNationEconomy(state, pid);
    const cap = state.nodes[nat.capitalId];
    const cal = getCalendarInfo();
    const reignYears = Math.max(1, cal.absYear - (m.reignStartYear || state.baseYear || 400) + 1);
    const cs = LGZ.SummitTexts.getCultureScore(state, pid);
    const payrollMo = eco.payrollPerMonth !== undefined ? eco.payrollPerMonth : (eco.payrollPerMin || 0);
    const goldMo = eco.goldPerMonth !== undefined ? eco.goldPerMonth : eco.goldPerMin;
    const courtCur = Eco.getCourtUpkeep ? Eco.getCourtUpkeep(state, pid) : { goldPerMonth: 0, grainPerMonth: 0 };

    const aliveNats = state.nations.filter(n => !n.eliminated);
    const totalAlive = Math.max(1, aliveNats.length);
    const metrics = aliveNats.map(n => {
      const cList = state.nodes.filter(x => x.ownerId === n.id && x.level > 0);
      const pop = cList.reduce((s, x) => s + (x.pop || 0), 0);
      const troops = state.legions.filter(l => !l.disbanded && l.nationId === n.id).reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
      return { id: n.id, cities: cList.length, pop, troops };
    });
    const rankOf = (key) => {
      const sorted = [...metrics].sort((a, b) => b[key] - a[key]);
      const idx = sorted.findIndex(x => x.id === pid);
      return idx >= 0 ? idx + 1 : totalAlive;
    };
    const myM = metrics.find(x => x.id === pid) || { cities: eco.myCities.length, pop: eco.totalPop || 0, troops: 0 };
    const cityHint = LGZ.getWorldRankHint ? LGZ.getWorldRankHint(rankOf('cities'), totalAlive, 'cities') : '';
    const popHint = LGZ.getWorldRankHint ? LGZ.getWorldRankHint(rankOf('pop'), totalAlive, 'pop') : '';
    const milHint = LGZ.getWorldRankHint ? LGZ.getWorldRankHint(rankOf('troops'), totalAlive, 'mil') : '';

    const curTierKey = LGZ.getAutoCourtTier ? LGZ.getAutoCourtTier(myM.cities, nat) : (nat.courtTier || 'nan');
    const curTierMeta = (LGZ.COURT_TIERS && LGZ.COURT_TIERS[curTierKey]) || { rankChar: '男', name: '男爵之制', short: '男' };
    const monTitle = LGZ.getMonarchTitle ? LGZ.getMonarchTitle(state, nat) : m.title;
    const eraStr = `${cal.eraNm}${cal.eraYr === 1 ? '元' : cal.eraYr}年`;

    const courtAll = LGZ.Talents ? LGZ.Talents.getCourtTalents(state, pid) : [];
    const retAll = LGZ.Talents ? LGZ.Talents.getCourtRetainers(state, pid) : [];
    const svg = mt ? renderPortraitBtn(mt, nat.isSuzerain ? 'suzerain' : 'monarch', nat.color.fill, 84) : LGZ.Portraits.renderSvg(m.seed, nat.isSuzerain ? 'suzerain' : 'monarch', nat.color.fill, 84, nat.culture);
    body.innerHTML = `
      <div class="envoy-profile" style="align-items:center;">
        ${svg}
        <div class="envoy-main">
          <div style="font-size:18px;font-weight:700;letter-spacing:2px;color:var(--ink-primary);">${monTitle} · ${m.name} ${mt ? renderRankBadge(mt, nat) : ''}</div>
          <div style="font-size:12px;color:var(--ink-secondary);">在位第 <strong>${reignYears}</strong> 年（${eraStr}） ｜ 都城：<strong>${cap ? LGZ.getDisplayName(cap) : '—'}</strong></div>
          ${mt ? renderTraitPills(mt.traits, 'monarch', true, mt.hobby) : ''}
        </div>
      </div>
      <div class="ctx-stats-row">
        <div class="ctx-stat-box"><div class="k">領邑數</div><div class="v">${myM.cities} 城</div><div class="rank-hint-tag">${cityHint}</div></div>
        <div class="ctx-stat-box"><div class="k">編戶人口</div><div class="v">${Math.floor(myM.pop)}</div><div class="rank-hint-tag">${popHint}</div></div>
        <div class="ctx-stat-box"><div class="k">常備軍力</div><div class="v">${Math.floor(myM.troops)} 人</div><div class="rank-hint-tag">${milHint}</div></div>
      </div>
      <div class="ctx-stats-row">
        <div class="ctx-stat-box"><div class="k">百官俸祿</div><div class="v">-${payrollMo} 金/月</div><div class="rank-hint-tag">在朝 ${courtAll.length} · 門客 ${retAll.length}</div></div>
        <div class="ctx-stat-box"><div class="k">公室常費</div><div class="v">-${courtCur.goldPerMonth}金 · -${courtCur.grainPerMonth}糧</div><div class="rank-hint-tag">${curTierMeta.name}</div></div>
        <div class="ctx-stat-box"><div class="k">文教禮儀</div><div class="v">${cs.score}</div><div class="rank-hint-tag">學宮 ${cs.maxAc} · 禮賓 ${cs.embLvl}</div></div>
      </div>
    `;
  }

  /* ==================== ROYAL SUMMIT MODAL & ENDGAME CHECK ==================== */
  function openSummitModal() {
    if (!state.summit || state.summit.phase === 'idle') return;
    renderSummitModal();
    openOverlayModal('summit-modal');
  }

  function renderSummitStepper(activeAct) {
    const steps = [
      { n: 1, lbl: '一幕・獻貢' },
      { n: 2, lbl: '二幕・議政' },
      { n: 3, lbl: '三幕・御宴' },
      { n: 4, lbl: '賜胙禮成' }
    ];
    const el = document.createElement('div');
    el.className = 'summit-stepper';
    el.innerHTML = steps.map(s => {
      const cls = s.n < activeAct ? 'done' : (s.n === activeAct ? 'active' : '');
      return `<div class="summit-step ${cls}">${s.lbl}</div>`;
    }).join('');
    return el;
  }

  function renderSummitModal() {
    const sm = state.summit;
    const body = document.getElementById('summit-body');
    const title = document.getElementById('summit-title');
    const cardEl = document.querySelector('#summit-modal .modal-card');
    const closeBtn = document.getElementById('btn-summit-close');
    if (!sm || sm.phase === 'idle') {
      closeModalById('summit-modal');
      return;
    }
    const pid = state.playerNationId;
    const suzNat0 = state.nations.find(n => n.isSuzerain && !n.eliminated);
    const suzChar = suzNat0 ? suzNat0.char : '王';
    const baseSummitTitle = sm.isEerie ? `聊齋幽饗 · ${suzChar}庭詭宴` : `${suzChar}天子朝饗`;
    if (cardEl) {
      cardEl.classList.toggle('summit-eerie', !!sm.isEerie);
      cardEl.classList.toggle('summit-royal', !sm.isEerie);
    }
    if (closeBtn) {
      closeBtn.style.display = (sm.phase === 'session' || sm.phase === 'result') ? 'none' : '';
    }
    if (sm.isEerie && sm.phase === 'session' && !sm._eerieAudioPlayed && Sound && Sound.triggerCue) {
      sm._eerieAudioPlayed = true;
      Sound.triggerCue('eerie_summit');
    }
    body.innerHTML = '';
    const summitStepKey = `${sm.phase}:${sm.act || 0}:${sm.act3Outcome ? 1 : 0}`;
    if (body.dataset.lastStepKey !== summitStepKey) {
      body.dataset.lastStepKey = summitStepKey;
      body.scrollTop = 0;
      if (cardEl) cardEl.scrollTop = 0;
      requestAnimationFrame(() => { body.scrollTop = 0; if (cardEl) cardEl.scrollTop = 0; });
    }
    const suzTalGlobal = (suzNat0 && LGZ.Talents) ? LGZ.Talents.getMonarchTalent(state, suzNat0.id) : null;
    const renderSummitEnvoyPortrait = (nationId, envoyName, seed, col, size, roleOverride) => {
      let tal = null;
      if (LGZ.Talents) {
        if (roleOverride === 'suzerain' && suzTalGlobal) {
          tal = suzTalGlobal;
        } else {
          if (nationId !== undefined && nationId !== null) {
            const actEv = (state.envoys || []).find(e => e.nationId === nationId && e.mission === 'summit');
            if (actEv) {
              tal = actEv.talentId ? LGZ.Talents.getTalentById(state, actEv.talentId) : (LGZ.Talents.getEnvoyTalent ? LGZ.Talents.getEnvoyTalent(state, actEv.personId) : null);
            }
          }
          if (!tal && envoyName) {
            tal = (state.talents || []).find(t => (nationId === undefined || nationId === null || t.nationId === nationId) && t.name === envoyName)
              || (state.talents || []).find(t => t.name === envoyName) || null;
          }
        }
      }
      if (tal) return renderPortraitBtn(tal, roleOverride || (tal.role === 'monarch' ? 'monarch' : 'envoy'), col || '#777', size || 42);
      return LGZ.Portraits.renderSvg(seed || 101, roleOverride || 'envoy', col || '#777', size || 42);
    };

    if (sm.phase === 'inviting') {
      title.textContent = baseSummitTitle;
      const suzNat = suzNat0;
      const suzM = (suzNat && suzNat.monarch) ? suzNat.monarch : { title: '天子', name: '姬雍', seed: 7777 };
      const suzTal = (suzNat && LGZ.Talents) ? LGZ.Talents.getMonarchTalent(state, suzNat.id) : null;
      const empBanner = document.createElement('div');
      empBanner.className = 'emperor-throne';
      empBanner.innerHTML = `
        <span class="throne-tag">天子御召 · ${suzNat ? suzNat.name : '王室'}</span>
        ${suzTal ? renderPortraitBtn(suzTal, 'suzerain', '#8a5a18', 64) : LGZ.Portraits.renderSvg(suzM.seed, 'suzerain', '#8a5a18', 64)}
        <div class="throne-name">${suzM.title} · ${suzM.name}</div>
        <div class="throne-decree">${sm.playerDecision === 'joined'
          ? '「貢禮與使節皆已備妥，待列國諸侯齊聚王都，即刻啟幕。」'
          : `「天子遣使頒詔，召天下${(Dip.getVassalLabel && Dip.getVassalLabel(state)) || '封邦'}備貢赴王都朝饗，共申禮樂。」`}</div>
      `;
      body.appendChild(empBanner);

      if (sm.playerDecision === null) {
        const pNat = state.nations[pid];
        const roster = Dip.ensureEnvoyRoster(state, pid);
        const activeEnvs = state.envoys.filter(e => e.nationId === pid);
        const envCap = Dip.getEnvoyCap(state, pid);

        // Tribute Tier Selector (備貢檔次 + 國庫餘額預覽)
        const tribOpts = LGZ.SummitTexts.getTributeOptions(state, pid);
        if (!sm.playerTributeTier || !tribOpts.some(o => o.id === sm.playerTributeTier && o.canAfford)) {
          const defOpt = tribOpts.find(o => o.id === 'standard' && o.canAfford) || tribOpts.find(o => o.canAfford) || tribOpts[2];
          sm.playerTributeTier = defOpt ? defOpt.id : 'meager';
        }
        const selOpt = tribOpts.find(o => o.id === sm.playerTributeTier) || tribOpts[0];
        const curGold = Math.floor(pNat ? pNat.gold : 0);
        const curGrain = Math.floor(pNat ? pNat.grain : 0);
        const afterGold = curGold - (selOpt ? selOpt.gold : 0);
        const afterGrain = curGrain - (selOpt ? selOpt.grain : 0);
        const tribSec = document.createElement('div');
        tribSec.className = 'ctx-sec-lbl';
        tribSec.innerHTML = `<span>擇定朝貢檔次（赴會即刻撥付）</span><span style="font-size:10.5px;opacity:0.88;">現存 ${curGold}金/${curGrain}糧 → 貢後 ${afterGold}金/${afterGrain}糧</span>`;
        body.appendChild(tribSec);

        const tribGrid = document.createElement('div');
        tribGrid.className = 'tribute-grid';
        for (const opt of tribOpts) {
          const card = document.createElement('button');
          card.className = `tribute-card${sm.playerTributeTier === opt.id ? ' selected' : ''}`;
          card.disabled = !opt.canAfford;
          const relTxt = `與王庭關係 ${opt.relDelta >= 0 ? '+' : ''}${opt.relDelta} · 聲譽 ${opt.repDelta >= 0 ? '+' : ''}${opt.repDelta}`;
          card.innerHTML = `
            <div class="tc-hd"><span>${opt.name}</span><span class="ctx-badge"${opt.isDebt ? ' style="background:rgba(168,56,46,0.16);color:var(--cinnabar);"' : ''}>${opt.isDebt ? '舉債上貢' : opt.badge}</span></div>
            <div class="tc-cost">${opt.gold}金 · ${opt.grain}糧</div>
            <div class="tc-eff">${relTxt}</div>
          `;
          card.addEventListener('click', () => {
            Sound.click();
            sm.playerTributeTier = opt.id;
            renderSummitModal();
          });
          tribGrid.appendChild(card);
        }
        body.appendChild(tribGrid);

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;gap:8px;margin-top:2px;';
        const bSend = document.createElement('button');
        bSend.className = 'act-btn primary';
        bSend.style.flex = '1';
        bSend.textContent = '備貢遣使赴會';
        const bDec = document.createElement('button');
        bDec.className = 'act-btn danger';
        bDec.style.flex = '1';
        bDec.textContent = '稱病缺席';
        bDec.dataset.actTitle = '稱病缺席';
        bDec.dataset.actBody = '託病不赴天子朝饗，將折損國際聲譽並引起王室不悅。';
        bDec.dataset.actMeta = '聲譽 -3 · 王室邦交 -8';
        bDec.addEventListener('click', () => {
          Sound.click();
          Dip.declineSummit(state, pid);
          closeModalById('summit-modal');
          updateTopBar();
        });
        btnRow.appendChild(bSend);
        btnRow.appendChild(bDec);
        body.appendChild(btnRow);

        const pickerWrap = document.createElement('div');
        pickerWrap.className = 'envoy-pick-list';
        pickerWrap.style.display = 'none';

        const pkHead = document.createElement('div');
        pkHead.style.cssText = 'font-size:11.5px;color:var(--ink-secondary);margin-top:4px;';
        pkHead.textContent = '請擇一使節攜貢赴王都朝饗：';
        pickerWrap.appendChild(pkHead);

        const slots = roster.slice(0, envCap);
        if (!slots.length) {
          const emptyRow = document.createElement('div');
          emptyRow.style.cssText = 'font-size:11.5px;color:var(--ink-secondary);padding:8px;text-align:center;background:rgba(255,255,255,0.6);border-radius:8px;display:flex;flex-direction:column;gap:6px;align-items:center;';
          emptyRow.innerHTML = '<span>目前使館尚無在任使節，請先任命一位使節。</span><button class="act-btn primary" id="btn-summit-hire-envoy" style="flex:0 0 auto;padding:5px 12px;">立即遴選使節</button>';
          emptyRow.querySelector('#btn-summit-hire-envoy').addEventListener('click', () => {
            Sound.click();
            closeModalById('summit-modal');
            openTalentPicker('envoy', null, { mandatory: false });
          });
          pickerWrap.appendChild(emptyRow);
        }
        for (const person of slots) {
          const ev = activeEnvs.find(e => e.personId === person.id) || null;
          const eTal = (LGZ.Talents && person.talentId) ? LGZ.Talents.getTalentById(state, person.talentId) : null;
          const av = (eTal && LGZ.Portraits.renderTalentSvg) ? LGZ.Portraits.renderTalentSvg(eTal, pNat ? pNat.color.fill : '#8c231a', 36, 'envoy') : LGZ.Portraits.renderSvg(eTal ? eTal.seed : person.seed, 'envoy', pNat ? pNat.color.fill : '#8c231a', 36);
          const row = document.createElement('button');

          if (!ev) {
            row.className = 'envoy-pick-row';
            row.innerHTML = `
              <div class="envoy-pick-left">${av}<div><div class="envoy-pick-name">${person.name}</div><div class="envoy-pick-loc">都城待命</div></div></div>
              <span class="envoy-pick-impact safe">無影響</span>
            `;
            row.addEventListener('click', () => {
              if (Dip.joinSummitWithEnvoy(state, null, pushEvent, person, sm.playerTributeTier)) { Sound.chime(); updateTopBar(); closeModalById('summit-modal'); }
            });
          } else if ((ev.state === 'stationed' || ev.state === 'audience') && suzNat && ev.targetNationId === suzNat.id) {
            const isTriS1 = !!(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, ev).dualTradeSpy);
            const mTxt = isTriS1 ? `三策 ${ev.networkDepth} 級` : (ev.mission === 'spy' ? `諜報 ${ev.networkDepth} 級` : (ev.mission === 'grain' ? `糴糧 ${ev.networkDepth} 級` : `通商 ${ev.networkDepth} 級`));
            row.className = 'envoy-pick-row';
            row.innerHTML = `
              <div class="envoy-pick-left">${av}<div><div class="envoy-pick-name">${person.name}</div><div class="envoy-pick-loc">駐 ${suzNat.name} · ${mTxt}</div></div></div>
              <span class="envoy-pick-impact safe">就近赴會 · 無影響</span>
            `;
            row.addEventListener('click', () => {
              if (Dip.joinSummitWithEnvoy(state, ev.id, pushEvent, null, sm.playerTributeTier)) { Sound.chime(); updateTopBar(); closeModalById('summit-modal'); }
            });
          } else if (ev.state === 'stationed' || ev.state === 'audience') {
            const tn = state.nations[ev.targetNationId]?.name || '他國';
            const isTriS2 = !!(LGZ.Talents && LGZ.Talents.getEnvoyMods(state, ev).dualTradeSpy);
            const mTxt = isTriS2 ? `三策 ${ev.networkDepth} 級` : (ev.mission === 'spy' ? `諜報 ${ev.networkDepth} 級` : (ev.mission === 'grain' ? `糴糧 ${ev.networkDepth} 級` : `通商 ${ev.networkDepth} 級`));
            const cutS2 = isTriS2 ? '三策' : (ev.mission === 'spy' ? '諜報' : (ev.mission === 'grain' ? '糴糧' : '商網'));
            row.className = 'envoy-pick-row warn';
            row.innerHTML = `
              <div class="envoy-pick-left">${av}<div><div class="envoy-pick-name">${person.name}</div><div class="envoy-pick-loc">駐 ${tn} · ${mTxt}</div></div></div>
              <span class="envoy-pick-impact loss">中斷${cutS2}</span>
            `;
            row.addEventListener('click', () => {
              if (Dip.joinSummitWithEnvoy(state, ev.id, pushEvent, null, sm.playerTributeTier)) { Sound.chime(); updateTopBar(); closeModalById('summit-modal'); }
            });
          } else {
            row.className = 'envoy-pick-row';
            row.disabled = true;
            row.style.opacity = '0.55';
            row.innerHTML = `
              <div class="envoy-pick-left">${av}<div><div class="envoy-pick-name">${person.name}</div><div class="envoy-pick-loc">${ev.state === 'returning' ? '返國途中' : '出使途中'}</div></div></div>
              <span class="envoy-pick-impact">暫不可調</span>
            `;
          }
          pickerWrap.appendChild(row);
        }
        body.appendChild(pickerWrap);

        bSend.addEventListener('click', () => {
          Sound.click();
          pickerWrap.style.display = (pickerWrap.style.display === 'none') ? 'flex' : 'none';
        });
      }
    } else if (sm.phase === 'session') {
      const curAct = sm.act || 2; // Fallback for older saves mid-session
      body.appendChild(renderSummitStepper(curAct));

      const suz = state.nations.find(n => n.isSuzerain);
      const suzM = suz && suz.monarch ? suz.monarch : { title: '天子', name: '姬雍', seed: 7777 };
      const suzPers = (suzM.suzPersonality && LGZ.SUZERAIN_PERSONALITIES && LGZ.SUZERAIN_PERSONALITIES[suzM.suzPersonality]) || null;
      const suzTal = (suz && LGZ.Talents) ? LGZ.Talents.getMonarchTalent(state, suz.id) : null;

      if (curAct === 1) {
        /* ---------- ACT 1: 獻貢呈禮 ---------- */
        title.textContent = '王庭朝饗 · 第一幕・獻貢呈禮';
        const empThrone = document.createElement('div');
        empThrone.className = 'emperor-throne';
        empThrone.innerHTML = `
          <span class="throne-tag">第一幕・丹墀獻貢 · 出席 ${sm.arrivedIds.length}/${sm.invitedIds.length} 國</span>
          ${suzTal ? renderPortraitBtn(suzTal, 'suzerain', '#8a5a18', 68) : LGZ.Portraits.renderSvg(suzM.seed, 'suzerain', '#8a5a18', 68)}
          <div class="throne-name">${suzM.title} · ${suzM.name}${suzPers ? ` <span class="throne-seal" title="${suzPers.desc}">${suzPers.name}</span>` : ''}</div>
          <div class="throne-decree">${sm.act1Overview || '「諸侯貢禮已陳於丹墀，且觀各邦誠意。」'}</div>
        `;
        body.appendChild(empThrone);

        const listSec = document.createElement('div');
        listSec.className = 'ctx-sec-lbl';
        listSec.innerHTML = '<span>列國獻貢名錄與御評</span>';
        body.appendChild(listSec);

        for (const tr of (sm.tributes || [])) {
          const isMe = tr.nationId === pid;
          const tNat = state.nations[tr.nationId];
          const card = document.createElement('div');
          card.className = 'dip-card';
          if (isMe) card.style.borderColor = 'var(--gold)';
          const badgeStyle = tr.tierId === 'generous'
            ? 'background:rgba(47,125,91,0.16);color:#1d593e;'
            : (tr.tierId === 'meager' ? 'background:var(--cinnabar-soft);color:#8c231a;' : '');
          card.innerHTML = `
            <div class="envoy-profile" style="align-items:center;">
              ${renderSummitEnvoyPortrait(tr.nationId, tr.envoyName, tr.envoySeed || 101, tNat ? tNat.color.fill : '#777', 42, 'envoy')}
              <div class="envoy-main">
                <div class="dip-card-head">
                  <strong>${tr.nationName} · ${tr.envoyName}${isMe ? '（我方）' : ''}</strong>
                  <span class="ctx-badge" style="${badgeStyle}">${tr.tierName}（${tr.gold}金/${tr.grain}糧）</span>
                </div>
                <div style="font-size:11px;color:var(--ink-primary);font-style:italic;">天子評：${tr.remark}</div>
                <div style="font-size:10.5px;color:var(--ink-secondary);">王室邦交 ${tr.relDelta >= 0 ? '+' : ''}${tr.relDelta} · 聲譽 ${tr.repDelta >= 0 ? '+' : ''}${tr.repDelta} · 議政印象 ${tr.scoreBonus >= 0 ? '+' : ''}${tr.scoreBonus}</div>
              </div>
            </div>
          `;
          body.appendChild(card);
        }

        const bNext = document.createElement('button');
        bNext.className = 'act-btn primary';
        bNext.textContent = '禮畢，進入第二幕・朝堂議政 →';
        bNext.addEventListener('click', () => {
          Sound.chime();
          Dip.advanceSummitToAct2(state);
          renderSummitModal();
          updateTopBar();
        });
        body.appendChild(bNext);

      } else if (curAct === 2) {
        /* ---------- ACT 2: 朝堂議政 / 諸侯會盟 ---------- */
        title.textContent = `王庭朝饗 · 第二幕・${sm.themeName || '朝堂議政'}`;
        const cs = LGZ.SummitTexts.getCultureScore(state, pid);
        const atmos = sm.act2Atmos || { tag: '朝堂議政', note: '' };

        const empThrone = document.createElement('div');
        empThrone.className = 'emperor-throne';
        const atmosTag = atmos.tag || atmos.label || '朝堂議政';
        const atmosNote = atmos.note || atmos.desc || '';
        empThrone.innerHTML = `
          <span class="throne-tag">${atmosTag} · 出席 ${sm.arrivedIds.length}/${sm.invitedIds.length} 國</span>
          ${suzTal ? renderPortraitBtn(suzTal, 'suzerain', '#8a5a18', 70) : LGZ.Portraits.renderSvg(suzM.seed, 'suzerain', '#8a5a18', 70)}
          <div class="throne-name">${suzM.title} · ${suzM.name}${suzPers ? ` <span class="throne-seal" title="${suzPers.desc}">${suzPers.name}</span>` : ''}</div>
          <div class="throne-decree">「${sm.themeDecree || '諸侯既至，各陳其志，以昭天下禮樂。'}」</div>
          ${atmosNote ? `<div style="font-size:11px;color:var(--ink-secondary);margin-top:2px;">${atmosNote}</div>` : ''}
        `;
        body.appendChild(empThrone);

        if (sm.aiSpeeches && sm.aiSpeeches.length) {
          const delSec = document.createElement('div');
          delSec.className = 'ctx-sec-lbl';
          delSec.innerHTML = '<span>階下諸侯使節陳詞</span>';
          body.appendChild(delSec);
          const delWrap = document.createElement('div');
          delWrap.className = 'summit-delegates';
          for (const sp of sm.aiSpeeches) {
            const nObj = state.nations[sp.nationId];
            const sRow = document.createElement('div');
            sRow.className = 'speech-row';
            sRow.innerHTML = `
              ${renderSummitEnvoyPortrait(sp.nationId, sp.envoyName, sp.envoySeed || 101, nObj ? nObj.color.fill : '#666', 44, 'envoy')}
              <div class="speech-bubble">
                <div class="speech-who">${nObj ? nObj.name : ''}使 · ${sp.envoyName || '使節'} <span class="ctx-badge" style="margin-left:4px;">${sp.poem.title}</span></div>
                <div>${sp.poem.text}</div>
              </div>
            `;
            delWrap.appendChild(sRow);
          }
          body.appendChild(delWrap);
        }

        const pEv = state.envoys.find(e => e.nationId === pid && e.mission === 'summit');
        const pNat = state.nations[pid];
        const chooseRow = document.createElement('div');
        chooseRow.style.cssText = 'display:flex;align-items:center;gap:9px;margin-top:4px;';
        chooseRow.innerHTML = `
          ${renderSummitEnvoyPortrait(pid, pEv ? pEv.name : '', pEv ? pEv.seed : 202, pNat.color.fill, 44, 'envoy')}
          <div style="font-size:11.5px;color:var(--ink-primary);">
            <strong>我方使節 · ${pEv ? pEv.name : '特使'}</strong> 出列陳詞<br>
            <span style="font-size:10.5px;color:var(--ink-muted);">文教禮儀 ${cs.score}（最高學宮 ${cs.maxAc} 級 ＋ 禮賓館 ${cs.embLvl} 級）</span>
          </div>
        `;
        body.appendChild(chooseRow);

        for (const pm of (sm.poemOptions || [])) {
          const btn = document.createElement('button');
          btn.className = `poem-btn ${pm.style}`;
          btn.innerHTML = `<div style="font-weight:700;font-size:12.5px;margin-bottom:2px;">${pm.title}</div><div style="font-size:11.5px;color:var(--ink-secondary);line-height:1.5;">${pm.text}</div>`;
          btn.addEventListener('click', () => {
            Sound.gong();
            Dip.resolveSummitAct2(state, pm, pushEvent);
            renderSummitModal();
            updateTopBar();
          });
          body.appendChild(btn);
        }

      } else {
        /* ---------- ACT 3: 御宴閒譚 ---------- */
        title.textContent = '王庭朝饗 · 第三幕・御宴閒譚';
        const pNat = state.nations[pid];
        const pVerdict = (sm.verdicts || []).find(v => v.nationId === pid);
        if (pVerdict) {
          const vStrip = document.createElement('div');
          vStrip.className = 'dip-card';
          vStrip.style.borderColor = 'var(--gold)';
          vStrip.innerHTML = `
            <div class="dip-card-head">
              <strong>二幕御評 · 《${pVerdict.poemTitle}》</strong>
              <span class="ctx-badge" style="${pVerdict.tier === '天子不悅' ? 'background:var(--cinnabar-soft);color:#8c231a;' : ''}">${pVerdict.tier}</span>
            </div>
            <div style="font-size:11px;color:var(--ink-primary);font-style:italic;">天子評：${pVerdict.remark}</div>
            <div style="font-size:10.5px;color:var(--ink-secondary);">賜金 +${pVerdict.gold} · 賜糧 +${pVerdict.grain} · 聲譽 ${pVerdict.repDelta >= 0 ? '+' : ''}${pVerdict.repDelta}</div>
          `;
          body.appendChild(vStrip);
        }

        const ev3 = sm.act3Event;
        const bCard = document.createElement('div');
        bCard.className = 'banquet-card';
        if (ev3) {
          bCard.innerHTML = `
            <div class="ctx-sec-lbl" style="margin:0;"><span>席間奇遇 · ${ev3.title}</span></div>
            <div class="speech-row" style="margin:0;">
              ${renderSummitEnvoyPortrait(ev3.targetNationId, ev3.speakerName, ev3.speakerSeed || 5151, ev3.speakerColor || '#8a5a18', 54, ev3.speakerRole || 'envoy')}
              <div class="speech-bubble">
                <div class="speech-who">${ev3.speakerName}</div>
                <div style="line-height:1.6;">${ev3.scene}</div>
              </div>
            </div>
          `;
          if (!sm.act3Outcome) {
            const curGold = pNat ? (pNat.gold || 0) : 0;
            const curGrain = pNat ? (pNat.grain || 0) : 0;
            const getAct3GoldNeed = (evId, cid) => {
              if (evId === 'rival_toast' && cid === 'a') return 50;
              if (evId === 'secret_pact' && cid === 'a') return 100;
              if (evId === 'scholar_meet' && cid === 'a') return 100;
              if (evId === 'merchant_tip' && cid === 'b' && curGrain < 120) return 60;
              return 0;
            };
            for (const ch of (ev3.choices || [])) {
              const goldNeed = getAct3GoldNeed(ev3.id, ch.id);
              const cantAfford = goldNeed > 0 && curGold < goldNeed;
              const cBtn = document.createElement('button');
              cBtn.className = 'banquet-choice-btn';
              if (cantAfford) {
                cBtn.disabled = true;
                cBtn.style.opacity = '0.55';
                cBtn.style.cursor = 'not-allowed';
              }
              cBtn.innerHTML = `
                <strong style="font-size:12.5px;color:var(--ink-primary);">${ch.label}${cantAfford ? ` <span style="color:var(--cinnabar);font-size:11px;font-weight:700;">（國庫不足 · 需 ${goldNeed} 金）</span>` : ''}</strong>
                <span style="font-size:11px;color:var(--ink-secondary);">${ch.hint}</span>
              `;
              cBtn.addEventListener('click', () => {
                if (cantAfford) return;
                Sound.chime();
                Dip.resolveSummitAct3(state, ch.id, pushEvent);
                renderSummitModal();
                updateTopBar();
              });
              bCard.appendChild(cBtn);
            }
          } else {
            const outBox = document.createElement('div');
            outBox.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(47,125,91,0.10);border:1px solid rgba(47,125,91,0.30);display:flex;flex-direction:column;gap:4px;';
            outBox.innerHTML = `
              <div style="font-size:12px;color:var(--ink-primary);line-height:1.55;">${sm.act3Outcome.desc}</div>
              <div style="font-size:11px;font-weight:700;color:#1d593e;">${(sm.act3Outcome.effects || []).join(' · ')}</div>
            `;
            bCard.appendChild(outBox);
          }
        }
        body.appendChild(bCard);

        if (sm.act3Outcome || !ev3) {
          const bFin = document.createElement('button');
          bFin.className = 'act-btn primary';
          bFin.textContent = '恭受賜胙・禮成退朝 →';
          bFin.addEventListener('click', () => {
            Sound.gong();
            Dip.completeSummitFinale(state, pushEvent);
            renderSummitModal();
            updateTopBar();
          });
          body.appendChild(bFin);
        }
      }

    } else if (sm.phase === 'result') {
      /* ---------- FINALE: 賜胙禮成 ---------- */
      title.textContent = '賜胙禮成 · 朝饗封賞榜';
      body.appendChild(renderSummitStepper(4));

      const suz = state.nations.find(n => n.isSuzerain);
      const suzM = suz && suz.monarch ? suz.monarch : { title: '天子', name: '姬雍', seed: 7777 };
      const suzTal = (suz && LGZ.Talents) ? LGZ.Talents.getMonarchTalent(state, suz.id) : null;
      const fin = sm.finaleSummary;

      if (fin) {
        const sacBox = document.createElement('div');
        sacBox.className = 'sacrificial-box';
        sacBox.innerHTML = `
          <div style="display:flex;align-items:flex-start;gap:10px;">
            ${suzTal ? renderPortraitBtn(suzTal, 'suzerain', '#8a5a18', 56) : LGZ.Portraits.renderSvg(suzM.seed, 'suzerain', '#8a5a18', 56)}
            <div style="flex:1;min-width:0;">
              <div class="sacrificial-head">
                <strong class="sacrificial-title">賜胙禮成 · ${suzM.title} ${suzM.name}</strong>
                <span class="ctx-badge" style="white-space:nowrap;">天下禮法 ${sm.ritualDelta >= 0 ? '+' : ''}${sm.ritualDelta}</span>
              </div>
              <div style="font-size:12px;color:var(--ink-primary);line-height:1.6;margin-top:4px;">${fin.line}</div>
            </div>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:#7a5210;background:rgba(255,255,255,0.65);padding:5px 9px;border-radius:7px;line-height:1.55;">
            賜胙恩典：+${fin.blessingGold} 金 · +${fin.blessingGrain} 糧${fin.blessingRep ? ` · <span style="white-space:nowrap;">聲譽 +${fin.blessingRep}</span>` : ''} · 使節「${fin.envoyName}」名望 +${fin.envoyRenown}
          </div>
        `;
        body.appendChild(sacBox);
      }

      const rankSec = document.createElement('div');
      rankSec.className = 'ctx-sec-lbl';
      rankSec.innerHTML = `<span>諸侯朝饗總評榜（出席 ${sm.arrivedIds.length}/${sm.invitedIds.length} 國）</span>`;
      body.appendChild(rankSec);

      for (const v of (sm.verdicts || [])) {
        const row = document.createElement('div');
        row.className = 'dip-card';
        const isMe = v.nationId === pid;
        row.style.borderColor = isMe ? 'var(--gold)' : '';
        const vNat = state.nations[v.nationId];
        const champHtml = v.isChampion ? '<span class="summit-champ-badge" style="white-space:nowrap;">拔得頭籌</span>' : '';
        const deadHtml = v.diedAtSummit ? '<span class="summit-death-stamp" style="white-space:nowrap;">卒於殿前</span>' : '';
        row.innerHTML = `
          <div class="envoy-profile" style="align-items:flex-start;">
            ${renderSummitEnvoyPortrait(v.nationId, v.envoyName, v.envoySeed || 101, vNat ? vNat.color.fill : '#777', 42, 'envoy')}
            <div class="envoy-main">
              <div class="summit-verdict-head">
                <strong class="summit-verdict-title">${v.nationName} · ${v.envoyName || '使節'}${isMe ? '（我方）' : ''} · ${v.poemTitle}</strong>
                <div class="summit-verdict-badges">
                  ${champHtml}${deadHtml}
                  <span class="ctx-badge" style="white-space:nowrap;${v.tier === '天子不悅' || v.diedAtSummit ? 'background:var(--cinnabar-soft);color:#8c231a;' : ''}">${v.tier}</span>
                </div>
              </div>
              <div class="summit-verdict-meta">
                <div>獻貢：${v.tributeName || '依禮常貢'}</div>
                <div>議政賜金 +${v.gold} · 賜糧 +${v.grain} · <span style="white-space:nowrap;">聲譽 ${v.repDelta >= 0 ? '+' : ''}${v.repDelta}</span></div>
              </div>
              ${v.remark ? `<div style="font-size:11px;color:var(--ink-primary);font-style:italic;margin-top:3px;line-height:1.5;">天子評：${v.remark}</div>` : ''}
            </div>
          </div>
        `;
        body.appendChild(row);
      }

      const bDone = document.createElement('button');
      bDone.className = 'act-btn primary';
      bDone.textContent = '謝恩退朝';
      bDone.addEventListener('click', () => {
        Sound.click();
        Dip.closeSummitResult(state);
        closeModalById('summit-modal');
        updateTopBar();
      });
      body.appendChild(bDone);
    }
  }

  /* ==================== 3-ACT YEAR-END GRAND COURT MODAL (歲末大朝) ==================== */
  function openYearEndCourtModal() {
    if (!state.yearEndCourt || state.yearEndCourt.sealed) return;
    state.yearEndCourt.collapsed = false;
    renderYearEndCourtModal();
    openOverlayModal('year-end-court-modal');
  }

  function renderYearEndCourtModal() {
    const yc = state.yearEndCourt;
    const body = document.getElementById('yec-body');
    const title = document.getElementById('yec-title');
    if (!yc || yc.sealed || !body) {
      closeModalById('year-end-court-modal');
      return;
    }
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const cal = getCalendarInfo();
    if (title) title.textContent = `${cal.dyn}${yc.year}年 · 歲末大朝`;
    body.innerHTML = '';
    const yecStepKey = `${yc.year}:${yc.step}`;
    if (body.dataset.lastStepKey !== yecStepKey) {
      body.dataset.lastStepKey = yecStepKey;
      body.scrollTop = 0;
      requestAnimationFrame(() => { body.scrollTop = 0; });
    }

    // 3-step stepper
    const stepBar = document.createElement('div');
    stepBar.className = 'summit-stepper';
    stepBar.style.gridTemplateColumns = 'repeat(3, 1fr)';
    stepBar.innerHTML = [
      { n: 1, lbl: '一幕・宗廟歲祭' },
      { n: 2, lbl: '二幕・歲末大議' },
      { n: 3, lbl: '三幕・論功封賞' }
    ].map(s => `<div class="summit-step ${s.n < yc.step ? 'done' : (s.n === yc.step ? 'active' : '')}">${s.lbl}</div>`).join('');
    body.appendChild(stepBar);

    // Grand Court Hall Stage (君主御階 + 百官依階列班 · 貫穿三幕)
    const isBarbCourt = !!(pNat && (pNat.nomadic || pNat.isBarbarian));
    const monTal = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, pid) : null;
    const pMon = pNat.monarch || (LGZ.generateMonarch ? LGZ.generateMonarch(pNat) : { title: '國君', name: pNat.name });
    const monRoleKey = pNat.isSuzerain ? 'suzerain' : 'monarch';
    const monSvg = monTal
      ? renderPortraitBtn(monTal, monRoleKey, pNat.color.fill, 60)
      : LGZ.Portraits.renderSvg(pMon.seed || 11, monRoleKey, pNat.color.fill, 60, pNat.culture);
    const courtiers = (state.talents || [])
      .filter(t => t && t.alive && t.nationId === pid && t.role !== 'monarch' && t.role !== 'idle')
      .sort((a, b) => ((b.rankIdx || 0) - (a.rankIdx || 0)) || ((b.renown || 0) - (a.renown || 0)) || ((b.age || 0) - (a.age || 0)));
    const eligibleSet = new Set(yc.eligibleIds || []);
    const escAttr = (s) => String(s || '').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const getCourtierRoleShort = (t) => {
      if (t.role === 'governor') {
        const nd = state.nodes.find(x => x.governorId === t.id) || (t.nodeId !== undefined && t.nodeId !== null ? state.nodes[t.nodeId] : null);
        if (nd) {
          const nm = LGZ.getDisplayName(nd).replace(/(郡|邑|城|關|都)$/, '');
          return `${nm.slice(0, 2)}守`;
        }
        return '城守';
      }
      if (t.role === 'general') {
        const lg = (state.legions || []).find(l => !l.disbanded && (l.generalId === t.id || l.id === t.roleTargetId));
        return lg ? lg.name.replace(/^[^·•]+[·•]/, '').slice(0, 3) : '主將';
      }
      if (t.role === 'envoy') {
        const ev = (state.envoys || []).find(e => e.talentId === t.id || (t.roleTargetId !== undefined && e.personId === t.roleTargetId));
        const tn = (ev && state.nations[ev.targetNationId]) ? state.nations[ev.targetNationId] : null;
        return tn ? `駐${tn.char}使` : '使節';
      }
      return '門客';
    };
    const hall = document.createElement('div');
    hall.className = 'yec-hall';
    const hasTempleHall = (yc.templeLvl || 0) > 0;
    hall.innerHTML = `
      <div class="yec-throne">
        ${monSvg}
        <div class="yec-throne-info">
          <div class="yec-throne-name">
            <span>${pMon.title || '國君'} · ${monTal ? monTal.name : (pMon.name || pNat.name)}</span>
            ${monTal ? renderRankBadge(monTal, pNat) : ''}
          </div>
          <div class="yec-throne-stats">
            <span>國庫 <strong>${Math.floor(pNat.gold || 0)}</strong> 金</span>
            <span>儲糧 <strong>${Math.floor(pNat.grain || 0)}</strong> 糧</span>
            <span>在朝百官 <strong>${courtiers.length}</strong> 員</span>
            ${hasTempleHall ? `<span>宗廟 <strong>${yc.templeLvl} 級</strong></span>` : ''}
          </div>
        </div>
      </div>
      <div class="yec-courtiers-hd">
        <span>百官班列（依爵階序次）</span>
        <span>滑過觀近績 · 點擊閱人物志</span>
      </div>
    `;
    const cGrid = document.createElement('div');
    cGrid.className = 'yec-courtiers';
    if (!courtiers.length) {
      cGrid.innerHTML = `<div style="font-size:11.5px;color:var(--ink-muted);padding:10px 6px;">朝中暫無群臣，君侯親理庶政。</div>`;
    } else {
      for (const t of courtiers) {
        const rm = (LGZ.Talents && LGZ.Talents.getRankMetaForNation)
          ? LGZ.Talents.getRankMetaForNation(state, t.rankIdx, pid)
          : ((LGZ.Talents && LGZ.Talents.getRankMeta) ? LGZ.Talents.getRankMeta(t.rankIdx, isBarbCourt) : { name: '士', displayName: '士' });
        const roleShort = getCourtierRoleShort(t);
        const latestLog = (t.logs && t.logs.length) ? t.logs[0] : '';
        const moodSt = (LGZ.Talents && LGZ.Talents.getMoodState) ? LGZ.Talents.getMoodState(t) : null;
        const isResent = !!(moodSt && (moodSt.key === 'mild_resent' || moodSt.key === 'deep_resent'));
        const isSpeaker = yc.step === 2 && yc.speakerId === t.id;
        const isElig = yc.step === 3 && eligibleSet.has(t.id);
        const extraCls = isSpeaker ? ' is-speaker' : (isElig ? ' is-eligible' : (yc.step === 1 && isResent ? ' is-resent' : ''));
        const tagHtml = isSpeaker
          ? '<span class="yec-courtier-tag tag-gold">奏議</span>'
          : (isElig ? '<span class="yec-courtier-tag tag-gold">待賞</span>'
          : (yc.step === 1 && isResent ? `<span class="yec-courtier-tag tag-red">${moodSt.key === 'deep_resent' ? '積怨' : '微怨'}</span>` : ''));
        const isElder = (LGZ.Talents && LGZ.Talents.getAgeTier) ? LGZ.Talents.getAgeTier(state, t).isElder : false;
        const pSvg = LGZ.Portraits.renderTalentSvg
          ? LGZ.Portraits.renderTalentSvg(t, pNat.color.fill, 42, t.role || 'governor', { isElder })
          : LGZ.Portraits.renderSvg(t.seed, t.role || 'governor', pNat.color.fill, 42, t.culture, t.hobby, t.rankIdx, isElder);
        const tile = document.createElement('div');
        tile.className = `yec-courtier portrait-clickable${extraCls}`;
        tile.dataset.bioTid = String(t.id);
        tile.dataset.tname = `${t.name}（${rm.displayName || rm.name || '士'}）`;
        tile.dataset.tcat = roleShort;
        tile.dataset.tdesc = latestLog ? `近績：${latestLog}` : '勤勉任事，暫無殊績。';
        tile.dataset.tstate = `名望 ${Math.floor(t.renown || 0)}${moodSt && moodSt.key !== 'steady' ? ` · ${moodSt.label}` : ''} · 點擊檢視人物志`;
        tile.innerHTML = `
          ${tagHtml}
          ${pSvg}
          <div class="yec-courtier-name">${escAttr(t.name)}</div>
          <div class="yec-courtier-meta">${renderRankBadge(t, pNat)}<span class="yec-courtier-role">${escAttr(roleShort)}</span></div>
        `;
        cGrid.appendChild(tile);
      }
    }
    hall.appendChild(cGrid);
    body.appendChild(hall);

    if (yc.step === 1) {
      const hasTemple = (yc.templeLvl || 0) > 0;
      const intro = document.createElement('div');
      intro.style.cssText = 'font-size:12px;color:var(--ink-secondary);line-height:1.65;padding:6px 10px;background:rgba(255,252,244,0.75);border-radius:10px;border:1px solid rgba(154,118,50,0.22);';
      intro.innerHTML = `歲暮將盡，百官齊集太廟之前，請君侯擇定今歲祭禮：`;
      body.appendChild(intro);

      const opts = [
        { mode: 'simple', label: '簡祭告祖（30 金 · 20 糧）', desc: '行常禮告祭先祖，平穩度歲並安撫朝臣（歸心 180 日）。', can: pNat.gold >= 30 && pNat.grain >= 20 },
        ...(hasTemple ? [{ mode: 'temple', label: `太廟大祭（${yc.templeLvl} 級宗廟 · 80 金 · 60 糧）`, desc: '啟用宗廟鐘磬大禮，盡釋朝臣前嫌、授「歸心」並提振聲譽與禮法。', can: pNat.gold >= 80 && pNat.grain >= 60 }] : []),
        { mode: 'skip', label: '今歲免祭（不費金糧）', desc: '省卻祭禮開銷，直接進入歲末大議。', can: true }
      ];
      for (const o of opts) {
        const btn = document.createElement('button');
        btn.className = 'court-decree-card';
        btn.disabled = !o.can;
        btn.innerHTML = `<div class="cd-hd">${o.label}</div><div class="cd-ds">${o.desc}</div>`;
        btn.addEventListener('click', () => {
          Sound.chime();
          if (o.mode !== 'skip' && Eco && Eco.performTempleRitual) {
            Eco.performTempleRitual(state, pid, pushEvent, { mode: o.mode, fromCourt: true });
          }
          yc.ritualChoice = o.mode;
          yc.step = 2;
          renderYearEndCourtModal();
          updateTopBar();
        });
        body.appendChild(btn);
      }
    } else if (yc.step === 2) {
      let sp = (yc.speakerId && LGZ.Talents) ? LGZ.Talents.getTalentById(state, yc.speakerId) : null;
      if (!sp || !sp.alive || sp.nationId !== pid || sp.role === 'idle') {
        sp = courtiers[0] || monTal || null;
      }
      const head = document.createElement('div');
      head.className = 'dip-card';
      head.innerHTML = `
        <div class="envoy-profile" style="align-items:center;">
          ${sp ? renderPortraitBtn(sp, sp.role || 'governor', pNat.color.fill, 48) : ''}
          <div class="envoy-main">
            <strong>${sp ? sp.name : '首席大臣'} 出班奏議 · ${yc.decreeTitle || '歲末國策'}</strong>
            <div style="font-size:12px;color:var(--ink-primary);margin-top:3px;line-height:1.55;">${yc.decreeSpeech || ''}</div>
          </div>
        </div>
      `;
      body.appendChild(head);

      for (const ch of (yc.decreeChoices || [])) {
        const gCost = ch.goldCost || (ch.key === 'fund_agri' ? 35 : ((ch.key === 'winter_drill' || ch.key === 'promote_rites') ? 30 : 0));
        const grCost = ch.grainCost || (ch.key === 'winter_drill' ? 40 : 0);
        const lackG = gCost > 0 && (pNat.gold || 0) < gCost;
        const lackGr = grCost > 0 && (pNat.grain || 0) < grCost;
        const blockTxt = lackG ? `國庫不足（需 ${gCost} 金）` : (lackGr ? `存糧不足（需 ${grCost} 糧）` : '');
        const btn = document.createElement('button');
        btn.className = 'court-decree-card';
        btn.disabled = !!blockTxt;
        btn.innerHTML = `<div class="cd-hd">${ch.label}</div>${blockTxt ? `<div class="cd-ds" style="color:var(--cinnabar);font-weight:600;">${blockTxt}</div>` : ''}`;
        btn.addEventListener('click', () => {
          Sound.gong();
          if (LGZ.Talents && LGZ.Talents.applyYearEndCourtDecree) {
            const msg = LGZ.Talents.applyYearEndCourtDecree(state, pid, yc.decreeKey, ch.key, pushEvent);
            if (msg) pushEvent({ title: `歲末大朝・${yc.decreeTitle}：${msg}`, severity: 'important', nationId: pid });
          }
          yc.decreePicked = ch.key;
          yc.step = 3;
          renderYearEndCourtModal();
          updateTopBar();
        });
        body.appendChild(btn);
      }
    } else {
      const eligible = (yc.eligibleIds || []).map(id => LGZ.Talents.getTalentById(state, id)).filter(t => t && t.alive && t.nationId === pid && t.role !== 'idle' && t.role !== 'monarch');
      if (!eligible.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:12px;color:var(--ink-secondary);padding:12px;text-align:center;background:rgba(255,255,255,0.62);border-radius:10px;';
        empty.textContent = '今歲尚無達晉爵門檻之功臣，百官稽首恭賀歲安。';
        body.appendChild(empty);
      } else {
        const isBarb = isBarbCourt;
        for (const t of eligible) {
          const rm = LGZ.Talents.getRankMetaForNation ? LGZ.Talents.getRankMetaForNation(state, t.rankIdx, pid) : LGZ.Talents.getRankMeta(t.rankIdx, isBarb);
          const opts = LGZ.Talents.getRewardOptions(t, isBarb);
          const optList = [];
          if (opts.mustPromote) {
            optList.push({ key: 'promote', label: `晉升「${opts.nextRankName}」（月俸 ${opts.nextSalary} 金）` });
          } else {
            if (opts.canPromote) optList.push({ key: 'promote', label: `晉升「${opts.nextRankName}」（月俸 ${opts.nextSalary} 金）` });
            if (opts.generous) optList.push({ key: 'generous', label: `厚賞（-${opts.generous.gold}金 -${opts.generous.grain}糧）` });
            if (opts.modest) optList.push({ key: 'modest', label: `薄賞（-${opts.modest.gold}金 -${opts.modest.grain}糧）` });
            optList.push({ key: 'stingy', label: '吝賞不封' });
          }
          if (!yc.rewardChoices[t.id] || !optList.some(o => o.key === yc.rewardChoices[t.id])) {
            yc.rewardChoices[t.id] = optList[0].key;
          }
          const latestFeat = (t.logs && t.logs.length) ? t.logs[0] : '';
          const card = document.createElement('div');
          card.className = 'dip-card';
          card.innerHTML = `
            <div class="envoy-profile" style="align-items:center;margin-bottom:6px;">
              ${renderPortraitBtn(t, t.role || 'governor', pNat.color.fill, 40)}
              <div class="envoy-main">
                <div class="dip-card-head" style="margin-bottom:0;">
                  <strong>${t.name} ${renderRankBadge(t, pNat)}</strong>
                  <span style="font-size:11px;color:var(--ink-muted);">名望 ${Math.floor(t.renown || 0)} · 現任 ${rm.name}</span>
                </div>
                ${latestFeat ? `<div style="font-size:11px;color:var(--ink-secondary);margin-top:2px;">近績：${escAttr(latestFeat)}</div>` : ''}
              </div>
            </div>
            <div class="dip-actions">
              ${optList.map(o => `<button class="dip-btn${yc.rewardChoices[t.id] === o.key ? ' active' : ''}" data-rkey="${o.key}">${o.label}</button>`).join('')}
            </div>
          `;
          card.querySelectorAll('[data-rkey]').forEach(b => {
            b.addEventListener('click', () => {
              Sound.click();
              yc.rewardChoices[t.id] = b.dataset.rkey;
              renderYearEndCourtModal();
            });
          });
          body.appendChild(card);
        }
        let totRewardGold = 0, totRewardGrain = 0;
        for (const t of eligible) {
          const opts = LGZ.Talents.getRewardOptions(t, isBarb);
          const pick = yc.rewardChoices[t.id];
          if (pick === 'generous' && opts.generous) { totRewardGold += opts.generous.gold; totRewardGrain += opts.generous.grain; }
          else if (pick === 'modest' && opts.modest) { totRewardGold += opts.modest.gold; totRewardGrain += opts.modest.grain; }
        }
        const overGold = totRewardGold > (pNat.gold || 0);
        const overGrain = totRewardGrain > (pNat.grain || 0);
        const sumLine = document.createElement('div');
        sumLine.style.cssText = 'font-size:11.5px;display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:8px;background:rgba(255,252,244,0.78);border:1px solid rgba(154,118,50,0.22);';
        sumLine.innerHTML = `<span>國庫 ${Math.floor(pNat.gold || 0)} 金 · ${Math.floor(pNat.grain || 0)} 糧</span><strong style="color:${(overGold || overGrain) ? 'var(--cinnabar)' : 'var(--ink-primary)'};">本次封賞：-${totRewardGold} 金 · -${totRewardGrain} 糧${(overGold || overGrain) ? '（將致赤字）' : ''}</strong>`;
        body.appendChild(sumLine);
      }
      const finBtn = document.createElement('button');
      finBtn.className = 'act-btn primary';
      finBtn.textContent = '頒詔封賞 · 歲末大朝禮成';
      finBtn.addEventListener('click', () => {
        Sound.gong();
        if (LGZ.Talents && LGZ.Talents.finalizeYearEndCourt) {
          LGZ.Talents.finalizeYearEndCourt(state, pid, yc.rewardChoices, pushEvent);
        }
        state.yearEndCourt = null;
        closeModalById('year-end-court-modal');
        updateTopBar(); renderRoster();
        if (document.getElementById('gov-modal') && !document.getElementById('gov-modal').classList.contains('hidden')) renderGovModal();
      });
      body.appendChild(finBtn);
    }
  }

  /* ==================== PLAYER MONARCH SUCCESSION MODAL (嗣君繼位) ==================== */
  function openSuccessionModal() {
    const pend = state.pendingSuccession;
    const body = document.getElementById('succession-body');
    const title = document.getElementById('succession-title');
    if (!pend || !body) return;
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const causeTxt = pend.cause === 'coup' ? '宮變遇弒' : (pend.cause === 'battle' ? '御駕陣亡' : '大行賓天');
    if (title) title.textContent = `${causeTxt} · 嗣君繼位`;
    body.innerHTML = '';

    const intro = document.createElement('div');
    intro.style.cssText = 'font-size:12px;color:var(--ink-secondary);line-height:1.6;';
    intro.textContent = `先君「${pend.oldName}」已薨，宗廟不可一日無主，請恭迎嗣君登基：`;
    body.appendChild(intro);

    const makeCard = (cand, key, tag, note) => {
      if (!cand) return null;
      const mObj = cand.monarchObj || {};
      const btn = document.createElement('button');
      btn.className = 'court-decree-card';
      btn.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          ${LGZ.Portraits.renderSvg(mObj.seed || 777, pNat.isSuzerain ? 'suzerain' : 'monarch', pNat.color.fill, 52)}
          <div style="flex:1;min-width:0;">
            <div class="cd-hd">${mObj.name || '嗣君'} <span class="ctx-badge">${tag}</span> <span style="font-size:11px;color:var(--ink-muted);">${cand.age || 24} 歲</span></div>
            <div style="margin-top:4px;">${renderTraitPills(cand.traits || [], 'monarch', true)}</div>
            <div class="cd-ds" style="margin-top:3px;">${note}</div>
          </div>
        </div>
      `;
      btn.addEventListener('click', () => {
        Sound.gong();
        LGZ.Talents.finalizePlayerSuccession(state, pid, key, pushEvent);
        closeModalById('succession-modal');
        updateTopBar(); renderRoster();
        if (document.getElementById('gov-modal') && !document.getElementById('gov-modal').classList.contains('hidden')) renderGovModal();
      });
      return btn;
    };

    const c1 = makeCard(pend.primogen, 'primogen', '嫡長正統', '依宗法立嫡長子繼統，天下禮法無損。');
    if (c1) body.appendChild(c1);
    if (pend.hasChoice && pend.branch) {
      const c2 = makeCard(pend.branch, 'branch', '旁支賢明', '破格擁立旁支才俊繼位（天下禮法 -3）。');
      if (c2) body.appendChild(c2);
    }
    openOverlayModal('succession-modal');
  }

  /* ==================== 30-DAY COLLAPSIBLE PENDING ACTION BADGES ==================== */
  function renderPendingBadges() {
    const wrap = document.getElementById('pending-badges');
    if (!wrap) return;
    if (state.spectatorMode) {
      if (wrap.dataset.sig !== '') { wrap.dataset.sig = ''; wrap.innerHTML = ''; }
      return;
    }
    const items = [];
    const daySec = LGZ.DAY_SEC || (150 / 90);
    if (state.yearEndCourt && !state.yearEndCourt.sealed) {
      const d = Math.max(1, Math.ceil(state.yearEndCourt.remDays || 30));
      items.push({ id: 'yec', label: '歲末大朝', days: d, urgent: d <= 7, onClick: () => openYearEndCourtModal() });
    }
    if (state.royalCoalition && state.royalCoalition.playerPendingRem > 0) {
      const d = Math.max(1, Math.ceil(state.royalCoalition.playerPendingRem / daySec));
      items.push({ id: 'coal', label: '勤王表態', days: d, urgent: d <= 7, onClick: () => openCoalitionModal(state.royalCoalition) });
    }
    const waitAccess = (state.envoys || []).find(e => e.mission === 'req_access' && e.state === 'req_access_wait' && e.waitRem > 0);
    if (waitAccess) {
      const d = Math.max(1, Math.ceil(waitAccess.waitRem / daySec));
      items.push({ id: 'acc', label: '外使借道', days: d, urgent: d <= 7, onClick: () => openAiAccessModal({ envoyId: waitAccess.id, fromNationId: waitAccess.nationId, targetNationId: waitAccess.targetNationId, offeredGold: waitAccess.offeredGold }) });
    }
    const sig = items.map(x => `${x.id}:${x.days}`).join('|');
    if (wrap.dataset.sig === sig) return;
    wrap.dataset.sig = sig;
    wrap.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pending-badge-btn${it.urgent ? ' urgent' : ''}`;
      b.innerHTML = `<span>${it.label}</span><span class="pb-days">${it.days}日</span>`;
      b.addEventListener('click', () => { Sound.click(); it.onClick(); });
      wrap.appendChild(b);
    }
  }

  function checkEndgame() {
    if (state.endgameShown || !state.running) return;
    const pid = state.playerNationId;
    const totalCities = state.nodes.filter(n => n.level > 0).length;
    const myCities = state.nodes.filter(n => n.ownerId === pid && n.level > 0).length;
    const rivalAlive = state.nations.some(n => n.id !== pid && !n.eliminated && !n.isSuzerain);
    const stayBtn = document.getElementById('btn-endgame-stay');

    if (myCities === 0) {
      state.endgameShown = true;
      state.defeated = true;
      setSpeed(0);
      document.getElementById('endgame-title').textContent = '國 祚 斷 絕';
      document.getElementById('endgame-desc').textContent = '我方最後一座城邑已告失守，社稷傾覆。你可以開啟全圖視野留於輿圖觀戰（不再彈出干擾事件），或重開新局。';
      if (stayBtn) stayBtn.textContent = '全圖觀戰';
      const egCh = document.getElementById('endgame-chronicle');
      if (egCh) {
        const items = [...(state.chronicle || [])].reverse();
        egCh.innerHTML = items.length
          ? items.map(c => `<div style="margin-bottom:4px;"><strong>${c.yearText}</strong>：${c.text}</div>`).join('')
          : '天下史記無載。';
      }
      openOverlayModal('endgame-modal');
    } else if (!rivalAlive || (totalCities > 0 && myCities / totalCities >= 0.60)) {
      state.endgameShown = true;
      state.defeated = false;
      setSpeed(0);
      document.getElementById('endgame-title').textContent = '一 統 天 下';
      document.getElementById('endgame-desc').textContent = `我方疆域已囊括 ${myCities}/${totalCities} 座城邑（達六成疆土），四海歸心、天下定於一尊！`;
      if (stayBtn) stayBtn.textContent = '留於輿圖';
      const egCh = document.getElementById('endgame-chronicle');
      if (egCh) {
        const items = [...(state.chronicle || [])].reverse();
        egCh.innerHTML = items.length
          ? items.map(c => `<div style="margin-bottom:4px;"><strong>${c.yearText}</strong>：${c.text}</div>`).join('')
          : '天下史記無載。';
      }
      openOverlayModal('endgame-modal');
    }
  }


  /* ==================== ROYAL AUDIENCE MODAL (使節覲見 / 殿前議約) ==================== */
  function openAudienceModal(envoyId) {
    const ev = state.envoys.find(e => e.id === envoyId && e.nationId === state.playerNationId);
    if (!ev) return;
    const tNat = state.nations[ev.targetNationId];
    if (!tNat || tNat.eliminated) return;
    const p = Dip.getPair(state, state.playerNationId, ev.targetNationId);
    const startStep = (ev.state === 'audience' && p && !p.atWar) ? 'menu' : 'treaty';
    state.audSession = { mode: 'ours', envoyId: ev.id, targetId: ev.targetNationId, answers: {}, activeKind: null, step: startStep, banquetMsg: null };
    renderAudienceModal();
    openOverlayModal('audience-modal');
  }

  function openForeignAudienceModal(envoyId) {
    const ev = state.envoys.find(e => e.id === envoyId && e.targetNationId === state.playerNationId && e.nationId !== state.playerNationId);
    if (!ev) return;
    const tNat = state.nations[ev.nationId];
    if (!tNat || tNat.eliminated) return;
    state.audSession = { mode: 'foreign', envoyId: ev.id, targetId: ev.nationId, answers: {}, activeKind: null, step: 'treaty', banquetMsg: null };
    renderAudienceModal();
    openOverlayModal('audience-modal');
  }

  function renderAudienceModal() {
    const aud = state.audSession;
    if (!aud) { closeModalById('audience-modal'); return; }
    const ev = state.envoys.find(e => e.id === aud.envoyId);
    const tNat = state.nations[aud.targetId];
    if (!ev || !tNat || tNat.eliminated) { closeModalById('audience-modal'); return; }

    const isForeign = aud.mode === 'foreign';
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const p = Dip.getPair(state, pid, tNat.id);
    const tier = LGZ.getRelationTier(p.rel);
    const allied = Dip.areAllied(state, pid, tNat.id);
    const vassal = Dip.isVassal && Dip.isVassal(state, pid, tNat.id);
    const accRem = Dip.getAccessRem(state, pid, tNat.id);
    const suzNatAud = state.nations.find(n => n.isSuzerain && !n.eliminated) || null;
    const playerIsVassalAud = !!(suzNatAud && Dip.isVassal && Dip.isVassal(state, pid, suzNatAud.id));

    const inTreaty = isForeign || aud.step === 'treaty' || p.atWar;
    document.getElementById('aud-title').textContent = isForeign
      ? `召見外使 · ${tNat.name}`
      : `${inTreaty ? '殿前議約' : '使節覲見'} · ${tNat.name}`;
    const rb = document.getElementById('aud-rel-badge');
    const vassalLblAud = (Dip.getVassalLabel && Dip.getVassalLabel(state)) || '封邦';
    const relSuffix = p.atWar ? ' · 交戰中' : (vassal ? ` · ${vassalLblAud}` : (allied ? ' · 同盟' : ''));
    rb.textContent = `${tier.name}${relSuffix}`;
    rb.title = `邦交指數 ${p.rel}`;

    const body = document.getElementById('aud-body');
    body.innerHTML = '';

    const evTal = (LGZ.Talents && ev.talentId) ? LGZ.Talents.getTalentById(state, ev.talentId) : null;
    const evDisplayName = (evTal && evTal.name) || ev.name || (isForeign ? '外使' : '特使');
    const intro = document.createElement('div');
    intro.className = 'speech-row';
    if (isForeign) {
      const pMon = pNat.monarch || LGZ.generateMonarch(pNat);
      const pMt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, pid) : null;
      intro.innerHTML = `
        ${pMt ? renderPortraitBtn(pMt, pNat.isSuzerain ? 'suzerain' : 'monarch', pNat.color.fill, 54) : LGZ.Portraits.renderSvg(pMon.seed, pNat.isSuzerain ? 'suzerain' : 'monarch', pNat.color.fill, 54, pNat.culture)}
        <div class="speech-bubble">
          <div class="speech-who">${pMon.title} · ${pMon.name}（${pNat.name}）</div>
          <div>${tNat.name}駐使 <strong>${evDisplayName}</strong> 奉召入殿，請君侯示下：</div>
        </div>
        ${evTal ? renderPortraitBtn(evTal, 'envoy', tNat.color.fill, 48) : LGZ.Portraits.renderSvg(ev.seed || 202, 'envoy', tNat.color.fill, 48)}
      `;
    } else {
      const tMon = tNat.monarch || LGZ.generateMonarch(tNat);
      const tMt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, tNat.id) : null;
      intro.innerHTML = `
        ${tMt ? renderPortraitBtn(tMt, tNat.isSuzerain ? 'suzerain' : 'monarch', tNat.color.fill, 54) : LGZ.Portraits.renderSvg(tMon.seed, tNat.isSuzerain ? 'suzerain' : 'monarch', tNat.color.fill, 54, tNat.culture)}
        <div class="speech-bubble">
          <div class="speech-who">${tMon.title} · ${tMon.name}</div>
          <div>我方使節 <strong>${evDisplayName}</strong> 已抵都城覲見，${inTreaty ? '請擇一議題當殿商議：' : '請定奪使事：'}</div>
        </div>
        ${evTal ? renderPortraitBtn(evTal, 'envoy', pNat.color.fill, 48) : LGZ.Portraits.renderSvg(ev.seed || 101, 'envoy', pNat.color.fill, 48)}
      `;
    }
    body.appendChild(intro);

    if (!inTreaty) {
      // Layer 1 (ours only): Direct stationing role choice + 殿前議約 / 告辭返國
      const menuWrap = document.createElement('div');
      menuWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

      const yEst = Dip.estimateEnvoyYield ? Dip.estimateEnvoyYield(state, ev, ev.networkDepth || 1) : { tradeGold: 0, grainAmount: 0, farmSum: 0, isTriMode: false };
      if (yEst.isTriMode) {
        const bStat = document.createElement('button');
        bStat.className = 'act-btn primary btn-stacked';
        bStat.style.width = '100%';
        bStat.innerHTML = `<span class="pb-main">派駐使館 · 縱橫兼行</span><span class="pb-cost">約 +${yEst.tradeGold}金／+${yEst.grainAmount}糧 · 兼行諜報</span>`;
        bStat.addEventListener('click', () => {
          Sound.chime();
          ev.state = 'stationed';
          if (ev.mission === 'peace') ev.mission = 'trade';
          closeModalById('audience-modal');
          state.audSession = null;
          renderDipModal(); updateTopBar();
        });
        menuWrap.appendChild(bStat);
      } else {
        const alreadyStationed = ev.state === 'stationed';
        const statSec = document.createElement('div');
        statSec.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:8px 10px;border-radius:10px;background:rgba(255,252,244,0.72);border:1px solid rgba(154,118,50,0.22);';
        statSec.innerHTML = `<div style="font-size:11px;font-weight:600;color:var(--ink-secondary);">${alreadyStationed ? '駐館職司（點現行維持，切換將重置等級）' : '派駐使館 · 擇定職司'}</div>`;
        const statGrid = document.createElement('div');
        statGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;';
        const mChoices = [
          { key: 'trade', label: '駐館通商', sub: `約 +${yEst.tradeGold}金/趟`, tip: `派駐後即開展通商，預估每趟獲利約 ${yEst.tradeGold} 金` },
          { key: 'grain', label: '駐館糴糧', sub: `約 +${yEst.grainAmount}糧/趟`, tip: `派駐後即開展免金運糧（${tNat.name}農田總級 ${yEst.farmSum}），預估每趟運糧約 ${yEst.grainAmount}` },
          { key: 'spy', label: '駐館諜報', sub: '探查敵情', tip: '派駐後即建立諜網，逐步刺探對方兵力與國情' }
        ];
        for (const mc of mChoices) {
          const isCur = alreadyStationed && ev.mission === mc.key;
          const btn = document.createElement('button');
          btn.className = `act-btn ${(!alreadyStationed || isCur) ? 'primary' : ''} btn-stacked`;
          btn.title = isCur ? `維持現行「${mc.label}」（保留 ${ev.networkDepth || 1} 級網路）` : (alreadyStationed ? `${mc.tip}（改任將重置網路等級）` : mc.tip);
          btn.innerHTML = `<span class="pb-main">${isCur ? `維持${mc.label.slice(2)}` : mc.label}</span><span class="pb-cost">${isCur ? `現行 ${ev.networkDepth || 1} 級` : mc.sub}</span>`;
          btn.addEventListener('click', () => {
            Sound.chime();
            if (alreadyStationed) {
              if (ev.mission !== mc.key && Dip.switchEnvoyMission) {
                Dip.switchEnvoyMission(state, ev, mc.key);
              }
            } else {
              ev.state = 'stationed';
              ev.mission = mc.key;
              ev.networkDepth = 1;
              ev.networkProg = 0;
              ev.caravanTimer = 2;
            }
            closeModalById('audience-modal');
            state.audSession = null;
            renderDipModal(); updateTopBar();
          });
          statGrid.appendChild(btn);
        }
        statSec.appendChild(statGrid);
        menuWrap.appendChild(statSec);
      }

      const bTreaty = document.createElement('button');
      bTreaty.className = 'act-btn';
      bTreaty.style.width = '100%';
      bTreaty.textContent = '殿前議約';
      bTreaty.addEventListener('click', () => {
        Sound.click();
        aud.step = 'treaty';
        renderAudienceModal();
      });
      menuWrap.appendChild(bTreaty);

      const bHome = document.createElement('button');
      bHome.className = 'act-btn';
      bHome.style.width = '100%';
      bHome.textContent = '告辭返國';
      bHome.addEventListener('click', () => {
        Sound.click();
        Dip.recallEnvoy(state, ev, true);
        closeModalById('audience-modal');
        state.audSession = null;
        renderDipModal(); updateTopBar();
      });
      menuWrap.appendChild(bHome);

      body.appendChild(menuWrap);
      return;
    }

    // Layer 2: 殿前議約 / 召見外使
    const optRow = document.createElement('div');
    optRow.className = 'dip-actions';
    const askTopic = (kind) => {
      Sound.click();
      aud.banquetMsg = null;
      if (!aud.answers[kind]) {
        aud.answers[kind] = Dip.evaluateTreaty(state, pid, tNat.id, kind, { viaForeignEnvoy: isForeign });
      }
      aud.activeKind = kind;
      renderAudienceModal();
    };

    if (p.atWar) {
      const bTr = document.createElement('button');
      bTr.className = `dip-btn ${aud.activeKind === 'truce' ? 'active' : ''}`;
      bTr.textContent = tNat.isSuzerain ? '請罪議和' : '停火議和';
      bTr.addEventListener('click', () => askTopic('truce'));
      optRow.appendChild(bTr);
    } else {
      if (!allied && !tNat.isSuzerain && !pNat.isSuzerain) {
        const bAl = document.createElement('button');
        bAl.className = `dip-btn ${aud.activeKind === 'alliance' ? 'active' : ''}`;
        bAl.textContent = '商議結盟';
        bAl.addEventListener('click', () => askTopic('alliance'));
        optRow.appendChild(bAl);
      }
      if (accRem <= 0) {
        const bAcc = document.createElement('button');
        bAcc.className = `dip-btn ${aud.activeKind === 'access' ? 'active' : ''}`;
        bAcc.textContent = '請求借道';
        bAcc.addEventListener('click', () => askTopic('access'));
        optRow.appendChild(bAcc);
      }
      if (isForeign && Dip.canBanquetForeignEnvoy && Dip.banquetForeignEnvoy) {
        const bqChk = Dip.canBanquetForeignEnvoy(state, pid, tNat.id);
        const bBanq = document.createElement('button');
        bBanq.className = 'dip-btn';
        bBanq.textContent = bqChk.coolDays ? `賜宴款待（${bqChk.coolDays}日）` : '賜宴款待';
        bBanq.disabled = !bqChk.ok;
        bBanq.title = bqChk.ok ? '花費 20 金、25 糧設宴款待外使，邦交 +8~+10（每 180 日可宴一次）' : bqChk.reason;
        bBanq.dataset.actTitle = '賜宴款待';
        bBanq.dataset.actBody = `以東道主之禮設宴款待 ${tNat.name} 駐使 ${evDisplayName}，增進雙邊邦交。`;
        bBanq.dataset.actMeta = bqChk.ok ? '花費 20 金 · 25 糧 · 邦交 +8~10 · 每 180 日可宴一次' : bqChk.reason;
        bBanq.addEventListener('click', () => {
          const res = Dip.banquetForeignEnvoy(state, pid, tNat.id, pushEvent);
          if (res && res.ok) {
            Sound.chime();
            aud.answers = {};
            aud.activeKind = null;
            aud.banquetMsg = `已設宴款待 ${tNat.name} 駐使 ${res.evName}，賓主盡歡，雙邊邦交 +${res.gain}！`;
            renderAudienceModal(); renderDipModal(); updateTopBar();
          }
        });
        optRow.appendChild(bBanq);
      }
      if (!(tNat.isSuzerain && playerIsVassalAud)) {
        const wChk = Dip.canDeclareWar(state, pid, tNat.id);
        const bWar = document.createElement('button');
        bWar.className = 'dip-btn war';
        const isSuzTarget = !!tNat.isSuzerain;
        const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
        bWar.textContent = isSuzTarget ? '舉兵伐王' : (p.truceRem > 0 ? '毀約宣戰' : (isForeign ? '下書宣戰' : '正式宣戰'));
        bWar.dataset.actTitle = bWar.textContent;
        bWar.dataset.actBody = isSuzTarget
          ? (ritNow >= 40 ? `舉兵冒犯天子將與天下為敵！${vassalLblAud}諸侯將依情勢表態是否奉詔勤王討逆。` : '禮崩樂壞之世舉兵犯闕，將重損天下禮法與國際聲譽。')
          : (p.truceRem > 0 ? '停戰期內毀約開戰將重創聲譽與天下禮法，並強制驅離彼此境內軍團。' : (isForeign ? '當殿向對方駐使遞交戰書並逐返其國，合乎先禮後兵，不損國際聲譽。' : '由駐使當殿遞交戰書，正式進入交戰狀態。'));
        bWar.dataset.actMeta = isSuzTarget ? (ritNow >= 40 ? '觸發列國勤王表態 · 禮法 -5' : '聲譽 -10 · 禮法 -5') : (p.truceRem > 0 ? '聲譽 -15 · 天下禮法 -3.5' : '不折損國際聲譽');
        bWar.disabled = !wChk.ok;
        if (!wChk.ok) bWar.title = wChk.reason;
        bWar.addEventListener('click', () => {
          if (Dip.declareWar(state, pid, tNat.id, pushEvent)) {
            Sound.gong();
            closeModalById('audience-modal');
            state.audSession = null;
            renderDipModal(); updateTopBar();
          }
        });
        optRow.appendChild(bWar);
      }
    }
    body.appendChild(optRow);

    // Banquet inline confirmation banner
    if (aud.banquetMsg) {
      const bBox = document.createElement('div');
      bBox.style.cssText = 'padding:9px 12px;border-radius:10px;background:rgba(47,125,91,0.10);border:1px solid rgba(47,125,91,0.38);font-size:12px;font-weight:600;color:#215e43;';
      bBox.textContent = aud.banquetMsg;
      body.appendChild(bBox);
    }

    // Response Card for Active Topic
    if (aud.activeKind && aud.answers[aud.activeKind]) {
      const ans = aud.answers[aud.activeKind];
      const box = document.createElement('div');
      box.style.cssText = 'padding:10px 12px;border-radius:11px;background:rgba(255,248,236,0.92);border:1px solid rgba(181,128,36,0.42);display:flex;flex-direction:column;gap:7px;';
      const canAfford = pNat.gold >= (ans.goldCost || 0);
      const replyTitle = isForeign
        ? `外使 ${evDisplayName} 代${tNat.isSuzerain ? '天子' : '其國君'}答覆`
        : (tNat.isSuzerain ? `${tNat.dynasty || ''}天子諭覆` : `${tNat.name}君回覆`);
      box.innerHTML = `<div style="font-size:12.5px;font-weight:700;color:var(--ink-primary);">${replyTitle}：${ans.reason}</div>`;

      if (!ans.refused) {
        const actBtns = document.createElement('div');
        actBtns.className = 'dip-actions';
        const bAgree = document.createElement('button');
        bAgree.className = 'dip-btn active';
        bAgree.textContent = ans.goldCost > 0
          ? (canAfford ? `同意並付 ${ans.goldCost} 金締約` : `國庫不足 ${ans.goldCost} 金`)
          : '同意無條件締約';
        bAgree.disabled = ans.goldCost > 0 && !canAfford;
        bAgree.addEventListener('click', () => {
          if (Dip.executeTreaty(state, pid, tNat.id, aud.activeKind, ans.goldCost || 0, pushEvent)) {
            Sound.gong();
            delete aud.answers[aud.activeKind];
            aud.activeKind = null;
            renderAudienceModal(); renderDipModal(); updateTopBar();
          }
        });
        const bRefuse = document.createElement('button');
        bRefuse.className = 'dip-btn'; bRefuse.textContent = '婉拒此議';
        bRefuse.addEventListener('click', () => { Sound.click(); aud.activeKind = null; renderAudienceModal(); });
        actBtns.appendChild(bAgree); actBtns.appendChild(bRefuse);
        box.appendChild(actBtns);
      }
      body.appendChild(box);
    }

    // Bottom navigation
    const foot = document.createElement('div');
    foot.className = 'modal-actions';
    if (isForeign) {
      const bClose = document.createElement('button');
      bClose.className = 'act-btn';
      bClose.textContent = '退朝送客';
      bClose.addEventListener('click', () => {
        Sound.click();
        closeModalById('audience-modal');
        state.audSession = null;
      });
      foot.appendChild(bClose);
    } else if (!p.atWar) {
      const bBack = document.createElement('button');
      bBack.className = 'act-btn';
      bBack.textContent = '← 返回';
      bBack.addEventListener('click', () => {
        Sound.click();
        aud.step = 'menu';
        aud.activeKind = null;
        renderAudienceModal();
      });
      foot.appendChild(bBack);
    } else {
      const bHome = document.createElement('button');
      bHome.className = 'act-btn';
      bHome.textContent = '告辭返國';
      bHome.addEventListener('click', () => {
        Sound.click();
        Dip.recallEnvoy(state, ev, true);
        closeModalById('audience-modal');
        state.audSession = null;
        renderDipModal(); updateTopBar();
      });
      foot.appendChild(bHome);
    }
    body.appendChild(foot);
  }

  /* ==================== DIPLOMATIC GIFT MODAL (遣使贈禮) ==================== */
  function openGiftModal(targetNationId, ev, lastResult) {
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    const tNat = state.nations[targetNationId];
    if (!pNat || !tNat || tNat.eliminated) { closeModalById('gift-modal'); return; }
    const p = Dip.getPair(state, pid, tNat.id);
    const tier = LGZ.getRelationTier(p.rel);
    const tMon = tNat.monarch || LGZ.generateMonarch(tNat);
    const tMt = LGZ.Talents ? LGZ.Talents.getMonarchTalent(state, tNat.id) : null;
    const evTal = (ev && LGZ.Talents && ev.talentId) ? LGZ.Talents.getTalentById(state, ev.talentId) : null;
    const opts = Dip.getGiftOptions ? Dip.getGiftOptions(state, pid, tNat.id) : [];
    const recentCnt = p.recentGifts || 0;
    const dimNote = recentCnt === 0
      ? '近期尚未致禮，此次贈禮可發揮全額邦交效果。'
      : `近期已致禮 ${recentCnt} 次，連續贈禮效果遞減（每半年逐步恢復）；若對方糧荒，贈糧仍具高回報。`;

    document.getElementById('gift-modal-title').textContent = `遣使贈禮 · ${tNat.name}`;
    const body = document.getElementById('gift-modal-body');
    body.innerHTML = `
      <div class="speech-row">
        ${tMt ? renderPortraitBtn(tMt, tNat.isSuzerain ? 'suzerain' : 'monarch', tNat.color.fill, 54) : LGZ.Portraits.renderSvg(tMon.seed, tNat.isSuzerain ? 'suzerain' : 'monarch', tNat.color.fill, 54, tNat.culture)}
        <div class="speech-bubble">
          <div class="speech-who">${tMon.title} · ${tMon.name}（${tNat.name} · ${tier.name} ${p.rel}）</div>
          <div style="line-height:1.55;">${lastResult ? lastResult.reaction : `「${ev ? (ev.name || '貴使') : '貴使'}遠來，不知此番備有何禮？」`}</div>
        </div>
        ${evTal ? renderPortraitBtn(evTal, 'envoy', pNat.color.fill, 46) : (ev ? LGZ.Portraits.renderSvg(ev.seed || 101, 'envoy', pNat.color.fill, 46) : '')}
      </div>
      <div style="font-size:11px;color:var(--ink-muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <span>${dimNote}</span>
        <span style="font-family:var(--mono);color:var(--ink-secondary);">國庫 ${Math.floor(pNat.gold)} 金 · ${Math.floor(pNat.grain)} 糧</span>
      </div>
      <div class="gift-grid" id="gift-opt-grid"></div>
    `;
    const grid = body.querySelector('#gift-opt-grid');
    for (const o of opts) {
      const btn = document.createElement('button');
      btn.className = 'gift-opt-btn';
      btn.disabled = !o.canAfford || p.atWar;
      const costTxt = o.res === 'gold' ? `${o.cost} 金` : `${o.cost} 糧`;
      const famTag = (o.id === 'relief_grain' && o.targetLowGrain) ? ' · 救荒加成!' : '';
      btn.innerHTML = `
        <div class="go-hd"><span>${o.name}</span><span style="font-family:var(--mono);font-size:11.5px;">${costTxt}</span></div>
        <div class="go-eff">邦交 +${o.effRel}${famTag}</div>
        <div class="go-sub">${o.desc}</div>
      `;
      btn.addEventListener('click', () => {
        const res = Dip.sendGift(state, pid, tNat.id, o.id, ev ? ev.personId : null, pushEvent);
        if (res) {
          Sound.chime();
          renderDipModal(); updateTopBar();
          openGiftModal(tNat.id, ev, res);
        }
      });
      grid.appendChild(btn);
    }
    openOverlayModal('gift-modal');
  }

  /* ==================== TWO-TAB DIPLOMACY MODAL (使節 / 列國) ==================== */
  function renderDipModal() {
    const pid = state.playerNationId;
    const pNat = state.nations[pid];
    if (!pNat) return;
    const roster = Dip.ensureEnvoyRoster(state, pid);
    const activeEnvs = state.envoys.filter(e => e.nationId === pid);
    const envCap = Dip.getEnvoyCap(state, pid);

    const envBadge = document.getElementById('dip-envoy-badge');
    if (envBadge) envBadge.textContent = `使節 ${activeEnvs.length}/${envCap}`;

    const list = document.getElementById('dip-nation-list');
    if (!list) return;
    list.innerHTML = '';

    // ENVOYS (Compact Quick-Control Cards; cross-nation dispatch routed cleanly to 列國邦交)
      const jumpToRepLedger = () => {
        Sound.click();
        state.repPickerFor = null;
        closeGovDrawer();
        openLedgerModal('rep');
      };
      for (const person of roster.slice(0, envCap)) {
        const ev = activeEnvs.find(e => e.personId === person.id) || null;
        const card = document.createElement('div');
        card.className = 'dip-card envoy-compact-card';
        const eTal = (LGZ.Talents && person.talentId) ? LGZ.Talents.getTalentById(state, person.talentId) : null;
        const svg = eTal ? renderPortraitBtn(eTal, 'envoy', pNat.color.fill, 42) : LGZ.Portraits.renderSvg(person.seed, 'envoy', pNat.color.fill, 42);
        const eTraitsHtml = eTal ? renderTraitPills(eTal.traits, 'envoy', false, eTal.hobby) : '';
        const eSalTxt = eTal ? ` · ${LGZ.Talents.getTalentSalary(eTal)}金/月` : '';
        if (!ev) {
          card.innerHTML = `
            <div class="envoy-profile" style="align-items:flex-start;gap:9px;">
              ${svg}
              <div class="envoy-main" style="gap:4px;">
                <div class="dip-card-head">
                  <div class="dip-nat-id"><span>${person.name}</span><span class="ctx-badge">${person.temperament || '溫雅端方'}${eSalTxt}</span></div>
                  <span class="status-chip ready">都城待命</span>
                </div>
                ${eTraitsHtml}
                <div class="envoy-compact-bar">
                  <button class="dip-btn active" data-jump-rep="1">列國調遣 ›</button>
                  <button class="dip-btn" data-swap-envoy="1" data-act-title="撤換使節" data-act-body="原使節 ${person.name} 卸任後將退回都城為在朝門客，自在朝門客授節接任免另支聘金。" data-act-meta="僅都城待命時可撤換">撤換</button>
                </div>
              </div>
            </div>
          `;
          card.querySelector('[data-jump-rep="1"]').addEventListener('click', jumpToRepLedger);
          card.querySelector('[data-swap-envoy="1"]').addEventListener('click', () => {
            Sound.click();
            openTalentPicker('envoy_replace', person.id);
          });
        } else {
          const tNat = state.nations[ev.targetNationId];
          const p = tNat ? Dip.getPair(state, pid, tNat.id) : null;
          const estCur = Dip.estimateEnvoyYield ? Dip.estimateEnvoyYield(state, ev) : { tradeGold: 0, grainAmount: 0, farmSum: 0, capSum: 0, depth: ev.networkDepth || 1, isTriMode: false };
          const estLv1 = Dip.estimateEnvoyYield ? Dip.estimateEnvoyYield(state, ev, 1) : estCur;
          const isTri = !!estCur.isTriMode;
          let stTxt = '在途';
          if (ev.state === 'returning') stTxt = '返歸都城';
          else if (ev.state === 'traveling') stTxt = `赴${tNat?.name || ''}都城`;
          else if (ev.mission === 'summit') stTxt = '赴王都朝饗';
          else if (ev.state === 'audience') stTxt = `抵${tNat?.name || ''}·待議約`;
          else if (isTri) stTxt = `駐${tNat?.name || ''}·三策 ${ev.networkDepth} 級`;
          else stTxt = `駐${tNat?.name || ''}·${ev.mission === 'spy' ? `諜報 ${ev.networkDepth} 級` : (ev.mission === 'grain' ? `糴糧 ${ev.networkDepth} 級` : `通商 ${ev.networkDepth} 級`)}`;

          card.innerHTML = `
            <div class="envoy-profile" style="align-items:flex-start;gap:9px;">
              ${svg}
              <div class="envoy-main" style="gap:4px;">
                <div class="dip-card-head">
                  <div class="dip-nat-id"><span>${ev.name || person.name}</span><span class="ctx-badge">${person.temperament || '溫雅端方'}${eSalTxt}</span></div>
                  <span class="status-chip ${ev.state === 'stationed' ? 'ready' : 'march'}">${stTxt}</span>
                </div>
                ${eTraitsHtml}
                <div class="envoy-compact-bar" data-cbar="1"></div>
              </div>
            </div>
          `;
          const cbar = card.querySelector('[data-cbar="1"]');
          if (ev.state === 'stationed' && ev.mission !== 'summit' && p && !p.atWar) {
            const trdActive = isTri || ev.mission === 'trade';
            const grnActive = isTri || ev.mission === 'grain';
            const spyActive = isTri || ev.mission === 'spy';

            const bTrd = document.createElement('button');
            bTrd.className = `dip-btn ${trdActive ? 'active' : ''}`;
            bTrd.textContent = '通商';
            bTrd.dataset.actTitle = isTri ? '通商（縱橫兼行）' : '駐館通商';
            bTrd.dataset.actBody = `遣商隊往返兩國都城牟利，收益依兩國都城規模合計（${estCur.capSum} 級）與駐館階級提升。`;
            bTrd.dataset.actMeta = trdActive
              ? `目前預估每趟約 ＋${estCur.tradeGold} 金${isTri ? ' · 三策同開' : `（第 ${estCur.depth} 級）`}`
              : `切換後 1 級預估約 ＋${estLv1.tradeGold} 金／趟 · 將重置階級`;
            bTrd.addEventListener('click', () => {
              if (isTri || ev.mission === 'trade') return;
              Sound.click();
              const tt = document.getElementById('trait-tooltip'); if (tt) tt.classList.add('hidden');
              Dip.switchEnvoyMission(state, ev, 'trade');
              renderDipModal();
            });
            cbar.appendChild(bTrd);

            const bGrn = document.createElement('button');
            bGrn.className = `dip-btn ${grnActive ? 'active' : ''}`;
            bGrn.textContent = '糴糧';
            bGrn.dataset.actTitle = isTri ? '糴糧（縱橫兼行）' : '駐館糴糧';
            bGrn.dataset.actBody = `免金遣商隊自 ${tNat.name} 購運糧草返國，運糧量依所駐國農田總等級（共 ${estCur.farmSum} 級）與駐館階級提升。`;
            bGrn.dataset.actMeta = grnActive
              ? `目前預估每趟約 ＋${estCur.grainAmount} 糧${isTri ? ' · 三策同開' : `（第 ${estCur.depth} 級）`}`
              : `切換後 1 級預估約 ＋${estLv1.grainAmount} 糧／趟 · 將重置階級`;
            bGrn.addEventListener('click', () => {
              if (isTri || ev.mission === 'grain') return;
              Sound.click();
              const tt = document.getElementById('trait-tooltip'); if (tt) tt.classList.add('hidden');
              Dip.switchEnvoyMission(state, ev, 'grain');
              renderDipModal();
            });
            cbar.appendChild(bGrn);

            const bSpy = document.createElement('button');
            bSpy.className = `dip-btn ${spyActive ? 'active' : ''}`;
            bSpy.textContent = '諜報';
            bSpy.dataset.actTitle = isTri ? '諜報（縱橫兼行）' : '駐館諜報';
            bSpy.dataset.actBody = `於 ${tNat.name} 布建暗樁密探網，隨駐館階級逐步揭露都城、鄰邑乃至全境兵力與動向。`;
            bSpy.dataset.actMeta = spyActive
              ? `目前密探第 ${ev.networkDepth} 級${isTri ? ' · 三策同開' : ''}`
              : '切換後自第 1 級重新布建 · 將重置階級';
            bSpy.addEventListener('click', () => {
              if (isTri || ev.mission === 'spy') return;
              Sound.click();
              const tt = document.getElementById('trait-tooltip'); if (tt) tt.classList.add('hidden');
              Dip.switchEnvoyMission(state, ev, 'spy');
              renderDipModal();
            });
            cbar.appendChild(bSpy);

            const sep = document.createElement('span');
            sep.className = 'envoy-compact-sep';
            cbar.appendChild(sep);

            const bGift = document.createElement('button');
            bGift.className = 'dip-btn'; bGift.textContent = '贈禮';
            bGift.dataset.actTitle = '遣使贈禮';
            bGift.dataset.actBody = `開啟贈禮視窗，向 ${tNat.name} 致贈金幣或撥運糧草救荒；可連續贈禮但效果遞減。`;
            bGift.dataset.actMeta = '三檔贈金 ＋ 贈糧救荒';
            bGift.addEventListener('click', () => {
              Sound.click();
              openGiftModal(tNat.id, ev);
            });
            cbar.appendChild(bGift);
          }

          if ((ev.state === 'stationed' || ev.state === 'audience') && ev.mission !== 'summit') {
            const bAud = document.createElement('button');
            bAud.className = 'dip-btn'; bAud.textContent = '議約';
            bAud.addEventListener('click', () => { Sound.click(); openAudienceModal(ev.id); });
            cbar.appendChild(bAud);

            const bHome = document.createElement('button');
            bHome.className = 'dip-btn'; bHome.textContent = '召回';
            bHome.dataset.actTitle = '召回都城';
            bHome.dataset.actBody = '撤回使節返國待命，將中斷原駐國之通商、糴糧或諜報網路。';
            bHome.dataset.actMeta = '返抵都城後可重派或撤換';
            bHome.addEventListener('click', () => { Sound.click(); Dip.recallEnvoy(state, ev, true); renderDipModal(); updateTopBar(); });
            cbar.appendChild(bHome);

            const bJump = document.createElement('button');
            bJump.className = 'dip-btn'; bJump.textContent = '轉調 ›';
            bJump.dataset.actTitle = '前往列國邦交轉調';
            bJump.dataset.actBody = '開啟列國邦交一覽各國關係，再擇國派駐或轉調使節。';
            bJump.addEventListener('click', jumpToRepLedger);
            cbar.appendChild(bJump);
          }
          if (!cbar.children.length) cbar.style.display = 'none';
        }
        list.appendChild(card);
      }
      const vacantSlots = Math.max(0, envCap - roster.length);
      if (vacantSlots > 0) {
        const vac = document.createElement('div');
        vac.className = 'vacant-slot-card';
        vac.innerHTML = `
          <div style="font-size:12px;color:var(--ink-secondary);">禮賓館尚有 <strong>${vacantSlots}</strong> 席使節空缺待補</div>
          <button class="act-btn primary" style="flex:0 0 auto;padding:5px 14px;font-size:12px;">＋ 任命新使節</button>
        `;
        vac.querySelector('button').addEventListener('click', () => {
          Sound.click();
          openTalentPicker('envoy', null, { mandatory: false });
        });
        list.appendChild(vac);
      }
  }

  /* ==================== SYSTEM & SAVE/LOAD MODAL ==================== */
  function loadFromSaveSlot(slotKey) {
    const data = Eco.loadFromSlot(slotKey);
    if (!data) return false;
    Sound.gong();
    Sound.startMusic();
    stopTitleBgAnimation();
    Object.assign(cfg, data.cfg);
    document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
    state.modalQueue = [];
    state.activeDecisionModal = null;
    state.modalPausedFromSpeed = null;
    state.eventsExpanded = false;
    document.getElementById('title-screen').style.display = 'none';
    document.getElementById('game-shell').classList.remove('hidden');
    state.running = true;
    resizeCanvas();
    generateWorld(data.seed, data);
    startLoop();
    return true;
  }

  function openSysModal(fromSetup) {
    document.getElementById('sys-modal-title').textContent = fromSetup ? '讀取存檔' : '系統與存檔';
    document.getElementById('sys-modal-actions').style.display = fromSetup ? 'none' : 'flex';
    const prefSec = document.getElementById('sys-pref-sec');
    if (prefSec) prefSec.style.display = fromSetup ? 'none' : 'block';
    if (!fromSetup) {
      document.getElementById('chk-autopause').checked = !!state.autoPause;
    }

    const list = document.getElementById('save-slot-list');
    list.innerHTML = '';
    let nameInput = null;
    if (!fromSetup) {
      const pNat = state.nations[state.playerNationId];
      const totalDays = Math.floor(state.elapsedSec / (LGZ.DAY_SEC || (150 / 90)));
      const totalMonths = Math.floor(totalDays / 30);
      const absYear = (state.baseYear || 400) + Math.floor(totalMonths / 12);
      const defPlaceholder = `${pNat ? pNat.name : '列國'} · ${absYear}年`;
      const nameBar = document.createElement('div');
      nameBar.className = 'save-name-bar';
      nameBar.innerHTML = `<label for="save-custom-name">存檔命名</label><input id="save-custom-name" class="save-name-input" type="text" maxlength="24" placeholder="${defPlaceholder}" />`;
      list.appendChild(nameBar);
      nameInput = nameBar.querySelector('#save-custom-name');
    }

    const autoMeta = Eco.getAutoSaveMeta ? Eco.getAutoSaveMeta() : null;
    const entries = [
      { slot: 'auto', label: '自動存檔', isAuto: true, meta: autoMeta },
      ...Eco.listSaveSlots().map(s => ({ slot: s.slot, label: `存檔 ${s.slot}`, isAuto: false, meta: s.meta }))
    ];
    for (const s of entries) {
      const row = document.createElement('div');
      row.className = 'save-slot' + (s.isAuto ? ' is-auto' : '');
      row.style.flexWrap = 'wrap';
      const escSave = (str) => String(str || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      const safeName = (s.meta && s.meta.saveName) ? escSave(s.meta.saveName) : '';
      const displayTitle = safeName ? `${safeName}（${s.label}）` : s.label;
      row.innerHTML = `
        <div class="save-slot-info">
          <strong>${displayTitle}</strong>${s.meta ? ` · ${s.meta.nationName}（${s.meta.cityCount} 城）` : ' · 空'}
          <div class="save-slot-sub">${s.meta ? `${s.meta.yearText} · ${s.meta.size}據點 · ${s.meta.savedAt}` : (s.isAuto ? '孟春／攻城／切出時自動備份' : '尚未存檔')}</div>
        </div>
        <div class="save-slot-btns">
          ${(!fromSetup && !s.isAuto) ? `<button class="icon-btn btn-save">存檔</button>` : ''}
          ${s.meta ? `<button class="icon-btn btn-load">讀取</button><button class="icon-btn btn-del" style="color:var(--cinnabar);">刪</button>` : ''}
        </div>
      `;
      const doSave = () => {
        const customName = nameInput ? nameInput.value.trim() : '';
        const ok = Eco.saveToSlot(s.slot, state, cfg, customName);
        if (!ok) {
          Sound.click();
          pushEvent({ title: `存檔失敗：本機儲存空間不足或未開放寫入（未能儲存「${customName || s.label}」）`, severity: 'important' });
          return;
        }
        Sound.chime();
        openSysModal(false);
        pushEvent({ title: `已儲存至「${customName || s.label}」`, severity: 'world' });
      };
      const btnSave = row.querySelector('.btn-save');
      if (btnSave) btnSave.addEventListener('click', () => {
        if (!s.meta) { doSave(); return; }
        Sound.click();
        const oldConfirm = list.querySelector('.save-confirm-row');
        if (oldConfirm) oldConfirm.remove();
        const confirmRow = document.createElement('div');
        confirmRow.className = 'save-confirm-row';
        const oldLabel = safeName ? `「${safeName}」` : `${s.label}（${s.meta.nationName}）`;
        confirmRow.innerHTML = `
          <span>確定覆蓋既有存檔 ${oldLabel}？</span>
          <span style="display:flex;gap:5px;">
            <button class="icon-btn btn-cfm-yes" style="color:var(--cinnabar);border-color:rgba(168,56,46,0.5);">確認覆蓋</button>
            <button class="icon-btn btn-cfm-no">取消</button>
          </span>
        `;
        confirmRow.querySelector('.btn-cfm-yes').addEventListener('click', doSave);
        confirmRow.querySelector('.btn-cfm-no').addEventListener('click', () => { Sound.click(); confirmRow.remove(); });
        row.appendChild(confirmRow);
      });
      const btnLoad = row.querySelector('.btn-load');
      if (btnLoad) btnLoad.addEventListener('click', () => { loadFromSaveSlot(s.slot); });
      const btnDel = row.querySelector('.btn-del');
      if (btnDel) btnDel.addEventListener('click', () => {
        Sound.click(); Eco.deleteSlot(s.slot); openSysModal(fromSetup);
      });
      list.appendChild(row);
    }
    openOverlayModal('sys-modal');
  }

  function refreshPopoverLive() {
    const spec = state.ctxPopover;
    if (!spec) return;
    const pop = document.getElementById('ctx-popover');
    if (pop.classList.contains('hidden')) return;

    const setTxt = (k, val) => { const el = pop.querySelector(`[data-live="${k}"]`); if (el) el.textContent = val; };

    if (spec.kind === 'node') {
      const n = state.nodes[spec.id];
      if (!n) { hidePopover(); return; }
      if ((spec._ownerId !== undefined && n.ownerId !== spec._ownerId) || (spec._level !== undefined && n.level !== spec._level)) {
        renderPopover();
        return;
      }
      const localCap = Eco.getLocalGrainCap(n, state);
      setTxt('node-pop', `${Math.floor(n.pop)}/${Eco.getCityPopCap(state, n)}`);
      setTxt('node-grain', `${Math.floor(n.grain)}/${localCap}`);
      setTxt('node-def', `${Math.round(n.defenseVal)}`);
      if (n.task) {
        const pct = Math.min(100, Math.round(n.task.elapsed / Math.max(1, n.task.duration) * 100));
        const rem = LGZ.secToDays(n.task.duration - n.task.elapsed);
        setTxt('task-rem', `${rem} 日`);
        setTxt('wild-rem', `${rem} 日`);
        const bar = pop.querySelector('[data-live="task-bar"]');
        if (bar) bar.style.width = pct + '%';
        const tileFill = pop.querySelector('[data-live="tile-prog-fill"]');
        if (tileFill) tileFill.style.setProperty('--prog', pct + '%');
      } else if (pop.querySelector('[data-live="task-bar"], [data-live="wild-rem"], [data-live="tile-prog-fill"]')) {
        renderPopover();
      }
    } else if (spec.kind === 'recruit') {
      const n = state.nodes[spec.id];
      if (!n || n.ownerId !== state.playerNationId || n.level <= 0) { hidePopover(); return; }
    } else if (spec.kind === 'legion') {
      const l = state.legions.find(x => x.id === spec.id && !x.disbanded);
      if (!l) { hidePopover(); return; }
      const curSig = `${l.nodeId}:${l.targetNodeId}:${l.mobilizeRem > 0 ? 1 : 0}:${l.exiled ? 1 : 0}:${state.battles[l.nodeId] ? 1 : 0}`;
      if (spec._legSig && spec._legSig !== curSig) {
        renderPopover();
        return;
      }
      setTxt('leg-tot', `${Mil.totalTroops(l.troops)}/${l.maxTroops}`);
      setTxt('leg-grain', `${Math.floor(l.grain)}/${l.maxGrain}`);
      setTxt('leg-pow', `${Mil.getLegionCombatPower(state, l)}`);
      const rnEl = pop.querySelector('[data-live="leg-replenish"]');
      if (rnEl && Mil.getReplenishStatus) {
        const st = Mil.getReplenishStatus(state, l);
        if (st && st.text) {
          const colMap = { jade: 'var(--jade)', amber: '#8a5a18', warn: 'var(--cinnabar)', muted: 'var(--ink-muted)' };
          rnEl.style.display = '';
          rnEl.style.color = colMap[st.tone] || 'var(--ink-muted)';
          rnEl.textContent = st.text;
        } else {
          rnEl.style.display = 'none';
          rnEl.textContent = '';
        }
      }
    } else if (spec.kind === 'battle') {
      const n = state.nodes[spec.id];
      const b = state.battles[spec.id];
      if (!n || !b) {
        if (n && n.pendingRaze && n.ownerId === state.playerNationId) {
          openPopover({ kind: 'node', id: n.id, sx: spec.sx, sy: spec.sy });
        } else {
          hidePopover();
        }
        return;
      }
      const atkTot = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === n.id && l.targetNodeId === null)
        .reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
      const defTot = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === n.id && l.targetNodeId === null)
        .reduce((s, l) => s + Mil.totalTroops(l.troops), 0);
      setTxt('bat-phase', `第 ${b.rounds + 1} 陣 · ${b.phaseText}`);
      setTxt('bat-atk', `${atkTot}`);
      setTxt('bat-def', `${defTot}`);
      setTxt('bat-wall', `${Math.max(0, Math.round(b.garrisonHp || 0))}`);
      const passSup = n.isPass && Mil.isPassSupplied(state, n);
      setTxt('bat-supply', passSup
        ? `糧道暢通（鄰城接應，無法斷糧） · 城內餘糧 ${Math.floor(n.grain)}`
        : `${n.isPass ? '孤懸敵境 · ' : ''}圍城斷糧中 · 城內餘糧 ${Math.floor(n.grain)}`);
    }
  }

  /* ==================== MAIN GAME LOOP ==================== */
  function syncHudTopOffset() {
    document.documentElement.classList.remove('ios-pwa-notch-guard');
    const bar = document.getElementById('top-bar');
    const shell = document.getElementById('game-shell');
    if (bar && shell && !shell.classList.contains('hidden')) {
      const rect = bar.getBoundingClientRect();
      if (rect.height > 0) {
        shell.style.setProperty('--hud-top-offset', `${Math.ceil(rect.bottom + 6)}px`);
      }
    }
  }

  function resizeCanvas() {
    const wrap = document.getElementById('map-wrap');
    const canvas = document.getElementById('map-canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(wrap.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(wrap.clientHeight * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncHudTopOffset();
    requestAnimationFrame(syncHudTopOffset);
  }

  function stepSimulation(realDt) {
    // Smooth camera pan to target (from Roster or Event Feed clicks)
    if (state.camTarget) {
      state.cam.x += (state.camTarget.x - state.cam.x) * Math.min(1, realDt * 7.5);
      state.cam.y += (state.camTarget.y - state.cam.y) * Math.min(1, realDt * 7.5);
      if (Math.hypot(state.camTarget.x - state.cam.x, state.camTarget.y - state.cam.y) < 3) {
        state.cam.x = state.camTarget.x; state.cam.y = state.camTarget.y; state.camTarget = null;
      }
      clampCamera();
    } else if (!state.drag.active && (Math.abs(state.cam.vx) > 0.1 || Math.abs(state.cam.vy) > 0.1)) {
      state.cam.x += state.cam.vx; state.cam.y += state.cam.vy;
      state.cam.vx *= 0.88; state.cam.vy *= 0.88;
      clampCamera();
    }

    // Event feed countdown (runs on real time, pauses on hover)
    let evDirty = false;
    for (let i = state.events.length - 1; i >= 0; i--) {
      const ev = state.events[i];
      if (ev.rem === Infinity || ev.hovered) continue;
      ev.rem -= realDt;
      if (ev.rem <= 0) { state.events.splice(i, 1); evDirty = true; }
    }
    if (evDirty) renderEventFeed();

    state.visualTime += realDt;
    if (state.activeBattleModalNodeId !== undefined && state.activeBattleModalNodeId !== null) {
      tickBattleModal();
    }
    const simDt = realDt * state.speed;
    if (simDt <= 0) return;

    state.elapsedSec += simDt;
    state.ambientTime += simDt;
    updateSeasonAndWeather();

    // Living Ecology Animation
    const W = state.worldW, H = state.worldH;
    for (const cl of state.clouds) {
      cl.x += cl.speed * simDt * 0.45;
      if (cl.x > W + 240) cl.x = -240;
    }
    for (const fl of state.birds) {
      fl.x += fl.vx * simDt * 0.5; fl.y += fl.vy * simDt * 0.5;
      if (fl.x < -80) fl.x = W + 80; if (fl.x > W + 80) fl.x = -80;
      if (fl.y < -80) fl.y = H + 80; if (fl.y > H + 80) fl.y = -80;
    }
    for (const h of state.herds) {
      h.ang += (Math.sin(state.visualTime * 0.4 + h.homeX) * 0.35) * simDt;
      h.x += Math.cos(h.ang) * h.speed * simDt * 0.4;
      h.y += Math.sin(h.ang) * h.speed * simDt * 0.4;
      if (Math.hypot(h.x - h.homeX, h.y - h.homeY) > 48) {
        h.ang = Math.atan2(h.homeY - h.y, h.homeX - h.x);
      }
    }
    if (state.fishSchools && state.fishSchools.length) {
      const seaL = LGZ.TOKENS.seaLevel;
      for (const fs of state.fishSchools) {
        fs.ang += (Math.sin(state.visualTime * 0.52 + fs.homeX * 0.02) * 0.42 + fs.turnRate) * simDt;
        const nx = fs.x + Math.cos(fs.ang) * fs.speed * simDt * 0.55;
        const ny = fs.y + Math.sin(fs.ang) * fs.speed * simDt * 0.55;
        const hNext = Ter.sampleField(state, state.heightGrid, nx, ny);
        const outOfBounds = nx < 125 || nx > W - 125 || ny < 125 || ny > H - 125;
        if (hNext >= seaL - 0.018 || outOfBounds || Math.hypot(nx - fs.homeX, ny - fs.homeY) > fs.maxDist) {
          const toHome = Math.atan2(fs.homeY - fs.y, fs.homeX - fs.x);
          let diff = toHome - fs.ang;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          fs.ang += diff * Math.min(1, simDt * 2.4 + 0.18);
        } else {
          fs.x = nx; fs.y = ny;
        }
      }
    }
    for (const m of state.merchants) {
      m.t += m.dir * m.speed * simDt * 0.65;
      if (m.t > 0.87) { m.t = 0.87; m.dir = -1; }
      if (m.t < 0.13) { m.t = 0.13; m.dir = 1; }
    }

    const builtSomething = Eco.tickEconomy(state, simDt, pushEvent);
    if (builtSomething) {
      rebuildMerchants();
      if (state.ctxPopover && state.ctxPopover.kind === 'node') renderPopover();
    }

    Dip.tickDiplomacy(state, simDt, pushEvent);
    Dip.tickSummit(state, simDt, cfg, pushEvent);
    if (LGZ.Talents) LGZ.Talents.tickTalents(state, simDt, pushEvent);
    Mil.tickMilitary(state, simDt, pushEvent);
    Mil.tickAI(state, simDt, pushEvent, cfg);
    checkEndgame();

    state.uiTickAcc += realDt;
    if (state.uiTickAcc >= 0.35) {
      state.uiTickAcc = 0;
      updateTopBar();
      updateCommandPill();
      const gm = document.getElementById('gov-modal');
      if (gm && !gm.classList.contains('hidden') && !gm.matches(':hover')) renderGovModal();
      if (!builtSomething) refreshPopoverLive();
    }
  }

  function startLoop() {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.lastTs = performance.now();
    const tick = (ts) => {
      if (!state.running) return;
      try {
        const dt = Math.max(0, Math.min(0.1, (ts - state.lastTs) / 1000));
        state.lastTs = ts;
        stepSimulation(dt);
        const canvas = document.getElementById('map-canvas');
        const wrap = document.getElementById('map-wrap');
        LGZ.Renderer.renderMap(canvas.getContext('2d'), wrap, state, cfg, getNodeVisibility, state.ambientTime);
        syncPopoverPosition();
      } catch (err) {
        console.error('[LGZ tick error]', err);
      }
      if (state.running) state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  /* ==================== HIT TESTING & MAP INTERACTIONS ==================== */
  function hitTestNode(wx, wy) {
    let best = null, bestD = 32 / Math.max(0.55, state.cam.zoom);
    for (const n of state.nodes) {
      if (getNodeVisibility(n) === 'shroud') continue;
      const d = Math.hypot(wx - n.x, wy - n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function handleMapClick(sx, sy, shiftKey) {
    const w = screenToWorld(sx, sy);
    const ht = state.hitTargets;
    const pid = state.playerNationId;
    const now = performance.now();
    const isDouble = (kind, id) => {
      const prev = state.lastClick;
      const ok = !!(prev && prev.kind === kind && prev.id === id && (now - prev.time) < 460);
      state.lastClick = ok ? null : { kind, id, time: now };
      return ok;
    };

    // 0. Active March-Mode Target Selection
    if (state.marchMode) {
      const hit = hitTestNode(w.x, w.y);
      const selLegs = getSelectedPlayerLegions().filter(l => l.mobilizeRem <= 0 && !l.exiled);
      if (hit && selLegs.length > 0) {
        const movedAny = selLegs.length > 1 && Mil.orderGroupMarchPath
          ? Mil.orderGroupMarchPath(state, selLegs, hit.id, false)
          : selLegs.some(l => Mil.orderMarchPath(state, l, hit.id, false));
        state.marchMode = false;
        updateCommandPill();
        if (movedAny) {
          Sound.gong();
          showGeneralMarchQuip(selLegs);
          hidePopover();
          renderRoster();
        } else {
          Sound.click();
        }
        return;
      }
      Sound.click();
      state.marchMode = false;
      updateCommandPill();
      return;
    }

    // 1. Active Battle Badge
    for (const bb of ht.battleBadges) {
      if (Math.hypot(w.x - bb.x, w.y - bb.y) <= bb.r) {
        Sound.click();
        state.lastClick = null;
        openPopover({ kind: 'battle', id: bb.nodeId, sx, sy });
        return;
      }
    }

    // 2. Marching Legion Formation -> Collect all overlapping stacks within click radius
    const hitMarching = ht.marchingLegions.filter(ml => Math.hypot(w.x - ml.x, w.y - ml.y) <= ml.r);
    if (hitMarching.length > 0) {
      Sound.click();
      const hitLegs = hitMarching.map(ml => state.legions.find(l => l.id === ml.legionId && !l.disbanded)).filter(Boolean);
      const myFirst = hitLegs.find(l => l.nationId === pid);
      const primary = myFirst || hitLegs[0];
      if (primary) {
        const stackedIds = hitLegs.length > 1 ? hitLegs.map(l => l.id) : null;
        if (primary.nationId === pid) {
          selectLegion(primary.id, false, false, !!shiftKey);
          if (!shiftKey) openPopover({ kind: 'legion', id: primary.id, stackedIds, sx, sy });
        } else {
          state.lastClick = null;
          openPopover({ kind: 'legion', id: primary.id, stackedIds, sx, sy });
        }
      }
      return;
    }

    // 3. City Garrison Shield Badge or Wilderness Camp -> Compact Action Card (with stacked chips)
    for (const grp of [...ht.garrisonBadges, ...ht.wildCamps]) {
      if (Math.hypot(w.x - grp.x, w.y - grp.y) <= grp.r) {
        Sound.click();
        const myIds = grp.legionIds.filter(id => {
          const l = state.legions.find(x => x.id === id && !x.disbanded);
          return l && l.nationId === pid;
        });
        if (myIds.length >= 1) {
          state.lastClick = null;
          if (shiftKey) {
            for (const rid of myIds) {
              if (!state.selectedLegionIds.includes(rid)) state.selectedLegionIds.push(rid);
            }
            updateCommandPill();
            renderRoster();
          } else {
            state.selectedLegionIds = myIds.slice();
            updateCommandPill();
            openPopover({ kind: 'legion', id: myIds[0], sx, sy });
            renderRoster();
          }
        } else if (grp.legionIds.length > 0) {
          state.lastClick = null;
          openPopover({ kind: 'legion', id: grp.legionIds[0], stackedIds: grp.legionIds.slice(), sx, sy });
        }
        return;
      }
    }

    // 4. Map Node: Left single-click ALWAYS inspects city; Left double-click marches selected legions
    const hit = hitTestNode(w.x, w.y);
    if (hit) {
      const selLegs = getSelectedPlayerLegions().filter(l => l.mobilizeRem <= 0 && !l.exiled);
      if (selLegs.length > 0 && isDouble('node', hit.id)) {
        const movedAny = selLegs.length > 1 && Mil.orderGroupMarchPath
          ? Mil.orderGroupMarchPath(state, selLegs, hit.id, false)
          : selLegs.some(l => { const o = l.targetNodeId !== null ? l.targetNodeId : l.nodeId; return hit.id !== o && Mil.orderMarchPath(state, l, hit.id, false); });
        if (movedAny) {
          Sound.gong();
          showGeneralMarchQuip(selLegs);
          hidePopover();
          updateCommandPill();
          renderRoster();
          return;
        }
      }
      Sound.click();
      state.selectedNodeId = hit.id;
      openPopover({ kind: 'node', id: hit.id, sx, sy });
      return;
    }

    // 5. Empty Map Click -> Dismiss Popover & Clear Legion Selection
    state.lastClick = null;
    hidePopover();
    state.selectedNodeId = null;
    if (state.selectedLegionIds.length > 0) {
      state.selectedLegionIds = [];
      updateCommandPill();
      renderRoster();
    }
  }

  function bindEvents() {
    // Setup Screen Tabs & Options
    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        Sound.click();
        document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const isCamp = tab.dataset.tab === 'campaign';
        document.getElementById('skirmish-panel').style.display = isCamp ? 'none' : 'block';
        document.getElementById('campaign-panel').classList.toggle('active', isCamp);
      });
    });
    document.getElementById('btn-back-skirmish').addEventListener('click', () => {
      document.querySelector('.mode-tab[data-tab="skirmish"]').click();
    });

    const bindOptGroup = (id, key, isNum) => {
      document.querySelectorAll(`#${id} .opt-btn`).forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          Sound.click();
          document.querySelectorAll(`#${id} .opt-btn`).forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          cfg[key] = isNum ? Number(btn.dataset.val) : btn.dataset.val;
          syncSetupGuardrails();
        });
      });
    };
    bindOptGroup('opt-scenario', 'scenario', false);
    bindOptGroup('opt-size', 'size', true);
    bindOptGroup('opt-start-cities', 'startCities', true);
    bindOptGroup('opt-era', 'era', false);
    bindOptGroup('opt-ritual-pace', 'ritualPace', false);
    bindOptGroup('opt-fog', 'fog', false);
    bindOptGroup('opt-ai-diff', 'aiDifficulty', false);
    bindOptGroup('opt-lucky', 'luckyNations', false);
    const nationsSliderEl = document.getElementById('opt-nations-slider');
    if (nationsSliderEl) {
      nationsSliderEl.addEventListener('input', (e) => {
        cfg.nations = Number(e.target.value) || 2;
        syncSetupGuardrails();
      });
    }
    const customNationEl = document.getElementById('custom-nation-input');
    const rerollNationBtn = document.getElementById('btn-reroll-nation');
    const rollRandomNationChar = () => {
      const pool = (LGZ.NATION_CHARS || ['秦','齊','楚','燕','趙','魏','韓']).filter(c => c !== cfg.customNation);
      const ch = pool.length ? pool[Math.floor(Math.random() * pool.length)] : '秦';
      cfg.customNation = ch;
      if (customNationEl) customNationEl.value = ch;
    };
    if (customNationEl) {
      if (!cfg.customNation) rollRandomNationChar();
      const clampOneChar = (el) => {
        const clean = (el.value || '').replace(/\s+/g, '');
        const one = clean ? Array.from(clean)[0] : '';
        if (el.value !== one) el.value = one;
        cfg.customNation = one;
      };
      customNationEl.addEventListener('input', (e) => {
        if (e.isComposing) return;
        clampOneChar(e.target);
      });
      customNationEl.addEventListener('compositionend', (e) => clampOneChar(e.target));
    }
    if (rerollNationBtn) {
      rerollNationBtn.addEventListener('click', () => {
        Sound.click();
        rollRandomNationChar();
      });
    }
    const cycleColorBtn = document.getElementById('btn-cycle-color');
    const cycleColorDot = document.getElementById('cycle-color-dot');
    const cycleColorName = document.getElementById('cycle-color-name');
    const swatches = LGZ.PLAYER_COLOR_SWATCHES || [];
    const renderCycleColor = () => {
      if (!swatches.length) return;
      const sw = swatches[cfg.playerColorIdx % swatches.length];
      if (cycleColorDot) cycleColorDot.style.background = sw.fill;
      if (cycleColorName) cycleColorName.textContent = sw.name || `色號 ${cfg.playerColorIdx + 1}`;
    };
    if (swatches.length) {
      cfg.playerColorIdx = Math.floor(Math.random() * swatches.length);
      renderCycleColor();
      if (cycleColorBtn) {
        cycleColorBtn.addEventListener('click', () => {
          Sound.click();
          cfg.playerColorIdx = (cfg.playerColorIdx + 1) % swatches.length;
          renderCycleColor();
        });
      }
    }

    // Two-Stage Launch Screen Controls
    const heroEl = document.getElementById('launch-hero');
    const setupShell = document.getElementById('setup-shell');
    const btnHeroNew = document.getElementById('btn-hero-new');
    if (btnHeroNew) btnHeroNew.addEventListener('click', () => {
      Sound.chime();
      Sound.startMusic();
      if (heroEl) heroEl.classList.add('hidden');
      if (setupShell) setupShell.classList.remove('hidden');
    });
    const btnBackHero = document.getElementById('btn-back-hero');
    if (btnBackHero) btnBackHero.addEventListener('click', () => {
      Sound.click();
      if (setupShell) setupShell.classList.add('hidden');
      if (heroEl) heroEl.classList.remove('hidden');
      refreshHeroContinueBtn();
    });
    const btnHeroCont = document.getElementById('btn-hero-continue');
    if (btnHeroCont) btnHeroCont.addEventListener('click', () => {
      Sound.click();
      const newest = Eco.getNewestSaveSlot ? Eco.getNewestSaveSlot() : null;
      if (newest && loadFromSaveSlot(newest.slot)) return;
      openSysModal(true);
    });
    let aboutMetaLoaded = false;
    const syncAboutMeta = () => {
      const verEl = document.getElementById('about-version');
      const updEl = document.getElementById('about-updated');
      const metaVer = document.querySelector('meta[name="app-version"]');
      if (verEl && metaVer && metaVer.content) verEl.textContent = `v${metaVer.content}`;
      if (aboutMetaLoaded) return;
      aboutMetaLoaded = true;
      fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (!data) return;
          if (verEl && data.v) verEl.textContent = `v${data.v}`;
          if (updEl && data.updated) updEl.textContent = data.updated;
        })
        .catch(() => {});
    };
    syncAboutMeta();
    const btnHeroGuide = document.getElementById('btn-hero-guide');
    if (btnHeroGuide) btnHeroGuide.addEventListener('click', () => {
      Sound.click();
      syncAboutMeta();
      document.getElementById('guide-modal').classList.add('open');
    });
    const btnGuideClose = document.getElementById('btn-guide-close');
    if (btnGuideClose) btnGuideClose.addEventListener('click', () => {
      Sound.click();
      document.getElementById('guide-modal').classList.remove('open');
    });
    document.querySelectorAll('#guide-tabs .guide-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        Sound.click();
        const tab = btn.dataset.gtab;
        document.querySelectorAll('#guide-tabs .guide-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('#guide-modal .guide-pane').forEach(p => p.classList.toggle('active', p.dataset.gpane === tab));
      });
    });

    document.getElementById('btn-start-game').addEventListener('click', () => {
      Sound.gong();
      Sound.startMusic();
      stopTitleBgAnimation();
      document.getElementById('title-screen').style.display = 'none';
      document.getElementById('game-shell').classList.remove('hidden');
      state.running = true;
      resizeCanvas();
      generateWorld(Math.floor(Math.random() * 899999 + 100000));
      setSpeed(1);
      startLoop();
    });

    document.getElementById('btn-setup-load').addEventListener('click', () => { Sound.click(); openSysModal(true); });

    // Top Bar Controls
    document.querySelectorAll('.spd-btn[data-spd]').forEach(b => {
      b.addEventListener('click', () => { Sound.click(); setSpeed(Number(b.dataset.spd)); });
    });
    const cycSpdBtn = document.getElementById('btn-spd-cycle');
    if (cycSpdBtn) {
      cycSpdBtn.addEventListener('click', () => {
        Sound.click();
        if (state.speed === 0) {
          setSpeed(state.prevSpeed || 1);
        } else {
          const order = [1, 2, 4];
          const next = order[(order.indexOf(state.speed) + 1) % order.length] || 1;
          setSpeed(next);
        }
      });
    }
    document.getElementById('btn-center').addEventListener('click', () => {
      Sound.click();
      state.cam.zoom = 1.0;
      resizeCanvas();
      const cap = state.nodes[state.nations[state.playerNationId].capitalId];
      if (cap) panToWorld(cap.x, cap.y);
    });
    document.getElementById('btn-sys-menu').addEventListener('click', () => { Sound.click(); openSysModal(false); });
    const btnMobileMenu = document.getElementById('btn-mobile-menu');
    if (btnMobileMenu) btnMobileMenu.addEventListener('click', () => { Sound.click(); openSysModal(false); });
    document.getElementById('btn-sys-close').addEventListener('click', () => { closeModalById('sys-modal'); });
    document.getElementById('chk-autopause').addEventListener('change', (e) => { state.autoPause = e.target.checked; });
    const btnReorgClose = document.getElementById('btn-reorg-close');
    if (btnReorgClose) btnReorgClose.addEventListener('click', () => { closeModalById('legion-reorg-modal'); });
    document.getElementById('btn-back-setup').addEventListener('click', () => {
      Sound.click();
      state.running = false;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      closeModalById('sys-modal');
      document.getElementById('game-shell').classList.add('hidden');
      document.getElementById('title-screen').style.display = 'flex';
      if (setupShell) setupShell.classList.add('hidden');
      if (heroEl) heroEl.classList.remove('hidden');
      refreshHeroContinueBtn();
      startTitleBgAnimation();
    });


    const clkHover = document.getElementById('clock-display');
    if (clkHover) {
      clkHover.addEventListener('mouseenter', () => { if (state.running) showTopbarHover('clock', clkHover); });
      clkHover.addEventListener('mouseleave', () => hideTopbarHover());
    }
    document.getElementById('btn-talent-close').addEventListener('click', () => {
      const tm = document.getElementById('talent-modal');
      if (tm && tm.dataset.mandatory === '1') return;
      closeModalById('talent-modal');
    });
    document.getElementById('btn-life-event-close').addEventListener('click', () => {
      closeModalById('life-event-modal');
    });
    document.getElementById('btn-bio-close').addEventListener('click', () => {
      closeModalById('bio-modal');
    });
    document.getElementById('btn-ai-access-close').addEventListener('click', () => {
      closeModalById('ai-access-modal');
    });
    const btnLvlClose = document.getElementById('btn-levelup-close');
    if (btnLvlClose) btnLvlClose.addEventListener('click', () => { closeModalById('legion-levelup-modal'); });
    const btnLedClose = document.getElementById('btn-ledger-close');
    if (btnLedClose) btnLedClose.addEventListener('click', () => { state.repPickerFor = null; closeModalById('ledger-modal'); });
    const btnOpenRepLedger = document.getElementById('btn-open-rep-ledger');
    if (btnOpenRepLedger) btnOpenRepLedger.addEventListener('click', () => {
      Sound.click();
      state.repPickerFor = null;
      closeGovDrawer();
      openLedgerModal('rep');
    });
    const btnGiftClose = document.getElementById('btn-gift-close');
    if (btnGiftClose) btnGiftClose.addEventListener('click', () => { closeModalById('gift-modal'); });

    // Top-Bar Instrumentation: Unified Tap/Click Summary Card (no auto-pause) + Detail Ledger Button
    let pinnedTopbarKind = null;
    const thCardEl = document.getElementById('topbar-hover-card');
    if (thCardEl) {
      thCardEl.addEventListener('click', (e) => {
        const ledBtn = e.target && e.target.closest ? e.target.closest('[data-open-ledger]') : null;
        if (ledBtn) {
          e.stopPropagation();
          Sound.click();
          pinnedTopbarKind = null;
          hideTopbarHover(true);
          openLedgerModal(ledBtn.dataset.openLedger);
        }
      });
    }
    let suppressTopbarClick = false;
    const TOPBAR_HOVER_MAP = {
      'pill-pop': 'pop',
      'pill-grain': 'grain',
      'pill-gold': 'gold',
      'pill-rep': 'rep',
      'btn-pillar-info': 'ritual',
      'clock-display': 'clock',
      'btn-auto-gov-all': 'auto'
    };
    [
      ['pill-pop', 'pop', 'pop'],
      ['pill-grain', 'grain', 'grain'],
      ['pill-gold', 'gold', 'gold'],
      ['pill-rep', 'rep', 'rep'],
      ['btn-pillar-info', 'ritual', null]
    ].forEach(([elId, kind, ledgerKind]) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('mouseenter', () => { if (state.running && !pinnedTopbarKind) showTopbarHover(kind, el); });
      el.addEventListener('mouseleave', () => { if (pinnedTopbarKind !== kind) hideTopbarHover(); });
      el.addEventListener('click', (ev) => {
        if (!state.running) return;
        ev.stopPropagation();
        if (suppressTopbarClick) { suppressTopbarClick = false; return; }
        Sound.click();
        if (ledgerKind) {
          pinnedTopbarKind = null;
          hideTopbarHover(true);
          if (ledgerKind === 'rep') state.repPickerFor = null;
          openLedgerModal(ledgerKind);
        } else {
          if (pinnedTopbarKind === kind) {
            pinnedTopbarKind = null;
            hideTopbarHover(true);
          } else {
            pinnedTopbarKind = kind;
            showTopbarHover(kind, el, true);
          }
        }
      });
    });

    // Auto-save when app/tab goes to background (iPad Safari / desktop safety)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.running) {
        try { Eco.saveToSlot('auto', state, cfg); } catch (_) {}
      } else if (!document.hidden && state.running) {
        state.lastTs = performance.now();
      }
    });

    // iPad / Touch Long-Press Tooltip (~400ms) for topbar pills & action tooltips
    let lpTimer = null;
    document.addEventListener('touchstart', (e) => {
      if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
      if (!e.touches || e.touches.length !== 1) return;
      const topTgt = e.target && e.target.closest ? e.target.closest('#pill-pop, #pill-grain, #pill-gold, #pill-rep, #btn-pillar-info, #clock-display, #btn-auto-gov-all') : null;
      if (topTgt && state.running) {
        const tKind = TOPBAR_HOVER_MAP[topTgt.id];
        if (tKind) {
          lpTimer = setTimeout(() => {
            lpTimer = null;
            suppressTopbarClick = true;
            pinnedTopbarKind = tKind;
            showTopbarHover(tKind, topTgt, true);
            setTimeout(() => { suppressTopbarClick = false; }, 600);
          }, 400);
          return;
        }
      }
      const tgt = e.target && e.target.closest ? e.target.closest('.route-tile, .trait-pill, [data-act-title]') : null;
      if (!tgt) return;
      lpTimer = setTimeout(() => {
        lpTimer = null;
        if (tgt.classList.contains('route-tile')) {
          tgt.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
        } else if (tgt.dataset.actTitle) {
          showHoverDetail(tgt, tgt.dataset.actTitle, tgt.dataset.actBody || '', tgt.dataset.actMeta || '');
        } else if (tgt.classList.contains('trait-pill') && tgt.dataset.tdesc) {
          tgt.click();
        }
      }, 400);
    }, { passive: true });
    const clearLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
    document.addEventListener('touchmove', clearLp, { passive: true });
    document.addEventListener('touchend', clearLp, { passive: true });
    document.addEventListener('touchcancel', clearLp, { passive: true });

    const btnBatClose = document.getElementById('btn-battle-close');
    if (btnBatClose) btnBatClose.addEventListener('click', () => {
      Sound.click();
      exitBattleModalAndContinue();
    });
    const holdAutoAdvance = () => {
      if (state.battleEndAutoAdvanceAt > 0) state.battleEndAutoAdvanceAt = 0;
    };
    const batLogList = document.getElementById('battle-log-list');
    if (batLogList) {
      batLogList.addEventListener('wheel', holdAutoAdvance, { passive: true });
      batLogList.addEventListener('pointerdown', holdAutoAdvance, { passive: true });
    }
    const batCmdBanner = document.getElementById('battle-cmd-banner');
    if (batCmdBanner) {
      batCmdBanner.addEventListener('pointerdown', holdAutoAdvance, { passive: true });
    }
    const btnBatRet = document.getElementById('btn-battle-retreat');
    if (btnBatRet) btnBatRet.addEventListener('click', () => {
      const nid = state.activeBattleModalNodeId;
      if (nid === undefined || nid === null) return;
      const b = state.battles && state.battles[nid];
      const pid = state.playerNationId;
      const inBat = !!(b && (b.atkId === pid || b.defId === pid) && state.legions.some(l => !l.disbanded && l.nationId === pid && l.nodeId === nid && l.targetNodeId === null));
      if (!inBat) return;
      if (Mil.triggerRetreat(state, pid, nid, (msg) => pushEvent({ title: msg, severity: 'important', nodeId: nid, nationId: pid }))) {
        Sound.gong();
        state.activeBattleModalNodeId = null;
        closeModalById('battle-modal');
        hidePopover();
      }
    });
    document.addEventListener('click', (e) => {
      if (pinnedTopbarKind && (!e.target || !e.target.closest || !e.target.closest('#topbar-hover-card, #pill-pop, #pill-grain, #pill-gold, #pill-rep, #btn-pillar-info, #clock-display, #btn-auto-gov-all'))) {
        pinnedTopbarKind = null;
        hideTopbarHover(true);
      }
      // Touch-friendly tap-to-show for .trait-pill & [data-tname] badges on iPad / tablets
      const tp = e.target && e.target.closest ? e.target.closest('.trait-pill, [data-tname]') : null;
      const tipEl = document.getElementById('trait-tooltip');
      if (tp && tp.dataset.tdesc && tipEl) {
        const catHtml = tp.dataset.tcat ? `<span class="ctx-badge">${tp.dataset.tcat}</span>` : '';
        const stHtml = tp.dataset.tstate ? `<div class="tt-st">${tp.dataset.tstate}</div>` : '';
        tipEl.innerHTML = `<div class="tt-hd"><span>${tp.dataset.tname}</span>${catHtml}</div><div>${tp.dataset.tdesc}</div>${stHtml}`;
        tipEl.classList.remove('hidden');
        const r = tp.getBoundingClientRect();
        const tw = tipEl.offsetWidth || 210, th = tipEl.offsetHeight || 68;
        const lx = Math.max(8, Math.min(window.innerWidth - tw - 10, r.left));
        const ly = (r.bottom + th + 12 < window.innerHeight) ? (r.bottom + 8) : Math.max(8, r.top - th - 8);
        tipEl.style.left = lx + 'px';
        tipEl.style.top = ly + 'px';
      } else if (tipEl && !tipEl.classList.contains('hidden')) {
        tipEl.classList.add('hidden');
      }
    });
    document.addEventListener('click', (e) => {
      const bioEl = e.target && e.target.closest ? e.target.closest('[data-bio-tid]') : null;
      if (bioEl && bioEl.dataset.bioTid) {
        e.stopPropagation();
        Sound.click();
        openBioModal(bioEl.dataset.bioTid);
      }
    });

    // Global Hover Tooltip: Instant for .trait-pill, 260ms-delayed Action Preview for [data-act-title]
    const trTip = document.getElementById('trait-tooltip');
    let actTipTimer = null;
    let lastMouseEvt = null;
    const hideGlobalTip = () => {
      if (actTipTimer) { clearTimeout(actTipTimer); actTipTimer = null; }
      trTip.classList.add('hidden');
    };
    const placeTraitTip = (e) => {
      if (!e) return;
      const tw = trTip.offsetWidth || 210, th = trTip.offsetHeight || 68;
      let lx = e.clientX + 14, ly = e.clientY + 14;
      if (lx + tw > window.innerWidth - 10) lx = e.clientX - tw - 12;
      if (ly + th > window.innerHeight - 10) ly = e.clientY - th - 12;
      trTip.style.left = Math.max(8, lx) + 'px';
      trTip.style.top = Math.max(8, ly) + 'px';
    };
    document.addEventListener('mouseover', (e) => {
      lastMouseEvt = e;
      const pill = e.target && e.target.closest ? e.target.closest('.trait-pill, [data-tname]') : null;
      if (pill && pill.dataset.tdesc) {
        if (actTipTimer) { clearTimeout(actTipTimer); actTipTimer = null; }
        const catHtml = pill.dataset.tcat ? `<span class="ctx-badge">${pill.dataset.tcat}</span>` : '';
        const stHtml = pill.dataset.tstate ? `<div class="tt-st">${pill.dataset.tstate}</div>` : '';
        trTip.innerHTML = `<div class="tt-hd"><span>${pill.dataset.tname}</span>${catHtml}</div><div>${pill.dataset.tdesc}</div>${stHtml}`;
        trTip.classList.remove('hidden');
        placeTraitTip(e);
        return;
      }
      const actEl = e.target && e.target.closest ? e.target.closest('[data-act-title]') : null;
      if (actEl && actEl.dataset.actTitle) {
        if (actTipTimer) clearTimeout(actTipTimer);
        actTipTimer = setTimeout(() => {
          actTipTimer = null;
          const metaHtml = actEl.dataset.actMeta ? `<div class="tt-st">${actEl.dataset.actMeta}</div>` : '';
          trTip.innerHTML = `<div class="tt-hd"><span>${actEl.dataset.actTitle}</span></div><div>${actEl.dataset.actBody || ''}</div>${metaHtml}`;
          trTip.classList.remove('hidden');
          placeTraitTip(lastMouseEvt || e);
        }, 260);
      }
    });
    document.addEventListener('mousemove', (e) => {
      lastMouseEvt = e;
      if (!trTip.classList.contains('hidden')) placeTraitTip(e);
    });
    document.addEventListener('mouseout', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('.trait-pill, [data-tname], [data-act-title]') : null;
      if (target && (!e.relatedTarget || !target.contains(e.relatedTarget))) hideGlobalTip();
    });
    document.addEventListener('mousedown', hideGlobalTip);
    const btnAutoAll = document.getElementById('btn-auto-gov-all');
    if (btnAutoAll) {
      btnAutoAll.addEventListener('click', () => {
        if (suppressTopbarClick) return;
        Sound.chime();
        const myCities = state.nodes.filter(n => n.ownerId === state.playerNationId && n.level > 0);
        const anyOn = myCities.some(n => n.autoGov);
        const nextVal = !anyOn;
        for (const c of myCities) c.autoGov = nextVal;
        syncAutoGovButton();
        if (state.ctxPopover && state.ctxPopover.kind === 'node') renderPopover();
        showMonarchToast(nextVal ? 'auto_on' : 'auto_off');
      });
      btnAutoAll.addEventListener('mouseenter', () => { if (state.running) showTopbarHover('auto', btnAutoAll); });
      btnAutoAll.addEventListener('mouseleave', () => hideTopbarHover());
    }
    const mToast = document.getElementById('monarch-toast');
    if (mToast) mToast.addEventListener('click', () => { mToast.classList.add('hidden'); });

    // Unified 5-Tab Governance Bar (君 / 城 / 軍 / 使 / 士) & Left Drawer Tabs
    document.querySelectorAll('#gov-nav-bar .gov-nav-btn').forEach(btn => {
      const tab = btn.dataset.govTab;
      btn.addEventListener('mouseenter', () => { if (state.running) showTopbarHover(`gnav-${tab}`, btn); });
      btn.addEventListener('mouseleave', () => hideTopbarHover());
      btn.addEventListener('click', () => {
        if (!state.running) return;
        Sound.click();
        hideTopbarHover(true);
        openGovModal(tab, true);
      });
    });
    const btnGovClose = document.getElementById('btn-gov-close');
    if (btnGovClose) btnGovClose.addEventListener('click', () => { Sound.click(); closeGovDrawer(); });
    document.getElementById('btn-aud-close').addEventListener('click', () => {
      Sound.click();
      closeModalById('audience-modal');
    });
    document.getElementById('btn-summit-close').addEventListener('click', () => {
      if (state.summit && state.summit.phase === 'result') Dip.closeSummitResult(state);
      closeModalById('summit-modal');
    });
    document.getElementById('btn-endgame-stay').addEventListener('click', () => {
      if (state.defeated) {
        state.spectatorMode = true;
        state.modalQueue = [];
        state.activeDecisionModal = null;
        state.events = [];
        state.selectedLegionIds = [];
        state.marchMode = false;
        hidePopover();
        closeGovDrawer();
        updateCommandPill();
        renderEventFeed();
        renderPendingBadges();
      }
      closeModalById('endgame-modal');
      setSpeed(1);
    });
    document.getElementById('btn-endgame-setup').addEventListener('click', () => {
      closeModalById('endgame-modal');
      document.getElementById('btn-back-setup').click();
    });
    const LENS_META = {
      terrain: { tip: '山川：預設水墨地貌與四季景致', legend: null },
      faction: { tip: '疆域：依列國勢力範圍著色，一眼辨識版圖', legend: null },
      agri:    { tip: '農桑：綠暈為常田，金黃暈為二級以上農田或沃野名城', legend: { lo: '常田', hi: '豐產', grad: 'linear-gradient(90deg,#589854,#d4a838)' } },
      trade:   { tip: '商貿：金色圓環與金線標示市集與活躍商路', legend: { lo: '一般', hi: '市集商路', grad: 'linear-gradient(90deg,#e6dcc4,#c48e2a)' } },
      pop:     { tip: '戶口：城外環形滿度表人口比例（翠綠充裕，赤紅告急）', legend: { lo: '告急', hi: '充裕', grad: 'linear-gradient(90deg,#b83c30,#2f7d5b)' } },
      mil:     { tip: '軍防：紅環為城防（越粗越堅），藍環為關隘、青虛線為糧道', legend: { lo: '城防', hi: '關隘糧道', grad: 'linear-gradient(90deg,#a8382e,#2c6694,#2b7c85)' } }
    };
    const updateLensLegend = (lensKey) => {
      const lgEl = document.getElementById('lens-legend');
      if (!lgEl) return;
      const m = LENS_META[lensKey];
      if (!m || !m.legend) { lgEl.classList.add('hidden'); return; }
      lgEl.innerHTML = `<span>${m.legend.lo}</span><span class="ll-bar" style="background:${m.legend.grad};"></span><span>${m.legend.hi}</span>`;
      lgEl.classList.remove('hidden');
    };
    const lensToggleBtn = document.getElementById('btn-lens-toggle');
    const lensPopover = document.getElementById('lens-popover');
    const lensLbl = document.getElementById('lens-current-lbl');
    const lensShortLbl = document.getElementById('lens-short-lbl');
    if (lensToggleBtn && lensPopover) {
      lensToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        Sound.click();
        if (lensPopover.classList.contains('hidden')) closeOtherMobilePanels('lens');
        const isOpen = !lensPopover.classList.contains('hidden');
        lensPopover.classList.toggle('hidden', isOpen);
        lensToggleBtn.classList.toggle('open', !isOpen);
      });
      document.addEventListener('click', (e) => {
        if (!lensPopover.classList.contains('hidden') && !e.target.closest('#lens-wrap')) {
          lensPopover.classList.add('hidden');
          lensToggleBtn.classList.remove('open');
        }
      });
    }
    document.querySelectorAll('#lens-popover .lens-btn').forEach(btn => {
      const m = LENS_META[btn.dataset.lens];
      if (m) btn.title = m.tip;
      btn.addEventListener('click', () => {
        Sound.click();
        state.mapLens = btn.dataset.lens;
        document.querySelectorAll('#lens-popover .lens-btn').forEach(b => b.classList.toggle('active', b === btn));
        const fullTxt = btn.textContent.trim();
        if (lensLbl) lensLbl.textContent = fullTxt;
        if (lensShortLbl) lensShortLbl.textContent = fullTxt.slice(0, 1);
        if (lensPopover) lensPopover.classList.add('hidden');
        if (lensToggleBtn) lensToggleBtn.classList.remove('open');
        updateLensLegend(btn.dataset.lens);
      });
    });

    const btnYecClose = document.getElementById('btn-yec-close');
    if (btnYecClose) {
      btnYecClose.addEventListener('click', () => {
        Sound.click();
        if (state.yearEndCourt) state.yearEndCourt.collapsed = true;
        closeModalById('year-end-court-modal');
        renderPendingBadges();
      });
    }
    const btnDismissClose = document.getElementById('btn-dismiss-close');
    if (btnDismissClose) {
      btnDismissClose.addEventListener('click', () => {
        Sound.click();
        closeModalById('dismiss-modal');
      });
    }

    // Top-Center Pause Pill Resume
    document.getElementById('pause-pill').addEventListener('click', () => {
      Sound.click();
      setSpeed(state.prevSpeed || 1);
    });

    // Top-Right Event History
    document.getElementById('btn-summit-entry').addEventListener('click', () => {
      Sound.click();
      openSummitModal();
    });
    const musicPop = document.getElementById('music-popover');
    const musicBtn = document.getElementById('btn-music-toggle');
    musicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      Sound.click();
      const willOpen = musicPop.classList.contains('hidden');
      if (willOpen) closeOtherMobilePanels('music');
      musicPop.classList.toggle('hidden');
    });
    document.getElementById('btn-music-close').addEventListener('click', () => {
      musicPop.classList.add('hidden');
    });
    document.addEventListener('click', (e) => {
      if (musicPop && !musicPop.classList.contains('hidden') && !e.target.closest('#music-popover, #btn-music-toggle')) {
        musicPop.classList.add('hidden');
      }
    });
    const syncSysMusicUi = () => {
      const mBtn = document.getElementById('btn-music-master');
      const smBtn = document.getElementById('btn-sys-music-master');
      if (mBtn && smBtn) { smBtn.textContent = mBtn.textContent; smBtn.classList.toggle('active', mBtn.classList.contains('active')); }
      const aBtn = document.getElementById('btn-music-ambient');
      const saBtn = document.getElementById('btn-sys-music-ambient');
      if (aBtn && saBtn) { saBtn.textContent = aBtn.textContent; saBtn.classList.toggle('active', aBtn.classList.contains('active')); }
      const vS = document.getElementById('music-vol-slider');
      const svS = document.getElementById('sys-music-vol-slider');
      if (vS && svS) svS.value = vS.value;
    };
    document.getElementById('btn-music-master').addEventListener('click', () => {
      const on = Sound.toggleMusic();
      const mBtn = document.getElementById('btn-music-master');
      mBtn.textContent = on ? '音樂：開' : '音樂：關';
      mBtn.classList.toggle('active', on);
      document.getElementById('btn-music-toggle').style.opacity = on ? '1' : '0.45';
      syncSysMusicUi();
      Sound.click();
    });
    const sysMusicMaster = document.getElementById('btn-sys-music-master');
    if (sysMusicMaster) sysMusicMaster.addEventListener('click', () => { document.getElementById('btn-music-master').click(); });
    const sysMusicAmb = document.getElementById('btn-sys-music-ambient');
    if (sysMusicAmb) sysMusicAmb.addEventListener('click', () => { document.getElementById('btn-music-ambient').click(); setTimeout(syncSysMusicUi, 0); });
    const sysMusicNext = document.getElementById('btn-sys-music-next');
    if (sysMusicNext) sysMusicNext.addEventListener('click', () => { document.getElementById('btn-music-next').click(); });
    const sysMusicVol = document.getElementById('sys-music-vol-slider');
    if (sysMusicVol) sysMusicVol.addEventListener('input', (e) => {
      const vS = document.getElementById('music-vol-slider');
      if (vS) { vS.value = e.target.value; vS.dispatchEvent(new Event('input')); }
    });
    const btnAmb = document.getElementById('btn-music-ambient');
    if (btnAmb) {
      btnAmb.addEventListener('click', () => {
        const on = Sound.toggleAmbient();
        btnAmb.textContent = on ? '環境音：開' : '環境音：關';
        btnAmb.classList.toggle('active', on);
        Sound.click();
      });
    }
    const volSlider = document.getElementById('music-vol-slider');
    if (volSlider) {
      volSlider.addEventListener('input', (e) => {
        Sound.setVolume(Number(e.target.value) / 100);
      });
    }
    document.getElementById('btn-music-next').addEventListener('click', () => {
      Sound.setTheme(Sound.themeIdx + 1);
      document.getElementById('music-now-playing').textContent = `雅樂 · 《${Sound.getCurrentThemeName()}》`;
      const nsub = document.getElementById('music-status-sub');
      if (nsub && Sound.getStatusText) nsub.textContent = Sound.getStatusText();
      Sound.click();
    });
    document.querySelectorAll('#music-layer-row [data-layer]').forEach(lb => {
      lb.addEventListener('click', () => {
        const on = Sound.toggleLayer(lb.dataset.layer);
        lb.classList.toggle('active', on);
        Sound.click();
      });
    });
    document.querySelectorAll('#event-history-panel .roster-tab').forEach(tb => {
      tb.addEventListener('click', () => {
        Sound.click();
        state.historyTab = tb.dataset.htab;
        document.querySelectorAll('#event-history-panel .roster-tab').forEach(x => x.classList.toggle('active', x === tb));
        renderEventHistory();
      });
    });
    const clkToggle = document.getElementById('clock-display');
    if (clkToggle) {
      clkToggle.addEventListener('click', (e) => {
        if (!state.running || suppressTopbarClick) return;
        e.stopPropagation();
        Sound.click();
        const nextOpen = !state.historyOpen;
        if (nextOpen) closeOtherMobilePanels('history');
        state.historyOpen = nextOpen;
        document.getElementById('event-history-panel').classList.toggle('hidden', !state.historyOpen);
        if (state.historyOpen) renderEventHistory();
      });
    }
    document.getElementById('btn-history-close').addEventListener('click', () => {
      state.historyOpen = false;
      document.getElementById('event-history-panel').classList.add('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!state.historyOpen || window.innerWidth > 768) return;
      if (!e.target.closest('#event-history-panel, #clock-display')) {
        state.historyOpen = false;
        const hp = document.getElementById('event-history-panel');
        if (hp) hp.classList.add('hidden');
      }
    });

    // Zoom & Legend
    document.getElementById('btn-zoom-in').addEventListener('click', () => { state.cam.zoom = Math.min(2.1, state.cam.zoom * 1.18); });
    document.getElementById('btn-zoom-out').addEventListener('click', () => { state.cam.zoom = Math.max(0.45, state.cam.zoom / 1.18); });

    // Canvas Mouse, Wheel & Multi-Touch Pinch-to-Zoom Interactions
    const canvas = document.getElementById('map-canvas');
    const tooltip = document.getElementById('map-tooltip');
    const activePointers = new Map();
    let pinchDist = null;
    let wasPinching = false;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return; // Right-click handled in contextmenu
      hideTopbarHover(true);
      hideHoverDetail();
      tooltip.classList.remove('show');
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
      state.camTarget = null;
      if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        state.drag.active = false;
        state.drag.moved = true;
        wasPinching = true;
        return;
      }
      wasPinching = false;
      state.drag.active = true; state.drag.moved = false;
      state.drag.sx = e.clientX; state.drag.sy = e.clientY;
      state.drag.lastX = e.clientX; state.drag.lastY = e.clientY;
      state.cam.vx = 0; state.cam.vy = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        const newDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDist && pinchDist > 10 && newDist > 10) {
          const midSx = (pts[0].x + pts[1].x) * 0.5 - rect.left;
          const midSy = (pts[0].y + pts[1].y) * 0.5 - rect.top;
          const before = screenToWorld(midSx, midSy);
          state.cam.zoom = Math.max(0.45, Math.min(2.1, state.cam.zoom * (newDist / pinchDist)));
          const after = screenToWorld(midSx, midSy);
          state.cam.x += before.x - after.x; state.cam.y += before.y - after.y;
          clampCamera();
        }
        pinchDist = newDist;
        tooltip.classList.remove('show');
        return;
      }
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      if (state.drag.active) {
        const dx = e.clientX - state.drag.lastX, dy = e.clientY - state.drag.lastY;
        const dragThresh = e.pointerType === 'touch' ? 12 : 5;
        if (Math.hypot(e.clientX - state.drag.sx, e.clientY - state.drag.sy) > dragThresh) state.drag.moved = true;
        state.cam.x -= dx / state.cam.zoom; state.cam.y -= dy / state.cam.zoom;
        state.cam.vx = -dx / state.cam.zoom * 0.45; state.cam.vy = -dy / state.cam.zoom * 0.45;
        state.drag.lastX = e.clientX; state.drag.lastY = e.clientY;
        clampCamera();
        tooltip.classList.remove('show');
        return;
      }
      if (e.pointerType === 'touch') return;

      const w = screenToWorld(sx, sy);
      // Check Envoy hover first
      let hitEnv = null;
      if (state.hitTargets && state.hitTargets.envoys) {
        for (const eh of state.hitTargets.envoys) {
          if (Math.hypot(w.x - eh.x, w.y - eh.y) <= eh.r) { hitEnv = eh.envoy; break; }
        }
      }
      if (hitEnv && !state.ctxPopover) {
        const fn = state.nations[hitEnv.nationId]?.name || '';
        const tn = state.nations[hitEnv.targetNationId]?.name || '';
        tooltip.innerHTML = `<strong>${fn}使節 · ${hitEnv.name || '特使'}</strong><div class="tt-sub">${hitEnv.state === 'returning' ? '返歸本國' : `赴${tn}都城`}</div>`;
        tooltip.style.left = (sx + 14) + 'px';
        tooltip.style.top = (sy - 12) + 'px';
        tooltip.classList.add('show');
        return;
      }
      // Check Caravan hover (trade & disguised spies show identical tooltip)
      let hitCar = null;
      if (state.hitTargets && state.hitTargets.caravans) {
        for (const ch of state.hitTargets.caravans) {
          if (Math.hypot(w.x - ch.x, w.y - ch.y) <= ch.r) { hitCar = ch.caravan; break; }
        }
      }
      if (hitCar && !state.ctxPopover) {
        const fn = state.nations[hitCar.nationId]?.name || '';
        tooltip.innerHTML = `<strong>${fn}商隊</strong><div class="tt-sub">往來通商</div>`;
        tooltip.style.left = (sx + 14) + 'px';
        tooltip.style.top = (sy - 12) + 'px';
        tooltip.classList.add('show');
        return;
      }
      const hit = hitTestNode(w.x, w.y);
      state.hoveredNodeId = hit ? hit.id : null;

      if (hit && !state.ctxPopover) {
        const vis = getNodeVisibility(hit);
        const isClear = (vis === 'clear');
        const owner = hit.ownerId >= 0 ? state.nations[hit.ownerId].name : (hit.ownerId === -2 ? '地方城邑' : '荒野');
        let famNote = '';
        if (hit.isFamous) famNote = ` · 名邑 ${LGZ.FAMOUS_TYPES[hit.famousType || 'agri'].name}`;
        else if (hit.isFamousRuin) famNote = ` · 名邑 ${LGZ.FAMOUS_TYPES[hit.famousType || 'agri'].name}遺址`;
        let lensExtra = '';
        if (isClear && hit.level > 0 && state.mapLens !== 'terrain') {
          const y = Eco.getCityYields(state, hit);
          if (state.mapLens === 'agri') lensExtra = ` · 產糧 +${y.grainPerMonth !== undefined ? y.grainPerMonth : y.grainPerMin}/月`;
          else if (state.mapLens === 'trade') lensExtra = ` · 產金 +${y.goldPerMonth !== undefined ? y.goldPerMonth : y.goldPerMin}/月（商路 ${y.tradeLinks}）`;
          else if (state.mapLens === 'pop') lensExtra = ` · 人口 ${Math.floor(hit.pop)}/${Eco.getCityPopCap(state, hit)}`;
          else if (state.mapLens === 'mil') lensExtra = ` · 城防 ${Math.round(hit.defenseVal)}${hit.isPass && Mil.isPassSupplied(state, hit) ? ' · 糧道暢通' : ''}`;
          else if (state.mapLens === 'faction' && hit.ownerId >= 0) {
            const cnt = state.nodes.filter(x => x.ownerId === hit.ownerId && x.level > 0).length;
            lensExtra = ` · 疆域共 ${cnt} 城`;
          }
        }
        const popPart = (isClear && hit.level > 0 && state.mapLens === 'terrain') ? ` · 人口 ${Math.floor(hit.pop)}` : (!isClear && hit.level > 0 ? ' · 無即時視野' : '');
        tooltip.innerHTML = `<strong>${LGZ.getDisplayName(hit)}</strong><div class="tt-sub">${owner} · ${hit.biomeName}${popPart}${famNote}${lensExtra}</div>`;
        tooltip.style.left = (sx + 14) + 'px';
        tooltip.style.top = (sy - 12) + 'px';
        tooltip.classList.add('show');
      } else {
        tooltip.classList.remove('show');
      }
    });

    const endPointer = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinchDist = null;
      if (activePointers.size === 0) {
        const shouldClick = e.type === 'pointerup' && state.drag.active && !state.drag.moved && !wasPinching;
        state.drag.active = false;
        wasPinching = false;
        if (shouldClick) {
          const rect = canvas.getBoundingClientRect();
          handleMapClick(e.clientX - rect.left, e.clientY - rect.top, e.shiftKey);
        }
      }
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const selLegs = getSelectedPlayerLegions().filter(l => l.mobilizeRem <= 0 && !l.exiled);
      if (selLegs.length > 0) {
        const rect = canvas.getBoundingClientRect();
        const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        const hit = hitTestNode(w.x, w.y);
        if (hit) {
          const movedAny = selLegs.length > 1 && Mil.orderGroupMarchPath
            ? Mil.orderGroupMarchPath(state, selLegs, hit.id, false)
            : selLegs.some(l => Mil.orderMarchPath(state, l, hit.id, false));
          if (movedAny) {
            state.marchMode = false;
            Sound.gong();
            showGeneralMarchQuip(selLegs);
            hidePopover();
            updateCommandPill();
            renderRoster();
            return;
          }
        }
        state.marchMode = false;
        state.selectedLegionIds = [];
        updateCommandPill();
        renderRoster();
      } else {
        state.marchMode = false;
        updateCommandPill();
        hidePopover();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const before = screenToWorld(sx, sy);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      state.cam.zoom = Math.max(0.45, Math.min(2.1, state.cam.zoom * factor));
      const after = screenToWorld(sx, sy);
      state.cam.x += before.x - after.x; state.cam.y += before.y - after.y;
      clampCamera();
    }, { passive: false });

    // Keyboard: Space to Pause/Resume (Paradox-style), Esc to Cancel/Close
    window.addEventListener('keydown', (e) => {
      if (!state.running) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        if (document.querySelector('.modal-backdrop.open')) return;
        e.preventDefault();
        Sound.click();
        setSpeed(state.speed === 0 ? (state.prevSpeed || 1) : 0);
      } else if (e.code === 'Escape') {
        if (state.marchMode) {
          state.marchMode = false;
          updateCommandPill();
          return;
        }
        for (const mandId of ['capture-modal', 'succession-modal', 'endgame-modal']) {
          const mEl = document.getElementById(mandId);
          if (mEl && mEl.classList.contains('open')) return;
        }
        const talEl = document.getElementById('talent-modal');
        if (talEl && talEl.classList.contains('open')) {
          if (talEl.dataset.mandatory === '1') return;
          closeModalById('talent-modal');
          return;
        }
        const closableIds = ['bio-modal', 'dismiss-modal', 'gift-modal', 'ledger-modal', 'legion-reorg-modal', 'legion-levelup-modal', 'life-event-modal', 'ai-access-modal', 'coalition-modal', 'year-end-court-modal', 'audience-modal', 'summit-modal', 'battle-modal', 'sys-modal'];
        for (const mid of closableIds) {
          const el = document.getElementById(mid);
          if (el && el.classList.contains('open')) {
            if (mid === 'battle-modal') { exitBattleModalAndContinue(); return; }
            if (mid === 'summit-modal' && state.summit && state.summit.phase === 'result') Dip.closeSummitResult(state);
            if (mid === 'year-end-court-modal' && state.yearEndCourt) state.yearEndCourt.collapsed = true;
            closeModalById(mid);
            return;
          }
        }
        const gDrawer = document.getElementById('gov-modal');
        if (gDrawer && !gDrawer.classList.contains('hidden')) { closeGovDrawer(); return; }
        hidePopover();
        if (state.selectedLegionIds.length > 0) {
          state.selectedLegionIds = [];
          updateCommandPill();
          renderRoster();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        const gm = document.getElementById('guide-modal');
        if (gm && gm.classList.contains('open')) gm.classList.remove('open');
      }
    });
    const btnCoalClose = document.getElementById('btn-coalition-close');
    if (btnCoalClose) btnCoalClose.addEventListener('click', () => { closeModalById('coalition-modal'); });

    // iPad Safari: prevent pinch-zoom on HUD/page outside #map-canvas & auto-reset visualViewport drift
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(evName => {
      document.addEventListener(evName, (e) => { e.preventDefault(); }, { passive: false });
    });
    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length >= 2 && e.target !== canvas) {
        e.preventDefault();
      }
    }, { passive: false });
    if (window.visualViewport) {
      const resetVp = () => {
        if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
        resizeCanvas();
      };
      window.visualViewport.addEventListener('resize', resetVp);
      window.visualViewport.addEventListener('scroll', resetVp);
    }

    window.addEventListener('resize', resizeCanvas);
  }

  /* ==================== ANIMATED INK-WASH LAUNCH CANVAS ==================== */
  let titleBgRaf = null;
  function stopTitleBgAnimation() {
    if (titleBgRaf) { cancelAnimationFrame(titleBgRaf); titleBgRaf = null; }
  }
  function startTitleBgAnimation() {
    stopTitleBgAnimation();
    const cv = document.getElementById('title-bg-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const nodes = [
      { x: 0.14, y: 0.28, r: 4.5, ph: 0.2 }, { x: 0.28, y: 0.62, r: 5.5, ph: 1.4 },
      { x: 0.20, y: 0.78, r: 3.8, ph: 2.6 }, { x: 0.74, y: 0.24, r: 5.2, ph: 0.8 },
      { x: 0.84, y: 0.56, r: 4.8, ph: 2.1 }, { x: 0.78, y: 0.78, r: 4.2, ph: 3.5 },
      { x: 0.52, y: 0.18, r: 5.0, ph: 1.1 }, { x: 0.48, y: 0.84, r: 4.6, ph: 2.9 }
    ];
    const links = [[0,1],[1,2],[0,6],[6,3],[3,4],[4,5],[5,7],[7,2],[1,7],[6,4]];
    const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 0.2, y: 0.12 + (i % 3) * 0.28, spd: 0.004 + (i % 3) * 0.002, w: 180 + (i % 3) * 60 }));
    const birds = Array.from({ length: 5 }, (_, i) => ({ x: 0.1 + i * 0.18, y: 0.2 + (i % 3) * 0.15, spd: 0.012 + (i % 2) * 0.005, ph: i * 1.3 }));
    const t0 = performance.now();
    const draw = (now) => {
      const ts = document.getElementById('title-screen');
      if (!ts || ts.style.display === 'none') { titleBgRaf = null; return; }
      const w = cv.width = window.innerWidth;
      const h = cv.height = window.innerHeight;
      const t = (now - t0) * 0.001;
      ctx.clearRect(0, 0, w, h);

      // Layered ink-wash mountain silhouettes
      for (let layer = 0; layer < 3; layer++) {
        const baseY = h * (0.64 + layer * 0.11);
        const amp = 46 - layer * 10;
        const drift = Math.sin(t * 0.08 + layer) * 14;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 28) {
          const nx = (x + drift) * (0.0032 + layer * 0.0014) + layer * 2.4;
          const y = baseY - Math.sin(nx) * amp - Math.cos(nx * 2.1) * (amp * 0.42);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h); ctx.closePath();
        ctx.fillStyle = ['rgba(94,104,96,0.09)', 'rgba(80,86,78,0.11)', 'rgba(66,62,54,0.13)'][layer];
        ctx.fill();
      }

      // Faint ancient road lines & pulsing city lanterns
      ctx.strokeStyle = 'rgba(130, 108, 76, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      for (const [a, b] of links) {
        ctx.beginPath();
        ctx.moveTo(nodes[a].x * w, nodes[a].y * h);
        ctx.lineTo(nodes[b].x * w, nodes[b].y * h);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const nd of nodes) {
        const px = nd.x * w, py = nd.y * h;
        const pulse = 0.55 + 0.45 * Math.sin(t * 1.8 + nd.ph);
        const grd = ctx.createRadialGradient(px, py, 1, px, py, nd.r * 4.2);
        grd.addColorStop(0, `rgba(184, 62, 48, ${0.34 * pulse})`);
        grd.addColorStop(1, 'rgba(184, 62, 48, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(px, py, nd.r * 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(168, 56, 46, ${0.55 + 0.3 * pulse})`;
        ctx.beginPath(); ctx.arc(px, py, nd.r * 0.72, 0, Math.PI * 2); ctx.fill();
      }

      // Drifting xuan-paper mist wisps
      for (const cl of clouds) {
        const cx = ((cl.x + t * cl.spd) % 1.3 - 0.15) * w;
        const cy = cl.y * h;
        const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, cl.w);
        cg.addColorStop(0, 'rgba(255, 252, 246, 0.45)');
        cg.addColorStop(1, 'rgba(255, 252, 246, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.ellipse(cx, cy, cl.w, cl.w * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Tiny soaring birds
      ctx.strokeStyle = 'rgba(66, 56, 44, 0.35)';
      ctx.lineWidth = 1.1;
      for (const bd of birds) {
        const bx = ((bd.x + t * bd.spd) % 1.15 - 0.08) * w;
        const by = bd.y * h + Math.sin(t * 1.6 + bd.ph) * 8;
        const wing = Math.sin(t * 6.5 + bd.ph) * 3.5;
        ctx.beginPath();
        ctx.moveTo(bx - 5, by - wing); ctx.quadraticCurveTo(bx - 2, by - 2, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 2, bx + 5, by - wing);
        ctx.stroke();
      }
      titleBgRaf = requestAnimationFrame(draw);
    };
    titleBgRaf = requestAnimationFrame(draw);
  }

  function refreshHeroContinueBtn() {
    const btn = document.getElementById('btn-hero-continue');
    const meta = document.getElementById('hero-save-meta');
    if (!btn || !meta) return;
    const newest = Eco.getNewestSaveSlot ? Eco.getNewestSaveSlot() : null;
    const m = newest && (newest.meta || newest);
    if (m && m.nationName) {
      btn.disabled = false;
      const tag = newest.slot === 'auto' ? '自動存檔' : `存檔 ${newest.slot}`;
      meta.textContent = `${tag} · ${m.nationName}（${m.yearText || ''}）`;
    } else {
      btn.disabled = true;
      meta.textContent = '尚無本機存檔';
    }
  }

  syncSetupGuardrails();
  bindEvents();
  refreshHeroContinueBtn();
  startTitleBgAnimation();
})();
