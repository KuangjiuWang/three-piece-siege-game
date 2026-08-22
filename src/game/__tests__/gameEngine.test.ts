import { describe, expect, it } from "vitest";
import {
  applyAction,
  createBoardFromPlacements,
  createEmptyBoard,
  createInitialGameState,
  findCaptureCandidatesForMovedPiece,
  getAllLegalRelocations,
  getCell,
  getLegalDestinations,
  gamePositionKey,
  validateRelocateAction,
  type Board,
  type GameState,
  type PieceId,
  type Player,
} from "..";

function place(pieceId: PieceId, row: number, col: number) {
  return { pieceId, position: { row, col } };
}

function stateWith(board: Board, activePlayer: Player = "black"): GameState {
  return {
    board,
    activePlayer,
    turnNumber: 1,
    phase: "awaitingMove",
    pendingTurn: null,
    outcome: null,
    repetitionCounts: { [gamePositionKey(board, activePlayer)]: 1 },
    history: [],
    lastCompletedTurn: null,
  };
}

const normalCaptureBoard = createBoardFromPlacements([
  place("B1", 1, 2),
  place("B2", 2, 1),
  place("B3", 4, 1),
  place("B4", 4, 2),
  place("W1", 2, 3),
  place("W2", 1, 1),
  place("W3", 1, 4),
  place("W4", 4, 4),
]);

