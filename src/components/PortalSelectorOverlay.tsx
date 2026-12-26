import React, { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, BookText, Clapperboard, Eye, Film, Gamepad2, Globe, Lock, Megaphone, Sparkles, WifiOff } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { GlobalStudioSearch, StudioSearchEntry } from './GlobalStudioSearch';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';
import { ZayroUrlBar } from './ZayroUrlBar';
import { parseZayroUrl, ZayroUrlEntry } from '../lib/zayroProtocol';
import { loadStudioAnalytics } from '../lib/studioAnalytics';

export type StudioPortalMode = 'bloxd' | 'zayro' | 'games' | 'special' | 'showcase';

interface PortalSelectorOverlayProps {
  userName: string;
  isOwner: boolean;
  isOfflineMode?: boolean;
  currentUrl?: string;
  onSwitchConnectionMode?: () => void;
  onSelectPortal: (portal: StudioPortalMode, showcaseTab?: 'trailer' | 'analytics' | 'tutorial') => void;
  onSearchNavigate?: (entry: StudioSearchEntry) => void;
  onUrlNavigate?: (entry: ZayroUrlEntry) => void;
}

export const PortalSelectorOverlay: React.FC<PortalSelectorOverlayProps> = ({
  userName,
  isOwner,
  isOfflineMode = false,
  currentUrl,
  onSwitchConnectionMode,
  onSelectPortal,
  onSearchNavigate,
  onUrlNavigate,
}) => {
  const [viewsCount, setViewsCount] = useState<number>(() => loadStudioAnalytics().totalViews);
  useEffect(() => {
    const sync = () => setViewsCount(loadStudioAnalytics().totalViews);
    window.addEventListener('zayro:analytics-updated', sync);
    return () => window.removeEventListener('zayro:analytics-updated', sync);
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 bg-[#050a10] app-stage"
      role="dialog"
      aria-modal="true"
      aria-label="Choose ZayroStudio Workspace"
    >
      <div className="app-aspect-frame bg-[#050a10]">
      {/* Top Bar: Mode Switcher + Top-Right Tutorial & Download App */}
      <div className="w-full px-3 sm:px-6 h-13 border-b border-white/[0.08] bg-[#080e14] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onSwitchConnectionMode && (
            <button
              type="button"
              onClick={onSwitchConnectionMode}
              className={`tap-smooth inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
                isOfflineMode
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300 hover:bg-emerald-500/25'
              }`}
              title={isOfflineMode ? 'Switch to Online Mode' : 'Switch to Offline Mode'}
            >
              {isOfflineMode ? <WifiOff className="w-3.5 h-3.5 shrink-0" /> : <Globe className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden sm:inline">{isOfflineMode ? 'Offline Mode · Go Online' : 'Online Mode · Go Offline'}</span>
              <span className="sm:hidden">{isOfflineMode ? 'Offline' : 'Online'}</span>
            </button>
          )}
        </div>

        <TopCornerUtilityActions compact />
      </div>

      <div className="flex-1 min-h-0 smooth-scroll flex items-start sm:items-center justify-center p-3.5 sm:p-6">
      <div className="w-full max-w-6xl space-y-4 sm:space-y-5 my-auto py-1">
        {/* Header + Prominent Top Global Search Box */}
        <div className="text-center space-y-2.5 sm:space-y-3.5">
          <div className="inline-flex items-center gap-2.5">
            <SafeImage
              src="/assets/aistudio/zayro_main_avatar_e15aed66.png"
              alt="ZayroStudio"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl object-cover border border-emerald-500/50"
            />
            <span className="font-display text-xl sm:text-3xl font-bold tracking-tight text-white">
              ZayroStudio
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
            {isOfflineMode ? (
              <>
                <span className="text-amber-300 font-semibold">Offline Mode Active</span> — all 4 hubs ready without internet.
              </>
            ) : (
              <>
                Welcome, <span className="text-emerald-300 font-semibold">{userName}</span>. Search any app or pick a hub below.
              </>
            )}
          </p>

          {onUrlNavigate && (
            <div className="pt-0.5 relative z-50">
              <ZayroUrlBar
                variant="hero"
                currentUrl={currentUrl || `zayro://${isOfflineMode ? 'offline_mode' : 'online_mode'}`}
                includeAdmin={isOwner}
                onNavigate={onUrlNavigate}
              />
            </div>
          )}

          {onSearchNavigate && (
            <div className="relative z-40">
              <GlobalStudioSearch
                variant="hero"
                includeAdmin={isOwner}
                onSelectEntry={onSearchNavigate}
              />
            </div>
          )}
        </div>

        {/* 4 Distinct Portal Cards (including Standalone Special Features Suite) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {/* 1. Standalone Special Features Suite (BloxdCut 3D + Auto Texture Gen) */}
          <button
            type="button"
            onClick={() => onSelectPortal('special')}
            className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-5 rounded-2xl bg-[#0a131b]/90 hover:bg-[#0e1b26]/95 border border-[#00e5ff]/45 hover:border-[#00e5ff] shadow-xl"
          >
            <div className="space-y-2.5 sm:space-y-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#00e5ff]/15 border border-[#00e5ff]/45 flex items-center justify-center">
                <Clapperboard className="w-5 h-5 text-[#00e5ff]" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-[#00e5ff] transition-colors">
                  BloxdCut 3D Suite
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  CapCut-style 3D Bloxd Animation Studio, Blockbench 2D-to-3D GLB, Skin Converter &amp; Auto Texture Gen.
                </p>
              </div>
            </div>

            <div className="mt-3.5 sm:mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-[#00e5ff]">
              <span className="whitespace-nowrap">Launch Standalone</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 2. Bloxd Studio */}
          <button
            type="button"
            onClick={() => onSelectPortal('bloxd')}
            className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-5 rounded-2xl bg-[#0b1318]/85 hover:bg-[#0e1a21]/95 border border-emerald-500/30 hover:border-emerald-400/80 shadow-xl"
          >
            <div className="space-y-2.5 sm:space-y-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-emerald-300 transition-colors">
                  Bloxd Studio
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  Creator studio with 3D Skin Wardrobe, Texture Maker, Thumbnail Maker, Strategy Board, Code Studio &amp; Wiki.
                </p>
              </div>
            </div>

            <div className="mt-3.5 sm:mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-emerald-300">
              <span className="whitespace-nowrap">Enter Bloxd Studio</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. Zayro Studio (Owner-only uploads) */}
          <button
            type="button"
            onClick={() => onSelectPortal('zayro')}
            className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-5 rounded-2xl bg-[#0b1318]/85 hover:bg-[#0f1722]/95 border border-cyan-500/30 hover:border-cyan-400/80 shadow-xl"
          >
            <div className="space-y-2.5 sm:space-y-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center">
                <Megaphone className="w-5 h-5 text-cyan-400" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                    Zayro Studio
                  </h2>
                  {!isOwner && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  Official announcements, texture packs, videos, live streams &amp; giveaways.{' '}
                  <span className="text-slate-300">
                    {isOwner ? 'Owner controls unlocked.' : 'Official creator showcase.'}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-3.5 sm:mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-cyan-300">
              <span className="whitespace-nowrap">Enter Zayro Studio</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 4. Games Hub */}
          <button
            type="button"
            onClick={() => onSelectPortal('games')}
            className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-5 rounded-2xl bg-[#0b1318]/85 hover:bg-[#161522]/95 border border-amber-500/30 hover:border-amber-400/80 shadow-xl"
          >
            <div className="space-y-2.5 sm:space-y-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
                <Gamepad2 className="w-5 h-5 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                  Games Hub
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  17+ offline &amp; pass-and-play games — Ludo King, Carrom, Chess, Laser Aim, 4P Party, Survival 3D &amp; CODM.
                </p>
              </div>
            </div>

            <div className="mt-3.5 sm:mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-amber-300">
              <span className="whitespace-nowrap">Enter Games Hub</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>

        {/* 5th Option: Featured Official Trailer, Live Analytics & Complete Tutorial Hub */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectPortal('showcase', 'trailer')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectPortal('showcase', 'trailer');
            }
          }}
          className="group tap-smooth cursor-pointer rounded-2xl bg-gradient-to-r from-[#071523]/95 via-[#071c22]/95 to-[#120e24]/95 hover:from-[#0a1d30] hover:to-[#1a1333] border border-cyan-400/45 hover:border-cyan-300 p-3 sm:p-4 shadow-[0_12px_40px_rgba(0,229,255,0.12)] flex flex-col md:flex-row items-center gap-3.5 sm:gap-5 transition-all"
        >
          <div className="relative w-full md:w-52 aspect-video rounded-xl overflow-hidden border border-cyan-400/45 shrink-0 bg-slate-950">
            <img
              src="/assets/aistudio/image_f1ab0989.png"
              alt="Zayro Studio Official Thumbnail"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
            <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-slate-950/85 border border-emerald-400/55 text-[9px] font-mono font-bold text-emerald-300">
              05 · NEW HUB
            </span>
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[9px] font-bold shadow-lg">
              <Film className="w-3 h-3" /> Trailer
            </span>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <h2 className="font-display text-sm sm:text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                Trailer, Live Analytics &amp; Tutorial
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-[10px] font-mono font-bold text-emerald-300">
                <Eye className="w-3 h-3" />
                {viewsCount.toLocaleString()} Views
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
              The best Bloxd.io tool forever — watch the pro-edited Studio Trailer (mouse click FX, techno blur &amp; zoom out), inspect live app views &amp; analytics, and open complete tutorials.
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('showcase', 'trailer');
                }}
                className="tap-smooth inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 text-[11px] font-bold"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Watch Trailer</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('showcase', 'analytics');
                }}
                className="tap-smooth inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-[11px] font-bold"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Live Analytics</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('showcase', 'tutorial');
                }}
                className="tap-smooth inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/45 text-violet-200 text-[11px] font-bold"
              >
                <BookText className="w-3.5 h-3.5" />
                <span>Tutorial Guide</span>
              </button>
              {onUrlNavigate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const parsed = parseZayroUrl('zayro://offline_mode/showcase/trailer');
                    if (parsed) onUrlNavigate(parsed);
                  }}
                  className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700 text-[10px] font-mono text-slate-300 hover:border-cyan-400/50"
                >
                  <span>zayro://showcase</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-500">
          Switch hubs anytime from the top bar or sidebar.
        </p>
      </div>
      </div>
      </div>
    </div>
  );
};
