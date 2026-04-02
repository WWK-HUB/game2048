const SIZE = 4;
const boardElement = document.getElementById("board");
const scoreElement = document.getElementById("score");
const restartButton = document.getElementById("restart-btn");
const overlayRestartButton = document.getElementById("overlay-restart-btn");
const continueButton = document.getElementById("continue-btn");
const messageOverlay = document.getElementById("message-overlay");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");

let board = [];
let score = 0;
let hasWon = false;
let gameOver = false;

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function setupBoardUI() {
  boardElement.innerHTML = "";

  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell cell-empty";
    boardElement.appendChild(cell);
  }
}

function startGame() {
  board = createEmptyBoard();
  score = 0;
  hasWon = false;
  gameOver = false;
  hideMessage();
  addRandomTile();
  addRandomTile();
  renderBoard();
}

function getEmptyCells() {
  const emptyCells = [];

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (board[row][col] === 0) {
        emptyCells.push({ row, col });
      }
    }
  }

  return emptyCells;
}

function addRandomTile() {
  const emptyCells = getEmptyCells();

  if (emptyCells.length === 0) {
    return;
  }

  const { row, col } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  board[row][col] = Math.random() < 0.9 ? 2 : 4;
}

function renderBoard() {
  const cells = boardElement.children;

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const value = board[row][col];
      const cell = cells[row * SIZE + col];

      cell.className = "cell";
      cell.style.background = "";
      cell.style.color = "";

      if (value === 0) {
        cell.classList.add("cell-empty");
        cell.textContent = "";
      } else {
        cell.classList.add(`tile-${value}`);
        if (value > 2048) {
          cell.style.background = "#3c3a33";
          cell.style.color = "#fff";
        }
        cell.textContent = value;
      }
    }
  }

  scoreElement.textContent = String(score);
}

function slideAndMerge(line) {
  const compactLine = line.filter((value) => value !== 0);
  const mergedLine = [];
  let gainedScore = 0;

  for (let i = 0; i < compactLine.length; i += 1) {
    if (compactLine[i] === compactLine[i + 1]) {
      const mergedValue = compactLine[i] * 2;
      mergedLine.push(mergedValue);
      gainedScore += mergedValue;
      i += 1;
    } else {
      mergedLine.push(compactLine[i]);
    }
  }

  while (mergedLine.length < SIZE) {
    mergedLine.push(0);
  }

  return { line: mergedLine, gainedScore };
}

function moveLeft() {
  let moved = false;

  for (let row = 0; row < SIZE; row += 1) {
    const currentRow = board[row];
    const { line, gainedScore } = slideAndMerge(currentRow);

    if (!arraysEqual(currentRow, line)) {
      moved = true;
      board[row] = line;
    }

    score += gainedScore;
  }

  return moved;
}

function moveRight() {
  let moved = false;

  for (let row = 0; row < SIZE; row += 1) {
    const reversedRow = [...board[row]].reverse();
    const { line, gainedScore } = slideAndMerge(reversedRow);
    const nextRow = line.reverse();

    if (!arraysEqual(board[row], nextRow)) {
      moved = true;
      board[row] = nextRow;
    }

    score += gainedScore;
  }

  return moved;
}

function moveUp() {
  let moved = false;

  for (let col = 0; col < SIZE; col += 1) {
    const column = [];
    for (let row = 0; row < SIZE; row += 1) {
      column.push(board[row][col]);
    }

    const { line, gainedScore } = slideAndMerge(column);

    for (let row = 0; row < SIZE; row += 1) {
      if (board[row][col] !== line[row]) {
        moved = true;
        board[row][col] = line[row];
      }
    }

    score += gainedScore;
  }

  return moved;
}

function moveDown() {
  let moved = false;

  for (let col = 0; col < SIZE; col += 1) {
    const column = [];
    for (let row = SIZE - 1; row >= 0; row -= 1) {
      column.push(board[row][col]);
    }

    const { line, gainedScore } = slideAndMerge(column);
    const nextColumn = line.reverse();

    for (let row = 0; row < SIZE; row += 1) {
      if (board[row][col] !== nextColumn[row]) {
        moved = true;
        board[row][col] = nextColumn[row];
      }
    }

    score += gainedScore;
  }

  return moved;
}

function arraysEqual(first, second) {
  return first.every((value, index) => value === second[index]);
}

function has2048Tile() {
  return board.some((row) => row.some((value) => value >= 2048));
}

function canMove() {
  if (getEmptyCells().length > 0) {
    return true;
  }

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const current = board[row][col];
      const right = col < SIZE - 1 ? board[row][col + 1] : null;
      const down = row < SIZE - 1 ? board[row + 1][col] : null;

      if (current === right || current === down) {
        return true;
      }
    }
  }

  return false;
}

function showMessage(title, text, showContinue) {
  messageTitle.textContent = title;
  messageText.textContent = text;
  continueButton.classList.toggle("hidden", !showContinue);
  messageOverlay.classList.remove("hidden");
}

function hideMessage() {
  messageOverlay.classList.add("hidden");
}

function handleMove(direction) {
  if (gameOver || !["left", "right", "up", "down"].includes(direction)) {
    return;
  }

  const previousScore = score;
  let moved = false;

  if (direction === "left") moved = moveLeft();
  if (direction === "right") moved = moveRight();
  if (direction === "up") moved = moveUp();
  if (direction === "down") moved = moveDown();

  if (!moved) {
    score = previousScore;
    return;
  }

  addRandomTile();
  renderBoard();

  if (!hasWon && has2048Tile()) {
    hasWon = true;
    showMessage("You Win!", "You reached 2048. Keep going if you want a higher score.", true);
  }

  if (!canMove()) {
    gameOver = true;
    showMessage("Game Over", "There are no moves left on the board. Try again.", false);
  }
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

  if (!gameOver && messageOverlay.classList.contains("hidden")) {
    handleMove(direction);
  }
});

restartButton.addEventListener("click", startGame);
overlayRestartButton.addEventListener("click", startGame);
continueButton.addEventListener("click", hideMessage);

setupBoardUI();
startGame();