describe("initial state and basic movement", () => {
  it("creates the documented initial position with black to move", () => {
    const state = createInitialGameState();
    expect(state.activePlayer).toBe("black");
    expect(state.turnNumber).toBe(1);
    expect(getCell(state.board, { row: 1, col: 1 })).toBe("W1");
    expect(getCell(state.board, { row: 4, col: 4 })).toBe("B4");
    expect(getAllLegalRelocations(state.board, "black")).toHaveLength(4);
  });

  it("moves one active-player piece and advances the turn when there is no capture", () => {
    const initial = createInitialGameState();
    const result = applyAction(initial, {
      type: "relocate",
      from: { row: 4, col: 1 },
      to: { row: 3, col: 1 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.activePlayer).toBe("white");
    expect(result.state.turnNumber).toBe(2);
    expect(getCell(result.state.board, { row: 4, col: 1 })).toBeNull();
    expect(getCell(result.state.board, { row: 3, col: 1 })).toBe("B1");
    expect(result.state.history).toHaveLength(1);
  });

  it("does not mutate the previous state and rejects a repeated move", () => {
    const initial = createInitialGameState();
    const action = { type: "relocate" as const, from: { row: 4, col: 1 }, to: { row: 3, col: 1 } };
    const result = applyAction(initial, action);
    expect(result.ok).toBe(true);
    expect(getCell(initial.board, { row: 4, col: 1 })).toBe("B1");

    if (!result.ok) return;
    const repeated = applyAction(result.state, action);
    expect(repeated.ok).toBe(false);
    if (!repeated.ok) expect(repeated.error.code).toBe("ORIGIN_EMPTY");
  });

  it("exhaustively recognises orthogonal one-step movement across all 16 origins and destinations", () => {
    for (let fromRow = 1; fromRow <= 4; fromRow += 1) {
      for (let fromCol = 1; fromCol <= 4; fromCol += 1) {
        for (let toRow = 1; toRow <= 4; toRow += 1) {
          for (let toCol = 1; toCol <= 4; toCol += 1) {
            const board = createBoardFromPlacements([place("B1", fromRow, fromCol)]);
            const validation = validateRelocateAction(board, "black", {
              type: "relocate",
              from: { row: fromRow, col: fromCol },
              to: { row: toRow, col: toCol },
            });
            const expected = Math.abs(fromRow - toRow) + Math.abs(fromCol - toCol) === 1;
            expect(validation.ok).toBe(expected);
          }
        }
      }
    }
  });

  it("covers all ordinary invalid movement cases", () => {
    const state = createInitialGameState();
    const cases = [
      [{ type: "relocate", from: { row: 0, col: 1 }, to: { row: 1, col: 1 } }, "ORIGIN_OUT_OF_BOUNDS"],
      [{ type: "relocate", from: { row: 4, col: 1 }, to: { row: 5, col: 1 } }, "DESTINATION_OUT_OF_BOUNDS"],
      [{ type: "relocate", from: { row: 3, col: 1 }, to: { row: 2, col: 1 } }, "ORIGIN_EMPTY"],
      [{ type: "relocate", from: { row: 1, col: 1 }, to: { row: 2, col: 1 } }, "NOT_YOUR_PIECE"],
      [{ type: "relocate", from: { row: 4, col: 1 }, to: { row: 4, col: 2 } }, "DESTINATION_OCCUPIED"],
      [{ type: "relocate", from: { row: 4, col: 1 }, to: { row: 3, col: 2 } }, "NOT_ADJACENT"],
    ] as const;

    for (const [action, expectedCode] of cases) {
      const result = applyAction(state, action);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(expectedCode);
    }
  });
});

describe("capture predicate", () => {
  it("recognises all documented valid horizontal and vertical shapes for both players", () => {
    const blackHorizontal = createBoardFromPlacements([
      place("B1", 2, 1),
      place("B2", 2, 2),
      place("W1", 2, 3),
    ]);
    const blackVertical = createBoardFromPlacements([
      place("W1", 1, 2),
      place("B1", 2, 2),
      place("B2", 3, 2),
    ]);
    const whiteHorizontal = createBoardFromPlacements([
      place("B1", 3, 1),
      place("W1", 3, 2),
      place("W2", 3, 3),
    ]);
    const whiteVertical = createBoardFromPlacements([
      place("W1", 1, 3),
      place("W2", 2, 3),
      place("B1", 3, 3),
    ]);

    expect(findCaptureCandidatesForMovedPiece(blackHorizontal, "black", { row: 2, col: 2 })).toHaveLength(1);
    expect(findCaptureCandidatesForMovedPiece(blackVertical, "black", { row: 2, col: 2 })).toHaveLength(1);
    expect(findCaptureCandidatesForMovedPiece(whiteHorizontal, "white", { row: 3, col: 2 })).toHaveLength(1);
    expect(findCaptureCandidatesForMovedPiece(whiteVertical, "white", { row: 2, col: 3 })).toHaveLength(1);
  });

  it("exhaustively applies the formal three-piece condition to every line arrangement", () => {
    const symbols = [null, "black", "white"] as const;
    for (const first of symbols) {
      for (const second of symbols) {
        for (const third of symbols) {
          for (const fourth of symbols) {
            const cells = [first, second, third, fourth];
            const blackIds = ["B1", "B2", "B3", "B4"] as const;
            const whiteIds = ["W1", "W2", "W3", "W4"] as const;
            let blackIndex = 0;
            let whiteIndex = 0;
            const placements = cells.flatMap((symbol, index) => {
              if (symbol === null) return [];
              const pieceId =
                symbol === "black" ? blackIds[blackIndex++] : whiteIds[whiteIndex++];
              return [place(pieceId, 2, index + 1)];
            });
            const board = createBoardFromPlacements(placements);
            const blackPositions = cells
              .map((symbol, index) => (symbol === "black" ? index + 1 : null))
              .filter((index): index is number => index !== null);
            const whitePositions = cells
              .map((symbol, index) => (symbol === "white" ? index + 1 : null))
              .filter((index): index is number => index !== null);
            const expected =
              blackPositions.length === 2 &&
              whitePositions.length === 1 &&
              blackPositions[1] - blackPositions[0] === 1 &&
              blackPositions.some((col) => Math.abs(col - whitePositions[0]) === 1);
            const movedTo = { row: 2, col: blackPositions[0] ?? 1 };
            const candidates = findCaptureCandidatesForMovedPiece(board, "black", movedTo);
            expect(candidates.length === 1).toBe(expected);
          }
        }
      }
    }
  });

  it("rejects the illustrated non-capture arrangements", () => {
    const figureThree = createBoardFromPlacements([
      place("B1", 1, 2),
      place("W1", 2, 2),
      place("B2", 3, 2),
      place("B3", 4, 2),
    ]);
    const figureFour = createBoardFromPlacements([
      place("W1", 1, 2),
      place("B1", 2, 2),
      place("B2", 3, 2),
      place("W2", 4, 2),
    ]);
    const figureFive = createBoardFromPlacements([
      place("W1", 1, 2),
      place("B1", 2, 2),
      place("B2", 3, 2),
      place("B3", 4, 2),
    ]);
    const figureSix = createBoardFromPlacements([
      place("B1", 1, 2),
      place("W1", 2, 2),
      place("B2", 3, 2),
      place("W2", 4, 2),
    ]);

    for (const board of [figureThree, figureFour, figureFive, figureSix]) {
      expect(findCaptureCandidatesForMovedPiece(board, "black", { row: 2, col: 2 })).toHaveLength(0);
    }
  });

  it("does not capture a valid line elsewhere on the board", () => {
    const board = createBoardFromPlacements([
      place("B1", 2, 1),
      place("B2", 2, 2),
      place("B3", 4, 4),
      place("B4", 4, 1),
      place("W1", 2, 3),
      place("W2", 1, 1),
      place("W3", 1, 4),
      place("W4", 4, 3),
    ]);
    const result = applyAction(stateWith(board), {
      type: "relocate",
      from: { row: 4, col: 4 },
      to: { row: 3, col: 4 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(getCell(result.state.board, { row: 2, col: 3 })).toBe("W1");
  });
});

describe("capture resolution and terminal conditions", () => {
  it("declares a draw when the same full position occurs for the third time", () => {
    let state = createInitialGameState();
    const cycle = [
      { type: "relocate" as const, from: { row: 4, col: 1 }, to: { row: 3, col: 1 } },
      { type: "relocate" as const, from: { row: 1, col: 1 }, to: { row: 2, col: 1 } },
      { type: "relocate" as const, from: { row: 3, col: 1 }, to: { row: 4, col: 1 } },
      { type: "relocate" as const, from: { row: 2, col: 1 }, to: { row: 1, col: 1 } },
    ];

    for (let repetition = 0; repetition < 2; repetition += 1) {
      for (const action of cycle) {
        const result = applyAction(state, action);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        state = result.state;
      }
    }

    expect(state.phase).toBe("gameOver");
    expect(state.outcome).toEqual({
      winner: null,
      loser: null,
      reason: "threefoldRepetition",
    });
    expect(state.repetitionCounts[gamePositionKey(state.board, state.activePlayer)]).toBe(3);
  });

  it("plays a complete legal game from the standard initial state to a documented win", () => {
    let state = createInitialGameState();
    const actions = [
      { type: "relocate" as const, from: { row: 4, col: 1 }, to: { row: 3, col: 1 } },
      { type: "relocate" as const, from: { row: 1, col: 2 }, to: { row: 2, col: 2 } },
      { type: "relocate" as const, from: { row: 3, col: 1 }, to: { row: 3, col: 2 } },
      { type: "relocate" as const, from: { row: 1, col: 3 }, to: { row: 2, col: 3 } },
      { type: "relocate" as const, from: { row: 3, col: 2 }, to: { row: 3, col: 3 } },
    ];

    for (const action of actions) {
      const result = applyAction(state, action);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      state = result.state;
    }

    expect(state.history).toHaveLength(5);
    expect(state.phase).toBe("gameOver");
    expect(state.outcome).toEqual({
      winner: "black",
      loser: "white",
      reason: "piecesReducedToTwo",
    });
  });

  it("forces a single legal capture and records it as one completed turn", () => {
    const result = applyAction(stateWith(normalCaptureBoard), {
      type: "relocate",
      from: { row: 1, col: 2 },
      to: { row: 2, col: 2 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(getCell(result.state.board, { row: 2, col: 3 })).toBeNull();
    expect(result.state.activePlayer).toBe("white");
    expect(result.state.history).toHaveLength(1);
    expect(result.state.history[0].result.capture?.target).toEqual({ row: 2, col: 3 });
  });

  it("requires a player choice for simultaneous row and column captures, then removes only one", () => {
    const board = createBoardFromPlacements([
      place("B1", 1, 2),
      place("B2", 2, 1),
      place("B3", 3, 2),
      place("B4", 4, 4),
      place("W1", 2, 3),
      place("W2", 4, 2),
      place("W3", 1, 1),
      place("W4", 1, 4),
    ]);
    const moved = applyAction(stateWith(board), {
      type: "relocate",
      from: { row: 1, col: 2 },
      to: { row: 2, col: 2 },
    });

    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.state.phase).toBe("awaitingCaptureChoice");
    expect(moved.state.pendingTurn?.candidates).toHaveLength(2);
    expect(moved.state.history).toHaveLength(0);

    const rowCandidate = moved.state.pendingTurn?.candidates.find(
      (candidate) => candidate.line.axis === "row",
    );
    expect(rowCandidate).toBeDefined();
    const settled = applyAction(moved.state, {
      type: "chooseCapture",
      candidateId: rowCandidate?.id ?? "missing",
    });
    expect(settled.ok).toBe(true);
    if (!settled.ok) return;
    expect(getCell(settled.state.board, { row: 2, col: 3 })).toBeNull();
    expect(getCell(settled.state.board, { row: 4, col: 2 })).toBe("W2");
    expect(settled.state.phase).toBe("awaitingMove");
    expect(settled.state.history).toHaveLength(1);
  });

  it("rejects a capture selection that is not currently available", () => {
    const board = createBoardFromPlacements([
      place("B1", 1, 2),
      place("B2", 2, 1),
      place("B3", 3, 2),
      place("B4", 4, 4),
      place("W1", 2, 3),
      place("W2", 4, 2),
      place("W3", 1, 1),
      place("W4", 1, 4),
    ]);
    const moved = applyAction(stateWith(board), {
      type: "relocate",
      from: { row: 1, col: 2 },
      to: { row: 2, col: 2 },
    });
    if (!moved.ok) throw new Error("Expected a valid relocation.");

    const invalidChoice = applyAction(moved.state, {
      type: "chooseCapture",
      candidateId: "row:1:1:1",
    });
    expect(invalidChoice.ok).toBe(false);
    if (!invalidChoice.ok) expect(invalidChoice.error.code).toBe("UNKNOWN_CAPTURE_CANDIDATE");
  });

  it("ends immediately when a capture reduces a player from three pieces to two", () => {
    const board = createBoardFromPlacements([
      place("B1", 1, 2),
      place("B2", 2, 1),
      place("B3", 4, 1),
      place("B4", 4, 2),
      place("W1", 2, 3),
      place("W2", 1, 1),
      place("W3", 1, 4),
    ]);
    const result = applyAction(stateWith(board), {
      type: "relocate",
      from: { row: 1, col: 2 },
      to: { row: 2, col: 2 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.phase).toBe("gameOver");
    expect(result.state.outcome).toEqual({
      winner: "black",
      loser: "white",
      reason: "piecesReducedToTwo",
    });
    const afterGame = applyAction(result.state, {
      type: "relocate",
      from: { row: 4, col: 1 },
      to: { row: 3, col: 1 },
    });
    expect(afterGame.ok).toBe(false);
    if (!afterGame.ok) expect(afterGame.error.code).toBe("GAME_OVER");
  });

  it("declares the player with no legal moves the loser", () => {
    const board = createBoardFromPlacements([
      place("B1", 1, 1),
      place("B2", 1, 2),
      place("B3", 1, 3),
      place("B4", 1, 4),
      place("W1", 2, 1),
      place("W2", 2, 2),
      place("W3", 2, 3),
      place("W4", 2, 4),
    ]);
    expect(getLegalDestinations(board, "black", { row: 1, col: 1 })).toHaveLength(0);
    const result = applyAction(stateWith(board), {
      type: "relocate",
      from: { row: 1, col: 1 },
      to: { row: 2, col: 1 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.outcome).toEqual({
      winner: "white",
      loser: "black",
      reason: "noLegalMoves",
    });
  });

  it("returns a controlled error for malformed internal state", () => {
    const broken = {
      ...createInitialGameState(),
      board: createEmptyBoard().slice(0, 3),
    } as unknown as GameState;
    const result = applyAction(broken, { type: "relocate", from: { row: 1, col: 1 }, to: { row: 2, col: 1 } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INVALID_STATE");
  });
});
