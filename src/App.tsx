import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Target } from "lucide-react";
import {
  applyAction,
  countPieces,
  createInitialGameState,
  getCell,
  getLegalDestinations,
  getPieceOwner,
  getPositionsForPlayer,
  positionEquals,
  positionKey,
  restartGame,
  type CaptureCandidate,
  type CompletedTurn,
  type GameAction,
  type GameState,
  type Player,
  type Position,
  type RuleErrorCode,
} from "./game";

const positions: Position[] = Array.from({ length: 4 }, (_, row) =>
  Array.from({ length: 4 }, (_, col) => ({ row: row + 1, col: col + 1 })),
).flat();

function playerName(player: Player): string {
  return player === "black" ? "黑方" : "白方";
}

function playerClass(player: Player): string {
  return player === "black" ? "piece-black" : "piece-white";
}

function positionLabel(position: Position): string {
  return `第 ${position.row} 行，第 ${position.col} 列`;
}

function errorMessage(code: RuleErrorCode): string {
  const messages: Record<RuleErrorCode, string> = {
    INVALID_STATE: "当前局面无效，无法执行该操作。",
    INVALID_ACTION: "该操作无效。",
    GAME_OVER: "本局已结束，请重新开始。",
    WRONG_PHASE: "请先完成当前必须执行的步骤。",
    ORIGIN_OUT_OF_BOUNDS: "请选择棋盘内的交叉点。",
    DESTINATION_OUT_OF_BOUNDS: "目标位置不在棋盘内。",
    ORIGIN_EMPTY: "该位置没有棋子。",
    NOT_YOUR_PIECE: "只能移动当前玩家的棋子。",
    DESTINATION_OCCUPIED: "目标交叉点已有棋子。",
    NOT_ADJACENT: "棋子只能横向或纵向移动一格。",
    UNKNOWN_CAPTURE_CANDIDATE: "该吃子选择已无效。",
  };
  return messages[code];
}

function turnDescription(turn: CompletedTurn): string {
  const from = `(${turn.move.from.row},${turn.move.from.col})`;
  const to = `(${turn.move.to.row},${turn.move.to.col})`;
  const capture = turn.result.capture === null ? "" : "，吃 1 子";
  return `${playerName(turn.move.player)} ${from} 至 ${to}${capture}`;
}

function candidateDescription(candidate: CaptureCandidate): string {
  const line = candidate.line.axis === "row" ? `第 ${candidate.line.index} 行` : `第 ${candidate.line.index} 列`;
  return `${line} · 移除 ${positionLabel(candidate.target)}`;
}

function outcomeMessage(state: GameState): string | null {
  if (state.outcome === null) return null;
  if (state.outcome.reason === "threefoldRepetition") return "三次重复，和棋";
  const condition = state.outcome.reason === "noLegalMoves" ? "对方无合法移动" : "对方仅剩两子";
  return `${playerName(state.outcome.winner)}胜出：${condition}`;
}

