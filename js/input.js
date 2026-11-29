/**
 * Unified Keyboard, Multi-Touch, and Native Gamepad API Input Handler.
 * Supports Xbox, PlayStation, Bluetooth, and generic USB controllers simultaneously with keyboard.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class InputManager {
    constructor(saveSystem) {
      this.save = saveSystem || null;
      this.keys = new Set();
      this.touchState = {
        accel: false,
        brake: false,
        leanFwd: false,
        leanBack: false,
        jump: false
      };
      this.jumpPressedEdge = false;
      this.specialYPressedEdge = false;
      this.onPauseCallback = null;
      this.onControllerChange = null;
      this.boundTouchButtons = new Map();

      // Gamepad runtime state
      this.activeGamepadIndex = null;
      this.activeGamepadName = "";
      this.controllerConnected = false;
      this.smoothedSteer = 0;
      this.gpThrottle = 0;
      this.gpBrake = 0;
      this.gpNitro = false;
      this.prevButtons = new Map();

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onBlur = this.clear.bind(this);
      this._onGamepadConnected = this._onGamepadConnected.bind(this);
      this._onGamepadDisconnected = this._onGamepadDisconnected.bind(this);

      global.addEventListener("keydown", this._onKeyDown);
      global.addEventListener("keyup", this._onKeyUp);
      global.addEventListener("blur", this._onBlur);
      global.addEventListener("gamepadconnected", this._onGamepadConnected);
      global.addEventListener("gamepaddisconnected", this._onGamepadDisconnected);

      // Detect controllers already connected before the game loaded
      this.scanInitialGamepads();
    }

    setSaveSystem(saveSystem) {
      this.save = saveSystem;
    }

    setPauseHandler(fn) {
      this.onPauseCallback = fn;
    }

    setControllerChangeHandler(fn) {
      this.onControllerChange = fn;
    }

    _getMapping() {
      if (this.save && this.save.data && this.save.data.settings && this.save.data.settings.controllerMapping) {
        return this.save.data.settings.controllerMapping;
      }
      return {
        steerAxis: 0,
        throttleBtn: 7,
        brakeBtn: 6,
        nitroBtn: 0,
        pauseBtn: 1,
        specialXBtn: 2,
        specialYBtn: 3,
        deadzone: 0.15
      };
    }

    isControllerEnabled() {
      if (!this.save || !this.save.data || !this.save.data.settings) return true;
      return this.save.data.settings.controllerEnabled !== false;
    }

    _safeGetGamepads() {
      try {
        if (global.navigator && typeof global.navigator.getGamepads === "function") {
          return global.navigator.getGamepads() || [];
        }
      } catch (err) {
        return [];
      }
      return [];
    }

    scanInitialGamepads() {
      const pads = this._safeGetGamepads();
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (gp && gp.connected !== false) {
          this.activeGamepadIndex = gp.index ?? i;
          this.activeGamepadName = gp.id || "Game Controller";
          this.controllerConnected = true;
          this._notifyControllerChange();
          return;
        }
      }
    }

    _onGamepadConnected(e) {
      const gp = e && e.gamepad;
      if (!gp) return;
      this.activeGamepadIndex = gp.index;
      this.activeGamepadName = gp.id || "Game Controller";
      this.controllerConnected = true;
      this.prevButtons.clear();
      this._notifyControllerChange();
    }

    _onGamepadDisconnected(e) {
      const gp = e && e.gamepad;
      if (gp && this.activeGamepadIndex !== null && gp.index !== this.activeGamepadIndex) {
        return;
      }
      this.activeGamepadIndex = null;
      this.activeGamepadName = "";
      this.controllerConnected = false;
      this._resetGamepadInputs();
      this.scanInitialGamepads();
      if (!this.controllerConnected) {
        this._notifyControllerChange();
      }
    }

    _resetGamepadInputs() {
      this.smoothedSteer = 0;
      this.gpThrottle = 0;
      this.gpBrake = 0;
      this.gpNitro = false;
      this.prevButtons.clear();
    }

    _notifyControllerChange() {
      if (this.onControllerChange) {
        this.onControllerChange(this.getControllerStatus());
      }
    }

    getControllerStatus() {
      return {
        connected: this.controllerConnected,
        enabled: this.isControllerEnabled(),
        name: this.activeGamepadName || "No controller detected",
        index: this.activeGamepadIndex
      };
    }

    _readButtonValue(gp, index) {
      if (!gp || !gp.buttons || index < 0 || index >= gp.buttons.length) return 0;
      const b = gp.buttons[index];
      if (!b) return 0;
      if (typeof b === "number") return Math.max(0, Math.min(1, b));
      if (typeof b.value === "number") return Math.max(0, Math.min(1, b.value));
      return b.pressed ? 1 : 0;
    }

    _isButtonPressed(gp, index, threshold = 0.4) {
      if (!gp || !gp.buttons || index < 0 || index >= gp.buttons.length) return false;
      const b = gp.buttons[index];
      if (!b) return false;
      return Boolean(b.pressed) || (typeof b.value === "number" && b.value >= threshold);
    }

    _applyDeadzone(raw, deadzone) {
      if (!Number.isFinite(raw)) return 0;
      const abs = Math.abs(raw);
      if (abs <= deadzone) return 0;
      const scaled = (abs - deadzone) / Math.max(0.01, 1 - deadzone);
      return Math.sign(raw) * Math.min(1, scaled);
    }

    /**
     * Polled continuously inside the main game loop.
     */
    pollGamepad(dt = 1 / 60) {
      const pads = this._safeGetGamepads();
      let gp = null;

      if (this.activeGamepadIndex !== null && pads[this.activeGamepadIndex]) {
        gp = pads[this.activeGamepadIndex];
      } else {
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected !== false) {
            gp = pads[i];
            break;
          }
        }
      }

      if (!gp || gp.connected === false) {
        if (this.controllerConnected) {
          this.activeGamepadIndex = null;
          this.activeGamepadName = "";
          this.controllerConnected = false;
          this._resetGamepadInputs();
          this._notifyControllerChange();
        }
        return;
      }

      const wasConnected = this.controllerConnected;
      const gpName = gp.id || "Game Controller";
      if (!wasConnected || this.activeGamepadName !== gpName || this.activeGamepadIndex !== (gp.index ?? 0)) {
        this.activeGamepadIndex = gp.index ?? 0;
        this.activeGamepadName = gpName;
        this.controllerConnected = true;
        this._notifyControllerChange();
      }

      if (!this.isControllerEnabled()) {
        this._resetGamepadInputs();
        return;
      }

      const map = this._getMapping();
      const dz = map.deadzone ?? 0.15;

      // 1. Left analog stick + D-pad steering
      const rawAxis = gp.axes && gp.axes.length > map.steerAxis ? gp.axes[map.steerAxis] : 0;
      const analogSteer = this._applyDeadzone(rawAxis, dz);

      const dpadLeft = this._isButtonPressed(gp, 14) ? -1 : 0;
      const dpadRight = this._isButtonPressed(gp, 15) ? 1 : 0;
      let dpadSteer = dpadLeft + dpadRight;

      // Generic USB D-pad hat axis fallback (common on axis 9 when buttons 14/15 absent)
      if (dpadSteer === 0 && gp.mapping !== "standard" && gp.axes && gp.axes.length > 9) {
        const hat = gp.axes[9];
        if (Math.abs(hat - 0.714) < 0.2) dpadSteer = -1;
        else if (Math.abs(hat + 0.428) < 0.2) dpadSteer = 1;
      }

      const targetSteer = dpadSteer !== 0 ? dpadSteer : analogSteer;
      const smoothRate = 1 - Math.exp(-16 * Math.max(0.001, dt));
      this.smoothedSteer += (targetSteer - this.smoothedSteer) * smoothRate;
      if (Math.abs(this.smoothedSteer) < 0.01 && targetSteer === 0) {
        this.smoothedSteer = 0;
      }

      // 2. Analog Triggers (RT/R2 & LT/L2) with generic axis fallback
      let throttle = this._readButtonValue(gp, map.throttleBtn);
      let brake = this._readButtonValue(gp, map.brakeBtn);

      if (gp.mapping !== "standard" && gp.axes) {
        if (throttle === 0 && gp.axes.length > 5 && gp.axes[5] > -0.95) {
          throttle = Math.max(0, Math.min(1, (gp.axes[5] + 1) * 0.5));
        }
        if (brake === 0 && gp.axes.length > 4 && gp.axes[4] > -0.95) {
          brake = Math.max(0, Math.min(1, (gp.axes[4] + 1) * 0.5));
        }
      }

      this.gpThrottle = throttle > 0.04 ? throttle : 0;
      this.gpBrake = brake > 0.04 ? brake : 0;

      // 3. Nitro (A / Cross)
      this.gpNitro = this._isButtonPressed(gp, map.nitroBtn, 0.35);

      // 4. Edge-triggered buttons: B/Circle (Pause/Resume), X/Square (Jump), Y/Triangle (Stunt Pop)
      const checkEdge = (btnIdx, handler) => {
        const nowPressed = this._isButtonPressed(gp, btnIdx, 0.45);
        const prevPressed = Boolean(this.prevButtons.get(btnIdx));
        this.prevButtons.set(btnIdx, nowPressed);
        if (nowPressed && !prevPressed) handler();
      };

      checkEdge(map.pauseBtn, () => {
        if (this.onPauseCallback) this.onPauseCallback();
      });
      checkEdge(map.specialXBtn, () => {
        this.jumpPressedEdge = true;
      });
      checkEdge(map.specialYBtn, () => {
        this.specialYPressedEdge = true;
      });
    }

    _onKeyDown(e) {
      const code = e.code;
      if (
        code === "ArrowRight" ||
        code === "ArrowLeft" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "Space"
      ) {
        if (document.activeElement && document.activeElement.tagName !== "INPUT") {
          e.preventDefault();
        }
      }

      if (code === "Escape") {
        if (!e.repeat && this.onPauseCallback) {
          this.onPauseCallback();
        }
        return;
      }

      if (code === "Space" && !this.keys.has("Space")) {
        this.jumpPressedEdge = true;
      }
      if (code === "KeyE" && !this.keys.has("KeyE")) {
        this.specialYPressedEdge = true;
      }

      this.keys.add(code);
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
    }

    bindTouchContainer(containerEl) {
      if (!containerEl) return;
      const buttons = containerEl.querySelectorAll("[data-control]");
      buttons.forEach((btn) => {
        const control = btn.getAttribute("data-control");
        const activePointers = new Set();

        const press = (e) => {
          e.preventDefault();
          activePointers.add(e.pointerId ?? "mouse");
          btn.classList.add("pressed");
          if (control === "jump" && !this.touchState.jump) {
            this.jumpPressedEdge = true;
          }
          this.touchState[control] = true;
        };

        const release = (e) => {
          e.preventDefault();
          activePointers.delete(e.pointerId ?? "mouse");
          if (activePointers.size === 0) {
            btn.classList.remove("pressed");
            this.touchState[control] = false;
          }
        };

        btn.addEventListener("pointerdown", press);
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("pointerleave", release);
        btn.addEventListener("contextmenu", (e) => e.preventDefault());

        this.boundTouchButtons.set(btn, activePointers);
      });
    }

    clear() {
      this.keys.clear();
      for (const k of Object.keys(this.touchState)) {
        this.touchState[k] = false;
      }
      this.jumpPressedEdge = false;
      this.specialYPressedEdge = false;
      this.boundTouchButtons.forEach((set, btn) => {
        set.clear();
        btn.classList.remove("pressed");
      });
    }

    consumeJumpEdge() {
      const pressed = this.jumpPressedEdge;
      this.jumpPressedEdge = false;
      return pressed;
    }

    consumeSpecialYEdge() {
      const pressed = this.specialYPressedEdge;
      this.specialYPressedEdge = false;
      return pressed;
    }

    getState() {
      const kbAccelerate = this.keys.has("ArrowRight") || this.keys.has("KeyD") || this.touchState.accel;
      const kbBrake = this.keys.has("ArrowLeft") || this.keys.has("KeyA") || this.touchState.brake;
      const kbLean =
        (this.keys.has("ArrowUp") || this.keys.has("KeyW") || this.touchState.leanFwd ? 1 : 0) -
        (this.keys.has("ArrowDown") || this.keys.has("KeyS") || this.touchState.leanBack ? 1 : 0);
      const kbNitro = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("KeyN");

      const throttleAmount = Math.max(kbAccelerate ? 1 : 0, this.gpThrottle);
      const brakeAmount = Math.max(kbBrake ? 1 : 0, this.gpBrake);
      const leanAmount = Math.max(-1, Math.min(1, kbLean + this.smoothedSteer));
      const nitroHeld = kbNitro || this.gpNitro;

      return {
        accelerate: throttleAmount > 0.04,
        brake: brakeAmount > 0.04,
        throttleAmount,
        brakeAmount,
        leanAmount,
        leanForward: leanAmount > 0.05,
        leanBackward: leanAmount < -0.05,
        nitroHeld,
        jumpHeld: this.keys.has("Space") || this.touchState.jump
      };
    }
  }

  Stickride.InputManager = InputManager;
})(window);
