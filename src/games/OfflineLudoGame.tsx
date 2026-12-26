import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Dices, Globe, RotateCcw, Trophy, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { playTone } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';
import { useOnlineRoom } from './multiplayer/useOnlineRoom';
import { OnlineRoomBar } from './multiplayer/OnlineRoomBar';

type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
type SeatType = 'human' | 'bot' | 'off';

interface TokenState {
  id: number;
  color: PlayerColor;
  /** -1 = inside home base, 0..50 = relative steps along main track, 51..55 = home stretch, 56 = finished center */
  progress: number;
}

const COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

const COLOR_META: Record<
  PlayerColor,
  { name: string; hex: string; darkHex: string; lightHex: string; startTrack: number }
> = {
  red: { name: 'Red', hex: '#ef4444', darkHex: '#991b1b', lightHex: '#fecaca', startTrack: 0 },
  green: { name: 'Green', hex: '#22c55e', darkHex: '#166534', lightHex: '#bbf7d0', startTrack: 13 },
  yellow: { name: 'Yellow', hex: '#eab308', darkHex: '#854d0e', lightHex: '#fef08a', startTrack: 26 },
  blue: { name: 'Blue', hex: '#3b82f6', darkHex: '#1e40af', lightHex: '#bfdbfe', startTrack: 39 },
};

// 52 outer track coordinates [col, row] on a 15x15 grid (0..14) starting at Red start (1, 6)
const OUTER_TRACK: [number, number][] = [
  // Red bottom-left -> right (0..4)
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  // Up into top arm left col (5..10)
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  // Top arm middle & right col top (11..12)
  [7, 0], [8, 0],
  // Down top arm right col (13..17) -> index 13 is Green start [8, 1]
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  // Right arm top row (18..23)
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  // Right edge middle & bottom (24..25)
  [14, 7], [14, 8],
  // Right arm bottom row leftwards (26..30) -> index 26 is Yellow start [13, 8]
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  // Down bottom arm right col (31..36)
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  // Bottom edge middle & left (37..38)
  [7, 14], [6, 14],
  // Up bottom arm left col (39..43) -> index 39 is Blue start [6, 13]
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  // Left arm bottom row leftwards (44..49)
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  // Left edge middle & top (50..51)
  [0, 7], [0, 6],
];

// Global track indices that are safe star tiles (start tiles + star tiles)
const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

// 5 home stretch tiles + 1 finish center for each color
const HOME_COLS: Record<PlayerColor, [number, number][]> = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6.45, 7]],
  green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6.45]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [7.55, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 7.55]],
};

// Home base 4 yard slots per color
const YARD_SLOTS: Record<PlayerColor, [number, number][]> = {
  red: [[1.7, 1.7], [3.3, 1.7], [1.7, 3.3], [3.3, 3.3]],
  green: [[10.7, 1.7], [12.3, 1.7], [10.7, 3.3], [12.3, 3.3]],
  yellow: [[10.7, 10.7], [12.3, 10.7], [10.7, 12.3], [12.3, 12.3]],
  blue: [[1.7, 10.7], [3.3, 10.7], [1.7, 12.3], [3.3, 12.3]],
};

function getGlobalTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (COLOR_META[color].startTrack + progress) % 52;
}

function getTokenGridCoord(tok: TokenState): [number, number] {
  if (tok.progress < 0) return YARD_SLOTS[tok.color][tok.id];
  if (tok.progress <= 50) {
    const g = getGlobalTrackIndex(tok.color, tok.progress)!;
    return OUTER_TRACK[g];
  }
  const homeIdx = Math.min(5, tok.progress - 51);
  return HOME_COLS[tok.color][homeIdx];
}

function createInitialTokens(seats: Record<PlayerColor, SeatType>): Record<PlayerColor, TokenState[]> {
  const result = {} as Record<PlayerColor, TokenState[]>;
  COLORS.forEach((c) => {
    result[c] = seats[c] === 'off'
      ? []
      : [0, 1, 2, 3].map((id) => ({ id, color: c, progress: -1 }));
  });
  return result;
}

