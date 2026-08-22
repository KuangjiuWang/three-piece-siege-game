import { countPieces, opponentOf } from "./board";
import { getAllLegalRelocations } from "./moves";
import { PIECES_REMAINING_TO_LOSE } from "./rules";
import type { Board, DrawOutcome, Player, WinOutcome } from "./types";

export function getThreefoldRepetitionOutcome(): DrawOutcome {
  return { winner: null, loser: null, reason: "threefoldRepetition" };
}

export function getCaptureOutcome(board: Board, mover: Player): WinOutcome | null {
  const loser = opponentOf(mover);
  if (countPieces(board, loser) !== PIECES_REMAINING_TO_LOSE) {
    return null;
  }

  return {
    winner: mover,
    loser,
    reason: "piecesReducedToTwo",
  };
}

export function getNoLegalMovesOutcome(board: Board, activePlayer: Player): WinOutcome | null {
  if (getAllLegalRelocations(board, activePlayer).length > 0) {
    return null;
  }

  return {
    winner: opponentOf(activePlayer),
    loser: activePlayer,
    reason: "noLegalMoves",
  };
}
