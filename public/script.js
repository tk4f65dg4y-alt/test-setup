(() => {
  const ROWS = 6;
  const COLS = 7;
  const EMPTY = null;
  const HUMAN = "red";
  const OPPONENT_PVP = "yellow";
  const AI = "yellow";

  const boardEl = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("reset-btn");
  const modeButtons = document.querySelectorAll(".mode-btn");

  /** @type {(string|null)[][]} grid[row][col], row 0 = top */
  let grid = [];
  let current = HUMAN;
  let mode = "pvp"; // "pvp" | "ai"
  let gameOver = false;
  let cellEls = [];

  function createGrid() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
  }

  function buildBoard() {
    boardEl.innerHTML = "";
    cellEls = [];
    for (let r = 0; r < ROWS; r++) {
      const rowEls = [];
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        cell.addEventListener("click", () => handleColumnClick(c));
        boardEl.appendChild(cell);
        rowEls.push(cell);
      }
      cellEls.push(rowEls);
    }
  }

  function lowestEmptyRow(col) {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (grid[r][col] === EMPTY) return r;
    }
    return -1;
  }

  function dropDisc(col, player) {
    const row = lowestEmptyRow(col);
    if (row === -1) return null;
    grid[row][col] = player;
    cellEls[row][col].dataset.disc = player;
    return row;
  }

  function playerLabel(player) {
    return player === "red" ? "Red" : "Yellow";
  }

  function setStatus(text, cls) {
    statusEl.textContent = text;
    statusEl.className = "status" + (cls ? ` ${cls}` : "");
  }

  function handleColumnClick(col) {
    if (gameOver) return;
    if (mode === "ai" && current !== HUMAN) return;
    makeMove(col);
  }

  function makeMove(col) {
    const row = dropDisc(col, current);
    if (row === null) return; // column full

    const winLine = checkWin(grid, row, col, current);
    if (winLine) {
      endGame(winLine, current);
      return;
    }

    if (isBoardFull(grid)) {
      setStatus("It's a draw!");
      gameOver = true;
      boardEl.classList.add("locked");
      return;
    }

    current = current === "red" ? "yellow" : "red";
    updateStatusForTurn();

    if (mode === "ai" && current === AI && !gameOver) {
      boardEl.classList.add("locked");
      setTimeout(() => {
        const aiCol = pickAiMove(grid);
        boardEl.classList.remove("locked");
        if (aiCol !== -1) makeMove(aiCol);
      }, 400);
    }
  }

  function updateStatusForTurn() {
    if (mode === "ai" && current === AI) {
      setStatus("Computer is thinking…");
    } else {
      setStatus(`${playerLabel(current)}'s turn`);
    }
  }

  function endGame(winLine, winner) {
    gameOver = true;
    boardEl.classList.add("locked");
    for (const [r, c] of winLine) {
      cellEls[r][c].classList.add("win");
    }
    const cls = winner === "red" ? "win-red" : "win-yellow";
    if (mode === "ai" && winner === AI) {
      setStatus("Computer wins!", cls);
    } else {
      setStatus(`${playerLabel(winner)} wins!`, cls);
    }
  }

  function isBoardFull(g) {
    return g[0].every((cell) => cell !== EMPTY);
  }

  const DIRECTIONS = [
    [0, 1], // horizontal
    [1, 0], // vertical
    [1, 1], // diagonal down-right
    [1, -1], // diagonal down-left
  ];

  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function checkWin(g, row, col, player) {
    for (const [dr, dc] of DIRECTIONS) {
      const line = [[row, col]];
      for (let step = 1; step < 4; step++) {
        const r = row + dr * step;
        const c = col + dc * step;
        if (!inBounds(r, c) || g[r][c] !== player) break;
        line.push([r, c]);
      }
      for (let step = 1; step < 4; step++) {
        const r = row - dr * step;
        const c = col - dc * step;
        if (!inBounds(r, c) || g[r][c] !== player) break;
        line.push([r, c]);
      }
      if (line.length >= 4) return line.slice(0, 4);
    }
    return null;
  }

  function hasAnyWin(g, player) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (g[r][c] === player && checkWin(g, r, c, player)) return true;
      }
    }
    return false;
  }

  function validCols(g) {
    const cols = [];
    for (let c = 0; c < COLS; c++) {
      if (g[0][c] === EMPTY) cols.push(c);
    }
    return cols;
  }

  function cloneGrid(g) {
    return g.map((row) => row.slice());
  }

  function dropOnClone(g, col, player) {
    const clone = cloneGrid(g);
    for (let r = ROWS - 1; r >= 0; r--) {
      if (clone[r][col] === EMPTY) {
        clone[r][col] = player;
        return { grid: clone, row: r };
      }
    }
    return null;
  }

  // --- Simple AI: minimax with alpha-beta pruning ---

  function scoreWindow(window, player) {
    const opponent = player === "red" ? "yellow" : "red";
    const playerCount = window.filter((x) => x === player).length;
    const opponentCount = window.filter((x) => x === opponent).length;
    const emptyCount = window.filter((x) => x === EMPTY).length;

    if (playerCount === 4) return 100000;
    if (playerCount === 3 && emptyCount === 1) return 50;
    if (playerCount === 2 && emptyCount === 2) return 10;
    if (opponentCount === 3 && emptyCount === 1) return -80;
    return 0;
  }

  function evaluateBoard(g, player) {
    let score = 0;
    const center = Math.floor(COLS / 2);
    for (let r = 0; r < ROWS; r++) {
      if (g[r][center] === player) score += 6;
    }

    const lines = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (const [dr, dc] of DIRECTIONS) {
          const window = [];
          for (let step = 0; step < 4; step++) {
            const rr = r + dr * step;
            const cc = c + dc * step;
            if (!inBounds(rr, cc)) {
              window.length = 0;
              break;
            }
            window.push(g[rr][cc]);
          }
          if (window.length === 4) lines.push(window);
        }
      }
    }

    for (const window of lines) {
      score += scoreWindow(window, player);
    }
    return score;
  }

  function minimax(g, depth, alpha, beta, maximizing, aiPlayer) {
    const humanPlayer = aiPlayer === "red" ? "yellow" : "red";
    const cols = validCols(g);
    const terminal = hasAnyWin(g, aiPlayer) || hasAnyWin(g, humanPlayer) || cols.length === 0;

    if (depth === 0 || terminal) {
      if (terminal) {
        if (hasAnyWin(g, aiPlayer)) return { score: 1000000 + depth };
        if (hasAnyWin(g, humanPlayer)) return { score: -1000000 - depth };
        return { score: 0 };
      }
      return { score: evaluateBoard(g, aiPlayer) };
    }

    // Prefer center-first column order for better pruning
    const order = [...cols].sort((a, b) => Math.abs(a - Math.floor(COLS / 2)) - Math.abs(b - Math.floor(COLS / 2)));

    if (maximizing) {
      let best = -Infinity;
      let bestCol = order[0];
      for (const col of order) {
        const result = dropOnClone(g, col, aiPlayer);
        if (!result) continue;
        const { score } = minimax(result.grid, depth - 1, alpha, beta, false, aiPlayer);
        if (score > best) {
          best = score;
          bestCol = col;
        }
        alpha = Math.max(alpha, best);
        if (alpha >= beta) break;
      }
      return { score: best, col: bestCol };
    } else {
      let best = Infinity;
      let bestCol = order[0];
      for (const col of order) {
        const result = dropOnClone(g, col, humanPlayer);
        if (!result) continue;
        const { score } = minimax(result.grid, depth - 1, alpha, beta, true, aiPlayer);
        if (score < best) {
          best = score;
          bestCol = col;
        }
        beta = Math.min(beta, best);
        if (alpha >= beta) break;
      }
      return { score: best, col: bestCol };
    }
  }

  function pickAiMove(g) {
    const cols = validCols(g);
    if (cols.length === 0) return -1;
    const DEPTH = 5;
    const { col } = minimax(g, DEPTH, -Infinity, Infinity, true, AI);
    return col !== undefined ? col : cols[Math.floor(Math.random() * cols.length)];
  }

  function newGame() {
    createGrid();
    buildBoard();
    current = "red";
    gameOver = false;
    boardEl.classList.remove("locked");
    updateStatusForTurn();
  }

  resetBtn.addEventListener("click", newGame);

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      mode = btn.dataset.mode;
      newGame();
    });
  });

  newGame();
})();
