(() => {
  "use strict";

  const LEVELS = [
    {
      title: "The First Echo",
      subtitle: "A little help from your past.",
      mission: "Reach the exit. Leave your echo on the switch to open the sealed door.",
      hint: "Walk onto the violet switch, rewind, then let your echo wait there while you take the lower passage.",
      gates: { D: "A" },
      map: [
        "#########",
        "#@..A...#",
        "#...#..X#",
        "#...#...#",
        "#.D.....#",
        "#.......#",
        "#########",
      ],
    },
    {
      title: "The Relay",
      subtitle: "One echo opens the way for the next.",
      mission: "Hold both switches at once. The two doors answer to different echoes.",
      hint: "Make an echo finish on A. In the next loop, pass through D and make a second echo finish on B.",
      gates: { D: "A", E: "B" },
      map: [
        "###########",
        "#@..A....X#",
        "#.###.###.#",
        "#...#.....#",
        "###D###E###",
        "#.........#",
        "#.###.###.#",
        "#...B.....#",
        "###########",
      ],
    },
    {
      title: "The Long Way Back",
      subtitle: "Two loops. One narrow window.",
      mission: "Open the lower gate with A, then leave a second echo on B to reach the exit.",
      hint: "The first echo must hold A while you travel down and around to B. Your next loop can use both echoes.",
      gates: { D: "A", E: "B" },
      map: [
        "#############",
        "#@..A......X#",
        "#.###.#####.#",
        "#...#.......#",
        "###D#####E###",
        "#...........#",
        "#.###.###.#.#",
        "#...B.....#.#",
        "#############",
      ],
    },
  ];

  const SAVE_KEY = "echo-shift-progress-v1";
  const MAX_ECHOES = 3;
  const DIRECTIONS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
    wait: [0, 0],
  };
  const $ = (selector) => document.querySelector(selector);

  const elements = {
    board: $("#game-board"),
    levelIndex: $("#level-index"),
    levelTitle: $("#level-title"),
    levelSubtitle: $("#level-subtitle"),
    chamberNumber: $("#chamber-number"),
    moveCount: $("#move-count"),
    runState: $("#run-state"),
    mission: $("#mission-text"),
    echoCount: $("#echo-count"),
    echoSlots: $("#echo-slots"),
    echoNote: $("#echo-note"),
    rewind: $("#rewind-button"),
    undo: $("#undo-button"),
    restart: $("#restart-button"),
    dialog: $("#game-dialog"),
    dialogEyebrow: $("#dialog-eyebrow"),
    dialogTitle: $("#dialog-title"),
    dialogContent: $("#dialog-content"),
    dialogActions: $("#dialog-actions"),
    toast: $("#toast"),
    soundIcon: $("#sound-icon"),
  };

  const stored = readSave();
  const state = {
    levelIndex: 0,
    start: null,
    player: null,
    echoes: [],
    draft: [],
    undoStack: [],
    won: false,
    unlocked: stored.unlocked,
    best: stored.best,
    sound: stored.sound,
  };
  let toastTimer;
  let audioContext;

  function readSave() {
    try {
      const value = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
      return {
        unlocked: Math.max(0, Math.min(LEVELS.length - 1, Number(value.unlocked) || 0)),
        best: value.best && typeof value.best === "object" ? value.best : {},
        sound: value.sound === true,
      };
    } catch {
      return { unlocked: 0, best: {}, sound: false };
    }
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        unlocked: state.unlocked,
        best: state.best,
        sound: state.sound,
      }));
    } catch {
      showToast("Progress could not be saved in this browser.");
    }
  }

  function currentLevel() {
    return LEVELS[state.levelIndex];
  }

  function findTile(tile) {
    const map = currentLevel().map;
    for (let y = 0; y < map.length; y += 1) {
      const x = map[y].indexOf(tile);
      if (x !== -1) return { x, y };
    }
    return null;
  }

  function samePosition(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function positionKey(position) {
    return `${position.x},${position.y}`;
  }

  function tileAt(position) {
    return currentLevel().map[position.y]?.[position.x] ?? "#";
  }

  function echoPosition(echo) {
    return echo.path[Math.min(echo.index, echo.path.length - 1)];
  }

  function entitiesOnPlate(plate) {
    if (tileAt(state.player) === plate) return true;
    return state.echoes.some((echo) => tileAt(echoPosition(echo)) === plate);
  }

  function isGateOpen(gate) {
    const controller = currentLevel().gates[gate];
    return Boolean(controller && entitiesOnPlate(controller));
  }

  function canEnter(position) {
    const tile = tileAt(position);
    if (tile === "#" || tile === undefined) return false;
    return !(Object.hasOwn(currentLevel().gates, tile) && !isGateOpen(tile));
  }

  function setLevel(index) {
    if (index < 0 || index > state.unlocked || index >= LEVELS.length) return;
    state.levelIndex = index;
    const start = findTile("@");
    state.start = { ...start };
    state.player = { ...start };
    state.echoes = [];
    state.draft = [{ ...start }];
    state.undoStack = [];
    state.won = false;
    render();
  }

  function snapshot() {
    return {
      player: { ...state.player },
      echoes: state.echoes.map((echo) => ({ path: echo.path, index: echo.index })),
      draft: state.draft.map((position) => ({ ...position })),
      won: state.won,
    };
  }

  function takeTurn(direction) {
    if (state.won) return;
    const [dx, dy] = DIRECTIONS[direction] || DIRECTIONS.wait;
    const target = { x: state.player.x + dx, y: state.player.y + dy };
    const canMove = direction === "wait" || canEnter(target);
    if (!canMove && direction !== "wait") {
      playTone(135, 0.045, "sine", 0.018);
      return;
    }

    state.undoStack.push(snapshot());
    if (state.undoStack.length > 100) state.undoStack.shift();
    if (canMove) state.player = target;
    state.draft.push({ ...state.player });
    state.echoes.forEach((echo) => {
      echo.index = Math.min(echo.index + 1, echo.path.length - 1);
    });

    if (tileAt(state.player) === "X") {
      finishLevel();
      return;
    }
    playTone(direction === "wait" ? 280 : 390, 0.045, "sine", 0.018);
    render();
  }

  function rewind() {
    if (state.won) return;
    if (state.draft.length < 3) {
      showToast("Take a few steps before making an echo.");
      return;
    }
    if (state.echoes.length >= MAX_ECHOES) {
      showToast("Three echoes are already in this chamber. Restart to clear them.");
      return;
    }

    const path = state.draft.map((position) => ({ ...position }));
    state.echoes.push({ path, index: 0 });
    state.echoes.forEach((echo) => { echo.index = 0; });
    state.player = { ...state.start };
    state.draft = [{ ...state.start }];
    state.undoStack = [];
    playTone(520, 0.12, "triangle", 0.04);
    showToast(`Loop rewound · Echo ${String(state.echoes.length).padStart(2, "0")} created`);
    render();
  }

  function undo() {
    if (!state.undoStack.length || state.won) return;
    const previous = state.undoStack.pop();
    state.player = previous.player;
    state.echoes = previous.echoes.map((echo) => ({ path: echo.path, index: echo.index }));
    state.draft = previous.draft;
    state.won = previous.won;
    render();
  }

  function restart() {
    const start = { ...state.start };
    state.player = start;
    state.echoes = [];
    state.draft = [start];
    state.undoStack = [];
    state.won = false;
    render();
    showToast("Chamber reset · echoes cleared");
  }

  function finishLevel() {
    state.won = true;
    const steps = state.draft.length - 1;
    const previousBest = Number(state.best[state.levelIndex]);
    if (!previousBest || steps < previousBest) state.best[state.levelIndex] = steps;
    state.unlocked = Math.max(state.unlocked, Math.min(LEVELS.length - 1, state.levelIndex + 1));
    save();
    render();
    playWinSound();
    const finalLevel = state.levelIndex === LEVELS.length - 1;
    openDialog({
      eyebrow: "CHAMBER CLEARED",
      title: finalLevel ? "You found your way out." : "A path through time.",
      content: `<p>You escaped <strong>${escapeHtml(currentLevel().title)}</strong> in <strong>${steps} steps</strong> with ${state.echoes.length} ${state.echoes.length === 1 ? "echo" : "echoes"}.</p><p>${finalLevel ? "The vault is quiet again. Your best run is saved on this device." : "The next chamber is ready when you are."}</p>`,
      actions: finalLevel
        ? [{ label: "PLAY AGAIN", action: () => setLevel(0), primary: true }]
        : [
            { label: "REPLAY", action: () => restart() },
            { label: "NEXT CHAMBER", action: () => setLevel(state.levelIndex + 1), primary: true },
          ],
    });
  }

  function render() {
    const level = currentLevel();
    const rows = level.map.length;
    const cols = level.map[0].length;
    elements.board.style.setProperty("--cols", cols);
    elements.board.style.setProperty("--rows", rows);
    elements.board.setAttribute("aria-rowcount", String(rows));
    elements.board.setAttribute("aria-colcount", String(cols));
    elements.board.replaceChildren();

    const echoAt = new Map();
    state.echoes.forEach((echo, index) => {
      const key = positionKey(echoPosition(echo));
      const list = echoAt.get(key) || [];
      list.push(index);
      echoAt.set(key, list);
    });
    const playerKey = positionKey(state.player);

    level.map.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        const position = { x, y };
        const key = positionKey(position);
        const cell = document.createElement("div");
        cell.className = "tile";
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", tileLabel(tile, position, key, playerKey, echoAt));
        if (tile === "#") cell.classList.add("wall");
        else cell.classList.add("floor");
        if (Object.hasOwn(level.gates, tile)) {
          cell.classList.remove("floor");
          cell.classList.add("door");
          if (isGateOpen(tile)) cell.classList.add("open");
        }
        if (/^[A-C]$/.test(tile)) {
          cell.classList.remove("floor");
          cell.classList.add("plate");
          if (entitiesOnPlate(tile)) cell.classList.add("occupied");
          const label = document.createElement("span");
          label.className = "plate-label";
          label.textContent = tile;
          cell.append(label);
        }
        if (tile === "X") {
          cell.classList.remove("floor");
          cell.classList.add("exit");
          const ring = document.createElement("span");
          ring.className = "exit-ring";
          cell.append(ring);
        }
        const echoesHere = echoAt.get(key) || [];
        const hasPlayer = key === playerKey;
        if (echoesHere.length || hasPlayer) {
          if (echoesHere.length > 1 || (echoesHere.length && hasPlayer)) cell.classList.add("avatar-stack");
          echoesHere.slice(-1).forEach((echoIndex) => {
            const avatar = document.createElement("span");
            avatar.className = "avatar echo";
            avatar.setAttribute("aria-hidden", "true");
            cell.append(avatar);
          });
          if (hasPlayer) {
            const avatar = document.createElement("span");
            avatar.className = "avatar player";
            avatar.setAttribute("aria-hidden", "true");
            cell.append(avatar);
          }
          if (echoesHere.length > 1) {
            const badge = document.createElement("span");
            badge.className = "echo-badge";
            badge.textContent = String(echoesHere.length);
            cell.append(badge);
          }
        }
        elements.board.append(cell);
      });
    });

    elements.levelIndex.textContent = String(state.levelIndex + 1).padStart(2, "0");
    elements.levelTitle.textContent = level.title;
    elements.levelSubtitle.textContent = level.subtitle;
    elements.chamberNumber.textContent = String(state.levelIndex + 1).padStart(2, "0");
    elements.moveCount.textContent = `${String(state.draft.length - 1).padStart(2, "0")} STEPS`;
    elements.runState.textContent = state.won ? "LOOP COMPLETE" : "LIVE LOOP";
    elements.mission.textContent = level.mission;
    elements.echoCount.textContent = String(state.echoes.length).padStart(2, "0");
    elements.echoSlots.replaceChildren();
    for (let index = 0; index < MAX_ECHOES; index += 1) {
      const slot = document.createElement("span");
      slot.className = `echo-slot${index < state.echoes.length ? " filled" : ""}`;
      slot.setAttribute("aria-label", index < state.echoes.length ? `Echo ${index + 1} created` : `Echo slot ${index + 1} empty`);
      slot.textContent = index < state.echoes.length ? "● · ·" : String(index + 1).padStart(2, "0");
      if (index < state.echoes.length) slot.classList.add("slot-wave");
      elements.echoSlots.append(slot);
    }
    elements.echoNote.textContent = state.echoes.length
      ? `${state.echoes.length} echo${state.echoes.length === 1 ? "" : "es"} replaying your past path.`
      : "Your first echo is waiting to be made.";
    elements.rewind.disabled = state.draft.length < 3 || state.echoes.length >= MAX_ECHOES || state.won;
    elements.undo.disabled = !state.undoStack.length || state.won;
    elements.restart.disabled = state.draft.length === 1 && state.echoes.length === 0;
    elements.soundIcon.textContent = state.sound ? "♫" : "♩";
    $("#sound-button").setAttribute("aria-pressed", String(state.sound));
    $("#sound-button").title = state.sound ? "Turn sound off" : "Turn sound on";
  }

  function tileLabel(tile, position, key, playerKey, echoAt) {
    const labels = { "#": "wall", ".": "floor", "@": "starting tile", X: "exit", D: "door", E: "door" };
    let label = labels[tile] || (tile >= "A" && tile <= "C" ? `switch ${tile}` : "floor");
    if (tile === "D" || tile === "E") label = isGateOpen(tile) ? "open door" : "closed door";
    if (echoAt.has(key)) label += `, echo${echoAt.get(key).length > 1 ? `es ${echoAt.get(key).length}` : ""}`;
    if (key === playerKey) label += ", you";
    return `${label}, row ${position.y + 1}, column ${position.x + 1}`;
  }

  function openDialog({ eyebrow, title, content, actions = [] }) {
    elements.dialogEyebrow.textContent = eyebrow;
    elements.dialogTitle.textContent = title;
    elements.dialogContent.innerHTML = content;
    elements.dialogActions.replaceChildren();
    actions.forEach(({ label, action, primary }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `dialog-action${primary ? " primary" : ""}`;
      button.textContent = label;
      button.addEventListener("click", () => {
        elements.dialog.close();
        action();
      }, { once: true });
      elements.dialogActions.append(button);
    });
    elements.dialog.showModal();
  }

  function showLevels() {
    const entries = LEVELS.map((level, index) => {
      const locked = index > state.unlocked;
      const best = state.best[index] ? ` · BEST ${state.best[index]}` : "";
      return `<li><strong>${String(index + 1).padStart(2, "0")} — ${escapeHtml(level.title)}</strong>${locked ? " <span>(locked)</span>" : `${best} <span>· ${escapeHtml(level.subtitle)}</span>`}</li>`;
    }).join("");
    openDialog({
      eyebrow: "CHAMBER SELECT",
      title: "Choose your loop.",
      content: `<p>Clear a chamber to unlock the next one. Your best step count stays on this device.</p><ul>${entries}</ul>`,
      actions: LEVELS.map((level, index) => ({
        label: index <= state.unlocked ? `${String(index + 1).padStart(2, "0")} · ${level.title.toUpperCase()}` : `${String(index + 1).padStart(2, "0")} · LOCKED`,
        action: () => setLevel(index),
        primary: index === state.levelIndex,
      })).filter((_, index) => index <= state.unlocked),
    });
  }

  function showHelp() {
    openDialog({
      eyebrow: "FIELD NOTES",
      title: "How to play",
      content: `<p>Every move advances time for you and every echo. Rewind turns your path into a ghost that repeats those same moves on your next loop.</p>
        <ul>
          <li><strong>Move:</strong> WASD or arrow keys. On phones, use the on-screen arrows.</li>
          <li><strong>Wait:</strong> Space (or the center dot) spends one turn without moving.</li>
          <li><strong>Rewind:</strong> R (or the mint button) resets you to the start and creates an echo from your path.</li>
          <li><strong>Switches:</strong> An echo or you can hold a switch. Doors stay open while its matching switch is occupied.</li>
          <li><strong>Undo:</strong> Z or the undo button takes back your last step. Restart clears the chamber's echoes.</li>
        </ul>
        <p>Echoes freeze on the final tile in their path. You can make up to three in a chamber.</p>`,
      actions: [{ label: "GOT IT", action: () => {}, primary: true }],
    });
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 2100);
  }

  function playTone(frequency, duration, type = "sine", volume = 0.025) {
    if (!state.sound) return;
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
      showToast("Sound is unavailable in this browser.");
    }
  }

  function playWinSound() {
    playTone(520, 0.22, "triangle", 0.04);
    setTimeout(() => playTone(780, 0.32, "triangle", 0.035), 100);
  }

  document.addEventListener("keydown", (event) => {
    if (elements.dialog.open) {
      if (event.key === "Escape") elements.dialog.close();
      return;
    }
    const key = event.key.toLowerCase();
    const movement = {
      arrowup: "up", w: "up",
      arrowdown: "down", s: "down",
      arrowleft: "left", a: "left",
      arrowright: "right", d: "right",
      " ": "wait",
    };
    if (movement[key]) {
      event.preventDefault();
      takeTurn(movement[key]);
    } else if (key === "r") {
      rewind();
    } else if (key === "z" || (key === "backspace" && event.ctrlKey)) {
      event.preventDefault();
      undo();
    }
  });

  document.querySelectorAll("[data-move]").forEach((button) => {
    button.addEventListener("click", () => takeTurn(button.dataset.move));
  });
  elements.rewind.addEventListener("click", rewind);
  elements.undo.addEventListener("click", undo);
  elements.restart.addEventListener("click", restart);
  $("#levels-button").addEventListener("click", showLevels);
  $("#help-button").addEventListener("click", showHelp);
  $("#dialog-close").addEventListener("click", () => elements.dialog.close());
  $("#sound-button").addEventListener("click", () => {
    state.sound = !state.sound;
    save();
    render();
    if (state.sound) playTone(620, 0.08, "sine", 0.025);
  });

  setLevel(0);
})();