export default function App() {
  const [game, setGame] = useState<GameState>(() => createInitialGameState());
  const [selectedOrigin, setSelectedOrigin] = useState<Position | null>(null);
  const [notice, setNotice] = useState("黑方先行");
  const [capturePulse, setCapturePulse] = useState<Position | null>(null);

  const legalDestinations = useMemo(() => {
    if (selectedOrigin === null || game.phase !== "awaitingMove") return [];
    return getLegalDestinations(game.board, game.activePlayer, selectedOrigin);
  }, [game.activePlayer, game.board, game.phase, selectedOrigin]);

  const movablePieceKeys = useMemo(() => {
    if (game.phase !== "awaitingMove") return new Set<string>();
    return new Set(
      getPositionsForPlayer(game.board, game.activePlayer)
        .filter((position) => getLegalDestinations(game.board, game.activePlayer, position).length > 0)
        .map(positionKey),
    );
  }, [game.activePlayer, game.board, game.phase]);

  const legalDestinationKeys = useMemo(
    () => new Set(legalDestinations.map(positionKey)),
    [legalDestinations],
  );

  useEffect(() => {
    if (capturePulse === null) return undefined;
    const timeoutId = window.setTimeout(() => setCapturePulse(null), 720);
    return () => window.clearTimeout(timeoutId);
  }, [capturePulse]);

  function execute(action: GameAction): void {
    const result = applyAction(game, action);
    if (!result.ok) {
      setNotice(errorMessage(result.error.code));
      return;
    }

    const previousTurnId = game.lastCompletedTurn?.id;
    const nextTurn = result.state.lastCompletedTurn;
    if (nextTurn !== null && nextTurn.id !== previousTurnId && nextTurn.result.capture !== null) {
      setCapturePulse(nextTurn.result.capture.target);
    }

    setGame(result.state);
    setSelectedOrigin(null);
    if (result.state.outcome !== null) {
      setNotice(outcomeMessage(result.state) ?? "本局结束");
    } else if (result.state.phase === "awaitingCaptureChoice") {
      setNotice("请选择其中一条夹击线。");
    } else if (nextTurn !== null && nextTurn.id !== previousTurnId && nextTurn.result.capture !== null) {
      setNotice(`${playerName(nextTurn.move.player)}吃掉了 1 枚棋子。`);
    } else {
      setNotice(`轮到${playerName(result.state.activePlayer)}行动。`);
    }
  }

  function handleIntersection(position: Position): void {
    if (game.phase !== "awaitingMove") return;

    const pieceId = getCell(game.board, position);
    const isCurrentPiece = pieceId !== null && getPieceOwner(pieceId) === game.activePlayer;
    if (isCurrentPiece) {
      if (selectedOrigin !== null && positionEquals(selectedOrigin, position)) {
        setSelectedOrigin(null);
        setNotice("已取消选择。");
        return;
      }
      if (!movablePieceKeys.has(positionKey(position))) {
        setNotice("这枚棋子目前没有合法移动。");
        return;
      }
      setSelectedOrigin(position);
      setNotice(`已选择${positionLabel(position)}的${playerName(game.activePlayer)}棋。`);
      return;
    }

    if (selectedOrigin !== null && legalDestinationKeys.has(positionKey(position))) {
      execute({ type: "relocate", from: selectedOrigin, to: position });
      return;
    }

    if (selectedOrigin !== null) {
      setNotice("请选择高亮的合法目标位置。");
    }
  }

  function reset(): void {
    setGame(restartGame());
    setSelectedOrigin(null);
    setCapturePulse(null);
    setNotice("黑方先行");
  }

  const blackCount = countPieces(game.board, "black");
  const whiteCount = countPieces(game.board, "white");
  const pendingCandidates = game.pendingTurn?.candidates ?? [];

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">LOCAL TWO-PLAYER</p>
          <h1>4×4 三子夹击棋</h1>
        </div>
        <button className="restart-button" type="button" onClick={reset} title="重新开始对局">
          <RefreshCw aria-hidden="true" size={18} />
          <span>重新开始</span>
        </button>
      </header>

      <section className="matchbar" aria-label="对局状态">
        <div className={`player-summary ${game.activePlayer === "black" && game.phase !== "gameOver" ? "is-active" : ""}`}>
          <span className="player-swatch piece-black" aria-hidden="true" />
          <span>黑方</span>
          <strong>{blackCount}</strong>
        </div>
        <div className="turn-status" aria-live="polite">
          <span className="turn-label">{game.outcome === null ? `第 ${game.turnNumber} 回合` : "对局结束"}</span>
          <span className="notice">{notice}</span>
        </div>
        <div className={`player-summary player-summary-right ${game.activePlayer === "white" && game.phase !== "gameOver" ? "is-active" : ""}`}>
          <strong>{whiteCount}</strong>
          <span>白方</span>
          <span className="player-swatch piece-white" aria-hidden="true" />
        </div>
      </section>

      <section className="game-layout" aria-label="棋局">
        <div className="board-column">
          <div className="board-frame">
            <div className="board-grid" role="grid" aria-label="4 乘 4 交叉点棋盘">
              {[0, 1, 2, 3].map((index) => (
                <span
                  className="board-line board-line-vertical"
                  key={`vertical-${index}`}
                  style={{ left: `${12.5 + index * 25}%` }}
                  aria-hidden="true"
                />
              ))}
              {[0, 1, 2, 3].map((index) => (
                <span
                  className="board-line board-line-horizontal"
                  key={`horizontal-${index}`}
                  style={{ top: `${12.5 + index * 25}%` }}
                  aria-hidden="true"
                />
              ))}

              {positions.map((position) => {
                const pieceId = getCell(game.board, position);
                const owner = pieceId === null ? null : getPieceOwner(pieceId);
                const key = positionKey(position);
                const selected = selectedOrigin !== null && positionEquals(selectedOrigin, position);
                const legalTarget = legalDestinationKeys.has(key);
                const movable = movablePieceKeys.has(key);
                const pulse = capturePulse !== null && positionEquals(capturePulse, position);
                const classNames = [
                  "intersection",
                  selected ? "is-selected" : "",
                  legalTarget ? "is-legal-target" : "",
                  movable ? "has-movable-piece" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const label = pieceId === null ? `空位，${positionLabel(position)}` : `${playerName(owner!)}棋，${positionLabel(position)}`;

                return (
                  <button
                    className={classNames}
                    type="button"
                    key={key}
                    onClick={() => handleIntersection(position)}
                    disabled={game.phase === "gameOver" || game.phase === "awaitingCaptureChoice"}
                    aria-label={label}
                    aria-pressed={selected}
                  >
                    {pieceId !== null && <span className={`piece ${playerClass(owner!)}`} aria-hidden="true" />}
                    {legalTarget && <span className="target-marker" aria-hidden="true" />}
                    {pulse && <span className="capture-pulse" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {game.outcome !== null && (
              <div className="result-overlay" role="status" aria-live="assertive">
                {game.outcome.reason === "threefoldRepetition" ? (
                  <>
                    <strong>三次重复，和棋</strong>
                    <span>完整局面第三次出现</span>
                  </>
                ) : (
                  <>
                    <span className={`result-piece ${playerClass(game.outcome.winner)}`} aria-hidden="true" />
                    <strong>{playerName(game.outcome.winner)}胜出</strong>
                    <span>{game.outcome.reason === "noLegalMoves" ? "对方无合法移动" : "对方仅剩两子"}</span>
                  </>
                )}
                <button type="button" onClick={reset}>
                  <RefreshCw aria-hidden="true" size={17} />
                  再来一局
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="side-column">
          {game.phase === "awaitingCaptureChoice" ? (
            <section className="capture-panel" aria-live="polite">
              <div className="panel-heading">
                <Target aria-hidden="true" size={20} />
                <div>
                  <h2>选择吃子</h2>
                  <p>本回合只能移除一枚对手棋子</p>
                </div>
              </div>
              <div className="capture-options">
                {pendingCandidates.map((candidate) => (
                  <button
                    className="capture-option"
                    key={candidate.id}
                    type="button"
                    onClick={() => execute({ type: "chooseCapture", candidateId: candidate.id })}
                  >
                    <span>{candidate.line.axis === "row" ? "横线夹击" : "竖线夹击"}</span>
                    <strong>{candidateDescription(candidate)}</strong>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section className="turn-panel">
              <span className={`large-swatch ${playerClass(game.activePlayer)}`} aria-hidden="true" />
              <div>
                <p className="panel-kicker">当前行动方</p>
                <h2>{game.outcome === null ? playerName(game.activePlayer) : "本局完成"}</h2>
                <p>{game.outcome === null ? "选择可移动的棋子" : "可重新开始新的对局"}</p>
              </div>
            </section>
          )}

          <section className="history-panel" aria-label="对局记录">
            <div className="history-heading">
              <h2>对局记录</h2>
              <span>{game.history.length} 手</span>
            </div>
            {game.history.length === 0 ? (
              <p className="history-empty">尚未落子</p>
            ) : (
              <ol className="history-list">
                {[...game.history].reverse().map((turn) => (
                  <li key={turn.id}>
                    <span>{turn.turnNumber}</span>
                    <p>{turnDescription(turn)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </section>
    </main>
  );
}
