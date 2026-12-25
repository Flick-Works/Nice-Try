(() => {
  "use strict";

  const X = "X";
  const O = "O";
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

  function isWinningHouseSwap(board, index, houseMark, humanMark) {
    if (board[index] !== humanMark) return false;
    const corrected = board.slice();
    corrected[index] = houseMark;
    return winner(corrected) === houseMark;
  }

  function findWinningHouseSwap(board, preferredIndex, houseMark = O) {
    if (!Array.isArray(board) || board.length !== 9 || ![X, O].includes(houseMark) || winner(board)) return null;
    const humanMark = houseMark === O ? X : O;
    if (Number.isInteger(preferredIndex) && isWinningHouseSwap(board, preferredIndex, houseMark, humanMark)) {
      return preferredIndex;
    }
    for (let index = 0; index < board.length; index += 1) {
      if (index !== preferredIndex && isWinningHouseSwap(board, index, houseMark, humanMark)) return index;
    }
    return null;
  }

  function score(board, houseTurn, depth, alpha, beta, houseMark, humanMark) {
    const result = winner(board);
    if (result === houseMark) return 10 - depth;
    if (result === humanMark) return depth - 10;

    const moves = MOVE_ORDER.filter((index) => board[index] === null);
    if (!moves.length) return 0;

    if (houseTurn) {
      let best = -Infinity;
      for (const index of moves) {
        board[index] = houseMark;
        best = Math.max(best, score(board, false, depth + 1, alpha, beta, houseMark, humanMark));
        board[index] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }

    let best = Infinity;
    for (const index of moves) {
      board[index] = humanMark;
      best = Math.min(best, score(board, true, depth + 1, alpha, beta, houseMark, humanMark));
      board[index] = null;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function chooseMove(position, houseMark = O) {
    if (!Array.isArray(position) || position.length !== 9) return null;
    if (![X, O].includes(houseMark) || position.some((cell) => cell !== null && cell !== X && cell !== O)) return null;
    if (winner(position) || position.every((cell) => cell !== null)) return null;

    const humanMark = houseMark === O ? X : O;
    const board = position.slice();
    let bestMove = null;
    let bestScore = -Infinity;
    for (const index of MOVE_ORDER) {
      if (board[index] !== null) continue;
      board[index] = houseMark;
      const moveScore = score(board, false, 1, -Infinity, Infinity, houseMark, humanMark);
      board[index] = null;
      if (moveScore > bestScore) {
        bestMove = index;
        bestScore = moveScore;
      }
    }
    return bestMove;
  }

  const api = Object.freeze({ chooseMove, findWinningHouseSwap, winner });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalThis.NiceTryGame = api;
  }
})();
