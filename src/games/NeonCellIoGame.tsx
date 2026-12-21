import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

interface Cell {
  x: number; y: number; r: number; vx: number; vy: number; color: string; name: string; isPlayer: boolean;
}
const WORLD = 2200;
const BOT_COLORS = ['#818cf8', '#f43f5e', '#f59e0b', '#38bdf8', '#c084fc', '#fb7185', '#22d3ee', '#84cc16'];
const BOT_NAMES = ['Vortex', 'Blox', 'Nova', 'Zed', 'Pulse', 'Echo', 'Byte', 'Aura', 'Apex', 'Ion', 'Kite', 'Zero', 'Flux', 'Luma'];

export const NeonCellIoGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nickname, setNickname] = useState('Zayro');
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [top5, setTop5] = useState<{ name: string; mass: number; isPlayer: boolean }[]>([]);
  const [massHud, setMassHud] = useState(30);
  const startRef = useRef<(name: string) => void>(() => {});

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

    const mouse = { x: w * 0.5, y: h * 0.5 };
    const st = {
      active: false,
      zoom: 1,
      camX: WORLD / 2, camY: WORLD / 2,
      cells: [] as Cell[],
      pellets: [] as { x: number; y: number; r: number; color: string }[],
    };

    const spawnPellets = (n: number) => {
      for (let i = 0; i < n; i++) {
        st.pellets.push({
          x: 60 + Math.random() * (WORLD - 120),
          y: 60 + Math.random() * (WORLD - 120),
          r: 5 + Math.random() * 2,
          color: BOT_COLORS[i % BOT_COLORS.length],
        });
      }
    };

    const startGame = (name: string) => {
      st.active = true;
      st.cells = [{ x: WORLD / 2, y: WORLD / 2, r: 24, vx: 0, vy: 0, color: '#10b981', name: name.trim() || 'Zayro', isPlayer: true }];
      for (let i = 0; i < 25; i++) {
        st.cells.push({
          x: 120 + Math.random() * (WORLD - 240),
          y: 120 + Math.random() * (WORLD - 240),
          r: 14 + Math.random() * 26,
          vx: 0, vy: 0,
          color: BOT_COLORS[i % BOT_COLORS.length],
          name: BOT_NAMES[i % BOT_NAMES.length],
          isPlayer: false,
        });
      }
      st.pellets = [];
      spawnPellets(180);
      setPhase('playing');
    };
    startRef.current = startGame;

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!st.active) return;
      const pCells = st.cells.filter((c) => c.isPlayer);
      if (e.code === 'Space' && pCells.length < 4) {
        e.preventDefault();
        pCells.forEach((c) => {
          if (c.r >= 26) {
            const ang = Math.atan2(mouse.y - h / 2, mouse.x - w / 2);
            c.r *= 0.72;
            st.cells.push({
              x: c.x + Math.cos(ang) * c.r, y: c.y + Math.sin(ang) * c.r,
              r: c.r, vx: Math.cos(ang) * 420, vy: Math.sin(ang) * 420,
              color: c.color, name: c.name, isPlayer: true,
            });
            zayroSfx.whoosh();
          }
        });
      } else if (e.code === 'KeyW') {
        pCells.forEach((c) => {
          if (c.r > 22) {
            const ang = Math.atan2(mouse.y - h / 2, mouse.x - w / 2);
            c.r -= 1.2;
            st.pellets.push({ x: c.x + Math.cos(ang) * (c.r + 12), y: c.y + Math.sin(ang) * (c.r + 12), r: 6, color: '#10b981' });
          }
        });
      }
    };

    canvas.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now(); let lastHud = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      ctx.fillStyle = '#060c14';
      ctx.fillRect(0, 0, w, h);

      if (st.active) {
        const playerCells = st.cells.filter((c) => c.isPlayer);
        if (playerCells.length === 0) {
          st.active = false;
          setPhase('gameover');
        } else {
          const avgX = playerCells.reduce((s, c) => s + c.x, 0) / playerCells.length;
          const avgY = playerCells.reduce((s, c) => s + c.y, 0) / playerCells.length;
          const maxR = Math.max(...playerCells.map((c) => c.r));
          st.camX += (avgX - st.camX) * Math.min(1, dt * 8);
          st.camY += (avgY - st.camY) * Math.min(1, dt * 8);
          const targetZoom = Math.max(0.45, Math.min(1.05, 32 / (maxR + 12)));
          st.zoom += (targetZoom - st.zoom) * Math.min(1, dt * 4);

          // Move player cells
          playerCells.forEach((c) => {
            const dx = mouse.x - w / 2;
            const dy = mouse.y - h / 2;
            const dist = Math.hypot(dx, dy);
            const sp = Math.max(95, 250 - c.r * 1.3);
            if (dist > 8) {
              c.x += (dx / dist) * sp * dt;
              c.y += (dy / dist) * sp * dt;
            }
            c.x += c.vx * dt; c.y += c.vy * dt;
            c.vx *= 0.9; c.vy *= 0.9;
            c.x = Math.max(c.r, Math.min(WORLD - c.r, c.x));
            c.y = Math.max(c.r, Math.min(WORLD - c.r, c.y));
          });
        }

        // Move AI bots (hunt smaller, flee larger)
        for (const bot of st.cells) {
          if (bot.isPlayer) continue;
          let targetAngle = Math.atan2(WORLD / 2 - bot.y, WORLD / 2 - bot.x);
          let nearestDist = 260;
          for (const other of st.cells) {
            if (other === bot) continue;
            const d = Math.hypot(other.x - bot.x, other.y - bot.y);
            if (d < nearestDist) {
              nearestDist = d;
              const ang = Math.atan2(other.y - bot.y, other.x - bot.x);
              targetAngle = other.r > bot.r * 1.08 ? ang + Math.PI : ang;
            }
          }
          const sp = Math.max(65, 175 - bot.r * 0.9);
          bot.x = Math.max(bot.r, Math.min(WORLD - bot.r, bot.x + Math.cos(targetAngle) * sp * dt));
          bot.y = Math.max(bot.r, Math.min(WORLD - bot.r, bot.y + Math.sin(targetAngle) * sp * dt));
        }

        // Eat pellets
        for (const c of st.cells) {
          for (let i = st.pellets.length - 1; i >= 0; i--) {
            const p = st.pellets[i];
            if (Math.hypot(p.x - c.x, p.y - c.y) < c.r) {
              c.r = Math.sqrt(c.r * c.r + p.r * 1.6);
              if (c.isPlayer) zayroSfx.coin();
              st.pellets.splice(i, 1);
            }
          }
        }
        if (st.pellets.length < 130) spawnPellets(30);

        // Cell eat cell
        for (let i = st.cells.length - 1; i >= 0; i--) {
          const a = st.cells[i];
          if (!a) continue;
          for (let j = st.cells.length - 1; j >= 0; j--) {
            if (i === j) continue;
            const b = st.cells[j];
            if (!b) continue;
            if (a.isPlayer && b.isPlayer) continue;
            if (a.r > b.r * 1.12 && Math.hypot(a.x - b.x, a.y - b.y) < a.r * 0.88) {
              a.r = Math.sqrt(a.r * a.r + b.r * b.r * 0.82);
              if (a.isPlayer || b.isPlayer) zayroSfx.bounce(1.2);
              st.cells.splice(j, 1);
              if (j < i) i -= 1;
            }
          }
        }

        if (now - lastHud > 250) {
          lastHud = now;
          const totalMass = Math.round(st.cells.filter((c) => c.isPlayer).reduce((s, c) => s + c.r * c.r * 0.05, 0));
          setMassHud(totalMass);
          if (totalMass > 0) saveZayroHighScore('neon-cell-io', totalMass);
          const sorted = [...st.cells].sort((a, b) => b.r - a.r).slice(0, 5).map((c) => ({ name: c.name, mass: Math.round(c.r * c.r * 0.05), isPlayer: c.isPlayer }));
          setTop5(sorted);
        }
      }

      // Render world
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(st.zoom, st.zoom);
      ctx.translate(-st.camX, -st.camY);

      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1 / st.zoom;
      for (let x = 0; x <= WORLD; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD); ctx.stroke(); }
      for (let y = 0; y <= WORLD; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD, y); ctx.stroke(); }
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, WORLD, WORLD);

      for (const p of st.pellets) {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      const drawCells = [...st.cells].sort((a, b) => a.r - b.r);
      for (const c of drawCells) {
        ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(11, Math.round(c.r * 0.4))}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(c.name, c.x, c.y + 4);
      }
      ctx.restore();

      // Minimap
      if (st.active) {
        const ms = 110; const mx = w - ms - 12; const my = h - ms - 12;
        ctx.fillStyle = 'rgba(5,10,18,0.82)'; ctx.fillRect(mx, my, ms, ms);
        ctx.strokeStyle = 'rgba(16,185,129,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(mx, my, ms, ms);
        st.cells.forEach((c) => {
          ctx.fillStyle = c.isPlayer ? '#10b981' : '#f43f5e';
          ctx.beginPath(); ctx.arc(mx + (c.x / WORLD) * ms, my + (c.y / WORLD) * ms, c.isPlayer ? 3.5 : 2, 0, Math.PI * 2); ctx.fill();
        });
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#060c14] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {phase === 'playing' && (
        <>
          <div className="absolute top-3 left-3 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-emerald-500/40 text-xs font-mono text-white pointer-events-none">
            MASS <strong className="text-emerald-300">{massHud}</strong> · <span className="text-slate-400">SPACE Split · W Eject</span>
          </div>
          <div className="absolute top-3 right-3 w-40 rounded-xl bg-slate-950/80 border border-slate-700 p-2.5 text-[11px] font-mono pointer-events-none">
            <div className="text-slate-400 font-bold mb-1">TOP 5</div>
            {top5.map((t, idx) => (
              <div key={idx} className={`flex justify-between ${t.isPlayer ? 'text-emerald-300 font-bold' : 'text-slate-200'}`}>
                <span className="truncate">{idx + 1}. {t.name}</span>
                <span>{t.mass}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060c14]/82 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0a1420] border border-emerald-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Neon Cell.io</h2>
            <p className="text-xs text-slate-300">Guide with Mouse · Space splits · W ejects mass. Beat 25 smart AI bots!</p>
            <input
              type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={14}
              placeholder="Enter nickname"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white text-center focus:outline-none focus:border-emerald-400"
            />
            <button type="button" onClick={() => startRef.current(nickname)} className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm">Enter Arena</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060c14]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0a1420] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Absorbed!</h2>
            <p className="font-mono text-sm text-white">Peak Mass: {massHud}</p>
            <button type="button" onClick={() => startRef.current(nickname)} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
