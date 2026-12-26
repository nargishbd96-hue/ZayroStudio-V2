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
import { OfflineLudoGame } from './OfflineLudoGame';
import { OfflineCarromGame } from './OfflineCarromGame';
import { OfflineChessGame } from './OfflineChessGame';
import { OfflineLaserAimGame } from './OfflineLaserAimGame';
import { OfflinePartyDuelGame } from './OfflinePartyDuelGame';

const CATEGORIES: ('All' | ZayroGameCategory)[] = ['All', 'Board', 'Aim', 'Strategy', 'Action', '3D', 'Rhythm', '.io'];

const GameThumbCanvas: React.FC<{ game: ZayroGameMeta }> = ({ game }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawGameThumbnail(ref.current, game);
  }, [game]);
  return (
    <canvas
      ref={ref}
      width={640}
      height={360}
      className="w-full aspect-video object-cover block transition-transform duration-300 ease-out group-hover:scale-[1.045]"
    />
  );
};

function renderGameById(id: ZayroGameId, keyNonce: number): React.ReactNode {
  switch (id) {
    case 'ludo-king': return <OfflineLudoGame key={keyNonce} />;
    case 'carrom-board': return <OfflineCarromGame key={keyNonce} />;
    case 'chess-pro': return <OfflineChessGame key={keyNonce} />;
    case 'laser-aim': return <OfflineLaserAimGame key={keyNonce} />;
    case 'party-duel-4p': return <OfflinePartyDuelGame key={keyNonce} />;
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
    <div className="space-y-4">
      {/* Crisp Portal Header & Mobile-Scrollable Filter Bar */}
      <div className="rounded-2xl bg-[#070d16]/95 border border-cyan-500/25 p-3.5 sm:p-4 space-y-3 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-emerald-400 to-purple-500 flex items-center justify-center shadow-lg shrink-0">
              <Gamepad2 className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-tight truncate">
                Zayro Games Hub
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {ZAYRO_GAMES.length} HD offline &amp; pass-and-play games · Touch &amp; PC ready
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-cyan-400/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-950/90 border border-slate-700/80 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Horizontal Thumb-Scrollable Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`tap-smooth px-3.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950 font-bold'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* High-Resolution Responsive Game Cards Grid */}
      {filteredGames.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#09111c] border border-slate-800 text-sm text-slate-400">
          No games matched "{query}".
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {filteredGames.map((game) => {
            const best = getZayroHighScore(game.id);
            return (
              <div
                key={game.id}
                onClick={() => {
                  setRestartNonce((n) => n + 1);
                  setActiveGame(game);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setRestartNonce((n) => n + 1);
                    setActiveGame(game);
                  }
                }}
                className="group tap-smooth cursor-pointer rounded-2xl bg-[#09111c] border border-slate-800/90 hover:border-cyan-400/65 overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 shadow-xl"
              >
                <div>
                  <div className="relative overflow-hidden border-b border-white/[0.06] bg-[#040912]">
                    <GameThumbCanvas game={game} />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#09111c] via-[#09111c]/45 to-transparent" />
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold uppercase tracking-wider text-slate-100 drop-shadow">
                        {game.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold drop-shadow">
                        <Star className="w-3 h-3 fill-amber-300" />
                        {game.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <div className="px-3.5 pt-3 pb-2 space-y-1">
                    <h3 className="font-display text-sm font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                      {game.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 pt-2 flex items-center justify-between gap-2 border-t border-white/[0.06]">
                  <span className="text-[10px] font-mono text-slate-400 truncate">
                    {best > 0 ? `Best: ${best}` : game.subtitle}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 whitespace-nowrap shrink-0 shadow-md"
                    style={{ backgroundColor: game.accent }}
                  >
                    <Play className="w-3 h-3 fill-slate-950" />
                    <span>Play</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Theater-Mode Game Player Modal (Strictly Bounded in 100dvh) */}
      {activeGame && (
        <div
          ref={theaterRef}
          className="fixed inset-0 z-[90] h-full w-full bg-[#03060c] flex flex-col safe-pt safe-pb overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={activeGame.title}
        >
          {/* Player Top Bar */}
          <div className="h-12 sm:h-14 shrink-0 px-2.5 sm:px-4 bg-[#08101a] border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  try { if (document.fullscreenElement) void document.exitFullscreen(); } catch { /* ignore */ }
                  try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch { /* ignore */ }
                  setActiveGame(null);
                }}
                className="tap-smooth inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap min-h-[36px]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Back to Hub</span>
              </button>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white truncate">{activeGame.title}</div>
                <div className="hidden sm:block text-[10px] text-slate-400 truncate">{activeGame.controls}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                className="tap-smooth inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap min-h-[36px]"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRestartNonce((n) => n + 1)}
                className="tap-smooth inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 whitespace-nowrap min-h-[36px]"
                aria-label="Restart game"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="tap-smooth inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold whitespace-nowrap min-h-[36px]"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          {/* Live Game Stage */}
          <div className="flex-1 min-h-0 relative bg-[#03060c] overflow-hidden">
            {renderGameById(activeGame.id, restartNonce)}
          </div>
        </div>
      )}
    </div>
  );
};
