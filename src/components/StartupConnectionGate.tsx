import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Gamepad2,
  Globe,
  Megaphone,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { SafeImage } from './SafeImage';
import { TopCornerUtilityActions } from './TopCornerUtilityActions';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface StartupConnectionGateProps {
  onChooseOffline: () => void;
  onChooseOnline: () => void;
}

export const StartupConnectionGate: React.FC<StartupConnectionGateProps> = ({
  onChooseOffline,
  onChooseOnline,
}) => {
  const isOnline = useOnlineStatus();
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [tutorialToast, setTutorialToast] = useState(false);

  const handleOnlineClick = () => {
    if (!isOnline) {
      setOfflineWarn(true);
      return;
    }
    setOfflineWarn(false);
    onChooseOnline();
  };

  return (
    <div className="app-stage bg-[#050a10] text-slate-100">
      <div className="app-aspect-frame bg-[#050a10]">
      {/* Top Bar with Brand + Top-Right Tutorial (.txt) & Download App Buttons */}
      <header className="w-full px-3 sm:px-6 h-13 sm:h-15 border-b border-white/[0.08] bg-[#080e14] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <SafeImage
            src="/assets/aistudio/zayro_main_avatar_e15aed66.png"
            alt="Zayro Studio"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-emerald-500/50 shrink-0"
          />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
            Zayro Studio
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400">
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Internet Detected</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>No Internet</span>
              </>
            )}
          </div>

          <TopCornerUtilityActions
            compact
            onTutorialDownloaded={() => {
              setTutorialToast(true);
              window.setTimeout(() => setTutorialToast(false), 3500);
            }}
          />
        </div>
      </header>

      {/* Main Centered Online / Offline Mode Chooser */}
      <main className="flex-1 min-h-0 smooth-scroll flex items-center justify-center p-3.5 sm:p-6">
        <div className="w-full max-w-4xl space-y-4 sm:space-y-6 my-auto">
          <div className="text-center space-y-1.5 sm:space-y-2.5">
            <h1 className="font-display text-lg sm:text-3xl font-bold text-white tracking-tight leading-snug">
              Choose How You Want to Open Zayro Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Both modes unlock all 4 hubs — pick{' '}
              <span className="text-amber-300 font-semibold">Offline Mode</span> for zero-internet local tools, or{' '}
              <span className="text-emerald-300 font-semibold">Online Mode</span> for live servers &amp; sync.
            </p>
          </div>

          {tutorialToast && (
            <div className="max-w-xl mx-auto rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3.5 py-2 text-[11px] sm:text-xs text-emerald-200 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Downloaded tutorial guide with full map &amp; instructions!</span>
            </div>
          )}

          {offlineWarn && !isOnline && (
            <div className="max-w-xl mx-auto rounded-lg bg-amber-950/50 border border-amber-500/45 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                You appear to be offline right now. Online Mode requires internet — tap{' '}
                <strong className="text-white">Offline Mode</strong> to use 3D tools &amp; local games without Wi-Fi!
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5">
            {/* Offline Mode Card */}
            <button
              type="button"
              onClick={onChooseOffline}
              className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-6 rounded-2xl bg-[#0c141d] hover:bg-[#111c28] border border-amber-500/45 hover:border-amber-400 shadow-2xl"
            >
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
                    <WifiOff className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold text-amber-300">
                    No Internet Needed
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-2xl font-bold text-white group-hover:text-amber-300 transition-colors">
                    Offline Mode
                  </h2>
                  <p className="text-[11px] sm:text-sm text-slate-300 leading-relaxed">
                    Runs 100% locally with zero login or Wi-Fi. Access all 4 hubs: BloxdCut 3D, Skin Converter, Texture Maker, Strategy Board, Code Studio, Offline Games &amp; Wiki.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2 pt-1 text-[10px] sm:text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Clapperboard className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
                    <span className="truncate">BloxdCut 3D Suite</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Bloxd Studio</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">Zayro Studio</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">Games Hub</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 sm:mt-6 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs font-bold text-amber-300">
                <span>Start Offline Immediately</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>

            {/* Online Mode Card */}
            <button
              type="button"
              onClick={handleOnlineClick}
              className="group tap-smooth flex flex-col justify-between text-left p-4 sm:p-6 rounded-2xl bg-[#0c141d] hover:bg-[#111c28] border border-emerald-500/45 hover:border-emerald-400 shadow-2xl"
            >
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />
                  </div>
                  <span
                    className={`text-[11px] sm:text-xs font-semibold ${
                      isOnline ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {isOnline ? 'Internet Connected' : 'Requires Internet'}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-2xl font-bold text-white group-hover:text-emerald-300 transition-colors">
                    Online Mode
                  </h2>
                  <p className="text-[11px] sm:text-sm text-slate-300 leading-relaxed">
                    Sign in to unlock all 4 hubs with live sync: Real-Time Chat &amp; Calls, Live Streams, Mod Packs, Giveaway Spin, Base Game Servers, CODM Multiplayer &amp; Admin.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2 pt-1 text-[10px] sm:text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Clapperboard className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
                    <span className="truncate">BloxdCut 3D Suite</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Bloxd Studio + Chat</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">Zayro Live &amp; Packs</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">Online Games &amp; CODM</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 sm:mt-6 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs font-bold text-emerald-300">
                <span>Connect Online &amp; Sign In</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </div>
        </div>
      </main>
      </div>
    </div>
  );
};
