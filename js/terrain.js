window.LGZ = window.LGZ || {};

(function() {
  'use strict';
  const T = LGZ.TOKENS;

  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function mulberry32(a) {
    return function() {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createNoise2D(seed) {
    const rng = mulberry32(seed);
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const grad = (hash, x, y) => {
      const h = hash & 7;
      const u = h < 4 ? x : y;
      const v = h < 4 ? y : x;
      return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
    };

    return function(x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = fade(xf), v = fade(yf);
      const aa = perm[perm[X] + Y];
      const ab = perm[perm[X] + Y + 1];
      const ba = perm[perm[X + 1] + Y];
      const bb = perm[perm[X + 1] + Y + 1];
      const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
      const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
      return lerp(x1, x2, v) * 0.45 + 0.5;
    };
  }

  function pointToSegDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy || 1;
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function sampleField(state, grid, wx, wy) {
    const gx = Math.max(0, Math.min(state.gridW - 1, Math.floor(wx / state.gridScale)));
    const gy = Math.max(0, Math.min(state.gridH - 1, Math.floor(wy / state.gridScale)));
    return grid[gy * state.gridW + gx];
  }

  function classifyBiome(h, m, f = 0.5) {
    if (h < T.seaLevel) return { key: 'water', name: '海域', wildBase: '河灘' };
    if (h >= T.mountainLevel) return { key: 'mountain', name: '高山天險', wildBase: '山谷' };
    if (h >= 0.62) return { key: 'highland', name: '丘陵高地', wildBase: '山谷' };
    if (h < 0.39 && m > 0.46) return { key: 'basin', name: '沃野盆地', wildBase: '河灘' };
    if (m < 0.36) return { key: 'desert', name: '荒漠戈壁', wildBase: '荒原' };
    if (m > 0.52 && f > 0.47) return { key: 'jungle', name: '密林叢林', wildBase: '密林' };
    return { key: 'grassland', name: '平原草原', wildBase: '荒原' };
  }

  function samplePolyline(pts, t) {
    if (!pts || pts.length < 2) return { x: 0, y: 0 };
    const safeT = Number.isFinite(t) ? t : 0;
    const clamped = Math.max(0, Math.min(1, safeT));
    const exact = clamped * (pts.length - 1);
    const i = Math.max(0, Math.min(pts.length - 2, Math.floor(exact)));
    const f = exact - i;
    return {
      x: pts[i].x + (pts[i + 1].x - pts[i].x) * f,
      y: pts[i].y + (pts[i + 1].y - pts[i].y) * f
    };
  }

  function smoothPolyline(pts, iterations = 2) {
    let cur = pts;
    for (let it = 0; it < iterations; it++) {
      if (cur.length < 3) break;
      const next = [cur[0]];
      for (let i = 0; i < cur.length - 1; i++) {
        const a = cur[i], b = cur[i + 1];
        next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
        next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      next.push(cur[cur.length - 1]);
      cur = next;
    }
    return cur;
  }

  function buildWindingRoadPath(state, a, b, isSeaLane) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist, ny = dx / dist;

    if (isSeaLane) {
      const side = ((a.id * 17 + b.id * 23) % 2 === 0 ? 1 : -1);
      const bow = Math.min(72, dist * 0.22) * side;
      const pts = [];
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const arc = Math.sin(t * Math.PI) * bow;
        pts.push({ x: a.x + dx * t + nx * arc, y: a.y + dy * t + ny * arc });
      }
      return { pts, style: 'sea' };
    }

    const stepPx = 28;
    const maxCols = Math.ceil(state.worldW / stepPx);
    const maxRows = Math.ceil(state.worldH / stepPx);
    const sx = Math.round(a.x / stepPx), sy = Math.round(a.y / stepPx);
    const gx = Math.round(b.x / stepPx), gy = Math.round(b.y / stepPx);

    const keyOf = (x, y) => y * maxCols + x;
    const startK = keyOf(sx, sy), goalK = keyOf(gx, gy);
    const open = [{ x: sx, y: sy, k: startK, g: 0, f: Math.hypot(gx - sx, gy - sy) }];
    const cameFrom = new Map();
    const gScore = new Map([[startK, 0]]);
    const closed = new Set();

    let found = false, iters = 0;
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]];
    const biasSign = ((a.id * 31 + b.id * 19) % 2 === 0 ? 1 : -1);

    while (open.length && iters < 340) {
      iters++;
      let bestI = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bestI].f) bestI = i;
      const cur = open.splice(bestI, 1)[0];
      if (cur.k === goalK || Math.hypot(cur.x - gx, cur.y - gy) <= 1.5) {
        if (cur.k !== goalK) cameFrom.set(goalK, cur.k);
        found = true; break;
      }
      closed.add(cur.k);

      for (const [ox, oy, baseCost] of dirs) {
        const nxG = cur.x + ox, nyG = cur.y + oy;
        if (nxG < 2 || nxG >= maxCols - 2 || nyG < 2 || nyG >= maxRows - 2) continue;
        const nk = keyOf(nxG, nyG);
        if (closed.has(nk)) continue;

        const wx = nxG * stepPx, wy = nyG * stepPx;
        const h = sampleField(state, state.heightGrid, wx, wy);
        if (h < T.seaLevel || h >= T.mountainLevel) continue;

        const curH = sampleField(state, state.heightGrid, cur.x * stepPx, cur.y * stepPx);
        const slopePen = Math.abs(h - curH) * 26;
        const hillPen = h > 0.56 ? (h - 0.56) * 14 : 0;
        const proj = ((wx - a.x) * nx + (wy - a.y) * ny) * biasSign;
        const scenic = Math.abs(proj - Math.min(34, dist * 0.12)) * 0.004;

        const tentG = cur.g + baseCost + slopePen + hillPen + scenic;
        if (tentG < (gScore.get(nk) ?? Infinity)) {
          cameFrom.set(nk, cur.k);
          gScore.set(nk, tentG);
          const heur = Math.hypot(gx - nxG, gy - nyG) * 1.15;
          open.push({ x: nxG, y: nyG, k: nk, g: tentG, f: tentG + heur });
        }
      }
    }

    if (found) {
      const raw = [{ x: b.x, y: b.y }];
      let currK = goalK, guard = 0;
      while (cameFrom.has(currK) && guard < 120) {
        guard++;
        currK = cameFrom.get(currK);
        if (currK === startK) break;
        raw.push({ x: (currK % maxCols) * stepPx, y: Math.floor(currK / maxCols) * stepPx });
      }
      raw.push({ x: a.x, y: a.y });
      raw.reverse();
      const simplified = [raw[0]];
      for (let i = 1; i < raw.length - 1; i += 2) simplified.push(raw[i]);
      simplified.push(raw[raw.length - 1]);
      const smoothed = smoothPolyline(simplified, 2);
      const midH = sampleField(state, state.heightGrid, smoothed[Math.floor(smoothed.length / 2)].x, smoothed[Math.floor(smoothed.length / 2)].y);
      return { pts: smoothed, style: midH > 0.56 ? 'mountain' : ((a.level < 0 || b.level < 0) ? 'trail' : 'imperial') };
    }

    const amp = Math.min(38, dist * 0.14) * biasSign;
    const pts = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const sway = Math.sin(t * Math.PI * 2) * amp * 0.55 + Math.sin(t * Math.PI) * amp * 0.45;
      pts.push({ x: a.x + dx * t + nx * sway, y: a.y + dy * t + ny * sway });
    }
    return { pts, style: (a.level < 0 || b.level < 0) ? 'trail' : 'imperial' };
  }

  // Domain-Warped Organic Heightfield (Ragged Peninsulas, Natural Archipelagos, Jagged Mountain Ridges!)
  function generateTerrainFields(state, cfg, rng) {
    const sc = state.gridScale;
    const gw = Math.ceil(state.worldW / sc);
    const gh = Math.ceil(state.worldH / sc);
    state.gridW = gw; state.gridH = gh;

    const hGrid = new Float32Array(gw * gh);
    const mGrid = new Float32Array(gw * gh);
    const fGrid = new Float32Array(gw * gh);
    const sGrid = new Float32Array(gw * gh); // high-freq detail noise for jagged alpine snow

    const nBase = createNoise2D(state.seed + 11);
    const nWarp = createNoise2D(state.seed + 29);
    const nRidge = createNoise2D(state.seed + 37);
    const nMoist = createNoise2D(state.seed + 91);
    const nForest = createNoise2D(state.seed + 173);
    const nDetail = createNoise2D(state.seed + 251);

    // Asymmetric elongated island chains (no more round donuts!)
    const islands = [];
    for (let i = 0; i < 3; i++) {
      islands.push({
        nx: 0.78 + rng() * 0.15,
        ny: 0.18 + i * 0.29 + (rng() - 0.5) * 0.1,
        rx: 0.065 + rng() * 0.045,
        ry: 0.038 + rng() * 0.035,
        rot: (rng() - 0.5) * 1.4,
        boost: 0.34 + rng() * 0.12
      });
    }

    const lakeCount = cfg.size >= 64 ? 2 : 1;
    const lakeBasins = [];
    for (let i = 0; i < lakeCount; i++) {
      lakeBasins.push({
        nx: 0.30 + i * 0.25 + (rng() - 0.5) * 0.07,
        ny: 0.34 + (i % 2) * 0.26 + (rng() - 0.5) * 0.07,
        rx: 0.056 + rng() * 0.022,
        ry: 0.036 + rng() * 0.018,
        rot: (rng() - 0.5) * 1.5,
        depth: 0.27 + rng() * 0.05
      });
    }
    state.lakeBasins = lakeBasins;

    for (let y = 0; y < gh; y++) {
      const ny = y / gh;
      for (let x = 0; x < gw; x++) {
        const nx = x / gw;

        // Domain Warping: distort coordinates with multi-frequency noise for natural coastlines & crags
        const warpX = (nWarp(nx * 4.5, ny * 3.8) - 0.5) * 0.11 + (nWarp(nx * 12.0 + 9, ny * 10.5 + 4) - 0.5) * 0.032;
        const warpY = (nWarp(nx * 4.5 + 17, ny * 3.8 + 11) - 0.5) * 0.11 + (nWarp(nx * 12.0 + 23, ny * 10.5 + 19) - 0.5) * 0.032;
        const wx = nx + warpX, wy = ny + warpY;

        const e1 = nBase(wx * 2.8, wy * 2.1);
        const e2 = nBase(wx * 6.2 + 13.2, wy * 4.7 + 7.1) * 0.5;
        const e3 = nBase(nx * 14.5 + 31.4, ny * 11.2 + 19.8) * 0.28;
        const e4 = nDetail(nx * 28.0 + 4.1, ny * 22.0 + 8.3) * 0.12;
        let h = (e1 + e2 + e3 + e4) / 1.90;

        // Smooth continental interior lift (domain-warped -> ragged natural bays & peninsulas)
        const westInterior = 1 - smoothstep(0.56, 0.80, wx);
        const northInterior = 1 - smoothstep(0.68, 0.90, wy);
        h = h * 0.63 + 0.16 + (westInterior * northInterior) * 0.145;

        // Domain-warped sharp mountain chains
        const rRaw = nRidge(wx * 2.8 + 5.1, wy * 2.2 + 9.4);
        const rSub = nRidge(nx * 8.5 + 12.3, ny * 7.2 + 4.8);
        const r1 = Math.max(0, 1 - Math.abs(rRaw * 2 - 1));
        const r2 = Math.max(0, 1 - Math.abs(rSub * 2 - 1));
        const ridge = Math.pow(r1, 2.8) * 0.78 + Math.pow(r2, 2.2) * 0.22;
        const westWeight = Math.max(0.14, 1.06 - nx * 1.0);
        h += ridge * 0.37 * westWeight;

        // Warped Ocean Dropoff (organic coastline!)
        const eastDrop = smoothstep(0.64, 0.95, wx);
        const southDrop = smoothstep(0.73, 0.97, wy);
        h -= eastDrop * 0.45 + southDrop * 0.35;

        // Warped Organic Inland Lakes
        for (const lb of lakeBasins) {
          const dx = wx - lb.nx, dy = wy - lb.ny;
          const c = Math.cos(lb.rot), s = Math.sin(lb.rot);
          const lx = (dx * c - dy * s) / lb.rx;
          const ly = (dx * s + dy * c) / lb.ry;
          const d = Math.hypot(lx, ly);
          if (d < 1.35) {
            const f = Math.cos(Math.min(1, d / 1.25) * Math.PI * 0.5);
            h -= f * f * lb.depth;
          }
        }

        // Warped Asymmetric Offshore Islands & Islets
        for (const isl of islands) {
          const dx = wx - isl.nx, dy = wy - isl.ny;
          const c = Math.cos(isl.rot), s = Math.sin(isl.rot);
          const ix = (dx * c - dy * s) / isl.rx;
          const iy = (dx * s + dy * c) / isl.ry;
          const d = Math.hypot(ix, iy);
          if (d < 1.25) {
            const f = Math.cos(Math.min(1, d / 1.15) * Math.PI * 0.5);
            h += f * f * isl.boost;
          }
        }

        hGrid[y * gw + x] = Math.max(0, Math.min(1, h));
        sGrid[y * gw + x] = nDetail(nx * 24 + 3, ny * 20 + 7);

        const m1 = nMoist(nx * 2.5 + 4.3, ny * 2.0 + 2.8);
        const m2 = nMoist(nx * 5.8 + 17.5, ny * 4.8 + 11.2) * 0.45;
        let m = (m1 + m2) / 1.45;
        m = m * 0.64 + (ny * 0.28 + nx * 0.18) - Math.max(0, (h - 0.66) * 0.48);
        mGrid[y * gw + x] = Math.max(0, Math.min(1, m));

        const f1 = nForest(nx * 4.2 + 2.1, ny * 3.4 + 6.7);
        const f2 = nForest(nx * 9.5 + 14.3, ny * 7.8 + 21.1) * 0.42;
        fGrid[y * gw + x] = Math.max(0, Math.min(1, (f1 + f2) / 1.42));
      }
    }

    state.heightGrid = hGrid;
    state.moistGrid = mGrid;
    state.forestGrid = fGrid;
    state.detailGrid = sGrid;

    // Downhill Gravity Rivers with Organic Meander, Chaikin Smoothing & Exact Coastline Intersection
    const smoothRiverPath = (pts, iterations) => {
      let cur = pts;
      for (let it = 0; it < iterations; it++) {
        if (cur.length < 3) break;
        const next = [cur[0]];
        for (let i = 0; i < cur.length - 1; i++) {
          const a = cur[i], b = cur[i + 1];
          next.push({
            x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25,
            w: a.w * 0.75 + b.w * 0.25, h: a.h * 0.75 + b.h * 0.25
          });
          next.push({
            x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75,
            w: a.w * 0.25 + b.w * 0.75, h: a.h * 0.25 + b.h * 0.75
          });
        }
        next.push(cur[cur.length - 1]);
        cur = next;
      }
      return cur;
    };
    const rivers = [];
    let tries = 0;
    while (rivers.length < 6 && tries < 750) {
      tries++;
      let gx = Math.floor((0.10 + rng() * 0.60) * gw);
      let gy = Math.floor((0.10 + rng() * 0.72) * gh);
      const startH = hGrid[gy * gw + gx];
      if (startH < 0.71 || startH > 0.89) continue;
      let tooClose = false;
      for (const rv of rivers) {
        if (Math.hypot(gx * sc - rv[0].x, gy * sc - rv[0].y) < 310) { tooClose = true; break; }
      }
      if (tooClose) continue;

      const rawPath = [{ x: gx * sc, y: gy * sc, w: 1.5, h: startH }];
      const visited = new Set([gy * gw + gx]);
      let cx = gx, cy = gy, prevH = startH;
      let reachedSea = false;
      for (let step = 0; step < 220; step++) {
        let bestX = cx, bestY = cy, bestH = hGrid[cy * gw + cx];
        const stepRad = 3;
        for (let oy = -stepRad; oy <= stepRad; oy += stepRad) {
          for (let ox = -stepRad; ox <= stepRad; ox += stepRad) {
            if (ox === 0 && oy === 0) continue;
            const nx = cx + ox, ny = cy + oy;
            if (nx <= 2 || nx >= gw - 3 || ny <= 2 || ny >= gh - 3) continue;
            const key = ny * gw + nx;
            if (visited.has(key)) continue;
            const nh = hGrid[key];
            // Subtle meander perturbation in gentle lowlands so rivers weave naturally instead of straight diagonals
            const meanderBias = (bestH < 0.56) ? (rng() - 0.5) * 0.008 : 0;
            if (nh + meanderBias < bestH) { bestH = nh; bestX = nx; bestY = ny; }
          }
        }
        if (bestX === cx && bestY === cy) break;
        const nextX = bestX * sc, nextY = bestY * sc;
        const nextW = Math.min(7.8, 1.5 + step * 0.065);
        if (bestH < T.seaLevel) {
          // Exact linear intersection with h === T.seaLevel coastline
          const prevPt = rawPath[rawPath.length - 1];
          const frac = Math.max(0.05, Math.min(1, (prevH - T.seaLevel) / Math.max(0.0001, prevH - bestH)));
          rawPath.push({
            x: prevPt.x + (nextX - prevPt.x) * frac,
            y: prevPt.y + (nextY - prevPt.y) * frac,
            w: prevPt.w + (nextW - prevPt.w) * frac,
            h: T.seaLevel,
            isMouth: true
          });
          reachedSea = true;
          break;
        }
        cx = bestX; cy = bestY; prevH = bestH;
        visited.add(cy * gw + cx);
        rawPath.push({ x: nextX, y: nextY, w: nextW, h: bestH });
      }
      if (rawPath.length >= 14) {
        // Apply gentle perpendicular meander sway on interior lowland nodes before Chaikin smoothing
        const phase = rng() * Math.PI * 2;
        const freq = 0.34 + rng() * 0.22;
        const swayed = rawPath.map((pt, idx) => {
          if (idx <= 1 || idx >= rawPath.length - 2 || pt.h >= 0.62) return pt;
          const prev = rawPath[idx - 1], next = rawPath[idx + 1];
          const dx = next.x - prev.x, dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          const amp = Math.min(12, (0.62 - pt.h) * 34) * Math.sin(idx * freq + phase);
          const sx = pt.x + (-dy / len) * amp;
          const sy = pt.y + (dx / len) * amp;
          const sh = sampleField(state, hGrid, sx, sy);
          if (sh >= T.seaLevel + 0.005) return { x: sx, y: sy, w: pt.w, h: sh };
          return pt;
        });
        const smoothed = smoothRiverPath(swayed, 2);
        // Trim any smoothed tail that accidentally dipped into ocean below T.seaLevel
        const clipped = [];
        for (let i = 0; i < smoothed.length; i++) {
          const p = smoothed[i];
          const hVal = sampleField(state, hGrid, p.x, p.y);
          if (hVal < T.seaLevel - 0.002 && i > 2) {
            if (clipped.length) clipped[clipped.length - 1].isMouth = true;
            break;
          }
          clipped.push(Object.assign({}, p, { h: hVal }));
        }
        if (reachedSea && clipped.length) clipped[clipped.length - 1].isMouth = true;
        if (clipped.length >= 16) rivers.push(clipped);
      }
    }
    state.rivers = rivers;
  }

  function lerpRGB(c1, c2, t) {
    t = Math.max(0, Math.min(1, t));
    return [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
  }

  function getEtherealBiomeColor(h, m) {
    if (h < T.seaLevel) {
      if (h < 0.16) return lerpRGB([118, 150, 166], [142, 173, 184], h / 0.16);
      if (h < 0.25) return lerpRGB([142, 173, 184], [166, 194, 198], (h - 0.16) / 0.09);
      return lerpRGB([166, 194, 198], [198, 216, 212], (h - 0.25) / (T.seaLevel - 0.25));
    }
    if (h >= T.mountainLevel) {
      return lerpRGB([172, 164, 150], [134, 130, 126], Math.min(1, (h - T.mountainLevel) / 0.16));
    }
    if (h >= T.mountainTreeMin) {
      const base = lerpRGB([198, 192, 166], [172, 166, 146], (h - T.mountainTreeMin) / (T.mountainLevel - T.mountainTreeMin));
      return m > 0.40 ? lerpRGB(base, [134, 162, 132], 0.42) : base;
    }
    const desertCol = lerpRGB([236, 223, 190], [224, 204, 166], (h - T.seaLevel) / 0.26);
    const grassCol  = lerpRGB([194, 209, 170], [212, 218, 182], (h - T.seaLevel) / 0.26);
    const jungleCol = lerpRGB([144, 174, 146], [128, 160, 132], (h - T.seaLevel) / 0.26);
    let col;
    if (m < 0.42) col = lerpRGB(desertCol, grassCol, Math.max(0, (m - 0.27) / 0.15));
    else col = lerpRGB(grassCol, jungleCol, Math.max(0, Math.min(1, (m - 0.42) / 0.26)));
    if (h < T.seaLevel + 0.015) col = lerpRGB([236, 230, 212], col, (h - T.seaLevel) / 0.015);
    return col;
  }

  function buildEtherealTerrainOffscreen(state) {
    const W = state.worldW, H = state.worldH;
    const gw = state.gridW, gh = state.gridH;
    const hGrid = state.heightGrid, mGrid = state.moistGrid, fGrid = state.forestGrid, sGrid = state.detailGrid;

    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = gw; gridCanvas.height = gh;
    const gctx = gridCanvas.getContext('2d');
    const img = gctx.createImageData(gw, gh);
    const data = img.data;

    const lx = -0.68, ly = -0.68, lz = 0.36;
    const lLen = Math.hypot(lx, ly, lz);
    const ux = lx / lLen, uy = ly / lLen, uz = lz / lLen;
    const [veilR, veilG, veilB] = T.paperVeil;
    const vw = T.paperVeilWeight;

    for (let y = 0; y < gh; y++) {
      const yUp = Math.max(0, y - 1), yDn = Math.min(gh - 1, y + 1);
      for (let x = 0; x < gw; x++) {
        const idx = y * gw + x;
        const h = hGrid[idx];
        const m = mGrid[idx];
        let [r, g, b] = getEtherealBiomeColor(h, m);

        if (h >= T.seaLevel) {
          const xL = Math.max(0, x - 1), xR = Math.min(gw - 1, x + 1);
          const dzdx = (hGrid[y * gw + xR] - hGrid[y * gw + xL]) * 15.5;
          const dzdy = (hGrid[yDn * gw + x] - hGrid[yUp * gw + x]) * 15.5;
          const slope = Math.hypot(dzdx, dzdy);
          const nx = -dzdx, ny = -dzdy, nz = 1.0;
          const nLen = Math.hypot(nx, ny, nz);
          const dot = (nx * ux + ny * uy + nz * uz) / nLen;

          // Jagged Natural Alpine Snow: elevation + aspect + crevice detail - steep cliff exposure!
          if (h >= 0.77) {
            const detail = sGrid[idx];
            const snowScore = h + (detail - 0.5) * 0.085 - Math.max(0, slope - 0.35) * 0.06 + (0.55 - dot) * 0.03;
            if (snowScore >= T.snowLevel) {
              const snowMix = Math.min(1, (snowScore - T.snowLevel) / 0.055);
              r = r * (1 - snowMix) + 248 * snowMix;
              g = g * (1 - snowMix) + 247 * snowMix;
              b = b * (1 - snowMix) + 244 * snowMix;
            }
          }

          const shade = 0.80 + Math.max(0, dot) * 0.35;
          r *= shade; g *= shade; b *= shade;

          const contourStep = (h * 11.5) % 1;
          if (contourStep < 0.03 && h > T.seaLevel + 0.03) {
            r *= 0.94; g *= 0.94; b *= 0.93;
          }
        } else {
          const dCoast = T.seaLevel - h;
          const ring1 = Math.abs(dCoast - 0.004) < 0.0022;
          const ring2 = Math.abs(dCoast - 0.020) < 0.0020;
          const ring3 = Math.abs(dCoast - 0.042) < 0.0018;
          if (ring1) {
            r = r * 0.52 + 88 * 0.48; g = g * 0.52 + 114 * 0.48; b = b * 0.52 + 122 * 0.48;
          } else if (ring2) {
            r = r * 0.72 + 242 * 0.28; g = g * 0.72 + 245 * 0.28; b = b * 0.72 + 242 * 0.28;
          } else if (ring3) {
            r = r * 0.84 + 242 * 0.16; g = g * 0.84 + 245 * 0.16; b = b * 0.84 + 242 * 0.16;
          }
        }

        r = r * (1 - vw) + veilR * vw;
        g = g * (1 - vw) + veilG * vw;
        b = b * (1 - vw) + veilB * vw;

        const p = idx * 4;
        data[p] = Math.max(0, Math.min(255, r));
        data[p + 1] = Math.max(0, Math.min(255, g));
        data[p + 2] = Math.max(0, Math.min(255, b));
        data[p + 3] = 255;
      }
    }
    gctx.putImageData(img, 0, 0);

    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const ctx = off.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(gridCanvas, 0, 0, W, H);

    // Pre-bake lightweight transparent Winter Snow-Line Overlay (highlands + northern latitudes)
    const snowGrid = document.createElement('canvas');
    snowGrid.width = gw; snowGrid.height = gh;
    const sctx = snowGrid.getContext('2d');
    if (sctx && sctx.createImageData) {
      const simg = sctx.createImageData(gw, gh);
      const sdata = simg.data;
      for (let y = 0; y < gh; y++) {
        const ny = y / gh;
        const northBias = Math.max(0, 1 - ny / 0.48) * 0.22;
        for (let x = 0; x < gw; x++) {
          const idx = y * gw + x;
          const h = hGrid[idx];
          if (h < T.seaLevel + 0.015) continue;
          const detail = sGrid[idx];
          const score = h + northBias + (detail - 0.5) * 0.12;
          if (score > 0.62) {
            const a = Math.min(0.72, (score - 0.62) / 0.20 * 0.72);
            const p = idx * 4;
            sdata[p] = 246; sdata[p + 1] = 249; sdata[p + 2] = 252;
            sdata[p + 3] = Math.round(a * 255);
          }
        }
      }
      sctx.putImageData(simg, 0, 0);
      const snowOff = document.createElement('canvas');
      snowOff.width = W; snowOff.height = H;
      const sOffCtx = snowOff.getContext('2d');
      if (sOffCtx) {
        sOffCtx.imageSmoothingEnabled = true;
        sOffCtx.drawImage(snowGrid, 0, 0, W, H);
        sOffCtx.globalCompositeOperation = 'destination-out';
        const sFade = 145;
        let sg = sOffCtx.createLinearGradient(0, 0, 0, sFade);
        sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        sOffCtx.fillStyle = sg; sOffCtx.fillRect(0, 0, W, sFade);
        sg = sOffCtx.createLinearGradient(0, H, 0, H - sFade);
        sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        sOffCtx.fillStyle = sg; sOffCtx.fillRect(0, H - sFade, W, sFade);
        sg = sOffCtx.createLinearGradient(0, 0, sFade, 0);
        sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        sOffCtx.fillStyle = sg; sOffCtx.fillRect(0, 0, sFade, H);
        sg = sOffCtx.createLinearGradient(W, 0, W - sFade, 0);
        sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        sOffCtx.fillStyle = sg; sOffCtx.fillRect(W - sFade, 0, sFade, H);
        sOffCtx.globalCompositeOperation = 'source-over';
      }
      state.snowOverlay = snowOff;
    }

    const rng = mulberry32(state.seed + 555);
    state.liveCanopies = [];

    // 1) Ocean Rhumb Lines
    const rx = W - 180, ry = H - 170;
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 96, 108, 0.07)';
    ctx.lineWidth = 0.75;
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(ang) * 34, ry + Math.sin(ang) * 34);
      ctx.lineTo(rx + Math.cos(ang) * W, ry + Math.sin(ang) * W);
      ctx.stroke();
    }
    ctx.restore();

    // 2) Mountain Streams & Rivers (with Coastline Mouth Fade & Ocean Clipping)
    for (const rv of state.rivers) {
      if (rv.length < 3) continue;
      const hasMouth = !!rv[rv.length - 1].isMouth;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < rv.length - 1; i++) {
        const a = rv[i], b = rv[i + 1];
        const midH = sampleField(state, hGrid, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
        if (midH < T.seaLevel - 0.004) continue;
        const distFromEnd = rv.length - 2 - i;
        const mouthFade = (hasMouth && distFromEnd < 6) ? Math.max(0.18, (distFromEnd + 1) / 6) : 1.0;
        const mouthFlare = (hasMouth && distFromEnd < 5) ? (1 + (5 - distFromEnd) * 0.09) : 1.0;
        const w = (a.w + b.w) * 0.42 * mouthFlare;
        const isStream = a.h >= 0.62;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = isStream
          ? `rgba(225, 244, 248, ${(0.55 * mouthFade).toFixed(3)})`
          : `rgba(116, 156, 166, ${(0.34 * mouthFade).toFixed(3)})`;
        ctx.lineWidth = w * 2.1; ctx.stroke();
        ctx.strokeStyle = isStream
          ? `rgba(148, 198, 210, ${(0.82 * mouthFade).toFixed(3)})`
          : `rgba(118, 158, 168, ${(0.72 * mouthFade).toFixed(3)})`;
        ctx.lineWidth = w; ctx.stroke();
      }
      ctx.restore();
    }

    const isNearNodeOrRoad = (x, y, nodePad = 56, roadPad = 18) => {
      for (const n of state.nodes) if (Math.hypot(x - n.x, y - n.y) < nodePad) return true;
      for (const e of state.edges) {
        if (e.isSeaLane) continue;
        const pts = e.pts;
        for (let i = 0; i < pts.length - 1; i += 2) {
          if (Math.hypot(x - pts[i].x, y - pts[i].y) < roadPad + 32) {
            if (pointToSegDist(x, y, pts[i].x, pts[i].y, pts[Math.min(pts.length - 1, i + 2)].x, pts[Math.min(pts.length - 1, i + 2)].y) < roadPad) return true;
          }
        }
      }
      return false;
    };

    // 3) Continuous Hex-Grid Forest Sea
    const hexStep = 26, rowStep = hexStep * 0.866;
    for (let y = 90, row = 0; y < H - 90; y += rowStep, row++) {
      const xOff = (row % 2) * (hexStep * 0.5);
      for (let x = 90 + xOff; x < W - 90; x += hexStep) {
        const tx = x + (rng() - 0.5) * 14, ty = y + (rng() - 0.5) * 12;
        const h = sampleField(state, hGrid, tx, ty);
        if (h < T.seaLevel + 0.02 || h >= T.mountainLevel - 0.01) continue;
        const m = sampleField(state, mGrid, tx, ty);
        if (m < 0.41) continue;
        const f = sampleField(state, fGrid, tx, ty);
        const isFoothill = h >= T.mountainTreeMin;
        const density = f * 0.62 + m * 0.38 + (isFoothill ? 0.08 : 0);
        if (density < 0.52) continue;
        if (density < 0.59 && rng() > (density - 0.52) / 0.07) continue;
        if (isNearNodeOrRoad(tx, ty, 52, 18)) continue;

        const isPine = isFoothill || (ty < H * 0.42 && rng() < 0.65);
        const r = 6.2 + rng() * 5.2;
        if (isPine) {
          ctx.fillStyle = 'rgba(66, 98, 76, 0.38)';
          ctx.beginPath();
          ctx.moveTo(tx, ty - r * 1.65); ctx.lineTo(tx - r * 0.78, ty + r * 0.45); ctx.lineTo(tx + r * 0.78, ty + r * 0.45);
          ctx.closePath(); ctx.fill();
          if (state.liveCanopies.length < 420 && rng() < 0.14) {
            state.liveCanopies.push({ x: tx, y: ty - r * 0.4, r: r * 0.85, pine: true, h, ny: ty / H, hueShift: rng(), phase: rng() * 6.28 });
          }
        } else {
          ctx.fillStyle = 'rgba(62, 98, 68, 0.24)';
          ctx.beginPath(); ctx.arc(tx + 2, ty + 2.5, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rng() < 0.5 ? 'rgba(98, 140, 102, 0.42)' : 'rgba(116, 154, 110, 0.36)';
          ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(64, 96, 68, 0.26)'; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.arc(tx, ty, r, -Math.PI * 0.85, Math.PI * 0.15); ctx.stroke();
          if (state.liveCanopies.length < 420 && rng() < 0.15) {
            state.liveCanopies.push({ x: tx, y: ty, r: r * 0.92, pine: false, h, ny: ty / H, hueShift: rng(), phase: rng() * 6.28 });
          }
        }
      }
    }

    // 4) Rich Biome-Specific Ambient Details (Yardangs, Reeds, Terraces, Reefs, Distant Sails + Intentional Open Plains!)
    const drawDesertFeature = (cx, cy) => {
      ctx.save();
      if (rng() < 0.28) {
        // Wind-carved Yardang Rock Outcrop (雅丹岩礫)
        ctx.fillStyle = 'rgba(156, 122, 82, 0.42)';
        ctx.beginPath(); ctx.moveTo(cx - 10, cy + 4); ctx.lineTo(cx - 4, cy - 5); ctx.lineTo(cx + 6, cy - 3); ctx.lineTo(cx + 11, cy + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(122, 92, 58, 0.32)';
        ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx + 6, cy - 3); ctx.lineTo(cx + 11, cy + 4); ctx.closePath(); ctx.fill();
      } else {
        // Fine wind-blown dune arcs
        for (let i = 0; i < 3; i++) {
          const dx = cx + (rng() - 0.5) * 58, dy = cy + (rng() - 0.5) * 34;
          const w = 22 + rng() * 26;
          ctx.beginPath(); ctx.moveTo(dx - w, dy + 4);
          ctx.bezierCurveTo(dx - w * 0.35, dy - 7, dx + w * 0.35, dy + 7, dx + w, dy - 2);
          ctx.strokeStyle = 'rgba(166, 134, 88, 0.32)'; ctx.lineWidth = 0.85; ctx.stroke();
        }
      }
      ctx.restore();
    };

    const drawReeds = (cx, cy) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(84, 114, 88, 0.38)'; ctx.lineWidth = 0.85;
      for (let i = 0; i < 6; i++) {
        const gx = cx + (rng() - 0.5) * 32, gy = cy + (rng() - 0.5) * 18;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 2, gy - 5, gx + 4, gy - 9); ctx.stroke();
      }
      ctx.restore();
    };

    const drawLoessTerrace = (cx, cy) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(132, 112, 82, 0.28)'; ctx.lineWidth = 0.8;
      for (let k = 0; k < 3; k++) {
        const w = 18 + k * 8;
        ctx.beginPath();
        ctx.moveTo(cx - w, cy + k * 5);
        ctx.quadraticCurveTo(cx, cy - 6 + k * 5, cx + w, cy + k * 5);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawOceanDetail = (cx, cy, h) => {
      ctx.save();
      if (h > T.seaLevel - 0.08 && rng() < 0.14) {
        // Coastal Reef Rocks with tiny white surf ring
        ctx.strokeStyle = 'rgba(248, 250, 248, 0.5)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(cx, cy, 8, 5, 0.2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(108, 114, 110, 0.55)';
        ctx.beginPath(); ctx.arc(cx - 2, cy, 2.2, 0, Math.PI * 2); ctx.arc(cx + 3, cy + 1, 1.6, 0, Math.PI * 2); ctx.fill();
      } else if (rng() < 0.04) {
        // Distant tiny white sail silhouette (遠洋一葉孤帆)
        ctx.fillStyle = 'rgba(252, 249, 242, 0.72)';
        ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.quadraticCurveTo(cx + 5, cy - 3, cx, cy + 1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(72, 84, 88, 0.45)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(cx - 3, cy + 2); ctx.lineTo(cx + 4, cy + 2); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(242, 248, 248, 0.30)'; ctx.lineWidth = 0.75;
        ctx.beginPath(); ctx.moveTo(cx - 16, cy);
        ctx.bezierCurveTo(cx - 8, cy - 3, cx - 2, cy + 3, cx + 6, cy);
        ctx.quadraticCurveTo(cx + 12, cy - 2, cx + 16, cy); ctx.stroke();
      }
      ctx.restore();
    };

    const samples = Math.floor((W * H) / 18500);
    for (let i = 0; i < samples; i++) {
      const sx = 95 + rng() * (W - 190), sy = 95 + rng() * (H - 190);
      const h = sampleField(state, hGrid, sx, sy);
      const m = sampleField(state, mGrid, sx, sy);
      const f = sampleField(state, fGrid, sx, sy);

      if (h < T.seaLevel - 0.025) {
        if (rng() < 0.34) drawOceanDetail(sx, sy, h);
        continue;
      }
      if (h >= T.mountainLevel) continue;
      if (isNearNodeOrRoad(sx, sy, 68, 22)) continue;

      const bio = classifyBiome(h, m, f);
      if (bio.key === 'desert') drawDesertFeature(sx, sy);
      else if (bio.key === 'basin') drawReeds(sx, sy);
      else if (bio.key === 'highland' && rng() < 0.45) drawLoessTerrace(sx, sy);
      // Grassland intentionally kept spacious with light breathing room
    }

    // 5) Compass Rose
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = 'rgba(66, 86, 96, 0.36)'; ctx.fillStyle = 'rgba(245, 242, 232, 0.30)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(4.5, 0); ctx.lineTo(-4.5, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(56, 72, 80, 0.65)'; ctx.font = '600 11px "Noto Serif TC", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('北', 0, -42); ctx.fillText('南', 0, 42); ctx.fillText('東', 42, 0); ctx.fillText('西', -42, 0);
    ctx.restore();

    // 6) Seamless Feathered Cloud-Mist Border
    const fadeW = 145, rgb = T.edgeFadeRgb;
    let g = ctx.createLinearGradient(0, 0, 0, fadeW);
    g.addColorStop(0, `rgba(${rgb}, 1)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, fadeW);
    g = ctx.createLinearGradient(0, H, 0, H - fadeW);
    g.addColorStop(0, `rgba(${rgb}, 1)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(0, H - fadeW, W, fadeW);
    g = ctx.createLinearGradient(0, 0, fadeW, 0);
    g.addColorStop(0, `rgba(${rgb}, 1)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, fadeW, H);
    g = ctx.createLinearGradient(W, 0, W - fadeW, 0);
    g.addColorStop(0, `rgba(${rgb}, 1)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(W - fadeW, 0, fadeW, H);

    state.offscreen = off;
  }

  LGZ.Terrain = {
    mulberry32, shuffle, smoothstep, pointToSegDist, sampleField,
    classifyBiome, samplePolyline, buildWindingRoadPath,
    generateTerrainFields, buildEtherealTerrainOffscreen
  };
})();
