window.LGZ = window.LGZ || {};

(function() {
  'use strict';
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(Array.isArray(r) ? (r[0] || 0) : (r || 0), Math.abs(w) * 0.5, Math.abs(h) * 0.5);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }
  const T = LGZ.TOKENS;


  function drawArchitecturalCity(ctx, state, n, alpha, tSec) {
    const isMajor = n.ownerId >= 0;
    const pal = isMajor ? state.nations[n.ownerId].color : LGZ.MINOR_PALETTE;
    const hasFarm = n.buildings.some(b => b.type === 'farm');

    ctx.save();
    ctx.globalAlpha = alpha;

    const isFarmLand = (wx, wy) => {
      if (state.heightGrid && LGZ.Terrain && LGZ.Terrain.sampleField) {
        const elev = LGZ.Terrain.sampleField(state, state.heightGrid, wx, wy);
        if (elev <= (T.seaLevel || 0.34) + 0.015) return false;
      }
      if (state.rivers && state.rivers.length) {
        for (let r = 0; r < state.rivers.length; r++) {
          const pts = state.rivers[r].pts || state.rivers[r];
          if (!Array.isArray(pts)) continue;
          for (let k = 0; k < pts.length; k += 2) {
            const dx = wx - pts[k].x, dy = wy - pts[k].y;
            if (dx * dx + dy * dy < 144) return false;
          }
        }
      }
      return true;
    };

    const findLandSpot = (baseAng, dist) => {
      for (const off of [0, 0.55, -0.55, 1.15, -1.15, Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
        const tx = n.x + Math.cos(baseAng + off) * dist;
        const ty = n.y + Math.sin(baseAng + off) * dist * 0.72;
        if (isFarmLand(tx, ty)) return { x: tx, y: ty, ang: baseAng + off };
      }
      return null;
    };

    // 1. Suburban Well-Field Farmland (井田組塊 — seasonal 2x2 neat subdivisions)
    if (hasFarm && n.farmPlots) {
      const seasonIdx = (state.seasonIdx !== undefined ? state.seasonIdx : 0);
      ctx.save();
      ctx.fillStyle = T.seasonalFarmColors[seasonIdx];
      ctx.strokeStyle = 'rgba(96, 84, 58, 0.17)';
      ctx.lineWidth = 0.55;
      const farmLvl = (n.buildings.find(b => b.type === 'farm') || { level: 1 }).level;
      const plotCount = Math.min(n.farmPlots.length, 1 + farmLvl);
      for (let i = 0; i < plotCount; i++) {
        const fp = n.farmPlots[i];
        const spot = findLandSpot(fp.ang, fp.dist);
        if (!spot) continue;
        ctx.save();
        ctx.translate(spot.x, spot.y);
        ctx.rotate(fp.rot * 0.35);
        const cw = Math.max(3.6, fp.w * 0.46), ch = Math.max(2.6, fp.h * 0.45), gap = 1.0;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            const rx = (c === 0 ? -cw - gap * 0.5 : gap * 0.5);
            const ry = (r === 0 ? -ch - gap * 0.5 : gap * 0.5);
            ctx.fillRect(rx, ry, cw, ch);
            ctx.strokeRect(rx, ry, cw, ch);
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 2. Suburban Satellite Blocks for Civic Market & Academy/Temple (郭外市井與書院台)
    if (!n.isPass && n.buildings && n.buildings.length) {
      const mktB = n.buildings.find(b => b.type === 'market' || b.type === 'mint' || b.type === 'warehouse');
      const eduB = n.buildings.find(b => b.type === 'academy' || b.type === 'temple');
      const satDist = (n.level >= 3 ? 27 : (n.level === 2 ? 23 : 19.5));
      if (mktB) {
        const mAng = ((n.id * 1.37) % 1.2) - 0.35;
        const spot = findLandSpot(mAng, satDist);
        if (spot) {
          const cnt = Math.min(3, 1 + (mktB.level || 1));
          const offs = [[-3.2, -1.2], [2.4, -2.0], [0.2, 2.2]];
          ctx.save();
          ctx.translate(spot.x, spot.y);
          for (let k = 0; k < cnt; k++) {
            const [ox, oy] = offs[k];
            ctx.fillStyle = 'rgba(64, 52, 38, 0.14)';
            ctx.fillRect(ox - 2.0, oy - 0.6, 4.6, 3.2);
            ctx.fillStyle = k % 2 === 0 ? '#bd6d4c' : '#c98e46';
            ctx.strokeStyle = 'rgba(56, 46, 36, 0.48)';
            ctx.lineWidth = 0.55;
            ctx.fillRect(ox - 2.2, oy - 1.6, 4.4, 3.0);
            ctx.strokeRect(ox - 2.2, oy - 1.6, 4.4, 3.0);
          }
          ctx.restore();
        }
      }
      if (eduB) {
        const eAng = Math.PI + ((n.id * 0.91) % 0.9) - 0.45;
        const spot = findLandSpot(eAng, satDist + 1);
        if (spot) {
          ctx.save();
          ctx.translate(spot.x, spot.y);
          ctx.fillStyle = '#e7dfd0';
          ctx.strokeStyle = 'rgba(56, 46, 36, 0.46)';
          ctx.lineWidth = 0.55;
          ctx.fillRect(-4.0, -2.2, 8.0, 4.8);
          ctx.strokeRect(-4.0, -2.2, 8.0, 4.8);
          ctx.fillStyle = '#5c7e88';
          ctx.fillRect(-2.6, -3.4, 5.2, 3.0);
          ctx.strokeRect(-2.6, -3.4, 5.2, 3.0);
          ctx.restore();
        }
      }
    }

    ctx.translate(n.x, n.y);

    // Warm Earthen Settlement Ground Wash (生活圈夯土底色過渡)
    const plinthR = n.level >= 3 ? 28 : (n.level === 2 || n.isPass ? 23 : 19);
    const padR = plinthR * 1.26;
    const padG = ctx.createRadialGradient(0, 3.5, 3, 0, 3.5, padR);
    padG.addColorStop(0, 'rgba(232, 218, 188, 0.54)');
    padG.addColorStop(0.58, 'rgba(222, 206, 174, 0.24)');
    padG.addColorStop(1, 'rgba(222, 206, 174, 0)');
    ctx.fillStyle = padG;
    ctx.beginPath(); ctx.ellipse(0, 3.5, padR, padR * 0.62, 0, 0, Math.PI * 2); ctx.fill();

    const baseG = ctx.createRadialGradient(0, 5.5, 2, 0, 5.5, plinthR * 0.88);
    baseG.addColorStop(0, 'rgba(56, 44, 30, 0.18)');
    baseG.addColorStop(0.7, 'rgba(56, 44, 30, 0.06)');
    baseG.addColorStop(1, 'rgba(56, 44, 30, 0)');
    ctx.fillStyle = baseG;
    ctx.beginPath(); ctx.ellipse(0, 5.5, plinthR * 0.88, plinthR * 0.48, 0, 0, Math.PI * 2); ctx.fill();

    const ownerNat = isMajor ? state.nations[n.ownerId] : null;
    const royalSeat = (ownerNat && ownerNat.isSuzerain && (n.royalSeat === 'jing' || n.royalSeat === 'ji')) ? n.royalSeat : null;
    const isCapital = !!(ownerNat && ownerNat.capitalId === n.id);
    const isPlayerCapital = isCapital && n.ownerId === state.playerNationId;
    const hasSeatMarker = !!(royalSeat || isCapital);

    // Permanent Seat Base Halo (Jing / Ji / Capital)
    if (hasSeatMarker) {
      ctx.save();
      if (royalSeat === 'jing') {
        const jGlow = ctx.createRadialGradient(0, 3, plinthR * 0.45, 0, 3, plinthR + 12);
        jGlow.addColorStop(0, 'rgba(186, 134, 34, 0.24)');
        jGlow.addColorStop(0.65, 'rgba(138, 90, 24, 0.18)');
        jGlow.addColorStop(1, 'rgba(138, 90, 24, 0)');
        ctx.fillStyle = jGlow;
        ctx.beginPath(); ctx.ellipse(0, 3, plinthR + 12, (plinthR + 12) * 0.64, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(196, 148, 40, 0.92)';
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.ellipse(0, 3, plinthR + 4.5, (plinthR + 4.5) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (isPlayerCapital) {
        const capGlow = ctx.createRadialGradient(0, 3, plinthR * 0.5, 0, 3, plinthR + 11);
        capGlow.addColorStop(0, 'rgba(184, 60, 48, 0.18)');
        capGlow.addColorStop(0.65, 'rgba(196, 146, 46, 0.22)');
        capGlow.addColorStop(1, 'rgba(196, 146, 46, 0)');
        ctx.fillStyle = capGlow;
        ctx.beginPath(); ctx.ellipse(0, 3, plinthR + 11, (plinthR + 11) * 0.64, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(196, 142, 42, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 3, plinthR + 4, (plinthR + 4) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = royalSeat ? 'rgba(186, 136, 36, 0.78)' : (isPlayerCapital ? 'rgba(184, 60, 48, 0.72)' : 'rgba(176, 138, 62, 0.55)');
      ctx.lineWidth = 1.1; ctx.setLineDash([6, 6]);
      const rot = tSec * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 3, plinthR + 1.5, (plinthR + 1.5) * 0.62, 0, rot, rot + Math.PI * 1.68);
      ctx.stroke();
      ctx.restore();
    }

    // Famous City subtle type-tinted ground aura
    if (n.isFamous && !n.isPass) {
      const fAuraMap = {
        agri: 'rgba(138, 168, 82, 0.24)',
        salt: 'rgba(92, 148, 168, 0.24)',
        trade: 'rgba(198, 146, 46, 0.24)',
        iron: 'rgba(148, 92, 74, 0.24)',
        academy: 'rgba(86, 128, 152, 0.24)'
      };
      const auraCol = fAuraMap[n.famousType] || 'rgba(198, 146, 46, 0.24)';
      ctx.save();
      const fg = ctx.createRadialGradient(0, 3, plinthR * 0.45, 0, 3, plinthR + 7.5);
      fg.addColorStop(0, auraCol);
      fg.addColorStop(1, 'rgba(198, 146, 46, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(0, 3, plinthR + 7.5, (plinthR + 7.5) * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const hasDefWall = (n.buildings || []).some(b => b.type === 'defense');
    const isBarbCity = !!(ownerNat && ownerNat.isBarbarian);
    const stoneWall = hasDefWall || n.level >= 3 || n.isPass;
    const wallFill  = stoneWall ? '#929ba3' : '#d8c8ab';
    const wallShade = stoneWall ? '#77818a' : '#bea988';
    const wallBack  = stoneWall ? '#6d7780' : '#b29d7c';
    const wallTop   = stoneWall ? '#b0b8bf' : '#e8dcc6';
    const wallInk   = 'rgba(56, 46, 36, 0.58)';
    const roofMain  = pal.stroke || '#4a3d31';
    const roofSub   = pal.fill || '#7c5d3b';

    // Rear & Side Enclosing City Walls + Courtyard Floor (繪於主殿之後，營造四面圍城包圍感)
    const drawCityEnclosureBack = (halfW, baseY, wallH, opts) => {
      const o = opts || {};
      const backHalfW = halfW * 0.84;
      const depthY = o.depthY || 5.4;
      const backY = baseY - wallH - depthY;
      const sideWallH = Math.max(2.6, wallH * 0.56);
      ctx.save();
      if (o.outerRing) {
        const ow = halfW + 4.8, obw = backHalfW + 4.4;
        ctx.fillStyle = 'rgba(226, 212, 184, 0.34)';
        ctx.strokeStyle = 'rgba(92, 80, 64, 0.34)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-ow, baseY + 1.8);
        ctx.lineTo(-obw, backY - 1.2);
        ctx.lineTo(obw, backY - 1.2);
        ctx.lineTo(ow, baseY + 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ebe1ce';
      ctx.beginPath();
      ctx.moveTo(-halfW, baseY - wallH + 0.5);
      ctx.lineTo(-backHalfW, backY + 1.0);
      ctx.lineTo(backHalfW, backY + 1.0);
      ctx.lineTo(halfW, baseY - wallH + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = wallBack;
      ctx.strokeStyle = wallInk;
      ctx.lineWidth = 0.7;
      ctx.fillRect(-backHalfW, backY - sideWallH * 0.75, backHalfW * 2, sideWallH * 0.75 + 1.2);
      ctx.strokeRect(-backHalfW, backY - sideWallH * 0.75, backHalfW * 2, sideWallH * 0.75 + 1.2);
      ctx.fillStyle = wallFill;
      ctx.beginPath();
      ctx.moveTo(-halfW, baseY - wallH + 0.5);
      ctx.lineTo(-backHalfW, backY + 1.2);
      ctx.lineTo(-backHalfW, backY - sideWallH * 0.75);
      ctx.lineTo(-halfW, baseY - wallH - sideWallH * 0.35);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = wallShade;
      ctx.beginPath();
      ctx.moveTo(halfW, baseY - wallH + 0.5);
      ctx.lineTo(backHalfW, backY + 1.2);
      ctx.lineTo(backHalfW, backY - sideWallH * 0.75);
      ctx.lineTo(halfW, baseY - wallH - sideWallH * 0.35);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (o.rearBastions) {
        const bw = o.bastionW || 2.8, bh = sideWallH + 2.0;
        [-backHalfW + 0.6, backHalfW - 0.6].forEach((bx, idx) => {
          ctx.fillStyle = idx === 1 ? wallBack : wallShade;
          ctx.fillRect(bx - bw * 0.5, backY - bh + 1.0, bw, bh);
          ctx.strokeStyle = wallInk; ctx.lineWidth = 0.65;
          ctx.strokeRect(bx - bw * 0.5, backY - bh + 1.0, bw, bh);
        });
      }
      ctx.restore();
    };

    // Monument-Valley-inspired Cartographic Stacking Helpers (clean flat geometric blocks, tiered richness by level)
    const drawSimpleRoof = (cx, eaveY, halfW, h, ridgeGold, fillCol) => {
      const ridgeW = halfW * 0.48;
      ctx.save();
      ctx.fillStyle = fillCol || roofMain;
      ctx.strokeStyle = wallInk;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 1.2, eaveY + 0.4);
      ctx.quadraticCurveTo(cx - halfW * 0.56, eaveY - h * 0.36, cx - ridgeW, eaveY - h);
      ctx.lineTo(cx + ridgeW, eaveY - h);
      ctx.quadraticCurveTo(cx + halfW * 0.56, eaveY - h * 0.36, cx + halfW + 1.2, eaveY + 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (ridgeGold) {
        ctx.strokeStyle = '#e8bd4a';
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(cx - ridgeW - 0.5, eaveY - h);
        ctx.lineTo(cx + ridgeW + 0.5, eaveY - h);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSimpleWall = (halfW, baseY, wallH, opts) => {
      const o = opts || {};
      ctx.save();
      ctx.fillStyle = wallFill;
      ctx.strokeStyle = wallInk;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-halfW - 1.0, baseY);
      ctx.lineTo(-halfW, baseY - wallH);
      ctx.lineTo(halfW, baseY - wallH);
      ctx.lineTo(halfW + 1.0, baseY);
      ctx.closePath();
      ctx.fill();
      // Subtle right-side geometric plane shade (Monument Valley block feel)
      ctx.fillStyle = wallShade;
      ctx.beginPath();
      ctx.moveTo(halfW * 0.38, baseY - wallH);
      ctx.lineTo(halfW, baseY - wallH);
      ctx.lineTo(halfW + 1.0, baseY);
      ctx.lineTo(halfW * 0.44, baseY);
      ctx.closePath();
      ctx.fill();
      // Crisp outer stroke
      ctx.beginPath();
      ctx.moveTo(-halfW - 1.0, baseY);
      ctx.lineTo(-halfW, baseY - wallH);
      ctx.lineTo(halfW, baseY - wallH);
      ctx.lineTo(halfW + 1.0, baseY);
      ctx.closePath();
      ctx.stroke();
      // Clean crest highlight
      ctx.strokeStyle = wallTop;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-halfW + 0.6, baseY - wallH + 0.7);
      ctx.lineTo(halfW - 0.6, baseY - wallH + 0.7);
      ctx.stroke();
      // Optional clean flanking gate bastions (flat blocks, no crenellations)
      if (o.bastions) {
        const bw = o.bastionW || 3.4, bh = wallH + (o.bastionExtra || 2.4);
        [-halfW + bw * 0.4, halfW - bw * 0.4].forEach((bx, idx) => {
          ctx.fillStyle = idx === 1 ? wallShade : wallFill;
          ctx.fillRect(bx - bw * 0.5, baseY - bh, bw, bh);
          ctx.strokeStyle = wallInk; ctx.lineWidth = 0.7;
          ctx.strokeRect(bx - bw * 0.5, baseY - bh, bw, bh);
        });
      }
      ctx.restore();
    };

    const drawSimpleHall = (cx, halfW, baseY, wallH, roofH, opts) => {
      const o = opts || {};
      ctx.save();
      let y0 = baseY;
      if (o.plinth) {
        const ph = o.plinth;
        ctx.fillStyle = wallTop;
        ctx.strokeStyle = wallInk;
        ctx.lineWidth = 0.65;
        ctx.fillRect(cx - halfW - 1.4, y0 - ph, (halfW + 1.4) * 2, ph);
        ctx.strokeRect(cx - halfW - 1.4, y0 - ph, (halfW + 1.4) * 2, ph);
        y0 -= ph;
      }
      ctx.fillStyle = o.recessed ? '#e6dbc6' : '#f4ecdd';
      ctx.fillRect(cx - halfW, y0 - wallH, halfW * 2, wallH);
      // Clean Monument-Valley two-tone side plane
      ctx.fillStyle = o.recessed ? 'rgba(120, 102, 78, 0.16)' : 'rgba(130, 110, 84, 0.14)';
      ctx.fillRect(cx + halfW * 0.28, y0 - wallH, halfW * 0.72, wallH);
      if (!o.recessed) {
        ctx.fillStyle = pal.fill || '#8a5a18';
        ctx.fillRect(cx - halfW + 0.5, y0 - wallH + 0.5, halfW * 2 - 1.0, 1.5);
      }
      ctx.strokeStyle = wallInk;
      ctx.lineWidth = 0.7;
      ctx.strokeRect(cx - halfW, y0 - wallH, halfW * 2, wallH);
      ctx.restore();
      const rCol = o.subRoof ? roofSub : roofMain;
      if (o.doubleEave) {
        drawSimpleRoof(cx, y0 - wallH, halfW + 1.6, roofH * 0.62, false, rCol);
        const uw = halfW * 0.62;
        const uh = Math.max(2.6, wallH * 0.44);
        const uy = y0 - wallH - roofH * 0.48;
        ctx.save();
        ctx.fillStyle = '#f6efe2';
        ctx.fillRect(cx - uw, uy - uh, uw * 2, uh);
        ctx.fillStyle = 'rgba(130, 110, 84, 0.14)';
        ctx.fillRect(cx + uw * 0.28, uy - uh, uw * 0.72, uh);
        ctx.strokeStyle = wallInk; ctx.lineWidth = 0.65;
        ctx.strokeRect(cx - uw, uy - uh, uw * 2, uh);
        ctx.restore();
        drawSimpleRoof(cx, uy - uh, uw + 1.5, roofH * 0.80, !!o.ridgeGold, rCol);
      } else {
        drawSimpleRoof(cx, y0 - wallH, halfW + 1.3, roofH, !!o.ridgeGold, rCol);
      }
    };

    const drawSimpleYurt = (cx, baseY, r, h, isKhan) => {
      ctx.save();
      ctx.fillStyle = isKhan ? '#f5eedf' : '#e8dec8';
      ctx.strokeStyle = wallInk;
      ctx.lineWidth = 0.78;
      ctx.beginPath();
      ctx.moveTo(cx - r, baseY);
      ctx.lineTo(cx - r, baseY - h * 0.46);
      ctx.quadraticCurveTo(cx - r * 0.72, baseY - h * 1.05, cx, baseY - h * 1.14);
      ctx.quadraticCurveTo(cx + r * 0.72, baseY - h * 1.05, cx + r, baseY - h * 0.46);
      ctx.lineTo(cx + r, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.fill || '#8c4a28';
      ctx.fillRect(cx - r + 0.5, baseY - h * 0.48, r * 2 - 1.0, isKhan ? 1.8 : 1.2);
      if (isKhan) {
        ctx.fillStyle = '#d49d2a';
        ctx.beginPath();
        ctx.arc(cx, baseY - h * 1.18, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Terrain-Interactive Settlement Backdrop (繪於城郭與關隘之後，讓建築自然融入山谷、平原、盆地、密林、戈壁與水系)
    const wvTer = state.weatherVisual || {};
    const snowAmt = wvTer.snowCover || 0;
    const autAmt = wvTer.autumnMix || 0;
    const bKey = n.biomeKey || 'grassland';
    const isHilly = bKey === 'mountain' || bKey === 'highland' || !!n.isMountainGap;
    const drawMiniTree = (tx, ty, tr, isPine) => {
      const fCol = snowAmt > 0.35
        ? 'rgba(136, 148, 152, 0.72)'
        : (autAmt > 0.35 ? 'rgba(154, 108, 62, 0.68)' : 'rgba(72, 102, 78, 0.68)');
      ctx.fillStyle = fCol;
      ctx.strokeStyle = 'rgba(52, 46, 38, 0.42)';
      ctx.lineWidth = 0.6;
      if (isPine) {
        ctx.beginPath();
        ctx.moveTo(tx - tr, ty);
        ctx.lineTo(tx, ty - tr * 2.1);
        ctx.lineTo(tx + tr, ty);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(tx, ty - tr * 0.7, tr, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      if (snowAmt > 0.35) {
        ctx.fillStyle = `rgba(246, 248, 250, ${Math.min(0.75, snowAmt * 0.85)})`;
        ctx.beginPath();
        ctx.arc(tx, ty - tr * (isPine ? 1.55 : 1.05), tr * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const drawInkJungleCanopy = (cx, cy, spreadX, heightY, seed) => {
      const deepCol = snowAmt > 0.32 ? 'rgba(66, 86, 78, 0.56)' : (autAmt > 0.4 ? 'rgba(92, 86, 52, 0.52)' : 'rgba(54, 88, 66, 0.54)');
      const midCol  = snowAmt > 0.32 ? 'rgba(92, 114, 102, 0.52)' : (autAmt > 0.4 ? 'rgba(136, 104, 56, 0.48)' : 'rgba(78, 120, 86, 0.50)');
      const litCol  = snowAmt > 0.32 ? 'rgba(138, 156, 146, 0.42)' : (autAmt > 0.4 ? 'rgba(174, 134, 68, 0.44)' : 'rgba(108, 150, 104, 0.42)');
      const puffs = [
        [-0.78, 0.08, 0.58, 0.50], [-0.34, -0.28, 0.66, 0.58], [0.22, -0.34, 0.68, 0.58],
        [0.74, 0.02, 0.56, 0.48], [-0.52, 0.16, 0.52, 0.42], [0.02, 0.06, 0.62, 0.48], [0.48, 0.18, 0.50, 0.40]
      ];
      ctx.fillStyle = deepCol;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const [ox, oy, rx, ry] = puffs[i];
        const jit = Math.sin(seed * 1.7 + i * 2.1) * 0.08;
        ctx.moveTo(cx + (ox + jit) * spreadX + rx * spreadX * 0.65, cy + oy * heightY);
        ctx.ellipse(cx + (ox + jit) * spreadX, cy + oy * heightY, rx * spreadX * 0.65, ry * heightY * 0.72, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = midCol;
      ctx.beginPath();
      for (let i = 2; i < puffs.length; i++) {
        const [ox, oy, rx, ry] = puffs[i];
        const jit = Math.cos(seed * 1.3 + i * 1.9) * 0.07;
        ctx.moveTo(cx + (ox + jit) * spreadX + rx * spreadX * 0.55, cy + (oy + 0.12) * heightY);
        ctx.ellipse(cx + (ox + jit) * spreadX, cy + (oy + 0.12) * heightY, rx * spreadX * 0.55, ry * heightY * 0.62, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = litCol;
      for (let i = 0; i < 3; i++) {
        const ox = (-0.42 + i * 0.42) * spreadX;
        const oy = (-0.20 - (i === 1 ? 0.14 : 0)) * heightY;
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, spreadX * 0.28, heightY * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        if (snowAmt > 0.35) {
          ctx.fillStyle = `rgba(246, 249, 252, ${Math.min(0.62, snowAmt * 0.68).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy - heightY * 0.10, spreadX * 0.20, heightY * 0.11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = litCol;
        }
      }
      const mistG = ctx.createLinearGradient(cx - spreadX, cy + heightY * 0.35, cx + spreadX, cy + heightY * 0.35);
      mistG.addColorStop(0, 'rgba(242, 238, 228, 0)');
      mistG.addColorStop(0.5, 'rgba(242, 238, 228, 0.26)');
      mistG.addColorStop(1, 'rgba(242, 238, 228, 0)');
      ctx.fillStyle = mistG;
      ctx.fillRect(cx - spreadX * 0.95, cy + heightY * 0.18, spreadX * 1.9, heightY * 0.28);
    };

    ctx.save();
    if (n.isPass) {
      if (isHilly) {
        // 兩山夾一關（山谷 / 丘陵 / 隘口專屬）
        const mFillL = snowAmt > 0.3 ? 'rgba(116, 120, 124, 0.56)' : 'rgba(84, 78, 68, 0.48)';
        const mFillR = snowAmt > 0.3 ? 'rgba(98, 104, 110, 0.52)' : 'rgba(68, 62, 54, 0.44)';
        [[-23.5, -16.2, -9.2, -9.4], [23.5, 16.2, 9.2, -10.0]].forEach(([x0, px, x1, py]) => {
          ctx.fillStyle = mFillL;
          ctx.strokeStyle = wallInk;
          ctx.lineWidth = 0.82;
          ctx.beginPath(); ctx.moveTo(x0, 6.5); ctx.lineTo(px, py); ctx.lineTo(x1, 6.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = mFillR;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x1, 6.5); ctx.lineTo((x0 + x1) * 0.52, 6.5); ctx.closePath(); ctx.fill();
          if (snowAmt > 0.2) {
            ctx.fillStyle = `rgba(246, 248, 250, ${Math.min(0.8, snowAmt * 0.85)})`;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - 2.3, py + 4.4);
            ctx.lineTo(px + 2.3, py + 4.4);
            ctx.closePath();
            ctx.fill();
          }
        });
      } else if (bKey === 'desert') {
        // 邊塞雄關：兩側風蝕黃土雅丹土墩與孤立烽燧
        ctx.fillStyle = 'rgba(176, 138, 92, 0.56)';
        ctx.strokeStyle = 'rgba(104, 76, 46, 0.52)';
        ctx.lineWidth = 0.78;
        [[-22.5, -18.5, -12.5, -10.5, -2.5], [10.5, 13.0, 19.0, 22.5, -3.2]].forEach(([a, b, c, d, topY]) => {
          ctx.beginPath();
          ctx.moveTo(a, 6.5); ctx.lineTo(b, topY); ctx.lineTo(c, topY + 0.6); ctx.lineTo(d, 6.5);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        ctx.fillStyle = '#c8aa7e';
        ctx.fillRect(15.2, -7.8, 3.0, 5.0);
        ctx.strokeRect(15.2, -7.8, 3.0, 5.0);
      } else if (bKey === 'jungle') {
        // 林間險塞：兩翼水墨層疊密林與木樁鹿砦
        drawInkJungleCanopy(-17.0, 2.2, 8.8, 7.2, n.id + 1);
        drawInkJungleCanopy(17.0, 2.0, 8.8, 7.2, n.id + 7);
        ctx.strokeStyle = 'rgba(92, 68, 44, 0.62)';
        ctx.lineWidth = 1.0;
        [-16.5, -14.2, 14.2, 16.5].forEach(sx => {
          ctx.beginPath(); ctx.moveTo(sx - 1.4, 7.2); ctx.lineTo(sx + 1.4, 3.8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx + 1.4, 7.2); ctx.lineTo(sx - 1.4, 3.8); ctx.stroke();
        });
      } else if (bKey === 'basin') {
        // 澤畔關津：夯土堤岸與青藍水門溝渠
        ctx.fillStyle = 'rgba(110, 152, 162, 0.36)';
        ctx.beginPath(); ctx.ellipse(0, 7.2, 22, 4.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(176, 156, 122, 0.54)';
        ctx.strokeStyle = wallInk;
        ctx.lineWidth = 0.72;
        [[-22.5, -12.0], [12.0, 22.5]].forEach(([x0, x1]) => {
          ctx.beginPath();
          ctx.moveTo(x0, 6.8); ctx.lineTo(x0 + 2.0, 2.2); ctx.lineTo(x1 - 2.0, 2.2); ctx.lineTo(x1, 6.8);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
      } else {
        // 平原營壘關：兩翼低矮夯土翼牆與拒馬木柵
        ctx.fillStyle = 'rgba(186, 166, 134, 0.56)';
        ctx.strokeStyle = wallInk;
        ctx.lineWidth = 0.72;
        [[-21.5, -12.8], [12.8, 21.5]].forEach(([x0, x1]) => {
          ctx.beginPath();
          ctx.moveTo(x0, 6.5); ctx.lineTo(x0 + 1.6, 2.6); ctx.lineTo(x1 - 1.6, 2.6); ctx.lineTo(x1, 6.5);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(96, 72, 46, 0.58)';
        ctx.lineWidth = 0.9;
        [-19.5, -16.8, -14.5, 14.5, 16.8, 19.5].forEach(px => {
          ctx.beginPath(); ctx.moveTo(px, 6.4); ctx.lineTo(px, 1.5); ctx.stroke();
        });
      }
    } else {
      // 城池地形背襯（依山 / 井田 / 護城水渠 / 蒼林 / 大漠沙丘）
      const rw = plinthR * 0.92;
      if (isHilly) {
        const mCol = snowAmt > 0.3 ? 'rgba(116, 122, 128, 0.44)' : 'rgba(88, 84, 74, 0.36)';
        ctx.fillStyle = mCol;
        ctx.strokeStyle = 'rgba(58, 52, 44, 0.42)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-rw * 0.95, 2.5); ctx.lineTo(-rw * 0.32, -16.5 - (n.level >= 3 ? 2.5 : 0)); ctx.lineTo(rw * 0.32, 2.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-rw * 0.05, 2.5); ctx.lineTo(rw * 0.48, -13.2 - (n.level >= 3 ? 2.0 : 0)); ctx.lineTo(rw * 1.02, 2.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (snowAmt > 0.2) {
          ctx.fillStyle = `rgba(246, 248, 250, ${Math.min(0.75, snowAmt * 0.8)})`;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.32, -16.5 - (n.level >= 3 ? 2.5 : 0));
          ctx.lineTo(-rw * 0.32 - 3.0, -11.5 - (n.level >= 3 ? 2.0 : 0));
          ctx.lineTo(-rw * 0.32 + 3.0, -11.5 - (n.level >= 3 ? 2.0 : 0));
          ctx.closePath(); ctx.fill();
        }
      } else if (bKey === 'basin') {
        // 沃野盆地：淡青藍護城水渠與青綠農畦
        ctx.strokeStyle = 'rgba(98, 146, 158, 0.44)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 3.2, plinthR * 0.92, plinthR * 0.54, 0, 0, Math.PI * 2);
        ctx.stroke();
        const padCol = autAmt > 0.35 ? 'rgba(184, 152, 82, 0.28)' : 'rgba(116, 152, 98, 0.28)';
        ctx.fillStyle = padCol;
        ctx.fillRect(-rw - 2.5, 1.5, 6.5, 4.0);
        ctx.fillRect(rw - 4.0, 0.5, 6.5, 4.0);
      } else if (bKey === 'jungle') {
        // 密林叢林：城後與兩側層疊水墨林冠
        drawInkJungleCanopy(0, -6.2, rw * 0.92, 7.8, n.id + 3);
        drawInkJungleCanopy(-rw * 0.82, 0.6, rw * 0.52, 6.4, n.id + 11);
        drawInkJungleCanopy(rw * 0.82, 0.8, rw * 0.52, 6.4, n.id + 19);
      } else if (bKey === 'desert') {
        // 荒漠戈壁：沙丘弧線與微型綠洲
        ctx.fillStyle = 'rgba(198, 162, 108, 0.34)';
        ctx.beginPath();
        ctx.moveTo(-rw * 1.08, 4.0);
        ctx.quadraticCurveTo(-rw * 0.45, -8.5, rw * 0.15, 2.0);
        ctx.quadraticCurveTo(rw * 0.62, -6.5, rw * 1.10, 4.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(94, 148, 148, 0.46)';
        ctx.beginPath(); ctx.ellipse(rw * 0.82, 5.2, 4.4, 2.1, -0.15, 0, Math.PI * 2); ctx.fill();
        drawMiniTree(rw * 0.96, 4.5, 2.4, false);
      } else {
        // 平原草原：淡色井田方格點綴
        const fCol = snowAmt > 0.35
          ? 'rgba(226, 230, 232, 0.34)'
          : (autAmt > 0.35 ? 'rgba(192, 154, 86, 0.26)' : 'rgba(148, 164, 104, 0.24)');
        ctx.fillStyle = fCol;
        ctx.strokeStyle = 'rgba(116, 102, 78, 0.22)';
        ctx.lineWidth = 0.55;
        [[-rw - 2.0, 1.2, 7.2, 4.4], [rw - 5.2, 1.8, 7.2, 4.2]].forEach(([fx, fy, fw, fh]) => {
          ctx.fillRect(fx, fy, fw, fh);
          ctx.strokeRect(fx, fy, fw, fh);
          ctx.beginPath();
          ctx.moveTo(fx + fw * 0.5, fy); ctx.lineTo(fx + fw * 0.5, fy + fh);
          ctx.stroke();
        });
      }
    }
    ctx.restore();

    if (n.isPass) {
      if (isBarbCity) {
        ctx.save();
        ctx.fillStyle = '#7a5a3a';
        ctx.strokeStyle = wallInk;
        ctx.lineWidth = 0.8;
        ctx.fillRect(-12.5, -0.5, 25, 7.0);
        ctx.strokeRect(-12.5, -0.5, 25, 7.0);
        ctx.fillStyle = '#62462b';
        ctx.fillRect(-11.5, -5.0, 3.2, 4.5); ctx.strokeRect(-11.5, -5.0, 3.2, 4.5);
        ctx.fillRect(8.3, -5.0, 3.2, 4.5); ctx.strokeRect(8.3, -5.0, 3.2, 4.5);
        ctx.restore();
        drawSimpleYurt(0, -0.5, 5.0, 6.2, true);
      } else {
        drawSimpleHall(-8.8, 3.2, -0.5, 5.4, 3.0, { recessed: true, subRoof: true });
        drawSimpleHall(8.8, 3.2, -0.5, 5.4, 3.0, { recessed: true, subRoof: true });
        drawSimpleHall(0, 5.2, -0.6, 4.6, 4.4, { ridgeGold: isCapital });
        drawSimpleWall(13.2, 6.5, 7.2);
      }
      const inBat = !!state.battles[n.id];
      const emberAlpha = inBat ? (0.76 + Math.sin(tSec * 9) * 0.22) : (0.34 + Math.sin(tSec * 3.0 + n.id) * 0.12);
      const emberR = inBat ? 3.2 : 1.8;
      ctx.save();
      [-8.8, 8.8].forEach(bx => {
        const bg = ctx.createRadialGradient(bx, -10.0, 0.3, bx, -10.0, emberR * 2.0);
        bg.addColorStop(0, `rgba(255, 198, 72, ${emberAlpha})`);
        bg.addColorStop(0.55, `rgba(224, 92, 36, ${emberAlpha * 0.65})`);
        bg.addColorStop(1, 'rgba(224, 92, 36, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, -10.0, emberR * 2.0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    } else if (isBarbCity) {
      ctx.save();
      ctx.strokeStyle = 'rgba(112, 82, 50, 0.65)';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([4.5, 2.5]);
      ctx.beginPath();
      ctx.ellipse(0, 4.4, plinthR - 3.2, (plinthR - 3.2) * 0.46, 0, Math.PI * 0.70, Math.PI * 2.30);
      ctx.stroke();
      ctx.restore();
      if (n.level === 1) {
        drawSimpleYurt(-5.8, 5.2, 3.6, 4.4, false);
        drawSimpleYurt(1.8, 4.6, 6.2, 7.8, true);
      } else if (n.level === 2) {
        drawSimpleYurt(-8.2, 4.8, 4.0, 5.0, false);
        drawSimpleYurt(8.2, 4.8, 4.0, 5.0, false);
        drawSimpleYurt(0, 4.2, 7.2, 9.2, true);
      } else {
        drawSimpleYurt(-10.2, 3.6, 3.8, 4.8, false);
        drawSimpleYurt(10.2, 3.6, 3.8, 4.8, false);
        drawSimpleYurt(-6.4, 6.4, 4.2, 5.2, false);
        drawSimpleYurt(6.4, 6.4, 4.2, 5.2, false);
        drawSimpleYurt(0, 3.8, 8.4, 10.6, true);
      }
    } else if (n.level === 1) {
      // Lv.1 小邑：四面夯土小方城 + 主殿與矮偏閣
      drawCityEnclosureBack(12.2, 6.5, 4.4, { depthY: 4.6, rearBastions: hasDefWall, bastionW: 2.4 });
      drawSimpleHall(-4.6, 3.5, 1.6, 3.8, 2.9, { recessed: true, subRoof: true });
      drawSimpleHall(2.2, 5.4, 1.6, 5.0, 4.0, { ridgeGold: isCapital });
      drawSimpleWall(12.2, 6.5, 4.4, { bastions: hasDefWall, bastionW: 2.6, bastionExtra: 1.5 });
    } else if (n.level === 2) {
      // Lv.2 大城：四面完整城郭與四角墩臺 + 山字形三段建築群
      drawCityEnclosureBack(14.8, 7.0, 5.6, { depthY: 5.8, rearBastions: true, bastionW: 2.8 });
      drawSimpleHall(-7.6, 3.8, 1.2, 5.0, 3.3, { recessed: true, subRoof: true });
      drawSimpleHall(7.6, 3.8, 1.2, 5.0, 3.3, { recessed: true, subRoof: true });
      drawSimpleHall(0, 6.6, 1.2, 6.2, 4.6, { plinth: 2.0, ridgeGold: isCapital });
      drawSimpleWall(14.8, 7.0, 5.6, { bastions: true, bastionW: 3.0, bastionExtra: 1.9 });
    } else {
      // Lv.3 名都／王都：雙重城郭（外郭＋厚石內城）+ 雙闕重檐大殿
      drawCityEnclosureBack(17.2, 7.4, 6.6, { depthY: 6.8, outerRing: true, rearBastions: true, bastionW: 3.4 });
      drawSimpleHall(-9.8, 4.0, 0.8, 6.2, 3.5, { recessed: true, subRoof: true });
      drawSimpleHall(9.8, 4.0, 0.8, 6.2, 3.5, { recessed: true, subRoof: true });
      drawSimpleHall(0, 7.8, 0.8, 6.8, 4.9, { plinth: 2.6, doubleEave: true, ridgeGold: isCapital || !!royalSeat });
      drawSimpleWall(17.2, 7.4, 6.6, { bastions: true, bastionW: 3.6, bastionExtra: 2.6 });
      drawSimpleRoof(-15.4, -1.8, 2.9, 2.1, false, roofSub);
      drawSimpleRoof(15.4, -1.8, 2.9, 2.1, false, roofSub);
    }

    // Subtle Riverside / Coastal Water-Edge Accent (臨河津渡 / 臨海棧橋前景點綴)
    if (n.isRiverside || n.isCoastal) {
      ctx.save();
      const wy = 9.0;
      ctx.strokeStyle = n.isCoastal ? 'rgba(72, 126, 152, 0.56)' : 'rgba(88, 138, 148, 0.52)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11.5, wy);
      ctx.quadraticCurveTo(-3.5, wy - 1.8, 3.5, wy + 0.6);
      ctx.quadraticCurveTo(8.5, wy + 1.8, 12.5, wy - 0.5);
      ctx.stroke();
      if (n.isCoastal) {
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-7.5, wy + 2.4);
        ctx.quadraticCurveTo(0, wy + 1.0, 8.5, wy + 2.6);
        ctx.stroke();
        // Miniature wooden jetty dock
        ctx.fillStyle = '#8b6844';
        ctx.fillRect(4.5, wy - 2.6, 5.2, 2.2);
      } else {
        // Miniature wooden ferry pier / arched stone bridge
        ctx.strokeStyle = '#7b5d3e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-3.8, wy - 0.2);
        ctx.quadraticCurveTo(0, wy - 3.6, 3.8, wy - 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Roof Golden Finial + Fluttering Standard (Jing double-pennant > Ji Xuan-Huang > Capital)
    if (hasSeatMarker && !n.isPass) {
      const peakY = n.level >= 3 ? -20.0 : (n.level === 2 ? -14.0 : -9.0);
      const wave = Math.sin(tSec * 3.6 + n.id) * 1.8;
      const mastH = royalSeat === 'jing' ? 17 : (royalSeat === 'ji' ? 13.5 : 14);
      ctx.save();
      ctx.fillStyle = royalSeat ? '#e6b83e' : '#d4a438';
      ctx.beginPath(); ctx.arc(0, peakY + 2, royalSeat === 'jing' ? 3.0 : 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a08'; ctx.lineWidth = 0.75; ctx.stroke();
      ctx.strokeStyle = '#5a3d10'; ctx.lineWidth = royalSeat === 'jing' ? 1.6 : 1.4;
      ctx.beginPath(); ctx.moveTo(0, peakY); ctx.lineTo(0, peakY - mastH); ctx.stroke();
      ctx.fillStyle = '#f2ca58';
      ctx.beginPath(); ctx.arc(0, peakY - mastH - 0.8, royalSeat === 'jing' ? 2.2 : 1.8, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = royalSeat ? '#8a5a18' : (isPlayerCapital ? '#b8382c' : pal.fill);
      ctx.beginPath();
      ctx.moveTo(0, peakY - mastH + 0.5);
      ctx.quadraticCurveTo(7, peakY - mastH + wave, royalSeat === 'jing' ? 15.5 : 13.5, peakY - mastH + 2.8 + wave * 0.8);
      ctx.lineTo(royalSeat === 'jing' ? 12.5 : 11, peakY - mastH + 5.8 + wave * 0.6);
      ctx.quadraticCurveTo(6, peakY - mastH + 7.0 + wave * 0.4, 0, peakY - mastH + 6.6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f7dc84'; ctx.lineWidth = 0.95; ctx.stroke();

      if (royalSeat === 'jing') {
        // Second lower golden streamer (雙旒王旗)
        ctx.fillStyle = '#c99326';
        ctx.beginPath();
        ctx.moveTo(0, peakY - mastH + 7.2);
        ctx.quadraticCurveTo(5.5, peakY - mastH + 7.6 - wave * 0.7, 12.5, peakY - mastH + 9.8 - wave * 0.6);
        ctx.lineTo(10, peakY - mastH + 11.8 - wave * 0.4);
        ctx.quadraticCurveTo(4.5, peakY - mastH + 11.2, 0, peakY - mastH + 10.6);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    if (n.task) {
      const pct = Math.min(1, n.task.elapsed / Math.max(1, n.task.duration));
      ctx.save();
      ctx.strokeStyle = 'rgba(154, 118, 50, 0.88)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, -25, 7, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct); ctx.stroke();
      ctx.restore();
    }

    if (state.cam.zoom >= 0.70 && !n.isPass && !state.battles[n.id]) {
      const sy = -18 - ((tSec * 8 + n.id * 7) % 15);
      const sAlpha = Math.max(0, 1 - Math.abs(sy + 25) / 9) * 0.28;
      ctx.fillStyle = `rgba(255, 253, 248, ${sAlpha})`;
      ctx.beginPath(); ctx.arc(Math.sin(tSec * 1.5 + n.id) * 2.5, sy, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    // Nameplate Pill
    const seatChar = royalSeat === 'jing' ? '京' : (royalSeat === 'ji' ? '畿' : (isCapital ? '都' : null));
    const label = LGZ.getDisplayName(n);
    ctx.font = `600 ${n.level >= 3 || hasSeatMarker ? 12.5 : 11.5}px "Noto Serif TC", serif`;
    const tw = ctx.measureText(label).width;
    const sealW = isMajor ? 16 : 0;
    const capTagW = seatChar ? 16 : 0;
    const lvlMeta = (!n.isPass && n.level >= 1 && n.level <= 3) ? LGZ.LEVEL_META[String(n.level)] : null;
    const canUp = n.ownerId === state.playerNationId && !n.task && lvlMeta && lvlMeta.upReq && (n.pop || 0) >= lvlMeta.upReq;
    const famW = n.isFamous ? 14 : 0;
    const upW = canUp ? 14 : 0;
    const autoW = (n.ownerId === state.playerNationId && n.autoGov) ? 14 : 0;
    const pw = tw + sealW + capTagW + famW + upW + autoW + 13, ph = 18.5, py = plinthR * 0.54 + 8;

    ctx.fillStyle = royalSeat ? 'rgba(255, 248, 224, 0.96)' : (isPlayerCapital ? 'rgba(255, 250, 236, 0.94)' : 'rgba(252, 250, 245, 0.84)');
    ctx.beginPath(); ctx.roundRect(-pw * 0.5, py, pw, ph, 5.5); ctx.fill();
    ctx.strokeStyle = royalSeat ? 'rgba(176, 128, 30, 0.95)' : (isCapital ? (isPlayerCapital ? 'rgba(196, 142, 42, 0.92)' : 'rgba(176, 138, 62, 0.65)') : 'rgba(255, 255, 255, 0.90)');
    ctx.lineWidth = (royalSeat || isPlayerCapital) ? 1.45 : 0.9; ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = pal.fill;
      ctx.beginPath(); ctx.roundRect(-pw * 0.5 + 2.5, py + 2.8, 13, 13, 3.2); ctx.fill();
      ctx.fillStyle = '#fffaf2';
      ctx.font = '700 9px "Noto Serif TC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(state.nations[n.ownerId].char, -pw * 0.5 + 9, py + 9.5);
    }

    ctx.fillStyle = royalSeat ? '#4d3008' : (isPlayerCapital ? '#5c2a0c' : '#1f1c18');
    ctx.font = `${hasSeatMarker ? '700' : '600'} ${n.level >= 3 || hasSeatMarker ? 12.5 : 11.5}px "Noto Serif TC", serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const textCenterX = (sealW - capTagW - famW - upW - autoW) * 0.5;
    ctx.fillText(label, textCenterX, py + ph * 0.5 + 0.5);

    if (seatChar) {
      const cxTag = pw * 0.5 - 15.5 - famW - upW - autoW;
      ctx.fillStyle = royalSeat === 'jing' ? '#8a5a18' : (royalSeat === 'ji' ? '#a67628' : (isPlayerCapital ? '#c28a24' : '#9a7a3a'));
      ctx.beginPath(); ctx.roundRect(cxTag, py + 2.8, 13, 13, 3.2); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.font = '700 8.5px "Noto Serif TC", serif';
      ctx.fillText(seatChar, cxTag + 6.5, py + 9.5);
    }
    if (famW > 0) {
      const fxTag = pw * 0.5 - 14 - upW - autoW;
      ctx.fillStyle = '#9c6e1c';
      ctx.beginPath(); ctx.roundRect(fxTag, py + 3.0, 12, 12.5, 3); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.font = '700 8.5px "Noto Serif TC", serif';
      ctx.fillText('名', fxTag + 6, py + 9.5);
    }
    if (canUp) {
      const uxTag = pw * 0.5 - 14 - autoW;
      ctx.fillStyle = '#2f7d5b';
      ctx.beginPath(); ctx.roundRect(uxTag, py + 3.0, 12, 12.5, 3); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8.5px "Noto Serif TC", serif';
      ctx.fillText('升', uxTag + 6, py + 9.5);
    }
    if (autoW > 0) {
      const axTag = pw * 0.5 - 14;
      ctx.fillStyle = '#347362';
      ctx.beginPath(); ctx.roundRect(axTag, py + 3.0, 12, 12.5, 3); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8.5px "Noto Serif TC", serif';
      ctx.fillText('代', axTag + 6, py + 9.5);
    }

    ctx.restore();
  }

  function drawWildGlyph(ctx, n, alpha, state) {
    ctx.save();
    ctx.translate(n.x, n.y);
    const stepsLeft = Math.max(1, Math.min(3, Math.abs(n.level || -1)));

    // Difficulty-tinted soft wash + Famous Ruin golden halo
    const tint = stepsLeft === 3
      ? `rgba(74, 86, 76, ${0.26 * alpha})`
      : (stepsLeft === 2 ? `rgba(116, 112, 84, ${0.24 * alpha})` : `rgba(182, 158, 110, ${0.24 * alpha})`);
    const g = ctx.createRadialGradient(0, 1, 2, 0, 1, 18);
    g.addColorStop(0, n.isFamousRuin ? `rgba(212, 168, 64, ${0.34 * alpha})` : tint);
    g.addColorStop(1, 'rgba(246, 241, 230, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 1, 18, 0, Math.PI * 2); ctx.fill();

    // Poetic ink landforms
    const inkStroke = `rgba(60, 52, 42, ${0.78 * alpha})`;
    ctx.strokeStyle = inkStroke;
    ctx.lineWidth = 1.15;
    if (n.wildBase === '密林') {
      [[-5.8, 1.5, 5.0], [5.8, 2.0, 4.6], [0, -1.2, 6.2]].forEach(([ox, oy, r]) => {
        ctx.strokeStyle = `rgba(76, 58, 40, ${0.72 * alpha})`;
        ctx.beginPath(); ctx.moveTo(ox, oy + 5.2); ctx.lineTo(ox, oy); ctx.stroke();
        ctx.fillStyle = `rgba(76, 98, 72, ${0.32 * alpha})`;
        ctx.strokeStyle = inkStroke;
        ctx.beginPath(); ctx.arc(ox, oy - 1.5, r, Math.PI * 0.9, Math.PI * 2.1); ctx.closePath();
        ctx.fill(); ctx.stroke();
      });
    } else if (n.wildBase === '河灘') {
      ctx.fillStyle = `rgba(188, 170, 132, ${0.36 * alpha})`;
      ctx.beginPath(); ctx.ellipse(0, 2.2, 10.5, 4.0, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(72, 106, 122, ${0.74 * alpha})`;
      [-3.2, 1.6, 5.8].forEach(oy => {
        ctx.beginPath(); ctx.moveTo(-8.5, oy); ctx.quadraticCurveTo(-3.5, oy - 2.2, 0, oy); ctx.quadraticCurveTo(3.5, oy + 2.2, 8.5, oy); ctx.stroke();
      });
      ctx.strokeStyle = inkStroke;
      [-7.5, 7.2].forEach(ox => {
        ctx.beginPath(); ctx.moveTo(ox, 2); ctx.lineTo(ox - 1.2, -4.5); ctx.moveTo(ox, 2); ctx.lineTo(ox + 1.4, -3.5); ctx.stroke();
      });
    } else if (n.wildBase === '山谷') {
      ctx.fillStyle = `rgba(92, 98, 92, ${0.26 * alpha})`;
      ctx.beginPath(); ctx.moveTo(-10.5, 5.5); ctx.lineTo(-4.2, -6.8); ctx.lineTo(0.2, 1.8); ctx.lineTo(4.8, -7.8); ctx.lineTo(10.5, 5.5); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = `rgba(248, 244, 234, ${0.76 * alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-5.5, 3.0); ctx.quadraticCurveTo(0, 1.2, 5.5, 3.0); ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(154, 138, 102, ${0.24 * alpha})`;
      ctx.beginPath(); ctx.moveTo(-10, 5.2); ctx.quadraticCurveTo(0, -1.5, 10, 5.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = inkStroke;
      [-5.5, 0, 5.5].forEach(ox => {
        ctx.beginPath(); ctx.moveTo(ox, 4.5); ctx.lineTo(ox - 2.0, -4.2); ctx.moveTo(ox, 4.5); ctx.lineTo(ox + 2.4, -2.8); ctx.stroke();
      });
    }

    // Ancient Famous Ruin weathered platform + broken pillar
    if (n.isFamousRuin) {
      ctx.save();
      ctx.fillStyle = `rgba(164, 132, 68, ${0.65 * alpha})`;
      ctx.strokeStyle = `rgba(112, 82, 24, ${0.88 * alpha})`;
      ctx.lineWidth = 1.0;
      ctx.fillRect(-5.5, 2.5, 11, 2.8);
      ctx.strokeRect(-5.5, 2.5, 11, 2.8);
      ctx.beginPath();
      ctx.moveTo(-2.6, 2.5); ctx.lineTo(-2.6, -5.2); ctx.lineTo(-0.4, -3.6); ctx.lineTo(-0.4, 2.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1.6, 2.5); ctx.lineTo(1.6, -2.2); ctx.lineTo(3.4, -1.2); ctx.lineTo(3.4, 2.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Active reclamation expedition tents + faction pennant + progress ring
    if (n.task && n.task.kind === 'reclaim') {
      const nat = state && state.nations ? state.nations[n.task.byNationId] : null;
      const fCol = nat ? nat.color.fill : '#9a7632';
      ctx.save();
      ctx.fillStyle = `rgba(248, 240, 222, ${0.94 * alpha})`;
      ctx.strokeStyle = `rgba(74, 58, 38, ${0.86 * alpha})`;
      ctx.lineWidth = 1.0;
      // Twin expedition tents
      [[-5.2, 5.2, 4.2], [4.6, 5.8, 3.6]].forEach(([tx, ty, tw]) => {
        ctx.beginPath(); ctx.moveTo(tx - tw, ty); ctx.lineTo(tx, ty - tw * 1.15); ctx.lineTo(tx + tw, ty); ctx.closePath();
        ctx.fill(); ctx.stroke();
      });
      // Faction pennant
      ctx.beginPath(); ctx.moveTo(0, 3.5); ctx.lineTo(0, -8.5); ctx.stroke();
      ctx.fillStyle = fCol;
      ctx.beginPath(); ctx.moveTo(0, -8.5); ctx.lineTo(6.2, -6.5); ctx.lineTo(0, -4.5); ctx.closePath(); ctx.fill();
      // Progress ring
      const pct = Math.min(1, n.task.elapsed / Math.max(1, n.task.duration));
      ctx.strokeStyle = 'rgba(154, 118, 50, 0.25)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, -14.5, 5.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = fCol; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, -14.5, 5.5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct); ctx.stroke();
      ctx.restore();
    }

    // Difficulty ink dots (1/2/3 steps remaining)
    ctx.fillStyle = `rgba(74, 62, 46, ${0.62 * alpha})`;
    const dotGap = 4.2;
    const startX = -((stepsLeft - 1) * dotGap) * 0.5;
    for (let i = 0; i < stepsLeft; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * dotGap, 9.6, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }


  function getFactionColor(state, nationId) {
    if (nationId >= 0 && state.nations[nationId]) return state.nations[nationId].color;
    return LGZ.MINOR_PALETTE;
  }

  function getFactionChar(state, nationId) {
    if (nationId >= 0 && state.nations[nationId]) return state.nations[nationId].char;
    return '邑';
  }

  // 1) City Garrison Emblem (Anchored cleanly at city shoulder — never covers buildings!)
  // Supports single legion shield OR multi-legion composite layered formation badge
  function drawCityGarrisonEmblem(ctx, state, n, legions, tSec, isBattleDefender) {
    const first = legions[0];
    const col = getFactionColor(state, first.nationId);
    const ch = getFactionChar(state, first.nationId);
    const count = legions.length;
    const totalT = legions.reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const selIds = state.selectedLegionIds || [];
    const anySel = legions.some(l => selIds.includes(l.id));
    const anyMob = legions.some(l => l.mobilizeRem > 0);
    const anyScout = legions.some(l => (l.stationDays || 0) >= 30 && !l.exiled && l.mobilizeRem <= 0);
    const x = n.x - 32, y = n.y + 12;

    ctx.save();
    ctx.translate(x, y);

    if (isBattleDefender) {
      const dp = 0.55 + Math.sin(tSec * 4.8) * 0.25;
      ctx.strokeStyle = `rgba(184, 134, 42, ${dp.toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(-1, 0, 14.2, 0, Math.PI * 2); ctx.stroke();
    } else if (anyScout) {
      ctx.save();
      ctx.strokeStyle = 'rgba(47, 125, 91, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3.5, 3]);
      ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (anySel) {
      const pr = 16 + Math.sin(tSec * 5.2) * 2.2;
      ctx.strokeStyle = 'rgba(184, 60, 48, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
    }

    // Soft drop shadow
    ctx.fillStyle = 'rgba(42, 34, 24, 0.22)';
    ctx.beginPath(); ctx.ellipse(1, 10, count > 1 ? 13 : 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();

    // Composite Back Shield Layer when 2+ Legions garrison together
    if (count > 1) {
      ctx.fillStyle = col.stroke;
      ctx.beginPath();
      ctx.moveTo(-6, -11); ctx.lineTo(11, -11); ctx.lineTo(12, 1); ctx.lineTo(2.5, 9); ctx.lineTo(-6, 1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.8; ctx.stroke();
    }

    // Front Geometric Shield
    ctx.fillStyle = col.fill;
    ctx.beginPath();
    ctx.moveTo(-9, -9); ctx.lineTo(7, -9); ctx.lineTo(8, 2); ctx.lineTo(-1, 10); ctx.lineTo(-10, 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = anySel ? '#fff5dc' : (isBattleDefender ? '#f3d285' : col.stroke);
    ctx.lineWidth = (anySel || isBattleDefender) ? 1.5 : 1.0; ctx.stroke();

    // Inner Spear-Chevron Crest
    ctx.strokeStyle = 'rgba(255, 250, 242, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-5, 1); ctx.lineTo(-1, -4); ctx.lineTo(3, 1); ctx.stroke();

    // Nation char or count pip
    ctx.fillStyle = '#fffaf2';
    ctx.font = '700 8px "Noto Serif TC", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, -1, 3);

    // Active defender badge (守)
    if (isBattleDefender) {
      ctx.fillStyle = '#8a6116';
      ctx.beginPath(); ctx.roundRect(-17, -14, 13, 11, 4); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#fffaf2';
      ctx.font = '700 8px "Noto Serif TC", serif';
      ctx.fillText('守', -10.5, -8.5);
    }

    // Multi-legion count badge (2軍, 3軍)
    if (count > 1) {
      ctx.fillStyle = '#1f1c18';
      ctx.beginPath(); ctx.roundRect(5, -14, 19, 11, 5); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#fffaf2';
      ctx.font = '700 8px "Noto Serif TC", serif';
      ctx.fillText(`${count}軍`, 14.5, -8.5);
    }

    // Compact strength pill below shield
    const txt = anyMob ? '整訓' : (totalT >= 1000 ? (totalT / 1000).toFixed(1) + 'k' : `${totalT}`);
    ctx.font = '700 8.5px monospace';
    const tw = Math.max(22, ctx.measureText(txt).width + 6);
    ctx.fillStyle = 'rgba(252, 250, 245, 0.92)';
    ctx.beginPath(); ctx.roundRect(-tw * 0.5 - 1, 11, tw, 11, 3); ctx.fill();
    ctx.strokeStyle = isBattleDefender ? 'rgba(181, 128, 36, 0.72)' : 'rgba(68, 56, 42, 0.32)'; ctx.lineWidth = isBattleDefender ? 1.0 : 0.7; ctx.stroke();
    ctx.fillStyle = '#1f1c18';
    ctx.fillText(txt, -1, 16.6);

    ctx.restore();
    state.hitTargets.garrisonBadges.push({ nodeId: n.id, legionIds: legions.map(l => l.id), x, y, r: 20 });
  }

  // 2) Wilderness Encampment / Siege Assault Camp (攻城圍營 vs 友軍紮營)
  function drawWildernessCamp(ctx, state, n, legions, tSec, campIdx, isSiegeAttacker, isBattleDefender) {
    const first = legions[0];
    const col = getFactionColor(state, first.nationId);
    const count = legions.length;
    const totalT = legions.reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const selIds = state.selectedLegionIds || [];
    const anySel = legions.some(l => selIds.includes(l.id));
    const anyScout = legions.some(l => (l.stationDays || 0) >= 30 && !l.exiled && l.mobilizeRem <= 0);
    const isReclaiming = n.task && n.task.kind === 'reclaim' && n.task.byNationId === first.nationId;
    const offsets = [[29, 8], [23, -17], [-23, -17], [0, 27], [-29, 8]];
    const off = offsets[(campIdx || 0) % offsets.length];
    const x = n.x + off[0], y = n.y + off[1];

    // Siege Assault Vector: crimson siege-pressure arc + animated assault chevrons aimed at the city
    if (isSiegeAttacker) {
      const dx = n.x - x, dy = n.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      const angToCity = Math.atan2(dy, dx);
      const angFromCity = angToCity + Math.PI;
      const pulse = 0.62 + Math.sin(tSec * 5.6) * 0.28;
      ctx.save();
      // Crimson siege arc hugging the assaulted side of the city
      ctx.strokeStyle = `rgba(176, 48, 38, ${(0.72 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 2.5]);
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.level > 0 ? 22 : 16, angFromCity - 0.68, angFromCity + 0.68);
      ctx.stroke();
      ctx.setLineDash([]);
      // Animated crimson assault chevrons marching from camp into city
      const ux = dx / dist, uy = dy / dist;
      for (let k = 0; k < 2; k++) {
        const phase = (tSec * 1.35 + k * 0.5) % 1;
        const tDist = 9 + phase * Math.max(8, dist - 18);
        const cx = x + ux * tDist, cy = y + uy * tDist;
        const cAlpha = Math.sin(phase * Math.PI) * 0.92;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angToCity);
        ctx.strokeStyle = `rgba(176, 42, 32, ${cAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-3.5, -3.5); ctx.lineTo(1.5, 0); ctx.lineTo(-3.5, 3.5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);

    if (anyScout && !isSiegeAttacker) {
      ctx.save();
      ctx.strokeStyle = 'rgba(47, 125, 91, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3.5, 3]);
      ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (anySel) {
      const pr = 17 + Math.sin(tSec * 5.2) * 2.2;
      ctx.strokeStyle = 'rgba(184, 60, 48, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
    }

    // Reclamation progress ring around camp
    if (isReclaiming) {
      const pct = Math.min(1, n.task.elapsed / Math.max(1, n.task.duration));
      ctx.strokeStyle = 'rgba(181, 128, 36, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    // Palisade ground ellipse (cinnabar assault ring when besieging, bronze-gold when defending, warm earth when peacefully encamped)
    ctx.fillStyle = isSiegeAttacker ? 'rgba(176, 48, 38, 0.24)' : (isBattleDefender ? 'rgba(176, 132, 46, 0.24)' : 'rgba(116, 92, 62, 0.24)');
    ctx.beginPath(); ctx.ellipse(0, 5, 13.5, 6.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isSiegeAttacker ? 'rgba(168, 44, 34, 0.82)' : (isBattleDefender ? 'rgba(166, 122, 40, 0.82)' : 'rgba(92, 72, 48, 0.55)');
    ctx.lineWidth = (isSiegeAttacker || isBattleDefender) ? 1.35 : 1.0;
    ctx.setLineDash(isSiegeAttacker ? [3, 1.8] : (isBattleDefender ? [] : [2.5, 2])); ctx.stroke(); ctx.setLineDash([]);

    // Command Tent (大帳)
    ctx.fillStyle = isSiegeAttacker ? '#fdf4ee' : '#f5efe2';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = isSiegeAttacker ? '#8c231a' : (isBattleDefender ? '#8e6820' : col.stroke); ctx.lineWidth = (isSiegeAttacker || isBattleDefender) ? 1.2 : 1.0; ctx.stroke();

    // Tent colored roof accent & entrance
    ctx.fillStyle = col.fill;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, -1); ctx.lineTo(-6, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3b3024';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2.5, 4); ctx.lineTo(-2.5, 4); ctx.closePath(); ctx.fill();

    // Pennant on tent peak (waves briskly during siege)
    const wave = isSiegeAttacker ? Math.sin(tSec * 9.5 + campIdx) * 1.4 : 0;
    ctx.strokeStyle = '#362c22'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -18); ctx.stroke();
    ctx.fillStyle = col.fill;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(9.5, -15.5 + wave); ctx.lineTo(0, -13); ctx.closePath(); ctx.fill();

    // Siege attacker crimson seal badge (攻) or wilderness/ally defender seal badge (守)
    if (isSiegeAttacker || isBattleDefender) {
      ctx.fillStyle = isSiegeAttacker ? '#a83226' : '#8c6926';
      ctx.beginPath(); ctx.roundRect(-16, -16, 13, 11, 4); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#fffaf2'; ctx.font = '700 8px "Noto Serif TC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(isSiegeAttacker ? '攻' : '守', -9.5, -10.5);
    }

    if (count > 1) {
      ctx.fillStyle = '#1f1c18';
      ctx.beginPath(); ctx.roundRect(6, -16, 19, 11, 5); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = '#fffaf2'; ctx.font = '700 8px "Noto Serif TC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${count}軍`, 15.5, -10.5);
    }

    const txt = totalT >= 1000 ? (totalT / 1000).toFixed(1) + 'k' : `${totalT}`;
    ctx.font = '700 8.5px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.max(22, ctx.measureText(txt).width + 6);
    ctx.fillStyle = isSiegeAttacker ? 'rgba(255, 246, 244, 0.95)' : 'rgba(252, 250, 245, 0.92)';
    ctx.beginPath(); ctx.roundRect(-tw * 0.5, 8, tw, 11, 3); ctx.fill();
    ctx.strokeStyle = isSiegeAttacker ? 'rgba(168, 56, 46, 0.78)' : 'rgba(68, 56, 42, 0.32)';
    ctx.lineWidth = isSiegeAttacker ? 1.0 : 0.7; ctx.stroke();
    ctx.fillStyle = isSiegeAttacker ? '#8c231a' : '#1f1c18';
    ctx.fillText(txt, 0, 13.6);

    ctx.restore();
    state.hitTargets.wildCamps.push({ nodeId: n.id, legionIds: legions.map(l => l.id), x, y, r: 20 });
  }

  const portraitImgCache = new Map();
  function getGeneralPortraitImg(gen, colorHex, roleOverride) {
    if (!gen || !LGZ.Portraits || typeof Image === 'undefined') return null;
    const role = roleOverride || (gen.role === 'monarch' ? 'monarch' : (gen.role === 'governor' ? 'governor' : 'general'));
    const hKey = (gen.hobby && gen.hobby.id) ? gen.hobby.id : 'none';
    const gKey = gen.gender || 'M';
    const eKey = gen.easterEgg || '';
    const rKey = gen.rankIdx || 0;
    const oldKey = (gen.age || 0) >= 58 ? '2' : ((gen.age || 0) >= 45 ? '1' : '0');
    const key = `${gen.id}_${gen.seed}_${role}_${hKey}_${gKey}_${eKey}_${rKey}_${oldKey}_${colorHex}`;
    let entry = portraitImgCache.get(key);
    if (!entry) {
      const svg = LGZ.Portraits.renderTalentSvg
        ? LGZ.Portraits.renderTalentSvg(gen, colorHex, 44, role)
        : LGZ.Portraits.renderSvg(gen.seed, role, colorHex, 44, gen.culture, gen.hobby, gen.rankIdx, (gen.age || 0) >= 58, { gender: gen.gender, easterEgg: gen.easterEgg, age: gen.age });
      const img = new Image();
      entry = { img, loaded: false };
      img.onload = () => { entry.loaded = true; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      portraitImgCache.set(key, entry);
      if (portraitImgCache.size > 120) {
        const firstKey = portraitImgCache.keys().next().value;
        portraitImgCache.delete(firstKey);
      }
    }
    return entry.loaded ? entry.img : null;
  }

  // 3) Marching Legion Formation (Directional Vanguard Wedge + Scheme A General Medallion & Side Pennant)
  function drawMarchingFormation(ctx, state, l, x, y, angle, isSea, tSec) {
    const col = getFactionColor(state, l.nationId);
    const ch = getFactionChar(state, l.nationId);
    const troops = LGZ.Military.totalTroops(l.troops);
    const grainPct = Math.max(0, Math.min(1, l.grain / Math.max(1, l.maxGrain)));
    const isSel = (state.selectedLegionIds || []).includes(l.id);
    const gen = LGZ.Talents ? LGZ.Talents.getLegionGeneral(state, l) : null;
    const showPortrait = !!(gen && (state.cam.zoom >= 0.85 || isSel));
    const genImg = showPortrait ? getGeneralPortraitImg(gen, col.fill) : null;

    ctx.save();
    if (l.exiled) ctx.globalAlpha = 0.56;
    ctx.translate(x, y);

    if (isSel) {
      const pr = (genImg ? 21 : 18) + Math.sin(tSec * 5.2) * 2.2;
      ctx.strokeStyle = 'rgba(184, 60, 48, 0.9)';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
    }

    // Directional Formation Wedge / Naval Hull
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = isSea ? 'rgba(255,255,255,0.65)' : 'rgba(62, 48, 34, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-14, -5); ctx.lineTo(-9, 0); ctx.lineTo(-14, 5);
    ctx.moveTo(-19, -4); ctx.lineTo(-15, 0); ctx.lineTo(-19, 4);
    ctx.stroke();

    ctx.fillStyle = col.fill;
    ctx.beginPath();
    if (isSea) {
      ctx.moveTo(12, 0); ctx.lineTo(-5, -6); ctx.lineTo(-9, 0); ctx.lineTo(-5, 6);
    } else {
      ctx.moveTo(11, 0); ctx.lineTo(-6, -7); ctx.lineTo(-2, 0); ctx.lineTo(-6, 7);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = isSel ? '#fff8e6' : col.stroke;
    ctx.lineWidth = isSel ? 1.4 : 1.0; ctx.stroke();
    ctx.restore();

    if (genImg) {
      const my = -15;
      const mr = 10.5;
      ctx.save();
      ctx.beginPath(); ctx.arc(0, my, mr, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#f6f0e4';
      ctx.fillRect(-mr, my - mr, mr * 2, mr * 2);
      ctx.drawImage(genImg, -mr, my - mr, mr * 2, mr * 2);
      ctx.restore();

      ctx.strokeStyle = col.fill; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, my, mr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isSel ? '#fff8dc' : '#f2d072'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(0, my, mr + 1.1, 0, Math.PI * 2); ctx.stroke();

      // Nation Character Seal Badge cleanly perched on top-right rim (no stray arrow)
      const bx = mr - 0.5, bySeal = my - mr + 1.5, br = 5.6;
      ctx.fillStyle = col.fill;
      ctx.beginPath(); ctx.arc(bx, bySeal, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 1.0; ctx.stroke();
      ctx.fillStyle = '#fffaf2'; ctx.font = '700 7.5px "Noto Serif TC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ch, bx, bySeal + 0.4);
    } else {
      ctx.strokeStyle = '#362c22'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(-2, -19); ctx.stroke();
      ctx.fillStyle = col.fill;
      ctx.beginPath(); ctx.moveTo(-2, -19); ctx.lineTo(12, -15.5); ctx.lineTo(9, -10.5); ctx.lineTo(-2, -9.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col.stroke; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = '#fffaf2'; ctx.font = '700 7.5px "Noto Serif TC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ch, 3.5, -14);
    }

    const txt = l.exiled ? '潰歸' : (troops >= 1000 ? (troops / 1000).toFixed(1) + 'k' : `${troops}`);
    ctx.font = '700 8.5px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.max(24, ctx.measureText(txt).width + 7);
    ctx.fillStyle = 'rgba(252, 250, 245, 0.94)';
    ctx.beginPath(); ctx.roundRect(-tw * 0.5, 9, tw, 12, 3.5); ctx.fill();
    ctx.strokeStyle = l.retreating ? '#b83c30' : 'rgba(68, 56, 42, 0.35)';
    ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#1f1c18';
    ctx.fillText(txt, 0, 15.2);

    ctx.fillStyle = 'rgba(80, 68, 52, 0.22)';
    ctx.fillRect(-tw * 0.5 + 2, 22, tw - 4, 2.2);
    ctx.fillStyle = grainPct < 0.25 ? '#b83c30' : '#c2943a';
    ctx.fillRect(-tw * 0.5 + 2, 22, (tw - 4) * grainPct, 2.2);

    ctx.restore();
    state.hitTargets.marchingLegions.push({ legionId: l.id, x, y, r: genImg ? 20 : 18 });
  }

  // Draw Active Battle VFX & Clickable Campaign Clash Badge
  function drawBattleIndicator(ctx, state, n, b, tSec) {
    ctx.save();
    ctx.translate(n.x, n.y);

    const pulse = 0.75 + Math.sin(tSec * 4.2) * 0.25;
    const rad = 34 + pulse * 6;
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, rad);
    g.addColorStop(0, 'rgba(184, 60, 48, 0.26)');
    g.addColorStop(1, 'rgba(184, 60, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();

    if (b.fxTimer > 0) {
      ctx.strokeStyle = `rgba(92, 68, 42, ${Math.min(0.65, b.fxTimer * 0.5)})`;
      ctx.lineWidth = 1.0;
      for (let i = 0; i < 3; i++) {
        const ox = (i - 1) * 14;
        ctx.beginPath();
        ctx.moveTo(ox - 16, 12);
        ctx.quadraticCurveTo(ox, -20 - i * 4, ox + 16, 8);
        ctx.stroke();
      }
      if (b.fxSiegeHit) {
        ctx.strokeStyle = `rgba(184, 60, 48, ${Math.min(0.8, b.fxTimer * 0.6)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, 26 * (1.8 - b.fxTimer), 0, Math.PI * 2); ctx.stroke();
      }
    }

    const atkLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === n.id && l.targetNodeId === null);
    const defLegs = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === n.id && l.targetNodeId === null);
    const atkSum = atkLegs.reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const defSum = defLegs.reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0) + Math.max(0, Math.round(b.garrisonHp || 0));
    const tot = Math.max(1, atkSum + defSum);
    const atkPct = atkSum / tot;

    const lbl = `第${b.rounds + 1}陣 · ${b.phaseText || '交鋒'}`;
    ctx.font = '700 9px "Noto Serif TC", serif';
    const tw = ctx.measureText(lbl).width;
    const bw = Math.max(66, Math.ceil(tw) + 12), bh = 6, by = -38;
    ctx.fillStyle = 'rgba(252, 250, 245, 0.95)';
    ctx.beginPath(); ctx.roundRect(-bw * 0.5 - 5, by - 16, bw + 10, bh + 20, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(168, 56, 46, 0.55)'; ctx.lineWidth = 1.0; ctx.stroke();

    const atkCol = getFactionColor(state, b.atkId).fill;
    const defCol = getFactionColor(state, b.defId).fill;
    ctx.fillStyle = atkCol; ctx.fillRect(-bw * 0.5, by, bw * atkPct, bh);
    ctx.fillStyle = defCol; ctx.fillRect(-bw * 0.5 + bw * atkPct, by, bw * (1 - atkPct), bh);

    ctx.fillStyle = '#8f261d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(lbl, 0, by - 8);

    // Flanking Commander / Governor Medallions (Left = Attacker, Right = Defender)
    if (state.cam && state.cam.zoom >= 0.55) {
      const pickLeadGen = (legs) => {
        if (!LGZ.Talents) return null;
        let best = null, bestT = -1;
        for (const l of legs) {
          const g = LGZ.Talents.getLegionGeneral(state, l);
          if (g) {
            const tr = LGZ.Military.totalTroops(l.troops);
            if (tr > bestT) { bestT = tr; best = g; }
          }
        }
        return best;
      };
      const atkGen = pickLeadGen(atkLegs);
      const defGen = pickLeadGen(defLegs);
      const defGov = (!defGen && LGZ.Talents && n.level > 0 && n.ownerId === b.defId) ? LGZ.Talents.getCityGovernor(state, n.id) : null;
      const medR = 12;
      const medY = by - 5;
      const drawMedallion = (mx, colHex, talent, role, extraCount, isGovOnly, isCityWallOnly, fallbackChar) => {
        ctx.save();
        ctx.translate(mx, medY);
        ctx.fillStyle = '#f6f1e6';
        ctx.beginPath(); ctx.arc(0, 0, medR, 0, Math.PI * 2); ctx.fill();
        const img = talent ? getGeneralPortraitImg(talent, colHex, role) : null;
        if (img) {
          ctx.save();
          ctx.beginPath(); ctx.arc(0, 0, medR - 1, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(img, -(medR - 1), -(medR - 1), (medR - 1) * 2, (medR - 1) * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = isCityWallOnly ? '#736757' : colHex;
          ctx.beginPath(); ctx.arc(0, 0, medR - 1, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fffaf0';
          ctx.font = '700 10px "Noto Serif TC", serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(isCityWallOnly ? '城' : (fallbackChar || '軍'), 0, 0.5);
        }
        ctx.strokeStyle = isGovOnly ? '#b58024' : colHex;
        ctx.lineWidth = isGovOnly ? 2.0 : 1.7;
        ctx.beginPath(); ctx.arc(0, 0, medR, 0, Math.PI * 2); ctx.stroke();
        if (extraCount > 0) {
          const bx = medR - 1, by2 = medR - 2;
          ctx.fillStyle = '#2d261e';
          ctx.beginPath(); ctx.roundRect(bx - 8, by2 - 5, 14, 10, 4); ctx.fill();
          ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.fillStyle = '#fff8e6';
          ctx.font = '700 7.5px monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`+${extraCount}`, bx - 1, by2 + 0.5);
        } else if (isGovOnly) {
          const bx = medR - 1, by2 = medR - 2;
          ctx.fillStyle = '#b58024';
          ctx.beginPath(); ctx.arc(bx - 1, by2, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.fillStyle = '#fff8e6';
          ctx.font = '700 7px "Noto Serif TC", serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('守', bx - 1, by2 + 0.4);
        }
        ctx.restore();
      };

      const leftX = -bw * 0.5 - 15;
      const rightX = bw * 0.5 + 15;
      drawMedallion(leftX, atkCol, atkGen, atkGen && atkGen.role === 'monarch' ? 'monarch' : 'general', Math.max(0, atkLegs.length - 1), false, false, getFactionChar(state, b.atkId));
      const defLead = defGen || defGov;
      const isGovOnly = !defGen && !!defGov;
      const isCityWallOnly = !defGen && !defGov && defLegs.length === 0 && n.level > 0;
      drawMedallion(rightX, defCol, defLead, isGovOnly ? 'governor' : (defLead && defLead.role === 'monarch' ? 'monarch' : 'general'), Math.max(0, defLegs.length - 1), isGovOnly, isCityWallOnly, getFactionChar(state, b.defId));
    }

    ctx.restore();
    state.hitTargets.battleBadges.push({ nodeId: n.id, x: n.x, y: n.y + by - 4, r: Math.max(32, bw * 0.5 + 18) });
  }

  function drawPolylinePath(ctx, state, nodeSeq, strokeStyle, lineWidth, dash) {
    if (!nodeSeq || nodeSeq.length < 2) return;
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash);
    for (let i = 0; i < nodeSeq.length - 1; i++) {
      const a = nodeSeq[i], b = nodeSeq[i + 1];
      const e = state.edges.find(ed => (ed.a === a && ed.b === b) || (ed.b === a && ed.a === b));
      if (!e || !e.pts || e.pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(e.pts[0].x, e.pts[0].y);
      for (let k = 1; k < e.pts.length; k++) ctx.lineTo(e.pts[k].x, e.pts[k].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function parseHexRGB(hex) {
    const h = (hex || '#7d7466').replace('#', '');
    if (h.length !== 6) return [125, 116, 102];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function ensureFactionOverlay(state, visMap) {
    const W = state.worldW, H = state.worldH;
    const sig = state.nodes.map(n => `${n.ownerId}:${n.level > 0 ? 1 : 0}:${visMap[n.id] === 'shroud' ? 0 : 1}`).join('|');
    if (state.factionOverlay && state.factionOverlaySig === sig) return state.factionOverlay;

    const scale = 8;
    const gw = Math.ceil(W / scale), gh = Math.ceil(H / scale);
    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = gw; gridCanvas.height = gh;
    const gctx = gridCanvas.getContext('2d');
    if (!gctx || !gctx.createImageData) return null;

    const hGrid = state.heightGrid, sGw = state.gridW, sGh = state.gridH, sSc = state.gridScale;
    const sampleElev = (wx, wy) => {
      if (!hGrid || !sGw || !sSc) return 0.45;
      const hx = Math.max(0, Math.min(sGw - 1, Math.floor(wx / sSc)));
      const hy = Math.max(0, Math.min(sGh - 1, Math.floor(wy / sSc)));
      return hGrid[hy * sGw + hx];
    };

    const seeds = [];
    for (const n of state.nodes) {
      if (n.level <= 0 || n.ownerId === -1 || visMap[n.id] === 'shroud') continue;
      const rgb = n.ownerId >= 0 && state.nations[n.ownerId] ? parseHexRGB(state.nations[n.ownerId].color.fill) : [126, 134, 138];
      seeds.push({
        id: n.id, x: n.x, y: n.y, ownerId: n.ownerId, rgb,
        elev: sampleElev(n.x, n.y),
        maxR: n.level >= 3 ? 285 : (n.level === 2 ? 250 : 215)
      });
    }

    const totalCells = gw * gh;
    const ownerGrid = new Int16Array(totalCells).fill(-99);
    const alphaGrid = new Float32Array(totalCells);

    // 2-octave smooth domain warping + subtle terrain ridge resistance for organic ink-wash borders
    for (let gy = 0; gy < gh; gy++) {
      const wy = (gy + 0.5) * scale;
      for (let gx = 0; gx < gw; gx++) {
        const wx = (gx + 0.5) * scale;
        const elev = sampleElev(wx, wy);
        if (hGrid && elev < T.seaLevel) continue;

        const warpX = Math.sin(wy * 0.011 + wx * 0.004) * 15 + Math.cos(wy * 0.026 - wx * 0.019) * 7;
        const warpY = Math.cos(wx * 0.011 - wy * 0.004) * 15 + Math.sin(wx * 0.025 + wy * 0.018) * 7;
        const qx = wx + warpX;
        const qy = wy + warpY;

        let bestCost = Infinity, bestRawD = Infinity, bestSeed = null;
        for (const s of seeds) {
          const dx = qx - s.x, dy = qy - s.y;
          const d = Math.hypot(dx, dy);
          if (d >= s.maxR) continue;
          const elevDiff = Math.abs(elev - s.elev);
          const ridgePenalty = elevDiff * 82 + (elev > 0.62 ? (elev - 0.62) * 55 : 0);
          const cost = d + ridgePenalty;
          if (cost < bestCost) { bestCost = cost; bestRawD = d; bestSeed = s; }
        }
        if (bestSeed) {
          const idx = gy * gw + gx;
          ownerGrid[idx] = bestSeed.ownerId;
          const edgeFade = 1 - Math.max(0, (bestRawD - bestSeed.maxR * 0.66) / (bestSeed.maxR * 0.34));
          alphaGrid[idx] = (bestSeed.ownerId === -2 ? 0.22 : 0.34) * Math.max(0.25, Math.min(1, edgeFade));
        }
      }
    }

    // Compute Manhattan distance-to-border (for watercolor inner glow & Pole of Inaccessibility)
    const distGrid = new Uint16Array(totalCells);
    const INF_D = 60000;
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const idx = gy * gw + gx;
        const oid = ownerGrid[idx];
        if (oid === -99) continue;
        const touchEdge = gx === 0 || gx === gw - 1 || gy === 0 || gy === gh - 1
          || ownerGrid[idx - 1] !== oid || ownerGrid[idx + 1] !== oid
          || ownerGrid[idx - gw] !== oid || ownerGrid[idx + gw] !== oid;
        if (touchEdge) {
          distGrid[idx] = 1;
        } else {
          const up = distGrid[idx - gw] || INF_D;
          const lt = distGrid[idx - 1] || INF_D;
          distGrid[idx] = Math.min(INF_D, Math.min(up, lt) + 1);
        }
      }
    }
    for (let gy = gh - 1; gy >= 0; gy--) {
      for (let gx = gw - 1; gx >= 0; gx--) {
        const idx = gy * gw + gx;
        if (ownerGrid[idx] === -99 || distGrid[idx] <= 1) continue;
        const dn = gy < gh - 1 ? (distGrid[idx + gw] || INF_D) : 0;
        const rt = gx < gw - 1 ? (distGrid[idx + 1] || INF_D) : 0;
        const best = Math.min(dn, rt) + 1;
        if (best < distGrid[idx]) distGrid[idx] = best;
      }
    }

    const img = gctx.createImageData(gw, gh);
    const data = img.data;
    const rgbByOwner = new Map();
    for (const s of seeds) rgbByOwner.set(s.ownerId, s.rgb);

    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const idx = gy * gw + gx;
        const oid = ownerGrid[idx];
        if (oid === -99) continue;
        const rgb = rgbByOwner.get(oid) || [126, 134, 138];
        const dB = distGrid[idx];
        const p = idx * 4;
        if (dB === 1) {
          data[p] = Math.round(rgb[0] * 0.54);
          data[p + 1] = Math.round(rgb[1] * 0.54);
          data[p + 2] = Math.round(rgb[2] * 0.54);
          data[p + 3] = Math.round(Math.min(0.84, alphaGrid[idx] * 2.45) * 255);
        } else if (dB === 2) {
          data[p] = Math.round(rgb[0] * 0.84);
          data[p + 1] = Math.round(rgb[1] * 0.84);
          data[p + 2] = Math.round(rgb[2] * 0.84);
          data[p + 3] = Math.round(Math.min(0.48, alphaGrid[idx] * 1.42) * 255);
        } else if (dB === 3) {
          data[p] = Math.round(rgb[0] * 0.94);
          data[p + 1] = Math.round(rgb[1] * 0.94);
          data[p + 2] = Math.round(rgb[2] * 0.94);
          data[p + 3] = Math.round(Math.min(0.38, alphaGrid[idx] * 1.15) * 255);
        } else {
          data[p] = rgb[0]; data[p + 1] = rgb[1]; data[p + 2] = rgb[2];
          data[p + 3] = Math.round(alphaGrid[idx] * 0.82 * 255);
        }
      }
    }
    gctx.putImageData(img, 0, 0);

    // BFS Connected-Component Labeling per Nation for Mainland + Exclave Name Placement
    const compIdGrid = new Int32Array(totalCells).fill(-1);
    const compsByNation = new Map();
    const queue = new Int32Array(totalCells);
    let nextComp = 0;
    for (let i = 0; i < totalCells; i++) {
      const oid = ownerGrid[i];
      if (oid < 0 || compIdGrid[i] !== -1) continue;
      const cid = nextComp++;
      let head = 0, tail = 0;
      queue[tail++] = i;
      compIdGrid[i] = cid;
      let cellCount = 0, maxD = 0;
      const compCells = [];
      while (head < tail) {
        const cur = queue[head++];
        cellCount++;
        const dVal = distGrid[cur];
        if (dVal > maxD) maxD = dVal;
        compCells.push(cur);
        const cx = cur % gw, cy = (cur / gw) | 0;
        if (cx > 0) { const nb = cur - 1; if (ownerGrid[nb] === oid && compIdGrid[nb] === -1) { compIdGrid[nb] = cid; queue[tail++] = nb; } }
        if (cx < gw - 1) { const nb = cur + 1; if (ownerGrid[nb] === oid && compIdGrid[nb] === -1) { compIdGrid[nb] = cid; queue[tail++] = nb; } }
        if (cy > 0) { const nb = cur - gw; if (ownerGrid[nb] === oid && compIdGrid[nb] === -1) { compIdGrid[nb] = cid; queue[tail++] = nb; } }
        if (cy < gh - 1) { const nb = cur + gw; if (ownerGrid[nb] === oid && compIdGrid[nb] === -1) { compIdGrid[nb] = cid; queue[tail++] = nb; } }
      }
      const thresh = Math.max(1, maxD - 1);
      let sx = 0, sy = 0, scnt = 0;
      for (let k = 0; k < compCells.length; k++) {
        const cIdx = compCells[k];
        if (distGrid[cIdx] >= thresh) {
          sx += ((cIdx % gw) + 0.5) * scale;
          sy += (((cIdx / gw) | 0) + 0.5) * scale;
          scnt++;
        }
      }
      const comp = { cid, ownerId: oid, cellCount, cityCount: 0, maxD, ax: scnt ? sx / scnt : 0, ay: scnt ? sy / scnt : 0 };
      const arr = compsByNation.get(oid) || [];
      arr.push(comp);
      compsByNation.set(oid, arr);
    }
    const compLookup = new Map();
    for (const arr of compsByNation.values()) for (const c of arr) compLookup.set(c.cid, c);
    for (const s of seeds) {
      if (s.ownerId < 0) continue;
      const gx = Math.max(0, Math.min(gw - 1, Math.floor(s.x / scale)));
      const gy = Math.max(0, Math.min(gh - 1, Math.floor(s.y / scale)));
      const cid = compIdGrid[gy * gw + gx];
      const comp = compLookup.get(cid);
      if (comp && comp.ownerId === s.ownerId) comp.cityCount++;
    }

    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const octx = off.getContext('2d');
    if (octx) {
      octx.imageSmoothingEnabled = true;
      octx.drawImage(gridCanvas, 0, 0, W, H);
      for (const [nid, comps] of compsByNation.entries()) {
        const nat = state.nations[nid];
        if (!nat || !comps.length) continue;
        comps.sort((a, b) => (b.cityCount * 1000 + b.cellCount) - (a.cityCount * 1000 + a.cellCount));
        const mainSize = Math.min(62, Math.max(28, Math.round(24 + Math.sqrt(comps[0].cellCount) * 1.15)));
        comps.forEach((comp, idx) => {
          const isMain = idx === 0;
          if (!isMain && comp.cityCount < 2 && comp.cellCount < 220) return;
          const fSize = isMain ? mainSize : Math.max(18, Math.round(mainSize * 0.65));
          octx.save();
          octx.font = `700 ${fSize}px "Noto Serif TC", serif`;
          octx.textAlign = 'center';
          octx.textBaseline = 'middle';
          octx.lineJoin = 'round';
          octx.strokeStyle = 'rgba(246, 241, 230, 0.84)';
          octx.lineWidth = Math.max(3, fSize * 0.13);
          octx.globalAlpha = isMain ? 0.68 : 0.56;
          octx.strokeText(nat.name, comp.ax, comp.ay);
          octx.fillStyle = nat.color.fill;
          octx.fillText(nat.name, comp.ax, comp.ay);
          octx.restore();
        });
      }
    }
    state.factionOverlay = off;
    state.factionOverlaySig = sig;
    return off;
  }

  function strokeSmoothCurve(ctx, pts, startIdx, endIdx) {
    if (!pts || endIdx - startIdx < 1) return;
    ctx.beginPath();
    ctx.moveTo(pts[startIdx].x, pts[startIdx].y);
    if (endIdx - startIdx === 1) {
      ctx.lineTo(pts[endIdx].x, pts[endIdx].y);
      return;
    }
    for (let i = startIdx + 1; i < endIdx; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[endIdx].x, pts[endIdx].y);
  }

  function ensureLakeWeatherOverlays(state) {
    if (!state.lakeBasins || !state.lakeBasins.length || !state.heightGrid || !state.gridW || !state.gridH || !state.gridScale) return null;
    const W = state.worldW || 2400, H = state.worldH || 1600;
    const sig = `${state.seed}_${W}_${H}_${state.lakeBasins.length}`;
    if (state._lakeWeatherCache && state._lakeWeatherCache.sig === sig) return state._lakeWeatherCache;

    const gw = state.gridW, gh = state.gridH, sc = state.gridScale;
    const hGrid = state.heightGrid, dGrid = state.detailGrid;
    const sea = T.seaLevel || 0.34;
    const basins = state.lakeBasins.map(lb => {
      const ang = -(lb.rot || 0);
      return {
        lx: lb.nx * W,
        ly: lb.ny * H,
        rx: Math.max(12, lb.rx * W * 0.62),
        ry: Math.max(12, lb.ry * H * 0.62),
        ca: Math.cos(ang),
        sa: Math.sin(ang)
      };
    });

    const makeLayer = () => {
      const c = document.createElement('canvas');
      c.width = gw; c.height = gh;
      const gctx = c.getContext('2d');
      if (!gctx || !gctx.createImageData) return null;
      return { c, gctx, img: gctx.createImageData(gw, gh) };
    };
    const floodL = makeLayer(), plagueL = makeLayer(), droughtL = makeLayer(), iceL = makeLayer();
    if (!floodL || !plagueL || !droughtL || !iceL) return null;

    const fd = floodL.img.data, pd = plagueL.img.data, dd = droughtL.img.data, id = iceL.img.data;
    for (let gy = 0; gy < gh; gy++) {
      const wy = (gy + 0.5) * sc;
      for (let gx = 0; gx < gw; gx++) {
        const wx = (gx + 0.5) * sc;
        let minD = 99;
        for (let b = 0; b < basins.length; b++) {
          const bs = basins[b];
          const dx = wx - bs.lx, dy = wy - bs.ly;
          const ux = (dx * bs.ca - dy * bs.sa) / bs.rx;
          const uy = (dx * bs.sa + dy * bs.ca) / bs.ry;
          const d = Math.hypot(ux, uy);
          if (d < minD) minD = d;
        }
        if (minD >= 2.05) continue;
        const envFade = minD < 1.55 ? 1 : Math.max(0, (2.05 - minD) / 0.50);
        const idx = gy * gw + gx;
        const h = hGrid[idx];
        const det = dGrid ? dGrid[idx] : 0.5;
        const p = idx * 4;

        // 1) Organic lowland flooding & swollen lake water (hugs true terrain contours)
        const floodThresh = sea + 0.044 + (det - 0.5) * 0.022;
        if (h < floodThresh) {
          if (h < sea) {
            const a = (0.34 + Math.min(0.14, (sea - h) * 1.4)) * envFade;
            const aByte = Math.round(Math.min(1, a) * 255);
            fd[p] = 42; fd[p + 1] = 92; fd[p + 2] = 122; fd[p + 3] = aByte;
            pd[p] = 44; pd[p + 1] = 92; pd[p + 2] = 98; pd[p + 3] = aByte;
          } else {
            const t = 1 - (h - sea) / Math.max(0.001, floodThresh - sea);
            const a = t * t * 0.28 * envFade;
            const aByte = Math.round(Math.min(1, a) * 255);
            fd[p] = 58; fd[p + 1] = 108; fd[p + 2] = 132; fd[p + 3] = aByte;
            pd[p] = 52; pd[p + 1] = 100; pd[p + 2] = 104; pd[p + 3] = aByte;
          }
        }

        // 2) Organic drought exposed sandbank rim along true shoreline
        const drLow = sea - 0.024, drHigh = sea + 0.016 + (det - 0.5) * 0.008;
        if (h >= drLow && h <= drHigh) {
          const mid = (drLow + drHigh) * 0.5;
          const half = Math.max(0.001, (drHigh - drLow) * 0.5);
          const t = Math.max(0, 1 - Math.abs(h - mid) / half);
          const a = t * 0.52 * envFade;
          dd[p] = 206; dd[p + 1] = 178; dd[p + 2] = 126; dd[p + 3] = Math.round(Math.min(1, a) * 255);
        }

        // 3) Organic winter lake ice sheen strictly within true lake surface
        const iceHigh = sea + 0.004;
        if (h < iceHigh) {
          const edge = Math.min(1, (iceHigh - h) / 0.016);
          const a = (0.34 + edge * 0.16) * envFade;
          id[p] = 228; id[p + 1] = 242; id[p + 2] = 252; id[p + 3] = Math.round(Math.min(1, a) * 255);
        }
      }
    }

    const bakeUp = (layer) => {
      layer.gctx.putImageData(layer.img, 0, 0);
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const octx = out.getContext('2d');
      if (octx) {
        octx.imageSmoothingEnabled = true;
        octx.drawImage(layer.c, 0, 0, W, H);
      }
      return out;
    };

    state._lakeWeatherCache = {
      sig,
      flood: bakeUp(floodL),
      floodPlague: bakeUp(plagueL),
      drought: bakeUp(droughtL),
      ice: bakeUp(iceL)
    };
    return state._lakeWeatherCache;
  }

  function renderMap(ctx, wrap, state, cfg, getNodeVisibility, tSec) {
    const vw = wrap.clientWidth, vh = wrap.clientHeight;
    state.hitTargets = { garrisonBadges: [], marchingLegions: [], wildCamps: [], battleBadges: [], envoys: [], caravans: [] };

    const bgG = ctx.createRadialGradient(vw * 0.5, vh * 0.5, 100, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.85);
    bgG.addColorStop(0, '#ece7dc'); bgG.addColorStop(1, '#dfd9cb');
    ctx.fillStyle = bgG; ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(vw * 0.5, vh * 0.5);
    ctx.scale(state.cam.zoom, state.cam.zoom);
    ctx.translate(-state.cam.x, -state.cam.y);

    // Extended graticule
    ctx.save();
    ctx.strokeStyle = 'rgba(116, 102, 82, 0.065)';
    ctx.lineWidth = 1 / state.cam.zoom;
    const gStep = 180;
    const minGX = Math.floor((state.cam.x - vw / state.cam.zoom) / gStep) * gStep;
    const maxGX = state.cam.x + vw / state.cam.zoom;
    const minGY = Math.floor((state.cam.y - vh / state.cam.zoom) / gStep) * gStep;
    const maxGY = state.cam.y + vh / state.cam.zoom;
    for (let x = minGX; x <= maxGX; x += gStep) { ctx.beginPath(); ctx.moveTo(x, minGY); ctx.lineTo(x, maxGY); ctx.stroke(); }
    for (let y = minGY; y <= maxGY; y += gStep) { ctx.beginPath(); ctx.moveTo(minGX, y); ctx.lineTo(maxGX, y); ctx.stroke(); }
    ctx.restore();

    // Smoothly interpolate visual weather, seasonal landscape, disaster & ritual-law lighting weights
    const wv = state.weatherVisual || (state.weatherVisual = {
      snowCover: 0, autumnMix: 0, winterMix: 0, droughtMix: 0, floodMix: 0,
      rainAlpha: 0, snowAlpha: 0, stormAlpha: 0, cloudDark: 0,
      ritualDusk: 0, ritualGloom: 0, nightMix: 0,
      locustAlpha: 0, wildfireAlpha: 0, plagueAlpha: 0, blizzardAlpha: 0
    });
    const sIdx = state.seasonIdx || 0;
    const wType = state.weather || 'clear';
    const wTier = (state.weatherTier !== undefined && state.weatherTier !== null) ? state.weatherTier : 0;
    const dis = state.disaster || null;
    const ritNow = state.ritualLaw !== undefined ? state.ritualLaw : 50;
    const lerpRate = 0.014;
    const tgtSnowCover = sIdx === 3 ? (wType === 'snow' ? (wTier >= 2 ? 0.96 : 0.78) : 0.45) : (sIdx === 0 ? 0.06 : 0);
    const tgtAutumn = sIdx === 2 ? 1.0 : 0;
    const tgtWinter = sIdx === 3 ? 1.0 : 0;
    const tgtDrought = wTier <= -2 ? 1.0 : (wTier === -1 ? 0.35 : 0);
    const tgtFlood = (wType === 'storm' || (wTier >= 2 && sIdx !== 3)) ? 1.0 : (wType === 'rain' ? 0.40 : 0);
    const tgtRain = (wType === 'rain' || wType === 'storm') ? (wType === 'storm' ? 1.35 : 0.85) : 0;
    const tgtSnow = wType === 'snow' ? (wTier >= 2 ? 1.25 : 0.85) : 0;
    const tgtStorm = wType === 'storm' ? 1.0 : 0;
    const tgtCloudDark = (wType === 'storm' || dis === 'blizzard') ? 1.2 : ((wType === 'rain' || wType === 'snow') ? 0.85 : 0);
    const tgtDusk = (ritNow >= 40 && ritNow < 60) ? 1.0 : 0;
    const tgtGloom = (ritNow >= 20 && ritNow < 40) ? 1.0 : 0;
    const tgtNight = ritNow < 20 ? 1.0 : 0;
    wv.snowCover += (tgtSnowCover - (wv.snowCover || 0)) * lerpRate;
    wv.autumnMix += (tgtAutumn - (wv.autumnMix || 0)) * lerpRate;
    wv.winterMix += (tgtWinter - (wv.winterMix || 0)) * lerpRate;
    wv.droughtMix = (wv.droughtMix || 0) + (tgtDrought - (wv.droughtMix || 0)) * lerpRate;
    wv.floodMix = (wv.floodMix || 0) + (tgtFlood - (wv.floodMix || 0)) * lerpRate;
    wv.rainAlpha += (tgtRain - (wv.rainAlpha || 0)) * 0.025;
    wv.snowAlpha += (tgtSnow - (wv.snowAlpha || 0)) * 0.025;
    wv.stormAlpha = (wv.stormAlpha || 0) + (tgtStorm - (wv.stormAlpha || 0)) * 0.025;
    wv.cloudDark += (tgtCloudDark - (wv.cloudDark || 0)) * 0.02;
    wv.ritualDusk = (wv.ritualDusk || 0) + (tgtDusk - (wv.ritualDusk || 0)) * 0.015;
    wv.ritualGloom = (wv.ritualGloom || 0) + (tgtGloom - (wv.ritualGloom || 0)) * 0.015;
    wv.nightMix = (wv.nightMix || 0) + (tgtNight - (wv.nightMix || 0)) * 0.015;
    wv.locustAlpha = (wv.locustAlpha || 0) + ((dis === 'locust' ? 1 : 0) - (wv.locustAlpha || 0)) * 0.025;
    wv.wildfireAlpha = (wv.wildfireAlpha || 0) + ((dis === 'wildfire' ? 1 : 0) - (wv.wildfireAlpha || 0)) * 0.025;
    wv.plagueAlpha = (wv.plagueAlpha || 0) + ((dis === 'plague' ? 1 : 0) - (wv.plagueAlpha || 0)) * 0.025;
    wv.blizzardAlpha = (wv.blizzardAlpha || 0) + ((dis === 'blizzard' ? 1 : 0) - (wv.blizzardAlpha || 0)) * 0.025;

    if (state.offscreen) ctx.drawImage(state.offscreen, 0, 0);
    if (state.snowOverlay && wv.snowCover > 0.015) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, wv.snowCover);
      ctx.drawImage(state.snowOverlay, 0, 0);
      ctx.restore();
    }

    // 0b) Dynamic River & Lake Terrain Visuals (Organic Terrain-Hugging Drought / Floodplain / Winter Ice)
    const freezeMix = Math.max(0, Math.min(1, (wv.snowCover - 0.35) * 1.45 + wv.blizzardAlpha * 0.55));
    const floodSurge = Math.min(1.25, wv.floodMix + wv.plagueAlpha * 0.35);
    if ((wv.droughtMix > 0.08 || floodSurge > 0.08 || freezeMix > 0.08) && (state.rivers || state.lakeBasins)) {
      ctx.save();
      if (state.lakeBasins && state.lakeBasins.length) {
        const lakeOv = ensureLakeWeatherOverlays(state);
        if (lakeOv) {
          if (wv.droughtMix > 0.08 && freezeMix < 0.25 && lakeOv.drought) {
            ctx.globalAlpha = Math.min(1, wv.droughtMix);
            ctx.drawImage(lakeOv.drought, 0, 0);
          } else if (floodSurge > 0.08 && freezeMix < 0.25) {
            const ovImg = wv.plagueAlpha > 0.2 ? lakeOv.floodPlague : lakeOv.flood;
            if (ovImg) {
              ctx.globalAlpha = Math.min(1, floodSurge * 0.92);
              ctx.drawImage(ovImg, 0, 0);
            }
          }
          if (freezeMix > 0.08 && lakeOv.ice) {
            ctx.globalAlpha = Math.min(1, freezeMix);
            ctx.drawImage(lakeOv.ice, 0, 0);
          }
          ctx.globalAlpha = 1;
        }
      }
      if (state.rivers && state.rivers.length) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const rv of state.rivers) {
          const pts = rv.pts || rv;
          if (!Array.isArray(pts) || pts.length < 3) continue;
          strokeSmoothCurve(ctx, pts, 0, pts.length - 1);
          if (wv.droughtMix > 0.08 && freezeMix < 0.25) {
            ctx.strokeStyle = `rgba(206, 178, 122, ${(0.50 * wv.droughtMix).toFixed(3)})`;
            ctx.lineWidth = 8.2;
            ctx.stroke();
          } else if (floodSurge > 0.08 && freezeMix < 0.25) {
            const f = Math.min(1.15, floodSurge);
            // Organic floodplain overflow halo
            ctx.strokeStyle = wv.plagueAlpha > 0.2
              ? `rgba(54, 102, 108, ${(0.25 * f).toFixed(3)})`
              : `rgba(68, 114, 134, ${(0.24 * f).toFixed(3)})`;
            ctx.lineWidth = 15 + f * 8;
            ctx.stroke();
            // Swollen inner river surge
            ctx.strokeStyle = `rgba(40, 88, 120, ${(0.44 * f).toFixed(3)})`;
            ctx.lineWidth = 8.5 + f * 4.0;
            ctx.stroke();
            // Animated surging current whitecaps when storming/flooding
            if (f > 0.55) {
              ctx.save();
              ctx.setLineDash([7, 16]);
              ctx.lineDashOffset = -(tSec * 28);
              ctx.strokeStyle = `rgba(218, 236, 246, ${(0.34 * (f - 0.35)).toFixed(3)})`;
              ctx.lineWidth = 1.9;
              ctx.stroke();
              ctx.restore();
            }
          }
          if (freezeMix > 0.08) {
            ctx.strokeStyle = `rgba(226, 240, 250, ${(0.62 * freezeMix).toFixed(3)})`;
            ctx.lineWidth = 5.8;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 0c) Clear-Day Gentle River Shimmer (晴天河面順流微光)
    const clearRiverMix = Math.max(0, 1 - Math.max(wv.droughtMix, floodSurge, freezeMix) * 2.2);
    if (clearRiverMix > 0.06 && state.rivers && state.rivers.length) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash([5, 22]);
      ctx.lineDashOffset = -(tSec * 9.5);
      ctx.strokeStyle = `rgba(244, 250, 252, ${(0.30 * clearRiverMix).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      for (const rv of state.rivers) {
        const pts = rv.pts || rv;
        if (!Array.isArray(pts) || pts.length < 4) continue;
        strokeSmoothCurve(ctx, pts, 1, pts.length - 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 0d) Coastal Gentle Breathing Waves (海灣緩慢呼吸波紋)
    if (state.coastalWaves && state.coastalWaves.length && freezeMix < 0.85) {
      ctx.save();
      ctx.lineCap = 'round';
      const wVis = 1 - freezeMix * 0.75;
      for (const cw of state.coastalWaves) {
        const cycle = (Math.sin(tSec * (Math.PI * 2 / cw.period) + cw.phase) + 1) * 0.5;
        const a = Math.sin(cycle * Math.PI) * 0.34 * wVis;
        if (a < 0.02) continue;
        const shift = (cycle - 0.5) * 2.4;
        const nLen = Math.hypot(cw.gx || 0, cw.gy || 0) || 1;
        const wx = cw.x + ((cw.gx || 0) / nLen) * shift;
        const wy = cw.y + ((cw.gy || 0) / nLen) * shift;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(cw.ang);
        ctx.strokeStyle = `rgba(246, 251, 250, ${a.toFixed(3)})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(-cw.len * 0.5, 0);
        ctx.quadraticCurveTo(0, -2.2, cw.len * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 0e) Sea & Inland Lake Fish Schools (海上與湖泊水墨魚群)
    if (state.fishSchools && state.fishSchools.length) {
      ctx.save();
      for (const fs of state.fishSchools) {
        const fAlpha = fs.isLake ? Math.max(0, 1 - freezeMix * 1.25) : Math.max(0.25, 1 - freezeMix * 0.45);
        if (fAlpha < 0.05) continue;
        ctx.save();
        ctx.translate(fs.x, fs.y);
        ctx.rotate(fs.ang);
        ctx.fillStyle = `rgba(42, 84, 96, ${(0.34 * fAlpha).toFixed(3)})`;
        for (const mb of fs.members) {
          const tailWag = Math.sin(tSec * 5.8 + mb.phase) * 0.95;
          const s = mb.size;
          ctx.beginPath();
          ctx.moveTo(mb.ox + s * 1.4, mb.oy);
          ctx.quadraticCurveTo(mb.ox + s * 0.2, mb.oy - s * 0.65, mb.ox - s * 1.1, mb.oy + tailWag * 0.35);
          ctx.lineTo(mb.ox - s * 1.9, mb.oy - s * 0.55 + tailWag);
          ctx.lineTo(mb.ox - s * 1.9, mb.oy + s * 0.55 + tailWag);
          ctx.lineTo(mb.ox - s * 1.1, mb.oy + tailWag * 0.35);
          ctx.quadraticCurveTo(mb.ox + s * 0.2, mb.oy + s * 0.65, mb.ox + s * 1.4, mb.oy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 1) Breathing Forest Canopies (Seasonal Foliage Shift, Drought Parched, Flood Lush, Winter Snow Caps)
    for (const c of state.liveCanopies) {
      const swayX = Math.sin(tSec * 0.95 + c.phase + c.x * 0.006) * (1.5 + wv.rainAlpha * 0.9 + wv.blizzardAlpha * 1.4);
      const swayY = Math.cos(tSec * 0.72 + c.phase) * 0.8;
      const latBias = 1 - (c.ny || 0.5);
      if (c.pine) {
        ctx.fillStyle = wv.winterMix > 0.2 ? 'rgba(72, 102, 86, 0.34)' : 'rgba(84, 120, 90, 0.30)';
        ctx.beginPath();
        ctx.ellipse(c.x + swayX * 0.4, c.y + c.r * 0.36 + swayY * 0.3, c.r * 0.72, c.r * 0.32, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + swayX * 0.75, c.y - c.r * 0.16 + swayY * 0.6, c.r * 0.56, c.r * 0.29, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + swayX, c.y - c.r * 0.64 + swayY, c.r * 0.36, c.r * 0.27, 0, 0, Math.PI * 2);
        ctx.fill();
        if (wv.snowCover > 0.22 && ((c.h || 0.5) > 0.55 || latBias > 0.45)) {
          ctx.fillStyle = `rgba(248, 250, 253, ${(wv.snowCover * 0.58).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(c.x + swayX, c.y - c.r * 0.72 + swayY, c.r * 0.30, c.r * 0.18, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x + swayX * 0.75, c.y - c.r * 0.24 + swayY * 0.6, c.r * 0.44, c.r * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        let rCol = 118, gCol = 160, bCol = 118, aCol = 0.28;
        if (sIdx === 0) { rCol = 132; gCol = 176; bCol = 114; aCol = 0.30; }
        if (wv.floodMix > 0.05 && wv.winterMix < 0.3) {
          rCol = Math.round(rCol - 18 * wv.floodMix);
          gCol = Math.round(gCol + 14 * wv.floodMix);
          bCol = Math.round(bCol - 8 * wv.floodMix);
        }
        if (wv.droughtMix > 0.05) {
          const mD = Math.min(1, wv.droughtMix * 0.85);
          rCol = Math.round(rCol + (176 - rCol) * mD);
          gCol = Math.round(gCol + (152 - gCol) * mD);
          bCol = Math.round(bCol + (92 - bCol) * mD);
        }
        if (wv.autumnMix > 0.03) {
          const hs = c.hueShift !== undefined ? c.hueShift : 0.5;
          const tR = hs < 0.45 ? 204 : (hs < 0.8 ? 186 : 168);
          const tG = hs < 0.45 ? 156 : (hs < 0.8 ? 104 : 74);
          const tB = hs < 0.45 ? 62  : (hs < 0.8 ? 52  : 48);
          const mA = Math.min(1, wv.autumnMix * (0.75 + latBias * 0.5));
          rCol = Math.round(rCol + (tR - rCol) * mA);
          gCol = Math.round(gCol + (tG - gCol) * mA);
          bCol = Math.round(bCol + (tB - bCol) * mA);
          aCol = 0.33;
        }
        if (wv.winterMix > 0.03) {
          const mW = wv.winterMix;
          rCol = Math.round(rCol + (128 - rCol) * mW);
          gCol = Math.round(gCol + (116 - gCol) * mW);
          bCol = Math.round(bCol + (102 - bCol) * mW);
          aCol = 0.28 * (1 - mW * 0.38);
        }
        const rad = c.r * (1 - wv.winterMix * 0.24);
        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${aCol.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(c.x + swayX, c.y + swayY, rad, 0, Math.PI * 2); ctx.fill();
        if (wv.snowCover > 0.35 && ((c.h || 0.5) > 0.54 || latBias > 0.52)) {
          ctx.fillStyle = `rgba(248, 250, 253, ${((wv.snowCover - 0.25) * 0.55).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(c.x + swayX, c.y - rad * 0.28 + swayY, rad * 0.56, Math.PI, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 2) Subtle Wildlife Herds & Mountain-Hugging Slow Mist Wisps (below roads/nodes so labels stay crisp)
    ctx.fillStyle = 'rgba(118, 96, 68, 0.50)';
    for (const h of state.herds) {
      for (const mb of h.members) { ctx.beginPath(); ctx.arc(h.x + mb.ox, h.y + mb.oy, 1.8, 0, Math.PI * 2); ctx.fill(); }
    }
    if (state.mountainMists && state.mountainMists.length) {
      for (const mm of state.mountainMists) {
        const driftX = Math.sin(tSec * mm.speed + mm.phase) * 26;
        const driftY = Math.cos(tSec * mm.speed * 0.7 + mm.phase) * 9;
        const baseA = Math.min(0.30, mm.alpha * (0.78 + Math.sin(tSec * 0.35 + mm.phase) * 0.22) * (1 + wv.rainAlpha * 0.25));
        ctx.save();
        ctx.translate(mm.homeX + driftX, mm.homeY + driftY);
        ctx.rotate(mm.rot);
        const puffs = [
          [0, 0, mm.rx, mm.ry, baseA],
          [mm.rx * 0.34, mm.ry * 0.22, mm.rx * 0.62, mm.ry * 0.68, baseA * 0.68],
          [-mm.rx * 0.28, -mm.ry * 0.16, mm.rx * 0.52, mm.ry * 0.58, baseA * 0.55]
        ];
        for (const [ox, oy, prx, pry, pa] of puffs) {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(1, pry / prx);
          const mg = ctx.createRadialGradient(0, 0, prx * 0.08, 0, 0, prx);
          mg.addColorStop(0, `rgba(248, 246, 240, ${pa.toFixed(3)})`);
          mg.addColorStop(0.56, `rgba(248, 246, 240, ${(pa * 0.40).toFixed(3)})`);
          mg.addColorStop(1, 'rgba(248, 246, 240, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.arc(0, 0, prx, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    const visMap = state.nodes.map(n => getNodeVisibility(n));

    // 3) Soft Rice-Paper Wash on Non-Terrain Lenses + Territory / Thematic Overlay
    const lens = state.mapLens || 'terrain';
    if (lens !== 'terrain') {
      ctx.save();
      ctx.fillStyle = 'rgba(244, 238, 224, 0.42)';
      ctx.fillRect(0, 0, state.worldW, state.worldH);
      ctx.restore();
    }
    if (lens === 'faction') {
      const fOv = ensureFactionOverlay(state, visMap);
      if (fOv) ctx.drawImage(fOv, 0, 0);
    } else {
      for (const n of state.nodes) {
        if (n.ownerId < 0 || visMap[n.id] === 'shroud') continue;
        const nat = state.nations[n.ownerId];
        const rad = n.level >= 3 ? 156 : (n.level === 2 ? 130 : 108);
        const grad = ctx.createRadialGradient(n.x, n.y, 12, n.x, n.y, rad);
        if (lens === 'agri' && n.level > 0 && visMap[n.id] === 'clear') {
          const fLvl = (n.buildings.find(b => b.type === 'farm') || { level: 0 }).level;
          const aAlpha = (0.16 + fLvl * 0.09 + (n.isFamous && n.famousType === 'agri' ? 0.14 : 0)).toFixed(2);
          grad.addColorStop(0, fLvl >= 2 || n.famousType === 'agri' ? `rgba(212, 168, 56, ${aAlpha})` : `rgba(88, 152, 84, ${aAlpha})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          grad.addColorStop(0, nat.color.tint); grad.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3b) Military Lens: Pass Supply-Line Links (關隘糧道連線 — 貼合真實蜿蜒官道)
    if (lens === 'mil') {
      for (const n of state.nodes) {
        if (!n.isPass || visMap[n.id] !== 'clear') continue;
        for (const nbId of n.neighbors) {
          const nb = state.nodes[nbId];
          if (!nb || nb.level <= 0 || state.battles[nb.id]) continue;
          if (nb.ownerId === n.ownerId || nb.ownerId === -2) {
            drawPolylinePath(ctx, state, [n.id, nb.id], 'rgba(43, 124, 133, 0.84)', 3.4, [7, 4]);
          }
        }
      }
    }

    // 4) Winding Roads
    for (const e of state.edges) {
      const a = state.nodes[e.a], b = state.nodes[e.b];
      if (visMap[a.id] === 'shroud' && visMap[b.id] === 'shroud') continue;
      const isSel = (state.selectedNodeId === a.id || state.selectedNodeId === b.id);
      const pts = e.pts;
      if (!pts || pts.length < 2) continue;
      const startIdx = Math.max(1, Math.floor(pts.length * 0.12));
      const endIdx = Math.min(pts.length - 2, Math.ceil(pts.length * 0.88));
      if (endIdx <= startIdx) continue;

      const p0 = pts[startIdx], p1 = pts[endIdx];
      const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
      const isTradeRoad = e.style !== 'sea' && lens === 'trade' && a.level > 0 && b.level > 0 && ((visMap[a.id] === 'clear' && a.buildings.some(x => x.type === 'market')) || (visMap[b.id] === 'clear' && b.buildings.some(x => x.type === 'market')));
      if (e.style === 'sea') {
        const col = isSel ? 'rgba(186, 134, 52,' : 'rgba(66, 112, 132,';
        grad.addColorStop(0, col + '0)'); grad.addColorStop(0.15, col + (isSel ? '0.82)' : '0.48)'));
        grad.addColorStop(0.85, col + (isSel ? '0.82)' : '0.48)')); grad.addColorStop(1, col + '0)');
      } else if (isTradeRoad) {
        grad.addColorStop(0, 'rgba(196, 142, 42, 0)'); grad.addColorStop(0.15, 'rgba(196, 142, 42, 0.88)');
        grad.addColorStop(0.85, 'rgba(196, 142, 42, 0.88)'); grad.addColorStop(1, 'rgba(196, 142, 42, 0)');
      } else if (isSel) {
        grad.addColorStop(0, 'rgba(176, 62, 48, 0)'); grad.addColorStop(0.14, 'rgba(176, 62, 48, 0.78)');
        grad.addColorStop(0.86, 'rgba(176, 62, 48, 0.78)'); grad.addColorStop(1, 'rgba(176, 62, 48, 0)');
      } else if (e.style === 'trail') {
        grad.addColorStop(0, 'rgba(84, 72, 54, 0)'); grad.addColorStop(0.16, 'rgba(84, 72, 54, 0.30)');
        grad.addColorStop(0.84, 'rgba(84, 72, 54, 0.30)'); grad.addColorStop(1, 'rgba(84, 72, 54, 0)');
      } else {
        grad.addColorStop(0, 'rgba(92, 74, 52, 0)'); grad.addColorStop(0.15, 'rgba(92, 74, 52, 0.42)');
        grad.addColorStop(0.85, 'rgba(92, 74, 52, 0.42)'); grad.addColorStop(1, 'rgba(92, 74, 52, 0)');
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[startIdx].x, pts[startIdx].y);
      for (let i = startIdx + 1; i <= endIdx; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = grad; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (isTradeRoad) { ctx.lineWidth = 3.1; ctx.setLineDash([]); }
      else if (e.style === 'sea') { ctx.lineWidth = isSel ? 2.1 : 1.5; ctx.setLineDash([4, 7]); }
      else if (e.style === 'trail') { ctx.lineWidth = isSel ? 1.9 : 1.25; ctx.setLineDash([3, 6]); }
      else if (e.style === 'mountain') { ctx.lineWidth = isSel ? 2.2 : 1.5; ctx.setLineDash([6, 4]); }
      else { ctx.lineWidth = isSel ? 2.4 : 1.75; ctx.setLineDash([12, 5]); }
      ctx.stroke();
      ctx.restore();
    }

    // 4b) Active Player Multi-Hop March Routes & Live Hover Preview Path
    for (const l of state.legions) {
      if (l.disbanded || l.nationId !== state.playerNationId || l.targetNodeId === null) continue;
      const seq = [l.nodeId, l.targetNodeId, ...(l.path || [])];
      drawPolylinePath(ctx, state, seq, 'rgba(184, 60, 48, 0.45)', 2.4, [6, 5]);
    }

    const selLegions = (state.selectedLegionIds || [])
      .map(id => state.legions.find(l => l.id === id && !l.disbanded && !l.exiled && l.nationId === state.playerNationId && l.mobilizeRem <= 0))
      .filter(Boolean);
    if (selLegions.length && state.hoveredNodeId !== null && visMap[state.hoveredNodeId] !== 'shroud') {
      const hn = state.nodes[state.hoveredNodeId];
      const canStop = LGZ.Military.canStationAt(state, state.playerNationId, hn);
      let maxDays = 0, anyReachable = false;
      for (const sl of selLegions) {
        const originId = sl.targetNodeId !== null ? sl.targetNodeId : sl.nodeId;
        if (state.hoveredNodeId === originId) continue;
        const previewPath = canStop ? LGZ.Military.findNodePath(state, originId, state.hoveredNodeId, sl.nationId, false) : null;
        if (canStop && previewPath && previewPath.length) {
          drawPolylinePath(ctx, state, [originId, ...previewPath], 'rgba(184, 60, 48, 0.82)', 2.8, [8, 5]);
          maxDays = Math.max(maxDays, LGZ.Military.estimatePathDays(state, sl, previewPath));
          anyReachable = true;
        }
      }
      if (anyReachable || !canStop) {
        ctx.save();
        const label = anyReachable ? (selLegions.length > 1 ? `${selLegions.length}軍會師 · 約 ${maxDays} 日` : `約 ${maxDays} 日`) : '不可駐紮';
        ctx.font = '700 10.5px "Noto Serif TC", serif';
        const lw = ctx.measureText(label).width + 14;
        ctx.fillStyle = anyReachable ? 'rgba(31, 28, 24, 0.86)' : 'rgba(92, 82, 70, 0.85)';
        ctx.beginPath(); ctx.roundRect(hn.x - lw * 0.5, hn.y - 44, lw, 18, 9); ctx.fill();
        ctx.fillStyle = '#fffaf2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, hn.x, hn.y - 35);
        ctx.restore();
      }
    }

    // 5) Domestic Merchants (Directional Two-Cart Wagon)
    for (const m of state.merchants) {
      const e = state.edges[m.edgeIdx];
      if (!e) continue;
      const a = state.nodes[e.a], b = state.nodes[e.b];
      if (state.battles[a.id] || state.battles[b.id]) continue;
      if (visMap[a.id] !== 'clear' && visMap[b.id] !== 'clear') continue;
      const p1 = LGZ.Terrain.samplePolyline(e.pts, m.t);
      const pAhead = LGZ.Terrain.samplePolyline(e.pts, Math.max(0.13, Math.min(0.87, m.t + m.dir * 0.025)));
      const ang = Math.atan2(pAhead.y - p1.y, pAhead.x - p1.x);
      ctx.save();
      ctx.translate(p1.x, p1.y);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(96, 74, 50, 0.78)';
      ctx.beginPath(); ctx.roundRect(-3.5, -1.8, 4.5, 3.6, 1); ctx.fill();
      ctx.fillStyle = 'rgba(154, 128, 92, 0.78)';
      ctx.beginPath(); ctx.roundRect(-7.5, -1.3, 3.0, 2.6, 0.8); ctx.fill();
      ctx.fillStyle = 'rgba(72, 54, 36, 0.85)';
      ctx.beginPath(); ctx.arc(2.8, 0, 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 6) Nodes
    for (const n of state.nodes) {
      const vis = visMap[n.id];
      if (vis === 'shroud') continue;
      const isSel = state.selectedNodeId === n.id;
      const isHov = state.hoveredNodeId === n.id;
      const alpha = vis === 'mist' ? 0.64 : 1.0;

      if (isSel || isHov) {
        ctx.save();
        const hr = n.level < 0 ? 22 : 34;
        const g = ctx.createRadialGradient(n.x, n.y, 6, n.x, n.y, hr);
        g.addColorStop(0, isSel ? 'rgba(176, 62, 48, 0.22)' : 'rgba(255, 255, 255, 0.34)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(n.x, n.y, hr, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (n.isFamous || n.isFamousRuin) {
        ctx.save();
        ctx.strokeStyle = n.isFamous ? 'rgba(196, 152, 54, 0.72)' : 'rgba(182, 146, 72, 0.45)';
        ctx.lineWidth = n.isFamous ? 1.8 : 1.3;
        if (n.isFamousRuin) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 4, n.isFamous ? 26 : 18, n.isFamous ? 16 : 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (n.level < 0) {
        drawWildGlyph(ctx, n, alpha, state);
        if (isSel || isHov || state.cam.zoom >= 0.80) {
          ctx.save();
          ctx.font = '600 11px "Noto Serif TC", serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = `rgba(56, 46, 34, ${0.86 * alpha})`;
          ctx.fillText(n.baseName, n.x, n.y + 21);
          ctx.restore();
        }
      } else {
        drawArchitecturalCity(ctx, state, n, alpha, tSec);
        if (vis === 'clear' && n.level > 0) {
          const drawLensPill = (txt, fg, bd, bg) => {
            ctx.save();
            ctx.font = '700 9.5px "Noto Serif TC", serif';
            const pw = ctx.measureText(txt).width + 11;
            const py = n.y - 31;
            ctx.fillStyle = bg || 'rgba(253, 250, 244, 0.94)';
            ctx.beginPath(); ctx.roundRect(n.x - pw * 0.5, py - 8, pw, 15, 7.5); ctx.fill();
            ctx.strokeStyle = bd || 'rgba(120, 106, 86, 0.45)';
            ctx.lineWidth = 1.1; ctx.stroke();
            ctx.fillStyle = fg || '#2b241c';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(txt, n.x, py - 0.2);
            ctx.restore();
          };
          if (lens === 'agri') {
            const fLvl = (n.buildings.find(b => b.type === 'farm') || { level: 0 }).level;
            const yld = LGZ.Economy.getCityYields ? LGZ.Economy.getCityYields(state, n) : { grainPerMonth: 0 };
            const netG = Math.round(yld.grainPerMonth || 0);
            const warn = netG < 0 || (n.famineDays && n.famineDays > 0);
            drawLensPill(
              `農${fLvl} · ${netG >= 0 ? '+' : ''}${netG}`,
              warn ? '#9c241b' : '#2a6b42',
              warn ? 'rgba(184, 60, 48, 0.72)' : 'rgba(66, 138, 78, 0.58)',
              warn ? 'rgba(255, 242, 240, 0.95)' : 'rgba(252, 250, 244, 0.94)'
            );
          } else if (lens === 'pop') {
            const cap = LGZ.Economy.getCityPopCap(state, n) || 1000;
            const pct = Math.max(0.05, Math.min(1, n.pop / cap));
            const pctInt = Math.round(pct * 100);
            const lowPop = n.pop <= LGZ.LEGION_RULES.popSafeFloor + 40;
            ctx.save();
            ctx.strokeStyle = 'rgba(120, 106, 86, 0.22)'; ctx.lineWidth = 4.0;
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 25, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = lowPop ? 'rgba(184, 60, 48, 0.90)' : 'rgba(47, 125, 91, 0.88)';
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 25, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct); ctx.stroke();
            ctx.restore();
            const popStr = n.pop >= 1000 ? `${(n.pop / 1000).toFixed(1)}k` : `${Math.round(n.pop)}`;
            drawLensPill(
              `${popStr} · ${pctInt}%`,
              lowPop ? '#9c241b' : '#256b50',
              lowPop ? 'rgba(184, 60, 48, 0.72)' : 'rgba(47, 125, 91, 0.62)',
              lowPop ? 'rgba(255, 242, 240, 0.95)' : 'rgba(252, 250, 244, 0.94)'
            );
          } else if (lens === 'trade') {
            const mLvl = (n.buildings.find(b => b.type === 'market') || { level: 0 }).level;
            const yld = LGZ.Economy.getCityYields ? LGZ.Economy.getCityYields(state, n) : { goldPerMonth: 0 };
            const gOut = Math.round(yld.goldPerMonth || 0);
            if (mLvl > 0 || (n.isFamous && n.famousType === 'trade')) {
              ctx.save();
              ctx.strokeStyle = 'rgba(196, 142, 42, 0.82)'; ctx.lineWidth = 2.4;
              ctx.beginPath(); ctx.arc(n.x, n.y - 2, 23 + mLvl * 2, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            }
            drawLensPill(
              `市${mLvl} · +${gOut}`,
              '#855810',
              mLvl > 0 ? 'rgba(196, 142, 42, 0.78)' : 'rgba(148, 126, 86, 0.42)',
              'rgba(254, 250, 240, 0.94)'
            );
          } else if (lens === 'mil') {
            const dLvl = (n.buildings.find(b => b.type === 'defense') || { level: 0 }).level;
            const defPow = Math.round(LGZ.Military.getCityGarrisonPower ? LGZ.Military.getCityGarrisonPower(n, state) : 0);
            const garLegs = state.legions.filter(l => !l.disbanded && l.targetNodeId === null && l.nodeId === n.id);
            const garTroops = garLegs.reduce((sum, l) => sum + LGZ.Military.totalTroops(l.troops), 0);
            const trStr = garTroops > 0 ? (garTroops >= 1000 ? `${(garTroops / 1000).toFixed(1)}k兵` : `${garTroops}兵`) : '空城';
            ctx.save();
            ctx.strokeStyle = n.isPass ? 'rgba(44, 102, 148, 0.90)' : 'rgba(168, 56, 46, 0.65)';
            ctx.lineWidth = 2.4 + dLvl * 0.5;
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 24, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            drawLensPill(
              `防${defPow} · ${trStr}`,
              garTroops === 0 ? '#8c3b2e' : (n.isPass ? '#245880' : '#7a251c'),
              n.isPass ? 'rgba(44, 102, 148, 0.72)' : 'rgba(168, 56, 46, 0.58)',
              garTroops === 0 ? 'rgba(255, 245, 242, 0.94)' : 'rgba(252, 250, 245, 0.94)'
            );
          }
        }
      }
    }

    // 6b) Disguised Diplomatic Caravans (無框拱頂篷車列隊 + 國色篷帶 — identical for Trade & Spy!)
    if (state.caravans) {
      for (const c of state.caravans) {
        if (c.targetNodeId === null || c.edgeIdx < 0) continue;
        const e = state.edges[c.edgeIdx];
        if (!e) continue;
        if (c.nationId !== state.playerNationId && visMap[e.a] !== 'clear' && visMap[e.b] !== 'clear') continue;
        const p = LGZ.Terrain.samplePolyline(e.pts, c.marchT);
        const pAhead = LGZ.Terrain.samplePolyline(e.pts, Math.max(0, Math.min(1, c.marchT + c.marchDir * 0.03)));
        const ang = Math.atan2(pAhead.y - p.y, pAhead.x - p.x);
        const col = getFactionColor(state, c.nationId);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        // Soft ochre dust wake
        ctx.strokeStyle = 'rgba(154, 122, 68, 0.34)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-21, 0); ctx.lineTo(-14, 0); ctx.stroke();
        // Ground shadow under convoy
        ctx.fillStyle = 'rgba(42, 34, 24, 0.22)';
        ctx.beginPath(); ctx.ellipse(-2.5, 1.4, 12.5, 4.6, 0, 0, Math.PI * 2); ctx.fill();
        // Trailing pack cart (後輜車)
        ctx.fillStyle = '#4e3922';
        ctx.fillRect(-11.8, -3.5, 4.8, 7.0);
        ctx.fillStyle = '#efe3c6';
        ctx.strokeStyle = '#6f522e'; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.roundRect(-12.6, -2.9, 6.4, 5.8, 2.2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col.fill;
        ctx.fillRect(-10.2, -2.8, 1.8, 5.6);
        // Tow rope & lead draft animal (馱馬/挽牛)
        ctx.strokeStyle = '#5c462c'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-6.2, 0); ctx.lineTo(-3.6, 0); ctx.moveTo(5.6, -1.2); ctx.lineTo(8.8, -0.5); ctx.moveTo(5.6, 1.2); ctx.lineTo(8.8, 0.5); ctx.stroke();
        ctx.fillStyle = '#5c4328';
        ctx.beginPath(); ctx.ellipse(9.6, 0, 2.5, 1.5, 0, 0, Math.PI * 2); ctx.fill();
        // Lead covered wagon (主拱頂篷車)
        ctx.fillStyle = '#46331e';
        ctx.fillRect(-2.4, -4.6, 6.4, 9.2); // wooden wheel rims
        ctx.fillStyle = '#f8f0dc';
        ctx.strokeStyle = '#6e502c'; ctx.lineWidth = 0.95;
        ctx.beginPath(); ctx.roundRect(-3.8, -3.9, 9.6, 7.8, 3.0); ctx.fill(); ctx.stroke();
        // Faction-colored canopy band (無字印，僅以國色點綴)
        ctx.fillStyle = col.fill;
        ctx.fillRect(-0.5, -3.7, 3.0, 7.4);
        // Subtle canopy ridge highlight
        ctx.strokeStyle = 'rgba(255, 252, 244, 0.72)'; ctx.lineWidth = 0.75;
        ctx.beginPath(); ctx.moveTo(-2.6, 0); ctx.lineTo(4.6, 0); ctx.stroke();
        ctx.restore();

        state.hitTargets.caravans.push({ caravan: c, x: p.x, y: p.y, r: 14 });
      }
    }

    // 6c) Physical Envoys (無框軺車持節旄 + 國號小印 — Sleek silhouette with fluttering imperial tassels)
    if (state.envoys) {
      for (const ev of state.envoys) {
        if (ev.state === 'stationed' || ev.targetNodeId === null || ev.edgeIdx < 0) continue;
        const e = state.edges[ev.edgeIdx];
        if (!e) continue;
        if (ev.nationId !== state.playerNationId && visMap[e.a] !== 'clear' && visMap[e.b] !== 'clear') continue;
        const p = LGZ.Terrain.samplePolyline(e.pts, ev.marchT);
        const pAhead = LGZ.Terrain.samplePolyline(e.pts, Math.max(0, Math.min(1, ev.marchT + ev.marchDir * 0.03)));
        const ang = Math.atan2(pAhead.y - p.y, pAhead.x - p.x);
        const col = getFactionColor(state, ev.nationId);
        const ch = getFactionChar(state, ev.nationId);

        ctx.save();
        ctx.translate(p.x, p.y);
        // Directional golden wake & sleek envoy carriage/rider base
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(186, 138, 42, 0.42)'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-7.5, 0); ctx.stroke();
        ctx.fillStyle = 'rgba(40, 32, 22, 0.22)';
        ctx.beginPath(); ctx.ellipse(0, 1.5, 7.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
        // Slender pointed carriage/rider silhouette (no troop pill)
        ctx.fillStyle = '#382e24';
        ctx.beginPath(); ctx.moveTo(8.5, 0); ctx.lineTo(-4.2, -3.6); ctx.lineTo(-6.2, 0); ctx.lineTo(-4.2, 3.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col.fill;
        ctx.beginPath(); ctx.ellipse(-0.6, 0, 3.6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f2d072'; ctx.lineWidth = 0.85; ctx.stroke();
        ctx.restore();

        // Upright Imperial Tassel Staff (持節旄 — slender bamboo pole + 3 fluttering vermilion plumes)
        ctx.strokeStyle = '#3a2b1c'; ctx.lineWidth = 1.45; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-0.5, -1.5); ctx.lineTo(2.4, -19.5); ctx.stroke();
        ctx.fillStyle = '#e8bd4a';
        ctx.beginPath(); ctx.arc(2.5, -20.2, 1.6, 0, Math.PI * 2); ctx.fill();
        const wave = Math.sin(tSec * 5.2 + (ev.id || 0)) * 1.3;
        for (let t = 0; t < 3; t++) {
          const sy = -17.2 + t * 3.4;
          const sx = 2.0 - t * 0.55;
          const wOff = wave * (0.65 + t * 0.25);
          ctx.fillStyle = '#b8382c';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + 4.4, sy - 0.6 + wOff * 0.5, sx + 7.2, sy + 1.0 + wOff);
          ctx.quadraticCurveTo(sx + 4.0, sy + 2.3 + wOff * 0.4, sx, sy + 1.4);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#f0ca62';
          ctx.beginPath(); ctx.arc(sx + 0.3, sy + 0.6, 0.85, 0, Math.PI * 2); ctx.fill();
        }
        // Compact faction micro-seal floating beside staff (no bulky disk)
        ctx.fillStyle = col.fill;
        ctx.beginPath(); ctx.arc(-6.0, -13.0, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 1.0; ctx.stroke();
        ctx.fillStyle = '#fffaf2'; ctx.font = '700 7.2px "Noto Serif TC", serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ch, -6.0, -12.7);
        ctx.restore();

        state.hitTargets.envoys.push({ envoy: ev, x: p.x, y: p.y - 8, r: 16 });
      }
    }

    // 7) Render Legions in 3 Distinct Visual States (Grouped Garrison / Wild Camp / Marching Formation)
    const stationedByNode = new Map();
    for (const l of state.legions) {
      if (l.disbanded) continue;
      if (l.targetNodeId !== null && l.edgeIdx >= 0) {
        const e = state.edges[l.edgeIdx];
        if (!e) continue;
        if (l.nationId !== state.playerNationId && visMap[e.a] !== 'clear' && visMap[e.b] !== 'clear') continue;
        const p = LGZ.Terrain.samplePolyline(e.pts, l.marchT);
        const pAhead = LGZ.Terrain.samplePolyline(e.pts, Math.max(0, Math.min(1, l.marchT + l.marchDir * 0.03)));
        const angle = Math.atan2(pAhead.y - p.y, pAhead.x - p.x);
        drawMarchingFormation(ctx, state, l, p.x, p.y, angle, e.isSeaLane, tSec);
      } else {
        if (l.nationId !== state.playerNationId && visMap[l.nodeId] !== 'clear') continue;
        if (!stationedByNode.has(l.nodeId)) stationedByNode.set(l.nodeId, []);
        stationedByNode.get(l.nodeId).push(l);
      }
    }

    for (const [nodeId, list] of stationedByNode.entries()) {
      const n = state.nodes[nodeId];
      // Group by faction so hostile stacks don't merge visually
      const byFaction = new Map();
      for (const l of list) {
        if (!byFaction.has(l.nationId)) byFaction.set(l.nationId, []);
        byFaction.get(l.nationId).push(l);
      }
      const bat = state.battles && state.battles[n.id];
      let campIdx = 0;
      for (const [fid, flist] of byFaction.entries()) {
        if (n.level > 0 && fid === n.ownerId) {
          drawCityGarrisonEmblem(ctx, state, n, flist, tSec, !!(bat && bat.defId === fid));
        } else {
          drawWildernessCamp(ctx, state, n, flist, tSec, campIdx++, !!(bat && bat.atkId === fid), !!(bat && bat.defId === fid));
        }
      }
    }

    // 8) Active Battle Indicators (rendered above units so always clickable!)
    for (const n of state.nodes) {
      if (state.battles[n.id] && visMap[n.id] === 'clear') {
        drawBattleIndicator(ctx, state, n, state.battles[n.id], tSec);
      }
    }

    // 9) Birds & Drifting Clouds
    for (const fl of state.birds) {
      const flap = Math.sin(tSec * 7.5 + fl.phase) * 2.2;
      const ang = Math.atan2(fl.vy, fl.vx);
      ctx.save(); ctx.translate(fl.x, fl.y); ctx.rotate(ang);
      for (const o of fl.offsets) {
        ctx.strokeStyle = 'rgba(42, 38, 32, 0.14)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(o.dx - 3 + 12, o.dy - 3 + 14); ctx.quadraticCurveTo(o.dx + 12, o.dy + 14, o.dx - 3 + 12, o.dy + 3 + 14); ctx.stroke();
        ctx.strokeStyle = 'rgba(46, 42, 36, 0.60)'; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(o.dx - 3.5, o.dy - 3.5 + flap * 0.5); ctx.quadraticCurveTo(o.dx + 1, o.dy, o.dx - 3.5, o.dy + 3.5 - flap * 0.5); ctx.stroke();
      }
      ctx.restore();
    }

    const drawSoftCloudPuff = (px, py, rx, ry, rC, gC, bC, alpha) => {
      if (rx <= 1 || ry <= 1 || alpha <= 0.004) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, `rgba(${rC}, ${gC}, ${bC}, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${rC}, ${gC}, ${bC}, ${(alpha * 0.42).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rC}, ${gC}, ${bC}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (const cl of state.clouds) {
      const cScale = 1 + wv.cloudDark * 0.26;
      const rxC = cl.rx * cScale, ryC = cl.ry * cScale;
      if (wv.cloudDark > 0.08) {
        const shA = cl.alpha * 0.28 * wv.cloudDark;
        drawSoftCloudPuff(cl.x + 24, cl.y + 30, rxC * 0.85, ryC * 0.78, 62, 74, 84, shA);
        drawSoftCloudPuff(cl.x + 24 - rxC * 0.34, cl.y + 32, rxC * 0.55, ryC * 0.52, 62, 74, 84, shA * 0.75);
      }
      const cR = Math.round(255 - wv.cloudDark * 48);
      const cG = Math.round(253 - wv.cloudDark * 38);
      const cB = Math.round(248 - wv.cloudDark * 26);
      const cA = Math.min(0.52, cl.alpha * (1 + wv.cloudDark * 0.42));
      drawSoftCloudPuff(cl.x, cl.y, rxC * 0.84, ryC * 0.82, cR, cG, cB, cA);
      drawSoftCloudPuff(cl.x - rxC * 0.36, cl.y + ryC * 0.12, rxC * 0.56, ryC * 0.60, cR, cG, cB, cA * 0.78);
      drawSoftCloudPuff(cl.x + rxC * 0.34, cl.y - ryC * 0.10, rxC * 0.52, ryC * 0.54, cR, cG, cB, cA * 0.72);
    }

    // 10) Fog of War (Offscreen punch-out mask so shroud never buries adjacent clear/mist nodes)
    if (cfg.fog !== 'open') {
      const fs = 0.25;
      const fw = Math.max(1, Math.ceil((state.worldW || 2400) * fs));
      const fh = Math.max(1, Math.ceil((state.worldH || 1600) * fs));
      if (!state.fogCanvas || state.fogCanvas.width !== fw || state.fogCanvas.height !== fh) {
        state.fogCanvas = document.createElement('canvas');
        state.fogCanvas.width = fw;
        state.fogCanvas.height = fh;
      }
      const fctx = state.fogCanvas.getContext('2d');
      if (fctx) {
        fctx.clearRect(0, 0, fw, fh);
        fctx.globalCompositeOperation = 'source-over';
        let hasShroud = false;
        for (const n of state.nodes) {
          if (visMap[n.id] !== 'shroud') continue;
          hasShroud = true;
          const fx = n.x * fs, fy = n.y * fs, fr = 245 * fs;
          const g = fctx.createRadialGradient(fx, fy, 16 * fs, fx, fy, fr);
          g.addColorStop(0, 'rgba(238, 234, 226, 0.96)');
          g.addColorStop(0.62, 'rgba(238, 234, 226, 0.82)');
          g.addColorStop(1, 'rgba(238, 234, 226, 0)');
          fctx.fillStyle = g;
          fctx.beginPath(); fctx.arc(fx, fy, fr, 0, Math.PI * 2); fctx.fill();
        }
        if (hasShroud) {
          fctx.globalCompositeOperation = 'destination-out';
          for (const n of state.nodes) {
            const vis = visMap[n.id];
            if (vis === 'shroud') continue;
            const fx = n.x * fs, fy = n.y * fs;
            const fr = (vis === 'clear' ? 140 : 92) * fs;
            const g = fctx.createRadialGradient(fx, fy, 18 * fs, fx, fy, fr);
            g.addColorStop(0, vis === 'clear' ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0.88)');
            g.addColorStop(0.68, vis === 'clear' ? 'rgba(0,0,0,0.88)' : 'rgba(0,0,0,0.55)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            fctx.fillStyle = g;
            fctx.beginPath(); fctx.arc(fx, fy, fr, 0, Math.PI * 2); fctx.fill();
          }
          fctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(state.fogCanvas, 0, 0, state.worldW || 2400, state.worldH || 1600);
        }
      }
      for (const n of state.nodes) {
        if (visMap[n.id] !== 'mist') continue;
        ctx.save();
        const grad = ctx.createRadialGradient(n.x, n.y, 18, n.x, n.y, 125);
        grad.addColorStop(0, 'rgba(246, 242, 234, 0.34)');
        grad.addColorStop(1, 'rgba(246, 242, 234, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(n.x, n.y, 125, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 10.5) World-Space Floating Trade / Chronicle Seal Slips (e.g. 互市 ＋N 金)
    const _nowPerf = performance.now();
    const _dtFloat = state._lastFloatPerf ? Math.min(0.1, Math.max(0.001, (_nowPerf - state._lastFloatPerf) / 1000)) : 0.016;
    state._lastFloatPerf = _nowPerf;
    if (state.floatTexts && state.floatTexts.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11px "Noto Serif TC", serif';
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.age = (ft.age || 0) + _dtFloat;
        const dur = ft.dur || 2.5;
        if (ft.age >= dur) { state.floatTexts.splice(i, 1); continue; }
        const prog = ft.age / dur;
        const fadeIn = Math.min(1, prog / 0.12);
        const fadeOut = prog < 0.72 ? 1 : Math.max(0, 1 - (prog - 0.72) / 0.28);
        const alpha = fadeIn * fadeOut;
        const fy = ft.y - ft.age * 11;
        const tw = ctx.measureText(ft.text).width;
        const bw = tw + 14;
        const bh = 20;
        const bx = ft.x - bw * 0.5;
        const by = fy - bh * 0.5;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(248, 243, 232, 0.92)';
        ctx.strokeStyle = 'rgba(166, 124, 46, 0.52)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ft.color || '#7d5616';
        ctx.fillText(ft.text, ft.x, fy + 0.5);
      }
      ctx.restore();
    }

    ctx.restore();

    // 11) Screen-space Layered Weather, Seasonal Atmosphere, Disasters & Ritual-Law Lighting
    if (wv.droughtMix > 0.03) {
      ctx.fillStyle = `rgba(214, 168, 96, ${(0.115 * wv.droughtMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (wv.autumnMix > 0.02) {
      ctx.fillStyle = `rgba(255, 234, 186, ${(0.055 * wv.autumnMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (wv.winterMix > 0.02) {
      ctx.fillStyle = `rgba(218, 232, 248, ${(0.085 * wv.winterMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (wv.rainAlpha > 0.02) {
      const rA = Math.min(1.4, wv.rainAlpha);
      ctx.fillStyle = `rgba(74, 98, 120, ${((0.08 + wv.stormAlpha * 0.06) * rA).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.save();
      // Oppressive storm-cloud vignette during 豪雨
      if (wv.stormAlpha > 0.15) {
        const sg = ctx.createRadialGradient(vw * 0.5, vh * 0.52, Math.min(vw, vh) * 0.22, vw * 0.5, vh * 0.52, Math.max(vw, vh) * 0.74);
        sg.addColorStop(0, 'rgba(26, 38, 52, 0)');
        sg.addColorStop(1, `rgba(24, 36, 50, ${(0.28 * wv.stormAlpha).toFixed(3)})`);
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, vw, vh);
        // Periodic soft distant lightning flash (~every 8.5s)
        const lCycle = (tSec * 0.118) % 1;
        if (lCycle > 0.965) {
          const lPulse = Math.sin(((lCycle - 0.965) / 0.035) * Math.PI);
          ctx.fillStyle = `rgba(232, 244, 255, ${(0.22 * lPulse * wv.stormAlpha).toFixed(3)})`;
          ctx.fillRect(0, 0, vw, vh);
        }
      }
      const farCnt = wv.stormAlpha > 0.25 ? 92 : 48;
      const nearCnt = wv.stormAlpha > 0.25 ? 98 : 52;
      const windX = wv.stormAlpha > 0.25 ? 15 : 5;
      // Far light rain layer
      ctx.strokeStyle = `rgba(154, 184, 206, ${(0.24 * Math.min(1.25, rA)).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      for (let i = 0; i < farCnt; i++) {
        const rx = ((i * 191 + tSec * (175 + wv.stormAlpha * 115)) % (vw + 60)) - 30;
        const ry = ((i * 263 + tSec * (325 + wv.stormAlpha * 135)) % (vh + 60)) - 30;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - windX, ry + 16); ctx.stroke();
      }
      // Near rain streaks
      ctx.strokeStyle = `rgba(126, 166, 192, ${(0.38 * Math.min(1.25, rA)).toFixed(3)})`;
      ctx.lineWidth = 1.3 + wv.stormAlpha * 0.45;
      for (let i = 0; i < nearCnt; i++) {
        const rx = ((i * 173 + tSec * (265 + wv.stormAlpha * 155)) % (vw + 60)) - 30;
        const ry = ((i * 251 + tSec * (460 + wv.stormAlpha * 180)) % (vh + 60)) - 30;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - (windX + 4), ry + 24); ctx.stroke();
      }
      // Ground/water rain ripples (more prominent in storm)
      const ripCnt = wv.stormAlpha > 0.25 ? 24 : 14;
      ctx.strokeStyle = `rgba(225, 242, 250, ${(0.32 * Math.min(1.2, rA)).toFixed(3)})`;
      ctx.lineWidth = wv.stormAlpha > 0.25 ? 1.05 : 0.8;
      for (let i = 0; i < ripCnt; i++) {
        const phase = (tSec * 1.55 + i * 0.37) % 1;
        const px = ((i * 317 + Math.floor(tSec * 1.55 + i * 0.37) * 97) % vw);
        const py = ((i * 223 + Math.floor(tSec * 1.55 + i * 0.37) * 71) % vh);
        ctx.globalAlpha = (1 - phase) * Math.min(1.15, rA) * (wv.stormAlpha > 0.25 ? 0.60 : 0.45);
        ctx.beginPath(); ctx.ellipse(px, py, 2.5 + phase * (10 + wv.stormAlpha * 5), 1.2 + phase * (5 + wv.stormAlpha * 2.5), 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (wv.snowAlpha > 0.02) {
      const sA = Math.min(1.3, wv.snowAlpha);
      const gust = 1 + wv.blizzardAlpha * 3.0;
      const flakeCnt = wv.blizzardAlpha > 0.2 ? 136 : 74;
      ctx.save();
      for (let i = 0; i < flakeCnt; i++) {
        const near = i % 3 === 0;
        const spdY = (near ? (44 + (i % 4) * 8) : (24 + (i % 4) * 5)) * (1 + wv.blizzardAlpha * 0.78);
        const sx = ((i * 197 + Math.sin(tSec * (near ? 0.9 : 0.55) + i) * (near ? 34 : 20) + tSec * (near ? 26 : 15) * gust) % (vw + 24)) - 12;
        const sy = ((i * 239 + tSec * spdY) % (vh + 24)) - 12;
        ctx.fillStyle = `rgba(255, 255, 255, ${((near ? 0.84 : 0.52) * Math.min(1.15, sA)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, near ? (1.9 + (i % 3) * 0.72) : (1.2 + (i % 2) * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11b) 4 Seasonal Secondary Disasters VFX (Dramatic Calamity Layer)
    if (wv.locustAlpha > 0.03) {
      ctx.save();
      ctx.fillStyle = `rgba(122, 92, 38, ${(0.18 * wv.locustAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      const lg = ctx.createLinearGradient(0, 0, 0, vh * 0.45);
      lg.addColorStop(0, `rgba(74, 54, 22, ${(0.22 * wv.locustAlpha).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(74, 54, 22, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, vw, vh * 0.45);
      for (let i = 0; i < 130; i++) {
        const near = i % 3 === 0;
        const lx = ((i * 181 + tSec * ((near ? 210 : 140) + (i % 5) * 32)) % (vw + 48)) - 24;
        const ly = ((i * 227 + Math.sin(tSec * 5.2 + i) * 22 + tSec * (32 + (i % 3) * 14)) % (vh + 48)) - 24;
        ctx.fillStyle = `rgba(52, 38, 18, ${((near ? 0.62 : 0.38) * wv.locustAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(lx, ly, (near ? 4.4 : 2.8) + (i % 2), near ? 1.6 : 1.1, 0.25 + Math.sin(tSec * 16 + i) * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (wv.wildfireAlpha > 0.03) {
      ctx.save();
      const pulse = 0.86 + Math.sin(tSec * 3.2) * 0.14;
      // Smoky scorched amber haze
      ctx.fillStyle = `rgba(116, 48, 20, ${(0.13 * wv.wildfireAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      // Flickering crimson-orange perimeter vignette
      const wvg = ctx.createRadialGradient(vw * 0.5, vh * 0.48, Math.min(vw, vh) * 0.24, vw * 0.5, vh * 0.48, Math.max(vw, vh) * 0.74);
      wvg.addColorStop(0, 'rgba(180, 62, 22, 0)');
      wvg.addColorStop(1, `rgba(168, 52, 18, ${(0.26 * pulse * wv.wildfireAlpha).toFixed(3)})`);
      ctx.fillStyle = wvg;
      ctx.fillRect(0, 0, vw, vh);
      // Leaping bottom wildfire glow
      const fg = ctx.createLinearGradient(0, vh * 0.48, 0, vh);
      fg.addColorStop(0, 'rgba(208, 78, 28, 0)');
      fg.addColorStop(1, `rgba(218, 76, 26, ${(0.26 * pulse * wv.wildfireAlpha).toFixed(3)})`);
      ctx.fillStyle = fg;
      ctx.fillRect(0, vh * 0.48, vw, vh * 0.52);
      // Drifting dark ash flakes
      for (let i = 0; i < 32; i++) {
        const ax = ((i * 251 + Math.sin(tSec * 1.1 + i) * 38 + tSec * 34) % (vw + 30)) - 15;
        const ay = ((i * 183 + tSec * (26 + (i % 4) * 9)) % (vh + 30)) - 15;
        ctx.fillStyle = `rgba(42, 32, 28, ${(0.44 * wv.wildfireAlpha).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(ax, ay, 2.4 + (i % 2), 1.2, tSec * 1.4 + i, 0, Math.PI * 2); ctx.fill();
      }
      // Bright rising embers & sparks
      for (let i = 0; i < 78; i++) {
        const ex = ((i * 229 + Math.sin(tSec * 1.6 + i) * 38 + tSec * 28) % (vw + 24)) - 12;
        const ey = vh - (((i * 197 + tSec * (46 + (i % 5) * 16)) % (vh + 24)) - 12);
        const flicker = 0.55 + Math.sin(tSec * 9.5 + i * 2.1) * 0.45;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 220, 112, ${(0.86 * flicker * wv.wildfireAlpha).toFixed(3)})`
          : `rgba(242, 106, 38, ${(0.76 * flicker * wv.wildfireAlpha).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(ex, ey, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (wv.plagueAlpha > 0.03) {
      ctx.save();
      const pg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.18, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
      pg.addColorStop(0, 'rgba(54, 108, 96, 0)');
      pg.addColorStop(1, `rgba(44, 96, 86, ${(0.28 * wv.plagueAlpha).toFixed(3)})`);
      ctx.fillStyle = pg;
      ctx.fillRect(0, 0, vw, vh);
      for (let i = 0; i < 16; i++) {
        const mx = ((i * 263 + tSec * (16 + (i % 3) * 6)) % (vw + 240)) - 120;
        const my = ((i * 179 + Math.sin(tSec * 0.45 + i * 1.3) * 34) % vh);
        const mr = 72 + (i % 4) * 26;
        const tilt = ((i % 5) - 2) * 0.14 + Math.sin(tSec * 0.25 + i) * 0.06;
        const baseA = 0.16 * wv.plagueAlpha;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(tilt);
        const lobes = [
          [0, 0, mr * 1.15, mr * 0.62, baseA],
          [-mr * 0.48, mr * 0.16, mr * 0.78, mr * 0.48, baseA * 0.78],
          [mr * 0.52, -mr * 0.14, mr * 0.72, mr * 0.46, baseA * 0.72]
        ];
        for (const [ox, oy, rx, ry, la] of lobes) {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(1, ry / rx);
          const mg = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
          mg.addColorStop(0, `rgba(76, 138, 120, ${la.toFixed(3)})`);
          mg.addColorStop(0.55, `rgba(76, 138, 120, ${(la * 0.42).toFixed(3)})`);
          mg.addColorStop(1, 'rgba(76, 138, 120, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.restore();
    }
    if (wv.blizzardAlpha > 0.03) {
      ctx.save();
      const bg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.22, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.74);
      bg.addColorStop(0, 'rgba(220, 236, 248, 0)');
      bg.addColorStop(1, `rgba(206, 228, 246, ${(0.46 * wv.blizzardAlpha).toFixed(3)})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);
      ctx.strokeStyle = `rgba(244, 250, 255, ${(0.34 * wv.blizzardAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 42; i++) {
        const wx = ((i * 241 + tSec * 440) % (vw + 140)) - 70;
        const wy = ((i * 173 + tSec * 92) % (vh + 40)) - 20;
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 62, wy + 12); ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle seasonal drifting petals (Spring clear) or autumn leaves (Autumn)
    if (sIdx === 0 && wv.rainAlpha < 0.35 && wv.locustAlpha < 0.25) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const px = ((i * 271 + Math.sin(tSec * 0.6 + i) * 42 + tSec * 28) % (vw + 24)) - 12;
        const py = ((i * 193 + tSec * (18 + (i % 4) * 4)) % (vh + 24)) - 12;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 238, 240, 0.52)' : 'rgba(252, 248, 238, 0.48)';
        ctx.beginPath(); ctx.ellipse(px, py, 2.4, 1.3, tSec + i, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (wv.autumnMix > 0.25) {
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const lx = ((i * 283 + Math.sin(tSec * 0.8 + i) * 38 + tSec * 34) % (vw + 24)) - 12;
        const ly = ((i * 211 + tSec * (24 + (i % 4) * 5)) % (vh + 24)) - 12;
        ctx.fillStyle = i % 2 === 0 ? `rgba(202, 134, 52, ${(0.52 * wv.autumnMix).toFixed(2)})` : `rgba(176, 78, 48, ${(0.48 * wv.autumnMix).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(lx, ly, 3.0, 1.5, tSec * 1.3 + i, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 11c) 4-Tier Ritual Law Map Lighting (60+ Daylight / 40-59 Slanted Dusk / 20-39 Smoky Crimson Dusk / 0-19 Ash-Ink Desolation + Embers)
    if (wv.ritualDusk > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(246, 212, 156, ${(0.36 * wv.ritualDusk).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'source-over';
      // Slanted evening-sun directional wash (warm apricot-gold from west fading to rose-amber east)
      const sunG = ctx.createLinearGradient(0, 0, vw, vh * 0.85);
      sunG.addColorStop(0, `rgba(236, 152, 66, ${(0.15 * wv.ritualDusk).toFixed(3)})`);
      sunG.addColorStop(0.55, `rgba(216, 134, 68, ${(0.06 * wv.ritualDusk).toFixed(3)})`);
      sunG.addColorStop(1, `rgba(142, 86, 62, ${(0.10 * wv.ritualDusk).toFixed(3)})`);
      ctx.fillStyle = sunG;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
    if (wv.ritualGloom > 0.02) {
      // 20-39: Smoky Crimson Dusk (烽煙暮霞 — deeper ochre-rose twilight descending from slanted dusk)
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(214, 166, 140, ${(0.36 * wv.ritualGloom).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'source-over';
      const duskG = ctx.createLinearGradient(0, 0, vw, vh * 0.9);
      duskG.addColorStop(0, `rgba(182, 88, 56, ${(0.16 * wv.ritualGloom).toFixed(3)})`);
      duskG.addColorStop(0.55, `rgba(136, 76, 58, ${(0.08 * wv.ritualGloom).toFixed(3)})`);
      duskG.addColorStop(1, `rgba(76, 48, 52, ${(0.14 * wv.ritualGloom).toFixed(3)})`);
      ctx.fillStyle = duskG;
      ctx.fillRect(0, 0, vw, vh);
      const gg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.28, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.78);
      gg.addColorStop(0, 'rgba(54, 30, 26, 0)');
      gg.addColorStop(1, `rgba(54, 30, 26, ${(0.18 * wv.ritualGloom).toFixed(3)})`);
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, vw, vh);
      // Subtle smoky war-dust motes drifting in dusk air
      for (let i = 0; i < 16; i++) {
        const dx = ((i * 257 + Math.sin(tSec * 0.45 + i) * 30 + tSec * 16) % (vw + 30)) - 15;
        const dy = ((i * 199 + tSec * (9 + (i % 3) * 4)) % (vh + 30)) - 15;
        ctx.fillStyle = `rgba(128, 78, 56, ${((0.18 + (i % 3) * 0.06) * wv.ritualGloom).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(dx, dy, 1.4 + (i % 2) * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (wv.nightMix > 0.02) {
      // 0-19: Ash-Ink Desolation (灰燼枯世 — drains landscape color into cold ink-ash while preserving full map/label legibility)
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = `rgba(128, 128, 128, ${(0.84 * wv.nightMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(198, 202, 208, ${(0.28 * wv.nightMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(68, 74, 82, ${(0.09 * wv.nightMix).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      const ng = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.26, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.80);
      ng.addColorStop(0, 'rgba(30, 34, 40, 0)');
      ng.addColorStop(1, `rgba(30, 34, 40, ${(0.26 * wv.nightMix).toFixed(3)})`);
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, vw, vh);

      // Drifting pale & charred ash flakes (飄飛灰燼)
      for (let i = 0; i < 46; i++) {
        const near = i % 3 === 0;
        const ax = ((i * 223 + Math.sin(tSec * (near ? 0.85 : 0.5) + i * 1.3) * (near ? 36 : 22) + tSec * (near ? 24 : 13)) % (vw + 32)) - 16;
        const ay = ((i * 191 + tSec * (near ? 22 : 12) + Math.cos(tSec * 0.7 + i) * 8) % (vh + 32)) - 16;
        const rot = tSec * (near ? 0.9 : 0.5) + i;
        if (i % 5 === 0) {
          ctx.fillStyle = `rgba(232, 228, 220, ${((near ? 0.52 : 0.34) * wv.nightMix).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(58, 56, 54, ${((near ? 0.42 : 0.26) * wv.nightMix).toFixed(3)})`;
        }
        ctx.beginPath();
        ctx.ellipse(ax, ay, near ? 2.2 : 1.5, near ? 1.0 : 0.75, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle stray warm cinders drifting upward (零星餘燼)
      for (let i = 0; i < 10; i++) {
        const cx = ((i * 311 + Math.sin(tSec * 1.1 + i * 2.1) * 28 + tSec * 18) % (vw + 24)) - 12;
        const cy = vh - (((i * 241 + tSec * (18 + (i % 3) * 7)) % (vh + 24)) - 12);
        const flk = 0.55 + Math.sin(tSec * 6.5 + i * 2.7) * 0.45;
        ctx.fillStyle = `rgba(238, 122, 48, ${(0.56 * flk * wv.nightMix).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(cx, cy, 1.35 + (i % 2) * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Vivid Warm Firelight, City Embers & Marching Torches (rendered AFTER desaturation so fire pops against the ash world!)
    const lanternMix = Math.min(1, wv.nightMix + wv.ritualGloom * 0.26);
    if (lanternMix > 0.04) {
      ctx.save();
      const z = state.cam.zoom;
      for (const n of state.nodes) {
        if (visMap[n.id] === 'shroud') continue;
        const sx = (n.x - state.cam.x) * z + vw * 0.5;
        const sy = (n.y - state.cam.y) * z + vh * 0.5;
        if (sx < -100 || sx > vw + 100 || sy < -100 || sy > vh + 100) continue;
        const inBat = !!(state.battles && state.battles[n.id]);
        if (inBat) {
          // Pulsing battle beacon firelight + rising sparks (vermilion-orange pops vividly on ash parchment)
          ctx.globalCompositeOperation = 'source-over';
          const fRad = Math.max(18, (54 + Math.sin(tSec * 9.2 + n.id) * 8) * z);
          const fg = ctx.createRadialGradient(sx, sy, 2, sx, sy, fRad);
          fg.addColorStop(0, `rgba(255, 142, 42, ${(0.52 * lanternMix).toFixed(3)})`);
          fg.addColorStop(0.42, `rgba(218, 66, 26, ${(0.30 * lanternMix).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(196, 48, 18, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(sx, sy, fRad, 0, Math.PI * 2); ctx.fill();
          for (let k = 0; k < 6; k++) {
            const ang = (k * 1.05) + n.id * 0.7;
            const dist = (6 + ((k * 7) % 14)) * z;
            const rise = ((tSec * 15 + k * 4.5 + n.id) % 12) * z;
            const px = sx + Math.cos(ang + Math.sin(tSec * 4 + k) * 0.25) * dist;
            const py = sy + Math.sin(ang) * dist * 0.55 - rise;
            const flk = 0.55 + Math.sin(tSec * 13 + k * 2.3 + n.id) * 0.45;
            ctx.fillStyle = `rgba(255, 198, 72, ${(0.88 * flk * lanternMix).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(px, py, Math.max(1.3, 1.9 * z), 0, Math.PI * 2); ctx.fill();
          }
        } else if (n.level > 0) {
          const isCap = n.ownerId >= 0 && state.nations[n.ownerId] && state.nations[n.ownerId].capitalId === n.id;
          // 1) Soft warm candle-gold city lantern haze (燈火微暈 — serene gold instead of fiery orange)
          ctx.globalCompositeOperation = 'source-over';
          const baseR = Math.max(12, (isCap ? 34 : (n.level >= 3 ? 28 : (n.level === 2 ? 22 : 17))) * z);
          const breathe = 0.90 + Math.sin(tSec * 1.8 + n.id * 1.7) * 0.10;
          const lg = ctx.createRadialGradient(sx, sy, 2, sx, sy, baseR);
          lg.addColorStop(0, `rgba(255, 228, 152, ${((isCap ? 0.28 : 0.21) * breathe * lanternMix).toFixed(3)})`);
          lg.addColorStop(0.55, `rgba(236, 186, 92, ${((isCap ? 0.12 : 0.08) * breathe * lanternMix).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(214, 162, 72, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(sx, sy, baseR, 0, Math.PI * 2); ctx.fill();

          // 2) Architectural Gatehouse Palace Lanterns + Neat Lit Windows (城門宮燈與萬家燈火)
          if (wv.nightMix > 0.08) {
            const lamps = isCap
              ? [[-4.8, 3.8, 1.35], [4.8, 3.8, 1.35], [-10.5, -1.2, 1.0], [0, -5.2, 1.2], [10.5, -1.2, 1.0], [-6.2, -5.8, 0.95], [6.2, -5.8, 0.95]]
              : (n.level >= 3
                ? [[-4.2, 3.4, 1.2], [4.2, 3.4, 1.2], [-8.8, -1.5, 0.95], [0, -4.4, 1.05], [8.8, -1.5, 0.95]]
                : (n.level === 2
                  ? [[-3.6, 3.0, 1.1], [3.6, 3.0, 1.1], [-5.2, -2.6, 0.9], [5.2, -2.6, 0.9]]
                  : [[-3.0, 2.4, 1.05], [3.0, 2.4, 1.05], [0, -2.8, 0.95]]));
            for (let k = 0; k < lamps.length; k++) {
              const [ox, oy, scL] = lamps[k];
              const lx = sx + ox * z;
              const ly = sy + oy * z;
              const dFlk = 0.80 + Math.sin(tSec * (1.7 + (k % 3) * 0.65) + n.id * 2.1 + k * 1.7) * 0.20;
              const dr = Math.max(1.1, 1.35 * scL * z);
              // Warm golden lantern halo
              ctx.fillStyle = `rgba(248, 198, 92, ${(0.36 * dFlk * wv.nightMix).toFixed(3)})`;
              ctx.beginPath(); ctx.arc(lx, ly, dr * 2.5, 0, Math.PI * 2); ctx.fill();
              // Crisp cream-gold lantern core (rounded bead)
              ctx.fillStyle = `rgba(255, 246, 206, ${(0.95 * dFlk * wv.nightMix).toFixed(3)})`;
              ctx.beginPath(); ctx.roundRect(lx - dr * 0.72, ly - dr * 0.9, dr * 1.44, dr * 1.8, dr * 0.55); ctx.fill();
            }
          }
        }
      }

      // Marching legion torches (行軍火把)
      if (wv.nightMix > 0.12 && state.legions && LGZ.Terrain && LGZ.Terrain.samplePolyline) {
        ctx.globalCompositeOperation = 'source-over';
        for (const l of state.legions) {
          if (l.disbanded || l.targetNodeId === null || l.edgeIdx < 0) continue;
          const e = state.edges[l.edgeIdx];
          if (!e) continue;
          if (l.nationId !== state.playerNationId && visMap[e.a] !== 'clear' && visMap[e.b] !== 'clear') continue;
          const p = LGZ.Terrain.samplePolyline(e.pts, l.marchT);
          const sx = (p.x - state.cam.x) * z + vw * 0.5;
          const sy = (p.y - state.cam.y) * z + vh * 0.5;
          if (sx < -40 || sx > vw + 40 || sy < -40 || sy > vh + 40) continue;
          const flk = 0.72 + Math.sin(tSec * 7.5 + l.id * 2.3) * 0.28;
          ctx.fillStyle = `rgba(232, 92, 28, ${(0.44 * flk * wv.nightMix).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(4.5, 8.2 * z), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255, 218, 122, ${(0.92 * flk * wv.nightMix).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.3, 1.9 * z), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

  }

  LGZ.Renderer = { renderMap };
})();
