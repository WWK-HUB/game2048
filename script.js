const MODES = {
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
};

const CUSTOM_TILE_VALUES = [
  2, 4, 8, 16, 32, 64, 128, 256,
  512, 1024, 2048, 4096, 8192, 16384, 32768
];

const boardElement = document.getElementById("board");
const panelElement = document.querySelector(".panel");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("best-score");
const bestLabelElement = document.getElementById("best-label");
const modeStatusElement = document.getElementById("mode-status");
const modeToggleButton = document.getElementById("mode-toggle-btn");
const restartButton = document.getElementById("restart-btn");
const overlayRestartButton = document.getElementById("overlay-restart-btn");
const messageOverlay = document.getElementById("message-overlay");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");
const tileValueSelect = document.getElementById("tile-value-select");
const tileImageInput = document.getElementById("tile-image-input");
const imagePreviewElement = document.getElementById("image-preview");
const applyImageButton = document.getElementById("apply-image-btn");
const resetImageButton = document.getElementById("reset-image-btn");
const customizerStatusElement = document.getElementById("customizer-status");

const SWIPE_THRESHOLD = 30;
const ANIMATION_DURATION = 200;
const BEST_SCORE_STORAGE_PREFIX = "game2048-best-";
const TILE_BG_STORAGE_PREFIX = "game2048-tile-bg-";
const CROP_OUTPUT_SIZE = 512;
const scheduleFrame = typeof window.requestAnimationFrame === "function"
  ? window.requestAnimationFrame.bind(window)
  : (callback) => setTimeout(callback, 0);

let currentModeKey = "4";
let boardSize = MODES[currentModeKey].size;
let board = [];
let tiles = new Map();
let tileElements = new Map();
let tileLayerElement = null;
let nextTileId = 1;
let score = 0;
let gameOver = false;
let isAnimating = false;
let animationTimeoutId = null;
let animationRunId = 0;
let touchStartX = 0;
let touchStartY = 0;
let isTouchTracking = false;
let pendingCroppedImage = "";

const bestScores = {
  "4": loadBestScore("4"),
  "8": loadBestScore("8")
};

const customTileBackgrounds = loadCustomTileBackgrounds();

function getCurrentMode() {
  return MODES[currentModeKey];
}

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

function loadBestScore(modeKey) {
  const storage = getStorage();

  if (!storage) {
    return 0;
  }

  const rawValue = storage.getItem(`${BEST_SCORE_STORAGE_PREFIX}${modeKey}`);
  const parsedValue = Number(rawValue);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function saveBestScore(modeKey, value) {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    storage.setItem(`${BEST_SCORE_STORAGE_PREFIX}${modeKey}`, String(value));
  } catch (error) {
    // Ignore storage failures so the game can still run locally.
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
    if (storedImage) {
      backgrounds[value] = storedImage;
    }
  });

  return backgrounds;
}

function saveCustomTileBackground(tileValue, dataUrl) {
  const storage = getStorage();

  customTileBackgrounds[tileValue] = dataUrl;

  if (!storage) {
    return;
  }

  try {
    storage.setItem(`${TILE_BG_STORAGE_PREFIX}${tileValue}`, dataUrl);
  } catch (error) {
    // Ignore storage failures so the rest of the game can continue.
  }
}

function removeCustomTileBackground(tileValue) {
  const storage = getStorage();

  delete customTileBackgrounds[tileValue];

  if (!storage) {
    return;
  }

  try {
    storage.removeItem(`${TILE_BG_STORAGE_PREFIX}${tileValue}`);
  } catch (error) {
    // Ignore storage failures.
  }
}

function createEmptyBoard() {
  return Array.from({ length: boardSize }, () => Array(boardSize).fill(null));
}

function createTile(value, row, col) {
  return {
    id: nextTileId++,
    value,
    row,
    col,
    isNew: false,
    justMerged: false
  };
}

