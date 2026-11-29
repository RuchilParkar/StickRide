/**
 * Articulated stickman motorcyclist & car driver with customizable face, hair, eyes, skin, and helmet.
 * Preserves existing IK limb animations and crash ragdoll physics.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  function solveTwoBoneIK(ax, ay, bx, by, len1, len2, bendDir = 1) {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.max(0.001, Math.min(len1 + len2 - 0.5, Math.hypot(dx, dy)));
    const baseAngle = Math.atan2(dy, dx);
    const cosA = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
    const clamped = Math.max(-1, Math.min(1, cosA));
    const offset = Math.acos(clamped) * bendDir;
    return {
      x: ax + Math.cos(baseAngle + offset) * len1,
      y: ay + Math.sin(baseAngle + offset) * len1
    };
  }

  /**
   * Procedural Canvas renderer for the rider's customized head, skin, face, eyes, hair, and helmet.
   */
  function drawCustomHead(ctx, hx, hy, r, appearance, accentColor) {
    const app = appearance || {};
    const skinItem = Stickride.Data.getCosmeticItem("skin", app.skin || "light");
    const hairColorItem = Stickride.Data.getCosmeticItem("hairColor", app.hairColor || "midnight");
    const skinHex = (skinItem && skinItem.hex) || "#f5cba7";
    const hairHex = (hairColorItem && hairColorItem.hex) || "#0f172a";
    const hairStyle = app.hair || "short";
    const faceStyle = app.face || "classic";
    const eyeStyle = app.eyes || "normal";
    const helmetStyle = app.helmet || "open_face";

    ctx.save();
    ctx.translate(hx, hy);

    // 1. Hair back layer (ponytail / wild mane visible behind head/open helmet)
    if (helmetStyle === "none" || helmetStyle === "open_face") {
      ctx.fillStyle = hairHex;
      if (hairStyle === "ponytail") {
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.2);
        ctx.quadraticCurveTo(-r * 1.85, -r * 0.1, -r * 1.95, r * 0.75);
        ctx.quadraticCurveTo(-r * 1.25, r * 0.55, -r * 0.75, r * 0.25);
        ctx.closePath();
        ctx.fill();
      } else if (hairStyle === "wild") {
        ctx.beginPath();
        ctx.arc(-r * 0.45, -r * 0.2, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Head base (skin tone)
    ctx.fillStyle = skinHex;
    ctx.strokeStyle = "#090d14";
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Facial Expression (facing right)
    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.1, r * 0.13);

    if (faceStyle === "smirk") {
      ctx.beginPath();
      ctx.moveTo(r * 0.18, r * 0.36);
      ctx.quadraticCurveTo(r * 0.48, r * 0.42, r * 0.62, r * 0.22);
      ctx.stroke();
    } else if (faceStyle === "determined") {
      ctx.beginPath();
      ctx.moveTo(r * 0.22, r * 0.38);
      ctx.lineTo(r * 0.58, r * 0.34);
      ctx.stroke();
    } else if (faceStyle === "grin") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(r * 0.38, r * 0.28, r * 0.28, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else if (faceStyle === "mask") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(-r * 0.1, r * 0.08, r * 1.02, r * 0.68, r * 0.2);
      ctx.fill();
      ctx.strokeStyle = accentColor || "#38bdf8";
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(r * 0.15, r * 0.42);
      ctx.lineTo(r * 0.72, r * 0.42);
      ctx.stroke();
    } else {
      // Classic minimal mouth
      ctx.beginPath();
      ctx.moveTo(r * 0.25, r * 0.35);
      ctx.lineTo(r * 0.55, r * 0.35);
      ctx.stroke();
    }

    // 4. Eyes / Goggles / Shades
    if (faceStyle === "shades") {
      ctx.fillStyle = "#020617";
      ctx.fillRect(r * 0.15, -r * 0.32, r * 0.78, r * 0.32);
      ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
      ctx.fillRect(r * 0.25, -r * 0.28, r * 0.28, r * 0.14);
    } else if (eyeStyle === "goggles") {
      ctx.fillStyle = "#f97316";
      ctx.strokeStyle = "#090d14";
      ctx.lineWidth = Math.max(1.1, r * 0.12);
      ctx.beginPath();
      ctx.roundRect(r * 0.12, -r * 0.35, r * 0.82, r * 0.38, r * 0.14);
      ctx.fill();
      ctx.stroke();
    } else if (eyeStyle === "cyber") {
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(r * 0.12, -r * 0.28, r * 0.82, r * 0.22);
    } else if (eyeStyle === "fierce") {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(r * 0.48, -r * 0.12, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = Math.max(1.1, r * 0.13);
      ctx.beginPath();
      ctx.moveTo(r * 0.25, -r * 0.34);
      ctx.lineTo(r * 0.68, -r * 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(r * 0.48, -r * 0.12, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Hair top/front layer (visible when no full helmet covers it)
    if (helmetStyle === "none" || helmetStyle === "open_face") {
      ctx.fillStyle = hairHex;
      if (hairStyle === "spiky") {
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, -r * 0.3);
        ctx.lineTo(-r * 0.65, -r * 1.35);
        ctx.lineTo(-r * 0.1, -r * 0.9);
        ctx.lineTo(r * 0.2, -r * 1.4);
        ctx.lineTo(r * 0.55, -r * 0.85);
        ctx.lineTo(r * 0.95, -r * 1.05);
        ctx.lineTo(r * 0.7, -r * 0.35);
        ctx.closePath();
        ctx.fill();
      } else if (hairStyle === "mohawk") {
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.7);
        ctx.lineTo(-r * 0.2, -r * 1.55);
        ctx.lineTo(r * 0.45, -r * 1.45);
        ctx.lineTo(r * 0.6, -r * 0.65);
        ctx.closePath();
        ctx.fill();
      } else if (hairStyle === "swept") {
        ctx.beginPath();
        ctx.ellipse(-r * 0.05, -r * 0.68, r * 1.05, r * 0.48, -0.18, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // short / ponytail / wild top cap
        ctx.beginPath();
        ctx.arc(0, -r * 0.12, r * 1.02, Math.PI * 0.95, Math.PI * 2.02);
        ctx.fill();
      }
    }

    // 6. Helmet Layer
    if (helmetStyle === "open_face") {
      ctx.fillStyle = accentColor || "#38bdf8";
      ctx.strokeStyle = "#090d14";
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.arc(-r * 0.06, -r * 0.06, r * 1.12, Math.PI * 0.75, Math.PI * 1.92);
      ctx.lineTo(-r * 0.15, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (helmetStyle === "full_face" || helmetStyle === "champ_gold") {
      const shellColor = helmetStyle === "champ_gold" ? "#f59e0b" : accentColor || "#38bdf8";
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = "#090d14";
      ctx.lineWidth = Math.max(1.2, r * 0.15);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Visor cutout showing rider eyes
      ctx.fillStyle = helmetStyle === "champ_gold" ? "rgba(15, 23, 42, 0.85)" : "rgba(15, 23, 42, 0.75)";
      ctx.beginPath();
      ctx.roundRect(r * 0.08, -r * 0.42, r * 0.98, r * 0.56, r * 0.22);
      ctx.fill();
      ctx.fillStyle = helmetStyle === "champ_gold" ? "#fde047" : "#7dd3fc";
      ctx.globalAlpha = 0.5;
      ctx.fillRect(r * 0.22, -r * 0.34, r * 0.55, r * 0.14);
      ctx.globalAlpha = 1;
    } else if (helmetStyle === "motocross") {
      ctx.fillStyle = accentColor || "#f97316";
      ctx.strokeStyle = "#090d14";
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.16, Math.PI * 0.35, Math.PI * 2.08);
      ctx.lineTo(r * 1.25, r * 0.42);
      ctx.lineTo(r * 0.4, r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // MX Peak visor
      ctx.fillStyle = "#090d14";
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.85);
      ctx.lineTo(r * 1.5, -r * 0.65);
      ctx.lineTo(r * 0.85, -r * 0.42);
      ctx.closePath();
      ctx.fill();

      // MX Goggle slit
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(r * 0.15, -r * 0.35, r * 0.8, r * 0.34);
    } else if (helmetStyle === "cyber_helm") {
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = Math.max(1.4, r * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing neon visor strip
      ctx.fillStyle = "#ec4899";
      ctx.beginPath();
      ctx.roundRect(r * 0.05, -r * 0.36, r * 1.05, r * 0.42, r * 0.18);
      ctx.fill();
    }

    ctx.restore();
  }

  class Rider {
    constructor() {
      this.leanVisual = 0;
      this.ragdoll = null;
    }

    reset() {
      this.leanVisual = 0;
      this.ragdoll = null;
    }

    triggerCrash(worldX, worldY, vx, vy, angle) {
      this.ragdoll = {
        x: worldX,
        y: worldY - 24,
        vx: vx * 0.72 + (Math.random() - 0.3) * 110,
        vy: Math.min(-140, vy * 0.5 - 170),
        rot: angle,
        vRot: (Math.random() > 0.5 ? 1 : -1) * (5.5 + Math.random() * 4)
      };
    }

    update(dt, leanInput, grounded, terrain) {
      this.leanVisual += (leanInput - this.leanVisual) * Math.min(1, dt * 10);

      if (this.ragdoll) {
        const r = this.ragdoll;
        r.vy += 980 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.vRot * dt;

        const s = terrain.sampleAt(r.x);
        if (s.hasGround && r.y + 12 > s.y) {
          r.y = s.y - 12;
          r.vy = -Math.abs(r.vy) * 0.35;
          r.vx *= 0.78;
          r.vRot *= 0.72;
        }
      }
    }

    drawOnVehicle(ctx, geom, vehicle, accentColor, airborne, appearance) {
      if (geom.category === "car") {
        const seat = geom.driverSeat;
        drawCustomHead(ctx, seat.x, seat.y - 4, 5.2, appearance, vehicle.color || accentColor);
        return;
      }

      const lean = this.leanVisual;
      const style = vehicle.frameStyle;
      const isSportTuck = style === "supersport" || style === "superbike" || style === "racing";
      const isCruiser = style === "cruiser" || style === "heavy_cruiser";
      const crouch = isSportTuck ? 5 : 0;
      const airLift = airborne ? -2 : 0;

      const hipX = geom.seat.x + lean * 7 + (isCruiser ? -2 : 3);
      const hipY = geom.seat.y - 5 + airLift;

      const shoulderX = hipX + (isCruiser ? 4 : 10) + lean * 8 + crouch;
      const shoulderY = hipY - 19 + crouch;

      const headX = shoulderX + 3 + lean * 2;
      const headY = shoulderY - 9;

      const handX = geom.handlebar.x;
      const handY = geom.handlebar.y;
      const elbow = solveTwoBoneIK(shoulderX, shoulderY, handX, handY, 13, 13, 1);

      const footTarget = geom.footpeg;
      const knee = solveTwoBoneIK(hipX, hipY, footTarget.x, footTarget.y, 15, 15, -1);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#090d14";

      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(knee.x, knee.y);
      ctx.lineTo(footTarget.x, footTarget.y);
      ctx.stroke();

      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX, shoulderY);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(elbow.x, elbow.y);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      drawCustomHead(ctx, headX, headY, 7.6, appearance, vehicle.color || accentColor);
      ctx.restore();
    }

    drawRagdoll(ctx, vehicle, appearance) {
      if (!this.ragdoll) return;
      const r = this.ragdoll;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.lineCap = "round";
      ctx.strokeStyle = "#090d14";
      ctx.lineWidth = 4.5;

      ctx.beginPath();
      ctx.moveTo(-6, 8);
      ctx.lineTo(6, -10);
      ctx.stroke();

      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(6, -10);
      ctx.lineTo(18, -16);
      ctx.moveTo(6, -10);
      ctx.lineTo(-4, -20);
      ctx.moveTo(-6, 8);
      ctx.lineTo(-16, 18);
      ctx.moveTo(-6, 8);
      ctx.lineTo(4, 20);
      ctx.stroke();

      drawCustomHead(ctx, 10, -17, 7.0, appearance, vehicle.color);
      ctx.restore();
    }
  }

  Rider.renderPortraitPreview = function (canvas, appearance, accentColor = "#38bdf8", time = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.2)");
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const bob = Math.sin(time * 2.5) * 3;
    const cx = w * 0.48;
    const cy = h * 0.44 + bob;

    // Shoulders & riding jacket silhouette
    ctx.save();
    ctx.strokeStyle = "#090d14";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 28, h + 6);
    ctx.quadraticCurveTo(cx, cy + 44, cx + 26, h + 6);
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 38, h);
    ctx.quadraticCurveTo(cx, cy + 32, cx + 38, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawCustomHead(ctx, cx, cy, 38, appearance, accentColor);
  };

  Stickride.Rider = Rider;
})(window);
