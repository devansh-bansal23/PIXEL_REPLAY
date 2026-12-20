# PixelReplay — 16×16 Pixel Art Studio

A browser-based pixel art editor built with **HTML, CSS and Vanilla JavaScript**. Paint on a 16×16 DOM grid, undo and redo grouped strokes, and replay your artwork as a time-lapse.

## Features

- 16×16 grid (256 cells) generated dynamically with JavaScript.
- Click and pointer-drag painting using delegated Pointer Events.
- Preset palette, custom colour picker and eraser.
- Grouped stroke Undo/Redo with Ctrl+Z and Ctrl+Y.
- New edits clear the redo branch.
- Animated chronological replay at 1×, 2× and 4×.
- Editing controls disabled during replay; Stop cancels playback.
- Board and action history saved in localStorage.
- Clear Board action.
- Responsive layout.

## Prerequisites

Open `index.html` with VS Code Live Server, or open it directly in a modern browser.

## Data structures

The board is an array of 256 colour strings. Each completed drag is stored as one action:
`{ changes: [{ index, before, after }, ...] }`.

`undoStack` stores applied actions. `redoStack` stores actions removed by Undo. A new stroke pushes one action to `undoStack` and empties `redoStack`. A `Map` in the active stroke records each cell's original colour only once; revisiting a cell updates only its final `after` colour.

`replayLog` is a separate chronological list of currently applied actions. Undo removes the latest action from this timeline; Redo adds it back. Replay reads this log, not the undo stack, clears the display and applies each recorded cell change in order. Playback speed is read before each scheduled step, so changing the speed affects subsequent steps. Stop cancels the pending timer. Clear Board cancels replay before clearing the board.

## README questions

### 1. When dragging across five cells, what is pushed to undoStack? What if a cell is crossed twice?

One action object containing a `changes` array is pushed when the pointer is released. Each entry contains the cell `index`, its original `before` colour and final `after` colour. The active stroke uses a `Map` keyed by cell index. The first visit captures `before`; later visits update only `after`, preserving the original colour.

### 2. Does Replay read undoStack? What happens if speed changes or Clear is pressed?

Replay reads the separate `replayLog`, which represents the currently applied actions in chronological order. The speed selector is checked before each scheduled replay step, so a changed speed affects the next step. Clear cancels the pending replay timer before clearing the board, preventing delayed paint operations.

## Screenshots
[PixelReplay overview](assets/overview.png)
[PixelReplay artwork](assets/artwork.png)
[PixelReplay replay](assets/replay.png)

## Limitations

This is a lightweight browser-based learning project. Artwork and history are stored in the current browser's localStorage and are not synced across devices.
