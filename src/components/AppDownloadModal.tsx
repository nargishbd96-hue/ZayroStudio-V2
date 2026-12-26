import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  MonitorDown,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { downloadWindowsAppPackage } from '../lib/windowsAppBuilder';
import { downloadTutorialTxt } from '../lib/studioTutorialTxt';

interface AppDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

export const AppDownloadModal: React.FC<AppDownloadModalProps> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [busyZip, setBusyZip] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const handlePwaInstall = async () => {
    setStatusMessage(null);
    const ok = await install();
    if (ok) {
      setStatusMessage('Zayro Studio App installed! You can launch it from your Desktop / Home Screen even offline.');
    }
  };

  const handleDownloadWindowsZip = async () => {
    setBusyZip(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await downloadWindowsAppPackage(window.location.origin);
      setStatusMessage(
        'Downloaded the FULL Zayro Studio app! Right-click the ZIP → Extract All → double-click Launch_Zayro_Studio.bat (runs the exact same app 100% offline with zero install!).'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Download failed. Please make sure you are connected to the internet.'
      );
    } finally {
      setBusyZip(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/85 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Download Zayro Studio App"
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0b131b] border border-white/[0.14] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#101a24] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 flex items-center justify-center shrink-0">
              <MonitorDown className="w-5 h-5 text-[#00e5ff]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">
                Download Zayro Studio App
              </h2>
              <p className="text-xs text-slate-400">
                Runs Offline anytime · Syncs Online automatically when connected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#16222f] hover:bg-[#1e2e3f] text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0"
            aria-label="Close download modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Option 1: Instant Native App Install (PWA Offline + Online) */}
          <div className="rounded-xl bg-[#0f1822] border border-emerald-500/35 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-sm font-bold text-white">
                    1-Click Install Desktop / Mobile App
                  </h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Installs Zayro Studio as a standalone window app on Windows, Mac, or Android with built-in offline caching — zero browser bars, launches offline or online.
                </p>
              </div>
            </div>

            {isInstalled ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>App is already installed on this device! Launch it from your Desktop / Start Menu.</span>
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void handlePwaInstall()}
                className="w-full h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Install Zayro Studio App Now</span>
              </button>
            ) : isIOS ? (
              <div className="rounded-lg bg-[#091118] border border-white/[0.08] p-3 text-xs text-slate-300 leading-relaxed">
                On iPhone / iPad Safari: tap the <strong className="text-white">Share</strong> button in Safari toolbar, then select <strong className="text-emerald-300">Add to Home Screen</strong>.
              </div>
            ) : (
              <div className="rounded-lg bg-[#091118] border border-white/[0.08] p-3 text-xs text-slate-300 leading-relaxed">
                In Chrome / Edge address bar (top right), click the <strong className="text-emerald-300">Install App</strong> icon — or download the Windows Package below.
              </div>
            )}
          </div>

          {/* Option 2: Windows App Launcher + Real .EXE Builder ZIP */}
          <div className="rounded-xl bg-[#0f1822] border border-[#00e5ff]/35 p-4 space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-[#00e5ff] shrink-0" />
                <h3 className="text-sm font-bold text-white">
                  Windows Desktop Launcher &amp; .EXE Builder (.ZIP)
                </h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Downloads the <strong className="text-white">exact full Zayro Studio app</strong> (same UI, all 4 hubs, 3D Animator, 2D-to-3D GLB, Skin Converter, 17 HD games &amp; Tutorials). Extract All and double-click <span className="font-mono text-slate-200">Launch_Zayro_Studio.bat</span> — zero install required!
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadWindowsZip()}
              disabled={busyZip}
              className="w-full h-10 px-4 rounded-lg bg-[#00e5ff] hover:bg-[#3beeff] disabled:opacity-60 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{busyZip ? 'Bundling Full Zayro Studio App...' : 'Download Full Windows App (.ZIP)'}</span>
            </button>
          </div>

          {/* Clear Offline vs Online summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#091118] border border-white/[0.07] p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Works 100% Offline</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                BloxdCut 3D Animator, 2D-to-3D GLB, Skin Converter, Auto Texture Gen, Texture Maker, Thumbnail Maker, Strategy Board, Code Studio, Screen Recorder, 17 HD Games &amp; Wiki.
              </p>
            </div>
            <div className="rounded-lg bg-[#091118] border border-white/[0.07] p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <Wifi className="w-3.5 h-3.5" />
                <span>Auto-Connects Online ({isOnline ? 'Connected' : 'No Internet'})</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Live Chat, Voice/Video Calls, Live Streams, Community Posts, Mod Pack Sync, Giveaway Wheel, Base Game Servers &amp; CODM Multiplayer.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-lg bg-rose-950/50 border border-rose-500/45 px-3 py-2 text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          {statusMessage && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="pt-1 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={downloadTutorialTxt}
              className="text-xs font-semibold text-[#00e5ff] hover:text-[#6ef0ff]"
            >
              Download Complete Tutorial (.txt)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[#16222f] hover:bg-[#1e2d3e] text-xs font-semibold text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
