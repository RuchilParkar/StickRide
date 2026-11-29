/**
 * Smooth spline-interpolated procedural terrain, 4 physical bridge types, coins, fuel, and boosters.
 * Enforces smooth 0-25 deg rolling hills (up to ~34 deg on steep sections) with zero abrupt cliffs.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});
  const STEP = 16;
  const START_X = 60;
  const PX_PER_METER = 22;

  function cosineEase(t) {
    return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
  }

  class Terrain {
    constructor() {
      this.samples = [];
      this.coins = [];
      this.fuels = [];
      this.boosters = [];
      this.bridges = [];
      this.startIndex = 0; // worldX = (startIndex + i) * STEP
      this.map = null;
      this.difficulty = null;
      this.cursorY = 380;
      this.segmentCount = 0;
      this.sceneryProps = [];
      this.nextFuelSpawnX = START_X + 95 * PX_PER_METER;
      this.nextBoostSpawnX = START_X + 360 * PX_PER_METER;
      this._renderZoom = 1;
    }

    reset(map, difficulty) {
      this.map = map;
      this.difficulty = difficulty;
      this.samples = [];
      this.coins = [];
      this.fuels = [];
      this.boosters = [];
      this.bridges = [];
      this.startIndex = -20; // start at -320px
      this.cursorY = 380;
      this.segmentCount = 0;
      this.sceneryProps = [];
      this.nextFuelSpawnX = START_X + (78 + Math.random() * 44) * PX_PER_METER;
      this.nextBoostSpawnX = START_X + (300 + Math.random() * 240) * PX_PER_METER;

      // Smooth starting runway (-320px to +320px)
      this._appendRunway(40, map.physics.surfaceDefault);
      this.ensureAhead(2600);
    }

    getLastX() {
      return (this.startIndex + this.samples.length - 1) * STEP;
    }

    ensureAhead(targetX) {
      while (this.getLastX() < targetX) {
        this._generateNextSegment();
      }
      this._spawnPickupsInRange();
    }

    pruneBehind(minX) {
      const minIdx = Math.floor(minX / STEP);
      const drop = minIdx - this.startIndex;
      if (drop > 20) {
        this.samples.splice(0, drop);
        this.startIndex += drop;
      }
      this.sceneryProps = this.sceneryProps.filter((p) => p.x > minX - 120);
      this.coins = this.coins.filter((c) => !c.collected && c.x > minX);
      this.fuels = this.fuels.filter((f) => !f.collected && f.x > minX);
      this.boosters = this.boosters.filter((b) => !b.collected && b.x > minX);
      this.bridges = this.bridges.filter((br) => br.endX > minX - 120);
    }

    /**
     * Updates dynamic wooden suspension bridge plank flex & spring recovery.
     */
    updateBridges(dt) {
      const springBack = 1 - Math.exp(-9 * dt);
      for (const s of this.samples) {
        if (s.bridgeType === "suspension") {
          s.flexVel = (s.flexVel || 0) * Math.exp(-8 * dt) - (s.flexY || 0) * 65 * dt;
          s.flexY = Math.max(-4, Math.min(18, (s.flexY || 0) + s.flexVel * dt));
          s.flexY *= 1 - springBack * 0.15;
        } else if (s.flexY) {
          s.flexY = 0;
        }
      }
    }

    applyBridgeLoad(worldX, weightImpulse) {
      const idx = Math.round(worldX / STEP) - this.startIndex;
      for (let offset = -3; offset <= 3; offset++) {
        const s = this.samples[idx + offset];
        if (!s || !s.hasGround || s.bridgeType !== "suspension") continue;
        // Anchor ends remain rigid; center planks flex smoothly
        const edgeFade = Math.sin((s.bridgeT ?? 0.5) * Math.PI);
        const falloff = 1 - Math.abs(offset) / 4;
        s.flexVel = (s.flexVel || 0) + weightImpulse * falloff * edgeFade;
      }
    }

    _hasPickupNear(x, minGap = 92) {
      for (const f of this.fuels) {
        if (!f.collected && Math.abs(f.x - x) < minGap) return true;
      }
      for (const b of this.boosters) {
        if (!b.collected && Math.abs(b.x - x) < minGap) return true;
      }
      for (const c of this.coins) {
        if (!c.collected && Math.abs(c.x - x) < minGap * 0.55) return true;
      }
      return false;
    }

    _findSafeGroundSampleNear(targetX) {
      if (this.samples.length < 6) return null;
      const startRel = Math.max(2, Math.floor(targetX / STEP) - this.startIndex);
      for (let i = startRel; i < this.samples.length - 2; i++) {
        const prev = this.samples[i - 1];
        const curr = this.samples[i];
        const next = this.samples[i + 1];
        if (
          curr.x > START_X + 35 * PX_PER_METER &&
          prev.hasGround &&
          curr.hasGround &&
          next.hasGround &&
          !this._hasPickupNear(curr.x, 92)
        ) {
          return curr;
        }
      }
      return null;
    }

    _spawnPickupsInRange() {
      const maxReachableX = this.getLastX() - 96;
      const fuelSpacingScale = (this.difficulty && this.difficulty.modifiers.fuelSpacingScale) || 1.0;

      while (this.nextFuelSpawnX < maxReachableX) {
        const s = this._findSafeGroundSampleNear(this.nextFuelSpawnX);
        if (!s) break;
        const isStation = Math.random() < 0.25;
        this.fuels.push({
          x: s.x,
          y: s.y - (isStation ? 28 : 22),
          groundY: s.y,
          kind: isStation ? "station" : "can",
          refillAmount: isStation ? 100 : 42,
          r: isStation ? 24 : 18,
          phase: s.x * 0.02,
          collected: false
        });
        this.nextFuelSpawnX = s.x + (76 + Math.random() * 50) * fuelSpacingScale * PX_PER_METER;
      }

      while (this.nextBoostSpawnX < maxReachableX) {
        const s = this._findSafeGroundSampleNear(this.nextBoostSpawnX);
        if (!s) break;
        this.boosters.push({
          x: s.x,
          y: s.y - 34,
          groundY: s.y,
          amount: 34,
          r: 20,
          phase: s.x * 0.025,
          collected: false
        });
        this.nextBoostSpawnX = s.x + (300 + Math.random() * 300) * PX_PER_METER;
      }
    }

    addCoin(x, y) {
      this.coins.push({
        x,
        y,
        r: 12,
        phase: x * 0.03,
        collected: false
      });
    }

    _pushSample(targetY, hasGround = true, surface = null, pitType = null, pitBottomY = null, extra = null) {
      const idx = this.startIndex + this.samples.length;
      const x = idx * STEP;
      let y = Math.max(150, Math.min(560, targetY));

      // Enforce continuous slope limits so no vertical cliffs or jagged drops ever occur
      if (hasGround && this.samples.length > 0) {
        const prev = this.samples[this.samples.length - 1];
        if (prev.hasGround) {
          const maxDy = extra && extra.steep ? 10.6 : 7.45; // ~33.5 deg steep, ~25 deg normal
          const dy = y - prev.y;
          if (Math.abs(dy) > maxDy) {
            y = prev.y + Math.sign(dy) * maxDy;
          }
        }
      }

      this.cursorY = y;
      this.samples.push({
        x,
        y,
        hasGround,
        surface: surface || this.map.physics.surfaceDefault,
        pitType,
        pitBottomY: pitBottomY ?? y + 230,
        bridgeType: extra ? extra.bridgeType || null : null,
        bridgeT: extra ? extra.bridgeT ?? 0.5 : 0.5,
        flexY: 0,
        flexVel: 0
      });
      return x;
    }

    _appendRunway(count, surface) {
      for (let i = 0; i < count; i++) {
        const x = this._pushSample(this.cursorY, true, surface);
        this._maybeSpawnScenery(x, this.cursorY);
      }
    }

    _appendSmoothTransition(steps, deltaY, surface = null, spawnCoins = true, steep = false) {
      const startY = this.cursorY;
      const endY = Math.max(160, Math.min(550, startY + deltaY));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const y = startY + (endY - startY) * cosineEase(t);
        const x = this._pushSample(y, true, surface, null, null, { steep });
        if (spawnCoins && i % 5 === 2 && Math.random() < 0.34 * this.difficulty.modifiers.coinRate) {
          this.addCoin(x, this.cursorY - 38);
        }
        this._maybeSpawnScenery(x, this.cursorY);
      }
    }

    _maybeSpawnScenery(x, y) {
      if (Math.random() > 0.14) return;
      this.sceneryProps.push({
        x,
        y,
        scale: 0.7 + Math.random() * 0.7,
        variant: Math.floor(Math.random() * 3)
      });
    }

    _chooseSurface(mPhys) {
      if (this.map.id === "frozen_peaks" && Math.random() < 0.5) return "ice";
      if (this.map.id === "lava_realm" && Math.random() < 0.45) return "hotrock";
      return mPhys.surfaceDefault;
    }

    _generateNextSegment() {
      this.segmentCount++;
      const mPhys = this.map.physics;
      const dMod = this.difficulty.modifiers;
      const progress = Math.min(1.38, 1 + this.segmentCount * 0.015 * dMod.speedRamp);

      const roll = Math.random();
      const gapProb = mPhys.gapFrequency * (this.difficulty.id === "easy" ? 0.75 : 1.0);
      const bridgeProb = gapProb + mPhys.bridgeFrequency;

      if (this.segmentCount > 1 && roll < gapProb) {
        this._buildSmoothGapJump(dMod, progress);
      } else if (this.segmentCount > 1 && roll < bridgeProb) {
        this._buildBridge(dMod);
      } else if (roll < bridgeProb + 0.24) {
        this._buildSmoothRampJump(dMod, progress);
      } else if (roll < bridgeProb + 0.56) {
        this._buildValleyAndClimb(mPhys, dMod, progress);
      } else {
        this._buildRollingHills(mPhys, dMod, progress);
      }
    }

    _buildRollingHills(mPhys, dMod, progress) {
      const steps = 28 + Math.floor(Math.random() * 18);
      const amp = (28 + Math.random() * 36) * mPhys.hillScale * dMod.hillAmp * Math.min(1.22, progress);
      const startY = this.cursorY;
      const endDrift = (Math.random() - 0.5) * 44 * dMod.slopeSteepness;
      const surface = this._chooseSurface(mPhys);

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const hill = Math.sin(t * Math.PI * 2) * amp * 0.55;
        const drift = endDrift * cosineEase(t);
        const y = startY + hill + drift;
        const x = this._pushSample(y, true, surface);
        this._maybeSpawnScenery(x, this.cursorY);

        if (i > 4 && i < steps - 4 && i % 4 === 0 && Math.random() < 0.36 * dMod.coinRate) {
          this.addCoin(x, this.cursorY - 38);
        }
      }
    }

    _buildValleyAndClimb(mPhys, dMod, progress) {
      const valleyDepth = (44 + Math.random() * 42) * mPhys.hillScale * dMod.hillAmp * Math.min(1.2, progress);
      const climbRise = (48 + Math.random() * 44) * mPhys.hillScale * dMod.hillAmp * Math.min(1.2, progress);
      const isSteep = this.difficulty.id === "hard" || this.map.id === "volcano_trail" || this.map.id === "lava_realm";
      const surface = this._chooseSurface(mPhys);

      // Smooth descent into valley
      this._appendSmoothTransition(16, valleyDepth, surface, true, false);
      // Smooth valley floor
      this._appendSmoothTransition(6, 0, surface, false, false);
      // Challenging uphill climb (clamped <= 33 deg)
      this._appendSmoothTransition(isSteep ? 16 : 20, -climbRise, surface, true, isSteep);
      // Smooth crest plateau
      this._appendSmoothTransition(6, 0, surface, false, false);
    }

    _buildSmoothRampJump(dMod, progress) {
      const rampRise = (26 + Math.random() * 20) * dMod.hillAmp;
      const surface = this.map.physics.surfaceDefault;

      // Smooth approach + curved takeoff lip
      this._appendSmoothTransition(10, 12, surface, false, false);
      this._appendSmoothTransition(10, -rampRise, "ramp", false, true);

      const lipY = this.cursorY;
      const gapWidthSteps = Math.max(
        4,
        Math.min(10, Math.round((4.5 + Math.random() * 3.5) * dMod.gapScale * Math.min(1.15, progress)))
      );
      const pitType = this.map.id === "volcano_trail" || this.map.id === "lava_realm" ? "lava" : "gap";

      for (let i = 1; i <= gapWidthSteps; i++) {
        const t = i / (gapWidthSteps + 1);
        const arcY = lipY - Math.sin(t * Math.PI) * 68;
        const x = this._pushSample(lipY + 24, false, "gap", pitType, lipY + 215);
        if (i % 2 === 1 && Math.random() < 0.8 * dMod.coinRate) {
          this.addCoin(x, arcY);
        }
      }

      // Smooth lower landing apron so jumps connect comfortably
      this.cursorY = Math.min(525, lipY + 22);
      this._appendSmoothTransition(14, 24, surface, true, false);
    }

    _buildSmoothGapJump(dMod, progress) {
      const surface = this.map.physics.surfaceDefault;
      this._appendSmoothTransition(10, -14, surface, false, false);
      const rimY = this.cursorY;
      const pitType = this.map.id === "volcano_trail" || this.map.id === "lava_realm" ? "lava" : "gap";
      const gapSteps = Math.max(
        4,
        Math.min(9, Math.round((4 + Math.random() * 3) * dMod.gapScale * Math.min(1.15, progress)))
      );

      for (let i = 0; i < gapSteps; i++) {
        const t = (i + 1) / (gapSteps + 1);
        const x = this._pushSample(rimY + 18, false, pitType, pitType, rimY + 200);
        if (i % 2 === 0 && Math.random() < 0.72 * dMod.coinRate) {
          this.addCoin(x, rimY - 50 - Math.sin(t * Math.PI) * 32);
        }
      }

      this.cursorY = Math.min(525, rimY + 14);
      this._appendSmoothTransition(12, 14, surface, true, false);
    }

    _pickBridgeType() {
      switch (this.map.id) {
        case "green_valley":
        case "forest_run":
          return Math.random() < 0.6 ? "suspension" : "wooden";
        case "desert_rush":
          return Math.random() < 0.45 ? "suspension" : "wooden";
        case "frozen_peaks":
        case "neon_city":
        case "moon_drive":
          return "stone";
        case "volcano_trail":
          return Math.random() < 0.55 ? "lava" : "stone";
        case "lava_realm":
          return Math.random() < 0.8 ? "lava" : "stone";
        default:
          return "wooden";
      }
    }

    _buildBridge(dMod) {
      const surface = this.map.physics.surfaceDefault;
      // Smooth approach embankment connecting directly to bridge height
      this._appendSmoothTransition(8, 0, surface, false, false);

      const bridgeType = this._pickBridgeType();
      const bridgeSteps = bridgeType === "suspension" ? 24 : bridgeType === "stone" ? 20 : 22;
      const startY = this.cursorY;
      const startX = this.getLastX() + STEP;
      const underPitType = bridgeType === "lava" || this.map.id === "lava_realm" || this.map.id === "volcano_trail" ? "lava" : "canyon";

      for (let i = 0; i < bridgeSteps; i++) {
        const t = (i + 0.5) / bridgeSteps;
        let offset = 0;
        if (bridgeType === "suspension") {
          offset = Math.sin(t * Math.PI) * 14;
        } else if (bridgeType === "stone") {
          offset = -Math.sin(t * Math.PI) * 10; // slight stone arch crown
        }
        const y = startY + offset;
        const x = this._pushSample(y, true, "bridge", underPitType, startY + 145, {
          bridgeType,
          bridgeT: t
        });
        if (i % 4 === 2 && Math.random() < 0.55 * dMod.coinRate) {
          this.addCoin(x, y - 38);
        }
      }

      const endX = this.getLastX();
      this.bridges.push({
        type: bridgeType,
        startX,
        endX,
        deckY: startY,
        underY: startY + 145,
        underPitType
      });

      // Smooth exit embankment at exact bridge end height
      this.cursorY = startY;
      this._appendSmoothTransition(8, 0, surface, false, false);
    }

    drawCoins(ctx, time) {
      for (const c of this.coins) {
        if (c.collected) continue;
        const spin = Math.cos(time * 5 + c.phase);
        const w = Math.max(3, Math.abs(spin) * c.r);
        const bob = Math.sin(time * 3.5 + c.phase) * 3;
        const cy = c.y + bob;

        ctx.save();
        ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
        ctx.beginPath();
        ctx.arc(c.x, cy, c.r + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f59e0b";
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, cy, w, c.r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (w > 5) {
          ctx.fillStyle = "#fde68a";
          ctx.beginPath();
          ctx.ellipse(c.x - w * 0.2, cy - 2, w * 0.35, c.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const f of this.fuels) {
        if (f.collected) continue;
        const pulse = 0.75 + 0.25 * Math.sin(time * 5 + f.phase);
        const bob = f.kind === "can" ? Math.sin(time * 3.2 + f.phase) * 3 : 0;
        const fy = f.y + bob;

        ctx.save();
        ctx.fillStyle = f.kind === "station" ? `rgba(34, 197, 94, ${0.22 * pulse})` : `rgba(249, 115, 22, ${0.24 * pulse})`;
        ctx.beginPath();
        ctx.arc(f.x, fy, f.kind === "station" ? 34 : 25, 0, Math.PI * 2);
        ctx.fill();

        if (f.kind === "station") {
          ctx.fillStyle = "#16a34a";
          ctx.strokeStyle = "#dcfce7";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(f.x - 14, f.groundY - 46, 28, 46, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#052e16";
          ctx.fillRect(f.x - 9, f.groundY - 39, 18, 13);
          ctx.fillStyle = "#4ade80";
          ctx.fillRect(f.x - 7, f.groundY - 37, 14, 4);

          ctx.fillStyle = `rgba(74, 222, 128, ${0.65 + 0.35 * pulse})`;
          ctx.beginPath();
          ctx.arc(f.x, f.groundY - 53, 6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#ef4444";
          ctx.strokeStyle = "#fee2e2";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(f.x - 11, fy - 13, 22, 26, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#f97316";
          ctx.fillRect(f.x + 5, fy - 18, 5, 6);
          ctx.fillStyle = "#fef2f2";
          ctx.fillRect(f.x - 6, fy - 8, 12, 4);

          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(f.x, fy + 4, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const b of this.boosters) {
        if (b.collected) continue;
        const pulse = 0.75 + 0.25 * Math.sin(time * 7 + b.phase);
        const bob = Math.sin(time * 4 + b.phase) * 4;
        const by = b.y + bob;

        ctx.save();
        const grad = ctx.createRadialGradient(b.x, by, 4, b.x, by, 34);
        grad.addColorStop(0, "rgba(34, 211, 238, 0.75)");
        grad.addColorStop(0.6, "rgba(14, 165, 233, 0.25)");
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, by, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#0284c7";
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(b.x, by, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.moveTo(b.x + 2, by - 9);
        ctx.lineTo(b.x - 6, by + 1);
        ctx.lineTo(b.x, by + 1);
        ctx.lineTo(b.x - 2, by + 9);
        ctx.lineTo(b.x + 6, by - 1);
        ctx.lineTo(b.x, by - 1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(125, 211, 252, ${pulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(b.x - 7, by - 21);
        ctx.lineTo(b.x, by - 27);
        ctx.lineTo(b.x + 7, by - 21);
        ctx.stroke();
        ctx.restore();
      }
    }

    sampleAt(worldX) {
      if (this.samples.length < 2) {
        return {
          x: worldX,
          y: 380,
          normalX: 0,
          normalY: -1,
          hasGround: true,
          surface: "grass",
          bridgeType: null,
          pitType: null,
          pitBottomY: 600
        };
      }

      const rel = worldX / STEP - this.startIndex;
      const i = Math.max(0, Math.min(this.samples.length - 2, Math.floor(rel)));
      const t = Math.max(0, Math.min(1, rel - i));
      const a = this.samples[i];
      const b = this.samples[i + 1];

      const ay = a.y + (a.flexY || 0);
      const by = b.y + (b.flexY || 0);
      const y = ay + (by - ay) * t;
      const dx = STEP;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const normalX = dy / len;
      const normalY = -dx / len;

      const hasGround = a.hasGround && b.hasGround;
      return {
        x: worldX,
        y,
        normalX,
        normalY,
        hasGround,
        surface: a.surface,
        bridgeType: a.bridgeType || b.bridgeType,
        pitType: a.pitType || b.pitType,
        pitBottomY: a.pitBottomY + (b.pitBottomY - a.pitBottomY) * t
      };
    }
  }

  Stickride.Terrain = Terrain;
})(window);
