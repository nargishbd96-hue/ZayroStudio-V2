import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Globe,
  Maximize2,
  Minimize2,
  Play,
  Radio,
  RotateCcw,
  Search,
  Sparkles,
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
import { recordGameLaunch } from '../lib/studioAnalytics';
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

type PortalFilter = 'All' | 'Online MP' | ZayroGameCategory;
const CATEGORIES: PortalFilter[] = ['All', 'Online MP', 'Board', 'Aim', 'Strategy', 'Action', '3D', 'Rhythm', '.io'];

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
      className="w-full aspect-video object-cover block transition-transform duration-500 ease-out group-hover:scale-[1.06]"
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

export interface ZayroGamesPortalProps {
  requestedGame?: { gameId: ZayroGameId; nonce: number } | null;
}

export const ZayroGamesPortal: React.FC<ZayroGamesPortalProps> = ({ requestedGame }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PortalFilter>('All');
  const [activeGame, setActiveGame] = useState<ZayroGameMeta | null>(null);
  const [restartNonce, setRestartNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(() => isZayroAudioMuted());
  const theaterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!requestedGame) return;
    const match = ZAYRO_GAMES.find((g) => g.id === requestedGame.gameId);
    if (match) {
      recordGameLaunch(match.title);
      setRestartNonce((n) => n + 1);
      setActiveGame(match);
    }
  }, [requestedGame]);

  const onlineMpCount = useMemo(
    () => ZAYRO_GAMES.filter((g) => g.supportsOnlineMp).length,
    []
  );

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ZAYRO_GAMES.filter((g) => {
      if (category === 'Online MP') {
        if (!g.supportsOnlineMp) return false;
      } else if (category !== 'All' && g.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        (g.supportsOnlineMp && 'online multiplayer p2p room'.includes(q))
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
      {/* Aurora Neon Hero Header & Mobile-Scrollable Filter Bar */}
      <div className="relative overflow-hidden rounded-2xl bg-[#070f1b]/95 border border-cyan-400/30 p-3.5 sm:p-5 space-y-3.5 shadow-[0_12px_48px_rgba(0,229,255,0.09)]">
        {/* Layered ambient aurora backdrop */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_10%,rgba(6,182,212,0.22),transparent_48%),radial-gradient(ellipse_at_88%_0%,rgba(168,85,247,0.22),transparent_46%),radial-gradient(ellipse_at_55%_100%,rgba(16,185,129,0.16),transparent_52%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.18] bg-[linear-gradient(to_right,rgba(34,211,238,0.2)_1px,transparent_1px),linear-gradient(to_bottom,rgba(34,211,238,0.2)_1px,transparent_1px)] bg-[size:28px_28px]" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-cyan-400 via-emerald-400 to-fuchsia-500 flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.4)] shrink-0 ring-1 ring-white/25">
              <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-tight truncate">
                  Zayro Games Hub
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-[10px] font-mono font-bold text-emerald-300 shrink-0">
                  <Sparkles className="w-3 h-3" />
                  {onlineMpCount} LIVE ONLINE MP
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300/85 truncate mt-0.5">
                {ZAYRO_GAMES.length} HD Games · Room-Code P2P Multiplayer &amp; 60 FPS Offline · PC &amp; Mobile
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-cyan-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games or Online MP..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-950/85 border border-cyan-500/25 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_16px_rgba(34,211,238,0.2)] transition-all"
            />
          </div>
        </div>

        {/* Horizontal Thumb-Scrollable Category Tabs */}
        <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            const isOnlineTab = cat === 'Online MP';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`tap-smooth inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                  active
                    ? isOnlineTab
                      ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 border-emerald-200 text-slate-950 font-bold shadow-[0_0_18px_rgba(16,185,129,0.4)]'
                      : 'bg-cyan-400 border-cyan-300 text-slate-950 font-bold shadow-[0_0_14px_rgba(34,211,238,0.35)]'
                    : isOnlineTab
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:border-emerald-400'
                      : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {isOnlineTab && <Globe className="w-3.5 h-3.5" />}
                <span>{cat}</span>
                {isOnlineTab && (
                  <span className={`font-mono text-[10px] ${active ? 'text-slate-900' : 'text-emerald-200'}`}>
                    {onlineMpCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* High-Resolution Responsive Game Cards Grid */}
      {filteredGames.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#09111c]/90 border border-slate-800 text-sm text-slate-400">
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
                  recordGameLaunch(game.title);
                  setRestartNonce((n) => n + 1);
                  setActiveGame(game);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    recordGameLaunch(game.title);
                    setRestartNonce((n) => n + 1);
                    setActiveGame(game);
                  }
                }}
                className="group tap-smooth cursor-pointer rounded-2xl bg-gradient-to-b from-[#0b1524] to-[#08101b] border border-slate-800/90 hover:border-cyan-400/75 overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)] hover:shadow-[0_16px_38px_rgba(6,182,212,0.18)]"
              >
                <div>
                  <div className="relative overflow-hidden border-b border-white/[0.08] bg-[#040912]">
                    <GameThumbCanvas game={game} />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0b1524] via-[#0b1524]/50 to-transparent" />
                    <div
                      className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      style={{ boxShadow: `inset 0 0 38px ${game.accent}44` }}
                    />

                    {/* Crisp Online Multiplayer Live Badge */}
                    {game.supportsOnlineMp && (
                      <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/85 border border-emerald-400/65 text-[9px] font-mono font-extrabold text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.4)] backdrop-blur-sm">
                        <Radio className="w-2.5 h-2.5 animate-pulse" />
                        <span>{game.playerBadge || 'ONLINE MP'}</span>
                      </div>
                    )}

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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 whitespace-nowrap shrink-0 shadow-lg transition-transform group-hover:scale-105"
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
          className="fixed inset-0 z-[90] h-full w-full bg-[radial-gradient(ellipse_at_top,#0f2035_0%,#03060c_72%)] flex flex-col safe-pt safe-pb overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={activeGame.title}
        >
          {/* Player Top Bar */}
          <div className="h-12 sm:h-14 shrink-0 px-2.5 sm:px-4 bg-[#07101c]/95 backdrop-blur-md border-b border-cyan-500/20 flex items-center justify-between gap-2 shadow-lg">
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
                <div className="flex items-center gap-2">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">{activeGame.title}</div>
                  {activeGame.supportsOnlineMp && (
                    <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-[9px] font-mono font-bold text-emerald-300 shrink-0">
                      <Radio className="w-2.5 h-2.5 animate-pulse" />
                      {activeGame.playerBadge || 'ONLINE MP'}
                    </span>
                  )}
                </div>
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
          <div className="flex-1 min-h-0 relative bg-[radial-gradient(ellipse_at_center,#0b1728_0%,#03060c_85%)] overflow-hidden">
            {renderGameById(activeGame.id, restartNonce)}
          </div>
        </div>
      )}
    </div>
  );
};
