import {
  areOrthogonallyAdjacent,
  getCell,
  getPieceOwner,
  getPositionsForPlayer,
  isPositionWithinBoard,
  withCell,
} from "./board";
import type {
  Board,
  PieceId,
  Player,
  Position,
  RelocateAction,
  RuleError,
} from "./types";

const DIRECTIONS: readonly Position[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export interface ValidatedRelocation {
  readonly action: RelocateAction;
  readonly pieceId: PieceId;
}

export type RelocationValidation =
  | { readonly ok: true; readonly value: ValidatedRelocation }
  | { readonly ok: false; readonly error: RuleError };

function error(code: RuleError["code"], message: string): RelocationValidation {
  return { ok: false, error: { code, message } };
}

export function getLegalDestinations(board: Board, player: Player, from: Position): Position[] {
  if (!isPositionWithinBoard(from)) {
    return [];
  }

  const pieceId = getCell(board, from);
  if (pieceId === null || getPieceOwner(pieceId) !== player) {
    return [];
  }

  return DIRECTIONS.map((direction) => ({
    row: from.row + direction.row,
    col: from.col + direction.col,
  })).filter((position) => isPositionWithinBoard(position) && getCell(board, position) === null);
}

export function getAllLegalRelocations(board: Board, player: Player): RelocateAction[] {
  return getPositionsForPlayer(board, player).flatMap((from) =>
    getLegalDestinations(board, player, from).map((to) => ({ type: "relocate" as const, from, to })),
  );
}

export function hasLegalRelocations(board: Board, player: Player): boolean {
  return getAllLegalRelocations(board, player).length > 0;
}

export function validateRelocateAction(
  board: Board,
  player: Player,
  action: RelocateAction,
): RelocationValidation {
  if (!isPositionWithinBoard(action.from)) {
    return error("ORIGIN_OUT_OF_BOUNDS", "The origin is outside the board.");
  }
  if (!isPositionWithinBoard(action.to)) {
    return error("DESTINATION_OUT_OF_BOUNDS", "The destination is outside the board.");
  }

  const pieceId = getCell(board, action.from);
  if (pieceId === null) {
    return error("ORIGIN_EMPTY", "There is no piece at the selected origin.");
  }
  if (getPieceOwner(pieceId) !== player) {
    return error("NOT_YOUR_PIECE", "The selected piece belongs to the other player.");
  }
  if (getCell(board, action.to) !== null) {
    return error("DESTINATION_OCCUPIED", "The destination is already occupied.");
  }
  if (!areOrthogonallyAdjacent(action.from, action.to)) {
    return error("NOT_ADJACENT", "A piece must move exactly one orthogonal step.");
  }

  return { ok: true, value: { action, pieceId } };
}

export function relocatePiece(board: Board, action: RelocateAction, pieceId: PieceId): Board {
  return withCell(withCell(board, action.from, null), action.to, pieceId);
}
