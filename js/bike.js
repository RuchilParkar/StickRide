/**
 * Motorized Vehicle Renderer: 15 distinct Motorcycle designs + 3 4-Wheel Car designs (zero bicycles).
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  function drawWheel(ctx, cx, cy, r, rot, style, accentColor, isBackground = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    if (isBackground) ctx.globalAlpha = 0.58;

    const isCar = style === "muscle" || style === "sports" || style === "supercar";
    const isCruiser = style === "cruiser" || style === "heavy_cruiser";
    const isAdv = style === "adventure";
    const tireWidth = isCar ? 6 : isCruiser ? 6.5 : 5.2;

    ctx.strokeStyle = isBackground ? "#05070c" : "#0b0f17";
    ctx.lineWidth = tireWidth;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    if (isAdv) {
      ctx.fillStyle = "#0b0f17";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r + 1.6), Math.sin(a) * (r + 1.6), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rim highlight + brake disc
    ctx.strokeStyle = isBackground ? "#64748b" : accentColor;
    ctx.lineWidth = style === "racing" || style === "superbike" || style === "supercar" ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isBackground ? "rgba(148,163,184,0.35)" : "rgba(226, 232, 240, 0.58)";
    ctx.lineWidth = isCar ? 2.2 : isCruiser ? 1.6 : 1.3;
    const spokes = isCar ? 5 : style === "racing" || style === "superbike" || style === "supersport" ? 4 : 7;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 3.5), Math.sin(a) * (r - 3.5));
      ctx.stroke();
    }

    ctx.fillStyle = isBackground ? "#64748b" : "#e2e8f0";
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function getMotorcycleGeometry(v, rearSusp = 0, frontSusp = 0) {
    const wb = v.wheelBase;
    const style = v.frameStyle;
    const isCruiser = style === "cruiser" || style === "heavy_cruiser";
    const isRace = style === "supersport" || style === "superbike" || style === "racing";
    const isAdv = style === "adventure";

    const rearHub = { x: -wb * 0.5, y: 6 - rearSusp };
    const frontHub = { x: wb * 0.5, y: 6 - frontSusp };
    const footpeg = { x: isCruiser ? 10 : isRace ? -10 : -5, y: isCruiser ? 6 : 4 };
    const seat = { x: -wb * 0.24, y: isCruiser ? -12 : isAdv ? -19 : -15 };
    const headTubeTop = {
      x: wb * (isCruiser ? 0.22 : 0.27),
      y: isRace ? -15 : isAdv ? -23 : isCruiser ? -18 : -19
    };
    const handlebar = {
      x: headTubeTop.x + (isRace ? 4 : isCruiser ? -6 : -1),
      y: headTubeTop.y - (isCruiser ? 10 : isAdv ? 8 : isRace ? 3 : 5)
    };
    return { rearHub, frontHub, footpeg, seat, headTubeTop, handlebar };
  }

  function drawMotorcycle(ctx, v, state) {
    const { rearWheelRot = 0, frontWheelRot = 0, rearSusp = 0, frontSusp = 0 } = state || {};
    const g = getMotorcycleGeometry(v, rearSusp, frontSusp);
    const style = v.frameStyle;
    const isCruiser = style === "cruiser" || style === "heavy_cruiser";
    const isRace = style === "supersport" || style === "superbike" || style === "racing";
    const isAdv = style === "adventure";

    drawWheel(ctx, g.rearHub.x, g.rearHub.y, v.wheelRadius, rearWheelRot, style, v.color);
    drawWheel(ctx, g.frontHub.x, g.frontHub.y, v.wheelRadius, frontWheelRot, style, v.color);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Swingarm + rear shock
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = isCruiser ? 6.2 : 5.2;
    ctx.beginPath();
    ctx.moveTo(g.rearHub.x, g.rearHub.y);
    ctx.lineTo(-4, 4);
    ctx.stroke();

    ctx.strokeStyle = v.secondaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(g.rearHub.x + 6, g.rearHub.y - 2);
    ctx.lineTo(-10, -10);
    ctx.stroke();

    // Exhaust pipe(s)
    ctx.strokeStyle = isCruiser ? "#e2e8f0" : "#94a3b8";
    ctx.lineWidth = isCruiser ? 5 : 4.2;
    ctx.beginPath();
    ctx.moveTo(-2, 6);
    ctx.lineTo(g.rearHub.x - (isCruiser ? 10 : 4), isCruiser ? 5 : g.rearHub.y - 8);
    ctx.stroke();
    if (style === "heavy_cruiser") {
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(g.rearHub.x - 8, 1);
      ctx.stroke();
    }

    // Engine block
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = isCruiser ? "#cbd5e1" : "#475569";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-13, -10, isCruiser ? 26 : 22, 15, 4);
    ctx.fill();
    ctx.stroke();

    // Trellis frame highlight for naked bikes
    if (style === "naked") {
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-12, -12);
      ctx.lineTo(g.headTubeTop.x, g.headTubeTop.y + 4);
      ctx.lineTo(2, -1);
      ctx.closePath();
      ctx.stroke();
    }

    // Front forks (raked out on cruisers, long travel on adventure)
    ctx.strokeStyle = isAdv || isCruiser ? "#e2e8f0" : "#cbd5e1";
    ctx.lineWidth = isCruiser ? 4.8 : 4.2;
    ctx.beginPath();
    ctx.moveTo(g.headTubeTop.x, g.headTubeTop.y);
    ctx.lineTo(g.frontHub.x, g.frontHub.y);
    ctx.stroke();

    // Body / Fairing / Tank silhouette
    ctx.fillStyle = v.color;
    ctx.strokeStyle = "#090d14";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isRace) {
      // Full aerodynamic sport/supersport/GP fairing + sharp tail + belly pan
      ctx.moveTo(g.rearHub.x - 4, -18);
      ctx.lineTo(g.seat.x + 5, g.seat.y + 2);
      ctx.lineTo(g.headTubeTop.x + 14, g.headTubeTop.y + 1);
      ctx.lineTo(g.headTubeTop.x + 18, 0);
      ctx.lineTo(4, 3);
      ctx.lineTo(-16, -8);
      ctx.closePath();
    } else if (isCruiser) {
      // Low-slung teardrop tank, deep rear fender & sissy/seat curve
      ctx.moveTo(g.rearHub.x - 10, -8);
      ctx.quadraticCurveTo(g.rearHub.x + 4, -17, g.seat.x + 6, g.seat.y + 2);
      ctx.lineTo(g.headTubeTop.x - 2, g.headTubeTop.y + 1);
      ctx.lineTo(g.headTubeTop.x + 4, -5);
      ctx.lineTo(-12, -4);
      ctx.closePath();
    } else if (isAdv) {
      // Tall beak fender, rally tank, rear luggage rack
      ctx.moveTo(g.rearHub.x - 8, -19);
      ctx.lineTo(g.seat.x + 6, g.seat.y + 2);
      ctx.lineTo(g.headTubeTop.x + 6, g.headTubeTop.y + 2);
      ctx.lineTo(g.frontHub.x + 4, g.headTubeTop.y + 10);
      ctx.lineTo(g.headTubeTop.x - 2, -6);
      ctx.lineTo(-16, -11);
      ctx.closePath();
    } else if (style === "sport_commuter" || style === "sport_mid") {
      // Half-faired sport bike
      ctx.moveTo(g.rearHub.x - 1, -15);
      ctx.lineTo(g.seat.x + 6, g.seat.y + 2);
      ctx.lineTo(g.headTubeTop.x + 10, g.headTubeTop.y + 2);
      ctx.lineTo(g.headTubeTop.x + 11, -3);
      ctx.lineTo(-12, -7);
      ctx.closePath();
    } else {
      // Commuter & street silhouette
      ctx.moveTo(g.rearHub.x + 1, -14);
      ctx.lineTo(g.seat.x + 6, g.seat.y + 1);
      ctx.lineTo(g.headTubeTop.x + 5, g.headTubeTop.y + 2);
      ctx.lineTo(g.headTubeTop.x + 2, -6);
      ctx.lineTo(-13, -8);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Windscreen for adventure & racing/supersport bikes
    if (isAdv || isRace) {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(g.headTubeTop.x + 6, g.headTubeTop.y + 1);
      ctx.lineTo(g.headTubeTop.x + (isAdv ? 2 : 12), g.headTubeTop.y - (isAdv ? 11 : 6));
      ctx.stroke();
    }

    // Racing number plate stripe
    if (style === "racing") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-10, -14, 16, 4);
    }

    // Headlight
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(g.headTubeTop.x + (isRace ? 15 : 6), g.headTubeTop.y + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Handlebars
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(g.headTubeTop.x, g.headTubeTop.y);
    ctx.lineTo(g.handlebar.x, g.handlebar.y);
    ctx.stroke();

    ctx.restore();
    return { category: "motorcycle", ...g };
  }

  function drawCar(ctx, v, state) {
    const {
      rearWheelRot = 0,
      frontWheelRot = 0,
      rearSusp = 0,
      rearInnerSusp = 0,
      frontInnerSusp = 0,
      frontSusp = 0
    } = state || {};

    const wb = v.wheelBase;
    const style = v.frameStyle;
    const rearX = -wb * 0.42;
    const frontX = wb * 0.42;
    const bodyLift = -((rearSusp + rearInnerSusp + frontInnerSusp + frontSusp) * 0.16);

    drawWheel(ctx, rearX - 7, 7 - rearInnerSusp, v.wheelRadius - 1, rearWheelRot, style, v.color, true);
    drawWheel(ctx, frontX - 7, 7 - frontInnerSusp, v.wheelRadius - 1, frontWheelRot, style, v.color, true);

    ctx.save();
    ctx.translate(0, bodyLift);

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rearX, -8);
    ctx.lineTo(rearX, 8 - rearSusp);
    ctx.moveTo(frontX, -8);
    ctx.lineTo(frontX, 8 - frontSusp);
    ctx.stroke();

    ctx.fillStyle = v.color;
    ctx.strokeStyle = "#090d14";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (style === "muscle") {
      ctx.moveTo(-wb * 0.6, 2);
      ctx.lineTo(-wb * 0.58, -15);
      ctx.lineTo(-wb * 0.34, -16);
      ctx.lineTo(-wb * 0.18, -28);
      ctx.lineTo(wb * 0.14, -28);
      ctx.lineTo(wb * 0.28, -16);
      ctx.lineTo(wb * 0.58, -14);
      ctx.lineTo(wb * 0.6, 2);
      ctx.closePath();
    } else if (style === "sports") {
      ctx.moveTo(-wb * 0.58, 2);
      ctx.lineTo(-wb * 0.56, -14);
      ctx.lineTo(-wb * 0.32, -16);
      ctx.lineTo(-wb * 0.14, -27);
      ctx.lineTo(wb * 0.18, -26);
      ctx.lineTo(wb * 0.38, -14);
      ctx.lineTo(wb * 0.6, -9);
      ctx.lineTo(wb * 0.58, 2);
      ctx.closePath();
    } else {
      ctx.moveTo(-wb * 0.6, 2);
      ctx.lineTo(-wb * 0.58, -15);
      ctx.lineTo(-wb * 0.28, -16);
      ctx.lineTo(-wb * 0.1, -26);
      ctx.lineTo(wb * 0.18, -25);
      ctx.lineTo(wb * 0.44, -12);
      ctx.lineTo(wb * 0.64, -5);
      ctx.lineTo(wb * 0.61, 2);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    if (style === "sports" || style === "supercar") {
      ctx.fillStyle = "#090d14";
      ctx.fillRect(-wb * 0.58, -22, 12, 3.5);
      ctx.fillRect(-wb * 0.53, -19, 3, 6);
    } else {
      ctx.fillStyle = "#090d14";
      ctx.fillRect(wb * 0.3, -20, 11, 5);
    }

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.moveTo(-wb * 0.24, -16);
    ctx.lineTo(-wb * 0.12, -25);
    ctx.lineTo(wb * 0.13, -25);
    ctx.lineTo(wb * 0.26, -15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(wb * 0.54, -10, 5, 4);
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(-wb * 0.59, -12, 4, 5);

    ctx.restore();

    drawWheel(ctx, rearX, 8 - rearSusp, v.wheelRadius, rearWheelRot, style, v.color, false);
    drawWheel(ctx, frontX, 8 - frontSusp, v.wheelRadius, frontWheelRot, style, v.color, false);

    return {
      category: "car",
      driverSeat: { x: -wb * 0.02, y: -17 + bodyLift }
    };
  }

  function drawVehicle(ctx, v, state) {
    if (v.category === "car") return drawCar(ctx, v, state);
    return drawMotorcycle(ctx, v, state);
  }

  function renderPreview(canvas, vehicle, time = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const floorY = h * 0.74;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, floorY);
    ctx.lineTo(w - 20, floorY);
    ctx.stroke();

    const grad = ctx.createRadialGradient(w * 0.5, floorY, 10, w * 0.5, floorY, w * 0.38);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, floorY - 30, w, 60);

    const span = vehicle.category === "car" ? 185 : 155;
    const scale = Math.min(w / span, h / 82);
    ctx.save();
    ctx.translate(w * 0.5, floorY - (vehicle.wheelRadius + (vehicle.category === "car" ? 8 : 6)) * scale);
    ctx.scale(scale, scale);
    drawVehicle(ctx, vehicle, {
      rearWheelRot: time * 2.6,
      frontWheelRot: time * 2.6
    });
    ctx.restore();
  }

  Stickride.VehicleRenderer = {
    drawVehicle,
    renderPreview
  };
})(window);
