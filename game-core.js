(() => {
  "use strict";

  const HUMAN = "X";
  const HOUSE = "O";
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  const MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

  function winner(board) {
    for (const [a, b, c] of LINES) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a];
      }
    }
    return null;
  }

  function findThreatenedHumanMove(board, latestMove) {
    if (!Array.isArray(board) || board.length !== 9 || board[latestMove] !== HUMAN) return null;
    return LINES.some((line) => (
      line.includes(latestMove)
      && line.filter((index) => board[index] === HUMAN).length === 2
      && line.some((index) => board[index] === null)
    )) ? latestMove : null;
  }

  function findWinningHouseSwap(board) {
    if (!Array.isArray(board) || board.length !== 9 || winner(board)) return null;
    for (let index = 0; index < board.length; index += 1) {
      if (board[index] !== HUMAN) continue;
      const corrected = board.slice();
      corrected[index] = HOUSE;
      if (winner(corrected) === HOUSE) return index;
    }
    return null;
  }

  function score(board, houseTurn, depth, alpha, beta) {
    const result = winner(board);
    if (result === HOUSE) return 10 - depth;
    if (result === HUMAN) return depth - 10;

    const moves = MOVE_ORDER.filter((index) => board[index] === null);
    if (!moves.length) return 0;

    if (houseTurn) {
      let best = -Infinity;
      for (const index of moves) {
        board[index] = HOUSE;
        best = Math.max(best, score(board, false, depth + 1, alpha, beta));
        board[index] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }

    let best = Infinity;
    for (const index of moves) {
      board[index] = HUMAN;
      best = Math.min(best, score(board, true, depth + 1, alpha, beta));
      board[index] = null;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function chooseMove(position) {
    if (!Array.isArray(position) || position.length !== 9) return null;
    if (position.some((cell) => cell !== null && cell !== HUMAN && cell !== HOUSE)) return null;
    if (winner(position) || position.every((cell) => cell !== null)) return null;

    const board = position.slice();
    let bestMove = null;
    let bestScore = -Infinity;
    for (const index of MOVE_ORDER) {
      if (board[index] !== null) continue;
      board[index] = HOUSE;
      const moveScore = score(board, false, 1, -Infinity, Infinity);
      board[index] = null;
      if (moveScore > bestScore) {
        bestMove = index;
        bestScore = moveScore;
      }
    }
    return bestMove;
  }

  const api = Object.freeze({ chooseMove, findThreatenedHumanMove, findWinningHouseSwap, winner });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalThis.NiceTryGame = api;
  }
})();
