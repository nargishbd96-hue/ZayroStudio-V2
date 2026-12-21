import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

type TowerKind = 'blaster' | 'frost' | 'cannon' | 'sniper';
const TOWER_DEFS: Record<TowerKind, { label: string; cost: number; range: number; rate: number; dmg: number; color: string }> = {
  blaster: { label: 'Blaster', cost: 40, range: 135, rate: 0.42, dmg: 16, color: '#22d3ee' },
  frost: { label: 'Frost', cost: 55, range: 120, rate: 0.72, dmg: 10, color: '#38bdf8' },
  cannon: { label: 'Cannon', cost: 75, range: 125, rate: 1.05, dmg: 38, color: '#f97316' },
  sniper: { label: 'Sniper', cost: 95, range: 270, rate: 1.35, dmg: 78, color: '#eab308' },
};

interface Tower { gx: number; gy: number; kind: TowerKind; level: number; cd: number; }
interface Creep { x: number; y: number; hp: number; maxHp: number; speed: number; slow: number; pathIdx: number; kind: 'runner' | 'tank' | 'boss'; }

export const NeonGridDefenseGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedTool, setSelectedTool] = useState<TowerKind>('blaster');
  const [speed2x, setSpeed2x] = useState(false);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover' | 'win'>('menu');
  const [hud, setHud] = useState({ gold: 160, lives: 20, wave: 1 });
  const startRef = useRef<() => void>(() => {});
  const toolRef = useRef<TowerKind>('blaster');
  const speedRef = useRef(false);

  useEffect(() => { toolRef.current = selectedTool; }, [selectedTool]);
  useEffect(() => { speedRef.current = speed2x; }, [speed2x]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const COLS = 16; const ROWS = 9;
    let w = 960; let h = 540;
    let cell = 60;
    const resize = () => {
      const p = canvas.parentElement;
      if (!p) return;
      w = canvas.width = Math.max(320, p.clientWidth);
      h = canvas.height = Math.max(240, p.clientHeight);
      cell = Math.min(w / COLS, h / ROWS);
    };
    resize();

    const PATH: [number, number][] = [
      [0, 2], [4, 2], [4, 6], [9, 6], [9, 1], [13, 1], [13, 5], [15, 5],
    ];
    const pathTiles = new Set<string>();
    for (let i = 0; i < PATH.length - 1; i++) {
      const [x1, y1] = PATH[i]; const [x2, y2] = PATH[i + 1];
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      for (let s = 0; s <= steps; s++) {
        pathTiles.add(`${x1 + Math.sign(x2 - x1) * s},${y1 + Math.sign(y2 - y1) * s}`);
      }
    }

    const st = {
      active: false, gold: 160, lives: 20, wave: 1, spawnLeft: 0, spawnCd: 0,
      towers: [] as Tower[], creeps: [] as Creep[], beams: [] as { x1: number; y1: number; x2: number; y2: number; color: string; life: number }[],
      hoverGx: -1, hoverGy: -1,
    };

    const startWave = (wv: number) => {
      st.wave = wv;
      st.spawnLeft = 5 + wv * 2;
      st.spawnCd = 0.2;
      zayroSfx.waveStart();
    };

    const startGame = () => {
      st.active = true; st.gold = 160; st.lives = 20; st.towers = []; st.creeps = []; st.beams = [];
      startWave(1);
      setPhase('playing');
      setHud({ gold: 160, lives: 20, wave: 1 });
    };
    startRef.current = startGame;

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      st.hoverGx = Math.floor((e.clientX - rect.left) / cell);
      st.hoverGy = Math.floor((e.clientY - rect.top) / cell);
    };
    const onClick = (e: MouseEvent) => {
      if (!st.active) return;
      const rect = canvas.getBoundingClientRect();
      const gx = Math.floor((e.clientX - rect.left) / cell);
      const gy = Math.floor((e.clientY - rect.top) / cell);
      if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS || pathTiles.has(`${gx},${gy}`)) return;
      const existing = st.towers.find((t) => t.gx === gx && t.gy === gy);
      if (existing) {
        const upgCost = Math.round(TOWER_DEFS[existing.kind].cost * 0.75 * existing.level);
        if (st.gold >= upgCost && existing.level < 3) {
          st.gold -= upgCost; existing.level += 1; zayroSfx.powerup();
        }
        return;
      }
      const def = TOWER_DEFS[toolRef.current];
      if (st.gold >= def.cost) {
        st.gold -= def.cost;
        st.towers.push({ gx, gy, kind: toolRef.current, level: 1, cd: 0 });
        zayroSfx.hit();
      }
    };

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('click', onClick);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const dt = rawDt * (speedRef.current ? 2 : 1);

      ctx.fillStyle = '#060c14'; ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(34,211,238,0.12)'; ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, ROWS * cell); ctx.stroke(); }
      for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(COLS * cell, y * cell); ctx.stroke(); }

      // Path
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = cell * 0.72; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      PATH.forEach(([px, py], i) => {
        const sx = (px + 0.5) * cell; const sy = (py + 0.5) * cell;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.stroke();

      if (st.active) {
        if (st.spawnLeft > 0) {
          st.spawnCd -= dt;
          if (st.spawnCd <= 0) {
            st.spawnCd = 0.78;
            st.spawnLeft -= 1;
            const isBoss = st.wave % 5 === 0 && st.spawnLeft === 0;
            const isTank = !isBoss && st.spawnLeft % 4 === 0;
            const hp = (isBoss ? 360 : isTank ? 110 : 52) * (1 + st.wave * 0.22);
            st.creeps.push({
              x: (PATH[0][0] + 0.5) * cell, y: (PATH[0][1] + 0.5) * cell,
              hp, maxHp: hp, speed: isBoss ? 44 : isTank ? 54 : 78,
              slow: 0, pathIdx: 1, kind: isBoss ? 'boss' : isTank ? 'tank' : 'runner',
            });
          }
        } else if (st.creeps.length === 0) {
          if (st.wave >= 15) {
            st.active = false; saveZayroHighScore('neon-grid-defense', st.gold + st.lives * 50); setPhase('win'); zayroSfx.checkpoint();
          } else {
            st.gold += 35; startWave(st.wave + 1);
          }
        }

        // Move creeps
        for (let i = st.creeps.length - 1; i >= 0; i--) {
          const c = st.creeps[i];
          if (c.slow > 0) c.slow -= dt;
          const target = PATH[c.pathIdx];
          if (!target) {
            st.lives -= c.kind === 'boss' ? 5 : 1;
            st.creeps.splice(i, 1);
            if (st.lives <= 0) { st.active = false; setPhase('gameover'); }
            continue;
          }
          const tx = (target[0] + 0.5) * cell; const ty = (target[1] + 0.5) * cell;
          const dx = tx - c.x; const dy = ty - c.y;
          const d = Math.hypot(dx, dy);
          const sp = c.speed * (c.slow > 0 ? 0.5 : 1);
          if (d < 4) c.pathIdx += 1;
          else { c.x += (dx / d) * sp * dt; c.y += (dy / d) * sp * dt; }
        }

        // Towers fire
        for (const t of st.towers) {
          const def = TOWER_DEFS[t.kind];
          t.cd -= dt;
          if (t.cd > 0) continue;
          const tx = (t.gx + 0.5) * cell; const ty = (t.gy + 0.5) * cell;
          const target = st.creeps.find((c) => Math.hypot(c.x - tx, c.y - ty) <= def.range);
          if (target) {
            t.cd = def.rate;
            const dmg = def.dmg * (1 + (t.level - 1) * 0.55);
            if (t.kind === 'cannon') {
              st.creeps.forEach((c) => { if (Math.hypot(c.x - target.x, c.y - target.y) < 52) c.hp -= dmg; });
            } else {
              target.hp -= dmg;
              if (t.kind === 'frost') target.slow = 2.2;
            }
            st.beams.push({ x1: tx, y1: ty, x2: target.x, y2: target.y, color: def.color, life: 0.14 });
            zayroSfx.laser();
          }
        }

        for (let i = st.creeps.length - 1; i >= 0; i--) {
          if (st.creeps[i].hp <= 0) {
            st.gold += st.creeps[i].kind === 'boss' ? 80 : 12;
            st.creeps.splice(i, 1);
          }
        }
        setHud({ gold: st.gold, lives: Math.max(0, st.lives), wave: st.wave });
      }

      // Hover range preview
      if (st.active && st.hoverGx >= 0 && st.hoverGx < COLS && st.hoverGy >= 0 && st.hoverGy < ROWS && !pathTiles.has(`${st.hoverGx},${st.hoverGy}`)) {
        const def = TOWER_DEFS[toolRef.current];
        ctx.strokeStyle = `${def.color}55`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc((st.hoverGx + 0.5) * cell, (st.hoverGy + 0.5) * cell, def.range, 0, Math.PI * 2); ctx.stroke();
      }

      st.towers.forEach((t) => {
        const def = TOWER_DEFS[t.kind];
        const x = t.gx * cell + 8; const y = t.gy * cell + 8;
        ctx.fillStyle = def.color; ctx.fillRect(x, y, cell - 16, cell - 16);
        ctx.fillStyle = '#050a12'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(`L${t.level}`, (t.gx + 0.5) * cell, (t.gy + 0.5) * cell + 4);
      });
      st.creeps.forEach((c) => {
        ctx.fillStyle = c.kind === 'boss' ? '#e11d48' : c.kind === 'tank' ? '#f59e0b' : '#f43f5e';
        const r = c.kind === 'boss' ? 16 : c.kind === 'tank' ? 12 : 9;
        ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b'; ctx.fillRect(c.x - 14, c.y - r - 8, 28, 4);
        ctx.fillStyle = '#10b981'; ctx.fillRect(c.x - 14, c.y - r - 8, 28 * Math.max(0, c.hp / c.maxHp), 4);
      });
      for (let i = st.beams.length - 1; i >= 0; i--) {
        const b = st.beams[i]; b.life -= rawDt;
        if (b.life <= 0) { st.beams.splice(i, 1); continue; }
        ctx.strokeStyle = b.color; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#060c14] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4 px-4 py-1.5 rounded-xl bg-slate-950/85 border border-cyan-500/40 text-xs font-mono text-white pointer-events-none">
            <span>GOLD <strong className="text-amber-300">{hud.gold}</strong></span>
            <span>LIVES <strong className="text-rose-400">{hud.lives}</strong></span>
            <span>WAVE <strong className="text-cyan-300">{hud.wave}/15</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            {(Object.keys(TOWER_DEFS) as TowerKind[]).map((k) => (
              <button
                key={k} type="button" onClick={() => setSelectedTool(k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${selectedTool === k ? 'bg-cyan-500 border-cyan-400 text-slate-950' : 'bg-slate-950/90 border-slate-700 text-slate-200'}`}
              >
                {TOWER_DEFS[k].label} ({TOWER_DEFS[k].cost})
              </button>
            ))}
            <button
              type="button" onClick={() => setSpeed2x((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${speed2x ? 'bg-amber-400 border-amber-300 text-slate-950' : 'bg-slate-950/90 border-slate-700 text-slate-200'}`}
            >
              {speed2x ? '2x' : '1x'}
            </button>
          </div>
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060c14]/82 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1320] border border-cyan-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Neon Grid Defense</h2>
            <p className="text-xs text-slate-300">Click empty tiles to build Blaster, Frost, Cannon, or Sniper towers. Click a tower again to upgrade. Survive 15 waves!</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm">Defend Core</button>
          </div>
        </div>
      )}
      {(phase === 'gameover' || phase === 'win') && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060c14]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1320] border border-cyan-500/45 p-6 text-center space-y-4">
            <h2 className={`font-display text-2xl font-bold ${phase === 'win' ? 'text-emerald-300' : 'text-rose-400'}`}>
              {phase === 'win' ? 'Core Defended!' : 'Core Breached'}
            </h2>
            <p className="font-mono text-sm text-white">Reached Wave {hud.wave}/15</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
};
