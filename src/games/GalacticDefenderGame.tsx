import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

interface Enemy {
  x: number; y: number; vx: number; vy: number; hp: number; maxHp: number;
  kind: 'scout' | 'zigzag' | 'cruiser' | 'boss'; phase: number; fireTimer: number;
}
interface Bullet { x: number; y: number; vx: number; vy: number; fromPlayer: boolean; color: string; }
interface PowerUp { x: number; y: number; kind: 'triple' | 'shield' | 'rapid' | 'health'; }

export const GalacticDefenderGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ score: 0, wave: 1, hp: 100, shield: false, best: 0 });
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

    const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * 1200, y: Math.random() * 800, s: 1 + Math.random() * 2, v: 20 + Math.random() * 90 }));
    const keys: Record<string, boolean> = {};
    const st = {
      active: false,
      px: 480, py: 460, hp: 100, score: 0, wave: 1,
      fireTimer: 0, triple: 0, rapid: 0, shield: false,
      enemies: [] as Enemy[],
      bullets: [] as Bullet[],
      powerups: [] as PowerUp[],
      particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
      waveDelay: 0,
    };

    const spawnWave = (waveNum: number) => {
      zayroSfx.waveStart();
      if (waveNum % 5 === 0) {
        st.enemies.push({
          x: w * 0.5, y: -50, vx: 90, vy: 40,
          hp: 260 + waveNum * 40, maxHp: 260 + waveNum * 40,
          kind: 'boss', phase: 0, fireTimer: 0.9,
        });
      }
      const n = 5 + waveNum * 2;
      for (let i = 0; i < n; i++) {
        const r = Math.random();
        const kind = r < 0.5 ? 'scout' : r < 0.8 ? 'zigzag' : 'cruiser';
        const maxHp = kind === 'scout' ? 20 : kind === 'zigzag' ? 35 : 70;
        st.enemies.push({
          x: 60 + Math.random() * (w - 120),
          y: -30 - i * 48,
          vx: (Math.random() - 0.5) * 60,
          vy: kind === 'scout' ? 88 : kind === 'zigzag' ? 70 : 48,
          hp: maxHp, maxHp, kind, phase: i, fireTimer: 1.2 + Math.random() * 1.6,
        });
      }
    };

    const startGame = () => {
      st.active = true; st.px = w * 0.5; st.py = h - 64; st.hp = 100; st.score = 0; st.wave = 1;
      st.triple = 0; st.rapid = 0; st.shield = false;
      st.enemies = []; st.bullets = []; st.powerups = []; st.particles = [];
      spawnWave(1);
      setPhase('playing');
      setHud({ score: 0, wave: 1, hp: 100, shield: false, best: getZayroHighScore('galactic-defender') });
    };
    startRef.current = startGame;

    const onKeyDown = (e: KeyboardEvent) => { keys[e.code] = true; };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };
    const onMouseMove = (e: MouseEvent) => {
      if (!st.active) return;
      const rect = canvas.getBoundingClientRect();
      st.px = Math.max(24, Math.min(w - 24, e.clientX - rect.left));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now(); let lastHud = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      ctx.fillStyle = '#03060f';
      ctx.fillRect(0, 0, w, h);

      // Starfield
      for (const s of stars) {
        s.y += s.v * dt;
        if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
        ctx.fillStyle = `rgba(255,255,255,${0.25 + s.s * 0.2})`;
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }

      if (st.active) {
        if (keys['ArrowLeft'] || keys['KeyA']) st.px = Math.max(24, st.px - 390 * dt);
        if (keys['ArrowRight'] || keys['KeyD']) st.px = Math.min(w - 24, st.px + 390 * dt);
        if (keys['ArrowUp'] || keys['KeyW']) st.py = Math.max(h * 0.45, st.py - 300 * dt);
        if (keys['ArrowDown'] || keys['KeyS']) st.py = Math.min(h - 32, st.py + 300 * dt);

        if (st.triple > 0) st.triple -= dt;
        if (st.rapid > 0) st.rapid -= dt;

        st.fireTimer -= dt;
        const rate = st.rapid > 0 ? 0.09 : 0.19;
        if (st.fireTimer <= 0) {
          st.fireTimer = rate;
          st.bullets.push({ x: st.px, y: st.py - 20, vx: 0, vy: -640, fromPlayer: true, color: '#38bdf8' });
          if (st.triple > 0) {
            st.bullets.push({ x: st.px - 8, y: st.py - 16, vx: -130, vy: -610, fromPlayer: true, color: '#22d3ee' });
            st.bullets.push({ x: st.px + 8, y: st.py - 16, vx: 130, vy: -610, fromPlayer: true, color: '#22d3ee' });
          }
          zayroSfx.laser();
        }

        // Enemies
        for (let i = st.enemies.length - 1; i >= 0; i--) {
          const e = st.enemies[i];
          e.phase += dt * 3;
          if (e.kind === 'boss') {
            if (e.y < 95) e.y += 48 * dt;
            else {
              e.x += e.vx * dt;
              if (e.x < 110 || e.x > w - 110) e.vx = -e.vx;
            }
            e.fireTimer -= dt;
            if (e.fireTimer <= 0) {
              e.fireTimer = 0.85;
              [-45, 0, 45].forEach((off) => st.bullets.push({ x: e.x + off, y: e.y + 30, vx: off * 2, vy: 280, fromPlayer: false, color: '#fb7185' }));
            }
          } else {
            e.y += e.vy * dt;
            if (e.kind === 'zigzag') e.x += Math.sin(e.phase) * 140 * dt;
            e.fireTimer -= dt;
            if (e.kind === 'cruiser' && e.fireTimer <= 0 && e.y > 0) {
              e.fireTimer = 2.0;
              st.bullets.push({ x: e.x, y: e.y + 18, vx: 0, vy: 260, fromPlayer: false, color: '#f59e0b' });
            }
            if (e.y > h + 40) { st.enemies.splice(i, 1); continue; }
          }
          if (Math.hypot(e.x - st.px, e.y - st.py) < (e.kind === 'boss' ? 56 : 26)) {
            if (st.shield) st.shield = false; else st.hp -= 25;
            zayroSfx.explosion();
            if (e.kind !== 'boss') st.enemies.splice(i, 1);
          }
        }

        // Bullets
        for (let i = st.bullets.length - 1; i >= 0; i--) {
          const b = st.bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.y < -30 || b.y > h + 30) { st.bullets.splice(i, 1); continue; }
          if (b.fromPlayer) {
            for (let j = st.enemies.length - 1; j >= 0; j--) {
              const e = st.enemies[j];
              const rad = e.kind === 'boss' ? 54 : 22;
              if (Math.hypot(b.x - e.x, b.y - e.y) < rad) {
                e.hp -= 20;
                st.bullets.splice(i, 1);
                if (e.hp <= 0) {
                  st.score += e.kind === 'boss' ? 1500 : e.kind === 'cruiser' ? 200 : 100;
                  zayroSfx.explosion();
                  for (let p = 0; p < (e.kind === 'boss' ? 28 : 10); p++) {
                    const a = Math.random() * Math.PI * 2;
                    st.particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, life: 0.45, color: '#fbbf24' });
                  }
                  if (Math.random() < 0.22 || e.kind === 'boss') {
                    const kinds: PowerUp['kind'][] = ['triple', 'shield', 'rapid', 'health'];
                    st.powerups.push({ x: e.x, y: e.y, kind: kinds[Math.floor(Math.random() * kinds.length)] });
                  }
                  st.enemies.splice(j, 1);
                }
                break;
              }
            }
          } else if (Math.hypot(b.x - st.px, b.y - st.py) < 20) {
            st.bullets.splice(i, 1);
            if (st.shield) { st.shield = false; zayroSfx.bounce(1.5); }
            else { st.hp -= 15; zayroSfx.hit(); }
          }
        }

        // Powerups
        for (let i = st.powerups.length - 1; i >= 0; i--) {
          const p = st.powerups[i];
          p.y += 120 * dt;
          if (Math.hypot(p.x - st.px, p.y - st.py) < 28) {
            zayroSfx.powerup();
            if (p.kind === 'triple') st.triple = 10;
            else if (p.kind === 'rapid') st.rapid = 9;
            else if (p.kind === 'shield') st.shield = true;
            else st.hp = Math.min(100, st.hp + 30);
            st.powerups.splice(i, 1);
          } else if (p.y > h + 30) st.powerups.splice(i, 1);
        }

        if (st.enemies.length === 0) {
          st.waveDelay += dt;
          if (st.waveDelay > 0.8) {
            st.waveDelay = 0;
            st.wave += 1;
            spawnWave(st.wave);
          }
        }

        if (st.hp <= 0) {
          st.active = false;
          saveZayroHighScore('galactic-defender', st.score);
          setPhase('gameover');
          setHud({ score: st.score, wave: st.wave, hp: 0, shield: false, best: getZayroHighScore('galactic-defender') });
        } else if (now - lastHud > 120) {
          lastHud = now;
          setHud({ score: st.score, wave: st.wave, hp: st.hp, shield: st.shield, best: getZayroHighScore('galactic-defender') });
        }
      }

      // Draw enemies
      for (const e of st.enemies) {
        if (e.kind === 'boss') {
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(e.x - 62, e.y - 26, 124, 52);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(e.x - 42, e.y + 18, 16, 16);
          ctx.fillRect(e.x + 26, e.y + 18, 16, 16);
          // Boss health bar
          ctx.fillStyle = '#1e293b'; ctx.fillRect(w * 0.25, 16, w * 0.5, 10);
          ctx.fillStyle = '#f43f5e'; ctx.fillRect(w * 0.25, 16, w * 0.5 * Math.max(0, e.hp / e.maxHp), 10);
        } else {
          ctx.fillStyle = e.kind === 'scout' ? '#f43f5e' : e.kind === 'zigzag' ? '#c084fc' : '#f59e0b';
          ctx.beginPath(); ctx.moveTo(e.x, e.y + 18); ctx.lineTo(e.x + 18, e.y - 12); ctx.lineTo(e.x - 18, e.y - 12); ctx.closePath(); ctx.fill();
        }
      }

      // Bullets
      for (const b of st.bullets) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 2.5, b.y - 8, 5, 16);
      }

      // Powerups
      for (const p of st.powerups) {
        ctx.fillStyle = p.kind === 'triple' ? '#22d3ee' : p.kind === 'rapid' ? '#facc15' : p.kind === 'shield' ? '#38bdf8' : '#10b981';
        ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#050a12'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(p.kind[0].toUpperCase(), p.x, p.y + 4);
      }

      // Player
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(st.px, st.py - 22); ctx.lineTo(st.px + 20, st.py + 18); ctx.lineTo(st.px, st.py + 9); ctx.lineTo(st.px - 20, st.py + 18); ctx.closePath(); ctx.fill();
      if (st.shield) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(st.px, st.py, 28, 0, Math.PI * 2); ctx.stroke();
      }

      // Particles
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) { st.particles.splice(i, 1); continue; }
        ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#03060f] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-sky-500/40 text-xs font-mono text-white pointer-events-none">
          <span>SCORE <strong className="text-sky-300">{hud.score}</strong></span>
          <span>WAVE <strong className="text-amber-300">{hud.wave}</strong></span>
          <span>HP <strong className="text-emerald-300">{hud.hp}%</strong></span>
          {hud.shield && <span className="text-cyan-300">SHIELD ON</span>}
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#03060f]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#091224] border border-sky-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Galactic Defender</h2>
            <p className="text-xs text-slate-300">Move with Mouse or WASD/Arrows. Auto-fire plasma lasers, grab power-ups, defeat Bosses every 5 waves!</p>
            <p className="font-mono text-xs text-amber-300">High Score: {getZayroHighScore('galactic-defender')}</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm">Launch Starfighter</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#03060f]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#091224] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Ship Destroyed</h2>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Score</div><div className="text-sky-300 font-bold">{hud.score}</div></div>
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Wave</div><div className="text-amber-300 font-bold">{hud.wave}</div></div>
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Best</div><div className="text-emerald-300 font-bold">{hud.best}</div></div>
            </div>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
