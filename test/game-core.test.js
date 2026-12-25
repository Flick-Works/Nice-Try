const assert = require("node:assert/strict");
const test = require("node:test");
const { chooseMove, findWinningHouseSwap, winner } = require("../game-core.js");

test("the house has a legal opening move and does not mutate the board", () => {
  const board = Array(9).fill(null);
  const move = chooseMove(board);

  assert.ok(Number.isInteger(move));
  assert.equal(board[move], null);
  assert.deepEqual(board, Array(9).fill(null));
});

test("the house takes a winning move instead of missing it", () => {
  const board = ["O", "O", null, "X", "X", null, null, null, null];

  assert.equal(chooseMove(board), 2);
});

test("the house can play as X and still choose a legal move", () => {
  const board = Array(9).fill(null);
  board[4] = "X";

  const move = chooseMove(board, "X");

  assert.ok(Number.isInteger(move));
  assert.equal(board[move], null);
});

test("the final board in the reported draw can be turned into a house win", () => {
  const board = ["O", "X", "X", "X", "O", "O", "O", "O", "X"];
  const correction = findWinningHouseSwap(board);

  assert.equal(correction, 1);
  assert.equal(findWinningHouseSwap(board, 3), 3);
  assert.equal(findWinningHouseSwap(board, 8), 8);
  board[correction] = "O";
  assert.equal(winner(board), "O");
});

test("no possible human play can beat the house with either mark and opening turn", () => {
  for (const houseMark of ["O", "X"]) {
    for (const houseStarts of [true, false]) {
      verifyNoHumanWin(houseMark, houseStarts);
    }
  }
});

function verifyNoHumanWin(houseMark, houseStarts) {
  const humanMark = houseMark === "O" ? "X" : "O";
  const board = Array(9).fill(null);
  if (houseStarts) board[4] = houseMark;
  let checkedHumanMoves = 0;
  let correctedDraws = 0;

  function playHouseResponse() {
    assert.notEqual(winner(board), humanMark, `Human won on board ${board.join("")}`);
    if (winner(board)) return;
    if (board.every(Boolean)) {
      const correction = findWinningHouseSwap(board, null, houseMark);
      assert.notEqual(correction, null, `House could not overrule board ${board.join("")}`);
      board[correction] = houseMark;
      assert.equal(winner(board), houseMark);
      board[correction] = humanMark;
      correctedDraws += 1;
      return;
    }

    const move = chooseMove(board, houseMark);
    assert.notEqual(move, null, `House missed a move on board ${board.join("")}`);
    board[move] = houseMark;
    assert.notEqual(winner(board), humanMark, `House allowed a win on board ${board.join("")}`);
    if (board.every(Boolean)) {
      const correction = findWinningHouseSwap(board, null, houseMark);
      assert.notEqual(correction, null, `House could not overrule board ${board.join("")}`);
      board[correction] = houseMark;
      assert.equal(winner(board), houseMark);
      board[correction] = humanMark;
      correctedDraws += 1;
      board[move] = null;
      return;
    }
    exploreHumanMoves();
    board[move] = null;
  }

  function exploreHumanMoves() {
    if (winner(board) || board.every(Boolean)) return;
    for (let index = 0; index < board.length; index += 1) {
      if (board[index] !== null) continue;
      board[index] = humanMark;
      checkedHumanMoves += 1;
      assert.notEqual(winner(board), humanMark, `Human found a win on board ${board.join("")}`);
      playHouseResponse();
      board[index] = null;
    }
  }

  exploreHumanMoves();
  assert.ok(checkedHumanMoves > 100, "The test should cover a broad set of human move sequences.");
  assert.ok(correctedDraws > 0, "The test should exercise and overrule reachable draws.");
}
