/**
 * Application entry point wiring SaveSystem, AudioEngine, InputManager, GameEngine, and UIController.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  function bootstrap() {
    const saveSystem = new Stickride.SaveSystem();
    const audio = new Stickride.AudioEngine(saveSystem);
    const input = new Stickride.InputManager(saveSystem);

    let ui = null;

    const engine = new Stickride.GameEngine({
      saveSystem,
      audio,
      input,
      onHudUpdate: (hud) => ui && ui.updateHud(hud),
      onRunEnd: (summary) => ui && ui.showResults(summary),
      onBanner: (text) => ui && ui.showBanner(text),
      onPickup: (type, text) => ui && ui.showPickupNotification(type, text)
    });

    ui = new Stickride.UIController({
      saveSystem,
      audio,
      input,
      engine
    });

    engine.setMode("menu");
    engine.startLoop();

    // Expose read-only handle for debugging/testing
    global.STICKRIDE_APP = { saveSystem, audio, input, engine, ui };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
