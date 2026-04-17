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
  const modeToggleButton = document.getElementById("mode-toggle-btn");
  const gameModeToggleButton = document.getElementById("game-mode-toggle-btn");
  const gameModeLabelElement = document.getElementById("game-mode-label");
  const screenLockButton = document.getElementById("screen-lock-btn");
  const cheatToggleButton = document.getElementById("cheat-toggle-btn");
  const restartButton = document.getElementById("restart-btn");
  const overlayRestartButton = document.getElementById("overlay-restart-btn");
  const messageOverlay = document.getElementById("message-overlay");
  const messageTitle = document.getElementById("message-title");
  const messageText = document.getElementById("message-text");
  const cheatPasswordModal = document.getElementById("cheat-password-modal");
  const cheatPasswordInput = document.getElementById("cheat-password-input");
  const cheatPasswordFeedbackElement = document.getElementById("cheat-password-feedback");
  const cheatPasswordCancelButton = document.getElementById("cheat-password-cancel-btn");
  const cheatPasswordConfirmButton = document.getElementById("cheat-password-confirm-btn");
  const cheatEditorModal = document.getElementById("cheat-editor-modal");
  const cheatEditorDescriptionElement = document.getElementById("cheat-editor-description");
  const cheatValueGridElement = document.getElementById("cheat-value-grid");
  const cheatEditorCancelButton = document.getElementById("cheat-editor-cancel-btn");
  const cheatRunHintElement = document.getElementById("cheat-run-hint");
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
    !modeToggleButton ||
    !gameModeToggleButton ||
    !gameModeLabelElement ||
    !screenLockButton ||
    !cheatToggleButton ||
    !restartButton ||
    !overlayRestartButton ||
    !messageOverlay ||
    !messageTitle ||
    !messageText ||
    !cheatPasswordModal ||
    !cheatPasswordInput ||
    !cheatPasswordFeedbackElement ||
    !cheatPasswordCancelButton ||
    !cheatPasswordConfirmButton ||
    !cheatEditorModal ||
    !cheatEditorDescriptionElement ||
    !cheatValueGridElement ||
    !cheatEditorCancelButton ||
    !cheatRunHintElement
  ) {
    return;
  }

  const SWIPE_THRESHOLD = 30;
  const ANIMATION_DURATION = 180;
  const scheduleFrame = typeof window.requestAnimationFrame === "function"
    ? window.requestAnimationFrame.bind(window)
    : (callback) => setTimeout(callback, 0);
  const GAME_MODES = Object.freeze({
    classic: {
      key: "classic",
      label: "普通模式"
    },
    chaos: {
      key: "chaos",
      label: "混沌模式"
    }
  });
  const CHAOS_SPAWN_TABLE = Object.freeze([
    { value: 2, weight: 8 },
    { value: 4, weight: 7 },
    { value: 8, weight: 6 },
    { value: 16, weight: 5 },
    { value: 32, weight: 4 },
    { value: 64, weight: 4 },
    { value: 128, weight: 3 },
    { value: 256, weight: 3 }
  ]);
  const CHEAT_PASSWORD = "3166";
  const CHEAT_VALUE_OPTIONS = Object.freeze([
    2,
    4,
    8,
    16,
    32,
    64,
    128,
    256,
    512,
    1024,
    2048,
    4096,
    8192
  ]);

  let currentModeKey = "4";
  let currentGameModeKey = GAME_MODES.classic.key;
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
  let highestReachedTileValue = 4;
  let cheatModeEnabled = false;
  let hasUsedCheatInCurrentGame = false;
  let editingTileId = null;
  let bestScoreSnapshotAtGameStart = 0;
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

  function getCurrentGameMode() {
    return GAME_MODES[currentGameModeKey];
  }

  function getHighestTileValue(tileState = tiles) {
    let maxValue = 0;

    tileState.forEach((tile) => {
      if (tile && tile.value > maxValue) {
        maxValue = tile.value;
      }
    });

    return maxValue;
  }

  function refreshHighestReachedTileValue(tileState = tiles) {
    highestReachedTileValue = Math.max(4, getHighestTileValue(tileState));
    return highestReachedTileValue;
  }

  function getBoardScore(tileState = tiles) {
    let totalScore = 0;

    tileState.forEach((tile) => {
      if (tile) {
        totalScore += tile.value;
      }
    });

    return totalScore;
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
    modeToggleButton.textContent = `当前地图：${mode.shortLabel}（点击切换）`;
    bestLabelElement.textContent = `${mode.shortLabel} 最高分`;
    bestScoreElement.textContent = String(bestScores[currentModeKey] || 0);
  }

  function updateGameModeUI() {
    const gameMode = getCurrentGameMode();

    gameModeLabelElement.textContent = gameMode.label;
    gameModeToggleButton.setAttribute("aria-label", `切换游戏模式，当前${gameMode.label}`);
  }

  function updateCheatRunHint() {
    cheatRunHintElement.classList.toggle("hidden", !hasUsedCheatInCurrentGame);
  }

  function isModalVisible(modalElement) {
    return Boolean(modalElement) && !modalElement.classList.contains("hidden");
  }

  function isCheatModalOpen() {
    return isModalVisible(cheatPasswordModal) || isModalVisible(cheatEditorModal);
  }

  function setModalVisibility(modalElement, shouldShow) {
    modalElement.classList.toggle("hidden", !shouldShow);
    modalElement.setAttribute("aria-hidden", shouldShow ? "false" : "true");
  }

  function setCheatPasswordFeedback(text = "", isSuccess = false) {
    cheatPasswordFeedbackElement.textContent = text;
    cheatPasswordFeedbackElement.classList.toggle("hidden", !text);
    cheatPasswordFeedbackElement.classList.toggle("is-success", Boolean(text) && isSuccess);
  }

  function closeCheatPasswordModal() {
    setModalVisibility(cheatPasswordModal, false);
    cheatPasswordInput.value = "";
    setCheatPasswordFeedback("");
  }

  function closeCheatEditorModal() {
    setModalVisibility(cheatEditorModal, false);
    editingTileId = null;
  }

  function closeCheatModals() {
    closeCheatPasswordModal();
    closeCheatEditorModal();
  }

  function openCheatPasswordModal() {
    if (cheatModeEnabled) {
      return;
    }

    resetTouchTracking();
    closeCheatEditorModal();
    setCheatPasswordFeedback("");
    cheatPasswordInput.value = "";
    setModalVisibility(cheatPasswordModal, true);
    window.setTimeout(() => {
      cheatPasswordInput.focus();
    }, 0);
  }

  function updateCheatUI(shouldSync = true) {
    cheatToggleButton.textContent = cheatModeEnabled ? "金手指：开" : "金手指：关";
    cheatToggleButton.setAttribute("aria-pressed", cheatModeEnabled ? "true" : "false");
    boardElement.classList.toggle("board-cheat-enabled", cheatModeEnabled);
    updateCheatRunHint();

    if (!cheatModeEnabled) {
      closeCheatEditorModal();
    }

    if (shouldSync && tileLayerElement && !isAnimating) {
      syncTileLayer({ playEffects: false });
    }
  }

  function setCheatModeEnabled(nextValue) {
    const nextCheatModeEnabled = Boolean(nextValue);

    if (nextCheatModeEnabled && !hasUsedCheatInCurrentGame) {
      hasUsedCheatInCurrentGame = true;
      bestScores[currentModeKey] = bestScoreSnapshotAtGameStart;
      saveBestScore(currentModeKey, bestScoreSnapshotAtGameStart);
    }

    cheatModeEnabled = nextCheatModeEnabled;

    if (cheatModeEnabled) {
      closeCheatPasswordModal();
    } else {
      closeCheatModals();
    }

    updateCheatUI();
  }

  function confirmCheatPassword() {
    if (cheatPasswordInput.value.trim() !== CHEAT_PASSWORD) {
      setCheatPasswordFeedback("密码错误");
      cheatPasswordInput.focus();
      cheatPasswordInput.select();
      return;
    }

    setCheatModeEnabled(true);
  }

  function toggleCheatMode() {
    if (cheatModeEnabled) {
      setCheatModeEnabled(false);
      return;
    }

    openCheatPasswordModal();
  }

  function buildCheatValueGrid() {
    cheatValueGridElement.innerHTML = "";

    CHEAT_VALUE_OPTIONS.forEach((value) => {
      const buttonElement = document.createElement("button");
      buttonElement.className = "cheat-value-btn action-btn";
      buttonElement.type = "button";
      buttonElement.dataset.value = String(value);
      buttonElement.textContent = String(value);
      cheatValueGridElement.appendChild(buttonElement);
    });
  }

  function openCheatEditor(tileId) {
    const tile = tiles.get(tileId);

    if (!cheatModeEnabled || !tile || isAnimating || gameOver) {
      return;
    }

    editingTileId = tileId;
    cheatEditorDescriptionElement.textContent = `当前数字块为 ${tile.value}，请选择要替换成的新数值。`;
    setModalVisibility(cheatEditorModal, true);
    window.setTimeout(() => {
      const firstButton = cheatValueGridElement.querySelector("button");

      if (firstButton instanceof HTMLElement) {
        firstButton.focus();
      }
    }, 0);
  }

  function applyCheatValue(nextValue) {
    const tile = editingTileId === null ? null : tiles.get(editingTileId);

    if (!cheatModeEnabled || !tile || !CHEAT_VALUE_OPTIONS.includes(nextValue)) {
      closeCheatEditorModal();
      return;
    }

    tile.value = nextValue;
    tile.isNew = false;
    tile.justMerged = false;
    score = getBoardScore();
    refreshHighestReachedTileValue();
    updateGameModeUI();
    closeCheatEditorModal();
    pulseCard(scoreCardElement);
    updateScoreUI();
    syncTileLayer({ playEffects: false });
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

    if (!hasUsedCheatInCurrentGame && score > previousBestScore) {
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

  function getChaosSpawnPool() {
    const unlockedMaxValue = Math.min(256, Math.max(4, highestReachedTileValue));

    return CHAOS_SPAWN_TABLE.filter((entry) => entry.value <= unlockedMaxValue);
  }

  function getSpawnValue() {
    if (currentGameModeKey === GAME_MODES.chaos.key) {
      const spawnPool = getChaosSpawnPool();
      const totalWeight = spawnPool.reduce(
        (weightSum, entry) => weightSum + entry.weight,
        0
      );
      let randomWeight = Math.random() * totalWeight;

      for (const entry of spawnPool) {
        randomWeight -= entry.weight;

        if (randomWeight < 0) {
          return entry.value;
        }
      }

      return spawnPool[spawnPool.length - 1].value;
    }

    return Math.random() < 0.9 ? 2 : 4;
  }

  function addRandomTileToState(boardState, tileState) {
    const emptyCells = getEmptyCells(boardState);

    if (emptyCells.length === 0) {
      return null;
    }

    const target = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    const tile = createTile(getSpawnValue(), target.row, target.col);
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
    cheatModeEnabled = false;
    hasUsedCheatInCurrentGame = false;
    bestScoreSnapshotAtGameStart = bestScores[currentModeKey] || 0;
    hideMessage();

    addRandomTileToState(board, tiles);
    addRandomTileToState(board, tiles);
    refreshHighestReachedTileValue();
    updateGameModeUI();
    updateCheatUI(false);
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

    tileElement.dataset.tileId = String(tile.id);
    tileElement.setAttribute("aria-label", cheatModeEnabled ? `${tile.value}，点击可修改` : `${tile.value}`);
    tileElement.setAttribute("role", cheatModeEnabled ? "button" : "presentation");
    tileElement.tabIndex = cheatModeEnabled ? 0 : -1;
    tileElement.title = cheatModeEnabled ? `点击将 ${tile.value} 修改成其他数值` : "";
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
    refreshHighestReachedTileValue();
    updateGameModeUI();
    addRandomTileToState(board, tiles);
    syncTileLayer({ playEffects: true });

    if (!canMove()) {
      gameOver = true;
      showMessage("游戏结束", getGameOverMessage());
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

  function getGameOverMessage() {
    return hasUsedCheatInCurrentGame
      ? `本局得分：${score}。本局为作弊局，不计入最高分。`
      : `本局得分：${score}，点击按钮重新开始。`;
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
        showMessage("游戏结束", getGameOverMessage());
      }

      return;
    }

    score += movePlan.gainedScore;
    updateBestScore();
    animateMove(movePlan);
  }

  function canAcceptMoveInput() {
    return !gameOver && !isAnimating && messageOverlay.classList.contains("hidden") && !isCheatModalOpen();
  }

  function toggleMode() {
    currentModeKey = currentModeKey === "4" ? "8" : "4";
    startGame();
  }

  function toggleGameMode() {
    currentGameModeKey = currentGameModeKey === GAME_MODES.classic.key
      ? GAME_MODES.chaos.key
      : GAME_MODES.classic.key;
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

  function shouldIgnoreKeyboardGameInput(event) {
    const eventTarget = event.target;

    if (isCheatModalOpen()) {
      return true;
    }

    return eventTarget instanceof Element
      && eventTarget.closest("input, textarea, select, button") !== null;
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
    if (event.key === "Escape" && isCheatModalOpen()) {
      event.preventDefault();
      closeCheatModals();
      return;
    }

    if (event.key === "Enter" && isModalVisible(cheatPasswordModal)) {
      event.preventDefault();
      confirmCheatPassword();
      return;
    }

    if (shouldIgnoreKeyboardGameInput(event)) {
      return;
    }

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
  boardElement.addEventListener("click", (event) => {
    if (!cheatModeEnabled || isCheatModalOpen()) {
      return;
    }

    const eventTarget = event.target;

    if (!(eventTarget instanceof Element)) {
      return;
    }

    const tileElement = eventTarget.closest(".tile");

    if (!(tileElement instanceof HTMLElement)) {
      return;
    }

    const tileId = Number(tileElement.dataset.tileId);

    if (!Number.isInteger(tileId) || !tiles.has(tileId)) {
      return;
    }

    openCheatEditor(tileId);
  });
  boardElement.addEventListener("keydown", (event) => {
    if (!cheatModeEnabled || isCheatModalOpen()) {
      return;
    }

    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    const eventTarget = event.target;

    if (!(eventTarget instanceof HTMLElement) || !eventTarget.classList.contains("tile")) {
      return;
    }

    const tileId = Number(eventTarget.dataset.tileId);

    if (!Number.isInteger(tileId) || !tiles.has(tileId)) {
      return;
    }

    event.preventDefault();
    openCheatEditor(tileId);
  });
  modeToggleButton.addEventListener("click", toggleMode);
  gameModeToggleButton.addEventListener("click", toggleGameMode);
  screenLockButton.addEventListener("click", toggleScreenLock);
  cheatToggleButton.addEventListener("click", toggleCheatMode);
  restartButton.addEventListener("click", startGame);
  overlayRestartButton.addEventListener("click", startGame);
  cheatPasswordCancelButton.addEventListener("click", closeCheatPasswordModal);
  cheatPasswordConfirmButton.addEventListener("click", confirmCheatPassword);
  cheatEditorCancelButton.addEventListener("click", closeCheatEditorModal);
  cheatPasswordModal.addEventListener("click", (event) => {
    if (event.target === cheatPasswordModal) {
      closeCheatPasswordModal();
    }
  });
  cheatEditorModal.addEventListener("click", (event) => {
    if (event.target === cheatEditorModal) {
      closeCheatEditorModal();
    }
  });
  cheatValueGridElement.addEventListener("click", (event) => {
    const eventTarget = event.target;

    if (!(eventTarget instanceof HTMLElement)) {
      return;
    }

    const valueButton = eventTarget.closest("button");

    if (!(valueButton instanceof HTMLButtonElement)) {
      return;
    }

    const nextValue = Number(valueButton.dataset.value);

    if (!Number.isInteger(nextValue)) {
      return;
    }

    applyCheatValue(nextValue);
  });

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

  buildCheatValueGrid();
  updateCheatUI(false);
  updateScreenLockUI();
  updateModeUI();
  updateGameModeUI();
  startGame();
  scheduleNextCatBlink();
})();
