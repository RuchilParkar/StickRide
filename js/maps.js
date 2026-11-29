/**
 * Atmospheric parallax backgrounds, 8 map visual identities (incl. Lava Realm & Moon Drive),
 * 4 distinct physical bridge renderers, terrain surfaces, and map preview thumbnails.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  function drawSkyAndSun(ctx, w, h, map, time) {
    const pal = map.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Moon Drive: Space Starfield + Planet Earth in sky
    if (map.id === "moon_drive") {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (let i = 0; i < 48; i++) {
        const sx = (i * 193) % w;
        const sy = (i * 107) % (h * 0.7);
        const tw = 1 + (i % 3) * 0.65;
        ctx.globalAlpha = 0.45 + 0.5 * Math.sin(time * 2 + i);
        ctx.fillRect(sx, sy, tw, tw);
      }
      ctx.globalAlpha = 1;

      // Planet Earth in the background sky
      const ex = w * 0.78;
      const ey = h * 0.24;
      const er = Math.min(w, h) * 0.11;
      const eGlow = ctx.createRadialGradient(ex, ey, er * 0.7, ex, ey, er * 2.1);
      eGlow.addColorStop(0, "rgba(56, 189, 248, 0.45)");
      eGlow.addColorStop(1, "transparent");
      ctx.fillStyle = eGlow;
      ctx.beginPath();
      ctx.arc(ex, ey, er * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.clip();

      const ocean = ctx.createLinearGradient(ex - er, ey - er, ex + er, ey + er);
      ocean.addColorStop(0, "#38bdf8");
      ocean.addColorStop(0.55, "#1d4ed8");
      ocean.addColorStop(1, "#0f172a");
      ctx.fillStyle = ocean;
      ctx.fillRect(ex - er, ey - er, er * 2, er * 2);

      // Continents & clouds
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(ex - er * 0.25, ey - er * 0.15, er * 0.35, er * 0.22, 0.4, 0, Math.PI * 2);
      ctx.ellipse(ex + er * 0.28, ey + er * 0.18, er * 0.28, er * 0.18, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.ellipse(ex - er * 0.1, ey - er * 0.45, er * 0.45, er * 0.1, 0.1, 0, Math.PI * 2);
      ctx.ellipse(ex + er * 0.15, ey + er * 0.36, er * 0.4, er * 0.08, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Crescent night shadow on Earth
      ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
      ctx.beginPath();
      ctx.arc(ex + er * 0.45, ey + er * 0.25, er * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    // Sun / Moon / Neon Orb
    const sunX = w * 0.78;
    const sunY = h * 0.22;
    const sunR = Math.min(w, h) * 0.085;

    ctx.save();
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.6);
    glow.addColorStop(0, pal.sunColor);
    glow.addColorStop(0.45, pal.sunColor + "55");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    if (map.id === "neon_city") {
      ctx.fillStyle = pal.skyMid;
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(sunX - sunR, sunY + i * (sunR * 0.22), sunR * 2, 3);
      }
    }
    ctx.restore();

    // Clouds / Stars / Volcanic Ash Sky
    ctx.save();
    if (map.id === "neon_city" || map.id === "volcano_trail" || map.id === "lava_realm") {
      ctx.fillStyle = map.id === "neon_city" ? "rgba(255,255,255,0.65)" : "rgba(251,146,60,0.45)";
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 173 + time * (map.id === "neon_city" ? 2 : 14)) % (w + 40)) - 20;
        const sy = (i * 97) % (h * 0.55);
        const tw = 1.2 + (i % 3) * 0.7;
        ctx.fillRect(sx, sy, tw, tw);
      }
    } else {
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let i = 0; i < 6; i++) {
        const speed = 14 + (i % 3) * 7;
        const cx = (((i * 290 - time * speed) % (w + 260)) + (w + 260)) % (w + 260) - 130;
        const cy = 48 + (i % 4) * 34;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 24, cy + 4, 28, 12, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 26, cy + 5, 32, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawParallaxLayers(ctx, w, h, camX, map, time = 0) {
    const pal = map.palette;

    if (map.id === "neon_city") {
      drawSkyline(ctx, w, h, camX * 0.12, pal.farHill, 0.52, 90, false);
      drawSkyline(ctx, w, h, camX * 0.26, pal.midHill, 0.64, 64, true, pal.crust, pal.accent);
      return;
    }

    if (map.id === "lava_realm") {
      drawRidge(ctx, w, h, camX * 0.1, h * 0.6, 56, 0.0042, pal.farHill, true);
      // Active volcanoes with glowing magma craters & rising smoke plumes
      const spacing = 340;
      const offset = (camX * 0.22) % spacing;
      for (let x = -offset - spacing; x < w + spacing; x += spacing) {
        const vx = x + 150;
        const peakY = h * 0.44;
        const baseY = h * 0.85;
        ctx.fillStyle = pal.midHill;
        ctx.beginPath();
        ctx.moveTo(vx - 115, baseY);
        ctx.lineTo(vx - 22, peakY);
        ctx.lineTo(vx + 22, peakY);
        ctx.lineTo(vx + 115, baseY);
        ctx.closePath();
        ctx.fill();

        // Glowing lava rim & drip
        ctx.fillStyle = "#f97316";
        ctx.fillRect(vx - 18, peakY - 2, 36, 5);
        ctx.fillStyle = "rgba(120, 53, 15, 0.32)";
        for (let s = 0; s < 3; s++) {
          const drift = ((time * 22 + s * 28) % 64);
          ctx.beginPath();
          ctx.arc(vx + Math.sin(time + s) * 8, peakY - 12 - drift, 10 + s * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawRidge(ctx, w, h, camX * 0.42, h * 0.78, 28, 0.011, pal.nearHill, true);
      return;
    }

    if (map.id === "moon_drive") {
      drawRidge(ctx, w, h, camX * 0.1, h * 0.62, 42, 0.004, pal.farHill, false);
      drawRidge(ctx, w, h, camX * 0.24, h * 0.72, 30, 0.007, pal.midHill, false);
      // Distant lunar crater rims
      const spacing = 220;
      const offset = (camX * 0.32) % spacing;
      ctx.fillStyle = pal.nearHill;
      for (let x = -offset - spacing; x < w + spacing; x += spacing) {
        ctx.beginPath();
        ctx.ellipse(x + 90, h * 0.78, 42, 11, 0, Math.PI, 0);
        ctx.fill();
      }
      return;
    }

    drawRidge(ctx, w, h, camX * 0.12, h * 0.58, 52, 0.0045, pal.farHill, map.id === "frozen_peaks" || map.id === "volcano_trail");
    drawRidge(ctx, w, h, camX * 0.25, h * 0.68, 42, 0.007, pal.midHill, map.id === "frozen_peaks");
    drawRidge(ctx, w, h, camX * 0.42, h * 0.78, 28, 0.011, pal.nearHill, false);

    if (map.id === "forest_run" || map.id === "green_valley") {
      const spacing = map.id === "forest_run" ? 44 : 110;
      const offset = (camX * 0.42) % spacing;
      ctx.fillStyle = pal.nearHill;
      for (let x = -offset - spacing; x < w + spacing; x += spacing) {
        const treeH = map.id === "forest_run" ? 72 + ((Math.abs(Math.floor(x + camX * 0.42)) * 17) % 40) : 46;
        const baseY = h * 0.79;
        ctx.beginPath();
        ctx.moveTo(x, baseY - treeH);
        ctx.lineTo(x - 18, baseY);
        ctx.lineTo(x + 18, baseY);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawRidge(ctx, w, h, offsetX, baseY, amp, freq, color, jagged) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const wx = x + offsetX;
      const n = jagged
        ? Math.abs(Math.sin(wx * freq)) * amp + Math.sin(wx * freq * 2.3) * (amp * 0.35)
        : Math.sin(wx * freq) * amp + Math.cos(wx * freq * 0.5) * (amp * 0.45);
      ctx.lineTo(x, baseY - n);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function drawSkyline(ctx, w, h, offsetX, color, baseFrac, bWidth, drawLights, c1, c2) {
    const startIdx = Math.floor(offsetX / bWidth) - 1;
    const count = Math.ceil(w / bWidth) + 3;
    for (let i = 0; i < count; i++) {
      const idx = startIdx + i;
      const bx = idx * bWidth - offsetX;
      const hash = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
      const bh = 70 + hash * 150;
      const by = h * baseFrac - bh + 90;
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, bWidth - 4, h - by);

      if (drawLights) {
        ctx.fillStyle = idx % 2 === 0 ? c1 : c2;
        ctx.globalAlpha = 0.4;
        ctx.fillRect(bx + 6, by + 10, bWidth - 16, 4);
        for (let row = 0; row < 4; row++) {
          if ((idx + row) % 2 === 0) {
            ctx.fillRect(bx + 8, by + 24 + row * 18, 10, 6);
            ctx.fillRect(bx + 26, by + 24 + row * 18, 10, 6);
          }
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawBridgeSection(ctx, brSamples, map, time, bottomWorldY) {
    if (brSamples.length < 2) return;
    const type = brSamples[0].bridgeType || "wooden";
    const first = brSamples[0];
    const last = brSamples[brSamples.length - 1];
    const underY = first.pitBottomY || first.y + 145;

    // Draw valley / lava river underneath every bridge
    if (first.pitType === "lava" || type === "lava") {
      const lavaY = underY - 54 + Math.sin(time * 5 + first.x * 0.04) * 3;
      const lavaGrad = ctx.createLinearGradient(0, lavaY - 24, 0, bottomWorldY);
      lavaGrad.addColorStop(0, "#fb923c");
      lavaGrad.addColorStop(0.28, "#ef4444");
      lavaGrad.addColorStop(1, "#450a0a");
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(first.x - 16, lavaY, last.x - first.x + 32, bottomWorldY - lavaY);
    } else {
      ctx.fillStyle = "rgba(3, 7, 18, 0.72)";
      ctx.fillRect(first.x - 8, underY - 32, last.x - first.x + 16, bottomWorldY - (underY - 32));
    }

    ctx.save();
    if (type === "suspension") {
      // Wooden Suspension Bridge: end towers, catenary rope cables, vertical hangers, individual planks
      const postH = 44;
      ctx.fillStyle = "#451a03";
      ctx.fillRect(first.x - 6, first.y - postH, 10, postH + 14);
      ctx.fillRect(last.x - 4, last.y - postH, 10, postH + 14);

      // Main catenary rope cable
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const span = Math.max(1, last.x - first.x);
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        const t = (s.x - first.x) / span;
        const cableY = first.y - postH + Math.sin(t * Math.PI) * 34 + (s.flexY || 0) * 0.35;
        if (i === 0) ctx.moveTo(s.x, cableY);
        else ctx.lineTo(s.x, cableY);

        // Vertical hanger ropes every 2nd plank
        if (i % 2 === 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(217, 119, 6, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(s.x, cableY);
          ctx.lineTo(s.x, s.y + (s.flexY || 0));
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.stroke();

      // Individual flexing wooden planks
      for (let i = 0; i < brSamples.length - 1; i++) {
        const a = brSamples[i];
        const b = brSamples[i + 1];
        const ay = a.y + (a.flexY || 0);
        const by = b.y + (b.flexY || 0);
        ctx.strokeStyle = i % 2 === 0 ? "#92400e" : "#78350f";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(a.x + 1, ay + 4);
        ctx.lineTo(b.x - 1, by + 4);
        ctx.stroke();
      }
    } else if (type === "stone") {
      // Stone Bridge: carved arch & stone piers
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.fillRect(first.x - 4, first.y + 4, 14, 130);
      ctx.fillRect(last.x - 10, last.y + 4, 14, 130);

      // Stone arch rib
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        const t = i / (brSamples.length - 1);
        const archY = s.y + 22 - Math.sin(t * Math.PI) * 16;
        if (i === 0) ctx.moveTo(s.x, archY);
        else ctx.lineTo(s.x, archY);
      }
      ctx.stroke();

      // Solid stone deck
      ctx.strokeStyle = map.id === "neon_city" ? "#22d3ee" : "#cbd5e1";
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        if (i === 0) ctx.moveTo(s.x, s.y + 3);
        else ctx.lineTo(s.x, s.y + 3);
      }
      ctx.stroke();
    } else if (type === "lava") {
      // Lava Bridge: dark iron & volcanic basalt span with glowing ember rivets
      for (let i = 0; i < brSamples.length; i += 6) {
        const s = brSamples[i];
        ctx.fillStyle = "#292524";
        ctx.fillRect(s.x - 5, s.y + 6, 10, 125);
      }
      ctx.strokeStyle = "#44403c";
      ctx.lineWidth = 12;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        if (i === 0) ctx.moveTo(s.x, s.y + 4);
        else ctx.lineTo(s.x, s.y + 4);
      }
      ctx.stroke();

      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    } else {
      // Wooden Straight Bridge
      for (let i = 0; i < brSamples.length; i += 5) {
        const s = brSamples[i];
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + 6);
        ctx.lineTo(s.x, s.y + 130);
        ctx.stroke();
      }
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        if (i === 0) ctx.moveTo(s.x, s.y + 3);
        else ctx.lineTo(s.x, s.y + 3);
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(254, 243, 199, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < brSamples.length; i++) {
        const s = brSamples[i];
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTerrain(ctx, terrain, camX, camY, viewW, viewH, map, time) {
    const pal = map.palette;
    const samples = terrain.samples;
    if (samples.length < 2) return;

    const minX = camX - 96;
    const maxX = camX + viewW / terrain._renderZoom + 140;
    const bottomWorldY = camY + viewH / terrain._renderZoom + 320;

    let groundRun = [];
    let bridgeRun = [];

    const flushGroundRun = () => {
      if (groundRun.length < 2) {
        groundRun = [];
        return;
      }
      const grad = ctx.createLinearGradient(0, groundRun[0].y - 20, 0, bottomWorldY);
      grad.addColorStop(0, pal.groundFill);
      grad.addColorStop(0.45, pal.groundDeep);
      grad.addColorStop(1, "#030508");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(groundRun[0].x, bottomWorldY);
      for (const s of groundRun) ctx.lineTo(s.x, s.y);
      ctx.lineTo(groundRun[groundRun.length - 1].x, bottomWorldY);
      ctx.closePath();
      ctx.fill();

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 0; i < groundRun.length - 1; i++) {
        const a = groundRun[i];
        const b = groundRun[i + 1];
        ctx.strokeStyle =
          a.surface === "ice"
            ? "#7dd3fc"
            : a.surface === "sand"
            ? "#fbbf24"
            : a.surface === "hotrock"
            ? "#ea580c"
            : a.surface === "lunar"
            ? "#cbd5e1"
            : a.surface === "ramp"
            ? pal.accent
            : pal.crust;
        ctx.lineWidth = a.surface === "ice" ? 9 : 7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      groundRun = [];
    };

    const flushBridgeRun = () => {
      if (bridgeRun.length >= 2) {
        drawBridgeSection(ctx, bridgeRun, map, time, bottomWorldY);
      }
      bridgeRun = [];
    };

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.x < minX || s.x > maxX) continue;

      if (!s.hasGround) {
        flushGroundRun();
        flushBridgeRun();
        if (s.pitType === "lava" && i + 1 < samples.length) {
          const next = samples[i + 1];
          const lavaY = s.pitBottomY - 55 + Math.sin(time * 5 + s.x * 0.05) * 4;
          const lavaGrad = ctx.createLinearGradient(0, lavaY - 30, 0, bottomWorldY);
          lavaGrad.addColorStop(0, "#fb923c");
          lavaGrad.addColorStop(0.25, "#ef4444");
          lavaGrad.addColorStop(1, "#450a0a");
          ctx.fillStyle = lavaGrad;
          ctx.fillRect(s.x - 1, lavaY, next.x - s.x + 2, bottomWorldY - lavaY);
        }
      } else if (s.surface === "bridge") {
        flushGroundRun();
        bridgeRun.push(s);
      } else {
        flushBridgeRun();
        groundRun.push(s);
      }
    }
    flushGroundRun();
    flushBridgeRun();

    ctx.save();
    for (const p of terrain.sceneryProps) {
      if (p.x < minX || p.x > maxX) continue;
      const ground = terrain.sampleAt(p.x);
      if (!ground.hasGround || ground.surface === "bridge") continue;
      drawSceneryProp(ctx, p.x, ground.y, p.scale, p.variant, map, time);
    }
    ctx.restore();
  }

  function drawSceneryProp(ctx, x, y, scale, variant, map, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (map.id === "green_valley" || map.id === "forest_run") {
      const trunkH = map.id === "forest_run" ? 36 : 24;
      ctx.fillStyle = map.palette.silhouette;
      ctx.fillRect(-3, -trunkH, 6, trunkH);
      ctx.fillStyle = map.id === "forest_run" ? "#064e3b" : "#15803d";
      ctx.beginPath();
      ctx.moveTo(0, -trunkH - 46);
      ctx.lineTo(-20, -trunkH + 4);
      ctx.lineTo(20, -trunkH + 4);
      ctx.closePath();
      ctx.fill();
    } else if (map.id === "desert_rush") {
      ctx.fillStyle = "rgba(124, 45, 18, 0.55)";
      ctx.beginPath();
      ctx.arc(0, 0, 14 + variant * 4, Math.PI, 0);
      ctx.fill();
    } else if (map.id === "frozen_peaks") {
      ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.closePath();
      ctx.fill();
    } else if (map.id === "neon_city") {
      ctx.strokeStyle = variant % 2 === 0 ? "#22d3ee" : "#ec4899";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -48);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 4 + x * 0.02);
      ctx.fillRect(-10, -54, 20, 8);
    } else if (map.id === "volcano_trail" || map.id === "lava_realm") {
      ctx.fillStyle = map.id === "lava_realm" ? "#431407" : "#292524";
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(0, -28);
      ctx.lineTo(12, 0);
      ctx.closePath();
      ctx.fill();
      if (map.id === "lava_realm" && variant === 0) {
        ctx.fillStyle = `rgba(251, 146, 60, ${0.45 + 0.3 * Math.sin(time * 3 + x)})`;
        ctx.beginPath();
        ctx.arc(0, -28, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.id === "moon_drive") {
      // Lunar crater rim & regolith rock
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + variant * 5, 5, 0, Math.PI, 0);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderMapPreview(canvas, map) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    drawSkyAndSun(ctx, w, h, map, 1.5);
    drawParallaxLayers(ctx, w, h, 240, map, 1.5);

    const pal = map.palette;
    ctx.fillStyle = pal.groundFill;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) {
      const y = h * 0.72 + Math.sin(x * 0.028) * 16 * map.physics.hillScale;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.crust;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = h * 0.72 + Math.sin(x * 0.028) * 16 * map.physics.hillScale;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  Stickride.MapRenderer = {
    drawSkyAndSun,
    drawParallaxLayers,
    drawTerrain,
    renderMapPreview
  };
})(window);
