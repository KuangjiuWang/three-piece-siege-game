import {
  cloneBoard,
  countPieces,
  createInitialBoard,
  getCell,
  getPieceOwner,
  isPlayer,
  opponentOf,
  validateBoard,
} from "./board";
import { findCaptureCandidatesForMovedPiece } from "./capture";
import { getAllLegalRelocations } from "./moves";
import { PIECES_REMAINING_TO_LOSE } from "./rules";
import type { GameState, RuleError, StateSnapshot } from "./types";

export function gamePositionKey(
  board: GameState["board"],
  activePlayer: GameState["activePlayer"],
): string {
  return `${board.map((row) => row.join(",")).join("/")}|${activePlayer}`;
}

export function createInitialGameState(): GameState {
  const board = createInitialBoard();
  return {
    board,
    activePlayer: "black",
    turnNumber: 1,
    phase: "awaitingMove",
    pendingTurn: null,
    outcome: null,
    repetitionCounts: { [gamePositionKey(board, "black")]: 1 },
    history: [],
    lastCompletedTurn: null,
  };
}

export function createStateSnapshot(state: GameState): StateSnapshot {
  return {
    board: cloneBoard(state.board),
    activePlayer: state.activePlayer,
    turnNumber: state.turnNumber,
    phase: state.phase,
    outcome: state.outcome === null ? null : { ...state.outcome },
  };
}

function invalidState(message: string): RuleError {
  return { code: "INVALID_STATE", message };
}

function sameCandidateIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function validateGameState(state: unknown): RuleError | null {
  if (typeof state !== "object" || state === null) {
    return invalidState("Game state must be an object.");
  }

  const candidate = state as GameState;
  const boardError = validateBoard(candidate.board);
  if (boardError !== null) {
    return invalidState(boardError);
  }
  if (!isPlayer(candidate.activePlayer)) {
    return invalidState("Game state has an unknown active player.");
  }
  if (!Number.isInteger(candidate.turnNumber) || candidate.turnNumber < 1) {
    return invalidState("Turn number must be a positive integer.");
  }
  if (
    candidate.phase !== "awaitingMove" &&
    candidate.phase !== "awaitingCaptureChoice" &&
    candidate.phase !== "gameOver"
  ) {
    return invalidState("Game state has an unknown phase.");
  }
  if (!Array.isArray(candidate.history)) {
    return invalidState("Game history must be an array.");
  }
  if (
    typeof candidate.repetitionCounts !== "object" ||
    candidate.repetitionCounts === null ||
    Array.isArray(candidate.repetitionCounts)
  ) {
    return invalidState("Repetition counts must be an object.");
  }
  for (const count of Object.values(candidate.repetitionCounts)) {
    if (!Number.isInteger(count) || count < 1) {
      return invalidState("Repetition counts must be positive integers.");
    }
  }

  const blackCount = countPieces(candidate.board, "black");
  const whiteCount = countPieces(candidate.board, "white");
  if (blackCount < PIECES_REMAINING_TO_LOSE || whiteCount < PIECES_REMAINING_TO_LOSE) {
    return invalidState("A legal game state cannot contain fewer than two pieces for a player.");
  }

  if (candidate.phase === "gameOver") {
    if (candidate.pendingTurn !== null || candidate.outcome === null) {
      return invalidState("A finished game must have an outcome and no pending capture.");
    }
    if (candidate.outcome.reason === "threefoldRepetition") {
      if (candidate.outcome.winner !== null || candidate.outcome.loser !== null) {
        return invalidState("A repetition draw cannot have a winner or loser.");
      }
      if (candidate.repetitionCounts[gamePositionKey(candidate.board, candidate.activePlayer)] < 3) {
        return invalidState("A repetition draw requires the current position to occur three times.");
      }
      return null;
    }
    if (
      !isPlayer(candidate.outcome.winner) ||
      !isPlayer(candidate.outcome.loser) ||
      candidate.outcome.winner !== opponentOf(candidate.outcome.loser) ||
      candidate.activePlayer !== candidate.outcome.winner
    ) {
      return invalidState("The finished-game winner and loser are inconsistent.");
    }
    if (candidate.outcome.reason === "piecesReducedToTwo") {
      if (countPieces(candidate.board, candidate.outcome.loser) !== PIECES_REMAINING_TO_LOSE) {
        return invalidState("A capture-loss outcome requires the loser to have exactly two pieces.");
      }
    } else if (candidate.outcome.reason === "noLegalMoves") {
      if (getAllLegalRelocations(candidate.board, candidate.outcome.loser).length !== 0) {
        return invalidState("A no-legal-moves outcome requires the loser to be blocked.");
      }
    } else {
      return invalidState("The finished game has an unknown outcome reason.");
    }
    return null;
  }

  if (candidate.outcome !== null) {
    return invalidState("An active game cannot already have an outcome.");
  }
  if (candidate.repetitionCounts[gamePositionKey(candidate.board, candidate.activePlayer)] < 1) {
    return invalidState("The current position must have a repetition count.");
  }
  if (blackCount === PIECES_REMAINING_TO_LOSE || whiteCount === PIECES_REMAINING_TO_LOSE) {
    return invalidState("A player at two pieces must already have lost.");
  }

  if (candidate.phase === "awaitingMove") {
    if (candidate.pendingTurn !== null) {
      return invalidState("A move phase cannot contain a pending capture.");
    }
    return null;
  }

  if (candidate.pendingTurn === null || candidate.pendingTurn.candidates.length < 2) {
    return invalidState("A capture-choice phase requires at least two capture candidates.");
  }
  if (candidate.pendingTurn.relocation.player !== candidate.activePlayer) {
    return invalidState("The pending move must belong to the active player.");
  }
  const movedPiece = getCell(candidate.board, candidate.pendingTurn.relocation.to);
  if (movedPiece !== candidate.pendingTurn.relocation.pieceId) {
    return invalidState("The pending move destination does not contain the moved piece.");
  }
  if (getCell(candidate.board, candidate.pendingTurn.relocation.from) !== null) {
    return invalidState("The pending move origin must be empty after relocation.");
  }
  if (getPieceOwner(movedPiece) !== candidate.activePlayer) {
    return invalidState("The pending move piece belongs to the wrong player.");
  }

  const actualCandidates = findCaptureCandidatesForMovedPiece(
    candidate.board,
    candidate.activePlayer,
    candidate.pendingTurn.relocation.to,
  );
  if (
    !sameCandidateIds(
      candidate.pendingTurn.candidates.map((entry) => entry.id),
      actualCandidates.map((entry) => entry.id),
    )
  ) {
    return invalidState("The pending capture candidates do not match the board.");
  }

  return null;
}
