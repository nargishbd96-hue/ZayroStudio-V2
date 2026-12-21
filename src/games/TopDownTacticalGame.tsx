import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

type WeaponId = 1 | 2 | 3;
const WEAPONS: Record<WeaponId, { name: string; mag: number; rate: number; dmg: number; spread: number; pellets: number }> = {
  1: { name: 'Pistol', mag: 12, rate: 0.25, dmg: 34, spread: 0.04, pellets: 1 },
  2: { name: 'Assault Rifle', mag: 28, rate: 0.1, dmg: 22, spread: 0.08, pellets: 1 },
  3: { name: 'Shotgun', mag: 6, rate: 0.58, dmg: 20, spread: 0.26, pellets: 5 },
};

export const TopDownTacticalGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ hp: 100, ammo: 12, weapon: 1 as WeaponId, kills: 0, wave: 1, reloading: false });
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

    const cover = () => [
      { x: w * 0.25, y: h * 0.28, w: 90, h: 28 },
      { x: w * 0.65, y: h * 0.28, w: 90, h: 28 },
      { x: w * 0.45, y: h * 0.48, w: 72, h: 52 },
      { x: w * 0.24, y: h * 0.72, w: 80, h: 26 },
      { x: w * 0.68, y: h * 0.72, w: 80, h: 26 },
    ];

    const keys: Record<string, boolean> = {};
    const mouse = { x: w * 0.5, y: h * 0.5, down: false };
    const st = {
      active: false,
      px: 120, py: 270, hp: 100, kills: 0, wave: 1,
      weapon: 1 as WeaponId, ammo: { 1: 12, 2: 28, 3: 6 },
      fireTimer: 0, reloadTimer: 0,
      bots: [] as { x: number; y: number; hp: number; fireTimer: number }[],
      bullets: [] as { x: number; y: number; vx: number; vy: number; dmg: number; fromPlayer: boolean }[],
      pickups: [] as { x: number; y: number; kind: 'hp' | 'ammo' }[],
      floats: [] as { x: number; y: number; text: string; life: number }[],
    };

    const spawnWave = (waveNum: number) => {
      const n = 3 + waveNum * 2;
      for (let i = 0; i < n; i++) {
        st.bots.push({
          x: Math.random() < 0.5 ? 60 : w - 60,
          y: 70 + Math.random() * (h - 140),
          hp: 65 + waveNum * 12,
          fireTimer: 0.9 + Math.random() * 1.2,
        });
      }
      st.pickups.push({ x: w * 0.35 + Math.random() * w * 0.3, y: 120 + Math.random() * (h - 240), kind: Math.random() < 0.5 ? 'hp' : 'ammo' });
      zayroSfx.waveStart();
    };

    const startGame = () => {
      st.active = true; st.px = w * 0.5; st.py = h * 0.82; st.hp = 100; st.kills = 0; st.wave = 1;
      st.weapon = 1; st.ammo = { 1: 12, 2: 28, 3: 6 }; st.reloadTimer = 0;
      st.bots = []; st.bullets = []; st.pickups = []; st.floats = [];
      spawnWave(1);
      setPhase('playing');
    };
    startRef.current = startGame;

    const hitRect = (x: number, y: number, r: number, rects: { x: number; y: number; w: number; h: number }[]) =>
      rects.some((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h);

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'Digit1') st.weapon = 1;
      if (e.code === 'Digit2') st.weapon = 2;
      if (e.code === 'Digit3') st.weapon = 3;
      if (e.code === 'KeyR' && st.reloadTimer <= 0 && st.active) {
        st.reloadTimer = 1.05;
        zayroSfx.reload();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    };
    const onMouseDown = () => { mouse.down = true; };
    const onMouseUp = () => { mouse.down = false; };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now(); let lastHud = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const rects = cover();

      ctx.fillStyle = '#0c1118';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(249,115,22,0.08)';
      for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      rects.forEach((b) => {
        ctx.fillStyle = '#1e293b'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
      });

      if (st.active) {
        const dx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
        const dy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
        const len = Math.hypot(dx, dy) || 1;
        const nx = Math.max(22, Math.min(w - 22, st.px + (dx / len) * 240 * dt));
        const ny = Math.max(22, Math.min(h - 22, st.py + (dy / len) * 240 * dt));
        if (!hitRect(nx, st.py, 14, rects)) st.px = nx;
        if (!hitRect(st.px, ny, 14, rects)) st.py = ny;

        if (st.reloadTimer > 0) {
          st.reloadTimer -= dt;
          if (st.reloadTimer <= 0) st.ammo[st.weapon] = WEAPONS[st.weapon].mag;
        }
        st.fireTimer -= dt;
        const wp = WEAPONS[st.weapon];
        if (mouse.down && st.fireTimer <= 0 && st.reloadTimer <= 0) {
          if (st.ammo[st.weapon] > 0) {
            st.ammo[st.weapon] -= 1;
            st.fireTimer = wp.rate;
            const ang = Math.atan2(mouse.y - st.py, mouse.x - st.px);
            for (let p = 0; p < wp.pellets; p++) {
              const a = ang + (Math.random() - 0.5) * wp.spread;
              st.bullets.push({ x: st.px + Math.cos(a) * 16, y: st.py + Math.sin(a) * 16, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, dmg: wp.dmg, fromPlayer: true });
            }
            zayroSfx.laser();
          } else {
            st.reloadTimer = 1.05;
            zayroSfx.reload();
          }
        }

        // Bots
        for (const bot of st.bots) {
          const ang = Math.atan2(st.py - bot.y, st.px - bot.x);
          const dist = Math.hypot(st.px - bot.x, st.py - bot.y);
          if (dist > 140) {
            const bnx = bot.x + Math.cos(ang) * 95 * dt;
            const bny = bot.y + Math.sin(ang) * 95 * dt;
            if (!hitRect(bnx, bot.y, 13, rects)) bot.x = bnx;
            if (!hitRect(bot.x, bny, 13, rects)) bot.y = bny;
          }
          bot.fireTimer -= dt;
          if (bot.fireTimer <= 0) {
            bot.fireTimer = 1.3 + Math.random() * 0.8;
            st.bullets.push({ x: bot.x, y: bot.y, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340, dmg: 10, fromPlayer: false });
          }
        }

        // Bullets
        for (let i = st.bullets.length - 1; i >= 0; i--) {
          const b = st.bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < 0 || b.x > w || b.y < 0 || b.y > h || hitRect(b.x, b.y, 3, rects)) {
            st.bullets.splice(i, 1); continue;
          }
          if (b.fromPlayer) {
            for (let j = st.bots.length - 1; j >= 0; j--) {
              const bot = st.bots[j];
              if (Math.hypot(b.x - bot.x, b.y - bot.y) < 16) {
                bot.hp -= b.dmg;
                st.floats.push({ x: bot.x, y: bot.y - 16, text: `-${b.dmg}`, life: 0.45 });
                st.bullets.splice(i, 1);
                zayroSfx.hit();
                if (bot.hp <= 0) {
                  st.kills += 1;
                  st.bots.splice(j, 1);
                }
                break;
              }
            }
          } else if (Math.hypot(b.x - st.px, b.y - st.py) < 16) {
            st.hp -= b.dmg;
            st.bullets.splice(i, 1);
          }
        }

        // Pickups
        for (let i = st.pickups.length - 1; i >= 0; i--) {
          const p = st.pickups[i];
          if (Math.hypot(p.x - st.px, p.y - st.py) < 24) {
            if (p.kind === 'hp') st.hp = Math.min(100, st.hp + 35);
            else { st.ammo[1] = 12; st.ammo[2] = 28; st.ammo[3] = 6; }
            zayroSfx.powerup();
            st.pickups.splice(i, 1);
          }
        }

        if (st.bots.length === 0) {
          st.wave += 1;
          spawnWave(st.wave);
        }

        if (st.hp <= 0) {
          st.active = false;
          saveZayroHighScore('top-down-tactical', st.kills * 100);
          setPhase('gameover');
        }
        if (now - lastHud > 120) {
          lastHud = now;
          setHud({ hp: Math.max(0, st.hp), ammo: st.ammo[st.weapon], weapon: st.weapon, kills: st.kills, wave: st.wave, reloading: st.reloadTimer > 0 });
        }
      }

      // Draw pickups, bots, player, bullets, floats
      st.pickups.forEach((p) => {
        ctx.fillStyle = p.kind === 'hp' ? '#10b981' : '#f59e0b';
        ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        ctx.fillText(p.kind === 'hp' ? '+' : 'A', p.x, p.y + 4);
      });
      st.bots.forEach((bot) => {
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(bot.x, bot.y, 13, 0, Math.PI * 2); ctx.fill();
      });
      // Player
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(st.px, st.py, 14, 0, Math.PI * 2); ctx.fill();
      const ang = Math.atan2(mouse.y - st.py, mouse.x - st.px);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(st.px, st.py); ctx.lineTo(st.px + Math.cos(ang) * 24, st.py + Math.sin(ang) * 24); ctx.stroke();

      st.bullets.forEach((b) => {
        ctx.fillStyle = b.fromPlayer ? '#fde047' : '#fb7185';
        ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
      });
      for (let i = st.floats.length - 1; i >= 0; i--) {
        const f = st.floats[i]; f.y -= 38 * dt; f.life -= dt;
        if (f.life <= 0) { st.floats.splice(i, 1); continue; }
        ctx.globalAlpha = f.life * 2; ctx.fillStyle = '#fef08a'; ctx.font = 'bold 12px monospace'; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0c1118] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/85 border border-orange-500/40 text-xs font-mono text-white pointer-events-none">
          <span>HP <strong className="text-emerald-300">{hud.hp}</strong></span>
          <span>KILLS <strong className="text-orange-300">{hud.kills}</strong></span>
          <span>WAVE <strong className="text-amber-300">{hud.wave}</strong></span>
          <span>{WEAPONS[hud.weapon].name}: <strong className="text-cyan-300">{hud.reloading ? 'RELOAD' : hud.ammo}</strong></span>
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0c1118]/82 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#131922] border border-orange-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Top-Down Tactical</h2>
            <p className="text-xs text-slate-300">WASD Move · Mouse Aim/Shoot · 1 Pistol, 2 Rifle, 3 Shotgun · R Reload</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm">Deploy Squad</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0c1118]/86 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#131922] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Eliminated</h2>
            <p className="font-mono text-sm text-white">Kills: {hud.kills} · Wave {hud.wave}</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm">Redeploy</button>
          </div>
        </div>
      )}
    </div>
  );
};
