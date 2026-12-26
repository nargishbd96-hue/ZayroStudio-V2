import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Globe, RotateCcw, Trophy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';
import { useOnlineRoom } from './multiplayer/useOnlineRoom';
import { OnlineRoomBar } from './multiplayer/OnlineRoomBar';

type CarromMode = 'vs-bot' | 'pass-play';
type PieceKind = 'white' | 'black' | 'queen' | 'striker';

interface Disc {
  id: string;
  kind: PieceKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  pocketed: boolean;
}

const SIZE = 560;
const RAIL = 38;
const PLAY_MIN = RAIL;
const PLAY_MAX = SIZE - RAIL;
const CENTER = SIZE / 2;
const POCKET_R = 21;
const PIECE_R = 12.5;
const STRIKER_R = 16;
const FRICTION = 0.985;
const STOP_EPS = 0.09;

const POCKETS = [
  { x: PLAY_MIN + 14, y: PLAY_MIN + 14 },
  { x: PLAY_MAX - 14, y: PLAY_MIN + 14 },
  { x: PLAY_MIN + 14, y: PLAY_MAX - 14 },
  { x: PLAY_MAX - 14, y: PLAY_MAX - 14 },
];

const BASELINE_Y_P1 = PLAY_MAX - 62;
const BASELINE_Y_P2 = PLAY_MIN + 62;
const BASELINE_X_MIN = PLAY_MIN + 86;
const BASELINE_X_MAX = PLAY_MAX - 86;

function createInitialDiscs(): Disc[] {
  const discs: Disc[] = [];
  // Queen in center
  discs.push({ id: 'queen', kind: 'queen', x: CENTER, y: CENTER, vx: 0, vy: 0, r: PIECE_R, pocketed: false });

  // Inner ring: 6 alternating white/black
  const ring1 = PIECE_R * 2 + 1.5;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    discs.push({
      id: `r1-${i}`,
      kind: i % 2 === 0 ? 'white' : 'black',
      x: CENTER + Math.cos(a) * ring1,
      y: CENTER + Math.sin(a) * ring1,
      vx: 0,
      vy: 0,
      r: PIECE_R,
      pocketed: false,
    });
  }

  // Outer ring: 12 pieces (6 white, 6 black)
  const ring2 = PIECE_R * 4 + 3;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + 0.08;
    discs.push({
      id: `r2-${i}`,
      kind: i % 2 === 0 ? 'white' : 'black',
      x: CENTER + Math.cos(a) * ring2,
      y: CENTER + Math.sin(a) * ring2,
      vx: 0,
      vy: 0,
      r: PIECE_R,
      pocketed: false,
    });
  }

  // Striker
  discs.push({
    id: 'striker',
    kind: 'striker',
    x: CENTER,
    y: BASELINE_Y_P1,
    vx: 0,
    vy: 0,
    r: STRIKER_R,
    pocketed: false,
  });

  return discs;
}

interface CarromOnlineState {
  discs: Disc[];
  turn: 1 | 2;
  strikerX: number;
  queenOwner: 0 | 1 | 2;
  queenPendingCover: 0 | 1 | 2;
  statusText: string;
  winner: 0 | 1 | 2;
  counts: { whiteLeft: number; blackLeft: number; p1Score: number; p2Score: number };
  isMoving: boolean;
}

type CarromOnlineAction =
  | { type: 'SLIDE'; x: number }
  | { type: 'STRIKE'; x: number; vx: number; vy: number }
  | { type: 'RESET' };

