import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Gift,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GiveawayState,
  RankDefinition,
  ResourcePack,
  StudioUserPublic,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';

interface GiveawaySectionProps {
  giveaway: GiveawayState;
  packs: ResourcePack[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  onGiveawayChange: (next: GiveawayState) => void;
}

const WHEEL_COLORS = [
  '#06b6d4',
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#0ea5e9',
  '#f97316',
];

function playTickSound(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.03);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // ignore audio failure
  }
}

function playWinChime(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.09;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // ignore audio failure
  }
}

export const GiveawaySection: React.FC<GiveawaySectionProps> = ({
  giveaway,
  packs,
  members,
  ranks,
  onGiveawayChange,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();
  const isOwner = Boolean(studioUser?.isOwner);
  const canAdminAdd = Boolean(studioUser?.isOwner || permissions.isAdmin);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const lastSeenSpinSeqRef = useRef<number>(giveaway.spinSeq);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [revealWinnerSeq, setRevealWinnerSeq] = useState<number>(giveaway.spinSeq);

  // Open Giveaway modal (Owner only)
  const [openModalVisible, setOpenModalVisible] = useState(false);
  const [giveawayTitle, setGiveawayTitle] = useState('Zayro Pack Giveaway');
  const [selectedPacks, setSelectedPacks] = useState<string[]>([]);
  const [customPackInput, setCustomPackInput] = useState('');

  // Join Giveaway form (Any member)
  const [joinUsername, setJoinUsername] = useState(studioUser?.username ?? '');
  const [desiredPack, setDesiredPack] = useState('');

  // Admin Add Player to Wheel form (Owner + Admins)
  const [adminAddMode, setAdminAddMode] = useState<'member' | 'custom'>('member');
  const [adminTargetUserId, setAdminTargetUserId] = useState('');
  const [adminCustomUsername, setAdminCustomUsername] = useState('');
  const [adminPackName, setAdminPackName] = useState('');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const approvedPackTitles = useMemo(
    () =>
      Array.from(
        new Set(
          packs
            .filter((p) => p.status === 'approved')
            .map((p) => p.title.trim())
            .filter(Boolean)
        )
      ),
    [packs]
  );

  useEffect(() => {
    if (studioUser?.username && !joinUsername) {
      setJoinUsername(studioUser.username);
    }
  }, [studioUser?.username, joinUsername]);

  useEffect(() => {
    if (giveaway.packs.length > 0) {
      if (!giveaway.packs.includes(desiredPack)) {
        setDesiredPack(giveaway.packs[0]);
      }
      if (!giveaway.packs.includes(adminPackName)) {
        setAdminPackName(giveaway.packs[0]);
      }
    } else {
      setDesiredPack('');
      setAdminPackName('');
    }
  }, [giveaway.packs, desiredPack, adminPackName]);

  const ensureAudioContext = () => {
    if (muted) return null;
    if (!audioCtxRef.current && typeof window !== 'undefined') {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtxRef.current = new AudioCtor();
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  // Draw the spin wheel on canvas
  const drawWheel = (rotation: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 400;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 14;

    // Outer metallic ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    const entries = giveaway.entries;
    if (entries.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        giveaway.status === 'closed'
          ? 'Giveaway Closed'
          : 'Waiting for Players to Join',
        cx,
        cy
      );
      ctx.restore();
      return;
    }

    const sliceAngle = (Math.PI * 2) / entries.length;
    for (let i = 0; i < entries.length; i++) {
      const startAngle = rotation + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      const color = WHEEL_COLORS[i % WHEEL_COLORS.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#020617';
      ctx.stroke();

      // Label inside slice
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#020617';
      const fontSize = entries.length > 24 ? 10 : entries.length > 14 ? 11 : 13;
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const rawName = entries[i].username;
      const displayText = rawName.length > 14 ? `${rawName.slice(0, 12)}..` : rawName;
      ctx.fillText(displayText, radius - 18, 0);
      ctx.restore();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();

    ctx.restore();
  };

  // Redraw when entries/status change while idle
  useEffect(() => {
    if (!isSpinning) {
      drawWheel(rotationRef.current);
    }
  }, [giveaway.entries, giveaway.status, isSpinning]);

  // Trigger synchronized spin animation when server increments spinSeq
  useEffect(() => {
    if (giveaway.spinSeq <= lastSeenSpinSeqRef.current) {
      if (giveaway.spinSeq < lastSeenSpinSeqRef.current) {
        lastSeenSpinSeqRef.current = giveaway.spinSeq;
      }
      return;
    }

    lastSeenSpinSeqRef.current = giveaway.spinSeq;
    const total = giveaway.entries.length;
    const winnerIdx = giveaway.winnerIndex;
    if (total === 0 || winnerIdx === null || winnerIdx < 0 || winnerIdx >= total) {
      setRevealWinnerSeq(giveaway.spinSeq);
      return;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    setIsSpinning(true);
    const sliceAngle = (Math.PI * 2) / total;
    // Slight deterministic offset within the winning slice so it looks natural
    const jitterSeed = ((giveaway.spinSeq * 37) % 100) / 100 - 0.5;
    const sliceOffset = jitterSeed * sliceAngle * 0.45;
    const rawTargetMod = -Math.PI / 2 - (winnerIdx + 0.5) * sliceAngle + sliceOffset;
    const targetMod = ((rawTargetMod % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    const startAngle = rotationRef.current;
    const currentMod = ((startAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const deltaMod = (targetMod - currentMod + Math.PI * 2) % (Math.PI * 2);
    const finalAngle = startAngle + 6 * Math.PI * 2 + deltaMod;

    const duration = 4500;
    const startTime = performance.now();
    let lastSliceUnderPointer = -1;
    const audioCtx = ensureAudioContext();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const currentAngle = startAngle + (finalAngle - startAngle) * eased;
      rotationRef.current = currentAngle;
      drawWheel(currentAngle);

      // Tick audio when crossing slice boundary under top pointer (-PI/2)
      const normalized = (((-Math.PI / 2 - currentAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const sliceUnderPointer = Math.floor(normalized / sliceAngle) % total;
      if (sliceUnderPointer !== lastSliceUnderPointer) {
        if (lastSliceUnderPointer !== -1 && !muted) {
          playTickSound(audioCtx);
        }
        lastSliceUnderPointer = sliceUnderPointer;
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        setRevealWinnerSeq(giveaway.spinSeq);
        if (!muted) {
          playWinChime(audioCtx);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [giveaway.spinSeq, giveaway.winnerIndex, giveaway.entries.length, muted]);

  const handleOpenModal = () => {
    setError(null);
    setNotice(null);
    setGiveawayTitle('Zayro Pack Giveaway');
    setSelectedPacks(approvedPackTitles.slice(0, 3));
    setCustomPackInput('');
    setOpenModalVisible(true);
  };

  const togglePackChoice = (packTitle: string) => {
    setSelectedPacks((prev) =>
      prev.includes(packTitle)
        ? prev.filter((p) => p !== packTitle)
        : [...prev, packTitle]
    );
  };

  const handleAddCustomPack = () => {
    const clean = customPackInput.trim().slice(0, 64);
    if (!clean) return;
    if (!selectedPacks.includes(clean)) {
      setSelectedPacks((prev) => [...prev, clean]);
    }
    setCustomPackInput('');
  };

  const handleConfirmOpenGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setError(null);
    setBusyAction('open');
    try {
      const res = await authFetch('/api/admin/giveaway/open', {
        method: 'POST',
        body: JSON.stringify({
          title: giveawayTitle,
          packs: selectedPacks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not open giveaway.');
        return;
      }
      onGiveawayChange(data as GiveawayState);
      setOpenModalVisible(false);
      setNotice('Giveaway is now OPEN! Players can enter their username and pack choice.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePause = async () => {
    if (!isOwner) return;
    setError(null);
    setNotice(null);
    setBusyAction('pause');
    try {
      const res = await authFetch('/api/admin/giveaway/pause', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not toggle giveaway pause.');
        return;
      }
      onGiveawayChange(data as GiveawayState);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSpinWheel = async () => {
    if (!isOwner || isSpinning) return;
    setError(null);
    setNotice(null);
    ensureAudioContext();
    setBusyAction('spin');
    try {
      const res = await authFetch('/api/admin/giveaway/spin', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not spin wheel.');
        return;
      }
      onGiveawayChange(data as GiveawayState);
    } finally {
      setBusyAction(null);
    }
  };

  const handleEndGiveaway = async () => {
    if (!isOwner || isSpinning) return;
    setError(null);
    setNotice(null);
    setBusyAction('end');
    try {
      const res = await authFetch('/api/admin/giveaway/end', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not end giveaway.');
        return;
      }
      rotationRef.current = 0;
      onGiveawayChange(data as GiveawayState);
      setNotice('Giveaway ended and everything has been refreshed cleanly.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    if (!isOwner || isSpinning) return;
    const res = await authFetch(`/api/admin/giveaway/entries/${entryId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as GiveawayState;
      onGiveawayChange(data);
    }
  };

  const handleJoinGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusyAction('join');
    try {
      const res = await authFetch('/api/giveaway/join', {
        method: 'POST',
        body: JSON.stringify({
          username: joinUsername,
          packName: desiredPack,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not join giveaway.');
        return;
      }
      onGiveawayChange(data as GiveawayState);
      setNotice('Added your name to the Spin Wheel!');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdminAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdminAdd) return;
    setError(null);
    setNotice(null);
    setBusyAction('admin-add');
    try {
      const payload =
        adminAddMode === 'member'
          ? { targetUserId: adminTargetUserId, packName: adminPackName }
          : { username: adminCustomUsername, packName: adminPackName };
      const res = await authFetch('/api/admin/giveaway/add-entry', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not add player to wheel.');
        return;
      }
      onGiveawayChange(data as GiveawayState);
      setAdminCustomUsername('');
      setAdminTargetUserId('');
      setNotice('Player added to the Spin Wheel by Admin.');
    } finally {
      setBusyAction(null);
    }
  };

  const myEntry = studioUser
    ? giveaway.entries.find((e) => e.userId === studioUser.id)
    : undefined;

  const showWinnerCard =
    giveaway.lastWinner && !isSpinning && revealWinnerSeq >= giveaway.spinSeq;

  const statusTone =
    giveaway.status === 'open'
      ? 'text-emerald-400'
      : giveaway.status === 'paused'
        ? 'text-amber-400'
        : 'text-slate-400';

  const statusLabel =
    giveaway.status === 'open'
      ? 'Open for Entries'
      : giveaway.status === 'paused'
        ? 'Paused by ZayroBangladeshYT'
        : 'Closed';

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Gift className="w-5 h-5 text-cyan-400" />
            <span>{giveaway.title || 'Zayro Pack Giveaway'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
            <span className={`font-semibold ${statusTone}`}>Status: {statusLabel}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">
              {giveaway.entries.length} {giveaway.entries.length === 1 ? 'player' : 'players'} on wheel
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
            title={muted ? 'Unmute wheel sound' : 'Mute wheel sound'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>

          {isOwner && giveaway.status === 'closed' && (
            <button
              type="button"
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              Open Giveaway
            </button>
          )}

          {isOwner && giveaway.status !== 'closed' && (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                disabled={busyAction !== null || isSpinning}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 font-medium text-xs sm:text-sm hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {giveaway.status === 'paused' ? (
                  <>
                    <Play className="w-4 h-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSpinWheel}
                disabled={busyAction !== null || isSpinning || giveaway.entries.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                {isSpinning ? 'Spinning...' : 'Spin Wheel'}
              </button>

              <button
                type="button"
                onClick={handleEndGiveaway}
                disabled={busyAction !== null || isSpinning}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-medium text-xs sm:text-sm hover:bg-rose-500/25 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                End Giveaway
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Spin Wheel Canvas + Winner Banner */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center space-y-5">
          <div className="relative flex flex-col items-center justify-center">
            {/* Fixed Top Pointer */}
            <div
              className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-amber-400 drop-shadow-md z-10 -mb-2"
              aria-hidden="true"
            />
            <canvas
              ref={canvasRef}
              className="w-[300px] h-[300px] sm:w-[380px] sm:h-[380px] max-w-full"
            />
          </div>

          {showWinnerCard && giveaway.lastWinner && (
            <div className="w-full bg-slate-950 border border-amber-500/50 rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-amber-400">Giveaway Winner</div>
                  <div className="text-base font-bold text-slate-50 truncate">
                    @{giveaway.lastWinner.username}
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    Prize Pack: <span className="text-cyan-300 font-medium">{giveaway.lastWinner.packName}</span>
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                Spin #{giveaway.spinSeq}
              </span>
            </div>
          )}

          {/* Active Giveaway Packs Summary */}
          {giveaway.packs.length > 0 && (
            <div className="w-full pt-4 border-t border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-400">
                Giveaway Prize Packs ({giveaway.packs.length})
              </div>
              <div className="text-xs text-slate-200 leading-relaxed">
                {giveaway.packs.join(' · ')}
              </div>
            </div>
          )}
        </div>

        {/* Right: Join Form + Entries Roster */}
        <div className="lg:col-span-5 space-y-5">
          {/* Player Join Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Enter the Spin Wheel</h3>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Lock className="w-3 h-3" />
                  Host settings locked to Zayro
                </span>
              )}
            </div>

            {giveaway.status === 'closed' ? (
              <div className="text-xs text-slate-400 leading-relaxed space-y-2">
                <p>
                  No giveaway is active right now. When ZayroBangladeshYT opens a giveaway and sets the prize packs, you can enter your username here.
                </p>
                {isOwner && (
                  <p className="text-cyan-300 font-medium">
                    Click “Open Giveaway” above to select packs and start taking entries.
                  </p>
                )}
              </div>
            ) : giveaway.status === 'paused' ? (
              <div className="text-xs text-amber-300 leading-relaxed">
                Giveaway entries are temporarily paused by ZayroBangladeshYT. Existing players stay on the wheel until resumed or spun.
              </div>
            ) : myEntry ? (
              <div className="bg-slate-950 border border-emerald-500/30 rounded-lg p-3.5 space-y-1">
                <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  You are on the Spin Wheel
                </div>
                <div className="text-xs text-slate-300">
                  Username: <span className="font-semibold text-slate-100">@{myEntry.username}</span>
                </div>
                <div className="text-xs text-slate-400">
                  Selected Pack: <span className="text-cyan-300">{myEntry.packName}</span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleJoinGiveaway} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Your Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={joinUsername}
                    onChange={(e) => setJoinUsername(e.target.value)}
                    placeholder="Enter your Bloxd.io username"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Which Pack Do You Want?
                  </label>
                  <select
                    required
                    value={desiredPack}
                    onChange={(e) => setDesiredPack(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {giveaway.packs.map((packName) => (
                      <option key={packName} value={packName}>
                        {packName}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors"
                >
                  {busyAction === 'join' ? 'Adding to Wheel...' : 'Add My Name to Wheel'}
                </button>
              </form>
            )}
          </div>

          {/* Admin-Only Manual Add Someone to Wheel */}
          {canAdminAdd && giveaway.status !== 'closed' && (
            <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  <span>Admin: Add Anyone to Wheel</span>
                </h3>
                <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-md">
                  <button
                    type="button"
                    onClick={() => setAdminAddMode('member')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                      adminAddMode === 'member'
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Member
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminAddMode('custom')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                      adminAddMode === 'custom'
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Custom Name
                  </button>
                </div>
              </div>

              <form onSubmit={handleAdminAddPlayer} className="space-y-3">
                {adminAddMode === 'member' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Select Studio Member
                    </label>
                    <select
                      required
                      value={adminTargetUserId}
                      onChange={(e) => setAdminTargetUserId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    >
                      <option value="">Choose a member...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          @{m.username} ({m.name})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Player Username
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={adminCustomUsername}
                      onChange={(e) => setAdminCustomUsername(e.target.value)}
                      placeholder="Enter any player username"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Prize Pack
                  </label>
                  <select
                    required
                    value={adminPackName}
                    onChange={(e) => setAdminPackName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {giveaway.packs.map((packName) => (
                      <option key={packName} value={packName}>
                        {packName}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null || isSpinning}
                  className="w-full px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 disabled:opacity-60 transition-colors"
                >
                  {busyAction === 'admin-add' ? 'Adding Player...' : 'Add Player to Wheel'}
                </button>
              </form>
            </div>
          )}

          {/* Participants List */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>Wheel Participants</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {giveaway.entries.length}
              </span>
            </div>

            {giveaway.entries.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No participants yet.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                {giveaway.entries.map((entry, idx) => {
                  const member = members.find((m) => m.id === entry.userId);
                  return (
                    <div
                      key={entry.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: WHEEL_COLORS[idx % WHEEL_COLORS.length] }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-semibold text-slate-100 truncate">
                            <span className="truncate">@{entry.username}</span>
                            <AdminBadgeIcon
                              username={entry.username}
                              member={member}
                              ranks={ranks}
                            />
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Wants: {entry.packName}
                          </div>
                        </div>
                      </div>

                      {isOwner && !isSpinning && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEntry(entry.id)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0"
                          aria-label={`Remove ${entry.username}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Owner-Only Modal: Choose Packs to Open Giveaway */}
      {openModalVisible && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-semibold text-slate-100">
                  Open New Giveaway
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenModalVisible(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmOpenGiveaway} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Giveaway Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={giveawayTitle}
                  onChange={(e) => setGiveawayTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {approvedPackTitles.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Select Hosted Packs from Mods & Packs
                  </label>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    {approvedPackTitles.map((title) => {
                      const checked = selectedPacks.includes(title);
                      return (
                        <label
                          key={title}
                          className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer py-1"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePackChoice(title)}
                          />
                          <span className="truncate">{title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Add Custom Pack Name(s)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customPackInput}
                    onChange={(e) => setCustomPackInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomPack();
                      }
                    }}
                    placeholder="e.g. Zayro Cyber Pack 16x"
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomPack}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {selectedPacks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-400">
                    Selected Giveaway Packs ({selectedPacks.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPacks.map((pack) => (
                      <button
                        key={pack}
                        type="button"
                        onClick={() => togglePackChoice(pack)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-xs text-cyan-200 hover:bg-rose-500/20 hover:border-rose-500/40"
                        title="Click to remove"
                      >
                        <span>{pack}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenModalVisible(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedPacks.length === 0 || busyAction === 'open'}
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 disabled:opacity-50"
                >
                  {busyAction === 'open' ? 'Opening...' : 'Open Giveaway Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
