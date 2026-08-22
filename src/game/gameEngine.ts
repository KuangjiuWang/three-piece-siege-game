import { getPieceOwner, opponentOf } from "./board";
import { findCaptureCandidatesForMovedPiece, removeCapturedPiece } from "./capture";
import { getAllLegalRelocations, relocatePiece, validateRelocateAction } from "./moves";
import {
  createInitialGameState,
  createStateSnapshot,
  gamePositionKey,
  validateGameState,
} from "./state";
import {
  getCaptureOutcome,
  getNoLegalMovesOutcome,
  getThreefoldRepetitionOutcome,
} from "./winner";
import { REPETITION_COUNT_TO_DRAW } from "./rules";
import type {
  CaptureCandidate,
  CompletedTurn,
  EngineResult,
  GameAction,
  GameOutcome,
  GameState,
  RelocateAction,
  Relocation,
  RuleError,
} from "./types";

function failure(state: GameState, code: RuleError["code"], message: string): EngineResult {
  return { ok: false, state, error: { code, message } };
}

function success(state: GameState): EngineResult {
  return { ok: true, state };
}

function isGameAction(action: unknown): action is GameAction {
  if (typeof action !== "object" || action === null || !("type" in action)) {
    return false;
  }
  return action.type === "relocate" || action.type === "chooseCapture";
}

function resolveNoLegalMoves(state: GameState): GameState {
  const outcome = getNoLegalMovesOutcome(state.board, state.activePlayer);
  if (outcome === null) return state;

  return {
    ...state,
    activePlayer: outcome.winner,
    phase: "gameOver",
    pendingTurn: null,
    outcome,
  };
}

function completeTurn(
  state: GameState,
  relocation: Relocation,
  capture: CaptureCandidate | null,
): GameState {
  const boardAfterCapture =
    capture === null ? state.board : removeCapturedPiece(state.board, capture);

  let settled: GameState;
  const captureOutcome = capture === null ? null : getCaptureOutcome(boardAfterCapture, relocation.player);
  if (captureOutcome !== null) {
    settled = {
      ...state,
      board: boardAfterCapture,
      activePlayer: relocation.player,
      phase: "gameOver",
      pendingTurn: null,
      outcome: captureOutcome,
    };
  } else {
    const nextPlayer = opponentOf(relocation.player);
    const nextBase: GameState = {
      ...state,
      board: boardAfterCapture,
      activePlayer: nextPlayer,
      turnNumber: state.turnNumber + 1,
      phase: "awaitingMove",
      pendingTurn: null,
      outcome: null,
    };
    const noLegalMovesOutcome = getNoLegalMovesOutcome(nextBase.board, nextPlayer);
    if (noLegalMovesOutcome !== null) {
      settled = resolveNoLegalMoves(nextBase);
    } else {
      const repetitionCounts = { ...state.repetitionCounts };
      const key = gamePositionKey(nextBase.board, nextBase.activePlayer);
      repetitionCounts[key] = (repetitionCounts[key] ?? 0) + 1;
      settled =
        repetitionCounts[key] >= REPETITION_COUNT_TO_DRAW
          ? {
              ...nextBase,
              phase: "gameOver",
              outcome: getThreefoldRepetitionOutcome(),
              repetitionCounts,
            }
          : { ...nextBase, repetitionCounts };
    }
  }

  const completedTurn: CompletedTurn = {
    id: `turn-${state.turnNumber}`,
    turnNumber: state.turnNumber,
    move: relocation,
    result: {
      capture,
      outcome: settled.outcome,
    },
    stateAfter: createStateSnapshot(settled),
  };

  return {
    ...settled,
    history: [...state.history, completedTurn],
    lastCompletedTurn: completedTurn,
  };
}

function applyRelocation(state: GameState, action: RelocateAction): EngineResult {
  const validation = validateRelocateAction(state.board, state.activePlayer, action);
  if (!validation.ok) {
    return { ok: false, state, error: validation.error };
  }

  const relocation: Relocation = {
    player: state.activePlayer,
    pieceId: validation.value.pieceId,
    from: action.from,
    to: action.to,
  };
  const boardAfterMove = relocatePiece(state.board, action, relocation.pieceId);
  const candidates = findCaptureCandidatesForMovedPiece(boardAfterMove, state.activePlayer, action.to);

  if (candidates.length === 0) {
    return success(completeTurn({ ...state, board: boardAfterMove }, relocation, null));
  }
  if (candidates.length === 1) {
    return success(completeTurn({ ...state, board: boardAfterMove }, relocation, candidates[0]));
  }

  return success({
    ...state,
    board: boardAfterMove,
    phase: "awaitingCaptureChoice",
    pendingTurn: { relocation, candidates },
    outcome: null,
  });
}

function applyCaptureChoice(state: GameState, candidateId: unknown): EngineResult {
  if (typeof candidateId !== "string") {
    return failure(state, "INVALID_ACTION", "A capture choice must name a candidate.");
  }
  const pending = state.pendingTurn;
  if (pending === null) {
    return failure(state, "WRONG_PHASE", "There is no capture awaiting a choice.");
  }

  const candidate = pending.candidates.find((entry) => entry.id === candidateId);
  if (candidate === undefined) {
    return failure(state, "UNKNOWN_CAPTURE_CANDIDATE", "That capture is not available.");
  }

  const target = state.board[candidate.target.row - 1][candidate.target.col - 1];
  if (target === null || getPieceOwner(target) !== opponentOf(state.activePlayer)) {
    return failure(state, "INVALID_STATE", "The selected capture no longer matches the board.");
  }

  return success(completeTurn(state, pending.relocation, candidate));
}

export function applyAction(state: GameState, action: unknown): EngineResult {
  const stateError = validateGameState(state);
  if (stateError !== null) {
    return { ok: false, state, error: stateError };
  }
  if (!isGameAction(action)) {
    return failure(state, "INVALID_ACTION", "The requested action is not recognised.");
  }
  if (state.phase === "gameOver") {
    return failure(state, "GAME_OVER", "The game has already ended.");
  }

  if (state.phase === "awaitingMove") {
    if (getAllLegalRelocations(state.board, state.activePlayer).length === 0) {
      return success(resolveNoLegalMoves(state));
    }
    if (action.type !== "relocate") {
      return failure(state, "WRONG_PHASE", "A piece must be moved before choosing a capture.");
    }
    return applyRelocation(state, action);
  }

  if (action.type !== "chooseCapture") {
    return failure(state, "WRONG_PHASE", "Choose one of the available captures to finish the turn.");
  }
  return applyCaptureChoice(state, action.candidateId);
}

export function restartGame(): GameState {
  return createInitialGameState();
}

export { createInitialGameState };