function populateTileValueOptions() {
  tileValueSelect.innerHTML = "";

  CUSTOM_TILE_VALUES.forEach((value) => {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = String(value);
    tileValueSelect.appendChild(option);
  });
}

function getSelectedTileValue() {
  return Number(tileValueSelect.value || CUSTOM_TILE_VALUES[0]);
}

function setPreviewImage(imageUrl) {
  imagePreviewElement.innerHTML = "";

  if (!imageUrl) {
    imagePreviewElement.classList.remove("has-image");
    const placeholder = document.createElement("div");
    placeholder.className = "image-preview-placeholder";
    placeholder.textContent = "尚未选择图片";
    imagePreviewElement.appendChild(placeholder);
    return;
  }

  imagePreviewElement.classList.add("has-image");
  const previewImage = document.createElement("img");
  previewImage.className = "image-preview-image";
  previewImage.src = imageUrl;
  previewImage.alt = "裁切预览";
  imagePreviewElement.appendChild(previewImage);
}

function updateCustomizerUI() {
  const selectedValue = getSelectedTileValue();
  const savedImage = customTileBackgrounds[selectedValue] || "";
  const previewImage = pendingCroppedImage || savedImage;

  setPreviewImage(previewImage);
  applyImageButton.disabled = !pendingCroppedImage;

  if (pendingCroppedImage) {
    customizerStatusElement.textContent = `${selectedValue} 号数字块已准备新背景，点击“应用背景”即可生效。`;
  } else if (savedImage) {
    customizerStatusElement.textContent = `${selectedValue} 号数字块当前已设置自定义背景。`;
  } else {
    customizerStatusElement.textContent = `${selectedValue} 号数字块当前使用默认背景。`;
  }
}

function updateModeUI() {
  const mode = getCurrentMode();

  boardSize = mode.size;
  panelElement.dataset.mode = currentModeKey;
  boardElement.dataset.size = String(boardSize);
  boardElement.style.setProperty("--board-size", String(boardSize));
  boardElement.setAttribute("aria-label", `${mode.label} 棋盘`);
  modeStatusElement.textContent = `当前模式：${mode.label}`;
  modeToggleButton.textContent = `当前地图：${mode.shortLabel}（点击切换）`;
  bestLabelElement.textContent = `${mode.shortLabel} 最高分`;
  bestScoreElement.textContent = String(bestScores[currentModeKey] || 0);
}

function buildBoardScaffold() {
  boardElement.innerHTML = "";
  tileElements = new Map();

  const background = document.createElement("div");
  background.className = "board-background";

  for (let i = 0; i < boardSize * boardSize; i += 1) {
    const cell = document.createElement("div");
    cell.className = "board-cell";
    background.appendChild(cell);
  }

  tileLayerElement = document.createElement("div");
  tileLayerElement.className = "tile-layer";

  boardElement.appendChild(background);
  boardElement.appendChild(tileLayerElement);
}

function updateScoreUI() {
  scoreElement.textContent = String(score);
  bestScoreElement.textContent = String(bestScores[currentModeKey] || 0);
}

function updateBestScore() {
  if (score > (bestScores[currentModeKey] || 0)) {
    bestScores[currentModeKey] = score;
    saveBestScore(currentModeKey, score);
  }

  updateScoreUI();
}

function clearAnimationTimer() {
  animationRunId += 1;

  if (animationTimeoutId !== null) {
    clearTimeout(animationTimeoutId);
    animationTimeoutId = null;
  }

  isAnimating = false;
}

function getEmptyCells(boardState = board) {
  const emptyCells = [];

  for (let row = 0; row < boardSize; row += 1) {
    for (let col = 0; col < boardSize; col += 1) {
      if (boardState[row][col] === null) {
        emptyCells.push({ row, col });
      }
    }
  }

  return emptyCells;
}

