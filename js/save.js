/**
 * Persistent localStorage save manager with safe defaults, cycle-free migration, and atomic mutations.
 */
(function (global) {
  "use strict";

  const Stickride = (global.Stickride = global.Stickride || {});
  const SAVE_KEY = "stickride_save_v1";
  const DEFAULT_VEHICLE_ID = "moto_100cc";

  const LEGACY_ID_MAP = {
    starter: "moto_100cc",
    bmx: "moto_125cc",
    mountain: "moto_150cc",
    dirt: "moto_adventure",
    street: "moto_200cc",
    superbike: "moto_1000cc"
  };

  function createDefaultControllerMapping() {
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

  function createDefaultCosmetics() {
    return {
      owned: {
        face: ["classic", "smirk"],
        hair: ["short", "spiky"],
        hairColor: ["midnight", "chestnut"],
        eyes: ["normal"],
        skin: ["fair", "light", "tan"],
        helmet: ["none", "open_face"]
      },
      selected: {
        face: "classic",
        hair: "short",
        hairColor: "midnight",
        eyes: "normal",
        skin: "light",
        helmet: "open_face"
      }
    };
  }

  function createDefaultSave() {
    const cosmetics = createDefaultCosmetics();
    return {
      version: 5,
      totalCoins: 0,
      ownedVehicles: [DEFAULT_VEHICLE_ID],
      selectedVehicle: DEFAULT_VEHICLE_ID,
      vehicleUpgrades: {},
      ownedCosmetics: cosmetics.owned,
      riderAppearance: cosmetics.selected,
      unlockedMaps: ["green_valley"],
      selectedMap: "green_valley",
      selectedDifficulty: "normal",
      bestDistance: 0,
      bestDistanceByMap: {
        green_valley: 0,
        desert_rush: 0,
        frozen_peaks: 0,
        forest_run: 0,
        neon_city: 0,
        volcano_trail: 0,
        lava_realm: 0,
        moon_drive: 0
      },
      achievements: [],
      settings: {
        soundEnabled: true,
        musicEnabled: true,
        volume: 0.75,
        controllerEnabled: true,
        controllerMapping: createDefaultControllerMapping()
      }
    };
  }

  class SaveSystem {
    constructor() {
      this.data = this.load();
    }

    load() {
      const defaults = createDefaultSave();
      try {
        const raw = global.localStorage.getItem(SAVE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return defaults;

        const validIds = new Set(Stickride.Data.VEHICLES.map((v) => v.id));
        const mapId = (id) => LEGACY_ID_MAP[id] || id;

        const rawOwned = Array.isArray(parsed.ownedVehicles)
          ? parsed.ownedVehicles
          : Array.isArray(parsed.ownedBikes)
            ? parsed.ownedBikes
            : [];
        const ownedFiltered = rawOwned.map(mapId).filter((id) => validIds.has(id));

        const rawSelected =
          typeof parsed.selectedVehicle === "string"
            ? mapId(parsed.selectedVehicle)
            : typeof parsed.selectedBike === "string"
              ? mapId(parsed.selectedBike)
              : DEFAULT_VEHICLE_ID;

        const defCos = createDefaultCosmetics();
        const safeOwnedCos = {};
        const safeAppearance = {};
        for (const cat of Object.keys(defCos.owned)) {
          const validCatIds = new Set(Stickride.Data.RIDER_CUSTOMIZATION[cat].map((x) => x.id));
          const parsedList =
            parsed.ownedCosmetics && Array.isArray(parsed.ownedCosmetics[cat])
              ? parsed.ownedCosmetics[cat].filter((id) => validCatIds.has(id))
              : [];
          safeOwnedCos[cat] = Array.from(new Set([...defCos.owned[cat], ...parsedList]));
          const selId = parsed.riderAppearance && typeof parsed.riderAppearance[cat] === "string"
            ? parsed.riderAppearance[cat]
            : defCos.selected[cat];
          safeAppearance[cat] = safeOwnedCos[cat].includes(selId) ? selId : defCos.selected[cat];
        }

        const merged = {
          ...defaults,
          totalCoins: Math.max(0, Math.floor(Number(parsed.totalCoins) || 0)),
          ownedVehicles: Array.from(new Set([DEFAULT_VEHICLE_ID, ...ownedFiltered])),
          selectedVehicle: validIds.has(rawSelected) ? rawSelected : DEFAULT_VEHICLE_ID,
          vehicleUpgrades:
            parsed.vehicleUpgrades && typeof parsed.vehicleUpgrades === "object" ? parsed.vehicleUpgrades : {},
          ownedCosmetics: safeOwnedCos,
          riderAppearance: safeAppearance,
          unlockedMaps:
            Array.isArray(parsed.unlockedMaps) && parsed.unlockedMaps.length
              ? Array.from(new Set(["green_valley", ...parsed.unlockedMaps]))
              : defaults.unlockedMaps,
          selectedMap: typeof parsed.selectedMap === "string" ? parsed.selectedMap : "green_valley",
          selectedDifficulty:
            typeof parsed.selectedDifficulty === "string" ? parsed.selectedDifficulty : "normal",
          bestDistance: Math.max(0, Math.floor(Number(parsed.bestDistance) || 0)),
          bestDistanceByMap: {
            ...defaults.bestDistanceByMap,
            ...(parsed.bestDistanceByMap && typeof parsed.bestDistanceByMap === "object"
              ? parsed.bestDistanceByMap
              : {})
          },
          achievements: Array.isArray(parsed.achievements)
            ? Array.from(new Set(parsed.achievements))
            : [],
          settings: {
            ...defaults.settings,
            ...(parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {})
          }
        };

        if (!merged.ownedVehicles.includes(merged.selectedVehicle)) {
          merged.selectedVehicle = DEFAULT_VEHICLE_ID;
        }
        if (!merged.unlockedMaps.includes(merged.selectedMap)) {
          merged.selectedMap = "green_valley";
        }
        if (!["easy", "normal", "hard"].includes(merged.selectedDifficulty)) {
          merged.selectedDifficulty = "normal";
        }
        merged.settings.volume = Math.min(1, Math.max(0, Number(merged.settings.volume) || 0.75));
        merged.settings.soundEnabled = Boolean(merged.settings.soundEnabled);
        merged.settings.musicEnabled = Boolean(merged.settings.musicEnabled);
        merged.settings.controllerEnabled =
          merged.settings.controllerEnabled === undefined ? true : Boolean(merged.settings.controllerEnabled);
        merged.settings.controllerMapping = {
          ...createDefaultControllerMapping(),
          ...(parsed.settings &&
            parsed.settings.controllerMapping &&
            typeof parsed.settings.controllerMapping === "object"
            ? parsed.settings.controllerMapping
            : {})
        };
        merged.settings.controllerMapping.deadzone = Math.min(
          0.45,
          Math.max(0.05, Number(merged.settings.controllerMapping.deadzone) || 0.15)
        );

        return merged;
      } catch (err) {
        return defaults;
      }
    }

    save() {
      try {
        global.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch (err) {
        // Ignore storage quota restrictions
      }
    }

    reset() {
      this.data = createDefaultSave();
      this.save();
      return this.data;
    }

    isVehicleOwned(vehicleId) {
      return this.data.ownedVehicles.includes(vehicleId);
    }

    isMapUnlocked(mapId) {
      return this.data.unlockedMaps.includes(mapId);
    }

    purchaseVehicle(vehicleId) {
      const vehicle = Stickride.Data.getVehicle(vehicleId);
      if (!vehicle || vehicle.id !== vehicleId) return { ok: false, reason: "Invalid vehicle." };
      if (this.isVehicleOwned(vehicleId)) return { ok: false, reason: "Already owned." };
      if (this.data.totalCoins < vehicle.price) {
        return { ok: false, reason: "Not enough coins." };
      }
      this.data.totalCoins -= vehicle.price;
      this.data.ownedVehicles.push(vehicleId);
      this.data.selectedVehicle = vehicleId;
      this.unlockAchievement("vehicle_buyer");
      if (vehicle.garageGroup === "high_moto") this.unlockAchievement("high_tier_moto");
      if (vehicle.category === "car") this.unlockAchievement("car_unlock");
      this.save();
      return { ok: true };
    }

    selectVehicle(vehicleId) {
      if (!this.isVehicleOwned(vehicleId)) return false;
      this.data.selectedVehicle = vehicleId;
      this.save();
      return true;
    }

    getVehicleUpgrades(vehicleId) {
      const u = (this.data.vehicleUpgrades && this.data.vehicleUpgrades[vehicleId]) || {};
      return {
        engine: Math.min(5, Math.max(0, Number(u.engine) || 0)),
        tires: Math.min(5, Math.max(0, Number(u.tires) || 0)),
        suspension: Math.min(5, Math.max(0, Number(u.suspension) || 0)),
        fuel: Math.min(5, Math.max(0, Number(u.fuel) || 0)),
        nitro: Math.min(5, Math.max(0, Number(u.nitro) || 0)),
        brakes: Math.min(5, Math.max(0, Number(u.brakes) || 0))
      };
    }

    getUpgradeCost(vehicleId, partKey) {
      const upgrades = this.getVehicleUpgrades(vehicleId);
      const lv = upgrades[partKey] || 0;
      if (lv >= 5) return null;
      const v = Stickride.Data.getVehicle(vehicleId);
      const base = Math.max(150, Math.round(v.price * 0.25) + 150);
      return Math.round(base * (1 + lv * 0.65));
    }

    upgradeVehiclePart(vehicleId, partKey) {
      if (!this.isVehicleOwned(vehicleId)) return { ok: false, reason: "Purchase vehicle first." };
      if (!["engine", "tires", "suspension", "fuel", "nitro", "brakes"].includes(partKey)) {
        return { ok: false, reason: "Invalid upgrade." };
      }
      const upgrades = this.getVehicleUpgrades(vehicleId);
      if (upgrades[partKey] >= 5) return { ok: false, reason: "Already at max level." };
      const cost = this.getUpgradeCost(vehicleId, partKey);
      if (this.data.totalCoins < cost) return { ok: false, reason: `Need ${cost} coins.` };

      this.data.totalCoins -= cost;
      upgrades[partKey] += 1;
      this.data.vehicleUpgrades[vehicleId] = upgrades;
      this.save();
      return { ok: true, level: upgrades[partKey], cost };
    }

    getRiderAppearance() {
      return { ...this.data.riderAppearance };
    }

    isCosmeticOwned(category, itemId) {
      const list = this.data.ownedCosmetics && this.data.ownedCosmetics[category];
      return Array.isArray(list) && list.includes(itemId);
    }

    purchaseCosmetic(category, itemId) {
      const item = Stickride.Data.getCosmeticItem(category, itemId);
      if (!item || item.id !== itemId) return { ok: false, reason: "Invalid item." };
      if (this.isCosmeticOwned(category, itemId)) return { ok: false, reason: "Already owned." };
      if (this.data.totalCoins < item.price) return { ok: false, reason: `Need ${item.price} coins.` };

      this.data.totalCoins -= item.price;
      this.data.ownedCosmetics[category].push(itemId);
      this.data.riderAppearance[category] = itemId;
      this.save();
      return { ok: true, item };
    }

    selectCosmetic(category, itemId) {
      if (!this.isCosmeticOwned(category, itemId)) return false;
      this.data.riderAppearance[category] = itemId;
      this.save();
      return true;
    }

    unlockMap(mapId) {
      const map = Stickride.Data.getMap(mapId);
      if (!map || map.id !== mapId) return { ok: false, reason: "Invalid map." };
      if (this.isMapUnlocked(mapId)) return { ok: false, reason: "Already unlocked." };
      if (this.data.totalCoins < map.unlockCoins) {
        return { ok: false, reason: `Need ${map.unlockCoins} coins.` };
      }
      this.data.totalCoins -= map.unlockCoins;
      this.data.unlockedMaps.push(mapId);
      this.data.selectedMap = mapId;
      this.unlockAchievement("map_unlock");
      this.save();
      return { ok: true };
    }

    selectMap(mapId) {
      if (!this.isMapUnlocked(mapId)) return false;
      this.data.selectedMap = mapId;
      this.save();
      return true;
    }

    selectDifficulty(diffId) {
      if (!["easy", "normal", "hard"].includes(diffId)) return false;
      this.data.selectedDifficulty = diffId;
      this.save();
      return true;
    }

    unlockAchievement(achId) {
      if (this.data.achievements.includes(achId)) return false;
      this.data.achievements.push(achId);
      this.save();
      return true;
    }

    recordRunResult({ mapId, difficultyId, distance, rawCoins, landedFlip }) {
      const diff = Stickride.Data.getDifficulty(difficultyId);
      const distInt = Math.max(0, Math.floor(distance));
      // Coins from pickups + distance reward so players can reliably afford upgrades
      const distanceBonus = Math.floor(distInt * 0.25);
      const earnedCoins = Math.round((rawCoins + distanceBonus) * diff.multiplier);

      this.data.totalCoins += earnedCoins;

      const prevBest = this.data.bestDistance;
      const isNewRecord = distInt > prevBest;
      if (isNewRecord) {
        this.data.bestDistance = distInt;
      }

      const prevMapBest = this.data.bestDistanceByMap[mapId] || 0;
      if (distInt > prevMapBest) {
        this.data.bestDistanceByMap[mapId] = distInt;
      }

      const newlyUnlockedMaps = [];
      for (const map of Stickride.Data.MAPS) {
        if (
          map.autoUnlockFrom &&
          map.autoUnlockFrom.mapId === mapId &&
          distInt >= map.autoUnlockFrom.distance &&
          !this.isMapUnlocked(map.id)
        ) {
          this.data.unlockedMaps.push(map.id);
          newlyUnlockedMaps.push(map);
          this.unlockAchievement("map_unlock");
        }
      }

      const newAchievements = [];
      const checkAch = (cond, id) => {
        if (cond && this.unlockAchievement(id)) {
          newAchievements.push(id);
        }
      };
      checkAch(true, "first_ride");
      checkAch(distInt >= 250, "dist_250");
      checkAch(distInt >= 600, "dist_600");
      checkAch(distInt >= 1000, "dist_1000");
      checkAch(landedFlip, "flip_master");
      checkAch(difficultyId === "hard" && distInt >= 300, "hard_rider");

      this.save();

      return {
        earnedCoins,
        distanceBonus,
        multiplier: diff.multiplier,
        distance: distInt,
        isNewRecord,
        newlyUnlockedMaps,
        newAchievements
      };
    }

    updateSettings(partial) {
      this.data.settings = { ...this.data.settings, ...partial };
      this.save();
    }

    resetControllerMapping() {
      this.data.settings.controllerMapping = createDefaultControllerMapping();
      this.save();
      return this.data.settings.controllerMapping;
    }
  }

  Stickride.SaveSystem = SaveSystem;
  Stickride.createDefaultControllerMapping = createDefaultControllerMapping;
})(window);
