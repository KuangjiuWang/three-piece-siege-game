# 4x4 Three-Piece Siege

A local two-player web game implemented from the supplied rule document and the confirmed clarifications.

## Run

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://127.0.0.1:5173/`.

## Verify

```powershell
npm test
npm run build
```

For a clean-room check of the current implementation, run the one-command script:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\reproduce.ps1
```

The script installs the locked dependencies, runs the rules-engine tests, and performs a
production build for the playable game.

## Windows Desktop App

Download the current Windows installer from the [GitHub Releases page](https://github.com/KuangjiuWang/three-piece-siege-game/releases).

To build the installer locally:

```powershell
npm run build:desktop
```

This requires Rust and the Microsoft C++ Build Tools. Pushing a `v*` tag builds and publishes the same installer through GitHub Actions.

## Rule Decisions Confirmed During Development

- After a relocation, inspect only the moved piece's row and column.
- A capture is mandatory whenever exactly one valid capture is available.
- When both inspected lines are valid, the moving player chooses one and only one target is removed.
- A player with no legal relocation loses immediately.
- A full position (board plus active player) is drawn on its third occurrence; capture and
  immobility losses take priority over the repetition draw.

## Structure

- `src/game/board.ts`: board data and coordinate helpers.
- `src/game/moves.ts`: legal relocation queries and validation.
- `src/game/capture.ts`: the exact three-piece capture predicate.
- `src/game/winner.ts`: two-piece and no-legal-move outcomes.
- `src/game/gameEngine.ts`: pure deterministic action-to-state transitions.
- `src/game/__tests__/gameEngine.test.ts`: automated rules regression tests.
- `src/App.tsx`: click-driven UI that consumes the engine without duplicating rules.

The history records every completed turn, including any selected capture and a state snapshot, so undo, replay, AI, and network synchronization can be added later.
