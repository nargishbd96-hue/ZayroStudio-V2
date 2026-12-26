import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Play, RotateCcw, Target, Zap } from 'lucide-react';
import { playTone } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

type MotionPattern = 'glide' | 'strafe' | 'figure8' | 'chaos';
type TargetSize = 'small' | 'medium' | 'large';
type SpeedTier = 'slow' | 'normal' | 'fast' | 'pro';

const ARENA_W = 820;
const ARENA_H = 480;

const RADIUS_BY_SIZE: Record<TargetSize, number> = {
  small: 20,
  medium: 32,
  large: 46,
};

const SPEED_MULT: Record<SpeedTier, number> = {
  slow: 165,
  normal: 255,
  fast: 350,
  pro: 460,
};

export const OfflineLaserAimGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pattern, setPattern] = useState<MotionPattern>('glide');
  const [targetSize, setTargetSize] = useState<TargetSize>('medium');
  const [speedTier, setSpeedTier] = useState<SpeedTier>('normal');
  const [gameState, setGameState] = useState<'READY' | 'PLAYING' | 'FINISHED'>('READY');

  const [hudScore, setHudScore] = useState(0);
  const [hudAccuracy, setHudAccuracy] = useState(100);
  const [hudStreak, setHudStreak] = useState(1);
  const [hudTimeLeft, setHudTimeLeft] = useState(30);
  const [bestScore, setBestScore] = useState(() => getZayroHighScore('laser-aim'));

  const simRef = useRef({
    tx: ARENA_W * 0.5,
    ty: ARENA_H * 0.5,
    vx: 220,
    vy: 145,
    t: 0,
    mx: ARENA_W * 0.5,
    my: ARENA_H * 0.5,
    pointerInside: false,
    score: 0,
    onFrames: 0,
    totalFrames: 0,
    holdSec: 0,
    timeLeft: 30,
    trail: [] as { x: number; y: number }[],
    beepCooldown: 0,
  });

  const startSession = useCallback(() => {
    const baseSpeed = SPEED_MULT[speedTier];
    const ang = Math.random() * Math.PI * 2;
    simRef.current = {
      tx: ARENA_W * 0.5,
      ty: ARENA_H * 0.5,
      vx: Math.cos(ang) * baseSpeed,
      vy: Math.sin(ang) * baseSpeed,
      t: 0,
      mx: simRef.current.mx,
      my: simRef.current.my,
      pointerInside: simRef.current.pointerInside,
      score: 0,
      onFrames: 0,
      totalFrames: 0,
      holdSec: 0,
      timeLeft: 30,
      trail: [],
      beepCooldown: 0,
    };
    setHudScore(0);
    setHudAccuracy(100);
    setHudStreak(1);
    setHudTimeLeft(30);
    setGameState('PLAYING');
    playTone(540, 0.1, 'sine', 0.14);
  }, [speedTier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastMs = performance.now();
    let hudSyncMs = 0;

    const frame = (nowMs: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const s = simRef.current;
      const radius = RADIUS_BY_SIZE[targetSize];
      const speed = SPEED_MULT[speedTier];

      if (gameState === 'PLAYING') {
        s.t += dt;
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        if (s.timeLeft <= 0) {
          const finalScore = Math.round(s.score);
          setHudScore(finalScore);
          setHudTimeLeft(0);
          const nextBest = saveZayroHighScore('laser-aim', finalScore);
          setBestScore(nextBest);
          setGameState('FINISHED');
          playTone(760, 0.2, 'triangle', 0.16);
          return;
        }

        // Move target circle cleanly across the arena
        if (pattern === 'figure8') {
          s.tx = ARENA_W * 0.5 + Math.sin(s.t * (speed / 135)) * (ARENA_W * 0.36);
          s.ty = ARENA_H * 0.5 + Math.sin(s.t * (speed / 67.5)) * (ARENA_H * 0.34);
        } else {
          if (pattern === 'strafe') {
            if (Math.random() < dt * 2.1) {
              s.vx = (Math.random() > 0.5 ? 1 : -1) * speed * (0.85 + Math.random() * 0.45);
            }
          } else if (pattern === 'chaos') {
            if (Math.random() < dt * 3.0) {
              const na = Math.random() * Math.PI * 2;
              s.vx = Math.cos(na) * speed * 1.15;
              s.vy = Math.sin(na) * speed * 1.15;
            }
          }
          s.tx += s.vx * dt;
          s.ty += s.vy * dt;

          const pad = radius + 14;
          if (s.tx < pad) {
            s.tx = pad;
            s.vx = Math.abs(s.vx);
          } else if (s.tx > ARENA_W - pad) {
            s.tx = ARENA_W - pad;
            s.vx = -Math.abs(s.vx);
          }
          if (s.ty < pad) {
            s.ty = pad;
            s.vy = Math.abs(s.vy);
          } else if (s.ty > ARENA_H - pad) {
            s.ty = ARENA_H - pad;
            s.vy = -Math.abs(s.vy);
          }
        }

        s.trail.push({ x: s.tx, y: s.ty });
        if (s.trail.length > 16) s.trail.shift();

        // Laser Lock Detection
        const dx = s.mx - s.tx;
        const dy = s.my - s.ty;
        const dist = Math.hypot(dx, dy);
        const locked = s.pointerInside && dist <= radius;

        s.totalFrames += 1;
        if (locked) {
          s.onFrames += 1;
          s.holdSec += dt;
          const mult = Math.min(8, 1 + Math.floor(s.holdSec / 1.5));
          s.score += dt * 120 * mult;
          s.beepCooldown -= dt;
          if (s.beepCooldown <= 0) {
            s.beepCooldown = 0.24;
            playTone(460 + mult * 55, 0.04, 'sine', 0.05);
          }
        } else {
          s.holdSec = Math.max(0, s.holdSec - dt * 2.2);
        }

        if (nowMs - hudSyncMs > 70) {
          hudSyncMs = nowMs;
          setHudScore(Math.round(s.score));
          setHudTimeLeft(Number(s.timeLeft.toFixed(1)));
          setHudAccuracy(
            s.totalFrames > 0 ? Math.round((s.onFrames / s.totalFrames) * 100) : 100
          );
          setHudStreak(Math.min(8, 1 + Math.floor(s.holdSec / 1.5)));
        }
      }

      // Draw Arena
      ctx.fillStyle = '#070d16';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Clean grid lines
      ctx.strokeStyle = 'rgba(0,229,255,0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < ARENA_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ARENA_H);
        ctx.stroke();
      }
      for (let gy = 0; gy < ARENA_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(ARENA_W, gy);
        ctx.stroke();
      }

      // Target movement trail
      s.trail.forEach((pt, idx) => {
        const alpha = (idx + 1) / Math.max(1, s.trail.length);
        ctx.fillStyle = `rgba(0,229,255,${alpha * 0.16})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius * alpha * 0.72, 0, Math.PI * 2);
        ctx.fill();
      });

      const isOnTarget =
        s.pointerInside && Math.hypot(s.mx - s.tx, s.my - s.ty) <= radius;

      // Laser Beam from bottom center emitter to player's laser pointer cursor
      if (s.pointerInside) {
        const emitterX = ARENA_W * 0.5;
        const emitterY = ARENA_H;
        ctx.strokeStyle = isOnTarget ? 'rgba(16,185,129,0.55)' : 'rgba(244,63,94,0.4)';
        ctx.lineWidth = isOnTarget ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(emitterX, emitterY);
        ctx.lineTo(s.mx, s.my);
        ctx.stroke();
      }

      // Moving Target Sphere / Circle
      const grad = ctx.createRadialGradient(
        s.tx - radius * 0.25,
        s.ty - radius * 0.25,
        3,
        s.tx,
        s.ty,
        radius
      );
      if (isOnTarget && gameState === 'PLAYING') {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#34d399');
        grad.addColorStop(1, '#059669');
      } else {
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(0.45, '#00e5ff');
        grad.addColorStop(1, '#0284c7');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.tx, s.ty, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isOnTarget ? '#6ee7b7' : '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner bullseye dot
      ctx.fillStyle = '#090e16';
      ctx.beginPath();
      ctx.arc(s.tx, s.ty, 4, 0, Math.PI * 2);
      ctx.fill();

      // Player's Red/Green Laser Crosshair Pointer
      if (s.pointerInside) {
        const laserColor = isOnTarget ? '#34d399' : '#f43f5e';
        ctx.strokeStyle = laserColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.mx, s.my, 11, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = laserColor;
        ctx.beginPath();
        ctx.arc(s.mx, s.my, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, pattern, targetSize, speedTier]);

  const updatePointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    simRef.current.mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W;
    simRef.current.my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H;
    simRef.current.pointerInside = true;
  };

  return (
    <div className="bg-[#0b121b] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 flex items-center justify-center">
            <Crosshair className="w-5 h-5 text-[#00e5ff]" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Laser Pointer Aim Tracker
            </h3>
            <p className="text-xs text-slate-400">
              Keep your mouse laser pointed inside the moving circle to lock &amp; stack combo points!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
          <div>
            <span className="text-slate-400">Score </span>
            <span className="text-base font-bold text-emerald-300">{hudScore}</span>
          </div>
          <div>
            <span className="text-slate-400">Acc </span>
            <span className="text-base font-bold text-[#00e5ff]">{hudAccuracy}%</span>
          </div>
          <div>
            <span className="text-slate-400">Laser </span>
            <span className="text-base font-bold text-amber-300">{hudStreak}x</span>
          </div>
          <div>
            <span className="text-slate-400">Time </span>
            <span className="text-base font-bold text-white">{hudTimeLeft}s</span>
          </div>
          {bestScore > 0 && (
            <div>
              <span className="text-slate-400">Best </span>
              <span className="text-sm font-bold text-violet-300">{bestScore}</span>
            </div>
          )}
        </div>
      </div>

      {/* Pattern, Size & Speed Config */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0f1722] border border-slate-800 rounded-xl p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 px-1">Pattern:</span>
          {([
            { id: 'glide', label: 'Smooth Glide' },
            { id: 'strafe', label: 'Strafe' },
            { id: 'figure8', label: 'Figure-8' },
            { id: 'chaos', label: 'Chaos' },
          ] as const).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPattern(p.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                pattern === p.id
                  ? 'bg-[#00e5ff] text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 px-1">Size:</span>
          {(['small', 'medium', 'large'] as TargetSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setTargetSize(sz)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                targetSize === sz
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {sz}
            </button>
          ))}

          <span className="text-[11px] font-semibold text-slate-400 px-1 ml-1">Speed:</span>
          {(['slow', 'normal', 'fast', 'pro'] as SpeedTier[]).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeedTier(sp)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                speedTier === sp
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {sp}
            </button>
          ))}
        </div>
      </div>

      {/* Laser Arena Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-[#070d16] select-none">
        <canvas
          ref={canvasRef}
          width={ARENA_W}
          height={ARENA_H}
          onPointerMove={updatePointerPos}
          onPointerDown={updatePointerPos}
          onPointerLeave={() => {
            simRef.current.pointerInside = false;
          }}
          className="w-full h-auto block cursor-none touch-none"
        />

        {gameState === 'READY' && (
          <div className="absolute inset-0 bg-[#060b13]/85 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Target className="w-10 h-10 text-[#00e5ff]" />
            <div className="space-y-1">
              <h4 className="font-display text-xl font-bold text-white">Ready to Track?</h4>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md">
                Hold your mouse or finger directly inside the glowing moving circle for 30 seconds. Stay locked on target to build up to an 8x laser multiplier!
              </p>
            </div>
            <button
              type="button"
              onClick={startSession}
              className="px-6 py-2.5 rounded-xl bg-[#00e5ff] hover:bg-[#4ff0ff] text-slate-950 text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Tracking (30s)</span>
            </button>
          </div>
        )}

        {gameState === 'FINISHED' && (
          <div className="absolute inset-0 bg-[#060b13]/88 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-emerald-300 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>Tracking Session Complete</span>
              </div>
              <h4 className="font-display text-3xl font-bold font-mono text-white">
                {hudScore} pts
              </h4>
              <p className="text-xs text-slate-300 font-mono">
                Accuracy: {hudAccuracy}% · Best: {bestScore}
              </p>
            </div>
            <button
              type="button"
              onClick={startSession}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Track Again</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
