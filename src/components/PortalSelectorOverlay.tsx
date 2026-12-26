import React from 'react';
import { ArrowRight, Clapperboard, Gamepad2, Globe, Lock, Megaphone, Sparkles, WifiOff } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { GlobalStudioSearch, StudioSearchEntry } from './GlobalStudioSearch';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';

export type StudioPortalMode = 'bloxd' | 'zayro' | 'games' | 'special';

interface PortalSelectorOverlayProps {
  userName: string;
  isOwner: boolean;
  isOfflineMode?: boolean;
  onSwitchConnectionMode?: () => void;
  onSelectPortal: (portal: StudioPortalMode) => void;
  onSearchNavigate?: (entry: StudioSearchEntry) => void;
}

export const PortalSelectorOverlay: React.FC<PortalSelectorOverlayProps> = ({
  userName,
  isOwner,
  isOfflineMode = false,
  onSwitchConnectionMode,
  onSelectPortal,
  onSearchNavigate,
}) => {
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

          {onSearchNavigate && (
            <div className="pt-0.5 relative z-40">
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

        <p className="text-center text-[11px] text-slate-500">
          Switch hubs anytime from the top bar or sidebar.
        </p>
      </div>
      </div>
      </div>
    </div>
  );
};
