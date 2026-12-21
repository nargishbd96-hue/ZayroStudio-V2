import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Search,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ZAYRO_GAMES,
  ZayroGameCategory,
  ZayroGameId,
  ZayroGameMeta,
  drawGameThumbnail,
  getZayroHighScore,
} from './zayroGamesMeta';
import { isZayroAudioMuted, setZayroAudioMuted } from './zayroAudio';
import { ProReflexAimTrainer } from './ProReflexAimTrainer';
import { NeonCubeDashGame } from './NeonCubeDashGame';
import { GalacticDefenderGame } from './GalacticDefenderGame';
import { SkyblockObbyGame } from './SkyblockObbyGame';
import { TopDownTacticalGame } from './TopDownTacticalGame';
import { CyberRunner3DGame } from './CyberRunner3DGame';
import { NeonCellIoGame } from './NeonCellIoGame';
import { TurboClimbGame } from './TurboClimbGame';
import { CyberBrickGame } from './CyberBrickGame';
import { BladeSlicerGame } from './BladeSlicerGame';
import { NeonGridDefenseGame } from './NeonGridDefenseGame';
import { NeonBeatTilesGame } from './NeonBeatTilesGame';

const CATEGORIES: ('All' | ZayroGameCategory)[] = ['All', 'Action', '3D', 'Rhythm', 'Strategy', '.io'];

const GameThumbCanvas: React.FC<{ game: ZayroGameMeta }> = ({ game }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawGameThumbnail(ref.current, game);
  }, [game]);
  return (
    <canvas
      ref={ref}
      width={320}
      height={180}
      className="w-full aspect-video object-cover block"
    />
  );
};

function renderGameById(id: ZayroGameId, keyNonce: number): React.ReactNode {
  switch (id) {
    case 'pro-reflex': return <ProReflexAimTrainer key={keyNonce} />;
    case 'neon-cube-dash': return <NeonCubeDashGame key={keyNonce} />;
    case 'galactic-defender': return <GalacticDefenderGame key={keyNonce} />;
    case 'skyblock-obby': return <SkyblockObbyGame key={keyNonce} />;
    case 'top-down-tactical': return <TopDownTacticalGame key={keyNonce} />;
    case 'cyber-runner-3d': return <CyberRunner3DGame key={keyNonce} />;
    case 'neon-cell-io': return <NeonCellIoGame key={keyNonce} />;
    case 'turbo-climb': return <TurboClimbGame key={keyNonce} />;
    case 'cyber-brick': return <CyberBrickGame key={keyNonce} />;
    case 'blade-slicer': return <BladeSlicerGame key={keyNonce} />;
    case 'neon-grid-defense': return <NeonGridDefenseGame key={keyNonce} />;
    case 'neon-beat-tiles': return <NeonBeatTilesGame key={keyNonce} />;
  }
}

export const ZayroGamesPortal: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ZayroGameCategory>('All');
  const [activeGame, setActiveGame] = useState<ZayroGameMeta | null>(null);
  const [restartNonce, setRestartNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(() => isZayroAudioMuted());
  const theaterRef = useRef<HTMLDivElement | null>(null);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ZAYRO_GAMES.filter((g) => {
      if (category !== 'All' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (theaterRef.current?.requestFullscreen) {
        await theaterRef.current.requestFullscreen();
      }
    } catch {
      // ignore fullscreen denial in embedded iframe
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setZayroAudioMuted(next);
  };

  return (
    <div className="space-y-5">
      {/* Sticky Portal Top Navbar */}
      <div className="sticky top-0 z-10 rounded-2xl bg-[#070d16]/95 backdrop-blur-md border border-cyan-500/25 p-4 space-y-3 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-emerald-400 to-purple-500 flex items-center justify-center shadow-lg shrink-0">
              <Gamepad2 className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                Games Made by Zayro
              </h2>
              <p className="text-xs text-slate-400 truncate">
                12 playable original browser games · Instant launch, Web Audio SFX &amp; local high scores
              </p>
            </div>
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive 12-Game Grid */}
      {filteredGames.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#09111c] border border-slate-800 text-sm text-slate-400">
          No games matched "{query}".
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredGames.map((game) => {
            const best = getZayroHighScore(game.id);
            return (
              <div
                key={game.id}
                className="group rounded-2xl bg-[#0a121d] border border-slate-800 hover:border-cyan-400/60 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 shadow-lg"
              >
                <div>
                  <div className="relative overflow-hidden border-b border-slate-800">
                    <GameThumbCanvas game={game} />
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/85 border border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-100">
                      {game.category}
                    </div>
                    <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/85 border border-slate-700 text-[10px] font-mono text-amber-300">
                      <Star className="w-2.5 h-2.5 fill-amber-300" />
                      {game.rating.toFixed(1)}
                    </div>
                  </div>

                  <div className="p-3.5 space-y-1.5">
                    <h3 className="font-display text-sm font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                      {game.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 pt-2 flex items-center justify-between gap-2 border-t border-slate-800/70">
                  <span className="text-[10px] font-mono text-slate-400 truncate">
                    {best > 0 ? `Best: ${best}` : game.subtitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRestartNonce((n) => n + 1);
                      setActiveGame(game);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 transition-transform active:scale-95 whitespace-nowrap shrink-0"
                    style={{ backgroundColor: game.accent }}
                  >
                    <Play className="w-3 h-3 fill-slate-950" />
                    <span>Play Now</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Theater-Mode Game Player Modal */}
      {activeGame && (
        <div
          ref={theaterRef}
          className="fixed inset-0 z-50 bg-[#03060c] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={activeGame.title}
        >
          {/* Player Top Bar */}
          <div className="h-14 shrink-0 px-4 bg-[#08101a] border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  try { if (document.fullscreenElement) void document.exitFullscreen(); } catch { /* ignore */ }
                  try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch { /* ignore */ }
                  setActiveGame(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Hub</span>
              </button>
              <div className="min-w-0 hidden sm:block">
                <div className="text-sm font-bold text-white truncate">{activeGame.title}</div>
                <div className="text-[10px] text-slate-400 truncate">{activeGame.controls}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRestartNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold whitespace-nowrap"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          {/* Live Game Stage */}
          <div className="flex-1 min-h-0 relative bg-[#03060c]">
            {renderGameById(activeGame.id, restartNonce)}
          </div>
        </div>
      )}
    </div>
  );
};
