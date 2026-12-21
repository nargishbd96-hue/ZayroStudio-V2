import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { LeaderboardEntry, RankDefinition, StudioUserPublic } from '../types';
import { useAuth } from '../context/AuthContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';

interface MelonSlicesGameProps {
  leaderboard: LeaderboardEntry[];
  members?: StudioUserPublic[];
  ranks?: RankDefinition[];
  onLeaderboardUpdate: (entries: LeaderboardEntry[]) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type MelonKind = 'melon' | 'watermelon' | 'gold_melon' | 'gold_watermelon' | 'bomb';

interface LaunchedItem {
  id: number;
  kind: MelonKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  sliced: boolean;
}

interface SlicedHalf {
  kind: MelonKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  side: -1 | 1;
  alpha: number;
}

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface BladePoint {
  x: number;
  y: number;
  life: number;
}

const TEXTURE_PATHS: Record<Exclude<MelonKind, 'bomb'>, string> = {
  melon: '/assets/bloxd/melon_slice.png',
  watermelon: '/assets/bloxd/watermelon_slice.png',
  gold_melon: '/assets/bloxd/glistering_melon_slice.png',
  gold_watermelon: '/assets/bloxd/glistering_watermelon_slice.png',
};

function playSliceTone(freq: number, duration: number, type: OscillatorType, muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.4), ctx.currentTime + duration);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // ignore blocked audio
  }
}

