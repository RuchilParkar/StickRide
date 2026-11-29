/**
 * Main Game Engine: single requestAnimationFrame loop, particles, ambient effects,
 * run lifecycle, coin collection, crash animation, and menu background demo ride.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class GameEngine {
    constructor({ saveSystem, audio, input, onHudUpdate, onRunEnd, onBanner, onPickup }) {
      this.save = saveSystem;
      this.audio = audio;
      this.input = input;
      this.onHudUpdate = onHudUpdate;
      this.onRunEnd = onRunEnd;
      this.onBanner = onBanner;
      this.onPickup = onPickup;

      this.gameCanvas = document.getElementById("game-canvas");
      this.bgCanvas = document.getElementById("bg-canvas");
      this.gameCtx = this.gameCanvas.getContext("2d");
      this.bgCtx = this.bgCanvas.getContext("2d");

      this.camera = new Stickride.Camera();
      this.terrain = new Stickride.Terrain();
      this.physics = new Stickride.VehiclePhysics();
      this.rider = new Stickride.Rider();

      this.particles = [];
      this.ambientMotes = [];
      this._initAmbientMotes();

      this.mode = "menu"; // 'menu' | 'playing' | 'paused' | 'crashing' | 'results'
      this.rafId = null;
      this.lastTimestamp = 0;
      this.accumulator = 0;
      this.time = 0;
      this.crashTimer = 0;

      this.activeMap = Stickride.Data.getMap("green_valley");
      this.activeDifficulty = Stickride.Data.getDifficulty("normal");
      this.activeVehicle = Stickride.Data.getVehicle("starter");

      this.startX = 60;
      this.distanceMeters = 0;
      this.runCoins = 0;
      this.landedFlipThisRun = false;
      this.rewardClaimed = false;
      this.menuScroll = 0;

      this.resize = this.resize.bind(this);
      this._tick = this._tick.bind(this);
      global.addEventListener("resize", this.resize);
      this.resize();
    }

    _initAmbientMotes() {
      this.ambientMotes = [];
      for (let i = 0; i < 42; i++) {
        this.ambientMotes.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.5 + Math.random() * 2.5,
          speed: 0.3 + Math.random() * 0.8,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    resize() {
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      const w = global.innerWidth;
      const h = global.innerHeight;
      for (const canvas of [this.gameCanvas, this.bgCanvas]) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      this.viewW = w;
      this.viewH = h;
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      this.rafId = global.requestAnimationFrame(this._tick);
    }

    setMode(mode) {
      this.mode = mode;
      if (mode === "menu") {
        this.audio.stopVehicleSound();
        this.gameCanvas.classList.add("hidden");
        this.bgCanvas.classList.remove("hidden");
      } else {
        this.bgCanvas.classList.add("hidden");
        this.gameCanvas.classList.remove("hidden");
      }
    }

    startNewRun() {
      this.activeMap = Stickride.Data.getMap(this.save.data.selectedMap);
      this.activeDifficulty = Stickride.Data.getDifficulty(this.save.data.selectedDifficulty);
      const baseVehicle = Stickride.Data.getVehicle(this.save.data.selectedVehicle);
      this.activeVehicle = Stickride.Data.getUpgradedVehicle(
        baseVehicle,
        this.save.getVehicleUpgrades(baseVehicle.id)
      );

      this.terrain.reset(this.activeMap, this.activeDifficulty);
      this.physics.spawn(this.terrain, this.activeVehicle);
      this.rider.reset();
      this.particles = [];
      this.camera.reset(this.physics.x - this.viewW * 0.3, this.physics.y - this.viewH * 0.54);

      this.startX = this.physics.x;
      this.distanceMeters = 0;
      this.runCoins = 0;
      this.landedFlipThisRun = false;
      this.rewardClaimed = false;
      this.crashTimer = 0;
      this.accumulator = 0;
      this.emptyStopTimer = 0;
      this.lowFuelWarned = false;
      this.input.clear();

      this.setMode("playing");
      this._emitHud();
    }

    pauseRun() {
      if (this.mode !== "playing") return;
      this.mode = "paused";
      this.audio.stopVehicleSound();
      this.input.clear();
    }

    resumeRun() {
      if (this.mode !== "paused") return;
      this.mode = "playing";
      this.lastTimestamp = performance.now();
      this.input.clear();
    }

    finishRunViaMenu() {
      if (this.rewardClaimed) return;
      this._finalizeRun(false, "Run ended cleanly.");
    }

    _finalizeRun(wasCrash, reason) {
      if (this.rewardClaimed) return;
      this.rewardClaimed = true;
      this.mode = "results";
      this.audio.stopVehicleSound();
      this.input.clear();

      const summary = this.save.recordRunResult({
        mapId: this.activeMap.id,
        difficultyId: this.activeDifficulty.id,
        distance: this.distanceMeters,
        rawCoins: this.runCoins,
        landedFlip: this.landedFlipThisRun
      });

      if (this.onRunEnd) {
        this.onRunEnd({
          wasCrash,
          reason,
          map: this.activeMap,
          difficulty: this.activeDifficulty,
          vehicle: this.activeVehicle,
          rawCoins: this.runCoins,
          ...summary
        });
      }
    }

    _emitHud() {
      if (this.onHudUpdate) {
        this.onHudUpdate({
          distance: this.distanceMeters,
          runCoins: this.runCoins,
          totalCoins: this.save.data.totalCoins,
          speedKmh: Math.round(Math.abs(this.physics.vx) * 0.16),
          maxSpeedKmh: Math.round(this.activeVehicle.maxSpeed * 0.16),
          nitro: this.physics.nitro,
          nitroActive: this.physics.nitroActive,
          fuel: this.physics.fuel,
          fuelDepleted: this.physics.fuelDepleted,
          controller: this.input.getControllerStatus(),
          mapName: this.activeMap.name,
          diffName: this.activeDifficulty.name,
          vehicleName: this.activeVehicle.name
        });
      }
    }

    _spawnParticles(x, y, count, color, speed = 150, spreadY = 1) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.35 + Math.random() * 0.85) * speed;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s * spreadY - 40,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          r: 2 + Math.random() * 3.5,
          color
        });
      }
    }

    _tick(now) {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.time += rawDt;

      // Poll native Gamepad API continuously so menu status, pause/resume, and gameplay work seamlessly
      this.input.pollGamepad(rawDt);

      if (this.mode === "menu") {
        this._renderMenuBackground(rawDt);
      } else if (this.mode === "playing") {
        this._updatePlaying(rawDt);
        this._renderGameplay();
      } else if (this.mode === "crashing") {
        this._updateCrashing(rawDt);
        this._renderGameplay();
      } else if (this.mode === "paused" || this.mode === "results") {
        this._renderGameplay();
      }

      this.rafId = global.requestAnimationFrame(this._tick);
    }

    _updatePlaying(dt) {
      const FIXED_DT = 1 / 120;
      this.accumulator += dt;
      const inputState = this.input.getState();
      let jumpEdge = this.input.consumeJumpEdge();
      let specialYEdge = this.input.consumeSpecialYEdge();

      while (this.accumulator >= FIXED_DT) {
        this.terrain.ensureAhead(this.physics.x + 2600);
        this.terrain.pruneBehind(this.camera.x - 600);
        this.terrain.updateBridges(FIXED_DT);

        this.physics.step(
          FIXED_DT,
          inputState,
          jumpEdge,
          this.activeVehicle,
          this.activeMap,
          this.activeDifficulty,
          this.terrain,
          specialYEdge
        );
        jumpEdge = false;
        specialYEdge = false;

        if (this.physics.justJumped) {
          this.audio.playJump();
          this._spawnParticles(this.physics.x, this.physics.y + 18, 7, this.activeMap.palette.crust, 110, 0.5);
        }

        if (this.physics.justLandedIntensity > 0.25) {
          this.audio.playLand(this.physics.justLandedIntensity, this.activeVehicle.category);
          this.camera.shake(Math.min(8, this.physics.justLandedIntensity * 4.5), 0.14);
          this._spawnParticles(this.physics.x, this.physics.y + 18, 9, this.activeMap.palette.crust, 130, 0.4);
        }

        if (this.physics.justFlipped) {
          this.landedFlipThisRun = true;
          this.runCoins += 25;
          this.audio.playFlip();
          if (this.onBanner) this.onBanner("CLEAN FLIP! +25 COINS");
        }

        if (this.physics.crashed) {
          this.mode = "crashing";
          this.crashTimer = 1.15;
          this.audio.stopVehicleSound();
          this.audio.playCrash(this.activeVehicle.category);
          this.camera.shake(14, 0.42);
          if (this.activeVehicle.category !== "car") {
            this.rider.triggerCrash(
              this.physics.x,
              this.physics.y,
              this.physics.vx,
              this.physics.vy,
              this.physics.angle
            );
          }
          this._spawnParticles(this.physics.x, this.physics.y, 26, this.activeVehicle.color, 260, 1);
          this._spawnParticles(this.physics.x, this.physics.y, 14, "#fbbf24", 210, 1);
          break;
        }

        this.accumulator -= FIXED_DT;
      }

      const leanInput = inputState.leanAmount ?? ((inputState.leanForward ? 1 : 0) - (inputState.leanBackward ? 1 : 0));
      const grounded = this.physics.rearGrounded || this.physics.frontGrounded;
      this.rider.update(dt, leanInput, grounded, this.terrain);

      const speedRatio = Math.abs(this.physics.vx) / Math.max(1, this.activeVehicle.maxSpeed);
      this.audio.updateVehicleSound(
        dt,
        this.activeVehicle,
        speedRatio + (this.physics.nitroActive ? 0.25 : 0),
        inputState.accelerate || this.physics.nitroActive,
        this.physics.fuelDepleted
      );

      if (this.physics.nitroActive) {
        const exhaustX = this.physics.x - Math.cos(this.physics.angle) * (this.activeVehicle.wheelBase * 0.52);
        const exhaustY = this.physics.y - Math.sin(this.physics.angle) * (this.activeVehicle.wheelBase * 0.52) + 2;
        this._spawnParticles(exhaustX, exhaustY, 2, "#38bdf8", 180, 0.45);
        this._spawnParticles(exhaustX, exhaustY, 1, "#fef08a", 130, 0.45);
      }

      if (grounded && (inputState.accelerate || Math.abs(this.physics.vx) > 150) && Math.random() < 0.55) {
        this._spawnParticles(
          this.physics.x - this.activeVehicle.wheelBase * 0.45,
          this.physics.y + 18,
          1,
          this.activeMap.palette.crust,
          75,
          0.35
        );
      }

      const collectRadius = this.activeVehicle.category === "car" ? 48 : 40;

      // Coin collection (+12 coins)
      for (const c of this.terrain.coins) {
        if (c.collected) continue;
        if (Math.hypot(this.physics.x - c.x, this.physics.y - c.y) < collectRadius) {
          c.collected = true;
          this.runCoins += 12;
          this.audio.playCoin();
          this._spawnParticles(c.x, c.y, 10, "#fbbf24", 150, 1);
          if (this.onPickup) this.onPickup("coin", "+12 COINS");
        }
      }

      // Fuel pickup / refill station collection
      for (const f of this.terrain.fuels) {
        if (f.collected) continue;
        if (Math.hypot(this.physics.x - f.x, this.physics.y - f.y) < collectRadius + 10) {
          f.collected = true;
          this.physics.fuel = Math.min(100, this.physics.fuel + f.refillAmount);
          this.physics.fuelDepleted = false;
          this.emptyStopTimer = 0;
          if (this.physics.fuel > 30) this.lowFuelWarned = false;
          this.audio.playFuelPickup();
          this._spawnParticles(f.x, f.y, 16, f.kind === "station" ? "#4ade80" : "#fb923c", 180, 1);
          const fuelMsg = f.kind === "station" ? "FULL TANK REFILL!" : `FUEL +${f.refillAmount}%`;
          if (this.onPickup) this.onPickup("fuel", fuelMsg);
          if (this.onBanner) this.onBanner(fuelMsg);
        }
      }

      // Road Nitro Booster pickup collection
      for (const b of this.terrain.boosters) {
        if (b.collected) continue;
        if (Math.hypot(this.physics.x - b.x, this.physics.y - b.y) < collectRadius + 10) {
          b.collected = true;
          const boostEff = this.activeVehicle.boostEfficiency || 1;
          const addedNitro = Math.round(b.amount * boostEff);
          this.physics.nitro = Math.min(100, this.physics.nitro + addedNitro);
          this.audio.playBoostPickup();
          this._spawnParticles(b.x, b.y, 18, "#22d3ee", 210, 1);
          this._spawnParticles(b.x, b.y, 8, "#fef08a", 160, 1);
          const nitroMsg = `NITRO +${addedNitro}%`;
          if (this.onPickup) this.onPickup("nitro", nitroMsg);
          if (this.onBanner) this.onBanner(`NITRO BOOST +${addedNitro}%!`);
        }
      }

      // Low fuel warning cue & empty-fuel coast-to-halt check
      if (this.physics.fuel > 0 && this.physics.fuel <= 25 && !this.lowFuelWarned) {
        this.lowFuelWarned = true;
        this.audio.playLowFuelBeep();
      }
      if (this.physics.fuelDepleted && grounded && Math.abs(this.physics.vx) < 12) {
        this.emptyStopTimer += dt;
        if (this.emptyStopTimer >= 2.2) {
          this._finalizeRun(false, "Out of fuel! Coasted to a halt.");
          return;
        }
      } else {
        this.emptyStopTimer = 0;
      }

      const dist = Math.max(0, Math.floor((this.physics.x - this.startX) / 22));
      if (dist > this.distanceMeters) {
        this.distanceMeters = dist;
      }

      this._updateParticles(dt);
      this.camera.update(dt, this.physics.x, this.physics.y, this.physics.vx, this.physics.vy, this.viewW, this.viewH);
      this._emitHud();
    }

    _updateCrashing(dt) {
      this.crashTimer -= dt;
      this.rider.update(dt, 0, false, this.terrain);
      this._updateParticles(dt);
      this.camera.update(dt, this.physics.x, this.physics.y, 0, 0, this.viewW, this.viewH);

      if (this.crashTimer <= 0) {
        this._finalizeRun(true, this.physics.crashReason || "Crashed!");
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    _drawAmbientEffects(ctx, w, h, map) {
      const type = map.palette.particleType;
      ctx.save();
      for (const m of this.ambientMotes) {
        const mx = ((m.x * w - this.time * 45 * m.speed) % w + w) % w;
        let my = (m.y * h + this.time * (type === "ember" ? -55 : 42) * m.speed) % h;
        if (my < 0) my += h;

        if (type === "snow") {
          ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
          ctx.beginPath();
          ctx.arc(mx, my, m.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === "ember" || type === "ash") {
          ctx.fillStyle = type === "ash" ? "rgba(214, 211, 209, 0.45)" : "rgba(251, 146, 60, 0.72)";
          ctx.beginPath();
          ctx.arc(mx, my, m.r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === "moondust") {
          ctx.fillStyle = "rgba(226, 232, 240, 0.36)";
          ctx.beginPath();
          ctx.arc(mx, my, m.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === "neon") {
          ctx.strokeStyle = m.r > 2.6 ? "rgba(34, 211, 238, 0.35)" : "rgba(236, 72, 153, 0.35)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx - 12, my + 12);
          ctx.stroke();
        } else if (type === "dust") {
          ctx.fillStyle = "rgba(254, 215, 170, 0.35)";
          ctx.fillRect(mx, my, m.r * 2.2, 1.5);
        } else {
          ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
          ctx.beginPath();
          ctx.arc(mx, my, m.r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _renderGameplay() {
      const ctx = this.gameCtx;
      const w = this.viewW;
      const h = this.viewH;

      Stickride.MapRenderer.drawSkyAndSun(ctx, w, h, this.activeMap, this.time);
      Stickride.MapRenderer.drawParallaxLayers(ctx, w, h, this.camera.x, this.activeMap, this.time);

      ctx.save();
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-this.camera.x + this.camera.shakeX, -this.camera.y + this.camera.shakeY);

      this.terrain._renderZoom = this.camera.zoom;
      Stickride.MapRenderer.drawTerrain(
        ctx,
        this.terrain,
        this.camera.x,
        this.camera.y,
        w,
        h,
        this.activeMap,
        this.time
      );

      this.terrain.drawCoins(ctx, this.time);

      ctx.save();
      ctx.translate(this.physics.x, this.physics.y);
      ctx.rotate(this.physics.angle);
      const geom = Stickride.VehicleRenderer.drawVehicle(ctx, this.activeVehicle, {
        rearWheelRot: this.physics.rearWheelRot,
        frontWheelRot: this.physics.frontWheelRot,
        rearSusp: this.physics.rearSusp,
        rearInnerSusp: this.physics.rearInnerSusp,
        frontInnerSusp: this.physics.frontInnerSusp,
        frontSusp: this.physics.frontSusp
      });

      const appearance = this.save.getRiderAppearance();
      if (!this.physics.crashed || this.activeVehicle.category === "car") {
        const airborne = !(this.physics.rearGrounded || this.physics.frontGrounded);
        this.rider.drawOnVehicle(ctx, geom, this.activeVehicle, this.activeMap.palette.accent, airborne, appearance);
      }
      ctx.restore();

      if (this.physics.crashed && this.activeVehicle.category !== "car") {
        this.rider.drawRagdoll(ctx, this.activeVehicle, appearance);
      }

      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      this._drawAmbientEffects(ctx, w, h, this.activeMap);

      // Speed-line & glow effect while Nitro is active
      if (this.physics.nitroActive) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.32)";
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const sy = ((i * 137 + this.time * 90) % h);
          const sx = ((i * 251 - this.time * 920) % w + w) % w;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 64, sy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _renderMenuBackground(dt) {
      const ctx = this.bgCtx;
      const w = this.viewW;
      const h = this.viewH;
      const previewMap = Stickride.Data.getMap(this.save.data.selectedMap);
      const previewVehicle = Stickride.Data.getVehicle(this.save.data.selectedVehicle);

      this.menuScroll += dt * 195;

      Stickride.MapRenderer.drawSkyAndSun(ctx, w, h, previewMap, this.time);
      Stickride.MapRenderer.drawParallaxLayers(ctx, w, h, this.menuScroll * 0.55, previewMap, this.time);

      const pal = previewMap.palette;
      const sampleHill = (screenX) => {
        const wx = screenX + this.menuScroll;
        return h * 0.77 + Math.sin(wx * 0.0045) * 34 + Math.cos(wx * 0.011) * 14;
      };

      ctx.fillStyle = pal.groundFill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 16; x += 16) {
        ctx.lineTo(x, sampleHill(x));
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pal.crust;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 0; x <= w + 16; x += 16) {
        const y = sampleHill(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const rx = w * 0.72;
      const halfSpan = previewVehicle.wheelBase * 0.45;
      const y1 = sampleHill(rx - halfSpan);
      const y2 = sampleHill(rx + halfSpan);
      const ry = (y1 + y2) * 0.5 - previewVehicle.wheelRadius - (previewVehicle.category === "car" ? 9 : 8);
      const ang = Math.atan2(y2 - y1, halfSpan * 2);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang);
      const geom = Stickride.VehicleRenderer.drawVehicle(ctx, previewVehicle, {
        rearWheelRot: this.time * 9,
        frontWheelRot: this.time * 9
      });
      this.rider.leanVisual = Math.sin(this.time * 1.4) * 0.3;
      this.rider.drawOnVehicle(ctx, geom, previewVehicle, pal.accent, false, this.save.getRiderAppearance());
      ctx.restore();

      this._drawAmbientEffects(ctx, w, h, previewMap);
    }
  }

  Stickride.GameEngine = GameEngine;
})(window);
