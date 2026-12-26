import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, FlipVertical2, Globe, RotateCcw, Trophy, Undo2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';
import { useOnlineRoom } from './multiplayer/useOnlineRoom';
import { OnlineRoomBar } from './multiplayer/OnlineRoomBar';

type Color = 'w' | 'b';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
interface Piece { color: Color; type: PieceType; }
type Board = (Piece | null)[][];

interface CastlingRights { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean; }
interface ChessState {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  ep: [number, number] | null;
}
interface Move {
  fr: number; fc: number; tr: number; tc: number;
  promo?: PieceType;
  castle?: 'K' | 'Q';
  epCapture?: boolean;
}

const PIECE_UNICODE: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};
const PIECE_VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function createInitialState(): ChessState {
  const b: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { color: 'b', type: back[c] };
    b[1][c] = { color: 'b', type: 'p' };
    b[6][c] = { color: 'w', type: 'p' };
    b[7][c] = { color: 'w', type: back[c] };
  }
  return { board: b, turn: 'w', castling: { wK: true, wQ: true, bK: true, bQ: true }, ep: null };
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(b: Board, tr: number, tc: number, byColor: Color): boolean {
  // Pawn attacks
  const pDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const r = tr + pDir;
    const c = tc + dc;
    if (inBounds(r, c) && b[r][c]?.color === byColor && b[r][c]?.type === 'p') return true;
  }
  // Knight
  const nJumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of nJumps) {
    const r = tr + dr; const c = tc + dc;
    if (inBounds(r, c) && b[r][c]?.color === byColor && b[r][c]?.type === 'n') return true;
  }
  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = tr + dr; const c = tc + dc;
      if (inBounds(r, c) && b[r][c]?.color === byColor && b[r][c]?.type === 'k') return true;
    }
  }
  // Orthogonal (Rook / Queen)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let r = tr + dr; let c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  // Diagonal (Bishop / Queen)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let r = tr + dr; let c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  return false;
}

function findKing(b: Board, color: Color): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.color === color && b[r][c]?.type === 'k') return [r, c];
    }
  }
  return null;
}

function inCheck(b: Board, color: Color): boolean {
  const kp = findKing(b, color);
  if (!kp) return false;
  return isSquareAttacked(b, kp[0], kp[1], color === 'w' ? 'b' : 'w');
}

function applyMove(state: ChessState, mv: Move): ChessState {
  const b = cloneBoard(state.board);
  const piece = b[mv.fr][mv.fc];
  if (!piece) return state;

  const castling = { ...state.castling };
  let ep: [number, number] | null = null;

  b[mv.tr][mv.tc] = mv.promo ? { color: piece.color, type: mv.promo } : piece;
  b[mv.fr][mv.fc] = null;

  if (mv.epCapture) {
    b[mv.fr][mv.tc] = null;
  }

  if (mv.castle === 'K') {
    b[mv.fr][5] = b[mv.fr][7];
    b[mv.fr][7] = null;
  } else if (mv.castle === 'Q') {
    b[mv.fr][3] = b[mv.fr][0];
    b[mv.fr][0] = null;
  }

  if (piece.type === 'p' && Math.abs(mv.tr - mv.fr) === 2) {
    ep = [(mv.fr + mv.tr) / 2, mv.fc];
  }

  // Revoke castling rights
  if (piece.type === 'k') {
    if (piece.color === 'w') { castling.wK = false; castling.wQ = false; }
    else { castling.bK = false; castling.bQ = false; }
  }
  if (mv.fr === 7 && mv.fc === 7) castling.wK = false;
  if (mv.fr === 7 && mv.fc === 0) castling.wQ = false;
  if (mv.fr === 0 && mv.fc === 7) castling.bK = false;
  if (mv.fr === 0 && mv.fc === 0) castling.bQ = false;
  if (mv.tr === 7 && mv.tc === 7) castling.wK = false;
  if (mv.tr === 7 && mv.tc === 0) castling.wQ = false;
  if (mv.tr === 0 && mv.tc === 7) castling.bK = false;
  if (mv.tr === 0 && mv.tc === 0) castling.bQ = false;

  return { board: b, turn: state.turn === 'w' ? 'b' : 'w', castling, ep };
}

