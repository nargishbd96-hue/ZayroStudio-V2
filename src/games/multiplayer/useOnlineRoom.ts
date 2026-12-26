import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';

export type RoomStatus = 'idle' | 'creating' | 'joining' | 'waiting' | 'connected' | 'error';
export type RoomTransport = 'idle' | 'webrtc' | 'local' | 'hybrid';

export interface RoomPlayer {
  id: string;
  name: string;
  seat: number;
  isHost: boolean;
  via: 'self' | 'webrtc' | 'local';
}

type WireMessage<TState, TAction> =
  | { type: 'HELLO'; fromId: string; name: string; via: 'webrtc' | 'local' }
  | { type: 'WELCOME'; seat: number; players: RoomPlayer[]; roomCode: string }
  | { type: 'PLAYERS'; players: RoomPlayer[] }
  | { type: 'STATE'; seq: number; state: TState }
  | { type: 'ACTION'; actionId: string; fromId: string; fromSeat: number; action: TAction }
  | { type: 'ROOM_FULL' }
  | { type: 'LEAVE'; fromId: string };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function makeClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 10);
  }
  return `p-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function hostPeerId(gameId: string, code: string): string {
  return `zayro-mp-${gameId}-${code.toLowerCase()}`;
}

function channelName(gameId: string, code: string): string {
  return `zayro-mp-bc-${gameId}-${code.toUpperCase()}`;
}

export interface UseOnlineRoomOptions<TState, TAction> {
  gameId: string;
  maxPlayers: number;
  localName?: string;
  onRemoteState?: (state: TState) => void;
  onRemoteAction?: (action: TAction, fromSeat: number, player: RoomPlayer | undefined) => void;
  onPeerReady?: (players: RoomPlayer[]) => void;
}

export interface UseOnlineRoomResult<TState, TAction> {
  status: RoomStatus;
  roomCode: string;
  isHost: boolean;
  isOnline: boolean;
  mySeat: number;
  players: RoomPlayer[];
  error: string | null;
  transport: RoomTransport;
  localPlayerName: string;
  createRoom: () => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
  broadcastState: (state: TState) => void;
  sendAction: (action: TAction) => void;
  clearError: () => void;
}

export function useOnlineRoom<TState = unknown, TAction = unknown>(
  options: UseOnlineRoomOptions<TState, TAction>
): UseOnlineRoomResult<TState, TAction> {
  const { gameId, maxPlayers, localName } = options;
  const effectiveName = (localName || '').trim().slice(0, 20) || 'Player';

  const [status, setStatus] = useState<RoomStatus>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [mySeat, setMySeat] = useState(0);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [transport, setTransport] = useState<RoomTransport>('idle');

  const clientIdRef = useRef<string>(makeClientId());
  const peerRef = useRef<Peer | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const hostConnRef = useRef<DataConnection | null>(null);
  const guestConnsRef = useRef<Map<string, DataConnection>>(new Map());
  const playersRef = useRef<RoomPlayer[]>([]);
  const isHostRef = useRef(false);
  const mySeatRef = useRef(0);
  const roomCodeRef = useRef('');
  const stateSeqRef = useRef(0);
  const lastRemoteSeqRef = useRef(0);
  const seenActionsRef = useRef<Set<string>>(new Set());
  const localNameRef = useRef(effectiveName);

  const onRemoteStateRef = useRef(options.onRemoteState);
  const onRemoteActionRef = useRef(options.onRemoteAction);
  const onPeerReadyRef = useRef(options.onPeerReady);

  useEffect(() => { localNameRef.current = effectiveName; }, [effectiveName]);
  useEffect(() => { onRemoteStateRef.current = options.onRemoteState; }, [options.onRemoteState]);
  useEffect(() => { onRemoteActionRef.current = options.onRemoteAction; }, [options.onRemoteAction]);
  useEffect(() => { onPeerReadyRef.current = options.onPeerReady; }, [options.onPeerReady]);

  const recomputeTransport = useCallback((list: RoomPlayer[]) => {
    const others = list.filter((p) => p.id !== clientIdRef.current);
    if (others.length === 0) {
      setTransport('idle');
      return;
    }
    const hasRtc = others.some((p) => p.via === 'webrtc');
    const hasLocal = others.some((p) => p.via === 'local');
    setTransport(hasRtc && hasLocal ? 'hybrid' : hasRtc ? 'webrtc' : 'local');
  }, []);

  const teardown = useCallback(() => {
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({ type: 'LEAVE', fromId: clientIdRef.current });
      } catch {
        // ignore closed channel
      }
      try {
        bcRef.current.close();
      } catch {
        // ignore
      }
      bcRef.current = null;
    }
    guestConnsRef.current.forEach((conn) => {
      try { conn.close(); } catch { /* ignore */ }
    });
    guestConnsRef.current.clear();
    if (hostConnRef.current) {
      try { hostConnRef.current.close(); } catch { /* ignore */ }
      hostConnRef.current = null;
    }
    if (peerRef.current) {
      try { peerRef.current.destroy(); } catch { /* ignore */ }
      peerRef.current = null;
    }
    playersRef.current = [];
    isHostRef.current = false;
    mySeatRef.current = 0;
    roomCodeRef.current = '';
    stateSeqRef.current = 0;
    lastRemoteSeqRef.current = 0;
    seenActionsRef.current.clear();
  }, []);

  const leaveRoom = useCallback(() => {
    teardown();
    setStatus('idle');
    setRoomCode('');
    setIsHost(false);
    setMySeat(0);
    setPlayers([]);
    setError(null);
    setTransport('idle');
  }, [teardown]);

  useEffect(() => () => teardown(), [teardown]);

  const sendToAllGuests = useCallback((msg: WireMessage<TState, TAction>) => {
    guestConnsRef.current.forEach((conn) => {
      if (conn.open) {
        try { conn.send(msg); } catch { /* ignore */ }
      }
    });
    if (bcRef.current) {
      try { bcRef.current.postMessage(msg); } catch { /* ignore */ }
    }
  }, []);

  const syncPlayers = useCallback(
    (next: RoomPlayer[]) => {
      const sorted = [...next].sort((a, b) => a.seat - b.seat);
      playersRef.current = sorted;
      setPlayers(sorted);
      recomputeTransport(sorted);
      const others = sorted.filter((p) => p.id !== clientIdRef.current);
      setStatus(others.length > 0 ? 'connected' : 'waiting');
    },
    [recomputeTransport]
  );

  const registerGuest = useCallback(
    (fromId: string, name: string, via: 'webrtc' | 'local', conn?: DataConnection) => {
      if (!isHostRef.current) return;
      const existing = playersRef.current.find((p) => p.id === fromId);
      if (existing) {
        if (conn) guestConnsRef.current.set(fromId, conn);
        const welcome: WireMessage<TState, TAction> = {
          type: 'WELCOME',
          seat: existing.seat,
          players: playersRef.current,
          roomCode: roomCodeRef.current,
        };
        if (conn?.open) {
          try { conn.send(welcome); } catch { /* ignore */ }
        }
        onPeerReadyRef.current?.(playersRef.current);
        return;
      }

      const taken = new Set(playersRef.current.map((p) => p.seat));
      let seat = -1;
      for (let s = 0; s < maxPlayers; s++) {
        if (!taken.has(s)) {
          seat = s;
          break;
        }
      }
      if (seat === -1) {
        const fullMsg: WireMessage<TState, TAction> = { type: 'ROOM_FULL' };
        if (conn?.open) {
          try { conn.send(fullMsg); } catch { /* ignore */ }
        } else if (bcRef.current) {
          try { bcRef.current.postMessage(fullMsg); } catch { /* ignore */ }
        }
        return;
      }

      if (conn) guestConnsRef.current.set(fromId, conn);
      const cleanName = (name || 'Player').trim().slice(0, 20) || `Player ${seat + 1}`;
      const nextList: RoomPlayer[] = [
        ...playersRef.current,
        { id: fromId, name: cleanName, seat, isHost: false, via },
      ];
      syncPlayers(nextList);

      const welcome: WireMessage<TState, TAction> = {
        type: 'WELCOME',
        seat,
        players: nextList,
        roomCode: roomCodeRef.current,
      };
      if (conn?.open) {
        try { conn.send(welcome); } catch { /* ignore */ }
      }
      sendToAllGuests({ type: 'PLAYERS', players: nextList });
      onPeerReadyRef.current?.(nextList);
    },
    [maxPlayers, sendToAllGuests, syncPlayers]
  );

  const removePlayer = useCallback(
    (fromId: string) => {
      if (!isHostRef.current) return;
      guestConnsRef.current.delete(fromId);
      const nextList = playersRef.current.filter((p) => p.id !== fromId);
      if (nextList.length === playersRef.current.length) return;
      syncPlayers(nextList);
      sendToAllGuests({ type: 'PLAYERS', players: nextList });
    },
    [sendToAllGuests, syncPlayers]
  );

  const handleHostIncoming = useCallback(
    (raw: unknown, via: 'webrtc' | 'local', conn?: DataConnection) => {
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as WireMessage<TState, TAction>;
      if (msg.type === 'HELLO') {
        if (msg.fromId === clientIdRef.current) return;
        registerGuest(msg.fromId, msg.name, via, conn);
      } else if (msg.type === 'LEAVE') {
        removePlayer(msg.fromId);
      } else if (msg.type === 'ACTION') {
        if (seenActionsRef.current.has(msg.actionId)) return;
        seenActionsRef.current.add(msg.actionId);
        if (seenActionsRef.current.size > 300) {
          const first = seenActionsRef.current.values().next().value;
          if (first) seenActionsRef.current.delete(first);
        }
        const player = playersRef.current.find((p) => p.id === msg.fromId);
        onRemoteActionRef.current?.(msg.action, player?.seat ?? msg.fromSeat, player);
      }
    },
    [registerGuest, removePlayer]
  );

  const handleGuestIncoming = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as WireMessage<TState, TAction>;
      if (msg.type === 'WELCOME') {
        mySeatRef.current = msg.seat;
        setMySeat(msg.seat);
        syncPlayers(msg.players);
      } else if (msg.type === 'PLAYERS') {
        const self = msg.players.find((p) => p.id === clientIdRef.current);
        if (self) {
          mySeatRef.current = self.seat;
          setMySeat(self.seat);
        }
        syncPlayers(msg.players);
      } else if (msg.type === 'STATE') {
        if (msg.seq <= lastRemoteSeqRef.current) return;
        lastRemoteSeqRef.current = msg.seq;
        onRemoteStateRef.current?.(msg.state);
      } else if (msg.type === 'ROOM_FULL') {
        setError('This room is already full.');
        setStatus('error');
      } else if (msg.type === 'LEAVE') {
        const host = playersRef.current.find((p) => p.isHost);
        if (host && host.id === msg.fromId) {
          setError('Host left the room.');
          setStatus('error');
        }
      }
    },
    [syncPlayers]
  );

  const attachHostBroadcast = useCallback(
    (code: string) => {
      if (typeof BroadcastChannel === 'undefined') return;
      const bc = new BroadcastChannel(channelName(gameId, code));
      bc.onmessage = (ev) => handleHostIncoming(ev.data, 'local');
      bcRef.current = bc;
    },
    [gameId, handleHostIncoming]
  );

  const createRoom = useCallback(() => {
    teardown();
    setError(null);
    const code = generateRoomCode();
    roomCodeRef.current = code;
    isHostRef.current = true;
    mySeatRef.current = 0;

    setRoomCode(code);
    setIsHost(true);
    setMySeat(0);
    setStatus('waiting');

    const hostPlayer: RoomPlayer = {
      id: clientIdRef.current,
      name: localNameRef.current,
      seat: 0,
      isHost: true,
      via: 'self',
    };
    playersRef.current = [hostPlayer];
    setPlayers([hostPlayer]);
    attachHostBroadcast(code);

    try {
      const peer = new Peer(hostPeerId(gameId, code), { debug: 0 });
      peerRef.current = peer;

      peer.on('open', () => {
        if (isHostRef.current) {
          setStatus(playersRef.current.length > 1 ? 'connected' : 'waiting');
        }
      });

      peer.on('connection', (conn) => {
        let boundPeerId: string | null = null;
        conn.on('data', (data) => {
          if (data && typeof data === 'object' && (data as WireMessage<TState, TAction>).type === 'HELLO') {
            boundPeerId = (data as { fromId: string }).fromId;
          }
          handleHostIncoming(data, 'webrtc', conn);
        });
        conn.on('close', () => {
          if (boundPeerId) removePlayer(boundPeerId);
        });
        conn.on('error', () => {
          if (boundPeerId) removePlayer(boundPeerId);
        });
      });

      peer.on('error', (err) => {
        const msg = err?.message || '';
        if (err?.type === 'unavailable-id') {
          // Retry with a new code automatically
          createRoom();
          return;
        }
        // Keep BroadcastChannel active even if internet signaling is offline
        if (playersRef.current.length <= 1 && !msg.toLowerCase().includes('lost')) {
          setStatus('waiting');
        }
      });
    } catch {
      // Offline / no WebRTC signaling: BroadcastChannel room still works across tabs!
      setStatus('waiting');
    }
  }, [attachHostBroadcast, gameId, handleHostIncoming, removePlayer, teardown]);

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = sanitizeRoomCode(rawCode);
      if (code.length < 3) {
        setError('Enter a valid room code (e.g. Z7K4).');
        return;
      }

      teardown();
      setError(null);
      roomCodeRef.current = code;
      isHostRef.current = false;
      setRoomCode(code);
      setIsHost(false);
      setStatus('joining');

      let settled = false;

      // 1. Instant local cross-tab channel (0ms latency on same device / offline)
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(channelName(gameId, code));
        bc.onmessage = (ev) => {
          const data = ev.data as WireMessage<TState, TAction> | undefined;
          if (data?.type === 'WELCOME' || data?.type === 'PLAYERS' || data?.type === 'STATE') {
            settled = true;
          }
          handleGuestIncoming(data);
        };
        bcRef.current = bc;
        try {
          bc.postMessage({
            type: 'HELLO',
            fromId: clientIdRef.current,
            name: localNameRef.current,
            via: 'local',
          } satisfies WireMessage<TState, TAction>);
        } catch {
          // ignore
        }
      }

      // 2. Global internet WebRTC DataConnection via PeerJS
      try {
        const peer = new Peer({ debug: 0 });
        peerRef.current = peer;

        const connectTimeout = window.setTimeout(() => {
          if (!settled && playersRef.current.length === 0) {
            setError(`Room "${code}" not found yet. Check code or ask Host to keep the game open.`);
            setStatus('error');
          }
        }, 9000);

        peer.on('open', () => {
          if (settled) {
            window.clearTimeout(connectTimeout);
            return;
          }
          const conn = peer.connect(hostPeerId(gameId, code), { reliable: true });
          hostConnRef.current = conn;

          conn.on('open', () => {
            window.clearTimeout(connectTimeout);
            conn.send({
              type: 'HELLO',
              fromId: clientIdRef.current,
              name: localNameRef.current,
              via: 'webrtc',
            } satisfies WireMessage<TState, TAction>);
          });

          conn.on('data', (data) => {
            settled = true;
            handleGuestIncoming(data);
          });

          conn.on('close', () => {
            if (!settled) return;
            setError('Disconnected from host.');
            setStatus('error');
          });

          conn.on('error', () => {
            if (!settled) {
              setError(`Could not reach room "${code}".`);
              setStatus('error');
            }
          });
        });

        peer.on('error', () => {
          if (!settled) {
            window.clearTimeout(connectTimeout);
            setError(`Room "${code}" unreachable online. Same-device tabs still connect automatically.`);
            setStatus('error');
          }
        });
      } catch {
        if (!settled) {
          setError('Online connection unavailable. Open the same room code in another tab for local play.');
          setStatus('error');
        }
      }
    },
    [gameId, handleGuestIncoming, teardown]
  );

  const broadcastState = useCallback(
    (state: TState) => {
      if (!isHostRef.current || !roomCodeRef.current) return;
      stateSeqRef.current += 1;
      sendToAllGuests({
        type: 'STATE',
        seq: stateSeqRef.current,
        state,
      });
    },
    [sendToAllGuests]
  );

  const sendAction = useCallback((action: TAction) => {
    if (isHostRef.current || !roomCodeRef.current) return;
    const msg: WireMessage<TState, TAction> = {
      type: 'ACTION',
      actionId: `${clientIdRef.current}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromId: clientIdRef.current,
      fromSeat: mySeatRef.current,
      action,
    };
    if (hostConnRef.current?.open) {
      try { hostConnRef.current.send(msg); } catch { /* ignore */ }
    } else if (bcRef.current) {
      try { bcRef.current.postMessage(msg); } catch { /* ignore */ }
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const isOnline = status === 'waiting' || status === 'connected';

  return {
    status,
    roomCode,
    isHost,
    isOnline,
    mySeat,
    players,
    error,
    transport,
    localPlayerName: effectiveName,
    createRoom,
    joinRoom,
    leaveRoom,
    broadcastState,
    sendAction,
    clearError,
  };
}
