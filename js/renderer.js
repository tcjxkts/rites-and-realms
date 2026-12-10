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

  function drawFactionIsoPrism(ctx, cx, cy, rw, rh, h, pal) {
    ctx.fillStyle = 'rgba(30, 26, 20, 0.16)';
    ctx.beginPath();
    ctx.moveTo(cx, cy + rh);
    ctx.lineTo(cx + rw + h * 0.45, cy + h * 0.28);
    ctx.lineTo(cx + h * 0.45, cy - rh + h * 0.28);
    ctx.lineTo(cx - rw, cy);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.wallL;
    ctx.beginPath();
    ctx.moveTo(cx - rw, cy); ctx.lineTo(cx, cy + rh);
    ctx.lineTo(cx, cy + rh - h); ctx.lineTo(cx - rw, cy - h);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.wallR;
    ctx.beginPath();
    ctx.moveTo(cx + rw, cy); ctx.lineTo(cx, cy + rh);
    ctx.lineTo(cx, cy + rh - h); ctx.lineTo(cx + rw, cy - h);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.roof;
    ctx.beginPath();
    ctx.moveTo(cx, cy - rh - h); ctx.lineTo(cx + rw, cy - h);
    ctx.lineTo(cx, cy + rh - h); ctx.lineTo(cx - rw, cy - h);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 252, 244, 0.62)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(cx - rw, cy - h); ctx.lineTo(cx, cy - rh - h); ctx.lineTo(cx + rw, cy - h);
    ctx.stroke();
  }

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

    if (hasFarm && n.farmPlots) {
      const seasonIdx = (state.seasonIdx !== undefined ? state.seasonIdx : 0);
      ctx.save();
      ctx.fillStyle = T.seasonalFarmColors[seasonIdx];
      ctx.strokeStyle = 'rgba(92, 82, 58, 0.20)';
      ctx.lineWidth = 0.65;
      const farmLvl = (n.buildings.find(b => b.type === 'farm') || { level: 1 }).level;
      const plotCount = Math.min(n.farmPlots.length, 1 + farmLvl);
      for (let i = 0; i < plotCount; i++) {
        const fp = n.farmPlots[i];
        let ang = fp.ang;
        let fx = n.x + Math.cos(ang) * fp.dist;
        let fy = n.y + Math.sin(ang) * fp.dist;
        if (!isFarmLand(fx, fy)) {
          // Try mirrored/shifted angles on land before skipping
          let found = false;
          for (const off of [Math.PI, Math.PI * 0.5, -Math.PI * 0.5, Math.PI * 0.75, -Math.PI * 0.75]) {
            const tx = n.x + Math.cos(ang + off) * fp.dist;
            const ty = n.y + Math.sin(ang + off) * fp.dist;
            if (isFarmLand(tx, ty)) { fx = tx; fy = ty; ang = ang + off; found = true; break; }
          }
          if (!found) continue;
        }
        ctx.save();
        ctx.translate(fx, fy); ctx.rotate(fp.rot);
        ctx.fillRect(-fp.w * 0.5, -fp.h * 0.5, fp.w, fp.h);
        ctx.strokeRect(-fp.w * 0.5, -fp.h * 0.5, fp.w, fp.h);
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.translate(n.x, n.y);

    // Frameless Soft Ground Shadow
    const plinthR = n.level >= 3 ? 28 : (n.level === 2 || n.isPass ? 23 : 19);
    const baseG = ctx.createRadialGradient(0, 4, 2, 0, 4, plinthR);
    baseG.addColorStop(0, 'rgba(38, 32, 24, 0.16)');
    baseG.addColorStop(0.65, 'rgba(38, 32, 24, 0.06)');
    baseG.addColorStop(1, 'rgba(38, 32, 24, 0)');
    ctx.fillStyle = baseG;
    ctx.beginPath(); ctx.ellipse(0, 4, plinthR, plinthR * 0.62, 0, 0, Math.PI * 2); ctx.fill();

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
    const drawCrenellatedWall = (rx, ry, cy, stoneMode, openFront) => {
      ctx.save();
      const startA = openFront ? Math.PI * 0.72 : 0;
      const endA = openFront ? Math.PI * 2.28 : Math.PI * 2;
      ctx.strokeStyle = stoneMode ? '#4a5560' : 'rgba(138, 114, 82, 0.85)';
      ctx.lineWidth = stoneMode ? 3.2 : 2.1;
      ctx.beginPath();
      ctx.ellipse(0, cy, rx, ry, 0, startA, endA);
      ctx.stroke();
      ctx.strokeStyle = stoneMode ? '#cfd6dc' : 'rgba(222, 206, 178, 0.72)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, cy - 1.1, rx - 0.6, ry - 0.4, 0, startA, endA);
      ctx.stroke();
      if (stoneMode) {
        const steps = 12;
        ctx.fillStyle = '#5c6975';
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          if (openFront && a > Math.PI * 0.28 && a < Math.PI * 0.72) continue;
          const mx = Math.cos(a) * rx;
          const my = cy + Math.sin(a) * ry - 1.6;
          ctx.fillRect(mx - 1.3, my - 1.3, 2.6, 2.3);
        }
      }
      ctx.restore();
    };
    const drawPitchedRoof = (cx, topY, halfW, h, ridgeGold) => {
      ctx.save();
      ctx.fillStyle = pal.stroke;
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 1.8, topY + 0.5);
      ctx.quadraticCurveTo(cx - halfW * 0.35, topY - h * 0.45, cx, topY - h);
      ctx.quadraticCurveTo(cx + halfW * 0.35, topY - h * 0.45, cx + halfW + 1.8, topY + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ridgeGold ? '#e8bd4a' : 'rgba(255, 248, 232, 0.62)';
      ctx.lineWidth = ridgeGold ? 1.4 : 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.42, topY - h + 0.8);
      ctx.lineTo(cx + halfW * 0.42, topY - h + 0.8);
      ctx.stroke();
      ctx.restore();
    };

    if (n.isPass) {
      // Flanking ink mountain rocks
      ctx.save();
      ctx.fillStyle = 'rgba(72, 68, 62, 0.52)';
      ctx.strokeStyle = 'rgba(48, 44, 38, 0.68)';
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(-24, 9); ctx.lineTo(-17, -7); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, 9); ctx.lineTo(17, -8); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      // Thick enclosing blue-stone wall ring with crenellations
      drawCrenellatedWall(plinthR - 1.2, (plinthR - 1.2) * 0.58, 3.2, true, false);
      // Twin watchtowers + central gatehouse
      drawFactionIsoPrism(ctx, -9.8, 2.2, 6.4, 3.9, 18.5, pal);
      drawFactionIsoPrism(ctx, 9.8, 2.2, 6.4, 3.9, 18.5, pal);
      drawFactionIsoPrism(ctx, 0, 2.5, 7.6, 3.8, 11.2, pal);
      drawPitchedRoof(-9.8, -16.3, 6.2, 4.4, false);
      drawPitchedRoof(9.8, -16.3, 6.2, 4.4, false);
      drawPitchedRoof(0, -8.7, 7.6, 4.6, isCapital);
      // Dark arched gate tunnel
      ctx.save();
      ctx.fillStyle = '#1b1815';
      ctx.beginPath();
      ctx.arc(0, 2.4, 3.1, Math.PI, 0);
      ctx.lineTo(3.1, 6.4);
      ctx.lineTo(-3.1, 6.4);
      ctx.closePath();
      ctx.fill();
      // Subtle beacon embers (brighter during battle)
      const inBat = !!state.battles[n.id];
      const emberAlpha = inBat ? (0.72 + Math.sin(tSec * 9) * 0.25) : (0.36 + Math.sin(tSec * 3.2 + n.id) * 0.14);
      const emberR = inBat ? 3.2 : 1.9;
      [-9.8, 9.8].forEach(bx => {
        const bg = ctx.createRadialGradient(bx, -21.2, 0.3, bx, -21.2, emberR * 2.2);
        bg.addColorStop(0, `rgba(255, 198, 72, ${emberAlpha})`);
        bg.addColorStop(0.55, `rgba(224, 92, 36, ${emberAlpha * 0.7})`);
        bg.addColorStop(1, 'rgba(224, 92, 36, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, -21.2, emberR * 2.2, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    } else if (n.level === 1) {
      // Lv.1 Town: open-front earthen rampart (upgrades to stone wall with defense building)
      drawCrenellatedWall(plinthR - 2.2, (plinthR - 2.2) * 0.56, 4.2, hasDefWall, !hasDefWall);
      drawFactionIsoPrism(ctx, -5.2, 2.2, 6.2, 3.7, 7.5, pal);
      drawFactionIsoPrism(ctx, 5.2, 4.5, 5.8, 3.5, 11.2, pal);
      drawPitchedRoof(5.2, -6.7, 5.6, 3.8, isCapital);
    } else if (n.level === 2) {
      // Lv.2 City: closed wall + pitched main hall roof
      drawCrenellatedWall(plinthR - 1.8, (plinthR - 1.8) * 0.57, 4.0, hasDefWall, false);
      drawFactionIsoPrism(ctx, 0, -2.5, 7.0, 4.2, 9.5, pal);
      drawFactionIsoPrism(ctx, -9.2, 3.5, 6.2, 3.7, 12.0, pal);
      drawFactionIsoPrism(ctx, 9.2, 3.5, 6.2, 3.7, 10.8, pal);
      drawFactionIsoPrism(ctx, 0, 8, 7.2, 4.3, 15.5, pal);
      drawPitchedRoof(0, -7.5, 7.2, 4.6, isCapital);
    } else {
      // Lv.3 Metropolis: thick crenellated stone wall + double-eave swept palace roof
      drawCrenellatedWall(plinthR - 1.4, (plinthR - 1.4) * 0.58, 3.8, true, false);
      drawFactionIsoPrism(ctx, -10.5, 0, 6.4, 3.8, 12.0, pal);
      drawFactionIsoPrism(ctx, 10.5, 0, 6.4, 3.8, 12.0, pal);
      drawFactionIsoPrism(ctx, 0, 2, 9.6, 5.6, 20.5, pal);
      drawFactionIsoPrism(ctx, -5.8, 8.2, 6.0, 3.6, 9.5, pal);
      drawFactionIsoPrism(ctx, 5.8, 8.2, 6.0, 3.6, 10.5, pal);
      // Double-eave swept palace roof
      drawPitchedRoof(0, -14.5, 10.2, 4.4, false);
      drawPitchedRoof(0, -18.5, 7.8, 5.2, isCapital || !!royalSeat);
    }

    // Subtle Route Architecture Silhouette Hints (4-Route Ink Accents)
    if (!n.isPass && n.buildings && n.buildings.length) {
      const routeScore = { agri: 0, civic: 0, mil: 0, edu: 0 };
      for (const b of n.buildings) {
        const bDef = LGZ.BUILDINGS && LGZ.BUILDINGS[b.type];
        if (bDef && bDef.route && routeScore[bDef.route] !== undefined) {
          routeScore[bDef.route] += (b.level || 1) + (bDef.isCapstone ? 1.5 : 0);
        }
      }
      let domRoute = null, domVal = 0;
      for (const rk of ['agri', 'civic', 'mil', 'edu']) {
        if (routeScore[rk] > domVal) { domVal = routeScore[rk]; domRoute = rk; }
      }
      if (domRoute && domVal >= 2) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.62;
        if (domRoute === 'agri') {
          // Faint granary dome & canal shimmer on left flank
          ctx.fillStyle = 'rgba(138, 118, 72, 0.55)';
          ctx.beginPath(); ctx.arc(-plinthR * 0.58, 3.5, 4.2, Math.PI, 0); ctx.lineTo(-plinthR * 0.58 + 4.2, 6.2); ctx.lineTo(-plinthR * 0.58 - 4.2, 6.2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(68, 128, 134, 0.55)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(-plinthR * 0.9, 7.2); ctx.quadraticCurveTo(-plinthR * 0.55, 5.6, -plinthR * 0.2, 7.4); ctx.stroke();
        } else if (domRoute === 'civic') {
          // Faint market stall awning & warm lantern glow on right flank
          ctx.fillStyle = 'rgba(196, 142, 42, 0.55)';
          ctx.beginPath(); ctx.moveTo(plinthR * 0.38, 2.5); ctx.lineTo(plinthR * 0.82, 2.5); ctx.lineTo(plinthR * 0.74, 5.2); ctx.lineTo(plinthR * 0.44, 5.2); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(232, 178, 62, 0.68)';
          ctx.beginPath(); ctx.arc(plinthR * 0.6, 6.4, 1.4, 0, Math.PI * 2); ctx.fill();
        } else if (domRoute === 'mil') {
          // Faint watchtower silhouette & spear-pennant accent
          const tx = -plinthR * 0.66;
          ctx.fillStyle = 'rgba(76, 84, 92, 0.58)';
          ctx.fillRect(tx - 2.2, -5.5, 4.4, 9.5);
          ctx.strokeStyle = 'rgba(168, 56, 46, 0.65)'; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo(tx, -5.5); ctx.lineTo(tx, -11); ctx.stroke();
          ctx.fillStyle = 'rgba(168, 56, 46, 0.62)';
          ctx.beginPath(); ctx.moveTo(tx, -11); ctx.lineTo(tx + 4.5, -9.2); ctx.lineTo(tx, -7.8); ctx.closePath(); ctx.fill();
        } else if (domRoute === 'edu') {
          // Faint scholar pavilion double-eave silhouette on right flank
          const px = plinthR * 0.64;
          ctx.fillStyle = 'rgba(72, 108, 128, 0.55)';
          ctx.beginPath(); ctx.moveTo(px - 4.8, 1.2); ctx.lineTo(px, -3.5); ctx.lineTo(px + 4.8, 1.2); ctx.closePath(); ctx.fill();
          ctx.fillRect(px - 2.8, 1.2, 5.6, 4.2);
        }
        ctx.restore();
      }
    }

    // Roof Golden Finial + Fluttering Standard (Jing double-pennant > Ji Xuan-Huang > Capital)
    if (hasSeatMarker && !n.isPass) {
      const peakY = n.level >= 3 ? -24 : (n.level === 2 ? -17 : -13);
      const wave = Math.sin(tSec * 3.6 + n.id) * 1.8;
      const mastH = royalSeat === 'jing' ? 18 : (royalSeat === 'ji' ? 14 : 15);
      ctx.save();
      ctx.fillStyle = royalSeat ? '#e6b83e' : '#d4a438';
      ctx.beginPath(); ctx.arc(0, peakY + 2, royalSeat === 'jing' ? 3.2 : 2.6, 0, Math.PI * 2); ctx.fill();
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
  function drawCityGarrisonEmblem(ctx, state, n, legions, tSec) {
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

    if (anyScout) {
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
    ctx.strokeStyle = anySel ? '#fff5dc' : col.stroke;
    ctx.lineWidth = anySel ? 1.5 : 1.0; ctx.stroke();

    // Inner Spear-Chevron Crest
    ctx.strokeStyle = 'rgba(255, 250, 242, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-5, 1); ctx.lineTo(-1, -4); ctx.lineTo(3, 1); ctx.stroke();

    // Nation char or count pip
    ctx.fillStyle = '#fffaf2';
    ctx.font = '700 8px "Noto Serif TC", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, -1, 3);

    // Multi-legion count badge (×2, ×3)
    if (count > 1) {
      ctx.fillStyle = '#1f1c18';
      ctx.beginPath(); ctx.roundRect(5, -14, 16, 11, 5); ctx.fill();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#fffaf2';
      ctx.font = '700 8.5px monospace';
      ctx.fillText(`×${count}`, 13, -8.5);
    }

    // Compact strength pill below shield
    const txt = anyMob ? '整訓' : (totalT >= 1000 ? (totalT / 1000).toFixed(1) + 'k' : `${totalT}`);
    ctx.font = '700 8.5px monospace';
    const tw = Math.max(22, ctx.measureText(txt).width + 6);
    ctx.fillStyle = 'rgba(252, 250, 245, 0.92)';
    ctx.beginPath(); ctx.roundRect(-tw * 0.5 - 1, 11, tw, 11, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(68, 56, 42, 0.32)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#1f1c18';
    ctx.fillText(txt, -1, 16.6);

    ctx.restore();
    state.hitTargets.garrisonBadges.push({ nodeId: n.id, legionIds: legions.map(l => l.id), x, y, r: 20 });
  }

  // 2) Wilderness Encampment (Command Tent + Palisade + Pennant)
  function drawWildernessCamp(ctx, state, n, legions, tSec) {
    const first = legions[0];
    const col = getFactionColor(state, first.nationId);
    const count = legions.length;
    const totalT = legions.reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const selIds = state.selectedLegionIds || [];
    const anySel = legions.some(l => selIds.includes(l.id));
    const anyScout = legions.some(l => (l.stationDays || 0) >= 30 && !l.exiled && l.mobilizeRem <= 0);
    const isReclaiming = n.task && n.task.kind === 'reclaim' && n.task.byNationId === first.nationId;
    const x = n.x + 27, y = n.y + 8;

    ctx.save();
    ctx.translate(x, y);

    if (anyScout) {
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

    // Palisade ground ellipse
    ctx.fillStyle = 'rgba(116, 92, 62, 0.24)';
    ctx.beginPath(); ctx.ellipse(0, 5, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(92, 72, 48, 0.55)'; ctx.lineWidth = 1.0;
    ctx.setLineDash([2.5, 2]); ctx.stroke(); ctx.setLineDash([]);

    // Command Tent (大帳)
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col.stroke; ctx.lineWidth = 1.0; ctx.stroke();

    // Tent colored roof accent & entrance
    ctx.fillStyle = col.fill;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, -1); ctx.lineTo(-6, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3b3024';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2.5, 4); ctx.lineTo(-2.5, 4); ctx.closePath(); ctx.fill();

    // Pennant on tent peak
    ctx.strokeStyle = '#362c22'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -18); ctx.stroke();
    ctx.fillStyle = col.fill;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(9, -15.5); ctx.lineTo(0, -13); ctx.closePath(); ctx.fill();

    if (count > 1) {
      ctx.fillStyle = '#1f1c18';
      ctx.beginPath(); ctx.roundRect(6, -16, 16, 11, 5); ctx.fill();
      ctx.fillStyle = '#fffaf2'; ctx.font = '700 8.5px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`×${count}`, 14, -10.5);
    }

    const txt = totalT >= 1000 ? (totalT / 1000).toFixed(1) + 'k' : `${totalT}`;
    ctx.font = '700 8.5px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.max(22, ctx.measureText(txt).width + 6);
    ctx.fillStyle = 'rgba(252, 250, 245, 0.92)';
    ctx.beginPath(); ctx.roundRect(-tw * 0.5, 8, tw, 11, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(68, 56, 42, 0.32)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#1f1c18';
    ctx.fillText(txt, 0, 13.6);

    ctx.restore();
    state.hitTargets.wildCamps.push({ nodeId: n.id, legionIds: legions.map(l => l.id), x, y, r: 20 });
  }

  const portraitImgCache = new Map();
  function getGeneralPortraitImg(gen, colorHex) {
    if (!gen || !LGZ.Portraits || typeof Image === 'undefined') return null;
    const hKey = (gen.hobby && gen.hobby.id) ? gen.hobby.id : 'none';
    const key = `${gen.id}_${gen.seed}_${hKey}_${colorHex}`;
    let entry = portraitImgCache.get(key);
    if (!entry) {
      const svg = LGZ.Portraits.renderSvg(gen.seed, 'general', colorHex, 44, gen.culture, gen.hobby);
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

    const atkSum = state.legions.filter(l => !l.disbanded && l.nationId === b.atkId && l.nodeId === n.id && l.targetNodeId === null)
      .reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0);
    const defSum = state.legions.filter(l => !l.disbanded && l.nationId === b.defId && l.nodeId === n.id && l.targetNodeId === null)
      .reduce((s, l) => s + LGZ.Military.totalTroops(l.troops), 0) + Math.round(b.garrisonHp);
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

    ctx.restore();
    state.hitTargets.battleBadges.push({ nodeId: n.id, x: n.x, y: n.y + by - 4, r: Math.max(28, bw * 0.5) });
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

    const scale = 14;
    const gw = Math.ceil(W / scale), gh = Math.ceil(H / scale);
    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = gw; gridCanvas.height = gh;
    const gctx = gridCanvas.getContext('2d');
    if (!gctx || !gctx.createImageData) return null;

    const seeds = [];
    const centroids = new Map();
    for (const n of state.nodes) {
      if (n.level <= 0 || n.ownerId === -1 || visMap[n.id] === 'shroud') continue;
      const rgb = n.ownerId >= 0 && state.nations[n.ownerId] ? parseHexRGB(state.nations[n.ownerId].color.fill) : [126, 134, 138];
      seeds.push({ x: n.x, y: n.y, ownerId: n.ownerId, rgb, maxR: n.level >= 3 ? 280 : (n.level === 2 ? 245 : 210) });
      if (n.ownerId >= 0) {
        const c = centroids.get(n.ownerId) || { sx: 0, sy: 0, cnt: 0 };
        c.sx += n.x; c.sy += n.y; c.cnt++;
        centroids.set(n.ownerId, c);
      }
    }

    const ownerGrid = new Int16Array(gw * gh).fill(-99);
    const alphaGrid = new Float32Array(gw * gh);
    const hGrid = state.heightGrid, sGw = state.gridW, sSc = state.gridScale;

    for (let gy = 0; gy < gh; gy++) {
      const wy = (gy + 0.5) * scale;
      for (let gx = 0; gx < gw; gx++) {
        const wx = (gx + 0.5) * scale;
        if (hGrid && sGw) {
          const hx = Math.min(sGw - 1, Math.floor(wx / sSc));
          const hy = Math.min(state.gridH - 1, Math.floor(wy / sSc));
          if (hGrid[hy * sGw + hx] < T.seaLevel) continue;
        }
        let bestD = Infinity, bestSeed = null;
        for (const s of seeds) {
          const d = Math.hypot(wx - s.x, wy - s.y);
          if (d < s.maxR && d < bestD) { bestD = d; bestSeed = s; }
        }
        if (bestSeed) {
          const idx = gy * gw + gx;
          ownerGrid[idx] = bestSeed.ownerId;
          const edgeFade = 1 - Math.max(0, (bestD - bestSeed.maxR * 0.62) / (bestSeed.maxR * 0.38));
          alphaGrid[idx] = (bestSeed.ownerId === -2 ? 0.19 : 0.31) * Math.max(0, Math.min(1, edgeFade));
        }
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
        let isBorder = false;
        if (gx > 0 && ownerGrid[idx - 1] !== oid && ownerGrid[idx - 1] !== -99) isBorder = true;
        else if (gx < gw - 1 && ownerGrid[idx + 1] !== oid && ownerGrid[idx + 1] !== -99) isBorder = true;
        else if (gy > 0 && ownerGrid[idx - gw] !== oid && ownerGrid[idx - gw] !== -99) isBorder = true;
        else if (gy < gh - 1 && ownerGrid[idx + gw] !== oid && ownerGrid[idx + gw] !== -99) isBorder = true;
        const p = idx * 4;
        if (isBorder) {
          data[p] = Math.round(rgb[0] * 0.62);
          data[p + 1] = Math.round(rgb[1] * 0.62);
          data[p + 2] = Math.round(rgb[2] * 0.62);
          data[p + 3] = Math.round(Math.min(0.75, alphaGrid[idx] * 2.2) * 255);
        } else {
          data[p] = rgb[0]; data[p + 1] = rgb[1]; data[p + 2] = rgb[2];
          data[p + 3] = Math.round(alphaGrid[idx] * 255);
        }
      }
    }
    gctx.putImageData(img, 0, 0);

    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const octx = off.getContext('2d');
    if (octx) {
      octx.imageSmoothingEnabled = true;
      octx.drawImage(gridCanvas, 0, 0, W, H);
      for (const [nid, c] of centroids.entries()) {
        const nat = state.nations[nid];
        if (!nat || c.cnt <= 0) continue;
        const cx = c.sx / c.cnt, cy = c.sy / c.cnt;
        octx.save();
        octx.font = `700 ${Math.min(64, 30 + c.cnt * 5)}px "Noto Serif TC", serif`;
        octx.textAlign = 'center'; octx.textBaseline = 'middle';
        octx.fillStyle = nat.color.fill;
        octx.globalAlpha = 0.24;
        octx.fillText(nat.name, cx, cy - 28);
        octx.restore();
      }
    }
    state.factionOverlay = off;
    state.factionOverlaySig = sig;
    return off;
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

    // 0b) Dynamic River & Lake Terrain Visuals (Drought Sandbanks / Flood Swell / Winter Ice Sheen)
    const freezeMix = Math.max(0, Math.min(1, (wv.snowCover - 0.35) * 1.45 + wv.blizzardAlpha * 0.55));
    if ((wv.droughtMix > 0.08 || wv.floodMix > 0.08 || freezeMix > 0.08) && (state.rivers || state.lakeBasins)) {
      ctx.save();
      if (state.rivers && state.rivers.length) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const rv of state.rivers) {
          const pts = rv.pts || rv;
          if (!Array.isArray(pts) || pts.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          if (wv.droughtMix > 0.08 && freezeMix < 0.25) {
            ctx.strokeStyle = `rgba(202, 180, 134, ${(0.34 * wv.droughtMix).toFixed(3)})`;
            ctx.lineWidth = 6.2;
            ctx.stroke();
          } else if (wv.floodMix > 0.08 && freezeMix < 0.25) {
            ctx.strokeStyle = `rgba(56, 106, 132, ${(0.32 * wv.floodMix).toFixed(3)})`;
            ctx.lineWidth = 8.4;
            ctx.stroke();
          }
          if (freezeMix > 0.08) {
            ctx.strokeStyle = `rgba(226, 240, 250, ${(0.56 * freezeMix).toFixed(3)})`;
            ctx.lineWidth = 5.4;
            ctx.stroke();
          }
        }
      }
      if (state.lakeBasins && state.lakeBasins.length) {
        const W = state.worldW || 2400, H = state.worldH || 1600;
        for (const lb of state.lakeBasins) {
          const lx = lb.nx * W, ly = lb.ny * H, rx = lb.rx * W * 0.62, ry = lb.ry * H * 0.62;
          ctx.save();
          ctx.translate(lx, ly); ctx.rotate(lb.rot || 0);
          if (wv.droughtMix > 0.08 && freezeMix < 0.25) {
            ctx.strokeStyle = `rgba(204, 182, 138, ${(0.38 * wv.droughtMix).toFixed(3)})`;
            ctx.lineWidth = 7.5;
            ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
          } else if (wv.floodMix > 0.08 && freezeMix < 0.25) {
            ctx.fillStyle = `rgba(54, 102, 128, ${(0.20 * wv.floodMix).toFixed(3)})`;
            ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.12, ry * 1.12, 0, 0, Math.PI * 2); ctx.fill();
          }
          if (freezeMix > 0.08) {
            ctx.fillStyle = `rgba(228, 242, 252, ${(0.42 * freezeMix).toFixed(3)})`;
            ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 1) Breathing Forest Canopies (Seasonal Foliage Shift, Drought Parched, Flood Lush, Winter Snow Caps)
    for (const c of state.liveCanopies) {
      const swayX = Math.sin(tSec * 0.95 + c.phase + c.x * 0.006) * (1.5 + wv.rainAlpha * 0.9 + wv.blizzardAlpha * 1.4);
      const swayY = Math.cos(tSec * 0.72 + c.phase) * 0.8;
      const latBias = 1 - (c.ny || 0.5);
      if (c.pine) {
        ctx.fillStyle = wv.winterMix > 0.2 ? 'rgba(72, 102, 86, 0.38)' : 'rgba(84, 120, 90, 0.34)';
        ctx.beginPath();
        ctx.moveTo(c.x + swayX, c.y - c.r * 1.4 + swayY);
        ctx.lineTo(c.x - c.r * 0.85, c.y + c.r * 0.6);
        ctx.lineTo(c.x + c.r * 0.85, c.y + c.r * 0.6);
        ctx.closePath(); ctx.fill();
        if (wv.snowCover > 0.22 && ((c.h || 0.5) > 0.55 || latBias > 0.45)) {
          ctx.fillStyle = `rgba(248, 250, 253, ${(wv.snowCover * 0.62).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(c.x + swayX, c.y - c.r * 1.42 + swayY);
          ctx.lineTo(c.x - c.r * 0.46, c.y - c.r * 0.48 + swayY * 0.4);
          ctx.lineTo(c.x + c.r * 0.46, c.y - c.r * 0.48 + swayY * 0.4);
          ctx.closePath(); ctx.fill();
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

    // 2) Subtle Wildlife Herds
    ctx.fillStyle = 'rgba(118, 96, 68, 0.50)';
    for (const h of state.herds) {
      for (const mb of h.members) { ctx.beginPath(); ctx.arc(h.x + mb.ox, h.y + mb.oy, 1.8, 0, Math.PI * 2); ctx.fill(); }
    }

    const visMap = state.nodes.map(n => getNodeVisibility(n));

    // 3) Soft Territory Halo (or Faction Lens Watercolor Voronoi Wash)
    const lens = state.mapLens || 'terrain';
    if (lens === 'faction') {
      const fOv = ensureFactionOverlay(state, visMap);
      if (fOv) ctx.drawImage(fOv, 0, 0);
    } else {
      for (const n of state.nodes) {
        if (n.ownerId < 0 || visMap[n.id] === 'shroud') continue;
        const nat = state.nations[n.ownerId];
        const rad = n.level >= 3 ? 156 : (n.level === 2 ? 130 : 108);
        const grad = ctx.createRadialGradient(n.x, n.y, 12, n.x, n.y, rad);
        if (lens === 'agri' && n.level > 0) {
          const fLvl = (n.buildings.find(b => b.type === 'farm') || { level: 0 }).level;
          const aAlpha = (0.12 + fLvl * 0.08 + (n.isFamous && n.famousType === 'agri' ? 0.14 : 0)).toFixed(2);
          grad.addColorStop(0, fLvl >= 2 || n.famousType === 'agri' ? `rgba(212, 168, 56, ${aAlpha})` : `rgba(88, 152, 84, ${aAlpha})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          grad.addColorStop(0, nat.color.tint); grad.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3b) Military Lens: Pass Supply-Line Links (關隘糧道連線)
    if (lens === 'mil') {
      for (const n of state.nodes) {
        if (!n.isPass || visMap[n.id] !== 'clear') continue;
        for (const nbId of n.neighbors) {
          const nb = state.nodes[nbId];
          if (!nb || nb.level <= 0 || state.battles[nb.id]) continue;
          if (nb.ownerId === n.ownerId || nb.ownerId === -2) {
            ctx.save();
            ctx.strokeStyle = 'rgba(43, 124, 133, 0.72)';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(nb.x, nb.y); ctx.stroke();
            ctx.restore();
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
      if (e.style === 'sea') {
        const col = isSel ? 'rgba(186, 134, 52,' : 'rgba(66, 112, 132,';
        grad.addColorStop(0, col + '0)'); grad.addColorStop(0.15, col + (isSel ? '0.82)' : '0.48)'));
        grad.addColorStop(0.85, col + (isSel ? '0.82)' : '0.48)')); grad.addColorStop(1, col + '0)');
      } else if (lens === 'trade' && a.level > 0 && b.level > 0 && (a.buildings.some(x => x.type === 'market') || b.buildings.some(x => x.type === 'market'))) {
        grad.addColorStop(0, 'rgba(196, 142, 42, 0)'); grad.addColorStop(0.15, 'rgba(196, 142, 42, 0.78)');
        grad.addColorStop(0.85, 'rgba(196, 142, 42, 0.78)'); grad.addColorStop(1, 'rgba(196, 142, 42, 0)');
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
      if (e.style === 'sea') { ctx.lineWidth = isSel ? 2.1 : 1.5; ctx.setLineDash([4, 7]); }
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
      .map(id => state.legions.find(l => l.id === id && !l.disbanded && l.nationId === state.playerNationId && l.mobilizeRem <= 0))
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
        if (vis === 'clear') {
          if (lens === 'pop') {
            const cap = LGZ.Economy.getCityPopCap(state, n) || 1000;
            const pct = Math.max(0.05, Math.min(1, n.pop / cap));
            const lowPop = n.pop <= LGZ.LEGION_RULES.popSafeFloor + 40;
            ctx.save();
            ctx.strokeStyle = 'rgba(120, 106, 86, 0.18)'; ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 25, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = lowPop ? 'rgba(184, 60, 48, 0.88)' : 'rgba(47, 125, 91, 0.85)';
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 25, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct); ctx.stroke();
            ctx.restore();
          } else if (lens === 'trade') {
            const mLvl = (n.buildings.find(b => b.type === 'market') || { level: 0 }).level;
            if (mLvl > 0 || (n.isFamous && n.famousType === 'trade')) {
              ctx.save();
              ctx.strokeStyle = 'rgba(196, 142, 42, 0.72)'; ctx.lineWidth = 2.0;
              ctx.beginPath(); ctx.arc(n.x, n.y - 2, 23 + mLvl * 2, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            }
          } else if (lens === 'mil') {
            const dLvl = (n.buildings.find(b => b.type === 'defense') || { level: 0 }).level;
            ctx.save();
            ctx.strokeStyle = n.isPass ? 'rgba(44, 102, 148, 0.88)' : 'rgba(168, 56, 46, 0.55)';
            ctx.lineWidth = 2.0 + dLvl * 0.5;
            ctx.beginPath(); ctx.arc(n.x, n.y - 2, 24, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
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
      for (const [fid, flist] of byFaction.entries()) {
        if (n.level > 0 && fid === n.ownerId) {
          drawCityGarrisonEmblem(ctx, state, n, flist, tSec);
        } else {
          drawWildernessCamp(ctx, state, n, flist, tSec);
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

    for (const cl of state.clouds) {
      const cScale = 1 + wv.cloudDark * 0.26;
      const rxC = cl.rx * cScale, ryC = cl.ry * cScale;
      if (wv.cloudDark > 0.08) {
        const shG = ctx.createRadialGradient(cl.x + 28, cl.y + 34, 10, cl.x + 28, cl.y + 34, rxC * 0.95);
        shG.addColorStop(0, `rgba(62, 74, 84, ${(cl.alpha * 0.34 * wv.cloudDark).toFixed(3)})`);
        shG.addColorStop(1, 'rgba(62, 74, 84, 0)');
        ctx.fillStyle = shG;
        ctx.beginPath(); ctx.ellipse(cl.x + 28, cl.y + 34, rxC * 0.95, ryC * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      }
      const cR = Math.round(255 - wv.cloudDark * 48);
      const cG = Math.round(253 - wv.cloudDark * 38);
      const cB = Math.round(248 - wv.cloudDark * 26);
      const cA = Math.min(0.62, cl.alpha * (1 + wv.cloudDark * 0.45));
      const cg = ctx.createRadialGradient(cl.x, cl.y, 12, cl.x, cl.y, rxC);
      cg.addColorStop(0, `rgba(${cR}, ${cG}, ${cB}, ${cA.toFixed(3)})`);
      cg.addColorStop(1, `rgba(${cR}, ${cG}, ${cB}, 0)`);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(cl.x, cl.y, rxC, ryC, 0, 0, Math.PI * 2); ctx.fill();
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


    ctx.restore();

    // 11) Screen-space Layered Weather, Seasonal Atmosphere, Disasters & Ritual-Law Lighting
    if (wv.droughtMix > 0.03) {
      ctx.fillStyle = `rgba(214, 174, 108, ${(0.075 * wv.droughtMix).toFixed(3)})`;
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
      ctx.fillStyle = `rgba(98, 122, 142, ${(0.068 * rA).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.save();
      const farCnt = wv.stormAlpha > 0.25 ? 68 : 45;
      const nearCnt = wv.stormAlpha > 0.25 ? 74 : 48;
      const windX = wv.stormAlpha > 0.25 ? 11 : 5;
      // Far light rain layer
      ctx.strokeStyle = `rgba(148, 178, 198, ${(0.20 * Math.min(1.2, rA)).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      for (let i = 0; i < farCnt; i++) {
        const rx = ((i * 191 + tSec * (165 + wv.stormAlpha * 95)) % (vw + 60)) - 30;
        const ry = ((i * 263 + tSec * (310 + wv.stormAlpha * 110)) % (vh + 60)) - 30;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - windX, ry + 14); ctx.stroke();
      }
      // Near rain streaks
      ctx.strokeStyle = `rgba(120, 156, 178, ${(0.32 * Math.min(1.2, rA)).toFixed(3)})`;
      ctx.lineWidth = 1.2 + wv.stormAlpha * 0.35;
      for (let i = 0; i < nearCnt; i++) {
        const rx = ((i * 173 + tSec * (255 + wv.stormAlpha * 130)) % (vw + 60)) - 30;
        const ry = ((i * 251 + tSec * (440 + wv.stormAlpha * 150)) % (vh + 60)) - 30;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - (windX + 3), ry + 21); ctx.stroke();
      }
      // Subtle ground/water rain ripples
      ctx.strokeStyle = `rgba(225, 240, 248, ${(0.24 * Math.min(1.15, rA)).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 14; i++) {
        const phase = (tSec * 1.4 + i * 0.37) % 1;
        const px = ((i * 317 + Math.floor(tSec * 1.4 + i * 0.37) * 97) % vw);
        const py = ((i * 223 + Math.floor(tSec * 1.4 + i * 0.37) * 71) % vh);
        ctx.globalAlpha = (1 - phase) * Math.min(1.1, rA) * 0.45;
        ctx.beginPath(); ctx.ellipse(px, py, 2 + phase * 9, 1 + phase * 4.5, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (wv.snowAlpha > 0.02) {
      const sA = Math.min(1.3, wv.snowAlpha);
      const gust = 1 + wv.blizzardAlpha * 2.6;
      const flakeCnt = wv.blizzardAlpha > 0.2 ? 104 : 72;
      ctx.save();
      for (let i = 0; i < flakeCnt; i++) {
        const near = i % 3 === 0;
        const spdY = (near ? (42 + (i % 4) * 7) : (22 + (i % 4) * 5)) * (1 + wv.blizzardAlpha * 0.65);
        const sx = ((i * 197 + Math.sin(tSec * (near ? 0.9 : 0.55) + i) * (near ? 34 : 20) + tSec * (near ? 24 : 14) * gust) % (vw + 24)) - 12;
        const sy = ((i * 239 + tSec * spdY) % (vh + 24)) - 12;
        ctx.fillStyle = `rgba(255, 255, 255, ${((near ? 0.78 : 0.46) * Math.min(1.15, sA)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, near ? (1.8 + (i % 3) * 0.65) : (1.1 + (i % 2) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11b) 4 Seasonal Secondary Disasters VFX
    if (wv.locustAlpha > 0.03) {
      ctx.save();
      ctx.fillStyle = `rgba(128, 102, 54, ${(0.08 * wv.locustAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      for (let i = 0; i < 64; i++) {
        const lx = ((i * 181 + tSec * (145 + (i % 5) * 28)) % (vw + 40)) - 20;
        const ly = ((i * 227 + Math.sin(tSec * 4.5 + i) * 18 + tSec * (28 + (i % 3) * 12)) % (vh + 40)) - 20;
        ctx.fillStyle = `rgba(62, 46, 26, ${((0.36 + (i % 3) * 0.14) * wv.locustAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.2 + (i % 2), 1.2, 0.25 + Math.sin(tSec * 14 + i) * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (wv.wildfireAlpha > 0.03) {
      // Visual-only ember glow & drifting sparks (never damages buildings)
      ctx.save();
      const fg = ctx.createLinearGradient(0, vh * 0.55, 0, vh);
      fg.addColorStop(0, 'rgba(196, 84, 34, 0)');
      fg.addColorStop(1, `rgba(196, 84, 34, ${(0.14 * wv.wildfireAlpha).toFixed(3)})`);
      ctx.fillStyle = fg;
      ctx.fillRect(0, vh * 0.55, vw, vh * 0.45);
      for (let i = 0; i < 42; i++) {
        const ex = ((i * 229 + Math.sin(tSec * 1.4 + i) * 32 + tSec * 22) % (vw + 24)) - 12;
        const ey = vh - (((i * 197 + tSec * (38 + (i % 4) * 14)) % (vh + 24)) - 12);
        const flicker = 0.55 + Math.sin(tSec * 8 + i * 2.1) * 0.45;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 206, 92, ${(0.72 * flicker * wv.wildfireAlpha).toFixed(3)})`
          : `rgba(232, 102, 42, ${(0.64 * flicker * wv.wildfireAlpha).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(ex, ey, 1.3 + (i % 3) * 0.55, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (wv.plagueAlpha > 0.03) {
      ctx.save();
      const pg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.22, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
      pg.addColorStop(0, 'rgba(68, 118, 106, 0)');
      pg.addColorStop(1, `rgba(68, 118, 106, ${(0.16 * wv.plagueAlpha).toFixed(3)})`);
      ctx.fillStyle = pg;
      ctx.fillRect(0, 0, vw, vh);
      for (let i = 0; i < 12; i++) {
        const mx = ((i * 263 + tSec * 14) % (vw + 180)) - 90;
        const my = ((i * 179 + Math.sin(tSec * 0.45 + i) * 26) % vh);
        const mr = 64 + (i % 4) * 22;
        const mg = ctx.createRadialGradient(mx, my, 8, mx, my, mr);
        mg.addColorStop(0, `rgba(94, 148, 132, ${(0.11 * wv.plagueAlpha).toFixed(3)})`);
        mg.addColorStop(1, 'rgba(94, 148, 132, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.45, mr * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (wv.blizzardAlpha > 0.03) {
      ctx.save();
      const bg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.28, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.76);
      bg.addColorStop(0, 'rgba(220, 236, 248, 0)');
      bg.addColorStop(1, `rgba(214, 232, 246, ${(0.34 * wv.blizzardAlpha).toFixed(3)})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);
      ctx.strokeStyle = `rgba(240, 248, 255, ${(0.22 * wv.blizzardAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 24; i++) {
        const wx = ((i * 241 + tSec * 390) % (vw + 120)) - 60;
        const wy = ((i * 173 + tSec * 75) % (vh + 40)) - 20;
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 48, wy + 8); ctx.stroke();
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
          // 1) Warm amber-orange hearth glow (source-over so it retains rich warmth on light ash parchment)
          ctx.globalCompositeOperation = 'source-over';
          const baseR = Math.max(14, (isCap ? 44 : (n.level >= 3 ? 36 : (n.level === 2 ? 28 : 22))) * z);
          const flick = 0.88 + Math.sin(tSec * 3.1 + n.id * 1.7) * 0.12;
          const lg = ctx.createRadialGradient(sx, sy, 2, sx, sy, baseR);
          lg.addColorStop(0, `rgba(246, 154, 46, ${((isCap ? 0.34 : 0.25) * flick * lanternMix).toFixed(3)})`);
          lg.addColorStop(0.55, `rgba(218, 96, 32, ${((isCap ? 0.16 : 0.11) * flick * lanternMix).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(196, 74, 24, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(sx, sy, baseR, 0, Math.PI * 2); ctx.fill();

          // 2) Crisp warm ember/lantern pinpoints (點點餘火)
          if (wv.nightMix > 0.08) {
            const dotCnt = isCap ? 7 : (n.level >= 3 ? 6 : (n.level === 2 ? 4 : 3));
            const spread = (isCap ? 17 : (n.level >= 3 ? 15 : (n.level === 2 ? 12 : 9))) * z;
            for (let k = 0; k < dotCnt; k++) {
              const seedA = ((n.id * 37 + k * 73) % 360) * Math.PI / 180;
              const radFrac = k === 0 ? 0.12 : (0.38 + ((n.id * 13 + k * 29) % 62) / 100);
              const lx = sx + Math.cos(seedA) * spread * radFrac;
              const ly = sy + Math.sin(seedA) * spread * radFrac * 0.62 - 2 * z;
              const dFlk = 0.68 + Math.sin(tSec * (3.6 + (k % 3) * 1.4) + n.id * 2.1 + k * 1.9) * 0.32;
              const dr = Math.max(1.2, (k === 0 && isCap ? 2.1 : 1.45) * z);
              ctx.fillStyle = `rgba(232, 98, 28, ${(0.52 * dFlk * wv.nightMix).toFixed(3)})`;
              ctx.beginPath(); ctx.arc(lx, ly, dr * 2.2, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = `rgba(255, 224, 134, ${(0.94 * dFlk * wv.nightMix).toFixed(3)})`;
              ctx.beginPath(); ctx.arc(lx, ly, dr, 0, Math.PI * 2); ctx.fill();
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