function getPseudoMoves(state: ChessState, color: Color): Move[] {
  const b = state.board;
  const moves: Move[] = [];
  const opp: Color = color === 'w' ? 'b' : 'w';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.color !== color) continue;

      if (p.type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        // Forward 1
        if (inBounds(r + dir, c) && !b[r + dir][c]) {
          if (r + dir === promoRow) {
            (['q', 'r', 'b', 'n'] as PieceType[]).forEach((pr) =>
              moves.push({ fr: r, fc: c, tr: r + dir, tc: c, promo: pr })
            );
          } else {
            moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
            if (r === startRow && !b[r + dir * 2][c]) {
              moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
            }
          }
        }
        // Captures
        for (const dc of [-1, 1]) {
          const nr = r + dir; const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          if (b[nr][nc]?.color === opp) {
            if (nr === promoRow) {
              (['q', 'r', 'b', 'n'] as PieceType[]).forEach((pr) =>
                moves.push({ fr: r, fc: c, tr: nr, tc: nc, promo: pr })
              );
            } else {
              moves.push({ fr: r, fc: c, tr: nr, tc: nc });
            }
          } else if (state.ep && state.ep[0] === nr && state.ep[1] === nc) {
            moves.push({ fr: r, fc: c, tr: nr, tc: nc, epCapture: true });
          }
        }
      } else if (p.type === 'n') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr; const nc = c + dc;
          if (inBounds(nr, nc) && b[nr][nc]?.color !== color) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr; const nc = c + dc;
            if (inBounds(nr, nc) && b[nr][nc]?.color !== color) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          }
        }
        // Castling
        const row = color === 'w' ? 7 : 0;
        if (r === row && c === 4 && !inCheck(b, color)) {
          const canK = color === 'w' ? state.castling.wK : state.castling.bK;
          const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;
          if (canK && !b[row][5] && !b[row][6] && !isSquareAttacked(b, row, 5, opp) && !isSquareAttacked(b, row, 6, opp)) {
            moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'K' });
          }
          if (canQ && !b[row][3] && !b[row][2] && !b[row][1] && !isSquareAttacked(b, row, 3, opp) && !isSquareAttacked(b, row, 2, opp)) {
            moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'Q' });
          }
        }
      } else {
        const dirs =
          p.type === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] :
          p.type === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] :
          [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr; let nc = c + dc;
          while (inBounds(nr, nc)) {
            if (!b[nr][nc]) {
              moves.push({ fr: r, fc: c, tr: nr, tc: nc });
            } else {
              if (b[nr][nc]?.color === opp) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      }
    }
  }
  return moves;
}

function getLegalMoves(state: ChessState): Move[] {
  const pseudo = getPseudoMoves(state, state.turn);
  return pseudo.filter((mv) => {
    const next = applyMove(state, mv);
    return !inCheck(next.board, state.turn);
  });
}

