(() => {
  const shared = window.Game2048Shared;

  if (!shared) {
    return;
  }

  const {
    MODES,
    loadBestScore,
    saveBestScore,
    loadCustomTileBackgrounds,
    isSafeImageDataUrl
  } = shared;

  const bodyElement = document.body;
  const panelElement = document.querySelector(".panel-game");
  const boardElement = document.getElementById("board");
  const scoreCardElement = document.getElementById("score-card");
  const scoreElement = document.getElementById("score");
  const bestScoreCardElement = document.getElementById("best-score-card");
  const bestScoreElement = document.getElementById("best-score");
  const bestLabelElement = document.getElementById("best-label");
  const modeStatusElement = document.getElementById("mode-status");
  const modeToggleButton = document.getElementById("mode-toggle-btn");
  const screenLockButton = document.getElementById("screen-lock-btn");
  const screenLockStatusElement = document.getElementById("screen-lock-status");
  const restartButton = document.getElementById("restart-btn");
  const overlayRestartButton = document.getElementById("overlay-restart-btn");
  const messageOverlay = document.getElementById("message-overlay");
  const messageTitle = document.getElementById("message-title");
  const messageText = document.getElementById("message-text");
  const catEyeElements = Array.from(document.querySelectorAll(".cat-eye"));

  if (
    !bodyElement ||
    !panelElement ||
    !boardElement ||
    !scoreCardElement ||
    !scoreElement ||
    !bestScoreCardElement ||
    !bestScoreElement ||
    !bestLabelElement ||
    !modeStatusElement ||
    !modeToggleButton ||
    !screenLockButton ||
    !screenLockStatusElement ||
    !restartButton ||
    !overlayRestartButton ||
    !messageOverlay ||
    !messageTitle ||
    !messageText
  ) {
    return;
  }

  const SWIPE_THRESHOLD = 30;
  const ANIMATION_DURATION = 180;
  const scheduleFrame = typeof window.requestAnimationFrame === "function"
    ? window.requestAnimationFrame.bind(window)
    : (callback) => setTimeout(callback, 0);

  let currentModeKey = "4";
  let boardSize = MODES[currentModeKey].size;
  let board = [];
  let tiles = new Map();
  let tileElements = new Map();
  let tileLayerElement = null;
  let boardCellElements = [];
  let nextTileId = 0;
  let score = 0;
  let gameOver = false;
  let isAnimating = false;
  let animationTimeoutId = null;
  let animationRunId = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let isTouchTracking = false;
  let screenLocked = false;
  let catBlinkTimerId = null;
  let bestScores = {
    "4": loadBestScore("4"),
    "8": loadBestScore("8")
  };
  let customTileBackgrounds = loadCustomTileBackgrounds();

  function refreshStoredData() {
    bestScores = {
      "4": loadBestScore("4"),
      "8": loadBestScore("8")
    };
    customTileBackgrounds = loadCustomTileBackgrounds();
    updateScoreUI();

    if (!isAnimating) {
      syncTileLayer({ playEffects: false });
    }
  }

  function getCurrentMode() {
    return MODES[currentModeKey];
  }

  function createEmptyBoard() {
    return Array.from({ length: boardSize }, () => Array(boardSize).fill(null));
  }

  function createTile(value, row, col) {
    nextTileId += 1;

    return {
      id: nextTileId,
      value,
      row,
      col,
      isNew: false,
      justMerged: false
    };
  }

  function pulseCard(cardElement) {
    if (!cardElement) {
      return;
    }

    cardElement.classList.remove("is-bumping");
    void cardElement.offsetWidth;
    cardElement.classList.add("is-bumping");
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
    boardCellElements = [];

    const background = document.createElement("div");
    background.className = "board-background";

    for (let index = 0; index < boardSize * boardSize; index += 1) {
      const cell = document.createElement("div");
      cell.className = "board-cell";
      background.appendChild(cell);
      boardCellElements.push(cell);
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
    const previousBestScore = bestScores[currentModeKey] || 0;

    if (score > previousBestScore) {
      bestScores[currentModeKey] = score;
      saveBestScore(currentModeKey, score);
      pulseCard(bestScoreCardElement);
    }

    pulseCard(scoreCardElement);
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

    const target = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    const tile = createTile(Math.random() < 0.9 ? 2 : 4, target.row, target.col);
    tile.isNew = true;
    boardState[target.row][target.col] = tile.id;
    tileState.set(tile.id, tile);
    return tile;
  }

  function startGame() {
    clearAnimationTimer();
    refreshStoredData();
    updateModeUI();
    buildBoardScaffold();

    board = createEmptyBoard();
    tiles = new Map();
    nextTileId = 0;
    score = 0;
    gameOver = false;
    hideMessage();

    addRandomTileToState(board, tiles);
    addRandomTileToState(board, tiles);
    updateScoreUI();
    syncTileLayer({ playEffects: false });
  }

  function roundLayoutValue(value) {
    return Math.round(value * 1000) / 1000;
  }

  function getFallbackBoardMetrics() {
    const boardStyles = window.getComputedStyle(boardElement);
    const backgroundStyles = boardElement.firstElementChild
      ? window.getComputedStyle(boardElement.firstElementChild)
      : null;
    const padding = parseFloat(boardStyles.paddingLeft) || 0;
    const gap = parseFloat(backgroundStyles?.columnGap || backgroundStyles?.gap || "0");
    const innerWidth = boardElement.clientWidth - padding * 2;
    const tileSize = (innerWidth - gap * (boardSize - 1)) / boardSize;

    return {
      cellMetrics: Array.from({ length: boardSize * boardSize }, (_, index) => {
        const row = Math.floor(index / boardSize);
        const col = index % boardSize;

        return {
          x: roundLayoutValue(padding + col * (tileSize + gap)),
          y: roundLayoutValue(padding + row * (tileSize + gap)),
          width: roundLayoutValue(tileSize),
          height: roundLayoutValue(tileSize)
        };
      })
    };
  }

  function getBoardMetrics() {
    if (boardCellElements.length !== boardSize * boardSize) {
      return getFallbackBoardMetrics();
    }

    const boardRect = boardElement.getBoundingClientRect();

    if (boardRect.width === 0 || boardRect.height === 0) {
      return getFallbackBoardMetrics();
    }

    return {
      cellMetrics: boardCellElements.map((cellElement) => {
        const cellRect = cellElement.getBoundingClientRect();

        return {
          x: roundLayoutValue(cellRect.left - boardRect.left),
          y: roundLayoutValue(cellRect.top - boardRect.top),
          width: roundLayoutValue(cellRect.width),
          height: roundLayoutValue(cellRect.height)
        };
      })
    };
  }

  function getCellMetric(row, col, metrics) {
    return metrics.cellMetrics[row * boardSize + col] || null;
  }

  function applyTilePosition(tileElement, row, col, metrics) {
    const cellMetric = getCellMetric(row, col, metrics);

    if (!cellMetric) {
      return;
    }

    tileElement.style.width = `${cellMetric.width}px`;
    tileElement.style.height = `${cellMetric.height}px`;
    tileElement.style.transform = `translate3d(${cellMetric.x}px, ${cellMetric.y}px, 0)`;
  }

  function getTileClassName(value) {
    return value <= 2048 ? `tile-${value}` : "tile-super";
  }

  function applyCustomTileBackground(tileElement, value) {
    const innerElement = tileElement.firstElementChild;
    const mediaElement = innerElement?.querySelector(".tile-media");

    if (!innerElement || !mediaElement) {
      return;
    }

    const customImage = customTileBackgrounds[value];

    if (customImage && isSafeImageDataUrl(customImage)) {
      innerElement.classList.add("has-custom-bg");
      mediaElement.style.backgroundImage = `url("${customImage}")`;
    } else {
      innerElement.classList.remove("has-custom-bg");
      mediaElement.style.backgroundImage = "none";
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
    const innerElement = tileElement.firstElementChild;
    const valueElement = innerElement?.querySelector(".tile-value");

    tileElement.className = "tile tile-static";
    tileElement.classList.remove("tile-fading");

    if (options.playEffects && tile.isNew) {
      tileElement.classList.add("tile-new");
    }

    if (options.playEffects && tile.justMerged) {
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
        tileElement.remove();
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
      showMessage("游戏结束", `本局得分：${score}，点击按钮重新开始。`);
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
          currentTile &&
          ((rightTile && currentTile.value === rightTile.value) ||
            (downTile && currentTile.value === downTile.value))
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
    messageOverlay.setAttribute("aria-hidden", "false");
  }

  function hideMessage() {
    messageOverlay.classList.add("hidden");
    messageOverlay.setAttribute("aria-hidden", "true");
  }

  function updateScreenLockUI() {
    screenLockButton.textContent = screenLocked ? "屏幕锁定：开" : "屏幕锁定：关";
    screenLockButton.setAttribute("aria-pressed", screenLocked ? "true" : "false");
    screenLockStatusElement.textContent = screenLocked
      ? "已开启全屏滑动控制，当前在页面任意位置滑动都会优先控制游戏"
      : "当前仅棋盘区域支持滑动控制";
    bodyElement.classList.toggle("screen-locked", screenLocked);
  }

  function setScreenLockState(nextValue) {
    screenLocked = Boolean(nextValue);
    resetTouchTracking();
    updateScreenLockUI();
  }

  function toggleScreenLock() {
    setScreenLockState(!screenLocked);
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
        showMessage("游戏结束", `本局得分：${score}，点击按钮重新开始。`);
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

  function beginTouchTracking(event) {
    if (!canAcceptMoveInput() || event.touches.length !== 1) {
      resetTouchTracking();
      return false;
    }

    const touch = event.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    isTouchTracking = true;
    return true;
  }

  function finishTouchTracking(event) {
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
  }

  function resetTouchTracking() {
    isTouchTracking = false;
    touchStartX = 0;
    touchStartY = 0;
  }

  function blinkCatEyes() {
    if (catEyeElements.length === 0) {
      return;
    }

    catEyeElements.forEach((eyeElement) => eyeElement.classList.add("is-blinking"));

    window.setTimeout(() => {
      catEyeElements.forEach((eyeElement) => eyeElement.classList.remove("is-blinking"));
    }, 180);
  }

  function scheduleNextCatBlink() {
    if (catBlinkTimerId !== null) {
      clearTimeout(catBlinkTimerId);
    }

    catBlinkTimerId = window.setTimeout(() => {
      blinkCatEyes();
      scheduleNextCatBlink();
    }, 2400 + Math.random() * 2600);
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
    if (screenLocked) {
      return;
    }

    beginTouchTracking(event);
  }, { passive: true });

  boardElement.addEventListener("touchmove", (event) => {
    if (screenLocked) {
      return;
    }

    if (isTouchTracking && event.cancelable) {
      event.preventDefault();
    }
  }, { passive: false });

  boardElement.addEventListener("touchend", (event) => {
    if (screenLocked) {
      return;
    }

    finishTouchTracking(event);
  }, { passive: true });

  boardElement.addEventListener("touchcancel", resetTouchTracking);
  modeToggleButton.addEventListener("click", toggleMode);
  screenLockButton.addEventListener("click", toggleScreenLock);
  restartButton.addEventListener("click", startGame);
  overlayRestartButton.addEventListener("click", startGame);

  document.addEventListener("touchstart", (event) => {
    if (!screenLocked) {
      return;
    }

    beginTouchTracking(event);
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", (event) => {
    if (!screenLocked) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }
  }, { passive: false, capture: true });

  document.addEventListener("touchend", (event) => {
    if (!screenLocked) {
      return;
    }

    finishTouchTracking(event);
  }, { passive: true, capture: true });

  document.addEventListener("touchcancel", () => {
    if (screenLocked) {
      resetTouchTracking();
    }
  }, { passive: true, capture: true });

  window.addEventListener("resize", () => {
    if (!isAnimating) {
      syncTileLayer({ playEffects: false });
    }
  });

  if (typeof window.ResizeObserver === "function") {
    const boardResizeObserver = new window.ResizeObserver(() => {
      if (!isAnimating) {
        syncTileLayer({ playEffects: false });
      }
    });

    boardResizeObserver.observe(boardElement);
  }

  window.addEventListener("pageshow", () => {
    refreshStoredData();
  });

  updateScreenLockUI();
  updateModeUI();
  startGame();
  scheduleNextCatBlink();
})();