function addRandomTileToState(boardState, tileState) {
  const emptyCells = getEmptyCells(boardState);

  if (emptyCells.length === 0) {
    return null;
  }

  const { row, col } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  const tile = createTile(Math.random() < 0.9 ? 2 : 4, row, col);
  tile.isNew = true;
  boardState[row][col] = tile.id;
  tileState.set(tile.id, tile);
  return tile;
}

function startGame() {
  clearAnimationTimer();
  updateModeUI();
  buildBoardScaffold();

  board = createEmptyBoard();
  tiles = new Map();
  nextTileId = 1;
  score = 0;
  gameOver = false;
  hideMessage();

  addRandomTileToState(board, tiles);
  addRandomTileToState(board, tiles);
  updateScoreUI();
  syncTileLayer({ playEffects: false });
}

function getBoardMetrics() {
  const boardStyles = window.getComputedStyle(boardElement);
  const backgroundStyles = window.getComputedStyle(boardElement.firstElementChild);
  const padding = parseFloat(boardStyles.paddingLeft) || 0;
  const gap = parseFloat(backgroundStyles.columnGap || backgroundStyles.gap) || 0;
  const innerWidth = boardElement.clientWidth - padding * 2;
  const tileSize = (innerWidth - gap * (boardSize - 1)) / boardSize;

  return { padding, gap, tileSize };
}

function getTileCoordinates(row, col, metrics) {
  return {
    x: metrics.padding + col * (metrics.tileSize + metrics.gap),
    y: metrics.padding + row * (metrics.tileSize + metrics.gap)
  };
}

