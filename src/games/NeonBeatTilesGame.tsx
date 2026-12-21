import React, { useEffect, useRef, useState } from 'react';
import { zayroSfx } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

interface Tile { lane: number; y: number; h: number; note: number; hit: boolean; }
const MELODY = [261.6, 293.7, 329.6, 392.0, 440.0, 392.0, 329.6, 293.7, 261.6, 329.6, 392.0, 523.3, 440.0, 392.0, 329.6, 293.7];
const KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
const KEY_LABELS = ['D', 'F', 'J', 'K'];
const LANE_COLORS = ['#c084fc', '#22d3ee', '#ec4899', '#38bdf8'];

export const NeonBeatTilesGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ score: 0, mult: 1, streak: 0, best: 0 });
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
      active: false, score: 0, streak: 0, mult: 1, speed: 270,
      spawnCd: 0, noteIdx: 0,
      tiles: [] as Tile[],
      flash: [0, 0, 0, 0],
      feedback: { text: '', life: 0 },
    };

    const startGame = () => {
      st.active = true; st.score = 0; st.streak = 0; st.mult = 1; st.speed = 270;
      st.spawnCd = 0.1; st.noteIdx = 0; st.tiles = []; st.flash = [0, 0, 0, 0];
      setPhase('playing');
      setHud({ score: 0, mult: 1, streak: 0, best: getZayroHighScore('neon-beat-tiles') });
    };
    startRef.current = startGame;

    const triggerLane = (lane: number) => {
      if (!st.active) return;
      st.flash[lane] = 0.2;
      const hitZoneY = h - 78;
      const candidate = st.tiles.find((t) => !t.hit && t.lane === lane && t.y + t.h >= hitZoneY - 48 && t.y <= hitZoneY + 56);
      if (candidate) {
        candidate.hit = true;
        st.streak += 1;
        st.mult = st.streak >= 20 ? 4 : st.streak >= 10 ? 2 : 1;
        const delta = Math.abs(candidate.y + candidate.h - hitZoneY);
        const perfect = delta < 28;
        st.score += (perfect ? 20 : 10) * st.mult;
        st.feedback = { text: perfect ? 'PERFECT!' : 'GREAT!', life: 0.45 };
        zayroSfx.piano(candidate.note);
      } else {
        st.active = false;
        saveZayroHighScore('neon-beat-tiles', st.score);
        setPhase('gameover');
        zayroSfx.crash();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const idx = KEYS.indexOf(e.code);
      if (idx >= 0 && !e.repeat) triggerLane(idx);
    };
    const onMouseDown = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const trackW = Math.min(440, w);
      const left = (w - trackW) / 2;
      if (x >= left && x <= left + trackW) {
        const lane = Math.min(3, Math.max(0, Math.floor(((x - left) / trackW) * 4)));
        triggerLane(lane);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', resize);

    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      ctx.fillStyle = '#070512'; ctx.fillRect(0, 0, w, h);
      const trackW = Math.min(440, w);
      const left = (w - trackW) / 2;
      const lw = trackW / 4;
      const hitY = h - 78;

      // Track backdrop
      ctx.fillStyle = 'rgba(20,16,38,0.92)'; ctx.fillRect(left, 0, trackW, h);
      for (let i = 0; i < 4; i++) {
        if (st.flash[i] > 0) {
          st.flash[i] = Math.max(0, st.flash[i] - dt);
          ctx.fillStyle = `${LANE_COLORS[i]}33`;
          ctx.fillRect(left + i * lw, 0, lw, h);
        }
        ctx.strokeStyle = 'rgba(192,132,252,0.25)';
        ctx.beginPath(); ctx.moveTo(left + i * lw, 0); ctx.lineTo(left + i * lw, h); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        ctx.fillText(KEY_LABELS[i], left + i * lw + lw / 2, h - 24);
      }
      ctx.strokeStyle = 'rgba(192,132,252,0.25)';
      ctx.beginPath(); ctx.moveTo(left + trackW, 0); ctx.lineTo(left + trackW, h); ctx.stroke();

      // Hit line
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(left, hitY); ctx.lineTo(left + trackW, hitY); ctx.stroke();

      if (st.active) {
        st.speed = Math.min(540, st.speed + dt * 5.2);
        st.spawnCd -= dt;
        if (st.spawnCd <= 0) {
          const lane = Math.floor(Math.random() * 4);
          const isHold = Math.random() < 0.25;
          st.tiles.push({ lane, y: -110, h: isHold ? 130 : 76, note: MELODY[st.noteIdx % MELODY.length], hit: false });
          st.noteIdx += 1;
          st.spawnCd = Math.max(0.28, 128 / st.speed);
        }

        for (let i = st.tiles.length - 1; i >= 0; i--) {
          const t = st.tiles[i];
          t.y += st.speed * dt;
          if (!t.hit && t.y > h) {
            st.active = false;
            saveZayroHighScore('neon-beat-tiles', st.score);
            setPhase('gameover');
            zayroSfx.crash();
          }
          if (t.y > h + 160) st.tiles.splice(i, 1);
        }
        setHud({ score: st.score, mult: st.mult, streak: st.streak, best: getZayroHighScore('neon-beat-tiles') });
      }

      st.tiles.forEach((t) => {
        if (t.hit) return;
        ctx.fillStyle = LANE_COLORS[t.lane];
        ctx.fillRect(left + t.lane * lw + 6, t.y, lw - 12, t.h);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(left + t.lane * lw + 6, t.y, lw - 12, t.h);
      });

      if (st.feedback.life > 0) {
        st.feedback.life -= dt;
        ctx.fillStyle = st.feedback.text === 'PERFECT!' ? '#22d3ee' : '#facc15';
        ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(st.feedback.text, w / 2, hitY - 40);
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#070512] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer" />
      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/85 border border-purple-500/40 text-xs font-mono text-white pointer-events-none">
          <span>SCORE <strong className="text-purple-300">{hud.score}</strong></span>
          <span>MULT <strong className="text-cyan-300">{hud.mult}x</strong></span>
          <span>STREAK <strong className="text-amber-300">{hud.streak}</strong></span>
        </div>
      )}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070512]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#120d26] border border-purple-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Neon Beat Tiles</h2>
            <p className="text-xs text-slate-300">Press D / F / J / K or click/tap lanes as tiles hit the cyan line to play synthesized melodies!</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-3 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm">Start Track</button>
          </div>
        </div>
      )}
      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070512]/85 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#120d26] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Missed Beat!</h2>
            <p className="font-mono text-sm text-white">Score: {hud.score} · Best: {hud.best}</p>
            <button type="button" onClick={() => startRef.current()} className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm">Retry Track</button>
          </div>
        </div>
      )}
    </div>
  );
};
