(() => {
  "use strict";

  const SIZE = 16;
  const TOTAL = SIZE * SIZE;
  const EMPTY = "#ffffff";
  const STORAGE_KEY = "pixelreplay_project_v1";

  const grid = document.getElementById("pixel-grid");
  const palette = document.getElementById("palette");
  const customColor = document.getElementById("custom-color");
  const selectedColourLabel = document.getElementById("selected-colour");
  const pixelCount = document.getElementById("pixel-count");
  const saveStatus = document.getElementById("save-status");
  const undoBtn = document.getElementById("undo-btn");
  const redoBtn = document.getElementById("redo-btn");
  const clearBtn = document.getElementById("clear-btn");
  const replayBtn = document.getElementById("replay-btn");
  const stopBtn = document.getElementById("stop-btn");
  const speedSelect = document.getElementById("speed-select");
  const replayStatus = document.getElementById("replay-status");
  const paintTool = document.getElementById("paint-tool");
  const eraserTool = document.getElementById("eraser-tool");

  let board = Array(TOTAL).fill(EMPTY);
  let selectedColor = "#111827";
  let activeTool = "paint";
  let undoStack = [];
  let redoStack = [];
  let replayLog = [];
  let drawing = false;
  let currentStroke = null;
  let replaying = false;
  let replayTimer = null;
  let replayToken = 0;

  // Create 256 cells once; all pointer handling is delegated to the grid.
  function buildGrid() {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < TOTAL; i++) {
      const cell = document.createElement("div");
      cell.className = "pixel";
      cell.dataset.index = String(i);
      cell.setAttribute("role", "gridcell");
      fragment.appendChild(cell);
    }
    grid.appendChild(fragment);
    renderBoard();
  }

  function renderBoard() {
    const cells = grid.children;
    let coloured = 0;
    for (let i = 0; i < TOTAL; i++) {
      cells[i].style.backgroundColor = board[i];
      if (board[i] !== EMPTY) coloured++;
    }
    pixelCount.textContent = `${coloured} coloured pixels`;
    selectedColourLabel.textContent = selectedColor.toUpperCase();
    undoBtn.disabled = replaying || undoStack.length === 0;
    redoBtn.disabled = replaying || redoStack.length === 0;
    clearBtn.disabled = replaying;
    replayBtn.disabled = replaying || replayLog.length === 0;
    paintTool.disabled = replaying;
    eraserTool.disabled = replaying;
    palette.querySelectorAll("button").forEach(button => button.disabled = replaying);
    customColor.disabled = replaying;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        board, undoStack, redoStack, replayLog, selectedColor
      }));
      saveStatus.textContent = "All changes saved";
    } catch (error) {
      saveStatus.textContent = "Could not save";
      console.error("PixelReplay save failed:", error);
    }
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.board) && saved.board.length === TOTAL) {
        board = saved.board;
        undoStack = Array.isArray(saved.undoStack) ? saved.undoStack : [];
        redoStack = Array.isArray(saved.redoStack) ? saved.redoStack : [];
        replayLog = Array.isArray(saved.replayLog) ? saved.replayLog : [];
        if (typeof saved.selectedColor === "string") selectedColor = saved.selectedColor;
        customColor.value = selectedColor;
      }
    } catch (error) {
      console.warn("Saved PixelReplay data could not be loaded:", error);
    }
  }

  function getCellFromEvent(event) {
    const cell = event.target.closest(".pixel");
    if (!cell || !grid.contains(cell)) return null;
    return cell;
  }

  function paintCell(index) {
    if (!drawing || !currentStroke || replaying) return;
    const colour = activeTool === "eraser" ? EMPTY : selectedColor;

    // Save the original colour only once per cell in this stroke.
    if (!currentStroke.has(index)) {
      currentStroke.set(index, {
        index,
        before: board[index],
        after: colour
      });
    } else {
      // Re-entering a cell changes its final colour, not its original colour.
      currentStroke.get(index).after = colour;
    }

    board[index] = colour;
    grid.children[index].style.backgroundColor = colour;
    updateCount();
  }

  function startStroke(event) {
    if (replaying || event.button !== 0) return;
    const cell = getCellFromEvent(event);
    if (!cell) return;
    event.preventDefault();
    drawing = true;
    currentStroke = new Map();
    paintCell(Number(cell.dataset.index));
  }

  function moveStroke(event) {
    if (!drawing || replaying) return;
    const cell = getCellFromEvent(event);
    if (cell) paintCell(Number(cell.dataset.index));
  }

  function finishStroke() {
    if (!drawing) return;
    drawing = false;
    if (currentStroke && currentStroke.size > 0) {
      const changes = [...currentStroke.values()].filter(change => change.before !== change.after);
      if (changes.length) {
        const action = { changes };
        undoStack.push(action);
        redoStack = []; // A new edit discards the redo branch.
        replayLog.push(action);
        saveState();
      }
    }
    currentStroke = null;
    renderBoard();
  }

  function applyAction(action, direction) {
    const changes = direction === "undo" ? [...action.changes].reverse() : action.changes;
    for (const change of changes) {
      board[change.index] = direction === "undo" ? change.before : change.after;
    }
  }

  function undo() {
    if (replaying || !undoStack.length) return;
    const action = undoStack.pop();
    applyAction(action, "undo");
    redoStack.push(action);
    replayLog.pop();
    renderBoard();
    saveState();
  }

  function redo() {
    if (replaying || !redoStack.length) return;
    const action = redoStack.pop();
    applyAction(action, "redo");
    undoStack.push(action);
    replayLog.push(action);
    renderBoard();
    saveState();
  }

  function updateCount() {
    const count = board.reduce((sum, colour) => sum + (colour !== EMPTY ? 1 : 0), 0);
    pixelCount.textContent = `${count} coloured pixels`;
  }

  function setTool(tool) {
    if (replaying) return;
    activeTool = tool;
    paintTool.classList.toggle("active", tool === "paint");
    eraserTool.classList.toggle("active", tool === "eraser");
    paintTool.setAttribute("aria-pressed", String(tool === "paint"));
    eraserTool.setAttribute("aria-pressed", String(tool === "eraser"));
  }

  function setColour(colour) {
    if (replaying) return;
    selectedColor = colour;
    setTool("paint");
    palette.querySelectorAll(".swatch").forEach(button => {
      button.classList.toggle("selected", button.dataset.color.toLowerCase() === colour.toLowerCase());
    });
    customColor.value = colour;
    selectedColourLabel.textContent = colour.toUpperCase();
    saveState();
  }

  function clearBoard() {
    stopReplay(false);
    drawing = false;
    currentStroke = null;
    const changes = [];
    for (let i = 0; i < TOTAL; i++) {
      if (board[i] !== EMPTY) {
        changes.push({ index: i, before: board[i], after: EMPTY });
        board[i] = EMPTY;
      }
    }
    if (changes.length) {
      const action = { changes };
      undoStack.push(action);
      redoStack = [];
      replayLog.push(action);
    }
    renderBoard();
    saveState();
    replayStatus.textContent = "Board cleared.";
  }

  function stopReplay(restoreOriginal = false) {
    if (!replaying) return;
    replayToken++;
    if (replayTimer !== null) clearTimeout(replayTimer);
    replayTimer = null;
    replaying = false;
    if (restoreOriginal && replayOriginalBoard) board = replayOriginalBoard.slice();
    replayOriginalBoard = null;
    stopBtn.disabled = true;
    replayStatus.textContent = "Replay stopped.";
    renderBoard();
    saveState();
  }

  let replayOriginalBoard = null;

  function replayArtwork() {
    if (replaying || replayLog.length === 0) return;
    drawing = false;
    currentStroke = null;
    const actions = replayLog.map(action => action.changes.map(change => ({ ...change })));
    const sequence = actions.flat();
    replayOriginalBoard = board.slice();
    board = Array(TOTAL).fill(EMPTY);
    replaying = true;
    const token = ++replayToken;
    let position = 0;
    stopBtn.disabled = false;
    replayStatus.textContent = `Replaying 0 / ${sequence.length} pixel changes…`;
    renderBoard();

    function next() {
      if (!replaying || token !== replayToken) return;
      if (position >= sequence.length) {
        replaying = false;
        replayTimer = null;
        replayOriginalBoard = null;
        stopBtn.disabled = true;
        replayStatus.textContent = "Replay complete!";
        renderBoard();
        saveState();
        return;
      }
      const change = sequence[position++];
      board[change.index] = change.after;
      grid.children[change.index].style.backgroundColor = change.after;
      updateCount();
      replayStatus.textContent = `Replaying ${position} / ${sequence.length} pixel changes…`;
      const speed = Number(speedSelect.value);
      replayTimer = setTimeout(next, Math.max(12, 48 / speed));
    }
    next();
  }

  // Pointer listeners are attached only to the parent grid.
  grid.addEventListener("pointerdown", startStroke);
  grid.addEventListener("pointermove", moveStroke);
  window.addEventListener("pointerup", finishStroke);
  window.addEventListener("pointercancel", finishStroke);
  window.addEventListener("blur", finishStroke);

  palette.addEventListener("click", event => {
    const button = event.target.closest("[data-color]");
    if (button) setColour(button.dataset.color);
  });
  customColor.addEventListener("input", event => setColour(event.target.value));
  paintTool.addEventListener("click", () => setTool("paint"));
  eraserTool.addEventListener("click", () => setTool("eraser"));
  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);
  clearBtn.addEventListener("click", clearBoard);
  replayBtn.addEventListener("click", replayArtwork);
  stopBtn.addEventListener("click", () => stopReplay(true));

  document.addEventListener("keydown", event => {
    const tag = event.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undo();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      redo();
    }
  });

  loadState();
  buildGrid();
  renderBoard();
  setColour(selectedColor);
  saveStatus.textContent = "All changes saved";
})();