function applyTilePosition(tileElement, row, col, metrics) {
  const { x, y } = getTileCoordinates(row, col, metrics);
  tileElement.style.width = `${metrics.tileSize}px`;
  tileElement.style.height = `${metrics.tileSize}px`;
  tileElement.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

function getTileClassName(value) {
  return value <= 2048 ? `tile-${value}` : "tile-super";
}

function applyCustomTileBackground(tileElement, value) {
  const innerElement = tileElement.firstElementChild;

  if (!innerElement) {
    return;
  }

  const customImage = customTileBackgrounds[value];

  if (customImage) {
    innerElement.classList.add("has-custom-bg");
    innerElement.style.setProperty("--tile-bg-image", `url("${customImage}")`);
  } else {
    innerElement.classList.remove("has-custom-bg");
    innerElement.style.removeProperty("--tile-bg-image");
  }
}

function createTileElement(tile) {
  const tileElement = document.createElement("div");
  const innerElement = document.createElement("div");
  const mediaElement = document.createElement("div");
  const shadeElement = document.createElement("div");
  const valueElement = document.createElement("span");

  tileElement.className = "tile tile-static";
  innerElement.className = `tile-inner ${getTileClassName(tile.value)}`;
  mediaElement.className = "tile-media";
  shadeElement.className = "tile-shade";
  valueElement.className = "tile-value";
  valueElement.textContent = String(tile.value);

  innerElement.appendChild(mediaElement);
  innerElement.appendChild(shadeElement);
  innerElement.appendChild(valueElement);
  tileElement.appendChild(innerElement);
  tileLayerElement.appendChild(tileElement);
  tileElements.set(tile.id, tileElement);
  applyCustomTileBackground(tileElement, tile.value);

  return tileElement;
}

function updateTileElement(tileElement, tile, metrics, options) {
  const { playEffects } = options;
  const innerElement = tileElement.firstElementChild;
  const valueElement = innerElement && innerElement.children.length > 0
    ? innerElement.children[innerElement.children.length - 1]
    : null;

  tileElement.className = "tile tile-static";
  tileElement.classList.remove("tile-fading");

  if (playEffects && tile.isNew) {
    tileElement.classList.add("tile-new");
  }
  if (playEffects && tile.justMerged) {
    tileElement.classList.add("tile-merged");
  }

  if (innerElement) {
    innerElement.className = `tile-inner ${getTileClassName(tile.value)}`;
    if (valueElement) {
      valueElement.textContent = String(tile.value);
    }
  }

  applyCustomTileBackground(tileElement, tile.value);
  applyTilePosition(tileElement, tile.row, tile.col, metrics);
}

function syncTileLayer(options = { playEffects: true }) {
  if (!tileLayerElement) {
    return;
  }

  const metrics = getBoardMetrics();
  const activeIds = new Set(tiles.keys());

  Array.from(tileElements.entries()).forEach(([tileId, tileElement]) => {
    if (!activeIds.has(tileId)) {
      if (typeof tileElement.remove === "function") {
        tileElement.remove();
      } else if (tileElement.parentNode) {
        const parent = tileElement.parentNode;
        parent.children = parent.children.filter((child) => child !== tileElement);
      }
      tileElements.delete(tileId);
    }
  });

  Array.from(tiles.values())
    .sort((first, second) => (first.row - second.row) || (first.col - second.col))
    .forEach((tile) => {
      const tileElement = tileElements.get(tile.id) || createTileElement(tile);
      updateTileElement(tileElement, tile, metrics, options);
      tile.isNew = false;
      tile.justMerged = false;
    });

  updateScoreUI();
}

function getLineCoordinates(direction, lineIndex) {
  const coordinates = [];

  for (let offset = 0; offset < boardSize; offset += 1) {
    if (direction === "left") {
      coordinates.push({ row: lineIndex, col: offset });
    } else if (direction === "right") {
      coordinates.push({ row: lineIndex, col: boardSize - 1 - offset });
    } else if (direction === "up") {
      coordinates.push({ row: offset, col: lineIndex });
    } else if (direction === "down") {
      coordinates.push({ row: boardSize - 1 - offset, col: lineIndex });
    }
  }

  return coordinates;
}

function calculateMove(direction) {
  const nextBoard = createEmptyBoard();
  const nextTiles = new Map();
  const movingTiles = [];
  let moved = false;
  let gainedScore = 0;

  for (let lineIndex = 0; lineIndex < boardSize; lineIndex += 1) {
    const coordinates = getLineCoordinates(direction, lineIndex);
    const sourceTiles = coordinates
      .map(({ row, col }) => board[row][col])
      .filter((tileId) => tileId !== null)
      .map((tileId) => tiles.get(tileId));

    const entries = [];

    sourceTiles.forEach((tile) => {
      const lastEntry = entries[entries.length - 1];

      if (lastEntry && !lastEntry.merged && lastEntry.value === tile.value) {
        lastEntry.sourceTiles.push(tile);
        lastEntry.value *= 2;
        lastEntry.merged = true;
        gainedScore += lastEntry.value;
        moved = true;
      } else {
        entries.push({
          value: tile.value,
          merged: false,
          sourceTiles: [tile]
        });
      }
    });

    entries.forEach((entry, targetIndex) => {
      const target = coordinates[targetIndex];

      if (entry.sourceTiles.length === 1) {
        const sourceTile = entry.sourceTiles[0];
        const updatedTile = {
          ...sourceTile,
          row: target.row,
          col: target.col,
          isNew: false,
          justMerged: false
        };

        if (sourceTile.row !== target.row || sourceTile.col !== target.col) {
          moved = true;
        }

        nextBoard[target.row][target.col] = updatedTile.id;
        nextTiles.set(updatedTile.id, updatedTile);
      } else {
        const mergedTile = createTile(entry.value, target.row, target.col);
        mergedTile.justMerged = true;
        nextBoard[target.row][target.col] = mergedTile.id;
        nextTiles.set(mergedTile.id, mergedTile);
      }

      entry.sourceTiles.forEach((sourceTile) => {
        movingTiles.push({
          sourceId: sourceTile.id,
          fromRow: sourceTile.row,
          fromCol: sourceTile.col,
          toRow: target.row,
          toCol: target.col,
          removeAfter: entry.sourceTiles.length > 1
        });
      });
    });
  }

  return { moved, gainedScore, nextBoard, nextTiles, movingTiles };
}

function animateMove(movePlan) {
  const metrics = getBoardMetrics();
  const runId = animationRunId + 1;

  clearAnimationTimer();
  animationRunId = runId;
  isAnimating = true;

  movePlan.movingTiles.forEach((move) => {
    const sourceTile = tiles.get(move.sourceId);
    const tileElement = tileElements.get(move.sourceId) || createTileElement(sourceTile);

    tileElement.className = "tile";
    tileElement.classList.remove("tile-fading");
    applyTilePosition(tileElement, move.fromRow, move.fromCol, metrics);
  });

  scheduleFrame(() => {
    scheduleFrame(() => {
      if (animationRunId !== runId) {
        return;
      }

      movePlan.movingTiles.forEach((move) => {
        const tileElement = tileElements.get(move.sourceId);
        if (!tileElement) {
          return;
        }

        applyTilePosition(tileElement, move.toRow, move.toCol, metrics);
        if (move.removeAfter) {
          tileElement.classList.add("tile-fading");
        }
      });
    });
  });

  animationTimeoutId = setTimeout(() => {
    if (animationRunId !== runId) {
      return;
    }

    animationTimeoutId = null;
    isAnimating = false;
    finalizeMove(movePlan);
  }, ANIMATION_DURATION);
}

function finalizeMove(movePlan) {
  board = movePlan.nextBoard;
  tiles = movePlan.nextTiles;
  addRandomTileToState(board, tiles);
  syncTileLayer({ playEffects: true });

  if (!canMove()) {
    gameOver = true;
    showMessage("游戏结束", `游戏结束，本局得分：${score}`);
  }
}

function canMove(boardState = board, tileState = tiles) {
  if (getEmptyCells(boardState).length > 0) {
    return true;
  }

  for (let row = 0; row < boardSize; row += 1) {
    for (let col = 0; col < boardSize; col += 1) {
      const currentTile = tileState.get(boardState[row][col]);
      const rightTile = col < boardSize - 1 ? tileState.get(boardState[row][col + 1]) : null;
      const downTile = row < boardSize - 1 ? tileState.get(boardState[row + 1][col]) : null;

      if (
        (rightTile && currentTile.value === rightTile.value) ||
        (downTile && currentTile.value === downTile.value)
      ) {
        return true;
      }
    }
  }

  return false;
}

function showMessage(title, text) {
  messageTitle.textContent = title;
  messageText.textContent = text;
  messageOverlay.classList.remove("hidden");
}

function hideMessage() {
  messageOverlay.classList.add("hidden");
}

function handleMove(direction) {
  if (
    gameOver ||
    isAnimating ||
    !["left", "right", "up", "down"].includes(direction)
  ) {
    return;
  }

  const movePlan = calculateMove(direction);

  if (!movePlan.moved) {
    if (!canMove()) {
      gameOver = true;
      showMessage("游戏结束", `游戏结束，本局得分：${score}`);
    }
    return;
  }

  score += movePlan.gainedScore;
  updateBestScore();
  animateMove(movePlan);
}

function canAcceptMoveInput() {
  return !gameOver && !isAnimating && messageOverlay.classList.contains("hidden");
}

function toggleMode() {
  currentModeKey = currentModeKey === "4" ? "8" : "4";
  startGame();
}

function getSwipeDirection(deltaX, deltaY) {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (Math.max(absX, absY) < SWIPE_THRESHOLD) {
    return null;
  }

  if (absX > absY) {
    return deltaX > 0 ? "right" : "left";
  }

  return deltaY > 0 ? "down" : "up";
}

function resetTouchTracking() {
  isTouchTracking = false;
  touchStartX = 0;
  touchStartY = 0;
}

function cropImageToSquare(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const cropSize = Math.min(image.width, image.height);
      const offsetX = (image.width - cropSize) / 2;
      const offsetY = (image.height - cropSize) / 2;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      canvas.width = CROP_OUTPUT_SIZE;
      canvas.height = CROP_OUTPUT_SIZE;

      if (!context) {
        reject(new Error("无法创建图片裁切画布"));
        return;
      }

      context.drawImage(
        image,
        offsetX,
        offsetY,
        cropSize,
        cropSize,
        0,
        0,
        CROP_OUTPUT_SIZE,
        CROP_OUTPUT_SIZE
      );

      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };

    image.onerror = () => {
      reject(new Error("图片读取失败"));
    };

    image.src = dataUrl;
  });
}

