/**
 * Procedural Web Audio API sound effects, motorized engine synthesis (motorcycles & cars), and ambient music.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class AudioEngine {
    constructor(saveSystem) {
      this.save = saveSystem;
      this.ctx = null;
      this.masterGain = null;
      this.musicTimer = null;
      this.musicStep = 0;

      this.engineOsc = null;
      this.engineSubOsc = null;
      this.engineFilter = null;
      this.engineGain = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.save.data.settings.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this.ensureContext();
      this.syncMusic();
    }

    setVolume(vol) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.02);
      }
    }

    canPlaySfx() {
      return this.save.data.settings.soundEnabled && this.save.data.settings.volume > 0.01;
    }

    playTone(freq, duration, type = "sine", gainVal = 0.2, slideTo = null) {
      if (!this.canPlaySfx()) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise(duration, filterFreq = 800, gainVal = 0.16) {
      if (!this.canPlaySfx()) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();
    }

    playClick() {
      this.playTone(540, 0.045, "triangle", 0.1, 320);
    }

    playCoin() {
      this.playTone(880, 0.08, "sine", 0.14, 1320);
      setTimeout(() => this.playTone(1320, 0.11, "sine", 0.12, 1760), 45);
    }

    playJump() {
      this.playTone(190, 0.14, "triangle", 0.16, 420);
    }

    playLand(intensity = 1, category = "motorcycle") {
      const g = Math.min(0.32, 0.09 + intensity * 0.12);
      const baseFreq = category === "car" ? 72 : 98;
      this.playTone(baseFreq, 0.12, "sine", g, 38);
      this.playNoise(0.09, category === "car" ? 320 : 480, g * 0.65);
    }

    playCrash(category = "motorcycle") {
      this.playNoise(0.42, category === "car" ? 720 : 950, 0.36);
      this.playTone(category === "car" ? 110 : 145, 0.32, "sawtooth", 0.24, 34);
    }

    playPurchase() {
      this.playTone(523.25, 0.09, "triangle", 0.16);
      setTimeout(() => this.playTone(659.25, 0.09, "triangle", 0.16), 75);
      setTimeout(() => this.playTone(783.99, 0.14, "triangle", 0.18), 150);
    }

    playFlip() {
      this.playTone(440, 0.08, "sine", 0.14, 880);
      setTimeout(() => this.playTone(880, 0.12, "triangle", 0.14, 1175), 60);
    }

    playFuelPickup() {
      this.playTone(392, 0.08, "triangle", 0.16, 523);
      setTimeout(() => this.playTone(587, 0.12, "triangle", 0.16, 784), 60);
    }

    playBoostPickup() {
      this.playTone(523, 0.07, "sine", 0.15, 1046);
      setTimeout(() => this.playTone(1046, 0.12, "sawtooth", 0.1, 1568), 55);
    }

    playLowFuelBeep() {
      this.playTone(320, 0.09, "square", 0.07, 240);
    }

    _ensureEngineNodes() {
      if (this.engineOsc) return true;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== "running") return false;

      this.engineOsc = ctx.createOscillator();
      this.engineSubOsc = ctx.createOscillator();
      this.engineFilter = ctx.createBiquadFilter();
      this.engineGain = ctx.createGain();

      this.engineOsc.type = "sawtooth";
      this.engineSubOsc.type = "triangle";
      this.engineFilter.type = "lowpass";
      this.engineFilter.frequency.value = 260;
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();
      return true;
    }

    stopVehicleSound() {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }

    updateVehicleSound(dt, vehicle, speedRatio, accelerating, fuelEmpty = false) {
      if (!this.canPlaySfx() || fuelEmpty) {
        this.stopVehicleSound();
        return;
      }
      if (!this._ensureEngineNodes()) return;

      const now = this.ctx.currentTime;
      const basePitch = vehicle.enginePitch || (vehicle.category === "car" ? 75 : 120);
      const rev = Math.min(1.35, speedRatio * 0.95 + (accelerating ? 0.34 : 0));

      if (vehicle.category === "motorcycle") {
        const freq = basePitch * (0.82 + rev * 1.68);
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.04);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.04);
        this.engineFilter.frequency.setTargetAtTime(340 + rev * 680, now, 0.05);
        this.engineGain.gain.setTargetAtTime(accelerating ? 0.065 : 0.025, now, 0.05);
      } else {
        const freq = basePitch * (0.75 + rev * 1.35);
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(210 + rev * 420, now, 0.05);
        this.engineGain.gain.setTargetAtTime(accelerating ? 0.078 : 0.032, now, 0.06);
      }
    }

    syncMusic() {
      const shouldPlay =
        this.save.data.settings.musicEnabled &&
        this.save.data.settings.volume > 0.01 &&
        this.ctx &&
        this.ctx.state === "running";

      if (shouldPlay && !this.musicTimer) {
        const scale = [130.81, 164.81, 196.0, 246.94, 196.0, 164.81, 146.83, 196.0];
        this.musicTimer = setInterval(() => {
          if (!this.save.data.settings.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
          const note = scale[this.musicStep % scale.length];
          this.musicStep++;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(note, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.032, now + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.45);
        }, 460);
      } else if (!shouldPlay && this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  Stickride.AudioEngine = AudioEngine;
})(window);
