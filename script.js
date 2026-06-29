// ===== Game State =====
const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const statusEl = document.getElementById('status');
const subtitleEl = document.getElementById('subtitle');
const scoreXEl = document.getElementById('score-x');
const scoreOEl = document.getElementById('score-o');
const scoreDrawsEl = document.getElementById('score-draws');
const player2NameEl = document.getElementById('player2-name');
const overlay = document.getElementById('overlay');
const overlayIcon = document.getElementById('overlay-icon');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const newGameBtn = document.getElementById('new-game-btn');
const resetScoresBtn = document.getElementById('reset-scores-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const mode2pBtn = document.getElementById('mode-2p');
const modeAiBtn = document.getElementById('mode-ai');
const difficultySelector = document.getElementById('difficulty-selector');
const diffBtns = document.querySelectorAll('.diff-btn');

let gameState = {
  board: Array(9).fill(null),
  currentPlayer: 'X',
  gameOver: false,
  winner: null,
  winLine: null,
  scores: { X: 0, O: 0, draws: 0 },
  vsAI: false,
  difficulty: 'medium',
  aiThinking: false,
  aiTimeoutId: null,
};

// ===== Win Detection =====
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(boardState) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (boardState[a] && boardState[a] === boardState[b] && boardState[a] === boardState[c]) {
      return { winner: boardState[a], line };
    }
  }
  if (boardState.every(cell => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return null;
}

// ===== AI Logic =====

/** Get all empty indices on the board */
function getEmptyIndices(boardState) {
  const empty = [];
  for (let i = 0; i < boardState.length; i++) {
    if (boardState[i] === null) empty.push(i);
  }
  return empty;
}

/** Minimax algorithm — returns the best score for the given board and player */
function minimax(boardState, depth, isMaximizing, aiPlayer) {
  const humanPlayer = aiPlayer === 'X' ? 'O' : 'X';
  const result = checkWinner(boardState);

  // Terminal states
  if (result && result.winner === aiPlayer) return 10 - depth;  // AI wins — prefer faster wins
  if (result && result.winner === humanPlayer) return depth - 10; // Human wins — prefer slower losses
  if (result && result.winner === 'draw') return 0; // Draw

  const empty = getEmptyIndices(boardState);

  if (isMaximizing) {
    let bestScore = -Infinity;
    for (const i of empty) {
      boardState[i] = aiPlayer;
      const score = minimax(boardState, depth + 1, false, aiPlayer);
      boardState[i] = null;
      bestScore = Math.max(score, bestScore);
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (const i of empty) {
      boardState[i] = humanPlayer;
      const score = minimax(boardState, depth + 1, true, aiPlayer);
      boardState[i] = null;
      bestScore = Math.min(score, bestScore);
    }
    return bestScore;
  }
}

/** Get the best move using minimax */
function getBestMove(boardState, aiPlayer) {
  let bestScore = -Infinity;
  let bestMove = null;
  const empty = getEmptyIndices(boardState);

  for (const i of empty) {
    boardState[i] = aiPlayer;
    const score = minimax(boardState, 0, false, aiPlayer);
    boardState[i] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = i;
    }
  }
  return bestMove;
}

/** Easy AI — picks a random empty cell */
function getRandomMove(boardState) {
  const empty = getEmptyIndices(boardState);
  if (empty.length === 0) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

/** Medium AI — mixes random and minimax moves with some error */
function getMediumMove(boardState, aiPlayer) {
  const empty = getEmptyIndices(boardState);

  // 30% chance of making a random move
  if (Math.random() < 0.3) {
    return getRandomMove(boardState);
  }

  // Otherwise, use minimax but add a small chance of suboptimal play
  const bestMove = getBestMove(boardState, aiPlayer);
  
  // 15% chance to pick a random move instead of the best one
  if (empty.length > 1 && Math.random() < 0.15) {
    const otherMoves = empty.filter(i => i !== bestMove);
    if (otherMoves.length > 0) {
      return otherMoves[Math.floor(Math.random() * otherMoves.length)];
    }
  }

  return bestMove;
}

/** Main AI move selector based on difficulty */
function getAIMove(boardState, difficulty, aiPlayer) {
  switch (difficulty) {
    case 'easy':
      return getRandomMove(boardState);
    case 'medium':
      return getMediumMove(boardState, aiPlayer);
    case 'hard':
      return getBestMove(boardState, aiPlayer);
    default:
      return getBestMove(boardState, aiPlayer);
  }
}

// ===== Rendering =====
function renderBoard() {
  board.classList.toggle('game-over', gameState.gameOver);

  cells.forEach((cell, i) => {
    const mark = gameState.board[i];
    cell.innerHTML = '';
    cell.className = 'cell';

    if (mark) {
      cell.classList.add('taken', `${mark.toLowerCase()}-move`);
      const span = document.createElement('span');
      span.className = 'mark';
      span.textContent = mark;
      cell.appendChild(span);
    }

    if (gameState.winLine && gameState.winLine.includes(i)) {
      cell.classList.add('win-cell');
    }
  });
}

function updateStatus() {
  statusEl.className = 'status';

  if (gameState.winner) {
    if (gameState.winner === 'X') {
      if (gameState.vsAI) {
        statusEl.textContent = '🎉 You Win!';
      } else {
        statusEl.textContent = '🎉 Player 1 (X) Wins!';
      }
    } else if (gameState.winner === 'O') {
      if (gameState.vsAI) {
        statusEl.textContent = '🤖 AI Wins!';
      } else {
        statusEl.textContent = '🎉 Player 2 (O) Wins!';
      }
    } else if (gameState.winner === 'draw') {
      statusEl.textContent = "🤝 It's a Draw!";
      statusEl.classList.add('draw');
    }
    statusEl.classList.add('win');
    return;
  }

  if (gameState.aiThinking) {
    statusEl.textContent = '🤖 AI is thinking...';
    statusEl.classList.add('o-turn');
    return;
  }

  if (gameState.vsAI) {
    statusEl.textContent = gameState.currentPlayer === 'X'
      ? "Your turn (X)"
      : "🤖 AI's turn (O)";
  } else {
    statusEl.textContent = gameState.currentPlayer === 'X'
      ? "Player 1's turn (X)"
      : "Player 2's turn (O)";
  }
  statusEl.classList.add(gameState.currentPlayer === 'X' ? 'x-turn' : 'o-turn');
}

function updateScores() {
  scoreXEl.textContent = gameState.scores.X;
  scoreOEl.textContent = gameState.scores.O;
  scoreDrawsEl.textContent = gameState.scores.draws;

  [scoreXEl, scoreOEl, scoreDrawsEl].forEach(el => {
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  });
}

function updateLabels() {
  if (gameState.vsAI) {
    subtitleEl.textContent = 'Player vs AI';
    player2NameEl.textContent = 'AI';
  } else {
    subtitleEl.textContent = 'Two player battle';
    player2NameEl.textContent = 'Player 2';
  }
}

// ===== Confetti =====
function spawnConfetti() {
  const container = document.createElement('div');
  container.className = 'confetti-container';
  document.body.appendChild(container);

  const colors = ['#4facfe', '#f5576c', '#f093fb', '#2ed573', '#ffa502', '#00f2fe', '#eccc68', '#ff6b81'];

  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const left = Math.random() * 100;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = 6 + Math.random() * 8;
    const dur = 2 + Math.random() * 2;
    const delay = Math.random() * 1.5;
    const spin = (Math.random() * 720 - 360) + 'deg';
    const borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    piece.style.cssText = `
      left: ${left}%;
      width: ${size}px; height: ${size}px;
      background: ${color};
      border-radius: ${borderRadius};
      --dur: ${dur}s;
      --delay: ${delay}s;
      --spin: ${spin};
    `;
    container.appendChild(piece);
  }

  setTimeout(() => container.remove(), 5000);
}

// ===== Overlay =====
function showOverlay() {
  if (gameState.winner === 'X') {
    if (gameState.vsAI) {
      overlayIcon.textContent = '🏆';
      overlayTitle.textContent = 'You Win!';
      overlaySubtitle.textContent = 'You beat the AI!';
    } else {
      overlayIcon.textContent = '🏆';
      overlayTitle.textContent = 'Player 1 Wins!';
      overlaySubtitle.textContent = 'X takes the round';
    }
  } else if (gameState.winner === 'O') {
    if (gameState.vsAI) {
      overlayIcon.textContent = '🤖';
      overlayTitle.textContent = 'AI Wins!';
      overlaySubtitle.textContent = 'Better luck next time';
    } else {
      overlayIcon.textContent = '🏆';
      overlayTitle.textContent = 'Player 2 Wins!';
      overlaySubtitle.textContent = 'O takes the round';
    }
  } else if (gameState.winner === 'draw') {
    overlayIcon.textContent = '🤝';
    overlayTitle.textContent = "It's a Draw!";
    overlaySubtitle.textContent = 'Nobody wins this time';
  }
  overlay.classList.remove('hidden');
  spawnConfetti();
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

// ===== Game Actions =====
function makeMove(index) {
  gameState.board[index] = gameState.currentPlayer;
  renderBoard();

  const result = checkWinner(gameState.board);
  if (result) {
    gameState.gameOver = true;
    gameState.winner = result.winner;
    gameState.winLine = result.line;

    if (result.winner === 'X' || result.winner === 'O') {
      gameState.scores[result.winner]++;
      updateScores();
    } else {
      gameState.scores.draws++;
      updateScores();
    }

    renderBoard();
    updateStatus();
    setTimeout(() => showOverlay(), 500);
    return true; // game ended
  }

  // Switch turn
  gameState.currentPlayer = gameState.currentPlayer === 'X' ? 'O' : 'X';
  updateStatus();
  return false; // game continues
}

function handleCellClick(index) {
  if (gameState.gameOver) return;
  if (gameState.aiThinking) return;
  if (gameState.board[index] !== null) return;

  const ended = makeMove(index);
  if (ended) return;

  // If vs AI and it's now AI's turn, trigger AI move
  if (gameState.vsAI && gameState.currentPlayer === 'O' && !gameState.gameOver) {
    triggerAIMove();
  }
}

function triggerAIMove() {
  gameState.aiThinking = true;
  updateStatus();

  const delay = 400 + Math.random() * 300;
  gameState.aiTimeoutId = setTimeout(() => {
    if (gameState.gameOver || !gameState.aiThinking) {
      gameState.aiThinking = false;
      return;
    }

    const move = getAIMove(gameState.board, gameState.difficulty, 'O');
    gameState.aiThinking = false;

    if (move !== null) {
      makeMove(move);
    }
  }, delay);
}

function resetBoard() {
  gameState.board = Array(9).fill(null);
  gameState.currentPlayer = 'X';
  gameState.gameOver = false;
  gameState.winner = null;
  gameState.winLine = null;
  gameState.aiThinking = false;
  if (gameState.aiTimeoutId) {
    clearTimeout(gameState.aiTimeoutId);
    gameState.aiTimeoutId = null;
  }
  hideOverlay();
  renderBoard();
  updateStatus();

  document.querySelectorAll('.confetti-container').forEach(el => el.remove());
}

function resetScores() {
  gameState.scores = { X: 0, O: 0, draws: 0 };
  updateScores();
  resetBoard();
}

// ===== Mode & Difficulty Switching =====

function setMode(vsAI) {
  gameState.vsAI = vsAI;
  mode2pBtn.classList.toggle('active', !vsAI);
  modeAiBtn.classList.toggle('active', vsAI);
  difficultySelector.classList.toggle('hidden', !vsAI);
  updateLabels();
  resetBoard();
}

function setDifficulty(difficulty) {
  gameState.difficulty = difficulty;
  diffBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.diff === difficulty);
  });
  resetBoard();
}

// ===== Event Listeners =====
cells.forEach((cell, index) => {
  cell.addEventListener('click', () => handleCellClick(index));
});

newGameBtn.addEventListener('click', resetBoard);
resetScoresBtn.addEventListener('click', resetScores);
playAgainBtn.addEventListener('click', resetBoard);

mode2pBtn.addEventListener('click', () => setMode(false));
modeAiBtn.addEventListener('click', () => setMode(true));

diffBtns.forEach(btn => {
  btn.addEventListener('click', () => setDifficulty(btn.dataset.diff));
});

// ===== Ambient Background Orbs =====
function createOrbs() {
  for (let i = 0; i < 3; i++) {
    const orb = document.createElement('div');
    orb.className = 'orb';
    document.body.prepend(orb);
  }
}

// ===== Init =====
createOrbs();
renderBoard();
updateStatus();
