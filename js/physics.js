/**
 * Motorized Vehicle Physics Engine:
 * - Motorcycles: distinct speed, acceleration, braking, weight, suspension, wheelie torque,
 *   off-road grip (Adventure), heavy cruiser stability, and high-tier speed handling challenge.
 * - Cars: 4-wheel contact & suspension model, heavy momentum, stable ground, limited air rotation.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class VehiclePhysics {
    constructor() {
      this.resetState();
    }

    resetState() {
      this.x = 60;
      this.y = 340;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.omega = 0;

      this.rearWheelRot = 0;
      this.frontWheelRot = 0;
      this.rearSusp = 0;
      this.rearInnerSusp = 0;
      this.frontInnerSusp = 0;
      this.frontSusp = 0;

      this.rearGrounded = false;
      this.frontGrounded = false;
      this.coyoteTimer = 0;
      this.airTime = 0;
      this.airRotationAccum = 0;
      this.flipsLanded = 0;
      this.crashed = false;
      this.crashReason = "";
      this.justLandedIntensity = 0;
      this.justFlipped = false;
      this.justJumped = false;
      this.nitro = 100;
      this.nitroActive = false;
      this.fuel = 100;
      this.fuelDepleted = false;
    }

    spawn(terrain, vehicle) {
      this.resetState();
      const s = terrain.sampleAt(60);
      this.x = 60;
      this.y = s.y - vehicle.wheelRadius - (vehicle.category === "car" ? 7 : 5);
      this.rearGrounded = true;
      this.frontGrounded = true;
      this.coyoteTimer = 0.12;
    }

    _getWheelOffsets(vehicle) {
      const wb = vehicle.wheelBase;
      if (vehicle.category === "car") {
        return [
          { localX: -wb * 0.5, localY: 8, role: "rear" },
          { localX: -wb * 0.25, localY: 8, role: "rearInner" },
          { localX: wb * 0.25, localY: 8, role: "frontInner" },
          { localX: wb * 0.5, localY: 8, role: "front" }
        ];
      }
      return [
        { localX: -wb * 0.5, localY: 6, role: "rear" },
        { localX: wb * 0.5, localY: 6, role: "front" }
      ];
    }

    step(dt, input, jumpPressed, vehicle, map, difficulty, terrain, specialYPressed = false) {
      if (this.crashed) return;

      this.justLandedIntensity = 0;
      this.justFlipped = false;
      this.justJumped = false;

      const throttleAmount =
        typeof input.throttleAmount === "number" ? input.throttleAmount : input.accelerate ? 1 : 0;
      const brakeAmount =
        typeof input.brakeAmount === "number" ? input.brakeAmount : input.brake ? 1 : 0;
      const leanAmount =
        typeof input.leanAmount === "number"
          ? input.leanAmount
          : (input.leanForward ? 1 : 0) - (input.leanBackward ? 1 : 0);

      const mPhys = map.physics;
      const dMod = difficulty.modifiers;

      // Fuel consumption scales with engine performance, throttle, speed, and difficulty
      const speedFactor = Math.min(1.2, Math.abs(this.vx) / Math.max(200, vehicle.maxSpeed));
      const throttleLoad =
        throttleAmount > 0.04
          ? 0.45 + 0.75 * throttleAmount + 0.45 * speedFactor
          : 0.14 + 0.16 * speedFactor;

      // Nitro boost state (only activates while button is pressed, nitro > 0, and fuel > 0)
      this.nitroActive = Boolean(input.nitroHeld && this.nitro > 0.01 && this.fuel > 0.5);
      if (this.nitroActive) {
        const drain = vehicle.boostDrain || 30;
        this.nitro = Math.max(0, this.nitro - drain * dt);
      }

      const boostExtra = this.nitroActive ? 0.35 : 0;
      const burnRate = (vehicle.fuelRate || 1.0) * (dMod.fuelBurnScale || 1.0) * 4.4 * (throttleLoad + boostExtra);
      this.fuel = Math.max(0, this.fuel - burnRate * dt);
      this.fuelDepleted = this.fuel <= 0.01;
      const enginePowerFactor = this.fuel <= 0.01 ? 0 : Math.min(1, this.fuel / 6);
      const r = vehicle.wheelRadius;
      const isCar = vehicle.category === "car";

      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);

      const gravity = 820 * mPhys.gravityScale;
      this.vy += gravity * dt;

      const wheelOffsets = this._getWheelOffsets(vehicle);
      const wheelStates = wheelOffsets.map((w) => {
        const wx = this.x + w.localX * cosA - w.localY * sinA;
        const wy = this.y + w.localX * sinA + w.localY * cosA;
        return {
          ...w,
          wx,
          wy,
          rx: wx - this.x,
          ry: wy - this.y,
          sample: terrain.sampleAt(wx)
        };
      });

      if (wheelStates.every((ws) => !ws.sample.hasGround)) {
        const minPitY = Math.min(...wheelStates.map((ws) => ws.sample.pitBottomY));
        if (this.y > minPitY - 135) {
          this.crashed = true;
          this.crashReason =
            wheelStates[0].sample.pitType === "lava" ? "Fell into a volcanic chasm!" : "Fell into a chasm!";
          return;
        }
      }

      const prevGrounded = this.rearGrounded || this.frontGrounded;
      this.rearGrounded = false;
      this.frontGrounded = false;

      let totalFx = 0;
      let totalFy = 0;
      let totalTorque = 0;
      let maxPenetration = 0;
      let avgNormalX = 0;
      let avgNormalY = -1;
      let activeSurface = mPhys.surfaceDefault;

      const wheelSupportDivisor = isCar ? 2.0 : 1.0;
      const baseStiffness = ((isCar ? 185 : 162) * vehicle.suspension) / wheelSupportDivisor;
      const baseDamping = ((isCar ? 28 : 24) * Math.sqrt(vehicle.suspension)) / wheelSupportDivisor;
      const torqueGain = isCar ? 0.0014 : 0.0018;

      const suspMap = { rear: 0, rearInner: 0, frontInner: 0, front: 0 };

      for (const ws of wheelStates) {
        if (!ws.sample.hasGround) continue;
        const pen = ws.wy + r - ws.sample.y;
        if (pen <= 0) continue;

        if (ws.role === "rear" || ws.role === "rearInner") this.rearGrounded = true;
        if (ws.role === "front" || ws.role === "frontInner") this.frontGrounded = true;

        activeSurface = ws.sample.surface;
        avgNormalX += ws.sample.normalX;
        avgNormalY += ws.sample.normalY;
        maxPenetration = Math.max(maxPenetration, pen);

        const vxPoint = this.vx - this.omega * ws.ry;
        const vyPoint = this.vy + this.omega * ws.rx;
        const vNormal = vxPoint * ws.sample.normalX + vyPoint * ws.sample.normalY;

        const normalForce = Math.min(2800, Math.max(0, pen * baseStiffness - vNormal * baseDamping));
        let fnx = ws.sample.normalX * normalForce;
        const fny = ws.sample.normalY * normalForce;

        // Absorb small terrain variations smoothly without killing forward momentum
        if (this.vx > 35 && pen < 11 && fnx < 0) {
          fnx = Math.max(fnx, -normalForce * 0.52);
        }

        totalFx += fnx;
        totalFy += fny;
        totalTorque += (ws.rx * fny - ws.ry * fnx) * torqueGain;

        if (ws.sample.bridgeType === "suspension" && typeof terrain.applyBridgeLoad === "function") {
          terrain.applyBridgeLoad(ws.wx, Math.min(28, normalForce * 0.012) * dt * 60);
        }

        suspMap[ws.role] = Math.min(isCar ? 10 : 9, pen * 0.62);
      }

      const suspRate = Math.min(1, dt * 24);
      this.rearSusp += (suspMap.rear - this.rearSusp) * suspRate;
      this.rearInnerSusp += (suspMap.rearInner - this.rearInnerSusp) * suspRate;
      this.frontInnerSusp += (suspMap.frontInner - this.frontInnerSusp) * suspRate;
      this.frontSusp += (suspMap.front - this.frontSusp) * suspRate;

      const anyGrounded = this.rearGrounded || this.frontGrounded;

      if (anyGrounded) {
        this.coyoteTimer = isCar ? 0.1 : 0.12;

        if (!prevGrounded && this.airTime > 0.2) {
          const impact = Math.abs(this.vy) / 480;
          this.justLandedIntensity = impact;

          const rearS = wheelStates[0].sample;
          const frontS = wheelStates[wheelStates.length - 1].sample;
          const slopeAngle = Math.atan2(
            frontS.y - rearS.y,
            Math.max(1, wheelStates[wheelStates.length - 1].wx - wheelStates[0].wx)
          );
          const relAngle = Math.atan2(Math.sin(this.angle - slopeAngle), Math.cos(this.angle - slopeAngle));
          const carBonusDeg = isCar ? 10 : 0;
          const handlingPenaltyDeg = isCar ? 0 : Math.max(-10, (1 - (vehicle.handlingDifficulty || 1)) * 18);
          const maxSafeRad = ((dMod.crashAngleDeg + carBonusDeg + handlingPenaltyDeg) * Math.PI) / 180;
          if (Math.abs(relAngle) > maxSafeRad) {
            this.crashed = true;
            this.crashReason = isCar ? "Rolled over on landing!" : "Landed upside down!";
            return;
          }

          if (activeSurface === "ice") {
            const iceSlide = vehicle.offroadBonus ? 1.01 : 1.04;
            this.vx *= iceSlide;
            this.omega += relAngle * (vehicle.offroadBonus ? 1.1 : 1.9);
          }

          if (!isCar && Math.abs(this.airRotationAccum) >= Math.PI * 1.65) {
            this.flipsLanded += Math.max(1, Math.round(Math.abs(this.airRotationAccum) / (Math.PI * 2)));
            this.justFlipped = true;
          }
        }
        this.airTime = 0;
        this.airRotationAccum = 0;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        this.airTime += dt;
        this.airRotationAccum += this.omega * dt;
      }

      // Surface traction modifiers + Adventure motorcycle off-road bonus
      let surfaceTraction = mPhys.traction;
      let surfaceDrag = mPhys.drag;
      const offroadBonus = vehicle.offroadBonus || 1.0;

      if (activeSurface === "ice") {
        surfaceTraction *= 0.48 * offroadBonus;
        surfaceDrag *= 0.45;
      } else if (activeSurface === "sand") {
        surfaceTraction *= 0.8 * offroadBonus;
        surfaceDrag *= 1.55 / offroadBonus;
      } else if (activeSurface === "lunar") {
        surfaceTraction *= 0.78 * offroadBonus;
        surfaceDrag *= 0.65;
      } else if (activeSurface === "hotrock") {
        surfaceTraction *= 0.85 * offroadBonus;
      } else if (activeSurface === "snow" || activeSurface === "moss" || activeSurface === "basalt") {
        surfaceTraction *= offroadBonus;
      } else if (activeSurface === "ramp") {
        surfaceTraction *= 1.16;
      } else if (activeSurface === "bridge") {
        surfaceTraction *= 1.04;
      }

      const effectiveGrip = surfaceTraction * vehicle.grip * (dMod.tractionBoost || 1.0);
      const nitroMult = this.nitroActive ? (vehicle.boostSpeedMult || 1.22) : 1.0;

      if (anyGrounded) {
        const nLen = Math.hypot(avgNormalX, avgNormalY) || 1;
        const nx = avgNormalX / nLen;
        const ny = avgNormalY / nLen;
        const tx = -ny;
        const ty = nx;

        const tangentSpeed = this.vx * tx + this.vy * ty;
        const maxSpd = vehicle.maxSpeed * (1 + (dMod.speedRamp - 1) * 0.12) * nitroMult;
        const slopeUp = Math.max(0, -ty); // > 0 when climbing uphill

        if (enginePowerFactor > 0 && (throttleAmount > 0.04 || this.nitroActive) && tangentSpeed < maxSpd) {
          const effThrottle = this.nitroActive ? Math.max(throttleAmount, 0.85) : throttleAmount;
          // Strong low-end climbing torque curve
          const driveRatio = Math.max(0.5, 1.32 - Math.max(0, tangentSpeed) / (maxSpd * 1.15));
          const nitroBoost = this.nitroActive ? (vehicle.boostAccelMult || 1.46) : 1.0;
          const climbAssist = 1 + slopeUp * 1.4;
          const climbGrip =
            slopeUp > 0.05
              ? Math.max(activeSurface === "ice" ? 0.56 : 0.78, effectiveGrip)
              : effectiveGrip;

          const driveForce =
            vehicle.acceleration *
            vehicle.weight *
            climbGrip *
            driveRatio *
            climbAssist *
            effThrottle *
            nitroBoost *
            enginePowerFactor;
          totalFx += tx * driveForce;
          totalFy += ty * driveForce;

          if (!isCar) {
            // Forgiving wheelie limit: taper passive wheelie lift when nose is already raised or climbing steep hills
            const noseRaised = !this.frontGrounded && this.angle < -0.24;
            const wheelieScale = noseRaised ? 0.15 : Math.max(0.42, 1 - slopeUp * 0.75);
            const wheelieTorque =
              (1.45 *
                wheelieScale *
                (vehicle.wheelieFactor || 1.0) *
                effThrottle *
                enginePowerFactor *
                Math.min(1.2, effectiveGrip)) /
              Math.sqrt(vehicle.stability);
            totalTorque -= wheelieTorque;
          }
        }

        if (brakeAmount > 0.04) {
          const brakeStrength = vehicle.braking || (isCar ? 1020 : 780);
          if (tangentSpeed > 18) {
            const brakeForce = brakeStrength * vehicle.weight * effectiveGrip * brakeAmount;
            totalFx -= tx * brakeForce;
            totalFy -= ty * brakeForce;
            if (!isCar) totalTorque += 1.02 * effectiveGrip * brakeAmount;
          } else if (enginePowerFactor > 0 && tangentSpeed > -145) {
            const revForce = (isCar ? 360 : 250) * vehicle.weight * effectiveGrip * brakeAmount * enginePowerFactor;
            totalFx -= tx * revForce;
            totalFy -= ty * revForce;
          }
        }

        totalFx -= this.vx * surfaceDrag * 18 * vehicle.weight;
      } else {
        totalFx -= this.vx * (isCar ? 0.05 : 0.075) * vehicle.weight;
        if (this.nitroActive && enginePowerFactor > 0 && this.vx < vehicle.maxSpeed * (vehicle.boostSpeedMult || 1.22)) {
          totalFx += Math.cos(this.angle) * vehicle.acceleration * 0.42 * vehicle.weight;
        }
      }

      // Terrain hop / launch boost (Space or X/Square) — scaled gracefully in low gravity
      if (jumpPressed && this.coyoteTimer > 0) {
        this.coyoteTimer = 0;
        const lowGScale = mPhys.gravityScale < 0.7 ? 0.76 : 1.0;
        const jumpVel = vehicle.jumpPower * lowGScale;
        this.vy = Math.min(this.vy, 0) - jumpVel * 0.88;
        this.y -= 4;
        this.vx += isCar ? 14 : 24;
        this.omega = Math.min(this.omega, 0) - (isCar ? 0.12 : 0.34);
        this.rearGrounded = false;
        this.frontGrounded = false;
        this.justJumped = true;
      }

      // Special Y / Triangle action: Quick Stunt Wheelie / Upright Stabilize Pop
      if (specialYPressed) {
        if (anyGrounded) {
          this.vy -= 140;
          this.omega -= isCar ? 0.25 : 2.1;
        } else {
          const normAngle = Math.atan2(Math.sin(this.angle), Math.cos(this.angle));
          this.omega -= normAngle * 2.8;
        }
      }

      // Smooth Analog / Digital Lean & Steering Control (calibrated for both Earth and Moon low-G hangtime)
      const handleMult = vehicle.handlingDifficulty || 1.0;
      const lowGAirScale = mPhys.gravityScale < 0.7 ? 0.82 : 1.0;
      if (Math.abs(leanAmount) > 0.02) {
        const groundAuth = isCar ? 2.1 : 4.5 * Math.min(1.2, handleMult);
        const airAuth = (isCar ? 6.2 : 10.6) * vehicle.airControl * lowGAirScale * (isCar ? 1 : Math.min(1.22, handleMult));
        totalTorque += leanAmount * (anyGrounded ? groundAuth : airAuth);
      } else if (anyGrounded) {
        const rearSample = wheelStates[0].sample;
        const frontSample = wheelStates[wheelStates.length - 1].sample;
        const groundAngle = Math.atan2(
          frontSample.y - rearSample.y,
          Math.max(1, wheelStates[wheelStates.length - 1].wx - wheelStates[0].wx)
        );
        const diff = Math.atan2(Math.sin(groundAngle - this.angle), Math.cos(groundAngle - this.angle));
        const alignGain = (isCar ? 15.5 : 10.6) * vehicle.stability * dMod.balanceAssist;
        totalTorque += diff * alignGain;
      } else {
        // High-speed supersports carry more pitch momentum in the air
        const airPassiveDamp = isCar ? 0.94 : Math.min(0.955, 0.915 + (handleMult - 1) * 0.04);
        this.omega *= Math.pow(airPassiveDamp, dt * 60);
      }

      const invMass = 1 / vehicle.weight;
      this.vx += totalFx * invMass * dt;
      this.vy += totalFy * invMass * dt;

      this.vx = Math.max(-220, Math.min(vehicle.maxSpeed * 1.35, this.vx));
      this.vy = Math.max(-880, Math.min(960, this.vy));

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (maxPenetration > 4) {
        this.y -= (maxPenetration - 3.5) * 0.72;
        if (this.vy > 0) this.vy *= 0.35;
      }

      const angularDamp = anyGrounded ? (isCar ? 0.78 : 0.85) : 0.965;
      this.omega = this.omega * Math.pow(angularDamp, dt * 60) + totalTorque * dt;
      const maxOmega = isCar ? 5.2 : 9.8;
      this.omega = Math.max(-maxOmega, Math.min(maxOmega, this.omega));
      this.angle += this.omega * dt;

      const speedSpin = this.vx / Math.max(12, r);
      if (anyGrounded) {
        this.rearWheelRot += speedSpin * dt;
        this.frontWheelRot += speedSpin * dt;
      } else {
        const airSpin = input.accelerate ? 11 : input.brake ? -4 : speedSpin * 0.65;
        this.rearWheelRot += airSpin * dt;
        this.frontWheelRot += speedSpin * 0.6 * dt;
      }

      // Crash checks: roof checks for cars, rider helmet check for motorcycles
      if (isCar) {
        const roofPoints = [
          { lx: -18, ly: -28 },
          { lx: 12, ly: -28 }
        ];
        for (const pt of roofPoints) {
          const rx = this.x + pt.lx * Math.cos(this.angle) - pt.ly * Math.sin(this.angle);
          const ry = this.y + pt.lx * Math.sin(this.angle) + pt.ly * Math.cos(this.angle);
          const g = terrain.sampleAt(rx);
          if (g.hasGround && ry > g.y - dMod.headTolerance * 0.7) {
            this.crashed = true;
            this.crashReason = "Car roof struck the terrain!";
            return;
          }
        }
      } else {
        const headLocalX = -4;
        const headLocalY = -44;
        const headX = this.x + headLocalX * Math.cos(this.angle) - headLocalY * Math.sin(this.angle);
        const headY = this.y + headLocalX * Math.sin(this.angle) + headLocalY * Math.cos(this.angle);
        const headGround = terrain.sampleAt(headX);

        if (headGround.hasGround && headY > headGround.y - dMod.headTolerance) {
          this.crashed = true;
          this.crashReason = "Rider struck the terrain!";
          return;
        }
      }
    }
  }

  Stickride.VehiclePhysics = VehiclePhysics;
})(window);