export const OfflineCarromGame: React.FC = () => {
  const { studioUser } = useAuth();
  const [mode, setMode] = useState<CarromMode>('vs-bot');
  const [turn, setTurn] = useState<1 | 2>(1);
  const [strikerX, setStrikerX] = useState<number>(CENTER);
  const [queenOwner, setQueenOwner] = useState<0 | 1 | 2>(0); // 0=on board, 1/2=claimed
  const [queenPendingCover, setQueenPendingCover] = useState<0 | 1 | 2>(0);
  const [statusText, setStatusText] = useState('Slide striker or pull back on the striker to shoot!');
  const [winner, setWinner] = useState<0 | 1 | 2>(0);
  const [counts, setCounts] = useState({ whiteLeft: 9, blackLeft: 9, p1Score: 0, p2Score: 0 });
  const [isMoving, setIsMoving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const discsRef = useRef<Disc[]>(createInitialDiscs());
  const movingRef = useRef(false);
  const turnRef = useRef<1 | 2>(1);
  const modeRef = useRef<CarromMode>('vs-bot');
  const queenPendingRef = useRef<0 | 1 | 2>(0);
  const queenOwnerRef = useRef<0 | 1 | 2>(0);
  const winnerRef = useRef<0 | 1 | 2>(0);
  const countsRef = useRef(counts);
  const statusTextRef = useRef(statusText);
  const lastSyncRef = useRef(0);
  const onlineActiveRef = useRef(false);
  const onlineIsHostRef = useRef(false);
  const remoteResetRef = useRef<() => void>(() => {});
  const remoteStrikeRef = useRef<(x: number, vx: number, vy: number) => void>(() => {});
  const remoteSlideRef = useRef<(x: number) => void>(() => {});

  const shotPocketedRef = useRef<{ white: number; black: number; queen: boolean; striker: boolean }>({
    white: 0,
    black: 0,
    queen: false,
    striker: false,
  });

  const aimDragRef = useRef<{ active: boolean; currX: number; currY: number }>({
    active: false,
    currX: CENTER,
    currY: BASELINE_Y_P1,
  });

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { turnRef.current = turn; }, [turn]);
  useEffect(() => { queenPendingRef.current = queenPendingCover; }, [queenPendingCover]);
  useEffect(() => { queenOwnerRef.current = queenOwner; }, [queenOwner]);
  useEffect(() => { winnerRef.current = winner; }, [winner]);
  useEffect(() => { countsRef.current = counts; }, [counts]);
  useEffect(() => { statusTextRef.current = statusText; }, [statusText]);

  const room = useOnlineRoom<CarromOnlineState, CarromOnlineAction>({
    gameId: 'carrom-board',
    maxPlayers: 2,
    localName: studioUser?.name || studioUser?.username || 'Player',
    onRemoteState: (remote) => {
      if (!remote || !Array.isArray(remote.discs)) return;
      discsRef.current = remote.discs;
      movingRef.current = remote.isMoving;
      setIsMoving(remote.isMoving);
      setTurn(remote.turn);
      turnRef.current = remote.turn;
      setStrikerX(remote.strikerX);
      setQueenOwner(remote.queenOwner);
      queenOwnerRef.current = remote.queenOwner;
      setQueenPendingCover(remote.queenPendingCover);
      queenPendingRef.current = remote.queenPendingCover;
      setStatusText(remote.statusText);
      setWinner(remote.winner);
      winnerRef.current = remote.winner;
      setCounts(remote.counts);
    },
    onRemoteAction: (action, fromSeat) => {
      if (action.type === 'RESET') {
        remoteResetRef.current();
        return;
      }
      const actorTurn: 1 | 2 = fromSeat === 0 ? 1 : 2;
      if (turnRef.current !== actorTurn || movingRef.current || winnerRef.current !== 0) return;
      if (action.type === 'SLIDE') {
        remoteSlideRef.current(action.x);
      } else if (action.type === 'STRIKE') {
        remoteStrikeRef.current(action.x, action.vx, action.vy);
      }
    },
    onPeerReady: () => {
      room.broadcastState({
        discs: discsRef.current.map((d) => ({ ...d })),
        turn: turnRef.current,
        strikerX: discsRef.current.find((d) => d.kind === 'striker')?.x ?? CENTER,
        queenOwner: queenOwnerRef.current,
        queenPendingCover: queenPendingRef.current,
        statusText: statusTextRef.current,
        winner: winnerRef.current,
        counts: countsRef.current,
        isMoving: movingRef.current,
      });
    },
  });

  useEffect(() => {
    onlineActiveRef.current = room.isOnline;
    onlineIsHostRef.current = room.isHost;
  }, [room.isOnline, room.isHost]);

  const emitHostSnapshot = useCallback(() => {
    if (!onlineActiveRef.current || !onlineIsHostRef.current) return;
    room.broadcastState({
      discs: discsRef.current.map((d) => ({ ...d })),
      turn: turnRef.current,
      strikerX: discsRef.current.find((d) => d.kind === 'striker')?.x ?? CENTER,
      queenOwner: queenOwnerRef.current,
      queenPendingCover: queenPendingRef.current,
      statusText: statusTextRef.current,
      winner: winnerRef.current,
      counts: countsRef.current,
      isMoving: movingRef.current,
    });
  }, [room.broadcastState]);

  const emitHostSnapshotRef = useRef(emitHostSnapshot);
  useEffect(() => { emitHostSnapshotRef.current = emitHostSnapshot; }, [emitHostSnapshot]);

  const placeStrikerForTurn = useCallback((nextTurn: 1 | 2, xVal = CENTER) => {
    const striker = discsRef.current.find((d) => d.kind === 'striker');
    if (striker) {
      striker.pocketed = false;
      striker.vx = 0;
      striker.vy = 0;
      striker.x = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, xVal));
      striker.y = nextTurn === 1 ? BASELINE_Y_P1 : BASELINE_Y_P2;
    }
    setStrikerX(Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, xVal)));
  }, []);

  const resetGame = useCallback((nextMode?: CarromMode) => {
    if (nextMode) {
      setMode(nextMode);
      modeRef.current = nextMode;
    }
    discsRef.current = createInitialDiscs();
    movingRef.current = false;
    setIsMoving(false);
    setTurn(1);
    turnRef.current = 1;
    setStrikerX(CENTER);
    setQueenOwner(0);
    queenOwnerRef.current = 0;
    setQueenPendingCover(0);
    queenPendingRef.current = 0;
    setWinner(0);
    winnerRef.current = 0;
    setCounts({ whiteLeft: 9, blackLeft: 9, p1Score: 0, p2Score: 0 });
    setStatusText('Player 1 (White): Position striker & drag back to shoot!');
    aimDragRef.current.active = false;
  }, []);

  const returnOnePieceToCenter = useCallback((kind: 'white' | 'black' | 'queen') => {
    const target = discsRef.current.find((d) => d.kind === kind && d.pocketed);
    if (!target) return;
    target.pocketed = false;
    target.vx = 0;
    target.vy = 0;
    // Find free spot near center
    let offset = 0;
    let placed = false;
    while (!placed && offset < 120) {
      const a = offset * 0.7;
      const cx = CENTER + Math.cos(a) * offset;
      const cy = CENTER + Math.sin(a) * offset;
      const collides = discsRef.current.some(
        (other) => other.id !== target.id && !other.pocketed && Math.hypot(other.x - cx, other.y - cy) < other.r + target.r + 1
      );
      if (!collides) {
        target.x = cx;
        target.y = cy;
        placed = true;
      }
      offset += 10;
    }
    if (!placed) {
      target.x = CENTER;
      target.y = CENTER;
    }
  }, []);

  const finishTurn = useCallback(() => {
    const discs = discsRef.current;
    const sp = shotPocketedRef.current;
    const currentT = turnRef.current;
    const ownKind = currentT === 1 ? 'white' : 'black';
    const ownPocketed = currentT === 1 ? sp.white : sp.black;

    let msg = '';
    let keepTurn = false;

    // Handle Striker foul first
    if (sp.striker) {
      returnOnePieceToCenter(ownKind);
      if (queenPendingRef.current === currentT) {
        returnOnePieceToCenter('queen');
        setQueenPendingCover(0);
        queenPendingRef.current = 0;
      }
      msg = `Foul! ${currentT === 1 ? 'P1' : modeRef.current === 'vs-bot' ? 'Bot' : 'P2'} pocketed striker — 1 piece returned.`;
      keepTurn = false;
    } else {
      // Queen pending cover from previous shot
      if (queenPendingRef.current === currentT) {
        if (ownPocketed > 0) {
          setQueenOwner(currentT);
          queenOwnerRef.current = currentT;
          setQueenPendingCover(0);
          queenPendingRef.current = 0;
          msg = `${currentT === 1 ? 'P1' : modeRef.current === 'vs-bot' ? 'Bot' : 'P2'} covered the Red Queen (+3 bonus)!`;
          keepTurn = true;
        } else {
          returnOnePieceToCenter('queen');
          setQueenPendingCover(0);
          queenPendingRef.current = 0;
          msg = 'Queen not covered — returned to center.';
          keepTurn = false;
        }
      } else if (sp.queen) {
        if (ownPocketed > 0) {
          setQueenOwner(currentT);
          queenOwnerRef.current = currentT;
          msg = `${currentT === 1 ? 'P1' : modeRef.current === 'vs-bot' ? 'Bot' : 'P2'} pocketed & covered the Queen!`;
          keepTurn = true;
        } else {
          setQueenPendingCover(currentT);
          queenPendingRef.current = currentT;
          msg = 'Queen pocketed! Pocket your own coin on the next shot to cover it.';
          keepTurn = true;
        }
      } else if (ownPocketed > 0) {
        msg = `${currentT === 1 ? 'P1' : modeRef.current === 'vs-bot' ? 'Bot' : 'P2'} scored! Shoot again.`;
        keepTurn = true;
      } else {
        msg = 'Turn passes.';
        keepTurn = false;
      }
    }

    const whiteLeft = discs.filter((d) => d.kind === 'white' && !d.pocketed).length;
    const blackLeft = discs.filter((d) => d.kind === 'black' && !d.pocketed).length;
    const qLeft = discs.some((d) => d.kind === 'queen' && !d.pocketed);

    const p1Score = (9 - whiteLeft) + (queenOwnerRef.current === 1 ? 3 : 0);
    const p2Score = (9 - blackLeft) + (queenOwnerRef.current === 2 ? 3 : 0);
    setCounts({ whiteLeft, blackLeft, p1Score, p2Score });

    if (whiteLeft === 0 && !qLeft) {
      setWinner(1);
      winnerRef.current = 1;
      zayroSfx.checkpoint();
      saveZayroHighScore('carrom-board', p1Score * 100);
      setStatusText(`Player 1 Wins (${p1Score} - ${p2Score})!`);
      return;
    }
    if (blackLeft === 0 && !qLeft) {
      setWinner(2);
      winnerRef.current = 2;
      zayroSfx.checkpoint();
      setStatusText(`${modeRef.current === 'vs-bot' ? 'Bot' : 'Player 2'} Wins (${p2Score} - ${p1Score})!`);
      return;
    }

    const nextTurn: 1 | 2 = keepTurn ? currentT : currentT === 1 ? 2 : 1;
    setTurn(nextTurn);
    turnRef.current = nextTurn;
    placeStrikerForTurn(nextTurn, CENTER);
    setStatusText(
      msg +
        (nextTurn === 2 && !onlineActiveRef.current && modeRef.current === 'vs-bot'
          ? ' Bot is aiming...'
          : ` ${nextTurn === 1 ? 'P1 (White)' : 'P2 (Black)'} to play.`)
    );
    window.setTimeout(() => emitHostSnapshotRef.current(), 0);
  }, [placeStrikerForTurn, returnOnePieceToCenter]);

  // Bot AI shot trigger (disabled in online mode)
  useEffect(() => {
    if (room.isOnline || mode !== 'vs-bot' || turn !== 2 || isMoving || winner !== 0) return;
    const timer = window.setTimeout(() => {
      if (turnRef.current !== 2 || movingRef.current || winnerRef.current !== 0) return;
      const discs = discsRef.current;
      const targets = discs.filter((d) => !d.pocketed && (d.kind === 'black' || (queenOwnerRef.current === 0 && d.kind === 'queen')));
      const pool = targets.length > 0 ? targets : discs.filter((d) => !d.pocketed && d.kind !== 'striker');
      if (pool.length === 0) return;

      // Pick best aligned black coin toward any pocket
      let bestScore = -Infinity;
      let bestSx = CENTER;
      let bestVx = 0;
      let bestVy = 12;

      for (const t of pool) {
        for (const p of POCKETS) {
          const toPx = p.x - t.x;
          const toPy = p.y - t.y;
          const distTP = Math.hypot(toPx, toPy);
          if (distTP < 1) continue;
          const nx = toPx / distTP;
          const ny = toPy / distTP;
          // Ghost ball impact point
          const gx = t.x - nx * (t.r + STRIKER_R);
          const gy = t.y - ny * (t.r + STRIKER_R);
          if (gy <= BASELINE_Y_P2 + 8) continue; // Prefer forward shots from top baseline

          // Project ray back to top baseline
          const candidateX = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, gx - ((gy - BASELINE_Y_P2) * nx) / (ny || 0.001)));
          const aimDx = gx - candidateX;
          const aimDy = gy - BASELINE_Y_P2;
          const aimLen = Math.hypot(aimDx, aimDy);
          if (aimLen < 1) continue;
          const dot = (aimDx / aimLen) * nx + (aimDy / aimLen) * ny;
          const score = dot * 100 - distTP * 0.12 - (t.kind === 'queen' ? 5 : 0);
          if (score > bestScore && dot > 0.45) {
            bestScore = score;
            bestSx = candidateX;
            const power = Math.min(22, Math.max(11, 10 + (aimLen + distTP) * 0.018));
            bestVx = (aimDx / aimLen) * power;
            bestVy = (aimDy / aimLen) * power;
          }
        }
      }

      if (bestScore === -Infinity) {
        const t = pool[0];
        bestSx = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, t.x));
        const dx = t.x - bestSx;
        const dy = t.y - BASELINE_Y_P2;
        const d = Math.hypot(dx, dy) || 1;
        bestVx = (dx / d) * 14;
        bestVy = (dy / d) * 14;
      }

      const striker = discs.find((d) => d.kind === 'striker');
      if (striker) {
        striker.x = bestSx;
        striker.y = BASELINE_Y_P2;
        striker.vx = bestVx + (Math.random() - 0.5) * 0.55;
        striker.vy = bestVy + (Math.random() - 0.5) * 0.55;
        setStrikerX(bestSx);
        shotPocketedRef.current = { white: 0, black: 0, queen: false, striker: false };
        movingRef.current = true;
        setIsMoving(true);
        zayroSfx.whoosh();
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [room.isOnline, mode, turn, isMoving, winner]);

  // Physics + Render RAF Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const stepPhysics = () => {
      const discs = discsRef.current;
      let anyMoving = false;

      // Move + Rail bounce + Pocket check
      for (const d of discs) {
        if (d.pocketed) continue;
        d.x += d.vx;
        d.y += d.vy;
        d.vx *= FRICTION;
        d.vy *= FRICTION;

        if (Math.hypot(d.vx, d.vy) < STOP_EPS) {
          d.vx = 0;
          d.vy = 0;
        } else {
          anyMoving = true;
        }

        // Rail collisions
        if (d.x - d.r < PLAY_MIN) { d.x = PLAY_MIN + d.r; d.vx = Math.abs(d.vx) * 0.85; }
        if (d.x + d.r > PLAY_MAX) { d.x = PLAY_MAX - d.r; d.vx = -Math.abs(d.vx) * 0.85; }
        if (d.y - d.r < PLAY_MIN) { d.y = PLAY_MIN + d.r; d.vy = Math.abs(d.vy) * 0.85; }
        if (d.y + d.r > PLAY_MAX) { d.y = PLAY_MAX - d.r; d.vy = -Math.abs(d.vy) * 0.85; }

        // Pocket check
        for (const p of POCKETS) {
          if (Math.hypot(d.x - p.x, d.y - p.y) < POCKET_R - 2) {
            d.pocketed = true;
            d.vx = 0;
            d.vy = 0;
            zayroSfx.coin();
            if (d.kind === 'white') shotPocketedRef.current.white++;
            else if (d.kind === 'black') shotPocketedRef.current.black++;
            else if (d.kind === 'queen') shotPocketedRef.current.queen = true;
            else if (d.kind === 'striker') shotPocketedRef.current.striker = true;
            break;
          }
        }
      }

      // Elastic disc-disc collisions
      for (let i = 0; i < discs.length; i++) {
        const a = discs[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < discs.length; j++) {
          const b = discs[j];
          if (b.pocketed) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r;
          if (dist > 0 && dist < minDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const ma = a.kind === 'striker' ? 2.2 : 1;
            const mb = b.kind === 'striker' ? 2.2 : 1;
            const totalM = ma + mb;
            a.x -= nx * overlap * (mb / totalM);
            a.y -= ny * overlap * (mb / totalM);
            b.x += nx * overlap * (ma / totalM);
            b.y += ny * overlap * (ma / totalM);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const e = 0.88;
              const jImp = (-(1 + e) * velAlongNormal) / (1 / ma + 1 / mb);
              const ix = jImp * nx;
              const iy = jImp * ny;
              a.vx -= ix / ma;
              a.vy -= iy / ma;
              b.vx += ix / mb;
              b.vy += iy / mb;
              if (Math.abs(velAlongNormal) > 2.2) zayroSfx.bounce(0.7);
            }
          }
        }
      }

      if (movingRef.current && !anyMoving) {
        movingRef.current = false;
        setIsMoving(false);
        finishTurn();
      }
    };

    const drawBoard = () => {
      // Wooden outer frame
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, SIZE - 20, SIZE - 20);

      // Smooth maple play surface
      ctx.fillStyle = '#f5deb3';
      ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN);

      // Center decorative mandala ring
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(CENTER, CENTER, 66, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(CENTER, CENTER, 19, 0, Math.PI * 2); ctx.stroke();

      // Baselines (Top & Bottom)
      [BASELINE_Y_P1, BASELINE_Y_P2].forEach((by) => {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(BASELINE_X_MIN, by - 14); ctx.lineTo(BASELINE_X_MAX, by - 14);
        ctx.moveTo(BASELINE_X_MIN, by + 14); ctx.lineTo(BASELINE_X_MAX, by + 14);
        ctx.stroke();

        // Red baseline end circles
        [BASELINE_X_MIN, BASELINE_X_MAX].forEach((bx) => {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.5; ctx.stroke();
        });
      });

      // Diagonal foul lines
      ctx.strokeStyle = 'rgba(124, 45, 18, 0.35)';
      ctx.lineWidth = 1.2;
      [
        [PLAY_MIN + 56, PLAY_MIN + 56, CENTER - 86, CENTER - 86],
        [PLAY_MAX - 56, PLAY_MIN + 56, CENTER + 86, CENTER - 86],
        [PLAY_MIN + 56, PLAY_MAX - 56, CENTER - 86, CENTER + 86],
        [PLAY_MAX - 56, PLAY_MAX - 56, CENTER + 86, CENTER + 86],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });

      // 4 Corner Pockets
      for (const p of POCKETS) {
        ctx.fillStyle = '#090d14';
        ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Draw Discs
      for (const d of discsRef.current) {
        if (d.pocketed) continue;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.arc(d.x + 2, d.y + 3, d.r, 0, Math.PI * 2); ctx.fill();

        if (d.kind === 'white') {
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2); ctx.stroke();
        } else if (d.kind === 'black') {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = '#475569'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2); ctx.stroke();
        } else if (d.kind === 'queen') {
          ctx.fillStyle = '#e11d48';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, Math.PI * 2); ctx.fill();
        } else {
          // Striker
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#0891b2'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Draw aim slingshot guide when dragging
      if (aimDragRef.current.active) {
        const striker = discsRef.current.find((d) => d.kind === 'striker');
        if (striker) {
          const pullDx = striker.x - aimDragRef.current.currX;
          const pullDy = striker.y - aimDragRef.current.currY;
          const pullDist = Math.min(130, Math.hypot(pullDx, pullDy));
          if (pullDist > 8) {
            const nx = pullDx / Math.hypot(pullDx, pullDy);
            const ny = pullDy / Math.hypot(pullDx, pullDy);

            // Power ring around striker
            ctx.strokeStyle = pullDist > 90 ? '#ef4444' : '#06b6d4';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(striker.x, striker.y, 24 + (pullDist / 130) * 28, 0, Math.PI * 2);
            ctx.stroke();

            // Forward trajectory dashed arrow
            ctx.save();
            ctx.setLineDash([6, 6]);
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(striker.x, striker.y);
            ctx.lineTo(striker.x + nx * (75 + pullDist * 1.15), striker.y + ny * (75 + pullDist * 1.15));
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    const loop = () => {
      if (movingRef.current && (!onlineActiveRef.current || onlineIsHostRef.current)) {
        stepPhysics();
        const now = performance.now();
        if (onlineActiveRef.current && onlineIsHostRef.current && now - lastSyncRef.current > 60) {
          lastSyncRef.current = now;
          emitHostSnapshotRef.current();
        }
      }
      drawBoard();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [finishTurn]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c) return { x: CENTER, y: CENTER };
    const rect = c.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * SIZE,
      y: ((clientY - rect.top) / rect.height) * SIZE,
    };
  };

  const myTurnNum: 1 | 2 = room.isOnline ? (room.mySeat === 0 ? 1 : 2) : turn;
  const canHumanShoot = !isMoving && winner === 0 && (
    room.isOnline ? turn === myTurnNum : mode === 'pass-play' || turn === 1
  );

  useEffect(() => {
    remoteResetRef.current = () => {
      resetGame('pass-play');
      window.setTimeout(() => emitHostSnapshotRef.current(), 0);
    };
    remoteSlideRef.current = (xVal: number) => {
      const clamped = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, xVal));
      setStrikerX(clamped);
      const striker = discsRef.current.find((d) => d.kind === 'striker');
      if (striker) {
        striker.x = clamped;
        striker.y = turnRef.current === 1 ? BASELINE_Y_P1 : BASELINE_Y_P2;
      }
      emitHostSnapshotRef.current();
    };
    remoteStrikeRef.current = (xVal: number, vx: number, vy: number) => {
      const striker = discsRef.current.find((d) => d.kind === 'striker');
      if (!striker) return;
      const clamped = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, xVal));
      striker.x = clamped;
      striker.y = turnRef.current === 1 ? BASELINE_Y_P1 : BASELINE_Y_P2;
      const spd = Math.hypot(vx, vy);
      const cap = Math.min(23, spd);
      striker.vx = spd > 0 ? (vx / spd) * cap : 0;
      striker.vy = spd > 0 ? (vy / spd) * cap : 0;
      setStrikerX(clamped);
      shotPocketedRef.current = { white: 0, black: 0, queen: false, striker: false };
      movingRef.current = true;
      setIsMoving(true);
      zayroSfx.whoosh();
      emitHostSnapshotRef.current();
    };
  }, [resetGame]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canHumanShoot) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const striker = discsRef.current.find((d) => d.kind === 'striker');
    if (!striker) return;
    if (Math.hypot(pt.x - striker.x, pt.y - striker.y) <= 58) {
      e.currentTarget.setPointerCapture(e.pointerId);
      aimDragRef.current = { active: true, currX: pt.x, currY: pt.y };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDragRef.current.active) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    aimDragRef.current.currX = pt.x;
    aimDragRef.current.currY = pt.y;
  };

  const handlePointerUp = () => {
    if (!aimDragRef.current.active) return;
    aimDragRef.current.active = false;
    const striker = discsRef.current.find((d) => d.kind === 'striker');
    if (!striker) return;
    const dx = striker.x - aimDragRef.current.currX;
    const dy = striker.y - aimDragRef.current.currY;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return;

    const power = Math.min(23, Math.max(4, dist * 0.2));
    const vx = (dx / dist) * power;
    const vy = (dy / dist) * power;

    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'STRIKE', x: striker.x, vx, vy });
      return;
    }

    striker.vx = vx;
    striker.vy = vy;
    shotPocketedRef.current = { white: 0, black: 0, queen: false, striker: false };
    movingRef.current = true;
    setIsMoving(true);
    zayroSfx.whoosh();
    emitHostSnapshotRef.current();
  };

  const handleSliderChange = (val: number) => {
    if (!canHumanShoot) return;
    setStrikerX(val);
    const striker = discsRef.current.find((d) => d.kind === 'striker');
    if (striker) {
      striker.x = val;
      striker.y = turn === 1 ? BASELINE_Y_P1 : BASELINE_Y_P2;
    }
    if (room.isOnline) {
      if (room.isHost) emitHostSnapshotRef.current();
      else room.sendAction({ type: 'SLIDE', x: val });
    }
  };

  const handleResetClick = (nextMode?: CarromMode) => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'RESET' });
      return;
    }
    resetGame(nextMode);
    window.setTimeout(() => emitHostSnapshotRef.current(), 0);
  };

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-5 bg-[radial-gradient(ellipse_at_top,#2a180d_0%,#050a10_70%)] text-slate-100">
      <div className="max-w-5xl mx-auto space-y-3">
        <OnlineRoomBar
          title="Carrom Online Arena (2P)"
          maxPlayers={2}
          status={room.status}
          roomCode={room.roomCode}
          isHost={room.isHost}
          mySeat={room.mySeat}
          players={room.players}
          error={room.error}
          transport={room.transport}
          seatLabels={['P1 White', 'P2 Black']}
          onCreateRoom={() => {
            resetGame('pass-play');
            room.createRoom();
          }}
          onJoinRoom={room.joinRoom}
          onLeaveRoom={room.leaveRoom}
          onClearError={room.clearError}
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <div className="relative rounded-2xl overflow-hidden border-2 border-amber-500/60 shadow-[0_0_40px_rgba(245,158,11,0.18)] bg-[#451a03] w-full max-w-[520px] aspect-square">
            <canvas
              ref={canvasRef}
              width={SIZE}
              height={SIZE}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="w-full h-full block touch-none cursor-crosshair"
            />
          </div>

          <div className="w-full max-w-[520px] rounded-xl bg-[#0b131e] border border-slate-800 px-4 py-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold">
                {canHumanShoot ? 'Position Striker Left / Right' : isMoving ? 'Pieces in motion...' : 'Waiting for opponent...'}
              </span>
              <span className="font-mono text-amber-300 text-[11px]">Drag striker backward to shoot</span>
            </div>
            <input
              type="range"
              min={BASELINE_X_MIN}
              max={BASELINE_X_MAX}
              value={strikerX}
              disabled={!canHumanShoot}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-[#0b131e]/95 border border-slate-800 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <span>Carrom Board Pro</span>
                {room.isOnline && <Globe className="w-4 h-4 text-emerald-400" />}
              </h3>
              <button
                type="button"
                onClick={() => handleResetClick()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Board</span>
              </button>
            </div>

            {!room.isOnline && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleResetClick('vs-bot')}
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
                  onClick={() => handleResetClick('pass-play')}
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
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className={`p-3 rounded-xl border ${turn === 1 && winner === 0 ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-800 bg-slate-950/70'}`}>
                <div className="text-[11px] font-bold text-slate-300 truncate">
                  {room.isOnline
                    ? room.players.find((p) => p.seat === 0)?.name || 'P1 (White)'
                    : 'Player 1 (White)'}
                </div>
                <div className="font-mono text-xl font-bold text-white mt-0.5">{counts.p1Score} pts</div>
                <div className="text-[11px] text-slate-400">{counts.whiteLeft} coins left</div>
              </div>
              <div className={`p-3 rounded-xl border ${turn === 2 && winner === 0 ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-slate-950/70'}`}>
                <div className="text-[11px] font-bold text-slate-300 truncate">
                  {room.isOnline
                    ? room.players.find((p) => p.seat === 1)?.name || 'Waiting P2...'
                    : mode === 'vs-bot'
                      ? 'Bot (Black)'
                      : 'Player 2 (Black)'}
                </div>
                <div className="font-mono text-xl font-bold text-amber-300 mt-0.5">{counts.p2Score} pts</div>
                <div className="text-[11px] text-slate-400">{counts.blackLeft} coins left</div>
              </div>
            </div>

            <div className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs text-slate-200 flex items-center gap-2">
              {winner !== 0 && <Trophy className="w-4 h-4 text-amber-400 shrink-0" />}
              <span>{statusText}</span>
            </div>

            <div className="text-[11px] text-slate-400 space-y-1 pt-1 border-t border-slate-800/80">
              <p>• Use the bottom slider to slide the gold Striker along your baseline.</p>
              <p>• Drag backward from the Striker to aim and release to strike.</p>
              <p>• Pocketing the Red Queen (+3 pts) requires covering with your own coin.</p>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
