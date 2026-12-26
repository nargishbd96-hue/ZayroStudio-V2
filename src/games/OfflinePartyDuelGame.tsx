import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bot,
  Brush,
  Check,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isZayroAudioMuted, playTone, setZayroAudioMuted, zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';
import { useOnlineRoom } from './multiplayer/useOnlineRoom';
import { OnlineRoomBar } from './multiplayer/OnlineRoomBar';

type PartySubGame = 'reflex-4p' | 'connect-4' | 'fake-artist' | 'championship';
type SeatKind = 'human' | 'bot' | 'off';

interface ReflexSeat {
  id: number;
  name: string;
  keyLabel: string;
  keyCode: string;
  color: string;
  bgClass: string;
  borderClass: string;
  kind: SeatKind;
  score: number;
}

const DEFAULT_SEATS: ReflexSeat[] = [
  { id: 0, name: 'P1 (Top-Left)', keyLabel: 'Q', keyCode: 'KeyQ', color: '#22d3ee', bgClass: 'bg-cyan-500/15', borderClass: 'border-cyan-400', kind: 'human', score: 0 },
  { id: 1, name: 'P2 (Top-Right)', keyLabel: 'P', keyCode: 'KeyP', color: '#f59e0b', bgClass: 'bg-amber-500/15', borderClass: 'border-amber-400', kind: 'bot', score: 0 },
  { id: 2, name: 'P3 (Bottom-Left)', keyLabel: 'Z', keyCode: 'KeyZ', color: '#10b981', bgClass: 'bg-emerald-500/15', borderClass: 'border-emerald-400', kind: 'human', score: 0 },
  { id: 3, name: 'P4 (Bottom-Right)', keyLabel: 'M', keyCode: 'KeyM', color: '#f43f5e', bgClass: 'bg-rose-500/15', borderClass: 'border-rose-400', kind: 'bot', score: 0 },
];

interface FakeArtistWord {
  en: string;
  bn: string;
  category: 'Animals' | 'Gaming' | 'Food' | 'Objects' | 'Bangla';
}

const FAKE_ARTIST_WORDS: FakeArtistWord[] = [
  { en: 'Cat', bn: 'বিড়াল', category: 'Animals' },
  { en: 'Royal Bengal Tiger', bn: 'বাঘ', category: 'Animals' },
  { en: 'Dragon', bn: 'ড্রাগন', category: 'Animals' },
  { en: 'Diamond Sword', bn: 'হীরার তলোয়ার', category: 'Gaming' },
  { en: 'Creeper / TNT', bn: 'বিস্ফোরক ব্লক', category: 'Gaming' },
  { en: 'Rocket Ship', bn: 'রকেট', category: 'Objects' },
  { en: 'Crown', bn: 'মুকুট', category: 'Objects' },
  { en: 'Mango', bn: 'আম', category: 'Food' },
  { en: 'Pizza Slice', bn: 'পিজ্জা', category: 'Food' },
  { en: 'Watermelon', bn: 'তরমুজ', category: 'Food' },
  { en: 'Rickshaw', bn: 'রিকশা', category: 'Bangla' },
  { en: 'River Boat', bn: 'নৌকা', category: 'Bangla' },
  { en: 'Hilsa Fish', bn: 'ইলিশ মাছ', category: 'Bangla' },
  { en: 'Football Goal', bn: 'ফুটবল', category: 'Objects' },
  { en: 'Rainbow', bn: 'রঙধনু', category: 'Objects' },
  { en: 'Castle', bn: 'দুর্গ', category: 'Gaming' },
];

const PLAYER_COLORS = ['#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#a855f7', '#ec4899'];

function triggerHaptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported haptic devices
  }
}

function playRevealSting() {
  playTone(220, 0.14, 'sawtooth', 0.12, 180);
  window.setTimeout(() => playTone(311, 0.18, 'triangle', 0.13, 277), 110);
  window.setTimeout(() => playTone(466, 0.28, 'sine', 0.14, 523), 240);
}

interface ChampionshipPlayer {
  id: number;
  name: string;
  color: string;
  points: number;
  wins: number;
}

interface PartyOnlineState {
  subGame: PartySubGame;
  seats: ReflexSeat[];
  roundState: 'idle' | 'waiting' | 'go' | 'round-over' | 'match-over';
  roundBanner: string;
  c4Board: number[][];
  c4Turn: 1 | 2;
  c4Winner: 0 | 1 | 2 | 3;
}

type PartyOnlineAction =
  | { type: 'REFLEX_TAP'; seatId: number }
  | { type: 'C4_DROP'; col: number }
  | { type: 'C4_RESET' };

