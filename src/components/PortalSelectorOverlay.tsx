import React from 'react';
import { ArrowRight, Gamepad2, Lock, Megaphone, Sparkles } from 'lucide-react';
import { SafeImage } from './SafeImage';

export type StudioPortalMode = 'bloxd' | 'zayro' | 'games';

interface PortalSelectorOverlayProps {
  userName: string;
  isOwner: boolean;
  onSelectPortal: (portal: StudioPortalMode) => void;
}

export const PortalSelectorOverlay: React.FC<PortalSelectorOverlayProps> = ({
  userName,
  isOwner,
  onSelectPortal,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#04080c]/75 backdrop-blur-2xl overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Choose ZayroStudio Workspace"
    >
      <div className="w-full max-w-5xl space-y-8 py-6">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-3">
            <SafeImage
              src="/assets/aistudio/zayro_main_avatar_e15aed66.png"
              alt="ZayroStudio"
              className="w-10 h-10 rounded-xl object-cover border border-emerald-500/50"
            />
            <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              ZayroStudio
            </span>
          </div>
          <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
            Welcome, <span className="text-emerald-300 font-semibold">{userName}</span>. Choose where you want to enter.
          </p>
        </div>

        {/* 3 Distinct Portal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Bloxd Studio */}
          <button
            type="button"
            onClick={() => onSelectPortal('bloxd')}
            className="group flex flex-col justify-between text-left p-6 rounded-2xl bg-[#0b1318]/85 hover:bg-[#0e1a21]/95 border border-emerald-500/30 hover:border-emerald-400/80 transition-all duration-200 shadow-2xl"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-white group-hover:text-emerald-300 transition-colors">
                  Bloxd Studio
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Full creator studio with 3D Skin &amp; all Bloxd.io cosmetics wardrobe, Texture Maker, Thumbnail Maker, Strategy Board, Code Studio, and Wiki.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-emerald-300">
              <span className="whitespace-nowrap">Enter Bloxd Studio</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 2. Zayro Studio (Owner-only uploads) */}
          <button
            type="button"
            onClick={() => onSelectPortal('zayro')}
            className="group flex flex-col justify-between text-left p-6 rounded-2xl bg-[#0b1318]/85 hover:bg-[#0f1722]/95 border border-cyan-500/30 hover:border-cyan-400/80 transition-all duration-200 shadow-2xl"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center">
                <Megaphone className="w-6 h-6 text-cyan-400" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                    Zayro Studio
                  </h2>
                  {!isOwner && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Official announcements, texture packs, resources, videos, live streams, and giveaways.{' '}
                  <span className="text-slate-300">
                    {isOwner
                      ? 'Owner controls unlocked for uploading.'
                      : 'Only Zayro uploads announcements & resources.'}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-cyan-300">
              <span className="whitespace-nowrap">Enter Zayro Studio</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. Games Hub */}
          <button
            type="button"
            onClick={() => onSelectPortal('games')}
            className="group flex flex-col justify-between text-left p-6 rounded-2xl bg-[#0b1318]/85 hover:bg-[#161522]/95 border border-amber-500/30 hover:border-amber-400/80 transition-all duration-200 shadow-2xl"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
                <Gamepad2 className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-white group-hover:text-amber-300 transition-colors">
                  Games Hub
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Play games made by Zayro — including Bloxd.io Survival 3D with shaders &amp; weather, arcade mini-games, and official Base Game servers.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-amber-300">
              <span className="whitespace-nowrap">Enter Games Hub</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>

        <p className="text-center text-xs text-slate-500">
          You can switch hubs anytime using the Switch Hub button inside the studio.
        </p>
      </div>
    </div>
  );
};
