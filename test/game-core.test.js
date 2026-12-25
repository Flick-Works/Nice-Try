const assert = require("node:assert/strict");
const test = require("node:test");
const { chooseMove, winner } = require("../game-core.js");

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

test("no possible human play can beat the house after its center opening", () => {
  const board = Array(9).fill(null);
  board[4] = "O";
  let checkedHumanMoves = 0;

  function playHouseResponse() {
    assert.notEqual(winner(board), "X", `Human won on board ${board.join("")}`);
    if (winner(board) || board.every(Boolean)) return;

    const move = chooseMove(board);
    assert.notEqual(move, null, `House missed a move on board ${board.join("")}`);
    board[move] = "O";
    assert.notEqual(winner(board), "X", `House allowed a win on board ${board.join("")}`);
    exploreHumanMoves();
    board[move] = null;
  }

  function exploreHumanMoves() {
    if (winner(board) || board.every(Boolean)) return;
    for (let index = 0; index < board.length; index += 1) {
      if (board[index] !== null) continue;
      board[index] = "X";
      checkedHumanMoves += 1;
      assert.notEqual(winner(board), "X", `Human found a win on board ${board.join("")}`);
      playHouseResponse();
      board[index] = null;
    }
  }

  exploreHumanMoves();
  assert.ok(checkedHumanMoves > 100, "The test should cover a broad set of human move sequences.");
});

test("the player can still force a draw with perfect replies", () => {
  const board = Array(9).fill(null);
  board[4] = "O";

  function canDraw(humanTurn) {
    const result = winner(board);
    if (result) return false;
    if (board.every(Boolean)) return true;

    if (humanTurn) {
      for (let index = 0; index < board.length; index += 1) {
        if (board[index] !== null) continue;
        board[index] = "X";
        const foundDraw = canDraw(false);
        board[index] = null;
        if (foundDraw) return true;
      }
      return false;
    }

    const move = chooseMove(board);
    if (move === null) return board.every(Boolean);
    board[move] = "O";
    const foundDraw = canDraw(true);
    board[move] = null;
    return foundDraw;
  }

  assert.equal(canDraw(true), true);
  assert.equal(board[4], "O");
  assert.equal(board.filter(Boolean).length, 1);
});
