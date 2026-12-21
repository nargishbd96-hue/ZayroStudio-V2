import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LeaderboardEntry, RankDefinition, StudioUserPublic } from '../types';
import { useAuth } from '../context/AuthContext';
import { FloatingFaceCamOverlay, useFaceCam } from '../context/FaceCamContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { MelonSlicesGame } from './MelonSlicesGame';

interface GamesSectionProps {
  leaderboard: LeaderboardEntry[];
  melonLeaderboard: LeaderboardEntry[];
  members?: StudioUserPublic[];
  ranks?: RankDefinition[];
  onLeaderboardUpdate: (entries: LeaderboardEntry[]) => void;
  onMelonLeaderboardUpdate: (entries: LeaderboardEntry[]) => void;
}

type GameModeTab = 'base' | 'zayro' | 'melon';
type BloxdServerId = 'normal' | 'crazygames' | 'staging';
type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

const BLOXD_SERVERS: Array<{
  id: BloxdServerId;
  label: string;
  embedUrl: string;
  openUrl: string;
}> = [
  {
    id: 'normal',
    label: 'Normal',
    embedUrl: 'https://bloxd.io',
    openUrl: 'https://bloxd.io',
  },
  {
    id: 'crazygames',
    label: 'CrazyGames',
    embedUrl: 'https://www.crazygames.com/embed/bloxdhop-io',
    openUrl: 'https://www.crazygames.com/game/bloxdhop-io',
  },
  {
    id: 'staging',
    label: 'Staging',
    embedUrl: 'https://staging.bloxd.io',
    openUrl: 'https://staging.bloxd.io',
  },
];

interface Obstacle {
  x: number;
  width: number;
  height: number;
  kind: 'obsidian' | 'spike';
}

interface Diamond {
  x: number;
  y: number;
  size: number;
  collected: boolean;
}

function playTone(freq: number, duration: number, type: OscillatorType, muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // ignore audio block
  }
}

