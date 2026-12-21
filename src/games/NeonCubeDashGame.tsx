import React, { useEffect, useRef, useState } from 'react';
import { playTone, zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

interface LevelObj {
  x: number;
  y: number; // height above floor
  w: number;
  h: number;
  kind: 'spike' | 'block' | 'pad' | 'portal';
}

function buildLevel(hard: boolean): { objs: LevelObj[]; length: number } {
  const objs: LevelObj[] = [];
  let x = 520;
  const count = hard ? 48 : 34;
  for (let i = 0; i < count; i++) {
    const r = (i * 37 + (hard ? 13 : 5)) % 10;
    if (r === 0 || r === 3) {
      objs.push({ x, y: 0, w: 32, h: 36, kind: 'spike' });
      if (hard && i % 2 === 0) objs.push({ x: x + 30, y: 0, w: 32, h: 36, kind: 'spike' });
      x += hard ? 210 : 250;
    } else if (r === 2 || r === 6) {
      objs.push({ x, y: 0, w: 120, h: 46, kind: 'block' });
      objs.push({ x: x + 46, y: 46, w: 28, h: 32, kind: 'spike' });
      x += 270;
    } else if (r === 5) {
      objs.push({ x, y: 0, w: 46, h: 14, kind: 'pad' });
      objs.push({ x: x + 110, y: 0, w: 32, h: 36, kind: 'spike' });
      objs.push({ x: x + 142, y: 0, w: 32, h: 36, kind: 'spike' });
      x += 290;
    } else if (r === 8) {
      objs.push({ x, y: 60, w: 24, h: 120, kind: 'portal' });
      x += 340;
    } else {
      objs.push({ x, y: 0, w: 32, h: 36, kind: 'spike' });
      x += 230;
    }
  }
  return { objs, length: x + 300 };
}

export const NeonCubeDashGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<'normal' | 'hard'>('normal');
  const [phase, setPhase] = useState<'menu' | 'playing' | 'win'>('menu');
  const [attempt, setAttempt] = useState(1);
  const [progress, setProgress] = useState(0);
  const startRef = useRef<(diff: 'normal' | 'hard') => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    let w = 960;
    let h = 540;
    const resize = () => {
      const p = canvas.parentElement;
      if (!p) return;
      w = canvas.width = Math.max(320, p.clientWidth);
      h = canvas.height = Math.max(240, p.clientHeight);
    };
    resize();

    const st = {
      active: false,
      hard: false,
      objs: [] as LevelObj[],
      levelLen: 6000,
      camX: 0,
      py: 0,
      vy: 0,
      rot: 0,
      gravDir: 1, // 1 = normal, -1 = inverted
      onGround: true,
      holding: false,
      attempt: 1,
      shake: 0,
      beatTimer: 0,
      beatStep: 0,
      trail: [] as { x: number; y: number }[],
      particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
      portalCooldown: 0,
    };

    const floorY = () => h * 0.78;
    const ceilY = () => h * 0.16;

    const resetRun = (bumpAttempt: boolean) => {
      if (bumpAttempt) st.attempt += 1;
      const lvl = buildLevel(st.hard);
      st.objs = lvl.objs;
      st.levelLen = lvl.length;
      st.camX = 0;
      st.py = 0;
      st.vy = 0;
      st.rot = 0;
      st.gravDir = 1;
      st.onGround = true;
      st.trail = [];
      st.portalCooldown = 0;
      setAttempt(st.attempt);
      setProgress(0);
    };

    const startGame = (diff: 'normal' | 'hard') => {
      st.hard = diff === 'hard';
      st.attempt = 1;
      st.active = true;
      resetRun(false);
      setPhase('playing');
      zayroSfx.beep(true);
    };
    startRef.current = startGame;

    const explodeAndRestart = () => {
      zayroSfx.crash();
      st.shake = 12;
      const cy = st.gravDir === 1 ? floorY() - st.py - 18 : ceilY() + st.py + 18;
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 280;
        st.particles.push({
          x: 180, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.55, color: i % 2 === 0 ? '#22d3ee' : '#ec4899',
        });
      }
      resetRun(true);
    };

    const onDown = () => { st.holding = true; };
    const onUp = () => { st.holding = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        st.holding = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') st.holding = false;
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    const bassNotes = [110, 110, 130.8, 146.8, 98, 98, 130.8, 164.8];

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      const fy = floorY();
      const cy = ceilY();
      const speed = st.hard ? 430 : 350;

      if (st.active) {
        st.camX += speed * dt;
        st.beatTimer += dt;
        if (st.beatTimer >= (st.hard ? 0.24 : 0.3)) {
          st.beatTimer = 0;
          playTone(bassNotes[st.beatStep % bassNotes.length], 0.12, 'sawtooth', 0.045);
          st.beatStep += 1;
        }
        if (st.portalCooldown > 0) st.portalCooldown -= dt;

        if (st.holding && st.onGround) {
          st.vy = 620;
          st.onGround = false;
          zayroSfx.jump();
        }
        st.vy -= 1850 * dt;
        st.py += st.vy * dt;

        if (st.py <= 0) {
          st.py = 0;
          st.vy = 0;
          st.onGround = true;
        }
        const maxH = fy - cy - 36;
        if (st.py > maxH) {
          st.py = maxH;
          st.vy = 0;
        }
        st.rot = st.onGround ? Math.round(st.rot / (Math.PI / 2)) * (Math.PI / 2) : st.rot + dt * 8.5 * st.gravDir;

        const playerX = st.camX + 180;
        const playerBoxY = st.gravDir === 1 ? fy - st.py - 36 : cy + st.py;

        st.trail.push({ x: 180, y: playerBoxY + 18 });
        if (st.trail.length > 22) st.trail.shift();

        // Collision checks
        for (const o of st.objs) {
          const sx = o.x - st.camX;
          if (sx < -160 || sx > w + 160) continue;
          const oy = st.gravDir === 1 ? fy - o.y - o.h : cy + o.y;
          const overlap =
            180 + 28 > sx + 4 &&
            180 + 6 < sx + o.w - 4 &&
            playerBoxY + 32 > oy + 4 &&
            playerBoxY + 4 < oy + o.h - 4;
          if (o.kind === 'spike' && overlap) {
            explodeAndRestart();
            break;
          } else if (o.kind === 'pad' && overlap) {
            st.vy = 860;
            st.onGround = false;
            zayroSfx.bounce(1.5);
          } else if (o.kind === 'portal' && overlap && st.portalCooldown <= 0) {
            st.gravDir = -st.gravDir;
            st.py = Math.max(0, maxH - st.py);
            st.portalCooldown = 0.6;
            zayroSfx.powerup();
          } else if (o.kind === 'block' && overlap) {
            if (st.vy <= 0 && st.py >= o.h - 14) {
              st.py = o.h;
              st.vy = 0;
              st.onGround = true;
            } else {
              explodeAndRestart();
              break;
            }
          }
        }

        const pct = Math.min(100, Math.round((st.camX / st.levelLen) * 100));
        setProgress(pct);
        if (playerX >= st.levelLen) {
          st.active = false;
          setPhase('win');
          saveZayroHighScore('neon-cube-dash', st.hard ? 2000 : 1000);
          zayroSfx.checkpoint();
        }
      }

      // Draw
      ctx.save();
      if (st.shake > 0) {
        ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
        st.shake = Math.max(0, st.shake - dt * 36);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#090418');
      bg.addColorStop(1, '#1e1033');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Pulsing grid
      const pulse = 0.14 + Math.sin(now * 0.008) * 0.06;
      ctx.strokeStyle = `rgba(236,72,153,${pulse})`;
      ctx.lineWidth = 1;
      const offset = -(st.camX * 0.35) % 48;
      for (let x = offset; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Floor & ceiling
      ctx.fillStyle = '#0f0722';
      ctx.fillRect(0, fy, w, h - fy);
      ctx.fillRect(0, 0, w, cy);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();

      // Objects
      for (const o of st.objs) {
        const sx = o.x - st.camX;
        if (sx < -160 || sx > w + 160) continue;
        const oy = st.gravDir === 1 ? fy - o.y - o.h : cy + o.y;
        if (o.kind === 'spike') {
          ctx.fillStyle = '#ec4899';
          ctx.beginPath();
          if (st.gravDir === 1) {
            ctx.moveTo(sx, oy + o.h); ctx.lineTo(sx + o.w / 2, oy); ctx.lineTo(sx + o.w, oy + o.h);
          } else {
            ctx.moveTo(sx, oy); ctx.lineTo(sx + o.w / 2, oy + o.h); ctx.lineTo(sx + o.w, oy);
          }
          ctx.closePath();
          ctx.fill();
        } else if (o.kind === 'block') {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(sx, oy, o.w, o.h);
          ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2; ctx.strokeRect(sx, oy, o.w, o.h);
        } else if (o.kind === 'pad') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(sx, oy, o.w, o.h);
        } else if (o.kind === 'portal') {
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 5;
          ctx.strokeRect(sx, oy, o.w, o.h);
        }
      }

      // Trail
      for (let i = 0; i < st.trail.length; i++) {
        const t = st.trail[i];
        const a = i / st.trail.length;
        ctx.fillStyle = `rgba(34,211,238,${a * 0.45})`;
        ctx.fillRect(t.x - (st.trail.length - i) * 6, t.y - 6, 12, 12);
      }

      // Player Cube
      const cubeY = st.gravDir === 1 ? fy - st.py - 18 : cy + st.py + 18;
      ctx.save();
      ctx.translate(198, cubeY);
      ctx.rotate(st.rot);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-18, -18, 36, 36);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();

      // Particles
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) { st.particles.splice(i, 1); continue; }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#090418] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {phase === 'playing' && (
        <div className="absolute top-3 left-4 right-4 flex items-center gap-3 pointer-events-none">
          <span className="text-xs font-mono font-bold text-pink-300 shrink-0">ATTEMPT {attempt}</span>
          <div className="flex-1 h-2.5 rounded-full bg-slate-900 border border-pink-500/40 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-cyan-400 to-pink-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="text-xs font-mono font-bold text-cyan-300 shrink-0">{progress}%</span>
        </div>
      )}

      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090418]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#130926] border border-pink-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Neon Cube Dash</h2>
            <p className="text-xs text-slate-300">Space / Up / Click to jump. Hold to chain jumps. Hit jump pads &amp; gravity portals!</p>
            <div className="grid grid-cols-2 gap-2">
              {(['normal', 'hard'] as const).map((d) => (
                <button
                  key={d} type="button" onClick={() => setDifficulty(d)}
                  className={`py-2 rounded-lg text-xs font-bold uppercase border ${difficulty === d ? 'bg-pink-500 border-pink-400 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => startRef.current(difficulty)} className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm">
              Start Level
            </button>
          </div>
        </div>
      )}

      {phase === 'win' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090418]/84 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#130926] border border-emerald-400/50 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-emerald-300">Level Cleared!</h2>
            <p className="font-mono text-sm text-white">Completed in {attempt} attempt(s)</p>
            <button type="button" onClick={() => startRef.current(difficulty)} className="w-full py-2.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-sm">
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