function handleImageSelection(file) {
  if (!file) {
    return;
  }

  const reader = new FileReader();

  reader.onload = async () => {
    try {
      pendingCroppedImage = await cropImageToSquare(String(reader.result));
      updateCustomizerUI();
    } catch (error) {
      pendingCroppedImage = "";
      updateCustomizerUI();
      showMessage("处理失败", "图片裁切失败，请换一张图片再试试。");
    }
  };

  reader.onerror = () => {
    pendingCroppedImage = "";
    updateCustomizerUI();
    showMessage("读取失败", "图片读取失败，请重新选择。");
  };

  reader.readAsDataURL(file);
}

function applyCustomImage() {
  if (!pendingCroppedImage) {
    return;
  }

  const selectedValue = getSelectedTileValue();
  saveCustomTileBackground(selectedValue, pendingCroppedImage);
  pendingCroppedImage = "";
  tileImageInput.value = "";
  updateCustomizerUI();
  syncTileLayer({ playEffects: false });
}

function resetCustomImage() {
  const selectedValue = getSelectedTileValue();
  pendingCroppedImage = "";
  tileImageInput.value = "";
  removeCustomTileBackground(selectedValue);
  updateCustomizerUI();
  syncTileLayer({ playEffects: false });
}

document.addEventListener("keydown", (event) => {
  const keyMap = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down"
  };

  const direction = keyMap[event.key];

  if (!direction) {
    return;
  }

  event.preventDefault();

  if (canAcceptMoveInput()) {
    handleMove(direction);
  }
});

