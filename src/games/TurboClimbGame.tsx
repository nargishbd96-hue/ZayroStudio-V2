import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

function terrainY(x: number): number {
  return Math.sin(x * 0.008) * 55 + Math.sin(x * 0.021) * 28 + Math.cos(x * 0.003) * 40;
}

export const TurboClimbGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ dist: 0, coins: 0, fuel: 100, flips: 0, reason: '' });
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
      active: false,
      x: 120, y: 0, vx: 0, vy: 0, ang: 0, vAng: 0,
      fuel: 100, coins: 0, flips: 0, airRot: 0, grounded: true,
      pickups: [] as { x: number; kind: 'fuel' | 'coin'; taken: boolean }[],
      floats: [] as { x: number; y: number; text: string; life: number }[],
      nextSpawnX: 360,
    };

    const spawnAhead = () => {
      while (st.nextSpawnX < st.x + 1400) {
        st.pickups.push({ x: st.nextSpawnX, kind: st.nextSpawnX % 720 === 0 ? 'fuel' : 'coin', taken: false });
        st.nextSpawnX += 180;
      }
    };

    const startGame = () => {
      st.active = true; st.x = 120; st.y = terrainY(120) - 24; st.vx = 0; st.vy = 0; st.ang = 0; st.vAng = 0;
      st.fuel = 100; st.coins = 0; st.flips = 0; st.airRot = 0; st.pickups = []; st.floats = []; st.nextSpawnX = 360;
      spawnAhead();
      setPhase('playing');
    };
    startRef.current = startGame;

    const onKeyDown = (e: KeyboardEvent) => { keys[e.code] = true; };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now(); let lastHud = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      // Sunset sky
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#4c1d95');
      sky.addColorStop(0.55, '#db2777');
      sky.addColorStop(1, '#f59e0b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(w * 0.78, h * 0.25, 42, 0, Math.PI * 2); ctx.fill();

      if (st.active) {
        spawnAhead();
        const gas = keys['ArrowRight'] || keys['KeyD'];
        const brake = keys['ArrowLeft'] || keys['KeyA'];
        if (gas && st.fuel > 0) {
          st.vx = Math.min(460, st.vx + (st.grounded ? 340 : 40) * dt);
          st.fuel = Math.max(0, st.fuel - 5.2 * dt);
          if (!st.grounded) st.vAng -= 4.2 * dt;
        }
        if (brake) {
          st.vx = Math.max(-180, st.vx - (st.grounded ? 320 : 40) * dt);
          if (!st.grounded) st.vAng += 4.2 * dt;
        }
        st.fuel = Math.max(0, st.fuel - 1.2 * dt);
        st.vy += 640 * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;

        const gY = terrainY(st.x);
        const slope = Math.atan2(terrainY(st.x + 12) - terrainY(st.x - 12), 24);
        if (st.y >= gY - 22) {
          st.y = gY - 22;
          st.vy = 0;
          if (!st.grounded) {
            if (Math.abs(st.airRot) > Math.PI * 1.45) {
              st.flips += 1;
              st.coins += 50;
              st.floats.push({ x: st.x, y: st.y - 40, text: 'FLIP BONUS +500', life: 1.2 });
              zayroSfx.powerup();
            }
            st.airRot = 0;
          }
          st.grounded = true;
          st.ang += (slope - st.ang) * Math.min(1, dt * 10);
          st.vAng *= 0.8;
        } else {
          st.grounded = false;
          st.ang += st.vAng * dt;
          st.airRot += st.vAng * dt;
        }

        // Flip upside down check
        const normAng = Math.abs(((st.ang + Math.PI) % (Math.PI * 2)) - Math.PI);
        if (st.grounded && normAng > 2.35) {
          st.active = false;
          saveZayroHighScore('turbo-climb', Math.round(st.x / 10 + st.coins));
          setHud({ dist: Math.round(st.x / 10), coins: st.coins, fuel: Math.round(st.fuel), flips: st.flips, reason: 'Flipped Over!' });
          setPhase('gameover');
          zayroSfx.crash();
        }
        if (st.fuel <= 0 && Math.abs(st.vx) < 10) {
          st.active = false;
          saveZayroHighScore('turbo-climb', Math.round(st.x / 10 + st.coins));
          setHud({ dist: Math.round(st.x / 10), coins: st.coins, fuel: 0, flips: st.flips, reason: 'Out of Fuel!' });
          setPhase('gameover');
        }

        for (const p of st.pickups) {
          if (p.taken) continue;
          const py = terrainY(p.x) - 24;
          if (Math.hypot(p.x - st.x, py - st.y) < 38) {
            p.taken = true;
            if (p.kind === 'fuel') { st.fuel = 100; zayroSfx.powerup(); }
            else { st.coins += 10; zayroSfx.coin(); }
          }
        }

        if (now - lastHud > 120) {
          lastHud = now;
          setHud({ dist: Math.max(0, Math.round((st.x - 120) / 10)), coins: st.coins, fuel: Math.round(st.fuel), flips: st.flips, reason: '' });
        }
      }

      const camX = st.x - w * 0.28;
      const baseLine = h * 0.68;

      // Ground
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let sx = 0; sx <= w; sx += 8) ctx.lineTo(sx, baseLine + terrainY(camX + sx));
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.beginPath();
      for (let sx = 0; sx <= w; sx += 8) {
        const y = baseLine + terrainY(camX + sx);
        if (sx === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
      }
      ctx.stroke();

      // Pickups
      for (const p of st.pickups) {
        if (p.taken) continue;
        const sx = p.x - camX;
        if (sx < -40 || sx > w + 40) continue;
        const sy = baseLine + terrainY(p.x) - 26;
        if (p.kind === 'fuel') {
          ctx.fillStyle = '#ef4444'; ctx.fillRect(sx - 12, sy - 14, 24, 28);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('F', sx, sy + 4);
        } else {
          ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Buggy
      ctx.save();
      ctx.translate(st.x - camX, baseLine + st.y);
      ctx.rotate(st.ang);
      ctx.fillStyle = '#fb7185'; ctx.fillRect(-30, -18, 60, 20);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-10, -28, 22, 12);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-18, 6, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(18, 6, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();

      for (let i = st.floats.length - 1; i >= 0; i--) {
        const f = st.floats[i]; f.y -= 40 * dt; f.life -= dt;
        if (f.life <= 0) { st.floats.splice(i, 1); continue; }
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x - camX, baseLine + f.y);
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#1e1b4b] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-amber-400/40 text-xs font-mono text-white pointer-events-none">
          <span>DIST <strong className="text-amber-300">{hud.dist}m</strong></span>
          <span>COINS <strong className="text-yellow-300">{hud.coins}</strong></span>
          <span>FUEL <strong className={hud.fuel < 25 ? 'text-rose-400' : 'text-emerald-300'}>{hud.fuel}%</strong></span>
          <span>FLIPS <strong className="text-cyan-300">{hud.flips}</strong></span>
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1e1b4b]/78 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#181236] border border-amber-400/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Turbo Climb</h2>
            <p className="text-xs text-slate-300">Hold D / Right for Gas, A / Left to Brake &amp; air-tilt flips. Grab red Fuel cans!</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm">Start Climb</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1e1b4b]/84 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#181236] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">{hud.reason || 'Run Ended'}</h2>
            <p className="font-mono text-sm text-white">{hud.dist}m · {hud.coins} coins · {hud.flips} flips</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm">Try Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