interface LudoOnlineState {
  seats: Record<PlayerColor, SeatType>;
  tokens: Record<PlayerColor, TokenState[]>;
  activeTurn: PlayerColor;
  dice: number | null;
  hasRolled: boolean;
  rollingAnim: boolean;
  winners: PlayerColor[];
  logText: string;
}

type LudoOnlineAction =
  | { type: 'ROLL' }
  | { type: 'MOVE'; tokenId: number }
  | { type: 'RESET' };

export const OfflineLudoGame: React.FC = () => {
  const { studioUser } = useAuth();
  const [seats, setSeats] = useState<Record<PlayerColor, SeatType>>({
    red: 'human',
    green: 'bot',
    yellow: 'bot',
    blue: 'bot',
  });
  const [tokens, setTokens] = useState<Record<PlayerColor, TokenState[]>>(() =>
    createInitialTokens({ red: 'human', green: 'bot', yellow: 'bot', blue: 'bot' })
  );
  const [activeTurn, setActiveTurn] = useState<PlayerColor>('red');
  const [dice, setDice] = useState<number | null>(null);
  const [hasRolled, setHasRolled] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [winners, setWinners] = useState<PlayerColor[]>([]);
  const [logText, setLogText] = useState('Tap Roll Dice to start Ludo Match!');

  const snapshotRef = useRef<LudoOnlineState>({
    seats,
    tokens,
    activeTurn,
    dice,
    hasRolled,
    rollingAnim,
    winners,
    logText,
  });
  useEffect(() => {
    snapshotRef.current = { seats, tokens, activeTurn, dice, hasRolled, rollingAnim, winners, logText };
  }, [seats, tokens, activeTurn, dice, hasRolled, rollingAnim, winners, logText]);

  const remoteRollRef = useRef<() => void>(() => {});
  const remoteMoveRef = useRef<(color: PlayerColor, tokenId: number) => void>(() => {});
  const remoteResetRef = useRef<() => void>(() => {});

  const room = useOnlineRoom<LudoOnlineState, LudoOnlineAction>({
    gameId: 'ludo-king',
    maxPlayers: 4,
    localName: studioUser?.name || studioUser?.username || 'Player',
    onRemoteState: (remote) => {
      if (!remote || !remote.tokens) return;
      setSeats(remote.seats);
      setTokens(remote.tokens);
      setActiveTurn(remote.activeTurn);
      setDice(remote.dice);
      setHasRolled(remote.hasRolled);
      setRollingAnim(remote.rollingAnim);
      setWinners(remote.winners);
      setLogText(remote.logText);
    },
    onRemoteAction: (action, fromSeat) => {
      const seatColor = COLORS[fromSeat];
      if (!seatColor) return;
      if (action.type === 'RESET') {
        remoteResetRef.current();
        return;
      }
      if (snapshotRef.current.activeTurn !== seatColor) return;
      if (action.type === 'ROLL') {
        remoteRollRef.current();
      } else if (action.type === 'MOVE') {
        remoteMoveRef.current(seatColor, action.tokenId);
      }
    },
    onPeerReady: (joinedPlayers) => {
      // Ensure joined player seats are enabled as human
      setSeats((prev) => {
        const updated = { ...prev };
        joinedPlayers.forEach((p) => {
          const c = COLORS[p.seat];
          if (c) updated[c] = 'human';
        });
        return updated;
      });
      room.broadcastState(snapshotRef.current);
    },
  });

  // Host broadcasts authoritative state on every change
  useEffect(() => {
    if (room.isOnline && room.isHost) {
      room.broadcastState({ seats, tokens, activeTurn, dice, hasRolled, rollingAnim, winners, logText });
    }
  }, [seats, tokens, activeTurn, dice, hasRolled, rollingAnim, winners, logText, room.isOnline, room.isHost, room.broadcastState]);

  const myColor: PlayerColor = COLORS[room.mySeat] || 'red';
  const isRemoteHumanSeat = (color: PlayerColor) => {
    if (!room.isOnline) return false;
    const idx = COLORS.indexOf(color);
    return room.players.some((p) => p.seat === idx && p.seat !== room.mySeat);
  };
  const canLocalAct = !room.isOnline
    ? seats[activeTurn] === 'human'
    : activeTurn === myColor && seats[activeTurn] === 'human';

  const activeColors = useMemo(
    () => COLORS.filter((c) => seats[c] !== 'off' && !winners.includes(c)),
    [seats, winners]
  );

  const resetMatch = useCallback(
    (nextSeats: Record<PlayerColor, SeatType> = seats) => {
      const enabled = COLORS.filter((c) => nextSeats[c] !== 'off');
      if (enabled.length < 2) {
        setLogText('Enable at least 2 players to play Ludo!');
        return;
      }
      setTokens(createInitialTokens(nextSeats));
      setActiveTurn(enabled[0]);
      setDice(null);
      setHasRolled(false);
      setRollingAnim(false);
      setWinners([]);
      setLogText(`${COLOR_META[enabled[0]].name}'s turn — Roll Dice!`);
    },
    [seats]
  );

  const updateSeat = (color: PlayerColor, next: SeatType) => {
    const updated = { ...seats, [color]: next };
    const count = COLORS.filter((c) => updated[c] !== 'off').length;
    if (count < 2) return; // require minimum 2 seats
    setSeats(updated);
    resetMatch(updated);
  };

  const getLegalMoves = useCallback(
    (color: PlayerColor, roll: number): number[] => {
      return tokens[color]
        .filter((tok) => {
          if (tok.progress >= 56) return false;
          if (tok.progress < 0) return roll === 6;
          return tok.progress + roll <= 56;
        })
        .map((t) => t.id);
    },
    [tokens]
  );

  const advanceTurn = useCallback(
    (fromColor: PlayerColor, currentWinners: PlayerColor[]) => {
      const pool = COLORS.filter((c) => seats[c] !== 'off' && !currentWinners.includes(c));
      if (pool.length <= 1) {
        if (pool.length === 1) {
          setWinners([...currentWinners, pool[0]]);
        }
        setDice(null);
        setHasRolled(false);
        return;
      }
      const idx = COLORS.indexOf(fromColor);
      for (let i = 1; i <= 4; i++) {
        const cand = COLORS[(idx + i) % 4];
        if (seats[cand] !== 'off' && !currentWinners.includes(cand)) {
          setActiveTurn(cand);
          setDice(null);
          setHasRolled(false);
          setLogText(`${COLOR_META[cand].name}'s turn${seats[cand] === 'bot' ? ' (Bot)' : ''}`);
          return;
        }
      }
    },
    [seats]
  );

  const executeMove = useCallback(
    (color: PlayerColor, tokenId: number, roll: number) => {
      let captured = false;
      let reachedHome = false;
      let finishedAll = false;

      setTokens((prev) => {
        const next: Record<PlayerColor, TokenState[]> = {
          red: [...prev.red],
          green: [...prev.green],
          yellow: [...prev.yellow],
          blue: [...prev.blue],
        };
        const moving = next[color].find((t) => t.id === tokenId);
        if (!moving) return prev;

        const newProg = moving.progress < 0 ? 0 : moving.progress + roll;
        next[color] = next[color].map((t) =>
          t.id === tokenId ? { ...t, progress: newProg } : t
        );

        if (newProg === 56) {
          reachedHome = true;
          finishedAll = next[color].every((t) => t.progress === 56);
        }

        // Check opponent capture on non-safe outer track tiles
        const landedGlobal = getGlobalTrackIndex(color, newProg);
        if (landedGlobal !== null && !SAFE_TRACK_INDICES.has(landedGlobal)) {
          COLORS.forEach((other) => {
            if (other === color) return;
            next[other] = next[other].map((ot) => {
              const og = getGlobalTrackIndex(other, ot.progress);
              if (og === landedGlobal) {
                captured = true;
                return { ...ot, progress: -1 };
              }
              return ot;
            });
          });
        }
        return next;
      });

      if (captured) playTone(680, 0.14, 'triangle', 0.18);
      else if (reachedHome) playTone(880, 0.18, 'sine', 0.18);
      else playTone(440, 0.06, 'sine', 0.12);

      let nextWinners = winners;
      if (finishedAll && !winners.includes(color)) {
        nextWinners = [...winners, color];
        setWinners(nextWinners);
        saveZayroHighScore('ludo-king', 100);
        setLogText(`${COLOR_META[color].name} finished all 4 tokens!`);
        advanceTurn(color, nextWinners);
        return;
      }

      if (roll === 6 || captured || reachedHome) {
        setDice(null);
        setHasRolled(false);
        setLogText(
          `${COLOR_META[color].name} gets a bonus roll (${
            captured ? 'Captured!' : reachedHome ? 'Home!' : 'Rolled 6!'
          })`
        );
      } else {
        advanceTurn(color, nextWinners);
      }
    },
    [advanceTurn, winners]
  );

  const handleRollDice = useCallback(() => {
    if (hasRolled || rollingAnim || activeColors.length <= 1) return;
    setRollingAnim(true);
    playTone(320, 0.07, 'square', 0.08);
    window.setTimeout(() => {
      const roll = Math.floor(Math.random() * 6) + 1;
      setRollingAnim(false);
      setDice(roll);
      setHasRolled(true);
      const legal = getLegalMoves(activeTurn, roll);
      if (legal.length === 0) {
        setLogText(`${COLOR_META[activeTurn].name} rolled ${roll} — no legal moves.`);
        window.setTimeout(() => advanceTurn(activeTurn, winners), 650);
      } else if (legal.length === 1 && seats[activeTurn] === 'human') {
        // Smart quick-move when only 1 token can legally move
        setLogText(`${COLOR_META[activeTurn].name} rolled ${roll}!`);
        window.setTimeout(() => executeMove(activeTurn, legal[0], roll), 260);
      } else {
        setLogText(`${COLOR_META[activeTurn].name} rolled ${roll} — select a token!`);
      }
    }, 240);
  }, [hasRolled, rollingAnim, activeColors.length, getLegalMoves, activeTurn, advanceTurn, winners, seats, executeMove]);

  // Bind host handlers for incoming remote actions
  useEffect(() => {
    remoteRollRef.current = handleRollDice;
    remoteMoveRef.current = (color: PlayerColor, tokenId: number) => {
      const snap = snapshotRef.current;
      if (snap.hasRolled && snap.dice !== null) {
        executeMove(color, tokenId, snap.dice);
      }
    };
    remoteResetRef.current = () => resetMatch();
  }, [handleRollDice, executeMove, resetMatch]);

  // Bot turn automation (host only when online)
  useEffect(() => {
    if (room.isOnline && !room.isHost) return;
    if (activeColors.length <= 1) return;
    if (seats[activeTurn] !== 'bot') return;

    if (!hasRolled && !rollingAnim) {
      const t = window.setTimeout(handleRollDice, 420);
      return () => window.clearTimeout(t);
    }

    if (hasRolled && dice !== null) {
      const legal = getLegalMoves(activeTurn, dice);
      if (legal.length > 0) {
        const t = window.setTimeout(() => {
          // Bot heuristic: prioritize capture > reach home (56) > exit yard (-1) > furthest token
          let bestId = legal[0];
          let bestScore = -999;
          for (const id of legal) {
            const tok = tokens[activeTurn].find((x) => x.id === id)!;
            const nextProg = tok.progress < 0 ? 0 : tok.progress + dice;
            let score = nextProg;
            if (tok.progress < 0) score += 80;
            if (nextProg === 56) score += 120;
            const g = getGlobalTrackIndex(activeTurn, nextProg);
            if (g !== null && !SAFE_TRACK_INDICES.has(g)) {
              const hitsOpponent = COLORS.some(
                (other) =>
                  other !== activeTurn &&
                  tokens[other].some((ot) => getGlobalTrackIndex(other, ot.progress) === g)
              );
              if (hitsOpponent) score += 150;
            }
            if (g !== null && SAFE_TRACK_INDICES.has(g)) score += 25;
            if (score > bestScore) {
              bestScore = score;
              bestId = id;
            }
          }
          executeMove(activeTurn, bestId, dice);
        }, 420);
        return () => window.clearTimeout(t);
      }
    }
  }, [room.isOnline, room.isHost, activeColors.length, activeTurn, seats, hasRolled, rollingAnim, dice, getLegalMoves, handleRollDice, tokens, executeMove]);

  const legalSet = useMemo(() => {
    if (!hasRolled || dice === null || !canLocalAct) return new Set<number>();
    return new Set(getLegalMoves(activeTurn, dice));
  }, [hasRolled, dice, canLocalAct, activeTurn, getLegalMoves]);

  // Precompute cell coordinates stacked tokens so multiple tokens on 1 square spread cleanly
  const allTokens = useMemo(() => COLORS.flatMap((c) => tokens[c]), [tokens]);
  const coordGroups = useMemo(() => {
    const map = new Map<string, TokenState[]>();
    allTokens.forEach((tok) => {
      const [cx, cy] = getTokenGridCoord(tok);
      const key = `${cx.toFixed(2)},${cy.toFixed(2)}`;
      const list = map.get(key) || [];
      list.push(tok);
      map.set(key, list);
    });
    return map;
  }, [allTokens]);

  const onRollClick = () => {
    if (!canLocalAct || hasRolled || rollingAnim || activeColors.length <= 1) return;
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'ROLL' });
      return;
    }
    handleRollDice();
  };

  const onResetClick = () => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'RESET' });
      return;
    }
    resetMatch();
  };

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-5 bg-[radial-gradient(ellipse_at_top,#1a1f36_0%,#050a10_70%)]">
      <div className="max-w-5xl mx-auto space-y-3">
        <OnlineRoomBar
          title="Ludo Online Room (2–4P)"
          maxPlayers={4}
          status={room.status}
          roomCode={room.roomCode}
          isHost={room.isHost}
          mySeat={room.mySeat}
          players={room.players}
          error={room.error}
          transport={room.transport}
          seatLabels={['Red', 'Green', 'Yellow', 'Blue']}
          onCreateRoom={() => {
            room.createRoom();
          }}
          onJoinRoom={room.joinRoom}
          onLeaveRoom={room.leaveRoom}
          onClearError={room.clearError}
        />
        <div className="bg-[#0b121b]/95 border border-slate-800 rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start shadow-2xl">
      {/* Left: Classic 15x15 Ludo King Board (SVG) */}
      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-[540px] aspect-square rounded-xl overflow-hidden border-4 border-amber-500/40 bg-[#f8fafc] shadow-[0_0_40px_rgba(250,204,21,0.16)] select-none">
          <svg viewBox="0 0 15 15" className="w-full h-full block">
            {/* Base grid cells */}
            {Array.from({ length: 15 }).map((_, r) =>
              Array.from({ length: 15 }).map((__, c) => {
                let fill = '#ffffff';
                // Home stretch coloring
                if (r === 7 && c >= 1 && c <= 5) fill = '#ef4444';
                else if (c === 7 && r >= 1 && r <= 5) fill = '#22c55e';
                else if (r === 7 && c >= 9 && c <= 13) fill = '#eab308';
                else if (c === 7 && r >= 9 && r <= 13) fill = '#3b82f6';
                // Start tiles
                else if (c === 1 && r === 6) fill = '#ef4444';
                else if (c === 8 && r === 1) fill = '#22c55e';
                else if (c === 13 && r === 8) fill = '#eab308';
                else if (c === 6 && r === 13) fill = '#3b82f6';
                // Star safe tiles
                else if (
                  (c === 6 && r === 2) ||
                  (c === 12 && r === 6) ||
                  (c === 8 && r === 12) ||
                  (c === 2 && r === 8)
                ) {
                  fill = '#e2e8f0';
                }

                return (
                  <rect
                    key={`${c}-${r}`}
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill={fill}
                    stroke="#cbd5e1"
                    strokeWidth={0.04}
                  />
                );
              })
            )}

            {/* Star Markers on safe cells */}
            {[[1, 6], [6, 2], [8, 1], [12, 6], [13, 8], [8, 12], [6, 13], [2, 8]].map(([sc, sr]) => (
              <text
                key={`star-${sc}-${sr}`}
                x={sc + 0.5}
                y={sr + 0.68}
                textAnchor="middle"
                fontSize={0.56}
                fill="#0f172a"
                opacity={0.45}
              >
                ★
              </text>
            ))}

            {/* 4 Corner Yards */}
            <rect x={0} y={0} width={6} height={6} fill="#ef4444" stroke="#7f1d1d" strokeWidth={0.08} />
            <rect x={0.85} y={0.85} width={4.3} height={4.3} rx={0.45} fill="#ffffff" />
            <rect x={9} y={0} width={6} height={6} fill="#22c55e" stroke="#14532d" strokeWidth={0.08} />
            <rect x={9.85} y={0.85} width={4.3} height={4.3} rx={0.45} fill="#ffffff" />
            <rect x={9} y={9} width={6} height={6} fill="#eab308" stroke="#713f12" strokeWidth={0.08} />
            <rect x={9.85} y={9.85} width={4.3} height={4.3} rx={0.45} fill="#ffffff" />
            <rect x={0} y={9} width={6} height={6} fill="#3b82f6" stroke="#1e3a8a" strokeWidth={0.08} />
            <rect x={0.85} y={9.85} width={4.3} height={4.3} rx={0.45} fill="#ffffff" />

            {/* Yard circles */}
            {COLORS.map((c) =>
              YARD_SLOTS[c].map(([yx, yy], idx) => (
                <circle
                  key={`slot-${c}-${idx}`}
                  cx={yx + 0.5}
                  cy={yy + 0.5}
                  r={0.48}
                  fill={COLOR_META[c].lightHex}
                  stroke={COLOR_META[c].hex}
                  strokeWidth={0.07}
                />
              ))
            )}

            {/* Center Finish Home Triangles */}
            <polygon points="6,6 7.5,7.5 6,9" fill="#ef4444" stroke="#334155" strokeWidth={0.05} />
            <polygon points="6,6 9,6 7.5,7.5" fill="#22c55e" stroke="#334155" strokeWidth={0.05} />
            <polygon points="9,6 9,9 7.5,7.5" fill="#eab308" stroke="#334155" strokeWidth={0.05} />
            <polygon points="6,9 9,9 7.5,7.5" fill="#3b82f6" stroke="#334155" strokeWidth={0.05} />

            {/* Active Tokens */}
            {allTokens.map((tok) => {
              const [gx, gy] = getTokenGridCoord(tok);
              const key = `${gx.toFixed(2)},${gy.toFixed(2)}`;
              const group = coordGroups.get(key) || [tok];
              const idxInGroup = group.findIndex((x) => x.color === tok.color && x.id === tok.id);
              const spread = group.length > 1 ? 0.16 : 0;
              const angle = (idxInGroup / Math.max(1, group.length)) * Math.PI * 2;
              const cx = gx + 0.5 + Math.cos(angle) * spread;
              const cy = gy + 0.5 + Math.sin(angle) * spread;
              const scale = group.length > 1 ? 0.78 : 1;
              const isMovable = tok.color === activeTurn && legalSet.has(tok.id);

              return (
                <g
                  key={`tok-${tok.color}-${tok.id}`}
                  onClick={() => {
                    if (isMovable && dice !== null) {
                      if (room.isOnline && !room.isHost) {
                        room.sendAction({ type: 'MOVE', tokenId: tok.id });
                      } else {
                        executeMove(tok.color, tok.id, dice);
                      }
                    }
                  }}
                  style={{ cursor: isMovable ? 'pointer' : 'default' }}
                >
                  {isMovable && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={0.44 * scale}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth={0.08}
                      strokeDasharray="0.16 0.12"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={0.35 * scale}
                    fill={COLOR_META[tok.color].hex}
                    stroke={isMovable ? '#ffffff' : COLOR_META[tok.color].darkHex}
                    strokeWidth={isMovable ? 0.09 : 0.06}
                  />
                  <circle cx={cx} cy={cy} r={0.14 * scale} fill="#ffffff" opacity={0.85} />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right: Controls, Dice & 1-4 Player Pass-to-Pass / Bot Setup */}
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <span>Ludo King Arena</span>
              {room.isOnline && <Globe className="w-4 h-4 text-emerald-400" />}
            </h3>
            <p className="text-xs text-slate-400">
              {room.isOnline
                ? `You are ${COLOR_META[myColor].name} · Online Multiplayer`
                : '1–4 Players Pass & Play or Smart Bot AI'}
            </p>
          </div>
          <button
            type="button"
            onClick={onResetClick}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Game</span>
          </button>
        </div>

        {/* Turn & Dice Card */}
        <div className="rounded-xl bg-[#101925] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: COLOR_META[activeTurn].hex }}
              />
              <div>
                <div className="text-xs font-bold text-white">
                  {COLOR_META[activeTurn].name}&apos;s Turn (
                  {room.isOnline && activeTurn === myColor
                    ? 'You'
                    : isRemoteHumanSeat(activeTurn)
                      ? room.players.find((p) => p.seat === COLORS.indexOf(activeTurn))?.name || 'Online Player'
                      : seats[activeTurn] === 'bot'
                        ? 'Bot AI'
                        : 'Human'}
                  )
                </div>
                <div className="text-[11px] text-slate-400">{logText}</div>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-center font-mono text-2xl font-bold text-amber-300 shrink-0">
              {rollingAnim ? '...' : dice ?? '–'}
            </div>
          </div>

          <button
            type="button"
            onClick={onRollClick}
            disabled={hasRolled || rollingAnim || !canLocalAct || activeColors.length <= 1}
            className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Dices className="w-4 h-4" />
            <span>
              {rollingAnim
                ? 'Rolling...'
                : hasRolled
                  ? canLocalAct
                    ? `Rolled ${dice} — Pick Token`
                    : `Rolled ${dice}`
                  : !canLocalAct
                    ? room.isOnline && isRemoteHumanSeat(activeTurn)
                      ? `Waiting for ${COLOR_META[activeTurn].name}...`
                      : 'Bot Rolling...'
                    : 'Roll Dice'}
            </span>
          </button>
        </div>

        {/* Winners Podium */}
        {winners.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Trophy className="w-4 h-4" />
              <span>Match Standings</span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-slate-200">
              {winners.map((w, i) => (
                <span key={w} className="font-semibold">
                  #{i + 1} {COLOR_META[w].name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 1 / 2 / 3 / 4 Seat Configurator */}
        <div className="rounded-xl bg-[#101925] border border-slate-800 p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-200">
            Configure Players (Pass &amp; Play / Bot / Off)
          </div>
          <div className="space-y-2">
            {COLORS.map((c) => (
              <div
                key={c}
                className="flex items-center justify-between gap-2 bg-[#0b121b] border border-slate-800/80 rounded-lg px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: COLOR_META[c].hex }}
                  />
                  <span className="text-xs font-semibold text-white">{COLOR_META[c].name}</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    ({tokens[c].filter((t) => t.progress === 56).length}/4 Home)
                  </span>
                </div>
                <div className="inline-flex rounded-md bg-slate-900 p-0.5 border border-slate-800">
                  {(['human', 'bot', 'off'] as SeatType[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={room.isOnline && !room.isHost}
                      onClick={() => updateSeat(c, mode)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                        seats[c] === mode
                          ? mode === 'human'
                            ? 'bg-emerald-500 text-slate-950'
                            : mode === 'bot'
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {mode === 'human' && <User className="w-3 h-3" />}
                      {mode === 'bot' && <Bot className="w-3 h-3" />}
                      <span>{mode === 'human' ? 'Human' : mode === 'bot' ? 'Bot' : 'Off'}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
        </div>
      </div>
    </div>
  );
};
