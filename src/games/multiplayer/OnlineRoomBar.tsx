import React, { useState } from 'react';
import { Check, Copy, Globe, Loader2, LogOut, Radio, Users, Wifi, WifiOff } from 'lucide-react';
import type { RoomPlayer, RoomStatus, RoomTransport } from './useOnlineRoom';

interface OnlineRoomBarProps {
  title?: string;
  maxPlayers: number;
  status: RoomStatus;
  roomCode: string;
  isHost: boolean;
  mySeat: number;
  players: RoomPlayer[];
  error: string | null;
  transport: RoomTransport;
  seatLabels?: string[];
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClearError?: () => void;
}

export const OnlineRoomBar: React.FC<OnlineRoomBarProps> = ({
  title = 'Online Multiplayer',
  maxPlayers,
  status,
  roomCode,
  isHost,
  mySeat,
  players,
  error,
  transport,
  seatLabels,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClearError,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  const isActive = status === 'waiting' || status === 'connected' || status === 'joining';

  const copyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard fallback
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinInput.trim()) return;
    onJoinRoom(joinInput.trim());
  };

  return (
    <div className="rounded-xl bg-gradient-to-r from-[#0a1624] via-[#0d1c2e] to-[#0a1624] border border-cyan-500/30 px-3 py-2.5 shadow-[0_0_24px_rgba(6,182,212,0.08)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${
            status === 'connected'
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              : status === 'waiting' || status === 'joining'
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-cyan-300'
          }`}>
            {status === 'joining' || status === 'creating' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : status === 'connected' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : status === 'error' ? (
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-white truncate">{title}</span>
              {status === 'connected' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-300">
                  <Radio className="w-3 h-3 animate-pulse" />
                  LIVE{transport === 'local' ? ' TAB' : transport === 'hybrid' ? ' P2P+' : ' P2P'}
                </span>
              )}
              {status === 'waiting' && (
                <span className="text-[10px] font-mono font-semibold text-amber-300">Waiting...</span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {isActive
                ? `Room ${roomCode} · ${players.length}/${maxPlayers} joined · ${isHost ? 'You are Host' : `Seat ${seatLabels?.[mySeat] || mySeat + 1}`}`
                : `Up to ${maxPlayers}P worldwide P2P or same-device tabs · Zero server`}
            </div>
          </div>
        </div>

        {!isActive ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onCreateRoom}
              className="tap-smooth h-8 px-3 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-md whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Create Room</span>
            </button>
            <form onSubmit={handleJoinSubmit} className="inline-flex items-center gap-1">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => {
                  setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
                  onClearError?.();
                }}
                placeholder="CODE"
                className="w-16 sm:w-20 h-8 px-2 rounded-lg bg-slate-950/90 border border-slate-700 text-[11px] font-mono font-bold text-cyan-200 placeholder:text-slate-500 text-center focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={joinInput.trim().length < 3}
                className="tap-smooth h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-cyan-500/40 text-cyan-200 text-[11px] font-bold whitespace-nowrap"
              >
                Join
              </button>
            </form>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {roomCode && (
              <button
                type="button"
                onClick={() => void copyCode()}
                className="tap-smooth h-8 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-900 border border-cyan-400/50 text-cyan-200 text-[11px] font-mono font-bold inline-flex items-center gap-1.5"
                title="Copy Room Code"
              >
                <span>{roomCode}</span>
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={onLeaveRoom}
              className="tap-smooth h-8 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          </div>
        )}
      </div>

      {isActive && players.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
          <Users className="w-3 h-3 text-slate-400 shrink-0" />
          {players.map((p) => {
            const label = seatLabels?.[p.seat] || `P${p.seat + 1}`;
            const isSelf = p.seat === mySeat;
            return (
              <span
                key={p.id}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                  isSelf
                    ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                    : 'bg-slate-900/90 border-slate-700 text-slate-200'
                }`}
              >
                <span className="font-mono text-amber-300">{label}</span>
                <span className="truncate max-w-[90px]">{p.name}</span>
                {p.isHost && <span className="text-[9px] text-emerald-300 font-bold">HOST</span>}
              </span>
            );
          })}
        </div>
      )}

      {error && (
        <div className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/35 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
          <span>{error}</span>
          {onClearError && (
            <button type="button" onClick={onClearError} className="text-[10px] font-bold text-rose-200 underline shrink-0">
              OK
            </button>
          )}
        </div>
      )}
    </div>
  );
};
