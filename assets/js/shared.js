(() => {
  const MODES = Object.freeze({
    "4": {
      size: 4,
      label: "4×4 标准模式",
      shortLabel: "4×4"
    },
    "8": {
      size: 8,
      label: "8×8 挑战模式",
      shortLabel: "8×8"
    }
  });

  const CUSTOM_TILE_VALUES = Object.freeze([
    2, 4, 8, 16, 32, 64, 128, 256,
    512, 1024, 2048, 4096, 8192, 16384, 32768
  ]);

  const BEST_SCORE_STORAGE_PREFIX = "game2048-best-";
  const TILE_BG_STORAGE_PREFIX = "game2048-tile-bg-";
  const ALLOWED_IMAGE_TYPES = Object.freeze([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif"
  ]);
  const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
  const SAFE_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

  function getStorage() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage;
      }
    } catch (error) {
      return null;
    }

    return null;
  }

  function normalizeBestScore(value) {
    const parsedValue = Number(value);
    return Number.isFinite(parsedValue) && parsedValue > 0 ? Math.floor(parsedValue) : 0;
  }

  function isSafeImageDataUrl(dataUrl) {
    if (typeof dataUrl !== "string") {
      return false;
    }

    const trimmed = dataUrl.trim();
    return trimmed.length > 0
      && trimmed.length <= 4_500_000
      && SAFE_DATA_URL_PATTERN.test(trimmed);
  }

  function loadBestScore(modeKey) {
    const storage = getStorage();

    if (!storage) {
      return 0;
    }

    return normalizeBestScore(storage.getItem(`${BEST_SCORE_STORAGE_PREFIX}${modeKey}`));
  }

  function saveBestScore(modeKey, value) {
    const storage = getStorage();

    if (!storage) {
      return;
    }

    try {
      storage.setItem(
        `${BEST_SCORE_STORAGE_PREFIX}${modeKey}`,
        String(normalizeBestScore(value))
      );
    } catch (error) {
      // Ignore storage failures so the game can still run.
    }
  }

  function loadCustomTileBackgrounds() {
    const storage = getStorage();
    const backgrounds = {};

    if (!storage) {
      return backgrounds;
    }

    CUSTOM_TILE_VALUES.forEach((value) => {
      const storedImage = storage.getItem(`${TILE_BG_STORAGE_PREFIX}${value}`);

      if (isSafeImageDataUrl(storedImage)) {
        backgrounds[value] = storedImage.trim();
      } else if (storedImage) {
        try {
          storage.removeItem(`${TILE_BG_STORAGE_PREFIX}${value}`);
        } catch (error) {
          // Ignore cleanup failures.
        }
      }
    });

    return backgrounds;
  }

  function saveCustomTileBackground(tileValue, dataUrl) {
    const storage = getStorage();

    if (!storage || !isSafeImageDataUrl(dataUrl)) {
      return false;
    }

    try {
      storage.setItem(`${TILE_BG_STORAGE_PREFIX}${tileValue}`, dataUrl.trim());
      return true;
    } catch (error) {
      return false;
    }
  }

  function removeCustomTileBackground(tileValue) {
    const storage = getStorage();

    if (!storage) {
      return;
    }

    try {
      storage.removeItem(`${TILE_BG_STORAGE_PREFIX}${tileValue}`);
    } catch (error) {
      // Ignore storage failures.
    }
  }

  function clearAllCustomTileBackgrounds() {
    const storage = getStorage();

    if (!storage) {
      return;
    }

    try {
      CUSTOM_TILE_VALUES.forEach((value) => {
        storage.removeItem(`${TILE_BG_STORAGE_PREFIX}${value}`);
      });
    } catch (error) {
      // Ignore storage failures.
    }
  }

  window.Game2048Shared = Object.freeze({
    MODES,
    CUSTOM_TILE_VALUES,
    ALLOWED_IMAGE_TYPES,
    MAX_UPLOAD_SIZE_BYTES,
    loadBestScore,
    saveBestScore,
    loadCustomTileBackgrounds,
    saveCustomTileBackground,
    removeCustomTileBackground,
    clearAllCustomTileBackgrounds,
    isSafeImageDataUrl
  });
})();
