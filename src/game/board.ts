import {
  BOARD_SIZE,
  type Axis,
  type Board,
  type Cell,
  type Line,
  type Piece,
  type PieceId,
  type Player,
  type Position,
} from "./types";

export const PIECES: Readonly<Record<PieceId, Piece>> = {
  B1: { id: "B1", owner: "black" },
  B2: { id: "B2", owner: "black" },
  B3: { id: "B3", owner: "black" },
  B4: { id: "B4", owner: "black" },
  W1: { id: "W1", owner: "white" },
  W2: { id: "W2", owner: "white" },
  W3: { id: "W3", owner: "white" },
  W4: { id: "W4", owner: "white" },
};

const PIECE_IDS = new Set<PieceId>(Object.keys(PIECES) as PieceId[]);

export function isPlayer(value: unknown): value is Player {
  return value === "black" || value === "white";
}

export function opponentOf(player: Player): Player {
  return player === "black" ? "white" : "black";
}

export function isPieceId(value: unknown): value is PieceId {
  return typeof value === "string" && PIECE_IDS.has(value as PieceId);
}

export function getPiece(pieceId: PieceId): Piece {
  return PIECES[pieceId];
}

export function getPieceOwner(pieceId: PieceId): Player {
  return PIECES[pieceId].owner;
}

export function isPositionWithinBoard(position: Position): boolean {
  return (
    Number.isInteger(position.row) &&
    Number.isInteger(position.col) &&
    position.row >= 1 &&
    position.row <= BOARD_SIZE &&
    position.col >= 1 &&
    position.col <= BOARD_SIZE
  );
}

export function positionEquals(left: Position, right: Position): boolean {
  return left.row === right.row && left.col === right.col;
}

export function manhattanDistance(left: Position, right: Position): number {
  return Math.abs(left.row - right.row) + Math.abs(left.col - right.col);
}

export function areOrthogonallyAdjacent(left: Position, right: Position): boolean {
  return manhattanDistance(left, right) === 1;
}

export function positionKey(position: Position): string {
  return `${position.row}:${position.col}`;
}

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array<Cell>(BOARD_SIZE).fill(null));
}

export interface PiecePlacement {
  readonly pieceId: PieceId;
  readonly position: Position;
}

export function createBoardFromPlacements(placements: readonly PiecePlacement[]): Board {
  const board = createEmptyBoard().map((row) => [...row]);
  const seen = new Set<PieceId>();

  for (const placement of placements) {
    if (!isPositionWithinBoard(placement.position)) {
      throw new Error("Placement is outside the board.");
    }
    if (seen.has(placement.pieceId)) {
      throw new Error("A piece cannot be placed twice.");
    }

    const rowIndex = placement.position.row - 1;
    const colIndex = placement.position.col - 1;
    if (board[rowIndex][colIndex] !== null) {
      throw new Error("Two pieces cannot share a position.");
    }

    seen.add(placement.pieceId);
    board[rowIndex][colIndex] = placement.pieceId;
  }

  return board;
}

export function createInitialBoard(): Board {
  return createBoardFromPlacements([
    { pieceId: "W1", position: { row: 1, col: 1 } },
    { pieceId: "W2", position: { row: 1, col: 2 } },
    { pieceId: "W3", position: { row: 1, col: 3 } },
    { pieceId: "W4", position: { row: 1, col: 4 } },
    { pieceId: "B1", position: { row: 4, col: 1 } },
    { pieceId: "B2", position: { row: 4, col: 2 } },
    { pieceId: "B3", position: { row: 4, col: 3 } },
    { pieceId: "B4", position: { row: 4, col: 4 } },
  ]);
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function getCell(board: Board, position: Position): Cell {
  return board[position.row - 1][position.col - 1];
}

export function withCell(board: Board, position: Position, cell: Cell): Board {
  const next = board.map((row) => [...row]);
  next[position.row - 1][position.col - 1] = cell;
  return next;
}

export function getPositionsForPlayer(board: Board, player: Player): Position[] {
  const positions: Position[] = [];

  for (let row = 1; row <= BOARD_SIZE; row += 1) {
    for (let col = 1; col <= BOARD_SIZE; col += 1) {
      const cell = board[row - 1][col - 1];
      if (cell !== null && getPieceOwner(cell) === player) {
        positions.push({ row, col });
      }
    }
  }

  return positions;
}

export function countPieces(board: Board, player: Player): number {
  return getPositionsForPlayer(board, player).length;
}

export function getLine(line: Line): Position[] {
  const positions: Position[] = [];
  for (let offset = 1; offset <= BOARD_SIZE; offset += 1) {
    positions.push(
      line.axis === "row"
        ? { row: line.index, col: offset }
        : { row: offset, col: line.index },
    );
  }
  return positions;
}

export function lineThrough(position: Position, axis: Axis): Line {
  return { axis, index: axis === "row" ? position.row : position.col };
}

export function validateBoard(board: unknown): string | null {
  if (!Array.isArray(board) || board.length !== BOARD_SIZE) {
    return "Board must have exactly four rows.";
  }

  const seen = new Set<PieceId>();
  for (const row of board) {
    if (!Array.isArray(row) || row.length !== BOARD_SIZE) {
      return "Each board row must have exactly four cells.";
    }

    for (const cell of row) {
      if (cell !== null && !isPieceId(cell)) {
        return "Board contains an unknown piece.";
      }
      if (cell !== null) {
        if (seen.has(cell)) {
          return "A piece cannot appear on more than one cell.";
        }
        seen.add(cell);
      }
    }
  }

  return null;
}
