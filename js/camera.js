/**
 * Smooth follow camera with speed lookahead, dynamic zoom, and screen shake.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class Camera {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.zoom = 1;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.zoom = 1;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    shake(intensity, duration = 0.25) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    update(dt, targetX, targetY, vx, vy, viewportWidth, viewportHeight) {
      const lookAhead = Math.min(230, Math.max(70, vx * 0.34));
      const desiredX = targetX + lookAhead - viewportWidth * 0.32;
      const desiredY = targetY - viewportHeight * 0.54 + Math.min(55, Math.max(-45, vy * 0.08));

      const smoothX = 1 - Math.exp(-8.5 * dt);
      const smoothY = 1 - Math.exp(-6.2 * dt);

      this.x += (desiredX - this.x) * smoothX;
      this.y += (desiredY - this.y) * smoothY;

      // Subtle zoom out at high speed or on compact mobile screens
      const baseScale = viewportWidth < 700 ? 0.84 : 1.0;
      const speedZoom = 1 - Math.min(0.14, Math.max(0, (Math.abs(vx) - 240) / 3600));
      const targetZoom = baseScale * speedZoom;
      this.zoom += (targetZoom - this.zoom) * (1 - Math.exp(-4.0 * dt));

      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        const factor = Math.max(0, this.shakeTime * 3.5) * this.shakeIntensity;
        this.shakeX = (Math.random() * 2 - 1) * factor;
        this.shakeY = (Math.random() * 2 - 1) * factor;
      } else {
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }
  }

  Stickride.Camera = Camera;
})(window);