export const GamesSection: React.FC<GamesSectionProps> = ({
  leaderboard,
  melonLeaderboard,
  members,
  ranks,
  onLeaderboardUpdate,
  onMelonLeaderboardUpdate,
}) => {
  const { studioUser, authFetch, recordMiniGameScore } = useAuth();
  const { faceCamOn, camLoading, toggleFaceCam, setInlineHostActive } = useFaceCam();
  const [activeTab, setActiveTab] = useState<GameModeTab>('zayro');
  const [bloxdServer, setBloxdServer] = useState<BloxdServerId>('normal');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const frameContainerRef = useRef<HTMLDivElement | null>(null);
  const frameViewportRef = useRef<HTMLDivElement | null>(null);
  const activeBloxdServer = BLOXD_SERVERS.find((s) => s.id === bloxdServer) ?? BLOXD_SERVERS[0];

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [diamonds, setDiamonds] = useState(0);
  const [muted, setMuted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simRef = useRef({
    playerY: 220,
    playerVy: 0,
    jumpsRemaining: 2,
    speed: 5.2,
    distance: 0,
    diamonds: 0,
    obstacles: [] as Obstacle[],
    gems: [] as Diamond[],
    spawnTimer: 0,
    gemTimer: 0,
    groundScroll: 0,
  });

  const handleToggleFullscreen = async () => {
    const el = frameContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showInlineFullscreenCam =
    activeTab === 'base' &&
    isFullscreen &&
    typeof document !== 'undefined' &&
    document.fullscreenElement === frameContainerRef.current;

  useEffect(() => {
    setInlineHostActive(showInlineFullscreenCam);
    return () => setInlineHostActive(false);
  }, [showInlineFullscreenCam, setInlineHostActive]);

  const submitScoreToServer = useCallback(
    async (finalScore: number, finalDiamonds: number) => {
      if (!studioUser) return;
      try {
        const res = await authFetch('/api/leaderboard', {
          method: 'POST',
          body: JSON.stringify({
            score: finalScore,
            diamonds: finalDiamonds,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as LeaderboardEntry[];
          onLeaderboardUpdate(updated);
        }
      } catch {
        // ignore offline submit
      }
      await recordMiniGameScore(finalScore);
    },
    [studioUser, authFetch, onLeaderboardUpdate, recordMiniGameScore]
  );

  const resetAndStartGame = useCallback(() => {
    simRef.current = {
      playerY: 220,
      playerVy: 0,
      jumpsRemaining: 2,
      speed: 5.4,
      distance: 0,
      diamonds: 0,
      obstacles: [],
      gems: [],
      spawnTimer: 40,
      gemTimer: 25,
      groundScroll: 0,
    };
    setScore(0);
    setDiamonds(0);
    setGameState('PLAYING');
    playTone(520, 0.1, 'square', muted);
  }, [muted]);

  const triggerJump = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const s = simRef.current;
    if (s.jumpsRemaining > 0) {
      s.playerVy = s.jumpsRemaining === 2 ? -11.5 : -10.2;
      s.jumpsRemaining -= 1;
      playTone(s.jumpsRemaining === 1 ? 440 : 660, 0.08, 'triangle', muted);
    }
  }, [gameState, muted]);

  useEffect(() => {
    if (activeTab !== 'zayro') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          triggerJump();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, gameState, triggerJump]);

  useEffect(() => {
    if (activeTab !== 'zayro') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 320;
    const GROUND_Y = 260;
    const PLAYER_X = 92;
    const PLAYER_SIZE = 32;

    let rafId = 0;
    let lastTime = performance.now();

    const drawScene = () => {
      const s = simRef.current;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0b1120');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 97 - s.groundScroll * 0.25) % W + W) % W;
        const sy = 26 + ((i * 37) % 140);
        ctx.fillRect(sx, sy, 3, 3);
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, GROUND_Y, W, 4);

      const tileW = 40;
      const offset = s.groundScroll % tileW;
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
      ctx.lineWidth = 1;
      for (let gx = -offset; gx < W; gx += tileW) {
        ctx.strokeRect(gx, GROUND_Y + 4, tileW, H - GROUND_Y - 4);
      }

      for (const gem of s.gems) {
        if (gem.collected) continue;
        ctx.save();
        ctx.translate(gem.x + gem.size / 2, gem.y + gem.size / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-gem.size / 2, -gem.size / 2, gem.size, gem.size);
        ctx.strokeStyle = '#cffafe';
        ctx.lineWidth = 2;
        ctx.strokeRect(-gem.size / 2, -gem.size / 2, gem.size, gem.size);
        ctx.restore();
      }

      for (const obs of s.obstacles) {
        const oy = GROUND_Y - obs.height;
        if (obs.kind === 'obsidian') {
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(obs.x, oy, obs.width, obs.height);
          ctx.strokeStyle = '#8b5cf6';
          ctx.lineWidth = 2;
          ctx.strokeRect(obs.x, oy, obs.width, obs.height);
        } else {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(obs.x, GROUND_Y);
          ctx.lineTo(obs.x + obs.width / 2, oy);
          ctx.lineTo(obs.x + obs.width, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
      }

      const py = s.playerY;
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(PLAYER_X, py, PLAYER_SIZE, PLAYER_SIZE);
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(PLAYER_X, py, PLAYER_SIZE, PLAYER_SIZE);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(PLAYER_X + 16, py + 8, 12, 7);
    };

    const tick = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.67);
      lastTime = now;

      if (gameState === 'PLAYING') {
        const s = simRef.current;
        s.speed = Math.min(11.5, 5.4 + s.distance / 1800);
        s.groundScroll += s.speed * dt;
        s.distance += s.speed * dt * 0.45;

        s.playerVy += 0.62 * dt;
        s.playerY += s.playerVy * dt;
        if (s.playerY >= GROUND_Y - PLAYER_SIZE) {
          s.playerY = GROUND_Y - PLAYER_SIZE;
          s.playerVy = 0;
          s.jumpsRemaining = 2;
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const isTall = Math.random() > 0.55;
          s.obstacles.push({
            x: W + 20,
            width: isTall ? 32 : 28,
            height: isTall ? 52 : 34,
            kind: Math.random() > 0.4 ? 'obsidian' : 'spike',
          });
          s.spawnTimer = 46 + Math.random() * 44 - Math.min(18, s.speed * 1.4);
        }

        s.gemTimer -= dt;
        if (s.gemTimer <= 0) {
          s.gems.push({
            x: W + 20,
            y: GROUND_Y - (56 + Math.random() * 95),
            size: 16,
            collected: false,
          });
          s.gemTimer = 38 + Math.random() * 45;
        }

        let hit = false;
        for (const obs of s.obstacles) {
          obs.x -= s.speed * dt;
          const oy = GROUND_Y - obs.height;
          const pad = 5;
          if (
            PLAYER_X + PLAYER_SIZE - pad > obs.x + pad &&
            PLAYER_X + pad < obs.x + obs.width - pad &&
            s.playerY + PLAYER_SIZE - pad > oy + pad
          ) {
            hit = true;
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.width > -20);

        for (const gem of s.gems) {
          gem.x -= s.speed * dt;
          if (
            !gem.collected &&
            PLAYER_X + PLAYER_SIZE > gem.x &&
            PLAYER_X < gem.x + gem.size &&
            s.playerY + PLAYER_SIZE > gem.y &&
            s.playerY < gem.y + gem.size
          ) {
            gem.collected = true;
            s.diamonds += 1;
            setDiamonds(s.diamonds);
            playTone(880, 0.09, 'sine', muted);
          }
        }
        s.gems = s.gems.filter((g) => !g.collected && g.x > -30);

        const totalScore = Math.floor(s.distance) + s.diamonds * 25;
        setScore(totalScore);

        if (hit) {
          playTone(170, 0.25, 'sawtooth', muted);
          setGameState('GAME_OVER');
          void submitScoreToServer(totalScore, s.diamonds);
        }
      }

      drawScene();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, gameState, muted, submitScoreToServer]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Games Hub</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Play official Bloxd.io or compete for the top score in Zayro’s Voxel Dash
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('zayro')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'zayro'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Zayro’s Game
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('melon')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'melon'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Melon Slices
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('base')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'base'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Base Game (Bloxd.io)
          </button>
        </div>
      </div>

      {activeTab === 'melon' ? (
        <MelonSlicesGame
          leaderboard={melonLeaderboard}
          members={members}
          ranks={ranks}
          onLeaderboardUpdate={onMelonLeaderboardUpdate}
        />
      ) : activeTab === 'base' ? (
        <div
          ref={frameContainerRef}
          className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col"
        >
          <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Gamepad2 className="w-4 h-4 text-cyan-400" />
                <span>Bloxd.io Live Frame</span>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
                {BLOXD_SERVERS.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setBloxdServer(srv.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      bloxdServer === srv.id
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {srv.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleFaceCam}
                disabled={camLoading}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  faceCamOn
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {faceCamOn ? (
                  <>
                    <Video className="w-3.5 h-3.5" />
                    FaceCam On
                  </>
                ) : (
                  <>
                    <VideoOff className="w-3.5 h-3.5" />
                    {camLoading ? 'Starting Cam...' : 'FaceCam'}
                  </>
                )}
              </button>
              <a
                href={activeBloxdServer.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open {activeBloxdServer.label}
              </a>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    Exit Fullscreen
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    Fullscreen
                  </>
                )}
              </button>
            </div>
          </div>

          <div
            ref={frameViewportRef}
            className={`relative bg-slate-950 overflow-hidden ${isFullscreen ? 'flex-1 h-screen' : 'h-[560px]'}`}
          >
            <iframe
              key={activeBloxdServer.id}
              src={activeBloxdServer.embedUrl}
              title={`Bloxd.io - ${activeBloxdServer.label}`}
              className="w-full h-full border-0"
              allow="fullscreen; gamepad; pointer-lock; autoplay"
            />

            {showInlineFullscreenCam && <FloatingFaceCamOverlay boundsRef={frameViewportRef} />}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-400">Score </span>
                  <span className="font-mono tabular-nums text-base font-bold text-cyan-300">
                    {score}
                  </span>
                </div>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <div>
                  <span className="text-slate-400">Diamonds </span>
                  <span className="font-mono tabular-nums text-base font-bold text-amber-400">
                    {diamonds}
                  </span>
                </div>
                {studioUser && (
                  <>
                    <span aria-hidden="true" className="text-slate-700">·</span>
                    <div>
                      <span className="text-slate-400">Best </span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-violet-300">
                        {Math.max(studioUser.bestMiniGameScore, score)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {gameState === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setGameState('PAUSED')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                )}
                {gameState === 'PAUSED' && (
                  <button
                    type="button"
                    onClick={() => setGameState('PLAYING')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400"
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

            <div className="relative bg-[#0b1120] select-none">
              <canvas
                ref={canvasRef}
                width={720}
                height={320}
                onPointerDown={triggerJump}
                className="w-full h-auto block cursor-pointer touch-none"
              />

              {gameState === 'TITLE_MENU' && (
                <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="text-2xl font-bold text-slate-50">Voxel Dash</h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-md">
                      Press Space, Up Arrow, or Tap to jump and double-jump over obsidian blocks. Score 500+ to unlock the Voxel Dash Pro trophy!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetAndStartGame}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors"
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
                      onClick={() => setGameState('PLAYING')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400"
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
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-amber-400">Run Complete</div>
                    <h3 className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                      Score: {score}
                    </h3>
                    <p className="text-xs text-slate-300">
                      Collected {diamonds} cyan diamonds · Leaderboard updated
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetAndStartGame}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Again
                  </button>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Controls: Space / Arrow Up / Click or Tap (Double-jump enabled)</span>
              <span className="font-mono">P to pause</span>
            </div>
          </div>

          <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                Voxel Dash Leaderboard
              </h3>
              <span className="text-xs text-slate-400">Top Players</span>
            </div>

            <div className="divide-y divide-slate-800/80">
              {leaderboard.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No scores yet. Play a round to claim #1!
                </div>
              ) : (
                leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 text-xs font-mono tabular-nums font-bold shrink-0 ${
                          idx === 0
                            ? 'text-amber-400'
                            : idx === 1
                              ? 'text-slate-300'
                              : idx === 2
                                ? 'text-amber-600'
                                : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                          <span className="truncate">@{entry.username}</span>
                          <AdminBadgeIcon
                            username={entry.username}
                            member={members?.find((m) => m.id === entry.uid)}
                            ranks={ranks}
                          />
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {entry.diamonds} diamonds
                        </div>
                      </div>
                    </div>

                    <div className="text-sm font-bold font-mono tabular-nums text-cyan-300 shrink-0">
                      {entry.score}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
