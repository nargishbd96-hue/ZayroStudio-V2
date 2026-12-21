import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

interface FruitObj {
  x: number; y: number; vx: number; vy: number; r: number;
  kind: 'fruit' | 'bomb' | 'freeze'; color: string; sliced: boolean;
}

export const BladeSlicerGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ score: 0, misses: 0, freeze: 0, best: 0 });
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

    const st = {
      active: false, score: 0, misses: 0, freeze: 0,
      spawnTimer: 0, slicing: false, comboCount: 0, comboTimer: 0,
      trail: [] as { x: number; y: number; life: number }[],
      objs: [] as FruitObj[],
      splashes: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
      floats: [] as { x: number; y: number; text: string; life: number }[],
    };

    const FRUIT_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#a855f7'];

    const spawnWave = () => {
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const r = Math.random();
        const kind = r < 0.16 ? 'bomb' : r < 0.25 ? 'freeze' : 'fruit';
        st.objs.push({
          x: 100 + Math.random() * (w - 200),
          y: h + 30,
          vx: (Math.random() - 0.5) * 180,
          vy: -(520 + Math.random() * 170),
          r: kind === 'bomb' ? 22 : 24,
          kind,
          color: kind === 'bomb' ? '#1e293b' : kind === 'freeze' ? '#38bdf8' : FRUIT_COLORS[Math.floor(Math.random() * FRUIT_COLORS.length)],
          sliced: false,
        });
      }
    };

    const startGame = () => {
      st.active = true; st.score = 0; st.misses = 0; st.freeze = 0; st.spawnTimer = 0.2;
      st.objs = []; st.splashes = []; st.floats = []; st.trail = [];
      setPhase('playing');
      setHud({ score: 0, misses: 0, freeze: 0, best: getZayroHighScore('blade-slicer') });
    };
    startRef.current = startGame;

    const handleSliceAt = (x: number, y: number) => {
      if (!st.active || !st.slicing) return;
      st.trail.push({ x, y, life: 0.22 });
      for (const o of st.objs) {
        if (o.sliced) continue;
        if (Math.hypot(o.x - x, o.y - y) < o.r + 16) {
          o.sliced = true;
          if (o.kind === 'bomb') {
            zayroSfx.explosion();
            st.active = false;
            saveZayroHighScore('blade-slicer', st.score);
            setPhase('gameover');
            return;
          } else if (o.kind === 'freeze') {
            st.freeze = 5.0;
            st.score += 30;
            st.floats.push({ x: o.x, y: o.y, text: 'FREEZE 5s!', life: 1.0 });
            zayroSfx.powerup();
          } else {
            st.comboCount += 1;
            st.comboTimer = 0.35;
            st.score += 10 + (st.comboCount >= 3 ? st.comboCount * 5 : 0);
            if (st.comboCount >= 3) st.floats.push({ x: o.x, y: o.y - 14, text: `${st.comboCount}x COMBO`, life: 0.8 });
            zayroSfx.slice();
          }
          for (let k = 0; k < 12; k++) {
            const a = Math.random() * Math.PI * 2;
            st.splashes.push({ x: o.x, y: o.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, life: 0.45, color: o.color });
          }
        }
      }
    };

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const pt = 'touches' in e ? e.touches[0] : e;
      return { x: (pt?.clientX ?? 0) - rect.left, y: (pt?.clientY ?? 0) - rect.top };
    };
    const onDown = (e: MouseEvent | TouchEvent) => { st.slicing = true; const p = getPos(e); handleSliceAt(p.x, p.y); };
    const onMove = (e: MouseEvent | TouchEvent) => { const p = getPos(e); handleSliceAt(p.x, p.y); };
    const onUp = () => { st.slicing = false; };

    canvas.addEventListener('mousedown', onDown);
    canvas.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    canvas.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const dt = st.freeze > 0 ? rawDt * 0.4 : rawDt;

      ctx.fillStyle = st.freeze > 0 ? '#061a2e' : '#0f0a12';
      ctx.fillRect(0, 0, w, h);

      if (st.active) {
        if (st.freeze > 0) st.freeze = Math.max(0, st.freeze - rawDt);
        if (st.comboTimer > 0) st.comboTimer -= rawDt; else st.comboCount = 0;
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) { spawnWave(); st.spawnTimer = 1.45; }

        for (let i = st.objs.length - 1; i >= 0; i--) {
          const o = st.objs[i];
          o.vy += 680 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
          if (o.y > h + 60) {
            if (!o.sliced && o.kind === 'fruit') {
              st.misses += 1;
              zayroSfx.miss();
              if (st.misses >= 3) {
                st.active = false;
                saveZayroHighScore('blade-slicer', st.score);
                setPhase('gameover');
              }
            }
            st.objs.splice(i, 1);
          }
        }
        setHud({ score: st.score, misses: st.misses, freeze: Math.ceil(st.freeze), best: getZayroHighScore('blade-slicer') });
      }

      st.objs.forEach((o) => {
        if (o.sliced) return;
        ctx.fillStyle = o.color;
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
        if (o.kind === 'bomb') {
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', o.x, o.y + 5);
        } else if (o.kind === 'freeze') {
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('ICE', o.x, o.y + 4);
        }
      });

      // Katana trail
      for (let i = st.trail.length - 1; i >= 0; i--) {
        const t = st.trail[i]; t.life -= rawDt;
        if (t.life <= 0) { st.trail.splice(i, 1); continue; }
        if (i > 0) {
          ctx.strokeStyle = `rgba(251,113,133,${t.life * 4})`;
          ctx.lineWidth = t.life * 28;
          ctx.beginPath(); ctx.moveTo(st.trail[i - 1].x, st.trail[i - 1].y); ctx.lineTo(t.x, t.y); ctx.stroke();
        }
      }
      st.splashes.forEach((s, i) => {
        s.x += s.vx * rawDt; s.y += s.vy * rawDt; s.life -= rawDt;
        if (s.life <= 0) st.splashes.splice(i, 1);
        else { ctx.globalAlpha = s.life * 2; ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      });
      st.floats.forEach((f, i) => {
        f.y -= 35 * rawDt; f.life -= rawDt;
        if (f.life <= 0) st.floats.splice(i, 1);
        else { ctx.fillStyle = '#fef08a'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); }
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onDown);
      canvas.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0f0a12] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-rose-500/40 text-xs font-mono text-white pointer-events-none">
          <span>SCORE <strong className="text-amber-300">{hud.score}</strong></span>
          <span>MISSES <strong className="text-rose-400">{hud.misses}/3</strong></span>
          {hud.freeze > 0 && <span className="text-sky-300">SLOW-MO {hud.freeze}s</span>}
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0f0a12]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#18101c] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Blade Slicer</h2>
            <p className="text-xs text-slate-300">Hold &amp; swipe to slice fruits! Hit ICE bananas for 5s slow-mo. Avoid bombs!</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm">Unsheathe Katana</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0f0a12]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#18101c] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Game Over</h2>
            <p className="font-mono text-sm text-white">Score: {hud.score} · Best: {hud.best}</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm">Slice Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
