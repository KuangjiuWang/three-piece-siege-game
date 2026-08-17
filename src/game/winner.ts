import { countPieces, opponentOf } from "./board";
import { getAllLegalRelocations } from "./moves";
import { PIECES_REMAINING_TO_LOSE } from "./rules";
import type { Board, GameOutcome, Player } from "./types";

export function getCaptureOutcome(board: Board, mover: Player): GameOutcome | null {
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

export function getNoLegalMovesOutcome(board: Board, activePlayer: Player): GameOutcome | null {
  if (getAllLegalRelocations(board, activePlayer).length > 0) {
    return null;
  }

  return {
    winner: opponentOf(activePlayer),
    loser: activePlayer,
    reason: "noLegalMoves",
  };
}