export const MelonSlicesGame: React.FC<MelonSlicesGameProps> = ({
  leaderboard,
  members,
  ranks,
  onLeaderboardUpdate,
}) => {
  const { studioUser, authFetch, recordMelonGameScore } = useAuth();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [slicesCount, setSlicesCount] = useState(0);
  const [lives, setLives] = useState(3);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<Partial<Record<Exclude<MelonKind, 'bomb'>, HTMLImageElement>>>({});
  const pointerDownRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const swipeHitsRef = useRef(0);

  const simRef = useRef({
    nextId: 1,
    score: 0,
    slices: 0,
    lives: 3,
    elapsed: 0,
    spawnCooldown: 22,
    items: [] as LaunchedItem[],
    halves: [] as SlicedHalf[],
    particles: [] as SplashParticle[],
    labels: [] as FloatingLabel[],
    blade: [] as BladePoint[],
  });

  // Preload official Bloxd.io default textures
  useEffect(() => {
    (Object.keys(TEXTURE_PATHS) as Array<Exclude<MelonKind, 'bomb'>>).forEach((key) => {
      const img = new Image();
      img.src = TEXTURE_PATHS[key];
      texturesRef.current[key] = img;
    });
  }, []);

  const submitScoreToServer = useCallback(
    async (finalScore: number, totalSlices: number) => {
      if (!studioUser) return;
      try {
        const res = await authFetch('/api/games/melon-score', {
          method: 'POST',
          body: JSON.stringify({ score: finalScore, slices: totalSlices }),
        });
        if (res.ok) {
          const updated = (await res.json()) as LeaderboardEntry[];
          onLeaderboardUpdate(updated);
        }
      } catch {
        // ignore offline submit
      }
      await recordMelonGameScore(finalScore);
    },
    [studioUser, authFetch, onLeaderboardUpdate, recordMelonGameScore]
  );

  const resetAndStartGame = useCallback(() => {
    simRef.current = {
      nextId: 1,
      score: 0,
      slices: 0,
      lives: 3,
      elapsed: 0,
      spawnCooldown: 18,
      items: [],
      halves: [],
      particles: [],
      labels: [],
      blade: [],
    };
    swipeHitsRef.current = 0;
    setScore(0);
    setSlicesCount(0);
    setLives(3);
    setGameState('PLAYING');
    playSliceTone(540, 0.1, 'triangle', muted);
  }, [muted]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 720,
      y: ((clientY - rect.top) / rect.height) * 380,
    };
  };

  const sliceAtSegment = useCallback(
    (x1: number, y1: number, x2: number, y2: number) => {
      if (gameState !== 'PLAYING') return;
      const s = simRef.current;
      s.blade.push({ x: x2, y: y2, life: 1 });
      if (s.blade.length > 18) s.blade.shift();

      let hitBomb = false;

      for (const item of s.items) {
        if (item.sliced) continue;
        // Distance from item center to segment (x1,y1)-(x2,y2)
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        let t = 0;
        if (lenSq > 0.001) {
          t = Math.max(0, Math.min(1, ((item.x - x1) * dx + (item.y - y1) * dy) / lenSq));
        }
        const px = x1 + t * dx;
        const py = y1 + t * dy;
        const dist = Math.hypot(item.x - px, item.y - py);

        if (dist <= item.size * 0.62) {
          item.sliced = true;

          if (item.kind === 'bomb') {
            hitBomb = true;
            for (let i = 0; i < 24; i++) {
              const ang = (Math.PI * 2 * i) / 24;
              const spd = 2.5 + Math.random() * 5;
              s.particles.push({
                x: item.x,
                y: item.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 6,
                color: i % 2 === 0 ? '#f43f5e' : '#f59e0b',
                life: 1,
              });
            }
            s.labels.push({
              x: item.x,
              y: item.y - 10,
              text: 'OBSIDIAN BOMB!',
              color: '#fb7185',
              life: 1,
            });
            break;
          }

          swipeHitsRef.current += 1;
          const comboBonus = swipeHitsRef.current >= 2 ? (swipeHitsRef.current - 1) * 10 : 0;
          const basePoints =
            item.kind === 'gold_watermelon'
              ? 60
              : item.kind === 'gold_melon'
                ? 45
                : item.kind === 'watermelon'
                  ? 15
                  : 10;
          const earned = basePoints + comboBonus;

          s.score += earned;
          s.slices += 1;
          setScore(s.score);
          setSlicesCount(s.slices);

          const isGold = item.kind === 'gold_melon' || item.kind === 'gold_watermelon';
          playSliceTone(isGold ? 780 : 480 + swipeHitsRef.current * 45, 0.1, isGold ? 'sine' : 'triangle', muted);

          // Spawn 2 halves
          for (const side of [-1, 1] as const) {
            s.halves.push({
              kind: item.kind,
              x: item.x + side * 6,
              y: item.y,
              vx: item.vx + side * (2.2 + Math.random() * 1.4),
              vy: item.vy - 1.5,
              size: item.size,
              rotation: item.rotation,
              vr: side * 0.08,
              side,
              alpha: 1,
            });
          }

          // Pixel juice particles
          const palette = isGold
            ? ['#facc15', '#fde047', '#f59e0b']
            : ['#ef4444', '#f87171', '#22c55e', '#16a34a'];
          for (let i = 0; i < 14; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.6 + Math.random() * 4.5;
            s.particles.push({
              x: item.x,
              y: item.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.2,
              size: 4 + Math.floor(Math.random() * 4),
              color: palette[i % palette.length],
              life: 1,
            });
          }

          s.labels.push({
            x: item.x,
            y: item.y - 16,
            text:
              swipeHitsRef.current >= 2
                ? `+${earned} (${swipeHitsRef.current}x)`
                : `+${earned}`,
            color: isGold ? '#facc15' : '#4ade80',
            life: 1,
          });
        }
      }

      if (hitBomb) {
        playSliceTone(140, 0.3, 'sawtooth', muted);
        setGameState('GAME_OVER');
        void submitScoreToServer(s.score, s.slices);
      }
    },
    [gameState, muted, submitScoreToServer]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 380;
    let rafId = 0;
    let lastTime = performance.now();

    const spawnWave = (elapsedSec: number) => {
      const s = simRef.current;
      const count = elapsedSec > 25 ? (Math.random() > 0.45 ? 3 : 2) : Math.random() > 0.6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const roll = Math.random();
        let kind: MelonKind = 'melon';
        if (roll > 0.87 && elapsedSec > 4) {
          kind = 'bomb';
        } else if (roll > 0.78) {
          kind = Math.random() > 0.5 ? 'gold_watermelon' : 'gold_melon';
        } else if (roll > 0.4) {
          kind = 'watermelon';
        }

        const startX = 90 + Math.random() * (W - 180);
        const targetX = W * 0.25 + Math.random() * (W * 0.5);
        const vy = -(10.2 + Math.random() * 2.4);
        const vx = ((targetX - startX) / 56) + (Math.random() - 0.5) * 1.1;

        s.items.push({
          id: s.nextId++,
          kind,
          x: startX,
          y: H + 32 + i * 18,
          vx,
          vy,
          size: kind === 'bomb' ? 46 : 58,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.09,
          sliced: false,
        });
      }
    };

    const drawItemGraphic = (
      kind: MelonKind,
      x: number,
      y: number,
      size: number,
      rotation: number,
      clipSide?: -1 | 1,
      alpha = 1
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rotation);
      if (clipSide !== undefined) {
        ctx.beginPath();
        if (clipSide === -1) {
          ctx.rect(-size / 2, -size / 2, size / 2, size);
        } else {
          ctx.rect(0, -size / 2, size / 2, size);
        }
        ctx.clip();
      }

      if (kind === 'bomb') {
        // Dark voxel obsidian TNT bomb
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3;
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-size / 2 + 4, -8, size - 8, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', 0, 1);
      } else {
        const tex = texturesRef.current[kind];
        if (tex && tex.complete && tex.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tex, -size / 2, -size / 2, size, size);
        } else {
          // Crisp pixelated fallback matching Bloxd slice
          ctx.fillStyle = kind.includes('gold') ? '#facc15' : '#ef4444';
          ctx.fillRect(-size / 2 + 8, -size / 2 + 8, size - 16, size - 16);
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 5;
          ctx.strokeRect(-size / 2 + 6, -size / 2 + 6, size - 12, size - 12);
        }
      }
      ctx.restore();
    };

    const drawScene = () => {
      const s = simRef.current;

      // Voxel garden backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#07131a');
      grad.addColorStop(1, '#0f231d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle voxel grid lines
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Sliced halves
      for (const h of s.halves) {
        drawItemGraphic(h.kind, h.x, h.y, h.size, h.rotation, h.side, h.alpha);
      }

      // Active items
      for (const item of s.items) {
        if (!item.sliced) {
          drawItemGraphic(item.kind, item.x, item.y, item.size, item.rotation);
        }
      }

      // Pixel particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.restore();
      }

      // Blade trail
      if (s.blade.length > 1) {
        for (let i = 1; i < s.blade.length; i++) {
          const p0 = s.blade[i - 1];
          const p1 = s.blade[i];
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = `rgba(34, 211, 238, ${Math.max(0, p1.life * 0.9)})`;
          ctx.lineWidth = Math.max(2, (i / s.blade.length) * 8);
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // Score popups
      for (const lbl of s.labels) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, lbl.life);
        ctx.fillStyle = lbl.color;
        ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lbl.text, lbl.x, lbl.y);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.67);
      lastTime = now;

      if (gameState === 'PLAYING') {
        const s = simRef.current;
        s.elapsed += dt / 60;
        s.spawnCooldown -= dt;
        if (s.spawnCooldown <= 0) {
          spawnWave(s.elapsed);
          s.spawnCooldown = Math.max(26, 62 - s.elapsed * 0.65) + Math.random() * 18;
        }

        const gravity = 0.255;
        let missedHeart = false;

        for (const item of s.items) {
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          item.vy += gravity * dt;
          item.rotation += item.vr * dt;

          if (!item.sliced && item.vy > 0 && item.y > H + 48) {
            item.sliced = true; // mark handled
            if (item.kind === 'melon' || item.kind === 'watermelon') {
              s.lives -= 1;
              missedHeart = true;
              s.labels.push({
                x: Math.max(50, Math.min(W - 50, item.x)),
                y: H - 24,
                text: 'MISSED!',
                color: '#fb7185',
                life: 1,
              });
            }
          }
        }
        s.items = s.items.filter((i) => !i.sliced && i.y < H + 80);

        for (const h of s.halves) {
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.vy += gravity * dt;
          h.rotation += h.vr * dt;
          h.alpha = Math.max(0, h.alpha - 0.015 * dt);
        }
        s.halves = s.halves.filter((h) => h.alpha > 0.02 && h.y < H + 80);

        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.2 * dt;
          p.life -= 0.03 * dt;
        }
        s.particles = s.particles.filter((p) => p.life > 0);

        for (const lbl of s.labels) {
          lbl.y -= 0.9 * dt;
          lbl.life -= 0.024 * dt;
        }
        s.labels = s.labels.filter((l) => l.life > 0);

        for (const b of s.blade) {
          b.life -= 0.1 * dt;
        }
        s.blade = s.blade.filter((b) => b.life > 0);

        if (missedHeart) {
          setLives(Math.max(0, s.lives));
          playSliceTone(210, 0.15, 'sawtooth', muted);
          if (s.lives <= 0) {
            setGameState('GAME_OVER');
            void submitScoreToServer(s.score, s.slices);
          }
        }
      }

      drawScene();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, muted, submitScoreToServer]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {/* Top HUD */}
        <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <img
                src="/assets/bloxd/melon_slice.png"
                alt="Bloxd.io Melon Slice"
                className="w-5 h-5"
                style={{ imageRendering: 'pixelated' }}
              />
              <span className="text-slate-400">Score </span>
              <span className="font-mono tabular-nums text-base font-bold text-emerald-300">
                {score}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Slices </span>
              <span className="font-mono tabular-nums text-base font-bold text-rose-300">
                {slicesCount}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div className="flex items-center gap-1" aria-label={`${lives} lives remaining`}>
              {[0, 1, 2].map((idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < lives ? 'text-rose-500 fill-rose-500' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            {studioUser && (
              <>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <div>
                  <span className="text-slate-400">Best </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-amber-300">
                    {Math.max(studioUser.bestMelonScore ?? 0, score)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {gameState === 'PLAYING' && (
              <button
                type="button"
                onClick={() => setGameState('PAUSED')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
            )}
            {gameState === 'PAUSED' && (
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400"
              >
                <Play className="w-3.5 h-3.5" />
                Resume
              </button>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-slate-100"
              aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Game Arena */}
        <div className="relative bg-[#07131a] select-none">
          <canvas
            ref={canvasRef}
            width={720}
            height={380}
            onPointerDown={(e) => {
              if (gameState !== 'PLAYING') return;
              pointerDownRef.current = true;
              swipeHitsRef.current = 0;
              const pt = toCanvasCoords(e.clientX, e.clientY);
              if (pt) {
                lastPointerRef.current = pt;
                sliceAtSegment(pt.x, pt.y, pt.x + 1, pt.y + 1);
              }
            }}
            onPointerMove={(e) => {
              if (!pointerDownRef.current || gameState !== 'PLAYING') return;
              const pt = toCanvasCoords(e.clientX, e.clientY);
              if (!pt) return;
              const prev = lastPointerRef.current ?? pt;
              sliceAtSegment(prev.x, prev.y, pt.x, pt.y);
              lastPointerRef.current = pt;
            }}
            onPointerUp={() => {
              pointerDownRef.current = false;
              lastPointerRef.current = null;
              swipeHitsRef.current = 0;
            }}
            onPointerLeave={() => {
              pointerDownRef.current = false;
              lastPointerRef.current = null;
              swipeHitsRef.current = 0;
            }}
            className="w-full h-auto block cursor-crosshair touch-none"
          />

          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/bloxd/melon_slice.png"
                  alt="Official Bloxd.io Melon Slice"
                  className="w-11 h-11"
                  style={{ imageRendering: 'pixelated' }}
                />
                <img
                  src="/assets/bloxd/watermelon_slice.png"
                  alt="Official Bloxd.io Watermelon Slice"
                  className="w-11 h-11"
                  style={{ imageRendering: 'pixelated' }}
                />
                <img
                  src="/assets/bloxd/glistering_melon_slice.png"
                  alt="Official Bloxd.io Gold Melon Slice"
                  className="w-11 h-11"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-2xl font-bold text-slate-50">Melon Slices</h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-md">
                  Swipe or click to slice official Bloxd.io default Melon, Watermelon, and rare Glistering Melon slices! Avoid Obsidian TNT bombs. Score 300+ to unlock the Melon Slicer trophy.
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndStartGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Game
              </button>
            </div>
          )}

          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <h3 className="text-xl font-bold text-slate-50">Game Paused</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
                >
                  <Play className="w-4 h-4" />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={resetAndStartGame}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm hover:bg-slate-700"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restart
                </button>
              </div>
            </div>
          )}

          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-amber-400">Round Complete</div>
                <h3 className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                  Score: {score}
                </h3>
                <p className="text-xs text-slate-300">
                  Sliced {slicesCount} Bloxd.io melons · Leaderboard updated
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndStartGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            </div>
          )}
        </div>

        {/* Bottom Info */}
        <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>Controls: Drag, Swipe, or Click to slice · Multi-slice combos give bonus points</span>
          <span className="font-mono">Official Bloxd.io Default Textures</span>
        </div>
      </div>

      {/* Melon Slices Leaderboard */}
      <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-400" />
            Melon Slices Leaderboard
          </h3>
          <span className="text-xs text-slate-400">Top Slicers</span>
        </div>

        <div className="divide-y divide-slate-800/80">
          {leaderboard.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No scores yet. Slice some Bloxd.io melons to claim #1!
            </div>
          ) : (
            leaderboard.map((entry, idx) => (
              <div
                key={entry.id}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 text-xs font-mono tabular-nums font-bold shrink-0 ${
                      idx === 0
                        ? 'text-amber-400'
                        : idx === 1
                          ? 'text-slate-300'
                          : idx === 2
                            ? 'text-amber-600'
                            : 'text-slate-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                      <span className="truncate">@{entry.username}</span>
                      <AdminBadgeIcon
                        username={entry.username}
                        member={members?.find((m) => m.id === entry.uid)}
                        ranks={ranks}
                      />
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {entry.diamonds} slices
                    </div>
                  </div>
                </div>

                <div className="text-sm font-bold font-mono tabular-nums text-emerald-300 shrink-0">
                  {entry.score}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
