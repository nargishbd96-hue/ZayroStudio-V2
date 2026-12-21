import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface Point {
  x: number;
  y: number;
}

interface FoodItem {
  x: number;
  y: number;
  kind: 'diamond' | 'gold_melon';
}

const GRID_COLS = 24;
const GRID_ROWS = 14;
const CELL_SIZE = 28;
const BEST_SCORE_STORAGE_KEY = 'zayro_diamond_snake_best';

function playSnakeTone(freq: number, duration: number, type: OscillatorType, muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // ignore audio block
  }
}

function isOpposite(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function spawnFood(snake: Point[]): FoodItem {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const freeCells: Point[] = [];
  for (let x = 0; x < GRID_COLS; x++) {
    for (let y = 0; y < GRID_ROWS; y++) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }
  const chosen =
    freeCells[Math.floor(Math.random() * freeCells.length)] ?? { x: 12, y: 7 };
  return {
    x: chosen.x,
    y: chosen.y,
    kind: Math.random() > 0.8 ? 'gold_melon' : 'diamond',
  };
}

export const DiamondSnakeGame: React.FC<{
  onBestScoreChange?: (best: number) => void;
}> = ({ onBestScoreChange }) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [diamondsCollected, setDiamondsCollected] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(BEST_SCORE_STORAGE_KEY) || '0');
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const goldMelonImgRef = useRef<HTMLImageElement | null>(null);

  const simRef = useRef<{
    snake: Point[];
    dir: Direction;
    nextDir: Direction;
    food: FoodItem;
    score: number;
    collected: number;
    stepMs: number;
    lastTick: number;
  }>({
    snake: [
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
    ],
    dir: 'RIGHT',
    nextDir: 'RIGHT',
    food: { x: 16, y: 7, kind: 'diamond' },
    score: 0,
    collected: 0,
    stepMs: 135,
    lastTick: 0,
  });

  useEffect(() => {
    const img = new Image();
    img.src = '/assets/bloxd/glistering_melon_slice.png';
    goldMelonImgRef.current = img;
  }, []);

  const commitBestScore = useCallback(
    (finalScore: number) => {
      setBestScore((prev) => {
        const nextBest = Math.max(prev, finalScore);
        if (nextBest > prev) {
          try {
            localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextBest));
          } catch {
            // ignore storage quota errors
          }
          onBestScoreChange?.(nextBest);
        }
        return nextBest;
      });
    },
    [onBestScoreChange]
  );

  const resetAndStartGame = useCallback(() => {
    const initialSnake: Point[] = [
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
    ];
    simRef.current = {
      snake: initialSnake,
      dir: 'RIGHT',
      nextDir: 'RIGHT',
      food: spawnFood(initialSnake),
      score: 0,
      collected: 0,
      stepMs: 135,
      lastTick: performance.now(),
    };
    setScore(0);
    setDiamondsCollected(0);
    setGameState('PLAYING');
    playSnakeTone(520, 0.09, 'triangle', muted);
  }, [muted]);

  const queueDirection = useCallback(
    (newDir: Direction) => {
      if (gameState !== 'PLAYING') return;
      const s = simRef.current;
      if (!isOpposite(s.dir, newDir)) {
        s.nextDir = newDir;
      }
    },
    [gameState]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          queueDirection('UP');
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          queueDirection('DOWN');
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          queueDirection('LEFT');
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          queueDirection('RIGHT');
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') {
          simRef.current.lastTick = performance.now();
          setGameState('PLAYING');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, queueDirection]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = GRID_COLS * CELL_SIZE;
    const H = GRID_ROWS * CELL_SIZE;
    let rafId = 0;

    const drawBoard = () => {
      const s = simRef.current;
      ctx.fillStyle = '#09111e';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(51, 65, 85, 0.28)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += CELL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= H; gy += CELL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Food
      const fx = s.food.x * CELL_SIZE;
      const fy = s.food.y * CELL_SIZE;
      if (s.food.kind === 'gold_melon') {
        const img = goldMelonImgRef.current;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, fx + 2, fy + 2, CELL_SIZE - 4, CELL_SIZE - 4);
        } else {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(fx + 5, fy + 5, CELL_SIZE - 10, CELL_SIZE - 10);
        }
      } else {
        ctx.save();
        ctx.translate(fx + CELL_SIZE / 2, fy + CELL_SIZE / 2);
        ctx.rotate(Math.PI / 4);
        const gemSize = 14;
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-gemSize / 2, -gemSize / 2, gemSize, gemSize);
        ctx.strokeStyle = '#cffafe';
        ctx.lineWidth = 2;
        ctx.strokeRect(-gemSize / 2, -gemSize / 2, gemSize, gemSize);
        ctx.restore();
      }

      // Snake body
      s.snake.forEach((seg, idx) => {
        const sx = seg.x * CELL_SIZE;
        const sy = seg.y * CELL_SIZE;
        const pad = idx === 0 ? 2 : 3;
        ctx.fillStyle = idx === 0 ? '#22d3ee' : idx % 2 === 0 ? '#0891b2' : '#0e7490';
        ctx.fillRect(sx + pad, sy + pad, CELL_SIZE - pad * 2, CELL_SIZE - pad * 2);
        if (idx === 0) {
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + pad, sy + pad, CELL_SIZE - pad * 2, CELL_SIZE - pad * 2);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx + 9, sy + 9, 4, 4);
          ctx.fillRect(sx + 15, sy + 9, 4, 4);
        }
      });
    };

    const tick = (now: number) => {
      if (gameState === 'PLAYING') {
        const s = simRef.current;
        if (now - s.lastTick >= s.stepMs) {
          s.lastTick = now;
          s.dir = s.nextDir;
          const head = s.snake[0];
          const nextHead: Point = {
            x:
              s.dir === 'LEFT'
                ? head.x - 1
                : s.dir === 'RIGHT'
                  ? head.x + 1
                  : head.x,
            y:
              s.dir === 'UP'
                ? head.y - 1
                : s.dir === 'DOWN'
                  ? head.y + 1
                  : head.y,
          };

          const hitWall =
            nextHead.x < 0 ||
            nextHead.x >= GRID_COLS ||
            nextHead.y < 0 ||
            nextHead.y >= GRID_ROWS;
          const ateFood = nextHead.x === s.food.x && nextHead.y === s.food.y;
          const bodyToCheck = ateFood ? s.snake : s.snake.slice(0, -1);
          const hitSelf = bodyToCheck.some(
            (seg) => seg.x === nextHead.x && seg.y === nextHead.y
          );

          if (hitWall || hitSelf) {
            playSnakeTone(165, 0.25, 'sawtooth', muted);
            commitBestScore(s.score);
            setGameState('GAME_OVER');
          } else {
            const nextSnake = [nextHead, ...s.snake];
            if (!ateFood) {
              nextSnake.pop();
            } else {
              const pts = s.food.kind === 'gold_melon' ? 35 : 10;
              s.score += pts;
              s.collected += 1;
              s.stepMs = Math.max(72, 135 - Math.floor(s.collected * 2.5));
              s.food = spawnFood(nextSnake);
              setScore(s.score);
              setDiamondsCollected(s.collected);
              playSnakeTone(s.food.kind === 'gold_melon' ? 840 : 660, 0.08, 'sine', muted);
            }
            s.snake = nextSnake;
          }
        }
      }

      drawBoard();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, muted, commitBestScore]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400">Score </span>
              <span className="font-mono tabular-nums text-base font-bold text-amber-300">
                {score}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Collected </span>
              <span className="font-mono tabular-nums text-base font-bold text-cyan-300">
                {diamondsCollected}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Best </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-violet-300">
                {Math.max(bestScore, score)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {gameState === 'PLAYING' && (
              <button
                type="button"
                onClick={() => setGameState('PAUSED')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
            )}
            {gameState === 'PAUSED' && (
              <button
                type="button"
                onClick={() => {
                  simRef.current.lastTick = performance.now();
                  setGameState('PLAYING');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Resume
              </button>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-slate-100"
              aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="relative bg-[#09111e] select-none">
          <canvas
            ref={canvasRef}
            width={GRID_COLS * CELL_SIZE}
            height={GRID_ROWS * CELL_SIZE}
            className="w-full h-auto block"
          />

          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-2xl font-bold text-slate-50">Diamond Snake</h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-md">
                  Steer your voxel snake with Arrow Keys, WASD, or the D-pad below. Collect cyan diamonds (+10) and rare golden melons (+35) without hitting walls!
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndStartGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Game
              </button>
            </div>
          )}

          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <h3 className="text-xl font-bold text-slate-50">Game Paused</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    simRef.current.lastTick = performance.now();
                    setGameState('PLAYING');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400"
                >
                  <Play className="w-4 h-4" />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={resetAndStartGame}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm hover:bg-slate-700"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restart
                </button>
              </div>
            </div>
          )}

          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-amber-400">Run Complete</div>
                <h3 className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                  Score: {score}
                </h3>
                <p className="text-xs text-slate-300">
                  Collected {diamondsCollected} items · Personal best: {bestScore}
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndStartGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>Controls: Arrow Keys / WASD / Touch D-pad</span>
          <span className="font-mono">P to pause</span>
        </div>
      </div>

      <div className="xl:col-span-4 space-y-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Diamond Snake Rules
            </h3>
            <span className="text-xs font-mono tabular-nums text-amber-300">
              Best {bestScore}
            </span>
          </div>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <span>Cyan Diamond</span>
              <span className="font-mono tabular-nums font-semibold text-cyan-300">+10 pts</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <span>Glistering Melon</span>
              <span className="font-mono tabular-nums font-semibold text-amber-300">+35 pts</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>Speed Scaling</span>
              <span className="text-slate-400">Faster per pickup</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <div className="text-xs text-slate-400 mb-2 text-center">Touch / Click Controls</div>
            <div className="grid grid-cols-3 gap-2 max-w-[168px] mx-auto">
              <div />
              <button
                type="button"
                onClick={() => queueDirection('UP')}
                aria-label="Move Up"
                className="h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => queueDirection('LEFT')}
                aria-label="Move Left"
                className="h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection('DOWN')}
                aria-label="Move Down"
                className="h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection('RIGHT')}
                aria-label="Move Right"
                className="h-11 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