export const OfflinePartyDuelGame: React.FC = () => {
  const { studioUser } = useAuth();
  const [subGame, setSubGame] = useState<PartySubGame>('reflex-4p');
  const [muted, setMuted] = useState<boolean>(() => isZayroAudioMuted());

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setZayroAudioMuted(next);
    if (!next) {
      zayroSfx.beep(true);
      triggerHaptic(20);
    }
  };

  // --- PARTY CHAMPIONSHIP TRACKER ---
  const [champPlayers, setChampPlayers] = useState<ChampionshipPlayer[]>([
    { id: 0, name: 'Player 1', color: '#22d3ee', points: 0, wins: 0 },
    { id: 1, name: 'Player 2', color: '#f59e0b', points: 0, wins: 0 },
    { id: 2, name: 'Player 3', color: '#10b981', points: 0, wins: 0 },
    { id: 3, name: 'Player 4', color: '#f43f5e', points: 0, wins: 0 },
  ]);
  const [champTargetRounds, setChampTargetRounds] = useState<number>(3);
  const [champRoundsPlayed, setChampRoundsPlayed] = useState<number>(0);
  const [champHistory, setChampHistory] = useState<string[]>([]);
  const [champBanner, setChampBanner] = useState<string | null>(null);

  const awardChampionshipPoints = useCallback(
    (winnerIndices: number[], pointsEach: number, eventLabel: string) => {
      setChampPlayers((prev) =>
        prev.map((p, idx) =>
          winnerIndices.includes(idx)
            ? { ...p, points: p.points + pointsEach, wins: p.wins + 1 }
            : p
        )
      );
      setChampRoundsPlayed((r) => r + 1);
      setChampHistory((prev) => [eventLabel, ...prev].slice(0, 8));
      setChampBanner(`+${pointsEach} Championship pts: ${eventLabel}`);
      window.setTimeout(() => setChampBanner(null), 3500);
    },
    []
  );

  const resetChampionship = () => {
    zayroSfx.beep(false);
    triggerHaptic(30);
    setChampPlayers((prev) => prev.map((p) => ({ ...p, points: 0, wins: 0 })));
    setChampRoundsPlayed(0);
    setChampHistory([]);
    setChampBanner(null);
  };

  const sortedChamp = useMemo(
    () => [...champPlayers].sort((a, b) => b.points - a.points || b.wins - a.wins),
    [champPlayers]
  );
  const championshipComplete = champRoundsPlayed >= champTargetRounds;

  // --- TAB 1: 1-2-3-4 PLAYER REFLEX DUEL ---
  const [seats, setSeats] = useState<ReflexSeat[]>(DEFAULT_SEATS);
  const [roundState, setRoundState] = useState<'idle' | 'waiting' | 'go' | 'round-over' | 'match-over'>('idle');
  const [roundBanner, setRoundBanner] = useState('Configure 1–4 players (Human Pass & Play or Bot) and start!');
  const [goTime, setGoTime] = useState(0);
  const timerRef = useRef<number | null>(null);
  const botTimersRef = useRef<number[]>([]);
  const roomOnlineFlagRef = useRef(false);
  const roomIsHostFlagRef = useRef(false);
  const roomMySeatFlagRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    botTimersRef.current.forEach((t) => window.clearTimeout(t));
    botTimersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startRound = useCallback(
    (freshMatch = false) => {
      clearTimers();
      zayroSfx.beep(false);
      triggerHaptic(20);
      const base = freshMatch ? seats.map((s) => ({ ...s, score: 0 })) : seats;
      if (freshMatch) setSeats(base);

      const activeSeats = base.filter((s) => s.kind !== 'off');
      if (activeSeats.length < 1) return;

      setRoundState('waiting');
      setRoundBanner('WAIT FOR GREEN FLASH... Do not tap early!');

      const delay = 1400 + Math.random() * 2400;
      timerRef.current = window.setTimeout(() => {
        const now = performance.now();
        setGoTime(now);
        setRoundState('go');
        setRoundBanner('TAP NOW!!');
        zayroSfx.beep(true);
        triggerHaptic(35);

        base.forEach((s) => {
          if (s.kind === 'bot' && (!roomOnlineFlagRef.current || roomIsHostFlagRef.current)) {
            const botDelay = 240 + Math.random() * 230;
            const bt = window.setTimeout(() => {
              handleSeatTap(s.id, true);
            }, botDelay);
            botTimersRef.current.push(bt);
          }
        });
      }, delay);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seats, clearTimers]
  );

  const handleSeatTap = useCallback(
    (seatId: number, isBot = false) => {
      if (!seats[seatId] || seats[seatId].kind === 'off') return;

      if (roundState === 'waiting' && !isBot) {
        clearTimers();
        zayroSfx.explosion();
        triggerHaptic([80, 40, 120]);
        setSeats((prev) =>
          prev.map((s, idx) => (idx === seatId ? { ...s, score: Math.max(0, s.score - 1) } : s))
        );
        setRoundState('round-over');
        setRoundBanner(`${seats[seatId].name} triggered bomb! Early tap (-1 pt)`);
        return;
      }

      if (roundState !== 'go') return;
      clearTimers();
      const reactionMs = Math.round(performance.now() - goTime);
      zayroSfx.hit();
      triggerHaptic(40);

      let matchWinnerName: string | null = null;
      let matchWinnerId: number | null = null;
      setSeats((prev) =>
        prev.map((s, idx) => {
          if (idx !== seatId) return s;
          const nextScore = s.score + 1;
          if (nextScore >= 5) {
            matchWinnerName = s.name;
            matchWinnerId = s.id;
            if (s.kind === 'human') saveZayroHighScore('party-duel-4p', Math.max(100, 700 - reactionMs));
          }
          return { ...s, score: nextScore };
        })
      );

      if (matchWinnerName !== null && matchWinnerId !== null) {
        setRoundState('match-over');
        setRoundBanner(`${matchWinnerName} WINS THE MATCH! (${reactionMs}ms final hit)`);
        zayroSfx.checkpoint();
        triggerHaptic([60, 40, 120]);
        awardChampionshipPoints(
          [matchWinnerId],
          3,
          `${champPlayers[matchWinnerId]?.name || matchWinnerName} won 4P Reflex`
        );
      } else {
        setRoundState('round-over');
        setRoundBanner(`${seats[seatId].name} scored in ${reactionMs}ms!`);
      }
    },
    [roundState, clearTimers, goTime, seats, awardChampionshipPoints, champPlayers]
  );

  useEffect(() => {
    if (subGame !== 'reflex-4p') return;
    const onKey = (e: KeyboardEvent) => {
      const idx = seats.findIndex((s) => s.keyCode === e.code && s.kind === 'human');
      if (idx >= 0) {
        if (roomOnlineFlagRef.current && idx !== roomMySeatFlagRef.current) return;
        e.preventDefault();
        handleSeatTap(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subGame, seats, handleSeatTap]);

  const cycleSeatKind = (id: number) => {
    if (roundState === 'waiting' || roundState === 'go') return;
    zayroSfx.beep(false);
    triggerHaptic(15);
    const order: SeatKind[] = ['human', 'bot', 'off'];
    setSeats((prev) => {
      const next = prev.map((s) =>
        s.id === id ? { ...s, kind: order[(order.indexOf(s.kind) + 1) % order.length] } : s
      );
      if (next.filter((x) => x.kind !== 'off').length === 0) return prev;
      return next;
    });
  };

  // --- TAB 2: CONNECT 4 (2P PASS & PLAY OR VS BOT) ---
  const [c4Mode, setC4Mode] = useState<'vs-bot' | 'pass-play'>('vs-bot');
  const [c4Board, setC4Board] = useState<number[][]>(() => Array.from({ length: 6 }, () => Array(7).fill(0)));
  const [c4Turn, setC4Turn] = useState<1 | 2>(1);
  const [c4Winner, setC4Winner] = useState<0 | 1 | 2 | 3>(0);

  const checkC4Win = (b: number[][]): 0 | 1 | 2 | 3 => {
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        const p = b[r][c];
        if (!p) continue;
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
          [1, 1],
          [1, -1],
        ]) {
          if (
            r + dr * 3 >= 0 &&
            r + dr * 3 < 6 &&
            c + dc * 3 >= 0 &&
            c + dc * 3 < 7 &&
            b[r + dr][c + dc] === p &&
            b[r + dr * 2][c + dc * 2] === p &&
            b[r + dr * 3][c + dc * 3] === p
          ) {
            return p as 1 | 2;
          }
        }
      }
    }
    if (b[0].every((v) => v !== 0)) return 3;
    return 0;
  };

  const dropDisc = useCallback(
    (col: number) => {
      if (c4Winner !== 0) return;
      let targetRow = -1;
      for (let r = 5; r >= 0; r--) {
        if (c4Board[r][col] === 0) {
          targetRow = r;
          break;
        }
      }
      if (targetRow < 0) return;

      const next = c4Board.map((row) => [...row]);
      next[targetRow][col] = c4Turn;
      zayroSfx.bounce(c4Turn === 1 ? 1.1 : 0.85);
      triggerHaptic(18);
      const w = checkC4Win(next);
      setC4Board(next);
      if (w !== 0) {
        setC4Winner(w);
        if (w === 1) {
          zayroSfx.checkpoint();
          triggerHaptic([50, 40, 100]);
          saveZayroHighScore('party-duel-4p', 500);
          awardChampionshipPoints([0], 3, `${champPlayers[0]?.name || 'P1'} won Connect 4`);
        } else if (w === 2) {
          zayroSfx.checkpoint();
          triggerHaptic([50, 40, 100]);
          if (c4Mode === 'pass-play') {
            awardChampionshipPoints([1], 3, `${champPlayers[1]?.name || 'P2'} won Connect 4`);
          }
        }
      } else {
        setC4Turn(c4Turn === 1 ? 2 : 1);
      }
    },
    [c4Board, c4Turn, c4Winner, c4Mode, awardChampionshipPoints, champPlayers]
  );

  useEffect(() => {
    if (roomOnlineFlagRef.current) return;
    if (subGame !== 'connect-4' || c4Mode !== 'vs-bot' || c4Turn !== 2 || c4Winner !== 0) return;
    const t = window.setTimeout(() => {
      const validCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => c4Board[0][c] === 0);
      if (validCols.length === 0) return;
      for (const pCheck of [2, 1]) {
        for (const c of validCols) {
          let rFound = -1;
          for (let r = 5; r >= 0; r--)
            if (c4Board[r][c] === 0) {
              rFound = r;
              break;
            }
          const copy = c4Board.map((row) => [...row]);
          copy[rFound][c] = pCheck;
          if (checkC4Win(copy) === pCheck) {
            dropDisc(c);
            return;
          }
        }
      }
      const ranked = [...validCols].sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
      dropDisc(ranked[Math.random() < 0.75 ? 0 : Math.floor(Math.random() * ranked.length)]);
    }, 420);
    return () => window.clearTimeout(t);
  }, [subGame, c4Mode, c4Turn, c4Winner, c4Board, dropDisc]);

  const resetC4 = useCallback((nextMode?: 'vs-bot' | 'pass-play') => {
    zayroSfx.beep(false);
    triggerHaptic(20);
    if (nextMode) setC4Mode(nextMode);
    setC4Board(Array.from({ length: 6 }, () => Array(7).fill(0)));
    setC4Turn(1);
    setC4Winner(0);
  }, []);

  // --- ONLINE MULTIPLAYER SYNC (4P Reflex Duel + 2P Connect 4) ---
  const partySnapshotRef = useRef<PartyOnlineState>({
    subGame,
    seats,
    roundState,
    roundBanner,
    c4Board,
    c4Turn,
    c4Winner,
  });
  useEffect(() => {
    partySnapshotRef.current = { subGame, seats, roundState, roundBanner, c4Board, c4Turn, c4Winner };
  }, [subGame, seats, roundState, roundBanner, c4Board, c4Turn, c4Winner]);

  const reflexTapRef = useRef<(seatId: number) => void>(() => {});
  const c4DropRef = useRef<(col: number) => void>(() => {});
  const c4ResetRef = useRef<() => void>(() => {});

  useEffect(() => {
    reflexTapRef.current = (seatId: number) => handleSeatTap(seatId, false);
    c4DropRef.current = (col: number) => dropDisc(col);
    c4ResetRef.current = () => resetC4('pass-play');
  }, [handleSeatTap, dropDisc, resetC4]);

  const room = useOnlineRoom<PartyOnlineState, PartyOnlineAction>({
    gameId: 'party-duel-4p',
    maxPlayers: 4,
    localName: studioUser?.name || studioUser?.username || 'Player',
    onRemoteState: (remote) => {
      if (!remote || !Array.isArray(remote.seats)) return;
      if (remote.subGame === 'reflex-4p' || remote.subGame === 'connect-4') {
        setSubGame(remote.subGame);
      }
      setSeats(remote.seats);
      setRoundState(remote.roundState);
      setRoundBanner(remote.roundBanner);
      setC4Board(remote.c4Board);
      setC4Turn(remote.c4Turn);
      setC4Winner(remote.c4Winner);
    },
    onRemoteAction: (action, fromSeat) => {
      if (action.type === 'REFLEX_TAP') {
        reflexTapRef.current(fromSeat);
      } else if (action.type === 'C4_DROP') {
        const expectedTurn: 1 | 2 = fromSeat === 0 ? 1 : 2;
        if (fromSeat <= 1 && partySnapshotRef.current.c4Turn === expectedTurn) {
          c4DropRef.current(action.col);
        }
      } else if (action.type === 'C4_RESET') {
        c4ResetRef.current();
      }
    },
    onPeerReady: (joinedPlayers) => {
      setSeats((prev) =>
        prev.map((s) => {
          const match = joinedPlayers.find((p) => p.seat === s.id);
          return match ? { ...s, kind: 'human', name: match.name } : s;
        })
      );
      room.broadcastState(partySnapshotRef.current);
    },
  });

  useEffect(() => {
    roomOnlineFlagRef.current = room.isOnline;
    roomIsHostFlagRef.current = room.isHost;
    roomMySeatFlagRef.current = room.mySeat;
    if (room.isOnline && room.isHost) {
      room.broadcastState({ subGame, seats, roundState, roundBanner, c4Board, c4Turn, c4Winner });
    }
  }, [subGame, seats, roundState, roundBanner, c4Board, c4Turn, c4Winner, room.isOnline, room.isHost, room.mySeat, room.broadcastState]);

  const onReflexTap = (seatId: number) => {
    if (room.isOnline) {
      if (seatId !== room.mySeat) return;
      if (!room.isHost) {
        room.sendAction({ type: 'REFLEX_TAP', seatId });
        return;
      }
    }
    handleSeatTap(seatId);
  };

  const onC4Drop = (col: number) => {
    if (room.isOnline) {
      const myC4Turn: 1 | 2 = room.mySeat === 0 ? 1 : 2;
      if (room.mySeat > 1 || c4Turn !== myC4Turn) return;
      if (!room.isHost) {
        room.sendAction({ type: 'C4_DROP', col });
        return;
      }
    } else if (c4Mode !== 'pass-play' && c4Turn !== 1) {
      return;
    }
    dropDisc(col);
  };

  const onC4Reset = (nextMode?: 'vs-bot' | 'pass-play') => {
    if (room.isOnline && !room.isHost) {
      room.sendAction({ type: 'C4_RESET' });
      return;
    }
    resetC4(nextMode);
  };

  // --- TAB 3: FAKE ARTIST (ফেক আর্টিস্ট — Pass & Play Drawing Spy) ---
  const [faPlayerCount, setFaPlayerCount] = useState<number>(4);
  const [faStage, setFaStage] = useState<'setup' | 'reveal-pass' | 'reveal-card' | 'draw' | 'vote' | 'fake-guess' | 'result'>('setup');
  const [faWord, setFaWord] = useState<FakeArtistWord>(FAKE_ARTIST_WORDS[0]);
  const [faSpyIndex, setFaSpyIndex] = useState<number>(0);
  const [faRevealCursor, setFaRevealCursor] = useState<number>(0);
  const [faDrawTurn, setFaDrawTurn] = useState<number>(0);
  const [faDrawRound, setFaDrawRound] = useState<number>(1);
  const [faTotalRounds] = useState<number>(2);
  const [faDrawnStrokeThisTurn, setFaDrawnStrokeThisTurn] = useState<boolean>(false);
  const [faVotes, setFaVotes] = useState<number[]>([]);
  const [faVoteCursor, setFaVoteCursor] = useState<number>(0);
  const [faGuessOptions, setFaGuessOptions] = useState<FakeArtistWord[]>([]);
  const [faOutcomeText, setFaOutcomeText] = useState<string>('');

  const faCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const faSnapshotRef = useRef<ImageData | null>(null);
  const faDrawingRef = useRef<boolean>(false);
  const faUsedStrokeRef = useRef<boolean>(false);

  const initFakeArtistCanvas = useCallback(() => {
    const canvas = faCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#08101c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Subtle paper grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 24; x < canvas.width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 24; y < canvas.height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
    faSnapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    if (faStage === 'draw') {
      // Save baseline snapshot when entering draw turn
      const canvas = faCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx && !faSnapshotRef.current) {
        initFakeArtistCanvas();
      }
    }
  }, [faStage, initFakeArtistCanvas]);

  const startFakeArtistGame = () => {
    zayroSfx.waveStart();
    triggerHaptic([30, 30, 50]);
    const picked = FAKE_ARTIST_WORDS[Math.floor(Math.random() * FAKE_ARTIST_WORDS.length)];
    const spy = Math.floor(Math.random() * faPlayerCount);
    setFaWord(picked);
    setFaSpyIndex(spy);
    setFaRevealCursor(0);
    setFaDrawTurn(0);
    setFaDrawRound(1);
    setFaDrawnStrokeThisTurn(false);
    faUsedStrokeRef.current = false;
    faSnapshotRef.current = null;
    setFaVotes(Array(faPlayerCount).fill(0));
    setFaVoteCursor(0);
    setFaOutcomeText('');
    setFaStage('reveal-pass');
  };

  const getFaPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = faCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const onFaPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (faStage !== 'draw' || faUsedStrokeRef.current) return;
    const c = faCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;

    faSnapshotRef.current = ctx.getImageData(0, 0, c.width, c.height);
    const pt = getFaPos(e);
    faDrawingRef.current = true;
    c.setPointerCapture(e.pointerId);
    ctx.strokeStyle = PLAYER_COLORS[faDrawTurn % PLAYER_COLORS.length];
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    setFaDrawnStrokeThisTurn(true);
    triggerHaptic(10);
  };

  const onFaPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!faDrawingRef.current || faStage !== 'draw') return;
    const ctx = faCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getFaPos(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const onFaPointerUp = () => {
    if (!faDrawingRef.current) return;
    faDrawingRef.current = false;
    faUsedStrokeRef.current = true;
    zayroSfx.slice();
  };

  const undoFakeArtistStroke = () => {
    const c = faCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !faSnapshotRef.current) return;
    ctx.putImageData(faSnapshotRef.current, 0, 0);
    faUsedStrokeRef.current = false;
    setFaDrawnStrokeThisTurn(false);
    zayroSfx.beep(false);
  };

  const confirmFakeArtistStroke = () => {
    if (!faDrawnStrokeThisTurn) return;
    const c = faCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) {
      faSnapshotRef.current = ctx.getImageData(0, 0, c.width, c.height);
    }
    zayroSfx.hit();
    triggerHaptic(20);
    faUsedStrokeRef.current = false;
    setFaDrawnStrokeThisTurn(false);

    if (faDrawTurn + 1 < faPlayerCount) {
      setFaDrawTurn(faDrawTurn + 1);
    } else if (faDrawRound < faTotalRounds) {
      setFaDrawRound(faDrawRound + 1);
      setFaDrawTurn(0);
    } else {
      setFaVoteCursor(0);
      setFaVotes(Array(faPlayerCount).fill(0));
      setFaStage('vote');
    }
  };

  const castFakeArtistVote = (suspectIdx: number) => {
    zayroSfx.beep(false);
    triggerHaptic(18);
    const nextVotes = [...faVotes];
    nextVotes[suspectIdx] = (nextVotes[suspectIdx] || 0) + 1;
    setFaVotes(nextVotes);

    if (faVoteCursor + 1 < faPlayerCount) {
      setFaVoteCursor(faVoteCursor + 1);
      return;
    }

    // Tally highest suspect
    let maxVotes = -1;
    let topSuspect = 0;
    nextVotes.forEach((v, idx) => {
      if (v > maxVotes) {
        maxVotes = v;
        topSuspect = idx;
      }
    });

    playRevealSting();
    triggerHaptic([70, 50, 120]);

    if (topSuspect === faSpyIndex) {
      // Spy caught! Give Fake Artist 1 chance to guess the word from 4 choices
      const decoys = FAKE_ARTIST_WORDS.filter((w) => w.en !== faWord.en)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const options = [faWord, ...decoys].sort(() => Math.random() - 0.5);
      setFaGuessOptions(options);
      setFaStage('fake-guess');
    } else {
      // Fake Artist escaped!
      const spyName = champPlayers[faSpyIndex]?.name || `Player ${faSpyIndex + 1}`;
      setFaOutcomeText(`${spyName} fooled everyone and escaped! Fake Artist WINS!`);
      awardChampionshipPoints([faSpyIndex], 4, `${spyName} won Fake Artist (Undetected)`);
      saveZayroHighScore('party-duel-4p', 450);
      setFaStage('result');
    }
  };

  const resolveFakeArtistGuess = (chosen: FakeArtistWord) => {
    const spyName = champPlayers[faSpyIndex]?.name || `Player ${faSpyIndex + 1}`;
    if (chosen.en === faWord.en) {
      zayroSfx.explosion();
      triggerHaptic([60, 40, 120]);
      setFaOutcomeText(`${spyName} was caught, BUT correctly guessed "${faWord.en}" (${faWord.bn}) to STEAL the win!`);
      awardChampionshipPoints([faSpyIndex], 4, `${spyName} stole Fake Artist with word guess`);
    } else {
      zayroSfx.checkpoint();
      triggerHaptic([40, 30, 80]);
      const realArtistIndices = Array.from({ length: faPlayerCount }, (_, i) => i).filter((i) => i !== faSpyIndex);
      setFaOutcomeText(`Real Artists caught ${spyName} & blocked the guess! Real Artists WIN!`);
      awardChampionshipPoints(realArtistIndices, 2, `Real Artists caught ${spyName} in Fake Artist`);
      saveZayroHighScore('party-duel-4p', 600);
    }
    setFaStage('result');
  };

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-5 bg-[radial-gradient(ellipse_at_top,#1f1433_0%,#050a10_70%)] text-slate-100">
      <div className="max-w-5xl mx-auto space-y-4">
        <OnlineRoomBar
          title="Party Online Hub (Reflex 4P & Connect 4)"
          maxPlayers={4}
          status={room.status}
          roomCode={room.roomCode}
          isHost={room.isHost}
          mySeat={room.mySeat}
          players={room.players}
          error={room.error}
          transport={room.transport}
          seatLabels={['P1', 'P2', 'P3', 'P4']}
          onCreateRoom={() => {
            setC4Mode('pass-play');
            room.createRoom();
          }}
          onJoinRoom={room.joinRoom}
          onLeaveRoom={room.leaveRoom}
          onClearError={room.clearError}
        />
        {/* Top Bar with Tabs + Championship Scoreboard Badge + Global Mute */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b131e]/95 border border-slate-800 rounded-xl p-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                1–4 Player Party &amp; Pass-to-Play Hub
              </h3>
              <p className="text-[11px] text-slate-400">
                Cup Progress: {champRoundsPlayed}/{champTargetRounds} Games Played
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                zayroSfx.beep(false);
                setSubGame('reflex-4p');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                subGame === 'reflex-4p'
                  ? 'bg-amber-400 border-amber-300 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              4P Reflex
            </button>
            <button
              type="button"
              onClick={() => {
                zayroSfx.beep(false);
                setSubGame('connect-4');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                subGame === 'connect-4'
                  ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              Connect 4
            </button>
            <button
              type="button"
              onClick={() => {
                zayroSfx.beep(false);
                setSubGame('fake-artist');
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                subGame === 'fake-artist'
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-slate-900 border-slate-700 text-rose-300 hover:border-rose-500/60'
              }`}
            >
              <Brush className="w-3.5 h-3.5" />
              Fake Artist (ফেক আর্টিস্ট)
            </button>
            <button
              type="button"
              onClick={() => {
                zayroSfx.beep(false);
                setSubGame('championship');
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                subGame === 'championship'
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                  : 'bg-slate-900 border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Championship ({sortedChamp[0]?.points ?? 0}pt)
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400"
              aria-label={muted ? 'Unmute party SFX' : 'Mute party SFX'}
              title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>

        {/* Live Championship Award Banner */}
        {champBanner && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/60 px-4 py-2.5 flex items-center justify-between text-xs font-bold text-emerald-200">
            <span className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              {champBanner}
            </span>
            <button
              type="button"
              onClick={() => setSubGame('championship')}
              className="underline text-amber-300 hover:text-amber-200"
            >
              View Standings
            </button>
          </div>
        )}

        {/* TAB 1: 4P REFLEX DUEL */}
        {subGame === 'reflex-4p' && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl p-5 border-2 text-center space-y-3 transition-colors ${
                roundState === 'go'
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : roundState === 'waiting'
                    ? 'bg-rose-950/70 border-rose-500 text-rose-100'
                    : 'bg-[#0b131e] border-slate-700 text-slate-100'
              }`}
            >
              <div className="font-display text-xl sm:text-2xl font-bold flex items-center justify-center gap-2">
                {roundState === 'match-over' ? <Crown className="w-6 h-6 text-amber-400" /> : <Zap className="w-6 h-6" />}
                <span>{roundBanner}</span>
              </div>
              {(!room.isOnline || room.isHost) && (roundState === 'idle' || roundState === 'round-over' || roundState === 'match-over') && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startRound(roundState === 'match-over' || roundState === 'idle')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>{roundState === 'round-over' ? 'Next Round' : 'Start 5-Pt Match'}</span>
                  </button>
                  {roundState === 'round-over' && (
                    <button
                      type="button"
                      onClick={() => startRound(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Match</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {seats.map((seat) => {
                const disabled = seat.kind === 'off';
                return (
                  <div
                    key={seat.id}
                    className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 transition-all ${
                      disabled
                        ? 'bg-slate-950/40 border-slate-800 opacity-45'
                        : `${seat.bgClass} ${seat.borderClass}`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{seat.name}</div>
                        <div className="text-[11px] text-slate-300">Key: [{seat.keyLabel}] or Tap Pad</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => cycleSeatKind(seat.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white hover:border-cyan-400"
                      >
                        {seat.kind === 'human' ? (
                          <>
                            <User className="w-3.5 h-3.5 text-emerald-400" /> Human
                          </>
                        ) : seat.kind === 'bot' ? (
                          <>
                            <Bot className="w-3.5 h-3.5 text-amber-400" /> Bot AI
                          </>
                        ) : (
                          'Off'
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={disabled || seat.kind === 'bot' || (room.isOnline && seat.id !== room.mySeat)}
                      onPointerDown={() => onReflexTap(seat.id)}
                      className="h-28 rounded-xl bg-slate-950/75 hover:bg-slate-900/90 active:scale-[0.98] border border-white/15 flex flex-col items-center justify-center gap-1 disabled:opacity-55"
                    >
                      <span className="font-mono text-3xl font-black text-white">{seat.score} / 5</span>
                      <span className="text-xs font-semibold text-slate-300">
                        {room.isOnline && seat.id === room.mySeat
                          ? 'YOUR PAD — TAP ON GREEN'
                          : seat.kind === 'human'
                            ? room.isOnline ? 'Remote Player Pad' : 'TAP HERE ON GREEN'
                            : seat.kind === 'bot'
                              ? 'Auto Bot Reflex'
                              : 'Seat Disabled'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CONNECT 4 */}
        {subGame === 'connect-4' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 flex justify-center">
              <div className="bg-blue-700 p-3 sm:p-4 rounded-2xl border-4 border-blue-900 shadow-2xl grid grid-cols-7 gap-2 w-full max-w-[490px]">
                {c4Board.map((row, r) =>
                  row.map((cell, c) => (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => onC4Drop(c)}
                      className={`aspect-square rounded-full border-2 border-blue-950 shadow-inner transition-colors ${
                        cell === 1
                          ? 'bg-rose-500'
                          : cell === 2
                            ? 'bg-amber-400'
                            : 'bg-[#070d16] hover:bg-slate-800'
                      }`}
                      aria-label={`Drop column ${c + 1}`}
                    />
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0b131e] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-lg font-bold text-white">Connect 4</h4>
                <button
                  type="button"
                  onClick={() => onC4Reset()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold text-amber-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
              {!room.isOnline && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onC4Reset('vs-bot')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border ${
                      c4Mode === 'vs-bot' ? 'bg-cyan-500 border-cyan-400 text-slate-950' : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    vs Bot AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onC4Reset('pass-play')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border ${
                      c4Mode === 'pass-play' ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    2P Pass &amp; Play
                  </button>
                </div>
              )}
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-sm font-bold">
                {c4Winner === 1
                  ? 'Red (Player 1) Wins!'
                  : c4Winner === 2
                    ? `${c4Mode === 'vs-bot' ? 'Yellow Bot' : 'Yellow (Player 2)'} Wins!`
                    : c4Winner === 3
                      ? 'Draw Board!'
                      : `${c4Turn === 1 ? 'Red (P1)' : c4Mode === 'vs-bot' ? 'Yellow Bot thinking...' : 'Yellow (P2)'}'s Turn`}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FAKE ARTIST (ফেক আর্টিস্ট) */}
        {subGame === 'fake-artist' && (
          <div className="rounded-2xl bg-[#0b131e] border border-slate-800 p-4 sm:p-6 space-y-5">
            {faStage === 'setup' && (
              <div className="max-w-xl mx-auto text-center space-y-4 py-2">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center mx-auto">
                  <Brush className="w-6 h-6 text-rose-400" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display text-xl font-bold text-white">
                    Fake Artist (ফেক আর্টিস্ট) — Pass &amp; Play
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    Everyone secretly sees a Bangla &amp; English word except 1 hidden Fake Artist! Pass the phone so each player draws 1 continuous stroke per turn, then vote out the Fake Artist!
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Select Number of Players
                  </label>
                  <div className="flex justify-center gap-2">
                    {[3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          zayroSfx.beep(false);
                          setFaPlayerCount(n);
                        }}
                        className={`w-12 h-11 rounded-xl font-mono font-bold text-sm border ${
                          faPlayerCount === n
                            ? 'bg-rose-500 border-rose-400 text-white'
                            : 'bg-slate-950 border-slate-700 text-slate-300'
                        }`}
                      >
                        {n}P
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startFakeArtistGame}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold shadow-lg"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Deal Secret Cards</span>
                </button>
              </div>
            )}

            {faStage === 'reveal-pass' && (
              <div className="max-w-md mx-auto text-center space-y-5 py-6">
                <EyeOff className="w-12 h-12 text-amber-400 mx-auto" />
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Privacy Screen ({faRevealCursor + 1} / {faPlayerCount})
                  </div>
                  <h4 className="font-display text-2xl font-bold text-white">
                    Pass phone to {champPlayers[faRevealCursor]?.name || `Player ${faRevealCursor + 1}`}
                  </h4>
                  <p className="text-xs text-slate-400">
                    Make sure nobody else is looking at your screen!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    zayroSfx.beep(true);
                    triggerHaptic(20);
                    setFaStage('reveal-card');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-bold"
                >
                  <Eye className="w-4 h-4" />
                  <span>Tap to Reveal My Word</span>
                </button>
              </div>
            )}

            {faStage === 'reveal-card' && (
              <div className="max-w-md mx-auto text-center space-y-5 py-4">
                <div
                  className={`rounded-2xl p-6 border-2 space-y-2 ${
                    faRevealCursor === faSpyIndex
                      ? 'bg-rose-950/60 border-rose-500'
                      : 'bg-emerald-950/50 border-emerald-500'
                  }`}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Category: {faWord.category}
                  </div>
                  {faRevealCursor === faSpyIndex ? (
                    <>
                      <div className="font-display text-2xl font-black text-rose-400">
                        YOU ARE THE FAKE ARTIST!
                      </div>
                      <div className="text-sm font-semibold text-rose-200">
                        আপনি ফেক আর্টিস্ট! গোপন শব্দ জানেন না — সবার সাথে মিলিয়ে আঁকার অভিনয় করুন!
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-display text-3xl font-black text-emerald-300">
                        {faWord.en}
                      </div>
                      <div className="text-xl font-bold text-white">{faWord.bn}</div>
                      <div className="text-xs text-slate-300 pt-1">
                        Draw 1 stroke clearly without giving it away to the Fake Artist!
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    zayroSfx.beep(false);
                    if (faRevealCursor + 1 < faPlayerCount) {
                      setFaRevealCursor(faRevealCursor + 1);
                      setFaStage('reveal-pass');
                    } else {
                      setFaDrawTurn(0);
                      setFaDrawRound(1);
                      setFaStage('draw');
                      window.setTimeout(() => initFakeArtistCanvas(), 30);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {faRevealCursor + 1 < faPlayerCount
                      ? 'Hide & Pass Next Player'
                      : 'Hide & Start Drawing!'}
                  </span>
                </button>
              </div>
            )}

            {faStage === 'draw' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: PLAYER_COLORS[faDrawTurn % PLAYER_COLORS.length] }}
                    />
                    <span className="text-sm font-bold text-white">
                      {champPlayers[faDrawTurn]?.name || `Player ${faDrawTurn + 1}`}&apos;s Turn — Draw 1 Stroke
                    </span>
                    <span className="text-xs font-mono text-cyan-300">
                      Round {faDrawRound}/{faTotalRounds} · Hint: {faWord.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!faDrawnStrokeThisTurn}
                      onClick={undoFakeArtistStroke}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200"
                    >
                      Undo Stroke
                    </button>
                    <button
                      type="button"
                      disabled={!faDrawnStrokeThisTurn}
                      onClick={confirmFakeArtistStroke}
                      className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold"
                    >
                      Done → Next Player
                    </button>
                  </div>
                </div>

                <canvas
                  ref={faCanvasRef}
                  width={760}
                  height={400}
                  onPointerDown={onFaPointerDown}
                  onPointerMove={onFaPointerMove}
                  onPointerUp={onFaPointerUp}
                  onPointerLeave={onFaPointerUp}
                  className="w-full max-h-[380px] rounded-xl border-2 border-slate-700 bg-[#08101c] cursor-crosshair touch-none"
                />
              </div>
            )}

            {faStage === 'vote' && (
              <div className="max-w-lg mx-auto text-center space-y-4 py-3">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  Vote Phase ({faVoteCursor + 1} / {faPlayerCount})
                </div>
                <h4 className="font-display text-xl font-bold text-white">
                  {champPlayers[faVoteCursor]?.name || `Player ${faVoteCursor + 1}`}: Who is the Fake Artist?
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  {Array.from({ length: faPlayerCount }, (_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => castFakeArtistVote(idx)}
                      className="p-3.5 rounded-xl bg-slate-950 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400 flex items-center gap-2.5 text-left"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                      />
                      <span className="text-sm font-bold text-white">
                        {champPlayers[idx]?.name || `Player ${idx + 1}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {faStage === 'fake-guess' && (
              <div className="max-w-lg mx-auto text-center space-y-4 py-3">
                <Flame className="w-10 h-10 text-amber-400 mx-auto" />
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase text-amber-300">
                    Fake Artist Caught! Last Chance Steal!
                  </div>
                  <h4 className="font-display text-xl font-bold text-white">
                    {champPlayers[faSpyIndex]?.name || `Player ${faSpyIndex + 1}`}, guess the secret word to STEAL victory:
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {faGuessOptions.map((opt) => (
                    <button
                      key={opt.en}
                      type="button"
                      onClick={() => resolveFakeArtistGuess(opt)}
                      className="p-3 rounded-xl bg-slate-950 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400 text-center"
                    >
                      <div className="text-sm font-bold text-white">{opt.en}</div>
                      <div className="text-xs text-slate-400">{opt.bn}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {faStage === 'result' && (
              <div className="max-w-lg mx-auto text-center space-y-4 py-4">
                <Award className="w-12 h-12 text-amber-400 mx-auto" />
                <h4 className="font-display text-xl font-bold text-white">{faOutcomeText}</h4>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs space-y-1.5">
                  <div>
                    Secret Word:{' '}
                    <strong className="text-emerald-300">
                      {faWord.en} ({faWord.bn})
                    </strong>
                  </div>
                  <div>
                    Hidden Fake Artist:{' '}
                    <strong className="text-rose-400">
                      {champPlayers[faSpyIndex]?.name || `Player ${faSpyIndex + 1}`}
                    </strong>
                  </div>
                </div>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={startFakeArtistGame}
                    className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold"
                  >
                    Play Another Round
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaStage('setup')}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
                  >
                    Change Players
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PARTY CHAMPIONSHIP MODE */}
        {subGame === 'championship' && (
          <div className="rounded-2xl bg-[#0b131e] border border-slate-800 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-6 h-6 text-amber-400" />
                <div>
                  <h4 className="font-display text-lg font-bold text-white">
                    Party Championship Cup ({champRoundsPlayed}/{champTargetRounds} Events)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Play 4P Reflex, Connect 4, or Fake Artist — points automatically count toward the Grand Champion trophy!
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={champTargetRounds}
                  onChange={(e) => setChampTargetRounds(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
                >
                  <option value={3}>3-Event Cup</option>
                  <option value={5}>5-Event Grand Cup</option>
                  <option value={7}>7-Event Marathon</option>
                </select>
                <button
                  type="button"
                  onClick={resetChampionship}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-rose-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Cup
                </button>
              </div>
            </div>

            {championshipComplete && sortedChamp[0] && (
              <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-cyan-500/20 border-2 border-amber-400 p-5 text-center space-y-2">
                <div className="flex items-center justify-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                  <Sparkles className="w-4 h-4" />
                  Grand Party Champion Crowned!
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="font-display text-2xl sm:text-3xl font-black text-white">
                  {sortedChamp[0].name} — {sortedChamp[0].points} Points!
                </div>
                <button
                  type="button"
                  onClick={resetChampionship}
                  className="mt-2 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
                >
                  Start Next Championship
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Live Standings (Edit Names Below)
                </div>
                {sortedChamp.map((p, rankIdx) => (
                  <div
                    key={p.id}
                    className="rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="font-mono text-xs font-bold text-amber-400 w-5">
                        #{rankIdx + 1}
                      </span>
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <input
                        type="text"
                        maxLength={18}
                        value={p.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setChampPlayers((prev) =>
                            prev.map((x) => (x.id === p.id ? { ...x, name: val } : x))
                          );
                        }}
                        className="bg-transparent border-b border-transparent focus:border-cyan-400 text-sm font-bold text-white focus:outline-none w-full"
                      />
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                      <span className="text-slate-400">{p.wins}W</span>
                      <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">
                        {p.points} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Recent Cup Results &amp; Quick Launch
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSubGame('reflex-4p')}
                    className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold hover:bg-amber-500/25"
                  >
                    + Play Reflex
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubGame('connect-4')}
                    className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 text-xs font-bold hover:bg-cyan-500/25"
                  >
                    + Connect 4
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubGame('fake-artist')}
                    className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold hover:bg-rose-500/25"
                  >
                    + Fake Artist
                  </button>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1.5 min-h-[140px]">
                  {champHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Win any Reflex Duel, Connect 4, or Fake Artist round to record cup points!
                    </p>
                  ) : (
                    champHistory.map((item, i) => (
                      <div key={i} className="text-xs text-slate-300 flex items-center gap-2">
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