function evaluateBoard(b: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 5;
      const adv = p.type === 'p' ? (p.color === 'w' ? (6 - r) * 8 : (r - 1) * 8) : 0;
      const val = PIECE_VALUE[p.type] + centerBonus + adv;
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function pickBotMove(state: ChessState, depth: 1 | 2): Move | null {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;

  const minimax = (s: ChessState, d: number, alpha: number, beta: number, maxing: boolean): number => {
    if (d === 0) return evaluateBoard(s.board);
    const legal = getLegalMoves(s);
    if (legal.length === 0) {
      if (inCheck(s.board, s.turn)) return s.turn === 'w' ? -99999 : 99999;
      return 0;
    }
    if (maxing) {
      let best = -Infinity;
      for (const m of legal) {
        best = Math.max(best, minimax(applyMove(s, m), d - 1, alpha, beta, false));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        best = Math.min(best, minimax(applyMove(s, m), d - 1, alpha, beta, true));
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
      return best;
    }
  };

  let bestScore = Infinity;
  let bestMoves: Move[] = [];
  for (const m of moves) {
    const val = minimax(applyMove(state, m), depth, -Infinity, Infinity, true);
    if (val < bestScore - 4) {
      bestScore = val;
      bestMoves = [m];
    } else if (Math.abs(val - bestScore) <= 4) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
}

function moveToNotation(state: ChessState, mv: Move): string {
  const files = 'abcdefgh';
  const piece = state.board[mv.fr][mv.fc];
  if (mv.castle === 'K') return 'O-O';
  if (mv.castle === 'Q') return 'O-O-O';
  const cap = Boolean(state.board[mv.tr][mv.tc] || mv.epCapture);
  const pChar = !piece || piece.type === 'p' ? (cap ? files[mv.fc] : '') : piece.type.toUpperCase();
  const dest = `${files[mv.tc]}${8 - mv.tr}`;
  return `${pChar}${cap ? 'x' : ''}${dest}${mv.promo ? `=${mv.promo.toUpperCase()}` : ''}`;
}

type ChessHistoryEntry = {
  state: ChessState;
  notation?: string;
  lastMove?: [number, number, number, number];
};

type ChessOnlineState = {
  history: ChessHistoryEntry[];
};

type ChessOnlineAction =
  | { type: 'MOVE'; mv: Move }
  | { type: 'RESET' }
  | { type: 'UNDO' };

export const OfflineChessGame: React.FC = () => {
  const { studioUser } = useAuth();
  const [mode, setMode] = useState<'vs-bot' | 'pass-play'>('vs-bot');
  const [botDiff, setBotDiff] = useState<'casual' | 'pro'>('pro');
  const [autoFlip, setAutoFlip] = useState(false);
  const [history, setHistory] = useState<ChessHistoryEntry[]>([
    { state: createInitialState() },
  ]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [pendingPromo, setPendingPromo] = useState<Move | null>(null);

  const historyRef = useRef<ChessHistoryEntry[]>(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const applyOnlineMoveRef = useRef<(mv: Move, fromSeat: number) => void>(() => {});
  const resetOnlineRef = useRef<() => void>(() => {});
  const undoOnlineRef = useRef<() => void>(() => {});

  const room = useOnlineRoom<ChessOnlineState, ChessOnlineAction>({
    gameId: 'chess-pro',
    maxPlayers: 2,
    localName: studioUser?.name || studioUser?.username || 'Player',
    onRemoteState: (remote) => {
      if (!remote || !Array.isArray(remote.history) || remote.history.length === 0) return;
      setHistory(remote.history);
      setSelected(null);
      setPendingPromo(null);
      if (remote.history.length > historyRef.current.length) {
        zayroSfx.bounce(1.05);
      }
    },
    onRemoteAction: (action, fromSeat) => {
      if (action.type === 'MOVE') {
        applyOnlineMoveRef.current(action.mv, fromSeat);
      } else if (action.type === 'RESET') {
        resetOnlineRef.current();
      } else if (action.type === 'UNDO') {
        undoOnlineRef.current();
      }
    },
    onPeerReady: () => {
      // Push latest board state immediately to newly connected opponent
      room.broadcastState({ history: historyRef.current });
    },
  });

  // Broadcast updated history whenever host changes it in online mode
  useEffect(() => {
    if (room.isOnline && room.isHost) {
      room.broadcastState({ history });
    }
  }, [history, room.isOnline, room.isHost, room.broadcastState]);

  const currentEntry = history[history.length - 1];
  const state = currentEntry.state;
  const legalMoves = useMemo(() => getLegalMoves(state), [state]);
  const checkNow = useMemo(() => inCheck(state.board, state.turn), [state]);

  const gameResult = useMemo(() => {
    if (legalMoves.length > 0) return null;
    if (checkNow) return state.turn === 'w' ? 'Black Wins by Checkmate!' : 'White Wins by Checkmate!';
    return 'Draw by Stalemate';
  }, [legalMoves.length, checkNow, state.turn]);

  useEffect(() => {
    if (gameResult && gameResult.startsWith('White Wins')) {
      saveZayroHighScore('chess-pro', Math.max(200, 1200 - history.length * 10));
    }
  }, [gameResult, history.length]);

  const commitMoveOnState = useCallback((baseHistory: ChessHistoryEntry[], mv: Move) => {
    const baseState = baseHistory[baseHistory.length - 1].state;
    const notation = moveToNotation(baseState, mv);
    const wasCapture = Boolean(baseState.board[mv.tr][mv.tc] || mv.epCapture);
    const nextState = applyMove(baseState, mv);
    setHistory([...baseHistory, { state: nextState, notation, lastMove: [mv.fr, mv.fc, mv.tr, mv.tc] }]);
    setSelected(null);
    setPendingPromo(null);
    if (wasCapture) zayroSfx.slice();
    else zayroSfx.bounce(1.1);
  }, []);

  const commitMove = useCallback((mv: Move) => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'MOVE', mv });
      setSelected(null);
      setPendingPromo(null);
      return;
    }
    commitMoveOnState(historyRef.current, mv);
  }, [commitMoveOnState, room]);

  useEffect(() => {
    applyOnlineMoveRef.current = (mv: Move, fromSeat: number) => {
      const latestHistory = historyRef.current;
      const latestState = latestHistory[latestHistory.length - 1].state;
      const expectedColor: Color = fromSeat === 0 ? 'w' : 'b';
      if (latestState.turn !== expectedColor) return;
      const legal = getLegalMoves(latestState);
      const valid = legal.find(
        (m) => m.fr === mv.fr && m.fc === mv.fc && m.tr === mv.tr && m.tc === mv.tc && m.promo === mv.promo
      );
      if (valid) commitMoveOnState(latestHistory, valid);
    };
  }, [commitMoveOnState]);

  // Bot response when Black's turn (offline vs-bot only)
  useEffect(() => {
    if (room.isOnline || mode !== 'vs-bot' || state.turn !== 'b' || gameResult) return;
    const t = window.setTimeout(() => {
      const mv = pickBotMove(state, botDiff === 'pro' ? 2 : 1);
      if (mv) commitMove(mv);
    }, 380);
    return () => window.clearTimeout(t);
  }, [room.isOnline, mode, state, gameResult, botDiff, commitMove]);

  const resetGameLocal = useCallback((nextMode?: 'vs-bot' | 'pass-play') => {
    if (nextMode) setMode(nextMode);
    setHistory([{ state: createInitialState() }]);
    setSelected(null);
    setPendingPromo(null);
  }, []);

  const resetGame = (nextMode?: 'vs-bot' | 'pass-play') => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'RESET' });
      return;
    }
    resetGameLocal(nextMode);
  };

  useEffect(() => {
    resetOnlineRef.current = () => resetGameLocal();
  }, [resetGameLocal]);

  const handleUndoLocal = useCallback(() => {
    const stepsBack = !room.isOnline && mode === 'vs-bot' && state.turn === 'w' && historyRef.current.length >= 3 ? 2 : 1;
    if (historyRef.current.length <= stepsBack) return;
    setHistory((prev) => prev.slice(0, prev.length - stepsBack));
    setSelected(null);
    setPendingPromo(null);
  }, [mode, room.isOnline, state.turn]);

  const handleUndo = () => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'UNDO' });
      return;
    }
    handleUndoLocal();
  };

  useEffect(() => {
    undoOnlineRef.current = () => handleUndoLocal();
  }, [handleUndoLocal]);

  const myColor: Color = room.isOnline ? (room.mySeat === 0 ? 'w' : 'b') : state.turn;
  const flipped = room.isOnline ? room.mySeat === 1 : mode === 'pass-play' && autoFlip && state.turn === 'b';
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const selectedMoves = useMemo(
    () => (selected ? legalMoves.filter((m) => m.fr === selected[0] && m.fc === selected[1]) : []),
    [selected, legalMoves]
  );

  const handleSquareClick = (r: number, c: number) => {
    if (gameResult || pendingPromo) return;
    if (room.isOnline) {
      if (state.turn !== myColor) return;
    } else if (mode === 'vs-bot' && state.turn === 'b') {
      return;
    }

    const matchingMoves = selectedMoves.filter((m) => m.tr === r && m.tc === c);
    if (matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.promo)) {
        setPendingPromo(matchingMoves[0]);
      } else {
        commitMove(matchingMoves[0]);
      }
      return;
    }

    const p = state.board[r][c];
    if (p && p.color === state.turn && (!room.isOnline || p.color === myColor)) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  const opponentOnline = room.players.find((p) => p.seat !== room.mySeat);

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-5 bg-[radial-gradient(ellipse_at_top,#0f2338_0%,#050a10_68%)] text-slate-100">
      <div className="max-w-5xl mx-auto space-y-3">
        <OnlineRoomBar
          title="Chess Online Arena (2P)"
          maxPlayers={2}
          status={room.status}
          roomCode={room.roomCode}
          isHost={room.isHost}
          mySeat={room.mySeat}
          players={room.players}
          error={room.error}
          transport={room.transport}
          seatLabels={['White', 'Black']}
          onCreateRoom={() => {
            resetGameLocal('pass-play');
            room.createRoom();
          }}
          onJoinRoom={room.joinRoom}
          onLeaveRoom={room.leaveRoom}
          onClearError={room.clearError}
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[520px] aspect-square rounded-xl overflow-hidden border-2 border-emerald-500/40 shadow-[0_0_40px_rgba(16,185,129,0.14)] grid grid-cols-8 grid-rows-8 select-none">
            {rows.map((r) =>
              cols.map((c) => {
                const isLight = (r + c) % 2 === 0;
                const p = state.board[r][c];
                const isSelected = selected?.[0] === r && selected?.[1] === c;
                const isLegal = selectedMoves.some((m) => m.tr === r && m.tc === c);
                const lm = currentEntry.lastMove;
                const isLast = lm && ((lm[0] === r && lm[1] === c) || (lm[2] === r && lm[3] === c));
                const isKingInCheck = checkNow && p?.type === 'k' && p.color === state.turn;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    className={`relative flex items-center justify-center text-3xl sm:text-4xl transition-colors ${
                      isKingInCheck
                        ? 'bg-rose-600'
                        : isSelected
                          ? 'bg-amber-400'
                          : isLast
                            ? isLight
                              ? 'bg-[#f6f669]'
                              : 'bg-[#baca2b]'
                            : isLight
                              ? 'bg-[#ebecd0]'
                              : 'bg-[#739552]'
                    }`}
                  >
                    {c === (flipped ? 7 : 0) && (
                      <span className={`absolute top-0.5 left-1 text-[9px] font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>
                        {8 - r}
                      </span>
                    )}
                    {r === (flipped ? 0 : 7) && (
                      <span className={`absolute bottom-0.5 right-1 text-[9px] font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>
                        {'abcdefgh'[c]}
                      </span>
                    )}
                    {p && (
                      <span
                        className={`leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${
                          p.color === 'w' ? 'text-white' : 'text-slate-950'
                        }`}
                        style={p.color === 'w' ? { WebkitTextStroke: '1px #1e293b' } : undefined}
                      >
                        {PIECE_UNICODE[p.color][p.type]}
                      </span>
                    )}
                    {isLegal && !p && (
                      <span className="w-3.5 h-3.5 rounded-full bg-slate-950/30 pointer-events-none" />
                    )}
                    {isLegal && p && (
                      <span className="absolute inset-1 rounded-full border-4 border-slate-950/35 pointer-events-none" />
                    )}
                  </button>
                );
              })
            )}

            {pendingPromo && (
              <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-3 z-20">
                <div className="text-sm font-bold text-white">Promote Pawn To:</div>
                <div className="flex gap-2">
                  {(['q', 'r', 'b', 'n'] as PieceType[]).map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => commitMove({ ...pendingPromo, promo: pr })}
                      className="w-14 h-14 rounded-xl bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-3xl flex items-center justify-center border border-slate-600"
                    >
                      {PIECE_UNICODE[state.turn][pr]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-[#0b131e]/95 border border-slate-800 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <span>Chess Pro</span>
                {room.isOnline && <Globe className="w-4 h-4 text-emerald-400" />}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>
            </div>

            {!room.isOnline && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => resetGame('vs-bot')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 border ${
                      mode === 'vs-bot'
                        ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>vs Bot AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => resetGame('pass-play')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 border ${
                      mode === 'pass-play'
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>2P Pass &amp; Play</span>
                  </button>
                </div>

                {mode === 'vs-bot' ? (
                  <div className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg p-2">
                    <span className="text-slate-400 font-semibold">Bot Strength:</span>
                    <div className="flex gap-1.5">
                      {(['casual', 'pro'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBotDiff(d)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase ${
                            botDiff === d ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAutoFlip((v) => !v)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border inline-flex items-center justify-center gap-1.5 ${
                      autoFlip
                        ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>{autoFlip ? 'Auto-Flip Board Per Turn: ON' : 'Auto-Flip Board Per Turn: OFF'}</span>
                  </button>
                )}
              </>
            )}

            {room.isOnline && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
                <span>You play: <strong className="text-white">{myColor === 'w' ? 'White (Host)' : 'Black (Guest)'}</strong></span>
                <span className="text-[11px] text-slate-300 truncate">
                  {opponentOnline ? `vs ${opponentOnline.name}` : 'Waiting for opponent...'}
                </span>
              </div>
            )}

            <div className={`rounded-xl p-3 border text-xs font-bold flex items-center gap-2 ${
              gameResult
                ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                : checkNow
                  ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                  : 'bg-slate-950 border-slate-800 text-slate-200'
            }`}>
              {gameResult && <Trophy className="w-4 h-4 text-amber-400 shrink-0" />}
              <span>
                {gameResult ??
                  (room.isOnline
                    ? `${state.turn === myColor ? 'Your turn' : "Opponent's turn"} (${state.turn === 'w' ? 'White' : 'Black'})${checkNow ? ' — CHECK!' : ''}`
                    : `${state.turn === 'w' ? 'White' : mode === 'vs-bot' ? 'Black (Bot thinking...)' : 'Black'} to move${checkNow ? ' — CHECK!' : ''}`)}
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-400">Move History</div>
              <div className="h-44 overflow-y-auto rounded-lg bg-slate-950 border border-slate-800 p-2.5 font-mono text-xs text-slate-300 grid grid-cols-2 gap-x-3 gap-y-1 content-start">
                {history.slice(1).map((h, i) => (
                  <div key={i} className="truncate">
                    <span className="text-slate-500 mr-1.5">{i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : ''}</span>
                    <span>{h.notation}</span>
                  </div>
                ))}
                {history.length <= 1 && <div className="col-span-2 text-slate-500">Make the opening move!</div>}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
