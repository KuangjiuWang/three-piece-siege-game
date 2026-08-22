export const BOARD_SIZE = 4;

export const PLAYERS = ["black", "white"] as const;
export type Player = (typeof PLAYERS)[number];

export type PieceId = "B1" | "B2" | "B3" | "B4" | "W1" | "W2" | "W3" | "W4";

export interface Piece {
  readonly id: PieceId;
  readonly owner: Player;
}

export type Cell = PieceId | null;
export type Board = ReadonlyArray<ReadonlyArray<Cell>>;

export interface Position {
  readonly row: number;
  readonly col: number;
}

export type Axis = "row" | "column";

export interface Line {
  readonly axis: Axis;
  readonly index: number;
}

export interface CaptureCandidate {
  readonly id: string;
  readonly line: Line;
  readonly attackerPositions: readonly [Position, Position];
  readonly target: Position;
}

export interface RelocateAction {
  readonly type: "relocate";
  readonly from: Position;
  readonly to: Position;
}

export interface ChooseCaptureAction {
  readonly type: "chooseCapture";
  readonly candidateId: string;
}

export type GameAction = RelocateAction | ChooseCaptureAction;

export interface Relocation {
  readonly player: Player;
  readonly pieceId: PieceId;
  readonly from: Position;
  readonly to: Position;
}

export interface PendingTurn {
  readonly relocation: Relocation;
  readonly candidates: readonly CaptureCandidate[];
}

export type Phase = "awaitingMove" | "awaitingCaptureChoice" | "gameOver";

export type OutcomeReason = "piecesReducedToTwo" | "noLegalMoves" | "threefoldRepetition";

export interface WinOutcome {
  readonly winner: Player;
  readonly loser: Player;
  readonly reason: "piecesReducedToTwo" | "noLegalMoves";
}

export interface DrawOutcome {
  readonly winner: null;
  readonly loser: null;
  readonly reason: "threefoldRepetition";
}

export type GameOutcome = WinOutcome | DrawOutcome;

export interface StateSnapshot {
  readonly board: Board;
  readonly activePlayer: Player;
  readonly turnNumber: number;
  readonly phase: Phase;
  readonly outcome: GameOutcome | null;
}

export interface CompletedTurn {
  readonly id: string;
  readonly turnNumber: number;
  readonly move: Relocation;
  readonly result: {
    readonly capture: CaptureCandidate | null;
    readonly outcome: GameOutcome | null;
  };
  readonly stateAfter: StateSnapshot;
}

export interface GameState {
  readonly board: Board;
  readonly activePlayer: Player;
  readonly turnNumber: number;
  readonly phase: Phase;
  readonly pendingTurn: PendingTurn | null;
  readonly outcome: GameOutcome | null;
  readonly repetitionCounts: Readonly<Record<string, number>>;
  readonly history: readonly CompletedTurn[];
  readonly lastCompletedTurn: CompletedTurn | null;
}

export type RuleErrorCode =
  | "INVALID_STATE"
  | "INVALID_ACTION"
  | "GAME_OVER"
  | "WRONG_PHASE"
  | "ORIGIN_OUT_OF_BOUNDS"
  | "DESTINATION_OUT_OF_BOUNDS"
  | "ORIGIN_EMPTY"
  | "NOT_YOUR_PIECE"
  | "DESTINATION_OCCUPIED"
  | "NOT_ADJACENT"
  | "UNKNOWN_CAPTURE_CANDIDATE";

export interface RuleError {
  readonly code: RuleErrorCode;
  readonly message: string;
}

export type EngineResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly state: GameState; readonly error: RuleError };