boardElement.addEventListener("touchstart", (event) => {
  if (!canAcceptMoveInput() || event.touches.length !== 1) {
    resetTouchTracking();
    return;
  }

  const touch = event.touches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  isTouchTracking = true;
}, { passive: true });

boardElement.addEventListener("touchmove", (event) => {
  if (isTouchTracking) {
    event.preventDefault();
  }
}, { passive: false });

boardElement.addEventListener("touchend", (event) => {
  if (!isTouchTracking || event.changedTouches.length === 0) {
    resetTouchTracking();
    return;
  }

  const touch = event.changedTouches[0];
  const direction = getSwipeDirection(
    touch.clientX - touchStartX,
    touch.clientY - touchStartY
  );

  resetTouchTracking();

  if (direction) {
    handleMove(direction);
  }
}, { passive: true });

boardElement.addEventListener("touchcancel", resetTouchTracking);

modeToggleButton.addEventListener("click", toggleMode);
restartButton.addEventListener("click", startGame);
overlayRestartButton.addEventListener("click", startGame);

tileValueSelect.addEventListener("change", () => {
  pendingCroppedImage = "";
  tileImageInput.value = "";
  updateCustomizerUI();
});

tileImageInput.addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  handleImageSelection(file);
});

applyImageButton.addEventListener("click", applyCustomImage);
resetImageButton.addEventListener("click", resetCustomImage);

window.addEventListener("resize", () => {
  if (!isAnimating) {
    syncTileLayer({ playEffects: false });
  }
});

populateTileValueOptions();
updateCustomizerUI();
updateModeUI();
startGame();
