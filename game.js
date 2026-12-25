(() => {
  "use strict";

  const X = "X";
  const O = "O";
  let humanMark = X;
  let houseMark = O;
  let humanStarts = false;
  const STORAGE_KEY = "nice-try-arcade-stats-v1";
  const HOUSE_MOVE_DELAY_MS = 650;
  const CORRECTION_REVIEW_MS = 600;
  const CORRECTION_REVEAL_MS = 420;
  const CELL_NAMES = [
    "Top left", "Top center", "Top right",
    "Middle left", "Center", "Middle right",
    "Bottom left", "Bottom center", "Bottom right",
  ];
  const QUIPS = {
    start: [
      "Center is a lovely spot. I do hope you have a plan.",
      "I picked the middle. It felt like the polite thing to do.",
      "Your move. I have absolutely no notes.",
    ],
    humanStarts: [
      "You're taking the first move. The House is taking notes.",
      "An opening move? How unusually generous of me.",
      "Go ahead. The House enjoys a little head start.",
    ],
    player: [
      "Bold. I admire the confidence.",
      "An interesting choice. I have seen it before.",
      "You are making this look almost close.",
      "The suspense is mostly for your benefit.",
    ],
    house: [
      "I had that square in mind already.",
      "Just keeping things interesting.",
      "The board and I had a quick chat.",
      "A very normal move. Nothing to see here.",
    ],
    correction: [
      "The House has requested a tiny recount.",
      "One square is being reviewed for technical reasons.",
      "The board has been advised to reconsider.",
    ],
    draw: [
      "A draw? We'll call that a generous ruling.",
      "You have earned a respectful stalemate. Barely.",
      "Well played. I will tell the board you almost had me.",
    ],
    houseWin: [
      "As predicted by absolutely everyone.",
      "The house wins. The house would like to thank the house.",
      "A flawless performance. I am told this is becoming a pattern.",
    ],
    userWin: [
      "Wait. You actually did it. I owe you a rematch.",
    ],
  };
  const elements = {
    cells: [...document.querySelectorAll("[data-cell]")],
    markButtons: [...document.querySelectorAll("[data-player-mark]")],
    firstMoveButtons: [...document.querySelectorAll("[data-first-player]")],
    houseMark: document.querySelector("#house-mark"),
    humanLegendMark: document.querySelector("#human-legend-mark"),
    houseLegendMark: document.querySelector("#house-legend-mark"),
    helpHumanMark: document.querySelector("#help-human-mark"),
    resultHouseMark: document.querySelector("#result-house-mark"),
    statusBar: document.querySelector("#status-bar"),
    status: document.querySelector("#status-text"),
    playerScore: document.querySelector("#player-score"),
    drawScore: document.querySelector("#draw-score"),
    houseScore: document.querySelector("#house-score"),
    scoreCaption: document.querySelector("#score-caption"),
    round: document.querySelector("#round-number"),
    quip: document.querySelector("#quip-text"),
    newGame: document.querySelector("#new-game-button"),
    undo: document.querySelector("#undo-button"),
    resetStats: document.querySelector("#reset-stats-button"),
    reportBug: document.querySelector("#report-bug-button"),
    boardWrap: document.querySelector(".board-wrap"),
    overruledStamp: document.querySelector("#overruled-stamp"),
    theme: document.querySelector("#theme-button"),
    sound: document.querySelector("#sound-button"),
    help: document.querySelector("#how-button"),
    dialog: document.querySelector("#help-dialog"),
    closeDialog: document.querySelector("#close-dialog"),
    okDialog: document.querySelector("#dialog-ok"),
    resultDialog: document.querySelector("#result-dialog"),
    resultCard: document.querySelector("#result-card"),
    resultKicker: document.querySelector("#result-kicker"),
    resultTitle: document.querySelector("#result-title"),
    resultCopy: document.querySelector("#result-copy"),
    resultQuip: document.querySelector("#result-quip"),
    resultPlayerScore: document.querySelector("#result-player-score"),
    resultDrawScore: document.querySelector("#result-draw-score"),
    resultHouseScore: document.querySelector("#result-house-score"),
    resultClose: document.querySelector("#result-close"),
    resultDismiss: document.querySelector("#result-dismiss"),
    resultRematch: document.querySelector("#result-rematch"),
    toast: document.querySelector("#toast"),
  };

  const state = {
    board: Array(9).fill(null),
    undoState: null,
    turn: "human",
    gameOver: false,
    thinking: false,
    round: 1,
    stats: readStats(),
    soundOn: true,
    timeoutId: null,
    turnToken: 0,
    lastMove: null,
    lastHumanMove: null,
    correctionIndex: null,
    correctionMode: null,
    undoPranks: 0,
    dismissDodges: 0,
  };
  let audioContext;
  let toastTimer;

  function readStats() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        player: safeCount(saved.player),
        draws: 0,
        house: safeCount(saved.house),
        rounds: safeCount(saved.rounds),
        streak: safeCount(saved.streak),
      };
    } catch {
      return { player: 0, draws: 0, house: 0, rounds: 0, streak: 0 };
    }
  }

  function safeCount(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats));
    } catch {
      showToast("This browser couldn't save the scoreboard.");
    }
  }

  function startRound() {
    clearTimeout(state.timeoutId);
    if (elements.resultDialog.open) elements.resultDialog.close();
    state.turnToken += 1;
    state.board = Array(9).fill(null);
    state.undoState = null;
    state.lastMove = humanStarts ? null : 4;
    state.lastHumanMove = null;
    state.correctionIndex = null;
    state.correctionMode = null;
    state.dismissDodges = 0;
    elements.resultDismiss.style.transform = "";
    elements.resultDismiss.textContent = "I need a moment";
    elements.overruledStamp.classList.remove("is-visible");
    if (!humanStarts) state.board[4] = houseMark;
    state.turn = "human";
    state.thinking = false;
    state.gameOver = false;
    state.round = state.stats.rounds + 1;
    render();
    setStatus(humanStarts ? "Your move. The House is watching closely." : "Your move. The house has already gone.", "ready");
    setQuip(humanStarts ? QUIPS.humanStarts : QUIPS.start);
  }

  function makeHumanMove(index) {
    if (state.gameOver || state.thinking || state.turn !== "human" || state.board[index]) return;

    state.undoState = {
      board: state.board.slice(),
      lastMove: state.lastMove,
      lastHumanMove: state.lastHumanMove,
    };
    state.board[index] = humanMark;
    state.lastMove = index;
    state.lastHumanMove = index;
    playTone(360, 0.06, "sine", 0.025);

    if (finishIfOver()) return;
    state.turn = "house";
    state.thinking = true;
    const token = state.turnToken;
    setStatus("The house is considering your very interesting move…", "thinking");
    setQuip(QUIPS.player);
    render();
    state.timeoutId = setTimeout(() => {
      takeHouseTurn(token);
    }, HOUSE_MOVE_DELAY_MS);
  }

  function takeHouseTurn(token) {
    if (token !== state.turnToken || state.gameOver) return;
    const move = window.NiceTryGame.chooseMove(state.board, houseMark);
    if (move === null) {
      if (!finishIfOver()) {
        console.error("The House had no legal move before the round ended.");
        showToast("The House is recalculating. Start a new round.");
      }
      return;
    }

    state.board[move] = houseMark;
    state.lastMove = move;
    playTone(220, 0.09, "triangle", 0.028);
    if (finishIfOver()) return;

    state.turn = "human";
    state.thinking = false;
    setStatus("Your turn. The board remains extremely confident.", "ready");
    setQuip(QUIPS.house);
    render();
  }

  function animateHouseCorrection(index, token, after) {
    state.timeoutId = setTimeout(() => {
      if (token !== state.turnToken || state.gameOver) return;
      state.board[index] = houseMark;
      state.lastMove = index;
      state.correctionMode = "revealed";
      elements.overruledStamp.classList.remove("is-visible");
      void elements.overruledStamp.offsetWidth;
      elements.overruledStamp.classList.add("is-visible");
      buzz([60, 40, 80]);
      playCorrectionSound();
      render();
      state.timeoutId = setTimeout(() => {
        if (token !== state.turnToken || state.gameOver) return;
        state.correctionIndex = null;
        state.correctionMode = null;
        if (finishIfOver()) return;
        after();
      }, CORRECTION_REVEAL_MS);
    }, CORRECTION_REVIEW_MS);
  }

  function finishIfOver() {
    const winner = window.NiceTryGame.winner(state.board);
    if (winner === humanMark) {
      finishRound("player");
      return true;
    }
    if (winner === houseMark) {
      finishRound("house");
      return true;
    }
    if (state.board.every(Boolean)) {
      const correction = window.NiceTryGame.findWinningHouseSwap(state.board, state.lastHumanMove, houseMark);
      if (correction === null) {
        console.error("The House could not find a winning correction for this full board.");
        finishRound("draw");
        return true;
      }
      state.turn = "house";
      state.thinking = true;
      state.correctionIndex = correction;
      state.correctionMode = "pending";
      setStatus("The House is reviewing the final ruling…", "thinking");
      setQuip(QUIPS.correction);
      render();
      animateHouseCorrection(correction, state.turnToken, () => {});
      return true;
    }
    return false;
  }

  function finishRound(result) {
    state.gameOver = true;
    state.thinking = false;
    state.turn = "over";
    state.stats.rounds += 1;
    if (result === "player") {
      state.stats.player += 1;
      state.stats.streak = 0;
      setStatus("Wait. You actually won. This was not in the terms.", "win");
      setQuip(QUIPS.userWin);
      markWinningLine(humanMark);
      playWinSound();
    } else if (result === "draw") {
      state.stats.draws += 1;
      setStatus("A draw! The house is calling it a generous ruling.", "draw");
      setQuip(QUIPS.draw);
      playTone(490, 0.18, "sine", 0.035);
    } else {
      state.stats.house += 1;
      state.stats.streak = (state.stats.streak || 0) + 1;
      setStatus("The house wins. Naturally.", "loss");
      setQuip(QUIPS.houseWin);
      markWinningLine(houseMark);
      playLoseSound();
    }
    saveStats();
    render();
    showResult(result);
  }

  function showResult(result) {
    const messages = {
      house: {
        kicker: "Official House notice",
        title: "You lose",
        copy: "The monkey saw that coming. You still clicked those squares.",
        className: "house",
      },
      draw: {
        kicker: "A generous ruling",
        title: "It's a draw",
        copy: "You survived. The House is calling this a courtesy.",
        className: "draw",
      },
      player: {
        kicker: "Unexpected development",
        title: "You won",
        copy: "The House would like to remind you that this was supposed to be impossible.",
        className: "player",
      },
    };
    const message = messages[result];
    elements.resultCard.dataset.result = message.className;
    elements.resultCard.dataset.houseMark = houseMark;
    elements.resultKicker.textContent = message.kicker;
    elements.resultTitle.replaceChildren(document.createTextNode(message.title));
    if (result !== "draw") {
      const punctuation = document.createElement("span");
      punctuation.textContent = "!";
      elements.resultTitle.append(punctuation);
    }
    elements.resultCopy.textContent = message.copy;
    elements.resultQuip.textContent = `“${elements.quip.textContent}”`;
    elements.resultPlayerScore.textContent = String(state.stats.player);
    elements.resultDrawScore.textContent = String(state.stats.draws);
    elements.resultHouseScore.textContent = String(state.stats.house);
    elements.resultDialog.showModal();
  }

  function winningLine(mark) {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    return lines.find((line) => line.every((index) => state.board[index] === mark)) || [];
  }

  function markWinningLine(mark) {
    winningLine(mark).forEach((index) => {
      const token = elements.cells[index].querySelector(".cell-mark");
      if (token) token.classList.add("is-winning");
    });
  }

  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported vibration APIs.
    }
  }

  function undoMove() {
    if (state.gameOver || state.thinking || state.turn !== "human" || !state.undoState) return;
    const taunts = [
      "Undo is for winners.",
      "Nice try. No take-backs.",
      "Undo? In this economy?",
      "Bold of you to tap that.",
    ];
    const message = taunts[state.undoPranks % taunts.length];
    state.undoPranks += 1;
    elements.boardWrap.classList.remove("is-shaking");
    void elements.boardWrap.offsetWidth;
    elements.boardWrap.classList.add("is-shaking");
    buzz([35, 25, 35]);
    playTone(170, 0.16, "sawtooth", 0.03);
    showToast(message);
    setStatus(message, "loss");
  }

  function resetScoreboard() {
    const accepted = window.confirm("Reset all scores saved in this browser?");
    if (!accepted) return;
    state.stats = { player: 0, draws: 0, house: 0, rounds: 0, streak: 0 };
    saveStats();
    startRound();
    render();
    showToast("Scoreboard reset. A fresh start. How brave.");
  }

  function reportBug() {
    buzz([40, 30, 40]);
    playTone(190, 0.14, "square", 0.02);
    showToast("Not a bug. You're just bad.");
  }

  function handleDismissTap() {
    if (state.dismissDodges < 2) {
      const offset = state.dismissDodges === 0 ? -42 : 42;
      elements.resultDismiss.style.transform = `translateX(${offset}px)`;
      elements.resultDismiss.textContent = state.dismissDodges === 0 ? "Nope." : "Too slow.";
      state.dismissDodges += 1;
      buzz(25);
      playTone(310, 0.07, "triangle", 0.025);
      return;
    }
    state.dismissDodges = 0;
    elements.resultDismiss.style.transform = "";
    elements.resultDismiss.textContent = "I need a moment";
    elements.resultDialog.close();
  }

  function render() {
    elements.cells.forEach((cell, index) => {
      const mark = state.board[index];
      cell.replaceChildren();
      cell.disabled = state.gameOver || state.thinking || state.turn !== "human" || Boolean(mark);
      cell.classList.toggle("is-last", state.lastMove === index && Boolean(mark));
      cell.classList.toggle("house-correction", state.correctionIndex === index);
      cell.setAttribute("aria-label", `${CELL_NAMES[index]}, ${mark ? `${mark === humanMark ? "your" : "house"} ${mark}` : "empty"}`);
      if (mark) {
        const token = document.createElement("span");
        const correctionClass = state.correctionIndex === index ? ` correction-${state.correctionMode}` : "";
        token.className = `cell-mark ${mark === X ? "x" : "o"}${correctionClass}`;
        token.textContent = markGlyph(mark);
        token.setAttribute("aria-hidden", "true");
        cell.append(token);
      }
    });
    elements.markButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.playerMark === humanMark));
    });
    elements.firstMoveButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String((button.dataset.firstPlayer === "human") === humanStarts));
    });
    elements.houseMark.textContent = houseMark;
    elements.humanLegendMark.textContent = markGlyph(humanMark);
    elements.humanLegendMark.className = `legend-${humanMark.toLowerCase()}`;
    elements.houseLegendMark.textContent = markGlyph(houseMark);
    elements.houseLegendMark.className = `legend-${houseMark.toLowerCase()}`;
    elements.helpHumanMark.textContent = markGlyph(humanMark);
    elements.helpHumanMark.className = `text-${humanMark.toLowerCase()}`;
    elements.resultHouseMark.textContent = houseMark;
    elements.resultCard.dataset.houseMark = houseMark;
    elements.playerScore.textContent = String(state.stats.player);
    elements.drawScore.textContent = String(state.stats.draws);
    elements.houseScore.textContent = String(state.stats.house);
    elements.round.textContent = String(state.round).padStart(2, "0");
    elements.undo.disabled = !state.undoState || state.gameOver || state.thinking;
    elements.sound.textContent = state.soundOn ? "♫" : "♩";
    elements.sound.setAttribute("aria-pressed", String(state.soundOn));
    elements.sound.setAttribute("aria-label", state.soundOn ? "Turn sound off" : "Turn sound on");
    elements.scoreCaption.textContent = captionForScore();
  }

  function captionForScore() {
    const streak = state.stats.streak || 0;
    if (state.stats.player > 0) return "The scoreboard has raised several questions.";
    if (streak >= 10) return `${streak} losses in a row. I'm genuinely worried about you.`;
    if (streak >= 5) return `${streak}-loss streak. Have you tried Connect 4?`;
    if (streak >= 3) return `${streak} losses straight. Still here?`;
    if (state.stats.draws > 0) return "The House is reviewing earlier score entries.";
    if (state.stats.house > 0) return "The house is feeling quietly confident.";
    return "A clean slate. For you, mostly.";
  }

  function setStatus(message, mood) {
    elements.status.textContent = message;
    elements.statusBar.dataset.mood = mood;
  }

  function setQuip(options) {
    elements.quip.textContent = options[Math.floor(Math.random() * options.length)];
  }

  function markGlyph(mark) {
    return mark === X ? "×" : "○";
  }

  function selectPlayerMark(mark) {
    if (![X, O].includes(mark) || mark === humanMark) return;
    humanMark = mark;
    houseMark = mark === X ? O : X;
    startRound();
  }

  function selectFirstPlayer(player) {
    if (!["human", "house"].includes(player)) return;
    const startsFirst = player === "human";
    if (startsFirst === humanStarts) return;
    humanStarts = startsFirst;
    startRound();
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 1900);
  }

  function playTone(frequency, duration, type, volume) {
    if (!state.soundOn) return;
    try {
      audioContext ||= new AudioContext();
      if (audioContext.state === "suspended") audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch {
      showToast("Audio is unavailable in this browser.");
    }
  }

  function playWinSound() {
    playTone(580, 0.14, "sine", 0.035);
    setTimeout(() => playTone(740, 0.2, "sine", 0.025), 100);
  }

  function playLoseSound() {
    if (!state.soundOn) return;
    try {
      audioContext ||= new AudioContext();
      if (audioContext.state === "suspended") audioContext.resume();
      const now = audioContext.currentTime;
      const notes = [
        { start: 0.0, freq: 293.66, endFreq: 277.18, dur: 0.28 }, // D4 -> C#4
        { start: 0.3, freq: 277.18, endFreq: 261.63, dur: 0.28 }, // C#4 -> C4
        { start: 0.6, freq: 261.63, endFreq: 246.94, dur: 0.28 }, // C4 -> B3
        { start: 0.9, freq: 246.94, endFreq: 220.0, dur: 0.72 },  // B3 -> A3 (wah-waaaah)
      ];
      notes.forEach(({ start, freq, endFreq, dur }) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now + start);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.linearRampToValueAtTime(0.08, now + start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(audioContext.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
    } catch {
      showToast("Audio is unavailable in this browser.");
    }
  }

  function playCorrectionSound() {
    playTone(740, 0.08, "sine", 0.025);
    setTimeout(() => playTone(520, 0.16, "triangle", 0.025), 90);
  }

  elements.cells.forEach((cell) => {
    cell.addEventListener("click", () => makeHumanMove(Number(cell.dataset.cell)));
  });
  elements.markButtons.forEach((button) => {
    button.addEventListener("click", () => selectPlayerMark(button.dataset.playerMark));
  });
  elements.firstMoveButtons.forEach((button) => {
    button.addEventListener("click", () => selectFirstPlayer(button.dataset.firstPlayer));
  });
  elements.newGame.addEventListener("click", startRound);
  elements.undo.addEventListener("click", undoMove);
  elements.resetStats.addEventListener("click", resetScoreboard);
  elements.reportBug.addEventListener("click", reportBug);
  elements.help.addEventListener("click", () => elements.dialog.showModal());
  elements.closeDialog.addEventListener("click", () => elements.dialog.close());
  elements.okDialog.addEventListener("click", () => elements.dialog.close());
  elements.resultClose.addEventListener("click", () => elements.resultDialog.close());
  elements.resultDismiss.addEventListener("click", handleDismissTap);
  elements.resultRematch.addEventListener("click", startRound);
  elements.resultDialog.addEventListener("click", (event) => {
    if (event.target === elements.resultDialog) elements.resultDialog.close();
  });
  const THEME_KEY = "nice-try-theme-v1";

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    if (elements.theme) {
      elements.theme.textContent = isDark ? "☀" : "◐";
      elements.theme.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
      elements.theme.title = isDark ? "Switch to light mode" : "Switch to dark mode";
      elements.theme.setAttribute("aria-pressed", String(isDark));
    }
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Ignore storage errors.
    }
  }

  let initialTheme = "light";
  try {
    initialTheme = localStorage.getItem(THEME_KEY) || "light";
  } catch {
    initialTheme = "light";
  }
  applyTheme(initialTheme);

  if (elements.theme) {
    elements.theme.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      playTone(next === "dark" ? 320 : 520, 0.06, "sine", 0.025);
    });
  }

  elements.sound.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    render();
    if (state.soundOn) playTone(620, 0.08, "sine", 0.03);
  });
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });

  startRound();
})();
