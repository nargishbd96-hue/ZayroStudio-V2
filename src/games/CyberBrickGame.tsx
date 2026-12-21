import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

interface Brick { x: number; y: number; w: number; h: number; hp: number; color: string; }
interface Ball { x: number; y: number; vx: number; vy: number; fire: boolean; }
interface Capsule { x: number; y: number; kind: 'multi' | 'wide' | 'laser' | 'fire'; }

export const CyberBrickGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover' | 'win'>('menu');
  const [hud, setHud] = useState({ score: 0, level: 1, lives: 3 });
  const startRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let w = 960; let h = 540;
    const resize = () => {
      const p = canvas.parentElement;
      if (!p) return;
      w = canvas.width = Math.max(320, p.clientWidth);
      h = canvas.height = Math.max(240, p.clientHeight);
    };
    resize();

    const keys: Record<string, boolean> = {};
    const st = {
      active: false, score: 0, level: 1, lives: 3,
      px: w / 2, pw: 120, wideTimer: 0, laserTimer: 0,
      bricks: [] as Brick[],
      balls: [] as Ball[],
      capsules: [] as Capsule[],
      lasers: [] as { x: number; y: number }[],
      pitch: 1, shake: 0,
    };

    const buildBricks = (lvl: number) => {
      const colors = ['#f43f5e', '#f59e0b', '#22d3ee', '#a855f7', '#10b981'];
      const rows = Math.min(7, 3 + lvl);
      const cols = 10;
      const bw = (w - 100) / cols;
      st.bricks = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          st.bricks.push({
            x: 50 + c * bw + 3, y: 56 + r * 26,
            w: bw - 6, h: 20,
            hp: r === 0 && lvl >= 3 ? 2 : 1,
            color: colors[r % colors.length],
          });
        }
      }
      st.balls = [{ x: w / 2, y: h - 90, vx: 220, vy: -310, fire: false }];
      st.capsules = []; st.lasers = [];
    };

    const startGame = () => {
      st.active = true; st.score = 0; st.level = 1; st.lives = 3; st.px = w / 2; st.pw = 124; st.wideTimer = 0; st.laserTimer = 0;
      buildBricks(1);
      setPhase('playing');
      setHud({ score: 0, level: 1, lives: 3 });
    };
    startRef.current = startGame;

    const onMouseMove = (e: MouseEvent) => {
      if (!st.active) return;
      const rect = canvas.getBoundingClientRect();
      st.px = Math.max(st.pw / 2, Math.min(w - st.pw / 2, e.clientX - rect.left));
    };
    const onClick = () => {
      if (st.active && st.laserTimer > 0) {
        st.lasers.push({ x: st.px - 26, y: h - 42 }, { x: st.px + 26, y: h - 42 });
        zayroSfx.laser();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => { keys[e.code] = true; };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      ctx.save();
      if (st.shake > 0) {
        ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
        st.shake = Math.max(0, st.shake - dt * 35);
      }
      ctx.fillStyle = '#050912'; ctx.fillRect(0, 0, w, h);

      if (st.active) {
        if (keys['ArrowLeft'] || keys['KeyA']) st.px = Math.max(st.pw / 2, st.px - 460 * dt);
        if (keys['ArrowRight'] || keys['KeyD']) st.px = Math.min(w - st.pw / 2, st.px + 460 * dt);
        if (st.wideTimer > 0) { st.wideTimer -= dt; st.pw = 185; } else st.pw = 124;
        if (st.laserTimer > 0) st.laserTimer -= dt;

        // Balls
        for (let i = st.balls.length - 1; i >= 0; i--) {
          const b = st.balls[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < 10 || b.x > w - 10) { b.vx = -b.vx; zayroSfx.bounce(st.pitch); }
          if (b.y < 10) { b.vy = Math.abs(b.vy); zayroSfx.bounce(st.pitch); }
          if (b.y > h - 42 && b.y < h - 22 && Math.abs(b.x - st.px) < st.pw / 2 + 8 && b.vy > 0) {
            b.vy = -Math.abs(b.vy);
            b.vx = ((b.x - st.px) / (st.pw / 2)) * 310;
            st.pitch = 1;
            zayroSfx.bounce(1);
          }
          for (let j = st.bricks.length - 1; j >= 0; j--) {
            const br = st.bricks[j];
            if (b.x > br.x - 6 && b.x < br.x + br.w + 6 && b.y > br.y - 6 && b.y < br.y + br.h + 6) {
              br.hp -= b.fire ? 2 : 1;
              if (!b.fire) b.vy = -b.vy;
              st.pitch = Math.min(2.2, st.pitch + 0.08);
              zayroSfx.bounce(st.pitch);
              if (br.hp <= 0) {
                st.score += 50; st.shake = 5;
                if (Math.random() < 0.2) {
                  const ks: Capsule['kind'][] = ['multi', 'wide', 'laser', 'fire'];
                  st.capsules.push({ x: br.x + br.w / 2, y: br.y, kind: ks[Math.floor(Math.random() * ks.length)] });
                }
                st.bricks.splice(j, 1);
              }
              break;
            }
          }
          if (b.y > h + 20) st.balls.splice(i, 1);
        }

        // Lasers
        for (let i = st.lasers.length - 1; i >= 0; i--) {
          const l = st.lasers[i]; l.y -= 520 * dt;
          let hit = false;
          for (let j = st.bricks.length - 1; j >= 0; j--) {
            const br = st.bricks[j];
            if (l.x > br.x && l.x < br.x + br.w && l.y > br.y && l.y < br.y + br.h) {
              st.score += 50; st.bricks.splice(j, 1); hit = true; break;
            }
          }
          if (hit || l.y < 0) st.lasers.splice(i, 1);
        }

        // Capsules
        for (let i = st.capsules.length - 1; i >= 0; i--) {
          const c = st.capsules[i]; c.y += 150 * dt;
          if (Math.abs(c.y - (h - 32)) < 18 && Math.abs(c.x - st.px) < st.pw / 2 + 12) {
            zayroSfx.powerup();
            if (c.kind === 'wide') st.wideTimer = 10;
            else if (c.kind === 'laser') st.laserTimer = 10;
            else if (c.kind === 'fire') st.balls.forEach((b) => { b.fire = true; });
            else if (c.kind === 'multi' && st.balls[0]) {
              const b0 = st.balls[0];
              st.balls.push({ x: b0.x, y: b0.y, vx: -b0.vx, vy: b0.vy, fire: b0.fire });
              st.balls.push({ x: b0.x, y: b0.y, vx: b0.vx * 0.6, vy: -Math.abs(b0.vy), fire: b0.fire });
            }
            st.capsules.splice(i, 1);
          } else if (c.y > h + 20) st.capsules.splice(i, 1);
        }

        if (st.balls.length === 0) {
          st.lives -= 1;
          zayroSfx.crash();
          if (st.lives <= 0) {
            st.active = false;
            saveZayroHighScore('cyber-brick', st.score);
            setPhase('gameover');
          } else {
            st.balls = [{ x: st.px, y: h - 90, vx: 210, vy: -310, fire: false }];
          }
        }
        if (st.bricks.length === 0) {
          if (st.level >= 5) {
            st.active = false;
            saveZayroHighScore('cyber-brick', st.score);
            setPhase('win');
            zayroSfx.checkpoint();
          } else {
            st.level += 1;
            buildBricks(st.level);
            zayroSfx.waveStart();
          }
        }
        setHud({ score: st.score, level: st.level, lives: st.lives });
      }

      st.bricks.forEach((br) => { ctx.fillStyle = br.color; ctx.fillRect(br.x, br.y, br.w, br.h); });
      st.capsules.forEach((c) => {
        ctx.fillStyle = c.kind === 'multi' ? '#22d3ee' : c.kind === 'wide' ? '#10b981' : c.kind === 'fire' ? '#f97316' : '#f43f5e';
        ctx.fillRect(c.x - 16, c.y - 8, 32, 16);
        ctx.fillStyle = '#000'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText(c.kind.toUpperCase(), c.x, c.y + 3);
      });
      st.lasers.forEach((l) => { ctx.fillStyle = '#f43f5e'; ctx.fillRect(l.x - 2, l.y, 4, 16); });
      st.balls.forEach((b) => { ctx.fillStyle = b.fire ? '#f97316' : '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = st.laserTimer > 0 ? '#f43f5e' : '#38bdf8';
      ctx.fillRect(st.px - st.pw / 2, h - 38, st.pw, 12);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#050912] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-sky-500/40 text-xs font-mono text-white pointer-events-none">
          <span>SCORE <strong className="text-sky-300">{hud.score}</strong></span>
          <span>LEVEL <strong className="text-amber-300">{hud.level}/5</strong></span>
          <span>LIVES <strong className="text-rose-300">{hud.lives}</strong></span>
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#050912]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1322] border border-sky-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Cyber Brick</h2>
            <p className="text-xs text-slate-300">Move with Mouse or Left/Right Arrows. Catch Multi-Ball, Wide, Fireball &amp; Laser capsules!</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm">Start Level 1</button>
          </div>
        </div>
      )}
      {(phase === 'gameover' || phase === 'win') && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#050912]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1322] border border-cyan-500/45 p-6 text-center space-y-4">
            <h2 className={`font-display text-2xl font-bold ${phase === 'win' ? 'text-emerald-300' : 'text-rose-400'}`}>
              {phase === 'win' ? 'All 5 Levels Cleared!' : 'Game Over'}
            </h2>
            <p className="font-mono text-sm text-white">Score: {hud.score}</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
