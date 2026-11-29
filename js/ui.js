/**
 * UI Controller for all 8 screens, 3-category Vehicle Garage, maps, difficulty, settings, and HUD.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});

  class UIController {
    constructor({ saveSystem, audio, input, engine }) {
      this.save = saveSystem;
      this.audio = audio;
      this.input = input;
      this.engine = engine;

      this.currentScreen = "screen-menu";
      this.settingsReturnScreen = "screen-menu";
      this.inspectedVehicleId = this.save.data.selectedVehicle;
      this.activeGarageGroup = Stickride.Data.getVehicle(this.inspectedVehicleId).garageGroup;
      this.activeGarageTab = "bikes"; // 'bikes' | 'rider' | 'upgrades'
      this.pendingPurchaseFn = null;
      this.garageAnimId = null;
      this.garageSpinTime = 0;
      this.bannerTimer = null;

      this._cacheElements();
      this._bindEvents();
      this.refreshAll();
    }

    _cacheElements() {
      this.screens = {
        menu: document.getElementById("screen-menu"),
        maps: document.getElementById("screen-maps"),
        difficulty: document.getElementById("screen-difficulty"),
        garage: document.getElementById("screen-garage"),
        gameplay: document.getElementById("screen-gameplay"),
        pause: document.getElementById("screen-pause"),
        results: document.getElementById("screen-results"),
        settings: document.getElementById("screen-settings")
      };

      this.toastContainer = document.getElementById("toast-container");
      this.hudBanner = document.getElementById("hud-banner");
      this.hudPickupFeed = document.getElementById("hud-pickup-feed");
      this.hudFuelWarning = document.getElementById("hud-fuel-warning");

      // Menu
      this.menuCoins = document.getElementById("menu-total-coins");
      this.menuBest = document.getElementById("menu-best-distance");
      this.menuBike = document.getElementById("menu-selected-bike");
      this.menuMap = document.getElementById("menu-current-map");
      this.menuDiff = document.getElementById("menu-current-diff");
      this.menuCtrlBadge = document.getElementById("menu-controller-badge");
      this.menuCtrlName = document.getElementById("menu-controller-name");

      // Maps & Diff
      this.mapsTotalCoins = document.getElementById("maps-total-coins");
      this.mapsGrid = document.getElementById("maps-grid");
      this.diffGrid = document.getElementById("difficulty-grid");

      // Garage
      this.garageTotalCoins = document.getElementById("garage-total-coins");
      this.garageMainTabs = document.getElementById("garage-main-tabs");
      this.garagePanelBikes = document.getElementById("garage-panel-bikes");
      this.garagePanelRider = document.getElementById("garage-panel-rider");
      this.garagePanelUpgrades = document.getElementById("garage-panel-upgrades");
      this.garageTabs = document.getElementById("garage-tabs");
      this.garageList = document.getElementById("garage-list");
      this.garageCanvas = document.getElementById("garage-preview-canvas");
      this.garageDetailName = document.getElementById("garage-detail-name");
      this.garageDetailEngine = document.getElementById("garage-detail-engine");
      this.garageDetailType = document.getElementById("garage-detail-type");
      this.garageDetailStatus = document.getElementById("garage-detail-status");
      this.garageDetailPrice = document.getElementById("garage-detail-price");
      this.garageDetailDesc = document.getElementById("garage-detail-desc");
      this.garageUpgrades = document.getElementById("garage-upgrades");
      this.upgradesBikeName = document.getElementById("upgrades-bike-name");
      this.upgradesBikeBadge = document.getElementById("upgrades-bike-badge");
      this.upgradesBikeNote = document.getElementById("upgrades-bike-note");
      this.riderPreviewCanvas = document.getElementById("rider-preview-canvas");
      this.riderActiveSummary = document.getElementById("rider-active-summary");
      this.riderCustomCategories = document.getElementById("rider-custom-categories");
      this.btnGarageAction = document.getElementById("btn-garage-action");
      this.btnGarageRide = document.getElementById("btn-garage-ride");
      this.purchaseModal = document.getElementById("purchase-modal");
      this.purchaseModalTitle = document.getElementById("purchase-modal-title");
      this.purchaseModalDesc = document.getElementById("purchase-modal-desc");

      // HUD
      this.hudDist = document.getElementById("hud-distance");
      this.hudRunCoins = document.getElementById("hud-run-coins");
      this.hudWallet = document.getElementById("hud-wallet");
      this.hudSpeedNeedle = document.getElementById("hud-speed-needle");
      this.hudSpeedVal = document.getElementById("hud-speed-val");
      this.hudFuelFill = document.getElementById("hud-fuel-fill");
      this.hudFuelVal = document.getElementById("hud-fuel-val");
      this.hudNitroFill = document.getElementById("hud-nitro-fill");
      this.hudNitroVal = document.getElementById("hud-nitro-val");
      this.hudCtrlPill = document.getElementById("hud-controller-indicator");
      this.hudCtrlLabel = document.getElementById("hud-controller-label");
      this.hudMap = document.getElementById("hud-map-name");
      this.hudDiff = document.getElementById("hud-diff-name");

      // Pause
      this.pauseDist = document.getElementById("pause-distance");
      this.pauseCoins = document.getElementById("pause-coins");

      // Results
      this.resBadge = document.getElementById("results-badge");
      this.resTitle = document.getElementById("results-title");
      this.resReason = document.getElementById("results-reason");
      this.resDist = document.getElementById("res-distance");
      this.resBest = document.getElementById("res-best");
      this.resCoinsEarned = document.getElementById("res-coins-earned");
      this.resTotalCoins = document.getElementById("res-total-coins");
      this.resMultiplier = document.getElementById("res-multiplier");
      this.resBike = document.getElementById("res-bike");
      this.resNewRecord = document.getElementById("res-new-record");

      // Settings
      this.chkSound = document.getElementById("setting-sound");
      this.chkMusic = document.getElementById("setting-music");
      this.rngVolume = document.getElementById("setting-volume");
      this.lblVolume = document.getElementById("setting-volume-label");
      this.chkController = document.getElementById("setting-controller-enabled");
      this.ctrlStatusBadge = document.getElementById("controller-status-badge");
      this.ctrlNameEl = document.getElementById("controller-name");
      this.rngDeadzone = document.getElementById("setting-deadzone");
      this.lblDeadzone = document.getElementById("setting-deadzone-label");
      this.ctrlMappingTable = document.getElementById("controller-mapping-table");
      this.achCount = document.getElementById("achievements-count");
      this.achList = document.getElementById("achievements-list");
      this.confirmModal = document.getElementById("confirm-modal");
    }

    _bindEvents() {
      const unlockAudio = () => this.audio.unlock();
      document.addEventListener("pointerdown", unlockAudio, { once: true });
      document.addEventListener("keydown", unlockAudio, { once: true });

      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener("click", () => {
            this.audio.unlock();
            this.audio.playClick();
            fn();
          });
        }
      };

      click("btn-menu-play", () => this.startGame());
      click("btn-menu-maps", () => this.showScreen("screen-maps"));
      click("btn-menu-difficulty", () => this.showScreen("screen-difficulty"));
      click("btn-menu-garage", () => this.showScreen("screen-garage"));
      click("btn-menu-settings", () => {
        this.settingsReturnScreen = "screen-menu";
        this.showScreen("screen-settings");
      });

      click("btn-maps-back", () => this.showScreen("screen-menu"));
      click("btn-diff-back", () => this.showScreen("screen-menu"));
      click("btn-diff-play", () => this.startGame());
      click("btn-garage-back", () => this.showScreen("screen-menu"));
      click("btn-settings-back", () => this.showScreen(this.settingsReturnScreen));
      click("btn-upgrades-ride", () => this.startGame());

      if (this.garageMainTabs) {
        this.garageMainTabs.querySelectorAll("[data-garage-tab]").forEach((tabBtn) => {
          tabBtn.addEventListener("click", () => {
            this.audio.unlock();
            this.audio.playClick();
            this.switchGarageTab(tabBtn.getAttribute("data-garage-tab"));
          });
        });
      }

      click("btn-purchase-cancel", () => {
        this.pendingPurchaseFn = null;
        if (this.purchaseModal) this.purchaseModal.classList.add("hidden");
      });
      click("btn-purchase-confirm", () => {
        const fn = this.pendingPurchaseFn;
        this.pendingPurchaseFn = null;
        if (this.purchaseModal) this.purchaseModal.classList.add("hidden");
        if (fn) fn();
      });

      click("btn-garage-action", () => this._handleGaragePrimaryAction());
      click("btn-garage-ride", () => {
        if (!this.save.isVehicleOwned(this.inspectedVehicleId)) {
          const res = this.save.purchaseVehicle(this.inspectedVehicleId);
          if (!res.ok) {
            this.showToast(res.reason, "warn");
            return;
          }
          this.audio.playPurchase();
          this.showToast(`Purchased ${Stickride.Data.getVehicle(this.inspectedVehicleId).name}!`, "success");
        } else {
          this.save.selectVehicle(this.inspectedVehicleId);
        }
        this.refreshAll();
        this.startGame();
      });

      click("btn-hud-pause", () => this.togglePause());
      this.input.setPauseHandler(() => {
        if (this.engine.mode === "playing" || this.engine.mode === "paused") {
          this.togglePause();
        } else if (this.currentScreen === "screen-settings" && !this.confirmModal.classList.contains("hidden")) {
          this.confirmModal.classList.add("hidden");
        } else if (this.currentScreen !== "screen-menu" && this.currentScreen !== "screen-results") {
          this.showScreen(this.currentScreen === "screen-settings" ? this.settingsReturnScreen : "screen-menu");
        }
      });

      click("btn-pause-resume", () => this.resumeGame());
      click("btn-pause-restart", () => this.startGame());
      click("btn-pause-settings", () => {
        this.settingsReturnScreen = "screen-pause";
        this.showScreen("screen-settings");
      });
      click("btn-pause-end", () => {
        this.engine.finishRunViaMenu();
      });

      click("btn-results-retry", () => this.startGame());
      click("btn-results-garage", () => {
        this.engine.setMode("menu");
        this.showScreen("screen-garage");
      });
      click("btn-results-menu", () => {
        this.engine.setMode("menu");
        this.showScreen("screen-menu");
      });

      this.chkSound.addEventListener("change", () => {
        this.save.updateSettings({ soundEnabled: this.chkSound.checked });
        if (!this.chkSound.checked) this.audio.stopVehicleSound();
      });
      this.chkMusic.addEventListener("change", () => {
        this.save.updateSettings({ musicEnabled: this.chkMusic.checked });
        this.audio.syncMusic();
      });
      this.rngVolume.addEventListener("input", () => {
        const vol = Number(this.rngVolume.value) / 100;
        this.lblVolume.textContent = `${this.rngVolume.value}%`;
        this.save.updateSettings({ volume: vol });
        this.audio.setVolume(vol);
        this.audio.syncMusic();
      });

      this.chkController.addEventListener("change", () => {
        this.save.updateSettings({ controllerEnabled: this.chkController.checked });
        this.refreshControllerUI(this.input.getControllerStatus());
      });

      this.rngDeadzone.addEventListener("input", () => {
        const dz = Number(this.rngDeadzone.value) / 100;
        this.lblDeadzone.textContent = `${this.rngDeadzone.value}%`;
        const mapping = { ...this.save.data.settings.controllerMapping, deadzone: dz };
        this.save.updateSettings({ controllerMapping: mapping });
      });

      click("btn-reset-controller", () => {
        this.save.resetControllerMapping();
        this.save.updateSettings({ controllerEnabled: true });
        this.renderSettings();
        this.showToast("Controller mapping reset to defaults.", "success");
      });

      this.input.setControllerChangeHandler((status) => {
        this.refreshControllerUI(status);
        if (status.connected) {
          this.showToast(`Controller connected: ${status.name}`, "success");
        } else {
          this.showToast("Controller disconnected.", "warn");
        }
      });

      click("btn-reset-save", () => {
        this.confirmModal.classList.remove("hidden");
      });
      click("btn-confirm-cancel", () => {
        this.confirmModal.classList.add("hidden");
      });
      click("btn-confirm-reset", () => {
        this.save.reset();
        this.inspectedVehicleId = this.save.data.selectedVehicle;
        this.activeGarageGroup = Stickride.Data.getVehicle(this.inspectedVehicleId).garageGroup;
        this.confirmModal.classList.add("hidden");
        this.audio.setVolume(this.save.data.settings.volume);
        this.audio.syncMusic();
        this.refreshAll();
        this.showToast("Save data reset to defaults.", "warn");
      });

      this.input.bindTouchContainer(document.getElementById("touch-controls"));
    }

    showScreen(screenId) {
      this.currentScreen = screenId;
      Object.values(this.screens).forEach((el) => {
        if (el.id === screenId) {
          el.classList.add("screen-active");
        } else if (
          !(
            (screenId === "screen-pause" ||
              screenId === "screen-results" ||
              (screenId === "screen-settings" && this.settingsReturnScreen === "screen-pause")) &&
            el.id === "screen-gameplay"
          )
        ) {
          el.classList.remove("screen-active");
        }
      });

      if (screenId === "screen-garage") {
        this.inspectedVehicleId = this.save.data.selectedVehicle;
        this.activeGarageGroup = Stickride.Data.getVehicle(this.inspectedVehicleId).garageGroup;
        this.renderGarage();
        this._startGarageAnim();
      } else {
        this._stopGarageAnim();
      }

      if (screenId === "screen-maps") this.renderMaps();
      if (screenId === "screen-difficulty") this.renderDifficulties();
      if (screenId === "screen-settings") this.renderSettings();
      if (screenId === "screen-menu") {
        this.engine.setMode("menu");
        this.refreshMenu();
      }
    }

    startGame() {
      this.showScreen("screen-gameplay");
      this.engine.startNewRun();
    }

    togglePause() {
      if (this.engine.mode === "playing") {
        this.engine.pauseRun();
        this.pauseDist.textContent = `${this.engine.distanceMeters} m`;
        this.pauseCoins.textContent = `${this.engine.runCoins}`;
        this.showScreen("screen-pause");
      } else if (this.engine.mode === "paused") {
        this.resumeGame();
      }
    }

    resumeGame() {
      this.screens.pause.classList.remove("screen-active");
      this.currentScreen = "screen-gameplay";
      this.screens.gameplay.classList.add("screen-active");
      this.engine.resumeRun();
    }

    updateHud(hud) {
      this.hudDist.textContent = `${hud.distance} m`;
      this.hudRunCoins.textContent = `${hud.runCoins}`;
      this.hudWallet.textContent = `${hud.totalCoins}`;
      if (this.hudFuelFill && typeof hud.fuel === "number") {
        const fuelPct = Math.max(0, Math.min(100, Math.round(hud.fuel)));
        this.hudFuelFill.style.width = `${fuelPct}%`;
        this.hudFuelFill.classList.toggle("low", fuelPct > 0 && fuelPct <= 25);
        this.hudFuelFill.classList.toggle("empty", fuelPct === 0);
        this.hudFuelVal.textContent = `${fuelPct}%`;
        if (this.hudFuelWarning) {
          if (hud.fuelDepleted || fuelPct === 0) {
            this.hudFuelWarning.textContent = "OUT OF FUEL — COASTING!";
            this.hudFuelWarning.classList.remove("hidden");
          } else if (fuelPct <= 25) {
            this.hudFuelWarning.textContent = "LOW FUEL!";
            this.hudFuelWarning.classList.remove("hidden");
          } else {
            this.hudFuelWarning.classList.add("hidden");
          }
        }
      }
      if (this.hudNitroFill && typeof hud.nitro === "number") {
        const pct = Math.max(0, Math.min(100, Math.round(hud.nitro)));
        this.hudNitroFill.style.width = `${pct}%`;
        this.hudNitroFill.classList.toggle("active", Boolean(hud.nitroActive));
        this.hudNitroVal.textContent = `${pct}%`;
      }
      if (this.hudSpeedVal && typeof hud.speedKmh === "number") {
        this.hudSpeedVal.textContent = `${hud.speedKmh} km/h`;
        if (this.hudSpeedNeedle) {
          const ratio = Math.min(1, hud.speedKmh / Math.max(40, hud.maxSpeedKmh || 120));
          const deg = -75 + ratio * 150;
          this.hudSpeedNeedle.style.transform = `translateX(-50%) rotate(${deg.toFixed(1)}deg)`;
        }
      }
      if (this.hudCtrlPill && hud.controller) {
        const active = hud.controller.connected && hud.controller.enabled;
        this.hudCtrlPill.classList.toggle("hidden", !active);
        if (active) {
          this.hudCtrlLabel.textContent = "PAD";
          this.hudCtrlPill.title = `Controller: ${hud.controller.name}`;
        }
      }
      this.hudMap.textContent = hud.mapName;
      this.hudDiff.textContent = hud.diffName;
    }

    showPickupNotification(type, text) {
      if (!this.hudPickupFeed) return;
      const el = document.createElement("div");
      el.className = `pickup-pop ${type}`;
      el.textContent = text;
      this.hudPickupFeed.appendChild(el);
      for (let i = 0; i < 6 && this.hudPickupFeed.children.length > 4; i++) {
        this.hudPickupFeed.children[0].remove();
      }
      setTimeout(() => el.remove(), 1100);
    }

    showBanner(text) {
      this.hudBanner.textContent = text;
      this.hudBanner.classList.remove("hidden");
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        this.hudBanner.classList.add("hidden");
      }, 1700);
    }

    showResults(res) {
      this.resBadge.textContent = res.wasCrash ? "WIPEOUT" : "RUN BANKED";
      this.resBadge.classList.toggle("modal-tag-crash", res.wasCrash);
      this.resTitle.textContent = res.wasCrash ? "CRASHED!" : "RUN COMPLETE";
      this.resReason.textContent = res.reason;

      this.resDist.textContent = `${res.distance} m`;
      this.resBest.textContent = `${this.save.data.bestDistance} m`;
      this.resCoinsEarned.textContent = `+${res.earnedCoins}`;
      this.resTotalCoins.textContent = `${this.save.data.totalCoins}`;
      this.resMultiplier.textContent = `${res.multiplier.toFixed(2).replace(/\.00$/, ".0")}x`;
      this.resBike.textContent = res.vehicle.name;

      this.resNewRecord.classList.toggle("hidden", !res.isNewRecord);

      for (const map of res.newlyUnlockedMaps) {
        this.showToast(`Map Unlocked: ${map.name}!`, "success");
      }
      for (const achId of res.newAchievements) {
        const ach = Stickride.Data.ACHIEVEMENTS.find((a) => a.id === achId);
        if (ach) this.showToast(`Achievement: ${ach.title}!`, "success");
      }

      this.refreshMenu();
      this.showScreen("screen-results");
    }

    showToast(msg, type = "info") {
      const el = document.createElement("div");
      el.className = `toast ${type === "success" ? "toast-success" : type === "warn" ? "toast-warn" : ""}`;
      el.textContent = msg;
      this.toastContainer.appendChild(el);
      setTimeout(() => {
        el.remove();
      }, 3200);
    }

    refreshAll() {
      this.refreshMenu();
      this.renderMaps();
      this.renderDifficulties();
      this.renderGarage();
      this.renderSettings();
    }

    refreshMenu() {
      const d = this.save.data;
      const vehicle = Stickride.Data.getVehicle(d.selectedVehicle);
      const map = Stickride.Data.getMap(d.selectedMap);
      const diff = Stickride.Data.getDifficulty(d.selectedDifficulty);

      this.menuCoins.textContent = `${d.totalCoins}`;
      this.menuBest.textContent = `${d.bestDistance} m`;
      this.menuBike.textContent = vehicle.name;
      this.menuMap.textContent = map.name;
      this.menuDiff.textContent = `${diff.name} (${diff.multiplier}x)`;
      this.refreshControllerUI(this.input.getControllerStatus());
    }

    refreshControllerUI(status) {
      if (!status) return;
      const connected = status.connected;
      const enabled = status.enabled;
      const badgeText = !enabled ? "DISABLED" : connected ? "CONNECTED" : "DISCONNECTED";

      if (this.menuCtrlBadge) {
        this.menuCtrlBadge.textContent = badgeText;
        this.menuCtrlBadge.className = `ctrl-badge ${connected && enabled ? "ctrl-badge-on" : "ctrl-badge-off"}`;
      }
      if (this.menuCtrlName) {
        this.menuCtrlName.textContent = connected
          ? status.name
          : "Connect Xbox, PlayStation, or USB/Bluetooth gamepad";
      }
      if (this.ctrlStatusBadge) {
        this.ctrlStatusBadge.textContent = badgeText;
        this.ctrlStatusBadge.className = `ctrl-badge ${connected && enabled ? "ctrl-badge-on" : "ctrl-badge-off"}`;
      }
      if (this.ctrlNameEl) {
        this.ctrlNameEl.textContent = connected ? status.name : "No controller detected";
      }
      if (this.hudCtrlPill) {
        this.hudCtrlPill.classList.toggle("hidden", !(connected && enabled));
      }
    }

    renderMaps() {
      this.mapsTotalCoins.textContent = `${this.save.data.totalCoins}`;
      this.mapsGrid.innerHTML = "";

      for (const map of Stickride.Data.MAPS) {
        const unlocked = this.save.isMapUnlocked(map.id);
        const selected = this.save.data.selectedMap === map.id;
        const bestMapDist = this.save.data.bestDistanceByMap[map.id] || 0;

        const card = document.createElement("article");
        card.className = `map-card ${selected ? "selected" : ""}`;

        card.innerHTML = `
          <div class="map-preview-wrap">
            <canvas class="map-preview-canvas" width="360" height="148"></canvas>
            <span class="map-diff-badge">${map.difficultyRating}</span>
            <span class="map-best-badge">Best: ${bestMapDist} m</span>
            ${!unlocked ? `<div class="map-lock-overlay"><span>🔒 LOCKED</span></div>` : ""}
          </div>
          <div class="map-body">
            <div class="map-title-row">
              <h3>${map.name}</h3>
              ${selected ? `<span class="status-badge selected">SELECTED</span>` : ""}
            </div>
            <p class="map-desc">${map.description}</p>
            <div class="map-traits">
              ${map.traits.map((t) => `<span class="trait-chip">${t}</span>`).join("")}
            </div>
            <div class="map-footer">
              ${
                unlocked
                  ? `<span class="stat-label">${selected ? "ACTIVE TRAIL" : "UNLOCKED"}</span>
                     <button class="btn ${selected ? "btn-primary" : "btn-secondary"}" data-map-play="${map.id}" type="button">
                       ${selected ? "▶ PLAY" : "SELECT & PLAY"}
                     </button>`
                  : `<span class="unlock-req">${map.unlockDistanceHint}</span>
                     <button class="btn btn-primary" data-map-unlock="${map.id}" type="button" ${
                       this.save.data.totalCoins < map.unlockCoins ? "disabled" : ""
                     }>
                       UNLOCK (${map.unlockCoins})
                     </button>`
              }
            </div>
          </div>
        `;

        Stickride.MapRenderer.renderMapPreview(card.querySelector("canvas"), map);

        const playBtn = card.querySelector("[data-map-play]");
        if (playBtn) {
          playBtn.addEventListener("click", () => {
            this.audio.playClick();
            this.save.selectMap(map.id);
            this.refreshMenu();
            this.startGame();
          });
        }

        const unlockBtn = card.querySelector("[data-map-unlock]");
        if (unlockBtn) {
          unlockBtn.addEventListener("click", () => {
            const res = this.save.unlockMap(map.id);
            if (!res.ok) {
              this.showToast(res.reason, "warn");
              return;
            }
            this.audio.playPurchase();
            this.showToast(`Unlocked ${map.name}!`, "success");
            this.refreshAll();
          });
        }

        this.mapsGrid.appendChild(card);
      }
    }

    renderDifficulties() {
      this.diffGrid.innerHTML = "";
      for (const diff of Stickride.Data.DIFFICULTIES) {
        const selected = this.save.data.selectedDifficulty === diff.id;
        const card = document.createElement("div");
        card.className = `diff-card ${selected ? "selected" : ""}`;
        card.tabIndex = 0;
        card.innerHTML = `
          <div class="diff-head">
            <h3>${diff.name}</h3>
            <span class="multiplier-pill">${diff.multiplier}x COINS</span>
          </div>
          <span class="status-badge ${selected ? "selected" : ""}">${diff.badge}</span>
          <p class="map-desc">${diff.description}</p>
          <ul class="diff-bullets">
            ${diff.bullets.map((b) => `<li>${b}</li>`).join("")}
          </ul>
        `;
        card.addEventListener("click", () => {
          this.audio.playClick();
          this.save.selectDifficulty(diff.id);
          this.renderDifficulties();
          this.refreshMenu();
        });
        this.diffGrid.appendChild(card);
      }
    }

    switchGarageTab(tabId) {
      if (!["bikes", "rider", "upgrades"].includes(tabId)) return;
      this.activeGarageTab = tabId;
      if (this.garageMainTabs) {
        this.garageMainTabs.querySelectorAll("[data-garage-tab]").forEach((btn) => {
          const isMatch = btn.getAttribute("data-garage-tab") === tabId;
          btn.classList.toggle("active", isMatch);
          btn.setAttribute("aria-selected", String(isMatch));
        });
      }
      if (this.garagePanelBikes) this.garagePanelBikes.classList.toggle("hidden", tabId !== "bikes");
      if (this.garagePanelRider) this.garagePanelRider.classList.toggle("hidden", tabId !== "rider");
      if (this.garagePanelUpgrades) this.garagePanelUpgrades.classList.toggle("hidden", tabId !== "upgrades");
      this.renderGarage();
    }

    _openPurchaseConfirm(title, desc, onConfirm) {
      if (!this.purchaseModal || !this.purchaseModalTitle || !this.purchaseModalDesc) {
        onConfirm();
        return;
      }
      this.purchaseModalTitle.textContent = title;
      this.purchaseModalDesc.textContent = desc;
      this.pendingPurchaseFn = onConfirm;
      this.purchaseModal.classList.remove("hidden");
    }

    _flashElement(el) {
      if (!el || !el.classList) return;
      el.classList.remove("purchase-flash");
      void el.offsetWidth;
      el.classList.add("purchase-flash");
    }

    renderGarage() {
      this.garageTotalCoins.textContent = `${this.save.data.totalCoins}`;

      // Tier Tabs inside BIKES panel
      this.garageTabs.innerHTML = "";
      for (const cat of Stickride.Data.VEHICLE_CATEGORIES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `garage-tab-btn ${this.activeGarageGroup === cat.id ? "active" : ""}`;
        btn.textContent = cat.label;
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", String(this.activeGarageGroup === cat.id));
        btn.addEventListener("click", () => {
          this.audio.playClick();
          this.activeGarageGroup = cat.id;
          const groupVehicles = Stickride.Data.getVehiclesByGroup(cat.id);
          const selectedInGroup = groupVehicles.find((v) => v.id === this.save.data.selectedVehicle);
          this.inspectedVehicleId = (selectedInGroup || groupVehicles[0]).id;
          this.renderGarage();
        });
        this.garageTabs.appendChild(btn);
      }

      const baseVehicle = Stickride.Data.getVehicle(this.inspectedVehicleId);
      const upgrades = this.save.getVehicleUpgrades(baseVehicle.id);
      const vehicle = Stickride.Data.getUpgradedVehicle(baseVehicle, upgrades);
      const owned = this.save.isVehicleOwned(vehicle.id);
      const selected = this.save.data.selectedVehicle === vehicle.id;

      this.garageDetailName.textContent = vehicle.name;
      this.garageDetailEngine.textContent = vehicle.engineClass.toUpperCase();
      this.garageDetailType.textContent = vehicle.typeLabel.toUpperCase();
      this.garageDetailDesc.textContent = vehicle.description;
      this.garageDetailPrice.innerHTML =
        vehicle.price === 0 ? "FREE" : `<span class="coin-icon"></span> ${vehicle.price.toLocaleString()}`;

      this.garageDetailStatus.className = `status-badge ${selected ? "selected" : owned ? "" : "locked"}`;
      this.garageDetailStatus.textContent = selected ? "EQUIPPED" : owned ? "OWNED" : "LOCKED";

      const setStat = (id, val) => {
        document.getElementById(id).style.width = `${val}%`;
        document.getElementById(`${id}-val`).textContent = `${val}`;
      };
      setStat("stat-speed", vehicle.stats.speed);
      setStat("stat-accel", vehicle.stats.accel);
      setStat("stat-handling", vehicle.stats.handling);
      setStat("stat-stability", vehicle.stats.stability);
      setStat("stat-braking", vehicle.stats.braking);
      setStat("stat-suspension", vehicle.stats.suspension);
      setStat("stat-weight", vehicle.stats.weight);
      setStat("stat-air", vehicle.stats.airControl);

      if (selected) {
        this.btnGarageAction.textContent = "EQUIPPED";
        this.btnGarageAction.disabled = true;
      } else if (owned) {
        this.btnGarageAction.textContent = "EQUIP";
        this.btnGarageAction.disabled = false;
      } else {
        const canAfford = this.save.data.totalCoins >= vehicle.price;
        this.btnGarageAction.textContent = canAfford
          ? `BUY (${vehicle.price.toLocaleString()})`
          : `NEED ${vehicle.price.toLocaleString()} COINS`;
        this.btnGarageAction.disabled = !canAfford;
      }

      this.btnGarageRide.disabled = !owned && this.save.data.totalCoins < vehicle.price;

      Stickride.VehicleRenderer.renderPreview(this.garageCanvas, vehicle, this.garageSpinTime);

      // Filtered Vehicle List for active category/tier
      this.garageList.innerHTML = "";
      const groupVehicles = Stickride.Data.getVehiclesByGroup(this.activeGarageGroup);
      for (const v of groupVehicles) {
        const isOwned = this.save.isVehicleOwned(v.id);
        const isSel = this.save.data.selectedVehicle === v.id;
        const isInspected = this.inspectedVehicleId === v.id;

        const row = document.createElement("div");
        row.className = `bike-item ${isInspected ? "active" : ""}`;
        row.innerHTML = `
          <div class="bike-item-left">
            <canvas class="bike-mini-canvas" width="90" height="54"></canvas>
            <div>
              <div class="bike-item-name">${v.name}</div>
              <div class="bike-item-meta">${v.engineClass} • ${v.price === 0 ? "FREE" : `${v.price.toLocaleString()} coins`}</div>
            </div>
          </div>
          <span class="status-badge ${isSel ? "selected" : isOwned ? "" : "locked"}">
            ${isSel ? "EQUIPPED" : isOwned ? "OWNED" : "LOCKED"}
          </span>
        `;

        Stickride.VehicleRenderer.renderPreview(row.querySelector("canvas"), v, 0);

        row.addEventListener("click", () => {
          this.audio.playClick();
          this.inspectedVehicleId = v.id;
          this.renderGarage();
        });

        this.garageList.appendChild(row);
      }

      this._renderRiderStudio(vehicle.color);
      this._renderUpgradesTab();
    }

    _renderRiderStudio(accentColor) {
      if (!this.riderCustomCategories) return;
      const appearance = this.save.getRiderAppearance();

      if (this.riderPreviewCanvas && Stickride.Rider.renderPortraitPreview) {
        Stickride.Rider.renderPortraitPreview(this.riderPreviewCanvas, appearance, accentColor, this.garageSpinTime);
      }

      const labels = [
        { cat: "face", title: "Face Presets" },
        { cat: "hair", title: "Hairstyles" },
        { cat: "hairColor", title: "Hair Colors" },
        { cat: "eyes", title: "Eye Styles" },
        { cat: "skin", title: "Skin Tones" },
        { cat: "helmet", title: "Helmets" }
      ];

      if (this.riderActiveSummary) {
        this.riderActiveSummary.innerHTML = labels
          .map((l) => {
            const item = Stickride.Data.getCosmeticItem(l.cat, appearance[l.cat]);
            return `<span class="trait-chip">${l.title.split(" ")[0]}: ${item ? item.name : ""}</span>`;
          })
          .join("");
      }

      this.riderCustomCategories.innerHTML = "";
      for (const sec of labels) {
        const items = Stickride.Data.RIDER_CUSTOMIZATION[sec.cat] || [];
        const sectionEl = document.createElement("div");
        sectionEl.className = "cosmetic-section";
        sectionEl.innerHTML = `<h4>${sec.title}</h4>`;
        const grid = document.createElement("div");
        grid.className = "cosmetic-grid";

        for (const item of items) {
          const isOwned = this.save.isCosmeticOwned(sec.cat, item.id);
          const isEquipped = appearance[sec.cat] === item.id;
          const canAfford = this.save.data.totalCoins >= item.price;

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `cosmetic-item ${isEquipped ? "equipped" : !isOwned ? "locked" : ""}`;
          btn.innerHTML = `
            <div class="cosmetic-top">
              <span class="cosmetic-name">${item.name}</span>
              ${item.hex ? `<span class="cosmetic-swatch" style="background:${item.hex}"></span>` : ""}
            </div>
            <span class="cosmetic-price ${isOwned ? "owned" : ""}">
              ${isEquipped ? "EQUIPPED" : isOwned ? "OWNED" : item.price === 0 ? "FREE" : `🔒 ${item.price} coins`}
            </span>
          `;

          btn.addEventListener("click", () => {
            this.audio.playClick();
            if (isOwned) {
              this.save.selectCosmetic(sec.cat, item.id);
              this.showToast(`Equipped ${item.name}.`, "success");
              this.renderGarage();
              return;
            }
            if (!canAfford) {
              this.showToast(`Need ${item.price} coins for ${item.name}.`, "warn");
              return;
            }
            this._openPurchaseConfirm(
              `Buy ${item.name}?`,
              `Unlock this ${sec.title.slice(0, -1).toLowerCase()} option for ${item.price.toLocaleString()} coins?`,
              () => {
                const res = this.save.purchaseCosmetic(sec.cat, item.id);
                if (!res.ok) {
                  this.showToast(res.reason, "warn");
                  return;
                }
                this.audio.playPurchase();
                this.showToast(`Unlocked & equipped ${item.name}!`, "success");
                this._flashElement(this.riderPreviewCanvas && this.riderPreviewCanvas.parentElement);
                this.refreshAll();
              }
            );
          });

          grid.appendChild(btn);
        }

        sectionEl.appendChild(grid);
        this.riderCustomCategories.appendChild(sectionEl);
      }
    }

    _getUpgradeStatPreview(baseVehicle, upgrades, key) {
      const curr = Stickride.Data.getUpgradedVehicle(baseVehicle, upgrades);
      const lv = upgrades[key] || 0;
      const nextUpg = lv < 5 ? { ...upgrades, [key]: lv + 1 } : null;
      const next = nextUpg ? Stickride.Data.getUpgradedVehicle(baseVehicle, nextUpg) : null;

      switch (key) {
        case "engine":
          return {
            curr: `Accel ${curr.acceleration} • Top ${curr.maxSpeed}`,
            next: next ? `Accel ${next.acceleration} • Top ${next.maxSpeed}` : "MAXED"
          };
        case "tires":
          return {
            curr: `Grip ${curr.grip.toFixed(2)}x`,
            next: next ? `Grip ${next.grip.toFixed(2)}x` : "MAXED"
          };
        case "suspension":
          return {
            curr: `Susp ${curr.suspension.toFixed(2)}x • Stab ${curr.stability.toFixed(2)}`,
            next: next ? `Susp ${next.suspension.toFixed(2)}x • Stab ${next.stability.toFixed(2)}` : "MAXED"
          };
        case "fuel":
          return {
            curr: `Capacity ${100 + lv * 14}%`,
            next: next ? `Capacity ${100 + (lv + 1) * 14}%` : "MAXED"
          };
        case "nitro":
          return {
            curr: `Thrust ${curr.boostAccelMult.toFixed(2)}x • Eff ${Math.round((curr.boostEfficiency || 1) * 100)}%`,
            next: next ? `Thrust ${next.boostAccelMult.toFixed(2)}x • Eff ${Math.round((next.boostEfficiency || 1) * 100)}%` : "MAXED"
          };
        case "brakes":
          return {
            curr: `Braking ${curr.braking}`,
            next: next ? `Braking ${next.braking}` : "MAXED"
          };
        default:
          return { curr: "", next: "" };
      }
    }

    _renderUpgradesTab() {
      if (!this.garageUpgrades) return;
      const targetId = this.save.isVehicleOwned(this.inspectedVehicleId)
        ? this.inspectedVehicleId
        : this.save.data.selectedVehicle;
      const baseVehicle = Stickride.Data.getVehicle(targetId);
      const upgrades = this.save.getVehicleUpgrades(baseVehicle.id);

      if (this.upgradesBikeName) this.upgradesBikeName.textContent = baseVehicle.name;
      if (this.upgradesBikeBadge) {
        this.upgradesBikeBadge.textContent =
          baseVehicle.id === this.save.data.selectedVehicle ? "ACTIVE RIDE" : "OWNED RIDE";
      }
      if (this.upgradesBikeNote) {
        this.upgradesBikeNote.textContent = `${baseVehicle.engineClass} — Upgrade all 6 systems up to Level 5.`;
      }

      this.garageUpgrades.innerHTML = "";
      for (const cat of Stickride.Data.UPGRADE_CATEGORIES) {
        const lv = upgrades[cat.key] || 0;
        const cost = this.save.getUpgradeCost(baseVehicle.id, cat.key);
        const isMax = cost === null;
        const canBuy = !isMax && this.save.data.totalCoins >= cost;
        const statInfo = this._getUpgradeStatPreview(baseVehicle, upgrades, cat.key);

        const card = document.createElement("div");
        card.className = "upgrade-detail-card";
        const pips = Array.from({ length: 5 }, (_, idx) => `<div class="upgrade-pip ${idx < lv ? "filled" : ""}"></div>`).join("");

        card.innerHTML = `
          <div class="upgrade-head">
            <div class="upgrade-title"><span>${cat.icon}</span> ${cat.label}</div>
            <span class="status-badge ${isMax ? "selected" : ""}">${isMax ? "MAX LEVEL" : `Lv ${lv} / 5`}</span>
          </div>
          <p class="map-desc">${cat.desc}</p>
          <div class="upgrade-pips">${pips}</div>
          <div class="upgrade-stat-diff">
            <span>Now: ${statInfo.curr}</span>
            <strong>${isMax ? "MAXED" : `Next: ${statInfo.next}`}</strong>
          </div>
          <button class="btn ${canBuy ? "btn-primary" : "btn-secondary"}" type="button" ${canBuy ? "" : "disabled"}>
            ${isMax ? "MAX LEVEL REACHED" : `UPGRADE (${cost.toLocaleString()} coins)`}
          </button>
        `;

        const btn = card.querySelector("button");
        if (btn && canBuy) {
          btn.addEventListener("click", () => {
            this._openPurchaseConfirm(
              `Upgrade ${cat.label}?`,
              `Upgrade ${baseVehicle.name} ${cat.label} to Level ${lv + 1} for ${cost.toLocaleString()} coins?`,
              () => {
                const res = this.save.upgradeVehiclePart(baseVehicle.id, cat.key);
                if (!res.ok) {
                  this.showToast(res.reason, "warn");
                  return;
                }
                this.audio.playPurchase();
                this.showToast(`${cat.label} upgraded to Level ${res.level}!`, "success");
                this.refreshAll();
                const updatedCard = this.garageUpgrades.children[Stickride.Data.UPGRADE_CATEGORIES.indexOf(cat)];
                this._flashElement(updatedCard);
              }
            );
          });
        }
        this.garageUpgrades.appendChild(card);
      }
    }

    _handleGaragePrimaryAction() {
      const vehicle = Stickride.Data.getVehicle(this.inspectedVehicleId);
      if (this.save.isVehicleOwned(vehicle.id)) {
        this.save.selectVehicle(vehicle.id);
        this.showToast(`Equipped ${vehicle.name}.`, "success");
        this.refreshAll();
        return;
      }
      if (this.save.data.totalCoins < vehicle.price) {
        this.showToast("Not enough coins.", "warn");
        return;
      }
      this._openPurchaseConfirm(
        `Purchase ${vehicle.name}?`,
        `Spend ${vehicle.price.toLocaleString()} coins to unlock and equip ${vehicle.name}?`,
        () => {
          const res = this.save.purchaseVehicle(vehicle.id);
          if (!res.ok) {
            this.showToast(res.reason, "warn");
            return;
          }
          this.audio.playPurchase();
          this.showToast(`Purchased & equipped ${vehicle.name}!`, "success");
          this._flashElement(this.garageCanvas && this.garageCanvas.parentElement);
          this.refreshAll();
        }
      );
    }

    _startGarageAnim() {
      if (this.garageAnimId !== null) return;
      const step = () => {
        if (this.currentScreen !== "screen-garage") {
          this.garageAnimId = null;
          return;
        }
        this.garageSpinTime += 0.02;
        const base = Stickride.Data.getVehicle(this.inspectedVehicleId);
        const vehicle = Stickride.Data.getUpgradedVehicle(base, this.save.getVehicleUpgrades(base.id));
        if (this.activeGarageTab === "bikes") {
          Stickride.VehicleRenderer.renderPreview(this.garageCanvas, vehicle, this.garageSpinTime);
        } else if (this.activeGarageTab === "rider" && this.riderPreviewCanvas) {
          Stickride.Rider.renderPortraitPreview(
            this.riderPreviewCanvas,
            this.save.getRiderAppearance(),
            vehicle.color,
            this.garageSpinTime
          );
        }
        this.garageAnimId = global.requestAnimationFrame(step);
      };
      this.garageAnimId = global.requestAnimationFrame(step);
    }

    _stopGarageAnim() {
      if (this.garageAnimId !== null) {
        global.cancelAnimationFrame(this.garageAnimId);
        this.garageAnimId = null;
      }
    }

    renderSettings() {
      const s = this.save.data.settings;
      this.chkSound.checked = s.soundEnabled;
      this.chkMusic.checked = s.musicEnabled;
      const pct = Math.round(s.volume * 100);
      this.rngVolume.value = pct;
      this.lblVolume.textContent = `${pct}%`;

      this.chkController.checked = s.controllerEnabled !== false;
      const dzPct = Math.round(((s.controllerMapping && s.controllerMapping.deadzone) || 0.15) * 100);
      this.rngDeadzone.value = dzPct;
      this.lblDeadzone.textContent = `${dzPct}%`;
      this.refreshControllerUI(this.input.getControllerStatus());
      this._renderControllerMappingTable();

      const unlockedIds = this.save.data.achievements;
      this.achCount.textContent = `${unlockedIds.length}/${Stickride.Data.ACHIEVEMENTS.length}`;
      this.achList.innerHTML = "";
      for (const a of Stickride.Data.ACHIEVEMENTS) {
        const done = unlockedIds.includes(a.id);
        const div = document.createElement("div");
        div.className = `ach-item ${done ? "unlocked" : ""}`;
        div.innerHTML = `
          <strong>${done ? "★ " : ""}${a.title}</strong>
          <span>${a.desc}</span>
        `;
        this.achList.appendChild(div);
      }
    }

    _renderControllerMappingTable() {
      if (!this.ctrlMappingTable) return;
      const m = this.save.data.settings.controllerMapping || {};
      const btnLabels = [
        { val: 7, label: "RT / R2 (Right Trigger)" },
        { val: 6, label: "LT / L2 (Left Trigger)" },
        { val: 0, label: "A / Cross (Btn 0)" },
        { val: 1, label: "B / Circle (Btn 1)" },
        { val: 2, label: "X / Square (Btn 2)" },
        { val: 3, label: "Y / Triangle (Btn 3)" },
        { val: 4, label: "LB / L1 (Btn 4)" },
        { val: 5, label: "RB / R1 (Btn 5)" },
        { val: 9, label: "Start / Options (Btn 9)" }
      ];

      this.ctrlMappingTable.innerHTML = `
        <div><span>Steering / Lean (Analog)</span><strong>Left Stick L/R (Axis ${m.steerAxis ?? 0})</strong></div>
        <div><span>Steering / Lean (Digital)</span><strong>D-Pad Left / Right</strong></div>
      `;

      const fields = [
        { key: "throttleBtn", label: "Accelerate (Analog)" },
        { key: "brakeBtn", label: "Brake (Analog)" },
        { key: "nitroBtn", label: "Nitro Boost" },
        { key: "pauseBtn", label: "Pause / Resume" },
        { key: "specialXBtn", label: "Jump / Hop (Special X)" },
        { key: "specialYBtn", label: "Stunt Pop (Special Y)" }
      ];

      for (const f of fields) {
        const row = document.createElement("div");
        const span = document.createElement("span");
        span.textContent = f.label;
        const select = document.createElement("select");
        select.className = "mapping-select";
        select.setAttribute("aria-label", f.label);
        for (const opt of btnLabels) {
          const o = document.createElement("option");
          o.value = String(opt.val);
          o.textContent = opt.label;
          if (Number(m[f.key]) === opt.val) o.selected = true;
          select.appendChild(o);
        }
        select.addEventListener("change", () => {
          const nextMap = { ...this.save.data.settings.controllerMapping, [f.key]: Number(select.value) };
          this.save.updateSettings({ controllerMapping: nextMap });
        });
        row.appendChild(span);
        row.appendChild(select);
        this.ctrlMappingTable.appendChild(row);
      }
    }
  }

  Stickride.UIController = UIController;
})(window);
