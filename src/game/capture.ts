import {
  areOrthogonallyAdjacent,
  getCell,
  getLine,
  getPieceOwner,
  lineThrough,
  opponentOf,
  withCell,
} from "./board";
import type { Board, CaptureCandidate, Line, Player, Position } from "./types";

function candidateId(line: Line, target: Position): string {
  return `${line.axis}:${line.index}:${target.row}:${target.col}`;
}

function inspectLine(board: Board, mover: Player, line: Line): CaptureCandidate | null {
  const occupied = getLine(line)
    .map((position) => ({ position, pieceId: getCell(board, position) }))
    .filter((entry): entry is { position: Position; pieceId: NonNullable<typeof entry.pieceId> } =>
      entry.pieceId !== null,
    );

  if (occupied.length !== 3) {
    return null;
  }

  const attackers = occupied.filter((entry) => getPieceOwner(entry.pieceId) === mover);
  const defenders = occupied.filter((entry) => getPieceOwner(entry.pieceId) === opponentOf(mover));

  if (attackers.length !== 2 || defenders.length !== 1) {
    return null;
  }

  const [firstAttacker, secondAttacker] = attackers;
  const [defender] = defenders;
  if (!areOrthogonallyAdjacent(firstAttacker.position, secondAttacker.position)) {
    return null;
  }
  if (
    !areOrthogonallyAdjacent(defender.position, firstAttacker.position) &&
    !areOrthogonallyAdjacent(defender.position, secondAttacker.position)
  ) {
    return null;
  }

  return {
    id: candidateId(line, defender.position),
    line,
    attackerPositions: [firstAttacker.position, secondAttacker.position],
    target: defender.position,
  };
}

/**
 * The clarified rule intentionally checks only the row and column containing
 * the piece after it has moved, never unrelated lines elsewhere on the board.
 */
export function findCaptureCandidatesForMovedPiece(
  board: Board,
  mover: Player,
  movedTo: Position,
): CaptureCandidate[] {
  const lines = [lineThrough(movedTo, "row"), lineThrough(movedTo, "column")];

  return lines.flatMap((line) => {
    const candidate = inspectLine(board, mover, line);
    return candidate === null ? [] : [candidate];
  });
}

export function removeCapturedPiece(board: Board, candidate: CaptureCandidate): Board {
  return withCell(board, candidate.target, null);
}
